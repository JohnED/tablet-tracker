# Date Formatting Specification

## Purpose

Standardize every user-facing date and date-time display and input across the tracker on locale-independent numeric `DD/MM/YYYY` and 24-hour `DD/MM/YYYY HH:MM` formats, while keeping internal persistence, JSON backups, filenames, and CSV exports in ISO / `YYYY-MM-DD` form.

## Requirements

### Requirement: Locale-independent DD/MM/YYYY date display
The system SHALL render every user-facing calendar date in numeric `DD/MM/YYYY` format (zero-padded day, zero-padded month, four-digit year) regardless of the browser or operating system locale.

#### Scenario: Render dates consistently under an en-US browser locale
- **WHEN** a user views the tracker on a browser configured with `en-US` locale on 5 January 2026
- **THEN** the active date indicator, 30-day pain tracker, 30-day tablet tracker, 30-day exercise trend strip readout, and exercise status or schedule labels all display `05/01/2026` rather than `01/05/2026`, `Jan 5, 2026`, or `2026-01-05`

#### Scenario: Distinguish day and month unambiguously
- **WHEN** a calendar date is 4 July 2026
- **THEN** the user-facing display renders `04/07/2026`

### Requirement: Locale-independent DD/MM/YYYY HH:MM timestamp display
The system SHALL render every user-facing date-and-time timestamp in 24-hour numeric `DD/MM/YYYY HH:MM` format (zero-padded day, month, hour, and minute) in the user's local timezone regardless of browser locale.

#### Scenario: Render afternoon timestamp in 24-hour day-first form
- **WHEN** a saved record has a local timestamp of 23 December 2026 at 14:05
- **THEN** history lists, accessible delete labels, the top navigation backup status, and the backup restore preview display `23/12/2026 14:05`

#### Scenario: Render midnight timestamp with zero-padded hour
- **WHEN** a saved record has a local timestamp of 1 February 2026 at 00:09
- **THEN** the timestamp displays `01/02/2026 00:09`

### Requirement: DD/MM/YYYY date-only input and calendar picker
Every user-facing date-only input control SHALL display and accept dates in `DD/MM/YYYY` format rather than the browser's locale-formatted mask, and SHALL remain usable with both keyboard typing and a calendar picker button.

#### Scenario: Edit a date input by typing DD/MM/YYYY
- **WHEN** the user types `09/12/2026` into a date input control
- **THEN** the control interprets the input as 9 December 2026 and displays `09/12/2026`

#### Scenario: Pick a date from the calendar picker
- **WHEN** the user activates the calendar picker button beside a date input and chooses 14 March 2026
- **THEN** the visible input displays `14/03/2026`

### Requirement: DD/MM/YYYY HH:MM date-time input and picker
Every user-facing date-and-time input control SHALL display and accept local timestamps in 24-hour `DD/MM/YYYY HH:MM` format rather than the browser's locale-formatted mask, and SHALL remain usable with both keyboard typing and a picker button.

#### Scenario: Enter a retrospective timestamp in DD/MM/YYYY HH:MM
- **WHEN** the user enters `22/12/2026 08:30` into a date-and-time input control
- **THEN** the system interprets the timestamp as 22 December 2026 at 08:30 local time and displays `22/12/2026 08:30`

#### Scenario: Display default current time in DD/MM/YYYY HH:MM
- **WHEN** a new pain check-in, tablet dose log, or exercise detail log form opens at 5 January 2026, 09:07 local time
- **THEN** the date-and-time input is pre-filled with `05/01/2026 09:07`

### Requirement: Strict calendar validation for user-entered dates and times
The system MUST validate typed `DD/MM/YYYY` and `DD/MM/YYYY HH:MM` inputs strictly against real calendar dates and 24-hour clock bounds, rejecting malformed strings, rolled-over dates, and out-of-range times with a clear validation message.

#### Scenario: Reject impossible calendar date
- **WHEN** the user enters `31/02/2026` or `29/02/2026` into a date or date-time field and submits
- **THEN** the system does not silently roll the date into March, blocks saving, and displays a validation error

#### Scenario: Reject out-of-range time or wrong format
- **WHEN** the user enters `23/12/2026 25:00` or `2026-12-23 10:00` into a date-time field and submits
- **THEN** the system blocks saving and displays a validation error

#### Scenario: Accept valid leap-day date
- **WHEN** the user enters `29/02/2028 10:15` into a date-time field
- **THEN** the system accepts the timestamp as 29 February 2028 at 10:15 local time

### Requirement: Preserve ISO persistence, backups, filenames, and CSV formats
Changing the user-facing format to `DD/MM/YYYY` MUST NOT alter stored ISO timestamps or `YYYY-MM-DD` date keys, JSON backup schema v4 payloads, download filenames, or CSV export columns.

#### Scenario: Export unchanged backup and CSV formats after entering DD/MM/YYYY input
- **WHEN** a user enters a record as `23/12/2026 14:30` and downloads a JSON backup or CSV export
- **THEN** the stored record and JSON backup contain ISO-8601 timestamps, filenames keep `YYYY-MM-DD`, and CSV local date columns keep `YYYY-MM-DD` with `HH:MM` time columns
