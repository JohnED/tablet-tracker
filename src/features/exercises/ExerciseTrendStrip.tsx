import { useId, useMemo, useState } from 'react';
import {
  ALL_EXERCISES_FILTER,
  describeExerciseTrendDay,
  getExerciseFilterOptions,
  getExerciseTrendDays,
  resolveTrendEndDate,
} from '../../domain/exerciseSummary';
import type { ExerciseTrendDay } from '../../domain/exerciseSummary';
import type { DateKey, DateOverride, Exercise, ExerciseLog } from '../../domain/exerciseTypes';
import styles from './ExerciseTrendStrip.module.css';

type ExerciseTrendStripProps = {
  exercises: readonly Exercise[];
  logs: readonly ExerciseLog[];
  overrides: Record<string, DateOverride>;
  selectedDate: DateKey;
  today: DateKey;
  onSelectDate: (dateKey: DateKey) => void;
};

export function ExerciseTrendStrip({
  exercises,
  logs,
  overrides,
  selectedDate,
  today,
  onSelectDate,
}: ExerciseTrendStripProps) {
  const filterId = useId();
  const [filter, setFilter] = useState(ALL_EXERCISES_FILTER);
  const [hoveredDay, setHoveredDay] = useState<ExerciseTrendDay | null>(null);

  const options = useMemo(
    () => getExerciseFilterOptions(exercises, logs),
    [exercises, logs],
  );

  const activeFilter = options.some((option) => option.value === filter)
    ? filter
    : ALL_EXERCISES_FILTER;

  const endDateKey = resolveTrendEndDate(selectedDate, today, 30);

  const trendDays = useMemo(
    () => getExerciseTrendDays(exercises, logs, overrides, endDateKey, activeFilter, 30),
    [exercises, logs, overrides, endDateKey, activeFilter],
  );

  const shownDay = hoveredDay
    ? (trendDays.find((day) => day.dateKey === hoveredDay.dateKey) ?? hoveredDay)
    : (trendDays.find((day) => day.dateKey === selectedDate) ?? null);

  return (
    <section className={styles.block} aria-labelledby="exercise-tracker-heading">
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h3 id="exercise-tracker-heading" className={styles.heading}>
            Last 30 days exercise
          </h3>
          <label className="visually-hidden" htmlFor={filterId}>
            Filter 30-day exercise trend
          </label>
          <select
            id={filterId}
            className={styles.filterSelect}
            value={activeFilter}
            onChange={(event) => {
              setFilter(event.target.value);
              setHoveredDay(null);
            }}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <p className={styles.readout} aria-live="polite">
          {shownDay ? describeExerciseTrendDay(shownDay) : '\u00a0'}
        </p>
      </div>

      <div className={styles.strip} role="group" aria-label="Last 30 days exercise completion">
        {trendDays.map((day) => {
          const heightPct =
            day.level === 'empty' || day.percent === null
              ? 15
              : Math.max(20, Math.min(100, Math.round(day.percent)));
          const description = describeExerciseTrendDay(day);

          return (
            <button
              key={day.dateKey}
              type="button"
              className={styles.dayButton}
              data-exercise-date={day.dateKey}
              data-exercise-level={day.level}
              aria-label={description}
              aria-pressed={day.dateKey === selectedDate}
              title={description}
              onClick={() => onSelectDate(day.dateKey)}
              onMouseEnter={() => setHoveredDay(day)}
              onMouseLeave={() => setHoveredDay(null)}
              onFocus={() => setHoveredDay(day)}
              onBlur={() => setHoveredDay(null)}
            >
              <span
                className={styles.bar}
                data-level={day.level}
                style={{ height: `${heightPct}%` }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
