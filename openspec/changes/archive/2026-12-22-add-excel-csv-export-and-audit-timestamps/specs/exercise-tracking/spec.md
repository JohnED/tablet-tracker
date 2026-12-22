# Spec Delta

## MODIFIED Requirements

### Requirement: Local persistence and backup export
The system SHALL persist all exercise definitions, completion logs, categories, schedule overrides, and grouping preferences strictly in browser `localStorage` through the dedicated storage layer (`src/storage/`), and MUST include them in JSON backups using schema version `4` with `timeZone` metadata.

#### Scenario: Export exercise data in daily and manual backups
- **WHEN** a scheduled noon backup, catch-up backup, or manual **Back up now** download is triggered
- **THEN** the exported JSON has `schemaVersion: 4`, includes `timeZone`, and includes all saved exercises, exercise logs, and exercise metadata (including optional timestamps) alongside existing medication, tablet dose log, and pain check-in data

## ADDED Requirements

### Requirement: Exercise metadata and override timestamps
The system SHALL record an optional ISO `updatedAt` timestamp on `ExerciseMeta` whenever categories, grouping preferences, or schedule overrides are saved, and an optional ISO `createdAt` timestamp on each newly created `DateOverride` (`Move day`, `Skip`, or `Bonus`). Existing metadata and overrides without these fields MUST remain valid and readable.

#### Scenario: Stamp override creation time
- **WHEN** the user creates a `Move day`, `Skip`, or `Bonus` override for an exercise
- **THEN** the stored override includes an ISO `createdAt` timestamp and `ExerciseMeta.updatedAt` refreshes to the current ISO time

#### Scenario: Keep existing metadata without timestamps readable
- **WHEN** the app loads `ptt.exerciseMeta.v1` or restores a v3 backup whose metadata and overrides lack `updatedAt` / `createdAt`
- **THEN** the metadata passes validation and functions normally without migration errors
