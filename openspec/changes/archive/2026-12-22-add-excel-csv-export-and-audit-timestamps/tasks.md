# Tasks

## 1. Uniform Audit Timestamps & Timezone Metadata

- [x] 1.1 Add `getBrowserTimeZone()` and local `HH:MM` formatting helper (`toLocalTimeKey`) in `src/utils/dateTime.ts`, with unit tests in `src/utils/dateTime.test.ts` covering valid/fallback timezone and local date/time extraction; verify with `npm test`.
- [x] 1.2 Add optional `createdAt` to `DateOverride` and optional `updatedAt` to `ExerciseMeta` in `src/domain/exerciseTypes.ts`; stamp `createdAt` on newly created overrides in `src/domain/exerciseSchedule.ts` (keeping existing overrides readable); update `src/storage/exerciseMetaStore.ts` validators for strict optional ISO strings and add unit tests in `src/domain/exerciseSchedule.test.ts` and `src/storage/exerciseStorage.test.ts`; verify with `npm test`.
- [x] 1.3 Always set `updatedAt: nowIso` at creation on `PainCheckIn` in `src/features/pain/PainSection.tsx`, `TabletDoseLog` in `src/features/tablets/TabletSection.tsx`, and `ExerciseMeta` writes in `src/App.tsx` and `src/features/exercises/ExerciseSection.tsx` (preserving `createdAt` on edits and 6-hour auto-close); update `src/features/pain/PainSection.test.tsx` and `src/features/tablets/TabletSection.test.tsx` to assert `createdAt` and `updatedAt` at creation and after edit/auto-close; verify with `npm test`.
- [x] 1.4 Bump `BACKUP_SCHEMA_VERSION` from `3` to `4` in `src/features/backup/backupService.ts`, include `timeZone` in `BackupPayload`, and support restoring schema versions `2`, `3`, and `4` in `parseBackupJson`; update `src/features/backup/backupService.test.ts` and `src/features/backup/BackupRestoreDrawer.test.tsx` to cover v4 export plus v2/v3/v4 restore and reject unsupported versions; verify with `npm test`.

## 2. Pure-TypeScript CSV & ZIP Builders

- [x] 2.1 Create `src/utils/zip.ts` implementing a zero-dependency uncompressed (stored, method `0`, CRC32, UTF-8 filename flag) PKZIP builder over `Uint8Array`, with unit tests in `src/utils/zip.test.ts` verifying PKZIP headers, central directory, CRC32 values, UTF-8 byte lengths, and multi-file archives; verify with `npm test`.
- [x] 2.2 Create `src/domain/csvExport.ts` with RFC 4180 CSV serialization, UTF-8 BOM (`\uFEFF`), spreadsheet formula-injection neutralization (prefixing leading `=`, `+`, `-`, `@`, `\t`, `\r` with `'` on string cells only), and flat row builders for all 7 tables (`daily-summary.csv`, `pain-check-ins.csv`, `tablet-dose-logs.csv`, `exercise-logs.csv`, `medications.csv`, `exercises.csv`, `exercise-overrides.csv`) including `pain_term`, `duration_minutes`, `is_open`, `exceeded_rolling_limit`, `is_retrospective`, local `YYYY-MM-DD`/`HH:MM` columns, UTC ISO timestamps, and `time_zone`; add unit tests in `src/domain/csvExport.test.ts` covering quoting, BOM, formula escaping, retrospective timestamps, 6-hour auto-closed pain duration, rolling-limit flags (including deleted/legacy medications), and empty-data headers; verify with `npm test`.

## 3. CSV Export Service, UI, and Documentation

- [x] 3.1 Create `src/features/backup/csvExportService.ts` (injectable repository deps matching `backupService.ts`) providing `buildCsvFiles()`, `createCsvZipDownload()`, and `createDailySummaryCsvDownload()` with dated filenames (`tablet-tracker-csv-YYYY-MM-DD.zip` and `tablet-tracker-daily-summary-YYYY-MM-DD.csv`), plus unit tests in `src/features/backup/csvExportService.test.ts`; verify with `npm test`.
- [x] 3.2 Create `src/features/backup/ExportCsvDrawer.tsx` (reusing `ModalDrawer` for focus trapping and styling) offering **Download all CSVs (.zip)** and **Download daily summary (.csv)** with row-count preview and clear error handling; wire **Export CSV** in `src/features/navigation/TopNav.tsx` and `src/App.tsx`; add component test `src/features/backup/ExportCsvDrawer.test.tsx` and update `e2e/tracker.spec.ts` to verify opening **Export CSV** and triggering both downloads; verify with `npm test` and `npm run test:e2e`.
- [x] 3.3 Update `README.md` to document JSON backup schema v4 (`timeZone` metadata), uniform `updatedAt` timestamps, Excel-ready CSV export (`.zip` bundle and `daily-summary.csv`, UTF-8 BOM, formula safety, local vs UTC columns, and `exceeded_rolling_limit` caveat for deleted medications); verify documented commands and filenames match implementation.

## 4. Integration Verification

- [x] 4.1 Run all verification checks: `npx tsc -p tsconfig.app.json --noEmit`, `npx tsc -p tsconfig.node.json --noEmit`, `npm run lint`, `npm run test:coverage`, `npm run build`, and `npm run test:e2e`, and confirm zero errors/warnings and passing coverage thresholds.
- [x] 4.2 Open the exported `.zip` and `daily-summary.csv` in Excel (or verify byte-level with `unzip -t` + spreadsheet viewer) to confirm UTF-8 punctuation renders cleanly, dates/numbers parse as typed columns, formula-like notes stay literal text, and zero extra dependencies were added to `package.json`.

## Workflow follow-up

- Reconcile and sync all delta specs into `openspec/specs/` (`daily-backup`, `app-navigation`, `pain-entry-tracking`, `tablet-intake-tracking`, `exercise-tracking`) when archiving `add-excel-csv-export-and-audit-timestamps`.
- Archive the change after verification and user sign-off.
