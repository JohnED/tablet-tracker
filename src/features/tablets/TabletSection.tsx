import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmInlineButton } from '../../components/ConfirmInlineButton';
import type { Medication, TabletDoseLog } from '../../domain/entries';
import { sortByOccurredAtDesc } from '../../domain/entries';
import {
  dailyTabletTotals,
  doseLogsForDate,
  projectedTabletTotal,
  sumTabletsInWindow,
  tabletTrackerMedications,
} from '../../domain/selectors';
import { validateTabletDoseForm } from '../../domain/trackerValidation';
import type { TabletDoseFormErrors } from '../../domain/trackerValidation';
import { tabletDoseLogRepository } from '../../storage/tabletDoseLogRepository';
import {
  formatDateKey,
  formatDateTime,
  formatShortDateKey,
  isDateTimeInputValid,
  isoToDateTimeInput,
  nowForDateTimeInput,
  toIsoString,
} from '../../utils/dateTime';
import styles from './TabletSection.module.css';

type TabletSectionProps = {
  selectedDate: string;
  medications: Medication[];
  dataVersion: number;
  onEditMedication: (medication: Medication) => void;
  onDataChanged: () => void;
};

type EditDraft = {
  tablets: string;
  occurredAt: string;
  notes: string;
};

const amountFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

function formatAmount(value: number): string {
  return amountFormatter.format(value);
}

function formatPeriod(hours: number): string {
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

export function TabletSection({
  selectedDate,
  medications,
  dataVersion,
  onEditMedication,
  onDataChanged,
}: TabletSectionProps) {
  const [medicationId, setMedicationId] = useState('');
  const [tablets, setTablets] = useState('');
  const [occurredAt, setOccurredAt] = useState(nowForDateTimeInput);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<TabletDoseFormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [editErrors, setEditErrors] = useState<TabletDoseFormErrors>({});
  const [editSubmitAttempted, setEditSubmitAttempted] = useState(false);

  const logs = useMemo(() => {
    void dataVersion;
    return sortByOccurredAtDesc(tabletDoseLogRepository.list());
  }, [dataVersion]);

  const selectedMedication = medications.find((medication) => medication.id === medicationId);
  const proposedTablets = Number(tablets);
  const warningEligible =
    Boolean(selectedMedication) &&
    tablets.trim().length > 0 &&
    Number.isFinite(proposedTablets) &&
    proposedTablets > 0 &&
    isDateTimeInputValid(occurredAt);
  const projectedTotal =
    warningEligible && selectedMedication
      ? projectedTabletTotal(logs, selectedMedication, toIsoString(occurredAt), proposedTablets)
      : null;
  const limitWarning =
    selectedMedication && projectedTotal !== null && projectedTotal > selectedMedication.maxTabletsPerPeriod
      ? `${selectedMedication.name}: ${formatAmount(projectedTotal)} tablets in the last ${formatPeriod(
          selectedMedication.periodHours,
        )} — above the ${formatAmount(selectedMedication.maxTabletsPerPeriod)}-tablet limit.`
      : null;

  const dayLogs = useMemo(() => doseLogsForDate(logs, selectedDate), [logs, selectedDate]);
  const trackerRows = useMemo(
    () => dailyTabletTotals(logs, selectedDate, 30),
    [logs, selectedDate],
  );
  const trackerMedications = useMemo(() => tabletTrackerMedications(trackerRows), [trackerRows]);
  const hasTrackerData = trackerRows.some((row) => row.total > 0);
  const maxDateTime = nowForDateTimeInput();

  function handleMedicationChange(nextMedicationId: string) {
    setMedicationId(nextMedicationId);
    const medication = medications.find((item) => item.id === nextMedicationId);
    setTablets(medication ? String(medication.tabletsPerDose) : '');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);
    const nextErrors = validateTabletDoseForm(
      {
        medicationId: selectedMedication ? medicationId : '',
        tablets,
        occurredAt,
      },
      new Date(),
    );
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const medication = medications.find((item) => item.id === medicationId);
    if (!medication) return;

    const nowIso = new Date().toISOString();
    tabletDoseLogRepository.add({
      medicationId: medication.id,
      medicationName: medication.name,
      dosage: medication.dosage,
      tablets: Number(tablets),
      occurredAt: toIsoString(occurredAt),
      notes: notes.trim() ? notes.trim() : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    setOccurredAt(nowForDateTimeInput());
    setTablets(String(medication.tabletsPerDose));
    setNotes('');
    setErrors({});
    setSubmitAttempted(false);
    onDataChanged();
  }

  function startEditing(log: TabletDoseLog) {
    setEditingId(log.id);
    setEditDraft({
      tablets: String(log.tablets),
      occurredAt: isoToDateTimeInput(log.occurredAt),
      notes: log.notes ?? '',
    });
    setEditErrors({});
    setEditSubmitAttempted(false);
  }

  function cancelEditing() {
    setEditingId(null);
    setEditDraft(null);
    setEditErrors({});
    setEditSubmitAttempted(false);
  }

  function handleEditSubmit(event: FormEvent<HTMLFormElement>, log: TabletDoseLog) {
    event.preventDefault();
    if (!editDraft) return;
    setEditSubmitAttempted(true);

    const nextErrors = validateTabletDoseForm(
      {
        medicationId: log.medicationId ?? 'legacy',
        tablets: editDraft.tablets,
        occurredAt: editDraft.occurredAt,
      },
      new Date(),
    );
    delete nextErrors.medicationId;
    setEditErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const updated = tabletDoseLogRepository.update(log.id, {
      tablets: Number(editDraft.tablets),
      occurredAt: toIsoString(editDraft.occurredAt),
      notes: editDraft.notes.trim() ? editDraft.notes.trim() : undefined,
      updatedAt: new Date().toISOString(),
    });
    if (updated) {
      cancelEditing();
      onDataChanged();
    }
  }

  function handleDelete(log: TabletDoseLog) {
    if (tabletDoseLogRepository.remove(log.id)) {
      if (editingId === log.id) cancelEditing();
      onDataChanged();
    }
  }

  function warningForLog(log: TabletDoseLog): string | null {
    if (!log.medicationId) return null;
    const medication = medications.find((item) => item.id === log.medicationId);
    if (!medication) return null;

    const total = sumTabletsInWindow(logs, medication.id, log.occurredAt, medication.periodHours);
    if (total <= medication.maxTabletsPerPeriod) return null;

    return `${medication.name}: ${formatAmount(total)} tablets in the ${formatPeriod(
      medication.periodHours,
    )} ending at this dose — above the ${formatAmount(
      medication.maxTabletsPerPeriod,
    )}-tablet limit.`;
  }

  function editLimitWarning(log: TabletDoseLog, draft: EditDraft): string | null {
    if (!log.medicationId) return null;
    const medication = medications.find((item) => item.id === log.medicationId);
    if (!medication) return null;
    const value = Number(draft.tablets);
    if (!draft.tablets.trim() || !Number.isFinite(value) || value <= 0) return null;
    if (!isDateTimeInputValid(draft.occurredAt)) return null;

    const otherLogs = logs.filter((item) => item.id !== log.id);
    const total = projectedTabletTotal(otherLogs, medication, toIsoString(draft.occurredAt), value);
    if (total <= medication.maxTabletsPerPeriod) return null;

    return `${medication.name}: ${formatAmount(total)} tablets in the ${formatPeriod(
      medication.periodHours,
    )} ending at this dose — above the ${formatAmount(
      medication.maxTabletsPerPeriod,
    )}-tablet limit.`;
  }

  const hasErrors = submitAttempted && Object.keys(errors).length > 0;

  return (
    <section className={styles.section} aria-labelledby="tablet-heading">
      <div className={styles.header}>
        <h2 id="tablet-heading" className={styles.title}>
          Tablet logging
        </h2>
        <p className={styles.subtitle}>
          Log a saved medication, check the rolling limit, and review the last 30 days.
        </p>
      </div>

      {medications.length === 0 && (
        <p className={styles.callout} role="status">
          No medications saved yet. Use <strong>Add Medication</strong> in the top bar to create
          one first.
        </p>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {hasErrors && (
          <p className={styles.formError} role="alert">
            Please fix the missing or invalid information below.
          </p>
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="tablet-medication">
            Medication <span aria-hidden="true">*</span>
          </label>
          <div className={styles.selectRow}>
            <select
              id="tablet-medication"
              className={styles.select}
              value={selectedMedication ? medicationId : ''}
              onChange={(event) => handleMedicationChange(event.target.value)}
              aria-invalid={errors.medicationId ? 'true' : 'false'}
              aria-describedby={errors.medicationId ? 'tablet-medication-error' : undefined}
            >
              <option value="">Select a medication</option>
              {medications.map((medication) => (
                <option key={medication.id} value={medication.id}>
                  {medication.name} — {medication.dosage}
                </option>
              ))}
            </select>
            {selectedMedication && (
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => onEditMedication(selectedMedication)}
              >
                Edit
              </button>
            )}
          </div>
          {errors.medicationId && (
            <p id="tablet-medication-error" className={styles.error} role="alert">
              {errors.medicationId}
            </p>
          )}
        </div>

        {selectedMedication && (
          <div className={styles.medicationDetails} aria-label="Selected medication details">
            <div>
              <span className={styles.detailLabel}>Dosage</span>
              <span className={styles.detailValue}>{selectedMedication.dosage}</span>
            </div>
            <div>
              <span className={styles.detailLabel}>Schedule</span>
              <span className={styles.detailValue}>{selectedMedication.schedule}</span>
            </div>
            <div>
              <span className={styles.detailLabel}>Tablets per dose</span>
              <span className={styles.detailValue}>
                {formatAmount(selectedMedication.tabletsPerDose)}
              </span>
            </div>
            <div>
              <span className={styles.detailLabel}>Limit</span>
              <span className={styles.detailValue}>
                {formatAmount(selectedMedication.maxTabletsPerPeriod)} tablets /{' '}
                {formatPeriod(selectedMedication.periodHours)}
              </span>
            </div>
          </div>
        )}

        <div className={styles.fieldRow}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="tablet-occurred-at">
              Date and time <span aria-hidden="true">*</span>
            </label>
            <input
              id="tablet-occurred-at"
              className={styles.input}
              type="datetime-local"
              max={maxDateTime}
              value={occurredAt}
              onChange={(event) => setOccurredAt(event.target.value)}
              aria-invalid={errors.occurredAt ? 'true' : 'false'}
              aria-describedby={errors.occurredAt ? 'tablet-occurred-at-error' : undefined}
            />
            {errors.occurredAt && (
              <p id="tablet-occurred-at-error" className={styles.error} role="alert">
                {errors.occurredAt}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="tablet-tablets">
              Actual tablets taken <span aria-hidden="true">*</span>
            </label>
            <input
              id="tablet-tablets"
              className={styles.input}
              type="number"
              min="0"
              step="0.5"
              value={tablets}
              onChange={(event) => setTablets(event.target.value)}
              aria-invalid={errors.tablets ? 'true' : 'false'}
              aria-describedby={errors.tablets ? 'tablet-tablets-error' : undefined}
            />
            {errors.tablets && (
              <p id="tablet-tablets-error" className={styles.error} role="alert">
                {errors.tablets}
              </p>
            )}
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="tablet-notes">
            Notes (optional)
          </label>
          <textarea
            id="tablet-notes"
            className={styles.textarea}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            placeholder="Any extra details"
          />
        </div>

        {limitWarning && (
          <p className={styles.warning} role="alert">
            {limitWarning}
          </p>
        )}

        <div className={styles.actions}>
          <button type="submit" className={styles.button}>
            Save dose log
          </button>
        </div>
      </form>

      <section className={styles.tracker} aria-labelledby="tablet-tracker-heading">
        <div className={styles.trackerHeader}>
          <h3 id="tablet-tracker-heading" className={styles.listTitle}>
            30-day tablet tracker
          </h3>
          <span className={styles.count}>Ending {formatDateKey(selectedDate)}</span>
        </div>

        {hasTrackerData ? (
          <div className={styles.tableScroll}>
            <table className={styles.trackerTable}>
              <caption className="visually-hidden">
                Daily tablet totals per medication for the 30 days ending {formatDateKey(selectedDate)}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  {trackerMedications.map((medication) => (
                    <th key={medication.key} scope="col">
                      {medication.name}
                    </th>
                  ))}
                  <th scope="col">Total</th>
                </tr>
              </thead>
              <tbody>
                {trackerRows.map((row) => (
                  <tr
                    key={row.dateKey}
                    className={row.dateKey === selectedDate ? styles.selectedRow : undefined}
                  >
                    <th scope="row">{formatShortDateKey(row.dateKey)}</th>
                    {trackerMedications.map((medication) => {
                      const cell = row.cells.find(
                        (item) => item.medicationKey === medication.key,
                      );
                      return (
                        <td key={medication.key} className={styles.numeric}>
                          {cell ? formatAmount(cell.tablets) : '–'}
                        </td>
                      );
                    })}
                    <td className={styles.numeric}>{formatAmount(row.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className={styles.empty}>No tablet dose logs in the last 30 days.</p>
        )}
      </section>

      <div className={styles.listHeader}>
        <h3 className={styles.listTitle}>Selected day&apos;s dose logs</h3>
        <span className={styles.count}>
          {dayLogs.length} {dayLogs.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      {dayLogs.length === 0 ? (
        <p className={styles.empty}>No tablet dose logs recorded for this date.</p>
      ) : (
        <ul className={styles.list} aria-label="Tablet dose log history">
          {dayLogs.map((log) => {
            const warning = warningForLog(log);
            const isEditing = editingId === log.id && editDraft !== null;
            const hasEditErrors = editSubmitAttempted && Object.keys(editErrors).length > 0;
            const draftWarning = isEditing && editDraft ? editLimitWarning(log, editDraft) : null;

            return (
              <li key={log.id} className={styles.item}>
                {isEditing && editDraft ? (
                  <form
                    className={styles.editForm}
                    onSubmit={(event) => handleEditSubmit(event, log)}
                    noValidate
                  >
                    <p className={styles.medication}>
                      {log.medicationName} — {log.dosage}
                    </p>
                    {hasEditErrors && (
                      <p className={styles.formError} role="alert">
                        Please fix the invalid fields below.
                      </p>
                    )}

                    <div className={styles.fieldRow}>
                      <div className={styles.field}>
                        <label className={styles.label} htmlFor={`edit-tablet-time-${log.id}`}>
                          Date and time
                        </label>
                        <input
                          id={`edit-tablet-time-${log.id}`}
                          className={styles.input}
                          type="datetime-local"
                          max={maxDateTime}
                          value={editDraft.occurredAt}
                          aria-invalid={editErrors.occurredAt ? 'true' : 'false'}
                          aria-describedby={
                            editErrors.occurredAt ? `edit-tablet-time-err-${log.id}` : undefined
                          }
                          onChange={(event) =>
                            setEditDraft((current) =>
                              current ? { ...current, occurredAt: event.target.value } : current,
                            )
                          }
                        />
                        {editErrors.occurredAt && (
                          <p id={`edit-tablet-time-err-${log.id}`} className={styles.error} role="alert">
                            {editErrors.occurredAt}
                          </p>
                        )}
                      </div>

                      <div className={styles.field}>
                        <label className={styles.label} htmlFor={`edit-tablet-count-${log.id}`}>
                          Actual tablets
                        </label>
                        <input
                          id={`edit-tablet-count-${log.id}`}
                          className={styles.input}
                          type="number"
                          min="0"
                          step="0.5"
                          value={editDraft.tablets}
                          aria-invalid={editErrors.tablets ? 'true' : 'false'}
                          aria-describedby={
                            editErrors.tablets ? `edit-tablet-count-err-${log.id}` : undefined
                          }
                          onChange={(event) =>
                            setEditDraft((current) =>
                              current ? { ...current, tablets: event.target.value } : current,
                            )
                          }
                        />
                        {editErrors.tablets && (
                          <p id={`edit-tablet-count-err-${log.id}`} className={styles.error} role="alert">
                            {editErrors.tablets}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className={styles.field}>
                      <label className={styles.label} htmlFor={`edit-tablet-notes-${log.id}`}>
                        Notes
                      </label>
                      <textarea
                        id={`edit-tablet-notes-${log.id}`}
                        className={styles.textarea}
                        rows={2}
                        value={editDraft.notes}
                        onChange={(event) =>
                          setEditDraft((current) =>
                            current ? { ...current, notes: event.target.value } : current,
                          )
                        }
                      />
                    </div>

                    {draftWarning && (
                      <p className={styles.warning} role="alert">
                        {draftWarning}
                      </p>
                    )}

                    <div className={styles.itemActions}>
                      <button type="button" className={styles.secondaryButton} onClick={cancelEditing}>
                        Cancel
                      </button>
                      <button type="submit" className={styles.button}>
                        Save changes
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className={styles.itemTop}>
                      <div>
                        <p className={styles.medication}>{log.medicationName}</p>
                        <p className={styles.itemTime}>
                          <time dateTime={log.occurredAt}>{formatDateTime(log.occurredAt)}</time>
                        </p>
                      </div>
                      <div className={styles.itemBadges}>
                        {log.legacy && <span className={styles.legacyBadge}>Legacy</span>}
                        <span className={styles.dose}>
                          {formatAmount(log.tablets)} {log.tablets === 1 ? 'tablet' : 'tablets'}
                        </span>
                      </div>
                    </div>
                    <p className={styles.dosageLine}>
                      Dosage: {log.dosage}
                      {log.legacy ? ' · Legacy entry counted as 1 tablet' : ''}
                    </p>
                    {log.notes && <p className={styles.notes}>{log.notes}</p>}
                    {warning && (
                      <p className={styles.itemWarning} role="status">
                        {warning}
                      </p>
                    )}
                    <div className={styles.itemActions}>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => startEditing(log)}
                      >
                        Edit
                      </button>
                      <ConfirmInlineButton
                        label="Delete"
                        ariaLabel={`Delete ${log.medicationName} dose log from ${formatDateTime(
                          log.occurredAt,
                        )}`}
                        confirmMessage="Delete this tablet dose log?"
                        onConfirm={() => handleDelete(log)}
                      />
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
