import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { getCurrentUser } from '../auth/authStore';
import { CvTable } from './components/CvTable';
import { Cv, listCvs, searchCvs } from './cvApi';

export function CvListPage() {
  const currentUser = getCurrentUser();
  const [cvs, setCvs] = useState<Cv[]>([]);
  const [query, setQuery] = useState('');
  const [archived, setArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCvs();
  }, [archived]);

  async function loadCvs() {
    if (!currentUser) {
      setCvs([]);
      setLoading(false);
      setError('Log in to view CVs.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      setCvs(query.trim() ? await searchCvs(query, listParams()) : await listCvs(listParams()));
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Could not load CVs');
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      setCvs(query.trim() ? await searchCvs(query, listParams()) : await listCvs(listParams()));
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  function listParams() {
    return {
      archived,
      ownerUserId: currentUser && !currentUser.admin ? currentUser.userId : undefined
    };
  }

  function handleArchivedChange(nextArchived: boolean) {
    setArchived(nextArchived);
  }

  const scope = currentUser?.admin ? 'all users' : currentUser?.email ?? 'your account';

  return (
    <section className="page-section">
      <PageHeader
        title={archived ? 'Archived CVs' : 'CVs'}
        description={`${archived ? 'Archived' : 'Active'} CVs for ${scope}.`}
        actions={<Link className="button primary" to="/upload">Upload CV</Link>}
      />

      <div className="page-actions">
        <Button type="button" variant={archived ? 'secondary' : 'primary'} onClick={() => handleArchivedChange(false)}>
          Active
        </Button>
        <Button type="button" variant={archived ? 'primary' : 'secondary'} onClick={() => handleArchivedChange(true)}>
          Archive
        </Button>
      </div>

      <form className="toolbar" onSubmit={handleSearch}>
        <input
          className="text-input"
          placeholder="Search title, owner, or file path"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      {error ? <ErrorMessage message={error} /> : null}
      {loading ? <LoadingState /> : <CvTable cvs={cvs} />}
    </section>
  );
}
