import { backupStateStore } from '../../storage/backupStateRepository';
import { exerciseLogRepository } from '../../storage/exerciseLogRepository';
import { exerciseMetaStore } from '../../storage/exerciseMetaStore';
import { exerciseRepository } from '../../storage/exerciseRepository';
import { medicationRepository } from '../../storage/medicationRepository';
import { painCheckInRepository } from '../../storage/painCheckInRepository';
import { tabletDoseLogRepository } from '../../storage/tabletDoseLogRepository';
import { toLocalDateKey } from '../../utils/dateTime';

export const BACKUP_SCHEMA_VERSION = 3;

export type BackupResult = {
  filename: string;
  exportedAt: string;
};

export function getLastBackupAt(): string | undefined {
  return backupStateStore.read().lastBackupAt;
}

export function buildBackupPayload(
  exportedAt = new Date().toISOString(),
  lastBackupAt = getLastBackupAt(),
) {
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    lastBackupAt: lastBackupAt ?? null,
    medications: medicationRepository.list(),
    tabletDoseLogs: tabletDoseLogRepository.list(),
    painCheckIns: painCheckInRepository.list(),
    exercises: exerciseRepository.list(),
    exerciseLogs: exerciseLogRepository.list(),
    exerciseMeta: exerciseMetaStore.read(),
  };
}

export function createBackupDownload(): BackupResult {
  if (
    typeof document === 'undefined' ||
    typeof window === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof Blob === 'undefined'
  ) {
    throw new Error('Backup downloads are not available in this browser.');
  }

  const exportedAt = new Date().toISOString();
  const payload = buildBackupPayload(exportedAt, getLastBackupAt());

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

  backupStateStore.write({ lastBackupAt: exportedAt });
  return { filename, exportedAt };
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
