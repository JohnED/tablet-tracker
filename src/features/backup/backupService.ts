import type { Medication, PainCheckIn, TabletDoseLog } from '../../domain/entries';
import { mergeCategories } from '../../domain/exerciseCategories';
import { createDefaultExerciseMeta } from '../../domain/exerciseTypes';
import type { Exercise, ExerciseLog, ExerciseMeta } from '../../domain/exerciseTypes';
import { backupStateStore } from '../../storage/backupStateRepository';
import { exerciseLogRepository, isExerciseLog } from '../../storage/exerciseLogRepository';
import { exerciseMetaStore, isExerciseMeta } from '../../storage/exerciseMetaStore';
import { exerciseRepository, isExercise } from '../../storage/exerciseRepository';
import { isIsoDateString, isOptionalIsoDateString, isRecord } from '../../storage/localStorageRepository';
import { isMedication, medicationRepository } from '../../storage/medicationRepository';
import { isPainCheckIn, painCheckInRepository } from '../../storage/painCheckInRepository';
import { getStorageIssues } from '../../storage/storageDiagnostics';
import { isTabletDoseLog, tabletDoseLogRepository } from '../../storage/tabletDoseLogRepository';
import { getBrowserTimeZone, toLocalDateKey } from '../../utils/dateTime';

export const BACKUP_SCHEMA_VERSION = 4;
export const SUPPORTED_RESTORE_VERSIONS = [2, 3, 4] as const;

export type BackupPayload = {
  schemaVersion: number;
  exportedAt: string;
  timeZone: string | null;
  lastBackupAt: string | null;
  medications: Medication[];
  tabletDoseLogs: TabletDoseLog[];
  painCheckIns: PainCheckIn[];
  exercises: Exercise[];
  exerciseLogs: ExerciseLog[];
  exerciseMeta: ExerciseMeta;
};

export type ParsedBackup = {
  schemaVersion: 2 | 3 | 4;
  exportedAt: string;
  timeZone: string | null;
  lastBackupAt: string | null;
  medications: Medication[];
  tabletDoseLogs: TabletDoseLog[];
  painCheckIns: PainCheckIn[];
  exercises: Exercise[];
  exerciseLogs: ExerciseLog[];
  exerciseMeta: ExerciseMeta;
};

export type BackupCounts = {
  medications: number;
  tabletDoseLogs: number;
  painCheckIns: number;
  exercises: number;
  exerciseLogs: number;
  categories: number;
  overrides: number;
};

export type RestoreMode = 'merge' | 'replace';

export type BackupResult = {
  filename: string;
  exportedAt: string;
  lastBackupRecorded: boolean;
};

export type BackupRepositories = {
  medications: Pick<typeof medicationRepository, 'list' | 'importMany' | 'replaceAll'>;
  tabletDoseLogs: Pick<typeof tabletDoseLogRepository, 'list' | 'importMany' | 'replaceAll'>;
  painCheckIns: Pick<typeof painCheckInRepository, 'list' | 'importMany' | 'replaceAll'>;
  exercises: Pick<typeof exerciseRepository, 'list' | 'importMany' | 'replaceAll'>;
  exerciseLogs: Pick<typeof exerciseLogRepository, 'list' | 'importMany' | 'replaceAll'>;
  exerciseMeta: Pick<typeof exerciseMetaStore, 'read' | 'write'>;
  backupState: Pick<typeof backupStateStore, 'read' | 'write'>;
};

const defaultDeps: BackupRepositories = {
  medications: medicationRepository,
  tabletDoseLogs: tabletDoseLogRepository,
  painCheckIns: painCheckInRepository,
  exercises: exerciseRepository,
  exerciseLogs: exerciseLogRepository,
  exerciseMeta: exerciseMetaStore,
  backupState: backupStateStore,
};

export function getLastBackupAt(deps: BackupRepositories = defaultDeps): string | undefined {
  return deps.backupState.read().lastBackupAt;
}

export function buildBackupPayload(
  exportedAt = new Date().toISOString(),
  lastBackupAt = getLastBackupAt(),
  deps: BackupRepositories = defaultDeps,
  timeZone: string | null = getBrowserTimeZone(),
): BackupPayload {
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    timeZone,
    lastBackupAt: lastBackupAt ?? null,
    medications: deps.medications.list(),
    tabletDoseLogs: deps.tabletDoseLogs.list(),
    painCheckIns: deps.painCheckIns.list(),
    exercises: deps.exercises.list(),
    exerciseLogs: deps.exerciseLogs.list(),
    exerciseMeta: deps.exerciseMeta.read(),
  };
}

export function getBackupCounts(backup: ParsedBackup): BackupCounts {
  return {
    medications: backup.medications.length,
    tabletDoseLogs: backup.tabletDoseLogs.length,
    painCheckIns: backup.painCheckIns.length,
    exercises: backup.exercises.length,
    exerciseLogs: backup.exerciseLogs.length,
    categories: backup.exerciseMeta.categories.length,
    overrides: Object.keys(backup.exerciseMeta.overrides).length,
  };
}

function validateRecordArray<T>(
  value: unknown,
  label: string,
  validator: (item: unknown) => item is T,
): { items?: T[]; error?: string } {
  if (!Array.isArray(value)) {
    return { error: `Backup field "${label}" must be a list.` };
  }
  const items: T[] = [];
  for (let i = 0; i < value.length; i += 1) {
    const entry = value[i];
    if (!validator(entry)) {
      return { error: `Invalid record found in "${label}" at position ${i + 1}.` };
    }
    items.push(entry);
  }
  return { items };
}

export function parseBackupJson(rawText: string): { backup?: ParsedBackup; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { error: 'This file is not valid JSON.' };
  }

  if (!isRecord(parsed)) {
    return { error: 'Backup file must contain a JSON object.' };
  }

  const version = parsed.schemaVersion;
  if (version !== 2 && version !== 3 && version !== 4) {
    return {
      error: `Unsupported backup schema version (${String(version)}). Supported versions: 2, 3, and 4.`,
    };
  }

  if (!isIsoDateString(parsed.exportedAt)) {
    return { error: 'Backup file is missing a valid ISO export timestamp.' };
  }

  const rawTimeZone = parsed.timeZone;
  if (rawTimeZone !== undefined && rawTimeZone !== null && typeof rawTimeZone !== 'string') {
    return { error: 'Backup file contains an invalid timeZone value.' };
  }
  const timeZone = typeof rawTimeZone === 'string' && rawTimeZone.trim() ? rawTimeZone : null;

  const rawLastBackup = parsed.lastBackupAt === null ? undefined : parsed.lastBackupAt;
  if (!isOptionalIsoDateString(rawLastBackup)) {
    return { error: 'Backup file contains an invalid lastBackupAt timestamp.' };
  }

  const medications = validateRecordArray(parsed.medications, 'medications', isMedication);
  if (medications.error || !medications.items) return { error: medications.error };

  const tabletDoseLogs = validateRecordArray(
    parsed.tabletDoseLogs,
    'tabletDoseLogs',
    isTabletDoseLog,
  );
  if (tabletDoseLogs.error || !tabletDoseLogs.items) return { error: tabletDoseLogs.error };

  const painCheckIns = validateRecordArray(parsed.painCheckIns, 'painCheckIns', isPainCheckIn);
  if (painCheckIns.error || !painCheckIns.items) return { error: painCheckIns.error };

  if (version === 2) {
    return {
      backup: {
        schemaVersion: 2,
        exportedAt: parsed.exportedAt,
        timeZone,
        lastBackupAt: rawLastBackup ?? null,
        medications: medications.items,
        tabletDoseLogs: tabletDoseLogs.items,
        painCheckIns: painCheckIns.items,
        exercises: [],
        exerciseLogs: [],
        exerciseMeta: createDefaultExerciseMeta(),
      },
    };
  }

  const exercises = validateRecordArray(parsed.exercises, 'exercises', isExercise);
  if (exercises.error || !exercises.items) return { error: exercises.error };

  const exerciseLogs = validateRecordArray(parsed.exerciseLogs, 'exerciseLogs', isExerciseLog);
  if (exerciseLogs.error || !exerciseLogs.items) return { error: exerciseLogs.error };

  if (!isExerciseMeta(parsed.exerciseMeta)) {
    return { error: 'Backup field "exerciseMeta" is missing or invalid.' };
  }

  return {
    backup: {
      schemaVersion: version,
      exportedAt: parsed.exportedAt,
      timeZone,
      lastBackupAt: rawLastBackup ?? null,
      medications: medications.items,
      tabletDoseLogs: tabletDoseLogs.items,
      painCheckIns: painCheckIns.items,
      exercises: exercises.items,
      exerciseLogs: exerciseLogs.items,
      exerciseMeta: parsed.exerciseMeta,
    },
  };
}

export function restoreBackupData(
  backup: ParsedBackup,
  mode: RestoreMode,
  deps: BackupRepositories = defaultDeps,
): { restored: BackupCounts; error?: string } {
  const counts = getBackupCounts(backup);

  if (mode === 'replace') {
    deps.medications.replaceAll(backup.medications, { preserveUnknown: false });
    deps.tabletDoseLogs.replaceAll(backup.tabletDoseLogs, { preserveUnknown: false });
    deps.painCheckIns.replaceAll(backup.painCheckIns, { preserveUnknown: false });
    deps.exercises.replaceAll(backup.exercises, { preserveUnknown: false });
    deps.exerciseLogs.replaceAll(backup.exerciseLogs, { preserveUnknown: false });
    deps.exerciseMeta.write(backup.exerciseMeta);
  } else {
    deps.medications.importMany(backup.medications);
    deps.tabletDoseLogs.importMany(backup.tabletDoseLogs);
    deps.painCheckIns.importMany(backup.painCheckIns);
    deps.exercises.importMany(backup.exercises);
    deps.exerciseLogs.importMany(backup.exerciseLogs);

    const existingMeta = deps.exerciseMeta.read();
    const mergedOverrides = {
      ...backup.exerciseMeta.overrides,
      ...existingMeta.overrides,
    };
    const mergedCategories = mergeCategories(
      [...existingMeta.categories, ...backup.exerciseMeta.categories],
      [],
    );
    deps.exerciseMeta.write({
      categories: mergedCategories.length > 0 ? mergedCategories : existingMeta.categories,
      overrides: mergedOverrides,
      groupByCategory: existingMeta.groupByCategory,
      updatedAt: new Date().toISOString(),
    });
  }

  const writeIssue = getStorageIssues().find((issue) => issue.kind === 'write');
  if (writeIssue) {
    return { restored: counts, error: writeIssue.message };
  }

  return { restored: counts };
}

export function createBackupDownload(deps: BackupRepositories = defaultDeps): BackupResult {
  if (
    typeof document === 'undefined' ||
    typeof window === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof Blob === 'undefined'
  ) {
    throw new Error('Backup downloads are not available in this browser.');
  }

  const exportedAt = new Date().toISOString();
  const payload = buildBackupPayload(exportedAt, getLastBackupAt(deps), deps);

  const json = JSON.stringify(payload, null, 2);
  const filename = `tablet-tracker-backup-${toLocalDateKey(exportedAt)}.json`;
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const lastBackupRecorded = deps.backupState.write({ lastBackupAt: exportedAt });
  return { filename, exportedAt, lastBackupRecorded };
}

function noonFor(date: Date): Date {
  const noon = new Date(date);
  noon.setHours(12, 0, 0, 0);
  return noon;
}

export function needsCatchUp(now = new Date(), lastBackupAt = getLastBackupAt()): boolean {
  const todayNoon = noonFor(now);
  if (now.getTime() < todayNoon.getTime()) return false;
  if (!lastBackupAt) return true;

  const last = new Date(lastBackupAt).getTime();
  if (Number.isNaN(last)) return true;
  return last < todayNoon.getTime();
}

export function nextNoon(now = new Date()): Date {
  const noon = noonFor(now);
  if (now.getTime() >= noon.getTime()) {
    noon.setDate(noon.getDate() + 1);
  }
  return noon;
}
