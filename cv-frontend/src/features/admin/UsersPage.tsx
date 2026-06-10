import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField, TextInput } from '../../components/FormField';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { Roles } from '../auth/roles';
import { formatDateTime } from '../../lib/formatters';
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

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<ModalState>(null);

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

  return (
    <section className="page-section">
      <PageHeader
        title="User Management"
        description="Create, update, and manage user access roles."
        actions={<Button onClick={() => setModal({ type: 'create' })}>Create User</Button>}
      />

      {error ? <ErrorMessage message={error} /> : null}

      {loading ? (
        <LoadingState />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Display Name</th>
                <th>Roles</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.email}</td>
                  <td>{user.displayName}</td>
                  <td>{user.roles.join(', ')}</td>
                  <td>{formatDateTime(user.createdAt)}</td>
                  <td>
                    <div className="table-actions">
                      <Button variant="secondary" type="button" onClick={() => setModal({ type: 'edit', user })}>
                        Edit
                      </Button>
                      <Button variant="secondary" type="button" onClick={() => setModal({ type: 'delete', user })}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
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