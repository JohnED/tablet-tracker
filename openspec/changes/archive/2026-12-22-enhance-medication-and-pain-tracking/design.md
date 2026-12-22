# Design

## Context

See `proposal.md` for motivation and `specs/` for the behavior contract. The current app is a React + TypeScript SPA with two feature sections and a small `localStorage` repository abstraction (`EntryRepository<T>` with `list`/`add`). Pain entries use `occurredAt` and a 0–10 level; tablet entries use free-text `medicationName` and `dose`. There is no router, global store, test framework, or backend.

Constraints:
- Vite + React + TypeScript, plain CSS/CSS Modules.
- Browser `localStorage` only, accessed through `src/storage/`; UI must not call `localStorage` directly.
- Every medication, tablet dose log, and pain check-in keeps ISO date-time timestamps.
- Desktop Chrome on a Chromebook is the primary target, but the layout must remain usable at narrow widths.

## Goals / Non-Goals

**Goals:**
- Add a shared selected-date model that drives both history and 30-day views.
- Introduce reusable medication definitions and medication-aware dose logs.
- Compute rolling-window limits, 30-day tablet totals, and 30-day pain average/maximum from stored timestamps.
- Preserve legacy entries through a one-time, idempotent migration.
- Add a best-effort daily JSON backup with noon scheduling, catch-up, and manual export.

**Non-Goals:**
- Editing or deleting medications, dose logs, or pain check-ins (only creating and auto-closing pain entries).
- Server-side backup, cloud sync, accounts, notifications, or reminder scheduling.
- A charting library; trackers use CSS/HTML.
- Multi-timezone support beyond the browser's local timezone.
- Automated test framework setup; verification is type-check, build, and manual smoke testing.

## Decisions

### 1. App shell owns the shared date and medication list

- **Decision:** `App` owns `selectedDate` (a local `YYYY-MM-DD` key) and the loaded medication list. `TopNav` receives the date controls and callbacks; the pain and tablet sections receive `selectedDate` and medications. A `dataVersion` counter is bumped after any save; the sections detect the changed prop during render and reload their records from the repositories.
- **Rationale:** One source of truth keeps the date selector, both 30-day windows, and both history lists synchronized without a state library.
- **Alternatives considered:**
  - URL/query-string routing: shareable but unnecessary for a local-only SPA and adds history complexity.
  - Global store (Zustand/Redux): overkill for this data size.
  - Per-section date state: would desynchronize the views.

### 2. Domain models use snapshots plus optional definition links

```ts
type Medication = {
  id: string;
  name: string;
  dosage: string;
  schedule: string;
  tabletsPerDose: number;
  maxTabletsPerPeriod: number;
  periodHours: number;
  createdAt: string; // ISO
  updatedAt: string; // ISO
};

type TabletDoseLog = {
  id: string;
  medicationId?: string; // absent for legacy entries
  medicationName: string; // snapshot for history
  dosage: string;        // snapshot for history
  tablets: number;
  occurredAt: string;    // ISO
  notes?: string;
  createdAt: string;     // ISO
  legacy?: boolean;
};

type PainCheckIn = {
  id: string;
  startedAt: string;     // ISO
  endedAt?: string;      // ISO; absent means open
  painLevel: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  startNote?: string;
  endNote?: string;
  createdAt: string;     // ISO
};
```

- **Decision:** Dose logs store the medication name and dosage as snapshots in addition to `medicationId`. Legacy logs have no `medicationId`.
- **Rationale:** History stays readable if a medication definition is later changed or removed, while new logs can participate in per-medication limit and total calculations.
- **Alternatives considered:**
  - Join-only logs: smaller records but fragile history.
  - Store the whole medication object: redundant and harder to migrate.

### 3. Clinical pain labels

The 1–10 check-in uses the recognized descriptive pain-intensity terms, with a short patient-facing description per level:

| Level | Term | Short description |
| --- | --- | --- |
| 1 | Very Mild | Pain is barely noticeable and easy to ignore. |
| 2 | Discomforting | Minor pain that is noticeable but not distracting. |
| 3 | Tolerable | Noticeable pain that you can manage without much trouble. |
| 4 | Distressing | Strong pain that interferes with concentration. |
| 5 | Very Distressing | Strong, deep pain that makes activity difficult. |
| 6 | Intense | Pain that dominates your senses and limits activity. |
| 7 | Very Intense | Pain that completely dominates your senses and makes thinking unclear. |
| 8 | Utterly Horrible | Pain so intense that you cannot think clearly. |
| 9 | Excruciating | Pain so severe that you cannot tolerate it or function. |
| 10 | Unimaginable / Unspeakable | Worst pain imaginable; overwhelming and incapacitating. |

- **Decision:** Keep the labels in one exported constant (`PAIN_SCALE`) used by the check-in control, selected-level summary, history, and tracker tooltips.
- **Rationale:** A single table prevents drift between form, history, and summary.
- **Alternatives considered:** Free-text labels in components (duplication); a dependency-provided scale (unnecessary).

### 4. Storage repositories gain update support

- **Decision:** Extend the repository boundary with `update(id, changes)` in addition to `list`/`add`. Keep the existing generic localStorage adapter and add repositories:
  - `ptt.medications.v2`
  - `ptt.tabletDoses.v2`
  - `ptt.painCheckIns.v2`
  - `ptt.backupState.v1` (last backup timestamp)
- **Rationale:** Auto-closing pain entries and recording backup state need updates; the UI still never touches `localStorage`.
- **Alternatives considered:**
  - Rewriting the entire array from the UI: violates the boundary.
  - A database library: unnecessary.

### 5. Idempotent legacy migration at startup

- **Decision:** Run a migration module once at startup, before the first data load, guarded by `ptt.migration.v2`:
  - Legacy pain entries (`ptt.painEntries.v1`): map `occurredAt` to `startedAt`, clamp the level to 1–10 (0 becomes 1), map `notes` to `startNote`, and leave the entry open.
  - Legacy tablet intakes (`ptt.tabletIntakes.v1`): map `occurredAt`, `medicationName`, and `dose` to a dose log with `tablets: 1`, `legacy: true`, and no `medicationId`. The original dose text remains visible as the dosage snapshot.
  - Preserve IDs and skip records whose IDs already exist in the v2 keys; do not delete the v1 keys.
- **Rationale:** Existing data remains reviewable, and the migration can be retried safely.
- **Alternatives considered:**
  - Dropping legacy data: unacceptable.
  - Guessing tablet counts from free text: unreliable, especially for "200 mg" strings. Using 1 keeps legacy entries visible without inventing a larger count; the limitation is called out in the UI as a legacy badge.
- **Risk:** Legacy tablet totals may undercount actual tablets; documented in the legacy badge/tooltip.

### 6. Date handling uses local calendar keys

- **Decision:** Represent the selected date as `YYYY-MM-DD` built from local date parts. Group entries by a `toLocalDateKey(iso)` helper and build 30-day windows with local-date arithmetic. Do not parse date-only strings with `new Date("YYYY-MM-DD")`, which treats them as UTC.
- **Rationale:** The user reviews days in local time, and the app already stores ISO instants.
- **Alternatives considered:**
  - UTC day grouping: can shift entries into the wrong day for non-UTC users.
  - A date library: unnecessary for this scope.

### 7. Derived selectors are pure functions

- **Decision:** Put calculations in `src/domain/selectors.ts` (or similarly small modules):
  - `sumTabletsInWindow(logs, medicationId, atIso, periodHours)` counts logs with the same `medicationId` where `occurredAt > at - periodHours` and `occurredAt <= at`, then adds the proposed tablets.
  - `dailyTabletTotals(logs, endDateKey, days = 30)` returns per-day, per-medication totals.
  - `dailyPainStats(checkIns, endDateKey, days = 30)` returns each day's average (rounded to one decimal) and maximum.
  - `checkInsForDate(checkIns, dateKey)` and `doseLogsForDate(logs, dateKey)` filter history.
- **Rationale:** Pure functions are easy to reason about, test manually, and reuse in the tracker and warning.
- **Alternatives considered:** Computing inside components (duplication and harder verification).

### 8. Rolling-limit warning is live and retained in history

- **Decision:** Recompute the warning whenever medication, tablets, or date/time changes. Show it as an `aria-live` alert with the medication, projected total, maximum, and period. Saving is still allowed. After save, derive the same warning for the stored log in the history list.
- **Rationale:** Matches the spec's non-blocking warning and gives the user a durable record of an over-limit dose.
- **Alternatives considered:**
  - Blocking the save: not requested and could prevent accurate retrospective logging.
  - Warning only after save: too late to inform the decision.

### 9. Pain auto-close runs in the save path

- **Decision:** After inserting the new check-in, find all open check-ins with `startedAt < newStartedAt` and `newStartedAt - startedAt <= 6h`, and set `endedAt = newStartedAt` through the repository. Leave `endNote` untouched. Run this even when the new check-in has its own end time.
- **Rationale:** The rule is defined relative to the new start time, not the new end time; strict `<` avoids zero-length or negative intervals.
- **Alternatives considered:** Closing only the most recent open entry (misses multiple opens); closing in the UI (bypasses the repository boundary).

### 10. Backup scheduling is a small service with catch-up checks

- **Decision:** Implement `src/features/backup/backupService.ts` (or `src/services/backup.ts`):
  - Build the export object from repository `list()` calls plus `schemaVersion`, `exportedAt`, and `lastBackupAt`.
  - Serialize with `JSON.stringify`, create a `Blob`, use `URL.createObjectURL` and a temporary anchor with `download`, then revoke the URL.
  - Filename: `tablet-tracker-backup-${localDateKey}.json`.
  - Record `lastBackupAt` only after the download is initiated; on error show a message and leave it unchanged.
  - On mount, compute the most recent local noon. If now is at/after today's noon and `lastBackupAt` is missing or before today's noon, run a catch-up download. Schedule the next noon with `setTimeout` and reschedule after each run. Re-check on `visibilitychange`/`focus` to handle sleep and clock changes.
  - The manual button calls the same download function; it does not suppress a later scheduled noon backup.
- **Rationale:** No backend or service worker is needed; a timer plus load/focus checks covers normal use and missed noons.
- **Alternatives considered:**
  - Service worker/background sync: overkill and still cannot force downloads.
  - Downloading on every load: noisy and not what "daily" means.
- **Limitation:** Browsers may block or prompt for automatic downloads; the app can only report that it initiated the download. Manual backup remains available.

### 11. UI composition

- `TopNav`: app title, previous/next/today date controls, date input (`max` = today), **Add Medication**, **Back up now**, and a status line for backup success/error.
- `MedicationDrawer`: accessible modal/drawer (`role="dialog"`, `aria-modal`, labelled title, Escape to close, focus moved to the first field) with the six fields and inline validation. App owns the saved medication list.
- `TabletSection`: logging form (medication dropdown, read-only dosage display, actual tablets defaulted on selection, retrospective datetime, optional notes), live limit warning, 30-day tracker, selected-day history.
- `PainSection`: 30-day pain tracker at the top, then the Pain Check-In form (start datetime, 1–10 level control with term/description, start note, optional end datetime/end note), then selected-day history with open/closed states.
- `App`: full-width top nav above the existing two-column main grid; sections keep their CSS Modules and use a shared visual language for trackers, warnings, and empty states.
- **Rationale:** Keeps feature ownership clear and preserves the current responsive layout.
- **Alternatives considered:** A single mega-component (hard to maintain); a router-based multi-page layout (unnecessary).

### 12. Styling and accessibility

- **Decision:** Add CSS Modules for nav, drawer, tracker, and warning styles. Use semantic tables or definition lists for daily totals, with the average as a bar/point and the maximum as a distinct marker (different shape/color plus a text label/tooltip so it is not color-only). Use `aria-live="polite"` for backup status and `role="alert"` for validation and limit warnings.
- **Rationale:** Meets the distinct-marker requirement and keeps the app usable with a keyboard and screen reader.
- **Alternatives considered:** Canvas/SVG chart library (extra dependency, not needed).

## Risks / Trade-offs

- [Automatic downloads may be blocked] → Treat the backup as best-effort, show a clear status/error, and keep **Back up now** available. Document that the user may need to allow downloads for the site.
- [Legacy tablet counts are unknown] → Migrate legacy entries with `tablets: 1` and a legacy badge; exclude them from per-medication rolling limits because they have no `medicationId`, while still showing them in history.
- [Legacy pain level 0 has no 1–10 equivalent] → Clamp to 1 and mark the migrated entry as legacy in the UI so the change is visible.
- [Timezone/day-boundary errors] → Use local date-key helpers everywhere and avoid UTC parsing of date-only strings; verify with an evening entry near midnight.
- [Timers do not fire while the tab is suspended] → Re-check on `visibilitychange`/`focus` and on app load; the catch-up rule covers missed noons.
- [Long-lived open pain entries] → Only auto-close within 6 hours, per spec; older open entries remain visibly open.
- [No test framework] → Verify with `tsc` type-checking, a production build, and a manual checklist covering migration, warnings, auto-close boundaries, date navigation, and backup catch-up.

## Migration Plan

1. Add the v2 domain types, repositories, and migration module.
2. Run migration before the app's first data load; keep v1 keys untouched for rollback.
3. Switch the UI to v2 repositories and add the nav, drawer, trackers, and backup service.
4. Verify: legacy entries appear; new medication/log/check-in flows work; date navigation updates all views; warning thresholds and 6-hour auto-close behave at boundaries; noon catch-up and manual backup produce valid JSON.
5. Rollback: revert the code and remove the v2/migration keys; v1 data remains intact.

## Open Questions

None blocking. Future work may add editing/deleting medications and entries, export/import restore, and configurable backup time.
