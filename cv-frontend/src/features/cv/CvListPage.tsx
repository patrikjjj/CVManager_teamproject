import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { Icon } from '../../components/Icon';
import { formatDateTime } from '../../lib/formatters';
import { getCurrentUser } from '../auth/authStore';
import { Cv, CvSortBy, listCvs, searchCvs, SortDirection } from './cvApi';

const PAGE_SIZE = 10;

const sortOptions: { value: string; label: string; sortBy: CvSortBy; direction: SortDirection }[] = [
  { value: 'updatedAt:desc', label: 'Last edited', sortBy: 'updatedAt', direction: 'desc' },
  { value: 'updatedAt:asc', label: 'Oldest edited', sortBy: 'updatedAt', direction: 'asc' },
  { value: 'title:asc', label: 'Title A–Z', sortBy: 'title', direction: 'asc' },
  { value: 'title:desc', label: 'Title Z–A', sortBy: 'title', direction: 'desc' },
  { value: 'ownerEmail:asc', label: 'Owner A–Z', sortBy: 'ownerEmail', direction: 'asc' }
];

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

  function handleSortChange(value: string) {
    const option = sortOptions.find((candidate) => candidate.value === value);
    if (!option) return;
    setPage(1);
    setSortBy(option.sortBy);
    setSortDirection(option.direction);
  }

  const startItem = totalItems === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(page * PAGE_SIZE, totalItems);
  const scope = currentUser?.admin ? 'all users' : currentUser?.email ?? 'your account';
  const activeSort = `${sortBy}:${sortDirection}`;

  return (
    <section className="page-section">
      <PageHeader
        title={archived ? 'Archived CVs' : 'My CVs'}
        description={`${archived ? 'Archived' : 'Active'} CVs for ${scope}.`}
        actions={
          <Link className="button primary" to="/upload">
            <Icon name="plus" size={16} strokeWidth={2.2} /> New CV
          </Link>
        }
      />

      <div className="list-toolbar">
        <div className="segmented">
          <button
            type="button"
            className={`segment${archived ? '' : ' active'}`}
            onClick={() => handleArchivedChange(false)}
          >
            Active
          </button>
          <button
            type="button"
            className={`segment${archived ? ' active' : ''}`}
            onClick={() => handleArchivedChange(true)}
          >
            Archived
          </button>
        </div>

        <form className="search-field list-search" onSubmit={handleSearch}>
          <Icon name="search" size={16} />
          <input
            placeholder="Search by title or owner"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>

        <label className="sort-control">
          <span>Sort</span>
          <select
            className="text-input"
            value={activeSort}
            onChange={(event) => handleSortChange(event.target.value)}
            aria-label="Sort CVs"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error ? <ErrorMessage message={error} /> : null}
      {loading ? (
        <LoadingState />
      ) : cvs.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-title">No CVs found</p>
          <p className="muted">Create a new CV or adjust your search to see results here.</p>
        </div>
      ) : (
        <>
          <div className="cv-grid">
            {cvs.map((cv) => (
              <article className="cv-card" key={cv.id}>
                <div className="cv-card-top">
                  <span className="cv-doc-ic">
                    <Icon name="doc" size={20} />
                  </span>
                  <span className={`chip ${cv.isArchived ? '' : 'ok'}`}>
                    {cv.isArchived ? 'Archived' : 'Active'}
                  </span>
                </div>
                <h3>
                  <Link to={`/cvs/${cv.id}`}>{cv.title}</Link>
                </h3>
                <span className="cv-role">{cv.ownerEmail}</span>
                <div className="cv-card-foot">
                  <span className="cv-updated">
                    <Icon name="clock" size={13} strokeWidth={2} /> {formatDateTime(cv.updatedAt)}
                  </span>
                  <Link className="cv-open-link" to={`/cvs/${cv.id}`}>
                    Open <Icon name="chevR" size={13} strokeWidth={2.2} />
                  </Link>
                </div>
              </article>
            ))}

            <Link className="cv-new" to="/upload">
              <span className="cv-new-ic">
                <Icon name="plus" size={20} strokeWidth={2} />
              </span>
              <strong>Create a new CV</strong>
              <span>Start a fresh, structured CV</span>
            </Link>
          </div>

          <div className="pagination-bar">
            <p className="muted">
              Showing {startItem}-{endItem} of {totalItems}
            </p>
            <div className="page-actions">
              <Button type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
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
