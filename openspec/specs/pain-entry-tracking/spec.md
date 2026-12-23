# Pain Entry Tracking Specification

## Purpose

Enable users to record and review pain experiences so they can track pain over time.

## Requirements

### Requirement: User can record a pain entry
The system SHALL allow a user to record a pain check-in with a start date and time (`DD/MM/YYYY HH:MM`), a pain level from 1 to 10, an optional start note, and an optional end date and time (`DD/MM/YYYY HH:MM`) with an optional end note. The start time MUST default to the current local time formatted as `DD/MM/YYYY HH:MM`. The system MUST reject saving when the start time or pain level is missing or invalid, or when the end time is earlier than the start time.

#### Scenario: Save a valid pain entry
- **WHEN** the user selects a pain level from 1 to 10, keeps or edits the `DD/MM/YYYY HH:MM` start date and time, optionally adds a start note, and submits without an end time
- **THEN** the system saves the check-in as open and shows it in the pain history for its start date

#### Scenario: Record a retrospective check-in
- **WHEN** the user replaces the autopopulated start date and time with a past `DD/MM/YYYY HH:MM` value (for example, `21/12/2026 08:15`) and submits a valid check-in
- **THEN** the system saves the check-in with the supplied past ISO `startedAt` timestamp and sets both `createdAt` and `updatedAt` to the current save time

#### Scenario: Save a check-in with an end time
- **WHEN** the user provides a valid `DD/MM/YYYY HH:MM` start time, pain level, optional start note, and an end date and time at or after the start with an optional end note
- **THEN** the system saves the check-in as closed with both notes and both timestamps

#### Scenario: Reject an incomplete pain entry
- **WHEN** the user attempts to submit a check-in without a start date and time or without a pain level
- **THEN** the system does not save the check-in and shows a validation message indicating the missing information

#### Scenario: Reject an invalid calendar date or time
- **WHEN** the user enters an impossible or malformed start or end value such as `31/02/2026 09:00` or `23/12/2026 25:00`
- **THEN** the system blocks saving and shows a validation message indicating the date and time is invalid

#### Scenario: Reject an end before the start
- **WHEN** the user provides an end date and time earlier than the start date and time
- **THEN** the system does not save the check-in and shows a validation message explaining that the end must be at or after the start

#### Scenario: Reject future pain timestamps
- **WHEN** the user submits a start or end date and time later than the current local time
- **THEN** the system blocks saving and shows a validation message explaining that timestamps cannot be in the future

### Requirement: Pain check-in audit timestamps at creation and modification
Every newly created pain check-in MUST record both `createdAt` and `updatedAt` ISO timestamps (initially equal) alongside its retrospective-capable `startedAt` and optional `endedAt` timestamps. Editing a check-in or auto-closing an open check-in within the 6-hour boundary MUST refresh `updatedAt` without altering `createdAt`. Legacy records missing `updatedAt` MUST remain valid and readable.

#### Scenario: Stamp new retrospective pain check-in
- **WHEN** the user records a pain check-in with a past `startedAt` timestamp
- **THEN** the saved check-in stores the supplied past `startedAt` and sets both `createdAt` and `updatedAt` to the current ISO save time

#### Scenario: Refresh updatedAt on 6-hour auto-close
- **WHEN** a new pain check-in starts within 6 hours after an existing open check-in and automatically sets its `endedAt`
- **THEN** the auto-closed check-in preserves its original `createdAt` and updates `updatedAt` to the auto-close time

### Requirement: Edit, close, and delete pain check-ins
The system SHALL let the user edit an existing pain check-in (including manually setting a `DD/MM/YYYY HH:MM` end time and end note to close an open check-in), recording an ISO `updatedAt` timestamp, and delete a check-in with inline confirmation.

#### Scenario: Edit or close a saved check-in
- **WHEN** the user updates a pain check-in's level, notes, `DD/MM/YYYY HH:MM` start time, or `DD/MM/YYYY HH:MM` end time and saves valid values
- **THEN** the updated check-in persists with an ISO `updatedAt` timestamp and updates history and the 30-day pain tracker

#### Scenario: Delete a saved check-in with confirmation
- **WHEN** the user confirms deleting a pain check-in
- **THEN** the check-in is removed and history and the 30-day pain tracker recalculate

### Requirement: User can review pain entry history
The system SHALL display saved pain check-ins for the selected historical date in reverse-chronological order by start date and time. Each displayed entry MUST show the start date and time in `DD/MM/YYYY HH:MM` format, pain level and its descriptive term, the start note when provided, the end date and time in `DD/MM/YYYY HH:MM` format and end note when provided, and an open indicator when no end time exists.

#### Scenario: View saved pain entries
- **WHEN** the user views the pain section for a selected date after check-ins have been saved
- **THEN** the system shows only that date's check-ins in reverse-chronological order with `DD/MM/YYYY HH:MM` start time, pain level and term, and any notes

#### Scenario: Distinguish open and closed check-ins
- **WHEN** the selected date contains both open and closed check-ins
- **THEN** each open check-in shows an open indicator and each closed check-in shows its `DD/MM/YYYY HH:MM` end time and any end note

#### Scenario: No pain entries saved
- **WHEN** the user views the pain section for a selected date with no check-ins
- **THEN** the system shows an empty-state message indicating no pain check-ins were recorded for that date

### Requirement: Pain entries remain available on return
The system SHALL keep saved pain check-ins available when the user returns to the app later on the same browser and device.

#### Scenario: Entries persist after reopening
- **WHEN** a user saves a pain check-in and later reopens the app on the same browser and device
- **THEN** the previously saved check-in is shown in the pain history for its start date

#### Scenario: Legacy pain entries remain reviewable
- **WHEN** a user reopens the app after the 1–10 clinical check-in version is introduced and legacy pain entries exist
- **THEN** the system preserves those entries as open check-ins with their original level and notes and shows them in the pain history

### Requirement: Clinical pain level labels
For every pain level from 1 to 10, the system SHALL display the level's recognized descriptive term and a short description. Level 1 MUST use **Very Mild** and level 10 MUST use **Unimaginable / Unspeakable**.

#### Scenario: Every level is labelled
- **WHEN** the user opens the pain level control
- **THEN** levels 1 through 10 each show a distinct term and short description, including Very Mild, Discomforting, Tolerable, Distressing, Very Distressing, Intense, Very Intense, Utterly Horrible, Excruciating, and Unimaginable / Unspeakable

#### Scenario: Show the selected level's meaning
- **WHEN** the user selects a pain level
- **THEN** the system displays the selected level's descriptive term and short description next to the control

#### Scenario: Show the term in history
- **WHEN** a saved check-in is displayed
- **THEN** the pain level is shown together with its descriptive term

### Requirement: Automatically close open pain check-ins
When a new pain check-in is saved, the system SHALL set the end time of each open check-in whose start time is earlier than the new start time and no more than 6 hours earlier to the new check-in's start time. Open check-ins more than 6 hours earlier and check-ins that already have an end time MUST remain unchanged.

#### Scenario: Close a recent open check-in
- **WHEN** the user saves a new check-in whose `DD/MM/YYYY HH:MM` start time is 3 hours after an open check-in's start time (for example, `22/12/2026 11:00` after `22/12/2026 08:00`)
- **THEN** the system sets the open check-in's end time to the new check-in's start time (`22/12/2026 11:00`) and refreshes its `updatedAt` timestamp

#### Scenario: Close at the 6-hour boundary
- **WHEN** the user saves a new check-in whose start time is exactly 6 hours after an open check-in's start time
- **THEN** the system sets the open check-in's end time to the new check-in's start time

#### Scenario: Leave an older open check-in unchanged
- **WHEN** the user saves a new check-in whose start time is more than 6 hours after an open check-in's start time
- **THEN** the older check-in remains open

#### Scenario: Do not close a later check-in from a retrospective entry
- **WHEN** the user saves a new check-in whose start time is earlier than an open check-in's start time
- **THEN** that later open check-in remains open

#### Scenario: Close every qualifying open check-in
- **WHEN** more than one open check-in starts within the 6 hours before the new check-in's start time
- **THEN** the system sets each of their end times to the new check-in's start time

#### Scenario: Keep closed check-ins unchanged
- **WHEN** a check-in already has an end time
- **THEN** saving a new check-in does not change that end time or its end note

### Requirement: 30-day pain tracker
The system SHALL display a 30-day pain tracker for the 30 calendar days ending on the selected date, formatting the header end date and each row's date in `DD/MM/YYYY` format. For each day it MUST show the average pain level and a visually distinct marker for that day's maximum pain level. The tracker MUST update when the selected date changes and MUST show no value for days without check-ins.

#### Scenario: Show daily average and maximum
- **WHEN** a day in the 30-day window contains multiple check-ins with different pain levels
- **THEN** the tracker labels that row in `DD/MM/YYYY` format and shows that day's average pain level and a distinct marker at that day's maximum pain level

#### Scenario: Round the daily average
- **WHEN** a day's average pain level is not a whole number
- **THEN** the tracker shows the average rounded to one decimal place

#### Scenario: Single check-in shows equal average and maximum
- **WHEN** a day contains one check-in
- **THEN** the average and the distinct maximum marker both represent that check-in's pain level

#### Scenario: Day without check-ins
- **WHEN** a day in the 30-day window has no check-ins
- **THEN** the tracker shows no pain value for that day

#### Scenario: Tracker follows the selected date
- **WHEN** the user selects a different historical date
- **THEN** the 30-day pain window shifts to end on the newly selected date, updates its `DD/MM/YYYY` ending label, and recalculates each day's average and maximum
