import type { NewPainCheckIn, PainCheckIn } from '../domain/entries';
import { isPainLevel } from '../domain/entries';
import {
  hasStringId,
  isIsoDateString,
  isOptionalIsoDateString,
  isOptionalString,
  LocalStorageEntryRepository,
} from './localStorageRepository';

export function isPainCheckIn(value: unknown): value is PainCheckIn {
  if (!hasStringId(value)) return false;
  if (
    !isIsoDateString(value.startedAt) ||
    !isOptionalIsoDateString(value.endedAt) ||
    !isPainLevel(value.painLevel) ||
    !isOptionalString(value.startNote) ||
    !isOptionalString(value.endNote) ||
    !isIsoDateString(value.createdAt) ||
    !isOptionalIsoDateString(value.updatedAt) ||
    (value.legacy !== undefined && typeof value.legacy !== 'boolean')
  ) {
    return false;
  }
  if (value.endedAt !== undefined) {
    return new Date(value.endedAt).getTime() >= new Date(value.startedAt).getTime();
  }
  return true;
}

export const painCheckInRepository = new LocalStorageEntryRepository<PainCheckIn, NewPainCheckIn>(
  'ptt.painCheckIns.v2',
  isPainCheckIn,
);
