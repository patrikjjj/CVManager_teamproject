<<<<<<< HEAD
import { FormEvent, MouseEvent, useEffect, useState } from 'react';
=======
import { useEffect, useRef, useState } from 'react';
>>>>>>> origin/main
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { Toast } from '../../components/Toast';
import { Icon } from '../../components/Icon';
import { formatDateTime } from '../../lib/formatters';
import { DEFAULT_RUNTIME_SETTINGS, getRuntimeSettings } from '../../app/settingsApi';
import { getCurrentUser } from '../auth/authStore';
import {
  archiveCv,
  createCv,
  CvListItem,
  CvSortBy,
  deleteCv,
  getCv,
  listCvs,
  restoreCv,
  searchCvs,
  SortDirection
} from './cvApi';
import { downloadCvPdf } from './cvPdf';
import { getStoredCvAccent } from './cvTheme';

const PAGE_SIZE = 5;
type CvFilter = 'active' | 'archived' | 'all';

function getPageSize(filter: CvFilter, maxCvsPerUser: number) {
  return filter === 'all' ? maxCvsPerUser : PAGE_SIZE;
}

function orderCvs(items: CvListItem[], filter: CvFilter) {
  if (filter !== 'all') {
    return items;
  }

  const activeItems = items.filter((item) => !item.isArchived);
  const archivedItems = items.filter((item) => item.isArchived);
  return [...activeItems, ...archivedItems];
}

function duplicateTitle(title: string, existingTitles: string[]) {
  const baseTitle = title.replace(/\s\(\d+\)$/u, '').trim() || 'Untitled CV';
  const usedNumbers = new Set<number>();

  for (const existingTitle of existingTitles) {
    const trimmed = existingTitle.trim();
    if (trimmed === baseTitle) {
      continue;
    }

    const match = trimmed.match(new RegExp(`^${escapeRegExp(baseTitle)} \\((\\d+)\\)$`, 'u'));
    if (match) {
      usedNumbers.add(Number(match[1]));
    }
  }

  let nextNumber = 1;
  while (usedNumbers.has(nextNumber)) {
    nextNumber += 1;
  }

  return `${baseTitle} (${nextNumber})`;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const sortOptions: { value: string; label: string; sortBy: CvSortBy; direction: SortDirection }[] = [
  { value: 'updatedAt:desc', label: 'Last edited', sortBy: 'updatedAt', direction: 'desc' },
  { value: 'updatedAt:asc', label: 'Oldest edited', sortBy: 'updatedAt', direction: 'asc' },
  { value: 'title:asc', label: 'Title A–Z', sortBy: 'title', direction: 'asc' },
  { value: 'title:desc', label: 'Title Z–A', sortBy: 'title', direction: 'desc' }
];

export function CvListPage() {
  const currentUser = getCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [cvs, setCvs] = useState<CvListItem[]>([]);
  const [openMenu, setOpenMenu] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CvListItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [notice, setNotice] = useState('');
  const [noticeTone, setNoticeTone] = useState<'success' | 'info' | 'danger'>('success');
  const [query, setQuery] = useState('');
<<<<<<< HEAD
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [filter, setFilter] = useState<CvFilter>('active');
=======
  const [archived, setArchived] = useState(false);
>>>>>>> origin/main
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [sortBy, setSortBy] = useState<CvSortBy>('updatedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [duplicatingId, setDuplicatingId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
<<<<<<< HEAD
  const [statusChangeId, setStatusChangeId] = useState<number | null>(null);
  const [maxCvsPerUser, setMaxCvsPerUser] = useState(DEFAULT_RUNTIME_SETTINGS.maxCvsPerUser);
  const [totalCvsForUser, setTotalCvsForUser] = useState(0);
  const archived = filter === 'archived' ? true : filter === 'active' ? false : undefined;
=======
  const loadRequestId = useRef(0);
>>>>>>> origin/main

  useEffect(() => {
    loadCvs();
  }, [archived, page, sortBy, sortDirection, query]);

  useEffect(() => {
    let active = true;
    getRuntimeSettings()
      .then((settings) => {
        if (active) {
          setMaxCvsPerUser(settings.maxCvsPerUser);
        }
      })
      .catch(() => {
        if (active) {
          setMaxCvsPerUser(DEFAULT_RUNTIME_SETTINGS.maxCvsPerUser);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    void refreshUserTotalCvCount();
  }, [currentUser?.userId]);

  async function loadCvs(targetPage = page) {
    const requestId = loadRequestId.current + 1;
    loadRequestId.current = requestId;
    const activeQuery = query.trim();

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
      const response = activeQuery
        ? await searchCvs(activeQuery, listParams(targetPage))
        : await listCvs(listParams(targetPage));
<<<<<<< HEAD
      setCvs(orderCvs(response.items, filter));
=======
      if (requestId !== loadRequestId.current) return;
      setCvs(response.items);
>>>>>>> origin/main
      setTotalItems(response.totalItems);
      setTotalPages(response.totalPages);
    } catch (exception) {
      if (requestId !== loadRequestId.current) return;
      setError(exception instanceof Error ? exception.message : 'Could not load CVs');
    } finally {
      if (requestId === loadRequestId.current) {
        setLoading(false);
      }
    }
  }

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    if (page !== 1) {
      setPage(1);
<<<<<<< HEAD
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = nextQuery ? await searchCvs(nextQuery, listParams(1)) : await listCvs(listParams(1));
      setCvs(orderCvs(response.items, filter));
      setTotalItems(response.totalItems);
      setTotalPages(response.totalPages);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Search failed');
    } finally {
      setLoading(false);
=======
>>>>>>> origin/main
    }
  }

  function listParams(targetPage: number) {
    const size = getPageSize(filter, maxCvsPerUser);

    return {
      ...(archived === undefined ? {} : { archived }),
      ownerUserId: currentUser?.userId,
      page: targetPage,
      size,
      sortBy,
      sortDirection
    };
  }

  function handleFilterChange(nextFilter: CvFilter) {
    setPage(1);
    setFilter(nextFilter);
  }

  function handleSortChange(value: string) {
    const option = sortOptions.find((candidate) => candidate.value === value);
    if (!option) return;
    setPage(1);
    setSortBy(option.sortBy);
    setSortDirection(option.direction);
  }

  useEffect(() => {
    if (openMenu === null) return;
    const close = () => setOpenMenu(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('click', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  // Surface a one-off notice handed over from another page (e.g. delete-from-detail),
  // then wipe the navigation state so it doesn't reappear on refresh or back-nav.
  useEffect(() => {
    const handedOver = (location.state as { notice?: string } | null)?.notice;
    if (handedOver) {
      setNoticeTone('info');
      setNotice(handedOver);
      window.history.replaceState({ ...window.history.state, usr: null }, '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function requestDelete(cv: CvListItem) {
    setOpenMenu(null);
    setDeleteError('');
    setPendingDelete(cv);
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteCv(target.id);
      setPendingDelete(null);
      await loadCvs();
      await refreshUserTotalCvCount();
      setNoticeTone('success');
      setNotice(`Deleted "${target.title}".`);
    } catch (exception) {
      setDeleteError(exception instanceof Error ? exception.message : 'Delete failed');
    } finally {
      setDeleting(false);
    }
  }

  async function handleDownloadPdf(cv: CvListItem) {
    setOpenMenu(null);
    setDownloadingId(cv.id);
    setError('');
    try {
      await downloadCvPdf(await getCv(cv.id), getStoredCvAccent(cv.id));
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Download failed');
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleStatusChange(cv: CvListItem) {
    setOpenMenu(null);
    setStatusChangeId(cv.id);
    setError('');

    try {
      if (cv.isArchived) {
        await restoreCv(cv.id);
        setNoticeTone('success');
        setNotice(`Restored "${cv.title}".`);
      } else {
        await archiveCv(cv.id);
        setNoticeTone('success');
        setNotice(`Archived "${cv.title}".`);
      }

      const nextPage = cvs.length === 1 && page > 1 ? page - 1 : page;
      if (nextPage !== page) {
        setPage(nextPage);
      } else {
        await loadCvs(nextPage);
      }
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : cv.isArchived ? 'Restore failed' : 'Archive failed');
    } finally {
      setStatusChangeId(null);
    }
  }

  async function handleDuplicate(cv: CvListItem) {
    setOpenMenu(null);
    setDuplicatingId(cv.id);
    setError('');
    try {
      const source = await getCv(cv.id);
      await createCv({
        title: duplicateTitle(cv.title, cvs.map((item) => item.title)),
        content: source.content
      });
      await loadCvs(1);
      await refreshUserTotalCvCount();
      if (page !== 1) {
        setPage(1);
      }
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Duplicate failed');
    } finally {
      setDuplicatingId(null);
    }
  }

  const startItem = totalItems === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(page * PAGE_SIZE, totalItems);
  const scope = currentUser?.displayName?.trim() || currentUser?.email || 'your account';
  const activeSort = `${sortBy}:${sortDirection}`;

  async function refreshUserTotalCvCount() {
    if (!currentUser?.userId) {
      setTotalCvsForUser(0);
      return;
    }

    try {
      const [activePage, archivedPage] = await Promise.all([
        listCvs({ ownerUserId: currentUser.userId, archived: false, page: 1, size: 1 }),
        listCvs({ ownerUserId: currentUser.userId, archived: true, page: 1, size: 1 })
      ]);
      setTotalCvsForUser(activePage.totalItems + archivedPage.totalItems);
    } catch {
      // Keep the last known count when background refresh fails.
    }
  }

  function handleCreateClick(event: MouseEvent<HTMLAnchorElement>) {
    if (totalCvsForUser < maxCvsPerUser) {
      return;
    }

    event.preventDefault();
    setNoticeTone('danger');
    setNotice(`You reached the CV limit. Admin settings allow up to ${maxCvsPerUser} CVs per user.`);
  }

  return (
    <section className="page-section">
      <PageHeader
        title={filter === 'archived' ? 'Archived CVs' : filter === 'all' ? 'All CVs' : 'My CVs'}
        description={`${filter === 'archived' ? 'Archived' : filter === 'all' ? 'All' : 'Active'} CVs for ${scope}.`}
        actions={
          <Link className="button primary" to="/upload" onClick={handleCreateClick}>
            <Icon name="plus" size={16} strokeWidth={2.2} /> New CV
          </Link>
        }
      />

      <div className="list-toolbar">
        <div className="segmented">
          <button
            type="button"
            className={`segment${filter === 'all' ? ' active' : ''}`}
            onClick={() => handleFilterChange('all')}
          >
            See all
          </button>
          <button
            type="button"
            className={`segment${filter === 'active' ? ' active' : ''}`}
            onClick={() => handleFilterChange('active')}
          >
            Active
          </button>
          <button
            type="button"
            className={`segment${filter === 'archived' ? ' active' : ''}`}
            onClick={() => handleFilterChange('archived')}
          >
            Archived
          </button>
        </div>

        <div className="search-field list-search">
          <Icon name="search" size={16} />
          <input
            placeholder="Search by title or owner"
            aria-label="Search CVs"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
          />
        </div>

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
              <article
                className="cv-card"
                key={cv.id}
                onClick={() => navigate(`/cvs/${cv.id}`)}
                role="link"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') navigate(`/cvs/${cv.id}`);
                }}
              >
                <div className="cv-card-top">
                  <span className="cv-doc-ic">
                    <Icon name="doc" size={20} />
                  </span>
                  <div className="cv-menu-anchor">
                    <button
                      type="button"
                      className={`icon-button sm${openMenu === cv.id ? ' held' : ''}`}
                      aria-label="CV actions"
                      aria-haspopup="menu"
                      aria-expanded={openMenu === cv.id}
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpenMenu(openMenu === cv.id ? null : cv.id);
                      }}
                    >
                      <Icon name="dots" size={17} />
                    </button>
                    {openMenu === cv.id ? (
                      <div className="card-menu" role="menu" onClick={(event) => event.stopPropagation()}>
                        <Link className="menu-item" role="menuitem" to={`/cvs/${cv.id}/edit`}>
                          <Icon name="pen" size={15} /> Edit
                        </Link>
                        <Link className="menu-item" role="menuitem" to={`/cvs/${cv.id}`}>
                          <Icon name="eye" size={15} /> Preview
                        </Link>
                        <button
                          type="button"
                          className="menu-item"
                          role="menuitem"
                          disabled={statusChangeId === cv.id}
                          onClick={() => handleStatusChange(cv)}
                        >
                          <Icon name={cv.isArchived ? 'refresh' : 'archive'} size={15} />
                          {statusChangeId === cv.id ? (cv.isArchived ? 'Restoring...' : 'Archiving...') : cv.isArchived ? 'Restore' : 'Archive'}
                        </button>
                        <button
                          type="button"
                          className="menu-item"
                          role="menuitem"
                          disabled={duplicatingId === cv.id}
                          onClick={() => handleDuplicate(cv)}
                        >
                          <Icon name="copy" size={15} /> {duplicatingId === cv.id ? 'Duplicating...' : 'Duplicate'}
                        </button>
                        <button
                          type="button"
                          className="menu-item"
                          role="menuitem"
                          disabled={downloadingId === cv.id}
                          onClick={() => handleDownloadPdf(cv)}
                        >
                          <Icon name="download" size={15} /> {downloadingId === cv.id ? 'Preparing...' : 'Download PDF'}
                        </button>
                        <div className="menu-sep" />
                        <button
                          type="button"
                          className="menu-item danger"
                          role="menuitem"
                          onClick={() => requestDelete(cv)}
                        >
                          <Icon name="trash" size={15} /> Delete
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
                <h3>{cv.title}</h3>
                <span className="cv-role">{cv.ownerEmail}</span>
                <div className="cv-card-foot">
                  <span className="cv-updated">
                    <Icon name="clock" size={13} strokeWidth={2} /> {formatDateTime(cv.updatedAt)}
                  </span>
                  <span className={`chip ${cv.isArchived ? '' : 'ok'}`}>
                    {cv.isArchived ? 'Archived' : 'Active'}
                  </span>
                </div>
              </article>
            ))}

            <Link className="cv-new" to="/upload" onClick={handleCreateClick}>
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

      {pendingDelete ? (
        <ConfirmDialog
          title="Delete this CV?"
          itemName={pendingDelete.title}
          confirmLabel="Delete CV"
          loading={deleting}
          error={deleteError}
          onConfirm={handleConfirmDelete}
          onCancel={() => {
            if (deleting) return;
            setPendingDelete(null);
            setDeleteError('');
          }}
        >
          <p>This CV will be hidden from the application but retained in the database.</p>
        </ConfirmDialog>
      ) : null}

      {notice ? <Toast message={notice} tone={noticeTone} onDismiss={() => setNotice('')} /> : null}
    </section>
  );
}
