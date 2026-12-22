import { useState } from 'react';
import type { FormEvent } from 'react';
import type { PainCheckIn, PainLevel } from '../../domain/entries';
import {
  getPainScaleEntry,
  isPainLevel,
  PAIN_SCALE,
  sortByStartedAtDesc,
} from '../../domain/entries';
import { dailyPainStats, findOpenCheckInsToClose, painCheckInsForDate } from '../../domain/selectors';
import { painCheckInRepository } from '../../storage/painCheckInRepository';
import {
  formatDateKey,
  formatDateTime,
  formatShortDateKey,
  isDateTimeInputValid,
  nowForDateTimeInput,
  toIsoString,
} from '../../utils/dateTime';
import styles from './PainSection.module.css';

type PainSectionProps = {
  selectedDate: string;
  dataVersion: number;
  onDataChanged: () => void;
};

type FormErrors = {
  startedAt?: string;
  painLevel?: string;
  endedAt?: string;
};

function validate(startedAt: string, painLevel: string, endedAt: string): FormErrors {
  const errors: FormErrors = {};

  if (!startedAt.trim()) {
    errors.startedAt = 'Start date and time is required.';
  } else if (!isDateTimeInputValid(startedAt)) {
    errors.startedAt = 'Enter a valid start date and time.';
  }

  if (!painLevel.trim()) {
    errors.painLevel = 'Pain level is required.';
  } else if (!isPainLevel(Number(painLevel))) {
    errors.painLevel = 'Select a pain level from 1 to 10.';
  }

  if (endedAt.trim()) {
    if (!isDateTimeInputValid(endedAt)) {
      errors.endedAt = 'Enter a valid end date and time.';
    } else if (
      isDateTimeInputValid(startedAt) &&
      new Date(endedAt).getTime() < new Date(startedAt).getTime()
    ) {
      errors.endedAt = 'End date and time must be at or after the start.';
    }
  }

  return errors;
}

export function PainSection({ selectedDate, dataVersion, onDataChanged }: PainSectionProps) {
  const [checkIns, setCheckIns] = useState<PainCheckIn[]>(() =>
    sortByStartedAtDesc(painCheckInRepository.list()),
  );
  const [syncedVersion, setSyncedVersion] = useState(dataVersion);
  const [startedAt, setStartedAt] = useState(nowForDateTimeInput);
  const [painLevel, setPainLevel] = useState('');
  const [startNote, setStartNote] = useState('');
  const [endedAt, setEndedAt] = useState('');
  const [endNote, setEndNote] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  if (syncedVersion !== dataVersion) {
    setSyncedVersion(dataVersion);
    setCheckIns(sortByStartedAtDesc(painCheckInRepository.list()));
  }

  const selectedScale = painLevel.trim() ? getPainScaleEntry(Number(painLevel)) : undefined;
  const dayCheckIns = painCheckInsForDate(checkIns, selectedDate);
  const painStats = dailyPainStats(checkIns, selectedDate, 30);
  const hasPainData = painStats.some((stat) => stat.count > 0);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);
    const nextErrors = validate(startedAt, painLevel, endedAt);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const saved = painCheckInRepository.add({
      startedAt: toIsoString(startedAt),
      endedAt: endedAt.trim() ? toIsoString(endedAt) : undefined,
      painLevel: Number(painLevel) as PainLevel,
      startNote: startNote.trim() ? startNote.trim() : undefined,
      endNote: endedAt.trim() && endNote.trim() ? endNote.trim() : undefined,
      createdAt: new Date().toISOString(),
    });

    for (const checkIn of findOpenCheckInsToClose(painCheckInRepository.list(), saved.startedAt)) {
      painCheckInRepository.update(checkIn.id, { endedAt: saved.startedAt });
    }

    setCheckIns(sortByStartedAtDesc(painCheckInRepository.list()));
    setStartedAt(nowForDateTimeInput());
    setPainLevel('');
    setStartNote('');
    setEndedAt('');
    setEndNote('');
    setErrors({});
    setSubmitAttempted(false);
    onDataChanged();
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
        <h3 className={styles.listTitle}>Selected day's check-ins</h3>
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
            return (
              <li key={checkIn.id} className={styles.item}>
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
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
