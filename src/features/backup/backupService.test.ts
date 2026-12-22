import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exerciseLogRepository } from '../../storage/exerciseLogRepository';
import { exerciseMetaStore } from '../../storage/exerciseMetaStore';
import { exerciseRepository } from '../../storage/exerciseRepository';
import { BACKUP_SCHEMA_VERSION, buildBackupPayload } from './backupService';

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    key(index: number) {
      return [...data.keys()][index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

describe('backupService schema v3', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('includes exercises, exerciseLogs, and exerciseMeta at schemaVersion 3', () => {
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

    const payload = buildBackupPayload('2026-12-22T12:00:00.000Z', undefined);
    expect(BACKUP_SCHEMA_VERSION).toBe(3);
    expect(payload.schemaVersion).toBe(3);
    expect(payload.exportedAt).toBe('2026-12-22T12:00:00.000Z');
    expect(payload.lastBackupAt).toBeNull();
    expect(payload.medications).toEqual([]);
    expect(payload.tabletDoseLogs).toEqual([]);
    expect(payload.painCheckIns).toEqual([]);
    expect(payload.exercises).toEqual([exercise]);
    expect(payload.exerciseLogs).toEqual([log]);
    expect(payload.exerciseMeta.groupByCategory).toBe(true);
    expect(payload.exerciseMeta.categories).toContain('Balance');
  });
});
