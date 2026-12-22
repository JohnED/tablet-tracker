# Repository Guidelines — Pain, Tablet & Exercise Tracker

## Verification Before Commit / Sign-Off

Before asking for sign-off or committing changes, run all applicable checks and report any failures:

- `npx tsc -p tsconfig.app.json --noEmit`
- `npx tsc -p tsconfig.node.json --noEmit`
- `npm run lint`
- `npm run test:coverage`
- `npm run build`
- `npm run test:e2e`

## Git Commit & Push Workflow

- **Commit in logical slices:** Group related changes into clean, focused conventional commits (e.g., `chore:`, `feat(...):`, `fix(...):`, `test(ci):`, `docs:`) rather than bundling unrelated features into one monolithic commit.
- **Sign-off gate for pushes:** Never run `git push` until all verification checks pass **and** the user explicitly signs off on the changes.
- **Remote & secrets hygiene:** Push to `origin` (`main`) using the repository-local SSH deploy key configured via `core.sshCommand`. Never print, read, commit, or request private keys, passwords, or access tokens.

## Architecture & Specification Hygiene

- **Storage boundary:** Access browser `localStorage` exclusively through `src/storage/`, preserving unrecognised records and surfacing read/write/corrupt errors via `storageDiagnostics.ts`.
- **Keep `openspec/specs/` reconciled:** When a change modifies or supersedes cross-cutting behaviour (navigation, shared date sync, backup schema/restore, or 30-day trackers), update the affected main spec(s) in `openspec/specs/` so active specs never contradict each other.
- **Validation location:** Place form and entity validation rules in pure `src/domain/` modules with unit tests rather than privately inside React components.

## Code Review Reports

- When asked to perform a code review without modifying code, leave all existing files untouched and save a Project Manager-friendly Markdown report (with severity ratings, effort estimates, and a technical reference appendix) to `Code Review/Code Review YYYY-MM-DD_HH-MM-SS.md`.
