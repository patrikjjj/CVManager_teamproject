import { ReactNode, useEffect, useRef } from 'react';

type ModalProps = {
  /** Accessible name for the dialog (screen readers). */
  ariaLabel: string;
  onClose: () => void;
  /** Extra class names applied to the modal card (e.g. "eval-modal"). */
  className?: string;
  /** Close when the backdrop is clicked. Defaults to true. */
  closeOnBackdrop?: boolean;
  children: ReactNode;
};

/**
 * Shared dialog shell: backdrop, focus trap-lite, Escape-to-close, and focus
 * restoration. Reuses the existing .modal-backdrop / .modal-card styles so every
 * dialog in the app behaves and looks the same.
 */
export function Modal({ ariaLabel, onClose, className, closeOnBackdrop = true, children }: ModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    }

    document.addEventListener('keydown', handleKeyDown);

    // Move focus into the dialog so keyboard and screen-reader users start inside it.
    const focusTarget = cardRef.current?.querySelector<HTMLElement>(
      'input, textarea, select, button, [tabindex]:not([tabindex="-1"])'
    );
    (focusTarget ?? cardRef.current)?.focus();

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      // Restore focus to whatever opened the dialog, when it's still in the document.
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="presentation" onClick={closeOnBackdrop ? onClose : undefined}>
      <div
        ref={cardRef}
        className={`modal-card${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
