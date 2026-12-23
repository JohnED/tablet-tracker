# Exercise Tracking Specification

## Purpose

Enable users to define, schedule, organize, edit, reorder, and log exercises alongside their pain and tablet records using local-only storage, ISO timestamps, simple streaks, and a 30-day completion tracker.

## Requirements

### Requirement: Exercise definitions and standard fields
The system SHALL allow users to create, edit, and delete exercises using **Exercise** / **Exercises** terminology. Each exercise MUST store a non-empty name, daily frequency (`>= 1`), weekday schedule, local start date, and ISO creation/update timestamps. Each exercise SHALL support optional `category`, `note`, `sets`, `repetitions`, `duration` (`seconds`/`minutes`), `restSeconds`, and `resistance`.

#### Scenario: Create an exercise with standard fields
- **WHEN** the user opens **Add Exercise**, enters name `"Knee Bends"`, times per day `2`, category `"Rehab / Physio"`, sets `3`, repetitions `12`, duration `45` seconds, rest `60` seconds, resistance `"Green band"`, selects specific weekdays, and saves
- **THEN** the exercise is persisted with ISO creation and update timestamps, appears on scheduled days showing its target summary, and survives a browser reload

#### Scenario: Create a minimal exercise without optional metrics
- **WHEN** the user creates an exercise with only a name, times per day `1`, and every-day schedule
- **THEN** the exercise saves cleanly without requiring sets, repetitions, duration, rest, resistance, category, or notes

#### Scenario: Reject invalid exercise input
- **WHEN** the user submits the exercise form with a blank name, times per day less than `1`, zero selected weekdays, non-positive sets/repetitions/duration, or negative rest time
- **THEN** the system blocks saving and displays an inline validation error identifying the invalid field

#### Scenario: Edit an exercise and preserve historical daily targets
- **WHEN** the user edits an exercise's `times per day` from `1` to `2` effective on today's date
- **THEN** today and later dates evaluate completion against `2`, while earlier dates continue evaluating completion against `1`

#### Scenario: Delete an exercise with confirmation
- **WHEN** the user chooses **Delete** while editing an exercise and confirms deletion
- **THEN** the exercise definition, its schedule overrides, and its recorded logs are removed and no longer appear on any date

### Requirement: Categories and grouped board layout
The system SHALL provide default categories (`Rehab / Physio`, `Strength`, `Mobility`, `Cardio`, `Stretching`), support custom case-insensitively deduplicated categories, show category badges on cards, and persist a **Group by category** toggle. The board SHALL span the full width below Pain and Tablets, showing up to 4 cards per row on desktop and fewer columns on narrower screens.

#### Scenario: Add and assign a custom category
- **WHEN** the user adds a custom category `"Balance"` inside the exercise form and saves the exercise
- **THEN** `"Balance"` is saved to the category list, appears as a badge on the card, and is selectable for other exercises

#### Scenario: Group exercises by category
- **WHEN** the user enables **Group by category**
- **THEN** scheduled exercise cards are grouped under category headings (with uncategorized exercises under `Uncategorized`), and the toggle preference persists across reloads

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

### Requirement: Reorderable exercise cards
The system SHALL let users reorder exercise cards using both drag-and-drop and accessible earlier/later arrow buttons (`←` / `→`), persisting the new order across reloads.

#### Scenario: Reorder cards with arrow buttons
- **WHEN** the user activates the move-earlier or move-later arrow button on a card
- **THEN** the card swaps position relative to its neighbor and the updated order persists across reloads

#### Scenario: Reorder cards with drag-and-drop
- **WHEN** the user drags an exercise card and drops it onto another valid card
- **THEN** the card moves to the target position with visual drop-target feedback during dragging, and the updated order persists across reloads

#### Scenario: Restrict drag reorder to the same category when grouped
- **WHEN** **Group by category** is enabled and the user drags a card over a card in a different category
- **THEN** the system does not allow dropping it into the other category and leaves the order unchanged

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

### Requirement: Simple consecutive-day streaks without shields
The system SHALL compute and display a consecutive scheduled full-target day streak badge (`🔥 Nd`) on each exercise card when its active streak is at least 1, without any Shield balance, automatic protection, or Shield spending options.

#### Scenario: Increment streak across scheduled days
- **WHEN** an exercise meets its daily target on 3 consecutive scheduled days (ignoring unscheduled, paused, or ended days in between)
- **THEN** the card displays a `🔥 3d` streak badge

#### Scenario: Keep today's in-progress streak intact
- **WHEN** an exercise met its target on the previous 2 scheduled days and is not yet completed on today's date
- **THEN** the card still displays `🔥 2d` until the day ends without completion

#### Scenario: Reset streak on a missed past scheduled day or explicit skip
- **WHEN** a past scheduled day before today was incomplete, or any scheduled day (including today) is explicitly skipped for an exercise
- **THEN** the streak resets to 0 and does not carry forward from before that day

### Requirement: 30-day exercise tracker and shared date synchronization
The system SHALL display a **30-day exercise tracker** (`Last 30 days exercise`, as detailed in `exercise-trend-strip`) alongside the selected day's overall completion count (`completed / target`). The strip SHALL stay anchored ending on `today` whenever `selectedDate` is within the last 30 calendar days and shift to end on `selectedDate` only when reviewing a date older than 29 days ago. Changing `selectedDate` in the top navigation bar or clicking a bar MUST update the exercise board, the selected day's log list, and the strip highlight together. The top navigation bar MUST continue capping `selectedDate` at `today`.

#### Scenario: Review 30-day history with today-anchored fallback
- **WHEN** the user navigates to an earlier date in the top navigation bar
- **THEN** the exercise board displays scheduled exercises and completion slots for that date, the log list shows entries for that date, and the 30-day trend strip keeps ending on `today` for dates within the last 30 days or shifts to end on `selectedDate` for older dates

#### Scenario: Keep top navigation capped at today
- **WHEN** the user tries to advance the top navigation bar's date picker beyond today
- **THEN** the selected date remains capped at today; future dates are only selectable inside **Move day** and **Resume on** controls

#### Scenario: Display Add Exercise entry point in navigation
- **WHEN** the app loads
- **THEN** the top navigation bar displays **Add Exercise** alongside **Add Medication**, **Export CSV**, **Restore backup**, and **Back up now**, and activating **Add Exercise** opens the exercise creation drawer

### Requirement: Local persistence and backup export
The system SHALL persist all exercise definitions, completion logs, categories, schedule overrides, and grouping preferences strictly in browser `localStorage` through the dedicated storage layer (`src/storage/`), and MUST include them in JSON backups using schema version `4` with `timeZone` metadata.

#### Scenario: Export exercise data in daily and manual backups
- **WHEN** a scheduled noon backup, catch-up backup, or manual **Back up now** download is triggered
- **THEN** the exported JSON has `schemaVersion: 4`, includes `timeZone`, and includes all saved exercises, exercise logs, and exercise metadata (including optional timestamps) alongside existing medication, tablet dose log, and pain check-in data

### Requirement: Exercise metadata and override timestamps
The system SHALL record an optional ISO `updatedAt` timestamp on `ExerciseMeta` whenever categories, grouping preferences, or schedule overrides are saved, and an optional ISO `createdAt` timestamp on each newly created `DateOverride` (`Move day`, `Skip`, or `Bonus`). Existing metadata and overrides without these fields MUST remain valid and readable.

#### Scenario: Stamp override creation time
- **WHEN** the user creates a `Move day`, `Skip`, or `Bonus` override for an exercise
- **THEN** the stored override includes an ISO `createdAt` timestamp and `ExerciseMeta.updatedAt` refreshes to the current ISO time

#### Scenario: Keep existing metadata without timestamps readable
- **WHEN** the app loads `ptt.exerciseMeta.v1` or restores a v3 backup whose metadata and overrides lack `updatedAt` / `createdAt`
- **THEN** the metadata passes validation and functions normally without migration errors
