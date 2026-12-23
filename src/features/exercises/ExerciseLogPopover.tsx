import { useState } from 'react';
import type { FormEvent } from 'react';
import { DateTimeInput } from '../../components/DateTimeInput';
import {
  durationInputToSeconds,
  secondsToDurationValue,
  validateExerciseLogMetrics,
} from '../../domain/exerciseTypes';
import type {
  DurationUnit,
  Exercise,
  ExerciseLog,
  ExerciseLogValidationErrors,
} from '../../domain/exerciseTypes';
import {
  isDateTimeInputValid,
  isoToDateTimeInput,
  nowForDateTimeInput,
  toIsoString,
} from '../../utils/dateTime';
import { parseOptionalNumber } from '../../utils/numbers';
import styles from './ExerciseCard.module.css';

export type DetailedLogPayload = {
  completedAt: string;
  setsCompleted?: number;
  repetitions?: number;
  durationSeconds?: number;
  durationUnit?: DurationUnit;
  restSeconds?: number;
  resistance?: string;
  notes?: string;
};

type DetailsForm = {
  slotIndex: number;
  completedAt: string;
  setsCompleted: string;
  repetitions: string;
  durationValue: string;
  durationUnit: DurationUnit;
  exactDurationSeconds?: number;
  restSeconds: string;
  resistance: string;
  notes: string;
};

type ExerciseLogPopoverProps = {
  exercise: Exercise;
  targetForDate: number;
  slotLogs: Array<ExerciseLog | undefined>;
  onSave: (slotIndex: number, payload: DetailedLogPayload, existingLog?: ExerciseLog) => void;
  onClose: () => void;
};

function buildDetailsForm(
  exercise: Exercise,
  slotLogs: Array<ExerciseLog | undefined>,
  slotIndex: number,
): DetailsForm {
  const existing = slotLogs[slotIndex];
  const durationUnit: DurationUnit = existing?.durationUnit ?? exercise.durationUnit ?? 'seconds';
  const durationSeconds = existing ? existing.durationSeconds : exercise.durationSeconds;

  return {
    slotIndex,
    completedAt: existing ? isoToDateTimeInput(existing.completedAt) : nowForDateTimeInput(),
    setsCompleted: existing
      ? existing.setsCompleted !== undefined
        ? String(existing.setsCompleted)
        : ''
      : exercise.sets !== undefined
        ? String(exercise.sets)
        : '',
    repetitions: existing
      ? existing.repetitions !== undefined
        ? String(existing.repetitions)
        : ''
      : exercise.repetitions !== undefined
        ? String(exercise.repetitions)
        : '',
    durationValue:
      durationSeconds !== undefined
        ? String(secondsToDurationValue(durationSeconds, durationUnit))
        : '',
    durationUnit,
    exactDurationSeconds: durationSeconds,
    restSeconds: existing
      ? existing.restSeconds !== undefined
        ? String(existing.restSeconds)
        : ''
      : exercise.restSeconds !== undefined
        ? String(exercise.restSeconds)
        : '',
    resistance: existing ? (existing.resistance ?? '') : (exercise.resistance ?? ''),
    notes: existing?.notes ?? '',
  };
}

export function ExerciseLogPopover({
  exercise,
  targetForDate,
  slotLogs,
  onSave,
  onClose,
}: ExerciseLogPopoverProps) {
  const firstOpenIndex = slotLogs.findIndex((log) => !log);
  const initialSlot = firstOpenIndex === -1 ? 0 : firstOpenIndex;
  const [form, setForm] = useState<DetailsForm>(() =>
    buildDetailsForm(exercise, slotLogs, initialSlot),
  );
  const [errors, setErrors] = useState<ExerciseLogValidationErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  function handleSlotSelect(nextSlot: number) {
    setForm(buildDetailsForm(exercise, slotLogs, nextSlot));
    setErrors({});
    setSubmitAttempted(false);
  }

  function handleUnitChange(nextUnit: DurationUnit) {
    setForm((current) => {
      if (current.durationUnit === nextUnit) return current;
      const trimmed = current.durationValue.trim();
      if (!trimmed) {
        return { ...current, durationUnit: nextUnit, exactDurationSeconds: undefined };
      }
      const numeric = Number(trimmed);
      if (!Number.isFinite(numeric) || numeric <= 0) {
        return { ...current, durationUnit: nextUnit };
      }
      const baseSeconds =
        current.exactDurationSeconds !== undefined
          ? current.exactDurationSeconds
          : durationInputToSeconds(numeric, current.durationUnit);
      return {
        ...current,
        durationUnit: nextUnit,
        exactDurationSeconds: baseSeconds,
        durationValue: String(secondsToDurationValue(baseSeconds, nextUnit)),
      };
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);

    const rawDuration = parseOptionalNumber(form.durationValue);
    let durationSeconds: number | undefined;
    if (rawDuration !== undefined) {
      if (Number.isFinite(rawDuration)) {
        durationSeconds =
          form.exactDurationSeconds !== undefined
            ? form.exactDurationSeconds
            : durationInputToSeconds(rawDuration, form.durationUnit);
      } else {
        durationSeconds = rawDuration;
      }
    }

    const completedAtValid = isDateTimeInputValid(form.completedAt);
    const completedAtIso = completedAtValid ? toIsoString(form.completedAt) : form.completedAt;

    const payload: DetailedLogPayload = {
      completedAt: completedAtIso,
      setsCompleted: parseOptionalNumber(form.setsCompleted),
      repetitions: parseOptionalNumber(form.repetitions),
      durationSeconds,
      durationUnit: durationSeconds !== undefined ? form.durationUnit : undefined,
      restSeconds: parseOptionalNumber(form.restSeconds),
      resistance: form.resistance.trim() || undefined,
      notes: form.notes.trim() || undefined,
    };

    const nextErrors = validateExerciseLogMetrics(payload, new Date());
    if (!completedAtValid) {
      nextErrors.completedAt = 'Enter a valid completion date and time.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSave(form.slotIndex, payload, slotLogs[form.slotIndex]);
    onClose();
  }

  const hasErrors = submitAttempted && Object.keys(errors).length > 0;
  const maxDateTime = nowForDateTimeInput();

  return (
    <form className={styles.popover} onSubmit={handleSubmit} noValidate>
      <p className={styles.popoverTitle}>Log session details</p>

      {hasErrors && (
        <p className={styles.error} role="alert">
          Please fix the invalid fields below.
        </p>
      )}

      {targetForDate > 1 && (
        <div className={styles.popoverField}>
          <label className={styles.popoverLabel} htmlFor={`details-slot-${exercise.id}`}>
            Slot
          </label>
          <select
            id={`details-slot-${exercise.id}`}
            className={styles.input}
            value={form.slotIndex}
            onChange={(event) => handleSlotSelect(Number(event.target.value))}
          >
            {Array.from({ length: targetForDate }, (_, idx) => (
              <option key={idx} value={idx}>
                Slot {idx + 1} {slotLogs[idx] ? '(logged)' : '(empty)'}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className={styles.popoverField}>
        <label className={styles.popoverLabel} htmlFor={`details-time-${exercise.id}`}>
          Completed date and time
        </label>
        <DateTimeInput
          id={`details-time-${exercise.id}`}
          className={styles.input}
          max={maxDateTime}
          value={form.completedAt}
          aria-invalid={errors.completedAt ? 'true' : 'false'}
          aria-describedby={errors.completedAt ? `details-time-error-${exercise.id}` : undefined}
          onChange={(nextValue) =>
            setForm((current) => ({ ...current, completedAt: nextValue }))
          }
        />
        {errors.completedAt && (
          <p id={`details-time-error-${exercise.id}`} className={styles.error} role="alert">
            {errors.completedAt}
          </p>
        )}
      </div>

      <div className={styles.popoverGrid}>
        <div className={styles.popoverField}>
          <label className={styles.popoverLabel} htmlFor={`details-sets-${exercise.id}`}>
            Sets
          </label>
          <input
            id={`details-sets-${exercise.id}`}
            className={styles.input}
            type="number"
            min="1"
            step="1"
            value={form.setsCompleted}
            aria-invalid={errors.setsCompleted ? 'true' : 'false'}
            aria-describedby={
              errors.setsCompleted ? `details-sets-error-${exercise.id}` : undefined
            }
            onChange={(event) =>
              setForm((current) => ({ ...current, setsCompleted: event.target.value }))
            }
          />
          {errors.setsCompleted && (
            <p id={`details-sets-error-${exercise.id}`} className={styles.error} role="alert">
              {errors.setsCompleted}
            </p>
          )}
        </div>

        <div className={styles.popoverField}>
          <label className={styles.popoverLabel} htmlFor={`details-reps-${exercise.id}`}>
            Reps
          </label>
          <input
            id={`details-reps-${exercise.id}`}
            className={styles.input}
            type="number"
            min="1"
            step="1"
            value={form.repetitions}
            aria-invalid={errors.repetitions ? 'true' : 'false'}
            aria-describedby={errors.repetitions ? `details-reps-error-${exercise.id}` : undefined}
            onChange={(event) =>
              setForm((current) => ({ ...current, repetitions: event.target.value }))
            }
          />
          {errors.repetitions && (
            <p id={`details-reps-error-${exercise.id}`} className={styles.error} role="alert">
              {errors.repetitions}
            </p>
          )}
        </div>
      </div>

      <div className={styles.popoverField}>
        <label className={styles.popoverLabel} htmlFor={`details-duration-${exercise.id}`}>
          Duration
        </label>
        <div className={styles.durationRow}>
          <input
            id={`details-duration-${exercise.id}`}
            className={styles.input}
            type="number"
            min="0"
            step="any"
            value={form.durationValue}
            aria-invalid={errors.duration ? 'true' : 'false'}
            aria-describedby={errors.duration ? `details-duration-error-${exercise.id}` : undefined}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                durationValue: event.target.value,
                exactDurationSeconds: undefined,
              }))
            }
          />
          <div className={styles.unitToggle} role="group" aria-label="Actual duration unit">
            <button
              type="button"
              className={`${styles.unitButton} ${
                form.durationUnit === 'seconds' ? styles.unitActive : ''
              }`}
              aria-pressed={form.durationUnit === 'seconds'}
              onClick={() => handleUnitChange('seconds')}
            >
              sec
            </button>
            <button
              type="button"
              className={`${styles.unitButton} ${
                form.durationUnit === 'minutes' ? styles.unitActive : ''
              }`}
              aria-pressed={form.durationUnit === 'minutes'}
              onClick={() => handleUnitChange('minutes')}
            >
              min
            </button>
          </div>
        </div>
        {errors.duration && (
          <p id={`details-duration-error-${exercise.id}`} className={styles.error} role="alert">
            {errors.duration}
          </p>
        )}
      </div>

      <div className={styles.popoverGrid}>
        <div className={styles.popoverField}>
          <label className={styles.popoverLabel} htmlFor={`details-rest-${exercise.id}`}>
            Rest (sec)
          </label>
          <input
            id={`details-rest-${exercise.id}`}
            className={styles.input}
            type="number"
            min="0"
            step="any"
            value={form.restSeconds}
            aria-invalid={errors.restSeconds ? 'true' : 'false'}
            aria-describedby={errors.restSeconds ? `details-rest-error-${exercise.id}` : undefined}
            onChange={(event) =>
              setForm((current) => ({ ...current, restSeconds: event.target.value }))
            }
          />
          {errors.restSeconds && (
            <p id={`details-rest-error-${exercise.id}`} className={styles.error} role="alert">
              {errors.restSeconds}
            </p>
          )}
        </div>

        <div className={styles.popoverField}>
          <label className={styles.popoverLabel} htmlFor={`details-resistance-${exercise.id}`}>
            Resistance
          </label>
          <input
            id={`details-resistance-${exercise.id}`}
            className={styles.input}
            type="text"
            value={form.resistance}
            onChange={(event) =>
              setForm((current) => ({ ...current, resistance: event.target.value }))
            }
          />
        </div>
      </div>

      <div className={styles.popoverField}>
        <label className={styles.popoverLabel} htmlFor={`details-notes-${exercise.id}`}>
          Notes
        </label>
        <textarea
          id={`details-notes-${exercise.id}`}
          className={styles.textarea}
          rows={2}
          value={form.notes}
          onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
          placeholder="How did it feel?"
        />
      </div>

      <div className={styles.popoverActions}>
        <button type="button" className={styles.popoverCancel} onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className={styles.popoverSave}>
          Save details
        </button>
      </div>
    </form>
  );
}
