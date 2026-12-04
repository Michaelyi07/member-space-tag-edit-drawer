import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TagEditDrawer, isCodeLocked } from '../src/components/TagEditDrawer';
import type { SaveTagResponse, TagDetail, TagSavePayload } from '../src/api/types';

const PARENT_OPTIONS = [
  { id: 'tag-101', name: '知识库' },
  { id: 'tag-102', name: '商机流转' },
];

// TDesign forwards data-testid to the component root (div.t-input__wrap etc.),
// so reach the native element defensively.
function nativeInput(testId: string): HTMLInputElement {
  const el = screen.getByTestId(testId);
  return (el.tagName === 'INPUT' ? el : el.querySelector('input')) as HTMLInputElement;
}
function fill(testId: string, value: string): void {
  const el = screen.getByTestId(testId);
  const target = el.tagName === 'TEXTAREA' ? el : el.querySelector('textarea') ?? el.querySelector('input');
  fireEvent.change(target!, { target: { value } });
}

function makeTag(status: TagDetail['status']): TagDetail {
  return {
    id: 'tag-1001',
    name: '产业资源对接',
    code: 'industry_resource',
    parentTagId: null,
    definition: '定义文本',
    aliases: ['资源对接'],
    sortValue: 10,
    status,
    referenceCount: 23,
    history: Array.from({ length: 7 }, (_, i) => ({
      id: `h-${i + 1}`,
      time: `2026-12-01T0${i}:00:00Z`,
      operator: 'admin.demo',
      action: '更新别名',
    })),
  };
}

const okActive = (): Promise<SaveTagResponse> =>
  Promise.resolve({ ok: true, result: 'active', tag: { id: 'x', status: 'active' } });

function renderDrawer(opts: {
  mode?: 'create' | 'edit';
  tag?: TagDetail | null;
  onSave?: (payload: TagSavePayload) => Promise<SaveTagResponse>;
} = {}): void {
  render(
    <TagEditDrawer
      visible
      mode={opts.mode ?? 'create'}
      tagDetail={opts.tag === undefined ? null : opts.tag}
      parentOptions={PARENT_OPTIONS}
      onClose={() => {}}
      onSave={opts.onSave ?? vi.fn().mockImplementation(okActive)}
    />,
  );
}

/** Fill a valid create-mode form (name + code), optionally other fields. */
function fillValidCreateForm(overrides: { definition?: string } = {}): void {
  fill('tag-name', '新标签');
  fill('tag-code', 'new_tag');
  if (overrides.definition !== undefined) fill('tag-definition', overrides.definition);
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('isCodeLocked', () => {
  it('create mode is never locked; edit locks only after the tag takes effect', () => {
    expect(isCodeLocked(null, 'create')).toBe(false);
    expect(isCodeLocked(makeTag('draft'), 'edit')).toBe(false);
    expect(isCodeLocked(makeTag('active'), 'edit')).toBe(true);
    expect(isCodeLocked(makeTag('merged'), 'edit')).toBe(true);
    expect(isCodeLocked(makeTag('deprecated'), 'edit')).toBe(true);
  });
});

describe('AC1: 编码在标签生效后不可编辑', () => {
  it('create mode keeps the code editable', () => {
    renderDrawer({ mode: 'create' });
    expect(nativeInput('tag-code').disabled).toBe(false);
  });

  it('draft tag in edit mode keeps the code editable', () => {
    renderDrawer({ mode: 'edit', tag: makeTag('draft') });
    expect(nativeInput('tag-code').disabled).toBe(false);
  });

  it('effective (active) tag renders the code read-only with an explanatory hint', () => {
    renderDrawer({ mode: 'edit', tag: makeTag('active') });
    expect(nativeInput('tag-code').disabled).toBe(true);
    expect(screen.getByTestId('code-locked-hint')).toHaveTextContent('生效后编码只读');
  });

  it('a locked tag never sends `code` on save, so a stale client cannot overwrite it', async () => {
    const onSave = vi.fn().mockImplementation(okActive);
    renderDrawer({ mode: 'edit', tag: makeTag('active'), onSave });
    fireEvent.click(screen.getByTestId('tag-save'));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const payload = onSave.mock.calls[0][0] as TagSavePayload;
    expect('code' in payload).toBe(false);
  });

  it('an unlocked tag does send `code` on save', async () => {
    const onSave = vi.fn().mockImplementation(okActive);
    renderDrawer({ mode: 'create', onSave });
    fillValidCreateForm();
    fireEvent.click(screen.getByTestId('tag-save'));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const payload = onSave.mock.calls[0][0] as TagSavePayload;
    expect(payload.code).toBe('new_tag');
    expect(payload.name).toBe('新标签');
  });

  it('edit-mode save payload carries parentTagId, sortValue and aliases from the loaded tag', async () => {
    const onSave = vi.fn().mockImplementation(okActive);
    const tag = makeTag('draft');
    tag.parentTagId = 'tag-102';
    renderDrawer({ mode: 'edit', tag, onSave });
    fireEvent.click(screen.getByTestId('tag-save'));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const payload = onSave.mock.calls[0][0] as TagSavePayload;
    expect(payload.parentTagId).toBe('tag-102');
    expect(payload.sortValue).toBe(10);
    expect(payload.aliases).toEqual(['资源对接']);
  });
});

describe('AC2: 别名超过 15 个时前端阻止添加', () => {
  it('Enter at 15 aliases is a no-op with an inline warning and a 15/15 counter', () => {
    const full = makeTag('draft');
    full.aliases = Array.from({ length: 15 }, (_, i) => `alias-${i + 1}`);
    renderDrawer({ mode: 'edit', tag: full });
    expect(screen.getByTestId('alias-counter')).toHaveTextContent('15/15');
    const input = screen.getByTestId('alias-input').querySelector('input')!;
    fireEvent.change(input, { target: { value: 'alias-16' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByTestId('alias-warning')).toHaveTextContent('最多 15 个别名');
    expect(screen.getByTestId('alias-counter')).toHaveTextContent('15/15');
    expect(screen.getByTestId('alias-list').children.length).toBe(15);
  });
});

describe('AC3: 保存后根据接口返回显示「已提交复核」或「已生效」', () => {
  it('a review (proposal id) response shows 「已提交复核」 with the review queue link', async () => {
    const onSave = vi.fn().mockResolvedValue({ ok: true, result: 'review', proposalId: 'prop-1' });
    renderDrawer({ mode: 'create', onSave });
    fillValidCreateForm();
    fireEvent.click(screen.getByTestId('tag-save'));
    await waitFor(() => expect(screen.getByTestId('save-prompt')).toHaveTextContent('已提交复核'));
    expect(screen.getByTestId('review-queue-link')).toHaveAttribute('href', '#/review-queue/prop-1');
    expect(screen.queryByText('已生效')).not.toBeInTheDocument();
  });

  it('a direct-activation response shows 「已生效」 without a review link', async () => {
    const onSave = vi.fn().mockImplementation(okActive);
    renderDrawer({ mode: 'create', onSave });
    fillValidCreateForm();
    fireEvent.click(screen.getByTestId('tag-save'));
    await waitFor(() => expect(screen.getByTestId('save-prompt')).toHaveTextContent('已生效'));
    expect(screen.queryByTestId('review-queue-link')).not.toBeInTheDocument();
  });

  it('a validation-error response re-opens the drawer with field errors kept', async () => {
    const onSave = vi.fn().mockResolvedValue({
      ok: false,
      error: { code: 'VALIDATION_ERROR', fieldErrors: { name: '名称已存在' } },
    });
    renderDrawer({ mode: 'create', onSave });
    fillValidCreateForm();
    fireEvent.click(screen.getByTestId('tag-save'));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(screen.getByTestId('tag-edit-drawer')).toBeInTheDocument();
    expect(screen.getByText('名称已存在')).toBeInTheDocument();
    expect((nativeInput('tag-name') as HTMLInputElement).value).toBe('新标签');
  });

  it('a network failure during save shows the error state and preserves the edited values', async () => {
    const onSave = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    renderDrawer({ mode: 'create', onSave });
    fillValidCreateForm();
    fireEvent.click(screen.getByTestId('tag-save'));
    await waitFor(() => expect(screen.getByTestId('save-error')).toBeInTheDocument());
    expect(screen.getByTestId('save-error')).toHaveTextContent('网络异常');
    expect(nativeInput('tag-name').value).toBe('新标签');
  });
});

describe('保存前前端校验', () => {
  it('empty name blocks the save (no API call)', async () => {
    const onSave = vi.fn();
    renderDrawer({ mode: 'create', onSave });
    fireEvent.click(screen.getByTestId('tag-save'));
    expect(screen.getByText('名称不能为空')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('empty code in create mode blocks the save (no API call)', async () => {
    const onSave = vi.fn();
    renderDrawer({ mode: 'create', onSave });
    fill('tag-name', '新标签');
    fireEvent.click(screen.getByTestId('tag-save'));
    expect(screen.getByText('编码不能为空')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('blocks saving a definition over 200 characters (guard against oversized existing data; the textarea maxlength=200 already prevents typing one in)', async () => {
    const onSave = vi.fn();
    const dirty = makeTag('draft');
    dirty.definition = 'x'.repeat(250); // oversized data as returned by a legacy writer
    renderDrawer({ mode: 'edit', tag: dirty, onSave });
    fireEvent.click(screen.getByTestId('tag-save'));
    expect(screen.getByText('定义不超过 200 字')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('definition at exactly 200 characters passes', async () => {
    const onSave = vi.fn().mockImplementation(okActive);
    renderDrawer({ mode: 'create', onSave });
    fillValidCreateForm({ definition: 'x'.repeat(200) });
    fireEvent.click(screen.getByTestId('tag-save'));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(screen.getByTestId('save-prompt')).toBeInTheDocument();
  });
});

describe('引用数与最近 5 条变更历史', () => {
  it('shows the reference count and only the latest 5 of 7 history entries', () => {
    renderDrawer({ mode: 'edit', tag: makeTag('active') });
    expect(screen.getByTestId('ref-count')).toHaveTextContent('23');
    expect(screen.getAllByTestId('history-entry').length).toBe(5);
    expect(screen.getByTestId('history-list').children.length).toBe(5);
  });

  it('create mode shows no meta block (nothing to reference yet)', () => {
    renderDrawer({ mode: 'create' });
    expect(screen.queryByTestId('tag-meta')).not.toBeInTheDocument();
  });
});
