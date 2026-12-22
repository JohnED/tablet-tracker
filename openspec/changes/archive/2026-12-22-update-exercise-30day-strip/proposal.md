# Proposal

## Why

The current 30-day exercise tracker in `ExerciseSection` uses a tall scrollable vertical list of 30 rows, which takes excessive vertical space above the exercise card board and diverges from the compact horizontal bar strip used for `Last 30 days mood` in `habit-tracker`. Replacing it with a compact 30-day vertical-bar strip — plus an inline exercise filter dropdown and clickable day bars — makes trends scannable at a glance on desktop Chrome while letting users jump straight to any day or inspect a single exercise's consistency.

## What Changes

- **Replace the vertical 30-row list in `ExerciseSection` with a compact horizontal bar strip** matching `Last 30 days mood` from `/home/johned76/ai-lab/habit-tracker/src/components/VisualSummary.tsx` and `VisualSummary.module.css`:
  - Thin top and bottom divider lines around the strip block.
  - Single-row header on desktop Chrome with bold left-aligned heading **`Last 30 days exercise`**, a compact inline filter `<select>` immediately beside the heading, and a right-aligned summary readout showing the hovered/focused day or the selected date (date, completion total/slots or percentage, and session count).
  - Full-width 30-column strip (`grid-template-columns: repeat(30, minmax(0, 1fr))`, `gap: 3px`, `height: 44px`) of rounded vertical bars aligned to the bottom.
  - Flat light-grey placeholder dashes (`15%` height) for days with zero matching exercise logs.
  - Dark rounded outline (`outline: 2px solid ...`) on hover/focus and on the currently selected date (`aria-pressed="true"`), synced with the shared historical date selector.
  - Clickable day bars that update `selectedDate` via `App`'s existing date handler (capped at `today`).
- **Anchor the 30-day window to `today` (falling back when reviewing older dates):**
  - When `selectedDate` is within the last 30 calendar days (`today - 29` through `today`), the strip stays anchored ending on `today` so clicking any bar selects that day without shifting the strip underneath the cursor.
  - When `selectedDate` is older than 29 days ago (via the top navigation bar), the strip shifts to end on `selectedDate` so the selected day remains visible and highlighted.
- **Inline exercise filter dropdown (`All exercises` default + dynamic individual options):**
  - Defaults to **`All exercises`**, aggregating all scheduled targets and logged exercise entries per day.
  - Dynamically populates individual options from all saved `Exercise` definitions (active, paused, ended) plus any additional distinct `exerciseId` values present in recorded `ExerciseLog` entries (using `log.exerciseName` as label fallback if an exercise definition is absent).
  - Switching the filter immediately updates both the 30-day bar strip (heights, color coding, empty-day dashes, tooltips/`aria-label`s) and the top-right summary readout.
  - If the currently selected filter option disappears (e.g., an exercise is deleted), safely fall back to `All exercises`.
- **Completion % bar height and color coding:**
  - Days with **0 matching logs**: flat light-grey placeholder dash (`empty`, `15%` height).
  - Days with **>= 1 matching log**: rounded bar height scaled from completion percentage (`Math.max(20, Math.min(100, Math.round(percent)))%`), color-coded:
    - **Green (`high`)**: `> 90%` of daily target (also used as `100%` fallback when logs exist on an unscheduled day with `target === 0`).
    - **Amber (`mid`)**: `50%`–`90%` of daily target (includes `90%` so no integer value falls unmapped between amber and green).
    - **Red (`low`)**: `< 50%` of daily target.
- **Preserve existing exercise tracking behavior:**
  - Keeps all `Exercise` / `ExerciseLog` / `ExerciseMeta` data models, ISO timestamps, `src/storage/` persistence boundary, card board, drawers, chronological day log list, Pain/Tablet trackers, and backup schema v3 unchanged.

## Capabilities

### New Capabilities
- `exercise-trend-strip`: Compact horizontal 30-day exercise trend strip with `today`-anchored clickable day bars (with fallback for dates older than 29 days), completion-% bar height and color coding, inline `All exercises` / per-exercise filter dropdown populated from definitions and logs, and synchronized selected-date summary readout with clean empty states.

### Modified Capabilities
None in `openspec/specs/` (`exercise-tracking` currently lives only inside the unarchived `add-exercise-tracking` change, which is `17/18` complete; this proposal places the new strip capability under `exercise-trend-strip` to avoid colliding with that unarchived change while explicitly superseding its vertical 30-day list presentation and `selectedDate`-anchored window behavior).

## Impact

- **Domain (`src/domain/`):** Extend `src/domain/exerciseSummary.ts` (and `src/domain/exerciseSummary.test.ts`) with pure helpers for:
  - Building dynamic filter options from `exercises` and `logs`.
  - Resolving the 30-day strip end date (`today` vs older `selectedDate`).
  - Computing per-day `ExerciseTrendDay` stats (matching session count, completed slots, target slots, completion %, visual level `'empty' | 'low' | 'mid' | 'high'`, and display label) for `'all'` or a specific `exerciseId`.
- **UI (`src/features/exercises/`):**
  - Update `src/features/exercises/ExerciseSection.tsx` and `ExerciseSection.module.css` to replace the scrollable 30-row list with the compact `Last 30 days exercise` strip, inline filter dropdown, clickable day bars, and right-aligned hover/selected readout (or extract a small focused `ExerciseTrendStrip.tsx/.module.css` component imported by `ExerciseSection`).
- **App wiring (`src/App.tsx`):**
  - Pass `onSelectDate={handleDateChange}` into `ExerciseSection` so clicking a bar updates the shared `selectedDate`.
- **Storage & backup:** No changes to `src/storage/`, `localStorage` keys, record schemas, or backup schema v3.
- **Dependencies:** None (uses existing React, TypeScript, CSS Modules, and Vitest).
- **Reference repo:** `/home/johned76/ai-lab/habit-tracker` was inspected strictly read-only and remains untouched.
