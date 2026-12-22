import type { PainCheckIn, PainLevel, TabletDoseLog } from '../domain/entries';
import { painCheckInRepository } from './painCheckInRepository';
import { painEntryRepository } from './painEntryRepository';
import { tabletDoseLogRepository } from './tabletDoseLogRepository';
import { tabletIntakeRepository } from './tabletIntakeRepository';

import { reportStorageIssue } from './storageDiagnostics';

const MIGRATION_KEY = 'ptt.migration.v2';

function clampPainLevel(level: number): PainLevel {
  return Math.min(10, Math.max(1, Math.round(level))) as PainLevel;
}

export function runMigrations(): void {
  if (typeof localStorage === 'undefined') return;

  try {
    if (localStorage.getItem(MIGRATION_KEY) === 'done') return;
  } catch (error) {
    reportStorageIssue({
      key: MIGRATION_KEY,
      kind: 'read',
      message:
        error instanceof Error
          ? `Could not check migration status: ${error.message}`
          : 'Could not check migration status.',
    });
    return;
  }

  const migratedPainCheckIns: PainCheckIn[] = painEntryRepository.list().map((entry) => ({
    id: entry.id,
    startedAt: entry.occurredAt,
    painLevel: clampPainLevel(entry.painLevel),
    startNote: entry.notes,
    createdAt: entry.occurredAt,
    legacy: true,
  }));

  const migratedTabletDoseLogs: TabletDoseLog[] = tabletIntakeRepository.list().map((entry) => ({
    id: entry.id,
    medicationName: entry.medicationName,
    dosage: entry.dose,
    tablets: 1,
    occurredAt: entry.occurredAt,
    notes: entry.notes,
    createdAt: entry.occurredAt,
    legacy: true,
  }));

  painCheckInRepository.importMany(migratedPainCheckIns);
  tabletDoseLogRepository.importMany(migratedTabletDoseLogs);

  try {
    localStorage.setItem(MIGRATION_KEY, 'done');
  } catch (error) {
    reportStorageIssue({
      key: MIGRATION_KEY,
      kind: 'write',
      message:
        error instanceof Error
          ? `Could not save migration status: ${error.message}`
          : 'Could not save migration status.',
    });
  }
}
