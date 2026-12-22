# Daily Backup Specification

## Purpose

Protect local-only tracker data by producing downloadable JSON snapshots automatically each day and on demand.

## Requirements

### Requirement: Automatic noon backup
While the app is open, the system SHALL automatically create and download a JSON backup at 12:00 PM in the user's local timezone and record the backup time. The system MUST NOT create another automatic backup for the same day's noon while the app remains open.

#### Scenario: Download at noon
- **WHEN** the local time reaches 12:00 PM while the app is open and no backup has been recorded for that noon
- **THEN** the system downloads a JSON backup and records the backup time

#### Scenario: Avoid a duplicate noon download
- **WHEN** the app remains open past 12:00 PM after a backup was already recorded for that day's noon
- **THEN** the system does not start another automatic noon backup

### Requirement: Catch up on a missed noon backup
When the app loads at or after 12:00 PM local time and no backup has been recorded since the most recent noon, the system SHALL immediately create and download a catch-up JSON backup and record it.

#### Scenario: Catch up after a missed noon
- **WHEN** the app loads at 3:00 PM and the last backup was recorded before 12:00 PM that day
- **THEN** the system downloads a catch-up JSON backup and records the new backup time

#### Scenario: No catch-up before noon
- **WHEN** the app loads at 9:00 AM and no manual backup has been requested
- **THEN** the system does not start an automatic backup

#### Scenario: No catch-up after an on-time backup
- **WHEN** the app loads at 1:00 PM and a backup was already recorded after 12:00 PM that day
- **THEN** the system does not start another automatic backup

### Requirement: Manual backup trigger
The system SHALL let the user start a JSON backup at any time using the **Back up now** control. A manual backup triggered before 12:00 PM local time does not suppress that day's scheduled noon backup; a manual backup triggered at or after 12:00 PM satisfies that day's noon backup window.

#### Scenario: Back up on demand
- **WHEN** the user activates **Back up now**
- **THEN** the system downloads a JSON backup regardless of the daily schedule

### Requirement: Backup contents
Each backup MUST be a JSON document using schema version `3` containing `schemaVersion`, `exportedAt`, `lastBackupAt`, all `medications`, all `tabletDoseLogs`, all `painCheckIns`, all `exercises`, all `exerciseLogs`, and `exerciseMeta`.

#### Scenario: Export all tracker data
- **WHEN** a backup is created
- **THEN** the JSON has `schemaVersion: 3` and contains the export timestamp, last backup time, every saved medication, tablet dose log, pain check-in, exercise, exercise log, and exercise metadata

### Requirement: Restore from a JSON backup
The system SHALL allow the user to import a previously exported JSON backup (schema version `2` or `3`), validate its structure and records before making any changes, preview the record counts, and choose between **Merge** (keeping existing records with matching IDs and adding missing ones) or **Replace** (replacing stored records after explicit confirmation).

#### Scenario: Reject an invalid backup file
- **WHEN** the user uploads malformed JSON or an unsupported schema version
- **THEN** the system rejects the file, shows a clear validation error, and leaves existing stored data unchanged

#### Scenario: Restore valid backup data
- **WHEN** the user confirms restoring a valid backup in **Merge** or **Replace** mode
- **THEN** the system persists the validated records through `src/storage/`, refreshes all views, and displays a confirmation summary

### Requirement: Backup file and failure handling
The system SHALL name each backup file with the local backup date in the form `tablet-tracker-backup-YYYY-MM-DD.json`. If the download cannot be started, the system MUST show an error message and MUST NOT record that attempt as the last backup.

#### Scenario: Use a dated file name
- **WHEN** a backup is downloaded on 14 December 2026
- **THEN** the file is named `tablet-tracker-backup-2026-12-14.json`

#### Scenario: Report a failed backup
- **WHEN** the system cannot start the backup download
- **THEN** it shows an error message and leaves the last recorded backup time unchanged

### Requirement: Last backup visibility
The system SHALL display the last recorded backup timestamp in the interface (or indicate that no backup has been recorded yet) and note that automatic noon downloads depend on browser download permissions and represent when the download was initiated.
