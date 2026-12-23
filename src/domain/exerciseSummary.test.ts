import { describe, expect, it } from 'vitest';
import { pauseExercise } from './exerciseLifecycle';
import {
  ALL_EXERCISES_FILTER,
  dailyExerciseStats,
  dailyExerciseSummary,
  describeExerciseTrendDay,
  findLogForSlot,
  getExerciseFilterOptions,
  getExerciseTrendDays,
  logsForDate,
  resolveTrendEndDate,
} from './exerciseSummary';
import type { Exercise, ExerciseLog } from './exerciseTypes';

const ex1: Exercise = {
  id: 'ex-1',
  name: 'Knee Bends',
  targetPerDay: 2,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  startDate: '2026-12-20',
  createdAt: '2026-12-20T08:00:00.000Z',
  updatedAt: '2026-12-20T08:00:00.000Z',
};

const ex2: Exercise = {
  id: 'ex-2',
  name: 'Hip Raises',
  targetPerDay: 1,
  weekdays: [1], // Monday (2026-12-21)
  startDate: '2026-12-20',
  createdAt: '2026-12-20T08:00:00.000Z',
  updatedAt: '2026-12-20T08:00:00.000Z',
};

function makeLog(
  id: string,
  exerciseId: string,
  exerciseName: string,
  date: string,
  slotIndex: number,
  completedAt = `${date}T09:00:00.000Z`,
): ExerciseLog {
  return {
    id,
    exerciseId,
    date,
    slotIndex,
    completedAt,
    exerciseName,
    createdAt: completedAt,
    updatedAt: completedAt,
  };
}

const logs: ExerciseLog[] = [
  makeLog('l2', 'ex-1', 'Knee Bends', '2026-12-21', 1, '2026-12-21T16:00:00.000Z'),
  makeLog('l1', 'ex-1', 'Knee Bends', '2026-12-21', 0, '2026-12-21T08:30:00.000Z'),
];

describe('exerciseSummary', () => {
  it('returns logs sorted chronologically and finds logs by slot', () => {
    const dayLogs = logsForDate(logs, '2026-12-21');
    expect(dayLogs.map((log) => log.id)).toEqual(['l1', 'l2']);
    expect(findLogForSlot(logs, 'ex-1', '2026-12-21', 1)?.id).toBe('l2');
    expect(findLogForSlot(logs, 'ex-2', '2026-12-21', 0)).toBeUndefined();
  });

  it('computes daily summaries and 30-day stats ending on selectedDate', () => {
    expect(dailyExerciseSummary([ex1, ex2], logs, {}, '2026-12-21')).toEqual({
      dateKey: '2026-12-21',
      completed: 2,
      target: 3,
      scheduledCount: 2,
      completedExercises: 1,
    });

    const stats = dailyExerciseStats([ex1, ex2], logs, {}, '2026-12-22', 30);
    expect(stats).toHaveLength(30);
    expect(stats[29].dateKey).toBe('2026-12-22');
    expect(stats[28]).toEqual({
      dateKey: '2026-12-21',
      completed: 2,
      target: 3,
      scheduledCount: 2,
      completedExercises: 1,
      percent: 67,
    });
    expect(stats[0].percent).toBeNull();
  });

  it('anchors the trend window to today and shifts only for dates older than 29 days', () => {
    expect(resolveTrendEndDate('2026-12-22', '2026-12-22', 30)).toBe('2026-12-22');
    expect(resolveTrendEndDate('2026-12-12', '2026-12-22', 30)).toBe('2026-12-22');
    expect(resolveTrendEndDate('2026-11-23', '2026-12-22', 30)).toBe('2026-12-22');
    expect(resolveTrendEndDate('2026-11-22', '2026-12-22', 30)).toBe('2026-11-22');
  });

  it('builds dynamic filter options including paused/ended definitions and log-only entries', () => {
    const paused = pauseExercise(ex2, '2026-12-22').exercise!;
    const extraLogs = [
      ...logs,
      makeLog('orphan-1', 'ex-old', 'Ankle Circles', '2026-12-19', 0),
    ];

    expect(getExerciseFilterOptions([ex1, paused], extraLogs)).toEqual([
      { value: ALL_EXERCISES_FILTER, label: 'All exercises' },
      { value: 'ex-1', label: 'Knee Bends' },
      { value: 'ex-2', label: 'Hip Raises' },
      { value: 'ex-old', label: 'Ankle Circles' },
    ]);
  });

  it('classifies completion levels across <50%, 50-90%, >90%, empty, and unscheduled logs', () => {
    const tenSlot: Exercise = {
      id: 'ex-10',
      name: 'Mobility Set',
      targetPerDay: 10,
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      startDate: '2026-12-15',
      createdAt: '2026-12-15T08:00:00.000Z',
      updatedAt: '2026-12-15T08:00:00.000Z',
    };
    const levelLogs: ExerciseLog[] = [
      // 33% on 2026-12-18 (3-slot target via another exercise not used here -> use 3 slots below)
      // 90% on 2026-12-19 (9/10) -> mid (amber)
      ...Array.from({ length: 9 }, (_, i) =>
        makeLog(`m-${i}`, 'ex-10', 'Mobility Set', '2026-12-19', i),
      ),
      // 100% on 2026-12-20 (10/10) -> high (green)
      ...Array.from({ length: 10 }, (_, i) =>
        makeLog(`h-${i}`, 'ex-10', 'Mobility Set', '2026-12-20', i),
      ),
      // Retrospective log for 2026-12-17 logged on 2026-12-22 (1/10 = 10% -> low)
      makeLog('r-1', 'ex-10', 'Mobility Set', '2026-12-17', 0, '2026-12-22T15:00:00.000Z'),
    ];

    const threeSlot: Exercise = {
      id: 'ex-3',
      name: 'Stretch',
      targetPerDay: 3,
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      startDate: '2026-12-15',
      createdAt: '2026-12-15T08:00:00.000Z',
      updatedAt: '2026-12-15T08:00:00.000Z',
    };
    const threeLogs = [
      makeLog('t-1', 'ex-3', 'Stretch', '2026-12-18', 0),
      makeLog('t-2', 'ex-3', 'Stretch', '2026-12-19', 0),
      makeLog('t-3', 'ex-3', 'Stretch', '2026-12-19', 1),
    ];

    const tenDays = getExerciseTrendDays([tenSlot], levelLogs, {}, '2026-12-22', 'ex-10', 30);
    const byDateTen = new Map(tenDays.map((d) => [d.dateKey, d]));

    // 2026-12-22 is scheduled (target 10) with 0 logs -> empty dash, retrospective log attributed to 2026-12-17
    expect(byDateTen.get('2026-12-22')).toMatchObject({
      sessionCount: 0,
      target: 10,
      percent: null,
      level: 'empty',
    });
    expect(byDateTen.get('2026-12-17')).toMatchObject({
      sessionCount: 1,
      completed: 1,
      target: 10,
      percent: 10,
      level: 'low',
    });
    expect(byDateTen.get('2026-12-19')).toMatchObject({
      sessionCount: 9,
      completed: 9,
      target: 10,
      percent: 90,
      level: 'mid',
    });
    expect(byDateTen.get('2026-12-20')).toMatchObject({
      sessionCount: 10,
      completed: 10,
      target: 10,
      percent: 100,
      level: 'high',
    });

    const threeDays = getExerciseTrendDays([threeSlot], threeLogs, {}, '2026-12-22', 'ex-3', 30);
    const byDateThree = new Map(threeDays.map((d) => [d.dateKey, d]));
    expect(byDateThree.get('2026-12-18')).toMatchObject({ percent: 33, level: 'low' });
    expect(byDateThree.get('2026-12-19')).toMatchObject({ percent: 67, level: 'mid' });

    // Unscheduled bonus/log-only day falls back to 100% high
    const unscheduledDays = getExerciseTrendDays(
      [ex2],
      [makeLog('u-1', 'ex-2', 'Hip Raises', '2026-12-22', 0)],
      {},
      '2026-12-22',
      'ex-2',
      30,
    );
    expect(unscheduledDays[29]).toMatchObject({
      target: 0,
      sessionCount: 1,
      percent: 100,
      level: 'high',
    });

    // Target-shrink multi-slot edge case: logged slotIndex >= target stays non-empty (low)
    const shrunkDays = getExerciseTrendDays(
      [{ ...ex2, targetPerDay: 1 }],
      [makeLog('s-1', 'ex-2', 'Hip Raises', '2026-12-21', 2)],
      {},
      '2026-12-22',
      'ex-2',
      30,
    );
    expect(shrunkDays[28]).toMatchObject({
      target: 1,
      completed: 0,
      sessionCount: 1,
      percent: 0,
      level: 'low',
    });

    // All-exercises aggregate vs single exercise filter
    const allDays = getExerciseTrendDays([ex1, ex2], logs, {}, '2026-12-22', ALL_EXERCISES_FILTER, 30);
    expect(allDays[28]).toMatchObject({
      completed: 2,
      target: 3,
      sessionCount: 2,
      percent: 67,
      level: 'mid',
    });
    const ex1Days = getExerciseTrendDays([ex1, ex2], logs, {}, '2026-12-22', 'ex-1', 30);
    expect(ex1Days[28]).toMatchObject({
      completed: 2,
      target: 2,
      sessionCount: 2,
      percent: 100,
      level: 'high',
    });
  });

  it('formats zero-entry and populated readouts cleanly', () => {
    expect(
      describeExerciseTrendDay({
        dateKey: '2026-12-22',
        completed: 0,
        target: 0,
        sessionCount: 0,
        scheduledCount: 0,
        percent: null,
        level: 'empty',
      }),
    ).toBe('22/12/2026: No exercise entries');

    expect(
      describeExerciseTrendDay({
        dateKey: '2026-12-22',
        completed: 0,
        target: 3,
        sessionCount: 0,
        scheduledCount: 2,
        percent: null,
        level: 'empty',
      }),
    ).toBe('22/12/2026: 0/3 slots · 0 sessions');

    expect(
      describeExerciseTrendDay({
        dateKey: '2026-12-21',
        completed: 2,
        target: 3,
        sessionCount: 2,
        scheduledCount: 2,
        percent: 67,
        level: 'mid',
      }),
    ).toBe('21/12/2026: 2/3 slots (67%) · 2 sessions');

    expect(
      describeExerciseTrendDay({
        dateKey: '2026-12-22',
        completed: 1,
        target: 0,
        sessionCount: 1,
        scheduledCount: 0,
        percent: 100,
        level: 'high',
      }),
    ).toBe('22/12/2026: 1 session');
  });
});
