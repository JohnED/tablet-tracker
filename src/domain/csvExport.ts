import { addDaysToDateKey, toLocalDateKey, toLocalTimeKey } from '../utils/dateTime';
import { getPainScaleEntry, sortByOccurredAtDesc, sortByStartedAtDesc } from './entries';
import type { Medication, PainCheckIn, TabletDoseLog } from './entries';
import { dailyExerciseSummary } from './exerciseSummary';
import {
  extractDateKeyFromKey,
  extractExerciseIdFromKey,
  formatWeekdaysSummary,
  isRetrospectiveLog,
} from './exerciseTypes';
import type { DateKey, Exercise, ExerciseLog, ExerciseMeta } from './exerciseTypes';
import { sumTabletsInWindow } from './selectors';

export const UTF8_BOM = '\uFEFF';
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export type CsvCell = string | number | boolean | null | undefined;

export type CsvTable = {
  filename: string;
  headers: string[];
  rows: CsvCell[][];
  csv: string;
};

export type CsvExportInput = {
  medications: readonly Medication[];
  tabletDoseLogs: readonly TabletDoseLog[];
  painCheckIns: readonly PainCheckIn[];
  exercises: readonly Exercise[];
  exerciseLogs: readonly ExerciseLog[];
  exerciseMeta: ExerciseMeta;
  timeZone: string | null;
  today: DateKey;
};

export function escapeCsvCell(value: CsvCell): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';

  const safe = FORMULA_PREFIX.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function serializeCsv(headers: readonly string[], rows: readonly CsvCell[][]): string {
  const lines = [
    headers.map((header) => escapeCsvCell(header)).join(','),
    ...rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')),
  ];
  return `${UTF8_BOM}${lines.join('\r\n')}\r\n`;
}

function makeTable(filename: string, headers: string[], rows: CsvCell[][]): CsvTable {
  return {
    filename,
    headers,
    rows,
    csv: serializeCsv(headers, rows),
  };
}

function buildDateRange(start: DateKey, end: DateKey): DateKey[] {
  if (!start || !end || start > end) return [];
  const keys: DateKey[] = [];
  let cursor = start;
  while (cursor <= end) {
    keys.push(cursor);
    cursor = addDaysToDateKey(cursor, 1);
  }
  return keys;
}

function computeEarliestDate(input: CsvExportInput): DateKey | null {
  let earliest: DateKey | null = null;
  const consider = (dateKey: string) => {
    if (!dateKey) return;
    if (earliest === null || dateKey < earliest) {
      earliest = dateKey;
    }
  };

  for (const checkIn of input.painCheckIns) {
    consider(toLocalDateKey(checkIn.startedAt));
  }
  for (const dose of input.tabletDoseLogs) {
    consider(toLocalDateKey(dose.occurredAt));
  }
  for (const log of input.exerciseLogs) {
    consider(log.date);
    consider(toLocalDateKey(log.completedAt));
  }
  for (const exercise of input.exercises) {
    consider(exercise.startDate);
  }

  return earliest;
}

function buildDailySummaryTable(input: CsvExportInput): CsvTable {
  const headers = [
    'local_date',
    'pain_count',
    'pain_avg',
    'pain_max',
    'tablet_dose_count',
    'tablet_total',
    'exercise_completed_slots',
    'exercise_target_slots',
    'exercise_percent',
    'exercise_sessions',
    'time_zone',
  ];

  const earliest = computeEarliestDate(input);
  if (!earliest) {
    return makeTable('daily-summary.csv', headers, []);
  }

  const end = input.today >= earliest ? input.today : earliest;
  const painByDay = new Map<DateKey, { sum: number; max: number; count: number }>();
  for (const checkIn of input.painCheckIns) {
    const key = toLocalDateKey(checkIn.startedAt);
    if (!key) continue;
    const current = painByDay.get(key) ?? { sum: 0, max: 0, count: 0 };
    current.sum += checkIn.painLevel;
    current.max = Math.max(current.max, checkIn.painLevel);
    current.count += 1;
    painByDay.set(key, current);
  }

  const tabletByDay = new Map<DateKey, { count: number; total: number }>();
  for (const dose of input.tabletDoseLogs) {
    const key = toLocalDateKey(dose.occurredAt);
    if (!key) continue;
    const current = tabletByDay.get(key) ?? { count: 0, total: 0 };
    current.count += 1;
    current.total += dose.tablets;
    tabletByDay.set(key, current);
  }

  const sessionCounts = new Map<DateKey, number>();
  for (const log of input.exerciseLogs) {
    sessionCounts.set(log.date, (sessionCounts.get(log.date) ?? 0) + 1);
  }

  const rows: CsvCell[][] = buildDateRange(earliest, end).map((dateKey) => {
    const pain = painByDay.get(dateKey);
    const tablet = tabletByDay.get(dateKey);
    const exSummary = dailyExerciseSummary(
      input.exercises,
      input.exerciseLogs,
      input.exerciseMeta.overrides,
      dateKey,
    );
    const sessions = sessionCounts.get(dateKey) ?? 0;
    const percent =
      exSummary.target > 0
        ? Math.min(100, Math.round((exSummary.completed / exSummary.target) * 100))
        : sessions > 0
          ? 100
          : null;

    return [
      dateKey,
      pain?.count ?? 0,
      pain ? Math.round((pain.sum / pain.count) * 10) / 10 : '',
      pain ? pain.max : '',
      tablet?.count ?? 0,
      tablet ? Math.round(tablet.total * 100) / 100 : 0,
      exSummary.completed,
      exSummary.target,
      percent ?? '',
      sessions,
      input.timeZone ?? '',
    ];
  });

  return makeTable('daily-summary.csv', headers, rows);
}

function buildPainTable(input: CsvExportInput): CsvTable {
  const headers = [
    'id',
    'local_date',
    'local_start_time',
    'local_end_date',
    'local_end_time',
    'duration_minutes',
    'pain_level',
    'pain_term',
    'is_open',
    'start_note',
    'end_note',
    'legacy',
    'started_at_utc',
    'ended_at_utc',
    'created_at_utc',
    'updated_at_utc',
    'time_zone',
  ];

  const sorted = sortByStartedAtDesc([...input.painCheckIns]);
  const rows: CsvCell[][] = sorted.map((checkIn) => {
    const scale = getPainScaleEntry(checkIn.painLevel);
    const durationMinutes =
      checkIn.endedAt !== undefined
        ? Math.round(
            ((new Date(checkIn.endedAt).getTime() - new Date(checkIn.startedAt).getTime()) /
              60_000) *
              10,
          ) / 10
        : '';

    return [
      checkIn.id,
      toLocalDateKey(checkIn.startedAt),
      toLocalTimeKey(checkIn.startedAt),
      checkIn.endedAt ? toLocalDateKey(checkIn.endedAt) : '',
      checkIn.endedAt ? toLocalTimeKey(checkIn.endedAt) : '',
      durationMinutes,
      checkIn.painLevel,
      scale?.term ?? '',
      !checkIn.endedAt,
      checkIn.startNote ?? '',
      checkIn.endNote ?? '',
      Boolean(checkIn.legacy),
      checkIn.startedAt,
      checkIn.endedAt ?? '',
      checkIn.createdAt,
      checkIn.updatedAt ?? '',
      input.timeZone ?? '',
    ];
  });

  return makeTable('pain-check-ins.csv', headers, rows);
}

function buildTabletTable(input: CsvExportInput): CsvTable {
  const headers = [
    'id',
    'local_date',
    'local_time',
    'medication_id',
    'medication_name',
    'dosage',
    'tablets',
    'exceeded_rolling_limit',
    'notes',
    'legacy',
    'occurred_at_utc',
    'created_at_utc',
    'updated_at_utc',
    'time_zone',
  ];

  const medById = new Map(input.medications.map((med) => [med.id, med]));
  const logs = [...input.tabletDoseLogs];
  const sorted = sortByOccurredAtDesc(logs);

  const rows: CsvCell[][] = sorted.map((log) => {
    const med = log.medicationId ? medById.get(log.medicationId) : undefined;
    let exceeded: CsvCell = '';
    if (med) {
      const total = sumTabletsInWindow(logs, med.id, log.occurredAt, med.periodHours);
      exceeded = total > med.maxTabletsPerPeriod;
    }

    return [
      log.id,
      toLocalDateKey(log.occurredAt),
      toLocalTimeKey(log.occurredAt),
      log.medicationId ?? '',
      log.medicationName,
      log.dosage,
      log.tablets,
      exceeded,
      log.notes ?? '',
      Boolean(log.legacy),
      log.occurredAt,
      log.createdAt,
      log.updatedAt ?? '',
      input.timeZone ?? '',
    ];
  });

  return makeTable('tablet-dose-logs.csv', headers, rows);
}

function buildExerciseLogsTable(input: CsvExportInput): CsvTable {
  const headers = [
    'id',
    'slot_date',
    'completed_local_date',
    'completed_local_time',
    'is_retrospective',
    'exercise_id',
    'exercise_name',
    'slot_index',
    'sets_actual',
    'reps_actual',
    'duration_sec_actual',
    'duration_unit_actual',
    'rest_sec_actual',
    'resistance_actual',
    'target_sets',
    'target_reps',
    'target_duration_sec',
    'target_duration_unit',
    'target_rest_sec',
    'target_resistance',
    'notes',
    'completed_at_utc',
    'created_at_utc',
    'updated_at_utc',
    'time_zone',
  ];

  const sorted = [...input.exerciseLogs].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    const timeDiff = new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.slotIndex - b.slotIndex;
  });

  const rows: CsvCell[][] = sorted.map((log) => [
    log.id,
    log.date,
    toLocalDateKey(log.completedAt),
    toLocalTimeKey(log.completedAt),
    isRetrospectiveLog(log),
    log.exerciseId,
    log.exerciseName,
    log.slotIndex,
    log.setsCompleted ?? '',
    log.repetitions ?? '',
    log.durationSeconds ?? '',
    log.durationUnit ?? '',
    log.restSeconds ?? '',
    log.resistance ?? '',
    log.targetSets ?? '',
    log.targetRepetitions ?? '',
    log.targetDurationSeconds ?? '',
    log.targetDurationUnit ?? '',
    log.targetRestSeconds ?? '',
    log.targetResistance ?? '',
    log.notes ?? '',
    log.completedAt,
    log.createdAt,
    log.updatedAt,
    input.timeZone ?? '',
  ]);

  return makeTable('exercise-logs.csv', headers, rows);
}

function buildMedicationsTable(input: CsvExportInput): CsvTable {
  const headers = [
    'id',
    'name',
    'dosage',
    'schedule',
    'tablets_per_dose',
    'max_tablets_per_period',
    'period_hours',
    'created_at_utc',
    'updated_at_utc',
    'time_zone',
  ];

  const rows: CsvCell[][] = input.medications.map((med) => [
    med.id,
    med.name,
    med.dosage,
    med.schedule,
    med.tabletsPerDose,
    med.maxTabletsPerPeriod,
    med.periodHours,
    med.createdAt,
    med.updatedAt,
    input.timeZone ?? '',
  ]);

  return makeTable('medications.csv', headers, rows);
}

function buildExercisesTable(input: CsvExportInput): CsvTable {
  const headers = [
    'id',
    'name',
    'category',
    'target_per_day',
    'weekdays',
    'start_date',
    'sets',
    'repetitions',
    'duration_sec',
    'duration_unit',
    'rest_sec',
    'resistance',
    'note',
    'inactive_periods',
    'target_history',
    'created_at_utc',
    'updated_at_utc',
    'time_zone',
  ];

  const rows: CsvCell[][] = input.exercises.map((ex) => [
    ex.id,
    ex.name,
    ex.category ?? '',
    ex.targetPerDay,
    formatWeekdaysSummary(ex.weekdays),
    ex.startDate,
    ex.sets ?? '',
    ex.repetitions ?? '',
    ex.durationSeconds ?? '',
    ex.durationUnit ?? '',
    ex.restSeconds ?? '',
    ex.resistance ?? '',
    ex.note ?? '',
    ex.inactivePeriods ? JSON.stringify(ex.inactivePeriods) : '',
    ex.targetHistory ? JSON.stringify(ex.targetHistory) : '',
    ex.createdAt,
    ex.updatedAt,
    input.timeZone ?? '',
  ]);

  return makeTable('exercises.csv', headers, rows);
}

function buildOverridesTable(input: CsvExportInput): CsvTable {
  const headers = [
    'key',
    'exercise_id',
    'exercise_name',
    'date',
    'kind',
    'source_date',
    'target_date',
    'is_bonus',
    'is_user_skip',
    'created_at_utc',
    'meta_updated_at_utc',
    'time_zone',
  ];

  const exerciseNames = new Map(input.exercises.map((ex) => [ex.id, ex.name]));
  const rows: CsvCell[][] = Object.entries(input.exerciseMeta.overrides)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, override]) => {
      const exerciseId = extractExerciseIdFromKey(key);
      return [
        key,
        exerciseId,
        exerciseNames.get(exerciseId) ?? '',
        extractDateKeyFromKey(key),
        override.kind,
        override.sourceDate ?? '',
        override.targetDate ?? '',
        Boolean(override.isBonus),
        Boolean(override.isUserSkip),
        override.createdAt ?? '',
        input.exerciseMeta.updatedAt ?? '',
        input.timeZone ?? '',
      ];
    });

  return makeTable('exercise-overrides.csv', headers, rows);
}

export function buildCsvTables(input: CsvExportInput): CsvTable[] {
  return [
    buildDailySummaryTable(input),
    buildPainTable(input),
    buildTabletTable(input),
    buildExerciseLogsTable(input),
    buildMedicationsTable(input),
    buildExercisesTable(input),
    buildOverridesTable(input),
  ];
}
