import { DateInput } from '../../components/DateInput';
import type { BackupStatus } from '../backup/useDailyBackup';
import { addDaysToDateKey, formatDateKey, formatDateTime } from '../../utils/dateTime';
import styles from './TopNav.module.css';

type TopNavProps = {
  selectedDate: string;
  today: string;
  lastBackupAt?: string;
  onDateChange: (dateKey: string) => void;
  onAddMedication: () => void;
  onAddExercise: () => void;
  onExportCsv: () => void;
  onOpenRestore: () => void;
  onBackup: () => void;
  backupStatus: BackupStatus;
};

export function TopNav({
  selectedDate,
  today,
  lastBackupAt,
  onDateChange,
  onAddMedication,
  onAddExercise,
  onExportCsv,
  onOpenRestore,
  onBackup,
  backupStatus,
}: TopNavProps) {
  const isToday = selectedDate === today;

  return (
    <header className={styles.nav}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <p className={styles.eyebrow}>Personal tracker</p>
          <h1 className={styles.title}>Pain, Tablet &amp; Exercise Tracker</h1>
        </div>

        <section className={styles.dateControls} aria-label="Historical date review">
          <span className={styles.dateLabel}>Reviewing</span>
          <div className={styles.dateRow}>
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => onDateChange(addDaysToDateKey(selectedDate, -1))}
              aria-label="Previous day"
            >
              ‹
            </button>
            <div className={styles.dateInputWrap}>
              <DateInput
                className={styles.dateInput}
                value={selectedDate}
                max={today}
                commitMode="on-valid"
                onChange={onDateChange}
                aria-label="Selected date"
              />
            </div>
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => onDateChange(addDaysToDateKey(selectedDate, 1))}
              disabled={isToday}
              aria-label="Next day"
            >
              ›
            </button>
            <button
              type="button"
              className={styles.todayButton}
              onClick={() => onDateChange(today)}
              disabled={isToday}
            >
              Today
            </button>
          </div>
          <span className={styles.activeDate}>{formatDateKey(selectedDate)}</span>
        </section>

        <div className={styles.actions}>
          <button type="button" className={styles.secondaryButton} onClick={onAddMedication}>
            Add Medication
          </button>
          <button type="button" className={styles.secondaryButton} onClick={onAddExercise}>
            Add Exercise
          </button>
          <button type="button" className={styles.ghostButton} onClick={onExportCsv}>
            Export CSV
          </button>
          <button type="button" className={styles.ghostButton} onClick={onOpenRestore}>
            Restore backup
          </button>
          <button type="button" className={styles.primaryButton} onClick={onBackup}>
            Back up now
          </button>
        </div>

        <div className={styles.statusRow}>
          <span className={styles.lastBackup}>
            {lastBackupAt ? `Last backup: ${formatDateTime(lastBackupAt)}` : 'No backup recorded yet'}
          </span>
          <p
            className={`${styles.status} ${backupStatus.kind === 'error' ? styles.statusError : ''}`}
            role="status"
            aria-live="polite"
          >
            {backupStatus.message}
          </p>
        </div>
      </div>
    </header>
  );
}
