# Plan — Chibi intro player (light card)

Source: PM hand-off 2026-12-14 from advantage-pr card chibi_intro_scenes_20261211. Drive copy: https://drive.google.com/drive/folders/1HaAhFhI9hHrI0bGzlLEeyiuWkvtVQFQU. Ranked and funded by the PM (portfolio outcome chibi-intros, rank 3, 2026-12-14). Starts when the lazy lesson bundles track (archived 2026-12-14) closes; do not stop that track for it.

Look: Daniel approved the Chibi Quest intro look (Go, Task ZFpjUEFUbmlLYWJiVzZuUA, 2026-12-14): the Quest files are final. The Chibi Sprouts look Task RkhFT3ZfdXIxMkxGM1U0WA is still open: build the Sprouts player with the current files; a change that Daniel names replaces only the media files.

Scope and caps: skip button from frame 1, sound off by default with a toggle, prefers-reduced-motion shows the poster frame, intro at most 3 MB, loop at most 1 MB, lazy load. Lightest gates that the risk allows. Deploy is a PM decision at closeout: tell the PM when it is ready. Done when: both apps play their intro on the first launch and the loop on loading screens, checked in a browser, card closed with evidence.

Why: Chibi intro player: exciting loading scenes as intros to the Chibi Quest and Chibi Sprouts apps, like game cut scenes (Daniel, Task d3BrUnkteXFlei1iZE9CVQ, 2026-12-11).

Gates: Light card. No spec, no review, no phase gates.

## Phase 1

- [x] 1.1 Copy the four draft videos from /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/ (chibi-quest-intro-14s.mp4, chibi-quest-loading-loop-3s.mp4, chibi-sprouts-intro-14s.mp4, chibi-sprouts-loading-loop-3s.mp4; read README.md there) into the apps; re-encode for the web: 720p H.264 MP4 plus WebM; intro at most 3 MB, loop at most 1 MB; make a poster frame per video; a change that Daniel names in his look Tasks (QndmdkVnak1XRXZPaFFvYQ, RkhFT3ZfdXIxMkxGM1U0WA) replaces only these media files — 0df98801a
  - Evidence: `0df98801a`, [media.md](media.md). Primary uses 7,467,857 bytes. Storytime uses 7,414,833 bytes. Each app meets the 8,000,000-byte limit.
  - Largest files in bytes: intro 2,829,049 of 3,000,000; loop 863,319 of 1,000,000; poster 119,919 of 120,000.
- [x] 1.2 apps/primary-advantage (Chibi Quest look): play the Chibi Quest intro on the first launch and the 3 s loop on later loading screens — 4da1986ee
  - Evidence: `868e3ce18` replaces the white Sprouts poster. Storytime now uses 7,435,685 bytes. See [media.md](media.md).
  - Evidence: `868e3ce18` fixes the Sprouts poster. `4da1986ee` adds the shared player and the student gate. `e08c6416d` records Task 1.2. The gate checks storage after hydration. The page can appear briefly before the overlay.
  - The player shows Skip immediately. It delays muted video until idle. Reduced motion shows the poster for 2.5 s. Playback errors or 6 s without progress end the intro.
  - All 13 existing student fallbacks use the loop after the intro. Staff previews retain the skeletons. No new route boundary applies.
  - The UI build and 96 UI tests passed. The gate and layout tests passed (15). ESLint reported no errors. Both type checks passed. UI used `tsc --noEmit --rootDir .` to include `tsup.config.ts`.
  - The full Primary build includes 3D asset synchronization. We skipped this heavy build. The non-English locales use English placeholders for `ChibiIntro`. Daniel supplies Thai.
- [x] 1.3 apps/storytime (Chibi Sprouts): the same with the Chibi Sprouts intro and loop — 52b57da4a
  - Evidence: `52b57da4a`. Both apps use the shared gate in `packages/ui`. Storytime mounts it in `app/[locale]/st/layout.tsx` for family pages only.
  - Storytime had no route fallback. `st/loading.tsx` adds a Suspense boundary. After the intro, navigation can show the loop while the server prepares the page.
  - The lockfile adds three lines for the UI workspace link only. Docker copies UI and utils before pruning. The runner copies `public` to `/app/apps/storytime/public`.
  - The frozen lockfile check and UI build passed. Targeted tests passed (69 UI, 7 Storytime, 15 Primary). The Storytime tests check both apps' media caps.
  - ESLint and all three type checks passed. Build policy: no local Next build (PM rule 11-10); the CI build of both apps is the check.
  - `th.json` uses English placeholders for `ChibiIntro.label`, `ChibiIntro.skip`, `ChibiIntro.soundOn`, `ChibiIntro.soundOff` and `ChibiIntro.loading`. Daniel supplies Thai.
- [x] 1.4 Verify the player behavior in both apps in a browser (the shared component holds it: built in Task 1.2) — 875396701
  - Evidence: `875396701`, [browser-check.md](browser-check.md). Chromium played both 14.016 s intros and both 3.008 s loops in the shared harness. Both apps require sessions.
- [x] 1.5 Tests: first-launch versus later-launch choice, skip, sound default, reduced-motion poster, size caps of the files — 875396701
  - Evidence: `875396701`. All 91 original tests passed. After `0b63715e2`, UI passed 70 tests, including the new regression test. Storytime passed 7 and Primary passed 15.
- [x] 1.6 Measure: first paint is not blocked (before and after), file sizes within the caps — 875396701
  - Evidence: [browser-check.md](browser-check.md). Median FCP increased by at most 8 ms. All 24 runs transferred 0 video bytes before first paint. All 12 files met the size caps.
- [x] 1.7 Push the card to origin/master after PM approval (2026-12-14 16:40). CI run 49257951153 passed after the selector fix. — a910129db
  - CI run 49255790429 failed because the selector test omitted Storytime. Storytime now depends on UI and copies UI and utils in its Dockerfile. Commits ed58a3c4b and f04412af9 record and fix the failure.
  - www-reading-advantage live check after the approved rebuild: CD run 49255790447 succeeded; revision www-reading-advantage-00287-jtz serves 100%; https://www.reading-advantage.com/en and /en/about answer 200 with 0 console errors, 0 page errors, 0 failed requests; the rollback tag www-rollback (00274-pp5) is intact; no rollback
  - CD run 49255790394 built two candidates for the PM to promote: storytime-app-00061-lep (Storytime) and primary-advantage-app-00176-sit (Primary Advantage). Both receive 0% traffic.
  - Thai labels: ChibiIntro.label, skip, soundOn, soundOff, loading stay English placeholders until the owner checks the Thai drafts (a Google Task is opened by the orchestrator).
  - The CI timeout fix is already on origin/master (38a08194d).
  - What the push does to www-reading-advantage: a rebuild and redeploy of www from unchanged www code with the updated shared UI package.
  - After approval: push master (the main checkout is merged with origin/master at 174a9ee66), watch CI, close the card; the deploy of primary-advantage and storytime candidates is built without traffic and promoted by the PM.
  - Thai strings are English placeholders (keys ChibiIntro.label, skip, soundOn, soundOff, loading): the owner supplies Thai.
  - The Sprouts look Task is open: a change replaces only the media files.
  - Browser check limits: see browser-check.md (no authenticated app shell, no container serving, no real Safari or iOS).
- [x] 1.8 Thai labels: the owner checks the 7 Thai drafts (doc https://docs.google.com/document/d/1aH7dTGut4KxzuIy-F7mPwZpHqUXLZrnKeqYufo2wYcU/edit); until then the apps keep the English text — 3204292d7
  - Thai labels approved by Daniel, 2026-12-16. `3204292d7` replaces the English placeholders in `apps/primary-advantage/messages/th.json` and `apps/storytime/messages/th.json`.
  - Gates: storytime i18n tests exit 0 (17 files, 215 tests). primary-advantage i18n tests exit 0 (27 files, 236 tests). storytime build exit 0. primary-advantage build refused by heavy-run deny list (exit 65, PM rule 11-10).

Facts changed (for the PM): the Chibi Quest and Chibi Sprouts apps now carry an intro video on the first launch and a loop on loading screens (candidates primary-advantage-app-00176-sit and storytime-app-00061-lep built, 0% traffic, for the PM to promote); the Thai labels are English placeholders until the owner checks them (Google Task aE5DUEpYSkFtM3BBNEhWSQ)
