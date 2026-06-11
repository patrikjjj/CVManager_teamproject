import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { RoleEvaluation } from './aiApi';

type RoleEvaluationModalProps = {
  evaluation: RoleEvaluation | null;
  /** Raw suggestion text, shown when the result couldn't be parsed as structured JSON. */
  rawText: string;
  /** The role this CV was evaluated against, for the header. */
  role: string;
  onClose: () => void;
};

// Maps the verdict (and score as a fallback) to a status tone used for the badge and ring.
function verdictTone(evaluation: RoleEvaluation): 'ok' | 'warn' | 'danger' {
  const verdict = evaluation.verdict.toLowerCase();
  if (verdict.includes('strong')) return 'ok';
  if (verdict.includes('not')) return 'danger';
  if (verdict.includes('partial')) return 'warn';
  const score = evaluation.score ?? 0;
  if (score >= 75) return 'ok';
  if (score >= 45) return 'warn';
  return 'danger';
}

function ScoreRing({ score, tone }: { score: number; tone: 'ok' | 'warn' | 'danger' }) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  return (
    <div className={`score-ring tone-${tone}`} role="img" aria-label={`Match score ${score} out of 100`}>
      <svg viewBox="0 0 72 72" width="72" height="72">
        <circle className="score-ring-track" cx="36" cy="36" r={radius} />
        <circle
          className="score-ring-value"
          cx="36"
          cy="36"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 36 36)"
        />
      </svg>
      <span className="score-ring-num">{score}</span>
    </div>
  );
}

function EvalList({ icon, title, items, tone }: {
  icon: 'check' | 'target' | 'spark' | 'out';
  title: string;
  items: string[];
  tone?: 'ok' | 'warn';
}) {
  if (items.length === 0) return null;
  return (
    <div className="eval-block">
      <div className={`eval-block-head${tone ? ` tone-${tone}` : ''}`}>
        <Icon name={icon} size={14} strokeWidth={2.2} />
        <strong>{title}</strong>
      </div>
      <ul className="eval-list">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function RoleEvaluationModal({ evaluation, rawText, role, onClose }: RoleEvaluationModalProps) {
  const tone = evaluation ? verdictTone(evaluation) : 'warn';

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card eval-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Role evaluation result"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="eval-modal-head">
          {evaluation && evaluation.score !== null ? (
            <ScoreRing score={evaluation.score} tone={tone} />
          ) : (
            <span className="ai-badge">
              <Icon name="target" size={18} strokeWidth={2} />
            </span>
          )}
          <div className="eval-modal-title">
            <div className="eval-verdict-row">
              {evaluation?.verdict ? <span className={`chip ${tone === 'danger' ? 'warn' : tone}`}>{evaluation.verdict}</span> : null}
              <h3>Role evaluation</h3>
            </div>
            {role ? <p className="eval-role">Evaluated against <strong>{role}</strong></p> : null}
          </div>
        </div>

        {evaluation ? (
          <div className="eval-body">
            {evaluation.summary ? <p className="eval-summary">{evaluation.summary}</p> : null}

            <EvalList icon="spark" title="Quick wins" items={evaluation.quickWins} tone="warn" />

            <div className="eval-cols">
              <EvalList icon="check" title="Strengths" items={evaluation.strengths} tone="ok" />
              <EvalList icon="target" title="Gaps" items={evaluation.gaps} tone="warn" />
            </div>

            <EvalList icon="check" title="Recommendations" items={evaluation.recommendations} />

            {evaluation.betterFitRoles.length > 0 ? (
              <div className="eval-block">
                <div className="eval-block-head">
                  <Icon name="out" size={14} strokeWidth={2.2} />
                  <strong>Roles you may fit better</strong>
                </div>
                <div className="eval-chips">
                  {evaluation.betterFitRoles.map((r, i) => (
                    <span key={i} className="chip acc">{r}</span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          // Fallback: the suggestion wasn't structured JSON (e.g. an older evaluation).
          <p className="eval-summary">{rawText}</p>
        )}

        <div className="page-actions">
          <Button type="button" onClick={onClose}>Done</Button>
        </div>
      </div>
    </div>
  );
}
