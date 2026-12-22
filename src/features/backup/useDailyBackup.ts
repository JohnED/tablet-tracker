import { useCallback, useEffect, useState } from 'react';
import { createBackupDownload, needsCatchUp, nextNoon } from './backupService';

export type BackupStatus = {
  kind: 'idle' | 'success' | 'error';
  message: string;
};

let backupInProgress = false;

export function useDailyBackup() {
  const [status, setStatus] = useState<BackupStatus>({ kind: 'idle', message: '' });

  const triggerBackup = useCallback(() => {
    if (backupInProgress) return;
    backupInProgress = true;
    try {
      const result = createBackupDownload();
      setStatus({ kind: 'success', message: `Backup downloaded: ${result.filename}` });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown download error.';
      setStatus({ kind: 'error', message: `Backup failed: ${message}` });
    } finally {
      backupInProgress = false;
    }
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

  return { status, backupNow: triggerBackup };
}
