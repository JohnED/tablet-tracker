import { useState } from 'react';
import type { FormEvent } from 'react';
import { isEverydayExercise } from '../../domain/exerciseSchedule';
import type { ScheduleReason } from '../../domain/exerciseSchedule';
import {
  durationInputToSeconds,
  formatExerciseTargetSummary,
  formatWeekdaysSummary,
  secondsToDurationValue,
  validateExerciseLogMetrics,
} from '../../domain/exerciseTypes';
import type {
  DateKey,
  DateOverride,
  DurationUnit,
  Exercise,
  ExerciseLog,
  ExerciseLogValidationErrors,
} from '../../domain/exerciseTypes';
import { isDateTimeInputValid, nowForDateTimeInput, toIsoString } from '../../utils/dateTime';
import type { DragReorderProps } from './useDragReorder';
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

type ExerciseCardProps = {
  exercise: Exercise;
  selectedDate: DateKey;
  targetForDate: number;
  slotLogs: Array<ExerciseLog | undefined>;
  reason: ScheduleReason;
  override?: DateOverride;
  streak: number;
  canMoveEarlier: boolean;
  canMoveLater: boolean;
  dragProps: DragReorderProps;
  onMoveEarlier: () => void;
  onMoveLater: () => void;
  onQuickLog: (slotIndex: number) => void;
  onRemoveLog: (log: ExerciseLog) => void;
  onSaveDetails: (slotIndex: number, payload: DetailedLogPayload, existingLog?: ExerciseLog) => void;
  onEdit: () => void;
  onMoveOccurrence: (targetDate: DateKey) => string | undefined;
  onSkip: () => void;
  onRemoveBonus: () => void;
};

type DetailsForm = {
  slotIndex: number;
  completedAt: string;
  setsCompleted: string;
  repetitions: string;
  durationValue: string;
  durationUnit: DurationUnit;
  restSeconds: string;
  resistance: string;
  notes: string;
};

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function isoToDateTimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return nowForDateTimeInput();
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(
    date.getHours(),
  )}:${pad2(date.getMinutes())}`;
}

function parseOptionalNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return Number(trimmed);
}

function buildDetailsForm(
  exercise: Exercise,
  slotLogs: Array<ExerciseLog | undefined>,
  slotIndex: number,
): DetailsForm {
  const existing = slotLogs[slotIndex];
  const durationUnit: DurationUnit =
    existing?.durationUnit ?? exercise.durationUnit ?? 'seconds';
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

export function ExerciseCard({
  exercise,
  selectedDate,
  targetForDate,
  slotLogs,
  reason,
  override,
  streak,
  canMoveEarlier,
  canMoveLater,
  dragProps,
  onMoveEarlier,
  onMoveLater,
  onQuickLog,
  onRemoveLog,
  onSaveDetails,
  onEdit,
  onMoveOccurrence,
  onSkip,
  onRemoveBonus,
}: ExerciseCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsForm, setDetailsForm] = useState<DetailsForm>(() =>
    buildDetailsForm(exercise, slotLogs, 0),
  );
  const [detailsErrors, setDetailsErrors] = useState<ExerciseLogValidationErrors>({});
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveDate, setMoveDate] = useState(selectedDate);
  const [moveError, setMoveError] = useState<string | null>(null);

  const completedCount = slotLogs.filter(Boolean).length;
  const allComplete = targetForDate > 0 && completedCount >= targetForDate;
  const targetSummary = formatExerciseTargetSummary(exercise);
  const isEveryday = isEverydayExercise(exercise);
  const showMoveDay = !isEveryday && (reason === 'scheduled' || reason === 'moved-in');
  const showSkip = isEveryday && reason === 'scheduled';
  const showRemoveBonus = reason === 'bonus';

  function openDetails() {
    if (detailsOpen) {
      setDetailsOpen(false);
      return;
    }
    const firstOpenIndex = slotLogs.findIndex((log) => !log);
    const initialSlot = firstOpenIndex === -1 ? 0 : firstOpenIndex;
    setDetailsForm(buildDetailsForm(exercise, slotLogs, initialSlot));
    setDetailsErrors({});
    setMoveOpen(false);
    setDetailsOpen(true);
  }

  function handleSlotSelect(nextSlot: number) {
    setDetailsForm(buildDetailsForm(exercise, slotLogs, nextSlot));
    setDetailsErrors({});
  }

  function handleDetailsUnitChange(nextUnit: DurationUnit) {
    setDetailsForm((current) => {
      if (current.durationUnit === nextUnit) return current;
      const numeric = Number(current.durationValue.trim());
      if (!current.durationValue.trim() || !Number.isFinite(numeric) || numeric <= 0) {
        return { ...current, durationUnit: nextUnit };
      }
      const seconds = durationInputToSeconds(numeric, current.durationUnit);
      return {
        ...current,
        durationUnit: nextUnit,
        durationValue: String(secondsToDurationValue(seconds, nextUnit)),
      };
    });
  }

  function handleDetailsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rawDuration = parseOptionalNumber(detailsForm.durationValue);
    const durationSeconds =
      rawDuration !== undefined
        ? Number.isFinite(rawDuration)
          ? durationInputToSeconds(rawDuration, detailsForm.durationUnit)
          : rawDuration
        : undefined;

    const completedAtValid = isDateTimeInputValid(detailsForm.completedAt);
    const completedAtIso = completedAtValid
      ? toIsoString(detailsForm.completedAt)
      : detailsForm.completedAt;

    const payload: DetailedLogPayload = {
      completedAt: completedAtIso,
      setsCompleted: parseOptionalNumber(detailsForm.setsCompleted),
      repetitions: parseOptionalNumber(detailsForm.repetitions),
      durationSeconds,
      durationUnit: durationSeconds !== undefined ? detailsForm.durationUnit : undefined,
      restSeconds: parseOptionalNumber(detailsForm.restSeconds),
      resistance: detailsForm.resistance.trim() || undefined,
      notes: detailsForm.notes.trim() || undefined,
    };

    const nextErrors = validateExerciseLogMetrics(payload);
    if (!completedAtValid) {
      nextErrors.completedAt = 'Enter a valid completion date and time.';
    }
    setDetailsErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSaveDetails(detailsForm.slotIndex, payload, slotLogs[detailsForm.slotIndex]);
    setDetailsOpen(false);
  }

  function handleMoveSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = onMoveOccurrence(moveDate);
    if (error) {
      setMoveError(error);
      return;
    }
    setMoveError(null);
    setMoveOpen(false);
  }

  const cardClasses = [
    styles.card,
    allComplete ? styles.cardComplete : '',
    dragProps.isDragging ? styles.cardDragging : '',
    dragProps.isDropTarget ? styles.cardDropTarget : '',
    dragProps.isDropInvalid ? styles.cardDropInvalid : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      className={cardClasses}
      draggable={dragProps.draggable && !detailsOpen && !moveOpen}
      onDragStart={dragProps.onDragStart}
      onDragOver={dragProps.onDragOver}
      onDragLeave={dragProps.onDragLeave}
      onDrop={dragProps.onDrop}
      onDragEnd={dragProps.onDragEnd}
      aria-label={exercise.name}
    >
      <div className={styles.topRow}>
        <div className={styles.headingGroup}>
          <h4 className={styles.name}>{exercise.name}</h4>
          <div className={styles.badges}>
            {streak >= 1 && (
              <span className={styles.streakBadge} title={`${streak}-day streak`}>
                🔥 {streak}d
              </span>
            )}
            {reason === 'bonus' && <span className={styles.bonusBadge}>Bonus</span>}
            {reason === 'moved-in' && <span className={styles.movedBadge}>Moved</span>}
            {exercise.category && <span className={styles.categoryBadge}>{exercise.category}</span>}
          </div>
        </div>

        <div className={styles.reorderButtons}>
          <button
            type="button"
            className={styles.reorderButton}
            onClick={onMoveEarlier}
            disabled={!canMoveEarlier}
            aria-label={`Move ${exercise.name} earlier`}
            title="Move earlier"
          >
            ←
          </button>
          <button
            type="button"
            className={styles.reorderButton}
            onClick={onMoveLater}
            disabled={!canMoveLater}
            aria-label={`Move ${exercise.name} later`}
            title="Move later"
          >
            →
          </button>
        </div>
      </div>

      <p className={styles.metaLine}>
        {reason === 'moved-in' && override?.sourceDate
          ? `Moved from ${override.sourceDate}`
          : formatWeekdaysSummary(exercise.weekdays)}
      </p>

      {targetSummary && <p className={styles.targetSummary}>{targetSummary}</p>}
      {exercise.note && <p className={styles.note}>{exercise.note}</p>}

      <div className={styles.slotRow}>
        <div className={styles.slots} role="group" aria-label={`Completion slots for ${exercise.name}`}>
          {Array.from({ length: targetForDate }, (_, slotIndex) => {
            const log = slotLogs[slotIndex];
            const checked = Boolean(log);
            return (
              <button
                key={slotIndex}
                type="button"
                className={`${styles.slotButton} ${checked ? styles.slotChecked : ''}`}
                aria-pressed={checked}
                aria-label={
                  checked
                    ? `Uncheck ${exercise.name} slot ${slotIndex + 1}`
                    : `Complete ${exercise.name} slot ${slotIndex + 1}`
                }
                onClick={() => {
                  if (log) {
                    onRemoveLog(log);
                  } else {
                    onQuickLog(slotIndex);
                  }
                }}
              >
                {checked ? '✓' : slotIndex + 1}
              </button>
            );
          })}
        </div>
        <span className={styles.progressText}>
          {completedCount}/{targetForDate}
        </span>
      </div>

      <div className={styles.actionRow}>
        <button
          type="button"
          className={styles.actionButton}
          onClick={openDetails}
          aria-expanded={detailsOpen}
        >
          Log details
        </button>
        {showMoveDay && (
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => {
              setMoveDate(selectedDate);
              setMoveError(null);
              setDetailsOpen(false);
              setMoveOpen((open) => !open);
            }}
            aria-expanded={moveOpen}
          >
            Move day
          </button>
        )}
        {showSkip && (
          <button type="button" className={styles.actionButton} onClick={onSkip}>
            Skip
          </button>
        )}
        {showRemoveBonus && (
          <button type="button" className={styles.actionButton} onClick={onRemoveBonus}>
            Remove bonus
          </button>
        )}
        <button type="button" className={styles.editButton} onClick={onEdit}>
          Edit
        </button>
      </div>

      {moveOpen && (
        <form className={styles.popover} onSubmit={handleMoveSubmit} noValidate>
          <p className={styles.popoverTitle}>Move occurrence to another date</p>
          <div className={styles.popoverRow}>
            <label className="visually-hidden" htmlFor={`move-date-${exercise.id}`}>
              Target date
            </label>
            <input
              id={`move-date-${exercise.id}`}
              className={styles.input}
              type="date"
              value={moveDate}
              onChange={(event) => {
                setMoveDate(event.target.value);
                if (moveError) setMoveError(null);
              }}
            />
            <button type="submit" className={styles.popoverSave}>
              Move
            </button>
            <button
              type="button"
              className={styles.popoverCancel}
              onClick={() => setMoveOpen(false)}
            >
              Cancel
            </button>
          </div>
          {moveError && (
            <p className={styles.error} role="alert">
              {moveError}
            </p>
          )}
        </form>
      )}

      {detailsOpen && (
        <form className={styles.popover} onSubmit={handleDetailsSubmit} noValidate>
          <p className={styles.popoverTitle}>Log session details</p>

          {targetForDate > 1 && (
            <div className={styles.popoverField}>
              <label className={styles.popoverLabel} htmlFor={`details-slot-${exercise.id}`}>
                Slot
              </label>
              <select
                id={`details-slot-${exercise.id}`}
                className={styles.input}
                value={detailsForm.slotIndex}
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
            <input
              id={`details-time-${exercise.id}`}
              className={styles.input}
              type="datetime-local"
              value={detailsForm.completedAt}
              onChange={(event) =>
                setDetailsForm((current) => ({ ...current, completedAt: event.target.value }))
              }
            />
            {detailsErrors.completedAt && (
              <p className={styles.error} role="alert">
                {detailsErrors.completedAt}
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
                value={detailsForm.setsCompleted}
                onChange={(event) =>
                  setDetailsForm((current) => ({ ...current, setsCompleted: event.target.value }))
                }
              />
              {detailsErrors.setsCompleted && (
                <p className={styles.error} role="alert">
                  {detailsErrors.setsCompleted}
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
                value={detailsForm.repetitions}
                onChange={(event) =>
                  setDetailsForm((current) => ({ ...current, repetitions: event.target.value }))
                }
              />
              {detailsErrors.repetitions && (
                <p className={styles.error} role="alert">
                  {detailsErrors.repetitions}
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
                value={detailsForm.durationValue}
                onChange={(event) =>
                  setDetailsForm((current) => ({ ...current, durationValue: event.target.value }))
                }
              />
              <div className={styles.unitToggle} role="group" aria-label="Actual duration unit">
                <button
                  type="button"
                  className={`${styles.unitButton} ${
                    detailsForm.durationUnit === 'seconds' ? styles.unitActive : ''
                  }`}
                  aria-pressed={detailsForm.durationUnit === 'seconds'}
                  onClick={() => handleDetailsUnitChange('seconds')}
                >
                  sec
                </button>
                <button
                  type="button"
                  className={`${styles.unitButton} ${
                    detailsForm.durationUnit === 'minutes' ? styles.unitActive : ''
                  }`}
                  aria-pressed={detailsForm.durationUnit === 'minutes'}
                  onClick={() => handleDetailsUnitChange('minutes')}
                >
                  min
                </button>
              </div>
            </div>
            {detailsErrors.duration && (
              <p className={styles.error} role="alert">
                {detailsErrors.duration}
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
                value={detailsForm.restSeconds}
                onChange={(event) =>
                  setDetailsForm((current) => ({ ...current, restSeconds: event.target.value }))
                }
              />
              {detailsErrors.restSeconds && (
                <p className={styles.error} role="alert">
                  {detailsErrors.restSeconds}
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
                value={detailsForm.resistance}
                onChange={(event) =>
                  setDetailsForm((current) => ({ ...current, resistance: event.target.value }))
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
              value={detailsForm.notes}
              onChange={(event) =>
                setDetailsForm((current) => ({ ...current, notes: event.target.value }))
              }
              placeholder="How did it feel?"
            />
          </div>

          <div className={styles.popoverActions}>
            <button
              type="button"
              className={styles.popoverCancel}
              onClick={() => setDetailsOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className={styles.popoverSave}>
              Save details
            </button>
          </div>
        </form>
      )}
    </article>
  );
}
