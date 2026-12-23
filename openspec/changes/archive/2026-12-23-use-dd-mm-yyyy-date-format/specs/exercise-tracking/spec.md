# Spec Delta

## MODIFIED Requirements

### Requirement: Quick-log and detailed exercise completion logging
The system SHALL let users track each scheduled slot on the selected date through both 1-click quick check-off and detailed session logging (`DD/MM/YYYY HH:MM` completion date and time input and display). Every completion log MUST record ISO creation, update, and completion timestamps, the exercise name snapshot, and snapshots of the exercise's target metrics at the time of logging.

#### Scenario: Quick-log a completion slot
- **WHEN** the user activates an unchecked slot circle on an exercise card
- **THEN** the slot becomes checked, a completion log is created with the current ISO timestamp and actual values pre-filled from the exercise's current target fields (sets, repetitions, duration, rest, resistance), and the selected day's log list displays the completion time in `DD/MM/YYYY HH:MM` format

#### Scenario: Uncheck a completed slot
- **WHEN** the user activates a checked slot circle on an exercise card
- **THEN** the slot becomes unchecked and that slot's completion log for the selected date is removed

#### Scenario: Log retrospective completion details
- **WHEN** the user opens **Log details** on a card, changes the completion date and time to an earlier `DD/MM/YYYY HH:MM` timestamp (for example, `20/12/2026 07:30`), enters actual sets `3`, repetitions `10`, duration `40` seconds, resistance `"Yellow band"`, and note `"Mild knee tightness"`, and saves
- **THEN** the completion log stores the retrospective ISO completion timestamp, actual values, note, and snapshots of the card's original target metrics, and the day's log list displays `20/12/2026 07:30`, actual values, and the target snapshot

#### Scenario: Reject invalid completion date or time
- **WHEN** the user submits **Log details** with an impossible or malformed date and time such as `31/02/2026 07:30`
- **THEN** the system blocks saving and displays an inline validation error

#### Scenario: Keep log history honest after card edits
- **WHEN** a completion log was recorded while the exercise target was `10` repetitions and the user later edits the exercise target to `15` repetitions
- **THEN** the historical log still displays the recorded actual repetitions and the original `10`-repetition target snapshot

#### Scenario: Reject future completion timestamps
- **WHEN** the user submits **Log details** with a completion date and time later than the current local time
- **THEN** the system blocks saving and displays an inline validation error

### Requirement: Occurrence overrides and collapsible drawers
The system SHALL support rescheduling specific-weekday exercises (**Move day**, via `DD/MM/YYYY` input and calendar picker, including future dates), skipping and restoring everyday exercises (**Skip** / **Restore**), and adding off-schedule exercises (**+ Add for this day**, labeled `Bonus`). Off-schedule, skipped, and inactive exercises SHALL appear in collapsible drawers below the grid, formatting dates in labels and errors as `DD/MM/YYYY`.

#### Scenario: Move a specific-weekday occurrence to a future date
- **WHEN** the user selects **Move day** on a specific-weekday exercise for the selected date and enters an unscheduled future `DD/MM/YYYY` date (for example, `28/12/2026`)
- **THEN** the exercise moves to the **Off-schedule** drawer on the original date with a `"moved to 28/12/2026"` note, and is scheduled with a `Moved` badge and `"Moved from <DD/MM/YYYY>"` note when that future date is later reached

#### Scenario: Reject moving onto an already scheduled date
- **WHEN** the user attempts to move an exercise occurrence onto a date where that exercise is already scheduled
- **THEN** the system rejects the move and displays an inline error formatting the target date as `DD/MM/YYYY`

#### Scenario: Reject moving to a disallowed or invalid date
- **WHEN** the user attempts to move an exercise occurrence before its start date, onto an inactive date, or to an invalid calendar date such as `31/02/2026`
- **THEN** the system rejects the move and displays an inline error formatting any referenced date as `DD/MM/YYYY`

#### Scenario: Display start date and undo-move errors in DD/MM/YYYY
- **WHEN** an exercise has not yet started on the selected date or an undo-move is blocked by logged slots on the target date
- **THEN** the drawer label (`"Starts <DD/MM/YYYY>"`) and error message format the date as `DD/MM/YYYY`

#### Scenario: Skip and restore an everyday exercise
- **WHEN** the user selects **Skip** on an everyday exercise for the selected date
- **THEN** the exercise moves to the **Skipped** drawer for that date, and activating **Restore** returns it to the scheduled grid

#### Scenario: Add and remove a bonus occurrence
- **WHEN** the user clicks **+ Add for this day** on an off-schedule exercise
- **THEN** the exercise appears in the scheduled grid with a `Bonus` badge and can be removed via **Remove bonus**

### Requirement: Exercise lifecycle management
The system SHALL let users **Pause** an active exercise (optionally specifying a future resume date in `DD/MM/YYYY` format via date input and calendar picker), **End** an active or paused exercise, and **Resume** or **Restart** a paused or ended exercise. Paused and ended exercises MUST stop appearing as scheduled from the inactive start date onward without deleting historical logs, and status labels MUST format dates as `DD/MM/YYYY`.

#### Scenario: Pause an exercise with a future resume date
- **WHEN** the user edits an exercise and pauses it with a future `DD/MM/YYYY` resume date (for example, `26/12/2026`)
- **THEN** the exercise moves to the **Paused & Ended** drawer labeled `"Paused until 26/12/2026"`, stops being scheduled during the pause window, and resumes scheduling automatically on the resume date

#### Scenario: Reject invalid resume date
- **WHEN** the user enters a pause resume date that is today, earlier, or an invalid calendar date such as `31/02/2026`
- **THEN** the system rejects the pause action and shows an inline validation error

#### Scenario: Label ended exercise date in DD/MM/YYYY
- **WHEN** an exercise was ended on 20 December 2026
- **THEN** the **Paused & Ended** drawer displays `"Ended 20/12/2026"`

#### Scenario: Resume or restart from the drawer
- **WHEN** the user activates **Resume** (for a paused exercise) or **Restart** (for an ended exercise) in the **Paused & Ended** drawer
- **THEN** the exercise becomes active again starting today without erasing past completions
