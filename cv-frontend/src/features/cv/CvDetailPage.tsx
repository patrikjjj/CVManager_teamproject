import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { Icon } from '../../components/Icon';
import {
  Cv, CvContent, EducationEntry, LanguageEntry, LinkEntry, PersonalDetails, SkillEntry, WorkEntry,
  archiveCv, deleteCv, getCv, restoreCv
} from './cvApi';

export function CvDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [cv, setCv] = useState<Cv | null>(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [runningAction, setRunningAction] = useState('');

  useEffect(() => {
    if (!id) return;
    getCv(id)
      .then(setCv)
      .catch(() => setError('Could not load CV'));
  }, [id]);

  async function handleArchive() {
    if (!cv) return;
    setRunningAction('archive');
    setActionError('');
    try { setCv(await archiveCv(cv.id)); }
    catch (ex) { setActionError(ex instanceof Error ? ex.message : 'Archive failed'); }
    finally { setRunningAction(''); }
  }

  async function handleRestore() {
    if (!cv) return;
    setRunningAction('restore');
    setActionError('');
    try { setCv(await restoreCv(cv.id)); }
    catch (ex) { setActionError(ex instanceof Error ? ex.message : 'Restore failed'); }
    finally { setRunningAction(''); }
  }

  async function handleDelete() {
    if (!cv || !window.confirm('Permanently delete this CV?')) return;
    setRunningAction('delete');
    setActionError('');
    try {
      await deleteCv(cv.id);
      navigate('/');
    } catch (ex) {
      setActionError(ex instanceof Error ? ex.message : 'Delete failed');
      setRunningAction('');
    }
  }

  if (error) return <ErrorMessage message={error} />;
  if (!cv) return <LoadingState />;

  return (
    <section className="page-section preview-section">
      <header className="page-header">
        <div>
          <div className="crumbs">
            <Link to="/">CVs</Link>
            <Icon name="chevR" size={11} strokeWidth={2.2} />
            <span>{cv.title}</span>
          </div>
          <h2>{cv.title}</h2>
          <div className="detail-meta">
            <span className={`chip ${cv.isArchived ? '' : 'ok'}`}>{cv.isArchived ? 'Archived' : 'Active'}</span>
            <span className="muted">Owner: {cv.ownerEmail}</span>
          </div>
        </div>
        <div className="page-actions">
          <Link className="button primary" to={`/cvs/${cv.id}/edit`}>
            <Icon name="pen" size={15} /> Edit
          </Link>
          {cv.isArchived ? (
            <Button type="button" variant="secondary" onClick={handleRestore} disabled={runningAction === 'restore'}>
              {runningAction === 'restore' ? 'Restoring…' : 'Restore'}
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={handleArchive} disabled={runningAction === 'archive'}>
              {runningAction === 'archive' ? 'Archiving…' : 'Archive'}
            </Button>
          )}
          <Button type="button" variant="danger" onClick={handleDelete} disabled={runningAction === 'delete'}>
            {runningAction === 'delete' ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </header>

      {actionError ? <ErrorMessage message={actionError} /> : null}

      <div className="preview-stage">
        <CvDocument title={cv.title} content={cv.content} />
      </div>
    </section>
  );
}

function joinParts(parts: (string | number | undefined)[], separator = ' – ') {
  return parts.filter((part) => part !== undefined && part !== '' && part !== null).join(separator);
}

function CvDocument({ title, content }: { title: string; content?: CvContent }) {
  const pd = content?.personalDetails ?? {};
  const summary = content?.summary?.trim();
  const work = content?.workExperience ?? [];
  const education = content?.education ?? [];
  const skills = content?.skills ?? [];
  const languages = content?.languages ?? [];
  const links = content?.links ?? [];

  const hasMain = Boolean(summary) || work.length > 0 || education.length > 0;
  const hasSide = skills.length > 0 || languages.length > 0 || links.length > 0;
  const isEmpty = !hasMain && !hasSide && !pd.fullName && !pd.email && !pd.phone && !pd.location;

  if (isEmpty) {
    return (
      <div className="doc doc-empty">
        <p className="empty-state-title">This CV is empty</p>
        <p className="muted">Open the editor to add your details, experience, and skills.</p>
      </div>
    );
  }

  return (
    <article className="doc">
      <DocHeader title={title} personalDetails={pd} />

      <div className={hasSide ? 'doc-cols' : 'doc-cols single'}>
        <div className="doc-main">
          {summary ? (
            <DocSection title="Summary">
              <p className="doc-p">{summary}</p>
            </DocSection>
          ) : null}
          {work.length > 0 ? <WorkExperienceSection entries={work} /> : null}
          {education.length > 0 ? <EducationSection entries={education} /> : null}
        </div>

        {hasSide ? (
          <aside className="doc-side">
            {skills.length > 0 ? <SkillsSection skills={skills} /> : null}
            {languages.length > 0 ? <LanguagesSection languages={languages} /> : null}
            {links.length > 0 ? <LinksSection links={links} /> : null}
          </aside>
        ) : null}
      </div>
    </article>
  );
}

function DocHeader({ title, personalDetails }: { title: string; personalDetails: PersonalDetails }) {
  return (
    <header className="doc-head">
      <div>
        <h1 className="doc-name">{personalDetails.fullName || title}</h1>
        {personalDetails.fullName ? <span className="doc-role">{title}</span> : null}
      </div>
      <div className="doc-contact">
        {personalDetails.email ? <span>{personalDetails.email}</span> : null}
        {personalDetails.phone ? <span>{personalDetails.phone}</span> : null}
        {personalDetails.location ? <span>{personalDetails.location}</span> : null}
      </div>
    </header>
  );
}

function WorkExperienceSection({ entries }: { entries: WorkEntry[] }) {
  return (
    <DocSection title="Work experience">
      {entries.map((w, i) => (
        <div className="doc-exp" key={i}>
          <div className="doc-exp-head">
            <strong>{w.title || 'Role'}</strong>
            <span className="doc-dates">{joinParts([w.startDate, w.endDate])}</span>
          </div>
          {w.employer ? <span className="doc-co">{w.employer}</span> : null}
          {w.description ? <p className="doc-p doc-exp-text">{w.description}</p> : null}
        </div>
      ))}
    </DocSection>
  );
}

function EducationSection({ entries }: { entries: EducationEntry[] }) {
  return (
    <DocSection title="Education">
      {entries.map((e, i) => (
        <div className="doc-exp" key={i}>
          <div className="doc-exp-head">
            <strong>{joinParts([e.degree, e.field]) || 'Studies'}</strong>
            <span className="doc-dates">{joinParts([e.startYear, e.endYear], '–')}</span>
          </div>
          {e.institution ? <span className="doc-co">{e.institution}</span> : null}
        </div>
      ))}
    </DocSection>
  );
}

function SkillsSection({ skills }: { skills: SkillEntry[] }) {
  return (
    <DocSection title="Skills">
      <ul className="doc-list">
        {skills.map((s, i) => (
          <li key={i}>{s.name}{s.level ? ` — ${s.level}` : ''}</li>
        ))}
      </ul>
    </DocSection>
  );
}

function LanguagesSection({ languages }: { languages: LanguageEntry[] }) {
  return (
    <DocSection title="Languages">
      <ul className="doc-list">
        {languages.map((l, i) => (
          <li key={i}>{l.name}{l.proficiency ? ` — ${l.proficiency}` : ''}</li>
        ))}
      </ul>
    </DocSection>
  );
}

function LinksSection({ links }: { links: LinkEntry[] }) {
  return (
    <DocSection title="Links">
      <ul className="doc-list">
        {links.map((l, i) => (
          <li key={i}>
            {l.url ? (
              <a href={l.url} target="_blank" rel="noopener noreferrer">{l.label || l.url}</a>
            ) : (
              l.label
            )}
          </li>
        ))}
      </ul>
    </DocSection>
  );
}

function DocSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="doc-sec">
      <h3 className="doc-sec-title">{title}</h3>
      {children}
    </section>
  );
}
