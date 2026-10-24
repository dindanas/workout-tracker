# Release verification

Implementation branch: `feature/reliable-workout-flow`. Inspected HEAD matched the requested baseline `6904656b27dfcb95b9ced756e51ec9d6369d044b`; no newer source changes or AGENTS.md instructions were present. No merge, push, production deployment, account service or cloud sync was performed.

## Automated evidence

Final run on 22 October 2026, with Node **22.22.2**, npm **10.9.9**, and Linux Chromium **automation**:

| Check                                                  | Result                                                    |
| ------------------------------------------------------ | --------------------------------------------------------- |
| `npm ci` with committed lockfile                       | Passed, 201 packages installed                            |
| `npm run lint` (ESLint + Prettier)                     | Passed                                                    |
| `npm run typecheck`                                    | Passed                                                    |
| `npm test`                                             | **54 passed**, 2 files; none skipped                      |
| `npm run build`                                        | Passed; generated HTML/JS/CSS, worker, manifest and icons |
| `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser` | **8 passed**, none skipped, 23.8 seconds                  |
| `git diff --check` and staged equivalent               | Passed                                                    |
| `git ls-files node_modules dist`                       | Empty: generated files removed from tracking              |

The production bundle is about 85 KB gzipped JavaScript plus 3.3 KB CSS. Rollup reports two non-fatal annotation comments inside Zod; output and checks complete successfully. The clean install uses lockfile integrity and normal TLS verification.

The unit suite covers deterministic transitions, lifecycle/double starts and finishes, numeric validity and default bounds, blanks/zero/decimal comma, deep structure/reference validation, stable identity/snapshots/duplicate names, skipped and partial work, backdating/same-day ties, 60×8 → 70×10, local dates across midnight in Auckland/Los Angeles, rest end time, corrections, persistence read/write failures and retry, undo, cross-tab conflicts, and atomic validated replacement/export.

The production browser suite covers:

- Fresh routine and empty workouts; invalid input refusal; completed sets and local persistence; navigation/reload/resume; finish; history correction; repeat with 70×10 suggestions; copying suggestions stays uncompleted.
- JSON download/preview/restore, invalid file rejection with current content retained, quota failure/retry, two tabs competing for the same log, and unreadable stored content recovery without overwriting it.
- Set notes, removal/undo, skip/unskip, exercise reordering, searching/reusing and custom creation; routine creation/duplication/defaults/rename with active-workout snapshot retained.
- 360/390/430px phone widths and 1280px desktop, long names, 200% text, active navigation semantics, browser Back, dialog focus/Tab/Escape/return focus, axe WCAG A/AA scans of all four destinations, a dialog and the workout. The primary flow asserts no page errors or console errors.
- Actual production offline reopening after readiness, active work preserved, missing asset requests never replaced with HTML.
- Original source and worker compiled from the baseline Git commit, then upgraded to this implementation on the same origin. An unrelated origin cache is retained. A second new build installs and waits; an edit made immediately before Save & update survives activation/reload and another reload.

Browser tests use Linux Chromium automation. Screenshots are real rendered test flows with test-created data, never mockups or seeded in-product history. See [start](screenshots/start.png), [workout](screenshots/workout.png), [history](screenshots/history.png), [desktop](screenshots/desktop.png), and [after update](screenshots/update.png).

## Issues found during implementation

The original previous-value overwrite, UTC day default, weak completion/structure validation, current-name history lookup, hidden save errors, absent recovery/backups and unsafe worker behavior were replaced. Browser verification also caught a precache generator that initially ignored custom output directories, missing favicon requests, insufficient contrast on routine index labels, and dialog focus/Tab behavior; these were corrected and are covered by checks.

Tracked dependencies (including macOS native binaries), generated dist files and obsolete ZIP/base64 demo artifacts were removed from tracking. CI installs from the updated lockfile and runs checks before deployment. npm 10's install resolver failed while generating a new dependency graph, so the lockfile was generated using npm 11; the final clean install confirmed npm 10 can consume that committed lockfile successfully.

## Limits and manual release checks

No physical iPhone, iOS Safari process, virtual keyboard, standalone installation, VoiceOver or device background/eviction behavior was available. Linux viewport/text checks and axe scans do not establish those device behaviors. Before authorizing production release, on a physical iPhone:

1. Install with Safari → Share → Add to Home Screen; verify the PNG icon and safe areas.
2. Complete the repeated logging flow with decimal/numeric keyboards, including the bottom rows, Finish, and note editing. Check enlarged iOS text and VoiceOver reading/control order.
3. Wait for Offline ready, close and reopen in airplane mode, continue an active workout, and export a backup. Test importing the backup on the intended browser/installed-app context.
4. Background during rest and reopen; confirm the end-time calculation. No background notifications are promised.
5. Test Save & update with active work between authorized deployments on the real GitHub Pages origin.

GitHub Actions and the live GitHub Pages deployment have not been run here. Local production tests verify built paths and update behavior; they do not prove repository Pages permissions, workflow authorization, branch protection, or a completed remote deployment. Browser storage still requires separate backups and remains subject to quota/eviction. Unsupported/corrupt version-2 storage blocks automatic reset; version-1 workout data is intentionally not migrated under this release's no-existing-data scope.
