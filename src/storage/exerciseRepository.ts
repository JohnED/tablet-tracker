import { isDateKey, isDurationUnit } from '../domain/exerciseTypes';
import type { Exercise, InactivePeriod, NewExercise, TargetChange } from '../domain/exerciseTypes';
import {
  hasStringId,
  isIsoDateString,
  isNonEmptyString,
  isNonNegativeNumber,
  isOptionalString,
  isPositiveInteger,
  isPositiveNumber,
  isRecord,
  LocalStorageEntryRepository,
} from './localStorageRepository';

function isWeekdayArray(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((day) => typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6)
  );
}

function isInactivePeriod(value: unknown): value is InactivePeriod {
  if (!isRecord(value)) return false;
  return (
    (value.kind === 'paused' || value.kind === 'ended') &&
    isDateKey(value.startDate) &&
    (value.endDate === undefined || isDateKey(value.endDate))
  );
}

function isTargetChange(value: unknown): value is TargetChange {
  if (!isRecord(value)) return false;
  return isDateKey(value.effectiveFrom) && isPositiveInteger(value.targetPerDay);
}

export function isExercise(value: unknown): value is Exercise {
  if (!hasStringId(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    isNonEmptyString(v.name) &&
    isPositiveInteger(v.targetPerDay) &&
    isWeekdayArray(v.weekdays) &&
    isDateKey(v.startDate) &&
    isOptionalString(v.category) &&
    isOptionalString(v.note) &&
    (v.sets === undefined || isPositiveInteger(v.sets)) &&
    (v.repetitions === undefined || isPositiveInteger(v.repetitions)) &&
    (v.durationSeconds === undefined || isPositiveNumber(v.durationSeconds)) &&
    (v.durationUnit === undefined || isDurationUnit(v.durationUnit)) &&
    (v.restSeconds === undefined || isNonNegativeNumber(v.restSeconds)) &&
    isOptionalString(v.resistance) &&
    (v.inactivePeriods === undefined ||
      (Array.isArray(v.inactivePeriods) && v.inactivePeriods.every(isInactivePeriod))) &&
    (v.targetHistory === undefined ||
      (Array.isArray(v.targetHistory) && v.targetHistory.every(isTargetChange))) &&
    isIsoDateString(v.createdAt) &&
    isIsoDateString(v.updatedAt)
  );
}

export const exerciseRepository = new LocalStorageEntryRepository<Exercise, NewExercise>(
  'ptt.exercises.v1',
  isExercise,
);
