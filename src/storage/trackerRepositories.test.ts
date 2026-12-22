import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/memoryStorage';
import { backupStateStore } from './backupStateRepository';
import { isMedication, medicationRepository } from './medicationRepository';
import { isPainCheckIn, painCheckInRepository } from './painCheckInRepository';
import { painEntryRepository } from './painEntryRepository';
import { resetStorageIssues } from './storageDiagnostics';
import { isTabletDoseLog, tabletDoseLogRepository } from './tabletDoseLogRepository';
import { tabletIntakeRepository } from './tabletIntakeRepository';

describe('tracker repositories and validators', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
    resetStorageIssues();
  });

  it('validates medication records including maxTabletsPerPeriod >= tabletsPerDose', () => {
    const valid = medicationRepository.add({
      name: 'Ibuprofen',
      dosage: '200 mg',
      schedule: 'Every 6 hours',
      tabletsPerDose: 2,
      maxTabletsPerPeriod: 8,
      periodHours: 24,
      createdAt: '2026-12-22T08:00:00.000Z',
      updatedAt: '2026-12-22T08:00:00.000Z',
    });

    expect(isMedication(valid)).toBe(true);
    expect(isMedication({ ...valid, maxTabletsPerPeriod: 1 })).toBe(false);
    expect(isMedication({ ...valid, createdAt: '12/22/2026' })).toBe(false);
    expect(medicationRepository.list()).toEqual([valid]);
  });

  it('validates pain check-ins including endedAt >= startedAt and optional updatedAt', () => {
    const valid = painCheckInRepository.add({
      startedAt: '2026-12-22T08:00:00.000Z',
      endedAt: '2026-12-22T10:00:00.000Z',
      painLevel: 4,
      startNote: 'Knee sore',
      endNote: 'Better',
      createdAt: '2026-12-22T08:00:00.000Z',
      updatedAt: '2026-12-22T10:05:00.000Z',
    });

    expect(isPainCheckIn(valid)).toBe(true);
    expect(isPainCheckIn({ ...valid, endedAt: '2026-12-22T07:00:00.000Z' })).toBe(false);
    expect(isPainCheckIn({ ...valid, painLevel: 0 })).toBe(false);
    expect(isPainCheckIn({ ...valid, updatedAt: 'bad-date' })).toBe(false);
  });

  it('validates tablet dose logs, legacy repositories, and backupStateStore', () => {
    const dose = tabletDoseLogRepository.add({
      medicationId: 'med-1',
      medicationName: 'Ibuprofen',
      dosage: '200 mg',
      tablets: 1,
      occurredAt: '2026-12-22T09:00:00.000Z',
      createdAt: '2026-12-22T09:00:00.000Z',
      updatedAt: '2026-12-22T09:10:00.000Z',
    });
    expect(isTabletDoseLog(dose)).toBe(true);
    expect(isTabletDoseLog({ ...dose, tablets: 0 })).toBe(false);
    expect(isTabletDoseLog({ ...dose, occurredAt: '2026-12-22' })).toBe(false);

    const legacyPain = painEntryRepository.add({
      occurredAt: '2026-12-01T09:00:00.000Z',
      painLevel: 0,
    });
    expect(painEntryRepository.list()).toEqual([legacyPain]);

    const legacyTablet = tabletIntakeRepository.add({
      occurredAt: '2026-12-01T09:00:00.000Z',
      medicationName: 'Old',
      dose: '1 tab',
    });
    expect(tabletIntakeRepository.list()).toEqual([legacyTablet]);

    expect(backupStateStore.read()).toEqual({});
    expect(backupStateStore.write({ lastBackupAt: '2026-12-22T12:00:00.000Z' })).toBe(true);
    expect(backupStateStore.read()).toEqual({ lastBackupAt: '2026-12-22T12:00:00.000Z' });
  });
});
