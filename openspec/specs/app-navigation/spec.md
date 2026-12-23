# App Navigation Specification

## Purpose

Provide a consistent top-level navigation surface that shares a historical date selection across the tracker and gives users direct access to medication creation and backups.

## Requirements

### Requirement: Top navigation bar
The system SHALL display a persistent top navigation bar containing the app identity (**Pain, Tablet & Exercise Tracker**), a historical date selector, an **Add Medication** button, an **Add Exercise** button, an **Export CSV** button, a **Restore backup** button, a **Back up now** button, and the last recorded backup time (with a reminder that automatic downloads depend on browser settings).

#### Scenario: Navigation controls are visible
- **WHEN** the app finishes loading
- **THEN** the top navigation bar shows the app identity, date selector, **Add Medication**, **Add Exercise**, **Export CSV**, **Restore backup**, **Back up now**, and last backup status

#### Scenario: Open CSV export from navigation
- **WHEN** the user activates **Export CSV**
- **THEN** the system opens the CSV export drawer with options to download all CSVs (`.zip`) or the daily summary (`.csv`)

#### Scenario: Open medication creation from navigation
- **WHEN** the user activates **Add Medication**
- **THEN** the system opens the medication creation modal or drawer

#### Scenario: Open exercise creation from navigation
- **WHEN** the user activates **Add Exercise**
- **THEN** the system opens the exercise creation modal or drawer

#### Scenario: Open backup restore from navigation
- **WHEN** the user activates **Restore backup**
- **THEN** the system opens the JSON backup restore drawer

#### Scenario: Trigger a manual backup from navigation
- **WHEN** the user activates **Back up now**
- **THEN** the system starts a manual JSON backup download

### Requirement: Historical date selection
The system SHALL let the user choose a historical date using previous-day, next-day, today, and direct `DD/MM/YYYY` date-input controls (with a calendar picker button). The selected date MUST default to today in the user's local timezone and MUST NOT be later than today.

#### Scenario: Default to today
- **WHEN** the app loads without a previously selected date
- **THEN** the selected date is today and the date input and active date indicator display it in `DD/MM/YYYY` format

#### Scenario: Move to a previous day
- **WHEN** the user activates the previous-day control
- **THEN** the selected date moves back one calendar day and the control's displayed `DD/MM/YYYY` date updates

#### Scenario: Enter a valid DD/MM/YYYY historical date
- **WHEN** the user types `05/12/2026` into the top navigation date input (on or before today)
- **THEN** the selected date updates to 5 December 2026 and the input displays `05/12/2026`

#### Scenario: Ignore incomplete or invalid date edits while typing
- **WHEN** the user partially clears or enters an invalid string such as `31/02/2026` in the top navigation date input and leaves the field
- **THEN** the tracker retains the previously selected valid date and restores its `DD/MM/YYYY` display without breaking synchronized views

#### Scenario: Return to today
- **WHEN** the user activates the today control
- **THEN** the selected date becomes today

#### Scenario: Prevent a future date
- **WHEN** the user attempts to select a date later than today through the date input, calendar picker, or next-day control
- **THEN** the system keeps the selected date at today or earlier, displays that capped `DD/MM/YYYY` date, and does not move into the future

### Requirement: Selected date stays in sync across views
The system SHALL use one shared selected date for all date-based views. Changing the selected date MUST update the tablet log review, the 30-day tablet tracker, the pain check-in review, the 30-day pain tracker, the exercise board, the selected day's exercise log list, and the 30-day exercise trend strip highlight together (with the exercise trend strip anchored to `today` when `selectedDate` is within the last 30 calendar days, as specified in `exercise-trend-strip`).

#### Scenario: Change the selected date
- **WHEN** the user selects a different historical date
- **THEN** every date-based view updates to use that date in the same render cycle

#### Scenario: Show the active date
- **WHEN** a historical date is selected
- **THEN** the navigation bar displays that date in `DD/MM/YYYY` format as the active date for the tracker
