import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { getCurrentUser } from '../auth/authStore';
import { CvTable } from './components/CvTable';
import { Cv, CvSortBy, listCvs, searchCvs, SortDirection } from './cvApi';

const PAGE_SIZE = 10;

export function CvListPage() {
  const currentUser = getCurrentUser();
  const [cvs, setCvs] = useState<Cv[]>([]);
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [sortBy, setSortBy] = useState<CvSortBy>('updatedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCvs();
  }, [archived, page, sortBy, sortDirection]);

  async function loadCvs(targetPage = page) {
    if (!currentUser) {
      setCvs([]);
      setTotalItems(0);
      setTotalPages(0);
      setLoading(false);
      setError('Log in to view CVs.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = submittedQuery
        ? await searchCvs(submittedQuery, listParams(targetPage))
        : await listCvs(listParams(targetPage));
      setCvs(response.items);
      setTotalItems(response.totalItems);
      setTotalPages(response.totalPages);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Could not load CVs');
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextQuery = query.trim();
    setSubmittedQuery(nextQuery);
    if (page !== 1) {
      setPage(1);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = nextQuery ? await searchCvs(nextQuery, listParams(1)) : await listCvs(listParams(1));
      setCvs(response.items);
      setTotalItems(response.totalItems);
      setTotalPages(response.totalPages);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  function listParams(targetPage: number) {
    return {
      archived,
      ownerUserId: currentUser && !currentUser.admin ? currentUser.userId : undefined,
      page: targetPage,
      size: PAGE_SIZE,
      sortBy,
      sortDirection
    };
  }

  function handleArchivedChange(nextArchived: boolean) {
    setPage(1);
    setArchived(nextArchived);
  }

  function handleSortChange(nextSortBy: CvSortBy) {
    setPage(1);
    if (nextSortBy === sortBy) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
      return;
    }

    setSortBy(nextSortBy);
    setSortDirection(nextSortBy === 'updatedAt' ? 'desc' : 'asc');
  }

  const startItem = totalItems === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(page * PAGE_SIZE, totalItems);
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
      {loading ? (
        <LoadingState />
      ) : (
        <>
          <CvTable
            cvs={cvs}
            sortBy={sortBy}
            sortDirection={sortDirection}
            onSortChange={handleSortChange}
          />
          <div className="pagination-bar">
            <p className="muted">
              Showing {startItem}-{endItem} of {totalItems}
            </p>
            <div className="page-actions">
              <Button
                type="button"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <span className="pagination-status">
                Page {totalPages === 0 ? 0 : page} of {totalPages}
              </span>
              <Button
                type="button"
                variant="secondary"
                disabled={totalPages === 0 || page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
