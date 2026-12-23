# Design

## Context

See `proposal.md` for motivation and scope. Currently:
- `src/utils/dateTime.ts` uses `Intl.DateTimeFormat(undefined, ...)` in `formatDateTime`, `formatTime`, `formatDateKey`, and `formatShortDateKey`, which produces browser-locale strings (e.g., `Dec 23, 2026` on `en-US` Chromebooks).
- All 3 date-only inputs (`TopNav.tsx`, `LifecycleControls.tsx`, `ExerciseMovePopover.tsx`) and all 7 date-time inputs (`PainSection.tsx` × 4, `TabletSection.tsx` × 2, `ExerciseLogPopover.tsx` × 1) use native `<input type="date">` / `<input type="datetime-local">`, whose rendered masks in desktop Chrome strictly follow the OS/browser UI locale rather than `<html lang>`.
- Six exercise UI/domain sites interpolate raw `YYYY-MM-DD` `DateKey` strings into labels or validation messages (`exerciseLifecycle.ts`, `exerciseSchedule.ts`, `ExerciseCard.tsx`, `ExerciseBoard.tsx`, `ExerciseSection.tsx`).
- Internal persistence (`src/storage/`), `DateKey` (`YYYY-MM-DD`), `datetime-local` strings (`YYYY-MM-DDTHH:MM`), ISO-8601 UTC timestamps, backup schema v4, download filenames, and CSV exports must remain unchanged.

## Goals / Non-Goals

**Goals:**
- Guarantee locale-independent numeric `DD/MM/YYYY` and 24-hour `DD/MM/YYYY HH:MM` presentation and entry across every date control, timestamp, tracker, label, and validation message in the UI.
- Preserve keyboard entry, calendar picker selection, 1:1 `<label htmlFor>` accessibility, existing pure `src/domain/` validation boundaries, and zero new runtime dependencies.
- Reject impossible or rolled-over calendar dates and out-of-range times strictly before data reaches storage.

**Non-Goals:**
- Changing `localStorage` keys or record schemas, `src/storage/` boundaries, JSON backup schema v4, backup/export filenames, or CSV column formats.
- Making date format user-configurable or adding a settings UI.
- Introducing a third-party date-picker or date-utility library.
- Changing pre-existing unrelated spec text (such as the legacy `backup schema v3` wording in `exercise-trend-strip`).

## Decisions

### 1. Keep internal representations canonical; translate only at UI boundaries
- **Decision**: Domain logic, form state, and repositories continue exchanging `DateKey` (`YYYY-MM-DD`), internal `DateTimeLocal` (`YYYY-MM-DDTHH:MM`), and ISO-8601 instants. Formatting and parsing convert between those canonical values and `DD/MM/YYYY` / `DD/MM/YYYY HH:MM` only inside `src/utils/dateTime.ts`, the shared input components, and user-facing label/message strings.
- **Rationale**: Keeps the diff isolated from `src/storage/`, `src/domain/selectors.ts`, `src/domain/csvExport.ts`, `src/features/backup/`, and `src/domain/exerciseTypes.ts`.
- **Alternatives considered**: Storing `DD/MM/YYYY` in form state and validation modules — rejected because string ordering (`a < b`, `targetDate < exercise.startDate`) and `new Date(...)` parsing rely on ISO ordering.

### 2. Locale-independent pure formatters and strict rollover-safe parsers in `src/utils/dateTime.ts`
- **Decision**:
  - Replace `Intl.DateTimeFormat(undefined, ...)` in `formatDateKey` (`DD/MM/YYYY`), `formatShortDateKey` (`DD/MM/YYYY`), `formatDateTime` (`DD/MM/YYYY HH:MM`, 24-hour local), and `formatTime` (`HH:MM`, 24-hour local) with zero-padded string composition using a shared helper. Leave `getBrowserTimeZone()` unchanged.
  - Preserve existing fallback behavior when given an invalid input (return the input unchanged for `formatDateKey`, `formatShortDateKey`, `formatDateTime`, and `formatTime`).
  - Add pure helpers:
    - `dateTimeInputToDmy(value: string): string` (`YYYY-MM-DDTHH:MM` → `DD/MM/YYYY HH:MM`, returning `''` for empty input).
    - `parseDmyToDateKey(input: string): string | null` (strict `/^(\d{2})\/(\d{2})\/(\d{4})$/` plus calendar round-trip check verifying `year`, `month`, and `day` do not roll over).
    - `parseDmyDateTimeToInput(input: string): string | null` (strict `/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/` plus calendar round-trip check and `0 <= hours <= 23`, `0 <= minutes <= 59`).
  - Tighten `isDateTimeInputValid(value: string)` to strictly match `/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/` with the same calendar and time-bounds check so non-canonical or rolled-over strings (e.g., `2026-02-31T10:00` or US-ordered `12/23/2026 10:00`) cannot pass validation via permissive `new Date(...)` parsing.
- **Rationale**: Eliminates both `en-US` locale leakage and silent JS `Date` rollover (`31/02/2026` → `03/03/2026`).
- **Alternatives considered**: `new Intl.DateTimeFormat('en-GB', ...)` — rejected because `Intl` output varies across ICU versions (commas, `24:00` vs `00:00` edge cases, separators) and simple numeric padding is faster, shorter, and 100% deterministic.

### 3. Shared `DateInput` and `DateTimeInput` components with optional native picker trigger
- **Decision**: Create `src/components/DateInput.tsx`, `src/components/DateTimeInput.tsx`, and shared `src/components/DateField.module.css`:
  - Visible `<input type="text">` with `placeholder="DD/MM/YYYY"` (or `"DD/MM/YYYY HH:MM"`), `inputMode="text"` (avoids virtual keyboards hiding `/` or `:`), `autoComplete="off"`, `spellCheck={false}`, `tabular-nums`, and all forwarded accessibility/form props (`id`, `disabled`, `required`, `aria-invalid`, `aria-describedby`, `aria-label`).
  - Adjacent compact picker button (`type="button"`, `aria-label="Open calendar picker"`) wired to a visually hidden native `<input type="date">` / `<input type="datetime-local">` (`aria-hidden="true"`, `tabIndex={-1}`, no `<label>` link, `min`/`max` forwarded). Clicking calls `pickerRef.current?.showPicker?.()` inside a `try/catch`, falling back to focusing the visible text input.
  - Draft synchronization without `useEffect` feedback loops: track `lastEmittedRef` so external `value` changes (form reset after submit, Cancel/Edit toggle, slot change in `ExerciseLogPopover`, future-date capping in `TopNav`) refresh the displayed `draft`, while in-progress user typing is never clobbered.
  - Two commit modes:
    - `commitMode="immediate"` (default for form inputs: `LifecycleControls`, `ExerciseMovePopover`, `PainSection`, `TabletSection`, `ExerciseLogPopover`): typing emits `''` when empty, canonical `YYYY-MM-DD` / `YYYY-MM-DDTHH:MM` when valid, or the raw trimmed draft when non-empty and invalid so form submission always triggers domain validation errors rather than submitting a stale valid date. Live callers like `TabletSection` rolling-limit preview already gate on `isDateTimeInputValid(occurredAt)` so invalid drafts never call `toIsoString`.
    - `commitMode="on-valid"` (for `TopNav` historical date switcher): only calls `onChange` when a complete valid `DD/MM/YYYY` is entered or selected from the calendar picker. On blur (or `Enter`), if the draft is invalid or represents a date outside `[min, max]` that the parent capped/ignored (e.g., typing a future date when `selectedDate` is already `today`), reset `draft` to `formatDateKey(value)`.
- **Rationale**: Guarantees `DD/MM/YYYY` in Chrome regardless of browser locale, keeps mouse calendar selection, preserves 1:1 `<label htmlFor>` accessibility and single-input `fill()`/`inputValue()` ergonomics, and avoids cursor-jumping input masks.
- **Alternatives considered**:
  - Setting `<html lang="en-GB">` — rejected because desktop Chrome ignores `<html lang>` for native date/datetime input display masks.
  - Third-party calendar widget — rejected to avoid new dependencies and bundle/a11y overhead.
  - Splitting date and `<input type="time">` — rejected because `<input type="time">` still exposes OS 12h/24h locale formatting and breaks single-label ergonomics.
  - Aggressive keystroke auto-masking (inserting `/` and `:`) — rejected because it commonly breaks backspace, paste, mid-string edits, and automated `fill()`.

### 4. Format raw `YYYY-MM-DD` exercise strings and guard `handleDateChange`
- **Decision**:
  - Replace raw `DateKey` interpolation with `formatDateKey(...)` in `src/domain/exerciseLifecycle.ts` (`Paused until`, `Ended`), `src/domain/exerciseSchedule.ts` (before-start, inactive, and already-scheduled errors), `src/features/exercises/ExerciseCard.tsx` (`Moved from`), `src/features/exercises/ExerciseBoard.tsx` (`moved to`, `Starts`), and `src/features/exercises/ExerciseSection.tsx` (undo-move blocked error).
  - Add `isDateKey(nextDate)` defensive check to `handleDateChange` in `src/App.tsx`.
  - Keep `src/domain/exerciseSummary.ts` calling `formatDateKey(day.dateKey)`, which automatically updates the trend strip readout, tooltip, and `aria-label`.
- **Rationale**: Eliminates the remaining places where users see `YYYY-MM-DD` instead of `DD/MM/YYYY`.

### 5. Responsive CSS adjustments for fixed-width date cells
- **Decision**: Update `.trackerRow` under `@media (max-width: 480px)` in `src/features/pain/PainSection.module.css` from `66px` to `84px` (matching desktop) and size `.dateInput` in `src/features/navigation/TopNav.module.css` and `DateField.module.css` so `DD/MM/YYYY` and the picker icon fit cleanly on one line across desktop and narrow viewports.
- **Rationale**: `DD/MM/YYYY` (10 characters) is wider than the previous narrow-screen `66px` column.

## Risks / Trade-offs

- **[Risk] Hidden native picker leaks into screen-reader tree or Playwright label queries** → Mitigation: Mark the hidden input `aria-hidden="true"` and `tabIndex={-1}`, omit `id` and `<label>` association, and verify with `getByLabel(...)` in unit and Playwright tests.
- **[Risk] Habitual `MM/DD/YYYY` typing on ambiguous dates (e.g., `01/05/2026`)** → Mitigation: Clear `DD/MM/YYYY` and `DD/MM/YYYY HH:MM` placeholders on every input plus an accessible calendar picker button.
- **[Risk] `showPicker()` unavailable or throws in headless/older environments** → Mitigation: Optional-chain `showPicker?.()`, wrap in `try/catch`, and fall back to focusing the text input.
- **[Risk] `TopNav` future-date entry leaving stale rejected text when `selectedDate` is already `today`** → Mitigation: On blur, always resync `draft` to `formatDateKey(value)` when `parseDmyToDateKey(draft) !== value`.
- **[Risk] Existing unit and e2e tests type `YYYY-MM-DDTHH:mm` into date-time inputs** → Mitigation: Update affected test files (`PainSection.test.tsx`, `exerciseLifecycle.test.ts`, `e2e/tracker.spec.ts`) to use `DD/MM/YYYY` / `DD/MM/YYYY HH:MM`, and add dedicated unit tests for `dateTime.ts`, `DateInput`, and `DateTimeInput`.
- **[Risk] `localStorage` / `src/storage/` or CSV regressions** → Mitigation: Leave `src/storage/`, `backupService.ts`, and `csvExport.ts` untouched and re-run the full verification suite (`tsc`, `lint`, `test:coverage`, `build`, `test:e2e`).

## Migration Plan

No data migration is required because stored `localStorage` records, JSON backup schema v4, filenames, and CSV exports remain unchanged. Rollback is a clean revert of the UI/utility commit(s).
