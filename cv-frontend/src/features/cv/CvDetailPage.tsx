import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { Icon } from '../../components/Icon';
import { Cv, archiveCv, deleteCv, getCv, restoreCv } from './cvApi';
import { CvDocument } from './CvDocument';
import { downloadCvPdf } from './cvPdf';
import { cvAccentOptions, getStoredCvAccent, saveStoredCvAccent } from './cvTheme';
import type { CvAccent } from './cvTheme';

export function CvDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [cv, setCv] = useState<Cv | null>(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [runningAction, setRunningAction] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [cvAccent, setCvAccent] = useState<CvAccent>(() => (id ? getStoredCvAccent(id) : 'blue'));

  useEffect(() => {
    if (!id) return;
    setCvAccent(getStoredCvAccent(id));
    getCv(id)
      .then(setCv)
      .catch(() => setError('Could not load CV'));
  }, [id]);

  function handleAccentChange(accent: CvAccent) {
    setCvAccent(accent);
    if (cv) {
      saveStoredCvAccent(cv.id, accent);
    }
  }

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

  async function handleDownloadPdf() {
    if (!cv) return;
    setRunningAction('download');
    setActionError('');
    try { await downloadCvPdf(cv, cvAccent); }
    catch (ex) { setActionError(ex instanceof Error ? ex.message : 'Download failed'); }
    finally { setRunningAction(''); }
  }

  async function handleConfirmDelete() {
    if (!cv) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteCv(cv.id);
      navigate('/', { state: { notice: `Deleted "${cv.title}".` } });
    } catch (ex) {
      setDeleteError(ex instanceof Error ? ex.message : 'Delete failed');
      setDeleting(false);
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
          <Button type="button" variant="secondary" onClick={handleDownloadPdf} disabled={runningAction === 'download'}>
            <Icon name="download" size={15} /> {runningAction === 'download' ? 'Preparing…' : 'Download PDF'}
          </Button>
          {cv.isArchived ? (
            <Button type="button" variant="secondary" onClick={handleRestore} disabled={runningAction === 'restore'}>
              {runningAction === 'restore' ? 'Restoring…' : 'Restore'}
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={handleArchive} disabled={runningAction === 'archive'}>
              {runningAction === 'archive' ? 'Archiving…' : 'Archive'}
            </Button>
          )}
          <Button type="button" variant="danger" onClick={() => { setDeleteError(''); setConfirmDeleteOpen(true); }}>
            <Icon name="trash" size={15} /> Delete
          </Button>
        </div>
      </header>

      {actionError ? <ErrorMessage message={actionError} /> : null}

      <fieldset className="cv-accent-picker" aria-label="CV preview color">
        <legend>CV color</legend>
        <div className="cv-accent-options">
          {cvAccentOptions.map((option) => (
            <label key={option.value} className={`cv-accent-option ${option.value}`}>
              <input
                type="radio"
                name="cv-accent"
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

      <div className="preview-stage">
        <CvDocument title={cv.title} content={cv.content} accent={cvAccent} />
      </div>

      {confirmDeleteOpen ? (
        <ConfirmDialog
          title="Delete this CV?"
          itemName={cv.title}
          confirmLabel="Delete CV"
          loading={deleting}
          error={deleteError}
          onConfirm={handleConfirmDelete}
          onCancel={() => {
            if (deleting) return;
            setConfirmDeleteOpen(false);
            setDeleteError('');
          }}
        >
          <p>This CV will be hidden from the application but retained in the database.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
