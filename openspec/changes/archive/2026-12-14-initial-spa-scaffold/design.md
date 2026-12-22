# Design

## Context

The repository is greenfield (README only, no app code). This change introduces the first runnable single-page app for tracking pain and tablet intake. See `proposal.md` for motivation and scope, and `specs/` for behavioral requirements.

Constraints:
- React + TypeScript + Vite SPA.
- Plain CSS / CSS Modules (no UI framework).
- Phase 1 persistence is browser `localStorage` only; no backend server or auth.
- Persistence must sit behind a clean boundary to allow later migration to IndexedDB or a hosted database (e.g., Supabase) without rewriting domain or UI logic.
- Mobile-friendly layout.

## Goals / Non-Goals

**Goals:**
- Establish a clear, small project structure for a Vite React TS app.
- Deliver a minimal working tracker for pain entries and tablet intake entries (create + list) in one page.
- Define domain types and a storage abstraction that isolates `localStorage` details.
- Handle basic validation and empty states required by the specs.

**Non-Goals:**
- Editing/deleting entries, filtering, charts/analytics, reminders, or multi-user support.
- Authentication, backend API, sync, or hosted database integration.
- IndexedDB/Supabase implementation (only migration-ready boundary).
- Complex form libraries or state management libraries.

## Decisions

### 1. App structure: simple feature-oriented modules
- **Decision:** Organize source by concern: `src/domain/` (types), `src/storage/` (storage interface + localStorage implementation), `src/features/pain/` and `src/features/tablets/` (form + list components), `src/App.tsx` (page composition), `src/styles/` or colocated CSS Modules.
- **Rationale:** Keeps domain/UI/storage separated with minimal ceremony for a small app.
- **Alternatives considered:**
  - *Single-file / flat structure*: fastest initially but makes the storage boundary and future growth messy.
  - *Heavy architecture (Redux, CQRS layers)*: overkill for Phase 1.

### 2. Domain model: explicit typed entry records
- **Decision:** Define `PainEntry` and `TabletIntakeEntry` types with `id`, `occurredAt` (ISO string), required domain fields, and optional `notes`. Generate `id` client-side (e.g., `crypto.randomUUID()` with a simple fallback).
- **Rationale:** Explicit types support validation, predictable rendering, and future persistence adapters.
- **Alternatives considered:**
  - *Untyped objects*: simpler but error-prone.
  - *Shared generic "entry" type*: possible, but the two domains have different required fields; separate types are clearer.

### 3. Storage boundary: repository interface + localStorage adapter
- **Decision:** Introduce a small storage interface (e.g., `EntryRepository<T>` / specific repositories) with `list()` and `add()` methods. Provide a `localStorage`-backed implementation that owns serialization, key names, and safe parse/fallback behavior. UI/components depend on the interface, not on `localStorage`.
- **Rationale:** Directly satisfies the migration requirement; swapping to IndexedDB/Supabase becomes an adapter change.
- **Alternatives considered:**
  - *Direct `localStorage` calls in components*: violates the boundary and couples UI to browser storage.
  - *Generic key-value storage service only*: too low-level; repositories better express domain operations.

### 4. State/data flow: local React state + repository calls
- **Decision:** Use React component state (`useState`/`useEffect`) to load entries on mount and update after successful saves. Keep state local to feature sections or lift minimally to `App`.
- **Rationale:** Sufficient for a small SPA; no external state library needed.
- **Alternatives considered:**
  - *Global store (Redux/Zustand)*: unnecessary complexity now.
  - *URL/state router*: not needed for a single-page scaffold.

### 5. Validation and UX behavior
- **Decision:** Perform required-field validation before save (pain: date/time + level 0–10; tablet: date/time + medication name + dose). Show inline validation messages; do not persist invalid submissions. Render entries newest-first and show empty-state messages when none exist.
- **Rationale:** Matches spec scenarios with minimal UI.
- **Alternatives considered:**
  - *Schema library (zod/yup)*: useful later, but manual checks are enough for 2 small forms.

### 6. Styling approach
- **Decision:** Use CSS Modules for component-scoped styles plus a small global base stylesheet (reset/typography/layout variables). Mobile-first single-column layout that expands on wider screens.
- **Rationale:** Meets "plain CSS / CSS Modules" constraint and avoids style collisions.
- **Alternatives considered:**
  - *Global CSS only*: higher collision risk.
  - *Tailwind/UI kit*: conflicts with stated constraint.

## Risks / Trade-offs

- [localStorage quota/corruption] → Keep payload small, wrap JSON parse in try/catch, and fall back to empty state with a safe recovery path (do not crash the app).
- [Clock/timezone ambiguity for `occurredAt`] → Store the user-entered date/time as an ISO string consistently; display using locale formatting.
- [ID generation support] → Use `crypto.randomUUID()` when available with a small fallback to avoid blocking older browsers.
- [Minimal validation only] → Accepts basic input but not domain-specific dosing formats; acceptable for scaffold phase.
- [No sync/multi-device] → Explicitly Phase 1 local-only behavior per spec.

## Migration Plan

1. Scaffold Vite React TS project and base app shell.
2. Add domain types and storage repository interface.
3. Implement `localStorage` adapter and wire feature components through it.
4. Verify manual flows: save/list/refresh persistence for both entry types, validation, empty states.
5. Rollback: revert the change (no data migration or external systems involved).

Future migration (not in this change): add an IndexedDB or Supabase adapter implementing the same repository interface; migrate/load existing localStorage data with a one-time import if needed.

## Open Questions

- None that block this plan. (Medication/dose are free-text fields and pain level is 0–10 by assumption; can be refined in a follow-up change.)
