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
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    !value.every((day) => typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6)
  ) {
    return false;
  }
  return new Set(value).size === value.length;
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
  return (
    isNonEmptyString(value.name) &&
    isPositiveInteger(value.targetPerDay) &&
    isWeekdayArray(value.weekdays) &&
    isDateKey(value.startDate) &&
    isOptionalString(value.category) &&
    isOptionalString(value.note) &&
    (value.sets === undefined || isPositiveInteger(value.sets)) &&
    (value.repetitions === undefined || isPositiveInteger(value.repetitions)) &&
    (value.durationSeconds === undefined || isPositiveNumber(value.durationSeconds)) &&
    (value.durationUnit === undefined || isDurationUnit(value.durationUnit)) &&
    (value.restSeconds === undefined || isNonNegativeNumber(value.restSeconds)) &&
    isOptionalString(value.resistance) &&
    (value.inactivePeriods === undefined ||
      (Array.isArray(value.inactivePeriods) && value.inactivePeriods.every(isInactivePeriod))) &&
    (value.targetHistory === undefined ||
      (Array.isArray(value.targetHistory) && value.targetHistory.every(isTargetChange))) &&
    isIsoDateString(value.createdAt) &&
    isIsoDateString(value.updatedAt)
  );
}

export const exerciseRepository = new LocalStorageEntryRepository<Exercise, NewExercise>(
  'ptt.exercises.v1',
  isExercise,
);
