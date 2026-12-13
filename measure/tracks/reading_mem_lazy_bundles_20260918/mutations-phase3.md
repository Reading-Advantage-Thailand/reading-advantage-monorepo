# Mutation check: Phase 3 (Task 3.7)

Track: `reading_mem_lazy_bundles_20260918`. Date: 2026-12-14. Tree: `HEAD` `725ad6b1e` (code at `0e5eb60ee`). Plan: `test-strategy.md` section 6 (m5, m6, m7, m11).

## Method

- Each mutation was one text edit of one real file in the working tree. A script outside the repository made the edit.
- After each edit, the command ran through heavy-run: `pnpm --filter reading-advantage exec jest __tests__/lazy-bundles __test__/rating-popup-local-state.test.tsx --json --outputFile=<scratch>`. It ran 12 suites and 144 tests. Jest exit was 1 in every run.
- After each run, `git checkout -- <file>` restored the file. `git status --short -- <file>` printed nothing after each restore. At the end, `git status --short apps/reading-advantage` printed nothing.
- No test and no code was edited. No mutation was committed.
- The strategy names one mutation each for m5, m6, m7, and m11. They were run on every file they apply to, so there are 16 runs. The runs `m5b` to `m5e`, `m6b` to `m6d`, `m7b` to `m7d`, `m11b`, and `m11c` go beyond the strategy.
- The `--assert-lazy` script run is not part of the strategy for these mutations. The mutations change source text only, and the build `bundle-phase3` does not change. A script run on it would repeat the Task 3.6 result, so it did not run.
- No Phase 3 mutation edits `student-xp-velocity-chart.tsx`. The strategy edits only `student-xp-velocity.tsx` (m11).

## Result

Caught 16 of 16 runs. Survived 0.

| ID | Mutation (applied edit) | Failed tests (test file :: test name) | Totals (failed / passed) | Popup test | Verdict |
|---|---|---|---|---|---|
| m5a | `rating-popup.tsx`: `import Rating from "@mui/material/Rating"` to `import { Rating } from "@mui/material"` | `lb4-lb6-static-imports` :: `components/rating-popup.tsx exists and has no bare @mui/material import` | 1 / 143 | 2 passed | CAUGHT (named file); popup test stays green |
| m5b | Same edit in `lesson/practics/lesson-saq.tsx` | `lb4-lb6-static-imports` :: `components/lesson/practics/lesson-saq.tsx exists and has no bare @mui/material import` | 1 / 143 | 2 passed | CAUGHT (named file) |
| m5c | Same edit in `article-showcase-card.tsx` | `lb4-lb6-static-imports` :: `components/article-showcase-card.tsx exists and has no bare @mui/material import` | 1 / 143 | 2 passed | CAUGHT (named file) |
| m5d | Same edit in `stories-showcase-card.tsx` | `lb4-lb6-static-imports` :: `components/stories-showcase-card.tsx exists and has no bare @mui/material import` | 1 / 143 | 2 passed | CAUGHT (named file) |
| m5e | `rating-popup.tsx`: `import Stack from "@mui/material/Stack"` to `import { Stack } from "@mui/material"` | `lb4-lb6-static-imports` :: `components/rating-popup.tsx exists and has no bare @mui/material import`; `rating-popup.tsx imports Stack from its MUI subpath` | 2 / 142 | 2 passed | CAUGHT (named file) |
| m6a | Add `import { assign } from "lodash"` at the top of `locales/en.ts` | `lb4-lb6-static-imports` :: `locales/en.ts exists and has no lodash import` | 1 / 143 | 2 passed | CAUGHT (named file) |
| m6b | Add `import { filter } from "lodash"` to `phase4-vocabulary-collection.tsx` | `lb4-lb6-static-imports` :: `components/lesson/phases/phase4-vocabulary-collection.tsx exists and has no lodash import` | 1 / 143 | 2 passed | CAUGHT (named file) |
| m6c | Same edit in `manage-tab.tsx` | `lb4-lb6-static-imports` :: `components/manage-tab.tsx exists and has no lodash import` | 1 / 143 | 2 passed | CAUGHT (named file) |
| m6d | Same edit in `vocabulary/tab-manage.tsx` | `lb4-lb6-static-imports` :: `components/vocabulary/tab-manage.tsx exists and has no lodash import` | 1 / 143 | 2 passed | CAUGHT (named file) |
| m7a | Phase 4: `(wordList ?? []).filter(` to `wordList.filter(` | `lb5-lodash-parity` :: `source uses null-safe native filter and includes forms`; `lb4-lb6-static-imports` :: `phase4-vocabulary-collection.tsx uses the native array replacement` | 2 / 142 | 2 passed | CAUGHT (named file) |
| m7b | Phase 4: `(data?.items ?? []).includes(` to `data?.items?.includes(` | `lb5-lodash-parity` :: `source uses null-safe native filter and includes forms`; `lb4-lb6-static-imports` :: `phase4-vocabulary-collection.tsx uses the native includes replacement` | 2 / 142 | 2 passed | CAUGHT (named file) |
| m7c | `manage-tab.tsx`: `(data.sentences ?? []).filter(` to `data.sentences.filter(` | `lb5-lodash-parity` :: `source uses null-safe native filter and includes forms`; `lb4-lb6-static-imports` :: `manage-tab.tsx uses the native array replacement` | 2 / 142 | 2 passed | CAUGHT (named file) |
| m7d | `tab-manage.tsx`: `(data.vocabularies ?? []).filter(` to `data.vocabularies.filter(` | `lb5-lodash-parity` :: `source uses null-safe native filter and includes forms`; `lb4-lb6-static-imports` :: `tab-manage.tsx uses the native array replacement` | 2 / 142 | 2 passed | CAUGHT (named file) |
| m11 | `student-xp-velocity.tsx`: add `import { LineChart } from "recharts"` (unused) | `lb-closure-scan` :: `S5: the XP widget and dashboard content have no value edge to recharts` | 1 / 143 | 2 passed | CAUGHT by S5 alone |
| m11b | `student-xp-velocity.tsx`: add an unused static `import StaticXpChart from "./student-xp-velocity-chart"` | `lb-closure-scan` :: `S5: the XP chart module exists and only the widget imports it dynamically` | 1 / 143 | 2 passed | CAUGHT by S5 alone |
| m11c | `student-xp-velocity.tsx`: `ssr: false` to `ssr: true` in the chart `dynamic()` call | `lb2-dynamic-options` :: `the XP velocity chart dynamic() call has ssr: false` | 1 / 143 | 2 passed | CAUGHT (named file) |

## Findings

- No mutation survived, so no assertion is missing for these edits.
- The edited `rating-popup-local-state.test.tsx` passed its 2 tests in all 16 runs, including the runs that restore the barrel import (m5a and m5e). This is what the strategy requires: the popup test guards behavior, and the static test guards the import form.
- m7a to m7d fail two tests each. The strategy names `lb5-lodash-parity`; the source checks of `lb4-lb6-static-imports` also catch them. This does not weaken the check.
- m11 fails `lb-closure-scan` only, as the strategy requires. m11b also fails S5 only: the render test `lb3-xp-velocity-chart` does not see an unused static import, because it does not change the DOM. S5 is the only test for it.
- m11c fails `lb2-dynamic-options` only. The render test cannot see `ssr`, as `test-strategy.md` section 12 says.
- Evidence class of every catch: static source test or closure scan. None proves the bytes. The bytes come from the Task 3.6 measurement.
