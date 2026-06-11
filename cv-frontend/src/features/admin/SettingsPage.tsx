import { useEffect, useState } from 'react';
import { notifyRuntimeSettingsChanged } from '../../app/settingsApi';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { AdminTabs } from './AdminTabs';
import { AppSetting, listSettings, updateSetting } from './adminApi';

const INTEGER_MIN = 1;
const INTEGER_MAX = 100;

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

  function renderControl(setting: AppSetting) {
    const value = draftValues[setting.key] ?? setting.value;

    if (setting.valueType === 'boolean') {
      const on = value === 'true';
      return (
        <button
          type="button"
          className={`toggle${on ? ' on' : ''}`}
          role="switch"
          aria-checked={on}
          aria-label={setting.displayName}
          onClick={() => updateDraft(setting, on ? 'false' : 'true')}
        >
          <span className="toggle-knob" />
        </button>
      );
    }

    if (setting.valueType === 'integer') {
      const current = Number(value) || INTEGER_MIN;
      return (
        <div className="stepper">
          <button
            type="button"
            className="step-btn"
            aria-label={`Decrease ${setting.displayName}`}
            disabled={current <= INTEGER_MIN}
            onClick={() => updateDraft(setting, String(Math.max(INTEGER_MIN, current - 1)))}
          >
            -
          </button>
          <span className="step-val">{current}</span>
          <button
            type="button"
            className="step-btn"
            aria-label={`Increase ${setting.displayName}`}
            disabled={current >= INTEGER_MAX}
            onClick={() => updateDraft(setting, String(Math.min(INTEGER_MAX, current + 1)))}
          >
            +
          </button>
        </div>
      );
    }

    return (
      <input
        className="text-input setting-input"
        type="text"
        aria-label={setting.displayName}
        maxLength={80}
        value={value}
        onChange={(event) => updateDraft(setting, event.target.value)}
      />
    );
  }

  return (
    <section className="page-section">
      <PageHeader title="Admin Panel" description="Manage users and workspace settings." />

      <AdminTabs />

      {error ? <ErrorMessage message={error} /> : null}
      {notice ? <p className="notice-message">{notice}</p> : null}

      {loading ? (
        <LoadingState />
      ) : (
        <div className="settings-card">
          {settings.map((setting) => {
            const draftValue = draftValues[setting.key] ?? setting.value;
            const changed = draftValue !== setting.value;
            const saving = savingKey === setting.key;

            return (
              <div className="set-row" key={setting.key}>
                <div className="set-info">
                  <strong>{setting.displayName}</strong>
                  <span>{setting.description}</span>
                </div>
                <div className="set-control">
                  {renderControl(setting)}
                  <Button
                    type="button"
                    variant={changed ? 'primary' : 'secondary'}
                    disabled={!changed || saving}
                    onClick={() => handleSave(setting)}
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
