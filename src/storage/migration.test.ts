import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/memoryStorage';
import { runMigrations } from './migration';
import { painCheckInRepository } from './painCheckInRepository';
import { tabletDoseLogRepository } from './tabletDoseLogRepository';

describe('storage/migration', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('migrates legacy v1 entries once, clamps pain 0 to 1, and preserves v1 keys', () => {
    const painV1 = JSON.stringify([
      { id: 'p-1', occurredAt: '2026-12-10T08:00:00.000Z', painLevel: 0, notes: 'Mild ache' },
      { id: 'p-2', occurredAt: '2026-12-11T09:00:00.000Z', painLevel: 7 },
    ]);
    const tabletsV1 = JSON.stringify([
      {
        id: 't-1',
        occurredAt: '2026-12-10T08:30:00.000Z',
        medicationName: 'Ibuprofen',
        dose: '200 mg',
        notes: 'With food',
      },
    ]);
    localStorage.setItem('ptt.painEntries.v1', painV1);
    localStorage.setItem('ptt.tabletIntakes.v1', tabletsV1);

    runMigrations();
    runMigrations(); // idempotent second call

    const painV2 = painCheckInRepository.list();
    expect(painV2).toHaveLength(2);
    expect(painV2[0]).toMatchObject({
      id: 'p-1',
      painLevel: 1,
      startNote: 'Mild ache',
      legacy: true,
    });
    expect(painV2[1]).toMatchObject({ id: 'p-2', painLevel: 7, legacy: true });

    const tabletsV2 = tabletDoseLogRepository.list();
    expect(tabletsV2).toHaveLength(1);
    expect(tabletsV2[0]).toMatchObject({
      id: 't-1',
      medicationName: 'Ibuprofen',
      dosage: '200 mg',
      tablets: 1,
      notes: 'With food',
      legacy: true,
    });

    expect(localStorage.getItem('ptt.painEntries.v1')).toBe(painV1);
    expect(localStorage.getItem('ptt.tabletIntakes.v1')).toBe(tabletsV1);
    expect(localStorage.getItem('ptt.migration.v2')).toBe('done');
  });

  it('does not overwrite already migrated records with matching IDs', () => {
    localStorage.setItem(
      'ptt.painEntries.v1',
      JSON.stringify([{ id: 'p-1', occurredAt: '2026-12-10T08:00:00.000Z', painLevel: 2 }]),
    );
    painCheckInRepository.replaceAll([
      {
        id: 'p-1',
        startedAt: '2026-12-10T08:00:00.000Z',
        painLevel: 5,
        createdAt: '2026-12-10T08:00:00.000Z',
      },
    ]);

    runMigrations();
    expect(painCheckInRepository.list()[0].painLevel).toBe(5);
  });
});
