# Plan — Chibi intro player (light card)

Source: PM hand-off 2026-12-14 from advantage-pr card chibi_intro_scenes_20261211. Drive copy: https://drive.google.com/drive/folders/1HaAhFhI9hHrI0bGzlLEeyiuWkvtVQFQU. Ranked and funded by the PM (portfolio outcome chibi-intros, rank 3, 2026-12-14). Starts when the lazy lesson bundles track (archived 2026-12-14) closes; do not stop that track for it.

Look: Daniel approved the Chibi Quest intro look (Go, Task ZFpjUEFUbmlLYWJiVzZuUA, 2026-12-14): the Quest files are final. The Chibi Sprouts look Task RkhFT3ZfdXIxMkxGM1U0WA is still open: build the Sprouts player with the current files; a change that Daniel names replaces only the media files.

Scope and caps: skip button from frame 1, sound off by default with a toggle, prefers-reduced-motion shows the poster frame, intro at most 3 MB, loop at most 1 MB, lazy load. Lightest gates that the risk allows. Deploy is a PM decision at closeout: tell the PM when it is ready. Done when: both apps play their intro on the first launch and the loop on loading screens, checked in a browser, card closed with evidence.

Why: Chibi intro player: exciting loading scenes as intros to the Chibi Quest and Chibi Sprouts apps, like game cut scenes (Daniel, Task d3BrUnkteXFlei1iZE9CVQ, 2026-12-11).

Gates: Light card. No spec, no review, no phase gates.

## Phase 1

- [x] 1.1 Copy the four draft videos from /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/ (chibi-quest-intro-14s.mp4, chibi-quest-loading-loop-3s.mp4, chibi-sprouts-intro-14s.mp4, chibi-sprouts-loading-loop-3s.mp4; read README.md there) into the apps; re-encode for the web: 720p H.264 MP4 plus WebM; intro at most 3 MB, loop at most 1 MB; make a poster frame per video; a change that Daniel names in his look Tasks (QndmdkVnak1XRXZPaFFvYQ, RkhFT3ZfdXIxMkxGM1U0WA) replaces only these media files
  - Evidence: `0df98801a`, [media.md](media.md). Primary uses 7,467,857 bytes. Storytime uses 7,414,833 bytes. Each app meets the 8,000,000-byte limit.
  - Largest files in bytes: intro 2,829,049 of 3,000,000; loop 863,319 of 1,000,000; poster 119,919 of 120,000.
- [~] 1.2 apps/primary-advantage (Chibi Quest look): play the Chibi Quest intro on the first launch and the 3 s loop on later loading screens
- [ ] 1.3 apps/storytime (Chibi Sprouts): the same with the Chibi Sprouts intro and loop
  The standalone Dockerfile of apps/storytime copies no public/ folder: add the COPY the way apps/primary-advantage/Dockerfile does, and check that /chibi-intro/intro.mp4 is served from the built image path.
- [ ] 1.4 Player behavior in both apps: a skip button from the first frame; sound off by default with a sound toggle; prefers-reduced-motion shows the poster frame; lazy load; no block of the first paint
- [ ] 1.5 Tests: first-launch versus later-launch choice, skip, sound default, reduced-motion poster, size caps of the files
- [ ] 1.6 Measure: first paint is not blocked (before and after), file sizes within the caps
