# Design

## Context

See [proposal.md](proposal.md) for motivation and [specs/exercise-trend-strip/spec.md](specs/exercise-trend-strip/spec.md) for the behavior contract.

Observed state in `tablet-tracker`:
- `src/features/exercises/ExerciseSection.tsx` (lines 212–249) currently renders a scrollable 30-row vertical list (`max-height: 280px`) driven by `dailyExerciseStats(exercises, logs, meta.overrides, selectedDate, 30)` from `src/domain/exerciseSummary.ts`.
- `src/App.tsx` renders `<ExerciseSection selectedDate={selectedDate} dataVersion={dataVersion} onAddExercise={handleAddExercise} onEditExercise={handleEditExercise} onDataChanged={handleDataChanged} />` and already defines `handleDateChange(nextDate)` (clamped at `todayDateKey()`).
- `src/styles/global.css` defines `--surface`, `--surface-alt`, `--border`, `--primary` (`#1f6a5a`), `--danger` (`#b42318`), `--text` (`#1f2937`), `--muted` (`#5f6b7a`). Note that `tablet-tracker` has no dark mode and uses its own CSS variable names rather than `habit-tracker`'s `tokens.css`.
- `src/domain/exerciseSummary.ts` already exports `countCompletedSlotsForExercise` and `dailyExerciseSummary`. `src/utils/dateTime.ts` exports `addDaysToDateKey`, `dateKeysEndingAt`, and `formatDateKey`.

Observed reference in `/home/johned76/ai-lab/habit-tracker/` (read-only):
- `src/components/VisualSummary.tsx` (lines 269–312) and `src/components/VisualSummary.module.css` (lines 167–223):
  - Container `.moodTrendBlock`: `border-top: 1px solid var(--border-subtle); padding-top: var(--space-4); display: flex; flex-direction: column; gap: var(--space-2);`
  - Header `.moodTrendHeader`: flex row, `justify-content: space-between`, wrapping cleanly.
  - Strip `.moodTrendStrip`: `display: grid; grid-template-columns: repeat(30, minmax(0, 1fr)); gap: 3px; align-items: end; height: 44px;`
  - Bar button `.moodDayBtn`: full height (`100%`), bottom-aligned flex column/center, transparent background, border `0`, border-radius `3px`. Hover and `[aria-pressed='true']` draw `outline: 2px solid var(--text-primary); outline-offset: 1px;`.
  - Inner bar `.moodBar`: `width: 100%; border-radius: 3px; background: var(--cell-empty-unscheduled); transition: height 150ms ease;`. Empty days use `height: 15%`; populated days use `Math.max(20, Math.round(pct))%`.
  - Readout shows `hovered ?? selectedDay` with `aria-live="polite"`.
  - Window uses `getDateRange(today, 30)` so clicking a bar selects that day without shifting the strip.

Note on unarchived `add-exercise-tracking`:
- `openspec/changes/add-exercise-tracking` (`17/18`) originally specified a `selectedDate`-anchored 30-day exercise tracker. This change intentionally replaces that strip's layout and window anchoring inside `ExerciseSection` (and keeps `dailyExerciseStats` intact if anything else imports it).

## Goals / Non-Goals

**Goals:**
- Replicate `habit-tracker`'s compact horizontal 30-day bar strip geometry, spacing, empty dashes, rounded vertical bars, and hover/selected outline using `tablet-tracker`'s CSS tokens.
- Keep all windowing, filtering, percentage/level classification, and readout formatting in pure functions inside `src/domain/exerciseSummary.ts` with unit test coverage.
- Extract a focused `ExerciseTrendStrip.tsx` / `ExerciseTrendStrip.module.css` component so `ExerciseSection.tsx` stays concise.
- Preserve existing `src/storage/` abstraction, ISO timestamps, Pain/Tablet sections, and backup schema v3.

**Non-Goals:**
- Modifying `PainSection` or `TabletSection` 30-day trackers (their existing trackers remain untouched).
- Adding Supabase, backend APIs, dark mode, or changing `/home/johned76/ai-lab/habit-tracker`.
- Persisting the dropdown filter in `localStorage` (transient view state defaulting to `'all'` on load keeps `ExerciseMeta` and backup schema v3 unchanged).
- Adding React Testing Library / jsdom dependencies (Vitest node unit tests cover domain logic; manual Chrome smoke test covers UI interaction).

## Decisions

### 1. Window anchor: `today`, falling back to `selectedDate` when older than 29 days
- **Helper:** `resolveTrendEndDate(selectedDate: DateKey, today: DateKey, days = 30): DateKey`
  - Computes `earliestInTodayWindow = addDaysToDateKey(today, -(days - 1))`.
  - If `selectedDate < earliestInTodayWindow`, returns `selectedDate`.
  - Otherwise returns `today`.
- **Rationale:** Matches `habit-tracker`'s clickable strip UX so clicking any day bar highlights it in place without shifting the strip under the cursor, while still allowing users who jump further back via `TopNav` to see and highlight that date inside the strip.
- **Alternatives considered:** Always ending on `selectedDate` (causes jarring strip shift on every bar click); always ending on `today` (leaves older `TopNav` dates unhighlighted outside the strip).

### 2. Completion-% level classification and bar heights
- **Types in `src/domain/exerciseSummary.ts`:**
  ```ts
  export const ALL_EXERCISES_FILTER = 'all';
  export type ExerciseTrendLevel = 'empty' | 'low' | 'mid' | 'high';

  export type ExerciseFilterOption = {
    value: string; // 'all' or exerciseId
    label: string;
  };

  export type ExerciseTrendDay = {
    dateKey: DateKey;
    completed: number;
    target: number;
    sessionCount: number;
    scheduledCount: number;
    percent: number | null; // null when sessionCount === 0
    level: ExerciseTrendLevel;
  };
  ```
- **Computation rules per day (for `filter = 'all'` or `exerciseId`):**
  - `sessionCount`: count of `ExerciseLog` rows whose `log.date === dateKey` (and matching `log.exerciseId === filter` when filtered to a single exercise). Using `log.date` guarantees retrospective logs land on their slot date rather than `completedAt`'s date.
  - `completed` & `target`:
    - When `filter === 'all'`: sum `target` and `completed` (distinct valid slots `0..target-1`) across all scheduled exercises on `dateKey` (matching `dailyExerciseSummary`).
    - When `filter === exerciseId`: if the exercise exists and is scheduled on `dateKey`, `target = getExerciseTargetOnDate(exercise, dateKey)` and `completed = countCompletedSlotsForExercise(logs, exerciseId, dateKey, target)`; otherwise `target = 0` and `completed = sessionCount` (if logs exist).
  - `percent` and `level`:
    - If `sessionCount === 0`: `percent = null`, `level = 'empty'`, bar height `15%`.
    - Else if `target === 0`: `percent = 100`, `level = 'high'`, bar height `100%` (bonus/unscheduled/orphaned log fallback).
    - Else: `rawPercent = Math.min(100, Math.round((completed / target) * 100))`, `percent = rawPercent`.
      - `rawPercent > 90` → `'high'` (green, `--primary` `#1f6a5a`)
      - `rawPercent >= 50` → `'mid'` (amber, `#b45309`)
      - `rawPercent < 50` → `'low'` (red, `--danger` `#b42318`)
    - Bar height when `level !== 'empty'`: `Math.max(20, percent)`% (matches `habit-tracker` minimum visible bar height of `20%` so low non-zero days remain clearly taller than the `15%` empty placeholder dash!).
- **Boundary note on `90%`:** User specified `green >90%, amber 50–89%, red <50%`. Mapping `rawPercent > 90 ? 'high' : rawPercent >= 50 ? 'mid' : 'low'` honors `> 90%` literally (`91–100%` green) and assigns `90%` to amber so no integer percentage is left unmapped.
- **Note on multi-slot edge case:** If a log exists for a day with `target === 2` and the user somehow logged slot index `>= 2` (e.g., target shrunk later), `sessionCount >= 1` ensures the day is NOT rendered as an empty dash (`percent = Math.min(100, Math.round((completed / target) * 100))`, `level = 'low'` if `completed === 0` or `rawPercent < 50`).

### 3. Dynamic filter option list
- **Helper:** `getExerciseFilterOptions(exercises: readonly Exercise[], logs: readonly ExerciseLog[]): ExerciseFilterOption[]`
  - Collects a `Map<string, string>` of `exerciseId -> label`:
    1. Adds every exercise in `exercises` (active, paused, ended) using `exercise.name` (preserving order or sorting? Sorting alphabetically makes long dropdowns easy to scan; or preserving `exercises` board order then appending any log-only entries alphabetically! Preserving board order matches the cards right below!).
    2. Scans `logs`; for any `log.exerciseId` not yet in the map, adds `log.exerciseId -> log.exerciseName`.
  - Returns `[{ value: ALL_EXERCISES_FILTER, label: 'All exercises' }, ...entries]`.
- **Deleted/missing filter guard:** In `ExerciseTrendStrip`, compute `activeFilter = options.some((opt) => opt.value === filter) ? filter : ALL_EXERCISES_FILTER`, so deleting the currently selected exercise immediately falls back to `'all'` without needing an effect.

### 4. Readout formatting (`describeExerciseTrendDay`)
- Single-line readout matching `habit-tracker`'s right-aligned readout:
  - Date formatted via `formatDateKey(day.dateKey)`.
  - Unit helper: `1 session` / `N sessions`.
  - When `day.sessionCount === 0`:
    - If `day.target > 0`: `` `${label}: 0/${day.target} slots · 0 sessions` ``
    - Else: `` `${label}: No exercise entries` ``
  - When `day.sessionCount > 0`:
    - If `day.target > 0`: `` `${label}: ${day.completed}/${day.target} slots (${day.percent}%) · ${sessions}` ``
    - Else: `` `${label}: ${sessions}` `` (unscheduled/bonus or log-only entry)
  - When filtered to a single exercise, the readout can optionally omit repeating the name (since the dropdown beside the heading already shows it) to stay compact on one line!

### 5. Styling mapped to `tablet-tracker` CSS tokens
- Reuse `tablet-tracker`'s `:root` variables in `ExerciseTrendStrip.module.css`:
  - `.block`: `border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); padding: 0.9rem 0; display: flex; flex-direction: column; gap: 0.6rem;`
  - `.header`: `display: flex; justify-content: space-between; align-items: center; gap: 0.5rem 0.75rem; flex-wrap: wrap;`
  - `.titleGroup`: `display: inline-flex; align-items: center; gap: 0.6rem; flex-wrap: wrap;`
  - `.heading`: `margin: 0; font-size: 1rem; font-weight: 700; color: #163a33;`
  - `.filterSelect`: compact padding (`0.28rem 0.5rem`), `border: 1px solid #c8d5df`, `border-radius: 6px`, `background: #fff`, `font-size: 0.84rem`.
  - `.readout`: `margin: 0; font-size: 0.84rem; color: var(--muted); font-variant-numeric: tabular-nums; text-align: right;` (wraps left cleanly on narrow screens).
  - `.strip`: `display: grid; grid-template-columns: repeat(30, minmax(0, 1fr)); gap: 3px; align-items: end; height: 44px;`
  - `.dayButton`: `height: 100%; padding: 0; border: 0; border-radius: 3px; background: transparent; display: flex; align-items: flex-end; justify-content: center;`
  - `.dayButton:hover, .dayButton:focus-visible, .dayButton[aria-pressed='true']`: `outline: 2px solid var(--text); outline-offset: 1px;`
  - `.bar`: `width: 100%; border-radius: 3px; background: #e5eaf0; transition: height 150ms ease;`
    - `[data-level='low']`: `var(--danger)` (`#b42318`)
    - `[data-level='mid']`: `#b45309` (amber matching Tablet Tracker's warning palette)
    - `[data-level='high']`: `var(--primary)` (`#1f6a5a`)
- Notice: removing the boxed `.tracker` card wrapper makes the horizontal divider-bounded strip sit cleanly inside `ExerciseSection`, directly matching `habit-tracker`'s `VisualSummary` divider strip!

## Risks / Trade-offs

- **[Diverges from `PainSection`/`TabletSection` tracker window when reviewing recent dates]** → Intentional per user choice: `today`-anchored strip keeps clickable bars stable; dates older than 29 days still shift the window so nothing becomes unreachable.
- **[Color-only bar levels (`red`/`amber`/`green`)]** → Mitigated by proportional bar heights, `aria-label` / `title` text with exact slot counts & percentages, and the live right-aligned readout.
- **[Long exercise names in compact inline `<select>`]** → Apply `max-width: 220px` (with ellipsis via browser select rendering) so the single-row desktop header stays balanced alongside the readout.
- **[`add-exercise-tracking` remains unarchived]** → When archiving both changes later, merge/reconcile `exercise-trend-strip` into the `exercise-tracking` requirement text (or keep them as sibling capabilities).
