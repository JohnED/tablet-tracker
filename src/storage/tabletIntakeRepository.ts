import type { LegacyTabletIntakeEntry } from '../domain/entries';
import {
  hasStringId,
  isIsoDateString,
  isNonEmptyString,
  isOptionalString,
  LocalStorageEntryRepository,
} from './localStorageRepository';

function isLegacyTabletIntakeEntry(value: unknown): value is LegacyTabletIntakeEntry {
  if (!hasStringId(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    isIsoDateString(v.occurredAt) &&
    isNonEmptyString(v.medicationName) &&
    isNonEmptyString(v.dose) &&
    isOptionalString(v.notes)
  );
}

export const tabletIntakeRepository = new LocalStorageEntryRepository<LegacyTabletIntakeEntry>(
  'ptt.tabletIntakes.v1',
  isLegacyTabletIntakeEntry,
);
