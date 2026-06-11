import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';

type SummaryImproveModalProps = {
  /** The summary currently in the form, shown as "before". */
  original: string;
  /** The AI's improved summary, shown as "after". */
  improved: string;
  /** Short bullet points explaining why the new version is stronger. */
  rationale: string[];
  applying: boolean;
  onAccept: () => void;
  onClose: () => void;
};

export function SummaryImproveModal({
  original,
  improved,
  rationale,
  applying,
  onAccept,
  onClose
}: SummaryImproveModalProps) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card improve-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Review AI changes to summary"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <span className="ai-badge">
            <Icon name="spark" size={16} strokeWidth={2} />
          </span>
          <div>
            <h3>Review AI changes — Summary</h3>
            <p>Compare the AI suggestion against your current summary. Nothing is saved until you apply.</p>
          </div>
        </div>

        <div className="improve-body">
          <div className="summary-compare">
            <div className="summary-col">
              <span className="summary-col-label">Current</span>
              <p className="summary-text muted">{original.trim() ? original : '— empty —'}</p>
            </div>
            <div className="summary-col">
              <span className="summary-col-label acc">AI suggestion</span>
              <p className="summary-text">{improved}</p>
            </div>
          </div>

          {rationale.length > 0 ? (
            <div className="eval-block">
              <div className="eval-block-head tone-ok">
                <Icon name="spark" size={14} strokeWidth={2.2} />
                <strong>Why this is better</strong>
              </div>
              <ul className="eval-list">
                {rationale.map((reason, i) => (
                  <li key={i}>{reason}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="section-actions modal-actions">
          <Button type="button" variant="secondary" onClick={onClose} disabled={applying}>
            Cancel
          </Button>
          <Button type="button" onClick={onAccept} disabled={applying || !improved.trim()}>
            {applying ? 'Applying…' : 'Accept & apply'}
          </Button>
        </div>
      </div>
    </div>
  );
}
