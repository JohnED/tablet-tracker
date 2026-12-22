# Spec Delta

## MODIFIED Requirements

### Requirement: Backup contents
Each backup MUST be a JSON document using schema version `4` containing `schemaVersion`, `exportedAt`, `timeZone` (the browser's IANA timezone identifier, or `null` if unavailable), `lastBackupAt`, all `medications`, all `tabletDoseLogs`, all `painCheckIns`, all `exercises`, all `exerciseLogs`, and `exerciseMeta`.

#### Scenario: Export all tracker data
- **WHEN** a daily noon, catch-up, or manual backup is created
- **THEN** the JSON has `schemaVersion: 4`, includes `timeZone`, `exportedAt`, `lastBackupAt`, every saved medication, tablet dose log, pain check-in, exercise, exercise log, and exercise metadata (including optional metadata/override timestamps when present)

### Requirement: Restore from a JSON backup
The system SHALL allow the user to import a previously exported JSON backup (schema version `2`, `3`, or `4`), validate its structure and records before making any changes, preview the record counts, and choose between **Merge** (keeping existing records with matching IDs and adding missing ones) or **Replace** (replacing stored records after explicit confirmation).

#### Scenario: Reject an invalid backup file
- **WHEN** the user uploads malformed JSON or an unsupported schema version
- **THEN** the system rejects the file, shows a clear validation error, and leaves existing stored data unchanged

#### Scenario: Restore valid backup data
- **WHEN** the user confirms restoring a valid schema v2, v3, or v4 backup in **Merge** or **Replace** mode
- **THEN** the system persists the validated records through `src/storage/`, refreshes all views, and displays a confirmation summary

## ADDED Requirements

### Requirement: Excel-ready CSV export
The system SHALL offer an on-demand **Export CSV** flow with a single `.zip` bundle (`tablet-tracker-csv-YYYY-MM-DD.zip`) containing 7 flat CSV tables and a standalone `daily-summary.csv` download (`tablet-tracker-daily-summary-YYYY-MM-DD.csv`). Every CSV MUST use UTF-8 BOM, RFC 4180 quoting, formula-injection escaping, local `YYYY-MM-DD`/`HH:MM` columns, raw UTC ISO timestamps, and `time_zone`.

#### Scenario: Export full CSV bundle for Excel
- **WHEN** the user activates **Download all CSVs (.zip)**
- **THEN** the system downloads a single uncompressed `.zip` archive containing `daily-summary.csv`, `pain-check-ins.csv`, `tablet-dose-logs.csv`, `exercise-logs.csv`, `medications.csv`, `exercises.csv`, and `exercise-overrides.csv`

#### Scenario: Export standalone daily summary CSV
- **WHEN** the user activates **Download daily summary (.csv)**
- **THEN** the system downloads a single CSV with one row per local calendar day combining daily pain average/maximum/count, tablet dose count/total, and exercise completed/target/percent

#### Scenario: Preserve retrospective timestamps and auto-closed pain duration
- **WHEN** a user exports data containing a retrospective pain check-in (closed automatically at the 6-hour boundary or manually) and a retrospective exercise log
- **THEN** `pain-check-ins.csv` reports the local start/end dates and times, computed `duration_minutes`, `is_open`, and separate `created_at_utc`/`updated_at_utc`, while `exercise-logs.csv` distinguishes `slot_date`, `completed_local_date`, `completed_local_time`, and `is_retrospective`

#### Scenario: Flag tablet doses exceeding the rolling limit
- **WHEN** a tablet dose log exceeds its medication's configured maximum tablets in the rolling window ending at that dose's `occurredAt`
- **THEN** `tablet-dose-logs.csv` sets `exceeded_rolling_limit` to `true` for that row, `false` for doses within the limit, and leaves it blank when the linked medication no longer exists

#### Scenario: Neutralize spreadsheet formulas in free-text fields
- **WHEN** a user note, medication name, or exercise name begins with `=`, `+`, `-`, `@`, tab, or carriage return
- **THEN** the exported CSV prefixes that cell value with a single quote (`'`) so Excel displays it as literal text rather than executing a formula
