import { useState } from 'react';
import { DateInput } from '../../components/DateInput';
import {
  describeExerciseStatus,
  getExerciseStatusOnDate,
  validateResumeDate,
} from '../../domain/exerciseLifecycle';
import type { DateKey, Exercise } from '../../domain/exerciseTypes';
import styles from './LifecycleControls.module.css';

type LifecycleControlsProps = {
  exercise: Exercise;
  today: DateKey;
  onPause: (resumeDate?: string) => string | undefined;
  onEnd: () => void;
  onRestart: () => void;
};

export function LifecycleControls({
  exercise,
  today,
  onPause,
  onEnd,
  onRestart,
}: LifecycleControlsProps) {
  const [resumeDate, setResumeDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const status = getExerciseStatusOnDate(exercise, today);
  const description = describeExerciseStatus(exercise, today);

  function handlePauseClick() {
    const trimmed = resumeDate.trim() || undefined;
    const validationError = validateResumeDate(trimmed, today);
    if (validationError) {
      setError(validationError);
      return;
    }

    const pauseError = onPause(trimmed);
    if (pauseError) {
      setError(pauseError);
      return;
    }

    setResumeDate('');
    setError(null);
  }

  return (
    <section className={styles.box} aria-labelledby="exercise-lifecycle-heading">
      <div className={styles.header}>
        <h3 id="exercise-lifecycle-heading" className={styles.heading}>
          Status &amp; lifecycle
        </h3>
        <span
          className={`${styles.badge} ${
            status === 'active'
              ? styles.badgeActive
              : status === 'paused'
                ? styles.badgePaused
                : styles.badgeEnded
          }`}
        >
          {description}
        </span>
      </div>

      <p className={styles.help}>
        Pausing or ending stops future scheduling without deleting past exercise logs.
      </p>

      {status === 'active' && (
        <div className={styles.controls}>
          <div className={styles.pauseRow}>
            <div className={styles.dateField}>
              <label className={styles.label} htmlFor="exercise-resume-date">
                Resume on (optional)
              </label>
              <DateInput
                id="exercise-resume-date"
                className={styles.input}
                value={resumeDate}
                onChange={(nextValue) => {
                  setResumeDate(nextValue);
                  if (error) setError(null);
                }}
                aria-invalid={error ? 'true' : 'false'}
                aria-describedby={error ? 'exercise-resume-date-error' : undefined}
              />
            </div>
            <button type="button" className={styles.secondaryButton} onClick={handlePauseClick}>
              Pause
            </button>
            <button type="button" className={styles.warnButton} onClick={onEnd}>
              End
            </button>
          </div>
          {error && (
            <p id="exercise-resume-date-error" className={styles.error} role="alert">
              {error}
            </p>
          )}
        </div>
      )}

      {status === 'paused' && (
        <div className={styles.actionRow}>
          <button type="button" className={styles.primaryButton} onClick={onRestart}>
            Resume now
          </button>
          <button type="button" className={styles.warnButton} onClick={onEnd}>
            End exercise
          </button>
        </div>
      )}

      {status === 'ended' && (
        <div className={styles.actionRow}>
          <button type="button" className={styles.primaryButton} onClick={onRestart}>
            Restart exercise
          </button>
        </div>
      )}
    </section>
  );
}
