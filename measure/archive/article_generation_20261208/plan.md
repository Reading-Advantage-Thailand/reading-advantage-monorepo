# Plan — Article generation

PM outcome: reading-live-ai, rank 1.

Why: Two faults live in production before release 5 stop article generation.

1. The level gate in `apps/reading-advantage/server/controllers/generator-controller.ts` (`cefrLevelGap`, about line 54, used at about lines 820-823) looks up sublevels such as `B1-` and `A2-` in a ladder of six plain levels. The gap is `Infinity`. The article is rejected with 400 `OFF_LEVEL_CONTENT`. Three of four tries failed: `A2` -> `A2-`, `B1` -> `B1-`.
2. The audio step fails with `failed to generate audio: Error: ffprobe not found (ENOENT)`. The runtime image has no `ffprobe`.

Rules: The PM runs every cloud step. Tests use fakes. Light gates: one Red, one Green, one Review A. Each role uses its own ra-quota pick route with independent families.

Gates: Light gates. One Red stage. One Green stage. One Review A pass.

## Phase 1

- [x] 1.1 Inspect `cefrLevelGap` and its callers. List the ladder, every place that builds a CEFR sublevel string, and what the gate compares (file:line). `e27cd45`
  - `generator-controller.ts:54-61`: ladder A1-C2, `indexOf(x.toUpperCase())`. Sublevels `B1-`/`A2+` miss the ladder. Gap is `Infinity`.
  - Only caller: custom-generate route, lines 822-835. Requested level is an unvalidated string cast (`generator-controller.ts:752-782`). The article generator accepts only the six plain uppercase levels (`article-generator.ts:83-89`) before the gate runs. Actual from `calculateLevel` (line 809). `offLevel` if gap > 1. Response 400 `OFF_LEVEL_CONTENT`. `queue()` (line 318) does not call the gate.
- [x] 1.2 Inspect the audio step. Find the `ffprobe` call (grep `ffprobe` in `apps/reading-advantage` and `packages`). List what it computes. List whether the duration can come from another source (the TTS response, the audio buffer, the mp3 header parsed in code, or `ffmpeg-static` / `ffprobe-static` packages). List how the Dockerfile builds the runtime image (`apps/reading-advantage/Dockerfile`): does it install `ffmpeg`. `e27cd45`
  - `audio-generator.ts:17` imports both helpers. `ffmpeg-process.ts:73-113` spawns ffprobe and ffmpeg. The audio step needs both tools.
  - `apps/reading-advantage/Dockerfile:36` runner is `node:22-alpine`. It installs neither tool. Old image `60bc7c2dd` installed ffmpeg. Alpine image `f11e6f7ce` (2026-11-26) dropped it.
- [x] 1.3 Check the daily generation queue (`generateQueue`). Does it use the same level gate and the same audio step? Since when does each fail (git log -S on `ffprobe`, on the sublevel strings, and the Dockerfile history; the Cloud Run logs are the PM's step: the PM reads the first ERROR with `ffprobe` and the first 400 `OFF_LEVEL_CONTENT` per day for the queue route). `e27cd45`
  - `generateQueue` (lines 280-314) calls `queue()` (line 318). It uses the same audio step. It does not use the level gate. It fails on audio in the same way.
  - Git gives the Dockerfile change date (2026-11-26). Git does not give the first production failure date. The PM reads the first ffprobe log line per route from the Cloud Run logs.
- [x] 1.4 Decision: PM-approved options for audio are (a) add `ffmpeg` (which includes `ffprobe`) to the runtime image in the Dockerfile, or (b) remove the `ffprobe` call if the duration comes from another source. Record the choice with the reason (prefer b if a code-only source is exact; else a). `e27cd45`
  - Decision: option (a). Add `RUN apk add --no-cache ffmpeg` to the runner stage. Alpine ffmpeg ships ffprobe. Option (b) fails. `concatMp3Files` needs ffmpeg too.
- [x] 1.5 Red then Green (light gates): the level gate compares the raw readability base level (`rawCefrBaseLevel`), and it still strips the sublevel sign (`B1-` and `B1+` and `A2-` and `A2+` behave like `B1` and `A2` in the gap), tests with fakes; audio fix per 1.4 with a test (a Dockerfile guard test like `scripts/ci/__tests__/docker-prune-frozen-install.test.mjs` for option a). `66d0a00`
  - Red round 1 (e27cd45): see the Red log for the test result. Log: `measure/runs/article_generation_20261208/mid-red-f31195f.log`.
  - Green e2011658b: the targeted Red command now exits 0. The jest pair (`content-quality-gate` and `sensitive-auth-boundaries`) exits 0. The vitest pair (`reading-runtime-ffmpeg` and `docker-prune-frozen-install`) exits 0. `pnpm exec tsc --noEmit` exits 0.
  - Green log: `measure/runs/article_generation_20261208/jr-green-2491bbc.log`.
  - Red round 2 (029b5bd): `apps/reading-advantage/__tests__/ai/content-quality-gate.test.ts` exits 1 on far-off raw levels through the real calculator. `scripts/ci/__tests__/reading-runtime-ffmpeg.test.mjs` exits 0. Log: `measure/runs/article_generation_20261208/mid-red-a16ad24.log`.
  - Green round 2 (66d0a00): the targeted Red command exits 0. The jest pair and the vitest ffmpeg test exit 0. `pnpm exec tsc --noEmit` exits 0. Log: `measure/runs/article_generation_20261208/jr-green-144a894.log`.
- [x] 1.6 One Review A pass, PR, merge. `600be49`
  Review A round 1 FAIL at a16ad24ab (F1 gate could never reject, F2 guard false positives); fixed by Red round 2 and Green round 2; Review A round 2 PASS at 8280867ee (evidence: measure/runs/article_generation_20261208/review-a-8280867.json); PR #20 https://github.com/Reading-Advantage-Thailand/reading-advantage-monorepo/pull/20 merged as 600be49d2 (PR checks: a first run failed on one mastery-runtime-compat timing test of an untouched package, the second run passed); calibration note from Review A round 2: 9 of 12 labelled examples fall inside the tolerance; advanced fiction (C1, C2) and one B1 nonfiction fall outside; the PM decides the threshold after the release 6 calibration check.
- [x] 1.7 Make `measure/tracks/reading_phase_1_20261127/release-6-commands.md` from `release-5-commands.md`: the tag-URL proof is one article generated end to end (HTTP 200, the article id, the image object, the audio object), then the traffic move. `fbae543`
- [x] 1.8 PM runs release 6 from the sheet. `5eee6c7`
  - Release 6 passed on the tag URL. End-to-end article returned 200 in 125 s with an image (PNG 1024x1024, public GET 200) and audio (tts object, `audio/mpeg`, MPEG layer III). Log counts on the revision: `ffprobe` 0, `ENOENT` 0, `OFF_LEVEL_CONTENT` 0, `Failed to generate image` 0.
  - Traffic is on `reading-advantage-web-00824-jux` at 19:07:40Z. Calibration: A2 fiction 200, C1 fiction 200, B1 nonfiction 400 `OFF_LEVEL_CONTENT` with actual A1 (a real two-level gap; the PM keeps the tolerance at one level).
  - Evidence: `measure/tracks/reading_phase_1_20261127/release-6-commands.md` Run record.
