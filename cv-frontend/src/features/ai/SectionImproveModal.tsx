import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';

export type FieldDef = { key: string; label: string };

type SectionImproveModalProps = {
  sectionLabel: string;
  fields: FieldDef[];
  /** Entries currently in the form, shown as the "before" column. */
  before: Record<string, unknown>[];
  /** Entries the AI proposes, shown as the "after" column. */
  after: Record<string, unknown>[];
  applying: boolean;
  onAccept: () => void;
  onClose: () => void;
};

function display(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

export function SectionImproveModal({
  sectionLabel,
  fields,
  before,
  after,
  applying,
  onAccept,
  onClose
}: SectionImproveModalProps) {
  const count = Math.max(before.length, after.length);

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card improve-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Review AI changes to ${sectionLabel}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <span className="ai-badge">
            <Icon name="spark" size={16} strokeWidth={2} />
          </span>
          <div>
            <h3>Review AI changes — {sectionLabel}</h3>
            <p>Compare the AI suggestion against your current entries. Nothing is saved until you apply.</p>
          </div>
        </div>

        <div className="improve-body">
          {count === 0 ? (
            <p className="eval-summary">The AI didn't propose any entries for this section.</p>
          ) : null}
          {Array.from({ length: count }).map((_, idx) => {
            const beforeEntry = before[idx] ?? {};
            const afterEntry = after[idx];
            const isNew = before[idx] === undefined;
            const isRemoved = afterEntry === undefined;
            return (
              <div key={idx} className="improve-entry">
                <div className="improve-entry-head">
                  <strong>{sectionLabel} {idx + 1}</strong>
                  {isNew ? <span className="chip acc">New</span> : null}
                  {isRemoved ? <span className="chip warn">Removed</span> : null}
                </div>
                <div className="improve-grid">
                  {fields.map((field) => {
                    const beforeValue = display(beforeEntry[field.key]);
                    const afterValue = display((afterEntry ?? {})[field.key]);
                    const changed = beforeValue !== afterValue;
                    return (
                      <div key={field.key} className={`improve-row${changed ? ' changed' : ''}`}>
                        <span className="improve-field">{field.label}</span>
                        <span className="improve-before">{beforeValue}</span>
                        <Icon name="chevR" size={13} style={{ color: 'var(--mut)', flex: 'none' }} />
                        <span className="improve-after">{afterValue}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="section-actions modal-actions">
          <Button type="button" variant="secondary" onClick={onClose} disabled={applying}>
            Cancel
          </Button>
          <Button type="button" onClick={onAccept} disabled={applying || count === 0}>
            {applying ? 'Applying…' : 'Accept & apply'}
          </Button>
        </div>
      </div>
    </div>
  );
}
