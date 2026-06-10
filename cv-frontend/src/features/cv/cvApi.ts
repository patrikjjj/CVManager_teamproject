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

export type PageResponse<T> = {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
};

export type CvSortBy = 'title' | 'ownerEmail' | 'updatedAt';
export type SortDirection = 'asc' | 'desc';

export type CvListParams = {
  ownerUserId?: number;
  archived?: boolean;
  page?: number;
  size?: number;
  sortBy?: CvSortBy;
  sortDirection?: SortDirection;
};

function buildCvListQuery(params: CvListParams = {}) {
  const query = new URLSearchParams();
  if (params.ownerUserId !== undefined) {
    query.set('ownerUserId', String(params.ownerUserId));
  }
  if (params.archived !== undefined) {
    query.set('archived', String(params.archived));
  }
  if (params.page !== undefined) {
    query.set('page', String(params.page));
  }
  if (params.size !== undefined) {
    query.set('size', String(params.size));
  }
  if (params.sortBy !== undefined) {
    query.set('sortBy', params.sortBy);
  }
  if (params.sortDirection !== undefined) {
    query.set('sortDirection', params.sortDirection);
  }
  return query.toString();
}

export function listCvs(params: CvListParams = {}) {
  const query = buildCvListQuery(params);
  return apiRequest<PageResponse<Cv>>(`/api/cvs${query ? `?${query}` : ''}`);
}

export function searchCvs(query: string, params: CvListParams = {}) {
  const search = new URLSearchParams(buildCvListQuery(params));
  search.set('q', query);
  return apiRequest<PageResponse<Cv>>(`/api/cvs/search?${search.toString()}`);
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
