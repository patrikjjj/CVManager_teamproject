import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { FormField, TextInput } from '../../components/FormField';
import { PageHeader } from '../../components/PageHeader';
import { improveSummary } from '../ai/aiApi';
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
  const [summaryAiRunning, setSummaryAiRunning] = useState(false);
  const [summaryAiNotice, setSummaryAiNotice] = useState('');
  const [error, setError] = useState('');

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

  async function handleImproveSummary() {
    if (!isEdit || !id) return;

    setSummaryAiRunning(true);
    setSummaryAiNotice('');
    setSectionErrors(current => ({ ...current, summary: '' }));
    try {
      await improveSummary(Number(id));
      setSummaryAiNotice('Summary improvement suggestion created.');
    } catch (ex) {
      setSectionErrors(current => ({
        ...current,
        summary: ex instanceof Error ? ex.message : 'Improve summary failed'
      }));
    } finally {
      setSummaryAiRunning(false);
    }
  }

  function handleWorkDescriptionImproveSummary() {
    setSectionErrors(current => ({ ...current, workExperience: '' }));
    setSectionNotices(current => ({
      ...current,
      workExperience: 'Work experience description improvement is not implemented yet.'
    }));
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

  return (
    <section className="page-section narrow">
      <PageHeader title={isEdit ? 'Edit CV' : 'New CV'} />
      <form className="form-stack" onSubmit={handleSubmit}>

        {!isEdit && (
          <FormField label="Title" htmlFor="cv-title">
            <TextInput id="cv-title" value={title} onChange={e => setTitle(e.target.value)} />
          </FormField>
        )}

        <h3>Personal Details</h3>
        <FormField label="Full name" htmlFor="pd-name">
          <TextInput id="pd-name" value={pd.fullName ?? ''} onChange={e => setPd({ fullName: e.target.value })} />
        </FormField>
        <FormField label="Email" htmlFor="pd-email">
          <TextInput id="pd-email" value={pd.email ?? ''} onChange={e => setPd({ email: e.target.value })} />
        </FormField>
        <FormField label="Phone" htmlFor="pd-phone">
          <TextInput id="pd-phone" value={pd.phone ?? ''} onChange={e => setPd({ phone: e.target.value })} />
        </FormField>
        <FormField label="Location" htmlFor="pd-location">
          <TextInput id="pd-location" value={pd.location ?? ''} onChange={e => setPd({ location: e.target.value })} />
        </FormField>

        <div className="panel-header">
          <h3>Summary</h3>
          {isEdit ? (
            <div className="section-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={handleImproveSummary}
                disabled={summaryAiRunning}
              >
                {summaryAiRunning ? 'Improving...' : 'Improve summary'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleSaveSection('summary')}
                disabled={savingSection === 'summary'}
              >
                {savingSection === 'summary' ? 'Saving...' : 'Save Summary'}
              </Button>
            </div>
          ) : null}
        </div>
        <textarea
          className="text-input"
          rows={4}
          value={content.summary ?? ''}
          onChange={e => setContent(c => ({ ...c, summary: e.target.value }))}
        />
        {sectionErrors.summary ? <ErrorMessage message={sectionErrors.summary} /> : null}
        {sectionNotices.summary ? <p className="notice-message">{sectionNotices.summary}</p> : null}
        {summaryAiNotice ? <p className="notice-message">{summaryAiNotice}</p> : null}

        <SectionList
          title="Education"
          items={edu}
          onAdd={() => setEdu(prev => [...prev, {}])}
          onRemove={i => setEdu(prev => prev.filter((_, idx) => idx !== i))}
          headerActions={isEdit ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleSaveSection('education')}
              disabled={savingSection === 'education'}
            >
              {savingSection === 'education' ? 'Saving...' : 'Save Education'}
            </Button>
          ) : null}
          renderItem={(entry, i) => (
            <>
              <TextInput placeholder="Institution" value={entry.institution ?? ''} onChange={e => update(setEdu, i, { institution: e.target.value })} />
              <TextInput placeholder="Degree" value={entry.degree ?? ''} onChange={e => update(setEdu, i, { degree: e.target.value })} />
              <TextInput placeholder="Field" value={entry.field ?? ''} onChange={e => update(setEdu, i, { field: e.target.value })} />
              <TextInput placeholder="Start year" value={entry.startYear ?? ''} onChange={e => update(setEdu, i, { startYear: Number(e.target.value) || undefined })} />
              <TextInput placeholder="End year" value={entry.endYear ?? ''} onChange={e => update(setEdu, i, { endYear: Number(e.target.value) || undefined })} />
            </>
          )}
        />
        {sectionErrors.education ? <ErrorMessage message={sectionErrors.education} /> : null}
        {sectionNotices.education ? <p className="notice-message">{sectionNotices.education}</p> : null}

        <SectionList
          title="Work Experience"
          items={work}
          onAdd={() => setWork(prev => [...prev, {}])}
          onRemove={i => setWork(prev => prev.filter((_, idx) => idx !== i))}
          headerActions={isEdit ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleSaveSection('workExperience')}
              disabled={savingSection === 'workExperience'}
            >
              {savingSection === 'workExperience' ? 'Saving...' : 'Save Work Experience'}
            </Button>
          ) : null}
          renderItem={(entry, i) => (
            <>
              <TextInput placeholder="Employer" value={entry.employer ?? ''} onChange={e => update(setWork, i, { employer: e.target.value })} />
              <TextInput placeholder="Title" value={entry.title ?? ''} onChange={e => update(setWork, i, { title: e.target.value })} />
              <TextInput placeholder="Start date" value={entry.startDate ?? ''} onChange={e => update(setWork, i, { startDate: e.target.value })} />
              <TextInput placeholder="End date" value={entry.endDate ?? ''} onChange={e => update(setWork, i, { endDate: e.target.value })} />
              <textarea className="text-input" placeholder="Description" rows={2} value={entry.description ?? ''} onChange={e => update(setWork, i, { description: e.target.value })} />
              {isEdit ? (
                <Button type="button" variant="secondary" onClick={handleWorkDescriptionImproveSummary}>
                  Improve summary
                </Button>
              ) : null}
            </>
          )}
        />
        {sectionErrors.workExperience ? <ErrorMessage message={sectionErrors.workExperience} /> : null}
        {sectionNotices.workExperience ? <p className="notice-message">{sectionNotices.workExperience}</p> : null}

        <SectionList
          title="Skills"
          items={skills}
          onAdd={() => setSkills(prev => [...prev, {}])}
          onRemove={i => setSkills(prev => prev.filter((_, idx) => idx !== i))}
          headerActions={isEdit ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleSaveSection('skills')}
              disabled={savingSection === 'skills'}
            >
              {savingSection === 'skills' ? 'Saving...' : 'Save Skills'}
            </Button>
          ) : null}
          renderItem={(entry, i) => (
            <>
              <TextInput placeholder="Skill" value={entry.name ?? ''} onChange={e => update(setSkills, i, { name: e.target.value })} />
              <TextInput placeholder="Level" value={entry.level ?? ''} onChange={e => update(setSkills, i, { level: e.target.value })} />
            </>
          )}
        />
        {sectionErrors.skills ? <ErrorMessage message={sectionErrors.skills} /> : null}
        {sectionNotices.skills ? <p className="notice-message">{sectionNotices.skills}</p> : null}

        <SectionList
          title="Languages"
          items={langs}
          onAdd={() => setLangs(prev => [...prev, {}])}
          onRemove={i => setLangs(prev => prev.filter((_, idx) => idx !== i))}
          headerActions={isEdit ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleSaveSection('languages')}
              disabled={savingSection === 'languages'}
            >
              {savingSection === 'languages' ? 'Saving...' : 'Save Languages'}
            </Button>
          ) : null}
          renderItem={(entry, i) => (
            <>
              <TextInput placeholder="Language" value={entry.name ?? ''} onChange={e => update(setLangs, i, { name: e.target.value })} />
              <TextInput placeholder="Proficiency" value={entry.proficiency ?? ''} onChange={e => update(setLangs, i, { proficiency: e.target.value })} />
            </>
          )}
        />
        {sectionErrors.languages ? <ErrorMessage message={sectionErrors.languages} /> : null}
        {sectionNotices.languages ? <p className="notice-message">{sectionNotices.languages}</p> : null}

        <SectionList
          title="Links"
          items={links}
          onAdd={() => setLinks(prev => [...prev, {}])}
          onRemove={i => setLinks(prev => prev.filter((_, idx) => idx !== i))}
          headerActions={isEdit ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleSaveSection('links')}
              disabled={savingSection === 'links'}
            >
              {savingSection === 'links' ? 'Saving...' : 'Save Links'}
            </Button>
          ) : null}
          renderItem={(entry, i) => (
            <>
              <TextInput placeholder="Label" value={entry.label ?? ''} onChange={e => update(setLinks, i, { label: e.target.value })} />
              <TextInput placeholder="URL" value={entry.url ?? ''} onChange={e => update(setLinks, i, { url: e.target.value })} />
            </>
          )}
        />
        {sectionErrors.links ? <ErrorMessage message={sectionErrors.links} /> : null}
        {sectionNotices.links ? <p className="notice-message">{sectionNotices.links}</p> : null}

        {error ? <ErrorMessage message={error} /> : null}
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving...' : isEdit ? 'Save All Content' : 'Create CV'}
        </Button>
      </form>
    </section>
  );
}

type SectionListProps<T> = {
  title: string;
  items: T[];
  onAdd: () => void;
  onRemove: (i: number) => void;
  headerActions?: React.ReactNode;
  renderItem: (item: T, i: number) => React.ReactNode;
};

function SectionList<T>({ title, items, onAdd, onRemove, headerActions, renderItem }: SectionListProps<T>) {
  return (
    <div>
      <div className="panel-header">
        <h3>{title}</h3>
        <div className="section-actions">
          <Button type="button" variant="secondary" onClick={onAdd}>Add</Button>
          {headerActions}
        </div>
      </div>
      {items.map((item, i) => (
        <div key={i} className="entry-row">
          {renderItem(item, i)}
          <Button type="button" variant="secondary" onClick={() => onRemove(i)}>Remove</Button>
        </div>
      ))}
    </div>
  );
}
