# Spec Delta

## MODIFIED Requirements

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
