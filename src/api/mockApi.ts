// Mock API layer. Implements the taxonomy contract described in the workbench
// conventions so the real taxonomy endpoints drop in unchanged:
//   对接点 1: fetchTagDetail  -> GET  /api/v1/taxonomy/tags/{id}
//   对接点 2: fetchParentTagOptions -> GET /api/v1/taxonomy/tags?selectable=1
//   对接点 3: saveTag         -> POST /api/v1/taxonomy/tags (create) / PUT /api/v1/taxonomy/tags/{id} (update)
// Replace the bodies with real transport; component code depends only on these
// three functions and the types in ./types.
import type {
  ParentTagOption,
  SaveTagResponse,
  TagDetail,
  TagDetailResponse,
  TagSavePayload,
} from './types';

const HISTORY_TOTAL = 7; // detail carries 7; drawer must render only the latest 5

const HISTORY_ACTIONS = [
  '更新别名',
  '修改定义',
  '调整排序',
  '变更上级标签',
  '更新名称',
  '修改定义',
  '调整排序',
];

function buildTagDetail(status: TagDetail['status']): TagDetail {
  const now = new Date('2026-12-01T09:00:00Z');
  return {
    id: 'tag-1001',
    name: '产业资源对接',
    code: 'industry_resource',
    parentTagId: null,
    definition: '用于标记产业资源对接类知识与商机的标签。',
    aliases: ['资源对接', '商机对接'],
    sortValue: 10,
    status,
    referenceCount: 23,
    history: Array.from({ length: HISTORY_TOTAL }, (_, i) => ({
      id: `h-${i + 1}`,
      time: new Date(now.getTime() - (i + 1) * 3600_000).toISOString(),
      operator: 'admin.demo',
      action: HISTORY_ACTIONS[i],
    })),
  };
}

const PARENT_OPTIONS: ParentTagOption[] = [
  { id: 'tag-101', name: '知识库' },
  { id: 'tag-102', name: '商机流转' },
  { id: 'tag-103', name: '会员服务' },
  { id: 'tag-104', name: '内部运营' },
];

/** Default demo mode: direct activation. Flip via SAVE_MODE for the review flow. */
export let saveMode: 'review' | 'active' = 'active';

export function setSaveMode(mode: 'review' | 'active'): void {
  saveMode = mode;
}

export function resetMockData(): void {
  saveMode = 'active';
}

export async function fetchTagDetail(id: string): Promise<TagDetailResponse> {
  if (!id) {
    return { ok: false, error: { code: 'INVALID_ID', message: 'tag id is required' } };
  }
  const status = id.endsWith('-active') || id.endsWith('-merged') || id.endsWith('-deprecated')
    ? (id.split('-').pop() as TagDetail['status'])
    : 'draft';
  return { ok: true, data: buildTagDetail(status), parentOptions: PARENT_OPTIONS };
}

export async function fetchParentTagOptions(): Promise<ParentTagOption[]> {
  return PARENT_OPTIONS;
}

export async function saveTag(payload: TagSavePayload): Promise<SaveTagResponse> {
  if (!payload.name || !payload.name.trim()) {
    return {
      ok: false,
      error: { code: 'VALIDATION_ERROR', fieldErrors: { name: '名称不能为空' } },
    };
  }
  if (saveMode === 'review') {
    return { ok: true, result: 'review', proposalId: 'prop-2026-1204-001' };
  }
  return { ok: true, result: 'active', tag: { id: 'tag-1001', status: 'active' } };
}
