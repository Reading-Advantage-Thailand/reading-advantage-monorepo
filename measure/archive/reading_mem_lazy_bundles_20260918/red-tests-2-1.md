# Red record: Task 2.1 (lazy phase module, LB-1 group 1)

Track `reading_mem_lazy_bundles_20260918`. Test folder: `apps/reading-advantage/__tests__/lazy-bundles/`. Date: 2026-12-14.

## Red command

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage exec jest __tests__/lazy-bundles'
```

Exit code: 1. Result: 5 suites failed, 5 total. 69 tests: 64 failed and 5 passed. `eslint` on the folder: exit 0, 0 problems. `check-types`: exit 0, 0 `error TS`.

The new modules do not exist at HEAD. A test reads each new module inside its body through a variable path. The failure text is `Could not locate module @/components/lesson/phases/lazy-phases` or `.../phase-skeleton`. The stated reason of each failing test below is that the module does not exist (Task 2.3 creates it).

## Tests

Source of an expected value: `spec.md` FR-1 (S), the file list of `components/lesson/phases/` (F), `lesson-progress-bar.tsx:619-628` (B), `test-strategy.md` section 7 (R). No expected value comes from a run of the code under test.

| File | Test | Rule | Fails today because | Source |
|------|------|------|---------------------|--------|
| `lb1-loader-identity.test.ts` | PHASE_LOADERS has the keys 1 to 14 and 14 functions | exact key list first | `lazy-phases` does not exist | S, F |
| | importing lazy-phases loads no phase module | no eager phase | `lazy-phases` does not exist | S |
| | PHASE_LOADERS[1..14] resolves to the stub of its own phase file (14 tests) | loader identity, a swap fails | `lazy-phases` does not exist | S, F |
| | prefetchPhase(7) loads the module of phase 7 and no other | call `PHASE_LOADERS[n]()` | `lazy-phases` does not exist | S |
| | prefetchPhase(0) and prefetchPhase(15) resolve and load nothing (2) | out of range | `lazy-phases` does not exist | S |
| | prefetchPhase(7) rejects when the loader rejects | the promise rejects | `lazy-phases` does not exist | S |
| | tryPrefetchPhase(7) resolves true and loads phase 7 only | true on success | `lazy-phases` does not exist | S |
| | tryPrefetchPhase(0) and (15) resolve true and load nothing (2) | the lookahead at phase 14 | `lazy-phases` does not exist | S (item 8) |
| | tryPrefetchPhase(7) resolves false and logs with console.error | never rejects | `lazy-phases` does not exist | S |
| `lb1-lazy-phases.test.tsx` | PhaseSkeleton renders phase-skeleton with four `bg-gray-200` blocks and `animate-pulse` | skeleton markup | `phase-skeleton` does not exist | S (item 1), B |
| | exports LazyPhase1 to LazyPhase14 and no other LazyPhase | exact list | `lazy-phases` does not exist | S |
| | LazyPhaseN shows phase-skeleton first, then phase-N (14 tests) | real `next/dynamic`, skeleton checked before the first await, only one `phase-*` stub | `lazy-phases` does not exist | S |
| `lb2-dynamic-options.test.tsx` | records exactly 14 dynamic() calls | exact length 14 | `lazy-phases` does not exist | S |
| | each of the 14 calls has ssr: false | `ssr: false` for each recorded option | `lazy-phases` does not exist | S |
| | each of the 14 calls has a loading function that renders content | content with `animate-pulse` | `lazy-phases` does not exist | S, AC-5 |
| | LazyPhaseN renders content while it loads (14 tests) | the loading output of each export | `lazy-phases` does not exist | S, AC-5 |
| `lb1-static-imports.test.ts` | group lazy-phases: `lazy-phases.tsx` exists | A4: file first | the file does not exist | S |
| | has 14 `dynamic(` calls | exact count | the file does not exist | S, R |
| | imports dynamic from `next/dynamic` | value edge | the file does not exist | S |
| | has a dynamic import of each of the 14 phase files, one each | exact target list | the file does not exist | S, F |
| | has no static import of a phaseN- file | A4: file and edge list first | the file does not exist | S, R |
| | has no static import of the phases barrel | A4: file and edge list first | the file does not exist | S |
| `lb-closure-scan.test.ts` | S3: the only dynamic edges to the 14 phase files come from `lazy-phases.tsx`, one each | rule S3 | the scan finds 0 dynamic edges, not 14 | R |

## Passing controls (5 tests, allowed before Green)

| File | Test | Why it passes today |
|------|------|---------------------|
| `lb1-static-imports.test.ts` | control: the folder holds the 14 phase files that the lists name | guards the lists of the loops; the folder holds 14 files now |
| `lb-closure-scan.test.ts` | the scan sees a static edge, a re-export, and a dynamic edge, and skips a type-only edge, a type list, a comment, and a test file (fixture tree) | proves the scan; no new module needed |
| | control: the scan reads a non-empty set of files and edges | A4 guard for the scan |
| | control (known edge): `phases/index.ts` has one value edge to each of the 14 phase files | known edge, true before and after Green |
| | S1: the only value edges to a phaseN- file come from `phases/index.ts` | rule S1 holds before Green and keeps holding (the strategy allows this) |

## Failing test names (64)

- `lb1-loader-identity.test.ts`: 24 tests of the suite "lazy-phases loader identity".
- `lb1-lazy-phases.test.tsx`: 1 test of "PhaseSkeleton", and 15 tests of "LazyPhase1 to LazyPhase14 with the real next/dynamic" (1 export list and 14 render tests).
- `lb2-dynamic-options.test.tsx`: 17 tests of "dynamic options of the 14 lazy phases".
- `lb1-static-imports.test.ts`: 6 tests of "group lazy-phases".
- `lb-closure-scan.test.ts`: "closure scan of app and components > S3: the only dynamic edges to the 14 phase files come from lazy-phases.tsx, one for each file".

## Mutation run (a temporary patch, not committed)

A temporary `lazy-phases.tsx` and `phase-skeleton.tsx` simulated a correct implementation. All 69 tests passed (5 suites, exit 0). The tests then ran on 18 mutations of the patch. Every mutation failed at least one named test, and no mutation survived. The two temporary files were deleted before this commit. The commit holds no production file.

| Mutation | Tests that failed (first names) | Strategy ID |
|----------|--------------------------------|-------------|
| Swap the loaders of phases 7 and 8 | `PHASE_LOADERS[7]` and `[8]` identity; `LazyPhase7` and `LazyPhase8` render; `prefetchPhase(7)` and `tryPrefetchPhase(7)` (8 tests) | m2 |
| Drop `ssr: false` of `LazyPhase5` | "each of the 14 calls has ssr: false" | m4 (phase form) |
| `loading: () => null` on `LazyPhase9` | "each ... loading function that renders content"; "LazyPhase9 renders content while it loads"; "LazyPhase9 shows phase-skeleton first" | m3 |
| `prefetchPhase(0)` loads phase 1 | `prefetchPhase(0)` and `(15)`; `tryPrefetchPhase(0)` and `(15)` | |
| `tryPrefetchPhase` rejects | "tryPrefetchPhase(7) resolves false and logs" | |
| `tryPrefetchPhase` does not log | the same test | |
| `tryPrefetchPhase` returns true on failure | the same test | |
| `lazy-phases.tsx` adds a static import of phase 3 | S1; "has no static import of a phaseN- file"; "importing lazy-phases loads no phase module" | m1 form, S1 |
| `lazy-phases.tsx` imports the barrel | "has no static import of the phases barrel"; the record count of 14 | |
| `LazyPhase5` uses `PHASE_LOADERS[6]` | "LazyPhase5 shows phase-skeleton first, then phase-5" | |
| Loader 14 points to phase 13 | S3; "has a dynamic import of each of the 14 phase files"; `LazyPhase14`; `PHASE_LOADERS[14]` | |
| `LazyPhase14 = LazyPhase13` (13 calls) | "has 14 dynamic( calls"; "records exactly 14"; `LazyPhase14` | |
| `lazy-phases.tsx` calls `import("./phase1-introduction")` at module scope | "importing lazy-phases loads no phase module"; S3 | |
| Skeleton without `animate-pulse` | `PhaseSkeleton`; all 14 `LazyPhaseN` render tests; the loading-content tests | |
| Skeleton without `data-testid` | `PhaseSkeleton`; all 14 `LazyPhaseN` render tests | |
| Another file adds a static import of phase 3 | S1 only | m9 |
| Another file adds a dynamic import of phase 3 | S3 only | |
| `prefetchPhase` rejects for an out-of-range `n` | `prefetchPhase(0)` and `(15)`; `tryPrefetchPhase(0)` and `(15)` | |

## Notes for Green (Task 2.3)

- `PHASE_LOADERS` is a plain object with the keys 1 to 14 (the test reads `PHASE_LOADERS[n]` and `Object.keys`). Each loader is `() => import("./phaseN-<name>")` and resolves to the module with `default`.
- `lazy-phases.tsx` needs exactly 14 calls of the form `dynamic(` (the static test counts the regex `\bdynamic\s*\(`). Import the function as `dynamic` from `next/dynamic`. The recording mock gives the same shape.
- `phase-skeleton.tsx` exports the named `PhaseSkeleton`. It has `data-testid="phase-skeleton"` and the four `bg-gray-200` blocks of `lesson-progress-bar.tsx:619-628`, inside an `animate-pulse` element. It must work when it is called as a plain function without props (the recording mock calls `options.loading()`).
- `tryPrefetchPhase` calls `console.error` once on a failure, and the text must contain the message of the error (an `Error` argument or its string).
