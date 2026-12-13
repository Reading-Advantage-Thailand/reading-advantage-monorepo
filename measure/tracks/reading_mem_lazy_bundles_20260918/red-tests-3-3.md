# Red record: Task 3.3 (MUI Rating and lodash imports)

Track: `reading_mem_lazy_bundles_20260918`. Date: 2026-12-14.

## Red command

`/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage exec jest __tests__/lazy-bundles __test__/rating-popup-local-state.test.tsx'`

Exit code: 1. The run found 15 expected failures and 129 passes across 12 suites and 144 tests. The 119 earlier lazy-bundle tests passed. The popup test passed both assertions.

| Test ID | Rule | Result at the unchanged source | Expected value source |
|---|---|---|---|
| `lb4-lb6-static-imports`: `lesson-saq.tsx` has no bare MUI barrel import and imports Rating by subpath | LB-4 | Fails: the file imports `Rating` from `@mui/material`. | Spec FR-4; strategy section 2; the named source file |
| `lb4-lb6-static-imports`: `rating-popup.tsx` has no bare MUI barrel import and imports Rating by subpath | LB-4 | Fails: the file imports `Rating` and `Stack` from `@mui/material`. | Spec FR-4; strategy section 2; the named source file |
| `lb4-lb6-static-imports`: `article-showcase-card.tsx` has no bare MUI barrel import and imports Rating by subpath | LB-4 | Fails: the file imports `Rating` from `@mui/material`. | Spec FR-4; strategy section 2; the named source file |
| `lb4-lb6-static-imports`: `stories-showcase-card.tsx` has no bare MUI barrel import and imports Rating by subpath | LB-4 | Fails: the file imports `Rating` from `@mui/material`. | Spec FR-4; strategy section 2; the named source file |
| `lb4-lb6-static-imports`: `rating-popup.tsx` imports Stack from its subpath | LB-4 | Fails: `Stack` comes from the barrel. | Spec FR-4; strategy section 2 |
| `lb4-lb6-static-imports`: phase 4 file has no lodash import | LB-5 | Fails: it imports `filter` and `includes` from lodash. | Spec FR-5; the Dropped table excludes other files, not this student route |
| `lb4-lb6-static-imports`: `manage-tab.tsx` has no lodash import | LB-5 | Fails: it imports `filter` from lodash. | Spec FR-5; strategy section 2 |
| `lb4-lb6-static-imports`: `tab-manage.tsx` has no lodash import | LB-5 | Fails: it imports `filter` from lodash. | Spec FR-5; strategy section 2 |
| `lb4-lb6-static-imports`: `locales/en.ts` has no lodash import | LB-6 | Fails: it imports unused `assign` from lodash. | Spec FR-6 and LB-6; strategy section 2 |
| `lb4-lb6-static-imports`: phase 4 file uses native `filter` | LB-5 | Fails: it calls lodash `filter(wordList, ...)`. | Spec FR-5; strategy sections 2 and 5 |
| `lb4-lb6-static-imports`: `manage-tab.tsx` uses native `filter` | LB-5 | Fails: it calls lodash `filter(data.sentences, ...)`. | Spec FR-5; strategy sections 2 and 5 |
| `lb4-lb6-static-imports`: `tab-manage.tsx` uses native `filter` | LB-5 | Fails: it calls lodash `filter(data.vocabularies, ...)`. | Spec FR-5; strategy sections 2 and 5 |
| `lb4-lb6-static-imports`: phase 4 file uses native null-safe `includes` | LB-5 | Fails: it calls lodash `includes(data?.items, ...)`. | Spec FR-5; strategy sections 2 and 5 |
| `lb4-lb6-static-imports`: callbacks use the local `update_score` types | SR3-2 / FR-5 | Fails: both lodash callbacks are untyped in the source. | Spec FR-5 type probe and strategy section 2 |
| `lb5-lodash-parity`: source uses null-safe native array forms | LB-5 | Fails: phase 4 still calls lodash. | Spec FR-5; strategy sections 2, 4, and 5 |

The other eight checks pass. They confirm the exact source-file lists and compare native array behavior with lodash for `undefined`, empty arrays, and populated arrays.

## Popup mock edit

The test mock now targets `@mui/material/Rating` and `@mui/material/Stack`. Both factories export `default` and set `__esModule: true`. No assertion changed.

```diff
-jest.mock("@mui/material", () => ({
-  Rating: ({ value, onChange, readOnly, precision }: {
+jest.mock("@mui/material/Rating", () => ({
+  __esModule: true,
+  default: ({ value, onChange, readOnly, precision }: {
...
-  Stack: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
+}));
+
+jest.mock("@mui/material/Stack", () => ({
+  __esModule: true,
+  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
 }));
```

Evidence: before the test edit, the popup test passed 2/2 assertions with the barrel imports. After the edit, it passed 2/2 while source imports still used the barrel. With the temporary correct subpath imports, it passed as part of the 144/144 run. Mutation m5 restored the barrel import; the static test failed and the popup test stayed green.

## Temporary correct implementation

The local-only patch changed the four Rating importers to `@mui/material/Rating`, and changed `Stack` in `rating-popup.tsx` to `@mui/material/Stack`. It removed lodash from the three student-route files and from `locales/en.ts`.

The three route replacements used `(wordList ?? []).filter(...)`, `(data.sentences ?? []).filter(...)`, and `(data.vocabularies ?? []).filter(...)`. Phase 4 used `(data?.items ?? []).includes(...)`. The two update-score callbacks used `Sentence & { update_score?: boolean }` and `Vocabulary & { update_score?: boolean }`.

The targeted command passed: 12 suites, 144 tests, 0 failures. App `check-types` exited 0 with no TypeScript diagnostics. These source edits were restored before the Red commit.

## Mutation proof

Each mutation was applied to that temporary patch, tested, and restored. Every mutation failed a named check.

| Mutation | Command result | Named failing test |
|---|---|---|
| m5: restore the MUI barrel import in `rating-popup.tsx` | Exit 1 | `lb4-lb6-static-imports`: `rating-popup.tsx` has no bare barrel import; Stack subpath |
| m6: restore `import { assign } from "lodash"` in `locales/en.ts` | Exit 1 | `lb4-lb6-static-imports`: `locales/en.ts` has no lodash import |
| m7: change phase 4 `(wordList ?? []).filter` to `wordList.filter` | Exit 1 | `lb5-lodash-parity`: source uses null-safe native array forms |
| m8: change phase 4 `(data?.items ?? []).includes` to `data?.items?.includes` | Exit 1 | `lb5-lodash-parity`: source uses null-safe native array forms |
| m9: restore a lodash import in `manage-tab.tsx` | Exit 1 | `lb4-lb6-static-imports`: `manage-tab.tsx` has no lodash import |

## Other checks

- Targeted ESLint on both new tests and the edited popup test: exit 0.
- App `check-types` on the final Red tree: exit 0, no diagnostics.
- No source file under `components/`, `locales/`, or `app/` remains changed.
