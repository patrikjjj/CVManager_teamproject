import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { AiActionPanel } from '../ai/AiActionPanel';
import { archiveCv, Cv, deleteCv, getCv, getCvHtml, getCvHtmlUrl, restoreCv } from './cvApi';

export function CvDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [cv, setCv] = useState<Cv | null>(null);
  const [html, setHtml] = useState('');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [runningAction, setRunningAction] = useState('');

  useEffect(() => {
    if (!id) {
      return;
    }

    Promise.all([getCv(id), getCvHtml(id)])
      .then(([loadedCv, loadedHtml]) => {
        setCv(loadedCv);
        setHtml(loadedHtml);
      })
      .catch((exception) => setError(exception instanceof Error ? exception.message : 'Could not load CV'));
  }, [id]);

  async function handleArchive() {
    if (!cv) {
      return;
    }

    setRunningAction('archive');
    setActionError('');
    try {
      setCv(await archiveCv(cv.id));
    } catch (exception) {
      setActionError(exception instanceof Error ? exception.message : 'Archive failed');
    } finally {
      setRunningAction('');
    }
  }

  async function handleRestore() {
    if (!cv) {
      return;
    }

    setRunningAction('restore');
    setActionError('');
    try {
      setCv(await restoreCv(cv.id));
    } catch (exception) {
      setActionError(exception instanceof Error ? exception.message : 'Restore failed');
    } finally {
      setRunningAction('');
    }
  }

  async function handleDelete() {
    if (!cv || !window.confirm('Permanently delete this CV?')) {
      return;
    }

    setRunningAction('delete');
    setActionError('');
    try {
      await deleteCv(cv.id);
      navigate('/');
    } catch (exception) {
      setActionError(exception instanceof Error ? exception.message : 'Delete failed');
      setRunningAction('');
    }
  }

  if (error) {
    return <ErrorMessage message={error} />;
  }

  if (!cv) {
    return <LoadingState />;
  }

  function openRawHtml() {
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="page-section">
      <PageHeader
        title={cv.title}
        description={`Owner: ${cv.ownerEmail} | ${cv.isArchived ? 'Archived' : 'Active'}`}
        actions={
          <>
            {cv.isArchived ? (
              <Button type="button" variant="secondary" onClick={handleRestore} disabled={runningAction === 'restore'}>
                {runningAction === 'restore' ? 'Restoring...' : 'Restore'}
              </Button>
            ) : (
              <Button type="button" variant="secondary" onClick={handleArchive} disabled={runningAction === 'archive'}>
                {runningAction === 'archive' ? 'Archiving...' : 'Archive'}
              </Button>
            )}
            <Button type="button" variant="secondary" onClick={handleDelete} disabled={runningAction === 'delete'}>
              {runningAction === 'delete' ? 'Deleting...' : 'Delete'}
            </Button>
          </>
        }
      />

      {actionError ? <ErrorMessage message={actionError} /> : null}

      <div className="detail-grid">
        <div className="panel">
          <div className="panel-header">
            <h3>Uploaded HTML Content</h3>
            <button className="button secondary" type="button" onClick={openRawHtml}>
              Open raw HTML
            </button>
          </div>
          <div className="html-render" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
        <AiActionPanel cvId={cv.id} />
      </div>
    </section>
  );
}
