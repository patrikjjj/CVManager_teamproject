import { FormEvent, useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField, TextInput } from '../../components/FormField';
import { PageHeader } from '../../components/PageHeader';
import { getCurrentSession, updateProfile } from './authApi';
import { getCurrentUser, saveCurrentUser } from './authStore';

export function ProfileSettingsPage() {
  const [email, setEmail] = useState(getCurrentUser()?.email ?? '');
  const [displayName, setDisplayName] = useState(getCurrentUser()?.displayName ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    getCurrentSession()
      .then((user) => {
        saveCurrentUser(user);
        setEmail(user.email);
        setDisplayName(user.displayName);
      })
      .catch((exception) => setError(exception instanceof Error ? exception.message : 'Could not load profile'));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    const trimmedName = displayName.trim();
    const wantsPasswordChange = currentPassword.length > 0 || newPassword.length > 0;

    if (!trimmedName) {
      setError('Display name is required.');
      setSaving(false);
      return;
    }

    if (wantsPasswordChange && (!currentPassword || !newPassword)) {
      setError('Enter your current password and a new password.');
      setSaving(false);
      return;
    }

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
      setError(exception instanceof Error ? exception.message : 'Could not save profile settings');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="page-section narrow">
      <PageHeader title="Profile Settings" description="Manage your display name and password." />

      {error ? <ErrorMessage message={error} /> : null}
      {notice ? <p className="notice-message">{notice}</p> : null}

      <form className="panel form-stack" onSubmit={handleSubmit}>
        <FormField label="Email" htmlFor="profile-email">
          <TextInput id="profile-email" value={email} disabled />
        </FormField>
        <FormField label="Display name" htmlFor="profile-display-name">
          <TextInput
            id="profile-display-name"
            value={displayName}
            onChange={(event) => {
              setDisplayName(event.target.value);
              setNotice('');
            }}
            maxLength={120}
          />
        </FormField>
        <div className="profile-password-group">
          <h3>Password</h3>
          <FormField label="Current password" htmlFor="profile-current-password">
            <TextInput
              id="profile-current-password"
              type="password"
              value={currentPassword}
              onChange={(event) => {
                setCurrentPassword(event.target.value);
                setNotice('');
              }}
            />
          </FormField>
          <FormField label="New password" htmlFor="profile-new-password">
            <TextInput
              id="profile-new-password"
              type="password"
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setNotice('');
              }}
            />
          </FormField>
        </div>
        <div className="page-actions">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save settings'}
          </Button>
        </div>
      </form>
    </section>
  );
}
