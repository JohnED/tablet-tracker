import { addDaysToDateKey, dateKeysEndingAt, formatDateKey } from '../utils/dateTime';
import { getExerciseTargetOnDate, isExerciseScheduledOnDate } from './exerciseSchedule';
import type { DateKey, DateOverride, Exercise, ExerciseLog } from './exerciseTypes';

export const ALL_EXERCISES_FILTER = 'all';

export type ExerciseTrendLevel = 'empty' | 'low' | 'mid' | 'high';

export type ExerciseFilterOption = {
  value: string;
  label: string;
};

export type ExerciseTrendDay = {
  dateKey: DateKey;
  completed: number;
  target: number;
  sessionCount: number;
  scheduledCount: number;
  percent: number | null;
  level: ExerciseTrendLevel;
};

export type ExerciseDaySummary = {
  dateKey: DateKey;
  completed: number;
  target: number;
  scheduledCount: number;
  completedExercises: number;
};

export type ExerciseDayStat = ExerciseDaySummary & {
  percent: number | null;
};

export function logsForDate(logs: readonly ExerciseLog[], dateKey: DateKey): ExerciseLog[] {
  return logs
    .filter((log) => log.date === dateKey)
    .sort((a, b) => {
      const timeDiff = new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime();
      if (timeDiff !== 0) return timeDiff;
      return a.slotIndex - b.slotIndex;
    });
}

export function logsForExerciseOnDate(
  logs: readonly ExerciseLog[],
  exerciseId: string,
  dateKey: DateKey,
): ExerciseLog[] {
  return logsForDate(logs, dateKey).filter((log) => log.exerciseId === exerciseId);
}

export function findLogForSlot(
  logs: readonly ExerciseLog[],
  exerciseId: string,
  dateKey: DateKey,
  slotIndex: number,
): ExerciseLog | undefined {
  return logs.find(
    (log) => log.exerciseId === exerciseId && log.date === dateKey && log.slotIndex === slotIndex,
  );
}

export function countCompletedSlotsForExercise(
  logs: readonly ExerciseLog[],
  exerciseId: string,
  dateKey: DateKey,
  target: number,
): number {
  const uniqueSlots = new Set<number>();
  for (const log of logs) {
    if (log.exerciseId === exerciseId && log.date === dateKey) {
      if (log.slotIndex >= 0 && log.slotIndex < target) {
        uniqueSlots.add(log.slotIndex);
      }
    }
  }
  return uniqueSlots.size;
}

export function dailyExerciseSummary(
  exercises: readonly Exercise[],
  logs: readonly ExerciseLog[],
  overrides: Record<string, DateOverride>,
  dateKey: DateKey,
): ExerciseDaySummary {
  let completed = 0;
  let target = 0;
  let scheduledCount = 0;
  let completedExercises = 0;

  for (const exercise of exercises) {
    if (!isExerciseScheduledOnDate(exercise, dateKey, overrides)) continue;
    const exerciseTarget = getExerciseTargetOnDate(exercise, dateKey);
    const exerciseCompleted = countCompletedSlotsForExercise(
      logs,
      exercise.id,
      dateKey,
      exerciseTarget,
    );

    scheduledCount += 1;
    target += exerciseTarget;
    completed += exerciseCompleted;
    if (exerciseCompleted >= exerciseTarget) {
      completedExercises += 1;
    }
  }

  return {
    dateKey,
    completed,
    target,
    scheduledCount,
    completedExercises,
  };
}

export function dailyExerciseStats(
  exercises: readonly Exercise[],
  logs: readonly ExerciseLog[],
  overrides: Record<string, DateOverride>,
  endDateKey: DateKey,
  days = 30,
): ExerciseDayStat[] {
  const dateKeys = dateKeysEndingAt(endDateKey, days);
  return dateKeys.map((dateKey) => {
    const summary = dailyExerciseSummary(exercises, logs, overrides, dateKey);
    return {
      ...summary,
      percent:
        summary.target > 0
          ? Math.min(100, Math.round((summary.completed / summary.target) * 100))
          : null,
    };
  });
}

export function resolveTrendEndDate(
  selectedDate: DateKey,
  today: DateKey,
  days = 30,
): DateKey {
  const earliestInTodayWindow = addDaysToDateKey(today, -(days - 1));
  return selectedDate < earliestInTodayWindow ? selectedDate : today;
}

export function getExerciseFilterOptions(
  exercises: readonly Exercise[],
  logs: readonly ExerciseLog[],
): ExerciseFilterOption[] {
  const options: ExerciseFilterOption[] = [{ value: ALL_EXERCISES_FILTER, label: 'All exercises' }];
  const seen = new Set<string>();

  for (const exercise of exercises) {
    if (seen.has(exercise.id)) continue;
    seen.add(exercise.id);
    options.push({ value: exercise.id, label: exercise.name });
  }

  const logOnly = new Map<string, string>();
  for (const log of logs) {
    if (seen.has(log.exerciseId) || logOnly.has(log.exerciseId)) continue;
    logOnly.set(log.exerciseId, log.exerciseName);
  }

  const sortedLogOnly = [...logOnly.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  for (const [id, name] of sortedLogOnly) {
    options.push({ value: id, label: name });
  }

  return options;
}

function classifyTrendLevel(sessionCount: number, percent: number | null): ExerciseTrendLevel {
  if (sessionCount === 0 || percent === null) return 'empty';
  if (percent > 90) return 'high';
  if (percent >= 50) return 'mid';
  return 'low';
}

export function getExerciseTrendDays(
  exercises: readonly Exercise[],
  logs: readonly ExerciseLog[],
  overrides: Record<string, DateOverride>,
  endDateKey: DateKey,
  filter: string = ALL_EXERCISES_FILTER,
  days = 30,
): ExerciseTrendDay[] {
  const dateKeys = dateKeysEndingAt(endDateKey, days);
  const filteredExercise =
    filter === ALL_EXERCISES_FILTER
      ? undefined
      : exercises.find((item) => item.id === filter);

  const sessionCounts = new Map<DateKey, number>();
  for (const log of logs) {
    if (filter !== ALL_EXERCISES_FILTER && log.exerciseId !== filter) continue;
    sessionCounts.set(log.date, (sessionCounts.get(log.date) ?? 0) + 1);
  }

  return dateKeys.map((dateKey) => {
    const sessionCount = sessionCounts.get(dateKey) ?? 0;
    let completed = 0;
    let target = 0;
    let scheduledCount = 0;

    if (filter === ALL_EXERCISES_FILTER) {
      const summary = dailyExerciseSummary(exercises, logs, overrides, dateKey);
      completed = summary.completed;
      target = summary.target;
      scheduledCount = summary.scheduledCount;
    } else if (filteredExercise && isExerciseScheduledOnDate(filteredExercise, dateKey, overrides)) {
      scheduledCount = 1;
      target = getExerciseTargetOnDate(filteredExercise, dateKey);
      completed = countCompletedSlotsForExercise(logs, filter, dateKey, target);
    } else {
      completed = sessionCount;
    }

    let percent: number | null = null;
    if (sessionCount > 0) {
      percent = target > 0 ? Math.min(100, Math.round((completed / target) * 100)) : 100;
    }

    return {
      dateKey,
      completed,
      target,
      sessionCount,
      scheduledCount,
      percent,
      level: classifyTrendLevel(sessionCount, percent),
    };
  });
}

export function describeExerciseTrendDay(day: ExerciseTrendDay): string {
  const label = formatDateKey(day.dateKey);
  const sessions = `${day.sessionCount} ${day.sessionCount === 1 ? 'session' : 'sessions'}`;

  if (day.sessionCount === 0) {
    return day.target > 0
      ? `${label}: 0/${day.target} slots · 0 sessions`
      : `${label}: No exercise entries`;
  }

  if (day.target > 0) {
    return `${label}: ${day.completed}/${day.target} slots (${day.percent}%) · ${sessions}`;
  }

  return `${label}: ${sessions}`;
}
