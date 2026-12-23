# Proposal

## Why

Users on browsers configured with an `en-US` locale (including default desktop Chrome on a Chromebook) currently see `mm/dd/yyyy` in native `<input type="date">` and `<input type="datetime-local">` controls, month-first `Intl.DateTimeFormat(undefined, ...)` strings (e.g., `Dec 23, 2026`) in timestamps and trackers, and raw `YYYY-MM-DD` strings in several exercise labels and error messages. Switching every user-facing date control and display to numeric `DD/MM/YYYY` (and `DD/MM/YYYY HH:MM` for timestamps) eliminates day/month confusion and makes date presentation consistent regardless of browser or OS locale.

## What Changes

- Standardize all user-facing date and date-time formatting in `src/utils/dateTime.ts` to locale-independent numeric `DD/MM/YYYY` and 24-hour `DD/MM/YYYY HH:MM` formats (including `formatDateKey`, `formatShortDateKey`, `formatDateTime`, and `formatTime`).
- Add strict, rollover-safe `DD/MM/YYYY` and `DD/MM/YYYY HH:MM` formatting/parsing helpers in `src/utils/dateTime.ts` (rejecting impossible calendar dates such as `31/02/2026` and out-of-range times such as `25:00`) while keeping internal `DateKey` (`YYYY-MM-DD`), `datetime-local` (`YYYY-MM-DDTHH:MM`), and ISO-8601 instant formats unchanged.
- Replace all 3 native `<input type="date">` controls (`TopNav` historical date selector, `LifecycleControls` optional resume date, `ExerciseMovePopover` target date) with a shared `DateInput` component displaying and accepting `DD/MM/YYYY`, paired with a native calendar picker trigger so mouse users keep calendar selection without exposing the browser's locale-formatted mask.
- Replace all 7 native `<input type="datetime-local">` controls (4 in `PainSection` create/edit forms, 2 in `TabletSection` create/edit forms, 1 in `ExerciseLogPopover`) with a shared `DateTimeInput` component displaying and accepting `DD/MM/YYYY HH:MM`, paired with a native date-time picker trigger.
- Format all raw `YYYY-MM-DD` dates shown in exercise UI labels and domain error messages (`Moved from`, `moved to`, `Starts`, `Paused until`, `Ended`, move/undo-move/conflict/inactive error messages) as `DD/MM/YYYY`.
- Update 30-day pain tracker narrow-screen column width in `PainSection.module.css` so `DD/MM/YYYY` renders without truncation or wrapping, and update/add unit and Playwright end-to-end tests covering the new format and controls.
- Keep all `localStorage` schemas, `src/storage/` access boundaries, JSON backups (schema v4), backup/export filenames, and Excel CSV local `YYYY-MM-DD` / `HH:MM` columns and UTC ISO timestamps completely unchanged (UI-only change).

## Capabilities

### New Capabilities
- `date-formatting`: Defines the application-wide, locale-independent `DD/MM/YYYY` date and 24-hour `DD/MM/YYYY HH:MM` date-time input, parsing, validation, and display contract, strictly separated from internal ISO / `YYYY-MM-DD` storage, backups, filenames, and CSV exports.

### Modified Capabilities
- `app-navigation`: Historical date input displays/accepts `DD/MM/YYYY`, the active date label displays `DD/MM/YYYY`, and the last backup status displays `DD/MM/YYYY HH:MM`.
- `pain-entry-tracking`: Pain check-in start/end date-time inputs (create and edit) display/accept `DD/MM/YYYY HH:MM`, history timestamps display `DD/MM/YYYY HH:MM`, and the 30-day pain tracker displays `DD/MM/YYYY` while preserving retrospective timestamps, validation, and 6-hour auto-closing rules.
- `tablet-intake-tracking`: Tablet dose date-time inputs (create and edit) display/accept `DD/MM/YYYY HH:MM`, history timestamps display `DD/MM/YYYY HH:MM`, and the 30-day tablet tracker displays `DD/MM/YYYY` while preserving retrospective timestamps and rolling-window dose calculations.
- `exercise-tracking`: `Move day` and `Resume on` date inputs display/accept `DD/MM/YYYY`, `Log details` completion date-time input displays/accepts `DD/MM/YYYY HH:MM`, log history displays `DD/MM/YYYY HH:MM`, and occurrence/lifecycle labels and validation messages format dates as `DD/MM/YYYY`.
- `exercise-trend-strip`: The right-aligned readout and accessible bar labels/titles format dates as `DD/MM/YYYY`.
- `daily-backup`: Visible backup timestamps (top navigation last-backup status and restore-preview export timestamp) display `DD/MM/YYYY HH:MM`, while JSON backups, backup/export filenames, and CSV local date columns remain ISO `YYYY-MM-DD`.

## Impact

- **Utilities & Domain**: `src/utils/dateTime.ts`, `src/domain/trackerValidation.ts` (if validation accepts formatted error messages/parsing unchanged via internal string contract — verified in design), `src/domain/exerciseLifecycle.ts`, `src/domain/exerciseSchedule.ts`, `src/domain/exerciseSummary.ts`.
- **Shared Components (New)**: `src/components/DateInput.tsx`, `src/components/DateTimeInput.tsx` (and shared CSS module).
- **Features**: `src/App.tsx` (defensive `isDateKey` guard in `handleDateChange`), `src/features/navigation/TopNav.tsx`, `src/features/pain/PainSection.tsx`, `src/features/pain/PainSection.module.css`, `src/features/tablets/TabletSection.tsx`, `src/features/exercises/LifecycleControls.tsx`, `src/features/exercises/ExerciseMovePopover.tsx`, `src/features/exercises/ExerciseLogPopover.tsx`, `src/features/exercises/ExerciseCard.tsx`, `src/features/exercises/ExerciseBoard.tsx`, `src/features/exercises/ExerciseSection.tsx`, `src/features/backup/BackupRestoreDrawer.tsx` (already calls `formatDateTime`).
- **Tests**: `src/utils/dateTime.test.ts`, new `src/components/DateInput.test.tsx` (and `DateTimeInput` tests), `src/domain/exerciseLifecycle.test.ts`, `src/domain/exerciseSchedule.test.ts`, `src/domain/exerciseSummary.test.ts`, `src/features/pain/PainSection.test.tsx`, `src/features/tablets/TabletSection.test.tsx`, `src/features/exercises/ExerciseTrendStrip.test.tsx`, `e2e/tracker.spec.ts`.
- **Storage / Backups / CSV / Dependencies**: Zero changes to `src/storage/`, `localStorage` keys/records, backup schema v4, download filenames, CSV schemas, or `package.json` dependencies.
