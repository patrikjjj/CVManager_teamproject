import { apiRequest, apiRequestText, API_BASE_URL } from '../../app/apiClient';

export type Cv = {
  id: number;
  ownerUserId: number;
  ownerEmail: string;
  title: string;
  uploadedHtmlFilePath: string;
  createdAt: string;
  updatedAt: string;
};

export function listCvs() {
  return apiRequest<Cv[]>('/api/cvs');
}

export function searchCvs(query: string) {
  return apiRequest<Cv[]>(`/api/cvs/search?q=${encodeURIComponent(query)}`);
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
