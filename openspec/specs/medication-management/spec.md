# Medication Management Specification

## Purpose

Let users define reusable medications with dosage, schedule, and dose limits so tablet logging can be validated and summarized consistently.

## Requirements

### Requirement: Add a medication
The system SHALL let the user create a medication from the **Add Medication** modal or drawer with a name, dosage, schedule, tablets per dose, maximum tablets per period, and period length in hours. The system MUST reject saving when any required field is missing.

#### Scenario: Save a valid medication
- **WHEN** the user provides a name, dosage, schedule, tablets per dose, maximum tablets per period, and period length and submits the form
- **THEN** the system saves the medication and makes it available for tablet logging

#### Scenario: Reject missing medication details
- **WHEN** the user submits the medication form without a name, dosage, schedule, tablets per dose, maximum tablets per period, or period length
- **THEN** the system does not save the medication and shows a validation message identifying the missing information

#### Scenario: Close without saving
- **WHEN** the user dismisses the medication modal or drawer without submitting
- **THEN** the system does not create a medication

### Requirement: Validate medication dosing rules
The system SHALL require tablets per dose, maximum tablets per period, and period length to be positive numbers, SHALL require period length to be a whole number of hours, and SHALL reject a maximum tablets per period value lower than tablets per dose.

#### Scenario: Reject non-positive dose values
- **WHEN** the user enters zero or a negative number for tablets per dose, maximum tablets per period, or period length
- **THEN** the system does not save the medication and shows a validation message for the invalid value

#### Scenario: Reject a fractional period length
- **WHEN** the user enters a period length that is not a whole number of hours
- **THEN** the system does not save the medication and asks for a whole number of hours

#### Scenario: Reject a maximum below a single dose
- **WHEN** the user enters a maximum tablets per period lower than the tablets per dose
- **THEN** the system does not save the medication and explains that the maximum must be at least the tablets per dose

### Requirement: Record medication timestamps
The system SHALL assign an ISO creation timestamp and an ISO last-updated timestamp when a medication is created. The last-updated timestamp MUST be at least as recent as the creation timestamp.

#### Scenario: Stamp a new medication
- **WHEN** a medication is saved
- **THEN** the saved medication includes creation and last-updated timestamps in ISO date-time format

### Requirement: Saved medications are reusable
The system SHALL list saved medications for selection in the tablet logging form and SHALL show the selected medication's dosage, schedule, tablets per dose, and dose limit details.

#### Scenario: Select a saved medication
- **WHEN** the user opens the tablet logging medication dropdown
- **THEN** the system lists the saved medications by name

#### Scenario: Review medication details
- **WHEN** the user selects a medication in the logging form
- **THEN** the system displays that medication's dosage, schedule, tablets per dose, maximum tablets per period, and period length

### Requirement: Edit and delete saved medications
The system SHALL let the user edit an existing medication's details (updating `updatedAt`) or delete a medication with inline confirmation. Editing or deleting a medication MUST preserve historical tablet dose log snapshots (`medicationName`, `dosage`).

#### Scenario: Edit a saved medication
- **WHEN** the user edits a medication's dosage, schedule, or limit and saves valid changes
- **THEN** the updated medication persists with a refreshed ISO `updatedAt` timestamp and is used for future dose defaults and rolling-window checks

#### Scenario: Delete a saved medication with confirmation
- **WHEN** the user confirms deleting a medication
- **THEN** the medication is removed from the dropdown while previously saved tablet dose logs remain intact in history and the 30-day tracker

### Requirement: Medications remain available on return
The system SHALL keep saved medications available when the user returns to the app later on the same browser and device.

#### Scenario: Medications persist after reopening
- **WHEN** a user saves a medication and later reopens the app on the same browser and device
- **THEN** the medication is still listed and selectable for tablet logging
