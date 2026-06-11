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
