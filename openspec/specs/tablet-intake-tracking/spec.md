# Tablet Intake Tracking Specification

## Purpose

Enable users to record and review tablet or medication intake so they can track what they took and when.

## Requirements

### Requirement: User can record a tablet intake entry
The system SHALL allow a user to record a tablet dose log by selecting a saved medication, entering the actual tablets taken, and supplying a date and time (`DD/MM/YYYY HH:MM`), with optional notes. The system MUST default actual tablets to the medication's tablets per dose, show the selected medication's dosage, and reject saving when the medication, actual tablets, or date and time is missing or invalid.

#### Scenario: Save a valid tablet intake entry
- **WHEN** the user selects a medication, provides a valid `DD/MM/YYYY HH:MM` date and time and actual tablets taken, and submits the dose log
- **THEN** the system saves the log with the medication, dosage, actual tablets, and ISO date and time, and shows it in the tablet history for that date

#### Scenario: Show dosage and default tablets on selection
- **WHEN** the user selects a medication from the dropdown
- **THEN** the system displays that medication's dosage and sets the actual tablets field to the medication's tablets per dose

#### Scenario: Record a retrospective dose
- **WHEN** the user selects a past `DD/MM/YYYY HH:MM` date and time (for example, `20/12/2026 07:45`) and submits a valid dose log
- **THEN** the system saves the log with the supplied past ISO `occurredAt` timestamp and sets both `createdAt` and `updatedAt` to the current save time

#### Scenario: Reject an incomplete tablet intake entry
- **WHEN** the user attempts to submit a dose log without a medication, actual tablets, or a date and time
- **THEN** the system does not save the log and shows a validation message indicating the missing information

#### Scenario: Reject an invalid calendar date or time
- **WHEN** the user enters an impossible or malformed date and time such as `31/02/2026 08:00` or `22/12/2026 24:30`
- **THEN** the system does not save the log and shows a validation message indicating the date and time is invalid

#### Scenario: Reject an invalid tablet count
- **WHEN** the user enters zero, a negative number, or a non-numeric value for actual tablets taken
- **THEN** the system does not save the log and shows a validation message for the tablet count

#### Scenario: Reject future dose timestamps
- **WHEN** the user submits a tablet dose log whose date and time is later than the current local time
- **THEN** the system blocks saving and shows a validation message explaining that the dose time cannot be in the future

### Requirement: Tablet dose log audit timestamps at creation and modification
Every newly created tablet dose log MUST record both `createdAt` and `updatedAt` ISO timestamps (initially equal) alongside its retrospective-capable `occurredAt` timestamp. Editing a dose log MUST refresh `updatedAt` without altering `createdAt` while rolling-window limit warnings recalculate against `occurredAt`. Legacy records missing `updatedAt` MUST remain valid and readable.

#### Scenario: Stamp new retrospective tablet dose log
- **WHEN** the user logs a tablet dose with a past `occurredAt` timestamp (whether within or exceeding the rolling-window limit)
- **THEN** the saved dose log stores the supplied past `occurredAt` and sets both `createdAt` and `updatedAt` to the current ISO save time

#### Scenario: Preserve createdAt when editing a dose log
- **WHEN** the user edits an existing tablet dose log's count, notes, or timestamp
- **THEN** `createdAt` remains unchanged, `updatedAt` refreshes to the save time, and rolling-window limit evaluation uses the updated `occurredAt` and tablet count

### Requirement: Edit and delete tablet dose logs
The system SHALL let the user edit an existing tablet dose log (with its date and time shown and editable as `DD/MM/YYYY HH:MM`, recording an ISO `updatedAt` timestamp and re-evaluating rolling-limit warnings) and delete a dose log with inline confirmation.

#### Scenario: Edit a saved dose log
- **WHEN** the user modifies a dose log's tablet count, `DD/MM/YYYY HH:MM` timestamp, or notes and saves valid values
- **THEN** the updated log persists with an ISO `updatedAt` timestamp and the rolling-limit warnings and 30-day tracker recalculate

#### Scenario: Delete a saved dose log with confirmation
- **WHEN** the user confirms deleting a dose log
- **THEN** the log is removed and the rolling-limit warnings and 30-day tracker recalculate

### Requirement: User can review tablet intake history
The system SHALL display saved tablet dose logs for the selected historical date in reverse-chronological order by entry date and time. Each displayed entry MUST show the date and time in `DD/MM/YYYY HH:MM` format, medication name, dosage, actual tablets taken, and notes when notes were provided.

#### Scenario: View saved tablet intake entries
- **WHEN** the user views the tablet tracking section for a selected date after dose logs have been saved
- **THEN** the system shows only that date's dose logs in reverse-chronological order with `DD/MM/YYYY HH:MM` date and time, medication name, dosage, actual tablets, and any notes

#### Scenario: No tablet intake entries saved
- **WHEN** the user views the tablet tracking section for a selected date with no dose logs
- **THEN** the system shows an empty-state message indicating no tablet dose logs were recorded for that date

#### Scenario: Review an earlier day
- **WHEN** the user selects an earlier historical date
- **THEN** the tablet history replaces the current day's logs with the dose logs and `DD/MM/YYYY HH:MM` timestamps for the selected date

### Requirement: Tablet intake entries remain available on return
The system SHALL keep saved tablet dose logs available when the user returns to the app later on the same browser and device.

#### Scenario: Entries persist after reopening
- **WHEN** a user saves a tablet dose log and later reopens the app on the same browser and device
- **THEN** the previously saved dose log is shown in the tablet history for its date

#### Scenario: Legacy entries remain reviewable
- **WHEN** a user reopens the app after the medication-aware version is introduced and legacy tablet entries exist
- **THEN** the system preserves those entries and shows them in the tablet history

### Requirement: Warn when a dose exceeds the rolling maximum
When the user proposes a tablet dose, the system SHALL calculate the total tablets logged for the same medication in the rolling window of the medication's configured period ending at the proposed date and time, and SHALL show a warning indicator when that total would exceed the maximum tablets per period. The warning MUST state the medication, projected total, maximum, and period, and MUST NOT prevent saving.

#### Scenario: Dose stays within the limit
- **WHEN** the proposed tablets plus the medication's existing tablets in the rolling period do not exceed the maximum tablets per period
- **THEN** the system does not show a dose-limit warning

#### Scenario: Dose exceeds the limit
- **WHEN** the proposed tablets plus the medication's existing tablets in the rolling period exceed the maximum tablets per period (for example, entering `2` tablets at `22/12/2026 14:00` when `2` tablets were already logged at `22/12/2026 08:00` for a 3-tablet / 24-hour limit)
- **THEN** the system shows a warning identifying the medication, projected total (`4`), maximum (`3`), and period (`24 hours`)

#### Scenario: Warning follows the chosen time
- **WHEN** the user changes the `DD/MM/YYYY HH:MM` dose date and time (for example, to `23/12/2026 09:00`) so that previously counted logs fall outside the rolling period
- **THEN** the warning recalculates and disappears when the projected total no longer exceeds the maximum

#### Scenario: Other medications are excluded
- **WHEN** the rolling period contains dose logs for a different medication
- **THEN** those logs do not contribute to the selected medication's projected total

#### Scenario: Warning does not block saving
- **WHEN** the dose exceeds the maximum and the user chooses to submit it
- **THEN** the system saves the dose log and keeps the warning associated with the resulting entry visible in the review

### Requirement: 30-day tablet tracker
The system SHALL display a 30-day tablet tracker showing daily total tablets taken per medication for the 30 calendar days ending on the selected date, formatting the header end date, table caption date, and each row's date in `DD/MM/YYYY` format. The tracker MUST update when the selected date changes and MUST show an empty state when the window contains no tablet logs.

#### Scenario: Show daily totals per medication
- **WHEN** the 30-day window contains dose logs for one or more medications
- **THEN** the tracker labels each day in `DD/MM/YYYY` format and shows the total tablets logged that day for each medication

#### Scenario: Window follows the selected date
- **WHEN** the user selects a different historical date
- **THEN** the 30-day window shifts to end on the newly selected date, updates its `DD/MM/YYYY` ending labels, and recalculates its daily totals

#### Scenario: No logs in the window
- **WHEN** the 30-day window contains no tablet dose logs
- **THEN** the tracker shows an empty-state message for the window
