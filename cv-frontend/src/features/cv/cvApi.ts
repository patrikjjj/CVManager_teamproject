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
  startYear?: string;
  endYear?: string;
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

export type CvListItem = Omit<Cv, 'content'>;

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
  return apiRequest<PageResponse<CvListItem>>(`/api/cvs${query ? `?${query}` : ''}`);
}

export function searchCvs(query: string, params: CvListParams = {}) {
  const search = new URLSearchParams(buildCvListQuery(params));
  search.set('q', query);
  return apiRequest<PageResponse<CvListItem>>(`/api/cvs/search?${search.toString()}`);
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

export function updateCvTitle(id: number | string, title: string) {
  return apiRequest<Cv>(`/api/cvs/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ title })
  });
}

export function updateCvContent(id: number | string, content: CvContent) {
  return apiRequest<Cv>(`/api/cvs/${id}/content`, {
    method: 'PUT',
    body: JSON.stringify(content)
  });
}

export function updateSummarySection(id: number | string, summary: string) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/summary`, {
    method: 'PUT',
    body: JSON.stringify({ summary })
  });
}

export function updateEducationSection(id: number | string, education: EducationEntry[]) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/education`, {
    method: 'PUT',
    body: JSON.stringify({ education })
  });
}

export function updateWorkExperienceSection(id: number | string, workExperience: WorkEntry[]) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/work-experience`, {
    method: 'PUT',
    body: JSON.stringify({ workExperience })
  });
}

export function updateSkillsSection(id: number | string, skills: SkillEntry[]) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/skills`, {
    method: 'PUT',
    body: JSON.stringify({ skills })
  });
}

export function updateLanguagesSection(id: number | string, languages: LanguageEntry[]) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/languages`, {
    method: 'PUT',
    body: JSON.stringify({ languages })
  });
}

export function updateLinksSection(id: number | string, links: LinkEntry[]) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/links`, {
    method: 'PUT',
    body: JSON.stringify({ links })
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
