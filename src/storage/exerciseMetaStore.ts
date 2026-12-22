import { createDefaultExerciseMeta, isDateKey } from '../domain/exerciseTypes';
import type { DateOverride, ExerciseMeta } from '../domain/exerciseTypes';
import { isNonEmptyString, isRecord, LocalStorageJsonStore } from './localStorageRepository';

function isDateOverride(value: unknown): value is DateOverride {
  if (!isRecord(value)) return false;
  return (
    (value.kind === 'skip' || value.kind === 'add') &&
    (value.sourceDate === undefined || isDateKey(value.sourceDate)) &&
    (value.targetDate === undefined || isDateKey(value.targetDate)) &&
    (value.isBonus === undefined || typeof value.isBonus === 'boolean') &&
    (value.isUserSkip === undefined || typeof value.isUserSkip === 'boolean')
  );
}

export function isExerciseMeta(value: unknown): value is ExerciseMeta {
  if (!isRecord(value)) return false;
  if (!Array.isArray(value.categories) || !value.categories.every(isNonEmptyString)) {
    return false;
  }
  if (!isRecord(value.overrides) || !Object.values(value.overrides).every(isDateOverride)) {
    return false;
  }
  return typeof value.groupByCategory === 'boolean';
}

export const exerciseMetaStore = new LocalStorageJsonStore<ExerciseMeta>(
  'ptt.exerciseMeta.v1',
  isExerciseMeta,
  createDefaultExerciseMeta(),
);
