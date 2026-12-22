# Tasks

## 1. Domain Trend Helpers and Unit Tests

- [x] 1.1 Extend `src/domain/exerciseSummary.ts` with `ALL_EXERCISES_FILTER`, `ExerciseTrendLevel`, `ExerciseFilterOption`, `ExerciseTrendDay`, `resolveTrendEndDate(selectedDate, today, days)`, `getExerciseFilterOptions(exercises, logs)`, `getExerciseTrendDays(exercises, logs, overrides, endDateKey, filter, days)`, and `describeExerciseTrendDay(day)` implementing `today`-anchored window fallback (>29 days ago), dynamic definition + log-only filter options, slot-date attribution for retrospective logs, zero-log `empty` days, unscheduled-log `100%`/`high` fallback, and color-level thresholds (`>90%` `high`, `50%–90%` `mid`, `<50%` `low`).
- [x] 1.2 Add unit tests in `src/domain/exerciseSummary.test.ts` covering `resolveTrendEndDate`, `getExerciseFilterOptions` (active, paused/ended, and log-only orphaned entries), `getExerciseTrendDays` (All exercises vs single exercise, retrospective slot-date attribution, `33%`/`67%`/`90%`/`100%` levels, zero-log scheduled days rendered `empty`, unscheduled bonus log fallback, target-shrink multi-slot edge case), and `describeExerciseTrendDay` zero-entry and populated readouts; verify with `npm test` and `npx tsc -p tsconfig.app.json --noEmit`.

## 2. Exercise Trend Strip Component and Integration

- [x] 2.1 Create `src/features/exercises/ExerciseTrendStrip.tsx` and `ExerciseTrendStrip.module.css` mirroring `habit-tracker`'s `Last 30 days mood` horizontal strip layout using `tablet-tracker` CSS tokens: thin top and bottom divider lines, single-row desktop header with bold **`Last 30 days exercise`**, compact inline filter `<select>` (with missing-filter fallback to `All exercises`), right-aligned `aria-live="polite"` readout showing hovered/focused day or `selectedDate`, 30-column bottom-aligned rounded bar strip (`height: 44px`, `gap: 3px`, `15%` flat grey placeholder dashes, `20–100%` colored bars), dark rounded outline on hover/focus/`aria-pressed="true"`, and clickable day buttons calling `onSelectDate`; verify `npx tsc -p tsconfig.app.json --noEmit` and `npm run lint` pass.
- [x] 2.2 Update `src/features/exercises/ExerciseSection.tsx` and `ExerciseSection.module.css` to replace the scrollable 30-row tracker list and unused tracker styles with `<ExerciseTrendStrip>`, add `onSelectDate: (dateKey: string) => void` to `ExerciseSectionProps`, and pass `onSelectDate={handleDateChange}` from `src/App.tsx`; verify no UI component accesses `localStorage` directly and `npx tsc -p tsconfig.app.json --noEmit` and `npm run lint` pass.
- [x] 2.3 Update `README.md`'s Exercise tracker description to note the compact horizontal `Last 30 days exercise` strip, clickable day bars, `today`-anchored window (shifting only for dates older than 29 days), and inline exercise filter dropdown; verify the wording matches the implemented controls and commands.

## 3. Verification

- [x] 3.1 Run full verification (`npx tsc -p tsconfig.app.json --noEmit`, `npm run lint`, `npm test`, and `npm run build`) and confirm zero errors and zero warnings.
- [x] 3.2 Smoke-test in desktop Chrome: verify single-row desktop header with top/bottom divider lines, flat grey dashes on zero-log days, `red`/`amber`/`green` bars (`<50%`, `50–90%`, `>90%`), unscheduled/bonus log rendering full green, clicking an earlier bar selects that day without shifting the strip, selecting a date >29 days ago shifts the strip, hovering/focusing previews the readout, filtering by individual/paused/ended exercises updates bars + readout (including zero-log empty state), deleting the filtered exercise resets to `All exercises`, and Pain/Tablet trackers plus backup schema v3 remain unchanged.

## Workflow follow-up

- Review implementation against `openspec/changes/update-exercise-30day-strip/specs/exercise-trend-strip/spec.md` once tasks complete.
- Archive `update-exercise-30day-strip` (and reconcile with `add-exercise-tracking` and `enhance-medication-and-pain-tracking` when archiving them).
