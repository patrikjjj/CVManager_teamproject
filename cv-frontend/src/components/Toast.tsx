import { useEffect } from 'react';
import { Icon } from './Icon';

type ToastProps = {
  message: string;
  /** Visual tone. Defaults to a success/positive tone. */
  tone?: 'success' | 'info' | 'danger';
  /** Auto-dismiss delay in ms. Defaults to 3500. */
  duration?: number;
  onDismiss: () => void;
};

/**
 * Lightweight, self-dismissing notice anchored to the bottom of the viewport.
 * Used for confirmations such as "CV deleted".
 */
export function Toast({ message, tone = 'success', duration = 3500, onDismiss }: ToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(timer);
  }, [message, duration, onDismiss]);

  return (
    <div className={`toast toast-${tone}`} role="status" aria-live="polite">
      <Icon name={tone === 'success' ? 'check' : tone === 'danger' ? 'alert' : 'shield'} size={16} strokeWidth={2.2} />
      <span>{message}</span>
      <button type="button" className="toast-close" onClick={onDismiss} aria-label="Dismiss notification">
        <Icon name="close" size={15} />
      </button>
    </div>
  );
}
