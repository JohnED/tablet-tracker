import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createBackupDownload,
  getLastBackupAt,
  needsCatchUp,
  nextNoon,
} from './backupService';

export type BackupStatus = {
  kind: 'idle' | 'success' | 'error';
  message: string;
};

export function useDailyBackup() {
  const [status, setStatus] = useState<BackupStatus>({ kind: 'idle', message: '' });
  const [lastBackupAt, setLastBackupAt] = useState<string | undefined>(() => getLastBackupAt());
  const inProgressRef = useRef(false);

  const triggerBackup = useCallback(() => {
    if (inProgressRef.current) return;
    inProgressRef.current = true;
    try {
      const result = createBackupDownload();
      if (result.lastBackupRecorded) {
        setLastBackupAt(result.exportedAt);
        setStatus({ kind: 'success', message: `Backup downloaded: ${result.filename}` });
      } else {
        setStatus({
          kind: 'error',
          message: `Backup downloaded (${result.filename}), but the last backup time could not be saved in browser storage.`,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown download error.';
      setStatus({ kind: 'error', message: `Backup failed: ${message}` });
    } finally {
      inProgressRef.current = false;
    }
  }, []);

  const refreshLastBackupAt = useCallback(() => {
    setLastBackupAt(getLastBackupAt());
  }, []);

  useEffect(() => {
    let timer: number | null = null;

    function scheduleNext() {
      if (timer !== null) window.clearTimeout(timer);
      const delay = Math.max(1000, nextNoon().getTime() - Date.now() + 1000);
      timer = window.setTimeout(() => {
        if (needsCatchUp()) triggerBackup();
        scheduleNext();
      }, delay);
    }

    function checkAndSchedule() {
      if (needsCatchUp()) triggerBackup();
      scheduleNext();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') checkAndSchedule();
    }

    checkAndSchedule();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', checkAndSchedule);

    return () => {
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', checkAndSchedule);
    };
  }, [triggerBackup]);

  return { status, lastBackupAt, backupNow: triggerBackup, refreshLastBackupAt };
}
