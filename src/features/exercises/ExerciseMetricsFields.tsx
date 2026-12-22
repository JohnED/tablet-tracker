import type { DurationUnit, ExerciseValidationErrors } from '../../domain/exerciseTypes';
import styles from './ExerciseDrawer.module.css';

type ExerciseMetricsFieldsProps = {
  sets: string;
  repetitions: string;
  durationValue: string;
  durationUnit: DurationUnit;
  restSeconds: string;
  resistance: string;
  errors: ExerciseValidationErrors;
  onChangeField: (
    field: 'sets' | 'repetitions' | 'durationValue' | 'restSeconds' | 'resistance',
    value: string,
  ) => void;
  onUnitChange: (unit: DurationUnit) => void;
};

export function ExerciseMetricsFields({
  sets,
  repetitions,
  durationValue,
  durationUnit,
  restSeconds,
  resistance,
  errors,
  onChangeField,
  onUnitChange,
}: ExerciseMetricsFieldsProps) {
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.label}>Target metrics (optional)</legend>
      <div className={styles.fieldRow}>
        <div className={styles.field}>
          <label className={styles.subLabel} htmlFor="exercise-sets">
            Sets
          </label>
          <input
            id="exercise-sets"
            className={styles.input}
            type="number"
            min="1"
            step="1"
            value={sets}
            onChange={(event) => onChangeField('sets', event.target.value)}
            placeholder="e.g. 3"
            aria-invalid={errors.sets ? 'true' : 'false'}
            aria-describedby={errors.sets ? 'exercise-sets-error' : undefined}
          />
          {errors.sets && (
            <p id="exercise-sets-error" className={styles.error} role="alert">
              {errors.sets}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.subLabel} htmlFor="exercise-repetitions">
            Repetitions
          </label>
          <input
            id="exercise-repetitions"
            className={styles.input}
            type="number"
            min="1"
            step="1"
            value={repetitions}
            onChange={(event) => onChangeField('repetitions', event.target.value)}
            placeholder="e.g. 12"
            aria-invalid={errors.repetitions ? 'true' : 'false'}
            aria-describedby={errors.repetitions ? 'exercise-repetitions-error' : undefined}
          />
          {errors.repetitions && (
            <p id="exercise-repetitions-error" className={styles.error} role="alert">
              {errors.repetitions}
            </p>
          )}
        </div>
      </div>

      <div className={styles.field}>
        <label className={styles.subLabel} htmlFor="exercise-duration">
          Duration
        </label>
        <div className={styles.durationRow}>
          <input
            id="exercise-duration"
            className={styles.input}
            type="number"
            min="0"
            step="any"
            value={durationValue}
            onChange={(event) => onChangeField('durationValue', event.target.value)}
            placeholder={durationUnit === 'minutes' ? 'e.g. 2' : 'e.g. 45'}
            aria-invalid={errors.duration ? 'true' : 'false'}
            aria-describedby={errors.duration ? 'exercise-duration-error' : undefined}
          />
          <div className={styles.unitToggle} role="group" aria-label="Duration unit">
            <button
              type="button"
              className={`${styles.unitButton} ${
                durationUnit === 'seconds' ? styles.unitActive : ''
              }`}
              aria-pressed={durationUnit === 'seconds'}
              onClick={() => onUnitChange('seconds')}
            >
              sec
            </button>
            <button
              type="button"
              className={`${styles.unitButton} ${
                durationUnit === 'minutes' ? styles.unitActive : ''
              }`}
              aria-pressed={durationUnit === 'minutes'}
              onClick={() => onUnitChange('minutes')}
            >
              min
            </button>
          </div>
        </div>
        {errors.duration && (
          <p id="exercise-duration-error" className={styles.error} role="alert">
            {errors.duration}
          </p>
        )}
      </div>

      <div className={styles.fieldRow}>
        <div className={styles.field}>
          <label className={styles.subLabel} htmlFor="exercise-rest">
            Rest (seconds)
          </label>
          <input
            id="exercise-rest"
            className={styles.input}
            type="number"
            min="0"
            step="any"
            value={restSeconds}
            onChange={(event) => onChangeField('restSeconds', event.target.value)}
            placeholder="e.g. 60"
            aria-invalid={errors.restSeconds ? 'true' : 'false'}
            aria-describedby={errors.restSeconds ? 'exercise-rest-error' : undefined}
          />
          {errors.restSeconds && (
            <p id="exercise-rest-error" className={styles.error} role="alert">
              {errors.restSeconds}
            </p>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.subLabel} htmlFor="exercise-resistance">
            Resistance
          </label>
          <input
            id="exercise-resistance"
            className={styles.input}
            type="text"
            value={resistance}
            onChange={(event) => onChangeField('resistance', event.target.value)}
            placeholder="e.g. Green band"
          />
        </div>
      </div>
    </fieldset>
  );
}
