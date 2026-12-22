import { describe, expect, it } from 'vitest';
import {
  belongsToExercise,
  createLogFromExercise,
  durationInputToSeconds,
  exerciseEntryKey,
  extractDateKeyFromKey,
  extractExerciseIdFromKey,
  formatDuration,
  formatExerciseTargetSummary,
  formatWeekdaysSummary,
  isDateKey,
  isRetrospectiveLog,
  secondsToDurationValue,
  validateExerciseInput,
  validateExerciseLogMetrics,
} from './exerciseTypes';
import type { Exercise } from './exerciseTypes';

const sampleExercise: Exercise = {
  id: 'ex-1',
  name: 'Knee Bends',
  targetPerDay: 2,
  weekdays: [1, 3, 5],
  startDate: '2026-12-01',
  category: 'Rehab / Physio',
  sets: 3,
  repetitions: 12,
  durationSeconds: 45,
  durationUnit: 'seconds',
  restSeconds: 60,
  resistance: 'Green band',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

describe('exerciseTypes helpers', () => {
  it('builds and parses composite override keys safely including colons in IDs', () => {
    const key = exerciseEntryKey('ex:alpha', '2026-12-22');
    expect(key).toBe('ex:alpha:2026-12-22');
    expect(extractExerciseIdFromKey(key)).toBe('ex:alpha');
    expect(extractDateKeyFromKey(key)).toBe('2026-12-22');
    expect(belongsToExercise(key, 'ex:alpha')).toBe(true);
    expect(belongsToExercise(key, 'ex')).toBe(false);
  });

  it('validates YYYY-MM-DD date keys including invalid calendar dates', () => {
    expect(isDateKey('2026-12-22')).toBe(true);
    expect(isDateKey('2026-02-29')).toBe(false);
    expect(isDateKey('2024-02-29')).toBe(true);
    expect(isDateKey('2026-13-01')).toBe(false);
    expect(isDateKey('12/22/2026')).toBe(false);
  });

  it('validates minimal and full exercise inputs', () => {
    expect(
      validateExerciseInput({
        name: 'Wall Sit',
        targetPerDay: 1,
        weekdays: [0, 1, 2, 3, 4, 5, 6],
      }),
    ).toEqual({});

    expect(
      validateExerciseInput({
        name: 'Knee Bends',
        targetPerDay: 2,
        weekdays: [1, 3, 5],
        sets: 3,
        repetitions: 12,
        durationSeconds: 45,
        durationUnit: 'seconds',
        restSeconds: 0,
        resistance: 'Green band',
      }),
    ).toEqual({});
  });

  it('rejects invalid exercise inputs', () => {
    const errors = validateExerciseInput({
      name: '   ',
      targetPerDay: 0,
      weekdays: [],
      sets: 0,
      repetitions: -2,
      durationSeconds: 0,
      restSeconds: -5,
    });

    expect(errors.name).toBeDefined();
    expect(errors.targetPerDay).toBeDefined();
    expect(errors.weekdays).toBeDefined();
    expect(errors.sets).toBeDefined();
    expect(errors.repetitions).toBeDefined();
    expect(errors.duration).toBeDefined();
    expect(errors.restSeconds).toBeDefined();
  });

  it('validates exercise log metrics', () => {
    expect(
      validateExerciseLogMetrics({
        setsCompleted: 3,
        repetitions: 10,
        durationSeconds: 40,
        restSeconds: 0,
        completedAt: '2026-12-21T09:00:00.000Z',
      }),
    ).toEqual({});

    const errors = validateExerciseLogMetrics({
      setsCompleted: 1.5,
      repetitions: 0,
      durationSeconds: -10,
      restSeconds: -1,
      completedAt: 'not-a-date',
    });

    expect(errors.setsCompleted).toBeDefined();
    expect(errors.repetitions).toBeDefined();
    expect(errors.duration).toBeDefined();
    expect(errors.restSeconds).toBeDefined();
    expect(errors.completedAt).toBeDefined();

    const futureErrors = validateExerciseLogMetrics(
      { completedAt: '2026-12-22T15:00:00.000Z' },
      new Date('2026-12-22T12:00:00.000Z'),
    );
    expect(futureErrors.completedAt).toMatch(/future/i);
  });

  it('converts and formats durations and target summaries', () => {
    expect(durationInputToSeconds(2, 'minutes')).toBe(120);
    expect(durationInputToSeconds(45, 'seconds')).toBe(45);
    expect(secondsToDurationValue(90, 'minutes')).toBe(1.5);
    expect(formatDuration(120, 'minutes')).toBe('2 min');
    expect(formatDuration(45, 'seconds')).toBe('45 sec');
    expect(formatExerciseTargetSummary(sampleExercise)).toBe(
      '3 × 12 reps · 45 sec · 60 sec rest · Green band',
    );
    expect(formatExerciseTargetSummary({})).toBe('');
    expect(formatWeekdaysSummary([0, 1, 2, 3, 4, 5, 6])).toBe('Every day');
    expect(formatWeekdaysSummary([5, 1, 3])).toBe('Mon, Wed, Fri');
  });

  it('creates log entries with pre-filled actuals and immutable target snapshots', () => {
    const log = createLogFromExercise(sampleExercise, '2026-12-22', 0, {
      nowIso: '2026-12-22T10:00:00.000Z',
      completedAt: '2026-12-21T18:30:00.000Z',
      repetitions: 10,
      resistance: 'Yellow band',
      notes: 'Mild knee tightness',
    });

    expect(log.exerciseName).toBe('Knee Bends');
    expect(log.setsCompleted).toBe(3);
    expect(log.targetSets).toBe(3);
    expect(log.repetitions).toBe(10);
    expect(log.targetRepetitions).toBe(12);
    expect(log.durationSeconds).toBe(45);
    expect(log.targetDurationSeconds).toBe(45);
    expect(log.resistance).toBe('Yellow band');
    expect(log.targetResistance).toBe('Green band');
    expect(log.notes).toBe('Mild knee tightness');
    expect(isRetrospectiveLog({ id: 'log-1', ...log })).toBe(true);
  });
});
