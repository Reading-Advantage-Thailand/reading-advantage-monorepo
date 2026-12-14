# Plan — Chibi intro player (light card)

Source: PM hand-off 2026-12-14 from advantage-pr card chibi_intro_scenes_20261211. Drive copy: https://drive.google.com/drive/folders/1HaAhFhI9hHrI0bGzlLEeyiuWkvtVQFQU. Planned: the PM ranks it in measure/portfolio.json; do not start before that.

Why: Chibi intro player: exciting loading scenes as intros to the Chibi Quest and Chibi Sprouts apps, like game cut scenes (Daniel, Task d3BrUnkteXFlei1iZE9CVQ, 2026-12-11).

Gates: Light card. No spec, no review, no phase gates.

## Phase 1

- [ ] 1.1 Copy the four draft videos from /home/daniebo/Desktop/advantage-pr/assets/video-assets/chibi-intros/2026-12-14/ (chibi-quest-intro-14s.mp4, chibi-quest-loading-loop-3s.mp4, chibi-sprouts-intro-14s.mp4, chibi-sprouts-loading-loop-3s.mp4; read README.md there) into the apps; re-encode for the web: 720p H.264 MP4 plus WebM; intro at most 3 MB, loop at most 1 MB; make a poster frame per video; a change that Daniel names in his look Tasks (QndmdkVnak1XRXZPaFFvYQ, RkhFT3ZfdXIxMkxGM1U0WA) replaces only these media files
- [ ] 1.2 apps/primary-advantage (Chibi Quest look): play the Chibi Quest intro on the first launch and the 3 s loop on later loading screens
- [ ] 1.3 apps/storytime (Chibi Sprouts): the same with the Chibi Sprouts intro and loop
- [ ] 1.4 Player behavior in both apps: a skip button from the first frame; sound off by default with a sound toggle; prefers-reduced-motion shows the poster frame; lazy load; no block of the first paint
- [ ] 1.5 Tests: first-launch versus later-launch choice, skip, sound default, reduced-motion poster, size caps of the files
- [ ] 1.6 Measure: first paint is not blocked (before and after), file sizes within the caps
