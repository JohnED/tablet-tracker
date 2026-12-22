# Proposal

## Why

The repository is currently only a placeholder README, so there is no runnable application for tracking pain or tablet intake. This change establishes the initial single-page app foundation and a minimal working tracker so the product can start capturing useful entries immediately while keeping persistence replaceable.

## What Changes

- Scaffold a new React + TypeScript single-page application using Vite.
- Add a mobile-friendly app shell for a "Pain and Tablet Tracker" with clear sections for pain entries and tablet intake entries.
- Implement a minimal working tracker flow: create and view pain entries and tablet intake entries in the UI.
- Add browser `localStorage` persistence behind a clean storage boundary (repository/service interface) so future migration to IndexedDB or a hosted database (e.g., Supabase) does not require rewriting domain or UI logic.
- Use plain CSS / CSS Modules for styling (no UI framework).
- Establish basic project structure, TypeScript types, and scripts for local development and build.

## Capabilities

### New Capabilities
- `pain-entry-tracking`: Capture and view pain entries with core fields (date/time, pain level, notes) in the single-page app.
- `tablet-intake-tracking`: Capture and view tablet/medication intake entries with core fields (date/time, medication name, dose, notes) in the single-page app.

### Modified Capabilities
<!-- None - no existing specs. -->

## Impact

- **Code**: New frontend application structure under the repository (Vite + React + TS source, styles, entry HTML, config).
- **Dependencies**: React, React DOM, TypeScript, Vite, and related tooling/types.
- **Data/persistence**: Browser `localStorage` only (Phase 1), accessed through a storage abstraction; no backend server, API, or authentication.
- **Systems**: Local browser runtime only; no external services.
- **Assumptions (minor)**: Pain level uses a 0–10 scale; entries are displayed in reverse-chronological order; editing/deletion and advanced analytics are out of scope for this initial scaffold.
