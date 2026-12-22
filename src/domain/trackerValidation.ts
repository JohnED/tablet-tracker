import { isPainLevel } from './entries';
import { isDateTimeInputValid, isFutureDateTime } from '../utils/dateTime';

export type MedicationFormInput = {
  name: string;
  dosage: string;
  schedule: string;
  tabletsPerDose: string;
  maxTabletsPerPeriod: string;
  periodHours: string;
};

export type MedicationFormErrors = Partial<Record<keyof MedicationFormInput, string>>;

export type PainCheckInFormInput = {
  startedAt: string;
  painLevel: string;
  endedAt: string;
};

export type PainCheckInFormErrors = Partial<Record<keyof PainCheckInFormInput, string>>;

export type TabletDoseFormInput = {
  medicationId: string;
  tablets: string;
  occurredAt: string;
};

export type TabletDoseFormErrors = Partial<Record<keyof TabletDoseFormInput, string>>;

export function validateMedicationForm(form: MedicationFormInput): MedicationFormErrors {
  const errors: MedicationFormErrors = {};

  if (!form.name.trim()) errors.name = 'Medication name is required.';
  if (!form.dosage.trim()) errors.dosage = 'Dosage is required.';
  if (!form.schedule.trim()) errors.schedule = 'Schedule is required.';

  const tabletsPerDose = Number(form.tabletsPerDose);
  if (!form.tabletsPerDose.trim()) {
    errors.tabletsPerDose = 'Tablets per dose is required.';
  } else if (!Number.isFinite(tabletsPerDose) || tabletsPerDose <= 0) {
    errors.tabletsPerDose = 'Enter a positive number of tablets per dose.';
  }

  const maxTablets = Number(form.maxTabletsPerPeriod);
  if (!form.maxTabletsPerPeriod.trim()) {
    errors.maxTabletsPerPeriod = 'Maximum tablets per period is required.';
  } else if (!Number.isFinite(maxTablets) || maxTablets <= 0) {
    errors.maxTabletsPerPeriod = 'Enter a positive maximum number of tablets.';
  }

  const periodHours = Number(form.periodHours);
  if (!form.periodHours.trim()) {
    errors.periodHours = 'Period length is required.';
  } else if (!Number.isInteger(periodHours) || periodHours <= 0) {
    errors.periodHours = 'Enter a whole number of hours greater than zero.';
  }

  if (
    !errors.tabletsPerDose &&
    !errors.maxTabletsPerPeriod &&
    Number.isFinite(tabletsPerDose) &&
    Number.isFinite(maxTablets) &&
    maxTablets < tabletsPerDose
  ) {
    errors.maxTabletsPerPeriod = 'The maximum must be at least the tablets per dose.';
  }

  return errors;
}

export function validatePainCheckInForm(
  form: PainCheckInFormInput,
  now = new Date(),
): PainCheckInFormErrors {
  const errors: PainCheckInFormErrors = {};

  if (!form.startedAt.trim()) {
    errors.startedAt = 'Start date and time is required.';
  } else if (!isDateTimeInputValid(form.startedAt)) {
    errors.startedAt = 'Enter a valid start date and time.';
  } else if (isFutureDateTime(form.startedAt, now)) {
    errors.startedAt = 'Start date and time cannot be in the future.';
  }

  if (!form.painLevel.trim()) {
    errors.painLevel = 'Pain level is required.';
  } else if (!isPainLevel(Number(form.painLevel))) {
    errors.painLevel = 'Select a pain level from 1 to 10.';
  }

  if (form.endedAt.trim()) {
    if (!isDateTimeInputValid(form.endedAt)) {
      errors.endedAt = 'Enter a valid end date and time.';
    } else if (isFutureDateTime(form.endedAt, now)) {
      errors.endedAt = 'End date and time cannot be in the future.';
    } else if (
      isDateTimeInputValid(form.startedAt) &&
      new Date(form.endedAt).getTime() < new Date(form.startedAt).getTime()
    ) {
      errors.endedAt = 'End date and time must be at or after the start.';
    }
  }

  return errors;
}

export function validateTabletDoseForm(
  form: TabletDoseFormInput,
  now = new Date(),
): TabletDoseFormErrors {
  const errors: TabletDoseFormErrors = {};

  if (!form.medicationId) {
    errors.medicationId = 'Select a medication.';
  }

  if (!form.tablets.trim()) {
    errors.tablets = 'Actual tablets taken is required.';
  } else {
    const value = Number(form.tablets);
    if (!Number.isFinite(value) || value <= 0) {
      errors.tablets = 'Enter a positive number of tablets.';
    }
  }

  if (!form.occurredAt.trim()) {
    errors.occurredAt = 'Date and time is required.';
  } else if (!isDateTimeInputValid(form.occurredAt)) {
    errors.occurredAt = 'Enter a valid date and time.';
  } else if (isFutureDateTime(form.occurredAt, now)) {
    errors.occurredAt = 'Date and time cannot be in the future.';
  }

  return errors;
}
