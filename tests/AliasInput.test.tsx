import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AliasInput, ALIAS_MAX_COUNT } from '../src/components/AliasInput';

function typeAlias(input: HTMLElement, text: string): void {
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

describe('AliasInput', () => {
  it('adds an alias on Enter and reports the new list', () => {
    const onChange = vi.fn();
    render(<AliasInput value={[]} onChange={onChange} />);
    typeAlias(screen.getByRole('textbox'), '资源对接');
    expect(onChange).toHaveBeenCalledWith(['资源对接']);
  });

  it('blocks adding past 15 aliases (Enter is a no-op with inline warning)', () => {
    const full = Array.from({ length: ALIAS_MAX_COUNT }, (_, i) => `alias-${i + 1}`);
    const onChange = vi.fn();
    render(<AliasInput value={full} onChange={onChange} />);
    typeAlias(screen.getByRole('textbox'), 'alias-16');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('alias-warning')).toHaveTextContent('最多 15 个别名');
    expect(screen.getByTestId('alias-counter')).toHaveTextContent('15/15');
    expect(screen.getByTestId('alias-capped')).toBeInTheDocument();
  });

  it('rejects duplicates', () => {
    const onChange = vi.fn();
    render(<AliasInput value={['资源对接']} onChange={onChange} />);
    typeAlias(screen.getByRole('textbox'), '资源对接');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('alias-warning')).toHaveTextContent('别名重复');
  });

  it('rejects blank entries', () => {
    const onChange = vi.fn();
    render(<AliasInput value={[]} onChange={onChange} />);
    typeAlias(screen.getByRole('textbox'), '   ');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('alias-warning')).toHaveTextContent('别名不能为空');
  });

  it('rejects an alias longer than 20 characters', () => {
    const onChange = vi.fn();
    render(<AliasInput value={[]} onChange={onChange} />);
    typeAlias(screen.getByRole('textbox'), 'x'.repeat(21));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('alias-warning')).toHaveTextContent('不超过 20 个字符');
  });

  it('counter is reactive: removing an item re-enables adding immediately', () => {
    const full = Array.from({ length: ALIAS_MAX_COUNT }, (_, i) => `alias-${i + 1}`);
    const Harness: React.FC = () => {
      const [items, setItems] = React.useState<string[]>(full);
      return <AliasInput value={items} onChange={setItems} />;
    };
    render(<Harness />);
    expect(screen.getByTestId('alias-capped')).toBeInTheDocument();

    // remove one alias via its close icon
    const closeIcon = document.querySelector('.t-tag .t-icon-close') as HTMLElement | null;
    expect(closeIcon).not.toBeNull();
    fireEvent.click(closeIcon!);
    expect(screen.queryByTestId('alias-capped')).not.toBeInTheDocument();
    expect(screen.getByTestId('alias-counter')).toHaveTextContent('14/15');

    // adding works again without reloading
    typeAlias(screen.getByRole('textbox'), 'alias-new');
    expect(screen.getByTestId('alias-counter')).toHaveTextContent('15/15');
    expect(screen.queryByTestId('alias-warning')).not.toBeInTheDocument();
  });
});
