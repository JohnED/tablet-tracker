# Proposal

## Why

Exported tracker data is intended for downstream analysis in **Excel**, where nested JSON and UTC-only timestamps (`...Z`) require manual flattening and risk shifting evening entries onto the wrong calendar day around DST changes or timezones. In addition, `PainCheckIn` and `TabletDoseLog` leave `updatedAt` unset at creation and `ExerciseMeta` / `DateOverride` carry no ISO timestamps at all, making multi-export reconciliation and adherence analysis less reliable.

## What Changes

- **Uniform audit timestamps & timezone context (Option B+):**
  - Always populate both `createdAt` and `updatedAt` ISO timestamps at creation on `PainCheckIn` and `TabletDoseLog` (matching `Medication`, `Exercise`, and `ExerciseLog`), keeping existing records without `updatedAt` valid during storage reads and legacy restores.
  - Add optional `updatedAt` ISO timestamp to `ExerciseMeta` (stamped on category, grouping, and override updates) and optional `createdAt` ISO timestamp to `DateOverride` (stamped when creating `Move day`, `Skip`, or `Bonus` overrides).
  - Bump JSON backup schema from `3` to `4` (**BREAKING** for older external consumers that check `schemaVersion === 3`) to include top-level `timeZone` (IANA timezone string from `Intl.DateTimeFormat().resolvedOptions().timeZone` or `null` fallback), while keeping backup restore backward-compatible with schema versions `2`, `3`, and `4`.
- **Dependency-free Excel-ready CSV export (Option C):**
  - Add a pure-TypeScript CSV serializer with UTF-8 BOM (`\uFEFF`), RFC 4180 quoting, and spreadsheet formula-injection neutralization (leading `=`, `+`, `-`, `@`, `\t`, `\r` prefixed with `'`).
  - Add a pure-TypeScript uncompressed (stored, CRC32) `.zip` builder so all tables download in a single click without new runtime dependencies or browser multi-download blocking.
  - Export **7 flat CSV tables** ready for Excel PivotTables with local `YYYY-MM-DD` and `HH:MM` columns alongside raw UTC ISO timestamps and `time_zone`:
    - `daily-summary.csv` (one row per local day joining pain stats, tablet totals, and exercise completion/target/streak-free metrics)
    - `pain-check-ins.csv` (includes `pain_term`, `duration_minutes`, `is_open`)
    - `tablet-dose-logs.csv` (includes `exceeded_rolling_limit`)
    - `exercise-logs.csv` (includes `slot_date`, `completed_local_date`, `completed_local_time`, `is_retrospective`, actual + target snapshot columns)
    - `medications.csv`
    - `exercises.csv`
    - `exercise-overrides.csv` (includes `created_at_utc` when present)
  - Expose **Export CSV** in the top navigation bar opening a compact modal/menu (or drawer) with two choices: **Download all CSVs (.zip)** (`tablet-tracker-csv-YYYY-MM-DD.zip`) and **Download daily summary (.csv)** (`tablet-tracker-daily-summary-YYYY-MM-DD.csv`).
- **Keep JSON backup and CSV export separate:**
  - Lossless daily noon/catch-up/manual backup and restore continue using JSON. CSV export is strictly on-demand for Excel analysis.

## Capabilities

### New Capabilities
<!-- None — CSV export belongs inside the existing `daily-backup` export/backup capability, or wait: keeping cross-cutting changes cleanly in the existing capabilities avoids duplicate specs. -->

### Modified Capabilities
- `daily-backup`: Bump JSON backup export to `schemaVersion: 4` with `timeZone` metadata; accept schema versions `2`, `3`, and `4` on restore; add dependency-free Excel-ready CSV export (`.zip` bundle of 7 flat tables and single-file `daily-summary.csv`) with UTF-8 BOM, local date/time columns, formula-injection escaping, and pre-computed analysis columns.
- `app-navigation`: Add **Export CSV** entry point in the top navigation bar alongside existing backup and restore controls.
- `pain-entry-tracking`: Always record both `createdAt` and `updatedAt` ISO timestamps when a pain check-in is created (in addition to updating `updatedAt` on edit or auto-close).
- `tablet-intake-tracking`: Always record both `createdAt` and `updatedAt` ISO timestamps when a tablet dose log is created (in addition to updating `updatedAt` on edit).
- `exercise-tracking`: Record optional ISO `updatedAt` on `ExerciseMeta` and optional ISO `createdAt` on `DateOverride` when overrides, categories, or grouping preferences change; export `schemaVersion: 4` with `timeZone` metadata.

## Impact

- **Domain (`src/domain/`):** `src/domain/entries.ts` (document `updatedAt` always set for new records while keeping optional for legacy compatibility), `src/domain/exerciseTypes.ts` (optional `ExerciseMeta.updatedAt` and `DateOverride.createdAt`), `src/domain/exerciseSchedule.ts` (stamp `createdAt` on newly created overrides), and new pure export builders (e.g., `src/domain/csvExport.ts` for flat table rows, escaping, and formula safety).
- **Utils (`src/utils/`):** Helper to format local date/time (`YYYY-MM-DD` / `HH:MM`) and resolve browser IANA timezone; pure-TS uncompressed `.zip` + CRC32 builder (e.g., `src/utils/zip.ts`).
- **Storage (`src/storage/`):** Update `exerciseMetaStore.ts` validators to accept optional `updatedAt` on `ExerciseMeta` and optional `createdAt` on `DateOverride` (strict ISO check). No breaking changes to existing `localStorage` keys; existing records continue to load unchanged.
- **UI & Backup (`src/features/backup/`, `src/features/navigation/`, `src/features/pain/`, `src/features/tablets/`, `src/features/exercises/`, `src/App.tsx`):** Bump `BACKUP_SCHEMA_VERSION` to `4`, add `timeZone` to backup payload, accept v2/v3/v4 in `parseBackupJson`, add CSV export download service + compact `ExportCsvDrawer` (reusing `ModalDrawer`), add **Export CSV** trigger in `TopNav`, and stamp `updatedAt` at creation in `PainSection`, `TabletSection`, and `ExerciseMeta` writes.
- **Dependencies:** **None** (zero new runtime or dev npm dependencies).
- **Reconciliation reminder:** Upon archiving, sync all delta specs cleanly into `openspec/specs/` so no active specs contradict each other.
