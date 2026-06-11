import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { FormField, TextInput } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { DEFAULT_RUNTIME_SETTINGS, getRuntimeSettings } from '../../app/settingsApi';
import { AiSuggestion, CvSection, evaluateFit, improveSection, parseSectionEntries, parseSummarySuggestion, updateSuggestionStatus } from '../ai/aiApi';
import { AiAssistantRail } from '../ai/AiAssistantRail';
import { FieldDef, SectionImproveModal } from '../ai/SectionImproveModal';
import { SummaryImproveModal } from '../ai/SummaryImproveModal';
import {
  Cv, CvContent, EducationEntry, WorkEntry, SkillEntry, LanguageEntry, LinkEntry,
  createCv, getCv, updateCvContent, updateEducationSection, updateLanguagesSection,
  updateLinksSection, updateSkillsSection, updateSummarySection, updateWorkExperienceSection
} from './cvApi';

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
    { key: 'level', label: 'Experience' }
  ]
};

const degreeOptions = ['Bachelor', 'Master', 'PhD'];
const languageOptions = ['Beginner', 'Intermediate', 'Fluent'];
const currentYear = new Date().getFullYear();
const yearOptions = Array.from({ length: currentYear + 5 - 1950 + 1 }, (_, index) => String(currentYear + 5 - index));
const skillYearOptions = Array.from({ length: 51 }, (_, index) => index);
const skillMonthOptions = Array.from({ length: 12 }, (_, index) => index);

function hasText(value: unknown) {
  return typeof value === 'string' ? value.trim().length > 0 : value !== undefined && value !== null;
}

function allComplete<T>(items: T[], isComplete: (item: T) => boolean) {
  return items.length > 0 && items.every(isComplete);
}

function formatSkillExperience(years: number, months: number) {
  const parts = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'month' : 'months'}`);
  return parts.join(' ');
}

function parseSkillExperience(value?: string) {
  const text = value ?? '';
  const years = Number(text.match(/(\d+)\s*years?/i)?.[1] ?? 0);
  const months = Number(text.match(/(\d+)\s*months?/i)?.[1] ?? 0);
  return { years, months };
}

export function CvEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;

  const [title, setTitle] = useState('');
  const [content, setContent] = useState<CvContent>(emptyContent());
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [savingSection, setSavingSection] = useState<EditableSection | ''>('');
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<EditableSection, string>>>({});
  const [sectionNotices, setSectionNotices] = useState<Partial<Record<EditableSection, string>>>({});
  const [error, setError] = useState('');

  const { aiEnabled, settingsLoading } = useRuntimeAiEnabled();
  const [aiBusySection, setAiBusySection] = useState<EditableSection | ''>('');
  const [suggestions, setSuggestions] = useState<Partial<Record<EditableSection, AiSuggestion>>>({});
  const [improveModalSection, setImproveModalSection] = useState<EditableSection | ''>('');
  const [applyingId, setApplyingId] = useState<number | null>(null);
  const [evaluation, setEvaluation] = useState<AiSuggestion | null>(null);
  const [evalRole, setEvalRole] = useState('');
  const [evalRunning, setEvalRunning] = useState(false);
  const [railNotice, setRailNotice] = useState('');
  const [railError, setRailError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    getCv(id!)
      .then(cv => {
        setTitle(cv.title);
        setContent({ ...emptyContent(), ...cv.content });
        setLoading(false);
      })
      .catch(() => setError('Could not load CV'));
  }, [id]);

  const pd = content.personalDetails ?? {};
  const setPd = (patch: Partial<typeof pd>) =>
    setContent(c => ({ ...c, personalDetails: { ...c.personalDetails, ...patch } }));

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

  function setSkillExperience(index: number, years: number, months: number) {
    update(setSkills, index, { level: formatSkillExperience(years, months) || undefined });
  }

  function updateContentFromResponse(cv: Cv) {
    setContent({ ...emptyContent(), ...cv.content });
  }

  async function handleSaveSection(section: EditableSection) {
    if (!isEdit || !id) return;

    setSavingSection(section);
    setSectionErrors(current => ({ ...current, [section]: '' }));
    setSectionNotices(current => ({ ...current, [section]: '' }));
    try {
      let updated: Cv;
      if (section === 'summary') {
        updated = await updateSummarySection(id, content.summary ?? '');
      } else if (section === 'education') {
        updated = await updateEducationSection(id, edu);
      } else if (section === 'workExperience') {
        updated = await updateWorkExperienceSection(id, work);
      } else if (section === 'skills') {
        updated = await updateSkillsSection(id, skills);
      } else if (section === 'languages') {
        updated = await updateLanguagesSection(id, langs);
      } else {
        updated = await updateLinksSection(id, links);
      }

      updateContentFromResponse(updated);
      setSectionNotices(current => ({ ...current, [section]: `${sectionLabels[section]} saved.` }));
    } catch (ex) {
      setSectionErrors(current => ({
        ...current,
        [section]: ex instanceof Error ? ex.message : `${sectionLabels[section]} save failed`
      }));
    } finally {
      setSavingSection('');
    }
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
    if (!isEdit || !id) {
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
      const suggestion = await improveSection(Number(id), backendSection);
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
    if (!id) return;
    setApplyingId(suggestion.id);
    setSectionErrors(current => ({ ...current, [section]: '' }));
    try {
      await updateSuggestionStatus(Number(id), suggestion.id, 'ACCEPTED');
      // The backend overwrote the section; reload the CV so the form reflects it.
      const cv = await getCv(id);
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
    if (!id) return;
    try {
      await updateSuggestionStatus(Number(id), suggestion.id, 'DISMISSED');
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
    if (!isEdit || !id) {
      setRailNotice('Save the CV first to use AI on it.');
      return;
    }
    setEvalRunning(true);
    setEvaluation(null);
    try {
      const suggestion = await evaluateFit(Number(id), role);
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
      if (isEdit) {
        await updateCvContent(id!, content);
        navigate(`/cvs/${id}`);
      } else {
        const cv = await createCv({ title, content });
        navigate(`/cvs/${cv.id}`);
      }
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Save failed');
      setSaving(false);
    }
  }

  if (loading) return <LoadingState />;

  const basicsDone = [pd.fullName, pd.email, pd.phone, pd.location].every(hasText);
  const workDone = allComplete(work, entry =>
    [entry.title, entry.employer, entry.startDate, entry.endDate, entry.description].every(hasText));
  const educationDone = allComplete(edu, entry =>
    [entry.institution, entry.degree, entry.field, entry.startYear, entry.endYear].every(hasText));
  const skillsDone = allComplete(skills, entry => [entry.name, entry.level].every(hasText));
  const languagesDone = allComplete(langs, entry => [entry.name, entry.proficiency].every(hasText));
  const linksDone = allComplete(links, entry => [entry.label, entry.url].every(hasText));
  const navSections: { id: string; label: string; done: boolean }[] = [
    { id: 'sec-basics', label: 'Basics', done: basicsDone },
    { id: 'sec-summary', label: 'Summary', done: Boolean((content.summary ?? '').trim()) },
    { id: 'sec-work', label: 'Work experience', done: workDone },
    { id: 'sec-education', label: 'Education', done: educationDone },
    { id: 'sec-skills', label: 'Skills', done: skillsDone },
    { id: 'sec-languages', label: 'Languages', done: languagesDone },
    { id: 'sec-links', label: 'Links', done: linksDone }
  ];

  function saveButton(section: EditableSection) {
    if (!isEdit) return null;
    return (
      <Button
        type="button"
        variant="secondary"
        onClick={() => handleSaveSection(section)}
        disabled={savingSection === section}
      >
        {savingSection === section ? 'Saving…' : 'Save'}
      </Button>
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
        <Icon name="spark" size={14} /> {busy ? 'Improving…' : 'Improve with AI'}
      </Button>
    );
  }

  function sectionActions(section: EditableSection) {
    return (
      <div className="section-actions">
        {aiButton(section)}
        {saveButton(section)}
      </div>
    );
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
            <span>{isEdit ? title || 'CV' : 'New CV'}</span>
          </div>
          <h2>{isEdit ? 'Edit CV' : 'Create a new CV'}</h2>
        </div>
        <div className="page-actions">
          <Link className="button secondary" to={isEdit ? `/cvs/${id}` : '/'}>
            Cancel
          </Link>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save all content' : 'Create CV'}
          </Button>
        </div>
      </header>

      <div className="editor-cols">
        <nav className="sec-nav" aria-label="CV sections">
          <span className="sec-nav-title">Sections</span>
          {navSections.map((s) => (
            <a key={s.id} className="sec-item" href={`#${s.id}`}>
              <span className={`sec-dot${s.done ? ' done' : ''}`}>
                {s.done ? <Icon name="check" size={10} strokeWidth={3} /> : null}
              </span>
              {s.label}
            </a>
          ))}
        </nav>

        <div className="editor-main">
          <section className="form-card" id="sec-basics">
            <div className="form-card-head">
              <h3>Basics</h3>
            </div>
            {!isEdit && (
              <FormField label="CV title" htmlFor="cv-title" required>
                <TextInput
                  id="cv-title"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="e.g. Frontend Developer CV"
                  required
                />
              </FormField>
            )}
            <div className="field-grid" style={{ marginTop: isEdit ? 0 : 14 }}>
              <div className="full">
                <FormField label="Full name" htmlFor="pd-name" required>
                  <TextInput
                    id="pd-name"
                    value={pd.fullName ?? ''}
                    onChange={e => setPd({ fullName: e.target.value })}
                    placeholder="John Smith"
                    required
                  />
                </FormField>
              </div>
              <FormField label="Email" htmlFor="pd-email" required>
                <TextInput
                  id="pd-email"
                  type="email"
                  value={pd.email ?? ''}
                  onChange={e => setPd({ email: e.target.value })}
                  placeholder="name@example.com"
                  required
                />
              </FormField>
              <FormField label="Phone" htmlFor="pd-phone" required>
                <TextInput
                  id="pd-phone"
                  type="tel"
                  value={pd.phone ?? ''}
                  onChange={e => setPd({ phone: e.target.value })}
                  placeholder="+1 555 123 4567"
                  required
                />
              </FormField>
              <div className="full">
                <FormField label="Location" htmlFor="pd-location" required>
                  <TextInput
                    id="pd-location"
                    value={pd.location ?? ''}
                    onChange={e => setPd({ location: e.target.value })}
                    placeholder="New York, NY"
                    required
                  />
                </FormField>
              </div>
            </div>
          </section>

          <section className="form-card" id="sec-summary">
            <div className="form-card-head">
              <h3>Summary</h3>
              {sectionActions('summary')}
            </div>
            <textarea
              className="text-input"
              rows={4}
              value={content.summary ?? ''}
              onChange={e => setContent(c => ({ ...c, summary: e.target.value }))}
              placeholder="2–4 sentences on your experience, core stack, and what you're looking for."
            />
            <span className="form-hint">Mention years of experience, core stack, and what you're looking for.</span>
            {feedback('summary')}
          </section>

          <RepeatableCard
            id="sec-work"
            title="Work experience"
            items={work}
            entryLabel="Experience"
            onAdd={() => setWork(prev => [...prev, {}])}
            onRemove={i => setWork(prev => prev.filter((_, idx) => idx !== i))}
            headerActions={sectionActions('workExperience')}
            renderItem={(entry, i) => (
              <>
                <div className="field-grid">
                  <FormField label="Title" htmlFor={`work-title-${i}`} required>
                    <TextInput id={`work-title-${i}`} value={entry.title ?? ''} onChange={e => update(setWork, i, { title: e.target.value })} placeholder="Software Engineer" required />
                  </FormField>
                  <FormField label="Employer" htmlFor={`work-employer-${i}`} required>
                    <TextInput id={`work-employer-${i}`} value={entry.employer ?? ''} onChange={e => update(setWork, i, { employer: e.target.value })} placeholder="Acme Inc." required />
                  </FormField>
                  <FormField label="Start date" htmlFor={`work-start-${i}`} required>
                    <TextInput id={`work-start-${i}`} type="month" value={entry.startDate ?? ''} onChange={e => update(setWork, i, { startDate: e.target.value })} required />
                  </FormField>
                  <FormField label="End date" htmlFor={`work-end-${i}`} required>
                    <div className="date-present-control">
                      <TextInput
                        id={`work-end-${i}`}
                        type="month"
                        value={entry.endDate === 'Present' ? '' : entry.endDate ?? ''}
                        onChange={e => update(setWork, i, { endDate: e.target.value })}
                        disabled={entry.endDate === 'Present'}
                        required={entry.endDate !== 'Present'}
                      />
                      <label className="inline-check">
                        <input
                          type="checkbox"
                          checked={entry.endDate === 'Present'}
                          onChange={e => update(setWork, i, { endDate: e.target.checked ? 'Present' : '' })}
                        />
                        Present
                      </label>
                    </div>
                  </FormField>
                </div>
                <label className="form-field" htmlFor={`work-desc-${i}`}>
                  <span>Description<span className="required-marker" aria-hidden="true">*</span></span>
                  <textarea
                    id={`work-desc-${i}`}
                    className="text-input"
                    rows={2}
                    value={entry.description ?? ''}
                    onChange={e => update(setWork, i, { description: e.target.value })}
                    placeholder="Built and maintained customer-facing web applications."
                    required
                  />
                </label>
              </>
            )}
          />
          {feedback('workExperience')}

          <RepeatableCard
            id="sec-education"
            title="Education"
            items={edu}
            entryLabel="Education"
            onAdd={() => setEdu(prev => [...prev, {}])}
            onRemove={i => setEdu(prev => prev.filter((_, idx) => idx !== i))}
            headerActions={sectionActions('education')}
            renderItem={(entry, i) => (
              <>
                <div className="full">
                  <FormField label="Institution" htmlFor={`edu-inst-${i}`} required>
                    <TextInput id={`edu-inst-${i}`} value={entry.institution ?? ''} onChange={e => update(setEdu, i, { institution: e.target.value })} placeholder="University of Example" required />
                  </FormField>
                </div>
                <div className="field-grid">
                  <fieldset className="choice-field">
                    <legend>Degree<span className="required-marker" aria-hidden="true">*</span></legend>
                    <div className="radio-row">
                      {degreeOptions.map(option => (
                        <label key={option} className="radio-pill">
                          <input
                            type="radio"
                            name={`edu-degree-${i}`}
                            value={option}
                            checked={entry.degree === option}
                            onChange={e => update(setEdu, i, { degree: e.target.value })}
                            required
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <FormField label="Field" htmlFor={`edu-field-${i}`} required>
                    <TextInput id={`edu-field-${i}`} value={entry.field ?? ''} onChange={e => update(setEdu, i, { field: e.target.value })} placeholder="Computer Science" required />
                  </FormField>
                  <FormField label="Start year" htmlFor={`edu-start-${i}`} required>
                    <select
                      id={`edu-start-${i}`}
                      className="text-input"
                      value={entry.startYear ?? ''}
                      onChange={e => update(setEdu, i, { startYear: e.target.value || undefined })}
                      required
                    >
                      <option value="">Select year</option>
                      {yearOptions.map(year => <option key={year} value={year}>{year}</option>)}
                    </select>
                  </FormField>
                  <FormField label="End year" htmlFor={`edu-end-${i}`} required>
                    <select
                      id={`edu-end-${i}`}
                      className="text-input"
                      value={entry.endYear ?? ''}
                      onChange={e => update(setEdu, i, { endYear: e.target.value || undefined })}
                      required
                    >
                      <option value="">Select year</option>
                      <option value="Present">Present</option>
                      {yearOptions.map(year => <option key={year} value={year}>{year}</option>)}
                    </select>
                  </FormField>
                </div>
              </>
            )}
          />
          {feedback('education')}

          <RepeatableCard
            id="sec-skills"
            title="Skills"
            items={skills}
            entryLabel="Skill"
            onAdd={() => setSkills(prev => [...prev, {}])}
            onRemove={i => setSkills(prev => prev.filter((_, idx) => idx !== i))}
            headerActions={sectionActions('skills')}
            renderItem={(entry, i) => (
              <div className="field-grid">
                <FormField label="Skill" htmlFor={`skill-name-${i}`} required>
                  <TextInput id={`skill-name-${i}`} value={entry.name ?? ''} onChange={e => update(setSkills, i, { name: e.target.value })} placeholder="JavaScript" required />
                </FormField>
                <fieldset className="choice-field">
                  <legend>Experience<span className="required-marker" aria-hidden="true">*</span></legend>
                  <div className="duration-grid">
                    <select
                      className="text-input"
                      value={parseSkillExperience(entry.level).years}
                      onChange={e => {
                        const current = parseSkillExperience(entry.level);
                        setSkillExperience(i, Number(e.target.value), current.months);
                      }}
                      required
                    >
                      {skillYearOptions.map(year => (
                        <option key={year} value={year}>{year} {year === 1 ? 'year' : 'years'}</option>
                      ))}
                    </select>
                    <select
                      className="text-input"
                      value={parseSkillExperience(entry.level).months}
                      onChange={e => {
                        const current = parseSkillExperience(entry.level);
                        setSkillExperience(i, current.years, Number(e.target.value));
                      }}
                      required
                    >
                      {skillMonthOptions.map(month => (
                        <option key={month} value={month}>{month} {month === 1 ? 'month' : 'months'}</option>
                      ))}
                    </select>
                  </div>
                </fieldset>
              </div>
            )}
          />
          {feedback('skills')}

          <RepeatableCard
            id="sec-languages"
            title="Languages"
            items={langs}
            entryLabel="Language"
            onAdd={() => setLangs(prev => [...prev, {}])}
            onRemove={i => setLangs(prev => prev.filter((_, idx) => idx !== i))}
            headerActions={sectionActions('languages')}
            renderItem={(entry, i) => (
              <div className="field-grid">
                <FormField label="Language" htmlFor={`lang-name-${i}`} required>
                  <TextInput id={`lang-name-${i}`} value={entry.name ?? ''} onChange={e => update(setLangs, i, { name: e.target.value })} placeholder="English" required />
                </FormField>
                <fieldset className="choice-field">
                  <legend>Proficiency<span className="required-marker" aria-hidden="true">*</span></legend>
                  <div className="radio-row">
                    {languageOptions.map(option => (
                      <label key={option} className="radio-pill">
                        <input
                          type="radio"
                          name={`lang-prof-${i}`}
                          value={option}
                          checked={entry.proficiency === option}
                          onChange={e => update(setLangs, i, { proficiency: e.target.value })}
                          required
                        />
                        {option}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            )}
          />
          {feedback('languages')}

          <RepeatableCard
            id="sec-links"
            title="Links"
            items={links}
            entryLabel="Link"
            onAdd={() => setLinks(prev => [...prev, {}])}
            onRemove={i => setLinks(prev => prev.filter((_, idx) => idx !== i))}
            headerActions={sectionActions('links')}
            renderItem={(entry, i) => (
              <div className="field-grid">
                <FormField label="Label" htmlFor={`link-label-${i}`} required>
                  <TextInput id={`link-label-${i}`} value={entry.label ?? ''} onChange={e => update(setLinks, i, { label: e.target.value })} placeholder="LinkedIn" required />
                </FormField>
                <FormField label="URL" htmlFor={`link-url-${i}`} required>
                  <TextInput id={`link-url-${i}`} type="url" value={entry.url ?? ''} onChange={e => update(setLinks, i, { url: e.target.value })} placeholder="https://linkedin.com/in/johnsmith" required />
                </FormField>
              </div>
            )}
          />
          {feedback('links')}

          {error ? <ErrorMessage message={error} /> : null}
          <div className="page-actions">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : isEdit ? 'Save all content' : 'Create CV'}
            </Button>
          </div>
        </div>

        <AiAssistantRail
          aiEnabled={aiEnabled}
          settingsLoading={settingsLoading}
          canRun={isEdit}
          summaryRunning={aiBusySection === 'summary'}
          evalRunning={evalRunning}
          evaluation={evaluation?.suggestedText ?? ''}
          evaluationRole={evalRole}
          onDismissEvaluation={() => setEvaluation(null)}
          notice={railNotice}
          error={railError}
          onImproveSummary={() => handleSectionAi('summary')}
          onEvaluateRole={handleRoleEval}
        />
      </div>

      <SectionImproveModals
        section={improveModalSection}
        suggestions={suggestions}
        summaryOriginal={content.summary ?? ''}
        currentEntries={currentEntries}
        applyingId={applyingId}
        onAccept={acceptSuggestion}
        onClose={() => setImproveModalSection('')}
      />
    </form>
  );
}

type RepeatableCardProps<T> = {
  id: string;
  title: string;
  entryLabel: string;
  items: T[];
  onAdd: () => void;
  onRemove: (i: number) => void;
  headerActions?: ReactNode;
  renderItem: (item: T, i: number) => ReactNode;
};

function RepeatableCard<T>({ id, title, entryLabel, items, onAdd, onRemove, headerActions, renderItem }: RepeatableCardProps<T>) {
  return (
    <section className="form-card" id={id}>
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

// Loads the runtime "AI enabled" flag once, falling back to the default if the request fails.
function useRuntimeAiEnabled() {
  const [aiEnabled, setAiEnabled] = useState(DEFAULT_RUNTIME_SETTINGS.aiEnabled);
  const [settingsLoading, setSettingsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getRuntimeSettings()
      .then((settings) => { if (active) setAiEnabled(settings.aiEnabled); })
      .catch(() => { if (active) setAiEnabled(DEFAULT_RUNTIME_SETTINGS.aiEnabled); })
      .finally(() => { if (active) setSettingsLoading(false); });
    return () => { active = false; };
  }, []);

  return { aiEnabled, settingsLoading };
}

function WorkFields({ entry, index, onChange }: {
  entry: WorkEntry;
  index: number;
  onChange: (patch: Partial<WorkEntry>) => void;
}) {
  return (
    <>
      <div className="field-grid">
        <FormField label="Title" htmlFor={`work-title-${index}`}>
          <TextInput id={`work-title-${index}`} value={entry.title ?? ''} onChange={e => onChange({ title: e.target.value })} placeholder="Software Engineer" />
        </FormField>
        <FormField label="Employer" htmlFor={`work-employer-${index}`}>
          <TextInput id={`work-employer-${index}`} value={entry.employer ?? ''} onChange={e => onChange({ employer: e.target.value })} placeholder="Acme Inc." />
        </FormField>
        <FormField label="Start date" htmlFor={`work-start-${index}`}>
          <TextInput id={`work-start-${index}`} value={entry.startDate ?? ''} onChange={e => onChange({ startDate: e.target.value })} placeholder="Jan 2022" />
        </FormField>
        <FormField label="End date" htmlFor={`work-end-${index}`}>
          <TextInput id={`work-end-${index}`} value={entry.endDate ?? ''} onChange={e => onChange({ endDate: e.target.value })} placeholder="Present" />
        </FormField>
      </div>
      <label className="form-field" htmlFor={`work-desc-${index}`}>
        <span>Description</span>
        <textarea
          id={`work-desc-${index}`}
          className="text-input"
          rows={2}
          value={entry.description ?? ''}
          onChange={e => onChange({ description: e.target.value })}
          placeholder="Built and maintained customer-facing web applications."
        />
      </label>
    </>
  );
}

function EducationFields({ entry, index, onChange }: {
  entry: EducationEntry;
  index: number;
  onChange: (patch: Partial<EducationEntry>) => void;
}) {
  return (
    <>
      <div className="full">
        <FormField label="Institution" htmlFor={`edu-inst-${index}`}>
          <TextInput id={`edu-inst-${index}`} value={entry.institution ?? ''} onChange={e => onChange({ institution: e.target.value })} placeholder="University of Example" />
        </FormField>
      </div>
      <div className="field-grid">
        <FormField label="Degree" htmlFor={`edu-degree-${index}`}>
          <TextInput id={`edu-degree-${index}`} value={entry.degree ?? ''} onChange={e => onChange({ degree: e.target.value })} placeholder="Bachelor of Science" />
        </FormField>
        <FormField label="Field" htmlFor={`edu-field-${index}`}>
          <TextInput id={`edu-field-${index}`} value={entry.field ?? ''} onChange={e => onChange({ field: e.target.value })} placeholder="Computer Science" />
        </FormField>
        <FormField label="Start year" htmlFor={`edu-start-${index}`}>
          <TextInput id={`edu-start-${index}`} value={entry.startYear ?? ''} onChange={e => onChange({ startYear: Number(e.target.value) || undefined })} placeholder="2020" />
        </FormField>
        <FormField label="End year" htmlFor={`edu-end-${index}`}>
          <TextInput id={`edu-end-${index}`} value={entry.endYear ?? ''} onChange={e => onChange({ endYear: Number(e.target.value) || undefined })} placeholder="2024" />
        </FormField>
      </div>
    </>
  );
}

function SkillFields({ entry, index, onChange }: {
  entry: SkillEntry;
  index: number;
  onChange: (patch: Partial<SkillEntry>) => void;
}) {
  return (
    <div className="field-grid">
      <FormField label="Skill" htmlFor={`skill-name-${index}`}>
        <TextInput id={`skill-name-${index}`} value={entry.name ?? ''} onChange={e => onChange({ name: e.target.value })} placeholder="JavaScript" />
      </FormField>
      <FormField label="Level" htmlFor={`skill-level-${index}`}>
        <TextInput id={`skill-level-${index}`} value={entry.level ?? ''} onChange={e => onChange({ level: e.target.value })} placeholder="Advanced" />
      </FormField>
    </div>
  );
}

function LanguageFields({ entry, index, onChange }: {
  entry: LanguageEntry;
  index: number;
  onChange: (patch: Partial<LanguageEntry>) => void;
}) {
  return (
    <div className="field-grid">
      <FormField label="Language" htmlFor={`lang-name-${index}`}>
        <TextInput id={`lang-name-${index}`} value={entry.name ?? ''} onChange={e => onChange({ name: e.target.value })} placeholder="English" />
      </FormField>
      <FormField label="Proficiency" htmlFor={`lang-prof-${index}`}>
        <TextInput id={`lang-prof-${index}`} value={entry.proficiency ?? ''} onChange={e => onChange({ proficiency: e.target.value })} placeholder="Fluent" />
      </FormField>
    </div>
  );
}

function LinkFields({ entry, index, onChange }: {
  entry: LinkEntry;
  index: number;
  onChange: (patch: Partial<LinkEntry>) => void;
}) {
  return (
    <div className="field-grid">
      <FormField label="Label" htmlFor={`link-label-${index}`}>
        <TextInput id={`link-label-${index}`} value={entry.label ?? ''} onChange={e => onChange({ label: e.target.value })} placeholder="LinkedIn" />
      </FormField>
      <FormField label="URL" htmlFor={`link-url-${index}`}>
        <TextInput id={`link-url-${index}`} value={entry.url ?? ''} onChange={e => onChange({ url: e.target.value })} placeholder="https://linkedin.com/in/johnsmith" />
      </FormField>
    </div>
  );
}

// Renders whichever AI review modal matches the open section: the summary before/after modal,
// or the structured-entry preview modal for work/education/skills.
function SectionImproveModals({
  section,
  suggestions,
  summaryOriginal,
  currentEntries,
  applyingId,
  onAccept,
  onClose
}: {
  section: EditableSection | '';
  suggestions: Partial<Record<EditableSection, AiSuggestion>>;
  summaryOriginal: string;
  currentEntries: (section: EditableSection) => Record<string, unknown>[];
  applyingId: number | null;
  onAccept: (section: EditableSection, suggestion: AiSuggestion) => void;
  onClose: () => void;
}) {
  if (section === 'summary' && suggestions.summary) {
    const suggestion = suggestions.summary;
    const parsed = parseSummarySuggestion(suggestion.suggestedText);
    return (
      <SummaryImproveModal
        original={summaryOriginal}
        improved={parsed?.summary ?? suggestion.suggestedText}
        rationale={parsed?.rationale ?? []}
        applying={applyingId === suggestion.id}
        onAccept={() => onAccept('summary', suggestion)}
        onClose={onClose}
      />
    );
  }

  if (section && section !== 'summary' && suggestions[section] && sectionFieldDefs[section]) {
    const suggestion = suggestions[section] as AiSuggestion;
    return (
      <SectionImproveModal
        sectionLabel={sectionLabels[section]}
        fields={sectionFieldDefs[section] as FieldDef[]}
        before={currentEntries(section)}
        after={parseSectionEntries(suggestion.suggestedText) ?? []}
        applying={applyingId === suggestion.id}
        onAccept={() => onAccept(section, suggestion)}
        onClose={onClose}
      />
    );
  }

  return null;
}
