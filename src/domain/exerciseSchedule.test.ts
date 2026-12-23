import { describe, expect, it } from 'vitest';
import { pauseExercise } from './exerciseLifecycle';
import {
  addBonusOccurrence,
  getExerciseTargetOnDate,
  getScheduleReason,
  isExerciseScheduledOnDate,
  pruneOverridesForExercise,
  removeAddedOccurrence,
  reorderExercise,
  rescheduleOccurrence,
  skipOccurrence,
  unskipOccurrence,
  upsertTargetHistory,
} from './exerciseSchedule';
import type { DateOverride, Exercise } from './exerciseTypes';

// 2026-12-21 is Monday (1), 2026-12-22 is Tuesday (2), 2026-12-23 is Wednesday (3), 2026-12-24 is Thursday (4)
const mwfExercise: Exercise = {
  id: 'ex-mwf',
  name: 'Knee Bends',
  targetPerDay: 1,
  weekdays: [1, 3, 5],
  startDate: '2026-12-01',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const dailyExercise: Exercise = {
  id: 'ex-daily',
  name: 'Stretching',
  targetPerDay: 2,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  startDate: '2026-12-01',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

describe('exerciseSchedule', () => {
  it('preserves historical targets when targetPerDay changes', () => {
    const history = upsertTargetHistory(undefined, 1, 2, '2026-12-22', '2026-12-01');
    const updated: Exercise = { ...mwfExercise, targetPerDay: 2, targetHistory: history };

    expect(getExerciseTargetOnDate(updated, '2026-12-21')).toBe(1);
    expect(getExerciseTargetOnDate(updated, '2026-12-22')).toBe(2);
    expect(getExerciseTargetOnDate(updated, '2026-12-30')).toBe(2);

    const history2 = upsertTargetHistory(history, 2, 3, '2026-12-22', '2026-12-01');
    const updated2: Exercise = { ...updated, targetPerDay: 3, targetHistory: history2 };
    expect(getExerciseTargetOnDate(updated2, '2026-12-21')).toBe(1);
    expect(getExerciseTargetOnDate(updated2, '2026-12-22')).toBe(3);
    // Date before earliest history entry returns earliest target (1), not current (3).
    expect(getExerciseTargetOnDate(updated2, '2026-11-25')).toBe(1);
  });

  it('moves a specific-weekday occurrence to a future unscheduled date', () => {
    const nowIso = '2026-12-21T10:00:00.000Z';
    const result = rescheduleOccurrence(mwfExercise, '2026-12-21', '2026-12-24', {}, nowIso);
    expect(result.error).toBeUndefined();
    const overrides = result.overrides!;
    expect(overrides['ex-mwf:2026-12-21']?.createdAt).toBe(nowIso);
    expect(overrides['ex-mwf:2026-12-24']?.createdAt).toBe(nowIso);

    expect(getScheduleReason(mwfExercise, '2026-12-21', overrides)).toBe('moved-out');
    expect(isExerciseScheduledOnDate(mwfExercise, '2026-12-21', overrides)).toBe(false);
    expect(getScheduleReason(mwfExercise, '2026-12-24', overrides)).toBe('moved-in');
    expect(isExerciseScheduledOnDate(mwfExercise, '2026-12-24', overrides)).toBe(true);

    // Chained move from Thursday to Tuesday (2026-12-22) keeps original source Monday.
    const chained = rescheduleOccurrence(mwfExercise, '2026-12-24', '2026-12-22', overrides);
    expect(chained.error).toBeUndefined();
    expect(chained.overrides?.['ex-mwf:2026-12-21']?.targetDate).toBe('2026-12-22');
    expect(chained.overrides?.['ex-mwf:2026-12-22']?.sourceDate).toBe('2026-12-21');
    expect(chained.overrides?.['ex-mwf:2026-12-24']).toBeUndefined();

    // Moving back onto original source date cleanly restores the schedule.
    const restored = rescheduleOccurrence(
      mwfExercise,
      '2026-12-22',
      '2026-12-21',
      chained.overrides!,
    );
    expect(restored.error).toBeUndefined();
    expect(restored.overrides).toEqual({});

    // Moving before startDate is rejected.
    const beforeStart = rescheduleOccurrence(mwfExercise, '2026-12-21', '2026-11-30', {});
    expect(beforeStart.error).toBe('Cannot move before the exercise start date (01/12/2026).');
  });

  it('rejects moving onto an already scheduled or inactive date', () => {
    const conflict = rescheduleOccurrence(mwfExercise, '2026-12-21', '2026-12-23', {});
    expect(conflict.error).toBe('Already scheduled on 23/12/2026.');

    const paused = pauseExercise(mwfExercise, '2026-12-22', '2026-12-26').exercise!;
    const inactive = rescheduleOccurrence(paused, '2026-12-21', '2026-12-24', {});
    expect(inactive.error).toBe('This exercise is inactive on 24/12/2026.');
  });

  it('skips and restores an everyday exercise', () => {
    const skipped = skipOccurrence(dailyExercise, '2026-12-22', {}, '2026-12-22T07:00:00.000Z');
    expect(skipped.error).toBeUndefined();
    expect(skipped.overrides?.['ex-daily:2026-12-22']?.createdAt).toBe('2026-12-22T07:00:00.000Z');
    expect(getScheduleReason(dailyExercise, '2026-12-22', skipped.overrides!)).toBe('skipped');
    expect(isExerciseScheduledOnDate(dailyExercise, '2026-12-22', skipped.overrides!)).toBe(false);

    const restored = unskipOccurrence(dailyExercise, '2026-12-22', skipped.overrides!);
    expect(getScheduleReason(dailyExercise, '2026-12-22', restored)).toBe('scheduled');
  });

  it('adds and removes a bonus occurrence on an off-schedule day', () => {
    const added = addBonusOccurrence(mwfExercise, '2026-12-22', {}, '2026-12-22T08:00:00.000Z');
    expect(added.error).toBeUndefined();
    expect(added.overrides?.['ex-mwf:2026-12-22']?.createdAt).toBe('2026-12-22T08:00:00.000Z');
    expect(getScheduleReason(mwfExercise, '2026-12-22', added.overrides!)).toBe('bonus');
    expect(isExerciseScheduledOnDate(mwfExercise, '2026-12-22', added.overrides!)).toBe(true);

    const duplicate = addBonusOccurrence(mwfExercise, '2026-12-22', added.overrides!);
    expect(duplicate.error).toBeDefined();

    const removed = removeAddedOccurrence(mwfExercise, '2026-12-22', added.overrides!);
    expect(getScheduleReason(mwfExercise, '2026-12-22', removed)).toBe('off-schedule');
  });

  it('reorders exercises and prunes overrides by exercise id', () => {
    const c: Exercise = { ...mwfExercise, id: 'ex-c', name: 'C' };
    expect(reorderExercise([mwfExercise, dailyExercise, c], 'ex-c', 'ex-mwf').map((e) => e.id)).toEqual([
      'ex-c',
      'ex-mwf',
      'ex-daily',
    ]);
    expect(reorderExercise([mwfExercise, dailyExercise, c], 'ex-mwf', 'ex-daily').map((e) => e.id)).toEqual([
      'ex-daily',
      'ex-mwf',
      'ex-c',
    ]);

    const overrides: Record<string, DateOverride> = {
      'ex-mwf:2026-12-22': { kind: 'add', isBonus: true },
      'ex-daily:2026-12-22': { kind: 'skip', isUserSkip: true },
    };
    expect(pruneOverridesForExercise(overrides, 'ex-mwf')).toEqual({
      'ex-daily:2026-12-22': { kind: 'skip', isUserSkip: true },
    });
  });
});
