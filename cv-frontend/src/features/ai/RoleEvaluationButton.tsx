import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { FormField, TextInput } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { Modal } from '../../components/Modal';
import { parseRoleEvaluation } from './aiApi';
import { RoleEvaluationModal } from './RoleEvaluationModal';

type RoleEvaluationButtonProps = {
  aiEnabled: boolean;
  settingsLoading: boolean;
  /** True once the CV exists (edit mode). AI actions need a saved CV. */
  canRun: boolean;
  running: boolean;
  /** Latest role-evaluation result text, or '' when none. */
  evaluation: string;
  /** The role the latest evaluation was run against, for the result header. */
  evaluationRole: string;
  onEvaluate: (role: string) => void;
};

/**
 * Compact "Evaluate based on role" launcher for the editor header. Owns the role
 * input dialog and the result modal; the heavy preview takes the place the old
 * AI rail used to occupy.
 */
export function RoleEvaluationButton({
  aiEnabled,
  settingsLoading,
  canRun,
  running,
  evaluation,
  evaluationRole,
  onEvaluate
}: RoleEvaluationButtonProps) {
  const [inputOpen, setInputOpen] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [targetRole, setTargetRole] = useState('');

  // Open the result modal automatically whenever a fresh evaluation arrives.
  useEffect(() => {
    if (evaluation) setResultOpen(true);
  }, [evaluation]);

  const parsedEvaluation = evaluation ? parseRoleEvaluation(evaluation) : null;
  const disabled = settingsLoading || !aiEnabled;

  function runEvaluate() {
    if (!targetRole.trim()) return;
    onEvaluate(targetRole.trim());
    setInputOpen(false);
  }

  return (
    <>
      <Button
        type="button"
        variant="soft"
        onClick={() => setInputOpen(true)}
        disabled={disabled || running}
        title={!aiEnabled && !settingsLoading ? 'AI actions are disabled by the administrator' : undefined}
      >
        <Icon name="target" size={15} /> {running ? 'Evaluating…' : 'Evaluate based on role'}
      </Button>

      {evaluation && !resultOpen ? (
        <Button type="button" variant="secondary" className="small" onClick={() => setResultOpen(true)}>
          View role result
        </Button>
      ) : null}

      {inputOpen ? (
        <Modal ariaLabel="Evaluate based on role" onClose={() => setInputOpen(false)}>
          <div className="modal-head">
            <span className="ai-badge">
              <Icon name="target" size={16} strokeWidth={2} />
            </span>
            <div>
              <h3>Evaluate based on role</h3>
              <p>Enter the role or field you want this CV evaluated against.</p>
            </div>
          </div>
          <div className="form-stack">
            <FormField label="Target role or field" htmlFor="ai-role-input">
              <TextInput
                id="ai-role-input"
                value={targetRole}
                onChange={(event) => setTargetRole(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    runEvaluate();
                  }
                }}
                placeholder="e.g. Frontend developer"
                autoFocus
              />
            </FormField>
            {!canRun ? <p className="ai-hint">Save the CV first to run AI on it.</p> : null}
            <div className="section-actions modal-actions">
              <Button type="button" variant="secondary" onClick={() => setInputOpen(false)}>
                Cancel
              </Button>
              <Button type="button" onClick={runEvaluate} disabled={!targetRole.trim()}>
                Evaluate
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {resultOpen && evaluation ? (
        <RoleEvaluationModal
          evaluation={parsedEvaluation}
          rawText={evaluation}
          role={evaluationRole}
          onClose={() => setResultOpen(false)}
        />
      ) : null}
    </>
  );
}
