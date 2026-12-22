# Proposal

## Why

Tablet Tracker currently tracks pain check-ins and tablet intake, but users managing ongoing pain or recovery also need to track prescribed and routine exercises alongside them. Adapting the proven habit-tracking model from `habit-tracker` (read-only reference) into a dedicated **Exercise** tracking vertical slice gives users movable, editable exercise cards with standard exercise recording fields (sets, repetitions, duration, rest, and resistance), simple streaks, and a 30-day exercise tracker in the same local-only app.

## What Changes

- **New full-width Exercise tracking section** below the existing Pain and Tablet two-column grid in `App.tsx`, displaying:
  - A **30-day exercise tracker** aligned to the shared `selectedDate` (ending on `selectedDate`, matching Pain and Tablet trackers) plus the selected day's completion summary.
  - A responsive **4-column card grid** (3/2/1 columns at narrower viewports) of scheduled exercise cards with a **Group by category** toggle.
  - Collapsible drawers for **Off-schedule** (`+ Add for this day`), **Paused & Ended** (`Resume` / `Restart` / `Edit`), and **Skipped** (`Restore`) exercises.
  - A chronological list of the selected day's recorded `ExerciseLog` entries showing timestamps, actual vs. target metrics, resistance, and notes.
- **Add / edit / delete exercises** via an accessible `ExerciseDrawer` (matching `MedicationDrawer`'s dialog semantics and focus handling) triggered from an **Add Exercise** button in `TopNav` (and an empty-state CTA in `ExerciseSection`), including:
  - Standard exercise fields: `sets`, `repetitions`, `duration` (`seconds` or `minutes`, stored as `durationSeconds` + `durationUnit`), `restSeconds`, and free-text `resistance`.
  - Daily frequency (`targetPerDay`, preserving past denominators via `targetHistory`), weekday schedule (Everyday or specific days), optional category (defaults: `Rehab / Physio`, `Strength`, `Mobility`, `Cardio`, `Stretching`, plus custom categories), and optional instructions/notes.
  - Lifecycle controls (**Pause** with optional future `Resume on` date, **End**, **Resume**, **Restart**) and inline-confirmed **Delete**.
- **Track daily exercises** with two workflows:
  - **Quick-log (1-click):** clicking an unchecked slot circle immediately records an `ExerciseLog` with ISO timestamps and pre-filled target values; clicking a checked slot removes that slot's log.
  - **Detailed log / edit actuals:** an inline **Log details** popover on each card lets users adjust completion date/time (`datetime-local` for retrospective entries), actual sets, reps, duration, rest, resistance, and session notes, preserving target snapshots at log time.
- **Reorderable exercise cards** via both native HTML5 drag-and-drop and keyboard-accessible `←` / `→` buttons, persisting array order in storage. When **Group by category** is enabled, reordering stays within each category.
- **Occurrence overrides and simple streaks (no Shields):**
  - Specific-weekday exercises support **Move day** (including moving to future dates), everyday exercises support **Skip** / **Restore**, and off-schedule exercises support **+ Add for this day** (`Bonus`).
  - Deterministic consecutive scheduled full-target day streak badges (`🔥 Nd`) on cards, without any Shield currency or auto-protection.
- **Shared date constraint preserved:** `TopNav`'s date selector stays capped at `today`; future dates are permitted only inside **Move day** and **Resume on**.
- **Storage & backup integration (preserving `src/storage/` boundary):**
  - Extend `EntryRepository` / `LocalStorageEntryRepository` with backward-compatible `remove(id)` and `replaceAll(entries)` methods.
  - Add `ptt.exercises.v1`, `ptt.exerciseLogs.v1`, and `ptt.exerciseMeta.v1` repositories/stores strictly inside `src/storage/`.
  - Bump JSON backup `schemaVersion` from `2` to `3` in `backupService.ts` to include `exercises`, `exerciseLogs`, and `exerciseMeta`.
- **Unit testing setup:** Add **Vitest** (`devDependencies`, config, and `npm test` script) and unit tests covering exercise domain logic (categories, scheduling, target history, overrides, lifecycle, reordering, streaks, summaries, and duration/target formatting) and storage validation.

## Capabilities

### New Capabilities
- `exercise-tracking`: Full exercise tracking vertical slice covering exercise definitions with standard exercise fields, ISO-timestamped completion logs with target snapshots, movable/editable cards, category grouping, occurrence overrides (`Move day`, `Skip`, `Bonus`), lifecycle management (`Pause`, `End`, `Restart`), simple streaks without shields, collapsible drawers, 30-day exercise tracker, `TopNav` integration (`Add Exercise` and shared `selectedDate` capped at today), and backup schema v3 export of exercise data.

### Modified Capabilities
None in `openspec/specs/` (`app-navigation` and `daily-backup` exist only in the unarchived `enhance-medication-and-pain-tracking` change, so cross-cutting navigation and backup delta requirements for exercises are captured within `exercise-tracking` to avoid colliding with that unarchived change).

## Impact

- **New domain modules:** `src/domain/exerciseTypes.ts`, `exerciseCategories.ts`, `exerciseLifecycle.ts`, `exerciseSchedule.ts`, `exerciseStreaks.ts`, `exerciseSummary.ts`, plus corresponding `*.test.ts` suites.
- **Storage layer:** `src/storage/entryRepository.ts`, `src/storage/localStorageRepository.ts`, new `exerciseRepository.ts`, `exerciseLogRepository.ts`, `exerciseMetaStore.ts`, and validation tests.
- **UI & features:** New `src/features/exercises/` components and CSS Modules (`ExerciseSection`, `ExerciseBoard`, `ExerciseCard`, `ExerciseDrawer`, `CategoryPicker`, `LifecycleControls`, `CollapsibleDrawer`, `useDragReorder.ts`), plus updates to `src/App.tsx`, `src/App.module.css`, `src/features/navigation/TopNav.tsx`, and `src/features/backup/backupService.ts`.
- **Dependencies & tooling:** Add `vitest` (compatible with Vite 8 / TypeScript 7) to `devDependencies`, `vitest.config.ts` (or Vite config integration), and `"test": "vitest run"` in `package.json`.
- **Zero changes to source reference:** `/home/johned76/ai-lab/habit-tracker` remains strictly read-only and untouched.
- **Zero impact on existing user data:** Existing `ptt.medications.v2`, `ptt.tabletDoses.v2`, `ptt.painCheckIns.v2`, and `ptt.backupState.v1` keys are preserved without migration.
