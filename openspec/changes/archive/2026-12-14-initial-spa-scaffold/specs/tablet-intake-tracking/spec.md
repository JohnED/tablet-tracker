# Spec Delta

## Purpose

Enable users to record and review tablet or medication intake so they can track what they took and when.

## ADDED Requirements

### Requirement: User can record a tablet intake entry
The system SHALL allow a user to record a tablet intake entry with a date and time, medication name, dose, and optional notes. The system MUST reject saving when the date and time, medication name, or dose is missing.

#### Scenario: Save a valid tablet intake entry
- **WHEN** a user provides a date and time, medication name, dose, and submits the tablet intake entry
- **THEN** the system saves the entry and shows it in the tablet intake history

#### Scenario: Reject an incomplete tablet intake entry
- **WHEN** a user attempts to submit a tablet intake entry without a date and time, medication name, or dose
- **THEN** the system does not save the entry and shows a validation message indicating the missing required information

### Requirement: User can review tablet intake history
The system SHALL display saved tablet intake entries in reverse-chronological order by entry date and time. Each displayed entry MUST show the date and time, medication name, dose, and notes when notes were provided.

#### Scenario: View saved tablet intake entries
- **WHEN** a user views the tablet tracking section after tablet intake entries have been saved
- **THEN** the system shows the saved entries in reverse-chronological order with date and time, medication name, dose, and any notes

#### Scenario: No tablet intake entries saved
- **WHEN** a user views the tablet tracking section and no tablet intake entries exist
- **THEN** the system shows an empty-state message indicating no tablet intake entries have been recorded

### Requirement: Tablet intake entries remain available on return
The system SHALL keep saved tablet intake entries available when the user returns to the app later on the same browser and device.

#### Scenario: Entries persist after reopening
- **WHEN** a user saves a tablet intake entry and later reopens the app on the same browser and device
- **THEN** the previously saved tablet intake entry is shown in the tablet intake history
