import { useState } from 'react';
import styles from './ConfirmInlineButton.module.css';

type ConfirmInlineButtonProps = {
  label: string;
  confirmMessage: string;
  confirmLabel?: string;
  keepLabel?: string;
  ariaLabel?: string;
  onConfirm: () => void;
};

export function ConfirmInlineButton({
  label,
  confirmMessage,
  confirmLabel = 'Confirm delete',
  keepLabel = 'Keep',
  ariaLabel,
  onConfirm,
}: ConfirmInlineButtonProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <span className={styles.wrapper}>
        <button
          type="button"
          className={styles.deleteButton}
          aria-label={ariaLabel}
          onClick={() => setConfirming(true)}
        >
          {label}
        </button>
      </span>
    );
  }

  return (
    <div className={styles.confirmBox} role="alert">
      <span className={styles.confirmText}>{confirmMessage}</span>
      <div className={styles.confirmActions}>
        <button type="button" className={styles.keepButton} onClick={() => setConfirming(false)}>
          {keepLabel}
        </button>
        <button
          type="button"
          className={styles.confirmButton}
          onClick={() => {
            setConfirming(false);
            onConfirm();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}
