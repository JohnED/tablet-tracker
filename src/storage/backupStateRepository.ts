import type { BackupState } from '../domain/entries';
import { isOptionalIsoDateString, isRecord, LocalStorageJsonStore } from './localStorageRepository';

function isBackupState(value: unknown): value is BackupState {
  if (!isRecord(value)) return false;
  return isOptionalIsoDateString(value.lastBackupAt);
}

export const backupStateStore = new LocalStorageJsonStore<BackupState>(
  'ptt.backupState.v1',
  isBackupState,
  {},
);
