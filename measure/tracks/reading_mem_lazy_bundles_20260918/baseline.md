# Baseline: Memory — Lazy Lesson Bundles

Track ID: `reading_mem_lazy_bundles_20260918`. Task 1.1. Date: 2026-12-13.

## Conditions

- Tree: `master` at `c2c72ba26`. No code change in `apps/reading-advantage` since `73e8dfc68`. The tree holds uncommitted files of other streams. None is under `apps/reading-advantage/`.
- Next.js 16.5.1 (Turbopack). `apps/reading-advantage/package.json` build script: `cross-env NODE_OPTIONS=--max-old-space-size=8192 next build`.
- Bundle analyzer: `@next/bundle-analyzer` is not a dependency (no match in `apps/reading-advantage/package.json` or `pnpm-lock.yaml`). Task 1.4 adds it.
- Route table of `next build`: it lists each route with a type mark (`ƒ` dynamic, `○` static) and no size columns. The text `First Load JS` appears 0 times in the build log. This is the behavior of Next 16, not a failure of this build. So the numbers below come from the measure script.

## Command of record

Step 1 (build, 2026-12-13, start 16:36:38Z, end about 16:37:14Z, build exit 0, about 36 seconds including the heavy-run slot wait):

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd apps/reading-advantage && export NEXT_DIST_DIR=.next/bundle-baseline && pnpm build'
```

The build log was written to a scratch file outside the repository. Output folder: `apps/reading-advantage/.next/bundle-baseline` (git-ignored, kept for the Task 1.3 reproduction check).

Step 2 (measure):

```bash
cd apps/reading-advantage && node ../../measure/tracks/reading_mem_lazy_bundles_20260918/measure-route-js.mjs .next/bundle-baseline
```

## Initial client JS per route

Initial JS = `rootMainFiles` plus every `entryJSFiles` chunk of the route manifest (page, layouts, error boundaries). Bytes are exact file sizes; gzip uses level 9. Marker columns count chunks of the initial set that contain the marker string.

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

## Marker chunks (whole build, `static/chunks`)

| Chunk | Raw bytes | Gzip bytes | Markers |
|---|---|---|---|
| `3ubug7bcq7yv1.js` | 593,943 | 145,417 | `Konva`, `react-konva`, `MuiRating` |
| `0gf2hr833b7h2.js` | 248,242 | 73,368 | `recharts-wrapper` |
| `3oh_nflhjb94c.js` | 67,593 | 16,913 | `MuiRating` |
| `431_bard-jl2z.js` | 77,373 | 27,100 | `MuiRating` |
| `1tbkmf-14r4wb.js` | 48,323 | 16,556 | lodash |
| `3kosavnr81swv.js` | 31,052 | 10,279 | lodash |
| `2zk-saj9d1z6g.js` | 27,669 | 8,998 | lodash |
| `0cm_5g4kuh4ej.js` | 14,904 | 4,705 | lodash |

## Notes

- The numbers of `student/sentences` and `student/vocabulary` show no lodash marker in the initial set, because `components/tabs.tsx` and `components/vocabulary/tabs-vocabulary.tsx` already load those tabs with `next/dynamic`. The lodash swap still removes the lodash module from their lazy chunk.
- A stale build from 2026-12-12 in `apps/reading-advantage/.next` gave a lesson route gzip of 612,943 and a dashboard gzip of 443,620 with the same script. It is not the baseline of record. Its source commit is unknown, so it does not show build-to-build stability.
- The numbers prove initial JS of the route entry only. They do not prove runtime heap. The audit target is memory, and the heap effect needs a browser check, which is outside this track.

## Facts changed (for the PM)

None.
