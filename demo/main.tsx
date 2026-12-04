// Demo harness for Playwright screenshots. Scenario via ?mode=:
//   create        – new tag: code editable
//   edit-active   – effective (active) tag: code locked
//   alias-cap     – draft tag already holding 15 aliases (cap reached)
//   prompt-review – save returns proposal id -> 「已提交复核」
//   prompt-active – save returns direct activation -> 「已生效」
import React from 'react';
import { createRoot } from 'react-dom/client';
import 'tdesign-react/es/style/index.css';
import '../src/styles.css';
import { TagEditDrawer } from '../src/components/TagEditDrawer';
import {
  fetchTagDetail,
  saveTag,
  setSaveMode,
} from '../src/api/mockApi';
import type { SaveTagResponse, TagDetail } from '../src/api/types';

const PARENT_OPTIONS = [
  { id: 'tag-101', name: '知识库' },
  { id: 'tag-102', name: '商机流转' },
  { id: 'tag-103', name: '会员服务' },
  { id: 'tag-104', name: '内部运营' },
];

const mode = new URLSearchParams(window.location.search).get('mode') ?? 'create';

function App(): React.ReactElement {
  const [tag, setTag] = React.useState<TagDetail | null>(null);

  React.useEffect(() => {
    if (mode !== 'create') {
      const suffix = mode === 'edit-active' ? '-active' : '-draft';
      fetchTagDetail(`tag-1001${suffix}`).then((res) => {
        if (res.ok && res.data) {
          if (mode === 'alias-cap') {
            res.data.aliases = Array.from({ length: 15 }, (_, i) => `别名示例${i + 1}`);
          }
          setTag(res.data);
        }
      });
    }
    if (mode === 'prompt-review') setSaveMode('review');
    if (mode === 'prompt-active') setSaveMode('active');
  }, []);

  const onSave = React.useCallback(
    async (): Promise<SaveTagResponse> => saveTag({
      name: tag?.name ?? '演示标签',
      code: tag?.code ?? 'demo_tag',
      parentTagId: tag?.parentTagId ?? 'tag-101',
      definition: tag?.definition ?? '演示用定义。',
      aliases: tag?.aliases ?? ['演示别名'],
      sortValue: tag?.sortValue ?? 1,
    }),
    [tag],
  );

  return (
    <div style={{ padding: 24, minHeight: '100vh' }}>
      <TagEditDrawer
        visible
        mode={mode === 'create' ? 'create' : 'edit'}
        tagDetail={tag}
        parentOptions={PARENT_OPTIONS}
        onClose={() => {}}
        onSave={onSave}
      />
    </div>
  );
}

// prompt-review / prompt-active: click save once mounted so the prompt is on screen
function AutoSave(): React.ReactElement | null {
  React.useEffect(() => {
    if (mode === 'prompt-review' || mode === 'prompt-active') {
      const t = setTimeout(() => {
        (document.querySelector('[data-testid="tag-save"]') as HTMLButtonElement | null)?.click();
      }, 600);
      return () => clearTimeout(t);
    }
  }, []);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <>
    <AutoSave />
    <App />
  </>,
);
