import { describe, expect, it } from 'vitest';
import {
  validateMedicationForm,
  validatePainCheckInForm,
  validateTabletDoseForm,
} from './trackerValidation';

describe('domain/trackerValidation', () => {
  const fixedNow = new Date(2026, 11, 22, 12, 0, 0);

  it('validates medication form rules including positive bounds, integer period, and max >= dose', () => {
    expect(
      validateMedicationForm({
        name: 'Ibuprofen',
        dosage: '200 mg',
        schedule: 'Every 6 hours',
        tabletsPerDose: '2',
        maxTabletsPerPeriod: '8',
        periodHours: '24',
      }),
    ).toEqual({});

    const missing = validateMedicationForm({
      name: ' ',
      dosage: '',
      schedule: '',
      tabletsPerDose: '',
      maxTabletsPerPeriod: '',
      periodHours: '',
    });
    expect(Object.keys(missing)).toHaveLength(6);

    const invalid = validateMedicationForm({
      name: 'Ibuprofen',
      dosage: '200 mg',
      schedule: 'Daily',
      tabletsPerDose: '3',
      maxTabletsPerPeriod: '2',
      periodHours: '1.5',
    });
    expect(invalid.periodHours).toMatch(/whole number/i);
    expect(invalid.maxTabletsPerPeriod).toMatch(/at least the tablets per dose/i);
  });

  it('validates pain check-ins including end-before-start and future timestamp rejection', () => {
    expect(
      validatePainCheckInForm(
        {
          startedAt: '2026-12-22T09:00',
          painLevel: '4',
          endedAt: '2026-12-22T11:30',
        },
        fixedNow,
      ),
    ).toEqual({});

    const future = validatePainCheckInForm(
      {
        startedAt: '2026-12-22T12:30',
        painLevel: '5',
        endedAt: '2026-12-22T13:00',
      },
      fixedNow,
    );
    expect(future.startedAt).toMatch(/future/i);
    expect(future.endedAt).toMatch(/future/i);

    const inverted = validatePainCheckInForm(
      {
        startedAt: '2026-12-22T10:00',
        painLevel: '5',
        endedAt: '2026-12-22T09:30',
      },
      fixedNow,
    );
    expect(inverted.endedAt).toMatch(/at or after/i);

    const badLevel = validatePainCheckInForm(
      { startedAt: '2026-12-22T10:00', painLevel: '0', endedAt: '' },
      fixedNow,
    );
    expect(badLevel.painLevel).toBeDefined();
  });

  it('validates tablet dose forms including invalid counts and future timestamp rejection', () => {
    expect(
      validateTabletDoseForm(
        {
          medicationId: 'med-1',
          tablets: '1.5',
          occurredAt: '2026-12-22T11:59',
        },
        fixedNow,
      ),
    ).toEqual({});

    const errors = validateTabletDoseForm(
      {
        medicationId: '',
        tablets: '0',
        occurredAt: '2026-12-22T15:00',
      },
      fixedNow,
    );
    expect(errors.medicationId).toBeDefined();
    expect(errors.tablets).toBeDefined();
    expect(errors.occurredAt).toMatch(/future/i);
  });
});
