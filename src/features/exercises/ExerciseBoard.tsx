import { useCallback, useMemo } from 'react';
import { groupByCategory, normalizeCategoryName } from '../../domain/exerciseCategories';
import { describeExerciseStatus, getExerciseStatusOnDate } from '../../domain/exerciseLifecycle';
import {
  getExerciseTargetOnDate,
  getOverride,
  getScheduleReason,
} from '../../domain/exerciseSchedule';
import type { ScheduleReason } from '../../domain/exerciseSchedule';
import { calculateExerciseStreak } from '../../domain/exerciseStreaks';
import { findLogForSlot } from '../../domain/exerciseSummary';
import { formatWeekdaysSummary } from '../../domain/exerciseTypes';
import type { DateKey, Exercise, ExerciseLog, ExerciseMeta } from '../../domain/exerciseTypes';
import { formatDateKey } from '../../utils/dateTime';
import { CollapsibleDrawer } from './CollapsibleDrawer';
import { ExerciseCard } from './ExerciseCard';
import type { DetailedLogPayload } from './ExerciseCard';
import { useDragReorder } from './useDragReorder';
import styles from './ExerciseBoard.module.css';

type ExerciseBoardProps = {
  exercises: readonly Exercise[];
  logs: readonly ExerciseLog[];
  meta: ExerciseMeta;
  selectedDate: DateKey;
  today: DateKey;
  drawerError?: string | null;
  onToggleGroupByCategory: (next: boolean) => void;
  onReorder: (sourceId: string, targetId: string) => void;
  onAddExercise: () => void;
  onEditExercise: (exercise: Exercise) => void;
  onQuickLog: (exercise: Exercise, slotIndex: number) => void;
  onSaveDetails: (
    exercise: Exercise,
    slotIndex: number,
    payload: DetailedLogPayload,
    existingLog?: ExerciseLog,
  ) => void;
  onRemoveLog: (log: ExerciseLog) => void;
  onMoveOccurrence: (exercise: Exercise, targetDate: DateKey) => string | undefined;
  onSkipOccurrence: (exercise: Exercise) => string | undefined;
  onRestoreOccurrence: (exercise: Exercise) => void;
  onAddBonusOccurrence: (exercise: Exercise) => void;
  onRemoveBonusOccurrence: (exercise: Exercise) => string | undefined;
  onResumeExercise: (exercise: Exercise) => void;
};

type ClassifiedExercise = {
  exercise: Exercise;
  reason: ScheduleReason;
};

function categoryKey(category?: string): string {
  return category ? normalizeCategoryName(category).toLowerCase() : '';
}

export function ExerciseBoard({
  exercises,
  logs,
  meta,
  selectedDate,
  today,
  drawerError,
  onToggleGroupByCategory,
  onReorder,
  onAddExercise,
  onEditExercise,
  onQuickLog,
  onSaveDetails,
  onRemoveLog,
  onMoveOccurrence,
  onSkipOccurrence,
  onRestoreOccurrence,
  onAddBonusOccurrence,
  onRemoveBonusOccurrence,
  onResumeExercise,
}: ExerciseBoardProps) {
  const canDrop = useCallback(
    (sourceId: string, targetId: string) => {
      if (!meta.groupByCategory) return true;
      const source = exercises.find((item) => item.id === sourceId);
      const target = exercises.find((item) => item.id === targetId);
      if (!source || !target) return false;
      return categoryKey(source.category) === categoryKey(target.category);
    },
    [exercises, meta.groupByCategory],
  );

  const { getDragProps } = useDragReorder({ onReorder, canDrop });

  const streaksById = useMemo(() => {
    const map = new Map<string, number>();
    for (const exercise of exercises) {
      map.set(exercise.id, calculateExerciseStreak(exercise, logs, meta.overrides, today));
    }
    return map;
  }, [exercises, logs, meta.overrides, today]);

  if (exercises.length === 0) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.emptyText}>
          No exercises added yet. Create your first exercise to track sets, reps, duration, and
          streaks alongside your pain and tablet logs.
        </p>
        <button type="button" className={styles.emptyCta} onClick={onAddExercise}>
          + Add Exercise
        </button>
      </div>
    );
  }

  const scheduled: ClassifiedExercise[] = [];
  const offSchedule: ClassifiedExercise[] = [];
  const skipped: ClassifiedExercise[] = [];
  const inactive: ClassifiedExercise[] = [];

  for (const exercise of exercises) {
    const reason = getScheduleReason(exercise, selectedDate, meta.overrides);
    const entry: ClassifiedExercise = { exercise, reason };
    if (reason === 'scheduled' || reason === 'moved-in' || reason === 'bonus') {
      scheduled.push(entry);
    } else if (reason === 'skipped') {
      skipped.push(entry);
    } else if (reason === 'inactive') {
      inactive.push(entry);
    } else {
      offSchedule.push(entry);
    }
  }

  function renderCardList(items: readonly ClassifiedExercise[]) {
    return (
      <div className={styles.grid}>
        {items.map(({ exercise, reason }, index) => {
          const targetForDate = getExerciseTargetOnDate(exercise, selectedDate);
          const slotLogs = Array.from({ length: targetForDate }, (_, slotIndex) =>
            findLogForSlot(logs, exercise.id, selectedDate, slotIndex),
          );
          const override = getOverride(meta.overrides, exercise.id, selectedDate);
          const streak = streaksById.get(exercise.id) ?? 0;
          const prev = index > 0 ? items[index - 1].exercise : undefined;
          const next = index < items.length - 1 ? items[index + 1].exercise : undefined;

          return (
            <ExerciseCard
              key={exercise.id}
              exercise={exercise}
              selectedDate={selectedDate}
              targetForDate={targetForDate}
              slotLogs={slotLogs}
              reason={reason}
              override={override}
              streak={streak}
              canMoveEarlier={Boolean(prev)}
              canMoveLater={Boolean(next)}
              dragProps={getDragProps(exercise.id)}
              onMoveEarlier={() => {
                if (prev) onReorder(exercise.id, prev.id);
              }}
              onMoveLater={() => {
                if (next) onReorder(exercise.id, next.id);
              }}
              onQuickLog={(slotIndex) => onQuickLog(exercise, slotIndex)}
              onRemoveLog={onRemoveLog}
              onSaveDetails={(slotIndex, payload, existingLog) =>
                onSaveDetails(exercise, slotIndex, payload, existingLog)
              }
              onEdit={() => onEditExercise(exercise)}
              onMoveOccurrence={(targetDate) => onMoveOccurrence(exercise, targetDate)}
              onSkip={() => onSkipOccurrence(exercise)}
              onRemoveBonus={() => onRemoveBonusOccurrence(exercise)}
            />
          );
        })}
      </div>
    );
  }

  const groupedScheduled = meta.groupByCategory
    ? groupByCategory(
        scheduled.map((entry) => ({
          ...entry,
          category: entry.exercise.category,
        })),
        meta.categories,
      )
    : [];

  return (
    <div className={styles.board}>
      <div className={styles.toolbar}>
        <label className={styles.groupToggle}>
          <input
            type="checkbox"
            checked={meta.groupByCategory}
            onChange={(event) => onToggleGroupByCategory(event.target.checked)}
          />
          <span>Group by category</span>
        </label>
        <span className={styles.hint}>Drag cards or use ← / → to reorder</span>
      </div>

      {scheduled.length === 0 ? (
        <p className={styles.noScheduled}>
          No exercises scheduled for this day. Expand <strong>Off-schedule</strong> or{' '}
          <strong>Skipped</strong> below to add or restore one.
        </p>
      ) : meta.groupByCategory ? (
        <div className={styles.groups}>
          {groupedScheduled.map((group) => (
            <section
              key={group.category}
              className={styles.group}
              aria-label={`${group.category} exercises`}
            >
              <h4 className={styles.groupHeading}>
                {group.category}{' '}
                <span className={styles.groupCount}>({group.items.length})</span>
              </h4>
              {renderCardList(group.items)}
            </section>
          ))}
        </div>
      ) : (
        renderCardList(scheduled)
      )}

      <div className={styles.drawers}>
        {drawerError && (
          <p className={styles.drawerError} role="alert">
            {drawerError}
          </p>
        )}

        <CollapsibleDrawer id="exercises-off-schedule" title="Off-schedule" count={offSchedule.length}>
          {offSchedule.length === 0 ? (
            <p className={styles.drawerEmpty}>No off-schedule exercises for this date.</p>
          ) : (
            <ul className={styles.drawerList}>
              {offSchedule.map(({ exercise, reason }) => {
                const override = getOverride(meta.overrides, exercise.id, selectedDate);
                return (
                  <li key={exercise.id} className={styles.drawerItem}>
                    <div className={styles.drawerInfo}>
                      <span className={styles.drawerName}>{exercise.name}</span>
                      <span className={styles.drawerMeta}>
                        {reason === 'moved-out' && override?.targetDate
                          ? `moved to ${formatDateKey(override.targetDate)}`
                          : reason === 'not-started'
                            ? `Starts ${formatDateKey(exercise.startDate)}`
                            : formatWeekdaysSummary(exercise.weekdays)}
                      </span>
                    </div>
                    <div className={styles.drawerActions}>
                      {reason === 'moved-out' ? (
                        <button
                          type="button"
                          className={styles.drawerButton}
                          onClick={() => onRestoreOccurrence(exercise)}
                        >
                          Undo move
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={styles.drawerPrimaryButton}
                          onClick={() => onAddBonusOccurrence(exercise)}
                        >
                          + Add for this day
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.drawerButton}
                        onClick={() => onEditExercise(exercise)}
                      >
                        Edit
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CollapsibleDrawer>

        <CollapsibleDrawer id="exercises-inactive" title="Paused & Ended" count={inactive.length}>
          {inactive.length === 0 ? (
            <p className={styles.drawerEmpty}>No paused or ended exercises on this date.</p>
          ) : (
            <ul className={styles.drawerList}>
              {inactive.map(({ exercise }) => {
                const status = getExerciseStatusOnDate(exercise, selectedDate);
                return (
                  <li key={exercise.id} className={styles.drawerItem}>
                    <div className={styles.drawerInfo}>
                      <span className={styles.drawerName}>{exercise.name}</span>
                      <span className={styles.drawerMeta}>
                        {describeExerciseStatus(exercise, selectedDate)}
                      </span>
                    </div>
                    <div className={styles.drawerActions}>
                      <button
                        type="button"
                        className={styles.drawerPrimaryButton}
                        onClick={() => onResumeExercise(exercise)}
                      >
                        {status === 'paused' ? 'Resume' : 'Restart'}
                      </button>
                      <button
                        type="button"
                        className={styles.drawerButton}
                        onClick={() => onEditExercise(exercise)}
                      >
                        Edit
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CollapsibleDrawer>

        <CollapsibleDrawer id="exercises-skipped" title="Skipped" count={skipped.length}>
          {skipped.length === 0 ? (
            <p className={styles.drawerEmpty}>No skipped exercises for this date.</p>
          ) : (
            <ul className={styles.drawerList}>
              {skipped.map(({ exercise }) => (
                <li key={exercise.id} className={styles.drawerItem}>
                  <div className={styles.drawerInfo}>
                    <span className={styles.drawerName}>{exercise.name}</span>
                    <span className={styles.drawerMeta}>Skipped for this date</span>
                  </div>
                  <div className={styles.drawerActions}>
                    <button
                      type="button"
                      className={styles.drawerPrimaryButton}
                      onClick={() => onRestoreOccurrence(exercise)}
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      className={styles.drawerButton}
                      onClick={() => onEditExercise(exercise)}
                    >
                      Edit
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CollapsibleDrawer>
      </div>
    </div>
  );
}
