import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultExerciseMeta } from '../domain/exerciseTypes';
import { createMemoryStorage } from '../test/memoryStorage';
import { exerciseLogRepository, isExerciseLog } from './exerciseLogRepository';
import { exerciseMetaStore, isExerciseMeta } from './exerciseMetaStore';
import { exerciseRepository, isExercise } from './exerciseRepository';

describe('exercise storage validators and repositories', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('accepts valid exercises and rejects corrupt ones including duplicate weekdays', () => {
    const saved = exerciseRepository.add({
      name: 'Knee Bends',
      targetPerDay: 2,
      weekdays: [1, 3, 5],
      startDate: '2026-12-01',
      category: 'Rehab / Physio',
      sets: 3,
      repetitions: 12,
      durationSeconds: 45,
      durationUnit: 'seconds',
      restSeconds: 0,
      resistance: 'Green band',
      inactivePeriods: [{ kind: 'paused', startDate: '2026-12-10', endDate: '2026-12-14' }],
      targetHistory: [{ effectiveFrom: '2026-12-01', targetPerDay: 1 }],
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });

    expect(isExercise(saved)).toBe(true);
    expect(isExercise({ ...saved, weekdays: [] })).toBe(false);
    expect(isExercise({ ...saved, weekdays: [1, 1, 3] })).toBe(false);
    expect(isExercise({ ...saved, createdAt: 'not-iso' })).toBe(false);
    expect(isExercise({ ...saved, restSeconds: -1 })).toBe(false);
    expect(isExercise({ ...saved, durationUnit: 'hours' })).toBe(false);

    localStorage.setItem(
      'ptt.exercises.v1',
      JSON.stringify([saved, { id: 'bad', name: 'Broken' }]),
    );
    expect(exerciseRepository.list()).toEqual([saved]);
  });

  it('accepts valid exercise logs and rejects corrupt ones', () => {
    const saved = exerciseLogRepository.add({
      exerciseId: 'ex-1',
      date: '2026-12-22',
      slotIndex: 0,
      completedAt: '2026-12-22T09:00:00.000Z',
      setsCompleted: 3,
      repetitions: 10,
      durationSeconds: 40,
      durationUnit: 'seconds',
      restSeconds: 60,
      resistance: 'Yellow band',
      notes: 'Mild tightness',
      exerciseName: 'Knee Bends',
      targetSets: 3,
      targetRepetitions: 12,
      targetDurationSeconds: 45,
      targetDurationUnit: 'seconds',
      targetRestSeconds: 60,
      targetResistance: 'Green band',
      createdAt: '2026-12-22T09:00:00.000Z',
      updatedAt: '2026-12-22T09:00:00.000Z',
    });

    expect(isExerciseLog(saved)).toBe(true);
    expect(isExerciseLog({ ...saved, date: '2026-15-99' })).toBe(false);
    expect(isExerciseLog({ ...saved, slotIndex: -1 })).toBe(false);
    expect(isExerciseLog({ ...saved, completedAt: 'bad-date' })).toBe(false);
    expect(exerciseLogRepository.list()).toEqual([saved]);
  });

  it('validates exerciseMeta including override key format and falls back on corrupt JSON', () => {
    const defaults = createDefaultExerciseMeta();
    expect(exerciseMetaStore.read()).toEqual(defaults);

    const custom = {
      categories: [...defaults.categories, 'Balance'],
      overrides: {
        'ex-1:2026-12-22': {
          kind: 'add' as const,
          isBonus: true,
          createdAt: '2026-12-22T08:00:00.000Z',
        },
      },
      groupByCategory: true,
      updatedAt: '2026-12-22T08:00:00.000Z',
    };
    expect(isExerciseMeta(custom)).toBe(true);
    expect(
      isExerciseMeta({
        ...custom,
        updatedAt: 'not-iso',
      }),
    ).toBe(false);
    expect(
      isExerciseMeta({
        ...custom,
        overrides: {
          'ex-1:2026-12-22': { kind: 'add' as const, createdAt: 'bad-date' },
        },
      }),
    ).toBe(false);
    expect(
      isExerciseMeta({
        ...custom,
        overrides: { 'bad-override-key': { kind: 'add' as const } },
      }),
    ).toBe(false);

    exerciseMetaStore.write(custom);
    expect(exerciseMetaStore.read()).toEqual(custom);

    localStorage.setItem('ptt.exerciseMeta.v1', JSON.stringify({ categories: [123], overrides: {} }));
    expect(exerciseMetaStore.read()).toEqual(defaults);
  });
});
