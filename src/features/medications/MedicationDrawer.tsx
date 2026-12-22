import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmInlineButton } from '../../components/ConfirmInlineButton';
import { ModalDrawer } from '../../components/ModalDrawer';
import type { Medication } from '../../domain/entries';
import { validateMedicationForm } from '../../domain/trackerValidation';
import type { MedicationFormErrors, MedicationFormInput } from '../../domain/trackerValidation';
import { medicationRepository } from '../../storage/medicationRepository';
import styles from './MedicationDrawer.module.css';

type MedicationDrawerProps = {
  medication?: Medication;
  onClose: () => void;
  onSaved: (medication: Medication) => void;
  onDelete?: (medication: Medication) => void;
};

function buildInitialForm(medication?: Medication): MedicationFormInput {
  if (!medication) {
    return {
      name: '',
      dosage: '',
      schedule: '',
      tabletsPerDose: '',
      maxTabletsPerPeriod: '',
      periodHours: '',
    };
  }
  return {
    name: medication.name,
    dosage: medication.dosage,
    schedule: medication.schedule,
    tabletsPerDose: String(medication.tabletsPerDose),
    maxTabletsPerPeriod: String(medication.maxTabletsPerPeriod),
    periodHours: String(medication.periodHours),
  };
}

export function MedicationDrawer({
  medication,
  onClose,
  onSaved,
  onDelete,
}: MedicationDrawerProps) {
  const isEditing = Boolean(medication);
  const [form, setForm] = useState<MedicationFormInput>(() => buildInitialForm(medication));
  const [errors, setErrors] = useState<MedicationFormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  function setField<K extends keyof MedicationFormInput>(field: K, value: MedicationFormInput[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);
    const nextErrors = validateMedicationForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const now = new Date().toISOString();
    if (medication) {
      const updated = medicationRepository.update(medication.id, {
        name: form.name.trim(),
        dosage: form.dosage.trim(),
        schedule: form.schedule.trim(),
        tabletsPerDose: Number(form.tabletsPerDose),
        maxTabletsPerPeriod: Number(form.maxTabletsPerPeriod),
        periodHours: Number(form.periodHours),
        updatedAt: now,
      });
      if (updated) onSaved(updated);
      return;
    }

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
    <ModalDrawer
      titleId="medication-drawer-title"
      title={isEditing ? 'Edit Medication' : 'Add Medication'}
      subtitle={
        isEditing
          ? 'Updates apply to future dose defaults and limit checks; past logs keep their saved snapshots.'
          : 'Save the dose and limit so tablet logging can check it later.'
      }
      initialFocusRef={nameRef}
      onClose={onClose}
    >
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

        {medication && onDelete && (
          <div className={styles.deleteBox}>
            <ConfirmInlineButton
              label="Delete medication"
              confirmMessage="Remove this medication from future logging? Existing tablet logs stay in history."
              onConfirm={() => onDelete(medication)}
            />
          </div>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.cancelButton} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.saveButton}>
            {isEditing ? 'Save changes' : 'Save medication'}
          </button>
        </div>
      </form>
    </ModalDrawer>
  );
}
