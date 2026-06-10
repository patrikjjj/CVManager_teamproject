import { useEffect, useState } from 'react';
import { notifyRuntimeSettingsChanged } from '../../app/settingsApi';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { AppSetting, listSettings, updateSetting } from './adminApi';

export function SettingsPage() {
  const [settings, setSettings] = useState<AppSetting[]>([]);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    listSettings()
      .then(applySettings)
      .catch((exception) => setError(exception instanceof Error ? exception.message : 'Could not load settings'))
      .finally(() => setLoading(false));
  }, []);

  function applySettings(nextSettings: AppSetting[]) {
    setSettings(nextSettings);
    setDraftValues(Object.fromEntries(nextSettings.map((setting) => [setting.key, setting.value])));
  }

  function updateDraft(setting: AppSetting, value: string) {
    setDraftValues((current) => ({ ...current, [setting.key]: value }));
    setNotice('');
  }

  async function handleSave(setting: AppSetting) {
    setSavingKey(setting.key);
    setError('');
    setNotice('');

    try {
      const updated = await updateSetting(setting.key, draftValues[setting.key] ?? setting.value);
      setSettings((current) => current.map((candidate) => (candidate.key === updated.key ? updated : candidate)));
      setDraftValues((current) => ({ ...current, [updated.key]: updated.value }));
      notifyRuntimeSettingsChanged();
      setNotice('Setting saved.');
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Could not save setting');
    } finally {
      setSavingKey('');
    }
  }

  function renderSettingInput(setting: AppSetting) {
    const value = draftValues[setting.key] ?? setting.value;

    if (setting.valueType === 'boolean') {
      return (
        <label className="toggle-control">
          <input
            type="checkbox"
            aria-label={setting.displayName}
            checked={value === 'true'}
            onChange={(event) => updateDraft(setting, event.target.checked ? 'true' : 'false')}
          />
          <span>{value === 'true' ? 'Enabled' : 'Disabled'}</span>
        </label>
      );
    }

    return (
      <input
        className="text-input setting-input"
        type={setting.valueType === 'integer' ? 'number' : 'text'}
        aria-label={setting.displayName}
        min={setting.valueType === 'integer' ? 1 : undefined}
        max={setting.valueType === 'integer' ? 100 : undefined}
        maxLength={setting.valueType === 'text' ? 80 : undefined}
        value={value}
        onChange={(event) => updateDraft(setting, event.target.value)}
      />
    );
  }

  return (
    <section className="page-section">
      <PageHeader
        title="Admin Settings"
        description="Manage application behavior available to administrators."
      />
      {error ? <ErrorMessage message={error} /> : null}
      {notice ? <p className="notice-message">{notice}</p> : null}
      {loading ? (
        <LoadingState />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Setting</th>
                <th>Value</th>
                <th>Description</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {settings.map((setting) => {
                const draftValue = draftValues[setting.key] ?? setting.value;
                const changed = draftValue !== setting.value;
                const saving = savingKey === setting.key;

                return (
                  <tr key={setting.key}>
                    <td>
                      <div className="setting-name">
                        <strong>{setting.displayName}</strong>
                        <span>{setting.key}</span>
                      </div>
                    </td>
                    <td>{renderSettingInput(setting)}</td>
                    <td>{setting.description}</td>
                    <td>
                      <Button type="button" variant="secondary" disabled={!changed || saving} onClick={() => handleSave(setting)}>
                        {saving ? 'Saving...' : 'Save'}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
