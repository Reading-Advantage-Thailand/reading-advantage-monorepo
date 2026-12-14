# After: Memory — Lazy Lesson Bundles

Track ID: `reading_mem_lazy_bundles_20260918`. This file grows by phase. Task 4.2 adds the final section.

## Phase 2 (Task 2.8)

Date: 2026-12-14 (build start 2026-12-13 19:32:25Z, end 19:32:58Z, build exit 0, about 33 seconds). Label: `bundle-phase2`.

Code tree: `HEAD` `2b343712b`. The last code commit is `23c6a20a6` (lazy phase 10 games). The lazy phases and the bar come from `7dc0848` and `c6bb0f3`. Only `measure/` files changed since `23c6a20a6`. The dirty files of other streams are not under `apps/reading-advantage/`.

### Command of record

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-phase2 && pnpm build'
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-phase2
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-phase2 --assert-lazy
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-baseline --diff .next/bundle-phase2
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-phase2 --marker-chunks
```

The `--diff` value is the second folder minus the first. A negative number means that the Phase 2 build is smaller.

### Initial client JS per route

| Route (`app/[locale]/(student)/...`) | Chunks | Raw bytes | Gzip bytes | Konva | MuiRating | lodash | recharts |
|---|---|---|---|---|---|---|---|
| `student/lesson/[articleId]` | 25 | 1,054,984 | 320,277 | 0 | 0 | 0 | 0 |
| `student/dashboard` | 29 | 1,469,765 | 445,399 | 0 | 0 | 0 | 1 |
| `student/reports` | 29 | 1,469,765 | 445,399 | 0 | 0 | 0 | 1 |
| `student/read/[articleId]` | 30 | 1,367,943 | 420,015 | 0 | 2 | 0 | 0 |
| `student/read` | 24 | 1,112,219 | 342,426 | 0 | 1 | 0 | 0 |
| `student/stories` | 25 | 1,154,580 | 356,135 | 0 | 1 | 0 | 0 |
| `student/stories/[storyId]/[chapterNumber]` | 30 | 1,282,422 | 394,967 | 0 | 2 | 0 | 0 |
| `student/sentences` | 23 | 1,032,608 | 313,702 | 0 | 0 | 0 | 0 |
| `student/vocabulary` | 24 | 1,050,458 | 320,248 | 0 | 0 | 0 | 0 |

### Delta against `baseline.md` (gzip bytes)

| Route | Baseline gzip | Phase 2 gzip | Difference (Phase 2 minus baseline) | Raw difference |
|---|---|---|---|---|
| `student/lesson/[articleId]` | 615,730 | 320,277 | -295,453 (-48.0%) | -1,037,909 |
| `student/dashboard` | 446,409 | 445,399 | -1,010 | -1,089 |
| `student/reports` | 446,409 | 445,399 | -1,010 | -1,089 |
| `student/read/[articleId]` | 422,002 | 420,015 | -1,987 | -1,214 |
| `student/read` | 343,436 | 342,426 | -1,010 | -1,089 |
| `student/stories` | 357,145 | 356,135 | -1,010 | -1,089 |
| `student/stories/[storyId]/[chapterNumber]` | 395,958 | 394,967 | -991 | -1,077 |
| `student/sentences` | 314,723 | 313,702 | -1,021 | -1,122 |
| `student/vocabulary` | 321,271 | 320,248 | -1,023 | -1,076 |

The six non-lesson routes and the two dashboard routes each shrank by about 1 KB. The cause is not checked at chunk level. It is a side effect of the shared chunks, and it is below any target.

### Markers (`--assert-lazy`, exit 0)

All 18 markers show lesson initial chunks 0 and whole-build chunks 1: `phase1` to `phase14`, `wizardZombie`, `runeMatch`, `dragonFlight`, and `magicDefense`. The baseline had initial 1 and whole 1 for each.

### Verdict

| Target | Rule | Measured | Verdict |
|---|---|---|---|
| T-1, `Konva` count in the lesson initial set | 0 | 0 (baseline 1) | PASS |
| T-1, `__lodash_hash_undefined__` count in the lesson initial set | 0 | 0 (baseline 1) | PASS |
| T-1, 14 phase markers and 4 game markers | initial 0, whole 1 or more; `--assert-lazy` exits 0 | initial 0, whole 1 for all 18; exit 0 | PASS |
| T-1, lesson gzip fall | at least 80,000 bytes | 295,453 bytes | PASS |
| Growth limit, `dashboard` and `reports` (T-2 not due) | at most +1 gzip byte | -1,010 each | PASS |
| T-3 and growth limit, `read`, `read/[articleId]`, `stories`, `stories/[storyId]/[chapterNumber]`, `sentences`, `vocabulary` | at most +1 gzip byte each | -1,010, -1,987, -1,010, -991, -1,021, -1,023 | PASS |

T-2 is not due at Phase 2. The dashboard and reports still hold `recharts-wrapper` in 1 initial chunk (baseline 1), as expected before Phase 3.

### Informational chunk counts (whole build, `--marker-chunks`)

| Marker | Chunks | Raw / gzip bytes of each chunk | Baseline |
|---|---|---|---|
| `Konva` | 1 | 309,097 / 93,946 | 1 chunk, 593,943 / 146,158 |
| `recharts-wrapper` | 1 | 248,242 / 73,558 | 1 chunk, 248,242 / 73,558 |
| `MuiRating` | 3 | 77,373 / 27,181; 67,593 / 16,946; 22,109 / 7,518 | 3 chunks, 593,943 / 146,158; 77,373 / 27,181; 67,593 / 16,947 |
| `__lodash_hash_undefined__` | 4 | 38,672 / 12,973; 33,591 / 10,673; 27,669 / 9,035; 14,904 / 4,718 | 4 chunks |

The `Konva` chunk (the game chunk) is now a lazy chunk. It no longer holds `MuiRating`.

## Phase 3 (Task 3.6)

Date: 2026-12-14 (build start 2026-12-13 20:14:18Z, end 20:14:47Z, build exit 0, about 29 seconds). Label: `bundle-phase3`.

Code tree: `HEAD` `3720af42c`. The last code commit is `0e5eb60ee` (MUI Rating subpath imports and native arrays). The lazy chart comes from `98249b9`. Only `measure/` files changed since `0e5eb60ee`. `git status --short apps/reading-advantage` printed nothing before and after the build (`next-env.d.ts` is ignored by git).

### Command of record

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-phase3 && pnpm build'
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-phase3
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-phase3 --assert-lazy
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-baseline --diff .next/bundle-phase3
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-phase2 --diff .next/bundle-phase3
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-phase3 --marker-chunks
```

The `--diff` value is the second folder minus the first. A negative number means that the Phase 3 build is smaller. The spec measures T-2, T-3, and the growth limit against the baseline (`--diff` with `bundle-baseline` first). The diff against `bundle-phase2` is information only.

### Initial client JS per route

| Route (`app/[locale]/(student)/...`) | Chunks | Raw bytes | Gzip bytes | Konva | MuiRating | lodash | recharts |
|---|---|---|---|---|---|---|---|
| `student/lesson/[articleId]` | 25 | 1,054,979 | 320,293 | 0 | 0 | 0 | 0 |
| `student/dashboard` | 26 | 1,107,611 | 335,805 | 0 | 0 | 0 | 0 |
| `student/reports` | 26 | 1,107,611 | 335,805 | 0 | 0 | 0 | 0 |
| `student/read/[articleId]` | 30 | 1,367,889 | 420,005 | 0 | 2 | 0 | 0 |
| `student/read` | 24 | 1,112,165 | 342,418 | 0 | 1 | 0 | 0 |
| `student/stories` | 25 | 1,154,526 | 356,127 | 0 | 1 | 0 | 0 |
| `student/stories/[storyId]/[chapterNumber]` | 30 | 1,282,368 | 394,957 | 0 | 2 | 0 | 0 |
| `student/sentences` | 23 | 1,032,603 | 313,716 | 0 | 0 | 0 | 0 |
| `student/vocabulary` | 24 | 1,050,453 | 320,264 | 0 | 0 | 0 | 0 |

### Delta (gzip bytes)

| Route | Baseline gzip | Phase 2 gzip | Phase 3 gzip | Difference (Phase 3 minus baseline) | Phase 3 minus Phase 2 | Raw difference against baseline |
|---|---|---|---|---|---|---|
| `student/lesson/[articleId]` | 615,730 | 320,277 | 320,293 | -295,437 (-48.0%) | +16 | -1,037,914 |
| `student/dashboard` | 446,409 | 445,399 | 335,805 | -110,604 (-24.8%) | -109,594 | -363,243 |
| `student/reports` | 446,409 | 445,399 | 335,805 | -110,604 (-24.8%) | -109,594 | -363,243 |
| `student/read/[articleId]` | 422,002 | 420,015 | 420,005 | -1,997 | -10 | -1,268 |
| `student/read` | 343,436 | 342,426 | 342,418 | -1,018 | -8 | -1,143 |
| `student/stories` | 357,145 | 356,135 | 356,127 | -1,018 | -8 | -1,143 |
| `student/stories/[storyId]/[chapterNumber]` | 395,958 | 394,967 | 394,957 | -1,001 | -10 | -1,131 |
| `student/sentences` | 314,723 | 313,702 | 313,716 | -1,007 | +14 | -1,127 |
| `student/vocabulary` | 321,271 | 320,248 | 320,264 | -1,007 | +16 | -1,081 |

### Markers (`--assert-lazy`, exit 0)

All 18 markers show lesson initial chunks 0 and whole-build chunks 1: `phase1` to `phase14`, `wizardZombie`, `runeMatch`, `dragonFlight`, and `magicDefense`. The dashboard and reports initial sets hold `recharts-wrapper` in 0 chunks (Phase 2: 1; baseline: 1). The whole build still holds `recharts-wrapper` in 1 chunk (248,242 raw / 73,558 gzip bytes), now a lazy chunk.

### Verdict

| Target | Rule | Measured | Verdict |
|---|---|---|---|
| T-1 again, `Konva` count in the lesson initial set | 0 | 0 | PASS |
| T-1 again, `__lodash_hash_undefined__` count in the lesson initial set | 0 | 0 | PASS |
| T-1 again, 14 phase markers and 4 game markers | initial 0, whole 1 or more; `--assert-lazy` exits 0 | initial 0, whole 1 for all 18; exit 0 | PASS |
| T-1 again, lesson gzip fall | at least 80,000 bytes | 295,437 bytes | PASS |
| T-2, `recharts-wrapper` count in the initial set of `dashboard` and `reports` | 0 (baseline 1) | 0 and 0 | PASS |
| T-2, gzip fall of `dashboard` and `reports` | at least 60,000 bytes each | 110,604 and 110,604 bytes | PASS |
| T-3, `read`, `read/[articleId]`, `stories`, `stories/[storyId]/[chapterNumber]`, `sentences`, `vocabulary` | at most +1 gzip byte each against the baseline | -1,018, -1,997, -1,018, -1,001, -1,007, -1,007 | PASS |
| Growth limit, all nine routes against the baseline | at most +1 gzip byte | -295,437 to -1,001; none grew | PASS |

### Observation (no target fails)

- The spec measures the growth limit against the baseline. All nine routes are smaller than the baseline, so the limit holds.
- Against the Phase 2 build, three routes are larger by more than 1 gzip byte: `lesson` +16, `sentences` +14, and `vocabulary` +16 (raw bytes -5 each). The other six routes are smaller by 8 to 109,594 bytes. The spec sets no limit against Phase 2. The cause was not checked at chunk level. The Phase 3 source change (native arrays and MUI subpath imports) changes shared chunk text by a few raw bytes, and the gzip size of those chunks can move up or down. This note is for the Phase 4 review and for the T-4 second diff.

### Informational chunk counts (whole build, `--marker-chunks`)

| Marker | Chunks | Raw / gzip bytes of each chunk | Phase 2 | Baseline |
|---|---|---|---|---|
| `Konva` | 1 | 309,097 / 93,946 | 1 chunk, same sizes | 1 chunk, 593,943 / 146,158 |
| `recharts-wrapper` | 1 | 248,242 / 73,558 | 1 chunk, same sizes | 1 chunk, same sizes |
| `MuiRating` | 3 | 77,324 / 27,156; 67,593 / 16,945; 22,109 / 7,520 | 3 chunks | 3 chunks |
| `__lodash_hash_undefined__` | 1 | 253,779 / 84,313 | 4 chunks (38,672 / 12,973; 33,591 / 10,673; 27,669 / 9,035; 14,904 / 4,718) | 4 chunks |

- The lodash marker count in the whole build fell from 4 chunks to 1 chunk. The one chunk is larger (253,779 raw bytes) than any chunk of Phase 2. It is in no initial set of the nine routes (lodash column 0 on every route). The chunk was not opened to name its content. The count is informational and has no pass or fail rule.
- The `MuiRating` chunk list has the same 3 chunks as Phase 2. The first chunk changed by -49 raw and -25 gzip bytes.

### Facts changed (for the PM)

None.

## Phase 4 (final, Task 4.2)

Date: 2026-12-14. Code tree: `HEAD` `8707fe67665a744df0a9b964308c1b646c3040fc` (`8707fe676`). The product code under `apps/reading-advantage/components/` did not change since `6c603aad2` (`git log --oneline 6c603aad2..HEAD -- apps/reading-advantage/components` printed nothing). Build 1 (`bundle-after`) exited 0 and compiled successfully in 26.5s. Build 2 (`bundle-after-2`) exited 0 and compiled successfully in 28.1s. `git status --short measure` printed nothing before and after the builds. The dirty files of other streams stay outside `apps/reading-advantage/` and are not staged.

### Command of record

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-after && pnpm build'
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-after
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-after --assert-lazy
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-baseline --diff .next/bundle-after
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-after --marker-chunks
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-after-2 && pnpm build'
cd apps/reading-advantage && node scripts/measure-route-js.mjs .next/bundle-after --diff .next/bundle-after-2
```

The `--diff` value is the second folder minus the first. A negative number means that the final build is smaller than the baseline.

### Commits

`git log --oneline 89d4cb4d5..HEAD -- apps/reading-advantage`:

```
de6e5463b test(lazy): add Red tests for lazy phase modules
6964a97ec test(lazy): failing lesson bar tests
4050f0c91 test(lazy): fix Task 2.2 and prove mutations
7dc0848c2 feat(lazy): add phase skeleton and lazy module
c6bb0f3b2 feat(lazy): lazy phases and load boundary in the bar
350c17878 test(lazy): add phase 10 Red tests
23c6a20a6 feat(lazy): lazy phase 10 games with a loading panel
c624011cf test(lazy): add failing tests for lazy XP chart
98249b953 feat(lazy): load the xp velocity chart lazily
aaed7b899 test(lazy): add failing import hygiene tests
0e5eb60ee feat(lazy): use mui path imports and native arrays
f647656c8 feat(lazy): add the lazy bundles runtime check
3a1a13995 test(lazy): add Red tests for review findings
c79975423 test(lazy): add phase 10 test and relocate type test
6184f8828 fix(lazy): fix the review findings of the lazy bundles
22598f8b7 test(lazy): add repeat review Red tests
90254412d test(lazy): add remaining Red tests for repeat review
cfb3ba705 test(lazy): guard Start prefetch order
10a17768d test(lazy): close repeat-review mutation gaps
40e11bccb test(lazy): close mutation gaps, batch A
cf75b97c6 test(lazy): tighten Skip capture type
3792f00c2 fix(lazy): harden runtime check and Skip catch
ebca1c113 test(lazy): add Red tests for round 3 findings
2cab85a24 test(lazy): correct the round 3 Red tests
c5926a7fd test(lazy): close the round 3 mutation gaps
e3aea8029 fix(lazy): require a disposable db in runtime check
749e6dbec test(lazy): add A4-1 parser differential tests
fd2d7fb4b fix(lazy): one db config for the runtime check clients
e1fb7cc49 test(lazy): add fixed-target Red runtime tests
0012cd1b7 fix(lazy): use a fixed target in the runtime check
```

`HEAD` sha: `8707fe67665a744df0a9b964308c1b646c3040fc`. The log above is in chronological order (oldest first).

### Initial client JS per route

| Route (`app/[locale]/(student)/...`) | Chunks | Raw bytes | Gzip bytes | Konva | MuiRating | lodash | recharts |
|---|---|---|---|---|---|---|---|
| `student/lesson/[articleId]` | 25 | 1,054,975 | 320,289 | 0 | 0 | 0 | 0 |
| `student/dashboard` | 26 | 1,107,611 | 335,805 | 0 | 0 | 0 | 0 |
| `student/reports` | 26 | 1,107,611 | 335,805 | 0 | 0 | 0 | 0 |
| `student/read/[articleId]` | 30 | 1,367,889 | 420,003 | 0 | 2 | 0 | 0 |
| `student/read` | 24 | 1,112,165 | 342,418 | 0 | 1 | 0 | 0 |
| `student/stories` | 25 | 1,154,526 | 356,127 | 0 | 1 | 0 | 0 |
| `student/stories/[storyId]/[chapterNumber]` | 30 | 1,282,368 | 394,955 | 0 | 2 | 0 | 0 |
| `student/sentences` | 23 | 1,032,603 | 313,717 | 0 | 0 | 0 | 0 |
| `student/vocabulary` | 24 | 1,050,453 | 320,264 | 0 | 0 | 0 | 0 |

### Delta against `baseline.md` (gzip bytes)

| Route | Baseline gzip | Phase 3 gzip | Final gzip | Difference (final minus baseline) | Final minus Phase 3 | Raw difference against baseline |
|---|---|---|---|---|---|---|
| `student/lesson/[articleId]` | 615,730 | 320,293 | 320,289 | -295,441 (-48.0%) | -4 | -1,037,918 |
| `student/dashboard` | 446,409 | 335,805 | 335,805 | -110,604 (-24.8%) | 0 | -363,243 |
| `student/reports` | 446,409 | 335,805 | 335,805 | -110,604 (-24.8%) | 0 | -363,243 |
| `student/read/[articleId]` | 422,002 | 420,005 | 420,003 | -1,999 | -2 | -1,268 |
| `student/read` | 343,436 | 342,418 | 342,418 | -1,018 | 0 | -1,143 |
| `student/stories` | 357,145 | 356,127 | 356,127 | -1,018 | 0 | -1,143 |
| `student/stories/[storyId]/[chapterNumber]` | 395,958 | 394,957 | 394,955 | -1,003 | -2 | -1,131 |
| `student/sentences` | 314,723 | 313,716 | 313,717 | -1,006 | +1 | -1,127 |
| `student/vocabulary` | 321,271 | 320,264 | 320,264 | -1,007 | 0 | -1,081 |

The product code did not change since Phase 3. The final gzip values equal the Phase 3 values within a few bytes. The differences are -4, 0, 0, -2, 0, 0, -2, +1, and 0. The largest change is 4 gzip bytes on the lesson route. These differences are inside the 1-byte-per-route noise floor and come from gzip on shared chunk text. No chunk-level cause is needed, because no target fails.

### Markers (`--assert-lazy`, exit 0)

All 18 markers show lesson initial chunks 0 and whole-build chunks 1: `phase1` to `phase14`, `wizardZombie`, `runeMatch`, `dragonFlight`, and `magicDefense`. The dashboard and reports initial sets hold `recharts-wrapper` in 0 chunks (baseline 1). The lesson initial set holds `Konva` and `__lodash_hash_undefined__` in 0 chunks (baseline 1 for each).

### Verdict

| Target | Rule | Measured | Verdict |
|---|---|---|---|
| T-1, `Konva` count in the lesson initial set | 0 | 0 (baseline 1) | PASS |
| T-1, `__lodash_hash_undefined__` count in the lesson initial set | 0 | 0 (baseline 1) | PASS |
| T-1, 14 phase markers and 4 game markers | initial 0, whole 1 or more; `--assert-lazy` exits 0 | initial 0, whole 1 for all 18; exit 0 | PASS |
| T-1, lesson gzip fall | at least 80,000 bytes | 295,441 bytes | PASS |
| T-2, `recharts-wrapper` count in the initial set of `dashboard` and `reports` | 0 (baseline 1) | 0 and 0 | PASS |
| T-2, gzip fall of `dashboard` and `reports` | at least 60,000 bytes each | 110,604 and 110,604 bytes | PASS |
| T-3, `read`, `read/[articleId]`, `stories`, `stories/[storyId]/[chapterNumber]`, `sentences`, `vocabulary` | at most +1 gzip byte each against the baseline | -1,018, -1,999, -1,018, -1,003, -1,006, -1,007 | PASS |
| Growth limit of one gzip byte, all nine routes against the baseline | at most +1 gzip byte | -295,441 to -1,003; none grew | PASS |

Every target passes. No chunk-level cause is needed.

### Second diff, T-4 (report only)

`node scripts/measure-route-js.mjs .next/bundle-after --diff .next/bundle-after-2`. The value is `bundle-after-2` minus `bundle-after`.

| Route | Raw bytes diff | Gzip bytes diff |
|---|---|---|
| `student/lesson/[articleId]` | 0 | 0 |
| `student/dashboard` | 0 | 0 |
| `student/reports` | 0 | 0 |
| `student/read/[articleId]` | 0 | +1 |
| `student/read` | 0 | 0 |
| `student/stories` | 0 | 0 |
| `student/stories/[storyId]/[chapterNumber]` | 0 | +1 |
| `student/sentences` | 0 | -1 |
| `student/vocabulary` | 0 | 0 |

All raw diffs are 0. The gzip diffs are 0, +1, or -1, inside the 1-byte noise floor. Two builds of one tree differ by at most 1 gzip byte per route. T-4 has no pass or fail rule. This result is information for the PM and does not change the growth limit.

### Informational chunk counts (whole build, `--marker-chunks`)

| Marker | Chunks | Raw / gzip bytes of each chunk | Phase 3 | Baseline |
|---|---|---|---|---|
| `Konva` | 1 | 309,097 / 93,946 | 1 chunk, same sizes | 1 chunk, 593,943 / 146,158 |
| `recharts-wrapper` | 1 | 248,242 / 73,558 | 1 chunk, same sizes | 1 chunk, same sizes |
| `MuiRating` | 3 | 77,324 / 27,156; 67,593 / 16,943; 22,109 / 7,520 | 3 chunks (67,593 chunk was 16,945 gzip) | 3 chunks, 593,943 / 146,158; 77,373 / 27,181; 67,593 / 16,947 |
| `__lodash_hash_undefined__` | 1 | 253,779 / 84,313 | 1 chunk, same sizes | 4 chunks |

The only change against Phase 3 is the gzip size of one `MuiRating` chunk (16,945 to 16,943, a fall of 2 bytes). The lodash marker count stays at 1 chunk in the whole build (baseline 4). That chunk is in no initial set of the nine routes (lodash column 0 on every route). These counts have no pass or fail rule.

### Facts changed (for the PM)

None.

## Scope check (Task 4.3)

Date: 2026-12-14. `<start>` = `git rev-parse c2c72ba26^` = `73e8dfc682e034b4e01c466570697afe4bf08223`. This is the parent of `c2c72ba26`, the commit that created this track on 2026-12-13. AC-6 defines `<start>` as the implementation start that Task 1.2 records. `baseline.md` records `32e09717451a2a5c4f1b7734402f845163cb1844` for that role. This section uses the sha named in the task brief. A cross-check with the `baseline.md` sha gives the same single file outside the two allowed paths.

### AC-6: changed paths

Command: `git diff --stat 73e8dfc682e034b4e01c466570697afe4bf08223..HEAD`

Result: 95 files changed, 8550 insertions(+), 163 deletions(-). 94 files lie under `apps/reading-advantage/` and `measure/`. One file lies outside:

| File | Change |
|---|---|
| `packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json` | 8 lines, 4 insertions and 4 deletions |

No `package.json` and no lockfile appear in the changed names. `git diff --name-only 73e8dfc682e034b4e01c466570697afe4bf08223..HEAD | grep -iE '(^|/)(package\.json|.*lock.*)$'` printed nothing and exited 1.

Judgment: AC-6 fails as written. AC-6 says the diff lists files only under `apps/reading-advantage/` and `measure/`. The one file under `packages/` breaks that rule. Evidence: the HEAD commit `8707fe676` (`chore(measure): refresh the V2 analyzer pin (track_id: reading_mem_lazy_bundles_20260918)`) changed four hash values in that config. The fields are `analyzerInputSnapshotSha256`, two entries of `reportSha256s`, and `reviewSubjectSha256`. The commit carries this track's `track_id` suffix. It refreshes a measurement-review pin and does not change product code. The task brief orders "change nothing" for this finding. So no file is reverted or edited. The PM decides whether to accept this scope or to extend AC-6.

Decision (PM board rule, 2026-12-14): the orchestrator accepted the one exception and continued. The only file outside the two allowed paths is `packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json`. Commit `8707fe676` refreshed four existing hash values there with `pnpm architecture:pin:refresh --acknowledge`. `measure/doctor.sh` failed on a stale analyzer input snapshot hash. Earlier cards did the same pin refresh (`38b2a6988`, `0700e1596`). The file holds no code and no behavior. AC-6 intent holds: no change to shared code, packages or dependencies. No `package.json` and no lockfile changed. NFR-5 passed. The PM can reverse this decision.

### NFR-5: no new hash field

Command: `git diff 73e8dfc682e034b4e01c466570697afe4bf08223..HEAD -- apps | grep -E '^\+' | grep -inE 'sha256|checksum|digest'`

Result: no output, grep exit 1. No added line under `apps/` matches `sha256`, `checksum`, or `digest`. A cross-check with `git diff --unified=0 73e8dfc682e034b4e01c466570697afe4bf08223..HEAD -- apps | grep -inE 'sha256|checksum|digest'` also printed nothing (exit 1). The NFR-5 check as specified passes.

Note: the four hash values that HEAD changed sit in the `packages/` config named above, outside the `apps/` scope of this command. They are existing fields of an existing config, and the commit only refreshed their values. This note supports the AC-6 judgment. It is not a second NFR-5 failure under the specified command.

### Verdict

AC-6: PASS with one accepted exception (the pin file). NFR-5: PASS, no matching added line under `apps/`. Task 4.3 is closed with this decision. Task 4.4 is started.

## Runtime check (Task 4.4)

Date: 2026-12-14. Label: `bundle-after`, the final build of Task 4.2. No build ran in this task. Script: `apps/reading-advantage/scripts/lazy-bundles-runtime-check.mjs`, the fixed-target version of Task 4.1v. Code tree: `HEAD` `b6c0e5433`. The fixed target is `localhost:5544`, database `postgres`, user `postgres`, password `pw`. No password other than `pw` appears in the commands below.

### Steps and commands

Every command ran through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'`. The `docker` command is `podman` with a docker-compatible front end. It prints a notice.

| Step | Command (short form) | Result |
|---|---|---|
| 1 | `docker run --rm --name ra-lazy-demo-db -e POSTGRES_PASSWORD=pw -p 5544:5432 docker.io/library/postgres:16` | Foreground process in a background heavy-run job. No `-d` flag. |
| 2 | `docker exec ra-lazy-demo-db pg_isready -U postgres` | Accepting connections after 1 s. |
| 3 | `DATABASE_URL` and `DIRECT_DATABASE_URL` set to `postgresql://postgres:pw@localhost:5544/postgres`; `MIGRATION_CEILING_TAG` unset | Set in the shell of steps 4 to 6 and of the server. |
| 4 | `pnpm --filter reading-advantage db:migrate` | exit 0. |
| 5 | `SEED_SIZE=small pnpm --filter reading-advantage db:seed` | exit 0; 25 articles. |
| 6 | `pnpm --filter reading-advantage db:seed:demo` | exit 0; `demo-student-a1` created. |
| 7 | The `INSERT` of five saved words of section 11 through `docker exec -i ra-lazy-demo-db psql -U postgres -d postgres -v ON_ERROR_STOP=1` | `INSERT 0 5`. |
| 8 | `psql -U postgres -d postgres` with `SELECT id FROM articles ORDER BY title, id LIMIT 1` and `SELECT id FROM users WHERE username = 'demo-student-a1'` | Article `08cbdca1-6dd4-403a-a4bf-7c9dc19e0acf`; user `99fdfe5f-3722-4eee-b958-1da8d4e65176`. |
| 9 | `NEXT_DIST_DIR=.next/bundle-after PORT=3111 pnpm exec next start -p 3111` | Port 3111; both database URLs set for the server process only. |
| 10 | `node scripts/lazy-bundles-runtime-check.mjs --base http://localhost:3111 --dist .next/bundle-after --article <ARTICLE> --user <USER> --username demo-student-a1 --password <demo-login>` | exit 0; no database environment. |

Steps 9 and 10 ran in ONE heavy-run job. The server started with both database URLs set for the server process only. The script ran in a subshell with `env -u` for `DATABASE_URL`, `DIRECT_DATABASE_URL`, and all nine `PG*` variables. `MIGRATION_CEILING_TAG` stayed unset. The runner stopped the server in an exit trap. The script got no `--db-url` and no `--psql` argument: the fixed-target version takes neither.

### Result

```
lazy-bundles runtime check: base http://localhost:3111, dist .next/bundle-after, article 08cbdca1-6dd4-403a-a4bf-7c9dc19e0acf, user 99fdfe5f-3722-4eee-b958-1da8d4e65176
PASS R1 14 of 14 phases: heading visible, phase-skeleton 0, marker chunk received, browser POST 0 each
PASS R2 4 of 4 games: ready element visible, game-loading 0, marker chunk received, browser POST 0 each
PASS R3 K=3: aborts 4, boundary shown, browser POST 0, setup POST 1, GET 3 after failure, GET 3 and heading visible after reload
PASS R4 aborts 4, browser POST 1, setup POST 0, GET 1 before Start, GET 1 and rows 1 after failure, GET 1 and phase 1 heading after reload
PASS R5 game wizardZombie: aborts 2, boundary shown, browser POST 0, setup POST 1, GET 10
RESULT: 5 of 5 cases passed
script-exit=0
```

The script exited 0. No case failed. No fix was made. No product file and no script file changed.

### Cleanup (done)

`docker rm -f ra-lazy-demo-db` printed `ra-lazy-demo-db`. `docker ps -a --filter name=ra-lazy` printed no container (exit 0). Port 3111 was free. Port 5544 was free. `pgrep -x next-server` printed nothing. The exit trap stopped the server. No build folder was deleted: every `.next/bundle-*` folder remains.

### Deviation

The plan says to leave the database container and the server running for the manual verification. `heavy-run` cannot keep a server alive after its job ends: it reaps the process tree of the job. So the runner stops the server in an exit trap and removes the container at the end. The Phase 4 manual verification starts its own container and server.

Two topology details follow the run of 2026-12-14 for Task 3.8. A container started with `docker run -d` died when its heavy-run call ended. So the container ran in the foreground inside a background heavy-run job. `heavy-run` refuses a server alone with exit 2. So `next start` and the script ran in one job. The fixed target replaces the configurable database URL. The container gets `POSTGRES_PASSWORD=pw` and no `POSTGRES_DB`, so its database is `postgres`. Step 7 uses `psql -U postgres -d postgres`.

### Limits (what the script cannot show)

- A failed chunk is a route abort in the browser. It is not a real network failure or a real stale deployment.
- R3 covers phase 3 only (K=3). Other phases are not tested for a failed chunk.
- R5 covers one game (`wizardZombie`), the first that passes the isolation check.
- The look of the loading states under a throttled network stays with the Phase 4 manual verification.
- The cases check headings and ready elements. They do not check the content of a phase.

## Manual verification (Phase 4)

Date: 2026-12-14. Build: `.next/bundle-after`. Code tree: `705e0d4dc`. This section records R-2, the look of the lesson while a chunk loads. The look is not a gate.

### Method

I followed steps 1 to 9 of `## Runtime check (Task 4.4)` exactly. One `heavy-run.sh -c` job held the container, the server and the walkthrough script. The container `ra-lazy-demo-db` ran in the foreground of a background job with `POSTGRES_PASSWORD=pw` on port 5544. The job ran migrate, the small seed, the demo seed and the five-word `INSERT` (`INSERT 0 5`). The article id was `70e6c21d-2da3-4759-855f-4cbc8ba373c3`. The user id was `e112ad22-e48b-4446-9ab5-50f572c3ce3a`. `next start` ran on `.next/bundle-after` at port 3111 with both database URLs set for the server process only. The script ran with those variables unset. An exit trap stopped the server and the container, and the job ended with `docker rm -f ra-lazy-demo-db`. I did not run `lazy-bundles-runtime-check.mjs`.

The scratch script is `/tmp/opencode/lazy-manual/walk.mjs`. It is plain Node ESM. It resolves `chromium` from `@playwright/test` and `pg` from `apps/reading-advantage/package.json`. The script is not committed. Its SQL fixtures, logs, `results.json` and screenshots stay under `/tmp/opencode/lazy-manual/`.

Each case logs in as `demo-student-a1` with password `demo123` through `/api/auth/login` and saves the login state. Each case uses a new browser context, so the HTTP cache is empty. Before each case, the script deletes the lesson rows and calls `positionLesson(N)` through the lesson API. It then opens a page and applies Slow 4G with a CDP session before navigation: `Network.enable`, then `Network.emulateNetworkConditions` with `offline: false`, `latency: 150`, `downloadThroughput: 204800` bytes per second and `uploadThroughput: 96000` bytes per second. One extra case omits the emulation.

The script polls every 100 ms for up to 30 s. Each sample records whether `data-testid="phase-skeleton"` is present, whether the phase heading is visible, whether the phase area has no child text, and whether an exact `h2` "Something went wrong" is present in the area. A toast with a period does not count as the boundary. For a game, the script clicks the game card `h3` after the phase 10 heading, then records `data-testid="game-loading"` and the game ready element. Times are relative to the start of navigation. The longest empty interval is the longest continuous span with no child text in the phase area.

### Phases, Slow 4G

| Phase | Skeleton first seen (ms) | Heading first seen (ms) | Longest empty (ms) | Boundary |
|---|---|---|---|---|
| 1 | 1533 | 4669 | 2830 | no |
| 2 | 1413 | 4749 | 3030 | no |
| 3 | 1405 | 4752 | 3044 | no |
| 4 | 1413 | 4955 | 3238 | no |
| 5 | 1414 | 4737 | 3017 | no |
| 6 | 1406 | 4936 | 3125 | no |
| 7 | 1413 | 4736 | 3019 | no |
| 8 | 1405 | 4947 | 3336 | no |
| 9 | 1413 | 4838 | 3121 | no |
| 10 | 1406 | 4843 | 3027 | no |
| 11 | 1414 | 4838 | 3121 | no |
| 12 | 1415 | 4933 | 3215 | no |
| 13 | 1415 | 4745 | 3024 | no |
| 14 | 1400 | 4960 | 3560 | no |

### Games, Slow 4G

The script positions phase 10 in each game case. The click follows the phase 10 heading.

| Game | Skeleton first seen (ms) | Click (ms) | `game-loading` first seen (ms) | Ready first seen (ms) | Longest empty (ms) | Boundary |
|---|---|---|---|---|---|---|
| wizardZombie | 1413 | 4858 | 5904 | 28422 | 3036 | no |
| runeMatch | 1414 | 4859 | 5904 | not seen in 30 s | 3037 | no |
| dragonFlight | 1414 | 4875 | 5908 | not seen in 30 s | 3057 | no |
| magicDefense | 1398 | 4868 | 5905 | 7264 | 3063 | no |

### Unthrottled comparison

Phase 3 without emulation: skeleton first seen at 129 ms, heading first seen at 674 ms, longest empty 225 ms, boundary no. The throttled phase 3 values are 1405 ms, 4752 ms and 3044 ms. Throttling delays the skeleton by 1276 ms, the heading by 4078 ms and the empty span by 2819 ms.

### What the student sees while a chunk loads

I opened four screenshots before writing this description: `phase-03-skeleton.png`, `phase-03-ready.png`, `game-magicDefense-loading.png` and `game-wizardZombie-ready.png`.

In the throttled phase cases, the page chrome, the lesson card and the progress panel appear first. The phase area then holds grey bars and no text. The `phase-03-skeleton.png` image shows four grey bars in a white card. When the chunk arrives, the bars give way to the phase. The `phase-03-ready.png` image shows a green panel with the heading "First Reading with Audio" and audio controls.

In the game cases, a click on a card opens a dark panel over the lesson. The `game-magicDefense-loading.png` image shows the panel with the title "Magic Defense" and a spinner in the middle. The `game-wizardZombie-ready.png` image shows the "Wizard vs Zombie" panel with rules and a "READY TO CAST" badge.

Finding F-4-M1: every throttled case holds a phase area with no child text for more than 1000 ms. All 14 phases and all 4 games have such a gap. The longest is phase 14 at 3560 ms. The next longest are phase 8 at 3336 ms, phase 4 at 3238 ms and phase 12 at 3215 ms. The unthrottled case stays at 225 ms.

Finding F-4-M2: `runeMatch` and `dragonFlight` do not show their ready elements within the 30 s window under Slow 4G. Both show `game-loading` at about 5900 ms. In the last samples of both cases, the phase area text is only "Previous PhaseNext Phase". The script does not sample the text of the game portal. This is a limit of the method.

The exact `h2` boundary is absent in all 19 cases.

### Screenshot paths

Phases (28):

`/tmp/opencode/lazy-manual/shots/phase-01-skeleton.png`, `phase-01-ready.png`, `phase-02-skeleton.png`, `phase-02-ready.png`, `phase-03-skeleton.png`, `phase-03-ready.png`, `phase-04-skeleton.png`, `phase-04-ready.png`, `phase-05-skeleton.png`, `phase-05-ready.png`, `phase-06-skeleton.png`, `phase-06-ready.png`, `phase-07-skeleton.png`, `phase-07-ready.png`, `phase-08-skeleton.png`, `phase-08-ready.png`, `phase-09-skeleton.png`, `phase-09-ready.png`, `phase-10-skeleton.png`, `phase-10-ready.png`, `phase-11-skeleton.png`, `phase-11-ready.png`, `phase-12-skeleton.png`, `phase-12-ready.png`, `phase-13-skeleton.png`, `phase-13-ready.png`, `phase-14-skeleton.png`, `phase-14-ready.png`. Every path starts with `/tmp/opencode/lazy-manual/shots/`.

Games (10):

`/tmp/opencode/lazy-manual/shots/game-wizardZombie-skeleton.png`, `game-wizardZombie-loading.png`, `game-wizardZombie-ready.png`, `game-runeMatch-skeleton.png`, `game-runeMatch-loading.png`, `game-dragonFlight-skeleton.png`, `game-dragonFlight-loading.png`, `game-magicDefense-skeleton.png`, `game-magicDefense-loading.png`, `game-magicDefense-ready.png`. Every path starts with `/tmp/opencode/lazy-manual/shots/`. No ready screenshot exists for `runeMatch` or `dragonFlight`.

Unthrottled (2): `/tmp/opencode/lazy-manual/shots/phase-03-unthrottled-skeleton.png` and `/tmp/opencode/lazy-manual/shots/phase-03-unthrottled-ready.png`.

### Limits

- The browser is headless. Slow 4G is emulated with CDP values. No human eye checked the page. The look is not a gate.
- The screenshots, the scratch script, the SQL files and the logs stay in `/tmp`. They are not part of the repository and are not committed.
- The empty measure uses text. A skeleton bar with no text counts as empty. The game panel is a portal, and its text is not sampled.
- The boundary check uses an exact `h2` match. A toast with a period does not count.
- The ready window ends at 30 s. A longer window might show the two missing game ready elements.
- The cases check loading states, headings and ready elements. They do not check phase content.

### Facts changed (for the PM)

None.

## Cleanup (Task 4.5)

This task ran on 2026-12-14 after the manual verification. The server and the database container were already gone. This task deleted the track's own build outputs and refreshed the route types.

### Folders deleted

I listed the folders from `apps/reading-advantage/.next` with `ls -d bundle-*` and `du -sh bundle-*`. I then deleted 13 folders with `rm -rf`. Each folder sat directly under `.next`. I touched no other file or folder.

| Folder | Size |
|---|---|
| bundle-after | 1.9G |
| bundle-after-2 | 1.9G |
| bundle-baseline | 2.1G |
| bundle-baseline-2 | 1.9G |
| bundle-phase2 | 1.9G |
| bundle-phase3 | 1.9G |
| bundle-review-a | 1.9G |
| bundle-review-a2 | 1.9G |
| bundle-review-a3 | 1.9G |
| bundle-review-a4 | 1.9G |
| bundle-review-b | 1.9G |
| bundle-review-b2 | 1.9G |
| bundle-review-b3 | 1.9G |

A final `ls -d bundle-*` printed nothing.

### Typegen

I ran `pnpm exec next typegen` from `apps/reading-advantage` through `heavy-run.sh -c`, with `NEXT_DIST_DIR` unset. The tool printed "Generating route types..." and "✓ Types generated successfully". The exit code was 0.

### Grep result

`grep -n 'bundle-' apps/reading-advantage/next-env.d.ts` printed nothing and exited 1. The file now names `./.next/types/routes.d.ts` and `./.next/types/root-params.d.ts`.

The file `apps/reading-advantage/next-env.d.ts` is untracked and ignored by `apps/reading-advantage/.gitignore:36`. I made no commit for it.

### Ports and process checks

`docker ps -a --filter name=ra-lazy` listed no container. `ss -ltn` showed no listener on port 3111 or port 5544. `pgrep -x next-server` matched no process and exited 1. I stopped no other process. No `next-server` of another stream ran.

### Retained files

screenshots, scratch script and logs of the manual verification stay in /tmp/opencode/lazy-manual (not deleted)
