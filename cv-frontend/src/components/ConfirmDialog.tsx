import { ReactNode } from 'react';
import { Button } from './Button';
import { ErrorMessage } from './ErrorMessage';
import { Icon } from './Icon';
import { Modal } from './Modal';

type ConfirmDialogProps = {
  title: string;
  /** Optional name of the item being acted on, shown prominently. */
  itemName?: string;
  /** Body copy / warning. */
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Renders the confirm button in the danger style. Defaults to true. */
  destructive?: boolean;
  loading?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * In-app confirmation dialog used in place of window.confirm. Built on the shared
 * Modal so it gets Escape/backdrop close and focus handling for free.
 */
export function ConfirmDialog({
  title,
  itemName,
  children,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  destructive = true,
  loading = false,
  error,
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  return (
    <Modal ariaLabel={title} onClose={loading ? () => undefined : onCancel} className="confirm-modal">
      <div className="confirm-head">
        <span className={`confirm-icon${destructive ? ' danger' : ''}`}>
          <Icon name={destructive ? 'trash' : 'shield'} size={18} strokeWidth={2} />
        </span>
        <div>
          <h3>{title}</h3>
          {itemName ? <p className="confirm-item">{itemName}</p> : null}
        </div>
      </div>

      {children ? <div className="confirm-body">{children}</div> : null}
      {error ? <ErrorMessage message={error} /> : null}

      <div className="section-actions modal-actions">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant={destructive ? 'danger' : 'primary'}
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? 'Deleting…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
