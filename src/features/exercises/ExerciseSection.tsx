import { useState } from 'react';
import { restartExercise } from '../../domain/exerciseLifecycle';
import {
  addBonusOccurrence,
  removeAddedOccurrence,
  reorderExercise,
  rescheduleOccurrence,
  skipOccurrence,
  unskipOccurrence,
} from '../../domain/exerciseSchedule';
import {
  dailyExerciseSummary,
  logsForDate,
} from '../../domain/exerciseSummary';
import {
  createLogFromExercise,
  formatExerciseTargetSummary,
  isRetrospectiveLog,
} from '../../domain/exerciseTypes';
import type {
  DateKey,
  Exercise,
  ExerciseLog,
  ExerciseMeta,
} from '../../domain/exerciseTypes';
import { exerciseLogRepository } from '../../storage/exerciseLogRepository';
import { exerciseMetaStore } from '../../storage/exerciseMetaStore';
import { exerciseRepository } from '../../storage/exerciseRepository';
import {
  formatDateTime,
  todayDateKey,
} from '../../utils/dateTime';
import { ExerciseBoard } from './ExerciseBoard';
import type { DetailedLogPayload } from './ExerciseCard';
import { ExerciseTrendStrip } from './ExerciseTrendStrip';
import styles from './ExerciseSection.module.css';

type ExerciseSectionProps = {
  selectedDate: DateKey;
  dataVersion: number;
  onSelectDate: (dateKey: DateKey) => void;
  onAddExercise: () => void;
  onEditExercise: (exercise: Exercise) => void;
  onDataChanged: () => void;
};

export function ExerciseSection({
  selectedDate,
  dataVersion,
  onSelectDate,
  onAddExercise,
  onEditExercise,
  onDataChanged,
}: ExerciseSectionProps) {
  const [exercises, setExercises] = useState<Exercise[]>(() => exerciseRepository.list());
  const [logs, setLogs] = useState<ExerciseLog[]>(() => exerciseLogRepository.list());
  const [meta, setMeta] = useState<ExerciseMeta>(() => exerciseMetaStore.read());
  const [syncedVersion, setSyncedVersion] = useState(dataVersion);

  if (syncedVersion !== dataVersion) {
    setSyncedVersion(dataVersion);
    setExercises(exerciseRepository.list());
    setLogs(exerciseLogRepository.list());
    setMeta(exerciseMetaStore.read());
  }

  const today = todayDateKey();
  const daySummary = dailyExerciseSummary(exercises, logs, meta.overrides, selectedDate);
  const dayLogs = logsForDate(logs, selectedDate);

  function saveMeta(nextMeta: ExerciseMeta) {
    exerciseMetaStore.write(nextMeta);
    setMeta(nextMeta);
    onDataChanged();
  }

  function handleToggleGroupByCategory(next: boolean) {
    saveMeta({ ...meta, groupByCategory: next });
  }

  function handleReorder(sourceId: string, targetId: string) {
    const next = reorderExercise(exercises, sourceId, targetId);
    exerciseRepository.replaceAll(next);
    setExercises(next);
    onDataChanged();
  }

  function handleQuickLog(exercise: Exercise, slotIndex: number) {
    const created = exerciseLogRepository.add(createLogFromExercise(exercise, selectedDate, slotIndex));
    setLogs((current) => [...current, created]);
    onDataChanged();
  }

  function handleRemoveLog(log: ExerciseLog) {
    if (exerciseLogRepository.remove(log.id)) {
      setLogs((current) => current.filter((item) => item.id !== log.id));
      onDataChanged();
    }
  }

  function handleSaveDetails(
    exercise: Exercise,
    slotIndex: number,
    payload: DetailedLogPayload,
    existingLog?: ExerciseLog,
  ) {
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
      if (updated) {
        setLogs((current) => current.map((item) => (item.id === updated.id ? updated : item)));
        onDataChanged();
      }
      return;
    }

    const created = exerciseLogRepository.add(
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
    setLogs((current) => [...current, created]);
    onDataChanged();
  }

  function handleMoveOccurrence(exercise: Exercise, targetDate: DateKey): string | undefined {
    const result = rescheduleOccurrence(exercise, selectedDate, targetDate, meta.overrides);
    if (result.error || !result.overrides) {
      return result.error ?? 'Could not move this exercise.';
    }
    saveMeta({ ...meta, overrides: result.overrides });
    return undefined;
  }

  function handleSkipOccurrence(exercise: Exercise) {
    const result = skipOccurrence(exercise, selectedDate, meta.overrides);
    if (result.overrides) {
      saveMeta({ ...meta, overrides: result.overrides });
    }
  }

  function handleRestoreOccurrence(exercise: Exercise) {
    const nextOverrides = unskipOccurrence(exercise, selectedDate, meta.overrides);
    saveMeta({ ...meta, overrides: nextOverrides });
  }

  function handleAddBonusOccurrence(exercise: Exercise) {
    const result = addBonusOccurrence(exercise, selectedDate, meta.overrides);
    if (result.overrides) {
      saveMeta({ ...meta, overrides: result.overrides });
    }
  }

  function handleRemoveBonusOccurrence(exercise: Exercise) {
    const nextOverrides = removeAddedOccurrence(exercise, selectedDate, meta.overrides);
    saveMeta({ ...meta, overrides: nextOverrides });
  }

  function handleResumeExercise(exercise: Exercise) {
    const restarted = restartExercise(exercise, today);
    const saved = exerciseRepository.update(exercise.id, {
      inactivePeriods: restarted.inactivePeriods,
      updatedAt: restarted.updatedAt,
    });
    if (saved) {
      setExercises((current) => current.map((item) => (item.id === saved.id ? saved : item)));
      onDataChanged();
    }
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
