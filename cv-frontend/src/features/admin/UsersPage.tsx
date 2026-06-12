import { FormEvent, useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { Modal } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { Icon } from '../../components/Icon';
import { Roles } from '../auth/roles';
import { formatDateTime } from '../../lib/formatters';
import {
  deleteUser,
  listUsers,
  type User,
  updateUserRoles
} from './usersApi';
import { AdminTabs } from './AdminTabs';

type ModalState =
  | { type: 'role'; user: User }
  | { type: 'delete'; user: User }
  | null;

const roleOptions = [Roles.User, Roles.Admin];

const roleDescriptions: Record<string, string> = {
  [Roles.User]: 'Can create and manage their own CVs.',
  [Roles.Admin]: 'Full access, including managing users and workspace settings.'
};

function initialsFor(user: User) {
  const source = (user.displayName || user.email).trim();
  const parts = source.split(/[\s.\-_@]+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : source.slice(0, 2);
  return letters.toUpperCase() || '?';
}

type SortKey = 'user' | 'role' | 'createdAt';
type SortDirection = 'asc' | 'desc';

function compareUsers(a: User, b: User, key: SortKey) {
  if (key === 'user') return (a.displayName || a.email).localeCompare(b.displayName || b.email);
  if (key === 'role') return (a.roles[0] ?? '').localeCompare(b.roles[0] ?? '');
  return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
}

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [filter, setFilter] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      // Newest-first reads better as a default for dates; names/roles start A–Z.
      setSortDirection(key === 'createdAt' ? 'desc' : 'asc');
    }
  }

  async function loadUsers() {
    setError('');
    const nextUsers = await listUsers();
    setUsers(nextUsers);
  }

  useEffect(() => {
    loadUsers()
      .catch((exception) => setError(exception instanceof Error ? exception.message : 'Could not load users'))
      .finally(() => setLoading(false));
  }, []);

  async function handleMutation(action: () => Promise<void>) {
    await action();
    await loadUsers();
    setModal(null);
  }

  const normalizedFilter = filter.trim().toLowerCase();
  const visibleUsers = normalizedFilter
    ? users.filter(
        (user) =>
          user.email.toLowerCase().includes(normalizedFilter) ||
          user.displayName.toLowerCase().includes(normalizedFilter)
      )
    : users;

  const sortedUsers = [...visibleUsers].sort((a, b) => {
    const result = compareUsers(a, b, sortKey);
    return sortDirection === 'asc' ? result : -result;
  });

  function sortableHeader(key: SortKey, label: string, className?: string) {
    const active = sortKey === key;
    return (
      <th className={className} aria-sort={active ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}>
        <button type="button" className={`table-sort${active ? ' active' : ''}`} onClick={() => handleSort(key)}>
          {label}
          <Icon
            name="chevD"
            size={13}
            strokeWidth={2.4}
            className="table-sort-ind"
            style={active && sortDirection === 'asc' ? { transform: 'rotate(180deg)' } : undefined}
          />
        </button>
      </th>
    );
  }

  return (
    <section className="page-section">
      <PageHeader
        title="Admin Panel"
        description="Manage users and workspace settings."
      />

      <AdminTabs />

      {error ? <ErrorMessage message={error} /> : null}

      {loading ? (
        <LoadingState />
      ) : (
        <div className="table-card">
          <div className="table-toolbar">
            <div className="search-field">
              <Icon name="search" size={16} />
              <input
                placeholder="Search by name or email"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                aria-label="Search users"
              />
            </div>
          </div>
          <table className="users-table">
            <thead>
              <tr>
                {sortableHeader('user', 'User')}
                {sortableHeader('role', 'Role')}
                {sortableHeader('createdAt', 'Created')}
                <th className="td-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedUsers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="td-mut">No users match your search.</td>
                </tr>
              ) : (
                sortedUsers.map((user) => (
                  <tr key={user.id}>
                    <td className="user-col">
                      <div className="user-cell">
                        <span className="avatar">{initialsFor(user)}</span>
                        <span className="user-meta">
                          <strong>{user.displayName}</strong>
                          <span>{user.email}</span>
                        </span>
                      </div>
                    </td>
                    <td data-label="Role">
                      <span className="role-pill">{user.roles.join(', ')}</span>
                    </td>
                    <td className="td-mut" data-label="Created">{formatDateTime(user.createdAt)}</td>
                    <td className="td-actions" data-label="Actions">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-button sm"
                          title="Change role"
                          aria-label="Change role"
                          onClick={() => setModal({ type: 'role', user })}
                        >
                          <Icon name="pen" size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-button danger sm"
                          title="Delete user"
                          aria-label="Delete user"
                          onClick={() => setModal({ type: 'delete', user })}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {modal?.type === 'role' ? (
        <RoleUserModal
          user={modal.user}
          onCancel={() => setModal(null)}
          onSubmit={(role) => handleMutation(() => updateUserRoles(modal.user.id, { roles: [role] }).then(() => undefined))}
        />
      ) : null}

      {modal?.type === 'delete' ? (
        <DeleteUserModal
          user={modal.user}
          onCancel={() => setModal(null)}
          onSubmit={() => handleMutation(() => deleteUser(modal.user.id))}
        />
      ) : null}
    </section>
  );
}

function RoleUserModal({
  user,
  onCancel,
  onSubmit
}: {
  user: User;
  onCancel: () => void;
  onSubmit: (role: string) => Promise<void>;
}) {
  const [role, setRole] = useState<string>(user.roles[0] ?? Roles.User);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(role);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Could not update user role');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal ariaLabel={`Change role for ${user.displayName}`} onClose={submitting ? () => undefined : onCancel}>
      <div className="panel-header">
        <h3>Change role</h3>
      </div>
      <form className="form-stack" onSubmit={handleSubmit}>
        {error ? <ErrorMessage message={error} /> : null}
        <div className="user-cell">
          <span className="avatar">{initialsFor(user)}</span>
          <span className="user-meta">
            <strong>{user.displayName}</strong>
            <span>{user.email}</span>
          </span>
        </div>
        <fieldset className="choice-field role-choice">
          <legend>Role</legend>
          {roleOptions.map((option) => (
            <label key={option} className={`role-card${role === option ? ' selected' : ''}`}>
              <input
                type="radio"
                name="user-role"
                value={option}
                checked={role === option}
                onChange={() => setRole(option)}
              />
              <span className="role-card-text">
                <strong>{option}</strong>
                <span>{roleDescriptions[option]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="page-actions">
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : 'Save role'}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteUserModal({
  user,
  onCancel,
  onSubmit
}: {
  user: User;
  onCancel: () => void;
  onSubmit: () => Promise<void>;
}) {
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleConfirm() {
    setSubmitting(true);
    setError('');
    try {
      await onSubmit();
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Could not delete user');
      setSubmitting(false);
    }
  }

  return (
    <ConfirmDialog
      title="Delete this user?"
      itemName={`${user.displayName} (${user.email})`}
      confirmLabel="Delete user"
      loading={submitting}
      error={error}
      onConfirm={handleConfirm}
      onCancel={onCancel}
    >
      <p>{user.displayName} will be hidden from admins and blocked from signing in.</p>
    </ConfirmDialog>
  );
}
