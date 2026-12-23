import { useState } from 'react';
import type { FormEvent } from 'react';
import { DateInput } from '../../components/DateInput';
import type { DateKey } from '../../domain/exerciseTypes';
import styles from './ExerciseCard.module.css';

type ExerciseMovePopoverProps = {
  exerciseId: string;
  initialDate: DateKey;
  onMove: (targetDate: DateKey) => string | undefined;
  onClose: () => void;
};

export function ExerciseMovePopover({
  exerciseId,
  initialDate,
  onMove,
  onClose,
}: ExerciseMovePopoverProps) {
  const [moveDate, setMoveDate] = useState(initialDate);
  const [moveError, setMoveError] = useState<string | null>(null);
  const inputId = `move-date-${exerciseId}`;
  const errorId = `move-date-error-${exerciseId}`;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = onMove(moveDate);
    if (error) {
      setMoveError(error);
      return;
    }
    setMoveError(null);
    onClose();
  }

  return (
    <form className={styles.popover} onSubmit={handleSubmit} noValidate>
      <p className={styles.popoverTitle}>Move occurrence to another date</p>
      <div className={styles.popoverRow}>
        <label className="visually-hidden" htmlFor={inputId}>
          Target date
        </label>
        <div className={styles.moveDateWrap}>
          <DateInput
            id={inputId}
            className={styles.input}
            value={moveDate}
            aria-invalid={moveError ? 'true' : 'false'}
            aria-describedby={moveError ? errorId : undefined}
            onChange={(nextValue) => {
              setMoveDate(nextValue);
              if (moveError) setMoveError(null);
            }}
          />
        </div>
        <button type="submit" className={styles.popoverSave}>
          Move
        </button>
        <button type="button" className={styles.popoverCancel} onClick={onClose}>
          Cancel
        </button>
      </div>
      {moveError && (
        <p id={errorId} className={styles.error} role="alert">
          {moveError}
        </p>
      )}
    </form>
  );
}
