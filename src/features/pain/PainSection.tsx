import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmInlineButton } from '../../components/ConfirmInlineButton';
import type { PainCheckIn, PainLevel } from '../../domain/entries';
import {
  getPainScaleEntry,
  PAIN_SCALE,
  sortByStartedAtDesc,
} from '../../domain/entries';
import { dailyPainStats, findOpenCheckInsToClose, painCheckInsForDate } from '../../domain/selectors';
import { validatePainCheckInForm } from '../../domain/trackerValidation';
import type { PainCheckInFormErrors } from '../../domain/trackerValidation';
import { painCheckInRepository } from '../../storage/painCheckInRepository';
import {
  formatDateKey,
  formatDateTime,
  formatShortDateKey,
  isoToDateTimeInput,
  nowForDateTimeInput,
  toIsoString,
} from '../../utils/dateTime';
import styles from './PainSection.module.css';

type PainSectionProps = {
  selectedDate: string;
  dataVersion: number;
  onDataChanged: () => void;
};

type EditDraft = {
  startedAt: string;
  painLevel: string;
  startNote: string;
  endedAt: string;
  endNote: string;
};

export function PainSection({ selectedDate, dataVersion, onDataChanged }: PainSectionProps) {
  const [startedAt, setStartedAt] = useState(nowForDateTimeInput);
  const [painLevel, setPainLevel] = useState('');
  const [startNote, setStartNote] = useState('');
  const [endedAt, setEndedAt] = useState('');
  const [endNote, setEndNote] = useState('');
  const [errors, setErrors] = useState<PainCheckInFormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [editErrors, setEditErrors] = useState<PainCheckInFormErrors>({});
  const [editSubmitAttempted, setEditSubmitAttempted] = useState(false);

  const checkIns = useMemo(() => {
    void dataVersion;
    return sortByStartedAtDesc(painCheckInRepository.list());
  }, [dataVersion]);

  const selectedScale = painLevel.trim() ? getPainScaleEntry(Number(painLevel)) : undefined;
  const dayCheckIns = useMemo(
    () => painCheckInsForDate(checkIns, selectedDate),
    [checkIns, selectedDate],
  );
  const painStats = useMemo(
    () => dailyPainStats(checkIns, selectedDate, 30),
    [checkIns, selectedDate],
  );
  const hasPainData = painStats.some((stat) => stat.count > 0);
  const maxDateTime = nowForDateTimeInput();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);
    const nextErrors = validatePainCheckInForm({ startedAt, painLevel, endedAt }, new Date());
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const nowIso = new Date().toISOString();
    const saved = painCheckInRepository.add({
      startedAt: toIsoString(startedAt),
      endedAt: endedAt.trim() ? toIsoString(endedAt) : undefined,
      painLevel: Number(painLevel) as PainLevel,
      startNote: startNote.trim() ? startNote.trim() : undefined,
      endNote: endedAt.trim() && endNote.trim() ? endNote.trim() : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    const toClose = findOpenCheckInsToClose(checkIns, saved.startedAt);
    if (toClose.length > 0) {
      painCheckInRepository.updateMany(
        toClose.map((checkIn) => ({
          id: checkIn.id,
          changes: { endedAt: saved.startedAt, updatedAt: nowIso },
        })),
      );
    }

    setStartedAt(nowForDateTimeInput());
    setPainLevel('');
    setStartNote('');
    setEndedAt('');
    setEndNote('');
    setErrors({});
    setSubmitAttempted(false);
    onDataChanged();
  }

  function startEditing(checkIn: PainCheckIn) {
    setEditingId(checkIn.id);
    setEditDraft({
      startedAt: isoToDateTimeInput(checkIn.startedAt),
      painLevel: String(checkIn.painLevel),
      startNote: checkIn.startNote ?? '',
      endedAt: checkIn.endedAt ? isoToDateTimeInput(checkIn.endedAt) : '',
      endNote: checkIn.endNote ?? '',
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

  function handleEditSubmit(event: FormEvent<HTMLFormElement>, checkIn: PainCheckIn) {
    event.preventDefault();
    if (!editDraft) return;
    setEditSubmitAttempted(true);
    const nextErrors = validatePainCheckInForm(
      {
        startedAt: editDraft.startedAt,
        painLevel: editDraft.painLevel,
        endedAt: editDraft.endedAt,
      },
      new Date(),
    );
    setEditErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const updated = painCheckInRepository.update(checkIn.id, {
      startedAt: toIsoString(editDraft.startedAt),
      endedAt: editDraft.endedAt.trim() ? toIsoString(editDraft.endedAt) : undefined,
      painLevel: Number(editDraft.painLevel) as PainLevel,
      startNote: editDraft.startNote.trim() ? editDraft.startNote.trim() : undefined,
      endNote:
        editDraft.endedAt.trim() && editDraft.endNote.trim() ? editDraft.endNote.trim() : undefined,
      updatedAt: new Date().toISOString(),
    });
    if (updated) {
      cancelEditing();
      onDataChanged();
    }
  }

  function handleDelete(checkIn: PainCheckIn) {
    if (painCheckInRepository.remove(checkIn.id)) {
      if (editingId === checkIn.id) cancelEditing();
      onDataChanged();
    }
  }

  const hasErrors = submitAttempted && Object.keys(errors).length > 0;

  return (
    <section className={styles.section} aria-labelledby="pain-heading">
      <div className={styles.header}>
        <h2 id="pain-heading" className={styles.title}>
          Pain check-in
        </h2>
        <p className={styles.subtitle}>
          Record pain from 1 to 10, add an optional end time, and review the last 30 days.
        </p>
      </div>

      <section className={styles.tracker} aria-labelledby="pain-tracker-heading">
        <div className={styles.trackerHeader}>
          <h3 id="pain-tracker-heading" className={styles.listTitle}>
            30-day pain tracker
          </h3>
          <span className={styles.count}>Ending {formatDateKey(selectedDate)}</span>
        </div>

        {!hasPainData && (
          <p className={styles.trackerNote}>No pain check-ins in this 30-day window.</p>
        )}

        <div className={styles.trackerList}>
          {painStats.map((stat) => (
            <div key={stat.dateKey} className={styles.trackerRow}>
              <span className={styles.trackerDate}>{formatShortDateKey(stat.dateKey)}</span>
              {stat.average === null ? (
                <span className={styles.trackerEmpty}>—</span>
              ) : (
                <>
                  <span className={styles.trackerTrack} aria-hidden="true">
                    <span
                      className={styles.averageBar}
                      style={{ width: `${stat.average * 10}%` }}
                    />
                    <span
                      className={styles.averageMarker}
                      style={{ left: `${stat.average * 10}%` }}
                      title={`Average ${stat.average}`}
                    />
                    <span
                      className={styles.maxMarker}
                      style={{ left: `${(stat.maximum ?? 0) * 10}%` }}
                      title={`Maximum ${stat.maximum}`}
                    >
                      ▲
                    </span>
                  </span>
                  <span className={styles.trackerValues}>
                    Avg {stat.average.toFixed(1)} · Max {stat.maximum}
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      </section>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {hasErrors && (
          <p className={styles.formError} role="alert">
            Please fix the missing or invalid information below.
          </p>
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="pain-started-at">
            Start date and time <span aria-hidden="true">*</span>
          </label>
          <input
            id="pain-started-at"
            className={styles.input}
            type="datetime-local"
            max={maxDateTime}
            value={startedAt}
            onChange={(event) => setStartedAt(event.target.value)}
            aria-invalid={errors.startedAt ? 'true' : 'false'}
            aria-describedby={
              errors.startedAt ? 'pain-started-at-error pain-started-at-help' : 'pain-started-at-help'
            }
          />
          <p id="pain-started-at-help" className={styles.help}>
            Defaults to now. Change it to log a retrospective check-in.
          </p>
          {errors.startedAt && (
            <p id="pain-started-at-error" className={styles.error} role="alert">
              {errors.startedAt}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="pain-level">
            Pain level (1–10) <span aria-hidden="true">*</span>
          </label>
          <select
            id="pain-level"
            className={styles.select}
            value={painLevel}
            onChange={(event) => setPainLevel(event.target.value)}
            aria-invalid={errors.painLevel ? 'true' : 'false'}
            aria-describedby={errors.painLevel ? 'pain-level-error' : undefined}
          >
            <option value="">Select a level</option>
            {PAIN_SCALE.map((entry) => (
              <option key={entry.level} value={entry.level}>
                {entry.level} — {entry.term}
              </option>
            ))}
          </select>
          {errors.painLevel && (
            <p id="pain-level-error" className={styles.error} role="alert">
              {errors.painLevel}
            </p>
          )}
          {selectedScale ? (
            <div className={styles.levelSummary}>
              <p className={styles.levelTerm}>
                {selectedScale.level} — {selectedScale.term}
              </p>
              <p className={styles.levelDescription}>{selectedScale.description}</p>
            </div>
          ) : (
            <p className={styles.help}>Select the level that best matches your pain.</p>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="pain-start-note">
            Start note (optional)
          </label>
          <textarea
            id="pain-start-note"
            className={styles.textarea}
            value={startNote}
            onChange={(event) => setStartNote(event.target.value)}
            rows={2}
            placeholder="Where is the pain? What were you doing?"
          />
        </div>

        <div className={styles.fieldRow}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="pain-ended-at">
              End date and time (optional)
            </label>
            <input
              id="pain-ended-at"
              className={styles.input}
              type="datetime-local"
              max={maxDateTime}
              value={endedAt}
              onChange={(event) => setEndedAt(event.target.value)}
              aria-invalid={errors.endedAt ? 'true' : 'false'}
              aria-describedby={errors.endedAt ? 'pain-ended-at-error' : undefined}
            />
            {errors.endedAt && (
              <p id="pain-ended-at-error" className={styles.error} role="alert">
                {errors.endedAt}
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="pain-end-note">
              End-time note (optional)
            </label>
            <textarea
              id="pain-end-note"
              className={styles.textarea}
              value={endNote}
              onChange={(event) => setEndNote(event.target.value)}
              rows={2}
              disabled={!endedAt.trim()}
              placeholder="How did it end?"
            />
            <p className={styles.help}>Available when an end time is set.</p>
          </div>
        </div>

        <div className={styles.actions}>
          <button type="submit" className={styles.button}>
            Save pain check-in
          </button>
        </div>
      </form>

      <div className={styles.listHeader}>
        <h3 className={styles.listTitle}>Selected day&apos;s check-ins</h3>
        <span className={styles.count}>
          {dayCheckIns.length} {dayCheckIns.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      {dayCheckIns.length === 0 ? (
        <p className={styles.empty}>No pain check-ins recorded for this date.</p>
      ) : (
        <ul className={styles.list} aria-label="Pain check-in history">
          {dayCheckIns.map((checkIn) => {
            const scale = getPainScaleEntry(checkIn.painLevel);
            const isEditing = editingId === checkIn.id && editDraft !== null;
            const hasEditErrors = editSubmitAttempted && Object.keys(editErrors).length > 0;

            return (
              <li key={checkIn.id} className={styles.item}>
                {isEditing && editDraft ? (
                  <form
                    className={styles.editForm}
                    onSubmit={(event) => handleEditSubmit(event, checkIn)}
                    noValidate
                  >
                    {hasEditErrors && (
                      <p className={styles.formError} role="alert">
                        Please fix the invalid fields below.
                      </p>
                    )}

                    <div className={styles.fieldRow}>
                      <div className={styles.field}>
                        <label className={styles.label} htmlFor={`edit-pain-start-${checkIn.id}`}>
                          Start date and time
                        </label>
                        <input
                          id={`edit-pain-start-${checkIn.id}`}
                          className={styles.input}
                          type="datetime-local"
                          max={maxDateTime}
                          value={editDraft.startedAt}
                          aria-invalid={editErrors.startedAt ? 'true' : 'false'}
                          aria-describedby={
                            editErrors.startedAt ? `edit-pain-start-err-${checkIn.id}` : undefined
                          }
                          onChange={(event) =>
                            setEditDraft((current) =>
                              current ? { ...current, startedAt: event.target.value } : current,
                            )
                          }
                        />
                        {editErrors.startedAt && (
                          <p id={`edit-pain-start-err-${checkIn.id}`} className={styles.error} role="alert">
                            {editErrors.startedAt}
                          </p>
                        )}
                      </div>

                      <div className={styles.field}>
                        <label className={styles.label} htmlFor={`edit-pain-level-${checkIn.id}`}>
                          Pain level (1–10)
                        </label>
                        <select
                          id={`edit-pain-level-${checkIn.id}`}
                          className={styles.select}
                          value={editDraft.painLevel}
                          aria-invalid={editErrors.painLevel ? 'true' : 'false'}
                          aria-describedby={
                            editErrors.painLevel ? `edit-pain-level-err-${checkIn.id}` : undefined
                          }
                          onChange={(event) =>
                            setEditDraft((current) =>
                              current ? { ...current, painLevel: event.target.value } : current,
                            )
                          }
                        >
                          {PAIN_SCALE.map((entry) => (
                            <option key={entry.level} value={entry.level}>
                              {entry.level} — {entry.term}
                            </option>
                          ))}
                        </select>
                        {editErrors.painLevel && (
                          <p id={`edit-pain-level-err-${checkIn.id}`} className={styles.error} role="alert">
                            {editErrors.painLevel}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className={styles.field}>
                      <label className={styles.label} htmlFor={`edit-pain-start-note-${checkIn.id}`}>
                        Start note
                      </label>
                      <textarea
                        id={`edit-pain-start-note-${checkIn.id}`}
                        className={styles.textarea}
                        rows={2}
                        value={editDraft.startNote}
                        onChange={(event) =>
                          setEditDraft((current) =>
                            current ? { ...current, startNote: event.target.value } : current,
                          )
                        }
                      />
                    </div>

                    <div className={styles.fieldRow}>
                      <div className={styles.field}>
                        <label className={styles.label} htmlFor={`edit-pain-end-${checkIn.id}`}>
                          End date and time
                        </label>
                        <input
                          id={`edit-pain-end-${checkIn.id}`}
                          className={styles.input}
                          type="datetime-local"
                          max={maxDateTime}
                          value={editDraft.endedAt}
                          aria-invalid={editErrors.endedAt ? 'true' : 'false'}
                          aria-describedby={
                            editErrors.endedAt ? `edit-pain-end-err-${checkIn.id}` : undefined
                          }
                          onChange={(event) =>
                            setEditDraft((current) =>
                              current ? { ...current, endedAt: event.target.value } : current,
                            )
                          }
                        />
                        {editErrors.endedAt && (
                          <p id={`edit-pain-end-err-${checkIn.id}`} className={styles.error} role="alert">
                            {editErrors.endedAt}
                          </p>
                        )}
                      </div>

                      <div className={styles.field}>
                        <label className={styles.label} htmlFor={`edit-pain-end-note-${checkIn.id}`}>
                          End note
                        </label>
                        <textarea
                          id={`edit-pain-end-note-${checkIn.id}`}
                          className={styles.textarea}
                          rows={2}
                          disabled={!editDraft.endedAt.trim()}
                          value={editDraft.endNote}
                          onChange={(event) =>
                            setEditDraft((current) =>
                              current ? { ...current, endNote: event.target.value } : current,
                            )
                          }
                        />
                      </div>
                    </div>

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
                        <p className={styles.itemTime}>
                          <time dateTime={checkIn.startedAt}>{formatDateTime(checkIn.startedAt)}</time>
                        </p>
                        <p className={styles.term}>
                          {checkIn.painLevel}/10 · {scale?.term ?? 'Unknown level'}
                        </p>
                      </div>
                      <div className={styles.itemBadges}>
                        {checkIn.legacy && <span className={styles.legacyBadge}>Legacy</span>}
                        {!checkIn.endedAt && <span className={styles.openBadge}>Open</span>}
                      </div>
                    </div>

                    {checkIn.startNote && <p className={styles.notes}>{checkIn.startNote}</p>}

                    {checkIn.endedAt && (
                      <div className={styles.endBlock}>
                        <p className={styles.endLabel}>
                          Ended{' '}
                          <time dateTime={checkIn.endedAt}>{formatDateTime(checkIn.endedAt)}</time>
                        </p>
                        {checkIn.endNote && <p className={styles.notes}>{checkIn.endNote}</p>}
                      </div>
                    )}

                    <div className={styles.itemActions}>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => startEditing(checkIn)}
                      >
                        {checkIn.endedAt ? 'Edit' : 'Edit / Close'}
                      </button>
                      <ConfirmInlineButton
                        label="Delete"
                        ariaLabel={`Delete pain check-in from ${formatDateTime(checkIn.startedAt)}`}
                        confirmMessage="Delete this pain check-in?"
                        onConfirm={() => handleDelete(checkIn)}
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
