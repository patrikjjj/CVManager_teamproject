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

export type CvSortBy = 'title' | 'updatedAt';
export type SortDirection = 'asc' | 'desc';

export type CvListParams = {
  ownerUserId?: number;
  archived?: boolean;
  page?: number;
  size?: number;
  sortBy?: CvSortBy;
  sortDirection?: SortDirection;
};

function decodeHtmlEntities(value?: string) {
  if (!value) {
    return value;
  }

  if (typeof document === 'undefined') {
    return value;
  }

  const textarea = document.createElement('textarea');
  textarea.innerHTML = value;
  return textarea.value;
}

function decodePersonalDetails(personalDetails?: PersonalDetails): PersonalDetails | undefined {
  if (!personalDetails) {
    return personalDetails;
  }

  return {
    fullName: decodeHtmlEntities(personalDetails.fullName),
    email: decodeHtmlEntities(personalDetails.email),
    phone: decodeHtmlEntities(personalDetails.phone),
    location: decodeHtmlEntities(personalDetails.location)
  };
}

function decodeEducation(entries?: EducationEntry[]) {
  return entries?.map((entry) => ({
    institution: decodeHtmlEntities(entry.institution),
    degree: decodeHtmlEntities(entry.degree),
    field: decodeHtmlEntities(entry.field),
    startYear: decodeHtmlEntities(entry.startYear),
    endYear: decodeHtmlEntities(entry.endYear)
  }));
}

function decodeWorkExperience(entries?: WorkEntry[]) {
  return entries?.map((entry) => ({
    employer: decodeHtmlEntities(entry.employer),
    title: decodeHtmlEntities(entry.title),
    startDate: decodeHtmlEntities(entry.startDate),
    endDate: decodeHtmlEntities(entry.endDate),
    description: decodeHtmlEntities(entry.description)
  }));
}

function decodeSkills(entries?: SkillEntry[]) {
  return entries?.map((entry) => ({
    name: decodeHtmlEntities(entry.name),
    level: decodeHtmlEntities(entry.level)
  }));
}

function decodeLanguages(entries?: LanguageEntry[]) {
  return entries?.map((entry) => ({
    name: decodeHtmlEntities(entry.name),
    proficiency: decodeHtmlEntities(entry.proficiency)
  }));
}

function decodeLinks(entries?: LinkEntry[]) {
  return entries?.map((entry) => ({
    label: decodeHtmlEntities(entry.label),
    url: decodeHtmlEntities(entry.url)
  }));
}

function normalizeCvContent(content?: CvContent): CvContent | undefined {
  if (!content) {
    return content;
  }

  return {
    personalDetails: decodePersonalDetails(content.personalDetails),
    summary: decodeHtmlEntities(content.summary),
    education: decodeEducation(content.education),
    workExperience: decodeWorkExperience(content.workExperience),
    skills: decodeSkills(content.skills),
    languages: decodeLanguages(content.languages),
    links: decodeLinks(content.links)
  };
}

function normalizeCv<T extends Cv | CvListItem>(cv: T): T {
  return {
    ...cv,
    title: decodeHtmlEntities(cv.title),
    content: 'content' in cv ? normalizeCvContent(cv.content) : undefined
  } as T;
}

function normalizePage(items: PageResponse<CvListItem>) {
  return {
    ...items,
    items: items.items.map(normalizeCv)
  };
}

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

export function listCvs(params: CvListParams) {
  const query = buildCvListQuery(params);
  return apiRequest<PageResponse<CvListItem>>(`/api/cvs${query ? `?${query}` : ''}`)
    .then(normalizePage);
}

export function searchCvs(query: string, params: CvListParams = {}) {
  const search = new URLSearchParams(buildCvListQuery(params));
  search.set('q', query);
  return apiRequest<PageResponse<CvListItem>>(`/api/cvs/search?${search.toString()}`)
    .then(normalizePage);
}

export function getCv(id: string | number) {
  return apiRequest<Cv>(`/api/cvs/${id}`).then(normalizeCv);
}

export function createCv(data: { title: string; content?: CvContent }) {
  return apiRequest<Cv>('/api/cvs', {
    method: 'POST',
    body: JSON.stringify(data)
  }).then(normalizeCv);
}

export function updateCvTitle(id: number | string, title: string) {
  return apiRequest<Cv>(`/api/cvs/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ title })
  }).then(normalizeCv);
}

export function updateCvContent(id: number | string, content: CvContent) {
  return apiRequest<Cv>(`/api/cvs/${id}/content`, {
    method: 'PUT',
    body: JSON.stringify(content)
  }).then(normalizeCv);
}

export function updateSummarySection(id: number | string, summary: string) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/summary`, {
    method: 'PUT',
    body: JSON.stringify({ summary })
  }).then(normalizeCv);
}

export function updateEducationSection(id: number | string, education: EducationEntry[]) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/education`, {
    method: 'PUT',
    body: JSON.stringify({ education })
  }).then(normalizeCv);
}

export function updateWorkExperienceSection(id: number | string, workExperience: WorkEntry[]) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/work-experience`, {
    method: 'PUT',
    body: JSON.stringify({ workExperience })
  }).then(normalizeCv);
}

export function updateSkillsSection(id: number | string, skills: SkillEntry[]) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/skills`, {
    method: 'PUT',
    body: JSON.stringify({ skills })
  }).then(normalizeCv);
}

export function updateLanguagesSection(id: number | string, languages: LanguageEntry[]) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/languages`, {
    method: 'PUT',
    body: JSON.stringify({ languages })
  }).then(normalizeCv);
}

export function updateLinksSection(id: number | string, links: LinkEntry[]) {
  return apiRequest<Cv>(`/api/cvs/${id}/sections/links`, {
    method: 'PUT',
    body: JSON.stringify({ links })
  }).then(normalizeCv);
}

export function archiveCv(id: number | string) {
  return apiRequest<Cv>(`/api/cvs/${id}/archive`, { method: 'POST' }).then(normalizeCv);
}

export function restoreCv(id: number | string) {
  return apiRequest<Cv>(`/api/cvs/${id}/restore`, { method: 'POST' }).then(normalizeCv);
}

export function deleteCv(id: number | string) {
  return apiRequest<void>(`/api/cvs/${id}`, { method: 'DELETE' });
}
