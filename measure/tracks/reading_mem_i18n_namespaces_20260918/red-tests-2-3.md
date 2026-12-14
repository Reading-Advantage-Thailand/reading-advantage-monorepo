# Red record: Task 2.3 (Reading runtime coverage)

Track `reading_mem_i18n_namespaces_20260918`. Phase: `Phase 2: Reading Advantage`. Date: 2026-12-14.

## Red command

```bash
/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces'
```

Exit code: 1. The source and scan suites passed. The provider suite had one expected failing assertion and 58 passing assertions.

## Failing test and first failure line

| Test | First failure line | Expected behavior missing |
|---|---|---|
| `identifies the lesson route and prefix` | `Expected substring: "student/lesson/[articleId]"; Received string: "MISSING_MESSAGE: pages.student.lessonPage (cn)"` | The missing-`pages` fixture gets only the generic next-intl error. The diagnostic does not identify its route. |

This is the required Red failure. A generic next-intl error does not satisfy the route-aware diagnostic contract.

## New assertions that pass at Red

| Test | Red result | Mutation evidence expected in Task 2.4 |
|---|---|---|
| `rejects conflicting leaves` | Passes against the current merge implementation. | `conflict` makes the test merge overwrite the differing leaf without throwing. |
| `matches the exact route subset in <locale>` | Passes against the current nested provider chain, including the control locale and time zone. | `chain` separately adds an extra leaf and changes a copied context time zone. |
| `matches the full catalogue in <locale>` | Passes against the current full-catalogue control. | `control` removes a group from the copied control tree. |
| `retains parent siblings` | Passes against the current merge implementation. | `merge` replaces inherited siblings under a shared parent. |
| `matches the control on recorded locale gaps` | Passes for the exact Reading `cn` path `pages.student.lessonPage.audio unavailable`; control and split probes return the same error and fallback text. | `gap` adds English fallback text at that exact missing path in a copied split context. |

The locale-gap assertion reads the exact path recorded in `inventory.md`. It does not compare a count.
The full-control test still renders the complete effective catalogue.
The negative missing-`pages` fixture exists only inside the test.

## Additional verification

| Command | Result |
|---|---|
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage check-types'` | Exit 0. |
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage exec eslint __tests__/i18n-namespaces/providers.test.tsx test-support/i18n-namespaces/mutation-fixtures.ts'` | Exit 0. |

## Test commit

Commit `d2d3c16d4cec41d98cca85139024768ff96799b4` adds the Reading provider tests and mutation fixture cases.
Commit `968386297150d4bca88e8fd8a16e975c8833194e` refines the assertion names and recorded evidence. Neither commit changes production code.

## Retry: corrected capture and exact mutation titles

The two reported defects were present.

1. The capture used `originalChain(locale)`, which provides only the root boundary. `measure.mjs` measures each route's `chain` and rejects boundary count mismatches. The capture now reads each route chain from real `LocaleProvider` elements and records one messages prop per layout.
2. The parameterized test names included locale suffixes. The mutation table and `mutations.mjs` require the exact titles. Both tests now use one exact title and loop through every locale internally. Their failure errors name the locale.

Test commit: `5c4561ff8e726871792d24da15695dfc76f9f05a`.

| Command | Result |
|---|---|
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces components/providers'` | Exit 0; 4 suites and 55 tests passed. |
| Capture: `I18N_CAPTURE_DIR="$PWD/$T" /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/providers'`; then unset `I18N_CAPTURE_DIR` | Exit 0; 1 suite and 21 tests passed. |
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'T=measure/tracks/reading_mem_i18n_namespaces_20260918; node "$T/measure.mjs" --assert-groups --app reading'` | Exit 0; exact groups passed in all locales. The report checked 475 cases and 165 student-chain cases. |
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'T=measure/tracks/reading_mem_i18n_namespaces_20260918; node "$T/measure.mjs" --compare --app reading'` | Exit 0; T-3 holds, no case grows in raw or gzip bytes. |
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'T=measure/tracks/reading_mem_i18n_namespaces_20260918; node "$T/mutations.mjs" --run reading chain'` | Exit 0; normal run passed; only `matches the exact route subset` failed under the hook. |
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'T=measure/tracks/reading_mem_i18n_namespaces_20260918; node "$T/mutations.mjs" --run reading control'` | Exit 0; normal run passed; only `matches the full catalogue` failed under the hook. |
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage check-types'` | Exit 0. |
| `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --dir apps/reading-advantage exec eslint __tests__/i18n-namespaces/providers.test.tsx'` | Exit 0. |

The first `measure.mjs` invocation omitted the shell-local `T` assignment and exited 1 with `Cannot find module '/measure.mjs'`. The two corrected invocations above exited 0.


## Review 2 remediation

Run `11251` covered the Phase 2 test findings. Commits `66da080b0c6308dff846552c05de6ce9118f483f`, `3d447a3417eb69d097bfabd468a39329345ae91f`, and `c6b70de3f20eff341c7ce963d6d6f459d07bc410` contain the Reading-only test corrections. No production source changed.

| Finding | Disposition |
|---|---|
| A2-1 | Fixed the partition assertion. It selects the mapped side and reconstructs the locale against the independent complement. |
| A2-2 | Fixed student selection checks. They require `pages.student` and `pages.teacher.AssignmentPage`, and reject the admin and system groups. |
| A2-3 | Fixed production-scan coverage. It checks unresolved sites and maps client prefixes to chains, with the whole-catalogue wrapper handled explicitly. |
| A2-4 / C2-1 | Fixed by rendering the real sign-in, locale-switcher, and rating consumers against split and full-control providers. |
| C2-2 | Fixed locale-gap coverage. It reads reachable gaps from inventory and probes each exact path with a deep-merged mutation. |
| Minors | Corrected scanner fixture API usage, rating path expectations, server/client comparisons, and the auth-client test mock. The added locale fixture uses English text. |

| Command | Result |
|---|---|
| `pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces components/providers` | Exit 0; 4 suites and 57 tests passed. |
| `I18N_CAPTURE_DIR="$PWD/$T" pnpm --dir apps/reading-advantage exec jest --runInBand i18n-namespaces/providers` | Exit 0; 1 suite and 22 tests passed. |
| `node "$T/measure.mjs" --assert-groups --app reading` | Exit 0; 475 cases checked, including 165 student-chain cases. |
| `node "$T/measure.mjs" --compare --app reading` | Exit 0; T-3 holds for each locale. |
| `node "$T/mutations.mjs" --run reading <row>` for all 19 Reading rows | Exit 0 per row; each named title failed only under its mutation at pinned candidate `05a2b450f1f226e953be4fac289c5d99c65c3be5`. |
| `node "$T/mutations.mjs" --check reading` | Exit 0; 19 rows valid at pinned candidate `05a2b450f1f226e953be4fac289c5d99c65c3be5`. |
| `pnpm --dir apps/reading-advantage exec jest --runInBand` | Exit 0; 242 suites and 1,950 tests passed; 14 suites and 14 tests skipped. |
| `pnpm --dir apps/reading-advantage check-types` | Exit 0. |
| `pnpm --dir apps/reading-advantage exec eslint __tests__/i18n-namespaces/providers.test.tsx __tests__/i18n-namespaces/source.test.ts components/providers/locale-provider.test.tsx` | Exit 0. |

The combined `i18n-namespaces` command count differs from an earlier plan entry. It ran 51 tests, not 55. The combined `i18n-namespaces components/providers` command ran 57 tests. No plan count was changed for this discrepancy.

The first full-suite run reported runtime environment guard messages for PostgreSQL variables, then completed with exit 0. No database was named or accessed.

### Pinned mutation proof

The shared `HEAD` moved while Phase 3 sessions committed. The mutation rows ran in a detached worktree pinned at `05a2b450f1f226e953be4fac289c5d99c65c3be5`. The worktree used symlinks to the main checkout's existing `node_modules` directories. Focused Jest passed there with 4 suites and 57 tests. The capture command passed with 1 suite and 22 tests. `measure.mjs --assert-groups --app reading` checked 475 cases, including 165 student-chain cases. `measure.mjs --compare --app reading` reported that T-3 holds for all locales.

The restricted proof command compared the pinned SHA with main `HEAD` for `apps/reading-advantage`, `packages`, `measure.mjs`, `mutations.mjs`, and `tooling.test.mjs`. It exited 0 and printed no diff. The separate inventory stat showed 32 insertions and 3 deletions. inventory.mjs is outside the mutation inputs: it builds the walk matrix only (Primary-only change in 6aaffabac).

All 19 rows passed `mutations.mjs --run` and `mutations.mjs --check` exited 0 at the pinned SHA. The JSON evidence was copied from the worktree and committed at `c15e60450d3f39148a18c95cbbf2621c39bbd00b`. The worktree was removed, and `git worktree prune` exited 0.

## Review round 3 remediation

Run `11251`, round 3. `phase_base_sha` is `b7462b25d9ea88eab0366e744d07e64437b39533`.
The role began at `538f905437449b7e7f5b2483c34d5bc34962d7f0`.
Only Reading tests and Measure evidence changed. No production source changed.

| Guard | Test coverage |
|---|---|
| `checks every client hook site against its route control` | Reads inventory. It probes every reachable client path, route chain, and locale. It derives ICU arguments and compares text and errors. |
| `renders shared and unscoped consumers like the full control` | Renders `UserSignInForm`, `LocaleSwitcher`, and both `RatingPopup` targets through route providers. It opens the locale menu and checks `English` on both sides. |
| `renders assignment and role navigation consumers against route controls` | Renders `AssignDialog`, the exceptional sign-in error state, `AppLayout`, and `UserAccountNav` for student, teacher, and admin roles. |
| `keeps sibling layout messages isolated across same-locale renders` | Resolves the student chain before the teacher chain. It compares each result with its own route selection. |
| `excludes server translations` | Iterates every layout with server-only prefixes. The assertion does not stop after the first layout. |

No mutation rows were added. The plan table does not list the inventory, consumer, sibling, or LocaleSwitcher guards.
The existing `server` row covers the all-layout server exclusion test.

| Command | Result |
|---|---|
| Focused Jest: `i18n-namespaces components/providers` | Exit 0; 4 suites and 60 tests passed. |
| Reading capture: `i18n-namespaces/providers` with `I18N_CAPTURE_DIR` | Exit 0; 25 tests passed. The capture keeps one boundary per layout. |
| `measure.mjs --assert-groups --app reading` | Exit 0; 475 cases passed, including 165 student-chain cases. |
| `measure.mjs --compare --app reading` | Exit 0; no route grew in raw or gzip bytes. |
| Full Reading Jest | Exit 0; 242 suites and 1,953 tests passed; 14 suites and 14 tests skipped. |
| Changed-test eslint | Exit 0. |
| Reading `check-types` | Exit 0. |
| Inventory probe with all route alternatives | Exit 0; reachable client hook paths matched route controls. |
| All 19 Reading mutation rows and `--check reading` | Exit 0 at `dcaf583debb1d6da2204cca1db12ec45cab1dcb3`. |

### Temporary breakage proofs

Run `11251` authorized temporary production mutations in the main checkout. Each proof changed `apps/reading-advantage/i18n/namespaces.ts`, ran one focused Jest test, then copied the saved original file back. No production mutation was committed.

| Guard or consumer | Temporary break | Focused command | Failing test and first failure line | Restored |
|---|---|---|---|---|
| Inventory-derived probe loop | Removed `components.activityCharts` from `(system)/system`. | `jest --runInBand i18n-namespaces/providers --testNamePattern="checks every client hook site against its route control"` | `checks every client hook site against its route control` — `locale en, route system/dashboard (root -> (system)/system), site components/dashboard/activity-charts.tsx:236:6772, path components.activityCharts.events.activity: split differs from control` | Yes |
| `AssignDialog` | Removed `pages.teacher.AssignmentPage` from `(student)/student`. | `jest --runInBand i18n-namespaces/providers --testNamePattern="renders assignment and role navigation consumers against route controls"` | `renders assignment and role navigation consumers against route controls` — `expect(received).toEqual(expected) // deep equality` | Yes |
| `AppLayout` | Removed `components.mainNav` from `(teacher)/teacher`. | `jest --runInBand i18n-namespaces/providers --testNamePattern="renders assignment and role navigation consumers against route controls"` | `renders assignment and role navigation consumers against route controls` — `expect(received).toEqual(expected) // deep equality` | Yes |
| `UserAccountNav` | Removed `components.userAccountNav` from `(student)/student`. | `jest --runInBand i18n-namespaces/providers --testNamePattern="renders assignment and role navigation consumers against route controls"` | `renders assignment and role navigation consumers against route controls` — `expect(received).toEqual(expected) // deep equality` | Yes |
| Sign-in error handler | Removed `components.signInError` from `(auth)/auth`. | `jest --runInBand i18n-namespaces/providers --testNamePattern="renders assignment and role navigation consumers against route controls"` | `renders assignment and role navigation consumers against route controls` — `expect(received).toEqual(expected) // deep equality` | Yes |
| `RatingPopup` | Removed `components.rate` from `(student)/student`. | `jest --runInBand i18n-namespaces/providers --testNamePattern="renders shared and unscoped consumers like the full control"` | `renders shared and unscoped consumers like the full control` — `expect(received).toEqual(expected) // deep equality` | Yes |
| `UserSignInForm` | Removed `pages.signInForm` from `(auth)/auth`. | `jest --runInBand i18n-namespaces/providers --testNamePattern="renders shared and unscoped consumers like the full control"` | `renders shared and unscoped consumers like the full control` — `expect(received).toEqual(expected) // deep equality` | Yes |
| LocaleSwitcher pointer interaction | Removed `components.localeSwitcher` from `(student)/student`. | `jest --runInBand i18n-namespaces/providers --testNamePattern="renders shared and unscoped consumers like the full control"` | `renders shared and unscoped consumers like the full control` — `expect(received).toEqual(expected) // deep equality` | Yes |
| Sibling transition | Removed `components.aiInsights` from `(teacher)/teacher`. | `jest --runInBand i18n-namespaces/providers --testNamePattern="keeps sibling layout messages isolated across same-locale renders"` | `keeps sibling layout messages isolated across same-locale renders` — `expect(received).toEqual(expected) // deep equality` | Yes |
| Server-only exclusion: `(auth)/auth` | Added `pages.signInPage` to the client entry. | `jest --runInBand i18n-namespaces/source --testNamePattern="excludes server translations"` | `excludes server translations` — `expect(received).not.toContain(expected) // indexOf` | Yes |
| Server-only exclusion: `(index)` | Added `components.footer` and `components.loginButton` in separate runs. | `jest --runInBand i18n-namespaces/source --testNamePattern="excludes server translations"` | `excludes server translations` — `expect(received).not.toContain(expected) // indexOf` for both runs. | Yes |
| Server-only exclusion: `(student)/settings` | Added `pages.settingsUserProfile` to the client entry. | `jest --runInBand i18n-namespaces/source --testNamePattern="excludes server translations"` | `excludes server translations` — `expect(received).not.toContain(expected) // indexOf` | Yes |
| Server-only exclusion: `(system)/system` | Added `components.articleCard` to the client entry. | `jest --runInBand i18n-namespaces/source --testNamePattern="excludes server translations"` | `excludes server translations` — `expect(received).not.toContain(expected) // indexOf` | Yes |
| Server-only exclusion: `(teacher)/teacher` | Added `components.articleCard` to the client entry. | `jest --runInBand i18n-namespaces/source --testNamePattern="excludes server translations"` | `excludes server translations` — `expect(received).not.toContain(expected) // indexOf` | Yes |

The first `AppLayout` mutation passed because its test supplied an empty navigation list. That list did not render a translated navigation label. The test now supplies the `home` label, and the same temporary break fails at the named assertion. Test fix commit: `6ae5d0532d8288f1d38e00d0a74dd88f85d6f2b3`.

The listed commands ran through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c`. Every proof exited 1 at the named assertion. The source file was restored after every run. The namespace suite, Reading type check, and changed-test eslint passed after the test fix.

The final production diff check was `git diff --stat -- apps/reading-advantage packages`. It showed no Reading production changes. It showed existing unrelated edits in five `packages/advantage-play-kit-3d/src/` files; those edits were preserved.
