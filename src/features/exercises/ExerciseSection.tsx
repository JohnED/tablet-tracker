import { useMemo, useState } from 'react';
import { restartExercise } from '../../domain/exerciseLifecycle';
import {
  addBonusOccurrence,
  getOverride,
  removeAddedOccurrence,
  reorderExercise,
  rescheduleOccurrence,
  skipOccurrence,
  unskipOccurrence,
} from '../../domain/exerciseSchedule';
import {
  dailyExerciseSummary,
  logsForDate,
  logsForExerciseOnDate,
} from '../../domain/exerciseSummary';
import {
  createLogFromExercise,
  formatExerciseTargetSummary,
  isRetrospectiveLog,
} from '../../domain/exerciseTypes';
import type { DateKey, Exercise, ExerciseLog, ExerciseMeta } from '../../domain/exerciseTypes';
import { exerciseLogRepository } from '../../storage/exerciseLogRepository';
import { exerciseMetaStore } from '../../storage/exerciseMetaStore';
import { exerciseRepository } from '../../storage/exerciseRepository';
import { formatDateKey, formatDateTime } from '../../utils/dateTime';
import { ExerciseBoard } from './ExerciseBoard';
import type { DetailedLogPayload } from './ExerciseCard';
import { ExerciseTrendStrip } from './ExerciseTrendStrip';
import styles from './ExerciseSection.module.css';

type ExerciseSectionProps = {
  selectedDate: DateKey;
  today: DateKey;
  dataVersion: number;
  onSelectDate: (dateKey: DateKey) => void;
  onAddExercise: () => void;
  onEditExercise: (exercise: Exercise) => void;
  onDataChanged: () => void;
};

export function ExerciseSection({
  selectedDate,
  today,
  dataVersion,
  onSelectDate,
  onAddExercise,
  onEditExercise,
  onDataChanged,
}: ExerciseSectionProps) {
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const exercises = useMemo(() => {
    void dataVersion;
    return exerciseRepository.list();
  }, [dataVersion]);

  const logs = useMemo(() => {
    void dataVersion;
    return exerciseLogRepository.list();
  }, [dataVersion]);

  const meta = useMemo(() => {
    void dataVersion;
    return exerciseMetaStore.read();
  }, [dataVersion]);

  const daySummary = useMemo(
    () => dailyExerciseSummary(exercises, logs, meta.overrides, selectedDate),
    [exercises, logs, meta.overrides, selectedDate],
  );
  const dayLogs = useMemo(() => logsForDate(logs, selectedDate), [logs, selectedDate]);

  function saveMeta(nextMeta: ExerciseMeta) {
    exerciseMetaStore.write({ ...nextMeta, updatedAt: new Date().toISOString() });
    onDataChanged();
  }

  function hasLoggedSlots(exerciseId: string, dateKey: DateKey): boolean {
    return logsForExerciseOnDate(logs, exerciseId, dateKey).length > 0;
  }

  function handleToggleGroupByCategory(next: boolean) {
    saveMeta({ ...meta, groupByCategory: next });
  }

  function handleReorder(sourceId: string, targetId: string) {
    const next = reorderExercise(exercises, sourceId, targetId);
    exerciseRepository.replaceAll(next);
    onDataChanged();
  }

  function handleQuickLog(exercise: Exercise, slotIndex: number) {
    setDrawerError(null);
    exerciseLogRepository.add(createLogFromExercise(exercise, selectedDate, slotIndex));
    onDataChanged();
  }

  function handleRemoveLog(log: ExerciseLog) {
    setDrawerError(null);
    if (exerciseLogRepository.remove(log.id)) {
      onDataChanged();
    }
  }

  function handleSaveDetails(
    exercise: Exercise,
    slotIndex: number,
    payload: DetailedLogPayload,
    existingLog?: ExerciseLog,
  ) {
    setDrawerError(null);
    const nowIso = new Date().toISOString();
    if (existingLog) {
      const updated = exerciseLogRepository.update(existingLog.id, {
        completedAt: payload.completedAt,
        setsCompleted: payload.setsCompleted,
        repetitions: payload.repetitions,
        durationSeconds: payload.durationSeconds,
        durationUnit: payload.durationUnit,
        restSeconds: payload.restSeconds,
        resistance: payload.resistance,
        notes: payload.notes,
        updatedAt: nowIso,
      });
      if (updated) onDataChanged();
      return;
    }

    exerciseLogRepository.add(
      createLogFromExercise(exercise, selectedDate, slotIndex, {
        completedAt: payload.completedAt,
        setsCompleted: payload.setsCompleted,
        repetitions: payload.repetitions,
        durationSeconds: payload.durationSeconds,
        durationUnit: payload.durationUnit,
        restSeconds: payload.restSeconds,
        resistance: payload.resistance,
        notes: payload.notes,
        nowIso,
      }),
    );
    onDataChanged();
  }

  function handleMoveOccurrence(exercise: Exercise, targetDate: DateKey): string | undefined {
    if (hasLoggedSlots(exercise.id, selectedDate)) {
      return 'Uncheck logged slots on this date before moving the occurrence.';
    }
    const result = rescheduleOccurrence(exercise, selectedDate, targetDate, meta.overrides);
    if (result.error || !result.overrides) {
      return result.error ?? 'Could not move this exercise.';
    }
    setDrawerError(null);
    saveMeta({ ...meta, overrides: result.overrides });
    return undefined;
  }

  function handleSkipOccurrence(exercise: Exercise): string | undefined {
    if (hasLoggedSlots(exercise.id, selectedDate)) {
      return 'Uncheck logged slots on this date before skipping this exercise.';
    }
    const result = skipOccurrence(exercise, selectedDate, meta.overrides);
    if (result.error || !result.overrides) {
      return result.error ?? 'Could not skip this exercise.';
    }
    setDrawerError(null);
    saveMeta({ ...meta, overrides: result.overrides });
    return undefined;
  }

  function handleRestoreOccurrence(exercise: Exercise) {
    const override = getOverride(meta.overrides, exercise.id, selectedDate);
    if (override?.kind === 'skip' && override.targetDate && hasLoggedSlots(exercise.id, override.targetDate)) {
      setDrawerError(
        `Uncheck logged slots on ${formatDateKey(override.targetDate)} before undoing this move.`,
      );
      return;
    }
    setDrawerError(null);
    const nextOverrides = unskipOccurrence(exercise, selectedDate, meta.overrides);
    saveMeta({ ...meta, overrides: nextOverrides });
  }

  function handleAddBonusOccurrence(exercise: Exercise) {
    setDrawerError(null);
    const result = addBonusOccurrence(exercise, selectedDate, meta.overrides);
    if (result.overrides) {
      saveMeta({ ...meta, overrides: result.overrides });
    }
  }

  function handleRemoveBonusOccurrence(exercise: Exercise): string | undefined {
    if (hasLoggedSlots(exercise.id, selectedDate)) {
      return 'Uncheck logged slots on this date before removing this bonus.';
    }
    setDrawerError(null);
    const nextOverrides = removeAddedOccurrence(exercise, selectedDate, meta.overrides);
    saveMeta({ ...meta, overrides: nextOverrides });
    return undefined;
  }

  function handleResumeExercise(exercise: Exercise) {
    setDrawerError(null);
    const restarted = restartExercise(exercise, today);
    const saved = exerciseRepository.update(exercise.id, {
      inactivePeriods: restarted.inactivePeriods,
      updatedAt: restarted.updatedAt,
    });
    if (saved) onDataChanged();
  }

  return (
    <section className={styles.section} aria-labelledby="exercise-heading">
      <div className={styles.header}>
        <div>
          <h2 id="exercise-heading" className={styles.title}>
            Exercises
          </h2>
          <p className={styles.subtitle}>
            Track prescribed exercises, reorder cards, log session details, and review the last 30
            days.
          </p>
        </div>
        <div className={styles.summaryPill} aria-live="polite">
          <strong>
            {daySummary.completed}/{daySummary.target}
          </strong>{' '}
          slots · {daySummary.completedExercises}/{daySummary.scheduledCount} done
        </div>
      </div>

      <ExerciseTrendStrip
        exercises={exercises}
        logs={logs}
        overrides={meta.overrides}
        selectedDate={selectedDate}
        today={today}
        onSelectDate={onSelectDate}
      />

      <ExerciseBoard
        exercises={exercises}
        logs={logs}
        meta={meta}
        selectedDate={selectedDate}
        today={today}
        drawerError={drawerError}
        onToggleGroupByCategory={handleToggleGroupByCategory}
        onReorder={handleReorder}
        onAddExercise={onAddExercise}
        onEditExercise={onEditExercise}
        onQuickLog={handleQuickLog}
        onSaveDetails={handleSaveDetails}
        onRemoveLog={handleRemoveLog}
        onMoveOccurrence={handleMoveOccurrence}
        onSkipOccurrence={handleSkipOccurrence}
        onRestoreOccurrence={handleRestoreOccurrence}
        onAddBonusOccurrence={handleAddBonusOccurrence}
        onRemoveBonusOccurrence={handleRemoveBonusOccurrence}
        onResumeExercise={handleResumeExercise}
      />

      <div className={styles.listHeader}>
        <h3 className={styles.listTitle}>Selected day&apos;s exercise logs</h3>
        <span className={styles.count}>
          {dayLogs.length} {dayLogs.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      {dayLogs.length === 0 ? (
        <p className={styles.empty}>No exercise completions recorded for this date.</p>
      ) : (
        <ul className={styles.list} aria-label="Exercise log history">
          {dayLogs.map((log) => {
            const actualSummary = formatExerciseTargetSummary({
              sets: log.setsCompleted,
              repetitions: log.repetitions,
              durationSeconds: log.durationSeconds,
              durationUnit: log.durationUnit,
              restSeconds: log.restSeconds,
              resistance: log.resistance,
            });
            const targetSummary = formatExerciseTargetSummary({
              sets: log.targetSets,
              repetitions: log.targetRepetitions,
              durationSeconds: log.targetDurationSeconds,
              durationUnit: log.targetDurationUnit,
              restSeconds: log.targetRestSeconds,
              resistance: log.targetResistance,
            });
            const retrospective = isRetrospectiveLog(log);

            return (
              <li key={log.id} className={styles.item}>
                <div className={styles.itemTop}>
                  <div>
                    <p className={styles.itemName}>{log.exerciseName}</p>
                    <p className={styles.itemTime}>
                      Completed{' '}
                      <time dateTime={log.completedAt}>{formatDateTime(log.completedAt)}</time>
                    </p>
                  </div>
                  <div className={styles.itemBadges}>
                    {retrospective && <span className={styles.retroBadge}>Retrospective</span>}
                    <span className={styles.slotBadge}>Slot {log.slotIndex + 1}</span>
                  </div>
                </div>

                {actualSummary && (
                  <p className={styles.metricLine}>
                    <span className={styles.metricLabel}>Actual:</span> {actualSummary}
                  </p>
                )}
                {targetSummary && (
                  <p className={styles.targetLine}>
                    <span className={styles.metricLabel}>Target snapshot:</span> {targetSummary}
                  </p>
                )}
                {log.notes && <p className={styles.notes}>{log.notes}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
