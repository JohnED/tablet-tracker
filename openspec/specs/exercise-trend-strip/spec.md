# Exercise Trend Strip Specification

## Purpose

Provide a compact, interactive 30-day exercise trend strip matching the `Last 30 days mood` visual layout, with clickable day bars anchored to today and an inline exercise filter dropdown.

## Requirements

### Requirement: Compact 30-day horizontal bar strip layout
The system SHALL display a horizontal **`Last 30 days exercise`** strip separated by thin top and bottom divider lines. Its header SHALL place the bold heading and inline filter dropdown on the left and a summary readout on the right, above 30 equal-width bottom-aligned rounded vertical bars.

#### Scenario: Render compact strip layout on desktop
- **WHEN** the user views the Exercises section on desktop Chrome
- **THEN** the tracker renders top and bottom divider lines, a single header row with **`Last 30 days exercise`**, an inline filter dropdown, and a right-aligned readout, plus 30 equal-width rounded vertical bar slots spanning the full width

#### Scenario: Display empty-day placeholder dashes
- **WHEN** a calendar day in the 30-day strip has zero matching exercise logs
- **THEN** that day renders as a flat light-grey placeholder dash rather than a colored bar

#### Scenario: Highlight the selected day bar
- **WHEN** a day inside the 30-day strip matches the active selected date
- **THEN** that day button is marked selected (`aria-pressed="true"`) with a dark rounded outline border

### Requirement: Window anchoring and clickable day selection
The system SHALL anchor the 30-day strip to end on `today` whenever the selected date falls within the last 30 calendar days, and SHALL shift the window to end on the selected date only when the user selects an earlier date. Clicking a day bar SHALL update the shared selected date.

#### Scenario: Click a bar without shifting the strip
- **WHEN** the selected date is today and the user clicks a bar from 10 days earlier
- **THEN** the shared selected date updates to that date, the exercise board, log list, and dark outline highlight move to that date, and the 30-day strip remains anchored ending on today

#### Scenario: Review a date older than 29 days ago
- **WHEN** the user selects a date earlier than 29 days before today in the top navigation bar
- **THEN** the 30-day strip shifts to end on that selected date so the selected bar remains visible and highlighted

#### Scenario: Preview day readout on hover or focus
- **WHEN** the user hovers or focuses a bar other than the selected date
- **THEN** the right-aligned readout temporarily previews that bar's summary and returns to the selected date's readout when hover or focus leaves

### Requirement: Completion percentage bar heights and color coding
The system SHALL size and color each non-empty day bar using completion percentage against daily target. Days with `> 90%` SHALL render green, `50%`–`90%` amber, and `< 50%` red. Logged entries on an unscheduled day with zero target SHALL render as `100%` green.

#### Scenario: Color code low, mid, and high completion days
- **WHEN** days in the window have matching logs achieving `33%`, `67%`, `90%`, and `100%` of target
- **THEN** the `33%` bar renders red, the `67%` and `90%` bars render amber, and the `100%` bar renders green, with rounded heights scaled proportionally between `20%` and `100%`

#### Scenario: Display unscheduled or bonus logged day
- **WHEN** a user records one or more matching logs on a day whose scheduled target is zero
- **THEN** the bar renders green at full height rather than a grey placeholder dash

#### Scenario: Attribute retrospective exercise logs to their slot date
- **WHEN** a user logs an exercise retrospectively for an earlier slot date with a later completion timestamp
- **THEN** the strip counts that session on the log's slot date rather than the timestamp's calendar date

### Requirement: Inline exercise filter dropdown
The system SHALL provide a compact dropdown beside **`Last 30 days exercise`** defaulting to **`All exercises`** and dynamically listing every saved exercise definition plus any distinct exercise found in logged entries. Changing the filter SHALL update both the bar strip and the readout.

#### Scenario: Aggregate all exercises by default
- **WHEN** the page loads
- **THEN** the dropdown defaults to **`All exercises`**, aggregating daily completion totals, targets, and logged session counts across all exercises

#### Scenario: Filter to an individual exercise
- **WHEN** the user selects a specific exercise from the dropdown
- **THEN** the 30-day strip and right-aligned readout update immediately to show only that exercise's completion percentage, color coding, empty-day dashes, and session count

#### Scenario: Include exercises from logs even without an active definition
- **WHEN** an exercise is paused, ended, or only present via a recorded log entry's exercise identifier and name snapshot
- **THEN** it still appears as a selectable option in the filter dropdown

#### Scenario: Recover cleanly when the filtered exercise is deleted
- **WHEN** the user deletes the exercise currently selected in the filter dropdown
- **THEN** the dropdown automatically resets to **`All exercises`** without error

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
