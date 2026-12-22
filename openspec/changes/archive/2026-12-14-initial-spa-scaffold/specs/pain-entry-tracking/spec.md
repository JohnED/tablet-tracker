# Spec Delta

## Purpose

Enable users to record and review pain experiences so they can track pain over time.

## ADDED Requirements

### Requirement: User can record a pain entry
The system SHALL allow a user to record a pain entry with a date and time, a pain level from 0 to 10, and optional notes. The system MUST reject saving when the date and time or pain level is missing.

#### Scenario: Save a valid pain entry
- **WHEN** a user provides a date and time, selects a pain level from 0 to 10, and submits the pain entry
- **THEN** the system saves the entry and shows it in the pain entry history

#### Scenario: Reject an incomplete pain entry
- **WHEN** a user attempts to submit a pain entry without a date and time or without a pain level
- **THEN** the system does not save the entry and shows a validation message indicating the missing required information

### Requirement: User can review pain entry history
The system SHALL display saved pain entries in reverse-chronological order by entry date and time. Each displayed entry MUST show the date and time, pain level, and notes when notes were provided.

#### Scenario: View saved pain entries
- **WHEN** a user views the pain tracking section after pain entries have been saved
- **THEN** the system shows the saved entries in reverse-chronological order with date and time, pain level, and any notes

#### Scenario: No pain entries saved
- **WHEN** a user views the pain tracking section and no pain entries exist
- **THEN** the system shows an empty-state message indicating no pain entries have been recorded

### Requirement: Pain entries remain available on return
The system SHALL keep saved pain entries available when the user returns to the app later on the same browser and device.

#### Scenario: Entries persist after reopening
- **WHEN** a user saves a pain entry and later reopens the app on the same browser and device
- **THEN** the previously saved pain entry is shown in the pain entry history
