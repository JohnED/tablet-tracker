import { createDefaultExerciseMeta, isDateKey } from '../domain/exerciseTypes';
import type { DateOverride, ExerciseMeta } from '../domain/exerciseTypes';
import {
  isNonEmptyString,
  isOptionalIsoDateString,
  isRecord,
  LocalStorageJsonStore,
} from './localStorageRepository';

function isDateOverride(value: unknown): value is DateOverride {
  if (!isRecord(value)) return false;
  return (
    (value.kind === 'skip' || value.kind === 'add') &&
    (value.sourceDate === undefined || isDateKey(value.sourceDate)) &&
    (value.targetDate === undefined || isDateKey(value.targetDate)) &&
    (value.isBonus === undefined || typeof value.isBonus === 'boolean') &&
    (value.isUserSkip === undefined || typeof value.isUserSkip === 'boolean') &&
    isOptionalIsoDateString(value.createdAt)
  );
}

function isOverrideKey(key: string): boolean {
  const separator = key.lastIndexOf(':');
  return separator > 0 && isDateKey(key.slice(separator + 1));
}

export function isExerciseMeta(value: unknown): value is ExerciseMeta {
  if (!isRecord(value)) return false;
  if (!Array.isArray(value.categories) || !value.categories.every(isNonEmptyString)) {
    return false;
  }
  if (!isRecord(value.overrides)) {
    return false;
  }
  for (const [key, override] of Object.entries(value.overrides)) {
    if (!isOverrideKey(key) || !isDateOverride(override)) {
      return false;
    }
  }
  return typeof value.groupByCategory === 'boolean' && isOptionalIsoDateString(value.updatedAt);
}

export const exerciseMetaStore = new LocalStorageJsonStore<ExerciseMeta>(
  'ptt.exerciseMeta.v1',
  isExerciseMeta,
  createDefaultExerciseMeta(),
);
