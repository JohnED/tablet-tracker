# Spec Delta

## MODIFIED Requirements

### Requirement: Restore from a JSON backup
The system SHALL allow the user to import a previously exported JSON backup (schema version `2`, `3`, or `4`), validate its structure and records before making any changes, preview the record counts (with the exported timestamp formatted as `DD/MM/YYYY HH:MM`), and choose between **Merge** (keeping existing records with matching IDs and adding missing ones) or **Replace** (replacing stored records after explicit confirmation).

#### Scenario: Reject an invalid backup file
- **WHEN** the user uploads malformed JSON or an unsupported schema version
- **THEN** the system rejects the file, shows a clear validation error, and leaves existing stored data unchanged

#### Scenario: Restore valid backup data
- **WHEN** the user confirms restoring a valid schema v2, v3, or v4 backup in **Merge** or **Replace** mode
- **THEN** the system persists the validated records through `src/storage/`, refreshes all views, and displays a confirmation summary with the backup's export timestamp formatted as `DD/MM/YYYY HH:MM` in the preview

### Requirement: Last backup visibility
The system SHALL display the last recorded backup timestamp in `DD/MM/YYYY HH:MM` format in the interface (or indicate that no backup has been recorded yet) and note that automatic noon downloads depend on browser download permissions and represent when the download was initiated.

#### Scenario: Show last backup status
- **WHEN** the app loads with or without a recorded backup timestamp
- **THEN** the interface shows the last recorded backup date and time in `DD/MM/YYYY HH:MM` format (or `"No backup recorded yet"`) along with a reminder about browser automatic-download permissions
