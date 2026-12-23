import { formatDateKey } from '../utils/dateTime';
import { isDateKey } from './exerciseTypes';
import type { DateKey, Exercise, ExerciseStatus, InactivePeriod } from './exerciseTypes';

export function validateResumeDate(
  resumeDate: string | undefined,
  referenceDate: DateKey,
): string | undefined {
  if (!resumeDate || !resumeDate.trim()) return undefined;
  const trimmed = resumeDate.trim();
  if (!isDateKey(trimmed)) {
    return 'Enter a valid resume date.';
  }
  if (trimmed <= referenceDate) {
    return 'Resume date must be later than today.';
  }
  return undefined;
}

export function getInactivePeriodOnDate(
  exercise: Exercise,
  dateKey: DateKey,
): InactivePeriod | undefined {
  const periods = exercise.inactivePeriods;
  if (!periods || periods.length === 0) return undefined;

  let match: InactivePeriod | undefined;
  for (const period of periods) {
    const inRange =
      dateKey >= period.startDate && (period.endDate === undefined || dateKey < period.endDate);
    if (!inRange) continue;
    if (!match || period.startDate >= match.startDate) {
      match = period;
    }
  }
  return match;
}

export function getExerciseStatusOnDate(exercise: Exercise, dateKey: DateKey): ExerciseStatus {
  const period = getInactivePeriodOnDate(exercise, dateKey);
  return period ? period.kind : 'active';
}

function truncatePeriodsFrom(
  periods: readonly InactivePeriod[] | undefined,
  effectiveDate: DateKey,
): InactivePeriod[] {
  if (!periods || periods.length === 0) return [];
  const next: InactivePeriod[] = [];

  for (const period of periods) {
    if (period.startDate >= effectiveDate) {
      continue;
    }
    if (period.endDate === undefined || period.endDate > effectiveDate) {
      next.push({ ...period, endDate: effectiveDate });
    } else {
      next.push({ ...period });
    }
  }

  return next;
}

export function pauseExercise(
  exercise: Exercise,
  effectiveDate: DateKey,
  resumeDate?: string,
  nowIso = new Date().toISOString(),
): { exercise?: Exercise; error?: string } {
  const trimmedResume = resumeDate?.trim() || undefined;
  const validationError = validateResumeDate(trimmedResume, effectiveDate);
  if (validationError) {
    return { error: validationError };
  }

  const nextPeriods = truncatePeriodsFrom(exercise.inactivePeriods, effectiveDate);
  const newPeriod: InactivePeriod = trimmedResume
    ? { kind: 'paused', startDate: effectiveDate, endDate: trimmedResume }
    : { kind: 'paused', startDate: effectiveDate };

  nextPeriods.push(newPeriod);

  return {
    exercise: {
      ...exercise,
      inactivePeriods: nextPeriods,
      updatedAt: nowIso,
    },
  };
}

export function endExercise(
  exercise: Exercise,
  effectiveDate: DateKey,
  nowIso = new Date().toISOString(),
): Exercise {
  const nextPeriods = truncatePeriodsFrom(exercise.inactivePeriods, effectiveDate);
  nextPeriods.push({ kind: 'ended', startDate: effectiveDate });

  return {
    ...exercise,
    inactivePeriods: nextPeriods,
    updatedAt: nowIso,
  };
}

export function restartExercise(
  exercise: Exercise,
  effectiveDate: DateKey,
  nowIso = new Date().toISOString(),
): Exercise {
  const nextPeriods = truncatePeriodsFrom(exercise.inactivePeriods, effectiveDate);
  return {
    ...exercise,
    inactivePeriods: nextPeriods.length > 0 ? nextPeriods : undefined,
    updatedAt: nowIso,
  };
}

export function describeExerciseStatus(exercise: Exercise, dateKey: DateKey): string {
  const period = getInactivePeriodOnDate(exercise, dateKey);
  if (!period) return 'Active';
  if (period.kind === 'paused') {
    return period.endDate ? `Paused until ${formatDateKey(period.endDate)}` : 'Paused';
  }
  return `Ended ${formatDateKey(period.startDate)}`;
}
