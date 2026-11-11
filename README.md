# Workout — personal strength log

A focused strength-training tracker for your phone. React, TypeScript and Vite; static GitHub Pages hosting; no account or server. Four destinations: Workout, Routines, History, Settings.

Start a routine or an empty workout, enter kg/reps, mark a set done, rest, and continue. Previous results are labelled suggestions; copying them never completes a set. Finish reviews completed work and explicitly leaves unfinished sets out of history. History supports correction, deletion, repeating, and recent performance by exercise. Corrections are saved drafts until committed; the original workout stays intact meanwhile.

## Local data and backups

Everything is stored in **this browser on this device**. Browser storage is neither permanent storage nor a backup. Clearing website data, private browsing, eviction, or switching devices can lose the log. Export JSON regularly from Settings and keep it elsewhere. Browser and installed-app storage can differ.

Settings previews and validates a backup before confirmation replaces the whole log. It includes routines, reusable exercises, history, active work, correction, settings and rest timer. Invalid files and failed writes leave the existing log intact. Unknown versions/corrupt stored content open a recovery screen, never an automatic reset.

Look for **Saved locally** before closing. Save errors keep edits in memory and offer retry/export. Two tabs use Web Locks plus a revision check: the losing tab retains its edits and offers export or loading the saved version. There is no automatic merge. Use current Safari/Chrome; a browser without Web Locks can export in-memory edits but cannot save, to avoid unsafe concurrent writes.

Weights remain kg (0 means bodyweight); no unit conversion. Decimal point or comma is accepted, including `.5`. Blank is different from zero. Completed sets require weight 0–10,000 kg and integer reps 1–1,000. Default sets are 1–12, with up to 100 manually added sets per exercise. Notes are optional.

## Development

Use Node **22.22.2** (`.nvmrc`; supported minimum 22.13). The lockfile is committed; `node_modules` and `dist` are generated and ignored.

```sh
nvm use
npm ci
npm run dev
```

Vite serves the app under **`/workout-tracker/`** in development and production. Edit the existing checkout directly; the old onboarding runtime mirror is no longer needed.

```sh
npm run lint        # ESLint + Prettier check
npm run typecheck
npm test            # domain + persistence tests
npm run build       # type check + static output + generated worker
npx playwright install chromium
npm run test:browser # production app, offline, legacy and two-build upgrades
```

The browser suite runs a fixture server on port 4173, makes another real build, and compiles the original source/worker at `6904656b27dfcb95b9ced756e51ec9d6369d044b`. It switches deployments on the same origin. Keep that Git commit available (CI checks out full history). Linux machines with Chromium already installed can use `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser`. In CI, Playwright installs its pinned browser with system dependencies. Test reports live in ignored `test-results/`; the suite refreshes screenshots in `docs/screenshots/`.

`npm run check` runs lint, type checking, unit tests and build. `npm run format` formats source. To inspect production manually, run `npm run build && npm run preview`, using the same base path. Service workers are registered only in production. Unregister any production worker on the same origin before testing the Vite development server.

## Architecture and rules

- `src/domain/model.ts`: versioned schema, deep validation, numeric rules, starter data and local calendar dates. Exercises have reusable IDs; routine items, session exercises and ordered sets have separate IDs. Session/exercise names are snapshots. Routine IDs/item IDs in sessions are provenance snapshots: they can outlive deleted or edited routines; reusable exercise references must resolve.
- `src/domain/transitions.ts`: immutable, validated transitions. The state owner supplies time, local day and an ID seed so transitions are deterministic. Only one active session; a separate durable correction draft can coexist with it. Finishing requires at least one performed set and removes unfinished work after review.
- `src/domain/selectors.ts`: history ordered by **workout day descending, start timestamp descending, stable ID descending**. Previous performance is the latest earlier session in that order containing completed, unskipped sets for the same exercise ID. A backdated workout never suggests a later day's work. Names never join records. Finish/correction time never changes this ordering.
- `src/storage/storage.ts`: one coherent state owner and a small adapter. A single JSON envelope makes each localStorage replacement atomic. Writes are debounced 180 ms; typing updates memory immediately. Web Locks serialize cross-tab writes and exact expected-envelope checks prevent stale overwrites. Revisions/writer IDs identify writes. Persistence runs outside React updater functions. Undo keeps the last 20 transitions in memory; it is not a backup and does not survive reopening.
- `src/state/AppState.tsx`: React subscription and visibility/unload hooks. Hash navigation supports browser Back; active work is independent of the selected screen.

The current payload is version 3, stored at the existing `workout-tracker/v2` key. Validated version-2 data and backups migrate without replacing IDs or training records. Unknown versions/corrupt content still block for recovery. New sessions snapshot muscle assignments; changing exercise defaults never silently rewrites history. See [V3 features, migration and review instructions](docs/v3-review.md). Version-1 storage remains untouched and unsupported, as in V2.

## Offline and updates

The build plugin in `scripts/pwa.ts` enumerates **actual built HTML/JS/CSS, manifest and PNG icons**, hashes file paths/content and the worker source, and generates `dist/sw.js` from `scripts/service-worker.js`. No fixed list of hashed assets to maintain. Precache rejects errors, redirects and wrong content types; a partial installation is removed without deleting the active build's cache.

Navigations use the network with a cached HTML fallback; known immutable assets use that build's cache. Unknown assets never receive HTML fallback or unbounded runtime caching. Activation only deletes `workout-tracker-app-*` and the exact legacy `workout-tracker-v1` cache. Other apps' caches are retained.

“Offline ready” requires an acknowledgement from the active worker matching the running build and confirming every precache entry exists. It is rechecked on foregrounding. The browser can still evict cached files. New builds wait for **Save & update**; the app flushes successfully before activation/reload. Another tab is never forcibly reloaded. The original worker has no update prompt, so its first complete successor claims control without reloading its page; its next navigation gets fresh HTML.

Rest uses a persisted end timestamp and catches up after backgrounding/reload. There are no background notifications or wake-lock promises.

## Deployment and iPhone

The PR Check workflow gates lint, types, tests, production build and browser tests. The deployment workflow runs the same checks before uploading `dist` and deploying GitHub Pages. Configure Settings → Pages → GitHub Actions; repository branch protection can require the Check job. Publishing requires an authorized merge to `main` or authorized manual workflow run. V3 has not been merged or deployed.

On iPhone, open the deployed URL in Safari → Share → Add to Home Screen. Open online once and wait for “Offline ready.” A 180px PNG Apple touch icon and 192/512px install icons are provided. Regenerate them with `python3 scripts/icons.py`.

[Verification and remaining device checks](docs/verification.md) · [Start screen](docs/screenshots/start.png) · [Workout](docs/screenshots/workout.png) · [History](docs/screenshots/history.png) · [Desktop](docs/screenshots/desktop.png)
