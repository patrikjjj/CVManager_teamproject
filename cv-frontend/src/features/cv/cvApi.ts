import { apiRequest } from '../../app/apiClient';

export type PersonalDetails = {
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string;
};

export type EducationEntry = {
  institution?: string;
  degree?: string;
  field?: string;
  startYear?: number;
  endYear?: number;
};

export type WorkEntry = {
  employer?: string;
  title?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
};

export type SkillEntry = { name?: string; level?: string };
export type LanguageEntry = { name?: string; proficiency?: string };
export type LinkEntry = { label?: string; url?: string };

export type CvContent = {
  personalDetails?: PersonalDetails;
  summary?: string;
  education?: EducationEntry[];
  workExperience?: WorkEntry[];
  skills?: SkillEntry[];
  languages?: LanguageEntry[];
  links?: LinkEntry[];
};

export type Cv = {
  id: number;
  ownerUserId: number;
  ownerEmail: string;
  title: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  content?: CvContent;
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

export function getCv(id: string | number) {
  return apiRequest<Cv>(`/api/cvs/${id}`);
}

export function createCv(data: { title: string; content?: CvContent }) {
  return apiRequest<Cv>('/api/cvs', {
    method: 'POST',
    body: JSON.stringify(data)
  });
}

export function updateCvContent(id: number | string, content: CvContent) {
  return apiRequest<Cv>(`/api/cvs/${id}/content`, {
    method: 'PUT',
    body: JSON.stringify(content)
  });
}

export function archiveCv(id: number | string) {
  return apiRequest<Cv>(`/api/cvs/${id}/archive`, { method: 'POST' });
}

export function restoreCv(id: number | string) {
  return apiRequest<Cv>(`/api/cvs/${id}/restore`, { method: 'POST' });
}

export function deleteCv(id: number | string) {
  return apiRequest<void>(`/api/cvs/${id}`, { method: 'DELETE' });
}
