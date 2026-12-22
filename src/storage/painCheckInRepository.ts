import type { NewPainCheckIn, PainCheckIn } from '../domain/entries';
import { isPainLevel } from '../domain/entries';
import {
  hasStringId,
  isIsoDateString,
  isOptionalIsoDateString,
  isOptionalString,
  LocalStorageEntryRepository,
} from './localStorageRepository';

function isPainCheckIn(value: unknown): value is PainCheckIn {
  if (!hasStringId(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    isIsoDateString(v.startedAt) &&
    isOptionalIsoDateString(v.endedAt) &&
    isPainLevel(v.painLevel) &&
    isOptionalString(v.startNote) &&
    isOptionalString(v.endNote) &&
    isIsoDateString(v.createdAt) &&
    (v.legacy === undefined || typeof v.legacy === 'boolean')
  );
}

export const painCheckInRepository = new LocalStorageEntryRepository<PainCheckIn, NewPainCheckIn>(
  'ptt.painCheckIns.v2',
  isPainCheckIn,
);
