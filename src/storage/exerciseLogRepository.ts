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
  const v = value as Record<string, unknown>;
  return (
    isNonEmptyString(v.exerciseId) &&
    isDateKey(v.date) &&
    isNonNegativeInteger(v.slotIndex) &&
    isIsoDateString(v.completedAt) &&
    (v.setsCompleted === undefined || isPositiveInteger(v.setsCompleted)) &&
    (v.repetitions === undefined || isPositiveInteger(v.repetitions)) &&
    (v.durationSeconds === undefined || isPositiveNumber(v.durationSeconds)) &&
    (v.durationUnit === undefined || isDurationUnit(v.durationUnit)) &&
    (v.restSeconds === undefined || isNonNegativeNumber(v.restSeconds)) &&
    isOptionalString(v.resistance) &&
    isOptionalString(v.notes) &&
    isNonEmptyString(v.exerciseName) &&
    (v.targetSets === undefined || isPositiveInteger(v.targetSets)) &&
    (v.targetRepetitions === undefined || isPositiveInteger(v.targetRepetitions)) &&
    (v.targetDurationSeconds === undefined || isPositiveNumber(v.targetDurationSeconds)) &&
    (v.targetDurationUnit === undefined || isDurationUnit(v.targetDurationUnit)) &&
    (v.targetRestSeconds === undefined || isNonNegativeNumber(v.targetRestSeconds)) &&
    isOptionalString(v.targetResistance) &&
    isIsoDateString(v.createdAt) &&
    isIsoDateString(v.updatedAt)
  );
}

export const exerciseLogRepository = new LocalStorageEntryRepository<ExerciseLog, NewExerciseLog>(
  'ptt.exerciseLogs.v1',
  isExerciseLog,
);
