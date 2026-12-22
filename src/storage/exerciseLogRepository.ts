import { isDateKey, isDurationUnit } from '../domain/exerciseTypes';
import type { ExerciseLog, NewExerciseLog } from '../domain/exerciseTypes';
import {
  hasStringId,
  isIsoDateString,
  isNonEmptyString,
  isNonNegativeInteger,
  isNonNegativeNumber,
  isOptionalString,
  isPositiveInteger,
  isPositiveNumber,
  LocalStorageEntryRepository,
} from './localStorageRepository';

export function isExerciseLog(value: unknown): value is ExerciseLog {
  if (!hasStringId(value)) return false;
  return (
    isNonEmptyString(value.exerciseId) &&
    isDateKey(value.date) &&
    isNonNegativeInteger(value.slotIndex) &&
    isIsoDateString(value.completedAt) &&
    (value.setsCompleted === undefined || isPositiveInteger(value.setsCompleted)) &&
    (value.repetitions === undefined || isPositiveInteger(value.repetitions)) &&
    (value.durationSeconds === undefined || isPositiveNumber(value.durationSeconds)) &&
    (value.durationUnit === undefined || isDurationUnit(value.durationUnit)) &&
    (value.restSeconds === undefined || isNonNegativeNumber(value.restSeconds)) &&
    isOptionalString(value.resistance) &&
    isOptionalString(value.notes) &&
    isNonEmptyString(value.exerciseName) &&
    (value.targetSets === undefined || isPositiveInteger(value.targetSets)) &&
    (value.targetRepetitions === undefined || isPositiveInteger(value.targetRepetitions)) &&
    (value.targetDurationSeconds === undefined || isPositiveNumber(value.targetDurationSeconds)) &&
    (value.targetDurationUnit === undefined || isDurationUnit(value.targetDurationUnit)) &&
    (value.targetRestSeconds === undefined || isNonNegativeNumber(value.targetRestSeconds)) &&
    isOptionalString(value.targetResistance) &&
    isIsoDateString(value.createdAt) &&
    isIsoDateString(value.updatedAt)
  );
}

export const exerciseLogRepository = new LocalStorageEntryRepository<ExerciseLog, NewExerciseLog>(
  'ptt.exerciseLogs.v1',
  isExerciseLog,
);
