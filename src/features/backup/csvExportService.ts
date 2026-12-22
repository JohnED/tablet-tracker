import { buildCsvTables } from '../../domain/csvExport';
import type { CsvTable } from '../../domain/csvExport';
import { exerciseLogRepository } from '../../storage/exerciseLogRepository';
import { exerciseMetaStore } from '../../storage/exerciseMetaStore';
import { exerciseRepository } from '../../storage/exerciseRepository';
import { medicationRepository } from '../../storage/medicationRepository';
import { painCheckInRepository } from '../../storage/painCheckInRepository';
import { tabletDoseLogRepository } from '../../storage/tabletDoseLogRepository';
import { getBrowserTimeZone, todayDateKey, toLocalDateKey } from '../../utils/dateTime';
import { createStoredZip } from '../../utils/zip';

export type CsvExportRepositories = {
  medications: Pick<typeof medicationRepository, 'list'>;
  tabletDoseLogs: Pick<typeof tabletDoseLogRepository, 'list'>;
  painCheckIns: Pick<typeof painCheckInRepository, 'list'>;
  exercises: Pick<typeof exerciseRepository, 'list'>;
  exerciseLogs: Pick<typeof exerciseLogRepository, 'list'>;
  exerciseMeta: Pick<typeof exerciseMetaStore, 'read'>;
};

const defaultDeps: CsvExportRepositories = {
  medications: medicationRepository,
  tabletDoseLogs: tabletDoseLogRepository,
  painCheckIns: painCheckInRepository,
  exercises: exerciseRepository,
  exerciseLogs: exerciseLogRepository,
  exerciseMeta: exerciseMetaStore,
};

export type CsvExportResult = {
  filename: string;
  tableCount: number;
  rowCount: number;
};

function triggerBlobDownload(blob: Blob, filename: string): void {
  if (
    typeof document === 'undefined' ||
    typeof window === 'undefined' ||
    typeof URL === 'undefined'
  ) {
    throw new Error('Downloads are not available in this browser.');
  }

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
}

export function buildCsvFiles(
  deps: CsvExportRepositories = defaultDeps,
  options?: { timeZone?: string | null; today?: string },
): CsvTable[] {
  return buildCsvTables({
    medications: deps.medications.list(),
    tabletDoseLogs: deps.tabletDoseLogs.list(),
    painCheckIns: deps.painCheckIns.list(),
    exercises: deps.exercises.list(),
    exerciseLogs: deps.exerciseLogs.list(),
    exerciseMeta: deps.exerciseMeta.read(),
    timeZone: options?.timeZone !== undefined ? options.timeZone : getBrowserTimeZone(),
    today: options?.today ?? todayDateKey(),
  });
}

export function createCsvZipDownload(
  deps: CsvExportRepositories = defaultDeps,
  now = new Date(),
): CsvExportResult {
  const dateKey = toLocalDateKey(now);
  const tables = buildCsvFiles(deps, { today: dateKey });
  const zipBytes = createStoredZip(
    tables.map((table) => ({ filename: table.filename, content: table.csv })),
    now,
  );
  const filename = `tablet-tracker-csv-${dateKey}.zip`;
  triggerBlobDownload(new Blob([zipBytes], { type: 'application/zip' }), filename);
  return {
    filename,
    tableCount: tables.length,
    rowCount: tables.reduce((sum, table) => sum + table.rows.length, 0),
  };
}

export function createDailySummaryCsvDownload(
  deps: CsvExportRepositories = defaultDeps,
  now = new Date(),
): CsvExportResult {
  const dateKey = toLocalDateKey(now);
  const tables = buildCsvFiles(deps, { today: dateKey });
  const summary = tables.find((table) => table.filename === 'daily-summary.csv');
  if (!summary) {
    throw new Error('Daily summary CSV table could not be generated.');
  }
  const filename = `tablet-tracker-daily-summary-${dateKey}.csv`;
  triggerBlobDownload(
    new Blob([summary.csv], { type: 'text/csv;charset=utf-8' }),
    filename,
  );
  return {
    filename,
    tableCount: 1,
    rowCount: summary.rows.length,
  };
}
