import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exerciseLogRepository } from '../../storage/exerciseLogRepository';
import { exerciseMetaStore } from '../../storage/exerciseMetaStore';
import { exerciseRepository } from '../../storage/exerciseRepository';
import { medicationRepository } from '../../storage/medicationRepository';
import { painCheckInRepository } from '../../storage/painCheckInRepository';
import { resetStorageIssues } from '../../storage/storageDiagnostics';
import { tabletDoseLogRepository } from '../../storage/tabletDoseLogRepository';
import { createMemoryStorage } from '../../test/memoryStorage';
import {
  BACKUP_SCHEMA_VERSION,
  buildBackupPayload,
  needsCatchUp,
  nextNoon,
  parseBackupJson,
  restoreBackupData,
} from './backupService';

describe('backupService', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
    resetStorageIssues();
  });

  it('builds a complete schemaVersion 4 payload across every repository with timeZone', () => {
    const med = medicationRepository.add({
      name: 'Ibuprofen',
      dosage: '200 mg',
      schedule: 'Every 6 hours',
      tabletsPerDose: 2,
      maxTabletsPerPeriod: 8,
      periodHours: 24,
      createdAt: '2026-12-20T08:00:00.000Z',
      updatedAt: '2026-12-20T08:00:00.000Z',
    });
    const dose = tabletDoseLogRepository.add({
      medicationId: med.id,
      medicationName: med.name,
      dosage: med.dosage,
      tablets: 2,
      occurredAt: '2026-12-22T08:30:00.000Z',
      createdAt: '2026-12-22T08:30:00.000Z',
    });
    const pain = painCheckInRepository.add({
      startedAt: '2026-12-22T08:00:00.000Z',
      painLevel: 4,
      startNote: 'Stiff knee',
      createdAt: '2026-12-22T08:00:00.000Z',
    });
    const exercise = exerciseRepository.add({
      name: 'Wall Sit',
      targetPerDay: 1,
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      startDate: '2026-12-01',
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });
    const log = exerciseLogRepository.add({
      exerciseId: exercise.id,
      date: '2026-12-22',
      slotIndex: 0,
      completedAt: '2026-12-22T09:00:00.000Z',
      exerciseName: exercise.name,
      createdAt: '2026-12-22T09:00:00.000Z',
      updatedAt: '2026-12-22T09:00:00.000Z',
    });
    exerciseMetaStore.write({
      categories: ['Rehab / Physio', 'Balance'],
      overrides: { [`${exercise.id}:2026-12-23`]: { kind: 'skip', isUserSkip: true } },
      groupByCategory: true,
    });

    const payload = buildBackupPayload('2026-12-22T12:00:00.000Z', undefined, undefined, 'Europe/London');
    expect(BACKUP_SCHEMA_VERSION).toBe(4);
    expect(payload.schemaVersion).toBe(4);
    expect(payload.timeZone).toBe('Europe/London');
    expect(payload.exportedAt).toBe('2026-12-22T12:00:00.000Z');
    expect(payload.lastBackupAt).toBeNull();
    expect(payload.medications).toEqual([med]);
    expect(payload.tabletDoseLogs).toEqual([dose]);
    expect(payload.painCheckIns).toEqual([pain]);
    expect(payload.exercises).toEqual([exercise]);
    expect(payload.exerciseLogs).toEqual([log]);
    expect(payload.exerciseMeta.groupByCategory).toBe(true);
  });

  it('validates and restores backups in merge and replace modes including v2 compatibility', () => {
    const existingMed = medicationRepository.add({
      name: 'Existing',
      dosage: '100 mg',
      schedule: 'Daily',
      tabletsPerDose: 1,
      maxTabletsPerPeriod: 2,
      periodHours: 24,
      createdAt: '2026-12-20T08:00:00.000Z',
      updatedAt: '2026-12-20T08:00:00.000Z',
    });

    const v2Json = JSON.stringify({
      schemaVersion: 2,
      exportedAt: '2026-12-21T12:00:00.000Z',
      lastBackupAt: null,
      medications: [
        {
          id: 'med-from-v2',
          name: 'Paracetamol',
          dosage: '500 mg',
          schedule: 'Every 6h',
          tabletsPerDose: 2,
          maxTabletsPerPeriod: 8,
          periodHours: 24,
          createdAt: '2026-12-20T08:00:00.000Z',
          updatedAt: '2026-12-20T08:00:00.000Z',
        },
      ],
      tabletDoseLogs: [],
      painCheckIns: [],
    });

    const parsedV2 = parseBackupJson(v2Json);
    expect(parsedV2.error).toBeUndefined();
    expect(parsedV2.backup?.schemaVersion).toBe(2);

    const mergeRes = restoreBackupData(parsedV2.backup!, 'merge');
    expect(mergeRes.error).toBeUndefined();
    expect(medicationRepository.list().map((m) => m.id)).toEqual([existingMed.id, 'med-from-v2']);

    const replaceRes = restoreBackupData(parsedV2.backup!, 'replace');
    expect(replaceRes.error).toBeUndefined();
    expect(medicationRepository.list().map((m) => m.id)).toEqual(['med-from-v2']);

    const parsedV3 = parseBackupJson(
      JSON.stringify({
        schemaVersion: 3,
        exportedAt: '2026-12-22T12:00:00.000Z',
        lastBackupAt: null,
        medications: [],
        tabletDoseLogs: [],
        painCheckIns: [],
        exercises: [],
        exerciseLogs: [],
        exerciseMeta: { categories: ['Strength'], overrides: {}, groupByCategory: false },
      }),
    );
    expect(parsedV3.error).toBeUndefined();
    expect(parsedV3.backup?.schemaVersion).toBe(3);
    expect(parsedV3.backup?.timeZone).toBeNull();

    const parsedV4 = parseBackupJson(
      JSON.stringify(buildBackupPayload('2026-12-22T12:00:00.000Z', undefined, undefined, 'Europe/London')),
    );
    expect(parsedV4.error).toBeUndefined();
    expect(parsedV4.backup?.schemaVersion).toBe(4);
    expect(parsedV4.backup?.timeZone).toBe('Europe/London');

    expect(parseBackupJson('{bad').error).toMatch(/valid JSON/i);
    expect(parseBackupJson(JSON.stringify({ schemaVersion: 99 })).error).toMatch(/Unsupported/i);
    expect(
      parseBackupJson(
        JSON.stringify({
          schemaVersion: 3,
          exportedAt: '2026-12-22T12:00:00.000Z',
          medications: [{ id: 'bad' }],
          tabletDoseLogs: [],
          painCheckIns: [],
          exercises: [],
          exerciseLogs: [],
          exerciseMeta: { categories: [], overrides: {}, groupByCategory: false },
        }),
      ).error,
    ).toMatch(/Invalid record/i);
  });

  it('computes noon catch-up and nextNoon schedule accurately', () => {
    const morning = new Date(2026, 11, 22, 9, 0, 0);
    const afternoon = new Date(2026, 11, 22, 15, 0, 0);
    const beforeNoonBackup = new Date(2026, 11, 22, 10, 0, 0).toISOString();
    const afterNoonBackup = new Date(2026, 11, 22, 12, 5, 0).toISOString();

    expect(needsCatchUp(morning, undefined)).toBe(false);
    expect(needsCatchUp(afternoon, undefined)).toBe(true);
    expect(needsCatchUp(afternoon, beforeNoonBackup)).toBe(true);
    expect(needsCatchUp(afternoon, 'invalid-iso')).toBe(true);
    expect(needsCatchUp(afternoon, afterNoonBackup)).toBe(false);

    expect(nextNoon(morning).getDate()).toBe(22);
    expect(nextNoon(morning).getHours()).toBe(12);
    expect(nextNoon(afternoon).getDate()).toBe(23);
    expect(nextNoon(afternoon).getHours()).toBe(12);
  });
});
