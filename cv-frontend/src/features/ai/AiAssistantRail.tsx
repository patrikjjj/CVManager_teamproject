import { FormEvent, useState } from 'react';
import { Button } from '../../components/Button';
import { ErrorMessage } from '../../components/ErrorMessage';
import { FormField, TextInput } from '../../components/FormField';
import { Icon } from '../../components/Icon';

type AiAssistantRailProps = {
  aiEnabled: boolean;
  settingsLoading: boolean;
  /** True once the CV exists (edit mode). AI actions need a saved CV. */
  canRun: boolean;
  summaryRunning: boolean;
  notice: string;
  error: string;
  onImproveSummary: () => void;
  onEvaluateRole: (role: string) => void;
};

export function AiAssistantRail({
  aiEnabled,
  settingsLoading,
  canRun,
  summaryRunning,
  notice,
  error,
  onImproveSummary,
  onEvaluateRole
}: AiAssistantRailProps) {
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [targetRole, setTargetRole] = useState('');

  const disabled = settingsLoading || !aiEnabled;

  function submitRole(event: FormEvent) {
    event.preventDefault();
    if (!targetRole.trim()) return;
    onEvaluateRole(targetRole.trim());
    setRoleModalOpen(false);
  }

  return (
    <aside className="panel ai-panel ai-rail">
      <div className="ai-rail-head">
        <span className="ai-badge">
          <Icon name="spark" size={15} strokeWidth={2} />
        </span>
        <div>
          <strong>AI assistant</strong>
          <span>Improve the whole CV — nothing changes without your review.</span>
        </div>
      </div>

      <div className="action-list">
        <button
          type="button"
          className="ai-action"
          onClick={onImproveSummary}
          disabled={disabled || summaryRunning}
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
          onClick={() => setRoleModalOpen(true)}
          disabled={disabled}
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

      {!settingsLoading && !aiEnabled ? (
        <p className="notice-message">AI actions are disabled by the administrator.</p>
      ) : !canRun ? (
        <p className="ai-hint">Save the CV first to run AI on it.</p>
      ) : null}
      {error ? <ErrorMessage message={error} /> : null}
      {notice ? <p className="notice-message">{notice}</p> : null}

      <div className="ai-rail-foot">
        <Icon name="shield" size={13} strokeWidth={2} />
        <span>Suggestions are drafts. You review them on the CV before anything changes.</span>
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
            <form className="form-stack" onSubmit={submitRole}>
              <FormField label="Target role or field" htmlFor="ai-role-input">
                <TextInput
                  id="ai-role-input"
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
                <Button type="submit" disabled={!targetRole.trim()}>
                  Evaluate
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
