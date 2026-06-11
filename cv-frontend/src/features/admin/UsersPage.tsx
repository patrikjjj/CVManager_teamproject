import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField, TextInput } from '../../components/FormField';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { Icon } from '../../components/Icon';
import { Roles } from '../auth/roles';
import { formatDateTime } from '../../lib/formatters';
import { AdminTabs } from './AdminTabs';
import {
  createUser,
  deleteUser,
  listUsers,
  type User,
  updateUser,
  updateUserRoles
} from './usersApi';

type ModalState =
  | { type: 'create' }
  | { type: 'edit'; user: User }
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
        title="Admin"
        description="Manage accounts, roles, and access."
        actions={
          <Button onClick={() => setModal({ type: 'create' })}>
            <Icon name="plus" size={16} strokeWidth={2.2} /> Create user
          </Button>
        }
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
                          title="Edit user"
                          aria-label="Edit user"
                          onClick={() => setModal({ type: 'edit', user })}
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

      {modal?.type === 'create' ? (
        <CreateUserModal onCancel={() => setModal(null)} onSubmit={(payload) => handleMutation(() => createUser(payload).then(() => undefined))} />
      ) : null}

      {modal?.type === 'edit' ? (
        <EditUserModal
          user={modal.user}
          onCancel={() => setModal(null)}
          onSubmit={(payload) =>
            handleMutation(async () => {
              await updateUser(modal.user.id, payload);
              await updateUserRoles(modal.user.id, { roles: [payload.role] });
            })
          }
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

type CreateUserPayload = {
  email: string;
  displayName: string;
  password: string;
  roles: string[];
};

function CreateUserModal({
  onCancel,
  onSubmit
}: {
  onCancel: () => void;
  onSubmit: (payload: CreateUserPayload) => Promise<void>;
}) {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<string>(Roles.User);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        email: email.trim(),
        displayName: displayName.trim(),
        password,
        roles: [role]
      });
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Could not create user');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Create User" onCancel={onCancel}>
      <form className="form-stack" onSubmit={handleSubmit}>
        {error ? <ErrorMessage message={error} /> : null}
        <FormField label="Email" htmlFor="create-user-email">
          <TextInput
            id="create-user-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </FormField>
        <FormField label="Display Name" htmlFor="create-user-display-name">
          <TextInput
            id="create-user-display-name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
          />
        </FormField>
        <FormField label="Password" htmlFor="create-user-password">
          <TextInput
            id="create-user-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={6}
            required
          />
        </FormField>
        <FormField label="Role" htmlFor="create-user-role">
          <select
            id="create-user-role"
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
            {submitting ? 'Creating...' : 'Create'}
          </Button>
          <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function EditUserModal({
  user,
  onCancel,
  onSubmit
}: {
  user: User;
  onCancel: () => void;
  onSubmit: (payload: { email: string; displayName: string; password?: string; role: string }) => Promise<void>;
}) {
  const [email, setEmail] = useState(user.email);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<string>(user.roles[0] ?? Roles.User);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        email: email.trim(),
        displayName: displayName.trim(),
        password: password.length > 0 ? password : undefined,
        role
      });
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Could not update user');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title={`Edit ${user.displayName}`} onCancel={onCancel}>
      <form className="form-stack" onSubmit={handleSubmit}>
        {error ? <ErrorMessage message={error} /> : null}
        <FormField label="Display Name" htmlFor="edit-user-display-name">
          <TextInput
            id="edit-user-display-name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            required
          />
        </FormField>
        <FormField label="Email" htmlFor="edit-user-email">
          <TextInput id="edit-user-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </FormField>
        <FormField label="Role" htmlFor="edit-user-role">
          <select
            id="edit-user-role"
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
        <FormField label="New Password (optional)" htmlFor="edit-user-password">
          <TextInput
            id="edit-user-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={6}
            placeholder="Leave blank to keep current password"
          />
        </FormField>
        <div className="page-actions">
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : 'Save'}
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
        <p className="muted">Do you want to delete user {user.displayName}? This action permanently removes the user account.</p>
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