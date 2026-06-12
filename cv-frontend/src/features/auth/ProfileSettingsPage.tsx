import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField, TextInput } from '../../components/FormField';
import { PageHeader } from '../../components/PageHeader';
import { deleteAccount, getCurrentSession, updateProfile } from './authApi';
import { clearCurrentUser, getCurrentUser, saveCurrentUser } from './authStore';

type FieldErrors = { displayName?: string; currentPassword?: string; newPassword?: string; form?: string };

export function ProfileSettingsPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(getCurrentUser()?.email ?? '');
  const [displayName, setDisplayName] = useState(getCurrentUser()?.displayName ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');

  function clearError(field: keyof FieldErrors) {
    setErrors((current) => ({ ...current, [field]: undefined, form: undefined }));
  }

  useEffect(() => {
    getCurrentSession()
      .then((user) => {
        saveCurrentUser(user);
        setEmail(user.email);
        setDisplayName(user.displayName);
      })
      .catch((exception) =>
        setErrors({ form: exception instanceof Error ? exception.message : 'Could not load profile' })
      );
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');

    const trimmedName = displayName.trim();
    const wantsPasswordChange = currentPassword.length > 0 || newPassword.length > 0;

    const nextErrors: FieldErrors = {};
    if (!trimmedName) nextErrors.displayName = 'Display name is required.';
    if (wantsPasswordChange && !currentPassword) nextErrors.currentPassword = 'Enter your current password.';
    if (wantsPasswordChange && !newPassword) nextErrors.newPassword = 'Enter a new password.';
    if (nextErrors.displayName || nextErrors.currentPassword || nextErrors.newPassword) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    setErrors({});

    try {
      const updated = await updateProfile({
        displayName: trimmedName,
        currentPassword: wantsPasswordChange ? currentPassword : undefined,
        newPassword: wantsPasswordChange ? newPassword : undefined
      });
      saveCurrentUser(updated);
      setDisplayName(updated.displayName);
      setEmail(updated.email);
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Profile settings saved.');
    } catch (exception) {
      const message = exception instanceof Error ? exception.message : 'Could not save profile settings';
      // A failed password change almost always means the current password is wrong.
      setErrors(/password/i.test(message) ? { currentPassword: message } : { form: message });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    const confirmed = window.confirm(
      'Delete your account? Your account and CVs will be hidden from the application, but retained in the database.'
    );
    if (!confirmed) return;

    setDeleting(true);
    setErrors({});
    setNotice('');

    try {
      await deleteAccount();
      clearCurrentUser();
      navigate('/login');
    } catch (exception) {
      setErrors({ form: exception instanceof Error ? exception.message : 'Could not delete account' });
      setDeleting(false);
    }
  }

  return (
    <section className="page-section narrow">
      <PageHeader title="Profile Settings" description="Manage your display name, password, and account access." />

      {errors.form ? <ErrorMessage message={errors.form} /> : null}
      {notice ? <p className="notice-message">{notice}</p> : null}

      <form className="panel form-stack" onSubmit={handleSubmit} noValidate>
        <FormField label="Email" htmlFor="profile-email">
          <TextInput id="profile-email" value={email} disabled />
        </FormField>
        <FormField label="Display name" htmlFor="profile-display-name" error={errors.displayName}>
          <TextInput
            id="profile-display-name"
            value={displayName}
            onChange={(event) => {
              setDisplayName(event.target.value);
              setNotice('');
              clearError('displayName');
            }}
            maxLength={120}
            aria-invalid={errors.displayName ? true : undefined}
          />
        </FormField>
        <div className="profile-password-group">
          <h3>Password</h3>
          <FormField label="Current password" htmlFor="profile-current-password" error={errors.currentPassword}>
            <TextInput
              id="profile-current-password"
              type="password"
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                setNotice('');
                clearError('currentPassword');
              }}
              aria-invalid={errors.currentPassword ? true : undefined}
            />
          </FormField>
          <FormField label="New password" htmlFor="profile-new-password" error={errors.newPassword}>
            <TextInput
              id="profile-new-password"
              type="password"
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setNotice('');
                clearError('newPassword');
              }}
              aria-invalid={errors.newPassword ? true : undefined}
            />
          </FormField>
        </div>
        <div className="page-actions">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save settings'}
          </Button>
        </div>
      </form>

      <section className="panel danger-zone" aria-labelledby="delete-account-heading">
        <div>
          <h3 id="delete-account-heading">Delete Account</h3>
          <p className="muted">Deactivate your account and hide your CVs from the application.</p>
        </div>
        <Button type="button" variant="danger" onClick={handleDeleteAccount} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete account'}
        </Button>
      </section>
    </section>
  );
}
