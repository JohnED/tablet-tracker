# Spec Delta

## ADDED Requirements

### Requirement: Pain check-in audit timestamps at creation and modification
Every newly created pain check-in MUST record both `createdAt` and `updatedAt` ISO timestamps (initially equal) alongside its retrospective-capable `startedAt` and optional `endedAt` timestamps. Editing a check-in or auto-closing an open check-in within the 6-hour boundary MUST refresh `updatedAt` without altering `createdAt`. Legacy records missing `updatedAt` MUST remain valid and readable.

#### Scenario: Stamp new retrospective pain check-in
- **WHEN** the user records a pain check-in with a past `startedAt` timestamp
- **THEN** the saved check-in stores the supplied past `startedAt` and sets both `createdAt` and `updatedAt` to the current ISO save time

#### Scenario: Refresh updatedAt on 6-hour auto-close
- **WHEN** a new pain check-in starts within 6 hours after an existing open check-in and automatically sets its `endedAt`
- **THEN** the auto-closed check-in preserves its original `createdAt` and updates `updatedAt` to the auto-close time
