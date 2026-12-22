import type { Medication, NewMedication } from '../domain/entries';
import {
  hasStringId,
  isIsoDateString,
  isNonEmptyString,
  isPositiveInteger,
  isPositiveNumber,
  LocalStorageEntryRepository,
} from './localStorageRepository';

function isMedication(value: unknown): value is Medication {
  if (!hasStringId(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    isNonEmptyString(v.name) &&
    isNonEmptyString(v.dosage) &&
    isNonEmptyString(v.schedule) &&
    isPositiveNumber(v.tabletsPerDose) &&
    isPositiveNumber(v.maxTabletsPerPeriod) &&
    isPositiveInteger(v.periodHours) &&
    isIsoDateString(v.createdAt) &&
    isIsoDateString(v.updatedAt)
  );
}

export const medicationRepository = new LocalStorageEntryRepository<Medication, NewMedication>(
  'ptt.medications.v2',
  isMedication,
);
