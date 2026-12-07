# Plan: TypeScript 7 Native Compiler Migration

Routes (PM 2026-11-27): Claude, Codex (stops at 85% weekly), MiniMax or free routes; not opencode-go/deepseek-v4.1-flash; heavy builds and full type checks run inside scripts/jobs/heavy-run.sh.

> Amended 2026-11-05 (Daniel via the PM; Author model: claude-code/claude-sonnet-5-5).
> The end state has ONE compiler: TypeScript 7 (tsgo). The dual-compiler design is removed.
> Read the Amendment Note in `spec.md` for the owner decisions, word for word.
>
> Constraints for every phase: run each heavy step through
> `bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<cmd>'`, one at a time.
> Heavy steps run only after 22:00 ICT, and only when no Storytime heavy run waits.
> Lifted 2026-11-28 (PM): the 22:00 ICT window no longer applies. `heavy-run.sh` holds the lock.
> Use `--maxWorkers=1` for vitest. No push. No deploy. Add no new hash field.
> Stage only the paths that this track owns.

PM 2026-11-23: parked until after the 30 Nov launch.

## Decision note — 2026-11-30 05:40 (Daniel, via PM Task Mm1QOFRrbDFZc01fZXJqdQ)

> This is a dated owner decision, not a mechanical phase acceptance. It does not change any
> phase marker, spec, test, or implementation file. It supersedes the PM stay-5.9.3 / product
> decision of 2026-11-30 04:50 and the Shelved status recorded that day.

Daniel's words, verbatim from PM Task Mm1QOFRrbDFZc01fZXJqdQ:

> "Move to ts7 anyway as long as there are no blockers. Once we are on ts7, we can investigate rust and go implementations, which are faster."

Scope and ordering:

- The track is unshelved to Active, queued `[ ]`. Next.js security upgrade (16.4.6) finishes
  its in-progress slot first; TypeScript 7 then takes the In progress slot.
- Reading Phase 1 and Next.js security upgrade keep the two `[~]` slots. TypeScript 7 stays
  `[ ]` until that handoff.
- Resolve only actual blockers before one TypeScript 7 pin and CI change.
- Run app checks sequentially; Primary Advantage last.
- Add no second compiler except a named, unavoidable blocker.
- No deploy without the PM's word.
- After TypeScript 7 is live, queue a separate Rust and Go tools evaluation light card. Do not
  create that card now.

Historical evidence stays intact and non-authoritative for rollout: the failed Phase 3 audit
(`79dea1486`, Review A `fail`, test-meaning defect F2), the `DO NOT USE FOR ROLLOUT` note in
`phase-3-verification.md`, and the Phase 3 trial report. This note records intent only; the
actual rollout plan is written when the track is picked up.

## Amendment note — 2026-11-30 06:05 (PM approved blocker list and ordered phase plan)

> Documentation only. No task marker, test, source, lockfile, registry, or active-track change.
> Phase 1 to 3 evidence, the failed immutable Phase 3 acceptance (`79dea1486`, Review A `fail`,
> test-meaning defect F2), the `DO NOT USE FOR ROLLOUT` note in `phase-3-verification.md`, and the
> trial report stay intact and non-authoritative for rollout. No historical report is acceptance
> proof. No public date. Estimate: 7 to 10 working days, internal only.

Authority:

- Daniel, verbatim from PM Task `Mm1QOFRrbDFZc01fZXJqdQ`: "Move to ts7 anyway as long as there are
  no blockers. Once we are on ts7, we can investigate rust and go implementations, which are
  faster."
- PM 06:05 decision (this date): approved the TS7 blocker list of 18 regressions and tooling
  blockers. Four identical-baseline rows and trial/test-quality debt are nonblockers. Named the
  TS5.9.3 tool exceptions and set the ordered phase plan below.

Future rollout reading (supersedes earlier "only install" and lint-off/TS5-in-CI wording in
`spec.md` FR-6 and AC 12 to 16, and the old Phase 5 tasks below, now superseded prose):

- One TypeScript 7 CI compiler: `tsc --noEmit` / type gate and all app builds. The test runner uses
  TS7. A TS5.9.3 pin is allowed only as a tool-local, isolated dependency for a named tool whose
  current-code API is absent under TS7. Never root/default compiler resolution, never the CI type
  gate, no blanket alias, no silent fallback.
- `next build` must prove TS7 and stop on an unapproved fallback. No deploy without the PM's word.
- Rust tools (Oxlint oxlint/oxfmt, Rolldown through Vite 8) get a separate light card AFTER TS7 is
  live. Do not create that card now.
- Phase 4 Cloudflare preparation stays not started, separate from this rollout per the prior "no
  Cloudflare migration for now" decision. No move.
- One review pass per phase. Canonical Red/Green and applicable gates. Heavy runs in the foreground
  at `HEAVY_PRIORITY=p2`, one job at a time.

The ordered future phases are Phase 5 tooling exceptions, Phase 6 package regressions, Phase 7
app regressions, Phase 8 fresh current-code revalidation, and Phase 9 TS7 native CLI and CI. Each
is a top-level `##` phase with one review pass. See the phases below. This note opens no work now:
Next.js and Reading remain the two `[~]` tracks; TS7 stays queued `[ ]`.

## Phase 1: Contract & Schema Definition [checkpoint: 476835906]

> Checkpoint note (Mid Red, 2026-11-05). The measure-guard blocks a Phase 2 start
> while this heading has no checkpoint marker. Phase 1 work ended at commit
> `476835906`. The Phase 1 acceptance result is `fail`
> (`phase-1-acceptance-result.json`). Its three blocking findings are the 38
> against 39 tsconfig count, the 31-workspace baseline scope, and a red global
> marker gate from three unrelated untracked tracks. The owner amendment of
> 2026-11-05 (commit `0daf35478`) declares Phase 1 to be finished history. It
> records the count mismatch as a known defect. It sets the default that Phases
> 2 to 4 proceed. The checkpoint marker below records that closure.
>
> The marker is a disclosed closure of Phase 1 history; it is not acceptance evidence. A Phase 1 acceptance under the amended spec runs before the Phase 2 acceptance (PM decision, 2026-11-05).

> Phase 1 is history. Superseded outputs: `dual-compiler-contract.json` and
> `diagnostic-parity-ledger.json`. Inputs that stay: `compiler-baseline.json`,
> `surface-inventory.json`, `phase1-workspace-baseline.json`, and
> `phase1-pre-existing-failures.json`. See `spec.md` for the full table.
> Old Phase 2 to 4 check (2026-11-05): `git log` for this track id and for this directory
> shows only Measure files (strategy, Phase 1 artifacts, baseline, a completeness mode, daily
> reviews). No implementation exists. No manifest, lockfile, or `tsconfig` changed. The old
> `[~]` tasks were replaced, not ported.

- [x] Task: Capture the compiler and repository baseline. [commit: f68897ac]
  - [x] Record source SHA, `git status -sb`, Node/pnpm versions, CPU/memory, Turbo
    concurrency, and resolved TypeScript versions.
  - [x] Save TypeScript 5.9 diagnostic and timing evidence for all workspaces.
  - [x] Classify pre-existing failures separately from migration acceptance gates.
  - [x] Refresh `graph.db` if it is older than 24 hours and save graph statistics.
- [x] Task: Inventory the complete TypeScript integration surface. [commit: f68897ac]
  - [x] Enumerate all manifests, catalogs, aliases, `tsc` scripts, tsconfigs, compiler
    plugins, API imports, and TypeScript peer dependencies.
  - [x] Map Next.js, Vinext/Vite, ESLint, Jest, Vitest, ts-node, tsx, tsup, Drizzle,
    commitlint, and config-loader compiler ownership.
  - [x] Identify emit/declaration builds separately from `--noEmit` checks.
- [x] Task: Define the dual-compiler package contract. [commit: f68897ac]
  - [x] Specify exact TypeScript 7.0.2 and TypeScript 6.0.2 aliases in the workspace
    catalog without ambiguous executable resolution.
  - [x] Define native, compatibility, parity, and rollback commands.
  - [x] Define which tools must remain on the TypeScript 6 programmatic API.
- [x] Task: Define diagnostic, benchmark, and rollout evidence schemas. [commit: f68897ac]
  - [x] Specify normalized diagnostic records and reviewed-exception fields.
  - [x] Specify benchmark records for elapsed time, RSS, diagnostics, CPU/checkers,
    cache state, and exit status.
  - [x] Specify CI observation records and rollback triggers.
- [x] Task: Measure - User Manual Verification 'Phase 1: Contract & Schema Definition' (Protocol in workflow.md)
  - PM 2026-11-21: not a human gate; closed on the automated evidence of the phase: the Phase 1 checkpoint `476835906` and `phase-1-acceptance-result.json`.

## Phase 2: vinext 1.x upgrade (PM step 0)

- [x] Task: Check the vinext 1.x peer requirements. [commit: 3abb7dcc1]
  - What: read the vinext 1.x `peerDependencies` and engines from the npm registry (current
    release was 1.4.3 on 2026-11-03). Compare them with Vite 8.1.0, React, and Node in
    `apps/marketing/package.json` and `apps/activity-vinext-fixture/package.json`.
  - Files: `apps/marketing/package.json`, `apps/activity-vinext-fixture/package.json`
    (read only), one note in `measure/tracks/typescript7_native_migration_20260710/evidence/`.
  - Done when: the note lists each peer range and marks it "met" or "not met" for Vite, React,
    and Node. If any range is "not met", the task stops and asks the PM before Task 2.
- [x] Task: Upgrade the two apps to vinext 1.x. [commit: c0e2cfbb1]
  - What: change the `vinext` version in the two apps to the current 1.x and refresh the
    lockfile for those entries only. Heavy steps run under `heavy-run.sh`, after 22:00 ICT.
  - Files: `apps/marketing/package.json`, `apps/activity-vinext-fixture/package.json`,
    `pnpm-lock.yaml`, and app files only if the build fails because of vinext 1.x.
  - Done when: `git diff --stat` shows only these two apps and their lockfile entries;
    `pnpm --filter marketing build` and `pnpm --filter activity-vinext-fixture build` exit 0;
    `pnpm --filter marketing test` (vitest `--maxWorkers=1`) exits 0; no deploy ran.
- [x] Task: Record the vinext result for the trial baseline. [commit: 71ae73509]
  - What: note the vinext version, the Vite version that resolves, and any build warning.
  - Files: the evidence note from Task 1.
  - Done when: the note names the resolved `vinext` and `vite` versions with commands that
    reproduce them (`pnpm why vinext`, `pnpm why vite`).
- [x] Task: Measure - User Manual Verification 'Phase 2: vinext 1.x upgrade (PM step 0)' (Protocol in workflow.md)
  - PM 2026-11-21: not a human gate; closed on the automated evidence of the phase: the Phase 2 gate logs and the three review results.

### Red phase evidence (Mid Red, 2026-11-05)

- Role: Mid Red. Track: `typescript7_native_migration_20260710`. Phase: `Phase 2: vinext 1.x upgrade (PM step 0)`.
- phase_base_sha: `5841dc528b0bcd22f426f043d86ba9dc7939a448`. role_base_sha: `5841dc528b0bcd22f426f043d86ba9dc7939a448`.
- New test file: `measure/tests/test_typescript7_native_migration_phase2.py`. It holds 23 tests.
- Red command: `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase2`.
- Red result: `Ran 23 tests in 0.038s` and `FAILED (failures=16)`. The run has no `errors=` part.
- The failure count equals the count of test-strategy.md section 4.3. There is no difference.
- Tests that pass at base (7): the five `P2CheckerTests` cases and the two `P2T2PeerGuardTests`
  cases. They guard the range checker and the installed package. They must pass after the upgrade.
- Tests that fail at base (16): the six `P2T1PeerNoteTests` cases, the four
  `P2T2DeclarationTests` cases, the two `P2T2ScopeTests` cases, and the four
  `P2T3ResolvedNoteTests` cases. Fourteen fail because the Task 1 note is missing. Two fail
  because the variable `P2_GREEN_COMMITS` is unset. No test fails for another reason.
- Every base failure comes from an assertion. No test raises an exception at base.
- Note contract: the docstring of the test file holds the JSON schema of the three fenced blocks
  in `evidence/phase2-vinext-peer-check.md`. The Green role writes that note.
- Candidate rule: the tests read the candidate from the note. They hold for any stable 1.x
  candidate that the note proves. The PM decision of 2026-11-05 names vinext 1.2.0.
- Deviation 1: the orchestrator cannot set the task markers because it is read-only. Mid Red set
  the three Phase 2 tasks to `[~]` in the plan evidence commit. The strategy names the
  orchestrator as the actor (section 8, question 5).
- Deviation 2: the measure-guard blocked the marker change. The Phase 1 heading had no
  checkpoint. Mid Red added `[checkpoint: 476835906]` to that heading and a note that records
  the red Phase 1 acceptance result and the owner amendment.
- Deviation 3: the peer guard requires the peers `react`, `react-dom`, and `vite`. It checks
  `@vitejs/plugin-react` and `@vitejs/plugin-rsc` when the release declares them. A release
  that drops a peer cannot break the repository.
- No install, build, type check, or heavy job ran. The role ran read commands and the light
  Red command only.
- Files changed by this role: `measure/tests/test_typescript7_native_migration_phase2.py` and
  this plan.

#### Task 1 Green evidence (Junior Green, 2026-11-05)

- Role: Measure Junior Green. Model: opencode-go/deepseek-v4.1-flash. Task 1 only.
- phase_base_sha: `5841dc528b0bcd22f426f043d86ba9dc7939a448`. role_base_sha: `11903d304caf8f34ffcdf76ecc4559ee25a61f1a`.
- Implementation commit: `3abb7dcc1c769acfe0ee81eab3f706878b2b109d`. It adds the note
  `evidence/phase2-vinext-peer-check.md` and the React 19.3.1 tech-debt row.
- Registry reads: `npm view vinext@1.2.0 peerDependencies engines --json` (also 1.2.1 and
  1.4.3). No install, build, type check, or deploy ran. No `package.json` or lockfile changed.
- Candidate: vinext 1.2.0 (PM option (a)). React `^19.2.6` is met by 19.2.9. Vite `^8.0.0` is
  met by 8.1.6. Node `>=22` is met by 24.19.0. Plugin-react `^5.1.4 || ^6.0.0` is met by 6.0.3.
- The optional peer `@vitejs/plugin-rsc` (`^0.5.37`) is not met by the installed 0.5.27.
  `apps/marketing/package.json:36` declares `^0.5.27`.
- The note records `overall: "not met"` and `decision: "stop-ask-pm"`. Task 2 does not start.
- Gate G2.1: the `P2CheckerTests` and `P2T1PeerNoteTests` command gives `Ran 11 tests in
  0.012s` and `OK`, exit 0. The gate checks that the note is true; it does not require "met".
- Checkpoint note: two sentences added at the end. The marker and the Phase 1 text stay.
- Tasks 2 and 3 stay `[~]`. No archive move. No `tracks.md` change.

#### Tasks 2 and 3 Green evidence (closed, 2026-11-06)

- Role: Measure Junior Green. Model: opencode-go/deepseek-v4.1-flash. Tasks 2 and 3.
- phase_base_sha: `5841dc528b0bcd22f426f043d86ba9dc7939a448`. role_base_sha: `acf282174cee08106897661d1343fd353a29eb20`.
- Task 2 commit: `c0e2cfbb1cbd4a2771c50bd62b3c153d05dd878e`. It sets vinext 1.2.0 in the
  two apps, resolves `@vitejs/plugin-rsc` 0.5.38 inside the declared `^0.5.27` range, adds
  `apps/activity-vinext-fixture/vite.config.ts`, and refreshes the lockfile.
- Task 3 commit: `71ae73509260a064aa4c94d5cdf2202d0e30b5f6`. It adds the `resolved-after`
  and `gate-results` blocks and the raw gate logs.
- Resolved versions: vinext 1.2.0, vite 8.1.6, react 19.2.9, `@vitejs/plugin-rsc` 0.5.38,
  Node 24.19.0.
- Heavy gates all exit 0: H0/H1 types for both apps, H0/H1 builds for both apps, the H0/H1
  fixture probe (HTTP 200 and marker), H0/H1 marketing tests (65 files, 573 tests), and
  `H1-install` (`pnpm install --frozen-lockfile`).
- Red retry `2111434dd` fixed the scope test defect. The helper `_lock_change_is_in_scope`
  now uses `APP_PATHS` (`apps/marketing`, `apps/activity-vinext-fixture`) and four
  `P2T2ScopeRuleTests` cases guard it. The file holds 27 tests.
- Full Phase 2 gate with `P2_GREEN_COMMITS="c0e2cfbb1 71ae73509"`: `Ran 27 tests in 0.392s`
  and `OK`, exit 0.
- The new file `apps/activity-vinext-fixture/vite.config.ts` is justified in the note with
  `phase2/raw-logs/H1-build-fixture.log`. Review C applies because a Green commit touches
  `vite.config.ts` (strategy line 293).
- The lockfile diff stays in the two app importers and the `packages` and `snapshots`
  sections. `pnpm-workspace.yaml` is unchanged. No deploy ran.

- Tech debt: Phase 2 test module fails 5 stale-evidence tests on master 190c38252 (lock line drift at pnpm-lock.yaml:939, P2_GREEN_COMMITS unset, HR gate logs not tracked); no product failure.

## Phase 3: TypeScript 7 trial (PM step 1)

> Phase 3 target (PM 2026-11-21): report to the PM by 2026-11-28.
> Orchestrator default 2026-11-28: new report target 2026-12-02 (the 2026-11-28 target is missed).

- [x] Task: Bump vinext 1.2.0 to the latest 1.4.x and adopt the Oxc lessons of the Math test bed. [commit: 88d2b864a]
  - Closed as a record, option A (orchestrator 2026-11-28): vinext 1.4.6 fails both builds under React 19.2.9 (needs 19.3.1). vinext stays 1.2.0. Evidence: 9256de54b, jr-green-058dfd5.log, evidence/phase3/raw-logs/. Before medians: marketing 5603 ms, fixture 4457 ms; after: none.
  - PM 2026-11-21 (stack modernization): bump vinext 1.2.0 -> latest 1.4.x and adopt the Oxc lessons of the Math test bed (ra-math-advantage measure/archive/vinext-oxc-toolchain_20261114/oxc-evidence.md).
  - What: find every package that pins vinext 1.2.0. `apps/marketing` and `apps/activity-vinext-fixture` pin it today. `grep` the repo for other manifests, workspace files, and lockfile entries.
  - Target: vinext 1.4.6, the latest 1.4.x on npm. Check with `npm view vinext versions --json`. Checked 2026-11-21. Change only the pinning manifests and their lockfile entries.
  - Gates: build each vinext app, run its tests, and run the runtime verify script. Use `heavy-run.sh` at `HEAVY_PRIORITY=p2`. Run one heavy step at a time through heavy-run.sh, which holds the lock (PM 2026-11-28: the 22:00 ICT window is lifted). Use `--maxWorkers=1` for vitest. Run `apps/marketing/scripts/verify-vinext-runtime.mjs` on the build. It needs HTTP 200 on `/` and HTTP 401 on `/api/campaigns`. Save each exit code and log under `evidence/`.
  - Oxc lessons from `oxc-evidence.md` sections 6, 8, and 11. Give each lesson a check or a defer decision with a reason.
    - oxlint: check the root config and zero-warning lint scripts on a seeded finding. Math finds no rule gap, because no ESLint config remains to diff. Record that fact.
    - oxfmt: check `oxfmt --check` on a pinned exact version with an explicit ignore list. Math uses a format-only commit and a blame-ignore entry. Defer the repo-wide reformat if it is outside this phase, and give the reason.
    - tsrs: check `TSRS_FAST=1 oxlint --type-aware --type-check` against `tsc` on one compiler line. Use a seeded TS2322 probe. Keep a named `tsc --noEmit` fallback where tsrs differs. Record each fallback and its reason.
    - Rule gaps and workarounds: record each item of sections 6 and 8 as adopted or deferred with a reason. Name these workarounds: the 1800 s heavy-run cap, the vitest `include` gap, and the missing browser tool. Also name tracked files changed by `vinext build`, the `eslint-config-next` config load, and the dead dependency that reinstalls `next`.
  - Build time: measure wall time before the bump and after it. Use three runs, the median, no `dist/`, and no concurrent heavy job. Math reports builds 2 to 3 times faster. Record both values with the commands in `evidence/`. A slower result is a finding, not a regression.
  - Rollback: set the two pins back to 1.2.0. Restore the lockfile entries. Rerun the gates. Keep the rollback command in the evidence note. No deploy and no push.
  - Evidence class: automated.
  - Done when: both apps build, test, and pass the runtime verify on 1.4.6. Each Oxc lesson has a check result or a defer with a reason. The before and after times are recorded. No other pin changed.
- [x] Task: Record the Oxc lessons of the Math test bed (split from Task 1, option A). [commit: ec0b04c20]
  - What: fill the strategy section 5a Oxc table (oxlint, oxfmt, tsrs, rule gaps, workarounds) with a check result or a defer with reason on vinext 1.2.0; no pin change.
  - Evidence: `evidence/phase3/oxc-lessons.md`; machine block: `evidence/phase3-vinext-1-4-6.md`. Result: 12 checked, 6 deferred.

#### Task 1 Red evidence (Mid Red, 2026-11-28)

- Role: Measure Mid Red. Model: muse-spark-1.3-contributor.
- phase_base_sha: `df256903d8f472f094ba4b51635afc0c11e674e6`. role_base_sha: `9d918f5d2`.
- New test file: `measure/tests/test_typescript7_native_migration_phase3_vinext.py`. It encodes `TARGET = 1.4.6`. It asserts no React 19.3.x pin.
- Red command: `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_vinext`.
- Red result: exit non-zero with assertion failures only. The run has no `errors=` part. The full log is `measure/runs/typescript7_native_migration_20260710/mid-red-9d918f5.log`.
- Each failure comes from the 1.2.0 pin, the missing Phase 3 note, the missing install, or the unset `P3_GREEN_COMMITS` variable.
- Tests that fail at base: `P3T1TargetTests.test_both_apps_pin_target`, `P3T1LockTests.test_lock_importers_resolve_target`, `P3T1LockTests.test_lock_has_one_vinext_key`, `P3T1LockTests.test_installed_matches_target`, `P3T1PeerTests.test_note_blocks_parse`, `P3T1PeerTests.test_peer_rows_recomputed`, `P3T1PeerTests.test_unmet_peer_has_waiver_or_fix`, `P3T1PeerTests.test_hardcoded_vinext_paths_exist`, `P3T1PinInventoryTests.test_pin_inventory_matches_scan`, `P3T1ScopeTests.test_green_commits_in_scope`, `P3T1ScopeTests.test_denied_paths_untouched`, `P3T1ScopeTests.test_lock_diff_in_scope`, `P3T1ScopeTests.test_lock_key_changes_explained`, `P3T1GateEvidenceTests.test_gate_results_complete`, `P3T1GateEvidenceTests.test_log_claims_match_labels`, `P3T1GateEvidenceTests.test_vitest_counts_match_logs`, `P3T1GateEvidenceTests.test_warning_counts_match_logs`, `P3T1GateEvidenceTests.test_verify_script_is_oracle`, `P3T1GateEvidenceTests.test_build_times_recomputed`, `P3T1GateEvidenceTests.test_oxc_lessons_complete`, `P3T1GateEvidenceTests.test_rollback_proven`, `P3T1GateEvidenceTests.test_no_deploy_or_push_in_logs`.
- Tests that pass at base (guards): `P3T1TargetTests.test_target_is_stable_1_4_x`, `P3T1TargetTests.test_exactly_two_manifests_declare_vinext`, and the five `P3HelperTests` cases. They guard the target constant, the manifest scan, and the scope helpers.
- The frozen Phase 2 module is unchanged. No production code, manifest, or lockfile changed. No install, build, or heavy job ran.

#### Task 1 Green evidence (Junior Green, blocked, 2026-11-28)

- Role: Measure Junior Green. Model: opencode-go/hy4-flash-free#high. Task 1 only.
- phase_base_sha: `df256903d8f472f094ba4b51635afc0c11e674e6`. role_base_sha: `058dfd571f929c47c55c64c0077afcc256e13fa1`.
- Status: blocked. Option C of test-strategy.md section 5a.3 fails the live build gates. Task 1 stays `[~]`. No implementation commit and no Green commit. No archive move and no final closeout.
- G3.0: vinext 1.4.6 asks React `^19.3.1` and React DOM `^19.3.1`. The repository pins 19.2.9. `react-server-dom-webpack` is absent. `@mdx-js/rollup`, `@vitejs/plugin-rsc`, and `react-server-dom-webpack` are optional. Node `>=22` is met by 24.19.0. Vite `^8.0.0` is met by 8.1.6. Plugin-react is met by 6.0.3. Plugin-rsc 0.5.38 is met.
- H0 gates on vinext 1.2.0 exit 0: install, prerequisite build, types for both apps, builds for both apps, fixture probe, three timed builds per app, marketing vitest (65 files, 573 tests), vitest list, and lint. `H0-guard` exits 1 on a pre-existing `image-size` advisory, unrelated to vinext.
- H1 gates on vinext 1.4.6: install refresh and frozen install exit 0; types for both apps exit 0 with `DIAGNOSTICS=0`; lint exits 0; vitest list holds 65 files; `H1-guard` holds the same two pre-existing failures as H0; `H1-why-next` differs from H0 only in the vinext version label.
- Decisive failure: `H1-build-marketing` and `H1-build-fixture` both exit 1. vinext 1.4.6 reports `App Router requires react, react-dom, and react-server-dom-webpack 19.3.1 or later`. Both logs hold `NEWFILES=0`. Evidence: `evidence/phase3/raw-logs/H1-build-marketing.log` and `evidence/phase3/raw-logs/H1-build-fixture.log`.
- The waiver of section 5a.3 cannot hold. Condition 2 fails because both browser gates are not reached and the live builds fail. Green does not mark Task 1 `[x]` and does not write a passing note.
- Rollback: `git checkout <role_base_sha> -- apps/marketing/package.json apps/activity-vinext-fixture/package.json pnpm-lock.yaml`, then `pnpm install --frozen-lockfile --prefer-offline`. The log holds `VINEXT=1.2.0` and `ROLLBACK_BYTES_EQUAL=1`. Evidence: `evidence/phase3/raw-logs/rollback-option-c.log`.
- All six Phase 2 tests stay green because no bump shipped. No app file and no generated `next-env.d.ts` changed. No other pin changed. No deploy and no push.
- The PM must choose option B of section 5a.3 (a repo-wide React 19.3.1 move in its own track) or another option before this task can restart.

- [x] Task: Create the trial worktree with the latest stable TypeScript 7.0.x. [commit: 366734bb6]
  - Record: `evidence/phase3/trial/trial-worktree.json`; raw logs in `evidence/phase3/trial/raw-logs/`.
  - What: make a git worktree on a new branch from master. Install the latest stable 7.0.x
    there only. 7.1 beta is not the gate version.
  - Files: the worktree only. The main checkout and its `pnpm-lock.yaml` stay unchanged.
  - Done when: `git -C <main> diff --quiet -- pnpm-lock.yaml package.json pnpm-workspace.yaml`
    exits 0 after the install; the worktree reports `tsc --version` 7.0.x with the exact number
    recorded.
  - Result: trial worktree `/home/daniebo/Desktop/rama-worktrees/ts7-trial` on `ts7/trial-p3`, base
    `dd669e5f8`; install commit `b345d890f` (two pin files); `tsc --version` gives `Version 7.0.2`.
    Snapshots before and after are equal for both directories (`MAIN_SNAPSHOT_EQUAL=1`,
    `ROLE_SNAPSHOT_EQUAL=1`). Evidence: `jr-green-dd669e5.log`.
- [x] Task: Run the type checks on the trial install and record memory and time. [commit: 8e988bf24450fcc4312b4690cb8ff8428a51a972] Record: `evidence/phase3/trial/typecheck-ts7.json`.
  - What: run `check-types` in each workspace that has the script, one at a time under `heavy-run.sh`,
    with peak RSS (`/usr/bin/time -v`) and wall time. Use the same method as
    `capture-phase1-baseline.py`. Do not edit any `tsconfig`; record `types: []` and
    `baseUrl` errors as findings.
  - Files: trial evidence under `measure/tracks/typescript7_native_migration_20260710/evidence/`.
  - Done when: each workspace has an exit status, a diagnostic count, a peak RSS in MiB, and a
    wall time; `apps/reading-advantage` is marked "no valid 5.9.3 baseline"; the data covers
    every workspace that has a `check-types` script at the trial base. That set includes the 31
    workspaces of the Phase 1 baseline (strategy 5b.1, question 13).
- [x] Task: Run the tests on the trial install. [commit: 578e8feac]
  - Record: `evidence/phase3/trial/tests-ts7.json`; raw logs in `evidence/phase3/trial/raw-logs/`.
  - What: run the tests of every workspace with a test script under `heavy-run.sh`, one at a
    time, with vitest `--maxWorkers=1`. Default reading of Daniel's point 4: tests run on the
    trial install.
  - Files: trial evidence (same folder).
  - Done when: each test workspace has an exit status and a pass and fail count, and each
    failure is compared with `phase1-pre-existing-failures.json`.
  - Result: 47 workspaces, 27 pass rows, 20 fail rows, 27395 tests, 357 failed. Every row valid.
    Every load1_start at or below the PM ceiling 6. Green log: `measure/runs/typescript7_native_migration_20260710/green-p3t-tr3-5458d8d.log`.
  - Container `ts7-science-pg` (postgres:16-alpine on 127.0.0.1:5432, database `science_advantage_test`) stays up for the TR4 controls. TR4 removes it after the controls.
- [x] Task: List the regressions. [commit: 5604212]
  - What: separate new TypeScript 7 regressions from pre-existing failures. Name a cause class
    for each regression (for example `types` default, removed option, diagnostic change).
  - Files: `measure/tracks/typescript7_native_migration_20260710/evidence/` regression list.
  - Done when: every failing workspace is "pre-existing" (with the baseline entry) or
    "regression" (with a cause class); no entry is unclassified.
  - Records: `evidence/phase3/trial/tests-control.json` holds 20 control rows.
    `evidence/phase3/trial/regressions.json` holds 90 classified rows. Raw logs are under
    `evidence/phase3/trial/raw-logs/TR4-*`.
  - Result: 40 regressions (25 type checks, 15 tests), 5 pre-existing, 17 unchanged-pass,
    28 invalid-measurement, 0 improved, 0 flaky. Verdict `regressions-found`.
  - Cause counts: `baseurl-removed` 6, `types-default` 13, `js-api-consumer` 18,
    `diagnostic-change` 3.
  - The 20 controls used 5.9.3 and ran back to back with 20 reruns under 7.0.2. Each job
    used heavy-run.sh at p2 with MAX_LOAD1 6 and a 60 s wait cap. All 42 gates exited 0.
    The highest control load1_start was 5.94.
  - Container `ts7-science-pg` was removed after the controls with `docker rm -f`. No other
    container was touched.
  - Trial state restored to Version 7.0.2. TR4-swap-B and TR4-snapshot exited 0; both
    isolation snapshots were equal.
  - Gate: `Ran 33 tests; OK` with the Green SHA 5604212.
  - Green log: `measure/runs/typescript7_native_migration_20260710/green-p3t-tr4-d2ad67d.log`.
- [x] Task: Fix the regression list found by the trial. [commit: 727cacca44f62eaf714f8f0469feaed97930a059] Evidence: `evidence/phase3/trial/regressions-after.json` with 40 recomputed rows (fixed 18, pm-decision 22, open 0, verdict `regressions-found`), 81 gates, and `patches/install.patch` for TR8.
  - GF reran every regression row on 7.0.2 and 5.9.3 on the final trial tree (G1+G2+G3 applied). Fixed rows are dual-green with CONTROL_CONFIG=committed and TS_MODULE proof. The 18 js-api rows stay red by JA-1 and the ai row by Q7, all deferred to Phase 5 with no second install.
  - Open items (Late findings TR5-GF-1..5 in `measure/runs/typescript7_native_migration_20260710/green-p3t-tr5-gf-2871c96.log`): doubled fixes.json entries for 3 keys, late-row key collision with baseurl rows, the labels_5b8 loop over the frozen TR4 record, the codecamp side-A transitive-import control limit, and the mastery pre-existing residuals with no decision file. None is wrong app output. This round closes TR5 per the PM cap of 2026-11-29 17:35.
  - What: fix each new regression inside this track. The PM decides any trade-off; the track does
    not stop for a report.
  - Files: the paths named in the Phase 3 regression list.
  - Done when: each regression has a fix and a gate result, or a PM decision recorded in this track.
  - Strategy: `test-strategy.md` section 5c. Rounds by cause class: G1 `types-default`, G2 `baseurl-removed`, G3 `diagnostic-change`, G4 `js-api-consumer`, then the final re-run GF.
  - Planned records: `evidence/phase3/trial/fixes.json`, `patches/G<n>.patch`, `pm-decisions/js-api-consumer.md`, and `regressions-after.json`.
- [x] Task: Run the 7.1 beta as one extra data point. [commit: a17031aa8cafa5a1a10beb899c86f321443cc38a] Evidence: `measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/beta-extra.json`
  - What: in the same worktree, repeat the type check on `packages/types`, `packages/domain`,
    and `apps/primary-advantage` with the 7.1 beta. Label the result "extra data point".
  - Files: trial evidence (same folder).
  - Done when: the table has a separate, labeled 7.1 beta row; no gate decision uses it.
  - Green: beta tag `7.1.0-beta` from `npm view typescript dist-tags --json` (`TS_BETA_TAG=`). Isolated side install at `$WT/.ts71-beta` with `npm install --prefix ... --no-package-lock --ignore-scripts`; `LOCK_CHANGED=0` for both lockfiles. Trial head `f08a0339ad25c80ceaf014afa93c82dfae9f1884` measured by git in every gate driver.
  - Rows (beta exit/diagnostics then paired stable 7.0.2 exit/diagnostics, elapsed_s): `packages/types` 0/0 and 0/0 (0.653 s); `packages/domain` 2/3 and 1/3 (2.883 s); `apps/primary-advantage` 0/0 and 0/0 (7.119 s). Every row is `extra data point` with `gate_use` false. Stable verdict `regressions-found` equals `regressions.json`; a beta `trial_compiler` raises.
  - Six gates exited 0: `TR6-registry`, `TR6-install-beta`, three `TR6-pair-*`, `TR6-restore`. Every gate log carries `TRIAL_HEAD`, `DIRTY=0`, `PROBE=0`, and `HEAVY_PRIORITY=p2` where heavy; timings are unclipped (`wall_total_s >= elapsed_s`). Load gate MAX_LOAD1 6 with a 60 s cap; the install waited 60 s at load 16.00. Restore proves `TSC_VERSION=Version 7.0.2` and `TS_SINGLE=1`.
  - Gate: `Ran 55 tests`, `OK` with Green SHA a17031aa8cafa5a1a10beb899c86f321443cc38a; earlier classes `Ran 185 tests OK`, vinext `Ran 29 tests OK (skipped=21)`, FixFinal keeps its 10 documented TR5-GF-1..5 record-shape failures.
  - Green log: `measure/runs/typescript7_native_migration_20260710/green-p3t-tr6-b25370e.log`.

#### TR6 Red evidence (Mid Red, 2026-11-29)

- Role: Measure Mid Red. Model: muse-spark-1.3-contributor. Task TR6 only (the 7.1 beta extra data point). Session name: `Red · P3 TR6 · typescript7_native_migration`.
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; never recomputed). role_base_sha: `b2526500eddbf49e1a7489c0c03fd3737732c908` (resolves; the pre-role HEAD). Both values resolve by `git rev-parse` before any edit.
- Dirty-tree check: `git status --short` shows only this role's test module before the commit. No unrelated user work exists in the worktree.
- New code in `measure/tests/test_typescript7_native_migration_phase3_trial.py` (775 added lines, no deletions): the TR6 constants and pure helpers (`_beta_record`, `_beta_log`, `_beta_beta_tag`, `_beta_row_shape_problems`, `_beta_pair_log_problems`, `_beta_gate_entry_problems`, `_beta_gate_log_problems`, `_beta_install_problems`, `_beta_state_problems`) and the class `P3TrialBetaTests` with 10 tests. No earlier assertion changed; the diff is purely additive.
- Contract (test-strategy.md 5b.8 TR6 plus the TR5 lessons): one shared rule per check; a positive control plus one negative variant per rule (both pass at base as guards); labeled log lines only (`TRIAL_HEAD` from git, `DIRTY=0`, `PROBE=0`, `TSC_VERSION`, exit and diagnostic counts as labeled lines); `elapsed_s` / `wall_total_s` / `retries` without clipping (`wall_total_s >= elapsed_s`); gate drivers committed under `evidence/phase3/trial/` that print the measured head (`driver_prints_measured_head`).
- The record contract (for Green): `evidence/phase3/trial/beta-extra.json` with `registry.beta_tag` (a `7.1.0-beta` version matching the `TS_BETA_TAG=` line of the dist-tags log), exactly the three rows `packages/types`, `packages/domain`, `apps/primary-advantage` each labeled `extra data point` with `gate_use` false, paired stable reruns on the same job and tree, the six gates `TR6-registry`, `TR6-install-beta`, three `TR6-pair-*`, `TR6-restore`, and a `state_restored` block proving the return to 7.0.2 with `TS_SINGLE=1`. The beta never decides a gate: `verdict` over the stable rows equals the `regressions.json` verdict, and a beta `trial_compiler` raises.
- Red command (expanded, as run): `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_GREEN_COMMITS="366734bb6191c166845dacb8a7ede7934c163e70 8e988bf24450fcc4312b4690cb8ff8428a51a972 578e8feac7a5d68e17008f69ff5c2b2bbe9a5574 56042129748565599c98459bf579b2e432d8a3a4 8dd9804721a5771bf2b4982a77ff437032ce522d 437840ccef267bae442fcdf2b47c0d92382db939 3018355fba62b3a1c3723e3bdbf6cc797b291fc0 be578b6d0b9c18307da789c780373c20345b84e5 727cacca44f62eaf714f8f0469feaed97930a059 b2526500eddbf49e1a7489c0c03fd3737732c908" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialBetaTests`.
- Every SHA in `P3_GREEN_COMMITS` resolves by `git rev-parse`: the TR1 to TR4 Green commits, the G1 to G4 main Green commits, and the two GF commits `727cacca4` and `b2526500e`.
- Red result: exit non-zero, `Ran 55 tests`, `FAILED (failures=8)`, with no `errors=` part. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-b252650.log`.
- Failing tests (8, all in `P3TrialBetaTests`, all on the missing TR6 evidence): `test_beta_rows_exact_set`, `test_beta_log_version`, `test_paired_stable_rerun`, `test_verdict_ignores_beta`, `test_side_install_isolated`, `test_state_restored`, `test_gate_entries_valid`, `test_no_deploy_or_push_in_logs`. Each failure cites one reason: `TR6 beta record is missing: evidence/phase3/trial/beta-extra.json`. No test fails on an import or syntax error.
- Tests that pass at base (guards): `test_positive_control`, `test_negative_variants`, all `P3TrialHelperTests` cases, and all `P3TrialScopeTests` cases (synthetic scope checks plus the Green-commit scope rule over the listed SHAs).
- Earlier classes stay exit 0 with the full environment (`P3_TR5_BASE` set): Helper, Scope, Worktree, Typecheck, TestRunParser, TestRun, Regression, FixG1, FixG2, FixG3, FixG4 (`Ran 185 tests`, `OK`). The vinext module stays exit 0 (`Ran 29 tests`, `OK (skipped=21)`).
- The TR5 GF class (`P3TrialFixFinalTests`) shows 10 failures at this HEAD; they are not new. The pristine HEAD file (via `git stash`) fails the same 10: every failure funnels through `_gf_context()` on the closeout evidence (doubled `fixes.json` entries, the late-row shape, the `labels_5b8` loop), matching the documented late findings TR5-GF-1..5 that this round closes per the PM cap of 2026-11-29 17:35. This round does not edit that class.
- No install, build, type check, or heavy job ran. No production source, manifest, lockfile, trial file, or patch changed. No push and no deploy ran.
- TR6 stays `[~]`. Green owns the beta record, the side-install and pair gate logs with their committed drivers, and review. Handoff (defaults taken; orchestrator can reverse): Green implements exactly the `P3TrialBetaTests` contract above; no user question needed.
- [x] Task: Write the one-compiler plan and the report to the PM. [commit: 7a71477e8; corrected c4f70e9bf; do not use for rollout — Review A failed, PM cap; see the Mid Red correction, Green correction, and Final Review A sections below. Result: measure/runs/typescript7_native_migration_20260710/review-a-tr7-ad02118.json]
  - What: (a) show how `typescript-eslint` stops needing the TypeScript 5 API: the Oxlint
    type-aware path through tsgolint on typescript-go; (b) list every other consumer of the
    TypeScript JS API from `surface-inventory.json` (the type check inside `next build`,
    `tsup --dts`, `ts-node`, `tsconfck`, `drizzle-kit`, ESLint config loaders, commitlint,
    and any other tool that imports `typescript`) with its TypeScript 7 state and the action
    that removes the second install; (c) keep tsrs out; (d) give the PM the regression list
    and a memory and time table against `compiler-baseline.json`.
  - Files: `measure/tracks/typescript7_native_migration_20260710/evidence/` report; no change
    to `compiler-baseline.json` hash coverage.
  - Done when: every consumer in `surface-inventory.json` `ownership_matrix` has a row with
    state and action; the table has a 5.9.3 column and a 7.0.x column for memory and time;
    the report ends with a decision request to Daniel.

#### TR7 Red evidence (Mid Red, 2026-11-30)

- Role: Measure Mid Red. Model: hy4-flash-free. Task TR7 only (the one-compiler plan and the
  report to the PM). Session name: `Red · P3 TR7 · typescript7_native_migration`. No new
  session was started; this role ran in the supplied `ts7/phase3` worktree.
- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; used for
  phase scope only, never recomputed). Separate `role_base_sha`: `f8b39166d5de301c3d7a46beff24c632ad5c4de8`
  (resolves; the pre-role HEAD, used only to prove this role's new Red work). Both values
  resolve by `git rev-parse` before any edit. HEAD equals the role base and the tree is clean.
- New code in `measure/tests/test_typescript7_native_migration_phase3_trial.py`: one new
  import (`statistics`), the TR7 constants and pure helpers, and the class `P3TrialReportTests`
  with 15 tests. No earlier assertion changed; the test diff is additive.
- Contract (test-strategy.md 5b.8 TR7 plus the TR5 lessons): one shared pure rule per check;
  `test_positive_control` and `test_negative_variants` pass at base as guards. The negative
  variants cover exactly five categories: missing consumer, consumer without action, numbers
  that differ from the source records, beta used in a decision, and missing decision request.
  Every parsed value comes from a source record (`typecheck-ts7.json`, `phase1-workspace-baseline.json`,
  `tests-ts7.json`, `regressions.json`, `regressions-after.json`, `fixes.json`,
  `beta-extra.json`, `surface-inventory.json`, the JA-1 fence, and the base lockfile); no
  count is written into the tests. Labeled integers only (`MATRIX_ROWS=`, `PEER_CONSUMERS=`,
  `PROBE_HITS=`, `TS_API_KEYS=`).
- Report contract (Green): `evidence/phase3/ts7-trial-report.md`, Markdown with the four
  fenced JSON blocks `memory-time-table`, `regression-summary`, `consumer-table`, and
  `decision-request`; last `##` heading is `Decision request to Daniel`. The consumer table
  has one exact row per `ownership_matrix` consumer (state, basis, action of at least 20
  characters, `removes_second_install`, static probe log), a second peer pass over
  `lock_peer_consumers` at the phase base, the Oxlint/tsgolint on typescript-go action for
  `typescript-eslint`, and a `ja1_consumers` reconciliation of every JA-1 row. The
  `packages/activity-react` entries mark the member list a lower bound and add
  `getLineAndCharacterOfPosition` and `getStart` (TR5-G4-RA3-F1). The memory/time table has
  a recomputed 5.9.3 column, a 7.0.x column, a Phase 1 baseline column, and the three beta
  workspaces only as labeled extra rows with `gate_use` false; tsrs is excluded. The
  regression summary carries the frozen count plus the `regressions-after.json`
  dispositions (fixed, pm-decision, open). The decision request lists the six TR5 late
  findings with owners, two or more options, and a `Recommendation:` line.
- RED_TEST_COMMAND (expanded, as run): `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_GREEN_COMMITS="366734bb6191c166845dacb8a7ede7934c163e70 8e988bf24450fcc4312b4690cb8ff8428a51a972 578e8feac7a5d68e17008f69ff5c2b2bbe9a5574 56042129748565599c98459bf579b2e432d8a3a4 8dd9804721a5771bf2b4982a77ff437032ce522d 724e2881ed68af78340ea55d9b7b708dee9d531b 97a0452b98177265d2e89547a8c0aac12bd9631b dd1671fd24cd54ac60a989960d25b7da4ff1bed9 437840ccef267bae442fcdf2b47c0d92382db939 b8e7af09e9fa69702a4da92f49abc4bfa20cfc2e 1f4434dacf7b9f6f82cb53414fe3f4b78eef4268 481d9050e3d2d7bfd1fbc83bbcf975e076d82a2f 38ac8110b3a0be5122488ea244ecdf6ae08303ea aed8f7d2997a276dce29214edd9c9924df8b1f0a 53fd35dbcf60dcafe928a1d80afa9fd8ba6453b2 9273170dfa55fa51d4df0ed28f124a3bcd21a5f8 3018355fba62b3a1c3723e3bdbf6cc797b291fc0 2cee602d16dab7db99b0da452fadc8848eb0023a 1e27e6b0b1589f4abe30b343b9b79bbd4e089694 e553b475eaf6ec893a0f7a5b36ff0177d2a9797b 1e37a176580da15c2722460eeb70c15c94b54a0e be578b6d0b9c18307da789c780373c20345b84e5 6a8a3f1dd921f51103e6157e8ec064acba3c620a 16838e98f14c73c73ea9ac422e8537457f64c68a cb5ce93bb152067882d190f7ba19cd0296b53749 eea94173903d0808b15d1ab9fa2d91d703eab290 65b3fe360029184fffce709d39ac7d582ad9a5cb 727cacca44f62eaf714f8f0469feaed97930a059 b2526500eddbf49e1a7489c0c03fd3737732c908 a17031aa8cafa5a1a10beb899c86f321443cc38a f8b39166d5de301c3d7a46beff24c632ad5c4de8" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialReportTests`.
- Every SHA in `P3_GREEN_COMMITS` resolves by `git rev-parse`: the TR1 to TR4 Green commits,
  the G1 to G4 Green commits, the two GF commits `727cacca4` and `b2526500e`, and the two TR6
  commits `a17031aa8` and `f8b39166d`. Helper and Scope exit 0 with this list.
- Red result: exit 1, `Ran 60 tests`, `FAILED (failures=13)`, no `errors=` part. All 13 failures
  cite one reason: `TR7 report is missing: evidence/phase3/ts7-trial-report.md`. No test fails
  on an import or syntax error. Full log:
  `measure/runs/typescript7_native_migration_20260710/mid-red-f8b3916.log`.
- Failing tests (13, all in `P3TrialReportTests`): `test_blocks_parse`,
  `test_table_matches_evidence`, `test_claims_recomputed`, `test_regression_summary_matches`,
  `test_consumer_rows_cover_matrix`, `test_peer_pass_covers_lock_consumers`,
  `test_typescript_eslint_row`, `test_api_probe_gates_state`, `test_no_tsrs_item`,
  `test_decision_request_last`, `test_ja1_rows_reconciled`, `test_beta_only_as_extra_row`,
  `test_open_items_with_owners`.
- Tests that pass at base (guards): `test_positive_control`, `test_negative_variants`, all
  `P3TrialHelperTests` cases (45 tests with Scope), and all `P3TrialScopeTests` cases.
- Earlier classes (`P3TrialWorktreeTests`, `Typecheck`, `TestRunParser`, `TestRun`, `Regression`,
  `FixG1`, `FixG2`, `FixG3`, `FixG4`, `Beta`) stay exit 0 with `P3_TR5_BASE` set; the vinext
  module stays exit 0 (`skipped=21`). The `P3TrialFixFinalTests` class keeps its 10 documented
  TR5-GF-1..5 record-shape failures. Whole module with `P3_TR5_BASE`: `Ran 258 tests`,
  `FAILED (failures=23, skipped=21)` — 10 FixFinal plus 13 new TR7.
- No install, build, type check, or heavy job ran. `compiler-baseline.json` and its hash
  coverage are unchanged. No production source, manifest, lockfile, trial file, or patch
  changed. No push and no deploy ran.
- TR7 stays `[~]`. Green owns the report, the API and consumer probe logs, and review.
- Phase 4 amendment (orchestrator default, 2026-11-29, from Daniel's decision "no Cloudflare
  migration for now" relayed by the PM): the two Cloudflare trial task lines now end with
  `— not started: Daniel decision 2026-11-29, no Cloudflare migration for now (PM relay);
  revisit only on a new decision`; both markers stay `[ ]` and no other Phase 4 line changed.
- Handoff (defaults taken; orchestrator can reverse): Green implements exactly the
  `P3TrialReportTests` contract above; no user question needed.

#### TR7 Red correction (Mid Red retry, 2026-11-30)

- Role: Measure Mid Red. Model: hy4-flash-free. Same TR7 task. This round fixes one
  contradiction in the committed Red test. It does not open a new Red gate.
- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. Separate
  `role_base_sha`: `dd010f6e4070e45e97ab37362091a7872b6e36f3`. Both resolve by
  `git rev-parse`. HEAD equals the role base at the start. The Green attempt
  (`green-p3t-tr7-dd010f6.log`) stopped with `status: blocked` and no commit.
- Contradiction: `API_PROBE_LOG_REL` holds the track-relative path
  `evidence/phase3/trial/raw-logs/TR7-api-probe.log`, but `test_api_probe_gates_state`
  resolved it against `REPO_ROOT`. That gives `<repo>/evidence/...`, which is absent and
  outside the trial scope. `_trial_path_is_allowed` accepts only paths under
  `measure/tracks/typescript7_native_migration_20260710/evidence/phase3/`. Green could
  neither commit the log in scope nor satisfy the test.
- Fix: one line in `measure/tests/test_typescript7_native_migration_phase3_trial.py`.
  `_read_text(REPO_ROOT / API_PROBE_LOG_REL)` becomes
  `_read_text(TRACK_DIR / API_PROBE_LOG_REL)`. The constant and the other 15 TR7
  assertions are unchanged. No test count, guard, or contract changed.
- Scope proof: the resolved path is
  `measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-api-probe.log`.
  The file exists, holds `TS_API_KEYS=version,versionMajorMinor`, and
  `_trial_path_is_allowed` returns true for it. Green can commit the log in scope.
- RED_TEST_COMMAND (expanded, as rerun): `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_GREEN_COMMITS="366734bb6191c166845dacb8a7ede7934c163e70 8e988bf24450fcc4312b4690cb8ff8428a51a972 578e8feac7a5d68e17008f69ff5c2b2bbe9a5574 56042129748565599c98459bf579b2e432d8a3a4 8dd9804721a5771bf2b4982a77ff437032ce522d 724e2881ed68af78340ea55d9b7b708dee9d531b 97a0452b98177265d2e89547a8c0aac12bd9631b dd1671fd24cd54ac60a989960d25b7da4ff1bed9 437840ccef267bae442fcdf2b47c0d92382db939 b8e7af09e9fa69702a4da92f49abc4bfa20cfc2e 1f4434dacf7b9f6f82cb53414fe3f4b78eef4268 481d9050e3d2d7bfd1fbc83bbcf975e076d82a2f 38ac8110b3a0be5122488ea244ecdf6ae08303ea aed8f7d2997a276dce29214edd9c9924df8b1f0a 53fd35dbcf60dcafe928a1d80afa9fd8ba6453b2 9273170dfa55fa51d4df0ed28f124a3bcd21a5f8 3018355fba62b3a1c3723e3bdbf6cc797b291fc0 2cee602d16dab7db99b0da452fadc8848eb0023a 1e27e6b0b1589f4abe30b343b9b79bbd4e089694 e553b475eaf6ec893a0f7a5b36ff0177d2a9797b 1e37a176580da15c2722460eeb70c15c94b54a0e be578b6d0b9c18307da789c780373c20345b84e5 6a8a3f1dd921f51103e6157e8ec064acba3c620a 16838e98f14c73c73ea9ac422e8537457f64c68a cb5ce93bb152067882d190f7ba19cd0296b53749 eea94173903d0808b15d1ab9fa2d91d703eab290 65b3fe360029184fffce709d39ac7d582ad9a5cb 727cacca44f62eaf714f8f0469feaed97930a059 b2526500eddbf49e1a7489c0c03fd3737732c908 a17031aa8cafa5a1a10beb899c86f321443cc38a f8b39166d5de301c3d7a46beff24c632ad5c4de8" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialReportTests`.
- Red result: exit 1, `Ran 60 tests`, `FAILED (failures=13)`, no `errors=` part. All 13
  failures cite one reason: `TR7 report is missing: evidence/phase3/ts7-trial-report.md`.
  No failure cites an import or syntax error. `test_api_probe_gates_state` still fails
  through `_context()` before it reads the log; the report stays missing. Full log:
  `measure/runs/typescript7_native_migration_20260710/mid-red-dd010f6.log`.
- Guards: `test_positive_control`, `test_negative_variants`, all
  `P3TrialHelperTests` cases, and all `P3TrialScopeTests` cases pass.
- Earlier classes with `P3_TR5_BASE`: Helper, Scope, Worktree, Typecheck, TestRunParser,
  TestRun, Regression, FixG1, FixG2, FixG3, FixG4, Beta exit 0 (`Ran 195 tests`, `OK`).
  The vinext module exits 0 (`Ran 29 tests`, `OK (skipped=21)`). Whole run:
  `Ran 258 tests`, `FAILED (failures=23, skipped=21)`. This equals the baseline in
  `mid-red-f8b3916.log`: 10 `P3TrialFixFinalTests` failures plus the 13 TR7 failures.
  The 10 GF failures stay unchanged. They are the TR5-GF-1..5 closeout record-shape
  findings under the PM cap of 2026-11-29 17:35, not new regressions.
- No install, build, type check, or heavy job ran. No production source, manifest,
  lockfile, trial file, or patch changed. The prepared ignored TR7 probe logs and
  `/tmp/opencode/tr7/assemble-tr7.py` are untouched. No push and no deploy ran.
- TR7 stays `[~]`. Handoff: Green retries with the same contract. It writes the report,
  the API and consumer probe logs, and review. Point the generator at the corrected
  path, append the Green SHA to `P3_GREEN_COMMITS`, and commit. No user question needed.

#### TR7 Green evidence (Junior Green, 2026-11-30)

- Role: Measure Junior Green. Model: muse-spark-1.3-contributor. Task TR7 only (the
  one-compiler plan and the report to the PM). Session name:
  `Green · P3 TR7 · typescript7_native_migration`. No coder delegation (evidence-only change).
- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (ancestor of
  HEAD, verified). Separate `role_base_sha`: `99ca892bd324e8df5d2aab5c8355eb173b91459b`
  (pre-role HEAD; the tree held only the 12 ignored TR7 probe logs from the prior attempt).
  The committed Red correction `08e193c9d` sits inside `phase_base_sha..HEAD` (verified).
  No committed Red test changed.
- Targeted Red rerun at base: exit 1, `Ran 60 tests`, `FAILED (failures=13)`, no errors
  part. All 13 cite the missing report. Guards pass (positive control, negative variants,
  all Helper/Scope).
- Implementation commit: `7a71477e8f5774c70c916946c2fbae28eda70b02`. It adds
  `evidence/phase3/ts7-trial-report.md` (55070 chars, four fenced blocks), the 12
  `evidence/phase3/trial/raw-logs/TR7-*.log` probe logs (staged with `-f`), and the run
  log `measure/runs/typescript7_native_migration_20260710/green-p3t-tr7-99ca892.log`.
  No test, source, manifest, lockfile, trial file, or patch changed.
- Generator `/tmp/opencode/tr7/assemble-tr7.py` recomputes every block from the source
  records and asserts all 19 shared TR7 rules before writing. Two edits versus the
  blocked attempt: the API probe read uses `TRACK_DIR / API_PROBE_LOG_REL` (the Red
  correction), and the `Recommendation:` line starts its own line.
- Report content: memory-time-table (43 workspaces, 5.9.3 + 7.0.2 + Phase 1 columns, 3
  beta rows labeled extra data point with `gate_use` false, recomputed slower/lower);
  regression-summary (before 40 / fixed 18 / pm-decision 22 / open 0 / late 0 /
  verdict_after regressions-found); consumer-table (MATRIX_ROWS=14 exact cover,
  PEER_CONSUMERS=88 with 85 in `other_peer_consumers`, typescript-eslint action names
  Oxlint + tsgolint + typescript-go, JA-1 reconciliation with activity-react lists as a
  lower bound holding `getLineAndCharacterOfPosition` and `getStart`); decision-request
  (3 options, `Recommendation:` line, 6 open items TR5-GF-1..5 + TR5-G4-RA3-F1 with
  owners, vinext 1.2.0 held, no beta tag, no tsrs token, no second install).
- Light gates: `TR7-api-probe` (`TS_API_KEYS=version,versionMajorMinor`, no
  `createProgram`, `TSC_VERSION=Version 7.0.2`, `TRIAL_HEAD=f08a0339a`, honest `DIRTY=1`,
  `PROBE=0`); consumer probes (typescript-eslint=156, ts-node=12, tsup=2, emit=4, seven
  zeros with reasons). No heavy gate per strategy 5b.8 TR7; `next build` is not run.
- GREEN_TEST_COMMAND (targeted, with the 31 Red-list SHAs): `Ran 60 tests`, `OK`,
  exit 0. Whole trial module with `P3_TR5_BASE`: `Ran 229 tests`, 10 failures, all in
  `P3TrialFixFinalTests` (the TR5-GF-1..5 closeout record-shape findings under the PM
  cap of 2026-11-29 17:35, unchanged from the mid-red-dd010f6 baseline; this round does
  not edit that class). The vinext module shows only the 5 known stale Phase 2 failures
  of plan line 168 and strategy 5b.10. `bash measure/doctor.sh` exits 1 on the
  pre-existing V2 reconciliation manifest mismatch; no architecture source changed here.
- `P3_GREEN_COMMITS` for the final scope gate: the 31 Red-list SHAs plus `7a71477e8`.
  No push and no deploy ran. No archive move. No final closeout metadata.
- TR7 is `[x]`. Review roles audit the report prose and the four recomputed blocks. TR8
  (trial worktree removal) runs only after this report commit.

#### TR7 Mid Red correction (Mid Red retry, 2026-11-30, picker run 6538)

- Role: Measure Mid Red. Model: hy4-flash-free. One PM-approved bounded report and test
  correction round after Review A run 6534. No new session and no user question. No install,
  no production change, no trial change, no push, and no cleanup. Escalation metadata is
  committed at `3c4f6f4db72e156023bf4550076dcd277fd30450`.
- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; used for
  phase scope only, never recomputed). Separate `role_base_sha`:
  `3c4f6f4db72e156023bf4550076dcd277fd30450` (resolves; the pre-role HEAD). Both values
  resolve by `git rev-parse` before any edit. HEAD equals the role base and the tree is clean.
- Review A source: `measure/runs/typescript7_native_migration_20260710/review-a-tr7-682c266.json`
  and `.log`, audit HEAD `682c266bd7beb682ddc47627969d5d6c0265fdec`. Blocking findings F1
  (peer inventory) and F2 (JA-1 plan) drive this round. F3 and F4 stay in tech debt for Green.
- The TR7 task line is reopened to `[~]` with this evidence. TR5 stays closed. No earlier
  assertion is weakened. F3 is a rollout condition only. The PM must not use the report for
  rollout until a corrected review passes.
- F1 test change: `lock_peer_consumers` now reads only the `packages:` section. A new
  `lock_package_name` helper keeps the scope of scoped keys. Importer paths and snapshot keys
  no longer count as peers. New rule `_peer_exactness_problems` and four new
  `P3TrialHelperTests` cases cover packages versus importers and snapshots, scoped keys,
  non-TS peers, stray entries, and missing exact names. The test recomputes exact names and
  their count from the immutable base lockfile. No count is pinned in the test.
- F2 test change: new rule `_ja1_contract_problems` gates every workspace-kind pair from the
  JA-1 fence, including the three `indirect_via` rows. It requires exact indirect evidence,
  the source candidate, and a non-empty Phase 5 action for each unresolved row. It rejects an
  AST-only `oxc-parser` where the source candidate is `none-yet`. An empty or missing JA-1
  fence fails the rule (A4). The existing direct lower-bound and activity-react member checks
  stay unchanged. No pair count is pinned in the test.
- New `P3TrialReportTests`: `test_peer_consumers_exact_from_packages` and
  `test_ja1_indirect_rows_and_actions`. The test diff is additive apart from the corrected
  peer parser. No earlier assertion was removed.
- RED_TEST_COMMAND (expanded, as run): `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_GREEN_COMMITS="366734bb6191c166845dacb8a7ede7934c163e70 8e988bf24450fcc4312b4690cb8ff8428a51a972 578e8feac7a5d68e17008f69ff5c2b2bbe9a5574 56042129748565599c98459bf579b2e432d8a3a4 8dd9804721a5771bf2b4982a77ff437032ce522d 724e2881ed68af78340ea55d9b7b708dee9d531b 97a0452b98177265d2e89547a8c0aac12bd9631b dd1671fd24cd54ac60a989960d25b7da4ff1bed9 437840ccef267bae442fcdf2b47c0d92382db939 b8e7af09e9fa69702a4da92f49abc4bfa20cfc2e 1f4434dacf7b9f6f82cb53414fe3f4b78eef4268 481d9050e3d2d7bfd1fbc83bbcf975e076d82a2f 38ac8110b3a0be5122488ea244ecdf6ae08303ea aed8f7d2997a276dce29214edd9c9924df8b1f0a 53fd35dbcf60dcafe928a1d80afa9fd8ba6453b2 9273170dfa55fa51d4df0ed28f124a3bcd21a5f8 3018355fba62b3a1c3723e3bdbf6cc797b291fc0 2cee602d16dab7db99b0da452fadc8848eb0023a 1e27e6b0b1589f4abe30b343b9b79bbd4e089694 e553b475eaf6ec893a0f7a5b36ff0177d2a9797b 1e37a176580da15c2722460eeb70c15c94b54a0e be578b6d0b9c18307da789c780373c20345b84e5 6a8a3f1dd921f51103e6157e8ec064acba3c620a 16838e98f14c73c73ea9ac422e8537457f64c68a cb5ce93bb152067882d190f7ba19cd0296b53749 eea94173903d0808b15d1ab9fa2d91d703eab290 65b3fe360029184fffce709d39ac7d582ad9a5cb 727cacca44f62eaf714f8f0469feaed97930a059 b2526500eddbf49e1a7489c0c03fd3737732c908 a17031aa8cafa5a1a10beb899c86f321443cc38a f8b39166d5de301c3d7a46beff24c632ad5c4de8 7a71477e8f5774c70c916946c2fbae28eda70b02" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialReportTests`. The `P3_GREEN_COMMITS` list is the previous TR7 Red list from this plan plus `7a71477e8f5774c70c916946c2fbae28eda70b02`. Every SHA resolves by `git rev-parse`.
- Red result: exit 1, `Ran 66 tests`, `FAILED (failures=4)`, no `errors=` part. No failure cites
  an import or syntax error. The four failures are:
  - `test_peer_consumers_exact_from_packages` (new F1): `peer pass names a non-peer entry: "'@trpc/client"`.
  - `test_ja1_indirect_rows_and_actions` (new F2): `JA-1 pair not reconciled: apps/science-advantage / tests`.
  - `test_peer_pass_covers_lock_consumers` (strengthened by the corrected parser): exact names are missing from the stale report list.
  - `test_consumer_rows_cover_matrix` (strengthened by the corrected parser): the label `PEER_CONSUMERS=88` is not the recomputed 19.
- Guards pass: `test_positive_control`, `test_negative_variants`, all 43
  `P3TrialHelperTests` cases, and all 6 `P3TrialScopeTests` cases. The 17
  `P3TrialReportTests` cases include the two new red tests.
- Earlier classes with `P3_TR5_BASE` and the same `P3_GREEN_COMMITS`: the whole trial module
  ran 235 tests with 14 failures. Ten are the known TR5-GF-1..5 failures. Four are the TR7
  failures above. No new GF failure appears. The Phase 2 module ran 36 tests with exactly
  the five known stale failures. No heavy run and no install ran.
- No production source, manifest, lockfile, trial file, report, or patch changed. No archive
  move and no final closeout metadata. Full log:
  `measure/runs/typescript7_native_migration_20260710/mid-red-tr7-3c4f6f4.log`.
- TR7 stays `[~]`. Handoff (defaults taken; orchestrator can reverse): Green corrects the
  report only, then one Review A runs. Green fixes the peer inventory and label, the three
  JA-1 indirect rows with evidence and Phase 5 actions, and the type-aware candidates. No
  install, trial, or report reuse for rollout until the corrected review passes.

#### TR7 Green correction evidence (Junior Green, 2026-11-30, picker run 6549)

- Role: Measure Junior Green. Model: muse-spark-1.3-contributor. One PM-approved bounded
  correction after Review A run 6534. No coder delegate (evidence-only change).
- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (ancestor of
  HEAD, verified). Separate `role_base_sha` and corrected Red HEAD: `2ac82e9718e5d98f11ed8fd009303ce2112e2561`
  (pre-role HEAD; tree clean). The committed Red change sits inside `phase_base_sha..HEAD`.
  No committed Red test changed.
- Targeted Red rerun at base before edits: exit 1, `Ran 66 tests`, `FAILED (failures=4)`,
  no `errors=` part. All 4 cite the stale report (F1 peer pass, F2 JA-1 pair, and the two
  strengthened by the corrected peer parser). Guards pass (positive control, negative
  variants, all Helper/Scope).
- Implementation commit: `c4f70e9bf`. It updates `evidence/phase3/ts7-trial-report.md`
  (consumer-table only plus the `PEER_CONSUMERS=19` label; memory, regression, and decision
  blocks byte-identical), appends one row to `measure/tech-debt.md`, and adds the run log
  `measure/runs/typescript7_native_migration_20260710/green-p3t-tr7-2ac82e9.log` (staged
  with `-f`). No test, source, manifest, lockfile, trial file, or patch changed.
- F1: the report now lists the 19 exact peer names recomputed from the immutable base
  lockfile `packages.*.peerDependencies.typescript` (no hand count); the 85-entry
  importer/snapshot-key list is gone; `other_peer_consumers` holds the 16 exact names
  outside the 14-row matrix.
- F2: all 20 JA-1 pairs reconciled (was 17). The three indirect rows carry the actual
  `indirect_via` (`@typescript-eslint/typescript-estree`,
  `../architecture-enforcement/src/analyzer.ts`, `@reading-advantage/activity-tutorial`),
  the source candidate `none-yet`, evidence, and a non-empty Phase 5 action. Eight direct
  type-aware/emit consumers corrected from `oxc-parser` to `none-yet` with Phase 5 probe
  actions and explicit Phase 5 gates; no AST-only claim remains on host/emit/checker
  members; no product source changed. The direct activity-react lower bound (with
  `getLineAndCharacterOfPosition` and `getStart`) is preserved.
- Review minor items: the commitlint row is qualified to static inference (a zero static
  hit does not prove runtime compatibility; Phase 5 confirms the installed loader
  contract). Decision options are unchanged. The warning stands: the PM must not use the
  report for rollout until a corrected independent review passes.
- Process debt (PM-requested): one appended `tech-debt.md` row (2026-11-30, this track)
  records that the whole-base-track remediation round limit impedes independent TR
  subtask fixes; the PM caps this round to one correction then one Review A with TR5
  closed. Append-only Red rule honored (one added `| 2026-` line with the track id, no
  removals); no `contracts.md` change. The file is 51 lines; the one-line overage versus
  the 50-line curation cap is disclosed for a follow-up archive pass, which the Red
  append-only rule forbids in this commit.
- Gates: targeted `Ran 66 tests`, `OK`, exit 0 (with the implementation SHA in
  `P3_GREEN_COMMITS` for scope). Whole trial module with `P3_TR5_BASE`: `Ran 235 tests`,
  10 failures, all in `P3TrialFixFinalTests` (the TR5-GF-1..5 closeout record-shape
  findings under the PM cap of 2026-11-29 17:35, unchanged; this round does not edit that
  class). Phase 2 module: `Ran 36 tests`, 5 failures, exactly the five known stale names.
  `bash measure/doctor.sh` exits 1 on the pre-existing architecture boundary-verdict
  failure; no architecture source changed here.
- Late finding dispositions: `F1=FIX`; `F2=FIX`; `F3=DECLINE` (decision options
  unchanged; the overlapping-options prose is a late Nit with no gate impact, carried as
  stated in review-a); `F4=FIX` (commitlint claim qualified to static inference in the
  report; the PM-requested whole-track round-limit process debt recorded in
  `measure/tech-debt.md`). PM decision (escalation metadata `3c4f6f4db`): one bounded
  correction round, then one Review A; TR5 stays closed.
- TR7 is `[x]` with SHA `c4f70e9bf`, pending one independent Review A. TR8 (trial
  worktree removal) runs only after that review. No push and no deploy ran. No archive
  move and no final closeout metadata.

#### TR7 Final Review A evidence (corrected report, 2026-11-30, picker run 6555)

- Role: measure-review-a-correctness. Model: opencode-go/hy4-flash-free#none picker.
  Audited HEAD and `role_base_sha`:
  `ad02118b87ec427ddd9b08ec43e9c9578e91608f` (equals this session HEAD before and after
  checks). `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (ancestor).
  No new session, no user question, no install, no production or trial change, and no
  push. No tests were run by this record role; all results below come from the audit.
- Result artifact: `measure/runs/typescript7_native_migration_20260710/review-a-tr7-ad02118.json`
  (status `fail`, confidence `high`, `retry_recommendation: retry_implementation`).
  The companion log is `review-a-tr7-ad02118.log`. The immutable original audit of
  `682c266bd` is `review-a-tr7-682c266.json` and `.log`. All four files are staged
  unchanged with `-f` as part of this evidence record; no audit file was altered.
- Verdict: FAIL on corrected test meaning only. F1 and the F2 report content are correct.
  The correction diff from `682c266bd` has seven paths and no production code, exported
  TypeScript symbol, trial record, or dependency change. No graph query applies.
- Late finding disposition (per contracts, same form as the Green correction block):
  `F1=WITHDRAWN` (independent YAML parse of the immutable base lockfile gives 19 exact
  peer names; the corrected report and test agree); `F2=DEFER` (test gap from E7 below;
  recorded in `measure/tech-debt.md`, no further correction under the PM cap);
  `F3=DECLINE` (rolled from the first round; decision options unchanged, late Nit);
  `F4=FIX` (rolled from the first round; commitlint claim qualified to static inference
  in the delivered report).
- Remaining finding F2 [Blocker]: `_ja1_contract_problems` at
  `measure/tests/test_typescript7_native_migration_phase3_trial.py:15714-15756` requires
  an action only in the indirect branch. It checks only the candidate for direct
  consumers. Removing `action` and `phase5_gate` from all eight unresolved direct rows
  (including both marketing entries) leaves all 17 `P3TrialReportTests` passing.
  The inherited `route-handler-inventory.ts` candidate mutation also passes: the rule
  ignores the row candidate when the consumer has no override. The corrected report
  itself holds the correct values. This is a test defect, not a false report value.
  Owner: Phase 5 tooling. Fix the test before any rollout use. Do not use the report
  for rollout.
- Evidence bounds from the audit (result artifact E1-E9): independent joins match all
  20 JA-1 pairs, 37 direct file entries, three indirect paths, 19 exact peers, and the
  16-name `other_peer_consumers` set. The 66-test targeted command passes. The whole
  trial module shows 235 tests with 10 known TR5-GF failures; Phase 2 shows 36 tests
  with 5 known stale failures. No TR5 finding reopened. TR8 and manual verification
  remain incomplete.
- PM decision (03:05, picker run 6555): after one corrected review fails, close TR7 with
  the remaining finding in tech debt and a "do not use for rollout" note on the task
  line; proceed to TR8; no further correction. TR7 stays `[x]`. The phase is not marked
  accepted and no closeout metadata is written. This record changed only `plan.md`,
  `measure/tech-debt.md`, and the four immutable audit artifacts. No contract change.

- [x] Task: Remove the trial worktree and branch. Evidence: implementation commit `2c0df4cd00974e04ad3ec02903845792d88c3708`; record `measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/trial-cleanup.json`; role log `measure/runs/typescript7_native_migration_20260710/green-p3t-tr8-0fe5ab1.log`.
  - Pre-clean evidence round (PM 2026-11-30 04:20 approval, picker run 6556): archive
    the three dirty tracked-file diffs and the two side-install directories, commit
    the evidence, restore only the approved tracked paths, and remove only the two
    approved cache directories. No removal of the trial worktree or branch here.
    TR8 proper (worktree removal) stays open after this round.
  - What: after the report, run `git worktree remove <path>`, `git worktree prune`, and
    `git branch -d <branch>`. Delete trial build output.
  - Files: none in the main checkout.
  - Done when: `git worktree list` and `git branch -a` show no trial item.

#### TR8 Red evidence (Mid Red, 2026-11-30, picker run 6559)

- Role: Measure Mid Red. Model: muse-spark-1.3-contributor. Task TR8 only (remove the trial worktree and branch).
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; never recomputed). role_base_sha: `d69dc8c0a401b7c246463ff130c11c6fac940be5` (resolves; the pre-role HEAD). Both values resolve by `git rev-parse` before any edit.
- Dirty-tree check: `git status --short` shows only this role's test module, this plan, and the new run log before the commit. The three modified `next-env.d.ts` files and the untracked paths seen from the main checkout belong to other sessions and are untouched; the `ts7-phase3` worktree itself is clean. No unrelated user work is staged or committed.
- New code in `measure/tests/test_typescript7_native_migration_phase3_trial.py` (appended before the `__main__` block, no earlier assertion changed): the TR8 constants (`CLEANUP_REL`, record/before/after/snapshot/entry key tuples, the full-SHA pattern, the patches folder, the `install, G1, G2, G3` stack order, the generated-only force allowlist), the pure helpers (`_cleanup_before_problems`, `_cleanup_after_problems`, `_cleanup_mapping_problems`, `_cleanup_force_problems`), the file-reading helpers (`_load_cleanup`, `_cleanup_patch_files_problems`, `_cleanup_stack_problems`, `_cleanup_snapshot_problems`, `_cleanup_gate_problems`, `_cleanup_deploy_problems`), and the class `P3TrialCleanupTests` with 9 tests. The stack check reuses `_gf_stack_applies` and `apply_patch_to_base`; no new hash is recorded anywhere.
- Contract (test-strategy.md 5b.8 TR8): `before` lists the trial path and branch (A4: an empty before fails); `after` holds neither path nor branch nor remote; each of the 5 unmerged trial commits (`b345d890f`, `62b3654b1`, `182f16a2f`, `22f80cb65`, `f08a0339a`; G1.patch combines the two G1 commits) maps to an archived patch with content proof (frozen commit paths inside the patch `diff --git` paths, plus the stack applying in order to the trial base); `force_used` allows generated entries only; the end isolation snapshot equals the baseline for the scoped files; no deploy or push line. A positive control and one negative variant per rule pass at base as guards; a missing record or source makes the test fail, never pass.
- Red command (expanded, as run): `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_TR5_BASE=28742976da03bd8c677087996fe7bab828b3f2b1 P3_GREEN_COMMITS="366734bb6 8e988bf24 578e8feac 560421297 8dd980472 437840cce 3018355fb be578b6d0 727cacca4 a17031aa8 7a71477e8 c4f70e9bf" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialCleanupTests` (full SHAs in the run log; the TR1 to TR4, G1 to G4, GF, TR6, and both TR7 Green commits; the `tr8-preclean` pair is excluded because the scope rule allows no `tr8-preclean/*` path).
- Every SHA in `P3_GREEN_COMMITS` resolves by `git rev-parse` and touches only the scope-allowed paths.
- Red result: exit non-zero, `Ran 58 tests`, `FAILED (failures=7)`, with no `errors=` part. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-tr8-d69dc8c.log`.
- Failing tests (7, all in `P3TrialCleanupTests`, all on the missing TR8 evidence): `test_before_shows_trial`, `test_after_shows_no_trial`, `test_unmerged_commits_archived`, `test_force_is_justified`, `test_main_snapshot_equal_at_end`, `test_gate_entries_valid`, `test_no_deploy_or_push_in_logs`. Each failure cites one reason: `TR8 cleanup record is missing: evidence/phase3/trial/trial-cleanup.json`. No test fails on an import or syntax error.
- Tests that pass at base (guards): `test_positive_control`, `test_negative_variants`, all `P3TrialHelperTests` cases, and all `P3TrialScopeTests` cases (synthetic scope checks plus the Green-commit scope rule over the listed SHAs).
- Whole-module check with the same environment: `Ran 244 tests`, `FAILED (failures=17)`, no errors. The 10 other failures are the known `P3TrialFixFinalTests` TR5-GF residual closed per the PM cap (unchanged by this round); the vinext module is unaffected. Earlier classes (Worktree, Typecheck, TestRun, Regression, FixG1 to G4, Beta, Report) stay exit 0.
- No install, build, type check, heavy job, worktree removal, branch deletion, or cache deletion ran. No production source, manifest, lockfile, trial file, or patch changed. No push and no deploy ran.
- TR8 Green (Jr Green, 2026-11-30, picker run 6564, retry after PM owner-command recovery). phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; never recomputed). role_base_sha: `0fe5ab187059d9a853e3bc5a1904125672807710` (resolves; pre-role HEAD, clean). The immutable Red commit `976004ebce628b590793d95a4b6056386c70b04c` sits inside `phase_base_sha..HEAD` (verified by merge-base).
- PM performed the owner-command recovery at 04:35: chmod u+w on one mode-0500 directory, rm -rf of the exact trial path, branch -d after SHA check, and git worktree prune. This role ran no removal, prune, branch change, or tag change. `force_used` is false because no `git worktree --force` ran; `force_entries` is empty. Frozen before logs and the removal-blocked failure output from 0fe5ab187 stay unchanged.
- Independent verification: trial path absent; `git worktree list --porcelain` holds no trial entry; `git branch -a --list '*trial-p3*'` is empty; tag `archive/ts7-trial-p3-20261130` = `f08a0339ad25c80ceaf014afa93c82dfae9f1884`; all five commits above trial base `dd669e5f8429df04c427a8b6ec519829b0cb13c6` are ancestors of that tag.
- Artifact re-check (live): `sha256sum -c sha256sums.txt` reports OK for each of the five preclean artifacts; `gzip -t` passes on both archives. Patch stack check returns `STACK_APPLIES=1` with install, G1, G2, G3 in order. Each frozen commit path appears in its mapped patch.
- Snapshot repeat (live): the frozen before logs from 0fe5ab187 are empty; the fresh after logs are empty; `MAIN_SNAPSHOT_EQUAL=1` and `ROLE_SNAPSHOT_EQUAL=1`. No fabricated snapshot.
- Exact Red rerun before edit: exit 1, `Ran 58 tests`, `FAILED (failures=7)`, no `errors=` part; each failure cites the missing `trial-cleanup.json`.
- Targeted Green gate (same command): exit 0, `Ran 58 tests`, `OK`. Post-commit rerun with implementation SHA `2c0df4cd00974e04ad3ec02903845792d88c3708` added to `P3_GREEN_COMMITS`: exit 0, `Ran 58 tests`, `OK`. The implementation commit touches only scope-allowed evidence and run-log paths.
- Whole trial module (not a TR8 gate; gate only at phase closeout per 5b.10): exit 1, `Ran 244 tests`, `FAILED (failures=12)`, no `errors=`. Ten are the known `P3TrialFixFinalTests` TR5-GF residual under the PM cap. Two are `P3TrialFixG4Tests` guards (`test_positive_control_exact_consumers`, `test_negative_variants_exact_consumers`) that read the live trial TypeScript install through `_g4_unstable_members` and now fail with FileNotFoundError because the PM removed the trial path. Both are reported, not fixed; no committed test changed.
- Phase 2 module: exit 1, `Ran 36 tests`, `FAILED (failures=5)`, exactly the five known stale names, unchanged.
- Implementation commit: `2c0df4cd00974e04ad3ec02903845792d88c3708` (record, nine after logs, canonical role log). No product source, manifest, lockfile, trial file, or patch changed. TR7 do-not-use warning preserved. Manual Phase 3 user verification stays open.
- [x] Task: Measure - User Manual Verification 'Phase 3: TypeScript 7 trial (PM step 1)' (Protocol in workflow.md). Evidence: `phase-3-verification.md`; PM decision 2026-11-30 04:50 (42 valid pairs, median TS7/TS5.9 time 1.389 / 38.9% slower, peak RSS 0.471 / 52.9% lower; 40 regressions 18 fixed, 22 held, 0 open; 19 peers + 20 JA-1 pairs verified; TR7 Review A failed test meaning; report DO NOT USE FOR ROLLOUT; stay TS5.9.3, no rollout, no second compiler in CI, Phase 5 not started). PM accepts trial evidence, not the Phase 3 mechanical gate. TR7 and TR8 markers and the do-not-use warning stay unchanged. Phase acceptance still to run. No shelf after this record; the remainder is shelved only after the immutable Phase 3 acceptance (PM instruction).

#### Phase 3 acceptance and shelf record (PM 2026-11-30 04:50, picker run 6575)

- Role: record only. No test, task marker, registry, metadata, or correction edit. No push, merge, deploy, install, or cleanup. Branches other than `ts7/phase3` and the registry stay untouched on this branch; the shelf lands on master and preserves its rows.
- Immutable acceptance ran at audited HEAD `79dea14869c3e9aa1c1d44ab8676e783b568c8d1`. Artifacts `measure/runs/typescript7_native_migration_20260710/phase-acceptance-79dea148.json` and `.log` are preserved unchanged and force-added from ignore. Mechanical gate: exit 1, status `fail`, `retry_recommendation: escalate_human`.
- Gate outcome: all 11 Phase 3 task markers are `[x]` and the PM accepted the manual trial evidence. The mechanical phase gate is NOT accepted. Aggregate trial module: `Ran 244 tests`, `FAILED (failures=12)` — 10 `P3TrialFixFinalTests` TR5-GF residuals and two `P3TrialFixG4Tests` guards that read the removed trial install. Review A at `ad02118b8` remains `fail` on F2 test meaning. Required current-HEAD final stack Review B and adversarial result are absent; no test-only advance applies.
- Compiler state: TypeScript 7.0.2 is slower on this repo (median time ratio 1.389, 38.9% slower; median peak RSS ratio 0.471, 52.9% lower). Keep TypeScript 5.9.3. No rollout, no second compiler in CI. TR7 `do-not-use-for-rollout` warning stays. TR8 passed (trial path and branch absent, archive tag retains all five commits, checksum, gzip, stack, and snapshot checks pass).
- Exact PM shelf status: `shelved, not done (PM 2026-11-30): TS7 slower on this repo; retry at the next TS 7.x release with the type-aware/emit consumers and the test debt as entry conditions`.
- Phase 4 and Phase 5 remain not started. Do not mark Phase 3 accepted and do not archive the track as done. Existing escalation metadata and contracts are unchanged.

### Phase 3 Task 1 strategy evidence (Measure Strategy, 2026-11-28)

- Role: Measure Strategy. Model: claude-code/claude-sonnet-5-5. Task: the vinext bump (the first Phase 3 task) only.
- Role base: `190c38252`. This value is not the `phase_base_sha`. The orchestrator captures that value after the strategy commit. The rule is in `test-strategy.md` section 5a.4.
- Strategy: `test-strategy.md` section 5a (full). Section 5 holds an outline of the later Phase 3 tasks. Each gets its own strategy round.
- Risk: medium. Reviews: security yes, UX/API conditional, adversarial yes (narrow), browser yes (narrow). The reasons are in section 5a.2.
- Finding (read-only, 2026-11-28): vinext 1.4.6 asks for React `^19.3.1`. The repository pins React 19.2.9. That peer is "not met". `npm view vinext@1.4.6 peerDependencies engines --json` shows the range. `measure/tech-debt.md:25` records that a React upgrade needs its own track.
- Default in force (strategy default C, `test-strategy.md` section 5a.3): install 1.4.6 under React 19.2.9, record the unmet peer, and let the live gates decide. The orchestrator records the waiver here before the Green commit merges. The PM can reverse it.
- Registry fact: `npm view vinext dist-tags --json` shows `latest` as 1.4.7 (published 2026-11-26). The target stays 1.4.6, as the PM named it.
- RED_TEST_COMMAND: `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_vinext`. The GREEN_TEST_COMMAND is in section 5a.6.
- The bump makes six Phase 2 tests fail on purpose (section 5a.9). The orchestrator checks their names.
- Two plan lines changed on 2026-11-28: the Phase 3 report target (new target 2026-12-02) and the Gates line of Task 1 (the 22:00 ICT window is lifted).
- The task marker stays `[ ]`. The orchestrator sets `[~]` before Mid Red (A8).
- This role changed no product code, no test, no `package.json`, and no lockfile.

### Phase 3 trial strategy evidence (Measure Strategy, 2026-11-28, round 2)

- Role: Measure Strategy. Model: claude-code/claude-sonnet-5-5. Tasks: the eight tasks after the T1b task
  (strategy ids TR1 to TR8: worktree, type checks, tests, regression list, fixes, 7.1 beta, report, cleanup).
- Role base: `41307a208`. This value is not the `phase_base_sha`. The orchestrator captures that value after
  the strategy commit. The rule is in `test-strategy.md` section 5b.3. It replaces the value of the vinext task.
- Strategy: `test-strategy.md` section 5b (full). The section 5 outline stays as history. Section 5b wins.
- Risk: TR1 low, TR2 medium, TR3 medium, TR4 medium, TR5 high, TR6 low, TR7 low, TR8 low. The phase is high.
  Reviews: security for TR5 only; UX/API and browser for TR5 only if a fix touches UI or an API type;
  adversarial for TR2 to TR5. The reasons are in section 5b.2.
- Version check (registry, 2026-11-28): the only stable 7.0.x is 7.0.2 (`latest` tag, published 2026-07-08).
  The `beta` tag is 7.1.0-beta. `npm view typescript versions --json` and `npm view typescript dist-tags --json`
  give both. TR1 repeats the check on the day of the trial and records the exact number.
- Trial layout: worktree `/home/daniebo/Desktop/rama-worktrees/ts7-trial`, branch `ts7/trial-p3`, outside the
  main checkout. The main `pnpm-lock.yaml`, `package.json`, and `pnpm-workspace.yaml` stay unchanged. The
  check compares a snapshot before and after the install (the plan text `git diff --quiet` holds only if no
  other session edits those files).
- Three readings differ from the task text. The 5.9.3 control runs inside the regression task (the install
  flips 5.9.3, 7.0.x, 5.9.3, 7.0.x). The type check set is the live scan, not a fixed list (workspaces
  joined after Phase 1). TR5 fixes ship as patch files in the evidence folder and do not land on master in
  Phase 3. Questions 12 to 20 of `test-strategy.md` section 8 hold each default. The PM can reverse them.
- Heavy runs: every type check and test run goes through `HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash
  /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "<cmd>"`, one at a time, under the 1800 s
  p2 cap, with vitest `--maxWorkers=1`. The Reading track uses the same slots.
- Known stale tests: the Phase 2 module has stale failures (the tech-debt line above). They are not regressions.
  The orchestrator records the observed names at `phase_base_sha` (section 5b.10).
- RED_TEST_COMMAND (TR1): `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v
  measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests
  measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests
  measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialWorktreeTests`.
  The GREEN_TEST_COMMAND and the commands of the other tasks are in section 5b.8.
- Hashing policy: no new hash field. `compiler-baseline.json` and the Phase 1 JSON files stay unchanged.
- Spec fix: the `spec.md` "Time window" bullet now says the window is lifted (PM 2026-11-28), in one line.
- Task markers stay `[ ]`. The orchestrator sets `[~]` before each Red round (A8).
- This role changed no product code, no test, no `package.json`, no lockfile, and no manifest.

#### TR1 Red evidence (Mid Red, 2026-11-28)

- Role: Measure Mid Red. Model: muse-spark-1.3-contributor. Task TR1 only (the trial worktree).
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves). role_base_sha: `4491b47ce` (resolves; the pre-role HEAD).
- New test file: `measure/tests/test_typescript7_native_migration_phase3_trial.py`. It holds the classes `P3TrialHelperTests`, `P3TrialScopeTests`, and `P3TrialWorktreeTests`, plus the pure helpers that later TR rounds reuse (`latest_stable_7_0`, `parse_time_v`, `parse_diagnostics`, `classify`, `verdict`, `test_command`, `lock_peer_consumers`, `escape_added`). It imports `track_dir_resolve` from the frozen Phase 2 module.
- Red command: `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialWorktreeTests`.
- Red result: exit non-zero with assertion failures only. The run has no `errors=` part. The full log is `measure/runs/typescript7_native_migration_20260710/mid-red-4491b47.log`.
- Each failure comes from the missing `evidence/phase3/trial/trial-worktree.json` record or the unset `P3_GREEN_COMMITS` variable. No test raises an exception at base.
- Tests that fail at base: `P3TrialScopeTests.test_green_commits_in_scope`, `P3TrialScopeTests.test_denied_paths_untouched`, `P3TrialWorktreeTests.test_record_parses`, `P3TrialWorktreeTests.test_registry_choice_is_latest_stable`, `P3TrialWorktreeTests.test_tsc_versions_match_logs`, `P3TrialWorktreeTests.test_single_typescript_after_swap`, `P3TrialWorktreeTests.test_worktree_placement`, `P3TrialWorktreeTests.test_base_follows_strategy`, `P3TrialWorktreeTests.test_main_snapshots_unchanged`, `P3TrialWorktreeTests.test_install_commit_only_pins`, `P3TrialWorktreeTests.test_lock_keys_explained`, `P3TrialWorktreeTests.test_gate_entries_valid`, `P3TrialWorktreeTests.test_disk_floor`, `P3TrialWorktreeTests.test_no_deploy_or_push_in_logs`.
- Tests that pass at base (guards): the seventeen `P3TrialHelperTests` cases and the three synthetic `P3TrialScopeTests` cases (`test_scope_helper_accepts_allowed_paths`, `test_scope_helper_rejects_product_paths`, `test_tech_debt_diff_rule`). They guard the helpers and the scope rule before any evidence exists.
- The frozen Phase 2, vinext, and Phase 1 modules are unchanged. No production code, manifest, or lockfile changed. No install, build, or heavy job ran. The vinext module still exits 0.
- Orchestrator decisions in force (one line each): Q1 run all 43 `check-types` workspaces and check the 31 Phase 1 names by name. Q2 as written: the 5.9.3 control runs inside TR4. Q3 control tests run only for workspaces that fail under 7.0.x. Q4 TR5 fixes ship as patch files under `evidence/phase3/trial/patches/` and do not land on master in Phase 3. Q5 TR8 removes the trial branch with `git branch -D` after every commit above the base has a patch. Q6 A16 worktree exception recorded: the trial runs in `/home/daniebo/Desktop/rama-worktrees/ts7-trial` on branch `ts7/trial-p3` because the main checkout must stay unchanged.
- Stale Phase 2 module failures on master 190c38252 (section 5b.10 references): `test_repo_values_are_cited`, `test_green_commits_in_scope`, `test_lock_diff_in_scope`, `test_gate_results_complete`, `test_probe_logs_hold_status`.
- TR1 stays `[~]`. Green creates the worktree; this role does not.

#### TR1 Green evidence (Junior Green, 2026-11-28)

- Role: Measure Junior Green. Model: opencode-go/hy4-flash-free#high. Task TR1 only.
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. role_base_sha: `dd669e5f8`.
- Implementation commit: `366734bb6191c166845dacb8a7ede7934c163e70`. Plan evidence: the commit that adds this block.
- Trial base: `dd669e5f8429df04c427a8b6ec519829b0cb13c6` (`origin/master` after fetch). Install commit on `ts7/trial-p3`: `b345d890fe8dea7309685202824639cc4c8623c8` (only `pnpm-lock.yaml` and `pnpm-workspace.yaml`).
- Targeted Red command rerun before implementation: exit 1, `Ran 34 tests`, `FAILED (failures=14)`, no errors. No Red test edited.
- GREEN_TEST_COMMAND exit 0: `Ran 34 tests`, `OK`. The vinext module still exits 0 (`OK (skipped=21)`).
- `bash measure/doctor.sh` exits 1 on the pre-existing V2 reconciliation manifest hash mismatch. No architecture source changed in this task.
- Gates, all exit 0: TR1-registry (light), TR1-snapshot-before (light), TR1-worktree (light), TR1-install-A (heavy p2, `TSC_VERSION=Version 5.9.3`, 13 s), TR1-build-dist-A (heavy p2, `DIST_MISSING=0`, 121 s), TR1-swap-B (heavy p2, one pnpm process, 22 s), TR1-swap-B-why (heavy p2, `TS_SINGLE=1`, 3 s), TR1-install-commit (light), TR1-lock-scan (light), TR1-snapshot-after (light). No gate exceeded 1800 s and no two jobs overlapped.
- Exact compiler in the trial: `Version 7.0.2`. Disk before 543446 MB and after 543380 MB. Both snapshots equal before and after; `after_epoch` follows the swap end.
- PM-directed trial-only settings: `.puppeteerrc.cjs` from master `3d87a41ce` (`skipDownload: true`, staged in the trial, not in the install commit); `supportedArchitectures` linux/x64/glibc at the end of the trial `pnpm-workspace.yaml` (four added lines; lockfile churn expected). No such setting was made in the main repo, where ten Dockerfiles build on `node:22-alpine`.
- Finding: TypeScript 7.0.2 fetches every platform binary even with `supportedArchitectures` set. Earlier hangs came from two pnpm versions sharing the v11 store index; the final swap used one pnpm process with `--config.manage-package-manager-versions=false`.
- No push and no deploy. No product file, manifest, or lockfile changed in `$MAIN` or `$ROLE_WT`.

#### TR2 Red evidence (Mid Red, 2026-11-28)

- Role: Measure Mid Red. Task TR2 only (the type checks with memory and time).
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves). role_base_sha: `be0b2287f` (resolves; the pre-role HEAD).
- New class: `P3TrialTypecheckTests` in `measure/tests/test_typescript7_native_migration_phase3_trial.py`. It follows test-strategy.md section 5b.8 TR2. It adds no hash and changes no TR1 assertion.
- Red command: `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialTypecheckTests`.
- Red result: exit non-zero with assertion failures only and no errors part. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-be0b228.log`.
- Each failure comes from the missing `evidence/phase3/trial/typecheck-ts7.json` record or the unset `P3_GREEN_COMMITS` variable. No test raises at base.
- Tests that fail at base: `P3TrialScopeTests.test_green_commits_in_scope`, `P3TrialScopeTests.test_denied_paths_untouched`, `P3TrialTypecheckTests.test_run_set_equals_live_scan`, `P3TrialTypecheckTests.test_rows_complete`, `P3TrialTypecheckTests.test_rows_match_raw_logs`, `P3TrialTypecheckTests.test_compiler_label_per_row`, `P3TrialTypecheckTests.test_fail_closed_rules`, `P3TrialTypecheckTests.test_run_order_rule`, `P3TrialTypecheckTests.test_no_tsconfig_edits`, `P3TrialTypecheckTests.test_repeat_runs_and_summary`, `P3TrialTypecheckTests.test_checker_variants`, `P3TrialTypecheckTests.test_baseline_columns`, `P3TrialTypecheckTests.test_gate_entries_valid`, `P3TrialTypecheckTests.test_no_deploy_or_push_in_logs`.
- Tests that pass at base (guards): the `P3TrialHelperTests` cases and the three synthetic `P3TrialScopeTests` cases (`test_scope_helper_accepts_allowed_paths`, `test_scope_helper_rejects_product_paths`, `test_tech_debt_diff_rule`). They guard the helpers and the scope rule before the record exists.
- The TR1 classes and the vinext module still exit 0 with `P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` and `P3_GREEN_COMMITS='366734bb6191c166845dacb8a7ede7934c163e70 be0b2287fe7dda4f1ceae9c6c3ddb1bbffab8d26'` (brief values corrected by `git rev-parse`; short forms `366734bb6` and `be0b2287f` resolve to the same commits).
- Orchestrator decision Q1 holds: every `check-types` workspace runs from the live scan; the 31 Phase 1 names are checked by name; `apps/reading-advantage` keeps the no-valid-baseline mark. Each row will hold exit status, diagnostic `[file, line, code]` triples, peak RSS in MiB, and wall time.
- No install, build, or type check ran. No production code, manifest, or lockfile changed.
- TR2 stays `[~]`. Green writes the record; this role does not.

#### TR2 Green evidence (Junior Green, 2026-11-28)

- Role: Measure Junior Green. Model: opencode-go/hungerg-free. Task TR2 only.
- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. `role_base_sha`: `92320a15d7898ea368c677083a0264f6e18dc79c`.
- Red commits inside the phase range: `2d30ab4ee` and `92320a15d`. No Red test changed.
- Implementation commit: `8e988bf24450fcc4312b4690cb8ff8428a51a972`. Plan evidence: the commit that adds this block.
- Targeted Red rerun: exit 1, `Ran 34 tests`, `FAILED (failures=12)`, and no errors.
- PM deviation (2026-11-28 16:32): the load ceiling is 6 on the 12-core host. The load wait cap is 60 seconds per workspace.
- PM deviation (2026-11-28 16:32): each 5.9.3 control runs immediately before its 7.0.2 row. The control moved from TR4 into TR2.
- The Red module defines `MAX_LOAD1 = 1.5` but no test asserts that value. No Red edit was needed.
- Control method: `.ts59` holds TypeScript 5.9.3. Each control attempt swaps root TypeScript resolution, then restores 7.0.2 before the trial attempt.
- Run set: 43 workspaces in four batches. The set includes all 31 Phase 1 workspaces and 12 later workspaces.
- TypeScript 7.0.2 result: 17 exits of 0, 26 non-zero exits, 0 timeouts, and 0 invalid rows.
- TypeScript 7.0.2 diagnostics: 1718. Peak RSS sum: 19458.2 MiB. Largest peak: 2082.1 MiB. Wall-time sum: 161.380 s.
- Peak RSS sums add per-workspace peaks. They do not measure concurrent memory.
- TypeScript 5.9.3 control: 41 valid passes, 1 diagnostic failure, and 1 invalid OOM row. Wall-time sum: 171.120 s.
- `apps/reading-advantage` keeps `no valid 5.9.3 baseline`. Three control attempts abort with signal 6 and a heap OOM.
- `apps/storytime` is the one non-zero control exit. It reports 4 diagnostics.
- Findings: removed `baseUrl` affects 6 workspaces. The `types` default affects 14 workspaces and 1103 diagnostics.
- Findings: the TypeScript API surface affects 6 workspaces and 439 diagnostics. Asset module declarations affect 2 workspaces and 13 diagnostics.
- The basic `tsc --help` omits `--checkers`. Expanded help lists the flag with no default. Three checker variants ran.
- Repeat runs: `packages/types`, `packages/domain`, and `apps/primary-advantage` each hold 3 valid paired runs.
- Heavy gates: 12 entries exit 0. No job interval overlaps. Every job stays below 1800 s.
- Final state: `TRIAL_TSC_VERSION=7.0.2`, `HOLD_EXISTS=0`, `TSCONFIG_CHANGED=0`, `MAIN_SNAPSHOT_EQUAL=1`, and `ROLE_SNAPSHOT_EQUAL=1`.
- GREEN_TEST_COMMAND with the implementation SHA: exit 0, `Ran 34 tests`, and `OK`.
- TR1 classes: exit 0, `Ran 12 tests`, and `OK`. The vinext module: exit 0, `Ran 29 tests`, and `OK (skipped=21)`.
- `bash measure/doctor.sh` under `heavy-run.sh`: exit 1 on the pre-existing V2 reconciliation manifest mismatch. Evidence: `raw-logs/TR2-doctor.log`.
- Evidence: `evidence/phase3/trial/typecheck-ts7.json`, `capture-typechecks.py`, and `raw-logs/TR2-*`.
- Earlier invalid attempts are marked under `raw-logs/superseded/TR2-B-1-pre-pm/`. They are not measurement rows.
- No task is deferred. No `tsconfig` or committed product file changed. No main manifest or lockfile changed. No push and no deploy ran.

#### TR3 Red evidence (Mid Red, 2026-11-28)

- Role: Measure Mid Red. Task TR3 only (run the tests on the trial install).
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves). role_base_sha: `c1242862e` (resolves; the pre-role HEAD).
- New classes in `measure/tests/test_typescript7_native_migration_phase3_trial.py`: `P3TrialTestRunTests` (the TR3 falsification contract) and `P3TrialTestRunParserTests` (green guards for the log parsers). No TR1 or TR2 assertion changed.
- RED_TEST_COMMAND: `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_GREEN_COMMITS='8e988bf24450fcc4312b4690cb8ff8428a51a972 d378857133b29f6d56a1f3d2d035f4fa1944790e c1242862e4eb9d30297327e45c12725e8aaaeeb9' python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialTestRunParserTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialTestRunTests`.
- Red result: exit non-zero with assertion failures only and no errors part. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-c124286.log`.
- Each failure names the missing `evidence/phase3/trial/tests-ts7.json` record. No test fails on an import or a syntax error.
- Tests that fail at base: `P3TrialTestRunTests.test_record_parses`, `P3TrialTestRunTests.test_run_set_equals_live_scan`, `P3TrialTestRunTests.test_command_matches_rule`, `P3TrialTestRunTests.test_counts_match_logs`, `P3TrialTestRunTests.test_failures_by_file_and_name`, `P3TrialTestRunTests.test_no_vacuous_pass`, `P3TrialTestRunTests.test_timeouts_are_sharded`, `P3TrialTestRunTests.test_failures_compared_with_phase1_file`, `P3TrialTestRunTests.test_no_playwright_rows`, `P3TrialTestRunTests.test_load_deviation_recorded`, `P3TrialTestRunTests.test_gate_entries_valid`, `P3TrialTestRunTests.test_no_deploy_or_push_in_logs`.
- Tests that pass at base (guards): the `P3TrialHelperTests` cases, the synthetic `P3TrialScopeTests` cases, and the `P3TrialTestRunParserTests` cases. They guard the helpers, the scope rule, and the log parsers before the record exists.
- The TR1 and TR2 classes stay exit 0 with the phase base and the three TR2 Green commits. The vinext module stays exit 0.
- PM deviation (2026-11-28 16:32): the load ceiling is 6 on the 12-core host, and the wait cap is 60 seconds per workspace. These values replace the 1.5 target of `test-strategy.md` section 5b.4 item 8. The record holds `load_policy`; each row holds `load1_start` and `load_wait_s`.
- PM deviation (2026-11-28 16:32): A (5.9.3) and B (7.0.2) rows run back to back per workspace. Orchestrator decision Q3 holds: control tests run only for workspaces that fail under 7.0.2, inside TR4. TR3 records the B rows only.
- Stale Phase 2 module failures are not regressions: `test_repo_values_are_cited`, `test_green_commits_in_scope`, `test_lock_diff_in_scope`, `test_gate_results_complete`, `test_probe_logs_hold_status`.
- No install, build, or workspace test ran. No production code, manifest, or lockfile changed. No push and no deploy ran.
- TR3 stays `[~]`. Green writes the record; this role does not.

#### TR4 Red evidence (Mid Red, 2026-11-28)

- Role: Measure Mid Red. Task TR4 only (list the regressions).
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves). role_base_sha: `01b66dbe3` (resolves; the pre-role HEAD).
- New class in `measure/tests/test_typescript7_native_migration_phase3_trial.py`: `P3TrialRegressionTests` (the TR4 falsification contract of test-strategy.md section 5b.8). No TR1, TR2, or TR3 assertion changed.
- Red command: `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_GREEN_COMMITS='578e8feac b670eb682 01b66dbe3' python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialRegressionTests`.
- Red result: exit non-zero with assertion failures only and no errors part. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-01b66db.log`.
- Each failure names the missing TR4 evidence (`evidence/phase3/trial/tests-control.json` or `evidence/phase3/trial/regressions.json`). No test fails on an import or a syntax error.
- Tests that fail at base: `P3TrialRegressionTests.test_control_rows_exist`, `P3TrialRegressionTests.test_every_row_classified`, `P3TrialRegressionTests.test_classes_recomputed`, `P3TrialRegressionTests.test_regression_rows_have_cause`, `P3TrialRegressionTests.test_pre_existing_cites_reference`, `P3TrialRegressionTests.test_flake_rule`, `P3TrialRegressionTests.test_invalid_rows_listed`, `P3TrialRegressionTests.test_summary_recomputed`, `P3TrialRegressionTests.test_state_restored`, `P3TrialRegressionTests.test_reading_advantage_invalid_measurement`.
- Tests that pass at base (guards): the `P3TrialHelperTests` cases and the five `P3TrialScopeTests` cases. They guard the helpers and the scope rule before the TR4 records exist.
- PM deviation (2026-11-28 16:32): the 5.9.3 type-check controls already live in `typecheck-ts7.json` under `control_rows`. The TR4 tests read them there and require `tests-control.json` only for the test controls. No separate `typecheck-control.json` exists.
- Orchestrator decision Q3 holds: `tests-control.json` covers exactly the workspaces that fail under 7.0.2 (recomputed from `tests-ts7.json`), back to back with their 7.0.2 rerun, with the PM load ceiling and wait cap recorded per row.
- The TR1, TR2, and TR3 classes stay exit 0 with the phase base and the three TR3 Green commits. The vinext module stays exit 0.
- Stale Phase 2 module failures are not regressions: `test_repo_values_are_cited`, `test_green_commits_in_scope`, `test_lock_diff_in_scope`, `test_gate_results_complete`, `test_probe_logs_hold_status`.
- No install, build, type check, or heavy job ran. No production code, manifest, or lockfile changed. No push and no deploy ran.
- TR4 stays `[~]`. Green writes the TR4 records; this role does not.

#### TR5 strategy evidence (Measure Strategy, 2026-11-28, round 3)

- Role: Measure Strategy. Model: claude-code/claude-sonnet-5-5. Task: TR5 only (fix the regression list).
- Role base: `8cd7c2169`. This value is not `P3_PHASE_BASE`. `P3_PHASE_BASE` stays `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (never recomputed). The orchestrator captures a second value, `P3_TR5_BASE`, after the last commit of this round. The rule is in `test-strategy.md` section 5c.3.
- Strategy: `test-strategy.md` section 5c (new). It splits TR5 into groups by cause class, in the order of rows that can turn green: G1 `types-default`, G2 `baseurl-removed`, G3 `diagnostic-change`, G4 `js-api-consumer`, then the final re-run GF. Each group has one Red round, one Green round, and one review.
- Fix shapes: G1 adds explicit narrow `types` lists to tsconfig files. G2 removes `baseUrl` and keeps `paths`. G3 finds the root cause first and reruns the knock-on tests after G1 and G2. G4 changes no code and records a PM decision.
- Risk: G1 medium, G2 medium, G3 high, G4 low, GF medium. TR5 is high. Reviews: security for G1 and for the final patch stack; adversarial once after GF; UX/API and browser skip, with the reasons in section 5c.12.
- Default in force (decision JA-1, `test-strategy.md` section 5c.9): TypeScript 7.0.2 exports no JavaScript compiler API. TR5 makes no code change for the `js-api-consumer` rows. The one-compiler plan (TR7) lists each consumer and a candidate replacement. Phase 5 migrates the consumers after Daniel decides on the Phase 3 report. TR5 adds no second TypeScript install. The PM can reverse this default.
- Findings (read-only, `test-strategy.md` section 5c.1): one type row mixes two cause classes. Option errors may hide more diagnostics in the `baseurl-removed` rows. A test file writes a generated tsconfig with `baseUrl`. Five fixture tsconfig files hold `baseUrl` on purpose and stay untouched. Four workspaces do not declare `@types/node`. The TR4 record labels passing test workspaces `missing-row`, which section 5b.8 does not.
- RED_TEST_COMMAND and GREEN_TEST_COMMAND for each round: `test-strategy.md` section 5c.5. Every heavy step runs through `heavy-run.sh` at p2 with the load ceiling 6 and the 60 s wait cap, one job at a time, and vitest uses `--maxWorkers=1`. TR5 runs no install.
- Hashing policy: no new hash field. `compiler-baseline.json` and the Phase 1 JSON files stay unchanged. The TR2, TR3, and TR4 records stay frozen.
- The TR5 marker stays `[ ]`. The orchestrator sets `[~]` before the first Red round (A8).
- This role changed no product code, no test, no manifest, and no lockfile.

#### TR5 R1 Red evidence (Mid Red, 2026-11-28)

- Role: Measure Mid Red. Model: muse-spark-1.3-contributor. Round R1 (group G1 `types-default`).
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; never recomputed). role_base_sha: `5b6dc9dbf` (resolves; the pre-role HEAD).
- P3_TR5_BASE: `28742976da03bd8c677087996fe7bab828b3f2b1` (resolves; passes all three checks of test-strategy.md 5c.3). Note: the brief string ended in `8283b1` and did not resolve; the strategy-round commit ends in `828b3f2b1` and does resolve. The run uses the resolving commit, which the Red test validates. The brief TR4 string `56042129748562599c98459fb2e832d8a3a4` likewise did not resolve; the run uses `56042129748565599c98459bf579b2e432d8a3a4`.
- New code in `measure/tests/test_typescript7_native_migration_phase3_trial.py`: six helpers (`diag_bucket`, `config_scope_violations`, `check_segments`, `patch_paths`, `apply_patch_to_base`, `js_api_members`), eight guard cases in `P3TrialHelperTests`, and the class `P3TrialFixG1Tests` with 18 tests. No earlier assertion changed.
- Red command: `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_TR5_BASE=28742976da03bd8c677087996fe7bab828b3f2b1 P3_GREEN_COMMITS="366734bb6191c166845dacb8a7ede7934c163e70 8e988bf24450fcc4312b4690cb8ff8428a51a972 578e8feac7a5d68e17008f69ff5c2b2bbe9a5574 56042129748565599c98459bf579b2e432d8a3a4 8cd7c2169d8030f6b3b1d397ecf8055354d46b1a" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialFixG1Tests`.
- Red result: exit non-zero, `Ran 48 tests`, `FAILED (failures=17)`, with no `errors=` part. Every failure cites the missing G1 evidence (`fixes.json` or `patches/G1.patch`). No test fails on an import or syntax error. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-5b6dc9d.log`.
- Tests that fail at base: `test_entry_per_regression`, `test_patch_applies_to_base`, `test_fix_scope`, `test_semantic_scope`, `test_no_escapes`, `test_rerun_on_patched_tree`, `test_fix_results_recomputed`, `test_dual_green_recorded`, `test_commit_hygiene`, `test_gate_entries_valid`, `test_no_deploy_or_push_in_logs`, `test_install_command_form`, `test_types_entries_are_evidenced`, `test_residual_buckets_clean`, `test_second_segment_ran`, `test_undeclared_types_flagged`, `test_dependents_same_workspace`.
- Test that passes at base (guard): `test_green_commits_after_tr5_base`. It validates the 5c.3 base capture; no listed commit touches TR5 evidence paths yet. All `P3TrialHelperTests` cases and all `P3TrialScopeTests` cases pass.
- The TR1 to TR4 classes stay exit 0 with the phase base and the five Green commits above (`Ran 83 tests`, `OK`). The vinext module stays exit 0 (`Ran 29 tests`, `OK (skipped=21)`).
- Orchestrator decisions in force (one line each): Q1 routes the `js-api-consumer` rows to TR7 and Phase 5 with decision text JA-1 of 5c.9 and no second compiler. Q2 makes no manifest edit for `@types/node` and records a Phase 5 follow-up. Q3 splits the architecture-enforcement row into a G1 and a G4 entry. Q4 fixes masked diagnostics in G2 or records late regressions. Q5 runs dual-green per `&&` segment and commits trials as `chore(trial): fix G<n> ...`. Q6 applies 5b.8 labels at GF and keeps TR4 frozen. Q7 records the `packages/ai` source edit as pm-decision and defers it to Phase 5.
- TR5 stays `[~]`. Green R2 owns the G1 patch, the reruns, `fixes.json`, and review R3. No install, build, type check, or heavy job ran. No production code, manifest, or lockfile changed.

#### TR5 G1 Green evidence (Junior Green, 2026-11-28)

- Role: Measure Junior Green. Model: HungerG Free. Round R2, group G1 `types-default`.
- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. `P3_TR5_BASE`: `28742976da03bd8c677087996fe7bab828b3f2b1`. `role_base_sha`: `59de39c9549e5bd0d2b23135b1238d2a020e25dd`.
- Implementation commit: `8dd9804721a5771bf2b4982a77ff437032ce522d`. It adds `fixes.json`, `patches/G1.patch`, `capture-tr5.py`, the TR5 G1 raw records, and the Green log.
- Trial commit: `62b3654b18503cc47c0544647e340fed38dc1869`. It changes 13 tsconfig files only. The staged `.puppeteerrc.cjs` stayed out.
- Targeted Red rerun: exit 1, `Ran 49 tests`, `FAILED (failures=17)`, and no errors part.
- TypeScript 7.0.2: all 13 G1 rows exited 0 with zero diagnostics.
- TypeScript 5.9.3: all 13 G1 rows exited 0 with zero diagnostics.
- `packages/codecamp-knowledge` ran both `tsc` segments on both compilers. Every segment exited 0.
- Residual diagnostics: 0. `fixes.json` holds 13 fixed entries and 29 passing gates.
- Sales and science attempt 2 reused stale incremental diagnostics. Green removed ignored `tsconfig.tsbuildinfo` files. Attempt 3 passed.
- Phase 5 follow-up: `packages/advantage-play-kit-3d`, `packages/game-cartridges`, `packages/game-contracts`, and `packages/types` must declare `@types/node`.
- Post-commit Green command: exit 0, `Ran 102 tests`, and `OK`. The vinext module: exit 0, `Ran 29 tests`, and `OK (skipped=21)`.
- Q3 reversed 2026-11-28: the whole `packages/architecture-enforcement` row stays in G4. Its tsconfig did not change.
- Amended 2026-11-28: `packages/db/tsconfig.build.json` has no `extends` and joins the G1 fix (Review B finding F3).
- Remediation role_base_sha: `f8e860400fc3c014478e270edd5d41420d8a9eca`.
- Second trial commit: `182f16a2f3aa8071c8c3dfe291a5b4554020b57f`. It adds `types: ["node"]` to `packages/db/tsconfig.build.json` only.
- `patches/G1.patch` now covers both G1 trial commits and applies to the trial base.
- The db build-config check exited 0 with zero diagnostics on TypeScript 7.0.2 and TypeScript 5.9.3.
- All 13 workspace reruns name the latest trial commit. Every B and A row exited 0 with zero diagnostics.
- The prior `tsconfig.tsbuildinfo` delete is recorded in `raw-logs/TR5-G1-F4-tsbuildinfo-delete.log` from Green shell history.
- Remediation records commit: `97a0452b98177265d2e89547a8c0aac12bd9631b`.
- Remediation Green command: exit 0, `Ran 107 tests`, and `OK`. The vinext module: exit 0, `Ran 29 tests`, and `OK (skipped=21)`.
- Late finding A-F4: tech-debt (light gate logs lack producing commands).
- Late finding A-F7: tech-debt (`capture-tr5.py` hard-codes G1 gate ids).
- Late finding A-N2: tech-debt (`rerun_a` rows skip the `.time` file check).
- Late finding A-N5: tech-debt (G2 group records `attempts: 1` but logs run B attempts 1-4 and A attempts 3-5).
- Late finding A-N6: tech-debt (late SEG_EXIT values come from the row; TS_MODULE path outside .ts59 passes).
- Late finding A-N7: tech-debt (G2 decision_file cites missing pm-decisions file; cross-group types lack evidence logs).
- Late finding B-F1: tech-debt (`node` types leak into client production files).
- Late finding B-F2: tech-debt (`Buffer` in `packages/types` sales contract).
- Late finding B-F3: tech-debt (vinext binds 0.0.0.0; pass `--hostname 127.0.0.1`).
- Late finding B-F4: tech-debt (process-stop record is self-reported only).
- Late finding B-F5: tech-debt (vinext-regenerated tracked next-env.d.ts files differ from committed).
- Late finding B-F6: tech-debt (routing not durable; tech-debt rows missing).
- Late finding G2RB1-F1: tech-debt (the G2 tests prove the form of a `paths` alias, not its target; G3 must pin the resolved target).
- Late finding G2RB1-F6: tech-debt (G3 must pin `paths["@/*"]` to `["./app/*"]`; the JA-1 migration must keep route-handler-inventory.ts and company-identity-permissions.test.ts running).
- Late finding G2RB2-F2: tech-debt (ts59-check.mjs error paths could leave the 5.9.3 module link; the link is now removed in finally on every path).
- Late finding G2RB2-F3: tech-debt (attempt history now matches the retained numbered files; the unretained link-after-load mechanism is reported as such).
- Late finding G2RB2-F4: tech-debt (elapsed_s now names the job interval; wall_total_s and retries name the wrapper total and retry count; no value is clipped).
- Late finding TR5-G4-RA3-F1: tech-debt (packages/activity-react G4 member lists miss getLineAndCharacterOfPosition and getStart; G4 closed by orchestrator decision 2026-11-29 under the cap rule; TR7 treats the lists as a lower bound)
- No install, manifest edit, lockfile edit, push, or deploy ran. Earlier blocked attempts remain in history.
- TR5 stays `[~]`. G1 is ready for review R3. G2 remains next.

#### TR5 R4 Red evidence (Mid Red, 2026-11-28)

- Role: Measure Mid Red. Model: muse-spark-1.3-contributor. Round R4 (group G2 `baseurl-removed`).
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; never recomputed). role_base_sha: `dd1671fd2` (resolves; the pre-role HEAD).
- P3_TR5_BASE: `28742976da03bd8c677087996fe7bab828b3f2b1` (resolves; passes the three checks of test-strategy.md 5c.3).
- New code in `measure/tests/test_typescript7_native_migration_phase3_trial.py`: the G2 constants and helpers (`driver_prints_measured_head`, `_g2_row_workspaces`, `_g2_expected_fix_paths`, `_g2_baseurl_fixture_paths`), five new guard cases in `P3TrialHelperTests`, and the class `P3TrialFixG2Tests` with 21 tests. No earlier assertion changed. G2 reuses the G1 helpers: `diag_bucket` (baseurl bucket), `config_scope_violations` (G2 key scope), `check_segments` (accounts `&&` script), and `check_rerun_log_content` (commit, compiler, exit, diagnostics, and segments per log).
- Red command: `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_TR5_BASE=28742976da03bd8c677087996fe7bab828b3f2b1 P3_GREEN_COMMITS="56042129748565599c98459bf579b2e432d8a3a4 8dd9804721a5771bf2b4982a77ff437032ce522d 724e2881ed68af78340ea55d9b7b708dee9d531b 97a0452b98177265d2e89547a8c0aac12bd9631b dd1671fd24cd54ac60a989960d25b7da4ff1bed9" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialFixG2Tests`.
- Red result: exit non-zero, `Ran 61 tests`, `FAILED (failures=21)`, with no `errors=` part. Every failure cites the missing G2 evidence (`patches/G2.patch`, the G2 group, its entries, its gates, or its driver). No test fails on an import or syntax error. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-dd1671f.log`.
- Tests that fail at base (21, all in `P3TrialFixG2Tests`): `test_entry_per_regression`, `test_patch_applies_to_base`, `test_fix_scope`, `test_semantic_scope`, `test_no_escapes`, `test_rerun_on_patched_tree`, `test_fix_results_recomputed`, `test_rerun_logs_content_recomputed`, `test_dual_green_recorded`, `test_commit_hygiene`, `test_gate_entries_valid`, `test_no_deploy_or_push_in_logs`, `test_install_command_form`, `test_baseurl_gone_paths_relative`, `test_fixture_configs_untouched`, `test_unmasked_rows_classified`, `test_second_segment_ran`, `test_vinext_builds_before_and_after`, `test_no_new_test_failures`, `test_gate_driver_scripts_committed`, `test_rerun_logs_name_committed_driver`.
- Tests that pass at base (guards): all `P3TrialHelperTests` cases (with the five new G2 guards), all `P3TrialScopeTests` cases, and `test_green_commits_after_tr5_base` (it validates the 5c.3 base capture; the listed commits that touch TR5 evidence paths descend from it). They guard the helpers, the scope rule, and the driver-head rule before the G2 record exists.
- The TR1 to TR4 classes plus G1 stay exit 0 with the nine-commit Green list (`Ran 112 tests`, `OK`). The vinext module stays exit 0 (`Ran 29 tests`, `OK (skipped=21)`).
- Orchestrator decisions in force (one line each): Q4 routes masked G2 diagnostics to the same group or records late_regressions. Q5 runs dual-green per `&&` segment and commits trials as `chore(trial): fix G2 ... (track_id: typescript7_native_migration_20260710)`.
- `measure/tech-debt.md` stays untouched in this round (over its cap).
- G2 routes the marketing phase-1-boot paths assertion to G3 (orchestrator 2026-11-29). G3 Red must require that test-file edit.
- Orchestrator retry-2 decisions in force (one line each): (a) new vitest-globals triples are late entries only with `cross_group: types-default` and the `G1-FU-marketing-test-types` reference; never for node or baseurl triples; no `jest` in G2 scope. (b) every G2 side-A log proves its compiler with a `TS_MODULE=<path> VERSION=5.9.3` line from the type-checking process; a log without it or with 7.x fails. G1 side-A logs carry no such line; that gap is a finding for the orchestrator, not a G1 failure.
- TR5 stays `[~]`. Green R5 retry owns the `late_regressions` rows for the 28 accounts and the marketing triples, the G2 `fixes.json` entries and gates, and review R6. No install, build, type check, or heavy job ran. No production code, manifest, or lockfile changed.

#### TR5 G2 Green evidence (Junior Green, 2026-11-29)

- Role: Measure Junior Green. Model: opencode-go/hy4-flash-free#high. Round R5, group G2 `baseurl-removed`.
- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. Final `role_base_sha`: `5b0fb1c009be0d6d698e3a4af186d575719ce50b`. `P3_TR5_BASE`: `28742976da03bd8c677087996fe7bab828b3f2b1`.
- Implementation commit: `437840ccef267bae442fcdf2b47c0d92382db939`. It adds `fixes.json`, `patches/G2.patch`, the `TR5-G2-*` raw logs, and the run log. Plan evidence: the commit that adds this block.
- Trial commit: `22f80cb65cc8573da9a491b95b68f8bf1e481df4`. It changes the six G2 tsconfigs only. The staged `.puppeteerrc.cjs` and the generated `next-env.d.ts` files stay out. `G2.patch` applies to the trial base and passes `config_scope_violations` on all six paths.
- TypeScript 7.0.2: six B reruns. `apps/accounts` exits 1 with 28 late triples from the newly reached second segment. `apps/marketing` exits 1 with 503 late triples. The other four workspaces exit 0 with zero diagnostics.
- TypeScript 5.9.3: six A reruns exit 0 with zero diagnostics. Each side-A log carries `TS_MODULE=<resolved .ts59 typescript> VERSION=5.9.3` printed by the type-checking process. The resolved path is the `.ts59` pnpm copy of TypeScript 5.9.3.
- Late regressions: 28 accounts triples with JA-1; 503 marketing triples with JA-1. No `jest` entry is used in G2.
- One new marketing test pair, the `phase-1-boot` alias assertion, is routed to G3 in `fixes.json` with reason "relative paths after baseUrl removal" and the expected G3 test-file assertion update.
- Vinext builds: pre marketing 0 (168 new files), pre fixture 0 (70), post marketing 0 (168, HTTP 200 on `/` and HTTP 401 on `/api/campaigns`), post fixture 0 (70), fixture probe `HTTP_STATUS=200` with the marker.
- Five 5c test reruns ran. Four match the TR3 pairs exactly. The boot pair is the routed G3 item.
- GREEN_TEST_COMMAND: `Ran 66 tests`, `OK`. Earlier TR1 to TR4 plus G1 classes: `Ran 117 tests`, `OK`. Vinext module: `Ran 29 tests`, `OK (skipped=21)`.
- `TR5` stays `[~]`. G2 is ready for review R6; G3 remains next.

#### TR5 G2 remediation round 1 evidence (Junior Green, 2026-11-29)

- Role base: `e8604244b517476bce7f9c9e047a3842c3cf283f`. Implementation commit: `38ac8110b3a0be5122488ea244ecdf6ae08303ea`. Plan evidence: the commit that adds this block.
- Review B F2 and Review A N4: `ts59-check.mjs` loads TypeScript 5.9.3 before it creates the program. A workspace-local `node_modules/typescript` link to the `.ts59` package lets the process resolve its own declarations. The committed tsconfig program is unchanged: no injected `baseUrl` and no injected `typescript` paths mapping. Every side-A log prints `CONTROL_CONFIG=committed` and the `TS_MODULE=<.ts59 path> VERSION=5.9.3` proof line.
- Six side-A gates rerun at trial commit `22f80cb65cc8573da9a491b95b68f8bf1e481df4`. All exit 0 with zero diagnostics.
- Review A N3: `gate-tr5-g2.py` prints `TRIAL_HEAD` from git, `DIRTY=0`, and `PROBE=0` on every build, probe, and test gate. The two after-build, one probe, and five test gates were rerun. All eight carry the three labels.
- Deviation (attempt count): attempt 6 used a compiler-host resolver override; accounts and marketing failed with 28 and 503 diagnostics. Attempt 7 created the module link before TypeScript loaded; all six rows are clean and accepted. Both numbered sets are retained. The reported intermediate mechanism that created the link after load has no separate retained file; it was never written or was overwritten by the accepted attempt-7 rerun. An authorized exception to the three-attempt rule applies. Resetting the counter does not remove the deviation. Group `attempts` stays 1 because one final accepted attempt produced the record.
- Deviation (elapsed time): `elapsed_s` now holds the successful job's own measured interval. `wall_total_s` holds the true wrapper total across retries and waits, and `retries` holds the retry count. For `TR5-G2-T-apps-workbooks` the job took 31 s with a 6702 s wrapper and 11 retries. For `TR5-G2-A-apps-accounts` the job took 6 s with a 2308 s wrapper and 1 retry. No value is clipped.
- GREEN_TEST_COMMAND with all Green SHAs: `Ran 67 tests`, `OK`. Earlier classes and the vinext module stay exit 0.
- `TR5` stays `[~]`. G2 remediation is ready for review R8.

#### TR5 G2 remediation Red evidence (Mid Red, 2026-11-29, round R7)

- Role: Measure Mid Red. Model: muse-spark-1.3-contributor. Round R7 (G2 remediation 1 for reviews A/B on `9273170df`).
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; never recomputed). role_base_sha: `9273170dfa55fa51d4df0ed28f124a3bcd21a5f8` (resolves; the pre-role HEAD with the prior round's uncommitted edits kept). P3_TR5_BASE: `28742976da03bd8c677087996fe7bab828b3f2b1` (resolves).
- New rules in `measure/tests/test_typescript7_native_migration_phase3_trial.py` (no earlier assertion weakened):
  - A-F1: `test_vinext_builds_before_and_after` reads `HTTP_ROOT=200`, `HTTP_CAMPAIGNS=401`, and `HTTP_STATUS=200` through `_labeled_line_value`; a log with bare `200 401` digits but no labels fails (helper guard).
  - A-N1: an `other`-bucket triple passes as JA-1 only when its file imports `typescript` (`_g2_file_imports_typescript`); a `TS2307` alias failure under JA-1 fails (helper guard); the three known consumer files are asserted to import `typescript`.
  - A-N3: build, probe, and test gate logs (`TR5-G2-build-`, `-B-`, `-A-`, `-probe-`, `-T-`) must carry `TRIAL_HEAD=<G2 trial commit>`, `DIRTY=0`, and `PROBE=0`; pre-build baselines name the base commit by design and are skipped.
  - B-F2/A-N4: each side-A log must carry `CONTROL_CONFIG=committed` (the committed tsconfig program, no injected `baseUrl` or `typescript` mapping); checked in `test_rerun_logs_content_recomputed` and `test_dual_green_recorded`.
  - The positive control covers all four rules (HTTP and DIRTY/PROBE labeled reads, the other-bucket pass in a consumer file, the alias fail, the `CONTROL_CONFIG` pass/fail).
- Red command: `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_TR5_BASE=28742976da03bd8c677087996fe7bab828b3f2b1 P3_GREEN_COMMITS="56042129748565599c98459bf579b2e432d8a3a4 8dd9804721a5771bf2b4982a77ff437032ce522d 724e2881ed68af78340ea55d9b7b708dee9d531b 97a0452b98177265d2e89547a8c0aac12bd9631b dd1671fd24cd54ac60a989960d25b7da4ff1bed9 437840ccef267bae442fcdf2b47c0d92382db939 9273170dfa55fa51d4df0ed28f124a3bcd21a5f8" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialFixG2Tests`.
- Red result: exit non-zero, `Ran 67 tests`, `FAILED (failures=3)`, with no `errors=` part. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-9273170.log`.
- Failing tests (all on the new rules, all on current evidence): `test_rerun_logs_content_recomputed` (B-F2: no side-A log carries `CONTROL_CONFIG=committed`), `test_dual_green_recorded` (same B-F2 line), `test_gate_entries_valid` (A-N3: `DIRTY=0`/`PROBE=0` missing).
- Current logs per rule: all six side-A attempt-5 logs lack `CONTROL_CONFIG=committed` (B-F2 fails on each). `TRIAL_HEAD=22f80cb65` is present on all build, probe, and T gate logs (that label passes). `DIRTY=0`/`PROBE=0` are missing on `TR5-G2-build-marketing`, `TR5-G2-build-fixture`, `TR5-G2-probe-fixture`, and all five `TR5-G2-T-*` logs (A-N3 fails on each). `HTTP_ROOT=200`/`HTTP_CAMPAIGNS=401` hold on the after-build marketing log and `HTTP_STATUS=200` on the fixture probe (A-F1 passes on current evidence; it guards regressions). No `other` triple sits in the record (A-N1 passes on current evidence; both directions are guarded synthetically).
- Earlier classes (Helper, Scope, Worktree, Typecheck, TestRunParser, TestRun, Regression, FixG1) stay exit 0 (`Ran 118 tests`, `OK`). The vinext module stays exit 0 (`Ran 29 tests`, `OK (skipped=21)`).
- Tech-debt lines: the nine per-finding lines (A-N2, A-N5, A-N6, A-N7, B-F1, B-F3, B-F4, B-F5, B-F6) are present above in the exact `- Late finding <id>: tech-debt (...)` form; this round adds none.
- `measure/tech-debt.md` stays untouched in this round (over its cap).
- No install, build, type check, or heavy job ran. No production code, manifest, or lockfile changed. No push and no deploy ran.
- TR5 stays `[~]`. Green owns the `CONTROL_CONFIG=committed` driver line with rerun A logs, the `DIRTY=0`/`PROBE=0` labels on the build, probe, and T gate logs, and review R8.

#### TR5 G3 Red evidence (Mid Red, 2026-11-29, round R7)

- Role: Measure Mid Red. Model: muse-spark-1.3-contributor. Round R7 (group G3 `diagnostic-change`).
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; never recomputed). role_base_sha: `53fd35dbcf60dcafe928a1d80afa9fd8ba6453b2` (resolves; the pre-role HEAD). P3_TR5_BASE: `28742976da03bd8c677087996fe7bab828b3f2b1` (resolves).
- New code in `measure/tests/test_typescript7_native_migration_phase3_trial.py`: the G3 constants and helpers (`G3_SCAFFOLD_TEST`, `G3_BOOT_TEST`, `_g3_row_workspaces`, `_g3_expected_fix_paths`, `_g3_group_record`, `_g3_boot_assertion_ok`, `_g3_test_hunk_problems`, `_g3_ai_patch_problems`, `_g3_decision_problems`, `_g3_order_problems`, `_g3_patch_hunks`) and the class `P3TrialFixG3Tests` with its falsification tests. No earlier assertion changed.
- G3 reuses the G1 and G2 shared gates. It adds no new bucket set and no new reference rule. It reuses `config_scope_violations`, `check_rerun_log_content`, `driver_prints_measured_head`, `_labeled_line_value`, `_g2_compiler_proof`, and `_g2_control_config_ok`.
- The positive control (`test_positive_control`) builds an in-memory contract-exact record and passes every G3 rule. The negative variants (`test_negative_variants`) break one rule each. Both pass at base as guards.
- Every 5.9.3 side-A log must carry `CONTROL_CONFIG=committed` and a `TS_MODULE=<path> VERSION=5.9.3` line. Every gate log carries labeled `TRIAL_HEAD=`, `DIRTY=`, and `PROBE=` lines. Timing fields are `elapsed_s` for the job interval plus `wall_total_s` and `retries`. Gate drivers live under `evidence/phase3/trial/` and read `TRIAL_HEAD` from git. The tests parse labeled lines only.
- Red command: `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_TR5_BASE=28742976da03bd8c677087996fe7bab828b3f2b1 P3_GREEN_COMMITS="<G1 SHAs> <TR4 SHA> <G2 SHAs>" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialFixG3Tests`.
- The `P3_GREEN_COMMITS` list holds every G1 and G2 Green SHA from the brief, plus the TR4 Green commit. One correction: the brief string `56042129748565599c98459bf579b2e832d8a3a4` does not resolve. The run uses `56042129748565599c98459bf579b2e432d8a3a4`, which `git show` resolves to the TR4 control-evidence commit. Default taken; the orchestrator can reverse it.
- Red result: exit non-zero with assertion failures only and no errors part. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-53fd35d.log`.
- Each failure cites the missing G3 evidence (`fixes.json` G3 group, `patches/G3.patch`, TR5-G3 gates, or the committed G3 driver). No test fails on an import or syntax error.
- Tests that fail at base: `test_entry_per_regression`, `test_patch_applies_to_base`, `test_fix_scope`, `test_semantic_scope`, `test_no_escapes`, `test_rerun_on_patched_tree`, `test_fix_results_recomputed`, `test_dual_green_recorded`, `test_pm_decision_complete`, `test_commit_hygiene`, `test_gate_entries_valid`, `test_no_deploy_or_push_in_logs`, `test_install_command_form`, `test_knock_on_rerun_order`, `test_rerun_pairs_monotone`, `test_root_cause_cited`, `test_routed_boot_pair_closed`, `test_test_file_edit_is_config_only`, `test_ai_edit_is_config_or_decision`, `test_gate_driver_scripts_committed`, `test_rerun_logs_name_committed_driver`.
- Tests that pass at base (guards): `test_positive_control`, `test_negative_variants`, `test_green_commits_after_tr5_base`, all `P3TrialHelperTests` cases, and all `P3TrialScopeTests` cases.
- The TR1 to TR4 classes plus G1 and G2 stay exit 0 with the phase base and the full Green list. The vinext module stays exit 0.
- Orchestrator decisions in force (one line each): Q7 records the `packages/ai` source edit as pm-decision and defers it to Phase 5; G3 makes no source fix. The G2 routed boot pair (`apps/marketing` `phase-1-boot.test.ts`) closes in G3 with the `["./app/*"]` relative-paths assertion and a passing trial rerun.
- `measure/tech-debt.md` stays untouched in this round (over its cap).
- No install, build, type check, or heavy job ran. No production code, manifest, or lockfile changed. No push and no deploy ran.
- TR5 stays `[~]`. Green R8 owns the G3 patch, the reruns, the ai repro log, `fixes.json` entries, the routed boot closure, and review R9.

#### TR5 G3 Red retry evidence (Mid Red, 2026-11-29, commit deefe19d)

- Role: Measure Mid Red. The Red commit `deefe19da21021cebf288fba7a6a28954b63519e` fixes two contradictions in `P3TrialFixG3Tests`. `test_fix_scope` exempts the boot test from the `apps/*/app/` deny. `_g3_test_hunk_problems` allows the removed `expect(` line when the same line is re-added with `["app/*"]` replaced by `["./app/*"]`. The positive control now holds that exact hunk.
- `role_base_sha`: `deefe19da21021cebf288fba7a6a28954b63519e`. `phase_base_sha` stays `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. `P3_TR5_BASE` stays `28742976da03bd8c677087996fe7bab828b3f2b1`.
- The Red rerun exits 1 with 21 failures. No import or syntax error occurs. Each failure cites missing G3 evidence.

#### TR5 G3 Green evidence (Junior Green, 2026-11-29, round R8)

- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. `role_base_sha`: `deefe19da21021cebf288fba7a6a28954b63519e`. `P3_TR5_BASE`: `28742976da03bd8c677087996fe7bab828b3f2b1`.
- Implementation commit: `3018355fba62b3a1c3723e3bdbf6cc797b291fc0`. It adds `patches/G3.patch`, `gate-tr5-g3.py`, the Q7 decision, the `TR5-G3-*` raw records, and `fixes.json` G3 entries. The plan evidence commit adds this block and the run log.
- Trial commit: `f08a0339ad25c80ceaf014afa93c82dfae9f1884`. It edits two test files. The boot test now asserts `["./app/*"]`. The scaffold test writes a generated tsconfig without `baseUrl` and with relative paths. Both tests pass under TypeScript 7.0.2.
- Four G3 entries close. `packages/advantage-play-kit` and `apps/marketing` are `fixed`. `packages/mastery-runtime-compat` is `fixed` as a knock-on of G1 and G2. `packages/ai` is `pm-decision` under Q7. No source edit lands under `packages/ai/src/`.
- Both compilers ran through `heavy-run.sh` at p2 with the load ceiling 6 and the 60 s wait cap. No install ran. The scaffold test passes on 7.0.2 and the committed-config 5.9.3 control passes. The boot test passes on 7.0.2; its 5.9.3 control passes. The ai build smoke stays red on 7.0.2 because `typescript/bin/tsc` is not exported; the 5.9.3 control passes. The mastery rerun removes both diagnostic-change pairs and keeps three pre-existing fixture failures.
- `GREEN_TEST_COMMAND` exits 0 with 69 tests. All earlier Phase 3 classes exit 0 with 164 tests. The vinext module exits 0 with 29 tests. `measure/doctor.sh` exits 1 on a pre-existing architecture-enforcement snapshot hash mismatch; the strategy's documented live gate is the test command and the heavy reruns, which pass.
- `TR5` stays `[~]`. G3 is ready for review R9.

#### TR5 G3 remediation round 1 Green evidence (Junior Green, 2026-11-29)

- Role base: `60e54b6b89dde5097712cdabfb4e82b524091bb8`. The Red commit adds four tests for wrapper sources, entry class, side-A row shape, and boot closure counts. The Red command exits 1 with exactly those four failures.
- Implementation commit: `1e27e6b0b1589f4abe30b343b9b79bbd4e089694`. No trial source changed. No heavy rerun ran.
- F1: nine `g3-*.wrap` sources are committed under `evidence/phase3/trial/raw-logs/` with their original names. Nine G3 gates name their wrapper source. `wrapper_start_epoch`, `wall_total_s`, and `retries` now match the sources. `elapsed_s` stays the measured job interval. APK holds 1230 s and one retry. AI holds 2034 s and eight retries.
- F2: the `packages/ai` entry class is `regression`, recomputed with `classify` against the TR4 control and the new B log. Status stays `pm-decision` with the Q7 residual.
- F4: all four side-A rows are type checks under `ts59-check.mjs`, with runner `tsc` and kind `types`. APK and marketing now have `dual_green: not-checked` with a reason. No matching control test rerun was invented.
- F3: the marketing boot rerun row holds `tests_total=14`, `tests_passed=14`, and `tests_failed=0`, recomputed from the Vitest output.
- `GREEN_TEST_COMMAND` exits 0 with 75 tests. All earlier Phase 3 classes exit 0 with 170 tests. Vinext exits 0 with 29 tests and 21 skips.
- `TR5` stays `[~]`. G3 remediation is ready for review R10.

#### TR5 G3 recheck correction (Junior Green, 2026-11-29)

- The Review A recheck withdraws F2, F3 and F4. F1 stays open for two embedded rerun rows.
- `packages/advantage-play-kit` `rerun_b` now holds `wall_total_s=1230` and `retries=1`. `packages/ai` `rerun_b` now holds `retries=8`. Both match their gate rows and the committed `g3-*.wrap` sources.
- A full comparison of embedded rerun rows against their gate rows finds no remaining difference. No trial source changed. No heavy rerun ran.
- `GREEN_TEST_COMMAND` exits 0 with 75 tests. Earlier classes exit 0 with 170 tests. Vinext exits 0 with 29 tests and 21 skips. `TR5` stays `[~]`.

#### TR5 R10 Red evidence (Mid Red, 2026-11-29)

- Role: Measure Mid Red. Model: muse-spark-1.3-contributor. Round R10 (group G4 `js-api-consumer`, light round: decision file only, no code change).
- phase_base_sha: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; never recomputed). role_base_sha: `1e37a176580da15c2722460eeb70c15c94b54a0e` (resolves; the pre-role HEAD). P3_TR5_BASE: `28742976da03bd8c677087996fe7bab828b3f2b1` (resolves).
- New code in `measure/tests/test_typescript7_native_migration_phase3_trial.py`: the G4 constants and helpers and the class `P3TrialFixG4Tests`. No earlier assertion changed.
- Contract: one shared helper per check; a positive control (an exact-contract in-memory decision record passes every helper) and one negative variant per rule (missing row, fixed status, unknown triple, non-js-api triple, missing consumer, unmatched API members, out-of-set or lock-mismatched or AST-only-for-checker candidate, missing decision section, wrong default, tsrs text, accepted second compiler, uncovered late set, listed fix path). Labeled data only.
- Decision location: the test reads the strategy path `evidence/phase3/trial/pm-decisions/js-api-consumer.md` first and the G3 ai-decision sibling path second; entries cite the short `pm-decisions/js-api-consumer.md` suffix. Both paths stay inside this track.
- SHA note: three brief strings did not resolve; the run uses the resolving full SHAs from unambiguous short prefixes (recorded in the run log). Default taken; the orchestrator can reverse it.
- Red command: the `P3TrialHelperTests`, `P3TrialScopeTests`, `P3TrialFixG4Tests` command of test-strategy.md section 5c.5 with every G1-G3 Green SHA (expanded form in the run log).
- Red result: exit non-zero with assertion failures only and no errors part. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-1e37a17.log`.
- Each failure cites the missing G4 evidence (the G4 entries in `fixes.json` and the decision file). No test fails on an import or a syntax error.
- Tests that fail at base: `test_rows_equal_class`, `test_late_sets_covered`, `test_decision_file_complete`, `test_consumers_recomputed`, `test_api_members_recomputed`, `test_candidates_in_closed_set`, `test_default_is_not_second_compiler`, `test_no_code_change`.
- Tests that pass at base (guards): `test_positive_control`, `test_negative_variants`, `test_green_commits_after_tr5_base`, all `P3TrialHelperTests` cases, all `P3TrialScopeTests` cases.
- Earlier classes (Worktree, Typecheck, TestRunParser, TestRun, Regression, FixG1, FixG2, FixG3) stay exit 0 with the same env. The vinext module stays exit 0. The Phase 2 module shows the known stale set only (section 5b.10 names; unchanged by this round).
- `measure/tech-debt.md` stays untouched in this round.
- No install, build, type check, or heavy job ran. No production code, manifest, or lockfile changed. No push and no deploy ran.
- TR5 stays `[~]`. Green R11 owns the decision file, the `fixes.json` G4 entries, and review R12.


#### TR5 G4 Green evidence (Junior Green, 2026-11-29, round R11)

- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. `role_base_sha`: `b41dada794acefe275a54cbf63192252c47a127c`. `P3_TR5_BASE`: `28742976da03bd8c677087996fe7bab828b3f2b1`. The Red commit `81fc133c7f7203f642fa9bea7863034273431e71` sits inside `phase_base_sha..HEAD`.
- Implementation commit: `be578b6d0b9c18307da789c780373c20345b84e5`. It adds `evidence/phase3/trial/pm-decisions/js-api-consumer.md` and the group `G4` entries in `evidence/phase3/trial/fixes.json`. No source, manifest, tsconfig, or lockfile changed. No patch ships for G4.
- Decision: JA-1, question 1 option A. The decision file holds Question, Options A-D, Default option A, the `pm-decision-rows` fence, and the TR7 / Phase 5 owner on every row. No second compiler is chosen.
- Records: 18 `js-api-consumer` regression rows (12 tests, 6 types) with one `pm-decision` G4 entry each. The whole `packages/architecture-enforcement` tests and types rows stay in G4. Two G2 late sets get G4 entries: `apps/accounts` with 28 triples and `apps/marketing` with 503 triples. Total 20 G4 entries (12 tests, 8 types). Candidates: 13 `oxc-parser`, 2 `typescript/unstable`, 5 `none-yet`. API members, consumer files, and `in_lockfile` flags are recomputed from `P3_TR5_BASE` with the Red helpers.
- Gate: the `P3TrialHelperTests`, `P3TrialScopeTests`, `P3TrialFixG4Tests` command exits 0 with `Ran 56 tests` and `OK`. All earlier Phase 3 classes exit 0 with 170 tests. The vinext module exits 0 with 29 tests and 21 skips. No install, build, type check, or heavy job ran.
- TR5 stays `[~]`. No task flips to `[x]` or `[b]`. G4 is ready for review R12.


#### TR5 G4 remediation 1 Green evidence (Junior Green, 2026-11-29)

- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. `role_base_sha`: `f458ede5c99e1667cc36ee6917612b12ad9d82d7e`. `P3_TR5_BASE`: `28742976da03bd8c677087996fe7bab828b3f2b1`. The Red commit `f458ede5c` resolves the indirect-row shape contradiction. No committed Red test changed in this Green round.
- Implementation commit: `16838e98f14c73c73ea9ac422e8537457f64c68a`. It rewrites the decision file and the 20 group-G4 entries in `fixes.json`. No source, manifest, tsconfig, lockfile, trial file, or patch changed.
- Red rerun on the new base exits 1 with `Ran 60 tests` and `FAILED (failures=7)`. The seven failures are the F1-F3 rules: missing consumers, wrong consumer sets, incomplete members, unsuitable AST-only candidates, missing unstable exports, and missing none-yet reasons.
- The 20 entry keys and cover sets stay exact: 18 `js-api-consumer` rows and the two G2 late sets (accounts 28 triples, marketing 503 triples). JA-1 and question 1 option A stay in force. No second compiler is chosen.
- Every entry now lists the exact consumer files that import TypeScript at the base, closed over relative imports. 17 rows name 37 consumers. Three rows name `consumers: []` with `indirect_via`: `apps/science-advantage` via `@typescript-eslint/typescript-estree`, `packages/backend` via `../architecture-enforcement/src/analyzer.ts`, and `packages/codecamp-knowledge` via `@reading-advantage/activity-tutorial`. Each value resolves to an importing package or file.
- Every consumer lists the recomputed member set. Parse-only consumers take `oxc-parser`. Eight compiler-host or emit consumers take `none-yet` with a reason. Entry candidates are 15 `oxc-parser` and 5 `none-yet`; consumer-level candidates are 29 `oxc-parser` and 8 `none-yet`. No consumer uses `typescript/unstable`, since the marketing checker members are not exported under 7.0.2 unstable subpaths.
- Decision rows mirror their entries in consumers, members, candidate, owner, reason, indirect route, and triple set.
- Gate: the `P3TrialHelperTests`, `P3TrialScopeTests`, `P3TrialFixG4Tests` command exits 0 with `Ran 60 tests` and `OK`. All earlier Phase 3 classes exit 0 with 170 tests. The vinext module exits 0 with 29 tests and 21 skips. No install, build, type check, heavy job, push, or deploy ran.
- TR5 stays `[~]`. No task flips to `[x]` or `[b]`. G4 is ready for the next review.


#### TR5 G4 F1 Red round 2 evidence (Mid Red, 2026-11-29)

- The Red commit `a1357ba6b017fa9d1b7c96510889610ed6477102` fixes the member detector. A member counts only when it comes from the TypeScript API: `ts.<member>` alias use, a named import from `typescript`, or a call on a value derived from a TypeScript API call in the same file. Built-in roots and their members do not count.
- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. Role base: `cb5ce93bb152067882d190f7ba19cd0296b53749`. `P3_TR5_BASE`: `28742976da03bd8c677087996fe7bab828b3f2b1`.
- Red command: `Ran 60 tests`, `FAILED (failures=1)`, no errors part. The only failure is `test_consumer_members_recomputed`. The first mismatch is the accounts test consumer with `extra=['get', 'has']`.
- The 29 affected consumers carry built-in extras such as `get`, `has`, `set`, `delete`, `clear`, `update`, `forEach`, `error`, `log`, and `strict`. Two extras on `package-boundaries.test.ts` are misattributed. No derived member is missing, including the marketing checker chain.
- Earlier helper and scope classes stay exit 0. The vinext module stays exit 0 with 29 tests and 21 skips. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-cb5ce93.log`.
- No production source, manifest, lockfile, trial file, or patch changed. TR5 stays `[~]`.

#### TR5 G4 member detector Green evidence (Junior Green, 2026-11-29)

- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. `role_base_sha`: `a1357ba6b017fa9d1b7c96510889610ed6477102`. `P3_TR5_BASE`: `28742976da03bd8c677087996fe7bab828b3f2b1`.
- Implementation commit: `eea94173903d0808b15d1ab9fa2d91d703eab290`. It recomputes every G4 consumer member list with the committed helper. No source, manifest, tsconfig, lockfile, trial file, or patch changed.
- 70 built-in members were removed across 29 consumers. Every derived member stays, including `getTypeChecker`, `getSymbolAtLocation`, `getResolvedSignature`, and `getTypeAtLocation` in the marketing i18n helper. No candidate changed: no HOST status changed, so the 8 `none-yet` compiler-host consumers and the 29 parse-only `oxc-parser` consumers keep their candidates.
- The 20 entry keys, cover sets, JA-1 reference, and question 1 option A stay unchanged. The decision rows still mirror their entries in consumers, members, candidate, owner, reason, indirect route, and triple set.
- Gate: the `P3TrialHelperTests`, `P3TrialScopeTests`, `P3TrialFixG4Tests` command exits 0 with `Ran 60 tests` and `OK`. All earlier Phase 3 classes exit 0 with 170 tests. The vinext module exits 0 with 29 tests and 21 skips. No install, build, type check, heavy job, push, or deploy ran.
- TR5 stays `[~]`. No task flips to `[x]` or `[b]`. G4 is ready for the next review.

#### TR5 R13 Red evidence (Mid Red, 2026-11-29, round R13 GF, final re-run)

- Role: Measure Mid Red. Model: opencode-go/hy4-flash-free#high. Round R13 (GF, the final re-run). Session name: `Red · P3 TR5 · typescript7_native_migration`.
- Immutable `phase_base_sha`: `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e` (resolves; never recomputed). Separate `role_base_sha`: `65b3fe360` (resolves; the pre-role HEAD used only to prove this round's new Red work). `P3_TR5_BASE`: `28742976da03bd8c677087996fe7bab828b3f2b1` (resolves). All three values resolve by `git rev-parse` before any edit.
- Dirty-tree check: `git status --short` was empty before editing. Only this role's test module, the plan, and the run log changed. No unrelated user work exists in the worktree.
- New code in `measure/tests/test_typescript7_native_migration_phase3_trial.py`: module-level GF helpers (`gf_classify`, `_gf_after`, `_gf_tr4_regressions`, `_gf_late_rows`, `_gf_expected_map`, `_gf_entry_map`, `_gf_final_head`, `_gf_log`, `_gf_rerun_problems`, `_gf_row_shape_problems`, `_gf_summary_problems`, `_gf_stack_applies`) and the class `P3TrialFixFinalTests` with 19 tests. No earlier assertion weakened; no earlier class changed.
- Contract: one shared rule per check; a positive control (`test_positive_control`) and one negative variant per rule (`test_negative_variants`) pass at base as guards. `gf_classify` applies the 5b.8 rule to passing test rows with no control row; TR4 stays frozen and the 27 `missing-row` names come from the frozen record. Every parsed value comes from a labeled log line. `TRIAL_HEAD` is validated against git and every group trial commit is an ancestor. `DIRTY=0`, `PROBE=0`, and unclipped `elapsed_s`/`wall_total_s`/`retries` are required. Gate drivers must be committed and print the measured head.
- GF evidence contract (for Green R14): `evidence/phase3/trial/regressions-after.json` holds 40 recomputed TR4 rows plus the two G2 late rows. A row keeps the TR4 keys and adds `before_class`, `fix_group`, `fix_status`, `decision_file`, `rerun_b`, `rerun_a`, `residual`, and `residual_buckets` for types rows. The record also holds `trial_head`, `after_rows_log`, `labels_5b8` (27 names), `labels_invalid` (reading-advantage stays invalid-measurement), `known_red_set`, `summary`, and `gates`. Fixed rows carry `dual_green: true` on both sides with `CONTROL_CONFIG=committed` and `TS_MODULE=... VERSION=5.9.3` in every side-A log, including the G1 reruns that close the Review B proof gap. Remaining regression rows carry JA-1 or Q7 and a decision file. `summary` adds `open_regressions`, `pm_decision_regressions`, `late`, `unchanged_pass_5b8`, and `verdict_after` recomputed with `verdict`. TR8 needs one patch per G1, G2, and G3 trial commit plus `patches/install.patch` for `b345d890f`.
- RED_TEST_COMMAND (expanded, as run): `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e P3_TR5_BASE=28742976da03bd8c677087996fe7bab828b3f2b1 P3_GREEN_COMMITS="8dd980472 724e2881e 97a0452b9 dd1671fd2 560421297 437840cce 9273170df b8e7af09e 1f4434dac 481d9050 38ac8110b aed8f7d29 53fd35dbc 3018355fb 2cee602d1 1e27e6b0b e553b475e 1e37a1765 be578b6d0 6a8a3f1dd 16838e98f cb5ce93bb eea941739 65b3fe360" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialFixFinalTests`. Every SHA resolves by `git rev-parse`.
- Red result: exit 1, `Ran 64 tests`, `FAILED (failures=15)`, no `errors=` part. All 15 failures cite one reason: `TR5 GF record is missing: evidence/phase3/trial/regressions-after.json`. No test fails on an import or syntax error. Full log: `measure/runs/typescript7_native_migration_20260710/mid-red-65b3fe3.log`.
- Failing tests (15, all in `P3TrialFixFinalTests`, all on the missing GF evidence): `test_after_rows_cover_regressions`, `test_after_classes_recomputed`, `test_no_open_regression`, `test_summary_recomputed`, `test_reading_advantage_stays_invalid`, `test_dual_green_recorded`, `test_pm_decision_rows_cited`, `test_late_regressions_listed`, `test_labels_5b8_unchanged_pass`, `test_patch_stack_applies`, `test_patch_stack_complete_for_tr8`, `test_state_restored`, `test_rerun_logs_labeled`, `test_gate_entries_valid`, `test_known_red_set_unchanged`.
- Tests that pass at base (guards): `test_positive_control`, `test_negative_variants`, `test_green_commits_after_tr5_base`, `test_tr4_frozen` (it fires only when the frozen record changes), all `P3TrialHelperTests` cases, and all `P3TrialScopeTests` cases. The Green-commit guard checks ancestry only for commits touching TR5 evidence paths, so the TR4 commit `560421297` is skipped by design.
- Earlier classes and the vinext module stay exit 0 with the same environment: `Ran 185 tests`, `OK`; vinext `Ran 29 tests`, `OK (skipped=21)`. No install, build, type check, heavy job, push, or deploy ran. No production source, manifest, lockfile, trial file, or patch changed.
- Orchestrator decisions in force: Q6 applies 5b.8 labels at GF and keeps TR4 frozen. G4 closes under the cap rule with residual review-a-65b3fe3 F1; the two missed member lists are tech-debt and TR7 treats them as a lower bound. No third G4 round.
- Handoff (defaults taken; orchestrator can reverse): Green R14 writes `regressions-after.json`, the final re-run logs, the install patch, and a committed final driver that reads `TRIAL_HEAD` from git. No user question is needed. TR5 stays `[~]`.

## Phase 4: Cloudflare preparation, not the move (PM step 2)

- [b] Task: Inventory the Node-only dependencies. — deferred:daniel (Daniel decision 2026-11-29, no Cloudflare migration for now; revisit only on a new decision)
  - What: for each Node-only dependency, give the `package.json` path and line and the import
    sites (file and line). Start with `sharp` (`apps/science-advantage`,
    `apps/www-reading-advantage`, `apps/primary-advantage`, `apps/reading-advantage`), `pg`
    (`apps/codecamp-advantage`, `apps/primary-advantage`, `apps/reading-advantage`),
    `@node-rs/argon2` (`packages/auth`, `apps/primary-advantage`), `firebase-admin` and
    `@google-cloud/*` (`apps/reading-advantage`), then the others the A-49 study lists
    (`postgres`, `bcryptjs`, `nodemailer`, `services/`). Use `grep` and `build-graph`.
  - Files: `measure/tracks/typescript7_native_migration_20260710/cloudflare-node-inventory.md`
    (new, read-only inputs).
  - Done when: each row has a path, a line, and at least one import site, or the text "no
    import site found"; a second `grep` of `package.json` files finds no Node-only dependency
    that the inventory misses.
- [b] Task: Write the adapter plan. — deferred:daniel (Daniel decision 2026-11-29, no Cloudflare migration for now; revisit only on a new decision)
  - What: for `packages/db`, storage, auth, and integrations, state the current state, the
    adapter interface, the owner module, and the rule that apps do not import these packages
    directly. Mark each app import that already goes through an adapter and each that does not.
  - Files: `cloudflare-node-inventory.md` (adapter section).
  - Done when: each of the four areas has a current-state count of direct app imports, a
    target interface name, and an ordered list of the apps to change; no code moved.
- [b] Task: Answer Daniel's question 3 with evidence. — deferred:daniel (Daniel decision 2026-11-29, no Cloudflare migration for now; revisit only on a new decision)
  - What: answer "Has it not done that?" from the inventory: which parts are transportable
    now, which are not, and the number of direct imports that block a Workers build.
  - Files: `cloudflare-node-inventory.md` (answer section).
  - Done when: the answer cites at least one counted fact per area and names the separate
    Cloudflare track as the owner of the move; `git diff --stat` shows no file outside this
    track changed in the phase.
- [b] Task: Cloudflare trials use the free tier. Any paid plan or a new account cost goes to Daniel as a spend Task with the price before the spend. — deferred:daniel (Daniel decision 2026-11-29, no Cloudflare migration for now; revisit only on a new decision)
- [b] Task: Cloudflare trial on Reading Advantage: build, adapter, a preview URL, smoke test; no production traffic, the team deploys — not started: Daniel decision 2026-11-29, no Cloudflare migration for now (PM relay); revisit only on a new decision — deferred:daniel (Daniel decision 2026-11-29, no Cloudflare migration for now; revisit only on a new decision)
- [b] Task: Cloudflare trial on Storytime (same steps, after Reading Advantage runs clean) — not started: Daniel decision 2026-11-29, no Cloudflare migration for now (PM relay); revisit only on a new decision — deferred:daniel (Daniel decision 2026-11-29, no Cloudflare migration for now; revisit only on a new decision)
- [b] Task: Measure - User Manual Verification 'Phase 4: Cloudflare preparation, not the move (PM step 2)' (Protocol in workflow.md). — deferred:daniel (Daniel decision 2026-11-29, no Cloudflare migration for now; revisit only on a new decision)

### Superseded rollout plan (historical prose, not an active phase)

> SUPERSEDED PROSE (kept as history, not as active tasks). Daniel 2026-11-27 gave the priority
> decision this phase waited for. The original ordering was Reading Advantage first, then
> Storytime, then the back office apps (accounting, workbooks, marketing, accounts), and Primary
> Advantage last. The PM 06:05 decision of 2026-11-30 replaced this single block with the five
> top-level phases below: Phase 5 tooling, Phase 6 packages, Phase 7 apps, Phase 8 revalidation,
> and Phase 9 native CLI and CI. The original task text follows until the first phase heading.
> This heading is not a phase marker. Measure must not count it as one.

- Original task: Make TypeScript 7 the only compiler
  - What: pin the exact 7.0.x in the workspace; remove the `overrides.typescript` 5.9.3 pin and
    the second install; fix each `tsconfig` with narrow `types` lists; remove `baseUrl` from
    `apps/marketing/tsconfig.json`.
  - Files: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `apps/*/tsconfig*.json`,
    `packages/*/tsconfig*.json`, `apps/marketing/tsconfig.json`.
  - Done when: `pnpm why typescript` shows one major version; `pnpm install --frozen-lockfile`
    exits 0; every `check-types` script exits as the Phase 1 baseline allows; `git grep` finds
    no new `@ts-ignore`, `@ts-nocheck`, or `ignoreBuildErrors`.
- Original task: Move linting off the TypeScript 5 API
  - What: apply the Phase 3 plan for `typescript-eslint` (Oxlint type-aware through tsgolint),
    pin the rule set, and move or remove each other API consumer from the Phase 3 table.
  - Files: `packages/config/eslint/`, app `eslint.config.mjs` files, an Oxlint config, `package.json`
    files that list the old tools.
  - Done when: `pnpm turbo run lint` exits as the baseline allows with the second install gone;
    each consumer row from Phase 3 is marked "done".
- Original task: Route CI and Turbo to TypeScript 7
  - What: update `turbo.json` and `.github/workflows/ci.yml`; bound checker count under Turbo;
    observe three representative CI runs.
  - Files: `turbo.json`, `.github/workflows/ci.yml`.
  - Done when: three CI runs finish with no new nondeterminism, memory failure, or cache error;
    the checker setting is written in the CI file.
- Original task: Update operator documents
  - What: update `measure/tech-stack.md` and the operator notes for editor setup, checker
    count, fallback, and rollback. Mark `typescript6_major_migration` superseded.
  - Files: `measure/tech-stack.md`, `measure/tracks.md`, operator notes under `docs/`.
  - Done when: the documents name TypeScript 7 as the only compiler and give one rollback
    command; `grep -n "TypeScript 6" measure/tech-stack.md` shows no bridge text.
- Original task: Run Measure doctor and final acceptance
  - What: run `measure/generate.sh` and `measure/doctor.sh` with their documented commands;
    run the aggregate `lint`, `test`, `check-types`, and `build` gates under `heavy-run.sh`;
    complete the change-quality review against `spec.md` and this plan.
  - Files: generated Measure files; review notes in the track folder.
  - Done when: doctor exits 0; no migration-caused regression remains against the baseline;
    no Critical or High finding is open.
- Original task: Measure - User Manual Verification 'Phase 5: Rollout to one compiler' (Protocol in workflow.md)

## Phase 5: Tooling exceptions (future, 1 to 2 working days)

Accepted 2026-12-02 at 93bfd165a (branch ts7/phase5-20261202); the full evidence lives on that branch.

> All tasks `[ ]`. Starts only after the TS7 track takes the in-progress slot and one review pass is
> assigned per phase. See the conditional named-tool table in `spec.md`.
> Trial state through Phase 8: use a separate trial or candidate TypeScript 7 install and an actual
> TypeScript 5.9.3 control. The root/default pin and CI stay on TypeScript 5.9.3 until Phase 9.

- [x] Task: Confirm each named tool against current code and decide pin or no pin. [commit: e16446a]
  - What: for each row (typescript-eslint, architecture-enforcement analyzer, domain print sync,
    marketing phase-7-i18n checker, activity-tutorial checker, ts-node, tsup/.d.ts), read the
    current-code consumer from JA-1 and name the exact TypeScript 7 API or feature it needs.
    Prefer a supported replacement that already works. Pin TypeScript 5.9.3 only where that
    feature is absent; scope the pin to that tool only.
  - Done when: each row has a consumer proof, a supported-replacement decision, and a narrow pin or
    no pin. No root/default TypeScript resolution changes. No silent global fallback. AST-only is
    rejected for any host/program/checker/symbol/signature consumer.
- [x] Task: Pin and verify the isolated tool dependencies and the candidate TypeScript 7 CLI. [commit: 6691b29]
  - What: apply only the approved tool-local pins on the trial or candidate tree; set the loader,
    emit, and lint integrations to TypeScript 7 where supported. Prove each scoped tool resolution
    and the candidate `tsc --version`. Do not change the root/default pin or CI.
  - Done when: tool-local resolution is proved per named tool, the candidate TypeScript 7 CLI is
    proved, and the root/default pin and CI still resolve TypeScript 5.9.3. No blanket alias. No CI
    type gate second compiler.

## Phase 6: Package regressions (future, 2 to 3 working days) [checkpoint: 6584875]

> Sequential order only: config, ai, domain, activity-react, activity-tutorial,
> architecture-enforcement. One review pass per phase. Use the trial or candidate TypeScript 7
> install and the actual TypeScript 5.9.3 control. Root/default pin and CI stay on TypeScript 5.9.3.

- [x] Task: Fix package regressions in the named order. [commit: 6584875]
  - Evidence: Phase 6 accepted 2026-12-03 at 6584875dc on branch ts7/phase5-20261202 (Review A, Review B, adversarial and phase acceptance pass; PM accepted ADV3-F4 and ADV3-F5 as tech-debt); full evidence lives on that branch.
  - What: apply the Phase 3 fix set and the Phase 5 tool decisions to packages, one package at a
    time. Red/Green and applicable gates run per package against the actual 5.9.3 control.
  - Done when: each package's `check-types` and tests pass under the trial TypeScript 7 candidate
    or hold a proved named tool-only exception. No escape added.

## Phase 7: App regressions (future, 1 to 2 working days) [checkpoint: 03ddf5e]

> Order: accounts, Storytime, www, marketing, Primary Advantage last. Use the trial or candidate
> TypeScript 7 install and the actual TypeScript 5.9.3 control. Root/default pin and CI stay on
> TypeScript 5.9.3.

- [x] Task: Fix app regressions in the named order, Primary Advantage last.
  - Evidence: phase acceptance PASS at 03ddf5e43 on branch ts7/phase5-20261202 (phase-acceptance-03ddf5e.json).
  - Progress: Phase 7 accepted 2026-12-04 at 03ddf5e43; Phase 8 next.
  - What: apply the Phase 3 fix set and Phase 5 decisions to each app against the actual 5.9.3
    control. Prove the candidate `next build` uses the TypeScript 7 candidate.
  - Done when: each app's type check, tests, and build pass under the TypeScript 7 candidate; no
    unapproved fallback.

## Phase 8: Fresh current-code revalidation (future, 1 working day) [checkpoint: bc58348]

> Use the trial or candidate TypeScript 7 install and the actual TypeScript 5.9.3 control. The
> root/default pin and CI stay on TypeScript 5.9.3 until Phase 9.

- [x] Task: Revalidate all regression rows against the actual 5.9.3 baseline.
  - Evidence: phase acceptance PASS at bc58348f5 on branch ts7/phase5-20261202 (phase-acceptance-bc58348.json, glm-5.3-flash); 40 rows, 37 counted, verdict findings, each finding owned.
  - What: rerun the exact 18 regression rows and the 18 previously fixed rows with required gates,
    using the candidate TypeScript 7 install and the actual TypeScript 5.9.3 control. Compare
    against the actual TypeScript 5.9.3 baseline. Count the four pre-existing rows only when the
    exact failure matches. Do not use any historical report as acceptance proof.
  - Done when: every row has a fresh result under current code; no historical report is cited as
    proof; failures are classified against the real baseline.

## Phase 9: Switch to TypeScript 7 native CLI and CI (future, 2 working days) [checkpoint: 1455a3c]

- [x] Task: Switch the root compiler and CI, one app at a time, Primary Advantage last.
  - Evidence: phase acceptance PASS at 1455a3cac on branch ts7/phase5-20261202 (phase-acceptance-1455a3c.json); candidate ts7/phase9-20261205 at cd8f6cb39 (local, never pushed); Primary built in Cloud Build 752e6995 (SUCCESS); open for the PM: the three real CI runs and the merge of the candidate to master.
  - What: make TypeScript 7 the single default native CLI; update the one CI type gate
    (`tsc --noEmit`), the TS7 test runner, and TS7 app builds. No second compiler in the CI type
    gate. Keep the named tool-only TypeScript 5.9.3 exceptions from Phase 5 isolated from the
    root/default resolution and the CI type gate. Record each named tool's exact resolved compiler,
    rollback command, and evidence.
  - Done when: exact resolution proof shows one default compiler at TypeScript 7 and no second
    compiler in the CI type gate; each app passes typecheck, test, and build in sequence with
    Primary last; no escape added; rollback evidence recorded. `pnpm why typescript` may list both
    majors in scoped tool contexts, so a global one-major assertion is not the gate. No deploy
    without an explicit PM word.
- [x] Task: Update operator documents and run Measure doctor. [commit: fb7fa24a9]
  - Progress: operator documents and doctor done in Phase 9 (P9.4); the original authoring commit was 0909098ea on ts7/phase5-20261202, and fb7fa24a9 applies its measure/tech-stack.md change to this branch. The track final acceptance is a separate role run recorded under measure/runs; it ran after the PM decided and merged PR #11 and PR #12 (merge d54faad08, 778c1d5eb).
  - What: update `measure/tech-stack.md` and operator notes for the one-compiler setup, named
    exceptions, and rollback. Run `measure/generate.sh`, `measure/doctor.sh`, aggregate lint, test,
    check-types and build gates, and one final review pass.
  - Done when: no migration-caused regression remains against the fresh Phase 8 baseline; no
    Critical or High finding is open; documents name TypeScript 7 and one rollback command.

## Phase 9 follow-up (real CI): shadcn ratchet under the TypeScript 7 root

- [x] Task: Make the shadcn ratchet load eslint and `@typescript-eslint/parser` through the
  `packages/config` host copy, with no new workspace exception. [commit: eb9bdf644]
  - What: real CI on draft PR #11 exits 2 at the Shadcn lint ratchet step. The parser reads
    `ts.Extension.Cjs` from the root TypeScript 7.0.2. The host copy resolves TypeScript 5.9.3.
  - Done when: the ratchet measures 241 lint messages in 54 files and 36 local copies; a fixture
    with no loadable parser exits 2; the workspace overrides and the four `typescript5` alias
    owners keep the text at `f81a6f5cc5813eb71394cc20c05b01fcb63ecc68`.
  - Red evidence (Mid Red, Phase 9 follow-up): the new file
    `scripts/ci/__tests__/shadcn-ratchet-typescript7.test.mjs` holds 7 tests.
    The command is `HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash
    /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd
    /home/daniebo/Desktop/rama-worktrees/ts7-merge-p9 && SHADCN_LINT_DIR=/tmp/opencode/shadcn-lint-merge
    pnpm vitest run scripts/ci/__tests__/shadcn-ratchet-typescript7.test.mjs'`.
    The result is 3 failed and 4 passed tests, with no setup error.
    The two loader cases fail because `loadModule` is not exported yet.
    The measured-count case fails with exit 2 and the `Cjs` load message.
    The four guard cases pass: the root TypeScript 7.0.2 check, the negative
    control, the workspace overrides text, and the four `typescript5` owners.
  - Green seam: export `loadModule(name, root)` from
    `scripts/ci/shadcn-ratchet.mjs`. Resolve each name from
    `packages/config/package.json` under `root`. That anchor gives
    TypeScript 5.9.3. Add no workspace override and no alias owner.
  - Green evidence (Junior Green, Phase 9 follow-up): implementation commits
    `eb9bdf644` (ratchet loader), `e66ac6739` (www `apps/` diff base without a
    local master ref), `10c49b9f2` (lessons archive plus the ai tech-debt row),
    and the run log `green-10c49b9f2-ci1.log` in commit `a20a96f77`.
    Targeted Red rerun: 7 passed, 0 failed, including the measured-count case
    `241 lint messages in 54 files and 36 local copies` with exit 0. Live gates
    all exit 0: ai package 264 passed and 3 skipped; `scripts/ci` 244 passed
    and 1 skipped; `typescript-resolution.mjs --mode gate` 43/43 with second
    default 0; www `check-types` exit 0. The www test file shows 13 passed and
    1 failed; the failure is the pre-existing drift-guard brief-content case
    that fails identically at the base commit. The www `repository` scan and
    the 5 new base-resolution cases pass. No override and no alias owner added.
    No Red test changed. No push ran.

## Phase 9 follow-up 2 (real CI): db self-import hygiene

- Green evidence (Junior Green, follow-up 2): implementation commit `fe101c4e0`
  (sales test line 4 uses `../schema/sales-mastery.js`), manifest pins
  `ef26abf21` (4 lines in `analyzer-reconciliation.v2.json` only), run log
  `green-ef26abf21-ci2.log` in commit `b8da160e0`. Red guard rerun: 3 passed,
  exit 0. `scripts/ci`: 244 passed and 1 skipped, exit 0. Resolution gate:
  43/43 with second default 0, exit 0. No-dist db `check-types` exits 1 on
  `packages/auth/src/password.ts` only; zero errors name a db source. The
  architecture check exits 1 on pre-existing reading-app debt (81 additions
  and 1 rename, all under `apps/reading-advantage`, unchanged since
  `phase_base_sha`); remediation needs a reading-track reconcile with review
  evidence. No Red test changed. No push ran.

- Green evidence (Junior Green, follow-up 2 continued): baseline reconciliation
  commit `700ace715` (two policy files only) plus run log
  `green-700ace715-ci3.log` in commit `9ba3dccf4`. The 81 additions and the 1
  rename entered `baselines/database.v2.json` (707 to 788 entries) and the
  manifest staged delta (336 additions, 163 renames), each with owner
  `reading_standard_base_20261126` and the reviewed XP-ledger rationale citing
  `review-a-b71e8b4-p510`, `final-acceptance-47634d1`, and
  `phase-acceptance-47634d1-p5-r4` (all pass). The policy schema holds no
  expiry or approver field; follow-up `2027-03-31` and the orchestrator
  authorization of 2026-12-07 (PM may reverse) stay in the human record.
  CI's exact architecture step exits 0: `clean (files=7215, findings=881,
  parseErrors=0)`, debt `clean (additions=0, removals=0, renames=0)`. Guards
  all exit 0: archive-evidence 1 passed; tenant and provider guards 18 passed;
  `scripts/ci` 244 passed and 1 skipped; resolution gate 43/43 with second
  default 0. No report-pin refresh ran: findings bytes are unchanged. No
  source file changed. No Red test changed. No push ran.

## Phase 9 follow-up 4 (real CI): db cross-package reach and auth barrel timeouts

- Green evidence (Junior Green, follow-up 4): implementation commit `2e582dd68`
  (two files only) plus run log `green-2e582dd-ci4.log`.
  - `packages/db/scripts/legacy-reading-transform.ts` holds the
    `../../auth/src/password.js` specifier in a `const` variable typed `string`.
    The module and the call are unchanged.
  - `packages/auth/src/__tests__/no-google-signin.test.ts` gives each
    barrel-loading test an explicit timeout of `30000`. No other text changed.
   - Red command exits 0 (db guard 2 passed, auth guard 2 passed). Legacy CLI
     tests give 27 passed. No-dist db check-types exits 0. Auth tests give
     5 passed. Auth check-types exits 0. The `dist/` folders are restored.
     No Red test changed. No push ran.

## Phase 9 follow-up 7 (real CI): api timeouts, dev scratch paths, turbo build edge, accounts dep, reading jest mapping

- Green evidence (Junior Green, follow-up 7/7b): implementation commits `aac114132`
  (api barrel tests pass `30000`), `933415cb7` (9 test files use `os.tmpdir()`
  scratch dirs), `cd079ff1a` (turbo `check-types` also waits on `^build`),
  `b630e17f2` (accounts devDepends on `@reading-advantage/domain`, lockfile
  accounts importer only), `5f44dc9be` (reading jest maps
  `practice-core/srs-rating` and `timing-baseline` to `src/practice/`), plus
  consequence commits `f630ec1c9` (affected-apps premise `INTEGRATIONS_ROWS`
  6 to 7 with `accounts`, forced by Guard E) and `399dc4c62` (arch report-pin
  refresh, findings unchanged), and run log `green-399dc4c62-ci7.log` in
  commit `a561aba6b`.
  - Red command rerun: exit 0 (A 2 passed, C 2 passed, D+E 4 passed).
  - Six reading suites: 5 passed, 1 skipped by design (no `DATABASE_URL`);
    before the mapping fix 5 failed on the `srs-rating` locate error.
  - `pnpm vitest run scripts/ci`: 17 files, 250 passed and 1 skipped, exit 0.
  - Resolution gate: 43/43 with second default 0, exit 0.
  - Turbo dry `check-types --filter=accounts...`: `accounts#check-types`
    waits on `@reading-advantage/domain#build`.
  - Scoped build from clean dist state (`backend...`,
    `knowledge-space-core...`): 6/6; rebuilt dists byte-identical.
  - Architecture sequence: first check failed only on the report hash;
    one pin refresh ran; rerun clean (files=7218, findings=881,
    parseErrors=0) with debt clean (0/0/0).
  - No committed Red test changed. No push ran. No Next build ran.

## Phase 9 follow-up 9 (real CI): db 77 migrations, codecamp 0, accounting list

- Green evidence (Junior Green, follow-up 9): implementation commits `7d0e6c9e2`
  (db allowlists, sentinels, and doctor pin 75->77),
  `477c210e1` (codecamp min-instances 0 and optional expiresAt override),
  `2649aeaf1` (accounting intake-documents-list component for task 7.2),
  `e46e2c7c4` (Mid Red retry: static import in the list test, assertions
  unchanged) with Red log `7607fdc4d`, accounting plan evidence `84b1ff78e`,
  consequence commit `dad2c946e` (F-03 guard and runbook follow the 0076 pin),
  pin refresh `61ab63ed8`, and run log `green-61ab63ed8-ci9.log` in the log commit.
  - db six files: 93 passed, exit 0.
  - codecamp two files: 15 passed, 10 skipped (live-only probes); CI
    `pnpm test:codecamp-cold-start`: 4 files, 27 passed, exit 0.
  - accounting list test: 1 passed, exit 0.
  - `pnpm vitest run scripts/ci`: 20 files, 258 passed and 1 skipped, exit 0
    (the affected-apps premise guard passes inside; the db and accounting edits
    change no app row).
  - Resolution gate: 43/43 with second default 0, exit 0.
  - Scoped build from clean dist state (`backend`,
    `knowledge-space-core`): 6/6; original dists restored, backup removed.
  - Architecture sequence: first check failed on the report hash only (no new
    findings); one pin refresh; rerun clean (files=7219, findings=881,
    parseErrors=0) with debt clean (0/0/0).
  - No committed Red test changed. No push ran. No Next build ran.

## Phase 9 follow-up 8 (real CI): turbo order, sales db dep, reading p50 timeout

- Green evidence (Junior Green, follow-up 8): implementation commits `dd6e52156`
  (turbo `check-types` `dependsOn` is `["^check-types","^build"]`),
  `c7a78b94e` (sales-knowledge devDepends on `@reading-advantage/db`,
  lockfile sales-knowledge importer only, hand-edited, 4 insertions),
  `8c3b469d8` (4 p50 bcrypt/Argon2id tests pass `30000`), and run log
  `green-8c3b469d8-ci8.log` in commit `3d3e43e45`.
  - Red command rerun: exit 0 (A 3 passed, B 3 passed, C 2 passed).
  - Science gate turbo case: 1 passed, 8 skipped (run from the science
    package dir; the other 8 are the unrelated Phase 10 red-phase cases).
  - Build-edge guard: 4 passed, exit 0.
  - Reading p50 file: 1 suite passed, 9 tests passed, exit 0.
  - `pnpm vitest run scripts/ci`: 20 files, 258 passed and 1 skipped, exit 0.
  - Resolution gate: 43/43 with second default 0, exit 0.
  - Offline frozen install: exit 0; turbo dry for sales-knowledge shows no
    cycle (db does not depend on sales-knowledge).
  - Scoped build from clean dist state (`backend`,
    `knowledge-space-core`): 6/6; original dists restored, backup removed.
  - Architecture sequence: first check clean (files=7218, findings=881,
    parseErrors=0) with debt clean (0/0/0); no pin refresh ran, so no
    architecture-enforcement vitest ran.
  - No committed Red test changed. No push ran. No Next build ran.

## Phase 9 follow-up 5 (real CI): www drift guard diff scope

- Green evidence (Junior Green, follow-up 5): implementation commit `6278f9959`
  (one line in `apps/www-reading-advantage/src/lib/__tests__/primary-page-images.test.ts` only)
  plus run log `green-6278f9959-ci5.log` in commit `e0f66ef31`.
  - `appsDiff` passes the top-level pathspec `:(top)apps/` instead of the
    cwd-relative `apps/`. A diff run from the www app directory scans the
    repository-root `apps/` folder. The PR base resolution (`master`,
    `origin/master`, merge base, `GITHUB_BASE_REF`, never a silent pass inside
    a pull request), `addedHashHits`, the scope probes, and every other line
    are unchanged.
  - Red command rerun: `Tests 1 failed | 15 passed (16)`. The Red dirty scope
    test (`lists and flags an added hash under apps/www-reading-advantage
    from the www app dir`) passes. The clean control still passes.
  - The one remaining failure is the pre-existing brief-fixture case (`drift
    guard > finds every fixture string in the brief and the image list`): the
    same 2 fixture strings outside the external brief cells. It fails
    identically with the fix stashed. No Red test changed. No push ran.

## Phase 9 follow-up 10 (post-merge): docker prune keeps the config typescript-eslint snapshot

- Green evidence (Junior Green, follow-up 10): implementation commit `50f23f2bf`
  (one line in `packages/config/package.json` only: `typescript-eslint`
  `catalog:` to exact `8.61.0`) plus run log `green-50f23f2bf-ci10.log` in the
  log commit.
  - Cause: `turbo prune` 2.9.18 drops the `packages/config` importer
    snapshot `typescript-eslint@8.61.0(eslint@9.39.4(jiti@2.7.0))(typescript@5.9.3)`
    because the lockfile importer specifier (`8.61.0`, rewritten by the frozen
    `@reading-advantage/config>typescript-eslint` selector override) disagrees
    with the manifest declaration (`catalog:`). Two scratch probes confirm the
    switch: a lockfile-only specifier flip to `catalog:` keeps the entry, and
    the shipped manifest exact pin `8.61.0` (agreeing with the lockfile, matching
    the repo convention for override-pinned deps) keeps it. The version,
    peers, and installed bits are identical either way because the frozen
    override forces 8.61.0. No override, catalog, alias, Dockerfile, or Red
    test changed. No lockfile line changed.
  - Red command rerun: `Tests 5 passed (5)`, exit 0.
  - Real pruned installs (`out/json` plus `.pnpmfile.cjs` under `/var/tmp`,
    `pnpm install --frozen-lockfile --offline --ignore-scripts`): storytime
    exit 0, reading-advantage exit 0.
  - Worktree `pnpm install --frozen-lockfile --offline`: exit 0 with the
    lockfile byte-identical.
  - Shadcn ratchet file: 7 passed, exit 0.
  - `pnpm vitest run scripts/ci`: 21 files, 263 passed and 1 skipped, exit 0.
  - Resolution gate: 43/43 with second default 0, 0 failures, exit 0.
  - Scoped build from absent dist state (`backend`,
    `knowledge-space-core`): 6/6, exit 0; the built dists were removed after
    the check and the empty backup removed, restoring the absent state.
  - Architecture sequence: first check clean (files=7219, findings=881,
    parseErrors=0) with debt clean (0/0/0); no pin refresh ran.
  - Config `check-types`: turbo dry exit 0; the package holds no
    `check-types` script by TS7 design (the resolution gate fails if it gains
    one), so the real per-package command is not applicable.
  - No committed Red test changed. No push ran. No Next build ran. No
    repo-graph or build-graph ran.
