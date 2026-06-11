import { useEffect, useState } from 'react';
import { DEFAULT_RUNTIME_SETTINGS, RuntimeSettings, getRuntimeSettings } from '../../app/settingsApi';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField, TextInput } from '../../components/FormField';
import { improveSummary } from './aiApi';

type AiActionPanelProps = {
  cvId: number;
};

export function AiActionPanel({ cvId }: AiActionPanelProps) {
  const [runtimeSettings, setRuntimeSettings] = useState<RuntimeSettings>(DEFAULT_RUNTIME_SETTINGS);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [targetRole, setTargetRole] = useState('');
  const [summaryRunning, setSummaryRunning] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setSettingsLoading(true);
    getRuntimeSettings()
      .then(setRuntimeSettings)
      .catch(() => setRuntimeSettings(DEFAULT_RUNTIME_SETTINGS))
      .finally(() => setSettingsLoading(false));
  }, [cvId]);

  function handleRoleFitCheck() {
    setError('');
    if (!runtimeSettings.aiEnabled) {
      setNotice('AI actions are disabled by the administrator.');
      return;
    }

    if (!targetRole.trim()) {
      setNotice('Enter a target role or field first.');
      return;
    }

    setNotice('Role fit check is not implemented yet.');
  }

  async function handleImproveSummary() {
    setError('');
    setNotice('');
    if (!runtimeSettings.aiEnabled) {
      setNotice('AI actions are disabled by the administrator.');
      return;
    }

    setSummaryRunning(true);
    try {
      await improveSummary(cvId);
      setNotice('Summary improvement suggestion created.');
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'Improve summary failed');
    } finally {
      setSummaryRunning(false);
    }
  }

  const aiUnavailable = settingsLoading || !runtimeSettings.aiEnabled;

  return (
    <aside className="panel">
      <div className="panel-header">
        <h3>AI Actions</h3>
      </div>
      <div className="action-list">
        <Button type="button" onClick={handleImproveSummary} disabled={aiUnavailable || summaryRunning}>
          {summaryRunning ? 'Improving...' : 'Improve summary'}
        </Button>
        <FormField label="Target role or field" htmlFor={`role-fit-${cvId}`}>
          <TextInput
            id={`role-fit-${cvId}`}
            value={targetRole}
            onChange={(event) => setTargetRole(event.target.value)}
            placeholder="Frontend developer"
          />
        </FormField>
        <Button type="button" variant="secondary" disabled={aiUnavailable} onClick={handleRoleFitCheck}>
          Role fit check
        </Button>
      </div>
      {!settingsLoading && !runtimeSettings.aiEnabled ? (
        <p className="notice-message">AI actions are disabled by the administrator.</p>
      ) : null}
      {error ? <ErrorMessage message={error} /> : null}
      {notice ? <p className="notice-message">{notice}</p> : null}
    </aside>
  );
}
