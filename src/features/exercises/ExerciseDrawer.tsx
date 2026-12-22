import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ALL_WEEKDAYS,
  durationInputToSeconds,
  normalizeWeekdays,
  secondsToDurationValue,
  validateExerciseInput,
  WEEKDAY_LABELS,
} from '../../domain/exerciseTypes';
import type {
  DateKey,
  DurationUnit,
  Exercise,
  ExerciseInput,
  ExerciseValidationErrors,
} from '../../domain/exerciseTypes';
import { CategoryPicker } from './CategoryPicker';
import { LifecycleControls } from './LifecycleControls';
import styles from './ExerciseDrawer.module.css';

type ExerciseDrawerProps = {
  exercise?: Exercise;
  categories: readonly string[];
  today: DateKey;
  onAddCategory: (name: string) => { added?: string; error?: string };
  onSave: (input: ExerciseInput, existing?: Exercise) => void;
  onPause?: (exercise: Exercise, resumeDate?: string) => string | undefined;
  onEnd?: (exercise: Exercise) => void;
  onRestart?: (exercise: Exercise) => void;
  onDelete?: (exercise: Exercise) => void;
  onClose: () => void;
};

type FormState = {
  name: string;
  targetPerDay: string;
  weekdays: number[];
  category: string;
  note: string;
  sets: string;
  repetitions: string;
  durationValue: string;
  durationUnit: DurationUnit;
  restSeconds: string;
  resistance: string;
};

function buildInitialState(exercise?: Exercise): FormState {
  if (!exercise) {
    return {
      name: '',
      targetPerDay: '1',
      weekdays: [...ALL_WEEKDAYS],
      category: '',
      note: '',
      sets: '',
      repetitions: '',
      durationValue: '',
      durationUnit: 'seconds',
      restSeconds: '',
      resistance: '',
    };
  }

  const durationUnit = exercise.durationUnit ?? 'seconds';
  return {
    name: exercise.name,
    targetPerDay: String(exercise.targetPerDay),
    weekdays: normalizeWeekdays(exercise.weekdays),
    category: exercise.category ?? '',
    note: exercise.note ?? '',
    sets: exercise.sets !== undefined ? String(exercise.sets) : '',
    repetitions: exercise.repetitions !== undefined ? String(exercise.repetitions) : '',
    durationValue:
      exercise.durationSeconds !== undefined
        ? String(secondsToDurationValue(exercise.durationSeconds, durationUnit))
        : '',
    durationUnit,
    restSeconds: exercise.restSeconds !== undefined ? String(exercise.restSeconds) : '',
    resistance: exercise.resistance ?? '',
  };
}

function parseOptionalNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return Number(trimmed);
}

export function ExerciseDrawer({
  exercise,
  categories,
  today,
  onAddCategory,
  onSave,
  onPause,
  onEnd,
  onRestart,
  onDelete,
  onClose,
}: ExerciseDrawerProps) {
  const isEditing = Boolean(exercise);
  const [form, setForm] = useState<FormState>(() => buildInitialState(exercise));
  const [errors, setErrors] = useState<ExerciseValidationErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => nameRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  const isEveryDay = form.weekdays.length === 7;

  function setField<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function handleDurationUnitChange(nextUnit: DurationUnit) {
    setForm((current) => {
      if (current.durationUnit === nextUnit) return current;
      const trimmed = current.durationValue.trim();
      if (!trimmed) return { ...current, durationUnit: nextUnit };
      const numeric = Number(trimmed);
      if (!Number.isFinite(numeric) || numeric <= 0) {
        return { ...current, durationUnit: nextUnit };
      }
      const seconds = durationInputToSeconds(numeric, current.durationUnit);
      const converted = secondsToDurationValue(seconds, nextUnit);
      return { ...current, durationUnit: nextUnit, durationValue: String(converted) };
    });
  }

  function toggleWeekday(day: number) {
    setForm((current) => {
      const exists = current.weekdays.includes(day);
      const next = exists
        ? current.weekdays.filter((value) => value !== day)
        : normalizeWeekdays([...current.weekdays, day]);
      return { ...current, weekdays: next };
    });
  }

  function buildInput(): ExerciseInput {
    const rawDuration = parseOptionalNumber(form.durationValue);
    const durationSeconds =
      rawDuration !== undefined
        ? Number.isFinite(rawDuration)
          ? durationInputToSeconds(rawDuration, form.durationUnit)
          : rawDuration
        : undefined;

    return {
      name: form.name.trim(),
      targetPerDay: form.targetPerDay.trim() ? Number(form.targetPerDay) : Number.NaN,
      weekdays: normalizeWeekdays(form.weekdays),
      category: form.category.trim() || undefined,
      note: form.note.trim() || undefined,
      sets: parseOptionalNumber(form.sets),
      repetitions: parseOptionalNumber(form.repetitions),
      durationSeconds,
      durationUnit: durationSeconds !== undefined ? form.durationUnit : undefined,
      restSeconds: parseOptionalNumber(form.restSeconds),
      resistance: form.resistance.trim() || undefined,
    };
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);
    const input = buildInput();
    const nextErrors = validateExerciseInput(input);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    onSave(input, exercise);
  }

  const hasErrors = submitAttempted && Object.keys(errors).length > 0;

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="exercise-drawer-title"
      >
        <div className={styles.header}>
          <div>
            <h2 id="exercise-drawer-title" className={styles.title}>
              {isEditing ? 'Edit Exercise' : 'Add Exercise'}
            </h2>
            <p className={styles.subtitle}>
              {isEditing
                ? 'Update targets, schedule, or lifecycle status.'
                : 'Set a schedule and optional sets, reps, duration, rest, or resistance.'}
            </p>
          </div>
          <button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {hasErrors && (
            <p className={styles.formError} role="alert">
              Please fix the missing or invalid information below.
            </p>
          )}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="exercise-name">
              Exercise name <span aria-hidden="true">*</span>
            </label>
            <input
              ref={nameRef}
              id="exercise-name"
              className={styles.input}
              type="text"
              value={form.name}
              onChange={(event) => setField('name', event.target.value)}
              placeholder="e.g. Knee Bends"
              aria-invalid={errors.name ? 'true' : 'false'}
              aria-describedby={errors.name ? 'exercise-name-error' : undefined}
            />
            {errors.name && (
              <p id="exercise-name-error" className={styles.error} role="alert">
                {errors.name}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="exercise-target-per-day">
              Times per day <span aria-hidden="true">*</span>
            </label>
            <input
              id="exercise-target-per-day"
              className={styles.input}
              type="number"
              min="1"
              step="1"
              value={form.targetPerDay}
              onChange={(event) => setField('targetPerDay', event.target.value)}
              aria-invalid={errors.targetPerDay ? 'true' : 'false'}
              aria-describedby={
                errors.targetPerDay
                  ? 'exercise-target-per-day-error exercise-target-per-day-help'
                  : 'exercise-target-per-day-help'
              }
            />
            <p id="exercise-target-per-day-help" className={styles.help}>
              {isEditing
                ? 'Changes apply from today onward so earlier dates keep their original target.'
                : 'How many completion slots appear on each scheduled day.'}
            </p>
            {errors.targetPerDay && (
              <p id="exercise-target-per-day-error" className={styles.error} role="alert">
                {errors.targetPerDay}
              </p>
            )}
          </div>

          <fieldset className={styles.fieldset}>
            <legend className={styles.label}>
              Schedule <span aria-hidden="true">*</span>
            </legend>
            <div className={styles.presetRow}>
              <button
                type="button"
                className={`${styles.presetButton} ${isEveryDay ? styles.presetActive : ''}`}
                aria-pressed={isEveryDay}
                onClick={() => setField('weekdays', [...ALL_WEEKDAYS])}
              >
                Every day
              </button>
              <button
                type="button"
                className={`${styles.presetButton} ${!isEveryDay ? styles.presetActive : ''}`}
                aria-pressed={!isEveryDay}
                onClick={() => {
                  if (isEveryDay) setField('weekdays', [1, 3, 5]);
                }}
              >
                Specific days
              </button>
            </div>
            <div className={styles.weekdayGrid} role="group" aria-label="Scheduled weekdays">
              {WEEKDAY_LABELS.map((label, day) => {
                const selected = form.weekdays.includes(day);
                return (
                  <button
                    key={label}
                    type="button"
                    className={`${styles.dayButton} ${selected ? styles.dayActive : ''}`}
                    aria-pressed={selected}
                    onClick={() => toggleWeekday(day)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            {errors.weekdays && (
              <p className={styles.error} role="alert">
                {errors.weekdays}
              </p>
            )}
          </fieldset>

          <CategoryPicker
            id="exercise-category"
            categories={categories}
            value={form.category}
            onChange={(nextCategory) => setField('category', nextCategory)}
            onAddCategory={onAddCategory}
          />

          <fieldset className={styles.fieldset}>
            <legend className={styles.label}>Target metrics (optional)</legend>
            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label className={styles.subLabel} htmlFor="exercise-sets">
                  Sets
                </label>
                <input
                  id="exercise-sets"
                  className={styles.input}
                  type="number"
                  min="1"
                  step="1"
                  value={form.sets}
                  onChange={(event) => setField('sets', event.target.value)}
                  placeholder="e.g. 3"
                  aria-invalid={errors.sets ? 'true' : 'false'}
                  aria-describedby={errors.sets ? 'exercise-sets-error' : undefined}
                />
                {errors.sets && (
                  <p id="exercise-sets-error" className={styles.error} role="alert">
                    {errors.sets}
                  </p>
                )}
              </div>

              <div className={styles.field}>
                <label className={styles.subLabel} htmlFor="exercise-repetitions">
                  Repetitions
                </label>
                <input
                  id="exercise-repetitions"
                  className={styles.input}
                  type="number"
                  min="1"
                  step="1"
                  value={form.repetitions}
                  onChange={(event) => setField('repetitions', event.target.value)}
                  placeholder="e.g. 12"
                  aria-invalid={errors.repetitions ? 'true' : 'false'}
                  aria-describedby={errors.repetitions ? 'exercise-repetitions-error' : undefined}
                />
                {errors.repetitions && (
                  <p id="exercise-repetitions-error" className={styles.error} role="alert">
                    {errors.repetitions}
                  </p>
                )}
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.subLabel} htmlFor="exercise-duration">
                Duration
              </label>
              <div className={styles.durationRow}>
                <input
                  id="exercise-duration"
                  className={styles.input}
                  type="number"
                  min="0"
                  step="any"
                  value={form.durationValue}
                  onChange={(event) => setField('durationValue', event.target.value)}
                  placeholder={form.durationUnit === 'minutes' ? 'e.g. 2' : 'e.g. 45'}
                  aria-invalid={errors.duration ? 'true' : 'false'}
                  aria-describedby={errors.duration ? 'exercise-duration-error' : undefined}
                />
                <div className={styles.unitToggle} role="group" aria-label="Duration unit">
                  <button
                    type="button"
                    className={`${styles.unitButton} ${
                      form.durationUnit === 'seconds' ? styles.unitActive : ''
                    }`}
                    aria-pressed={form.durationUnit === 'seconds'}
                    onClick={() => handleDurationUnitChange('seconds')}
                  >
                    sec
                  </button>
                  <button
                    type="button"
                    className={`${styles.unitButton} ${
                      form.durationUnit === 'minutes' ? styles.unitActive : ''
                    }`}
                    aria-pressed={form.durationUnit === 'minutes'}
                    onClick={() => handleDurationUnitChange('minutes')}
                  >
                    min
                  </button>
                </div>
              </div>
              {errors.duration && (
                <p id="exercise-duration-error" className={styles.error} role="alert">
                  {errors.duration}
                </p>
              )}
            </div>

            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label className={styles.subLabel} htmlFor="exercise-rest">
                  Rest (seconds)
                </label>
                <input
                  id="exercise-rest"
                  className={styles.input}
                  type="number"
                  min="0"
                  step="any"
                  value={form.restSeconds}
                  onChange={(event) => setField('restSeconds', event.target.value)}
                  placeholder="e.g. 60"
                  aria-invalid={errors.restSeconds ? 'true' : 'false'}
                  aria-describedby={errors.restSeconds ? 'exercise-rest-error' : undefined}
                />
                {errors.restSeconds && (
                  <p id="exercise-rest-error" className={styles.error} role="alert">
                    {errors.restSeconds}
                  </p>
                )}
              </div>

              <div className={styles.field}>
                <label className={styles.subLabel} htmlFor="exercise-resistance">
                  Resistance
                </label>
                <input
                  id="exercise-resistance"
                  className={styles.input}
                  type="text"
                  value={form.resistance}
                  onChange={(event) => setField('resistance', event.target.value)}
                  placeholder="e.g. Green band"
                />
              </div>
            </div>
          </fieldset>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="exercise-note">
              Instructions / note (optional)
            </label>
            <textarea
              id="exercise-note"
              className={styles.textarea}
              value={form.note}
              onChange={(event) => setField('note', event.target.value)}
              rows={2}
              placeholder="Form cues, range limits, or physio instructions"
            />
          </div>

          {exercise && onPause && onEnd && onRestart && (
            <LifecycleControls
              exercise={exercise}
              today={today}
              onPause={(resumeDate) => onPause(exercise, resumeDate)}
              onEnd={() => onEnd(exercise)}
              onRestart={() => onRestart(exercise)}
            />
          )}

          {exercise && onDelete && (
            <div className={styles.deleteBox}>
              {!confirmingDelete ? (
                <button
                  type="button"
                  className={styles.deleteButton}
                  onClick={() => setConfirmingDelete(true)}
                >
                  Delete exercise
                </button>
              ) : (
                <div className={styles.confirmRow} role="alert">
                  <span className={styles.confirmText}>
                    Delete this exercise, its overrides, and all recorded logs?
                  </span>
                  <div className={styles.confirmActions}>
                    <button
                      type="button"
                      className={styles.cancelButton}
                      onClick={() => setConfirmingDelete(false)}
                    >
                      Keep
                    </button>
                    <button
                      type="button"
                      className={styles.confirmDeleteButton}
                      onClick={() => onDelete(exercise)}
                    >
                      Confirm delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className={styles.actions}>
            <button type="button" className={styles.cancelButton} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={styles.saveButton}>
              {isEditing ? 'Save changes' : 'Save exercise'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
