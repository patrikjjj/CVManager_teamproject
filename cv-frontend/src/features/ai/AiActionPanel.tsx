import { useEffect, useState } from 'react';
import { DEFAULT_RUNTIME_SETTINGS, RuntimeSettings, getRuntimeSettings } from '../../app/settingsApi';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { LoadingState } from '../../components/LoadingState';
import { AiSuggestion, improveSummary, listSuggestions } from './aiApi';

type AiActionPanelProps = {
  cvId: number;
};

export function AiActionPanel({ cvId }: AiActionPanelProps) {
  const [suggestions, setSuggestions] = useState<AiSuggestion[]>([]);
  const [runtimeSettings, setRuntimeSettings] = useState<RuntimeSettings>(DEFAULT_RUNTIME_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [runningAction, setRunningAction] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setLoading(true);
    listSuggestions(cvId)
      .then(setSuggestions)
      .catch((exception) => setError(exception instanceof Error ? exception.message : 'Could not load suggestions'))
      .finally(() => setLoading(false));

    setSettingsLoading(true);
    getRuntimeSettings()
      .then(setRuntimeSettings)
      .catch(() => setRuntimeSettings(DEFAULT_RUNTIME_SETTINGS))
      .finally(() => setSettingsLoading(false));
  }, [cvId]);

  async function handleImproveSummary() {
    if (!runtimeSettings.aiEnabled) {
      setError('');
      setNotice('AI actions are disabled by the administrator.');
      return;
    }

    setRunningAction('summary');
    setError('');
    setNotice('');
    try {
      const suggestion = await improveSummary(cvId);
      setSuggestions((current) => [suggestion, ...current]);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'AI action failed');
    } finally {
      setRunningAction('');
    }
  }

  function handlePlaceholderAction(label: string) {
    setError('');
    if (!runtimeSettings.aiEnabled) {
      setNotice('AI actions are disabled by the administrator.');
      return;
    }

    setNotice(`${label} is listed as a planned AI action. The AS-IS backend currently implements summary improvement only.`);
  }

  const aiUnavailable = settingsLoading || !runtimeSettings.aiEnabled;

  return (
    <aside className="panel">
      <div className="panel-header">
        <h3>AI Actions</h3>
      </div>
      <div className="action-list">
        <Button type="button" onClick={handleImproveSummary} disabled={aiUnavailable || runningAction === 'summary'}>
          {runningAction === 'summary' ? 'Running...' : 'Improve summary'}
        </Button>
        <Button type="button" variant="secondary" disabled={aiUnavailable} onClick={() => handlePlaceholderAction('Improve education')}>
          Improve education
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={aiUnavailable}
          onClick={() => handlePlaceholderAction('Improve work experience')}
        >
          Improve work experience
        </Button>
        <Button type="button" variant="secondary" disabled={aiUnavailable} onClick={() => handlePlaceholderAction('Improve skills')}>
          Improve skills
        </Button>
        <Button type="button" variant="secondary" disabled={aiUnavailable} onClick={() => handlePlaceholderAction('Evaluate fit')}>
          Evaluate fit
        </Button>
      </div>
      {!settingsLoading && !runtimeSettings.aiEnabled ? (
        <p className="notice-message">AI actions are disabled by the administrator.</p>
      ) : null}
      {error ? <ErrorMessage message={error} /> : null}
      {notice ? <p className="notice-message">{notice}</p> : null}
      {loading ? (
        <LoadingState />
      ) : suggestions.length === 0 ? (
        <p className="muted">No suggestions yet.</p>
      ) : (
        <div className="suggestion-list">
          {suggestions.map((suggestion) => (
            <article className="suggestion" key={suggestion.id}>
              <strong>{suggestion.actionType}</strong>
              <span>{suggestion.status}</span>
              <p>{suggestion.suggestedText}</p>
            </article>
          ))}
        </div>
      )}
    </aside>
  );
}
