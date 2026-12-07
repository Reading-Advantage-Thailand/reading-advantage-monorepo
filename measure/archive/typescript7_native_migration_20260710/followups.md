# Follow-ups: TypeScript 7 native compiler migration

Rows here are tech-debt items that the track does not fix. `measure/tech-debt.md` is over its line cap, so the items live in this file.

## Phase 6, late findings of the final adversarial pass (2026-12-03)

Source: `measure/runs/typescript7_native_migration_20260710/adversarial-testing-488521c.json` and its log. Audited head: `488521cf9a34635e0fc775b9307aba6d50de34b6`. Candidate head: `30de2a8f26cac89312c3948f14fd9b03d6369755`. The Phase 6 round limit is reached. The orchestrator gave both findings a human disposition on 2026-12-03 (house rule: test exceptions are the orchestrator's call; the PM may reverse). Both are weaknesses of test tooling against deliberate tampering. They change no delivered package file and no verdict on the real evidence: the 113-test command passes, and the real corpus and the real command are correct.

Replay at `488521c`: 24 variants ran, 18 were caught, 6 were missed. All six misses are variants of the two findings below. No new finding came from the pass.

### ADV3-F4: the parity guard accepts the j10 fixture text in a comment

- Where: `measure/tests/test_typescript7_native_migration_phase6_packages.py:4821-4827`. The guard `test_ar_parity_jsdoc` requires the exact row `["j10", "jsdoc-trailing-block", "fixture.ts", "<fixture>"]` in the text of the script `evidence/phase6/scripts/parity-activity-react.js`. It matches raw script text.
- Mutation that passes: copy the script, put the exact j10 row in a JavaScript comment, and give the executed j10 case a different fixture. The parity guard passes. Restoring the former candidate guard (the one with the JSDoc defect of RA-F2) also passes the reduced regression proof.
- Caught variants: removing the row, renaming it, a one-character edit of the fixture, and a bad verdict (the direct F4 mutations); removing j10 or the whole class, with matching reduced logs (21a to 21c).
- Why it is acceptable now: the executed j10 case of the real script is the fixture `const a=1; /* x\n */ /** doc */ export function f() {}`. The recorded parity logs and a fresh run both show it (`OLD` and `NEW` equal, `undoc=1@2`). The negative controls of the remediation round (former guard gives 20 of 21; forced-true gives 9 of 21) fail as they should.
- Fix when the module is next edited: run the script and read the `PARITY_CASE=j10` line of its output (the test already runs the script), and compare the recorded fixture with the executed corpus. Do not match the fixture in script text.

### ADV3-F5: the closeout command guard accepts the class name as an argument of an unrelated command

- Where: `measure/tests/test_typescript7_native_migration_phase6_packages.py:3631-3653`. The helper that checks the `python3 -m unittest` arguments (`_unittest_arg_problems`) searches every later shell word of the script. It has no command boundary and no check of the command position.
- Mutations that pass: remove the real `P6PhaseTests` argument and put the token in a later `echo` or `printf` (the variant `F5-unrelated-quoted-token` is one of them); a script that holds only `echo python3 -m unittest` plus the class name. The complete `test_closeout_step7_phase6_module` guard passes in both cases.
- Caught variants: the class name only in a comment, and the whole command in one quoted word (the direct F5 mutations).
- Why it is acceptable now: the real script `evidence/phase6/scripts/closeout-p6-command.sh` runs `python3 -m unittest -v` with all eleven classes as real arguments. The closeout step 7 log shows `Ran 113 tests`, `OK`, and the class results of `P6PhaseTests`.
- Fix when the module is next edited: split the script into simple commands at `;`, `&&`, `||`, and newline, find the command whose first word is `python3` with `-m unittest`, and take the class names from the words of that command only.

Owner: measure test-tooling maintenance (outside the TS7 package work). Status: open tech-debt, no deadline set.

## Phase 7 Review B notes (2026-12-03)

### Primary Advantage runtime parser declaration

Decision: keep `oxc-parser` undeclared in `apps/primary-advantage/package.json`.
It reaches Primary through `@reading-advantage/activity-tutorial` and its dependency graph.
The Phase 7 Cloud Build standalone probe loaded the parser and its musl binding.
Phase 9 will declare `oxc-parser` in Primary when it rewrites manifests.
The PM may reverse this decision.

### Cloud Build upload listing fidelity

The tracked-file listing reported 7,733 files and 203,401,041 bytes.
The Cloud Build archive held 7,571 files and 193.0 MiB.
The listing exceeded the archive by 162 files and about 1 MiB.
The count and size limits were conservative.
The root and nested ignore rules do not explain the difference from the available evidence.
No upload was rerun for this note.

## Review A r2 follow-ups for Phase 9

- **F4 — `app-record.json` consumer placement.** The top-level `consumers` key is empty. The validated list of eight consumer apps sits at line 574 under the Primary app entry. Section 7c.4 names the top-level key as the consumer list location. The data is present and validated. Phase 9 can align the placement when it next edits the record.
- **F5 — standalone control command input.** The recorded command cannot reproduce its labels because the R13 cold-state gate removed `apps/primary-advantage/.next/standalone` after the probe. The current command prints `CONTROL_STANDALONE_SERVER_JS=0` and `CONTROL_STANDALONE_SERVER_REFS_TYPESCRIPT=0`; the recorded log has `1` and `96`. Section 7c.12 describes a one-shot probe. Phase 9 can make the input reproducible or record the unavailable state.

## Adversarial late findings (Phase 7)

- **ADV7-F1 — `test_acc_build` (R7).** Attack: add `experimental.useTypeScriptCli: false` to `apps/accounts/next.config.ts`. Why it missed: the guard trusts the recorded build log and does not recompute this config key. The delivered candidate has no such key.
- **ADV7-F2 — R12 alias closed set (`P7MarketingTests.test_mk_class`).** Attack: add a first-party `typescript5` import under another app. Why it missed: `_importers` scans only `apps/marketing`, and app guards scan only the bare `typescript` specifier. The delivered candidate has no fifth alias owner.
- **ADV7-F3 — `test_cand7_root_files`.** Attack: edit a root file in a later candidate commit. Why it missed: the guard compares only the first candidate commit with the Phase 6 base. The later P7.1 to P7.4 commits are not checked by this guard. The delivered candidate has no root-file change.
- **ADV7-F4 — R13 cold-state guards.** Attack: leave a stale `apps/<app>/tsconfig.tsbuildinfo` file. Why it missed: the guards trust `COLD_STATE` in logs and do not inspect current app directories. The delivered control and candidate trees already carry these gitignored files for all five apps.
- **ADV7-F5 — `test_ww_build` (R7).** Attack: place `ignoreBuildErrors: false` only in a comment. Why it missed: a raw substring check accepts the comment. The delivered www config has a live `ignoreBuildErrors: false` setting.
- **ADV7-F6 — `test_acc_parity` (R15).** Attack: comment out the `pos-const-post` case and update the recorded total to 12. Why it missed: the fixture guard searches script text instead of checking the executed case list. The delivered parity script has 13 live cases.
- **ADV7-F7 — `test_st_rows` (7c.7).** Attack: add one failing test in the two allowed files on both trees. Why it missed: the guard limits filenames and an identifier, but not the exact ten test names. The delivered BE-P7-1 set has the ten named failures.

Owner for ADV7-F1 to ADV7-F7: the next phase that edits `measure/tests/test_typescript7_native_migration_phase7_apps.py`.

## Adversarial late findings (Phase 8)

- **ADV8-F1 — `P8RecordTests.test_no_cloud_or_deploy` artifact scope.** Attack: plant `gcloud run deploy --project reading-advantage` in `evidence/phase8/closeout-logs/closeout-p5-command.log`, or `gcloud builds submit --config x` in `evidence/phase8/closeout.json`. Why it missed: the guard reads only `json.dumps(record)`, `raw-logs/*`, and `scripts/*`; it never reads `closeout-logs/*` or `closeout.json`. The delivered Phase 8 evidence holds no deploy command.
- **ADV8-F2 — `GCLOUD_COMMAND_GROUPS` is not a closed set.** Attack: plant `gcloud clouddeploy apply --delivery=ship` or `gcloud sourcerepo delete --project x` in a raw log. Why it missed: the tuple holds 81 groups and the pattern matches only those; the real groups `clouddeploy`, `sourcerepo`, `org-policy`, `workstations`, `recommender`, `anthos`, `datastore`, `serviceusage`, `essential-contacts`, `retail`, and `contactcenterinsights` are absent. The delivered logs hold no gcloud command.
- **ADV8-F3 — row 4b identity is a title prefix.** Attack: rename the row 4b failure to `4b the repo root .gcloudignore equals its text at an unrelated extra probe` in the log, the report, and the record. Why it missed: `_is_row_4b_failure` accepts any last name segment that starts with `4b the repo root .gcloudignore equals its text at`. The delivered row 4b test holds the exact title.
- **ADV8-F4 — row 4b finding reason is a substring check.** Attack: set the reason to `a control failure that has nothing to do with 4b`. Why it missed: `test_app_exceptions` accepts a reason when `4b` or `p6-r8-review-build-files` appears anywhere. The delivered reason names the real cause.
- **F5 — deploy guard residual.** A planted `gcloud firebase deploy` in a raw log leaves `test_no_cloud_or_deploy` green because the group list is closed at 81. The delivered evidence holds no gcloud command at all. The literal generic rule would flag prose tokens (`gcloud works`, `gcloud still`, `gcloud makes`, `gcloud call`, `gcloud builder`) in the real storytime logs.
- **F6 — step-5 rerun CMD is not bound to the closeout script.** The guard checks only that the `CMD=` line contains `P8_CLOSEOUT_RERUN=1`, so `CMD=P8_CLOSEOUT_RERUN=1 bogus-script.sh` passes. 7c.14 binds the full `CMD=<env>=1 bash <closeout command script>` form. The delivered rerun log holds the correct CMD line.
- **F7 — plan group count.** The plan line said the group list widens from 23 to 77 groups; the tuple holds 81. Fixed in `plan.md`; no test pins the count.

Owner for ADV8-F1 to ADV8-F4 and F5 to F7: the next phase that edits `measure/tests/test_typescript7_native_migration_phase8_revalidation.py`.

## Phase 9 late findings and residuals

- **ADV9-F5 — CI run claim detector.** Guards: `test_docs_claims` and `test_final_record`. Attack: claim `CI succeeded on three occasions.` or `GitHub Actions succeeded on all three attempts.` Why it missed: the claim detector at `test_typescript7_native_migration_phase9_ci.py:306-314` and `:1620-1636` misses these wordings. No delivered document contains either claim. The record reports zero observed runs. The orchestrator accepted the residual risk under the escalation limit. The PM may reverse that decision.
- **ADV9-N4 — standalone CI contract helper.** Guard: `evidence/phase9/scripts/ci-contract.py`. Attack: remove the complete Science verification step from the CI text. Why it missed: the helper accepts the removal. Companion guard: `test_ci_exact_diff_only_two_steps` rejects the deletion. The real CI diff contains only the two resolution additions.
- **ADV9-N5 — saved resolution log.** Guard: `P9RootTests.test_resolution_gate`. Attack: mutate a workspace manifest or installation while the saved log stays unchanged. Why it missed: the guard reads the saved log only. Companion guards: the live Node resolution gate rejects all those mutations. The root-pin guard and the exact-owner guard reject the applicable manifest mutations. No wrong delivered value was found.
- **ADV9-N6 — aggregate set comparison.** Guard: `test_aggregate_compare`. Attack: change a type exit and diagnostic count with no new failure key. Why it missed: the guard checks failure sets, not exits. Companion guard: `test_aggregate_labels` rejects the same input.
- **ADV9-N7 — record-only counts.** Guards: `test_docs_claims` and `test_resolution_gate`. Attack: set a positive CI run count with no run files, or change a recorded resolution count. Why it missed: each single guard accepts the record-only change. Companion guard: `test_final_record` rejects both record values.
- **Review A round 1 N1 — wrong tree_dir rows.** Guard: none. The rows for `P9.2-C1-ctl`, `P9.2-C2-ctl`, and `P9.4-generate` in `switch-record.json` name the wrong tree. The gate logs hold the correct `TREE_DIR` labels. The `_record_gates` helper is never called, so no guard cross-checks the field.
- **Review A round 1 N2 — shard count in plan text.** Guard: none. `plan.md:4383` says three shards per tree. The assembled test logs name seven candidate shards and nine control shards. The failing-set comparison is unchanged.
- **Review A round 1 N3 — doctor tree deviation.** The `P9.4-doctor` gate ran on the candidate tree, not the role tree. The refreshed analyzer pins live only on the candidate. A role-tree doctor would fail the pin step by design. The log records the true tree.
- **Review A round 1 N4 — pin refresh count.** Strategy row 110 says one pin refresh. The history records three value-only refreshes: `1519593ea`, `22070506c`, `3aa160765`. Each refresh touches only existing pin values.
- **Review A round 1 N5 — delivered parser bridge form.** The reading-advantage fix ends as a jest-scoped `moduleNameMapper` bridge plus an unconditional `serverExternalPackages` entry. The initial description named an env-scoped form. The delivered form is equally narrow, and the live gates prove it. This residual stays accepted.
- **Review A round 3 late observation — stale closeout commit list.** `closeout.json:37-62` retains an older 24-commit list. The current caller list and run-log union are correct. The record sits outside the remediation and does not affect the gate.
- **Review B N1 — BE-1 image-size advisory.** The pre-existing advisory keeps the live version guard red on control and candidate. The pin checks pass. The strategy assigns the advisory to security guard maintenance.
- **Review B N2 — lock new keys record.** `switch-record.json` names only `oxc-parser` in `lock.new_keys`. The record omits the direct devDependency promotions of `esbuild 0.28.1` and `unrs-resolver 1.12.2`. Both versions were already locked at the code base.
- **Review B N3 — dead probe wiring.** `build-probe.js` reads `P7_PROBE_OUT`. `cloudbuild-p9.yaml` exports `P9_PROBE_OUT`. The spawn probe stays silent. The closeout record discloses the buildinfo and Finished TypeScript fallback.

- **ACC9-N2 — assembled candidate test log shard coverage.** Guard: `test_aggregate_sets`. Gap: the assembled candidate test log `P9.5-test-cand.log` holds no `@reading-advantage/db#test` run. The raw shard `shards/testcand-pkga.log.bak` holds it with 10 failing db files against 11 on the control. The control also fails two env-guard timeouts. The candidate set is a subset, so the delivered result is correct. The guard recomputes the record task list, not the shard coverage. No record line names the omission.
- **ACC9-N4 — undocumented workspace option.** `scripts/ci/typescript-resolution.mjs:14` documents a `--workspace` option that the script never parses. The CI step passes `--workspace` with the matrix id, so the full gate runs for every app. The gate exits 0 at 43 of 43 for each of the 10 ids in `scripts/ci/apps.json`. The behavior is stricter than described and harmless.
- **ACC9-N5 — merge precondition (owner pm).** Local master `6f58fa42e` is 442 commits ahead of the code base `d01ba7227`. The root files are unchanged, but 253 product paths changed. `switch-record.json` `code_base.drift_paths` is empty because the closeout step 2 read the cached `origin/master` ref `d01ba7227`. Rerun the drift record and the resolution gate at merge time. The role-branch `measure/tech-stack.md` names 7.0.2 and is true only after the candidate lands. Merge the candidate with or before the role-branch documents.
- **ACC9-N6 — findings_closed completeness.** `findings_closed` holds F2, C1, C2, F4, and F5 only. The step-4 drift item and Review B F1 close elsewhere. Step 4: `P9.5-closeout-earlier.log` holds `PHASE5_EXIT=0`, `PHASE6_EXIT=1` with exactly two BE-P6-2 tech-debt failures, and `PHASE7_EXIT=0`. Review B F1: `apps/primary-advantage/package.json` declares `oxc-parser 0.148.0` in dependencies and the lock importer holds the same specifier.
- **ACC9-N7 — stale record lists.** `closeout.json` `green_commits` holds an older 24-commit list while the caller and the run-log union hold 37. `switch-record.json` `gates[]` names the wrong `tree_dir` for `P9.2-C1-ctl`, `P9.2-C2-ctl`, and `P9.4-generate` (see Review A round 1 N1 above). The module passes because it reads the caller and the logs.

Owner for ADV9-F5 and ADV9-N4 to ADV9-N7: the next phase that edits `measure/tests/test_typescript7_native_migration_phase9_*.py`.
