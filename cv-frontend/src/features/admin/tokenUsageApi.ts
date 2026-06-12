import { apiRequest } from '../../app/apiClient';

// Mirrors CvManager.Ai.Model.AiActionType (serialized as the enum name).
export type AiActionType =
  | 'IMPROVE_SUMMARY'
  | 'IMPROVE_EDUCATION'
  | 'IMPROVE_WORK_EXPERIENCE'
  | 'IMPROVE_SKILLS'
  | 'EVALUATE_FIT';

// Mirrors CvManager.Ai.Model.AiUsageStatus.
export type TokenUsageStatus = 'SUCCESS' | 'OVER_LIMIT' | 'BLOCKED';

export const ACTION_TYPES: AiActionType[] = [
  'IMPROVE_SUMMARY',
  'IMPROVE_EDUCATION',
  'IMPROVE_WORK_EXPERIENCE',
  'IMPROVE_SKILLS',
  'EVALUATE_FIT'
];

export const USAGE_STATUSES: TokenUsageStatus[] = ['SUCCESS', 'OVER_LIMIT', 'BLOCKED'];

export type LimitFlag = 'hard' | 'soft';

// Totals computed over the full filtered set on the backend (not just the returned page).
export type TokenUsageSummary = {
  totalRecords: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

export type TokenUsageStatusCounts = {
  success: number;
  overLimit: number;
  blocked: number;
};

// Per-user aggregate over the full filtered set. limitFlag is 'hard' if any call was
// blocked, 'soft' if any was served while over the limit, otherwise null.
export type TokenUsageUserRow = {
  userId: number;
  userEmail: string | null;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  limitFlag: LimitFlag | null;
};

export type TokenUsageModelBreakdown = {
  model: string;
  totalTokens: number;
};

// A single page of the per-user usage list, ordered by total tokens descending.
export type TokenUsageUserPage = {
  items: TokenUsageUserRow[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
};

export type TokenUsageReport = {
  summary: TokenUsageSummary;
  statusCounts: TokenUsageStatusCounts;
  topModels: TokenUsageModelBreakdown[];
  users: TokenUsageUserPage;
};

// Filters mirror the backend query parameters. userSearch matches the user's email
// (case-insensitive substring). The from/to window is half-open (from inclusive, to
// exclusive); callers pass ISO date strings. page/size control the user page only —
// summary and breakdowns always span the full filtered set.
export type TokenUsageQuery = {
  userSearch?: string;
  actionType?: AiActionType;
  model?: string;
  status?: TokenUsageStatus;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
};

export function getTokenUsage(query: TokenUsageQuery = {}) {
  const params = new URLSearchParams();

  if (query.userSearch) {
    params.set('userSearch', query.userSearch);
  }
  if (query.actionType) {
    params.set('actionType', query.actionType);
  }
  if (query.model) {
    params.set('model', query.model);
  }
  if (query.status) {
    params.set('status', query.status);
  }
  if (query.from) {
    params.set('from', query.from);
  }
  if (query.to) {
    params.set('to', query.to);
  }
  if (query.page != null) {
    params.set('page', String(query.page));
  }
  if (query.size != null) {
    params.set('size', String(query.size));
  }

  const queryString = params.toString();
  return apiRequest<TokenUsageReport>(`/api/admin/token-usage${queryString ? `?${queryString}` : ''}`);
}
