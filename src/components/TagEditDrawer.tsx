// Tag edit drawer. Business rules encoded here:
//  - code: editable at create time; read-only once the tag has taken effect
//    (status active/merged/deprecated) — locked tags never send `code` on save,
//    so a stale client cannot overwrite it.
//  - definition: max 200 chars.
//  - aliases: managed by <AliasInput> (Enter to add, cap 15).
//  - reference count + latest 5 history entries are displayed.
//  - after save the prompt comes strictly from the API response shape:
//    proposal id -> 「已提交复核」; direct activation -> 「已生效」.
//    Permissions/mode are never guessed client-side.
import React, { useEffect, useMemo, useState } from 'react';
import { Button, Input, InputNumber, Select, Textarea, Tooltip } from 'tdesign-react';
import { AliasInput } from './AliasInput';
import type { SaveTagResponse, TagDetail, TagSavePayload } from '../api/types';

export const DEFINITION_MAX_LENGTH = 200;
const HISTORY_SHOWN = 5;

/** A tag whose lifecycle has passed draft is "生效" — its code is immutable. */
export function isCodeLocked(tag: TagDetail | null, mode: 'create' | 'edit'): boolean {
  return mode === 'edit' && tag !== null && tag.status !== 'draft';
}

export interface TagEditDrawerProps {
  visible: boolean;
  mode: 'create' | 'edit';
  tagDetail: TagDetail | null;
  parentOptions: { id: string; name: string; disabled?: boolean }[];
  onClose: () => void;
  onSave: (payload: TagSavePayload) => Promise<SaveTagResponse>;
}

interface FormState {
  name: string;
  code: string;
  parentTagId: string | null;
  definition: string;
  aliases: string[];
  sortValue: number;
}

function toFormState(mode: 'create' | 'edit', tag: TagDetail | null): FormState {
  if (mode === 'edit' && tag) {
    return {
      name: tag.name,
      code: tag.code,
      parentTagId: tag.parentTagId,
      definition: tag.definition,
      aliases: [...tag.aliases],
      sortValue: tag.sortValue,
    };
  }
  return {
    name: '',
    code: '',
    parentTagId: null,
    definition: '',
    aliases: [],
    sortValue: 0,
  };
}

function formatHistoryTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type FieldErrors = Partial<Record<'name' | 'code' | 'definition' | 'sortValue', string>>;

export function TagEditDrawer({
  visible,
  mode,
  tagDetail,
  parentOptions,
  onClose,
  onSave,
}: TagEditDrawerProps): React.ReactElement | null {
  const [form, setForm] = useState<FormState>(() => toFormState(mode, tagDetail));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [savedPrompt, setSavedPrompt] = useState<string | null>(null);
  const [reviewQueueLink, setReviewQueueLink] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // (Re)initialize whenever the drawer opens for a (new) tag.
  useEffect(() => {
    if (visible) {
      setForm(toFormState(mode, tagDetail));
      setFieldErrors({});
      setSavedPrompt(null);
      setReviewQueueLink(null);
      setSaveError(null);
    }
  }, [visible, mode, tagDetail]);

  const locked = isCodeLocked(tagDetail, mode);
  const latestHistory = useMemo(
    () => (tagDetail ? tagDetail.history.slice(0, HISTORY_SHOWN) : []),
    [tagDetail],
  );

  function validate(state: FormState): FieldErrors {
    const errors: FieldErrors = {};
    if (!state.name.trim()) errors.name = '名称不能为空';
    if (!locked && !state.code.trim()) errors.code = '编码不能为空';
    if (state.definition.trim().length > DEFINITION_MAX_LENGTH) {
      errors.definition = `定义不超过 ${DEFINITION_MAX_LENGTH} 字`;
    }
    if (!Number.isFinite(state.sortValue)) errors.sortValue = '排序值必须是数字';
    return errors;
  }

  async function handleSave(): Promise<void> {
    setSavedPrompt(null);
    setSaveError(null);
    const errors = validate(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return; // 保存前前端校验：不通过不提交

    // Locked tags never transmit code (server-side immutability guard too).
    const payload: TagSavePayload = {
      name: form.name.trim(),
      parentTagId: form.parentTagId,
      definition: form.definition.trim(),
      aliases: [...form.aliases],
      sortValue: form.sortValue,
    };
    if (!locked) payload.code = form.code.trim();

    setSubmitting(true);
    try {
      const response = await onSave(payload);
      if (response.ok) {
        if (response.result === 'review') {
          setSavedPrompt('已提交复核');
          setReviewQueueLink(`#/review-queue/${response.proposalId}`);
        } else {
          setSavedPrompt('已生效');
          setReviewQueueLink(null);
        }
      } else {
        // Server-side validation error: drawer stays open, edits are kept.
        setFieldErrors((response.error.fieldErrors as FieldErrors) ?? {});
        setSaveError(response.error.message ?? '保存失败，请检查表单');
      }
    } catch {
      // Network failure: error state, edited values preserved.
      setSaveError('网络异常，保存未完成，已保留当前编辑内容');
    } finally {
      setSubmitting(false);
    }
  }

  if (!visible) return null;

  return (
    <div className="tag-edit-drawer" role="dialog" data-testid="tag-edit-drawer">
      <div className="tag-edit-drawer__header">
        <span>{mode === 'create' ? '新建标签' : '编辑标签'}</span>
        <Button variant="text" onClick={onClose} data-testid="drawer-close">
          关闭
        </Button>
      </div>

      <div className="tag-edit-drawer__body">
        <div className="form-row">
          <label>名称</label>
          <Input
            value={form.name}
            onChange={(v: string) => setForm((s) => ({ ...s, name: v }))}
            status={fieldErrors.name ? 'error' : undefined}
            data-testid="tag-name"
          />
          {fieldErrors.name && <div className="field-error">{fieldErrors.name}</div>}
        </div>

        <div className="form-row">
          <label>编码</label>
          {locked ? (
            <Tooltip content="标签已生效，编码不可编辑">
              <Input value={form.code} disabled data-testid="tag-code" />
            </Tooltip>
          ) : (
            <Input
              value={form.code}
              onChange={(v: string) => setForm((s) => ({ ...s, code: v }))}
              status={fieldErrors.code ? 'error' : undefined}
              data-testid="tag-code"
            />
          )}
          {fieldErrors.code && <div className="field-error">{fieldErrors.code}</div>}
          {locked && <span data-testid="code-locked-hint">生效后编码只读</span>}
        </div>

        <div className="form-row">
          <label>上级标签</label>
          <Select
            value={form.parentTagId ?? undefined}
            data-testid="parent-select"
            options={parentOptions.map((o) => ({ label: o.name, value: o.id, disabled: o.disabled }))}
            onChange={(v: unknown) => setForm((s) => ({ ...s, parentTagId: (v as string) ?? null }))}
            clearable
          />
        </div>

        <div className="form-row">
          <label>定义</label>
          <Textarea
            value={form.definition}
            maxlength={DEFINITION_MAX_LENGTH}
            onChange={(v: string) => setForm((s) => ({ ...s, definition: v }))}
            status={fieldErrors.definition ? 'error' : undefined}
            data-testid="tag-definition"
          />
          {fieldErrors.definition && <div className="field-error">{fieldErrors.definition}</div>}
        </div>

        <div className="form-row">
          <label>别名标签</label>
          <AliasInput
            value={form.aliases}
            onChange={(next) => setForm((s) => ({ ...s, aliases: next }))}
          />
        </div>

        <div className="form-row">
          <label>排序值</label>
          <InputNumber
            value={form.sortValue}
            theme="column"
            onChange={(v: unknown) => setForm((s) => ({ ...s, sortValue: Number(v) }))}
            status={fieldErrors.sortValue ? 'error' : undefined}
            data-testid="tag-sort"
          />
          {fieldErrors.sortValue && <div className="field-error">{fieldErrors.sortValue}</div>}
        </div>

        {mode === 'edit' && tagDetail && (
          <div className="tag-meta" data-testid="tag-meta">
            <div>
              引用数：<span data-testid="ref-count">{tagDetail.referenceCount}</span>
            </div>
            <div className="tag-meta__history">
              变更历史（最近 {HISTORY_SHOWN} 条）：
              <ul data-testid="history-list">
                {latestHistory.map((h) => (
                  <li key={h.id} data-testid="history-entry">
                    {formatHistoryTime(h.time)} {h.operator} {h.action}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      <div className="tag-edit-drawer__footer">
        {saveError && (
          <div className="save-error" role="alert" data-testid="save-error">
            {saveError}
          </div>
        )}
        {savedPrompt && (
          <div className="save-prompt" data-testid="save-prompt">
            {savedPrompt}
            {reviewQueueLink && (
              <a href={reviewQueueLink} data-testid="review-queue-link">
                查看复核队列
              </a>
            )}
          </div>
        )}
        <Button onClick={onClose}>取消</Button>
        <Button theme="primary" loading={submitting} onClick={handleSave} data-testid="tag-save">
          保存
        </Button>
      </div>
    </div>
  );
}
