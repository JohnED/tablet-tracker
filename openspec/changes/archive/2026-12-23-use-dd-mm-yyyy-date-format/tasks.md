# Tasks

## 1. Locale-Independent Date Utilities and Strict Parsing

- [x] 1.1 Update `src/utils/dateTime.ts` so `formatDateKey` and `formatShortDateKey` return numeric `DD/MM/YYYY`, `formatDateTime` returns 24-hour local `DD/MM/YYYY HH:MM`, and `formatTime` returns 24-hour local `HH:MM` without `Intl.DateTimeFormat(undefined, ...)` (preserving invalid-input fallback behavior and leaving `getBrowserTimeZone()` unchanged). Verify with unit tests in `src/utils/dateTime.test.ts` asserting exact output across single-digit days/months, midnight, afternoon hours, and invalid inputs regardless of locale.
- [x] 1.2 Add `dateTimeInputToDmy`, `parseDmyToDateKey`, and `parseDmyDateTimeToInput` in `src/utils/dateTime.ts` using strict regex matching and calendar round-trip validation, and tighten `isDateTimeInputValid` to reject non-canonical strings (e.g., US `MM/DD/YYYY`), rolled-over dates (e.g., `31/02/2026`, `29/02/2026`), and out-of-range times (`24:00`, `25:00`, `12:60`) while accepting valid leap days (`29/02/2028`). Verify with unit tests in `src/utils/dateTime.test.ts` (and verify `src/domain/trackerValidation.test.ts` still passes via `npm test -- src/utils/dateTime.test.ts src/domain/trackerValidation.test.ts`).

## 2. Shared DD/MM/YYYY Input Components

- [x] 2.1 Create `src/components/DateInput.tsx`, `src/components/DateTimeInput.tsx`, and shared `src/components/DateField.module.css` featuring a visible `<input type="text">` (`placeholder="DD/MM/YYYY"` / `"DD/MM/YYYY HH:MM"`, `inputMode="text"`, `tabular-nums`, forwarded `id`/`aria-*` props), an adjacent picker button calling `showPicker?.()` (wrapped in `try/catch` with focus fallback) on a visually hidden `aria-hidden="true"` `tabIndex={-1}` native `<input>`, `lastEmittedRef` draft sync, and both `commitMode="immediate"` (forms) and `commitMode="on-valid"` (navigation). Verify with `src/components/DateInput.test.tsx` covering typing valid/invalid/empty values, leap-day entry, `commitMode="on-valid"` revert on invalid or capped blur, external prop resets, native picker change updates, and unambiguous `getByLabelText` targeting.

## 3. Navigation, Backup Display, and Exercise Text Formatting

- [x] 3.1 Replace the `<input type="date">` in `src/features/navigation/TopNav.tsx` with `DateInput` (`commitMode="on-valid"`, `max={today}`), adjust `src/features/navigation/TopNav.module.css` so `DD/MM/YYYY` and the picker icon fit cleanly, and add a defensive `isDateKey(nextDate)` guard in `src/App.tsx`'s `handleDateChange`. Verify that `TopNav` renders the active date as `DD/MM/YYYY`, last backup status as `DD/MM/YYYY HH:MM`, and `BackupRestoreDrawer` preview export timestamp as `DD/MM/YYYY HH:MM`, while JSON backups, filenames, and CSV exports remain ISO `YYYY-MM-DD` (verified via existing backup/CSV unit tests plus `e2e/tracker.spec.ts` in Task 5).
- [x] 3.2 Update raw `YYYY-MM-DD` date strings to call `formatDateKey(...)` in `src/domain/exerciseLifecycle.ts` (`Paused until`, `Ended`), `src/domain/exerciseSchedule.ts` (before-start, inactive, and already-scheduled errors), `src/features/exercises/ExerciseCard.tsx` (`Moved from`), `src/features/exercises/ExerciseBoard.tsx` (`moved to`, `Starts`), and `src/features/exercises/ExerciseSection.tsx` (undo-move blocked error). Update `src/domain/exerciseLifecycle.test.ts`, `src/domain/exerciseSchedule.test.ts`, `src/domain/exerciseSummary.test.ts`, and `src/features/exercises/ExerciseTrendStrip.test.tsx` to assert `DD/MM/YYYY` output and verify with `npm test -- src/domain/exerciseLifecycle.test.ts src/domain/exerciseSchedule.test.ts src/domain/exerciseSummary.test.ts src/features/exercises/ExerciseTrendStrip.test.tsx`.

## 4. Feature Form Controls and Tracker Layout

- [x] 4.1 Replace all 4 `<input type="datetime-local">` controls in `src/features/pain/PainSection.tsx` (create and edit start/end) with `DateTimeInput` (`commitMode="immediate"`), widen `.trackerRow` first grid column under `@media (max-width: 480px)` in `src/features/pain/PainSection.module.css` from `66px` to `84px` so `DD/MM/YYYY` fits without wrapping, and update `src/features/pain/PainSection.test.tsx` to enter `DD/MM/YYYY HH:MM` (covering retrospective entry, 6-hour auto-close, invalid calendar date rejection, and `DD/MM/YYYY` display). Verify with `npm test -- src/features/pain/PainSection.test.tsx`.
- [x] 4.2 Replace both `<input type="datetime-local">` controls in `src/features/tablets/TabletSection.tsx` (create and edit `occurredAt`) with `DateTimeInput` (`commitMode="immediate"`), ensuring live rolling-limit preview stays guarded on `isDateTimeInputValid(occurredAt)` while typing invalid drafts. Extend `src/features/tablets/TabletSection.test.tsx` to cover `DD/MM/YYYY HH:MM` retrospective entry, rolling-limit recalculation, invalid date rejection, and `DD/MM/YYYY` tracker/history rendering; verify with `npm test -- src/features/tablets/TabletSection.test.tsx`.
- [x] 4.3 Replace `<input type="date">` in `src/features/exercises/LifecycleControls.tsx` and `src/features/exercises/ExerciseMovePopover.tsx` with `DateInput`, and replace `<input type="datetime-local">` in `src/features/exercises/ExerciseLogPopover.tsx` with `DateTimeInput` (`commitMode="immediate"`). Verify with component tests (added/updated in `src/features/exercises/`) covering `DD/MM/YYYY` pause resume validation, move-day validation, and `DD/MM/YYYY HH:MM` retrospective log details and invalid date rejection.

## 5. End-to-End Verification and Documentation Hygiene

- [x] 5.1 Update `e2e/tracker.spec.ts` to verify `DD/MM/YYYY` top navigation display and `DD/MM/YYYY HH:MM` pain/tablet/exercise flows (including reading/filling the `DD/MM/YYYY HH:MM` value on `Start date and time` / `End date and time` and verifying CSV/ZIP export filenames retain `YYYY-MM-DD`), and add a brief note in `README.md` documenting that user-facing dates use `DD/MM/YYYY` (`DD/MM/YYYY HH:MM`) while storage, backups, and CSV exports keep ISO `YYYY-MM-DD`.
- [x] 5.2 Audit `src/` to confirm no visible native `type="date"` / `type="datetime-local"` inputs (outside the two visually hidden picker elements inside `src/components/DateInput.tsx` and `src/components/DateTimeInput.tsx`) and no `Intl.DateTimeFormat(undefined, ...)` display formatters remain, then run the full verification suite:
  - `npx tsc -p tsconfig.app.json --noEmit`
  - `npx tsc -p tsconfig.node.json --noEmit`
  - `npm run lint`
  - `npm run test:coverage`
  - `npm run build`
  - `npm run test:e2e`
  Verify every command exits with status 0.

## Workflow follow-up

- After user sign-off on implementation and verification, archive this change (`openspec archive use-dd-mm-yyyy-date-format`) so all delta specs sync into `openspec/specs/` (including creating `openspec/specs/date-formatting/spec.md`) without leaving contradictory requirements.
- Verify the archived change and specs pass `openspec validate --strict`.
