import type { LegacyPainEntry } from '../domain/entries';
import {
  hasStringId,
  isIsoDateString,
  isOptionalString,
  LocalStorageEntryRepository,
} from './localStorageRepository';

function isLegacyPainEntry(value: unknown): value is LegacyPainEntry {
  if (!hasStringId(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    isIsoDateString(v.occurredAt) &&
    typeof v.painLevel === 'number' &&
    Number.isInteger(v.painLevel) &&
    v.painLevel >= 0 &&
    v.painLevel <= 10 &&
    isOptionalString(v.notes)
  );
}

export const painEntryRepository = new LocalStorageEntryRepository<LegacyPainEntry>(
  'ptt.painEntries.v1',
  isLegacyPainEntry,
);
