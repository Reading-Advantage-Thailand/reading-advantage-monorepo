# Chibi intro browser check

Source: `5eb484a22`. Date: 2026-12-14.

Try A: Primary calls `assertLayoutRole` before the gate. Both Storytime family pages call `requireUser`, which redirects visitors without a session.

Try B: Playwright opened a local page in headless Chromium at 800 × 450. Esbuild bundled `ChibiIntroGate.tsx`, `ChibiIntro.tsx` and `intro.ts` from `packages/ui/src`. The page used the English labels from each app and `chibi-quest-intro-seen-v1` or `chibi-sprouts-intro-seen-v1`. The gate wrapped a Continue button and, for loading checks, `ChibiLoading`. A Node server served each app's `public/chibi-intro` files with JPEG, MP4 and WebM types and HTTP 206 byte ranges.

## Browser results after `0b63715e2`

Times start at navigation unless the row gives a duration. The first overlay frame had visible poster and Skip elements. The JPEG finished loading after the first animation callback. These measurements do not prove that the first frame contained decoded pixels.

| Check | Quest | Sprouts |
|---|---|---|
| First launch: Skip visible, no video | PASS 42.9 ms, 0 videos | PASS 34.8 ms, 0 videos |
| Poster load, idle callback, video mount | PASS 52.2, 60.4, 61.5 ms | PASS 37, 52, 53.2 ms |
| MP4 playback, paused=false, muted=true | PASS 0.173 to 0.972 of 14.016 s | PASS 0.168 to 0.985 of 14.016 s |
| Skip: overlay gone, key=1 | PASS 1113 ms, 1 write | PASS 1088 ms, 1 write |
| Seek to duration minus 0.3 s: overlay gone, key=1 | PASS 1 ended event, 1 write | PASS 1 ended event, 1 write |
| Reload with key=1 | PASS 0 dialogs in 500 ms | PASS 0 dialogs in 500 ms |
| Two sound clicks: muted / aria-pressed | PASS false/true, true/false | PASS false/true, true/false |
| Skip had focus. Escape closed the overlay. | PASS 55 ms, 1 write | PASS 50 ms, 1 write |
| Reduced motion: poster and Skip only | PASS 2504 ms duration, 0 videos | PASS 2503 ms duration, 0 videos |
| Loading poster before video | PASS 39.9 then 61 ms | PASS 36.5 then 62.3 ms |
| Muted loop, no controls, aria-hidden=true | PASS 3.008 to 0 s at 3160 ms | PASS 3.008 to 0 s at 3161 ms |
| Reduced motion loop | PASS 0 videos in 2700 ms | PASS 0 videos in 2700 ms |
| Abort MP4 and WebM, then click Continue | PASS closed at 71 ms, click registered | PASS closed at 72 ms, click registered |
| Size limits | PASS 6/6 | PASS 6/6 |

The browser counted storage writes and checked gate removal. The UI test counted one `onFinish` call directly. The failure check used `route.abort()` and verified the underlying button's click handler.

I opened all four screenshots under `/tmp/opencode/chibi-check/shots/`. `quest-poster.png` and `quest-playing.png` show the village. `sprouts-poster.png` and `sprouts-playing.png` show the garden path. Both reduced-motion posters show Skip. Both playback images also show Turn sound on.

## Paint method

Chromium 149.0.7827.55 used a fresh context for each sample. The baseline set the seen key before React mounted. The comparison started with empty storage. CDP applied 150 ms latency and 204800 bytes/s download for Slow 4G.

The Performance API supplied first paint, first contentful paint (FCP) and largest contentful paint (LCP). The harness sampled LCP 600 ms after load, or 1800 ms on Slow 4G. CDP supplied video payload bytes before first paint. The harness aligned CDP timestamps to the document request and `performance.timeOrigin`.

Before the fix, Chromium received 2767397 bytes before first paint in one Quest run and 2775295 bytes in all three Sprouts runs without throttling. The idle callback could run before paint. The player now waits for two animation callbacks before it schedules idle playback.

Each cell gives three samples in ms and the median in parentheses. All 24 runs transferred 0 video bytes before first paint. The largest median FCP increase was 8 ms against the 300 ms limit.

| App and network | Seen FCP and LCP | Intro FCP | Intro LCP | FCP change |
|---|---|---|---|---|
| Quest, unthrottled | 40/48/52 (48) | 52/44/48 (48) | 68/64/68 (68) | PASS 0 |
| Quest, Slow 4G | 1312/1324/1316 (1316) | 1312/1312/1320 (1312) | 2480/2464/2472 (2472) | PASS −4 |
| Sprouts, unthrottled | 44/52/40 (44) | 52/40/52 (52) | 52/60/52 (52) | PASS +8 |
| Sprouts, Slow 4G | 1320/1316/1312 (1316) | 1312/1312/1328 (1312) | 1688/1696/1696 (1696) | PASS −4 |

## Tests and sizes

All 91 original tests passed. The fix added one UI test. Each command ran in a separate heavy job.

| Command | Passed |
|---|---:|
| `pnpm --filter @reading-advantage/ui test ChibiIntro entries` | 69 before, 70 after |
| `pnpm --filter storytime test chibi phase3-messages` | 7 |
| `pnpm --filter primary-advantage test chibi-intro-gate layout-role-guards` | 15 |

`ls -l` confirmed all 12 sizes in [media.md](media.md). The Storytime media test checked both apps. Values are bytes.

| File | Quest | Sprouts | Limit |
|---|---:|---:|---:|
| intro.mp4 | 2767397 | 2775295 | 3000000 |
| intro.webm | 2779357 | 2829049 | 3000000 |
| loop.mp4 | 863319 | 863080 | 1000000 |
| loop.webm | 824570 | 845307 | 1000000 |
| intro-poster.jpg | 119919 | 26474 | 120000 |
| loop-poster.jpg | 113295 | 96480 | 120000 |

## Limits

The harness did not test the app shells, authentication, route transitions or production CSS. Container delivery of `/chibi-intro` needs the candidate from CI. This check excludes Safari and iOS autoplay rules. Thai labels use English placeholders. Daniel's Sprouts review (Task `RkhFT3ZfdXIxMkxGM1U0WA`) can change the media.
