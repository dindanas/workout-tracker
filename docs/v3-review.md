# V3 training insights

V3 extends the existing four-screen app. Workout and History offer a compact weekly summary with expandable muscle details, Monday–Sunday and rolling-seven-day periods, contributing exercises, optional targets and 12/26/52-week charts. No target is imposed by default. Completed sets in active workouts count; correction drafts do not count alongside their originals. Dates use the workout's local calendar day.

History's exercise filter and Routines → Exercise library expose chronological charts of the heaviest completed set and reps at that weight, plus all completed sets. Equal weights select the highest reps; heavier weight is not labelled an automatic improvement. Charts offer exact values through keyboard/touch buttons and text lists. Zero values use a zero-height fill; horizontal scrolling preserves narrow-phone readability.

The shared exercise list contains 79 curated movements. Existing IDs and routines are retained. Selection works as before; custom creation remains available and exact-name duplicates are discouraged. Muscle contribution defaults are editable from Routines. Counts are practical estimates: direct = 1 and indirect = 0.5, with multiple direct muscles permitted. Blank assignments are visibly unclassified; explicitly saving no contributions is distinct from unknown classification. Variants should have separate reusable exercise identities when their mechanics differ.

A compact active countdown sits above navigation on every screen. It uses the existing persisted end time, disappears on expiry/skip, and reserves extra bottom scrolling space. It adds no alerts or notifications.

## Preservation and migration

The data payload is version 3. The storage key intentionally remains `workout-tracker/v2`, preserving the existing atomic envelope, revision checks and cross-tab locking. The frozen `legacyV2.ts` validator validates the complete old payload before migration. Both v2 and v3 backup payloads are accepted. Unsupported versions and malformed records still open recovery rather than resetting data.

Migration keeps IDs, routines, sets, notes, timestamps, preferences, timer and correction draft. It adds mappings only for exact, case-insensitive curated names. Historical session names are used independently of the exercise's current name. Unknown names remain unclassified. Library seeding avoids normalized-name duplicates and ID collisions; it stops at the existing 2,000-exercise limit rather than rejecting a full user's library. Reading migration does not overwrite storage; the next successful normal save/export contains V3. Original v2 backups remain readable.

New routine sessions, repeated sessions and newly added exercises copy current defaults into session snapshots. Default edits do not touch existing active or finished sessions. The explicit Recalculate completed history confirmation updates completed sessions for that exercise ID only, is undoable, and refuses to run while a correction draft exists. It leaves active sessions unchanged.

Version-1 data was not a compatible backup format in V2 and remains unsupported. Do not roll an upgraded log back into the V2 app: export a V2 backup before eventual deployment and keep a V3 backup after upgrading. No production data was accessed during development.

## Review and run

Use the `feature/v3-training-insights` branch. With Node 22.22.2 (the repository's `.nvmrc`):

```sh
npm ci
npm run check
npx playwright install chromium
npm run test:browser
npm run dev
```

Open the local URL printed by Vite, under `/workout-tracker/`. For the production/offline build, run `npm run build` then `npm run preview`. Use a separate browser profile or localhost origin for review, not the live app's storage. Import a copy of a backup if desired; imports replace only that review origin's log.

Review weekly totals with a completed bench set, then finish/correct/delete it. Change a muscle default and confirm old totals stay stable until explicit recalculation. Check the progression point's kg and reps, the all-sets list, custom unknown classification and optional target removal. Scroll through an active workout with the timer running, reload after Saved locally, and skip/expire the timer.

## Release checks

Automated results and environment are recorded below when verification completes. Physical iPhone Safari and installed-PWA checks are still required: numeric keyboard with the floating timer, safe areas, large text, landscape, VoiceOver, background/reopen, offline installation and export/restore. Desktop Chromium viewport testing does not establish those device behaviours.

This branch is now combined with the active-workout controls and five-routine programme for the user-authorized release. The existing Deploy workflow runs checks and publishes GitHub Pages. Before that merge, export a production backup and verify the new build on the intended iPhone. On update, use Save & update and verify history, active work and assignments before continuing training.

## Verification — 11 November 2026

Verified on macOS arm64 with Node 24.22.2 and the locked dependencies (the project/CI still pins Node 22.22.2):

- Lint and formatting: passed.
- Type checking: passed.
- Unit tests: 68 passed, including V2 migration, correction drafts, full exercise-library capacity, backups, snapshot stability, weekly boundaries and aggregation.
- Production build: passed; about 91.1 KB gzipped JavaScript and 3.64 KB CSS. No chart dependency or external service was added. Two pre-existing Zod annotation warnings remain non-fatal.
- Production Chromium browser suite: all 10 passed, including all 8 original regression scenarios and 2 V3 scenarios.
- Narrow layouts: 320/360/390/430px without horizontal page overflow; new insights passed automated WCAG A/AA scans.
- Offline reopen, worker upgrades, persistent active work, local storage failures and cross-tab conflict checks: passed in the existing browser suite.

The browser harness now resolves macOS temporary-directory symlinks before building its legacy fixture. Test-generated screenshots have been refreshed. No physical iPhone testing or remote deployment was performed.
