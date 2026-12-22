import { useMemo, useState } from 'react';
import { ModalDrawer } from '../../components/ModalDrawer';
import {
  buildCsvFiles,
  createCsvZipDownload,
  createDailySummaryCsvDownload,
} from './csvExportService';
import styles from './ExportCsvDrawer.module.css';

type ExportCsvDrawerProps = {
  onClose: () => void;
  onExported: (message: string) => void;
};

export function ExportCsvDrawer({ onClose, onExported }: ExportCsvDrawerProps) {
  const [error, setError] = useState<string | null>(null);
  const tables = useMemo(() => buildCsvFiles(), []);

  function handleDownloadZip() {
    setError(null);
    try {
      const result = createCsvZipDownload();
      onExported(`CSV bundle downloaded: ${result.filename} (${result.tableCount} tables)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export CSV bundle.');
    }
  }

  function handleDownloadSummary() {
    setError(null);
    try {
      const result = createDailySummaryCsvDownload();
      onExported(`Daily summary CSV downloaded: ${result.filename} (${result.rowCount} days)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export daily summary CSV.');
    }
  }

  return (
    <ModalDrawer
      titleId="export-csv-title"
      title="Export CSV for Excel"
      subtitle="Download flat UTF-8 BOM spreadsheets with local dates, UTC timestamps, and formula-safe text."
      onClose={onClose}
    >
      <div className={styles.content}>
        <p className={styles.intro}>
          Use the <strong>.zip</strong> bundle for all 7 tables in one download, or grab the
          standalone daily summary for quick charting in Excel.
        </p>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <section className={styles.summary} aria-label="Included CSV tables">
          <h3 className={styles.summaryHeading}>Included tables</h3>
          <ul className={styles.tableList}>
            {tables.map((table) => (
              <li key={table.filename} className={styles.tableItem}>
                <span className={styles.tableName}>{table.filename}</span>
                <span className={styles.rowCount}>
                  {table.rows.length} {table.rows.length === 1 ? 'row' : 'rows'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <p className={styles.note}>
          CSV files are for Excel analysis. For lossless backup and restore, use{' '}
          <strong>Back up now</strong> / <strong>Restore backup</strong> (JSON schema v4).
        </p>

        <div className={styles.buttons}>
          <button type="button" className={styles.primaryButton} onClick={handleDownloadZip}>
            Download all CSVs (.zip)
          </button>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={handleDownloadSummary}
          >
            Download daily summary (.csv)
          </button>
        </div>

        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </ModalDrawer>
  );
}
