import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField } from '../../components/FormField';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { formatNumber } from '../../lib/formatters';
import { AdminTabs } from './AdminTabs';
import {
  ACTION_TYPES,
  USAGE_STATUSES,
  type AiActionType,
  type LimitFlag,
  type TokenUsageQuery,
  type TokenUsageReport,
  type TokenUsageStatus,
  type TokenUsageUserRow,
  getTokenUsage
} from './tokenUsageApi';

const ACTION_TYPE_LABELS: Record<AiActionType, string> = {
  IMPROVE_SUMMARY: 'Improve summary',
  IMPROVE_EDUCATION: 'Improve education',
  IMPROVE_WORK_EXPERIENCE: 'Improve work experience',
  IMPROVE_SKILLS: 'Improve skills',
  EVALUATE_FIT: 'Evaluate fit'
};

const STATUS_LABELS: Record<TokenUsageStatus, string> = {
  SUCCESS: 'Success',
  OVER_LIMIT: 'Over limit',
  BLOCKED: 'Blocked'
};

const PAGE_SIZE = 20;

const USER_SEARCH_DEBOUNCE_MS = 300;

type Filters = {
  userSearch: string;
  actionType: string;
  model: string;
  status: string;
  from: string;
  to: string;
};

const EMPTY_FILTERS = (): Filters => ({
  userSearch: '',
  actionType: '',
  model: '',
  status: '',
  from: firstOfCurrentMonth(),
  to: ''
});

// Default to the current calendar month so the dashboard mirrors a monthly limit period.
function firstOfCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

// The backend window is half-open (to is exclusive). Treat the picked end date as
// inclusive by advancing it one day before sending.
function exclusiveEnd(dateValue: string) {
  const date = new Date(`${dateValue}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function buildQuery(filters: Filters, page: number): TokenUsageQuery {
  const query: TokenUsageQuery = { page, size: PAGE_SIZE };

  if (filters.userSearch.trim()) {
    query.userSearch = filters.userSearch.trim();
  }
  if (filters.actionType) {
    query.actionType = filters.actionType as AiActionType;
  }
  if (filters.model.trim()) {
    query.model = filters.model.trim();
  }
  if (filters.status) {
    query.status = filters.status as TokenUsageStatus;
  }
  if (filters.from) {
    query.from = filters.from;
  }
  if (filters.to) {
    query.to = exclusiveEnd(filters.to);
  }

  return query;
}

function userLabel(user: { userId: number; userEmail: string | null }) {
  return user.userEmail ?? `User #${user.userId}`;
}

function initialsFor(label: string) {
  const parts = label.split(/[\s.\-_@]+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : label.slice(0, 2);
  return letters.toUpperCase() || '?';
}

function limitLabel(flag: LimitFlag) {
  return flag === 'hard' ? 'Hard limit' : 'Soft limit';
}

function share(part: number, total: number) {
  if (!total) {
    return '0% of total';
  }
  return `${Math.round((part / total) * 100)}% of total`;
}

export function TokenUsagePage() {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [userSearchInput, setUserSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const [report, setReport] = useState<TokenUsageReport | null>(null);
  const [modelOptions, setModelOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Guards against an earlier, slower request overwriting a newer one.
  const requestRef = useRef(0);

  // Debounce the user search box into the applied filters so typing doesn't fire a request
  // per keystroke. Each applied change resets to the first page.
  useEffect(() => {
    const handle = setTimeout(() => {
      const next = userSearchInput.trim();
      setFilters((current) => (current.userSearch === next ? current : { ...current, userSearch: next }));
      setPage(1);
    }, USER_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [userSearchInput]);

  useEffect(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setLoading(true);
    setError('');

    getTokenUsage(buildQuery(filters, page))
      .then((nextReport) => {
        if (requestRef.current !== requestId) {
          return;
        }
        setReport(nextReport);
        mergeFilterOptions(nextReport);
      })
      .catch((exception) => {
        if (requestRef.current !== requestId) {
          return;
        }
        setError(exception instanceof Error ? exception.message : 'Could not load token usage');
        setReport(null);
      })
      .finally(() => {
        if (requestRef.current === requestId) {
          setLoading(false);
        }
      });
  }, [filters, page]);

  // The model dropdown has no distinct-values endpoint, so its options are derived from the
  // top-models the report carries, accumulated so they don't vanish as filters change. (The
  // user filter is a free-text email search handled server-side.)
  function mergeFilterOptions(nextReport: TokenUsageReport) {
    setModelOptions((current) => {
      const models = new Set(current);
      for (const entry of nextReport.topModels) {
        models.add(entry.model);
      }
      return [...models].sort((left, right) => left.localeCompare(right));
    });
  }

  // Changing any filter resets to the first page.
  function updateFilter(key: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  function resetFilters() {
    setFilters(EMPTY_FILTERS());
    setUserSearchInput('');
    setPage(1);
  }

  const summary = report?.summary;
  const statusCounts = report?.statusCounts;
  const users = report?.users;
  const topModels = report?.topModels ?? [];

  const hasData = !!summary && summary.totalRecords > 0;

  return (
    <section className="page-section">
      <PageHeader title="Admin Panel" description="Manage users and workspace settings." />

      <AdminTabs />

      <div className="usage-filters" role="search" aria-label="Token usage filters">
        <FormField label="User" htmlFor="usage-user">
          <input
            id="usage-user"
            className="text-input"
            type="search"
            placeholder="Search by email"
            value={userSearchInput}
            onChange={(event) => setUserSearchInput(event.target.value)}
          />
        </FormField>

        <FormField label="Action" htmlFor="usage-action">
          <select
            id="usage-action"
            className="text-input"
            value={filters.actionType}
            onChange={(event) => updateFilter('actionType', event.target.value)}
          >
            <option value="">All actions</option>
            {ACTION_TYPES.map((action) => (
              <option key={action} value={action}>
                {ACTION_TYPE_LABELS[action]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Model" htmlFor="usage-model">
          <select
            id="usage-model"
            className="text-input"
            value={filters.model}
            onChange={(event) => updateFilter('model', event.target.value)}
          >
            <option value="">All models</option>
            {modelOptions.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Status" htmlFor="usage-status">
          <select
            id="usage-status"
            className="text-input"
            value={filters.status}
            onChange={(event) => updateFilter('status', event.target.value)}
          >
            <option value="">All statuses</option>
            {USAGE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="From" htmlFor="usage-from">
          <input
            id="usage-from"
            className="text-input"
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(event) => updateFilter('from', event.target.value)}
          />
        </FormField>

        <FormField label="To" htmlFor="usage-to">
          <input
            id="usage-to"
            className="text-input"
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(event) => updateFilter('to', event.target.value)}
          />
        </FormField>

        <div className="usage-filters-actions">
          <Button type="button" variant="secondary" onClick={resetFilters}>
            Reset filters
          </Button>
        </div>
      </div>

      {error ? <ErrorMessage message={error} /> : null}

      {loading ? (
        <LoadingState />
      ) : (
        <>
          <div className="stat-grid">
            <StatCard accent label="Total tokens" value={formatNumber(summary?.totalTokens ?? 0)} />
            <StatCard
              label="Prompt tokens"
              value={formatNumber(summary?.promptTokens ?? 0)}
              sub={share(summary?.promptTokens ?? 0, summary?.totalTokens ?? 0)}
            />
            <StatCard
              label="Completion tokens"
              value={formatNumber(summary?.completionTokens ?? 0)}
              sub={share(summary?.completionTokens ?? 0, summary?.totalTokens ?? 0)}
            />
            <StatCard label="AI calls" value={formatNumber(summary?.totalRecords ?? 0)} />
          </div>

          {hasData && summary && statusCounts ? (
            <div className="usage-overview">
              <p className="usage-overview-lead">
                Across <strong>{formatNumber(summary.totalRecords)}</strong> recorded AI{' '}
                {summary.totalRecords === 1 ? 'call' : 'calls'}, users consumed{' '}
                <strong>{formatNumber(summary.totalTokens)}</strong> tokens —{' '}
                {formatNumber(summary.promptTokens)} prompt and{' '}
                {formatNumber(summary.completionTokens)} completion.
              </p>

              <div className="status-pills" aria-label="Usage by status">
                <FlagPill tone="ok" label={`Success ${formatNumber(statusCounts.success)}`} />
                <FlagPill tone="soft" label={`Soft / over limit ${formatNumber(statusCounts.overLimit)}`} />
                <FlagPill tone="hard" label={`Hard / blocked ${formatNumber(statusCounts.blocked)}`} />
              </div>

              {topModels.length > 0 ? (
                <div className="breakdown">
                  <h3 className="breakdown-title">Top models by tokens</h3>
                  <ul className="breakdown-list">
                    {topModels.map((model) => (
                      <li key={model.model}>
                        <span className="breakdown-name">
                          <span className="breakdown-name-text">{model.model}</span>
                        </span>
                        <span className="breakdown-tokens">{formatNumber(model.totalTokens)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="empty-state">
              <strong>No token usage to show</strong>
              <span>No AI calls match the selected filters. Try widening the date range.</span>
            </div>
          )}

          {hasData && users ? (
            <div className="table-card usage-users">
              <div className="table-toolbar">
                <h3 className="usage-users-title">Token usage by user</h3>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th className="td-num">Prompt</th>
                    <th className="td-num">Completion</th>
                    <th className="td-num">Total</th>
                    <th>Limit</th>
                  </tr>
                </thead>
                <tbody>
                  {users.items.map((user) => (
                    <UserRow key={user.userId} user={user} />
                  ))}
                </tbody>
              </table>
              <div className="pagination-bar usage-users-footer">
                <span className="pagination-status">
                  Page {formatNumber(users.page)} of {formatNumber(Math.max(users.totalPages, 1))} ·{' '}
                  {formatNumber(users.totalItems)} {users.totalItems === 1 ? 'user' : 'users'}
                </span>
                <div className="row-actions">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={users.page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={users.page >= users.totalPages}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function UserRow({ user }: { user: TokenUsageUserRow }) {
  const label = userLabel(user);
  return (
    <tr>
      <td>
        <div className="user-cell">
          <span className="avatar xs">{initialsFor(label)}</span>
          <span className="breakdown-name-text">{label}</span>
        </div>
      </td>
      <td className="td-num">{formatNumber(user.promptTokens)}</td>
      <td className="td-num">{formatNumber(user.completionTokens)}</td>
      <td className="td-num">{formatNumber(user.totalTokens)}</td>
      <td>
        {user.limitFlag ? (
          <FlagPill tone={user.limitFlag} label={limitLabel(user.limitFlag)} />
        ) : (
          <span className="td-mut">—</span>
        )}
      </td>
    </tr>
  );
}

function StatCard({
  label,
  value,
  sub,
  accent
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div className={`stat-card${accent ? ' accent' : ''}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {sub ? <span className="stat-sub">{sub}</span> : null}
    </div>
  );
}

function FlagPill({ tone, label }: { tone: 'ok' | 'soft' | 'hard'; label: string }) {
  return <span className={`flag-pill ${tone}`}>{label}</span>;
}
