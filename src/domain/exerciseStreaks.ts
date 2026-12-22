import { addDaysToDateKey } from '../utils/dateTime';
import { getExerciseTargetOnDate, getOverride, getScheduleReason } from './exerciseSchedule';
import { extractDateKeyFromKey, belongsToExercise, isDateKey } from './exerciseTypes';
import type { DateKey, DateOverride, Exercise, ExerciseLog } from './exerciseTypes';

function getCompletedSlotCounts(
  logs: readonly ExerciseLog[],
  exerciseId: string,
): Map<DateKey, Set<number>> {
  const byDate = new Map<DateKey, Set<number>>();
  for (const log of logs) {
    if (log.exerciseId !== exerciseId) continue;
    const slots = byDate.get(log.date) ?? new Set<number>();
    slots.add(log.slotIndex);
    byDate.set(log.date, slots);
  }
  return byDate;
}

function getEarliestRelevantDate(
  exercise: Exercise,
  slotsByDate: Map<DateKey, Set<number>>,
  overrides: Record<string, DateOverride>,
): DateKey {
  let earliest = exercise.startDate;

  for (const dateKey of slotsByDate.keys()) {
    if (isDateKey(dateKey) && dateKey < earliest) earliest = dateKey;
  }

  for (const key of Object.keys(overrides)) {
    if (!belongsToExercise(key, exercise.id)) continue;
    const dateKey = extractDateKeyFromKey(key);
    if (isDateKey(dateKey) && dateKey < earliest) earliest = dateKey;
  }

  return earliest;
}

export function calculateExerciseStreak(
  exercise: Exercise,
  logs: readonly ExerciseLog[],
  overrides: Record<string, DateOverride>,
  todayKey: DateKey,
): number {
  const slotsByDate = getCompletedSlotCounts(logs, exercise.id);
  const startKey = getEarliestRelevantDate(exercise, slotsByDate, overrides);
  if (startKey > todayKey) return 0;

  let streak = 0;
  let cursor = startKey;

  while (cursor <= todayKey) {
    const reason = getScheduleReason(exercise, cursor, overrides);

    if (reason === 'skipped') {
      const override = getOverride(overrides, exercise.id, cursor);
      if (override?.isUserSkip) {
        streak = 0;
      }
      cursor = addDaysToDateKey(cursor, 1);
      continue;
    }

    if (reason === 'scheduled' || reason === 'moved-in' || reason === 'bonus') {
      const target = getExerciseTargetOnDate(exercise, cursor);
      const daySlots = slotsByDate.get(cursor);
      let completed = 0;
      if (daySlots) {
        for (const slotIndex of daySlots) {
          if (slotIndex >= 0 && slotIndex < target) {
            completed += 1;
          }
        }
      }

      if (completed >= target) {
        streak += 1;
      } else if (cursor < todayKey) {
        streak = 0;
      }
    }

    cursor = addDaysToDateKey(cursor, 1);
  }

  return streak;
}
