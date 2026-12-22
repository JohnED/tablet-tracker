# Tasks

## 1. Domain model and calculations

- [x] 1.1 Add `Medication`, `TabletDoseLog`, and `PainCheckIn` domain types plus the shared `PAIN_SCALE` constant with the 1–10 terms and descriptions; verify `npx tsc -p tsconfig.app.json` passes with the new types.
- [x] 1.2 Add local-date helpers (`toLocalDateKey`, date-key arithmetic, 30-day window generation) and pure selectors for rolling tablet totals, date-scoped logs, 30-day tablet totals, and 30-day pain average/maximum; verify the helpers against sample timestamps in a browser console or throwaway script, including an evening entry near a day boundary.

## 2. Storage and migration

- [x] 2.1 Extend the repository boundary with `update(id, changes)` and add v2 repositories with validators for medications, tablet dose logs, pain check-ins, and backup state; verify `npm run build` succeeds and a dev save/reload round-trip works through the repositories.
- [x] 2.2 Add the idempotent v1→v2 migration for legacy pain entries and tablet intakes, preserving IDs and leaving v1 keys untouched; verify by seeding legacy `localStorage` data in DevTools, reloading, and confirming each legacy entry appears once with its legacy marker.
- [x] 2.3 Add a migration marker and ensure a second reload does not duplicate records; verify the v2 record count stays stable across reloads.

## 3. App shell and date navigation

- [x] 3.1 Add the shared `selectedDate` state and data-refresh version to `App`, and build the top navigation bar with app identity, date controls, **Add Medication**, and **Back up now**; verify the controls render and the date defaults to today.
- [x] 3.2 Wire previous/next/today and the date input to the shared selected date, cap the date at today, and pass the date to both feature sections; verify changing the date updates every date-based view together.

## 4. Medication management

- [x] 4.1 Build the accessible **Add Medication** modal/drawer with name, dosage, schedule, tablets per dose, maximum tablets per period, and period hours, including inline validation and dismissal without saving; verify valid saves and each invalid case (missing field, non-positive value, fractional period, maximum below one dose).
- [x] 4.2 Load and persist medications through the repository, expose them in the tablet dropdown, and display the selected medication's dosage, schedule, tablets per dose, limit, and period; verify medications survive a reload and all details appear after selection.

## 5. Tablet logging and history

- [x] 5.1 Rework the tablet form to select a saved medication, show its dosage, default actual tablets to tablets per dose, accept a retrospective date/time, and validate medication, tablets, and time; verify each valid and invalid submission.
- [x] 5.2 Add the live rolling-limit calculation and warning indicator, including the medication, projected total, maximum, and period, without blocking save; verify below-limit, over-limit, changed-time, other-medication, and save-anyway cases.
- [x] 5.3 Filter the tablet history to the selected date, show date/time, medication, dosage, actual tablets, notes, and the retained over-limit warning; verify earlier-day review and the empty state.

## 6. 30-day tablet tracker

- [x] 6.1 Build the 30-day tablet tracker from the daily-total selector, showing each day's total tablets per medication, an empty state, and a window ending on the selected date; verify totals with multi-day sample data and confirm the window shifts when the date changes.

## 7. Pain check-in and history

- [x] 7.1 Replace the pain form with the 1–10 clinical check-in: autopopulated retrospective start time, level control showing terms and descriptions, selected-level summary, optional start note, optional end time/end note, and validation; verify every level label, open and closed saves, and invalid end-before-start rejection.
- [x] 7.2 Implement the 6-hour auto-close rule in the save path, closing every qualifying open check-in to the new start time while leaving older, later, and already-closed entries unchanged; verify the 3-hour, exactly-6-hour, over-6-hour, retrospective-earlier, multiple-open, and closed-entry cases.
- [x] 7.3 Filter the pain history to the selected date and show start time, level and term, start note, end time/end note, and open/closed indicators; verify mixed open/closed entries and the empty state.

## 8. 30-day pain tracker

- [x] 8.1 Build the 30-day pain tracker above the Pain Check-In, showing each day's average pain level (one decimal) and a distinct, labelled maximum marker, with no value on empty days and a window ending on the selected date; verify multi-entry averages, single-entry days, empty days, and date-window shifts.

## 9. Daily backup

- [x] 9.1 Implement the JSON export service with schema version, export timestamp, all medications, tablet logs, pain check-ins, and last-backup time, plus the dated filename and download error handling; verify the downloaded file parses and contains every record.
- [x] 9.2 Implement noon scheduling, missed-noon catch-up on load, focus/visibility re-checks, and duplicate-noon prevention using the stored last-backup time; verify by adjusting `lastBackupAt` and the browser clock or timer logic for before-noon, missed-noon, on-time, and already-backed-up cases.
- [x] 9.3 Wire **Back up now** and a visible success/error status to the navigation bar; verify manual backup works at any time and does not suppress a later scheduled noon backup.
- [x] 9.4 Update `README.md` with the medication, tracker, pain check-in, and backup behavior, including the automatic-download limitation; verify the documented development and build commands still run as written.

## 10. Integration and verification

- [x] 10.1 Apply the shared tracker, warning, drawer, and navigation styles with responsive layout and accessible labels, focus handling, `aria-live` status, and non-color-only maximum markers; verify keyboard navigation, Escape dismissal, and narrow/wide viewport layouts.
- [x] 10.2 Run `npx tsc -p tsconfig.app.json` (TypeScript no-emit check) and `npm run build`, then smoke-test the full flow: migrate legacy data, add a medication, log normal and over-limit doses, review an earlier day, save open/closed pain check-ins, confirm auto-close, check both 30-day trackers, and download manual plus catch-up backups.

## Workflow follow-up

- Archive the change after implementation and review are complete.
- Verify the archived change and the updated main specs.
