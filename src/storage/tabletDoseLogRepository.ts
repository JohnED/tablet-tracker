import type { NewTabletDoseLog, TabletDoseLog } from '../domain/entries';
import {
  hasStringId,
  isIsoDateString,
  isNonEmptyString,
  isOptionalString,
  isPositiveNumber,
  LocalStorageEntryRepository,
} from './localStorageRepository';

function isTabletDoseLog(value: unknown): value is TabletDoseLog {
  if (!hasStringId(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    (v.medicationId === undefined || isNonEmptyString(v.medicationId)) &&
    isNonEmptyString(v.medicationName) &&
    isNonEmptyString(v.dosage) &&
    isPositiveNumber(v.tablets) &&
    isIsoDateString(v.occurredAt) &&
    isOptionalString(v.notes) &&
    isIsoDateString(v.createdAt) &&
    (v.legacy === undefined || typeof v.legacy === 'boolean')
  );
}

export const tabletDoseLogRepository = new LocalStorageEntryRepository<
  TabletDoseLog,
  NewTabletDoseLog
>('ptt.tabletDoses.v2', isTabletDoseLog);
