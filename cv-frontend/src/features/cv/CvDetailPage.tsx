import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { Icon } from '../../components/Icon';
import { AiActionPanel } from '../ai/AiActionPanel';
import { Cv, CvContent, archiveCv, deleteCv, getCv, restoreCv } from './cvApi';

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
    <section className="page-section">
      <header className="page-header">
        <div>
          <div className="crumbs">
            <Link to="/">My CVs</Link>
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

      <div className="detail-grid">
        <div className="panel">
          <div className="panel-header">
            <h3>CV Content</h3>
          </div>
          <CvContentView content={cv.content} />
        </div>
        <AiActionPanel cvId={cv.id} />
      </div>
    </section>
  );
}

function CvContentView({ content }: { content?: CvContent }) {
  if (!content) {
    return <p className="muted">No content yet. Click Edit to add details.</p>;
  }

  const { personalDetails: pd, summary, education, workExperience, skills, languages, links } = content;

  return (
    <div className="cv-content">
      {pd && (pd.fullName || pd.email || pd.phone || pd.location) && (
        <section>
          <h4>Personal Details</h4>
          {pd.fullName && <p><strong>{pd.fullName}</strong></p>}
          {pd.email && <p>{pd.email}</p>}
          {pd.phone && <p>{pd.phone}</p>}
          {pd.location && <p>{pd.location}</p>}
        </section>
      )}

      {summary && (
        <section>
          <h4>Summary</h4>
          <p>{summary}</p>
        </section>
      )}

      {education && education.length > 0 && (
        <section>
          <h4>Education</h4>
          {education.map((e, i) => (
            <div key={i} className="cv-entry">
              <strong>{[e.degree, e.field].filter(Boolean).join(' – ')}</strong>
              {e.institution && <span> at {e.institution}</span>}
              {(e.startYear || e.endYear) && (
                <span className="muted"> ({[e.startYear, e.endYear].filter(Boolean).join('–')})</span>
              )}
            </div>
          ))}
        </section>
      )}

      {workExperience && workExperience.length > 0 && (
        <section>
          <h4>Work Experience</h4>
          {workExperience.map((w, i) => (
            <div key={i} className="cv-entry">
              <strong>{w.title}</strong>
              {w.employer && <span> at {w.employer}</span>}
              {(w.startDate || w.endDate) && (
                <span className="muted"> ({[w.startDate, w.endDate].filter(Boolean).join(' – ')})</span>
              )}
              {w.description && <p>{w.description}</p>}
            </div>
          ))}
        </section>
      )}

      {skills && skills.length > 0 && (
        <section>
          <h4>Skills</h4>
          <ul style={{ paddingLeft: 0, listStylePosition: 'inside' }}>
            {skills.map((s, i) => (
              <li key={i}>{s.name}{s.level ? ` — ${s.level}` : ''}</li>
            ))}
          </ul>
        </section>
      )}

      {languages && languages.length > 0 && (
        <section>
          <h4>Languages</h4>
          <ul style={{ paddingLeft: 0, listStylePosition: 'inside' }}>
            {languages.map((l, i) => (
              <li key={i}>{l.name}{l.proficiency ? ` — ${l.proficiency}` : ''}</li>
            ))}
          </ul>
        </section>
      )}

      {links && links.length > 0 && (
        <section>
          <h4>Links</h4>
          <ul style={{ paddingLeft: 0, listStylePosition: 'inside' }}>
            {links.map((l, i) => (
              <li key={i}>
                {l.url
                  ? <a href={l.url} target="_blank" rel="noopener noreferrer">{l.label || l.url}</a>
                  : l.label}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
