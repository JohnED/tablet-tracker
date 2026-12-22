import { describe, expect, it } from 'vitest';
import {
  describeExerciseStatus,
  endExercise,
  getExerciseStatusOnDate,
  getInactivePeriodOnDate,
  pauseExercise,
  restartExercise,
  validateResumeDate,
} from './exerciseLifecycle';
import type { Exercise } from './exerciseTypes';

const baseExercise: Exercise = {
  id: 'ex-1',
  name: 'Bridges',
  targetPerDay: 1,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  startDate: '2026-12-01',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

describe('exerciseLifecycle', () => {
  it('validates resume dates must be strictly after reference date', () => {
    expect(validateResumeDate(undefined, '2026-12-22')).toBeUndefined();
    expect(validateResumeDate('', '2026-12-22')).toBeUndefined();
    expect(validateResumeDate('2026-12-23', '2026-12-22')).toBeUndefined();
    expect(validateResumeDate('2026-12-22', '2026-12-22')).toBeDefined();
    expect(validateResumeDate('2026-12-21', '2026-12-22')).toBeDefined();
    expect(validateResumeDate('invalid', '2026-12-22')).toBeDefined();
  });

  it('pauses with a future resume date and resumes automatically on that date', () => {
    const result = pauseExercise(baseExercise, '2026-12-22', '2026-12-26', '2026-12-22T09:00:00.000Z');
    expect(result.error).toBeUndefined();
    const paused = result.exercise!;

    expect(getExerciseStatusOnDate(paused, '2026-12-21')).toBe('active');
    expect(getExerciseStatusOnDate(paused, '2026-12-22')).toBe('paused');
    expect(getExerciseStatusOnDate(paused, '2026-12-25')).toBe('paused');
    expect(getExerciseStatusOnDate(paused, '2026-12-26')).toBe('active');
    expect(describeExerciseStatus(paused, '2026-12-22')).toBe('Paused until 2026-12-26');
  });

  it('rejects pause when resume date is today or earlier', () => {
    expect(pauseExercise(baseExercise, '2026-12-22', '2026-12-22').error).toBeDefined();
    expect(pauseExercise(baseExercise, '2026-12-22', '2026-12-20').error).toBeDefined();
  });

  it('supports indefinite pause, ending, and restarting while preserving past inactive windows', () => {
    const paused = pauseExercise(baseExercise, '2026-12-10').exercise!;
    expect(getExerciseStatusOnDate(paused, '2026-12-30')).toBe('paused');
    expect(describeExerciseStatus(paused, '2026-12-12')).toBe('Paused');

    const resumed = restartExercise(paused, '2026-12-15');
    expect(getExerciseStatusOnDate(resumed, '2026-12-12')).toBe('paused');
    expect(getExerciseStatusOnDate(resumed, '2026-12-15')).toBe('active');

    const ended = endExercise(resumed, '2026-12-20');
    expect(getExerciseStatusOnDate(ended, '2026-12-19')).toBe('active');
    expect(getExerciseStatusOnDate(ended, '2026-12-20')).toBe('ended');
    expect(getInactivePeriodOnDate(ended, '2026-12-25')?.kind).toBe('ended');
    expect(describeExerciseStatus(ended, '2026-12-22')).toBe('Ended 2026-12-20');

    const restarted = restartExercise(ended, '2026-12-22');
    expect(getExerciseStatusOnDate(restarted, '2026-12-21')).toBe('ended');
    expect(getExerciseStatusOnDate(restarted, '2026-12-22')).toBe('active');
  });
});
