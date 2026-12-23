import { useState } from 'react';
import { isEverydayExercise } from '../../domain/exerciseSchedule';
import type { ScheduleReason } from '../../domain/exerciseSchedule';
import { formatExerciseTargetSummary, formatWeekdaysSummary } from '../../domain/exerciseTypes';
import type { DateKey, DateOverride, Exercise, ExerciseLog } from '../../domain/exerciseTypes';
import { formatDateKey } from '../../utils/dateTime';
import { ExerciseLogPopover } from './ExerciseLogPopover';
import type { DetailedLogPayload } from './ExerciseLogPopover';
import { ExerciseMovePopover } from './ExerciseMovePopover';
import type { DragReorderProps } from './useDragReorder';
import styles from './ExerciseCard.module.css';

export type { DetailedLogPayload } from './ExerciseLogPopover';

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
  onSkip: () => string | undefined;
  onRemoveBonus: () => string | undefined;
};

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
  const [moveOpen, setMoveOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const completedCount = slotLogs.filter(Boolean).length;
  const allComplete = targetForDate > 0 && completedCount >= targetForDate;
  const targetSummary = formatExerciseTargetSummary(exercise);
  const isEveryday = isEverydayExercise(exercise);
  const showMoveDay = !isEveryday && (reason === 'scheduled' || reason === 'moved-in');
  const showSkip = isEveryday && reason === 'scheduled';
  const showRemoveBonus = reason === 'bonus';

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
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- drag-and-drop card; keyboard reorder uses the ← / → buttons inside.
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
          ? `Moved from ${formatDateKey(override.sourceDate)}`
          : formatWeekdaysSummary(exercise.weekdays)}
      </p>

      {targetSummary && <p className={styles.targetSummary}>{targetSummary}</p>}
      {exercise.note && <p className={styles.note}>{exercise.note}</p>}

      <div className={styles.slotRow}>
        <div
          className={styles.slots}
          role="group"
          aria-label={`Completion slots for ${exercise.name}`}
        >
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
                  setActionError(null);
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
          onClick={() => {
            setActionError(null);
            setMoveOpen(false);
            setDetailsOpen((open) => !open);
          }}
          aria-expanded={detailsOpen}
        >
          Log details
        </button>
        {showMoveDay && (
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => {
              setActionError(null);
              setDetailsOpen(false);
              setMoveOpen((open) => !open);
            }}
            aria-expanded={moveOpen}
          >
            Move day
          </button>
        )}
        {showSkip && (
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => setActionError(onSkip() ?? null)}
          >
            Skip
          </button>
        )}
        {showRemoveBonus && (
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => setActionError(onRemoveBonus() ?? null)}
          >
            Remove bonus
          </button>
        )}
        <button type="button" className={styles.editButton} onClick={onEdit}>
          Edit
        </button>
      </div>

      {actionError && (
        <p className={styles.error} role="alert">
          {actionError}
        </p>
      )}

      {moveOpen && (
        <ExerciseMovePopover
          exerciseId={exercise.id}
          initialDate={selectedDate}
          onMove={onMoveOccurrence}
          onClose={() => setMoveOpen(false)}
        />
      )}

      {detailsOpen && (
        <ExerciseLogPopover
          exercise={exercise}
          targetForDate={targetForDate}
          slotLogs={slotLogs}
          onSave={onSaveDetails}
          onClose={() => setDetailsOpen(false)}
        />
      )}
    </article>
  );
}
