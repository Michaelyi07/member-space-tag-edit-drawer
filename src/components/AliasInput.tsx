// Alias input widget — Enter to add, hard cap of 15, inline rejection for
// duplicates / blank entries / entries longer than 20 chars. Counter stays
// reactive: removing an item re-enables adding immediately.
import React, { useState } from 'react';
import { Input, Tag } from 'tdesign-react';

export const ALIAS_MAX_COUNT = 15;
export const ALIAS_MAX_LENGTH = 20;

export interface AliasInputProps {
  value: string[];
  onChange: (next: string[]) => void;
}

export function AliasInput({ value, onChange }: AliasInputProps): React.ReactElement {
  const [draft, setDraft] = useState('');
  const [warning, setWarning] = useState<string | null>(null);

  const atCap = value.length >= ALIAS_MAX_COUNT;

  function addDraft(): void {
    const trimmed = draft.trim();
    if (atCap) {
      setWarning(`最多 ${ALIAS_MAX_COUNT} 个别名，已达上限`);
      return;
    }
    if (!trimmed) {
      setWarning('别名不能为空');
      return;
    }
    if (trimmed.length > ALIAS_MAX_LENGTH) {
      setWarning(`单个别名不超过 ${ALIAS_MAX_LENGTH} 个字符`);
      return;
    }
    if (value.includes(trimmed)) {
      setWarning('别名重复');
      return;
    }
    onChange([...value, trimmed]);
    setDraft('');
    setWarning(null);
  }

  function remove(alias: string): void {
    onChange(value.filter((a) => a !== alias));
    setWarning(null);
  }

  return (
    <div className="alias-input" data-testid="alias-input">
      <Input
        value={draft}
        placeholder="输入后回车添加，最多 15 个"
        clearable
        onChange={(v: string) => {
          setDraft(v);
          if (!atCap) setWarning(null);
        }}
        onEnter={addDraft}
      />
      <div className="alias-counter" data-testid="alias-counter">
        {value.length}/{ALIAS_MAX_COUNT}
      </div>
      {atCap && <div className="alias-capped" data-testid="alias-capped">已达 15 个上限，删除后可继续添加</div>}
      {warning && (
        <div className="alias-warning" data-testid="alias-warning" role="alert">
          {warning}
        </div>
      )}
      <div className="alias-list" data-testid="alias-list">
        {value.map((alias) => (
          <Tag
            key={alias}
            closable
            onClose={() => remove(alias)}
            theme="default"
            data-testid={`alias-item-${alias}`}
          >
            {alias}
          </Tag>
        ))}
      </div>
    </div>
  );
}
