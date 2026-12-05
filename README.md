# Mynotes — Personal Command Center

A static, Arabic-first, RTL personal command center with 141 original entries imported from the December 2, 2026 register.

## Open
- GitHub Pages: Settings → Pages → Deploy from a branch → main / (root) → Save.
- Expected Pages URL: https://baselghanem.github.io/Mynotes/
- Interface PIN: 2505. This is a **cosmetic client-side lock, not authentication or encryption**. The seed data and PIN are in the public repository by the owner's explicit request.
- Local preview: run `python -m http.server 8080` from the repository and open http://localhost:8080/.

## Architecture
- `seed.js`: source register, 141 original IDs, 12 categories, original extracted text and source page references; no actual completion inferred.
- `model.js`: normalized schema, priorities/statuses, progress, recommendation ranking, dependency cycle detection and storage adapter.
- `app.js`: ten views, responsive filtering, Kanban, Eisenhower matrix, task editing, focus mode, checklist, notes and activity history, archive, backup/restore, keyboard shortcuts, reminders.
- `style.css`: RTL/light/dark responsive design and Almarai (Google Fonts with system fallback).
- `manifest.webmanifest`, `sw.js`, `icon.svg`: PWA assets and offline application caching.
- `qa.test.cjs`: dependency-free JavaScript regression checks using a simulated DOM.

## Data conventions
Priorities, initial statuses and project groups are suggested classifications, not claims of verified progress. "بحاجة للتحقق" means closure has not been confirmed. Unknown progress is kept separate from zero recorded progress. The aggregate indicator treats unknown progress as zero recorded progress and shows the number of known records. Context dates remain in source metadata and are not automatically deadlines. Project groups are derived from named workstreams; single follow-ups are not counted as projects.

Tasks are stored under `mynotes:v1` in LocalStorage. The initial seed is loaded only when no saved database exists. Edits are device/browser-specific. Export a JSON backup before clearing browser storage or moving to another device. Restore replaces the local database after confirmation and validates IDs and dependency cycles. The storage adapter can be replaced by a Firebase-backed implementation; no remote sync or Firebase credentials are included.

## Responsive workspace

- Phones: right-side navigation drawer, persistent New/Search/Settings dock, compact filters and a full-screen task editor with an always-visible save action.
- Laptops: persistent sidebar, keyboard-accessible search, two-column overview and a dialog editor.
- Backup, restore, theme, reminders, install and lock live on a dedicated Settings screen. The mobile Settings button opens that screen directly. Enter the existing four-digit interface PIN with the on-screen keypad, using erase or clear to correct it. The update keeps the existing device-local database and installation identity.

Inside a project, **تحديد الكل** selects only visible open tasks, and individual checkboxes can exclude tasks before **إكمال المحدد**. The Open Projects view has a separate **إكمال المشروع** action on each card. It asks for confirmation and completes the project’s active tasks without altering archived entries or overriding incomplete dependencies from outside the batch.

## Keyboard
- Ctrl/Cmd + K: global search
- N: new task when not typing
- Escape: close the editor or exit focus mode

## Limitations
Reminders are evaluated while the app is open and unlocked, including on unlock/visibility changes. System notifications require browser permission; closed-app scheduling requires a separate notification service. Offline caching requires an initial successful online visit. Font loading may fall back to a system font. PWA installation availability depends on browser support and HTTPS. No external analytics or tracking is implemented.

## Regression testing
Run `node qa.test.cjs` with a recent Node.js version. The checks run the committed seed, model and app scripts in a simulated DOM environment. This covers source integrity and functional state transitions, not visual browser rendering, full browser accessibility, real service-worker caching, or live Pages deployment; these still require a real browser check.
