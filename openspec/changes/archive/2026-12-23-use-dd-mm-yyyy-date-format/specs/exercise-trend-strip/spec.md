# Spec Delta

## MODIFIED Requirements

### Requirement: Empty-state readout and preservation of existing tracking
The system SHALL show a clear zero-entry readout formatted with `DD/MM/YYYY` dates when no matching logs exist for the selected date and SHALL preserve all existing exercise logging, editing, ISO timestamping, storage abstraction, and backup behaviors.

#### Scenario: Show clean empty state for an exercise with no recent logs
- **WHEN** the user filters to an exercise with zero logs in the 30-day window
- **THEN** all 30 slots render as flat light-grey placeholder dashes and the readout displays the selected date in `DD/MM/YYYY` format with zero logged sessions (plus scheduled slot target if applicable)

#### Scenario: Format populated readout and bar labels in DD/MM/YYYY
- **WHEN** the user views, hovers, or focuses a bar representing 21 December 2026 with `2/3` slots completed
- **THEN** the right-aligned readout, bar tooltip, and accessible label format the date as `21/12/2026` (for example, `21/12/2026: 2/3 slots (67%) · 2 sessions`)

#### Scenario: Preserve existing data boundaries and timestamps
- **WHEN** the user interacts with the 30-day strip or filter dropdown
- **THEN** existing `ExerciseLog` ISO timestamps, target snapshots, Pain and Tablet sections, storage abstraction calls in `src/storage/`, and backup schema v3 remain unchanged
