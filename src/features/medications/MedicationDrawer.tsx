import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Medication } from '../../domain/entries';
import { medicationRepository } from '../../storage/medicationRepository';
import styles from './MedicationDrawer.module.css';

type MedicationDrawerProps = {
  onClose: () => void;
  onSaved: (medication: Medication) => void;
};

type FormState = {
  name: string;
  dosage: string;
  schedule: string;
  tabletsPerDose: string;
  maxTabletsPerPeriod: string;
  periodHours: string;
};

type FormErrors = Partial<Record<keyof FormState, string>>;

const EMPTY_FORM: FormState = {
  name: '',
  dosage: '',
  schedule: '',
  tabletsPerDose: '',
  maxTabletsPerPeriod: '',
  periodHours: '',
};

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {};

  if (!form.name.trim()) errors.name = 'Medication name is required.';
  if (!form.dosage.trim()) errors.dosage = 'Dosage is required.';
  if (!form.schedule.trim()) errors.schedule = 'Schedule is required.';

  const tabletsPerDose = Number(form.tabletsPerDose);
  if (!form.tabletsPerDose.trim()) {
    errors.tabletsPerDose = 'Tablets per dose is required.';
  } else if (!Number.isFinite(tabletsPerDose) || tabletsPerDose <= 0) {
    errors.tabletsPerDose = 'Enter a positive number of tablets per dose.';
  }

  const maxTablets = Number(form.maxTabletsPerPeriod);
  if (!form.maxTabletsPerPeriod.trim()) {
    errors.maxTabletsPerPeriod = 'Maximum tablets per period is required.';
  } else if (!Number.isFinite(maxTablets) || maxTablets <= 0) {
    errors.maxTabletsPerPeriod = 'Enter a positive maximum number of tablets.';
  }

  const periodHours = Number(form.periodHours);
  if (!form.periodHours.trim()) {
    errors.periodHours = 'Period length is required.';
  } else if (!Number.isInteger(periodHours) || periodHours <= 0) {
    errors.periodHours = 'Enter a whole number of hours greater than zero.';
  }

  if (
    !errors.tabletsPerDose &&
    !errors.maxTabletsPerPeriod &&
    Number.isFinite(tabletsPerDose) &&
    Number.isFinite(maxTablets) &&
    maxTablets < tabletsPerDose
  ) {
    errors.maxTabletsPerPeriod = 'The maximum must be at least the tablets per dose.';
  }

  return errors;
}

export function MedicationDrawer({ onClose, onSaved }: MedicationDrawerProps) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => nameRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  function setField<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const now = new Date().toISOString();
    const saved = medicationRepository.add({
      name: form.name.trim(),
      dosage: form.dosage.trim(),
      schedule: form.schedule.trim(),
      tabletsPerDose: Number(form.tabletsPerDose),
      maxTabletsPerPeriod: Number(form.maxTabletsPerPeriod),
      periodHours: Number(form.periodHours),
      createdAt: now,
      updatedAt: now,
    });

    onSaved(saved);
  }

  const hasErrors = submitAttempted && Object.keys(errors).length > 0;

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="medication-drawer-title"
      >
        <div className={styles.header}>
          <div>
            <h2 id="medication-drawer-title" className={styles.title}>
              Add Medication
            </h2>
            <p className={styles.subtitle}>
              Save the dose and limit so tablet logging can check it later.
            </p>
          </div>
          <button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {hasErrors && (
            <p className={styles.formError} role="alert">
              Please fix the missing or invalid information below.
            </p>
          )}

          <div className={styles.field}>
            <label className={styles.label} htmlFor="medication-name">
              Medication name <span aria-hidden="true">*</span>
            </label>
            <input
              ref={nameRef}
              id="medication-name"
              className={styles.input}
              type="text"
              value={form.name}
              onChange={(event) => setField('name', event.target.value)}
              placeholder="e.g. Ibuprofen"
              aria-invalid={errors.name ? 'true' : 'false'}
              aria-describedby={errors.name ? 'medication-name-error' : undefined}
            />
            {errors.name && (
              <p id="medication-name-error" className={styles.error} role="alert">
                {errors.name}
              </p>
            )}
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="medication-dosage">
                Dosage <span aria-hidden="true">*</span>
              </label>
              <input
                id="medication-dosage"
                className={styles.input}
                type="text"
                value={form.dosage}
                onChange={(event) => setField('dosage', event.target.value)}
                placeholder="e.g. 200 mg"
                aria-invalid={errors.dosage ? 'true' : 'false'}
                aria-describedby={errors.dosage ? 'medication-dosage-error' : undefined}
              />
              {errors.dosage && (
                <p id="medication-dosage-error" className={styles.error} role="alert">
                  {errors.dosage}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="medication-schedule">
                Schedule <span aria-hidden="true">*</span>
              </label>
              <input
                id="medication-schedule"
                className={styles.input}
                type="text"
                value={form.schedule}
                onChange={(event) => setField('schedule', event.target.value)}
                placeholder="e.g. Every 6 hours"
                aria-invalid={errors.schedule ? 'true' : 'false'}
                aria-describedby={errors.schedule ? 'medication-schedule-error' : undefined}
              />
              {errors.schedule && (
                <p id="medication-schedule-error" className={styles.error} role="alert">
                  {errors.schedule}
                </p>
              )}
            </div>
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="medication-tablets-per-dose">
                Tablets per dose <span aria-hidden="true">*</span>
              </label>
              <input
                id="medication-tablets-per-dose"
                className={styles.input}
                type="number"
                min="0"
                step="0.5"
                value={form.tabletsPerDose}
                onChange={(event) => setField('tabletsPerDose', event.target.value)}
                placeholder="e.g. 1"
                aria-invalid={errors.tabletsPerDose ? 'true' : 'false'}
                aria-describedby={
                  errors.tabletsPerDose ? 'medication-tablets-per-dose-error' : undefined
                }
              />
              {errors.tabletsPerDose && (
                <p id="medication-tablets-per-dose-error" className={styles.error} role="alert">
                  {errors.tabletsPerDose}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="medication-max-tablets">
                Max tablets per period <span aria-hidden="true">*</span>
              </label>
              <input
                id="medication-max-tablets"
                className={styles.input}
                type="number"
                min="0"
                step="0.5"
                value={form.maxTabletsPerPeriod}
                onChange={(event) => setField('maxTabletsPerPeriod', event.target.value)}
                placeholder="e.g. 8"
                aria-invalid={errors.maxTabletsPerPeriod ? 'true' : 'false'}
                aria-describedby={
                  errors.maxTabletsPerPeriod ? 'medication-max-tablets-error' : undefined
                }
              />
              {errors.maxTabletsPerPeriod && (
                <p id="medication-max-tablets-error" className={styles.error} role="alert">
                  {errors.maxTabletsPerPeriod}
                </p>
              )}
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="medication-period-hours">
              Period length in hours <span aria-hidden="true">*</span>
            </label>
            <input
              id="medication-period-hours"
              className={styles.input}
              type="number"
              min="1"
              step="1"
              value={form.periodHours}
              onChange={(event) => setField('periodHours', event.target.value)}
              placeholder="e.g. 24"
              aria-invalid={errors.periodHours ? 'true' : 'false'}
              aria-describedby={
                errors.periodHours
                  ? 'medication-period-hours-error medication-period-hours-help'
                  : 'medication-period-hours-help'
              }
            />
            <p id="medication-period-hours-help" className={styles.help}>
              The rolling window used to check the maximum tablets per period.
            </p>
            {errors.periodHours && (
              <p id="medication-period-hours-error" className={styles.error} role="alert">
                {errors.periodHours}
              </p>
            )}
          </div>

          <div className={styles.actions}>
            <button type="button" className={styles.cancelButton} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={styles.saveButton}>
              Save medication
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
