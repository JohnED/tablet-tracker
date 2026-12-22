import type { NewTabletDoseLog, TabletDoseLog } from '../domain/entries';
import {
  hasStringId,
  isIsoDateString,
  isNonEmptyString,
  isOptionalIsoDateString,
  isOptionalString,
  isPositiveNumber,
  LocalStorageEntryRepository,
} from './localStorageRepository';

export function isTabletDoseLog(value: unknown): value is TabletDoseLog {
  if (!hasStringId(value)) return false;
  return (
    (value.medicationId === undefined || isNonEmptyString(value.medicationId)) &&
    isNonEmptyString(value.medicationName) &&
    isNonEmptyString(value.dosage) &&
    isPositiveNumber(value.tablets) &&
    isIsoDateString(value.occurredAt) &&
    isOptionalString(value.notes) &&
    isIsoDateString(value.createdAt) &&
    isOptionalIsoDateString(value.updatedAt) &&
    (value.legacy === undefined || typeof value.legacy === 'boolean')
  );
}

export const tabletDoseLogRepository = new LocalStorageEntryRepository<
  TabletDoseLog,
  NewTabletDoseLog
>('ptt.tabletDoses.v2', isTabletDoseLog);
