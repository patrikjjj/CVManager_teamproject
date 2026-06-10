import { apiRequest, apiRequestText, API_BASE_URL } from '../../app/apiClient';

export type Cv = {
  id: number;
  ownerUserId: number;
  ownerEmail: string;
  title: string;
  uploadedHtmlFilePath: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CvListParams = {
  ownerUserId?: number;
  archived?: boolean;
};

function buildCvListQuery(params: CvListParams = {}) {
  const query = new URLSearchParams();
  if (params.ownerUserId !== undefined) {
    query.set('ownerUserId', String(params.ownerUserId));
  }
  if (params.archived !== undefined) {
    query.set('archived', String(params.archived));
  }
  return query.toString();
}

export function listCvs(params: CvListParams = {}) {
  const query = buildCvListQuery(params);
  return apiRequest<Cv[]>(`/api/cvs${query ? `?${query}` : ''}`);
}

export function searchCvs(query: string, params: CvListParams = {}) {
  const search = new URLSearchParams(buildCvListQuery(params));
  search.set('q', query);
  return apiRequest<Cv[]>(`/api/cvs/search?${search.toString()}`);
}

export function getCv(id: string) {
  return apiRequest<Cv>(`/api/cvs/${id}`);
}

export function getCvHtmlUrl(id: number | string) {
  return `${API_BASE_URL}/api/cvs/${id}/html`;
}

export async function getCvHtml(id: number | string) {
  return apiRequestText(`/api/cvs/${id}/html`);
}

export function uploadCv(formData: FormData) {
  return apiRequest<Cv>('/api/cvs/upload', {
    method: 'POST',
    body: formData
  });
}

export function archiveCv(id: number | string) {
  return apiRequest<Cv>(`/api/cvs/${id}/archive`, {
    method: 'POST'
  });
}

export function restoreCv(id: number | string) {
  return apiRequest<Cv>(`/api/cvs/${id}/restore`, {
    method: 'POST'
  });
}

export function deleteCv(id: number | string) {
  return apiRequest<void>(`/api/cvs/${id}`, {
    method: 'DELETE'
  });
}
