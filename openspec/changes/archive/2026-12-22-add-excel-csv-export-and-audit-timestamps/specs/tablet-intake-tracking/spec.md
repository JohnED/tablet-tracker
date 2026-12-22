# Spec Delta

## ADDED Requirements

### Requirement: Tablet dose log audit timestamps at creation and modification
Every newly created tablet dose log MUST record both `createdAt` and `updatedAt` ISO timestamps (initially equal) alongside its retrospective-capable `occurredAt` timestamp. Editing a dose log MUST refresh `updatedAt` without altering `createdAt` while rolling-window limit warnings recalculate against `occurredAt`. Legacy records missing `updatedAt` MUST remain valid and readable.

#### Scenario: Stamp new retrospective tablet dose log
- **WHEN** the user logs a tablet dose with a past `occurredAt` timestamp (whether within or exceeding the rolling-window limit)
- **THEN** the saved dose log stores the supplied past `occurredAt` and sets both `createdAt` and `updatedAt` to the current ISO save time

#### Scenario: Preserve createdAt when editing a dose log
- **WHEN** the user edits an existing tablet dose log's count, notes, or timestamp
- **THEN** `createdAt` remains unchanged, `updatedAt` refreshes to the save time, and rolling-window limit evaluation uses the updated `occurredAt` and tablet count
