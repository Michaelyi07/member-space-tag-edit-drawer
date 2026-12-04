// Shared types — the mock API layer implements the platform taxonomy contract so
// the real endpoints can drop in unchanged (see README "对接点").
export type TagStatus = 'draft' | 'active' | 'merged' | 'deprecated';

export interface HistoryEntry {
  id: string;
  time: string;
  operator: string;
  action: string;
}

/** GET /api/v1/taxonomy/tags/{id} (stubbed) */
export interface TagDetail {
  id: string;
  name: string;
  code: string;
  parentTagId: string | null;
  definition: string;
  aliases: string[];
  sortValue: number;
  status: TagStatus;
  referenceCount: number;
  history: HistoryEntry[];
}

export interface ParentTagOption {
  id: string;
  name: string;
  disabled?: boolean;
}

export interface TagSavePayload {
  name: string;
  /** omitted entirely when the tag is locked (active/merged/deprecated) */
  code?: string;
  parentTagId: string | null;
  definition: string;
  aliases: string[];
  sortValue: number;
}

/**
 * POST /api/v1/taxonomy/tags (stubbed). The client never guesses permission or
 * mode — it renders the prompt strictly from the response shape:
 *  - review   -> 「已提交复核」(with review queue link)
 *  - active   -> 「已生效」
 *  - failure  -> validation error re-opens the drawer with field errors kept
 */
export type SaveTagResponse =
  | { ok: true; result: 'review'; proposalId: string }
  | { ok: true; result: 'active'; tag: { id: string; status: 'active' } }
  | {
      ok: false;
      error: {
        code: string;
        message?: string;
        fieldErrors?: Partial<Record<keyof TagSavePayload, string>>;
      };
    };

export interface TagDetailResponse {
  ok: boolean;
  data?: TagDetail;
  parentOptions?: ParentTagOption[];
  error?: { code: string; message?: string };
}
