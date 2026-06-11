import { FormEvent, useEffect, useState } from 'react';
import { DEFAULT_RUNTIME_SETTINGS, RuntimeSettings, getRuntimeSettings } from '../../app/settingsApi';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField, TextInput } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { improveSummary } from './aiApi';

type AiActionPanelProps = {
  cvId: number;
};

export function AiActionPanel({ cvId }: AiActionPanelProps) {
  const [runtimeSettings, setRuntimeSettings] = useState<RuntimeSettings>(DEFAULT_RUNTIME_SETTINGS);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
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

  function handleRoleEvaluation(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (!runtimeSettings.aiEnabled) {
      setNotice('AI actions are disabled by the administrator.');
      setRoleModalOpen(false);
      return;
    }

    if (!targetRole.trim()) {
      setNotice('Enter a target role or field first.');
      return;
    }

    setNotice('Role fit check is not implemented yet.');
    setRoleModalOpen(false);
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
    <aside className="panel ai-panel">
      <div className="ai-rail-head">
        <span className="ai-badge">
          <Icon name="spark" size={15} strokeWidth={2} />
        </span>
        <div>
          <strong>AI assistant</strong>
          <span>Pick an action — nothing is applied without your review.</span>
        </div>
      </div>

      <div className="action-list">
        <button
          type="button"
          className="ai-action"
          onClick={handleImproveSummary}
          disabled={aiUnavailable || summaryRunning}
        >
          <span className="ai-action-ic">
            <Icon name="pen" size={16} />
          </span>
          <span className="ai-action-txt">
            <strong>{summaryRunning ? 'Improving summary…' : 'Improve summary'}</strong>
            <span>Sharper, more confident wording</span>
          </span>
          <Icon name="chevR" size={14} style={{ color: 'var(--mut)' }} />
        </button>

        <button
          type="button"
          className="ai-action"
          onClick={() => {
            setError('');
            setNotice('');
            setRoleModalOpen(true);
          }}
          disabled={aiUnavailable}
        >
          <span className="ai-action-ic">
            <Icon name="target" size={16} />
          </span>
          <span className="ai-action-txt">
            <strong>Evaluate based on role</strong>
            <span>Score this CV against a target role</span>
          </span>
          <Icon name="chevR" size={14} style={{ color: 'var(--mut)' }} />
        </button>
      </div>

      {!settingsLoading && !runtimeSettings.aiEnabled ? (
        <p className="notice-message">AI actions are disabled by the administrator.</p>
      ) : null}
      {error ? <ErrorMessage message={error} /> : null}
      {notice ? <p className="notice-message">{notice}</p> : null}

      <div className="ai-rail-foot">
        <Icon name="shield" size={13} strokeWidth={2} />
        <span>Suggestions are drafts. You review them before anything changes.</span>
      </div>

      {roleModalOpen ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setRoleModalOpen(false)}>
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-label="Evaluate based on role"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <span className="ai-badge">
                <Icon name="target" size={16} strokeWidth={2} />
              </span>
              <div>
                <h3>Evaluate based on role</h3>
                <p>Enter the role or field you want this CV evaluated against.</p>
              </div>
            </div>
            <form className="form-stack" onSubmit={handleRoleEvaluation}>
              <FormField label="Target role or field" htmlFor={`role-fit-${cvId}`}>
                <TextInput
                  id={`role-fit-${cvId}`}
                  value={targetRole}
                  onChange={(event) => setTargetRole(event.target.value)}
                  placeholder="e.g. Frontend developer"
                  autoFocus
                />
              </FormField>
              <div className="section-actions">
                <Button type="button" variant="secondary" onClick={() => setRoleModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Evaluate</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
