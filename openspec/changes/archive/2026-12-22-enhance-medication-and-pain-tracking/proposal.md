# Proposal

## Why

The current tracker records free-text tablet entries and a 0–10 pain score, so it cannot enforce medication limits, review a specific day, or show trends over time. This change turns the scaffold into a practical daily tracker by adding reusable medication definitions, medication-aware logging with safety warnings, retrospective review, 30-day summaries, a richer pain check-in, and automatic JSON backups.

## What Changes

- Add a top navigation bar containing the app title, a historical date selector (previous/next/today plus a date input), an **Add Medication** button, and a **Back up now** action.
- Add an **Add Medication** modal/drawer that records medication name, dosage, schedule, tablets per dose, maximum tablets per period, period length in hours, and creation/update timestamps.
- Replace the free-text tablet intake form with a medication-aware logging form:
  - Select a medication from a dropdown; show its dosage once selected.
  - Default actual tablets taken to the medication's tablets per dose.
  - Support retrospective date/time entry.
  - Warn when the new dose would exceed the medication's maximum tablets in the rolling period window.
- Add a 30-day tablet tracker showing total tablets taken per medication per day, scoped to the selected historical date, with the selected day's individual dose logs and timestamps shown for review.
- **BREAKING** Replace the 0–10 pain score with a 1–10 clinical Pain Check-In that shows the clinical term and short description for each level, an autopopulated retrospective start date/time, an optional start note, and an optional manual end date/time with an optional end note.
- Automatically close any open pain entry by setting its end time to the new entry's start time when the new check-in starts within 6 hours of the open entry.
- Add a 30-day pain tracker above the Pain Check-In showing each day's average pain level and a distinct marker for that day's maximum pain level, synced to the historical date selector.
- Add an automated daily JSON backup that downloads at 12:00 PM local time, catches up on app load when noon was missed, and can be triggered manually.

## Capabilities

### New Capabilities

- `app-navigation`: Shared top navigation, historical date selection, and entry points for adding medications and triggering a backup.
- `medication-management`: Create and maintain medication definitions with dosage, schedule, dose limits, period length, and timestamps.
- `daily-backup`: Scheduled, catch-up, and manual JSON export of all tracker data.

### Modified Capabilities

- `tablet-intake-tracking`: Medication-linked dose logging, dosage display, actual-tablet counts, retrospective timestamps, rolling-limit warnings, 30-day per-medication totals, and date-scoped log review.
- `pain-entry-tracking`: 1–10 clinical pain check-ins with start/end times and notes, automatic 6-hour closing, and a 30-day average/maximum pain tracker.

## Impact

- **Code**: `src/App.tsx` shell and layout; new navigation, medication, backup, and tracker components; reworked tablet and pain features; new domain types and selectors in `src/domain/`; new repositories and a one-time legacy-data migration in `src/storage/`; date/window utilities in `src/utils/`; CSS Modules and global styles.
- **Data/persistence**: Browser `localStorage` only, still behind the repository boundary. Existing `ptt.painEntries.v1` and `ptt.tabletIntakes.v1` records are read and migrated into the new models; new keys are versioned (`v2`).
- **APIs/dependencies**: No backend, API, authentication, or new runtime dependency. Backup downloads use the browser Blob/object-URL APIs.
- **Behavioral/breaking changes**: Pain scoring moves from 0–10 to 1–10 and tablet logging moves from free-text medication/dose to a saved medication selection. Legacy entries remain visible after migration.
- **Assumptions**: "12:00 PM" means local noon; the rolling limit window is the medication's configured period in hours; the 30-day window ends on the selected historical date (inclusive); the clinical labels follow a recognized descriptive pain-intensity scale (Very Mild through Unimaginable/Unspeakable).
