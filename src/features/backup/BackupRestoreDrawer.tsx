import { useId, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { ModalDrawer } from '../../components/ModalDrawer';
import { formatDateTime } from '../../utils/dateTime';
import { getBackupCounts, parseBackupJson, restoreBackupData } from './backupService';
import type { BackupCounts, ParsedBackup, RestoreMode } from './backupService';
import styles from './BackupRestoreDrawer.module.css';

type BackupRestoreDrawerProps = {
  onClose: () => void;
  onRestored: (summary: string) => void;
};

export function BackupRestoreDrawer({ onClose, onRestored }: BackupRestoreDrawerProps) {
  const fileInputId = useId();
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<ParsedBackup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<RestoreMode>('merge');
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);

  const counts: BackupCounts | null = parsed ? getBackupCounts(parsed) : null;

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setParsed(null);
    setError(null);
    setReplaceConfirmed(false);

    if (!file) {
      setFileName('');
      return;
    }

    setFileName(file.name);
    try {
      const text = await file.text();
      const result = parseBackupJson(text);
      if (result.error || !result.backup) {
        setError(result.error ?? 'Could not validate backup file.');
        return;
      }
      setParsed(result.backup);
    } catch {
      setError('Could not read the selected file.');
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!parsed) {
      setError('Select a valid backup JSON file first.');
      return;
    }
    if (mode === 'replace' && !replaceConfirmed) {
      setError('Confirm that you want to replace existing browser data before continuing.');
      return;
    }

    const result = restoreBackupData(parsed, mode);
    if (result.error) {
      setError(result.error);
      return;
    }

    const total =
      result.restored.medications +
      result.restored.tabletDoseLogs +
      result.restored.painCheckIns +
      result.restored.exercises +
      result.restored.exerciseLogs;
    onRestored(
      `Backup restored (${mode === 'merge' ? 'merged' : 'replaced'} ${total} records from ${
        fileName || 'file'
      }).`,
    );
  }

  const canRestore = Boolean(parsed) && (mode === 'merge' || replaceConfirmed);

  return (
    <ModalDrawer
      titleId="restore-backup-title"
      title="Restore backup"
      subtitle="Validate and import a JSON backup (schema v2, v3, or v4) into this browser."
      onClose={onClose}
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={fileInputId}>
            Backup JSON file
          </label>
          <input
            id={fileInputId}
            className={styles.fileInput}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
          />
          <p className={styles.help}>
            Files are validated before any stored records are modified.
          </p>
        </div>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        {parsed && counts && (
          <>
            <section className={styles.preview} aria-label="Backup preview">
              <h3 className={styles.previewTitle}>Ready to restore</h3>
              <p className={styles.previewMeta}>
                Schema v{parsed.schemaVersion} · Exported {formatDateTime(parsed.exportedAt)}
              </p>
              <dl className={styles.countGrid}>
                <div className={styles.countItem}>
                  <dt className={styles.countLabel}>Medications</dt>
                  <dd className={styles.countValue}>{counts.medications}</dd>
                </div>
                <div className={styles.countItem}>
                  <dt className={styles.countLabel}>Tablet logs</dt>
                  <dd className={styles.countValue}>{counts.tabletDoseLogs}</dd>
                </div>
                <div className={styles.countItem}>
                  <dt className={styles.countLabel}>Pain check-ins</dt>
                  <dd className={styles.countValue}>{counts.painCheckIns}</dd>
                </div>
                <div className={styles.countItem}>
                  <dt className={styles.countLabel}>Exercises</dt>
                  <dd className={styles.countValue}>{counts.exercises}</dd>
                </div>
                <div className={styles.countItem}>
                  <dt className={styles.countLabel}>Exercise logs</dt>
                  <dd className={styles.countValue}>{counts.exerciseLogs}</dd>
                </div>
                <div className={styles.countItem}>
                  <dt className={styles.countLabel}>Schedule overrides</dt>
                  <dd className={styles.countValue}>{counts.overrides}</dd>
                </div>
              </dl>
            </section>

            <fieldset className={styles.modeGroup}>
              <legend className={styles.label}>Restore mode</legend>
              <div className={styles.modeOption}>
                <input
                  id="restore-mode-merge"
                  type="radio"
                  name="restore-mode"
                  value="merge"
                  checked={mode === 'merge'}
                  onChange={() => {
                    setMode('merge');
                    setReplaceConfirmed(false);
                    setError(null);
                  }}
                />
                <label htmlFor="restore-mode-merge">
                  <strong>Merge (recommended)</strong>
                  <span>Keep existing records with matching IDs and add any missing records.</span>
                </label>
              </div>

              <div className={styles.modeOption}>
                <input
                  id="restore-mode-replace"
                  type="radio"
                  name="restore-mode"
                  value="replace"
                  checked={mode === 'replace'}
                  onChange={() => {
                    setMode('replace');
                    setError(null);
                  }}
                />
                <label htmlFor="restore-mode-replace">
                  <strong>Replace all data</strong>
                  <span>Overwrite current records in this browser with the backup contents.</span>
                </label>
              </div>
            </fieldset>

            {mode === 'replace' && (
              <label className={styles.replaceWarning}>
                <input
                  type="checkbox"
                  checked={replaceConfirmed}
                  onChange={(event) => {
                    setReplaceConfirmed(event.target.checked);
                    if (event.target.checked) setError(null);
                  }}
                />
                <span>
                  I understand this will replace all current medications, pain check-ins, tablet
                  logs, and exercises in this browser.
                </span>
              </label>
            )}
          </>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.restoreButton} disabled={!canRestore}>
            Restore backup
          </button>
        </div>
      </form>
    </ModalDrawer>
  );
}
