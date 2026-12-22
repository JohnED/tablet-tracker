# Design

## Context

See [proposal.md](proposal.md) for motivation and [specs/exercise-tracking/spec.md](specs/exercise-tracking/spec.md) for the behavior contract.

Current codebase observations:
- `tablet-tracker` uses React 19.3, TypeScript `~7.0.2` (with `verbatimModuleSyntax: true` and `erasableSyntaxOnly: true` in `tsconfig.app.json`), Vite `^8.4.3`, `oxlint`, and CSS Modules with `:root` theme variables in `src/styles/global.css`.
- `App.tsx` owns `selectedDate` (local `YYYY-MM-DD`, capped at `today`), `dataVersion` (bumped on save so sections reload), and `MedicationDrawer`. `main` is a 2-column desktop grid (`PainSection | TabletSection`, max width `1320px`).
- Persistence uses `src/storage/entryRepository.ts` (`EntryRepository<T>` with `list`, `add`, `update`, `importMany`) and `src/storage/localStorageRepository.ts` (`LocalStorageEntryRepository` and `LocalStorageJsonStore`). UI components never touch `localStorage` directly.
- Daily backup (`src/features/backup/backupService.ts`) currently exports `BACKUP_SCHEMA_VERSION = 2`.
- `openspec/changes/enhance-medication-and-pain-tracking` is complete (`23/23`) but not yet archived into `openspec/specs/`. This design leaves existing Pain and Tablet behavior (including rolling-window dose calculations and 6-hour pain auto-closing) untouched.
- `/home/johned76/ai-lab/habit-tracker` is a separate repository used strictly as a **read-only reference** for domain logic and card interaction patterns.

## Goals / Non-Goals

**Goals:**
- Port and adapt the pure domain logic and card/drawer patterns from `habit-tracker` cleanly into `tablet-tracker` using **Exercise / Exercises** naming and Tablet Tracker's CSS tokens.
- Model both **prescription/target fields** on `Exercise` and **actual performance + target snapshots** on `ExerciseLog`, with ISO timestamps everywhere.
- Keep quick 1-click completion effortless while supporting retrospective/detailed logging.
- Keep existing `PainSection` and `TabletSection` behavior and `ptt.*` storage keys untouched.
- Add **Vitest** so pure domain logic and storage validation have automated unit test coverage.

**Non-Goals:**
- Cross-importing files directly from `/home/johned76/ai-lab/habit-tracker`.
- Porting Mood, Migraine, Stress, Journal, Sumatriptan, dark mode, Supabase, or Shield gamification.
- Adding distance, left/right side, or a live hold/countdown timer in this change (can be added later).
- Changing `TopNav`'s `max={today}` constraint or modifying `enhance-medication-and-pain-tracking`.
- Installing React Testing Library / jsdom unless needed; Phase 1 Vitest scope focuses on pure domain and storage unit tests (see Decision 10).

## Decisions

### 1. Copy-and-adapt domain & UI patterns (no cross-repo imports)
- **Decision:** Copy and adapt the selected pure modules from `habit-tracker` into `tablet-tracker/src/domain/` and `tablet-tracker/src/features/exercises/`, renaming every `Habit` identifier to `Exercise` and removing `SystemHabitKind` and `ShieldLedger`.
- **Rationale:** `habit-tracker` must remain untouched and uses different tokens, TypeScript version (`5.7` vs `7.0` with `erasableSyntaxOnly`), and ESLint/Vitest setup. Copying keeps `tablet-tracker` self-contained.
- **Alternatives considered:** Symlinks/shared workspace package (unnecessary coupling and forbidden writes in `habit-tracker`).

### 2. Separate `Exercise` definitions from `ExerciseLog` records with snapshots
```ts
export type DateKey = string; // local YYYY-MM-DD
export type DurationUnit = 'seconds' | 'minutes';
export type ExerciseStatus = 'active' | 'paused' | 'ended';

export interface InactivePeriod {
  kind: 'paused' | 'ended';
  startDate: DateKey; // inclusive
  endDate?: DateKey;  // exclusive; absent = open-ended
}

export interface TargetChange {
  effectiveFrom: DateKey; // inclusive
  targetPerDay: number;
}

export interface Exercise {
  id: string;
  name: string;
  targetPerDay: number;
  weekdays: number[];      // 0 (Sun) .. 6 (Sat)
  startDate: DateKey;      // local YYYY-MM-DD scheduling start
  category?: string;
  note?: string;
  sets?: number;
  repetitions?: number;
  durationSeconds?: number;
  durationUnit?: DurationUnit;
  restSeconds?: number;
  resistance?: string;
  inactivePeriods?: InactivePeriod[];
  targetHistory?: TargetChange[];
  createdAt: string;       // ISO instant
  updatedAt: string;       // ISO instant
}

export interface ExerciseLog {
  id: string;
  exerciseId: string;
  date: DateKey;           // local YYYY-MM-DD slot date
  slotIndex: number;       // 0 .. targetForDate - 1
  completedAt: string;     // ISO instant
  setsCompleted?: number;
  repetitions?: number;
  durationSeconds?: number;
  durationUnit?: DurationUnit;
  restSeconds?: number;
  resistance?: string;
  notes?: string;
  // Snapshots at log time (mirrors TabletDoseLog pattern)
  exerciseName: string;
  targetSets?: number;
  targetRepetitions?: number;
  targetDurationSeconds?: number;
  targetDurationUnit?: DurationUnit;
  targetRestSeconds?: number;
  targetResistance?: string;
  createdAt: string;       // ISO instant
  updatedAt: string;       // ISO instant
}

export interface DateOverride {
  kind: 'skip' | 'add';
  sourceDate?: DateKey;
  targetDate?: DateKey;
  isBonus?: boolean;
  isUserSkip?: boolean;
}

export interface ExerciseMeta {
  categories: string[];
  overrides: Record<string, DateOverride>; // key: `${exerciseId}:${dateKey}`
  groupByCategory: boolean;
}
```
- **Decision:** Store `durationSeconds` internally (integer/positive number of seconds) alongside `durationUnit` (`'seconds' | 'minutes'`) so formatting and comparisons stay unit-consistent while preserving the user's preferred input unit. Keep `ExerciseLog` as individual records (instead of `Record<string, boolean[]>`) so each completion carries its own ISO `completedAt`, actual metrics, notes, and target snapshots.
- **Rationale:** Directly matches `TabletDoseLog`'s snapshot pattern in `src/domain/entries.ts` and satisfies Tablet Tracker's ISO timestamp rule.
- **Alternatives considered:** Boolean slot map (cannot store actual reps/duration/notes/timestamps); storing duration as free text (harder to validate and format consistently).

### 3. Extend `EntryRepository` with `remove` and `replaceAll`
- **Decision:** Add `remove(id: string): boolean` and `replaceAll(entries: T[]): void` to `EntryRepository<T, TNew>` and `LocalStorageEntryRepository`. Keep existing `list`, `add`, `update`, and `importMany` untouched.
- **Rationale:** Unchecking a slot requires deleting a log; deleting an exercise cascades removal of its logs; drag/arrow reordering persists the new `Exercise[]` array order atomically.
- **Storage keys:**
  - `ptt.exercises.v1` — `LocalStorageEntryRepository<Exercise>` (array order = display order)
  - `ptt.exerciseLogs.v1` — `LocalStorageEntryRepository<ExerciseLog>`
  - `ptt.exerciseMeta.v1` — `LocalStorageJsonStore<ExerciseMeta>` (defaults to `DEFAULT_CATEGORIES`, `{}`, `false`)
- **Alternatives considered:** Single monolithic JSON blob (breaks the repository pattern established for medications/doses/pain and mixes independent validations).

### 4. Full-width layout below Pain & Tablets + `Add Exercise` in `TopNav`
- **Decision:** Keep `PainSection | TabletSection` in a 2-column `.topGrid` row inside `App.module.css`, and render `ExerciseSection` directly beneath spanning full width (`max-width: 1320px`). Add **Add Exercise** in `TopNav` next to **Add Medication** (consistent with Tablet Tracker's pattern of putting definition-creation actions in the top bar) and also render a convenience **+ Add Exercise** button in the empty state of `ExerciseBoard`.
- **Rationale:** 4-column movable cards need full width on a Chromebook (`<960px` → 3 cols, `<680px` → 2 cols, `<440px` → 1 col).
- **Alternatives considered:** Tabs (extra click to switch); squeezing Exercise cards into a 50% column (unusable card density).

### 5. Reuse `src/utils/dateTime.ts` for all local calendar arithmetic
- **Decision:** Avoid duplicating `habit-tracker/src/domain/dates.ts`. Use `toLocalDateKey`, `todayDateKey`, `addDaysToDateKey`, `dateKeysEndingAt`, `formatDateKey`, `formatShortDateKey`, `formatDateTime`, `nowForDateTimeInput`, `toIsoString`, and `isDateTimeInputValid` from `src/utils/dateTime.ts`. Add small key helpers (`exerciseEntryKey`, `extractExerciseIdFromKey`, `belongsToExercise`) in `src/domain/exerciseTypes.ts`.
- **Rationale:** Single source of date-key logic prevents DST/UTC drift between Pain, Tablets, and Exercises.

### 6. Simple streak calculation (no Shields)
- **Decision:** Port the chronological loop from `habit-tracker/src/domain/streaks.ts` into `src/domain/exerciseStreaks.ts`, removing all Shield state, earning milestones, `protectedDays`, and `useShield` logic:
  - Start from the earliest `exercise.startDate`, override date, or log date up to `today` (capped at `today`, never counting future days).
  - Skip dates where the exercise is not scheduled (off-schedule, paused, ended, before `startDate`).
  - If a date has an explicit user `skip` override: if `date < today`, reset streak to `0`; if `date === today`, leave streak unchanged until skipped day passes (or reset immediately? Follow `habit-tracker`: explicit user skip without a Shield resets the streak immediately so skipping gives immediate honest feedback).
  - On scheduled non-skipped dates: if `completedCount >= targetForDate`, increment streak by `1`; else if `date < today`, reset streak to `0`; if `date === today`, leave streak intact (day still in progress).
- **Rationale:** Exact behavioral match with `habit-tracker` streaks minus all Shield mechanics.

### 7. Reorder rules and slot toggle behavior
- **Decision:**
  - Drag-and-drop (`useDragReorder.ts`) and `←` / `→` buttons call `reorderExercise(exercises, sourceId, targetId)` and persist via `exerciseRepository.replaceAll(next)`.
  - When **Group by category** is enabled, dragging only allows drops onto cards sharing the same category (exact `habit-tracker` rule).
  - Clicking an unchecked slot circle creates an `ExerciseLog` immediately with pre-filled targets and `completedAt = new Date().toISOString()` (note: if reviewing a past `selectedDate`, `date` is `selectedDate` while `completedAt` defaults to now and can be edited retrospectively in **Log details**).
  - Clicking a checked slot circle removes that slot's log immediately.
  - **Log details** opens an inline popover on the card allowing edits to slot index (when `targetPerDay > 1`), `completedAt` (`datetime-local`), actual sets/reps/duration+unit/rest/resistance, and notes.
- **Rationale:** Fast 1-click tracking for routine days, full precision for retrospective or modified sessions.

### 8. Backup schema v3
- **Decision:** Bump `BACKUP_SCHEMA_VERSION` from `2` to `3` in `src/features/backup/backupService.ts` and include:
  - `exercises: exerciseRepository.list()`
  - `exerciseLogs: exerciseLogRepository.list()`
  - `exerciseMeta: exerciseMetaStore.read()`
- **Rationale:** Keeps all local tracker state in one downloadable snapshot with no separate backup flow.

### 9. Component naming & CSS Modules conventions
- **Decision:** Rename `habit-tracker`'s collapsible `<Drawer>` to `CollapsibleDrawer.tsx` to avoid confusion with Tablet Tracker's slide-over `MedicationDrawer.tsx` and `ExerciseDrawer.tsx`. Reuse `global.css` variables (`--surface`, `--border`, `--primary`, `--primary-hover`, `--danger`, `--danger-bg`, `--muted`, `--radius`, `--shadow`) and match `PainSection` / `TabletSection` typography, tracker row styling, and error/badge patterns.
- **Important TS constraints:** Use `import type` for type-only imports (`verbatimModuleSyntax`), avoid parameter properties/enums (`erasableSyntaxOnly`), and satisfy `oxlint` (`react/rules-of-hooks`, `react/only-export-components`).

### 10. Vitest setup compatible with Vite 8 & TypeScript 7
- **Decision:** Install `vitest` in `devDependencies`, add `"test": "vitest run"` to `package.json`, and configure Vitest in `vitest.config.ts` (keeping `vite.config.ts` minimal and keeping `tsconfig.app.json` type-checking clean by importing `describe`, `it`, `expect` explicitly from `'vitest'`, and verifying `tsc -b` + `npx vitest run`).
- **Scope:** Unit tests cover `exerciseCategories`, `exerciseLifecycle`, `exerciseSchedule`, `exerciseStreaks`, `exerciseSummary`, `exerciseTypes` validation/formatting, and `storage` repository `remove`/`replaceAll` + Exercise validator edge cases. Avoid adding `jsdom` / `@testing-library/react` until component tests are specifically requested, keeping dependencies minimal.

## Risks / Trade-offs

- **[Vite 8 / TypeScript 7 compatibility with Vitest]** → Verify `vitest` peer dependency range at install time; keep `vitest.config.ts` isolated if Vite plugin types conflict. Fall back to the latest Vitest version that supports Vite 8 cleanly.
- **[Unchecked slot accidentally removes edited log notes]** → Mitigated by keeping **Log details** clearly accessible on the card; if accidental unchecks prove frustrating later, a confirmation or undo toast can be added as a follow-up.
- **[Large card grids with many exercises]** → Keep `DayBoard` 4-column compact grid and collapse Off-schedule, Paused & Ended, and Skipped drawers by default (matching `habit-tracker`).
- **[`Move day` onto a future date while `TopNav` caps at today]** → Acceptable per user requirement: the card moves into Off-schedule on the source date with `"moved to <date>"`, and naturally appears with a `Moved` badge when that future date arrives (note: users cannot preview future dates in `TopNav` yet).
- **[Backup schema bump from v2 → v3]** → Additive JSON fields only; Tablet Tracker has no restore UI yet, so existing backup files remain readable externally.
- **[Unarchived `enhance-medication-and-pain-tracking` change]** → Do not modify its files or existing `PainSection` / `TabletSection` logic. Syncing/archiving that change remains a separate step.

## Open Questions

None blocking. Potential future enhancements (explicitly deferred):
- Additional exercise fields (`distance`, `side` left/right/both, live hold/countdown timer).
- Undo toast when unchecking a slot that has custom notes.
- Cross-category drag-to-reassign when **Group by category** is enabled.
- Component tests via `@testing-library/react` + `jsdom`.
