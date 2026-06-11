import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField } from '../../components/FormField';
import { LoadingState } from '../../components/LoadingState';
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

function initialsFor(user: User) {
  const source = (user.displayName || user.email).trim();
  const parts = source.split(/[\s.\-_@]+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : source.slice(0, 2);
  return letters.toUpperCase() || '?';
}

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [filter, setFilter] = useState('');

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
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Created</th>
                <th className="td-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="td-mut">No users match your search.</td>
                </tr>
              ) : (
                visibleUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="user-cell">
                        <span className="avatar">{initialsFor(user)}</span>
                        <span className="user-meta">
                          <strong>{user.displayName}</strong>
                          <span>{user.email}</span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="role-pill">{user.roles.join(', ')}</span>
                    </td>
                    <td className="td-mut">{formatDateTime(user.createdAt)}</td>
                    <td className="td-actions">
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
    <Modal title={`Change Role: ${user.displayName}`} onCancel={onCancel}>
      <form className="form-stack" onSubmit={handleSubmit}>
        {error ? <ErrorMessage message={error} /> : null}
        <div className="user-cell">
          <span className="avatar">{initialsFor(user)}</span>
          <span className="user-meta">
            <strong>{user.displayName}</strong>
            <span>{user.email}</span>
          </span>
        </div>
        <FormField label="Role" htmlFor="user-role">
          <select
            id="user-role"
            className="text-input"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            {roleOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </FormField>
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

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onSubmit();
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Could not delete user');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title={`Delete User: ${user.displayName}`} onCancel={onCancel}>
      <form className="form-stack" onSubmit={handleSubmit}>
        {error ? <ErrorMessage message={error} /> : null}
        <p className="muted">Do you want to delete user {user.displayName}? The account will be hidden from admins and blocked from signing in.</p>
        <div className="page-actions">
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Deleting...' : 'Delete User'}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Modal({
  title,
  onCancel,
  children
}: {
  title: string;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onCancel}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="panel-header">
          <h3>{title}</h3>
        </div>
        {children}
      </div>
    </div>
  );
}
