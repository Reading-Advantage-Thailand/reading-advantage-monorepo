# Baseline: Memory — Lazy Lesson Bundles

Track ID: `reading_mem_lazy_bundles_20260918`. Task 1.1. Date: 2026-12-13. Revised after spec review round 1 (noise floor, per-unit markers, marker-chunk numbers) and round 2 (labels, incomplete-input checks, no fallback measure).

## Conditions

- Code tree: the last commit that changed `apps/` or `packages/` is `3250a801f`. `apps/reading-advantage` has had no change since `73e8dfc68`. Build 1 ran with `HEAD` at `c2c72ba26`. Build 2 ran with `HEAD` at `2457c9044`. The diff `c2c72ba26..2457c9044` outside `measure/` is empty. So both builds use one code tree, and `3250a801f` is the code commit of record.
- The tree holds uncommitted files of other streams. None is under `apps/reading-advantage/`. The changed files under `packages/advantage-play-kit-3d` are not imported by this app.
- Next.js 16.5.1 (Turbopack). `apps/reading-advantage/package.json` build script: `cross-env NODE_OPTIONS=--max-old-space-size=8192 next build`.
- Bundle analyzer: no dependency is added. Task 1.4 runs `next analyze --output --snapshot baseline` (built into Next 16.5.1).
- A failed build keeps its task open. The track has no fallback measure, because a count from the source cannot prove gzip savings.
- Route table of `next build`: it lists each route with a type mark (`ƒ` dynamic, `○` static) and no size columns. The text `First Load JS` appears 0 times in the build log. This is the behavior of Next 16, not a failure of this build. So the numbers below come from the measure script.

## Command of record

Step 1 (build 1, 2026-12-13, start 16:36:38Z, end about 16:37:14Z, build exit 0, about 36 seconds including the heavy-run slot wait):

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-baseline && pnpm build'
```

The build log was written to a scratch file outside the repository. Output folder: `apps/reading-advantage/.next/bundle-baseline` (git-ignored, kept for the Task 1.3 reproduction check).

Plain form without the wrapper:

```bash
cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-baseline && pnpm build
```

Step 2 (measure; the script was in the track folder until Task 1.3 moved it):

```bash
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-baseline
```

Since Task 1.3 the script is `apps/reading-advantage/scripts/measure-route-js.mjs`. Builds 1 and 2 ran it from its old track-folder path. The output is the same.

## Initial client JS per route

Initial JS = `rootMainFiles` plus every `entryJSFiles` chunk of the route manifest (page, layouts, error boundaries). Bytes are exact file sizes; gzip uses level 9. Marker columns count chunks of the initial set that contain the marker string. Build 1 and build 2 give the same rows, except the 1-byte gzip differences in `## Noise floor`. The table shows build 1.

| Route (`app/[locale]/(student)/...`) | Chunks | Raw bytes | Gzip bytes | Konva | MuiRating | lodash | recharts |
|---|---|---|---|---|---|---|---|
| `student/lesson/[articleId]` (imports the four games) | 31 | 2,092,893 | 615,730 | 1 | 2 | 1 | 0 |
| `student/dashboard` | 29 | 1,470,854 | 446,409 | 0 | 0 | 0 | 1 |
| `student/reports` (same widget as the dashboard) | 29 | 1,470,854 | 446,409 | 0 | 0 | 0 | 1 |
| `student/read/[articleId]` | 31 | 1,369,157 | 422,002 | 0 | 2 | 0 | 0 |
| `student/read` | 24 | 1,113,308 | 343,436 | 0 | 1 | 0 | 0 |
| `student/stories` | 25 | 1,155,669 | 357,145 | 0 | 1 | 0 | 0 |
| `student/stories/[storyId]/[chapterNumber]` | 30 | 1,283,499 | 395,958 | 0 | 2 | 0 | 0 |
| `student/sentences` | 23 | 1,033,730 | 314,723 | 0 | 0 | 0 | 0 |
| `student/vocabulary` | 24 | 1,051,534 | 321,271 | 0 | 0 | 0 | 0 |

Route table lines of the build log for these routes (type mark only, no sizes): `ƒ /[locale]/student/dashboard`, `ƒ /[locale]/student/lesson/[articleId]`, `ƒ /[locale]/student/read`, `ƒ /[locale]/student/read/[articleId]`, `ƒ /[locale]/student/reports`, `ƒ /[locale]/student/sentences`, `ƒ /[locale]/student/stories`, `ƒ /[locale]/student/stories/[storyId]/[chapterNumber]`, `ƒ /[locale]/student/vocabulary`.

## Noise floor

Build 2 of the unchanged tree: label `bundle-baseline-2`, 2026-12-13, start 16:54:21Z, end 16:54:51Z, build exit 0, about 30 seconds.

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-baseline-2 && pnpm build'
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-baseline --diff .next/bundle-baseline-2
```

The `--diff` value is the second folder minus the first. A positive number means that the second folder is larger.

| Route | Raw bytes diff | Gzip bytes diff |
|---|---|---|
| `student/lesson/[articleId]` | 0 | 0 |
| `student/dashboard` | 0 | 0 |
| `student/reports` | 0 | 0 |
| `student/read/[articleId]` | 0 | 0 |
| `student/read` | 0 | 0 |
| `student/stories` | 0 | 0 |
| `student/stories/[storyId]/[chapterNumber]` | 0 | 0 |
| `student/sentences` | 0 | -1 |
| `student/vocabulary` | 0 | +1 |

- The whole build holds 214 chunks in `static/chunks`. All 214 have equal raw size in both builds. Total raw bytes: 8,414,070 in both. Three chunks have a different file name and a gzip size that differs by 1 or 2 bytes. Total gzip bytes: 2,547,428 and 2,547,426.
- The noise floor is 0 raw bytes and 1 gzip byte per route. The script gave the same output on two runs over one build folder.
- Targets T-3 and T-4 of `spec.md` use this floor.

## Per-unit markers (lesson route, build 1)

The script holds one marker string for each unit (`PHASE_MARKERS`, `GAME_MARKERS`). Command: `--lazy`. All 18 markers share one chunk in this build, so a marker proves that a unit left the initial set. It does not prove one chunk for each unit. Result for each of the 18 markers (`phase1` to `phase14`, `wizardZombie`, `runeMatch`, `dragonFlight`, `magicDefense`): initial chunks 1, whole-build chunks 1. After the change, each marker must show initial 0 and whole 1 or more (`--assert-lazy` exits 0). Before the change `--assert-lazy` exits 1, so the check can fail.

## Marker chunks (whole build, `static/chunks`)

Command: `--marker-chunks`. Raw and gzip bytes (level 9, the script method). Chunk file names change with each build, so the table uses marker names.

| Marker | Chunks | Raw / gzip bytes of each chunk, largest first |
|---|---|---|
| `Konva` | 1 | 593,943 / 146,158 (the same chunk also holds `react-konva` and `MuiRating`) |
| `recharts-wrapper` | 1 | 248,242 / 73,558 |
| `MuiRating` | 3 | 593,943 / 146,158; 77,373 / 27,181; 67,593 / 16,947 |
| `__lodash_hash_undefined__` | 4 | 48,323 / 16,687; 31,052 / 10,343; 27,669 / 9,035; 14,904 / 4,718 |

An earlier version of this table used another gzip method and gave smaller numbers (for example 145,417 and 73,368). The script numbers above replace them. Build 2 gives the same numbers.

## Bundle analyzer snapshot (Task 1.4)

No dependency is added. `next analyze` is built into Next.js 16.5.1 (Turbopack only). Help check: `pnpm exec next analyze --help` lists `--output` (write the analysis files, start no server) and `--snapshot <name>`.

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-baseline && pnpm exec next analyze --output --snapshot baseline'
```

- Result: exit 0, 2026-12-13, "Analyze completed in 20.4s". It does not build the application.
- Output folder: `apps/reading-advantage/.next/bundle-baseline/diagnostics/analyze` (git-ignored, about 180 MB). The snapshot is `.../diagnostics/analyze/history/snapshot-baseline`. The static report is `.../analyze/index.html`.
- The command wrote only under `diagnostics/`. The script still gives the nine baseline rows on `.next/bundle-baseline` (gzip 615730, 446409, 446409, 422002, 343436, 357145, 395958, 314723, 321271).
- `git status` shows no change in any `package.json`, in `pnpm-lock.yaml`, and in `next.config.ts`.

## Implementation start

`<start>` of AC-6: `32e09717451a2a5c4f1b7734402f845163cb1844` (`git rev-parse HEAD` on 2026-12-13, before any code change of this track). The first measure commit after it holds only `measure/` files.

## Notes

- The numbers of `student/sentences` and `student/vocabulary` show no lodash marker in the initial set, because `components/tabs.tsx` and `components/vocabulary/tabs-vocabulary.tsx` already load those tabs with `next/dynamic`. The lodash swap still removes the lodash module from their lazy chunk.
- A stale build from 2026-12-12 in `apps/reading-advantage/.next` gave a lesson route gzip of 612,943 and a dashboard gzip of 443,620 with the same script. Its source commit is unknown. It is not the baseline of record. It does not show the noise floor.
- The numbers prove initial JS of the route entry only. They do not prove runtime heap. The audit target is memory, and the heap effect needs a browser check, which is outside this track.

## Interim

### Phase 2 (Task 2.8, label `bundle-phase2`, `HEAD` `2b343712b`)

Gzip bytes diff (`--diff`, Phase 2 minus baseline). The full record is in `after.md`, section `## Phase 2`.

| Route | Gzip bytes diff |
|---|---|
| `student/lesson/[articleId]` | -295,453 (T-1 needs at most -80,000: met) |
| `student/dashboard` | -1,010 |
| `student/reports` | -1,010 |
| `student/read/[articleId]` | -1,987 |
| `student/read` | -1,010 |
| `student/stories` | -1,010 |
| `student/stories/[storyId]/[chapterNumber]` | -991 |
| `student/sentences` | -1,021 |
| `student/vocabulary` | -1,023 |

No route grew, so the growth limit of 1 gzip byte holds. `--assert-lazy` exits 0.

### Phase 3 (Task 3.6, label `bundle-phase3`, `HEAD` `3720af42c`)

Gzip bytes diff (`--diff`, Phase 3 minus baseline). The full record is in `after.md`, section `## Phase 3`.

| Route | Gzip bytes diff |
|---|---|
| `student/lesson/[articleId]` | -295,437 (T-1 needs at most -80,000: met) |
| `student/dashboard` | -110,604 (T-2 needs at most -60,000: met) |
| `student/reports` | -110,604 (T-2 needs at most -60,000: met) |
| `student/read/[articleId]` | -1,997 |
| `student/read` | -1,018 |
| `student/stories` | -1,018 |
| `student/stories/[storyId]/[chapterNumber]` | -1,001 |
| `student/sentences` | -1,007 |
| `student/vocabulary` | -1,007 |

No route grew against the baseline, so the growth limit of 1 gzip byte and T-3 hold. `--assert-lazy` exits 0. The `recharts-wrapper` count is 0 in the initial set of `dashboard` and `reports`.

## Facts changed (for the PM)

None.
