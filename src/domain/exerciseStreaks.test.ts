import { describe, expect, it } from 'vitest';
import { pauseExercise } from './exerciseLifecycle';
import { skipOccurrence } from './exerciseSchedule';
import { calculateExerciseStreak } from './exerciseStreaks';
import type { Exercise, ExerciseLog } from './exerciseTypes';

function makeLog(exerciseId: string, date: string, slotIndex = 0): ExerciseLog {
  return {
    id: `${exerciseId}-${date}-${slotIndex}`,
    exerciseId,
    date,
    slotIndex,
    completedAt: `${date}T09:00:00.000Z`,
    exerciseName: 'Exercise',
    createdAt: `${date}T09:00:00.000Z`,
    updatedAt: `${date}T09:00:00.000Z`,
  };
}

// Mon 2026-12-14, Wed 2026-12-16, Fri 2026-12-18, Mon 2026-12-21, Wed 2026-12-23
const mwfExercise: Exercise = {
  id: 'ex-1',
  name: 'Band Pulls',
  targetPerDay: 1,
  weekdays: [1, 3, 5],
  startDate: '2026-12-14',
  createdAt: '2026-12-14T08:00:00.000Z',
  updatedAt: '2026-12-14T08:00:00.000Z',
};

describe('calculateExerciseStreak', () => {
  it('increments streak across consecutive scheduled days ignoring off-schedule and paused days', () => {
    const paused = pauseExercise(mwfExercise, '2026-12-18', '2026-12-20').exercise!;
    const logs = [
      makeLog('ex-1', '2026-12-14'),
      makeLog('ex-1', '2026-12-16'),
      makeLog('ex-1', '2026-12-21'),
    ];
    expect(calculateExerciseStreak(paused, logs, {}, '2026-12-21')).toBe(3);
  });

  it('keeps today in-progress streak intact when today is not yet complete', () => {
    const logs = [makeLog('ex-1', '2026-12-16'), makeLog('ex-1', '2026-12-18')];
    expect(calculateExerciseStreak(mwfExercise, logs, {}, '2026-12-21')).toBe(2);
  });

  it('resets streak on a missed past scheduled day or an explicit user skip', () => {
    const missedLogs = [makeLog('ex-1', '2026-12-14'), makeLog('ex-1', '2026-12-18')];
    expect(calculateExerciseStreak(mwfExercise, missedLogs, {}, '2026-12-18')).toBe(1);

    const skipped = skipOccurrence(mwfExercise, '2026-12-16', {}).overrides!;
    expect(calculateExerciseStreak(mwfExercise, missedLogs, skipped, '2026-12-18')).toBe(1);

    const skippedToday = skipOccurrence(mwfExercise, '2026-12-18', {}).overrides!;
    const beforeSkipLogs = [makeLog('ex-1', '2026-12-14'), makeLog('ex-1', '2026-12-16')];
    expect(calculateExerciseStreak(mwfExercise, beforeSkipLogs, skippedToday, '2026-12-18')).toBe(0);
  });

  it('requires full daily target on multi-slot exercises and ignores out-of-range slot indices', () => {
    const twiceDaily: Exercise = { ...mwfExercise, targetPerDay: 2 };
    const partial = [makeLog('ex-1', '2026-12-14', 0)];
    expect(calculateExerciseStreak(twiceDaily, partial, {}, '2026-12-14')).toBe(0);

    const outOfRange = [makeLog('ex-1', '2026-12-14', 0), makeLog('ex-1', '2026-12-14', 2)];
    expect(calculateExerciseStreak(twiceDaily, outOfRange, {}, '2026-12-14')).toBe(0);

    const full = [makeLog('ex-1', '2026-12-14', 0), makeLog('ex-1', '2026-12-14', 1)];
    expect(calculateExerciseStreak(twiceDaily, full, {}, '2026-12-14')).toBe(1);
  });
});
