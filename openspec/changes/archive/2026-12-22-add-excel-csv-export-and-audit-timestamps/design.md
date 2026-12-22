# Design

## Context

See `proposal.md` for motivation and scope. Current state:
- `Medication`, `Exercise`, and `ExerciseLog` always write `createdAt` and `updatedAt` ISO timestamps. `PainCheckIn` and `TabletDoseLog` always write `createdAt`, while `updatedAt` is only written on edit or auto-close. `ExerciseMeta` and `DateOverride` have no timestamps.
- JSON backups currently export `schemaVersion: 3` via `src/features/backup/backupService.ts` with no timezone identifier, and restore supports v2 and v3.
- Storage access is strictly isolated to `src/storage/` with validators and diagnostics (`storageDiagnostics.ts`).
- The app intentionally runs browser-only with zero backend and zero new runtime dependencies for Excel export.

## Goals / Non-Goals

**Goals:**
- Ensure every newly created record across all tracked entities populates consistent `createdAt` and `updatedAt` ISO timestamps without breaking legacy v2/v3 data.
- Capture `timeZone` in JSON backup exports (schema v4) while preserving backward-compatible restore for v2, v3, and v4.
- Produce Excel-ready flat CSV exports (7-table `.zip` bundle + standalone `daily-summary.csv`) in pure TypeScript with zero new npm dependencies.
- Protect Excel users from encoding corruption (UTF-8 BOM), UTC-to-local day confusion (`local_date` / `local_time` columns), and formula injection.

**Non-Goals:**
- Adding `.xlsx` binary workbook generation or new runtime npm dependencies (e.g., `exceljs`, `jszip`).
- Automated daily CSV downloads (scheduled noon backups stay lossless JSON).
- Displaying `createdAt` / `updatedAt` audit labels inside tracker cards (out of scope for Excel analysis).
- Modifying existing `localStorage` keys or running a destructive migration (missing `updatedAt` / `createdAt` remain optional on read).

## Decisions

### 1. Backward-compatible schema v4 with optional read-time audit fields
- **Choice:** Always set `updatedAt = nowIso` on newly created `PainCheckIn`, `TabletDoseLog`, and `ExerciseMeta` writes, and set `createdAt = nowIso` on newly created `DateOverride` records in `exerciseSchedule.ts`. Keep `updatedAt?` and `createdAt?` optional in TypeScript types and storage validators so existing stored records and v2/v3 backups remain valid without migration.
- **Alternative considered:** Mandatory `updatedAt` with a v3 localStorage migration. Rejected because it adds unnecessary mutation risk for existing users when read-time optionality achieves the same result for all new records.

### 2. Capture IANA `timeZone` at export time
- **Choice:** Add `getBrowserTimeZone(): string | null` in `src/utils/dateTime.ts` using `Intl.DateTimeFormat().resolvedOptions().timeZone` inside a `try/catch`. Store `timeZone` at the top level of JSON backup v4 and repeat it in each CSV row (`time_zone`) so rows remain self-contained when copied between sheets.
- **Alternative considered:** Storing timezone offset on every historical record. Rejected for now to avoid changing existing record schemas; CSV export derives `local_date` (`YYYY-MM-DD`) and `local_time` (`HH:MM`) using the browser's local timezone via existing `src/utils/dateTime.ts` helpers.

### 3. Pure-TypeScript RFC 4180 CSV serializer with UTF-8 BOM and formula neutralization
- **Choice:** Build `src/domain/csvExport.ts` with pure, Node-testable helpers:
  - Prepend `\uFEFF` (UTF-8 BOM) so Microsoft Excel renders `—`, `·`, and non-ASCII text accurately.
  - Quote fields containing `,`, `"`, `\n`, or `\r`, doubling embedded `"`.
  - Prefix free-text string cells matching `/^[=+\-@\t\r]/` with `'` before quoting to prevent Excel formula injection (numeric columns remain raw numbers so Excel sums/averages them cleanly).
- **Pre-computed Excel columns:**
  - `daily-summary.csv`: spans every local date from earliest recorded item (pain, tablet, or exercise log) through `today`, joining daily pain (`pain_count`, `pain_avg`, `pain_max`), tablet (`tablet_dose_count`, `tablet_total`), and exercise (`exercise_completed_slots`, `exercise_target_slots`, `exercise_percent`, `exercise_sessions`).
  - `pain-check-ins.csv`: adds `pain_term`, `duration_minutes` (rounded to 1 decimal when closed), `is_open`.
  - `tablet-dose-logs.csv`: adds `exceeded_rolling_limit` computed using existing `sumTabletsInWindow` against the current medication definition (blank/false for legacy or deleted medications).
  - `exercise-logs.csv`: preserves `slot_date`, `completed_local_date`, `completed_local_time`, `is_retrospective`, actuals, and target snapshots.
  - `medications.csv`, `exercises.csv`, and `exercise-overrides.csv` (including `created_at_utc`).

### 4. Uncompressed (stored) ZIP builder in pure TypeScript
- **Choice:** Implement `src/utils/zip.ts` writing standard PKZIP local file headers, central directory headers, end-of-central-directory record, UTF-8 filename flag (bit 11), DOS timestamp, and CRC32 (method `0` — stored / uncompressed). Typical tracker exports are a few KB, so compression brings negligible benefit while uncompressed ZIP is ~80 lines, deterministic, zero-dependency, and opens natively on ChromeOS, Windows, macOS, and Linux.
- **Alternative considered:** Triggering 7 separate CSV downloads at once. Rejected because Chrome blocks multiple unprompted downloads. Adding `jszip` or `fflate` was rejected because the user explicitly chose zero new runtime dependencies.

### 5. Reusing existing UI patterns
- **Choice:** Add `src/features/backup/ExportCsvDrawer.tsx` reusing `ModalDrawer` (inherits focus trap, Escape/backdrop dismissal, and styling tokens) and trigger it from an **Export CSV** button in `TopNav`. Build CSV export data strictly through repository reads in `src/features/backup/csvExportService.ts` (injectable deps, matching `backupService.ts`).

## Risks / Trade-offs

- **Risk:** Users viewing a backup in a different timezone after travel will see `local_date` / `local_time` formatted in the *exporting* browser's current timezone. → **Mitigation:** Export `time_zone` alongside raw UTC `*_utc` timestamps in every CSV row and JSON header so analysts can always verify or re-convert exact instants.
- **Risk:** `exceeded_rolling_limit` in `tablet-dose-logs.csv` uses the *current* medication limit (or cannot be calculated if the medication was deleted). → **Mitigation:** Document this in `README.md` and emit empty string (rather than a misleading `false`) when the linked medication no longer exists.
- **Risk:** Pure-TS ZIP writer could produce malformed headers if byte lengths vs UTF-16 string lengths are confused. → **Mitigation:** Encode filenames and contents with `TextEncoder` (`Uint8Array`), compute CRC32 over raw UTF-8 bytes, and add unit tests verifying PKZIP signatures, sizes, and CRC32 (plus a round-trip check using Node's `zlib`/Python `zipfile` or structure assertions).
