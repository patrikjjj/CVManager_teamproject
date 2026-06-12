import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { FormField, TextInput } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { DEFAULT_RUNTIME_SETTINGS, getRuntimeSettings } from '../../app/settingsApi';
import { getCurrentUser } from '../auth/authStore';
import { AiSuggestion, CvSection, evaluateFit, improveSection, parseSectionEntries, parseSummarySuggestion, updateSuggestionStatus } from '../ai/aiApi';
import { RoleEvaluationButton } from '../ai/RoleEvaluationButton';
import { FieldDef, SectionImproveModal } from '../ai/SectionImproveModal';
import { SummaryImproveModal } from '../ai/SummaryImproveModal';
import { CvDocument, CvPaperPreview } from './CvDocument';
import {
  Cv, CvContent, EducationEntry, WorkEntry, SkillEntry, LanguageEntry, LinkEntry,
  createCv, deleteCv, getCv, listCvs, updateCvContent, updateCvTitle, updateEducationSection, updateLanguagesSection,
  updateLinksSection, updateSkillsSection, updateSummarySection, updateWorkExperienceSection
} from './cvApi';
import { cvAccentOptions, getStoredCvAccent, saveStoredCvAccent } from './cvTheme';
import type { CvAccent } from './cvTheme';

function emptyContent(): CvContent {
  return {
    personalDetails: { fullName: '', email: '', phone: '', location: '' },
    summary: '',
    education: [],
    workExperience: [],
    skills: [],
    languages: [],
    links: []
  };
}

function update<T>(setter: React.Dispatch<React.SetStateAction<T[]>>, i: number, patch: Partial<T>) {
  setter(prev => prev.map((entry, idx) => idx === i ? { ...entry, ...patch } : entry));
}

type EditableSection = 'summary' | 'education' | 'workExperience' | 'skills' | 'languages' | 'links';

const sectionLabels: Record<EditableSection, string> = {
  summary: 'Summary',
  education: 'Education',
  workExperience: 'Work Experience',
  skills: 'Skills',
  languages: 'Languages',
  links: 'Links'
};

// Editor is split into tabs (Basics + the six editable sections). 'preview' is a
// mobile-only tab; on desktop the live preview sits in its own column.
type TabId = 'basics' | EditableSection;
type ActiveTab = TabId | 'preview';

const TAB_ORDER: TabId[] = ['basics', 'summary', 'workExperience', 'education', 'skills', 'languages', 'links'];

const tabLabels: Record<TabId, string> = {
  basics: 'Basics',
  summary: 'Summary',
  workExperience: 'Work experience',
  education: 'Education',
  skills: 'Skills',
  languages: 'Languages',
  links: 'Links'
};

// Editor sections the AI backend can improve, mapped to the backend's section keys.
// Languages/links have no AI action yet.
const aiSectionMap: Partial<Record<EditableSection, CvSection>> = {
  summary: 'summary',
  workExperience: 'work_experience',
  education: 'education',
  skills: 'skills'
};

// Per-section field definitions for the structured-list preview modal (Work/Education/Skills).
// Summary is a single text field and uses its own before/after modal.
const sectionFieldDefs: Partial<Record<EditableSection, FieldDef[]>> = {
  education: [
    { key: 'institution', label: 'Institution' },
    { key: 'degree', label: 'Degree' },
    { key: 'field', label: 'Field' },
    { key: 'startYear', label: 'Start year' },
    { key: 'endYear', label: 'End year' }
  ],
  workExperience: [
    { key: 'title', label: 'Title' },
    { key: 'employer', label: 'Employer' },
    { key: 'startDate', label: 'Start date' },
    { key: 'endDate', label: 'End date' },
    { key: 'description', label: 'Description' }
  ],
  skills: [
    { key: 'name', label: 'Skill' },
    { key: 'level', label: 'Level' }
  ]
};

const AUTOSAVE_DELAY_MS = 1000;
const DRAFT_TITLE = 'Untitled CV';

type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'paused' | 'error';

function text(value?: string) {
  return value?.trim() ?? '';
}

function hasValue(value: unknown) {
  if (typeof value === 'string') return text(value).length > 0;
  if (typeof value === 'number') return Number.isFinite(value);
  return value !== null && value !== undefined;
}

function hasEntryValue(entry: object) {
  return Object.values(entry as Record<string, unknown>).some(hasValue);
}

function compactEntries<T extends object>(entries?: T[]) {
  return (entries ?? []).filter(hasEntryValue);
}

function normalizeAutosaveContent(content: CvContent): CvContent {
  const personalDetails = content.personalDetails;
  const hasPersonalDetails = Boolean(personalDetails && (
    text(personalDetails.fullName) ||
    text(personalDetails.email) ||
    text(personalDetails.phone) ||
    text(personalDetails.location)
  ));

  return {
    personalDetails: hasPersonalDetails ? personalDetails : undefined,
    summary: content.summary ?? '',
    education: compactEntries(content.education),
    workExperience: compactEntries(content.workExperience),
    skills: compactEntries(content.skills),
    languages: compactEntries(content.languages),
    links: compactEntries(content.links)
  };
}

function autosaveContentSnapshot(content: CvContent) {
  return JSON.stringify(normalizeAutosaveContent(content));
}

function autosaveTitle(title: string) {
  return text(title) || DRAFT_TITLE;
}

function hasDraftInput(title: string, content: CvContent) {
  const normalized = normalizeAutosaveContent(content);
  return Boolean(
    text(title) ||
    normalized.personalDetails ||
    text(normalized.summary) ||
    (normalized.education?.length ?? 0) > 0 ||
    (normalized.workExperience?.length ?? 0) > 0 ||
    (normalized.skills?.length ?? 0) > 0 ||
    (normalized.languages?.length ?? 0) > 0 ||
    (normalized.links?.length ?? 0) > 0
  );
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

// Field-level validation for the Basics personal details, mirroring the autosave
// rules so the same problems surface under the relevant input instead of only in
// the top autosave status line.
function basicsFieldErrors(content: CvContent): { fullName?: string; email?: string } {
  const pd = content.personalDetails;
  const errors: { fullName?: string; email?: string } = {};
  if (!pd) return errors;
  const anyFilled = Boolean(text(pd.fullName) || text(pd.email) || text(pd.phone) || text(pd.location));
  if (!anyFilled) return errors;
  if (!text(pd.fullName)) errors.fullName = 'Full name is required.';
  if (!text(pd.email)) errors.email = 'Email is required.';
  else if (!isValidEmail(text(pd.email))) errors.email = 'Enter a valid email address.';
  return errors;
}

// Per-entry field validation for the list sections, mirroring the autosave rules
// so the same problems surface inline under the offending input instead of only in
// the top status line. Entries with no values at all are dropped on save, so they
// raise no errors.
function eduEntryError(entry: EducationEntry): { institution?: string; degree?: string; field?: string } {
  const e: { institution?: string; degree?: string; field?: string } = {};
  if (!hasEntryValue(entry)) return e;
  if (!text(entry.institution)) e.institution = 'Institution is required.';
  if (!text(entry.degree)) e.degree = 'Degree is required.';
  if (!text(entry.field)) e.field = 'Field is required.';
  return e;
}

function workEntryError(entry: WorkEntry): { title?: string; employer?: string } {
  const e: { title?: string; employer?: string } = {};
  if (!hasEntryValue(entry)) return e;
  if (!text(entry.title)) e.title = 'Title is required.';
  if (!text(entry.employer)) e.employer = 'Employer is required.';
  return e;
}

function skillEntryError(entry: SkillEntry): { name?: string } {
  const e: { name?: string } = {};
  if (!hasEntryValue(entry)) return e;
  if (!text(entry.name)) e.name = 'Skill name is required.';
  return e;
}

function langEntryError(entry: LanguageEntry): { name?: string } {
  const e: { name?: string } = {};
  if (!hasEntryValue(entry)) return e;
  if (!text(entry.name)) e.name = 'Language name is required.';
  return e;
}

function linkEntryError(entry: LinkEntry): { label?: string; url?: string } {
  const e: { label?: string; url?: string } = {};
  if (!hasEntryValue(entry)) return e;
  if (!text(entry.label)) e.label = 'Label is required.';
  if (!text(entry.url)) e.url = 'URL is required.';
  else if (!isHttpUrl(text(entry.url))) e.url = 'Use a valid http or https URL.';
  return e;
}

function hasErrors(obj: object) {
  return Object.keys(obj).length > 0;
}

// First tab (in display order) whose fields fail validation, so saving can take the
// user straight to the highlighted input.
function firstErroredTab(content: CvContent): TabId | null {
  if (hasErrors(basicsFieldErrors(content))) return 'basics';
  if ((content.summary ?? '').length > 5000) return 'summary';
  if ((content.workExperience ?? []).some(entry => hasErrors(workEntryError(entry)))) return 'workExperience';
  if ((content.education ?? []).some(entry => hasErrors(eduEntryError(entry)))) return 'education';
  if ((content.skills ?? []).some(entry => hasErrors(skillEntryError(entry)))) return 'skills';
  if ((content.languages ?? []).some(entry => hasErrors(langEntryError(entry)))) return 'languages';
  if ((content.links ?? []).some(entry => hasErrors(linkEntryError(entry)))) return 'links';
  return null;
}

function autosaveValidationMessage(content: CvContent) {
  const personalDetails = content.personalDetails;
  if (personalDetails) {
    if (!text(personalDetails.fullName) || !text(personalDetails.email)) {
      return 'Full name and email are required before autosave can update basics.';
    }
    if (!isValidEmail(text(personalDetails.email))) {
      return 'Use a valid email address before autosave can update basics.';
    }
  }

  if ((content.summary ?? '').length > 5000) {
    return 'Summary must be 5000 characters or fewer before autosave can run.';
  }

  if (content.education?.some(entry => !text(entry.institution) || !text(entry.degree) || !text(entry.field))) {
    return 'Complete institution, degree, and field before autosave can update education.';
  }

  if (content.workExperience?.some(entry => !text(entry.employer) || !text(entry.title))) {
    return 'Complete employer and title before autosave can update work experience.';
  }

  if (content.skills?.some(entry => !text(entry.name))) {
    return 'Complete each skill name before autosave can update skills.';
  }

  if (content.languages?.some(entry => !text(entry.name))) {
    return 'Complete each language name before autosave can update languages.';
  }

  if (content.links?.some(entry => !text(entry.label) || !text(entry.url) || !isHttpUrl(text(entry.url)))) {
    return 'Complete each link with a label and http or https URL before autosave can update links.';
  }

  return '';
}

export function CvEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;
  const currentUser = getCurrentUser();

  const isDesktop = useMediaQuery('(min-width: 980px)');
  const [activeTab, setActiveTab] = useState<ActiveTab>('basics');

  const [title, setTitle] = useState('');
  const [content, setContent] = useState<CvContent>(emptyContent());
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [savingSection, setSavingSection] = useState<EditableSection | ''>('');
  const [persistedCvId, setPersistedCvId] = useState<string | null>(id ?? null);
  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>('idle');
  const [autosaveMessage, setAutosaveMessage] = useState('');
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<EditableSection, string>>>({});
  const [sectionNotices, setSectionNotices] = useState<Partial<Record<EditableSection, string>>>({});
  const [error, setError] = useState('');

  const [aiEnabled, setAiEnabled] = useState(DEFAULT_RUNTIME_SETTINGS.aiEnabled);
  const [maxCvsPerUser, setMaxCvsPerUser] = useState(DEFAULT_RUNTIME_SETTINGS.maxCvsPerUser);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [totalCvsForUser, setTotalCvsForUser] = useState(0);
  const [aiBusySection, setAiBusySection] = useState<EditableSection | ''>('');
  const [suggestions, setSuggestions] = useState<Partial<Record<EditableSection, AiSuggestion>>>({});
  const [improveModalSection, setImproveModalSection] = useState<EditableSection | ''>('');
  const [applyingId, setApplyingId] = useState<number | null>(null);
  const [evaluation, setEvaluation] = useState<AiSuggestion | null>(null);
  const [evalRole, setEvalRole] = useState('');
  const [evalRunning, setEvalRunning] = useState(false);
  const [railNotice, setRailNotice] = useState('');
  const [railError, setRailError] = useState('');
  const [cvAccent, setCvAccent] = useState<CvAccent>(() => (id ? getStoredCvAccent(id) : 'blue'));

  const lastSavedTitleRef = useRef('');
  const lastSavedContentRef = useRef(autosaveContentSnapshot(emptyContent()));
  const autosaveInFlightRef = useRef(false);
  const autosaveQueuedRef = useRef(false);
  const cancelInProgressRef = useRef(false);
  const initialRouteCvIdRef = useRef(id ?? null);
  const initialTitleRef = useRef('');
  const initialContentRef = useRef<CvContent>(emptyContent());
  const latestDraftRef = useRef({
    cvId: id ?? null,
    title: '',
    content: emptyContent()
  });
  const currentCvId = persistedCvId ?? id ?? '';

  function handleAccentChange(accent: CvAccent) {
    setCvAccent(accent);
    if (currentCvId) {
      saveStoredCvAccent(currentCvId, accent);
    }
  }

  function cvAccentPicker() {
    return (
      <fieldset className="cv-accent-picker compact" aria-label="Live preview color">
        <legend>CV color</legend>
        <div className="cv-accent-options">
          {cvAccentOptions.map((option) => (
            <label key={option.value} className={`cv-accent-option ${option.value}`}>
              <input
                type="radio"
                name="editor-cv-accent"
                value={option.value}
                checked={cvAccent === option.value}
                onChange={() => handleAccentChange(option.value)}
              />
              <span className="cv-accent-swatch" aria-hidden="true" />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  useEffect(() => {
    if (!isEdit) {
      setTitle('');
      setContent(emptyContent());
      setLoading(false);
      setPersistedCvId(null);
      initialRouteCvIdRef.current = null;
      initialTitleRef.current = '';
      initialContentRef.current = emptyContent();
      lastSavedTitleRef.current = '';
      lastSavedContentRef.current = autosaveContentSnapshot(emptyContent());
      setAutosaveStatus('idle');
      setAutosaveMessage('');
      setCvAccent('blue');
      return;
    }

    getCv(id!)
      .then(cv => {
        const loadedContent = { ...emptyContent(), ...cv.content };
        setTitle(cv.title);
        setContent(loadedContent);
        setPersistedCvId(String(cv.id));
        initialRouteCvIdRef.current = String(cv.id);
        initialTitleRef.current = cv.title;
        initialContentRef.current = loadedContent;
        setCvAccent(getStoredCvAccent(cv.id));
        lastSavedTitleRef.current = cv.title;
        lastSavedContentRef.current = autosaveContentSnapshot(loadedContent);
        setAutosaveStatus('saved');
        setAutosaveMessage('Saved');
        setLoading(false);
      })
      .catch(() => {
        setError('Could not load CV');
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    let active = true;
    getRuntimeSettings()
      .then((settings) => {
        if (active) {
          setAiEnabled(settings.aiEnabled);
          setMaxCvsPerUser(settings.maxCvsPerUser);
        }
      })
      .catch(() => {
        if (active) {
          setAiEnabled(DEFAULT_RUNTIME_SETTINGS.aiEnabled);
          setMaxCvsPerUser(DEFAULT_RUNTIME_SETTINGS.maxCvsPerUser);
        }
      })
      .finally(() => { if (active) setSettingsLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;

    if (!currentUser?.userId) {
      setTotalCvsForUser(0);
      return () => {
        active = false;
      };
    }

    Promise.all([
      listCvs({ ownerUserId: currentUser.userId, archived: false, page: 1, size: 1 }),
      listCvs({ ownerUserId: currentUser.userId, archived: true, page: 1, size: 1 })
    ])
      .then(([activePage, archivedPage]) => {
        if (active) {
          setTotalCvsForUser(activePage.totalItems + archivedPage.totalItems);
        }
      })
      .catch(() => {
        // Keep the last known count if the background refresh fails.
      });

    return () => {
      active = false;
    };
  }, [currentUser?.userId]);

  useEffect(() => {
    latestDraftRef.current = { cvId: currentCvId || null, title, content };
  }, [currentCvId, title, content]);

  // The preview tab only exists on mobile; fall back to Basics when widening to desktop.
  useEffect(() => {
    if (isDesktop && activeTab === 'preview') {
      setActiveTab('basics');
    }
  }, [isDesktop, activeTab]);

  useEffect(() => {
    if (loading || cancelling || cancelInProgressRef.current) return;
    if (!currentCvId && !hasDraftInput(title, content)) {
      setAutosaveStatus('idle');
      setAutosaveMessage('');
      return;
    }

    const timer = window.setTimeout(() => {
      void runAutosave();
    }, AUTOSAVE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [currentCvId, title, content, loading, totalCvsForUser, maxCvsPerUser]);

  async function runAutosave() {
    if (cancelInProgressRef.current) {
      return;
    }

    if (autosaveInFlightRef.current) {
      autosaveQueuedRef.current = true;
      return;
    }

    autosaveInFlightRef.current = true;

    try {
      const draft = latestDraftRef.current;
      if (!draft.cvId && !hasDraftInput(draft.title, draft.content)) {
        setAutosaveStatus('idle');
        setAutosaveMessage('');
        return;
      }

      const titleToSave = autosaveTitle(draft.title);
      if (titleToSave.length > 255) {
        setAutosaveStatus('paused');
        setAutosaveMessage('Title must be 255 characters or fewer before autosave can run.');
        return;
      }

      let targetCvId = draft.cvId;
      const normalizedContent = normalizeAutosaveContent(draft.content);
      const contentSnapshot = JSON.stringify(normalizedContent);
      const titleChanged = titleToSave !== lastSavedTitleRef.current;
      const contentChanged = contentSnapshot !== lastSavedContentRef.current;

      if (!targetCvId && totalCvsForUser >= maxCvsPerUser) {
        setAutosaveStatus('paused');
        setAutosaveMessage(`You reached the CV limit. Admin settings allow up to ${maxCvsPerUser} CVs per user.`);
        return;
      }

      if (!targetCvId) {
        setAutosaveStatus('saving');
        setAutosaveMessage('Saving...');
        const created = await createCv({ title: titleToSave });
        targetCvId = String(created.id);
        latestDraftRef.current.cvId = targetCvId;
        setPersistedCvId(targetCvId);
        saveStoredCvAccent(targetCvId, cvAccent);
        lastSavedTitleRef.current = created.title;
        if (!text(draft.title)) {
          setTitle(created.title);
        }
      } else if (titleChanged) {
        setAutosaveStatus('saving');
        setAutosaveMessage('Saving...');
        const updated = await updateCvTitle(targetCvId, titleToSave);
        lastSavedTitleRef.current = updated.title;
        if (!text(draft.title)) {
          setTitle(updated.title);
        }
      }

      if (contentChanged) {
        const validationMessage = autosaveValidationMessage(normalizedContent);
        if (validationMessage) {
          setAutosaveStatus('paused');
          // Problems are now shown inline under the offending fields (with the tab
          // flagged), so keep the top status terse and point the user there rather
          // than repeating the full sentence. Fall back to the sentence for the few
          // checks that have no inline field (e.g. an over-long summary).
          const erroredTab = firstErroredTab(normalizedContent);
          setAutosaveMessage(erroredTab ? `Not saved — check the highlighted ${tabLabels[erroredTab]} fields.` : validationMessage);
          return;
        }

        setAutosaveStatus('saving');
        setAutosaveMessage('Saving...');
        await updateCvContent(targetCvId, normalizedContent);
        lastSavedContentRef.current = contentSnapshot;
      }

      setAutosaveStatus('saved');
      setAutosaveMessage('Saved');
    } catch (ex) {
      setAutosaveStatus('error');
      setAutosaveMessage(ex instanceof Error ? ex.message : 'Autosave failed');
    } finally {
      autosaveInFlightRef.current = false;
      if (autosaveQueuedRef.current && !cancelInProgressRef.current) {
        autosaveQueuedRef.current = false;
        window.setTimeout(() => {
          void runAutosave();
        }, AUTOSAVE_DELAY_MS);
      } else {
        autosaveQueuedRef.current = false;
      }
    }
  }

  async function waitForAutosaveToSettle() {
    let attempts = 0;
    while (autosaveInFlightRef.current && attempts < 40) {
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 50);
      });
      attempts += 1;
    }
  }

  async function handleCancel() {
    if (cancelling) return;

    setCancelling(true);
    setError('');
    cancelInProgressRef.current = true;
    autosaveQueuedRef.current = false;

    try {
      await waitForAutosaveToSettle();

      const currentDraftId = latestDraftRef.current.cvId ?? persistedCvId ?? id ?? null;
      const draft = latestDraftRef.current;

      if (!initialRouteCvIdRef.current) {
        const hasChanges = Boolean(currentDraftId) || hasDraftInput(draft.title, draft.content);
        if (hasChanges && currentDraftId) {
          await deleteCv(currentDraftId);
        }
        navigate('/');
        return;
      }

      const originalTitle = initialTitleRef.current;
      const originalContent = initialContentRef.current;
      const normalizedOriginalContent = normalizeAutosaveContent(originalContent);
      const originalContentSnapshot = JSON.stringify(normalizedOriginalContent);

      const titleChanged = lastSavedTitleRef.current !== originalTitle;
      const contentChanged = lastSavedContentRef.current !== originalContentSnapshot;

      if (titleChanged) {
        await updateCvTitle(initialRouteCvIdRef.current, originalTitle);
      }

      if (contentChanged) {
        await updateCvContent(initialRouteCvIdRef.current, normalizedOriginalContent);
      }

      setTitle(originalTitle);
      setContent(originalContent);
      setPersistedCvId(initialRouteCvIdRef.current);
      latestDraftRef.current = {
        cvId: initialRouteCvIdRef.current,
        title: originalTitle,
        content: originalContent
      };
      lastSavedTitleRef.current = originalTitle;
      lastSavedContentRef.current = autosaveContentSnapshot(originalContent);
      setAutosaveStatus('saved');
      setAutosaveMessage('Changes discarded');

      navigate(`/cvs/${initialRouteCvIdRef.current}`);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Cancel failed');
      cancelInProgressRef.current = false;
      setCancelling(false);
    }
  }

  const pd = content.personalDetails ?? {};
  const setPd = (patch: Partial<typeof pd>) =>
    setContent(c => ({ ...c, personalDetails: { ...c.personalDetails, ...patch } }));
  const basicsErrors = basicsFieldErrors(content);

  const edu = content.education ?? [];
  const setEdu = (fn: React.SetStateAction<EducationEntry[]>) =>
    setContent(c => ({ ...c, education: typeof fn === 'function' ? fn(c.education ?? []) : fn }));

  const work = content.workExperience ?? [];
  const setWork = (fn: React.SetStateAction<WorkEntry[]>) =>
    setContent(c => ({ ...c, workExperience: typeof fn === 'function' ? fn(c.workExperience ?? []) : fn }));

  const skills = content.skills ?? [];
  const setSkills = (fn: React.SetStateAction<SkillEntry[]>) =>
    setContent(c => ({ ...c, skills: typeof fn === 'function' ? fn(c.skills ?? []) : fn }));

  const langs = content.languages ?? [];
  const setLangs = (fn: React.SetStateAction<LanguageEntry[]>) =>
    setContent(c => ({ ...c, languages: typeof fn === 'function' ? fn(c.languages ?? []) : fn }));

  const links = content.links ?? [];
  const setLinks = (fn: React.SetStateAction<LinkEntry[]>) =>
    setContent(c => ({ ...c, links: typeof fn === 'function' ? fn(c.links ?? []) : fn }));

  function updateContentFromResponse(cv: Cv) {
    const updatedContent = { ...emptyContent(), ...cv.content };
    setContent(updatedContent);
    lastSavedTitleRef.current = cv.title;
    lastSavedContentRef.current = autosaveContentSnapshot(updatedContent);
    setAutosaveStatus('saved');
    setAutosaveMessage('Saved');
  }

  async function handleSectionAi(section: EditableSection) {
    setRailNotice('');
    setRailError('');
    setSectionErrors(current => ({ ...current, [section]: '' }));
    setSectionNotices(current => ({ ...current, [section]: '' }));

    if (!aiEnabled) {
      setSectionNotices(current => ({ ...current, [section]: 'AI actions are disabled by the administrator.' }));
      return;
    }
    if (!currentCvId) {
      setSectionNotices(current => ({ ...current, [section]: 'Save the CV first to use AI on this section.' }));
      return;
    }
    const backendSection = aiSectionMap[section];
    if (!backendSection) {
      setSectionNotices(current => ({
        ...current,
        [section]: `AI improvement isn't available for ${sectionLabels[section]} yet.`
      }));
      return;
    }

    setAiBusySection(section);
    try {
      const suggestion = await improveSection(Number(currentCvId), backendSection);
      setSuggestions(current => ({ ...current, [section]: suggestion }));
      // Every AI improvement is reviewed in a preview modal before it touches the form.
      setImproveModalSection(section);
    } catch (ex) {
      setSectionErrors(current => ({
        ...current,
        [section]: ex instanceof Error ? ex.message : 'AI request failed'
      }));
    } finally {
      setAiBusySection('');
    }
  }

  async function acceptSuggestion(section: EditableSection, suggestion: AiSuggestion) {
    if (!currentCvId) return;
    setApplyingId(suggestion.id);
    setSectionErrors(current => ({ ...current, [section]: '' }));
    try {
      await updateSuggestionStatus(Number(currentCvId), suggestion.id, 'ACCEPTED');
      // The backend overwrote the section; reload the CV so the form reflects it.
      const cv = await getCv(currentCvId);
      updateContentFromResponse(cv);
      setSuggestions(current => ({ ...current, [section]: undefined }));
      setImproveModalSection(current => (current === section ? '' : current));
      setSectionNotices(current => ({ ...current, [section]: `${sectionLabels[section]} updated from the AI suggestion.` }));
    } catch (ex) {
      setSectionErrors(current => ({
        ...current,
        [section]: ex instanceof Error ? ex.message : 'Could not apply suggestion'
      }));
    } finally {
      setApplyingId(null);
    }
  }

  async function dismissSuggestion(section: EditableSection, suggestion: AiSuggestion) {
    if (!currentCvId) return;
    try {
      await updateSuggestionStatus(Number(currentCvId), suggestion.id, 'DISMISSED');
    } catch {
      // Dismiss is best-effort; drop it from the UI regardless.
    }
    setSuggestions(current => ({ ...current, [section]: undefined }));
    setImproveModalSection(current => (current === section ? '' : current));
  }

  async function handleRoleEval(role: string) {
    setRailError('');
    setRailNotice('');
    if (!aiEnabled) {
      setRailNotice('AI actions are disabled by the administrator.');
      return;
    }
    if (!currentCvId) {
      setRailNotice('Save the CV first to use AI on it.');
      return;
    }
    setEvalRunning(true);
    setEvaluation(null);
    try {
      const suggestion = await evaluateFit(Number(currentCvId), role);
      setEvaluation(suggestion);
      setEvalRole(role);
    } catch (ex) {
      setRailError(ex instanceof Error ? ex.message : 'Role evaluation failed');
    } finally {
      setEvalRunning(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const titleToSave = autosaveTitle(title);
      if (titleToSave.length > 255) {
        throw new Error('Title must be 255 characters or fewer.');
      }

      const normalizedContent = normalizeAutosaveContent(content);
      const validationMessage = autosaveValidationMessage(normalizedContent);
      if (validationMessage) {
        // Every problem is now flagged inline under the offending field. Jump to the
        // first tab that has an error so the user lands on the highlighted input
        // instead of hunting for it from a banner at the top.
        const erroredTab = firstErroredTab(normalizedContent);
        if (erroredTab) {
          setActiveTab(erroredTab);
          setSaving(false);
          return;
        }
        throw new Error(validationMessage);
      }

      let targetCvId = currentCvId;
      if (!targetCvId) {
        if (totalCvsForUser >= maxCvsPerUser) {
          setSaving(false);
          return;
        }

        const cv = await createCv({ title: titleToSave });
        targetCvId = String(cv.id);
        setPersistedCvId(targetCvId);
        lastSavedTitleRef.current = cv.title;
        if (!text(title)) {
          setTitle(cv.title);
        }
      } else if (titleToSave !== lastSavedTitleRef.current) {
        const updated = await updateCvTitle(targetCvId, titleToSave);
        lastSavedTitleRef.current = updated.title;
        if (!text(title)) {
          setTitle(updated.title);
        }
      }

      const contentSnapshot = JSON.stringify(normalizedContent);
      if (contentSnapshot !== lastSavedContentRef.current) {
        await updateCvContent(targetCvId, normalizedContent);
        lastSavedContentRef.current = contentSnapshot;
      }

      setAutosaveStatus('saved');
      setAutosaveMessage('Saved');
      navigate(`/cvs/${targetCvId}`);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Save failed');
      setSaving(false);
    }
  }

  if (loading) return <LoadingState />;

  const tabHasError: Record<TabId, boolean> = {
    basics: hasErrors(basicsErrors),
    summary: (content.summary ?? '').length > 5000,
    workExperience: work.some(entry => hasErrors(workEntryError(entry))),
    education: edu.some(entry => hasErrors(eduEntryError(entry))),
    skills: skills.some(entry => hasErrors(skillEntryError(entry))),
    languages: langs.some(entry => hasErrors(langEntryError(entry))),
    links: links.some(entry => hasErrors(linkEntryError(entry)))
  };

  const basicsDone = Boolean(pd.fullName || pd.email || pd.phone || pd.location);
  const completion: Record<TabId, boolean> = {
    basics: basicsDone,
    summary: Boolean((content.summary ?? '').trim()),
    workExperience: work.length > 0,
    education: edu.length > 0,
    skills: skills.length > 0,
    languages: langs.length > 0,
    links: links.length > 0
  };

  function autosaveIndicator() {
    if (autosaveStatus === 'idle') return null;
    const icon = autosaveStatus === 'saved' ? 'check' : 'clock';

    return (
      <span className={`autosave-status ${autosaveStatus}`} title={autosaveMessage}>
        <Icon name={icon} size={14} strokeWidth={2.2} />
        {autosaveMessage}
      </span>
    );
  }

  function aiButton(section: EditableSection) {
    const busy = aiBusySection === section;
    return (
      <Button
        type="button"
        variant="soft"
        className="small"
        onClick={() => handleSectionAi(section)}
        disabled={settingsLoading || !aiEnabled || busy}
        title={!aiEnabled && !settingsLoading ? 'AI actions are disabled by the administrator' : undefined}
      >
        <Icon name="spark" size={14} /> {busy ? 'Improving...' : 'Improve with AI'}
      </Button>
    );
  }

  function sectionActions(section: EditableSection) {
    // Saving is automatic; only the AI action remains in a section header.
    if (!aiSectionMap[section]) return null;
    return <div className="section-actions">{aiButton(section)}</div>;
  }

  // The section's current form entries, used as the "before" column in the preview modal.
  function currentEntries(section: EditableSection): Record<string, unknown>[] {
    if (section === 'education') return edu as unknown as Record<string, unknown>[];
    if (section === 'workExperience') return work as unknown as Record<string, unknown>[];
    if (section === 'skills') return skills as unknown as Record<string, unknown>[];
    return [];
  }

  function feedback(section: EditableSection) {
    const suggestion = suggestions[section];
    if (!sectionErrors[section] && !sectionNotices[section] && !suggestion) return null;
    return (
      <div className="section-feedback">
        {sectionErrors[section] ? <ErrorMessage message={sectionErrors[section] as string} /> : null}
        {sectionNotices[section] ? <p className="notice-message">{sectionNotices[section]}</p> : null}
        {suggestion ? (
          <div className="ai-suggestion">
            <div className="ai-suggestion-head">
              <Icon name="spark" size={14} />
              <strong>AI suggestion ready</strong>
              <span className="muted">Review before applying</span>
            </div>
            <p className="ai-suggestion-text">
              {section === 'summary'
                ? 'The AI rewrote your summary and explained why.'
                : `The AI reorganised your ${sectionLabels[section].toLowerCase()} into structured fields.`}
            </p>
            <div className="section-actions">
              <Button type="button" onClick={() => setImproveModalSection(section)}>
                Review AI changes
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => dismissSuggestion(section, suggestion)}
                disabled={applyingId === suggestion.id}
              >
                Dismiss
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <form className="editor-section" onSubmit={handleSubmit}>
      <header className="editor-head">
        <div>
          <div className="crumbs">
            <Link to="/">CVs</Link>
            <Icon name="chevR" size={11} strokeWidth={2.2} />
            <span>{currentCvId ? title || 'CV' : 'New CV'}</span>
          </div>
          <h2>{currentCvId ? 'Edit CV' : 'Create a new CV'}</h2>
        </div>
        <div className="page-actions">
          {autosaveIndicator()}
          <RoleEvaluationButton
            aiEnabled={aiEnabled}
            settingsLoading={settingsLoading}
            canRun={Boolean(currentCvId)}
            running={evalRunning}
            evaluation={evaluation?.suggestedText ?? ''}
            evaluationRole={evalRole}
            onEvaluate={handleRoleEval}
          />
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              void handleCancel();
            }}
            disabled={saving || cancelling}
          >
            Cancel
          </button>
          <Button type="submit" disabled={saving || cancelling}>
            {saving ? 'Saving...' : currentCvId ? 'Save and view' : 'Create CV'}
          </Button>
        </div>
      </header>

      {error ? <ErrorMessage message={error} /> : null}
      {railError ? <ErrorMessage message={railError} /> : null}
      {railNotice ? <p className="notice-message">{railNotice}</p> : null}

      <div className={`editor-layout${isDesktop ? '' : ' stacked'}`}>
        <div className="editor-pane">
          <div className="editor-tabs" role="tablist" aria-label="CV sections">
            {TAB_ORDER.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                className={`editor-tab${activeTab === tab ? ' active' : ''}${tabHasError[tab] ? ' has-error' : ''}`}
                onClick={() => setActiveTab(tab)}
              >
                <span className={`tab-dot${tabHasError[tab] ? ' error' : completion[tab] ? ' done' : ''}`}>
                  {tabHasError[tab]
                    ? <Icon name="alert" size={11} strokeWidth={2.6} />
                    : completion[tab] ? <Icon name="check" size={10} strokeWidth={3} /> : null}
                </span>
                {tabLabels[tab]}
              </button>
            ))}
            {!isDesktop ? (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'preview'}
                className={`editor-tab${activeTab === 'preview' ? ' active' : ''}`}
                onClick={() => setActiveTab('preview')}
              >
                <Icon name="eye" size={15} /> Preview
              </button>
            ) : null}
          </div>

          <div className="editor-panel" role="tabpanel">
            {activeTab === 'basics' ? (
              <section className="form-card">
                <div className="form-card-head">
                  <h3>Basics</h3>
                </div>
                <FormField label="CV title" htmlFor="cv-title" required>
                  <TextInput
                    id="cv-title"
                    value={title}
                    maxLength={255}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Frontend Developer CV"
                  />
                </FormField>
                <div className="field-grid" style={{ marginTop: 14 }}>
                  <div className="full">
                    <FormField label="Full name" htmlFor="pd-name" error={basicsErrors.fullName}>
                      <TextInput
                        id="pd-name"
                        value={pd.fullName ?? ''}
                        onChange={e => setPd({ fullName: e.target.value })}
                        placeholder="John Smith"
                        aria-invalid={basicsErrors.fullName ? true : undefined}
                      />
                    </FormField>
                  </div>
                  <FormField label="Email" htmlFor="pd-email" error={basicsErrors.email}>
                    <TextInput
                      id="pd-email"
                      type="email"
                      value={pd.email ?? ''}
                      onChange={e => setPd({ email: e.target.value })}
                      placeholder="name@example.com"
                      aria-invalid={basicsErrors.email ? true : undefined}
                    />
                  </FormField>
                  <FormField label="Phone" htmlFor="pd-phone">
                    <TextInput
                      id="pd-phone"
                      type="tel"
                      value={pd.phone ?? ''}
                      onChange={e => setPd({ phone: e.target.value })}
                      placeholder="+1 555 123 4567"
                    />
                  </FormField>
                  <div className="full">
                    <FormField label="Location" htmlFor="pd-location">
                      <TextInput
                        id="pd-location"
                        value={pd.location ?? ''}
                        onChange={e => setPd({ location: e.target.value })}
                        placeholder="New York, NY"
                      />
                    </FormField>
                  </div>
                </div>
              </section>
            ) : null}

            {activeTab === 'summary' ? (
              <section className="form-card">
                <div className="form-card-head">
                  <h3>Summary</h3>
                  {sectionActions('summary')}
                </div>
                <textarea
                  className="text-input"
                  rows={5}
                  value={content.summary ?? ''}
                  onChange={e => setContent(c => ({ ...c, summary: e.target.value }))}
                  placeholder="2–4 sentences on your experience, core stack, and what you're looking for."
                />
                <span className="form-hint">Mention years of experience, core stack, and what you're looking for.</span>
                {feedback('summary')}
              </section>
            ) : null}

            {activeTab === 'workExperience' ? (
              <>
                <RepeatableCard
                  title="Work experience"
                  items={work}
                  entryLabel="Experience"
                  onAdd={() => setWork(prev => [...prev, {}])}
                  onRemove={i => setWork(prev => prev.filter((_, idx) => idx !== i))}
                  headerActions={sectionActions('workExperience')}
                  renderItem={(entry, i) => {
                    const errs = workEntryError(entry);
                    return (
                    <>
                      <div className="field-grid">
                        <FormField label="Title" htmlFor={`work-title-${i}`} error={errs.title}>
                          <TextInput id={`work-title-${i}`} value={entry.title ?? ''} onChange={e => update(setWork, i, { title: e.target.value })} placeholder="Software Engineer" aria-invalid={errs.title ? true : undefined} />
                        </FormField>
                        <FormField label="Employer" htmlFor={`work-employer-${i}`} error={errs.employer}>
                          <TextInput id={`work-employer-${i}`} value={entry.employer ?? ''} onChange={e => update(setWork, i, { employer: e.target.value })} placeholder="Acme Inc." aria-invalid={errs.employer ? true : undefined} />
                        </FormField>
                        <FormField label="Start date" htmlFor={`work-start-${i}`}>
                          <TextInput id={`work-start-${i}`} value={entry.startDate ?? ''} onChange={e => update(setWork, i, { startDate: e.target.value })} placeholder="Jan 2022" />
                        </FormField>
                        <FormField label="End date" htmlFor={`work-end-${i}`}>
                          <TextInput id={`work-end-${i}`} value={entry.endDate ?? ''} onChange={e => update(setWork, i, { endDate: e.target.value })} placeholder="Present" />
                        </FormField>
                      </div>
                      <label className="form-field" htmlFor={`work-desc-${i}`}>
                        <span>Description</span>
                        <textarea
                          id={`work-desc-${i}`}
                          className="text-input"
                          rows={2}
                          value={entry.description ?? ''}
                          onChange={e => update(setWork, i, { description: e.target.value })}
                          placeholder="Built and maintained customer-facing web applications."
                        />
                      </label>
                    </>
                    );
                  }}
                />
                {feedback('workExperience')}
              </>
            ) : null}

            {activeTab === 'education' ? (
              <>
                <RepeatableCard
                  title="Education"
                  items={edu}
                  entryLabel="Education"
                  onAdd={() => setEdu(prev => [...prev, {}])}
                  onRemove={i => setEdu(prev => prev.filter((_, idx) => idx !== i))}
                  headerActions={sectionActions('education')}
                  renderItem={(entry, i) => {
                    const errs = eduEntryError(entry);
                    return (
                    <>
                      <div className="full">
                        <FormField label="Institution" htmlFor={`edu-inst-${i}`} error={errs.institution}>
                          <TextInput id={`edu-inst-${i}`} value={entry.institution ?? ''} onChange={e => update(setEdu, i, { institution: e.target.value })} placeholder="University of Example" aria-invalid={errs.institution ? true : undefined} />
                        </FormField>
                      </div>
                      <div className="field-grid">
                        <FormField label="Degree" htmlFor={`edu-degree-${i}`} error={errs.degree}>
                          <TextInput id={`edu-degree-${i}`} value={entry.degree ?? ''} onChange={e => update(setEdu, i, { degree: e.target.value })} placeholder="Bachelor of Science" aria-invalid={errs.degree ? true : undefined} />
                        </FormField>
                        <FormField label="Field" htmlFor={`edu-field-${i}`} error={errs.field}>
                          <TextInput id={`edu-field-${i}`} value={entry.field ?? ''} onChange={e => update(setEdu, i, { field: e.target.value })} placeholder="Computer Science" aria-invalid={errs.field ? true : undefined} />
                        </FormField>
                        <FormField label="Start year" htmlFor={`edu-start-${i}`}>
                          <TextInput id={`edu-start-${i}`} value={entry.startYear ?? ''} onChange={e => update(setEdu, i, { startYear: e.target.value || undefined })} placeholder="2020" />
                        </FormField>
                        <FormField label="End year" htmlFor={`edu-end-${i}`}>
                          <TextInput id={`edu-end-${i}`} value={entry.endYear ?? ''} onChange={e => update(setEdu, i, { endYear: e.target.value || undefined })} placeholder="2024" />
                        </FormField>
                      </div>
                    </>
                    );
                  }}
                />
                {feedback('education')}
              </>
            ) : null}

            {activeTab === 'skills' ? (
              <>
                <RepeatableCard
                  title="Skills"
                  items={skills}
                  entryLabel="Skill"
                  onAdd={() => setSkills(prev => [...prev, {}])}
                  onRemove={i => setSkills(prev => prev.filter((_, idx) => idx !== i))}
                  headerActions={sectionActions('skills')}
                  renderItem={(entry, i) => {
                    const errs = skillEntryError(entry);
                    return (
                    <div className="field-grid">
                      <FormField label="Skill" htmlFor={`skill-name-${i}`} error={errs.name}>
                        <TextInput id={`skill-name-${i}`} value={entry.name ?? ''} onChange={e => update(setSkills, i, { name: e.target.value })} placeholder="JavaScript" aria-invalid={errs.name ? true : undefined} />
                      </FormField>
                      <FormField label="Level" htmlFor={`skill-level-${i}`}>
                        <TextInput id={`skill-level-${i}`} value={entry.level ?? ''} onChange={e => update(setSkills, i, { level: e.target.value })} placeholder="Advanced" />
                      </FormField>
                    </div>
                    );
                  }}
                />
                {feedback('skills')}
              </>
            ) : null}

            {activeTab === 'languages' ? (
              <>
                <RepeatableCard
                  title="Languages"
                  items={langs}
                  entryLabel="Language"
                  onAdd={() => setLangs(prev => [...prev, {}])}
                  onRemove={i => setLangs(prev => prev.filter((_, idx) => idx !== i))}
                  headerActions={sectionActions('languages')}
                  renderItem={(entry, i) => {
                    const errs = langEntryError(entry);
                    return (
                    <div className="field-grid">
                      <FormField label="Language" htmlFor={`lang-name-${i}`} error={errs.name}>
                        <TextInput id={`lang-name-${i}`} value={entry.name ?? ''} onChange={e => update(setLangs, i, { name: e.target.value })} placeholder="English" aria-invalid={errs.name ? true : undefined} />
                      </FormField>
                      <FormField label="Proficiency" htmlFor={`lang-prof-${i}`}>
                        <TextInput id={`lang-prof-${i}`} value={entry.proficiency ?? ''} onChange={e => update(setLangs, i, { proficiency: e.target.value })} placeholder="Fluent" />
                      </FormField>
                    </div>
                    );
                  }}
                />
                {feedback('languages')}
              </>
            ) : null}

            {activeTab === 'links' ? (
              <>
                <RepeatableCard
                  title="Links"
                  items={links}
                  entryLabel="Link"
                  onAdd={() => setLinks(prev => [...prev, {}])}
                  onRemove={i => setLinks(prev => prev.filter((_, idx) => idx !== i))}
                  headerActions={sectionActions('links')}
                  renderItem={(entry, i) => {
                    const errs = linkEntryError(entry);
                    return (
                    <div className="field-grid">
                      <FormField label="Label" htmlFor={`link-label-${i}`} error={errs.label}>
                        <TextInput id={`link-label-${i}`} value={entry.label ?? ''} onChange={e => update(setLinks, i, { label: e.target.value })} placeholder="LinkedIn" aria-invalid={errs.label ? true : undefined} />
                      </FormField>
                      <FormField label="URL" htmlFor={`link-url-${i}`} error={errs.url}>
                        <TextInput id={`link-url-${i}`} value={entry.url ?? ''} onChange={e => update(setLinks, i, { url: e.target.value })} placeholder="https://linkedin.com/in/johnsmith" aria-invalid={errs.url ? true : undefined} />
                      </FormField>
                    </div>
                    );
                  }}
                />
                {feedback('links')}
              </>
            ) : null}

            {!isDesktop && activeTab === 'preview' ? (
              <div className="preview-stage editor-preview-mobile">
                {cvAccentPicker()}
                <CvDocument title={title || 'Untitled CV'} content={content} accent={cvAccent} />
              </div>
            ) : null}
          </div>
        </div>

        {isDesktop ? (
          <aside className="editor-preview" aria-label="Live CV preview">
            <div className="editor-preview-head">
              <span className="editor-preview-title">
                <Icon name="eye" size={14} />
                <span>Live preview</span>
              </span>
              {cvAccentPicker()}
            </div>
            <div className="editor-preview-body">
              <CvPaperPreview title={title || 'Untitled CV'} content={content} accent={cvAccent} />
            </div>
          </aside>
        ) : null}
      </div>

      {improveModalSection === 'summary' && suggestions.summary ? (() => {
        const parsed = parseSummarySuggestion(suggestions.summary.suggestedText);
        return (
          <SummaryImproveModal
            original={content.summary ?? ''}
            improved={parsed?.summary ?? suggestions.summary.suggestedText}
            rationale={parsed?.rationale ?? []}
            applying={applyingId === suggestions.summary.id}
            onAccept={() => acceptSuggestion('summary', suggestions.summary as AiSuggestion)}
            onClose={() => setImproveModalSection('')}
          />
        );
      })() : null}

      {improveModalSection && improveModalSection !== 'summary'
        && suggestions[improveModalSection] && sectionFieldDefs[improveModalSection] ? (
        <SectionImproveModal
          sectionLabel={sectionLabels[improveModalSection]}
          fields={sectionFieldDefs[improveModalSection] as FieldDef[]}
          before={currentEntries(improveModalSection)}
          after={parseSectionEntries((suggestions[improveModalSection] as AiSuggestion).suggestedText) ?? []}
          applying={applyingId === (suggestions[improveModalSection] as AiSuggestion).id}
          onAccept={() => acceptSuggestion(
            improveModalSection as EditableSection, suggestions[improveModalSection] as AiSuggestion)}
          onClose={() => setImproveModalSection('')}
        />
      ) : null}
    </form>
  );
}

type RepeatableCardProps<T> = {
  title: string;
  entryLabel: string;
  items: T[];
  onAdd: () => void;
  onRemove: (i: number) => void;
  headerActions?: ReactNode;
  renderItem: (item: T, i: number) => ReactNode;
};

function RepeatableCard<T>({ title, entryLabel, items, onAdd, onRemove, headerActions, renderItem }: RepeatableCardProps<T>) {
  return (
    <section className="form-card">
      <div className="form-card-head">
        <h3>{title}</h3>
        {headerActions}
      </div>
      {items.map((item, i) => (
        <div key={i} className="entry-card">
          <div className="entry-card-head">
            <strong>{entryLabel} {i + 1}</strong>
            <button type="button" className="icon-button danger sm" onClick={() => onRemove(i)} title={`Remove ${entryLabel.toLowerCase()}`} aria-label={`Remove ${entryLabel.toLowerCase()}`}>
              <Icon name="trash" size={15} />
            </button>
          </div>
          {renderItem(item, i)}
        </div>
      ))}
      <button type="button" className="add-entry" onClick={onAdd}>
        <Icon name="plus" size={15} strokeWidth={2.2} /> Add {entryLabel.toLowerCase()}
      </button>
    </section>
  );
}
