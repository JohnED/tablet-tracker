import { toLocalDateKey } from '../utils/dateTime';

export type DateKey = string; // local YYYY-MM-DD
export type DurationUnit = 'seconds' | 'minutes';
export type ExerciseStatus = 'active' | 'paused' | 'ended';

export interface InactivePeriod {
  kind: 'paused' | 'ended';
  startDate: DateKey; // inclusive
  endDate?: DateKey; // exclusive; absent = open-ended
}

export interface TargetChange {
  effectiveFrom: DateKey; // inclusive
  targetPerDay: number;
}

export interface ExerciseMetrics {
  sets?: number;
  repetitions?: number;
  durationSeconds?: number;
  durationUnit?: DurationUnit;
  restSeconds?: number;
  resistance?: string;
}

export interface Exercise extends ExerciseMetrics {
  id: string;
  name: string;
  targetPerDay: number;
  weekdays: number[]; // 0 (Sun) .. 6 (Sat)
  startDate: DateKey; // local YYYY-MM-DD scheduling start
  category?: string;
  note?: string;
  inactivePeriods?: InactivePeriod[];
  targetHistory?: TargetChange[];
  createdAt: string; // ISO instant
  updatedAt: string; // ISO instant
}

export type NewExercise = Omit<Exercise, 'id'>;

export interface ExerciseInput extends ExerciseMetrics {
  name: string;
  targetPerDay: number;
  weekdays: number[];
  startDate?: DateKey;
  category?: string;
  note?: string;
}

export interface ExerciseLog {
  id: string;
  exerciseId: string;
  date: DateKey; // local YYYY-MM-DD slot date
  slotIndex: number; // 0 .. targetForDate - 1
  completedAt: string; // ISO instant
  setsCompleted?: number;
  repetitions?: number;
  durationSeconds?: number;
  durationUnit?: DurationUnit;
  restSeconds?: number;
  resistance?: string;
  notes?: string;
  // Snapshots at log time (mirrors TabletDoseLog pattern)
  exerciseName: string;
  targetSets?: number;
  targetRepetitions?: number;
  targetDurationSeconds?: number;
  targetDurationUnit?: DurationUnit;
  targetRestSeconds?: number;
  targetResistance?: string;
  createdAt: string; // ISO instant
  updatedAt: string; // ISO instant
}

export type NewExerciseLog = Omit<ExerciseLog, 'id'>;

export interface DateOverride {
  kind: 'skip' | 'add';
  sourceDate?: DateKey;
  targetDate?: DateKey;
  isBonus?: boolean;
  isUserSkip?: boolean;
  createdAt?: string; // ISO instant
}

export interface ExerciseMeta {
  categories: string[];
  overrides: Record<string, DateOverride>; // key: `${exerciseId}:${dateKey}`
  groupByCategory: boolean;
  updatedAt?: string; // ISO instant
}

export const DEFAULT_CATEGORIES = [
  'Rehab / Physio',
  'Strength',
  'Mobility',
  'Cardio',
  'Stretching',
] as const;

export const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;
export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export type ExerciseValidationErrors = Partial<
  Record<
    'name' | 'targetPerDay' | 'weekdays' | 'sets' | 'repetitions' | 'duration' | 'restSeconds',
    string
  >
>;

export type ExerciseLogValidationErrors = Partial<
  Record<'setsCompleted' | 'repetitions' | 'duration' | 'restSeconds' | 'completedAt', string>
>;

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== 'string' || !DATE_KEY_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function isDurationUnit(value: unknown): value is DurationUnit {
  return value === 'seconds' || value === 'minutes';
}

export function exerciseEntryKey(exerciseId: string, dateKey: DateKey): string {
  return `${exerciseId}:${dateKey}`;
}

export function extractExerciseIdFromKey(key: string): string {
  const separatorIndex = key.lastIndexOf(':');
  return separatorIndex === -1 ? key : key.slice(0, separatorIndex);
}

export function extractDateKeyFromKey(key: string): DateKey {
  const separatorIndex = key.lastIndexOf(':');
  return separatorIndex === -1 ? '' : key.slice(separatorIndex + 1);
}

export function belongsToExercise(key: string, exerciseId: string): boolean {
  return extractExerciseIdFromKey(key) === exerciseId;
}

export function normalizeWeekdays(weekdays: number[]): number[] {
  const unique = new Set<number>();
  for (const day of weekdays) {
    if (Number.isInteger(day) && day >= 0 && day <= 6) {
      unique.add(day);
    }
  }
  return [...unique].sort((a, b) => a - b);
}

export function validateExerciseInput(input: ExerciseInput): ExerciseValidationErrors {
  const errors: ExerciseValidationErrors = {};

  if (!input.name.trim()) {
    errors.name = 'Exercise name is required.';
  }

  if (!Number.isInteger(input.targetPerDay) || input.targetPerDay < 1) {
    errors.targetPerDay = 'Times per day must be a whole number of at least 1.';
  }

  const normalizedDays = normalizeWeekdays(input.weekdays);
  if (normalizedDays.length === 0 || normalizedDays.length !== input.weekdays.length) {
    errors.weekdays = 'Select at least one valid weekday.';
  }

  if (input.sets !== undefined && (!Number.isInteger(input.sets) || input.sets <= 0)) {
    errors.sets = 'Sets must be a whole number greater than 0.';
  }

  if (
    input.repetitions !== undefined &&
    (!Number.isInteger(input.repetitions) || input.repetitions <= 0)
  ) {
    errors.repetitions = 'Repetitions must be a whole number greater than 0.';
  }

  if (
    input.durationSeconds !== undefined &&
    (!Number.isFinite(input.durationSeconds) || input.durationSeconds <= 0)
  ) {
    errors.duration = 'Duration must be greater than 0.';
  }

  if (
    input.restSeconds !== undefined &&
    (!Number.isFinite(input.restSeconds) || input.restSeconds < 0)
  ) {
    errors.restSeconds = 'Rest time cannot be negative.';
  }

  return errors;
}

export function validateExerciseLogMetrics(
  metrics: {
    setsCompleted?: number;
    repetitions?: number;
    durationSeconds?: number;
    restSeconds?: number;
    completedAt?: string;
  },
  now?: Date,
): ExerciseLogValidationErrors {
  const errors: ExerciseLogValidationErrors = {};

  if (metrics.completedAt !== undefined) {
    const parsedTime = new Date(metrics.completedAt).getTime();
    if (metrics.completedAt.trim().length === 0 || Number.isNaN(parsedTime)) {
      errors.completedAt = 'Enter a valid completion date and time.';
    } else if (now && parsedTime > now.getTime()) {
      errors.completedAt = 'Completion date and time cannot be in the future.';
    }
  }

  if (
    metrics.setsCompleted !== undefined &&
    (!Number.isInteger(metrics.setsCompleted) || metrics.setsCompleted <= 0)
  ) {
    errors.setsCompleted = 'Sets must be a whole number greater than 0.';
  }

  if (
    metrics.repetitions !== undefined &&
    (!Number.isInteger(metrics.repetitions) || metrics.repetitions <= 0)
  ) {
    errors.repetitions = 'Repetitions must be a whole number greater than 0.';
  }

  if (
    metrics.durationSeconds !== undefined &&
    (!Number.isFinite(metrics.durationSeconds) || metrics.durationSeconds <= 0)
  ) {
    errors.duration = 'Duration must be greater than 0.';
  }

  if (
    metrics.restSeconds !== undefined &&
    (!Number.isFinite(metrics.restSeconds) || metrics.restSeconds < 0)
  ) {
    errors.restSeconds = 'Rest time cannot be negative.';
  }

  return errors;
}

export function durationInputToSeconds(value: number, unit: DurationUnit): number {
  const seconds = unit === 'minutes' ? value * 60 : value;
  return Math.round(seconds * 100) / 100;
}

export function secondsToDurationValue(seconds: number, unit: DurationUnit): number {
  const value = unit === 'minutes' ? seconds / 60 : seconds;
  return Math.round(value * 100) / 100;
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}

export function formatDuration(seconds: number, unit: DurationUnit = 'seconds'): string {
  if (unit === 'minutes') {
    return `${formatNumber(secondsToDurationValue(seconds, 'minutes'))} min`;
  }
  return `${formatNumber(seconds)} sec`;
}

export function formatExerciseTargetSummary(metrics: ExerciseMetrics): string {
  const parts: string[] = [];

  if (metrics.sets !== undefined && metrics.repetitions !== undefined) {
    parts.push(`${metrics.sets} × ${metrics.repetitions} reps`);
  } else if (metrics.sets !== undefined) {
    parts.push(`${metrics.sets} ${metrics.sets === 1 ? 'set' : 'sets'}`);
  } else if (metrics.repetitions !== undefined) {
    parts.push(`${metrics.repetitions} ${metrics.repetitions === 1 ? 'rep' : 'reps'}`);
  }

  if (metrics.durationSeconds !== undefined) {
    parts.push(formatDuration(metrics.durationSeconds, metrics.durationUnit ?? 'seconds'));
  }

  if (metrics.restSeconds !== undefined) {
    parts.push(`${formatNumber(metrics.restSeconds)} sec rest`);
  }

  if (metrics.resistance?.trim()) {
    parts.push(metrics.resistance.trim());
  }

  return parts.join(' · ');
}

export function formatWeekdaysSummary(weekdays: number[]): string {
  const normalized = normalizeWeekdays(weekdays);
  if (normalized.length === 7) return 'Every day';
  return normalized.map((day) => WEEKDAY_LABELS[day]).join(', ');
}

export function createLogFromExercise(
  exercise: Exercise,
  date: DateKey,
  slotIndex: number,
  options?: {
    completedAt?: string;
    setsCompleted?: number;
    repetitions?: number;
    durationSeconds?: number;
    durationUnit?: DurationUnit;
    restSeconds?: number;
    resistance?: string;
    notes?: string;
    nowIso?: string;
  },
): NewExerciseLog {
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const completedAt = options?.completedAt ?? nowIso;
  const noteText = options?.notes?.trim();
  const resistanceText =
    options && 'resistance' in options ? options.resistance?.trim() : exercise.resistance?.trim();

  return {
    exerciseId: exercise.id,
    date,
    slotIndex,
    completedAt,
    setsCompleted: options && 'setsCompleted' in options ? options.setsCompleted : exercise.sets,
    repetitions: options && 'repetitions' in options ? options.repetitions : exercise.repetitions,
    durationSeconds:
      options && 'durationSeconds' in options ? options.durationSeconds : exercise.durationSeconds,
    durationUnit:
      options && 'durationUnit' in options
        ? options.durationUnit
        : exercise.durationSeconds !== undefined
          ? (exercise.durationUnit ?? 'seconds')
          : undefined,
    restSeconds: options && 'restSeconds' in options ? options.restSeconds : exercise.restSeconds,
    resistance: resistanceText ? resistanceText : undefined,
    notes: noteText ? noteText : undefined,
    exerciseName: exercise.name,
    targetSets: exercise.sets,
    targetRepetitions: exercise.repetitions,
    targetDurationSeconds: exercise.durationSeconds,
    targetDurationUnit:
      exercise.durationSeconds !== undefined ? (exercise.durationUnit ?? 'seconds') : undefined,
    targetRestSeconds: exercise.restSeconds,
    targetResistance: exercise.resistance?.trim() ? exercise.resistance.trim() : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function isRetrospectiveLog(log: ExerciseLog): boolean {
  const loggedDate = toLocalDateKey(log.completedAt);
  return loggedDate.length > 0 && loggedDate !== log.date;
}

export function createDefaultExerciseMeta(): ExerciseMeta {
  return {
    categories: [...DEFAULT_CATEGORIES],
    overrides: {},
    groupByCategory: false,
  };
}
