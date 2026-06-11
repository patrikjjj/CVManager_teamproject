import { apiRequest } from '../../app/apiClient';

export type AiSuggestion = {
  id: number;
  cvId: number;
  actionType: string;
  originalText: string;
  suggestedText: string;
  status: string;
  createdAt: string;
};

export type CvSection = 'summary' | 'education' | 'work_experience' | 'skills';

export type SuggestionStatus = 'PENDING' | 'ACCEPTED' | 'DISMISSED';

// Structured shape the backend asks the model to return for an EVALUATE_FIT action.
export type RoleEvaluation = {
  verdict: string;
  score: number | null;
  summary: string;
  strengths: string[];
  gaps: string[];
  recommendations: string[];
  quickWins: string[];
  betterFitRoles: string[];
};

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

// Parses the evaluation suggestion text into a structured result. Returns null when the
// text isn't the expected JSON object (e.g. an older free-text suggestion), so callers can
// fall back to rendering the raw text.
export function parseRoleEvaluation(text: string): RoleEvaluation | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const data = raw as Record<string, unknown>;
  if (typeof data.summary !== 'string' && typeof data.verdict !== 'string') return null;

  const scoreValue = Number(data.score);

  return {
    verdict: typeof data.verdict === 'string' ? data.verdict : '',
    score: Number.isFinite(scoreValue) ? Math.max(0, Math.min(100, Math.round(scoreValue))) : null,
    summary: typeof data.summary === 'string' ? data.summary : '',
    strengths: toStringArray(data.strengths),
    gaps: toStringArray(data.gaps),
    recommendations: toStringArray(data.recommendations),
    quickWins: toStringArray(data.quickWins),
    betterFitRoles: toStringArray(data.betterFitRoles)
  };
}

export type SummarySuggestion = {
  summary: string;
  rationale: string[];
};

// Parses a summary suggestion ({ "summary": ..., "rationale": [...] }). Returns null when the
// text isn't that shape (e.g. an older free-text suggestion) so callers can fall back to it.
export function parseSummarySuggestion(text: string): SummarySuggestion | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const data = raw as Record<string, unknown>;
  if (typeof data.summary !== 'string') return null;

  return { summary: data.summary, rationale: toStringArray(data.rationale) };
}

// Parses a structured section suggestion ({ "entries": [ ... ] }) into the proposed entries.
// Returns null when the text isn't that shape (e.g. the prose summary suggestion), so callers
// can fall back to the plain-text flow.
export function parseSectionEntries(text: string): Record<string, unknown>[] | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;

  const entries = (raw as Record<string, unknown>).entries;
  if (!Array.isArray(entries)) return null;

  return entries.filter((entry): entry is Record<string, unknown> =>
    Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry));
}

export function improveSection(cvId: number, section: CvSection) {
  return apiRequest<AiSuggestion>(`/api/cvs/${cvId}/ai-actions/improve-section`, {
    method: 'POST',
    body: JSON.stringify({ section })
  });
}

export function evaluateFit(cvId: number, jobPosition: string) {
  return apiRequest<AiSuggestion>(`/api/cvs/${cvId}/ai-actions/evaluate-fit`, {
    method: 'POST',
    body: JSON.stringify({ jobPosition })
  });
}

export function updateSuggestionStatus(cvId: number, suggestionId: number, status: SuggestionStatus) {
  return apiRequest<AiSuggestion>(`/api/cvs/${cvId}/ai-actions/suggestions/${suggestionId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
}

export function listSuggestions(cvId: number) {
  return apiRequest<AiSuggestion[]>(`/api/cvs/${cvId}/ai-actions/suggestions`);
}
