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

### Facts changed (for the PM)

None.
