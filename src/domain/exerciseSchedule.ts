import { formatDateKey, parseDateKey } from '../utils/dateTime';
import { getExerciseStatusOnDate } from './exerciseLifecycle';
import { belongsToExercise, exerciseEntryKey, isDateKey } from './exerciseTypes';
import type { DateKey, DateOverride, Exercise, TargetChange } from './exerciseTypes';

export type ScheduleReason =
  | 'scheduled'
  | 'moved-in'
  | 'bonus'
  | 'moved-out'
  | 'skipped'
  | 'inactive'
  | 'not-started'
  | 'off-schedule';

export function isEverydayExercise(exercise: Exercise): boolean {
  const unique = new Set(exercise.weekdays);
  return unique.size === 7;
}

export function getOverride(
  overrides: Record<string, DateOverride>,
  exerciseId: string,
  dateKey: DateKey,
): DateOverride | undefined {
  return overrides[exerciseEntryKey(exerciseId, dateKey)];
}

export function getExerciseTargetOnDate(exercise: Exercise, dateKey: DateKey): number {
  const history = exercise.targetHistory;
  if (!history || history.length === 0) {
    return exercise.targetPerDay;
  }

  let match: TargetChange | undefined;
  let earliest: TargetChange = history[0];
  for (const entry of history) {
    if (entry.effectiveFrom < earliest.effectiveFrom) {
      earliest = entry;
    }
    if (entry.effectiveFrom <= dateKey) {
      if (!match || entry.effectiveFrom >= match.effectiveFrom) {
        match = entry;
      }
    }
  }

  return match ? match.targetPerDay : earliest.targetPerDay;
}

export function upsertTargetHistory(
  existingHistory: readonly TargetChange[] | undefined,
  previousTarget: number,
  nextTarget: number,
  effectiveFrom: DateKey,
  exerciseStartDate: DateKey,
): TargetChange[] | undefined {
  if (previousTarget === nextTarget && (!existingHistory || existingHistory.length === 0)) {
    return existingHistory ? [...existingHistory] : undefined;
  }

  const byDate = new Map<DateKey, TargetChange>();
  if (existingHistory && existingHistory.length > 0) {
    for (const entry of existingHistory) {
      byDate.set(entry.effectiveFrom, { ...entry });
    }
  } else if (exerciseStartDate < effectiveFrom) {
    byDate.set(exerciseStartDate, {
      effectiveFrom: exerciseStartDate,
      targetPerDay: previousTarget,
    });
  }

  byDate.set(effectiveFrom, {
    effectiveFrom,
    targetPerDay: nextTarget,
  });

  return [...byDate.values()].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
}

export function getScheduleReason(
  exercise: Exercise,
  dateKey: DateKey,
  overrides: Record<string, DateOverride>,
): ScheduleReason {
  if (getExerciseStatusOnDate(exercise, dateKey) !== 'active') {
    return 'inactive';
  }

  const override = getOverride(overrides, exercise.id, dateKey);
  if (override?.kind === 'add') {
    return override.sourceDate ? 'moved-in' : 'bonus';
  }

  if (dateKey < exercise.startDate) {
    return 'not-started';
  }

  if (override?.kind === 'skip') {
    return override.targetDate ? 'moved-out' : 'skipped';
  }

  const weekday = parseDateKey(dateKey).getDay();
  return exercise.weekdays.includes(weekday) ? 'scheduled' : 'off-schedule';
}

export function isExerciseScheduledOnDate(
  exercise: Exercise,
  dateKey: DateKey,
  overrides: Record<string, DateOverride>,
): boolean {
  const reason = getScheduleReason(exercise, dateKey, overrides);
  return reason === 'scheduled' || reason === 'moved-in' || reason === 'bonus';
}

export function reorderExercise(
  exercises: readonly Exercise[],
  sourceId: string,
  targetId: string,
): Exercise[] {
  if (sourceId === targetId) return [...exercises];
  const sourceIndex = exercises.findIndex((item) => item.id === sourceId);
  const targetIndex = exercises.findIndex((item) => item.id === targetId);
  if (sourceIndex === -1 || targetIndex === -1) return [...exercises];

  const next = [...exercises];
  const [moved] = next.splice(sourceIndex, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function rescheduleOccurrence(
  exercise: Exercise,
  sourceDate: DateKey,
  targetDate: DateKey,
  overrides: Record<string, DateOverride>,
  nowIso = new Date().toISOString(),
): { overrides?: Record<string, DateOverride>; error?: string } {
  if (!isDateKey(targetDate)) {
    return { error: 'Select a valid target date.' };
  }
  if (targetDate === sourceDate) {
    return { error: 'Choose a different date to move this exercise.' };
  }
  if (targetDate < exercise.startDate) {
    return {
      error: `Cannot move before the exercise start date (${formatDateKey(exercise.startDate)}).`,
    };
  }
  if (!isExerciseScheduledOnDate(exercise, sourceDate, overrides)) {
    return { error: 'This exercise is not scheduled on the selected date.' };
  }
  if (getExerciseStatusOnDate(exercise, targetDate) !== 'active') {
    return { error: `This exercise is inactive on ${formatDateKey(targetDate)}.` };
  }

  const targetOverride = getOverride(overrides, exercise.id, targetDate);
  const targetIsScheduled = isExerciseScheduledOnDate(exercise, targetDate, overrides);
  const sourceKey = exerciseEntryKey(exercise.id, sourceDate);
  const targetKey = exerciseEntryKey(exercise.id, targetDate);
  const sourceOverride = overrides[sourceKey];
  const originalSourceDate =
    sourceOverride?.kind === 'add' ? sourceOverride.sourceDate : undefined;

  if (targetIsScheduled) {
    return { error: `Already scheduled on ${formatDateKey(targetDate)}.` };
  }

  // If moving back onto the original source date of a previously moved occurrence, restore it cleanly.
  if (originalSourceDate && targetDate === originalSourceDate && targetOverride?.kind === 'skip') {
    const next = { ...overrides };
    delete next[sourceKey];
    delete next[targetKey];
    return { overrides: next };
  }

  const next = { ...overrides };
  if (originalSourceDate) {
    const originalKey = exerciseEntryKey(exercise.id, originalSourceDate);
    next[originalKey] = { kind: 'skip', targetDate, createdAt: nowIso };
    delete next[sourceKey];
    next[targetKey] = { kind: 'add', sourceDate: originalSourceDate, createdAt: nowIso };
  } else {
    next[sourceKey] = { kind: 'skip', targetDate, createdAt: nowIso };
    next[targetKey] = { kind: 'add', sourceDate, createdAt: nowIso };
  }

  return { overrides: next };
}

export function skipOccurrence(
  exercise: Exercise,
  dateKey: DateKey,
  overrides: Record<string, DateOverride>,
  nowIso = new Date().toISOString(),
): { overrides?: Record<string, DateOverride>; error?: string } {
  if (!isExerciseScheduledOnDate(exercise, dateKey, overrides)) {
    return { error: 'This exercise is not scheduled on the selected date.' };
  }

  const key = exerciseEntryKey(exercise.id, dateKey);
  return {
    overrides: {
      ...overrides,
      [key]: { kind: 'skip', isUserSkip: true, createdAt: nowIso },
    },
  };
}

export function unskipOccurrence(
  exercise: Exercise,
  dateKey: DateKey,
  overrides: Record<string, DateOverride>,
): Record<string, DateOverride> {
  const key = exerciseEntryKey(exercise.id, dateKey);
  const existing = overrides[key];
  if (!existing || existing.kind !== 'skip') return { ...overrides };

  const next = { ...overrides };
  delete next[key];

  if (existing.targetDate) {
    const targetKey = exerciseEntryKey(exercise.id, existing.targetDate);
    const targetOverride = next[targetKey];
    if (targetOverride?.kind === 'add' && targetOverride.sourceDate === dateKey) {
      delete next[targetKey];
    }
  }

  return next;
}

export function addBonusOccurrence(
  exercise: Exercise,
  dateKey: DateKey,
  overrides: Record<string, DateOverride>,
  nowIso = new Date().toISOString(),
): { overrides?: Record<string, DateOverride>; error?: string } {
  if (getExerciseStatusOnDate(exercise, dateKey) !== 'active') {
    return { error: 'Resume or restart this exercise before adding it for a day.' };
  }
  if (isExerciseScheduledOnDate(exercise, dateKey, overrides)) {
    return { error: 'This exercise is already scheduled on that date.' };
  }

  const key = exerciseEntryKey(exercise.id, dateKey);
  return {
    overrides: {
      ...overrides,
      [key]: { kind: 'add', isBonus: true, createdAt: nowIso },
    },
  };
}

export function removeAddedOccurrence(
  exercise: Exercise,
  dateKey: DateKey,
  overrides: Record<string, DateOverride>,
): Record<string, DateOverride> {
  const key = exerciseEntryKey(exercise.id, dateKey);
  const existing = overrides[key];
  if (!existing || existing.kind !== 'add') return { ...overrides };

  const next = { ...overrides };
  delete next[key];

  if (existing.sourceDate) {
    const sourceKey = exerciseEntryKey(exercise.id, existing.sourceDate);
    const sourceOverride = next[sourceKey];
    if (sourceOverride?.kind === 'skip' && sourceOverride.targetDate === dateKey) {
      delete next[sourceKey];
    }
  }

  return next;
}

export function pruneOverridesForExercise(
  overrides: Record<string, DateOverride>,
  exerciseId: string,
): Record<string, DateOverride> {
  const next: Record<string, DateOverride> = {};
  for (const [key, value] of Object.entries(overrides)) {
    if (!belongsToExercise(key, exerciseId)) {
      next[key] = value;
    }
  }
  return next;
}
