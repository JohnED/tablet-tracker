import type { Medication, NewMedication } from '../domain/entries';
import {
  hasStringId,
  isIsoDateString,
  isNonEmptyString,
  isPositiveInteger,
  isPositiveNumber,
  LocalStorageEntryRepository,
} from './localStorageRepository';

export function isMedication(value: unknown): value is Medication {
  if (!hasStringId(value)) return false;
  return (
    isNonEmptyString(value.name) &&
    isNonEmptyString(value.dosage) &&
    isNonEmptyString(value.schedule) &&
    isPositiveNumber(value.tabletsPerDose) &&
    isPositiveNumber(value.maxTabletsPerPeriod) &&
    value.maxTabletsPerPeriod >= value.tabletsPerDose &&
    isPositiveInteger(value.periodHours) &&
    isIsoDateString(value.createdAt) &&
    isIsoDateString(value.updatedAt)
  );
}

export const medicationRepository = new LocalStorageEntryRepository<Medication, NewMedication>(
  'ptt.medications.v2',
  isMedication,
);
