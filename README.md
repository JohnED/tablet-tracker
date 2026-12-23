# Pain, Tablet & Exercise Tracker

A browser-only single-page app for tracking pain levels, medication/tablet intake, and prescribed exercises over time.

## What it does

- **Top navigation** with a shared historical date selector (capped at today), **Add Medication**, **Add Exercise**, **Export CSV**, **Restore backup**, **Back up now**, and a visible **Last backup** timestamp.
- **Medications** store a name, dosage, schedule, tablets per dose, maximum tablets per period, and period length in hours. Saved medications can be edited or deleted (with inline confirmation); historical tablet logs keep their saved medication name and dosage snapshots.
- **Tablet logging** picks a saved medication, shows its dosage, defaults the actual tablets to the tablets per dose, and accepts retrospective (non-future) dates and times. A live rolling-limit warning names the medication, projected total, maximum, and period; it never blocks saving and stays visible on historical logs when exceeded. Saved dose logs can be edited (re-evaluating rolling-limit warnings live) or deleted with inline confirmation.
- **Tablet tracker** shows daily tablet totals per medication for the 30 days ending on the selected date.
- **Pain check-ins** use a 1–10 clinical scale (Very Mild through Unimaginable / Unspeakable) with a short description for each level. Start time defaults to now (future start/end timestamps are rejected), and start note, end time, and end note are optional. Saving a new check-in automatically closes any open check-in that started up to 6 hours earlier (atomic batch update), setting its end time to the new check-in's start time. Saved check-ins can be edited (including manually closing an open check-in) or deleted with inline confirmation.
- **Pain tracker** shows each day's average pain level (one decimal) and a distinct maximum marker for the 30 days ending on the selected date.
- **Exercises** appear in a full-width card grid below Pain and Tablets with optional sets, repetitions, duration (`seconds`/`minutes`, preserved accurately across unit toggles), rest time, resistance, categories (`Rehab / Physio`, `Strength`, `Mobility`, `Cardio`, `Stretching`, plus custom case-insensitively deduplicated categories), weekday schedules, and instructions.
  - Supports 1-click quick check-off and unchecking per daily slot, plus an inline **Log details** popover for retrospective (non-future) completion timestamps, actual metrics, and session notes while preserving target snapshots.
  - Cards can be reordered via drag-and-drop or `←` / `→` buttons (scoped within each category when **Group by category** is enabled).
  - Supports occurrence overrides (**Move day**, including future dates but not before the exercise start date; **Skip** / **Restore** for everyday exercises; **+ Add for this day** / **Remove bonus** for off-schedule exercises), guarding against silently orphaning already-logged slots.
  - Supports lifecycle controls (**Pause** with optional future resume date, **End**, **Resume**, **Restart**), inline-confirmed **Delete**, collapsible **Off-schedule**, **Paused & Ended**, and **Skipped** drawers, and simple consecutive scheduled-day streaks (`🔥 Nd`, no shields).
- **Exercise tracker (`Last 30 days exercise`)** shows a compact horizontal 30-day strip of clickable rounded vertical bars anchored to today (shifting only when reviewing dates older than 29 days ago), color-coded by completion percentage (`>90%` green, `50–90%` amber, `<50%` red, flat grey dash when no logs match), with an inline **All exercises** / per-exercise filter dropdown and a right-aligned summary readout alongside the chronological list of that day's exercise logs.
- The app automatically refreshes **today** across midnight and on window focus/visibility changes so long-lived tabs stay current.
- **Date format**: User-facing dates and timestamps always display and accept numeric `DD/MM/YYYY` and 24-hour `DD/MM/YYYY HH:MM` regardless of browser locale, while stored records, JSON backups, download filenames, and CSV exports keep ISO / `YYYY-MM-DD` formats.

## Data and storage

All data stays in this browser's `localStorage` and is only accessed through `src/storage/`. Records include ISO timestamps (and mutable records record `updatedAt` when edited). If browser storage is full, blocked, or contains unrecognised/corrupt records, the app displays a **Browser storage notice** banner and preserves unrecognised entries (backing up unparseable raw strings under `<key>.corruptBackup`) instead of silently discarding them.

Storage keys:

| Key | Contents |
| --- | --- |
| `ptt.medications.v2` | Medication definitions |
| `ptt.tabletDoses.v2` | Tablet dose logs |
| `ptt.painCheckIns.v2` | Pain check-ins |
| `ptt.exercises.v1` | Exercise definitions (array order = display order) |
| `ptt.exerciseLogs.v1` | Exercise completion logs with target snapshots |
| `ptt.exerciseMeta.v1` | Exercise categories, occurrence overrides, and grouping preference |
| `ptt.backupState.v1` | Last backup time |
| `ptt.migration.v2` | One-time legacy migration marker |

Legacy data is migrated once at startup:

- `ptt.painEntries.v1`: `occurredAt` becomes `startedAt`, `notes` becomes `startNote`, levels are clamped to 1–10 (0 becomes 1), and entries are marked legacy.
- `ptt.tabletIntakes.v1`: entries become dose logs with `tablets: 1` and `legacy: true` because the original free-text dose cannot be converted reliably. Legacy dose logs have no medication link, so they appear in history and the 30-day tracker but do not count toward a medication's rolling limit.

The original v1 keys are left untouched. The migration is idempotent: it is guarded by `ptt.migration.v2` and skips IDs that already exist in the v2 keys.

## Backups, Restore, and Excel CSV Export

A JSON backup (schema version `4`) contains the schema version, export timestamp, browser IANA `timeZone` identifier (or `null`), all medications, tablet dose logs, pain check-ins, exercises, exercise logs, exercise metadata (including optional `updatedAt` and per-override `createdAt` ISO timestamps), and the last recorded backup time. All newly created records populate both `createdAt` and `updatedAt` consistently. Files are named `tablet-tracker-backup-YYYY-MM-DD.json`.

- While the app is open, a backup is initiated automatically at 12:00 PM local time.
- Loading the app at or after noon triggers a catch-up backup if none has been recorded since that noon.
- The app re-checks on window focus and tab visibility changes to recover from sleep or suspended timers.
- **Back up now** triggers a manual backup at any time. A manual backup triggered **before** noon does not suppress that day's scheduled noon backup; a manual backup triggered **at or after** noon satisfies that day's noon backup window.
- **Restore backup** validates uploaded JSON backups (schema version `2`, `3`, or `4`) before changing any data, previews record counts, and lets you choose **Merge** (recommended; keeps existing matching IDs and adds missing records) or **Replace all data** (requires explicit confirmation).
- **Export CSV** offers two zero-dependency Excel-ready downloads:
  - **Download all CSVs (.zip)** (`tablet-tracker-csv-YYYY-MM-DD.zip`) containing 7 flat tables (`daily-summary.csv`, `pain-check-ins.csv`, `tablet-dose-logs.csv`, `exercise-logs.csv`, `medications.csv`, `exercises.csv`, and `exercise-overrides.csv`).
  - **Download daily summary (.csv)** (`tablet-tracker-daily-summary-YYYY-MM-DD.csv`) with one row per local day joining pain, tablet, and exercise metrics.
  - Every CSV uses a UTF-8 BOM, RFC 4180 quoting, formula-injection neutralization (leading `=`, `+`, `-`, `@`, tab, or carriage return prefixed with `'`), local `YYYY-MM-DD`/`HH:MM` columns, raw UTC ISO timestamps, and `time_zone`.
  - **Note:** `exceeded_rolling_limit` in `tablet-dose-logs.csv` evaluates against the linked medication's current limit and is left blank for legacy entries or deleted medications.
- A failed download shows an error and does not update the last-backup time.

**Limitation:** browsers may block or prompt for automatic downloads that are not tied to a user gesture. If the automatic download does not appear, use **Back up now** and allow downloads for this site. The stored "last backup" time is best-effort and reflects when the download was started, not confirmed.

## Development

```bash
npm install
npm run dev
```

## Verification

```bash
npx tsc -p tsconfig.app.json --noEmit
npx tsc -p tsconfig.node.json --noEmit
npm run lint
npm test
npm run test:coverage
npm run build
npm run test:e2e
```

CI runs all of these checks automatically via `.github/workflows/ci.yml`.

## Build

```bash
npm run build
```

The production build is written to `dist/`.
