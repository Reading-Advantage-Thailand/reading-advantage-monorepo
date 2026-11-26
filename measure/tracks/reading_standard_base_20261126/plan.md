# Implementation Plan: Reading Standard Base

Track ID: `reading_standard_base_20261126`. Spec: `spec.md`. Type: feature (classic). Phase: 1.

All commands run from the worktree root `/home/daniebo/Desktop/rama-worktrees/reading-standard-base`. All check, gate, and artifact commands carry the full prefix `measure/tracks/reading_standard_base_20261126/`. No root `checks/` or `gates/` directory exists. Heavy commands run in the foreground, one at a time. Never run two heavy commands in parallel. No command in this plan calls `gcloud`, pushes, merges, deploys, or changes production traffic. The app uses Jest 30.4.2, so every targeted test command uses `--testPathPatterns` (plural) and every mock uses `jest.mock`.

## Gate commands

Let `T = measure/tracks/reading_standard_base_20261126`. All paths below use `T` only as shorthand in prose; write the full prefix in every command.

- `test`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand'`
- `check-types`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter reading-advantage check-types'`
- `lint`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage lint'`
- `build`: `HEAVY_MEMORY_MAX=8G /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage build'`
- `games-test` (only when `packages/domain/**` or `packages/game-contracts/**` changes): `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter vocabulary-games test --runInBand'`. The app folder is `apps/advantage-games`, but its package name is `vocabulary-games` in `apps/advantage-games/package.json`; the filter uses the package name. Save the output at `measure/tracks/reading_standard_base_20261126/gates/games-test.log`.
- Targeted tests replace the last argument with `--testPathPatterns="<pattern>"`.

Capture each gate in three files under `measure/tracks/reading_standard_base_20261126/gates/`:

1. Before the gate, record the line count of `$HEAVY_RUN_LOG` (default `$HOME/.local/state/heavy-run.log`).
2. Save the command output as `gates/<gate>.log` and the wrapper exit as `gates/<gate>.exit`.
3. Save the new wrapper lines after that count as `gates/<gate>-wrapper.log`. The `job ended exit <code>` line lives there, not in the command output.

Run `python3 measure/tracks/reading_standard_base_20261126/checks/gate-status.py measure/tracks/reading_standard_base_20261126/gates/<gate>` after each gate. It must match the wrapper exit line with `gates/<gate>.exit`, reject infrastructure codes 2, 64, 65, 70, 75, 76, 77, 78, 124, and 201, reject OOM-kill and hang-kill lines, and verify the summary marker in `gates/<gate>.log`. Extract names with `python3 measure/tracks/reading_standard_base_20261126/checks/gate-failure-names.py measure/tracks/reading_standard_base_20261126/gates/<gate>.log > measure/tracks/reading_standard_base_20261126/gates/<gate>.txt`. An empty name file is valid.

## Phase P1: Surface list, decisions, and four gate baselines

- Late finding F7: tech-debt (surface.tsv rows 126 and 292 reason wording only; the decisions are correct and no product file or consumer output is wrong, so the wrong-result exception does not apply; correct the wording before Phase 5)

Red/Green grouping: Red creates the missing-document checks and proves each check rejects a bad fixture. Green writes the documents and captures all four initial gate results.

- [x] Task: P1.1 Record decisions D1 to D16 and prove the check rejects a bad fixture (c8d963b)
  - Test-first note: write `checks/decisions-check.py` and `checks/decisions-reference.md` first. The check must fail while `decisions.md` is absent and must fail on the bad fixture.
  - Verification: `python3 measure/tracks/reading_standard_base_20261126/checks/decisions-check.py measure/tracks/reading_standard_base_20261126/decisions.md && ! python3 measure/tracks/reading_standard_base_20261126/checks/decisions-check.py measure/tracks/reading_standard_base_20261126/checks/bad-decisions-fixture.md`
  - The reference file holds the 16 approved answers. The check compares each answer as text, including the exact D3 and D9 wording. Build `bad-decisions-fixture.md` as a copy with one answer removed. Record both command results. Leave `decisions.md` unchanged; it already matches the approval.
  - Red evidence (mid-red 3281fa0af): `decisions-check.py decisions.md` exits 0 with decisions_total=16 decisions_checked=16 decisions_failed=0. `decisions-check.py bad-decisions-fixture.md` exits 1 with decisions_failed=1 missing=D7. The full plan command exits 0. F5 note: `decisions.md` pre-existed at `7a2dfda3e`, so no initial-missing Red exists. Rejection is proven by the missing-target assertion and the D7 fixture.
  - Green evidence (`c8d963b94`): the role base is the Red commit. It added `decisions-check.py` and proved `decisions.md` against the fixed reference; `decisions.md` was introduced at `7a2dfda3e` and is unchanged. No Green commit changes `decisions.md`. `python3 measure/tracks/reading_standard_base_20261126/checks/decisions-check.py measure/tracks/reading_standard_base_20261126/decisions.md` exits 0 with decisions_total=16 decisions_checked=16 decisions_failed=0. The bad fixture exits 1 with decisions_failed=1 missing=D7.

- [x] Task: P1.2 Build the surface list and its check (122e814)
  - Test-first note: write `checks/surface-check.py` first. Run it against the missing list; it must fail.
  - Verification: `python3 measure/tracks/reading_standard_base_20261126/checks/surface-check.py`
  - Write `surface.tsv` with three tab-separated columns: path, decision, and reason. Use `keep`, `remove`, or `replace:N` with N from 2 to 8. Retained means `keep` or `replace:N`; `remove` is excluded. The check compares every `page.tsx` and `route.ts` under `apps/reading-advantage/app` and every `*-controller.ts` under `apps/reading-advantage/server/controllers` with the first column. It fails on a missing path, a duplicate path, an extra row, or an unknown decision. Give Phase 2 the nine game controllers and the old game host. Give Phase 8 the report views and the admin generators. Retained rows are the source for P3.1.
  - Red evidence (mid-red 3281fa0af): `surface-check.py` exits 1 with surface_missing=1 surface_rows=0 page_files=60 route_files=218 controller_files=54. Each of the four fixtures exits 1: duplicates=1, missing=1, unknown=1, extra=1.
  - Green evidence (`122e814`): `python3 measure/tracks/reading_standard_base_20261126/checks/surface-check.py` exits 0 with surface_rows=332 page_files=60 route_files=218 controller_files=54 duplicates=0 missing=0 unknown=0 extra=0 bad_lines=0.
  - F3 correction (`bf87e3d`): review-a finding F3 fixed with 99 path-keyed edits; all 332 rows stay. Teacher home is `replace:2` with getTeacherHome. Dashboard summary and classroom accuracy are `replace:5` under D11, with reading volume and the funnel retained. Personal sentences are `keep` under D13 and S10. `export-workbook` is `keep` because it exports stored data. The nine legacy game controllers stay `replace:2` with the old-URL redirect and Phase 1 XP checks; the APK host stays `keep`. Re-run: `python3 measure/tracks/reading_standard_base_20261126/checks/surface-check.py` exits 0 with surface_rows=332 duplicates=0 missing=0 unknown=0 extra=0; `gate-status.py --self-test` exits 0 with selftest_cases=12 selftest_failed=0; `gate-failure-names.py --self-test` exits 0 with selftest_cases=9 selftest_failed=0; `subset.py --self-test` exits 0 with selftest_cases=6 selftest_failed=0; `bash measure/tracks/reading_standard_base_20261126/checks/plan-path-check.sh measure/tracks/reading_standard_base_20261126/plan.md` exits 0 with plan_path_failed=0.

  - Final remediation (`f30b089`): review-a round 2 finding F3 fixed with 11 path-keyed edits; all 332 rows stay. Translation routes are `keep` like `translation-controller.ts`, live wordlists move to Phase 4 authored banks, the FSRS route keeps real review state for Phase 5 mastery, and D11 stays limited to the AI coach. F2 adds `--exit "$(cat measure/tracks/reading_standard_base_20261126/gates/<gate>.exit)"` to all four P4 comparisons and states that a comparison without `--exit` is invalid; `measure/tracks/reading_standard_base_20261126/gates/README.md` records the same rule. F4 renumbers `test-strategy.md` to P1.4 install and deferred P1.9. F6 replaces the pinned 15-name claim with the fixture citation. Final checks: `python3 measure/tracks/reading_standard_base_20261126/checks/surface-check.py` exits 0 with surface_rows=332 duplicates=0 missing=0; `python3 measure/tracks/reading_standard_base_20261126/checks/decisions-check.py measure/tracks/reading_standard_base_20261126/decisions.md` exits 0 and the D7 bad fixture exits 1; `gate-status.py --self-test` exits 0 with selftest_cases=14 selftest_failed=0; `gate-failure-names.py --self-test` exits 0 with selftest_cases=12 selftest_failed=0; `subset.py --self-test` exits 0 with selftest_cases=7 selftest_failed=0; `bash measure/tracks/reading_standard_base_20261126/checks/plan-path-check.sh measure/tracks/reading_standard_base_20261126/plan.md` exits 0 with plan_path_failed=0; four gate replays with `--exit 0` all exit 0.

- [x] Task: P1.3 Define gate completion, extraction, and subset comparison (18ff11e)
  - Test-first note: write `checks/gate-status.py`, `checks/gate-failure-names.py`, and `checks/subset.py` before collecting a baseline. Assert that `gate-status.py` rejects exit codes 124 and 201 and that `subset.py` rejects a new name but accepts a missing one.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/gates/README.md && python3 measure/tracks/reading_standard_base_20261126/checks/gate-status.py --self-test && python3 measure/tracks/reading_standard_base_20261126/checks/subset.py --self-test`
  - `gates/README.md` states the exit-code rules, the wrapper log source, and the summary markers from the Gate commands section. `subset.py` exits 0 only when the final name set is a subset of the baseline set.
  - Red evidence (mid-red 3281fa0af): `test -f measure/tracks/reading_standard_base_20261126/gates/README.md` exits 1 (Green writes it). `gate-status.py --self-test` exits 0 with selftest_cases=9 selftest_failed=0. `subset.py --self-test` exits 0 with selftest_cases=4 selftest_failed=0. `gate-failure-names.py --self-test` exits 0 with selftest_cases=5 selftest_failed=0. Fixture triple test-exit-124 reports TOOL-FAILURE exit=124; subset rejects the new-name fixture with new_names=1.
  - Gap-closing evidence (mid-red 167e5c208, review A F1/F2/F4): `gate-status.py --self-test` exits 0 with selftest_cases=12 selftest_failed=0. `subset.py --self-test` exits 0 with selftest_cases=6 selftest_failed=0. `gate-failure-names.py --self-test` exits 0 with selftest_cases=9 selftest_failed=0. `plan-path-check.sh` exits 0 on `plan.md` with plan_path_failed=0 and rejects both negative fixtures. The four clean baselines stay FINISHED with 0 names each. The old scripts fail the new fixtures: Jest suite paths merged under one generic name, empty scoped-rule and build-fatal extraction, lint prose FINISHED, empty final accepted, `plan-path-check.sh` absent (bash 127). The fixed extractor on `checks/fixtures/gates/test-11-failed-suites.log` and on `gates/test-before-deps.log` names each failed suite path and case; read the count from that command output, not from this note.
  - Green evidence (`18ff11e`): `test -f measure/tracks/reading_standard_base_20261126/gates/README.md` exits 0. The README now states the dependency build and the CI Next type reference preparation. `python3 measure/tracks/reading_standard_base_20261126/checks/gate-status.py --self-test` exits 0 with selftest_cases=9 selftest_failed=0. `python3 measure/tracks/reading_standard_base_20261126/checks/subset.py --self-test` exits 0 with selftest_cases=4 selftest_failed=0. `python3 measure/tracks/reading_standard_base_20261126/checks/gate-failure-names.py --self-test` exits 0 with selftest_cases=5 selftest_failed=0. No extraction case changed.

- [x] Task: P1.4 Install the workspace before any gate (759ce2a)
  - Test-first note: assert that the root `node_modules` directory is absent before the install; this fails in the worktree at task start.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm install --frozen-lockfile'` exits 0; then `test -d node_modules && grep -q 'install exit: 0' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Green evidence (`759ce2a`): `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm install --frozen-lockfile'` exits 0. `test -d node_modules && grep -q 'install exit: 0' measure/tracks/reading_standard_base_20261126/baseline.md` exits 0. Three `tutorial-check` bin warnings do not change the exit.
  - Dependency preparation (`18ff11e`): `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm turbo run build --filter=reading-advantage^...'` exits 0 with `Tasks: 22 successful, 22 total`. CI writes the Next type references when absent, so the two generated lines were written to the gitignored `apps/reading-advantage/next-env.d.ts`. No app code changed.
  - Run from the worktree root. Add no dependency. Record the exit code in `baseline.md` as `install exit: <code>`. Every later gate needs this install.

- [x] Task: P1.5 Capture the initial `test` gate (18ff11e)
  - Test-first note: run the gate before any code change. Keep the raw log, even when the wrapper reports a tool failure.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/gates/baseline-test.txt && grep -q 'test:' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Green evidence (`18ff11e`): after the dependency build the gate command exits 0. `python3 measure/tracks/reading_standard_base_20261126/checks/gate-status.py measure/tracks/reading_standard_base_20261126/gates/test` exits 0 with gate=test status=FINISHED exit=0 marker=1 reason=ok. Extraction writes 0 names. Jest reports Tests: 1063 passed, 1063 total and Test Suites: 152 passed, 152 total. The first capture held 5 names from unbuilt packages; raw files stay as `gates/test-before-deps.*`. The verification command exits 0.
  - Capture the three gate files. Run `gate-status.py` and record `FINISHED` or `TOOL-FAILURE` with the reason in `baseline.md`. Extract `gates/baseline-test.txt`. List every failure name in `baseline.md`.

- [x] Task: P1.6 Capture the initial `check-types` gate (18ff11e)
  - Test-first note: run the gate before any code change. Record an OOM line as a tool failure, not as a clean gate.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/gates/baseline-check-types.txt && grep -q 'check-types:' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Green evidence (`18ff11e`): after the dependency build and the CI Next type reference step, the gate command exits 0. `python3 measure/tracks/reading_standard_base_20261126/checks/gate-status.py measure/tracks/reading_standard_base_20261126/gates/check-types` exits 0 with gate=check-types status=FINISHED exit=0 marker=1 reason=ok. Extraction writes 0 names and no `error TS` line remains. The first capture held 1335 names from unbuilt packages; the intermediate capture held 9 TS2307 SVG names; raw files stay. The verification command exits 0.
  - Use the same capture, status, and extraction steps. Do not hide an error with `ignoreBuildErrors`.

- [x] Task: P1.7 Capture the initial `lint` gate (4dcdc08)
  - Test-first note: run the gate before any code change. A clean ESLint exit is a valid baseline.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/gates/baseline-lint.txt && grep -q 'lint:' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Green evidence (`4dcdc08`): the gate command exits 0. `python3 measure/tracks/reading_standard_base_20261126/checks/gate-status.py measure/tracks/reading_standard_base_20261126/gates/lint` exits 0 with gate=lint status=FINISHED exit=0 marker=1 reason=ok. Extraction writes 0 names; an empty file is valid. ESLint reports 2154 problems (0 errors, 2154 warnings). The verification command exits 0.
  - Use the same capture, status, and extraction steps.

- [x] Task: P1.8 Capture the initial `build` gate with the resource remedy (18ff11e)
  - Test-first note: run the gate before any code change. A record from an unfinished run stays a tool failure.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/gates/baseline-build.txt && grep -q 'build:' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Green evidence (`18ff11e`): after the dependency build, the gate command with `HEAVY_MEMORY_MAX=8G` exits 0 on the retry. `python3 measure/tracks/reading_standard_base_20261126/checks/gate-status.py measure/tracks/reading_standard_base_20261126/gates/build` exits 0 with gate=build status=FINISHED exit=0 marker=1 reason=ok. Extraction writes 0 names. The first attempt after the dependency build compiled successfully but exited 1 on a one-time Next.js security-upgrade notice; raw files stay as `gates/build-before-retry.*`. The first capture before the dependency build held 26 names; raw files stay as `gates/*-before-deps.*`. `baseline.md` records `ignoreBuildErrors: true`. The verification command exits 0.
  - Use `HEAVY_MEMORY_MAX=8G` because the app build asks for an 8192 MB heap and the wrapper default scope is 6G. If the first run still does not finish, record the reason, apply the remedy, and capture a fresh baseline. Compare final gates only against a finished baseline. Record the `ignoreBuildErrors: true` setting beside the baseline.

- [b] Task: P1.9 Measure - User Manual Verification 'Phase P1: Surface list, decisions, and four gate baselines' (Protocol in workflow.md) deferred:pm
  - Test-first note: no Red phase. The owner checks the documents after the phase tasks.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/phase-p1-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p1-verification.md`
  - Ask the owner to review `decisions.md`, `surface.tsv`, and `baseline.md`. Record the answer and any comment.
  - Ask: PM: look at decisions.md, surface.tsv and the baseline files; reply Pass or comments

## Phase P2: Build path, local image, and QA closeouts

Red/Green grouping: Red writes the config check and the QA checks. Green fixes the config, the image, the lesson page, and the seed. The media ask and the final review deploy stay at human gates.

- [x] Task: P2.1 Red check for the build path, Dockerfile, and review config (cf11681)
  - Test-first note: write `checks/build-config.sh` before editing any config. Run it; it must fail on the `./web` context, the `npm ci` Dockerfile, and the missing review config.
  - Verification: `bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh` exits 1 before P2.2 and 0 after P2.2.
  - The check asserts that `cloudbuild.yaml` uses `-f apps/reading-advantage/Dockerfile` and `.` as the context. It allows `DOCKER_BUILDKIT=1` only as a build-time flag. It rejects `gcloud`, `run deploy`, service runtime environment, and secrets in `cloudbuild-review.yaml`. It asserts the review tag differs from `web/reading-advantage-web`. It asserts the Dockerfile uses pnpm, copies `public`, and uses the standalone runner, and rejects `npm ci`, a `prisma/` copy, and the root build.
  - Red evidence (mid-red HEAD): `bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh` exits 1 with build_config_fail=1 (context_web=1 dockerfile_npm_ci=1 review_config_missing=1 prisma_copy=1 root_build=1 standalone=0 baked_secret=1). `bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh --self-test` exits 0 with build_config_checks_total=2 build_config_pass=2 build_config_fail=0.
  - Green confirmation: `bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh` exits 0 with build_config_pass=1 build_config_fail=0 after P2.2 (`f11e6f7`). The Red commit `cf11681` wrote the immutable check; the SHA is verified with `git cat-file -e`.

- [x] Task: P2.2 Green build config, Dockerfile, standalone output, and media packaging (f11e6f7)
  - Test-first note: keep the P2.1 check unchanged. Make it pass with the smallest config and image edits.
  - Verification: `bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh && git diff --check`
  - Green evidence (`f11e6f7`): `bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh` exits 0 with build_config_checks_total=1 build_config_pass=1 build_config_fail=0; `git diff --check` exits 0. `cloudbuild.yaml` adds `-f apps/reading-advantage/Dockerfile` and uses `.` as context instead of `./web`; `cloudbuild-review.yaml` has two docker steps with `DOCKER_BUILDKIT=1` on the build step only and tag `reading-advantage-review:$BUILD_ID` in `primary-advantage-repo`; the Dockerfile is the Storytime-shaped pnpm 11.8.0 / turbo prune / standalone runner with a full `public` copy and `PORT=8080`, no `npm ci`, `prisma/`, root build or baked secret; `next.config.ts` sets `output: "standalone"`. No Red check or fixture changed.
  - Fix `apps/reading-advantage/cloudbuild.yaml`, add `apps/reading-advantage/cloudbuild-review.yaml`, rewrite `apps/reading-advantage/Dockerfile` on the Storytime and Primary pattern, copy `apps/reading-advantage/public` into the runner, and set `output: "standalone"` in `next.config.ts`. Do not submit a build. This check proves text only. P2.3 and P2.4 are required Green evidence of a working image; a config check pass alone is not image proof.

- [x] Task: P2.3 Build the review image locally through heavy-run (f11e6f7)
  - Test-first note: no Red phase. The P2.1 check defines the expected image shape.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'DOCKER_BUILDKIT=1 docker build -f apps/reading-advantage/Dockerfile -t reading-standard-base-review:local .'` exits 0 and the log shows the tagged image.
  - Green evidence (`f11e6f7`): `HEAVY_PRIORITY=p1 HEAVY_MEMORY_MAX=off /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'DOCKER_BUILDKIT=1 docker build -f apps/reading-advantage/Dockerfile -t reading-standard-base-review:local .'` exits 0 with `Successfully tagged localhost/reading-standard-base-review:local` and image id `1ac5ec7975f3` (final remediation build). The transcript is at `measure/tracks/reading_standard_base_20261126/image-build.log`. No push, gcloud, or cloud tool ran.
  - Build only. Do not push the image and do not call a cloud tool. Save the log at `measure/tracks/reading_standard_base_20261126/image-build.log`.

- [x] Task: P2.4 Start the local image and check that container's HTTP response (f11e6f7)
  - Test-first note: no Red phase. The Red evidence is the missing runner before P2.2.
  - Verification: run this foreground heavy-run command and require exit 0 with a transcript that names the container id, its running state, and HTTP 200.
  - Green evidence (`f11e6f7`): the plan command via `HEAVY_PRIORITY=p1` exits 0 with `container=ce245d7df1ca94c5fbe1267817881c691b49c7c5e2c38c9bc26f0c29d18870da state=true http=200 marker=sign-in`. The free-port preflight, cleanup trap, loopback-only port 31877, `curl -L` redirect, and `Sign in` body marker all held. The transcript is at `measure/tracks/reading_standard_base_20261126/container-start.log`.
  - Command: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'set -e; ! ss -ltn | grep -q ":31877 "; cid=""; cleanup() { rc=$?; if [ -n "$cid" ]; then docker rm -f "$cid" >/dev/null || rc=1; fi; exit "$rc"; }; trap cleanup EXIT; cid=$(docker run -d -p 127.0.0.1:31877:8080 -e DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder reading-standard-base-review:local); test -n "$cid"; state=$(docker inspect -f "{{.State.Running}}" "$cid"); test "$state" = "true"; code=000; for i in $(seq 1 30); do code=$(curl -sL -o /dev/null -w "%{http_code}" http://127.0.0.1:31877/en/auth/signin || true); test "$code" = "200" && break; sleep 2; done; test "$code" = "200"; curl -sL http://127.0.0.1:31877/en/auth/signin | grep -qi "Sign in"; echo "container=$cid state=$state http=$code marker=sign-in"'`
  - Port 31877 is exclusive to this task. The preflight `ss -ltn` fails when the port is busy. `curl -L` follows the redirect and checks the final 200 page. The body must hold the sign-in form text `Sign in`, so a generic page cannot pass. The trap removes the container and fails when cleanup fails. No push, no cloud tool, and no traffic change.

- [x] Task: P2.5 Red tests for the lesson page defects (cf11681)
  - Test-first note: add tests for the five defects in spec FR-2 before the fixes. Confirm each test fails on an assertion.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="qa-lesson-page"'` exits non-zero before P2.6.
  - Cover empty question arrays, stored translation, the activitylog payload, all five locale catalogs, and the three graceful states. Confirm the summary names the new test files; a missing test file is a setup failure.
  - Probe step: start the built image on loopback port 31879 with the demo database, then POST each payload from `apps/reading-advantage/__tests__/qa-lesson-page/activitylog-payload.test.ts` to `/api/v1/users/<userId>/activitylog`. Record each status in `measure/tracks/reading_standard_base_20261126/activitylog-probe.md`. If every payload returns 200, restate that child defect as "reject `xpEarned`" only and update the child plan text before P2.11.
  - Red evidence (mid-red HEAD): `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="qa-lesson-page"'` exits 1 with Test Suites: 5 failed, 5 total and Tests: 14 failed, 8 passed, 22 total. Each file fails on an assertion: questions-empty 3 failed (500 vs 200), translate-stored 1 failed (404 vs 200 unavailable), activitylog-payload 1 failed (unknown target 200 vs 400), select-type-keys 6 failed (missing Article/Art/Novel Excerpt/Essay/Biography/Report/Fiction/Short Story/Non-Fiction keys), graceful-states 3 failed (placeholder, alt, audio label). `check-types` exits 0 and `eslint` on the five files exits 0, so the failures are assertions, not setup.

- [x] Task: P2.6 Green fixes for the lesson page defects (5400f37)
  - Test-first note: keep the P2.5 tests unchanged. Fix each diagnosed point with the smallest edit.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="qa-lesson-page"'` exits 0.
  - Green evidence (`5400f37`): the `HEAVY_PRIORITY=p1` qa-lesson-page command exits 0 with `Test Suites: 5 passed, 5 total` and `Tests: 22 passed, 22 total`. Transcript: `measure/tracks/reading_standard_base_20261126/qa-lesson-page.log`. Root causes: the question controllers called generators outside a catch and let a non-array query result reach `.length`, so generation failure became 500; `translate` returned 404 when no sentences existed; the activity log accepted unknown content namespaces; the five catalogs lacked nine `selectType.types` keys (cn also nested `selectType` under `components`); `LessonIntroduction` had no missing-image state and `ArticleContent` had no missing-audio label. No Red test or fixture changed.
  - Fix `question-controller.ts`, `translation-controller.ts`, the activitylog payload, `selectType.types.*` in all five catalogs, and the missing-content states. Record each root cause in the QA lesson page plan.
  - Green confirmation: the `HEAVY_PRIORITY=p1` qa-lesson-page command exits 0 with `Test Suites: 5 passed, 5 total` and `Tests: 22 passed, 22 total` after P2.6 (`5400f37`). The Red commit `cf11681` wrote the five immutable tests; the SHA is verified with `git cat-file -e`.

- [x] Task: P2.7 Red checks for every child acceptance criterion with one server lifecycle (e15ed67)
  - Test-first note: write `checks/seed-acceptance.sh` before the seed edit. It must fail on the current seed.
  - Verification: `bash measure/tracks/reading_standard_base_20261126/checks/seed-acceptance.sh` exits non-zero before P2.8.
  - The script starts the locally built image through one heavy-run job on exclusive port 31878 with `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/reading_advantage_demo_review`. Check the container id and running state, use a cleanup trap that checks its exit, wait for the server, then POST to `/api/auth/login` as `demo-student-b1` with password `demo123` and a cookie jar. Request `/api/v1/articles/<id>` and the mcq, sa, and laq endpoints with that jar. Label each check with its child AC. Assert two seed runs exit 0 with stable article, user, and question counts; passages of 150 to 300 readable words; summary, `image_description`, and Thai translations; 3 to 5 MCQ plus 2 SA plus 1 LA question per article; live detail and non-empty question responses; the `{ vocabulary, definition }` word shape; and all demo logins returning 200.
  - Red evidence (mid-red HEAD): `bash measure/tracks/reading_standard_base_20261126/checks/seed-acceptance.sh` exits 1 with seed_checks_total=7 seed_pass=0 seed_fail=7 articles_checked=0 passage_words_min=0 passage_words_max=0 translated_articles=0 mcq_articles_in_range=0 demo_logins_checked=8 demo_logins_ok=0 seed_run1_exit=1 seed_run2_exit=1. The failure is a data assertion (no insert(articles) in demo-seed.ts), not a setup error.
  - Green confirmation: the live check exits 0 with `seed_checks_total=5 seed_pass=5 seed_fail=0` after P2.8 (`eba1569`); the full transcript and count table are cited at P2.8 and in `seed-evidence.md`. The last commit to change `measure/tracks/reading_standard_base_20261126/checks/seed-acceptance.sh` is `e15ed67`, verified with `git cat-file -e`. The check and its fixtures are unchanged by Green.

- [x] Task: P2.8 Green seed fixes and isolated database run (eba1569)
  - Test-first note: keep the P2.7 checks unchanged. Fix the `xp_logs` insert and generate deterministic content.
  - Verification: `bash measure/tracks/reading_standard_base_20261126/checks/seed-acceptance.sh` exits 0 after two seed runs; record both transcripts and the count table at `measure/tracks/reading_standard_base_20261126/seed-evidence.md`.
  - Green evidence (`eba1569`): `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'bash measure/tracks/reading_standard_base_20261126/checks/seed-acceptance.sh'` exits 0 with `seed_checks_total=5 seed_pass=5 seed_fail=0`. The live run reports `seed_run1_exit=0 seed_run2_exit=0`, `seed_server_http=200 seed_server_marker=1`, `demo_logins_checked=8 demo_logins_ok=8`, `seed_jar_present=1`, `seed_detail_http=200 seed_mcq_http=200 seed_sa_http=200 seed_laq_http=200`, and every static and seeded-dataset assertion passes. Transcript: `measure/tracks/reading_standard_base_20261126/seed-acceptance.log`.
  - Implementation (`cc22564`, `eba1569`): `demo-seed.ts` and `seed.ts` hold the deterministic article content, the corrected `xp_logs` keys and stable repeat runs. `seedDemoCredentials` gives all eight demo users an Argon2id hash of `demo123` through `@reading-advantage/auth` `hashPassword`, and a review-image entrypoint rewrites only a localhost:5432 DATABASE_URL to podman's `host.containers.internal`. Counts and transcripts are in `seed-evidence.md`. The isolated DB was recreated here exactly as Red did: container `reading-review-pg` with `-p 5432:5432`, then migrate rc=0, `db:seed:small` rc=0 and two `db:seed:demo` runs rc=0 rc=0. Every container started here was removed afterward.
  - Create the isolated database if absent, apply migrations, then run `pnpm --filter reading-advantage db:seed:demo` twice with the demo URL. The seed owner is `apps/reading-advantage/scripts/seed/demo-seed.ts`; it has no `insert(articles)` call today and reads public articles that `seed.ts` inserts. Add the content step there: update all 25 seeded articles with readable English passages of 150 to 300 words, plus summaries, image descriptions, questions, and Thai translations. Fix the same `xp_logs` crash in `scripts/seed/seed.ts`. Keep word records in the `{ vocabulary, definition }` shape. Keep `audio_url` null and `timepoints` empty, as the child seed spec requires.

- [x] Task: P2.9 Map approved media into the player and the image element (74a6fe4)
  - Test-first note: write a Jest test that fails while the player still builds only GCS URLs. The test uses `jest.mock`.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="demo-media"'` exits 0 after the edit.
  - Green evidence (`74a6fe4`): the `HEAVY_PRIORITY=p1` demo-media command exits 0 with `Test Suites: 1 passed, 1 total` and `Tests: 5 passed, 5 total`. Transcript: `measure/tracks/reading_standard_base_20261126/demo-media.log`. `lib/demo-media.ts` maps `demo-lesson.mp3` to `/demo-lesson/demo-lesson.mp3` and keeps `getGcsTtsAudioUrl` for unlisted files; `resolveDemoCoverUrl` returns `/demo-lesson/cover.webp` for demo articles and the GCS image URL otherwise; the player and `LessonIntroduction` use the helpers with `image_description` as alt. No media bytes were created, generated or bought; P2.10 stays `[b]`.
  - Add a demo media manifest that maps the chosen timepoint file to `/demo-lesson/<file>`. Add the review-only adapter in `components/article-content.tsx`: use the manifest path when present, and keep `getGcsTtsAudioUrl` unchanged otherwise. Render the cover image in the lesson introduction with `image_description` as alt text. P2.2 already copies `public` into the runner. No paid generation.

- [b] Task: P2.10 Supply approved demo cover image and lesson audio deferred:pm
  - Test-first note: no Red phase. This is a paid or owner-gated media decision. No agent buys or generates paid media.
  - Verification: paste the paths of `apps/reading-advantage/public/demo-lesson/cover.webp` and one matching audio file, plus a browser transcript showing the image loaded and the audio played, into `measure/tracks/reading_standard_base_20261126/phase-p2-media.md`; then `grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p2-media.md`
  - Exact media ask: one `cover.webp` and one short lesson audio file whose name matches the demo timepoint entry. Use files already in the repository or free local generation; Daniel supplies or approves anything else. This gate covers only the media part of AC-1. The final review deploy stays in P4.8.

- [x] Task: P2.11 Record QA fixes and child browser evidence in the two child tracks (ed673db)
  - Test-first note: no Red phase. The checks in P2.5 and P2.7 are the persistence evidence.
  - Verification: `python3 measure/tracks/reading_standard_base_20261126/checks/child-closeout.py && test -f measure/tracks/reading_standard_base_20261126/child-browser-evidence.md`
  - Green evidence (`ed673db`): both commands exit 0. `child-closeout.py` resolves each child plan archive-first and reports child_closeout_failed=0 with FR-1 to FR-5 of the lesson child and FR-1, FR-2, FR-3 and FR-5 of the seed child marked `[x]` with SHAs `5400f37` and `cc22564`. A real headless Chromium run on the local review image against the seeded isolated DB returned HTTP 200 on `/en/student/read` and the article detail page with raw_keys=0 and endpoint console errors=0. `activitylog-probe.md` records the signed-in run: `/api/auth/login` returned 200 and the activitylog matrix returned 200, 200, 400, 400. The signed-in probe and browser flow both ran; only the approved media supply remains deferred:pm at P2.10. The child registries stay open until P4.8.
  - Mark the exact defect tasks `[x]` with the 7-character commit SHA. `child-closeout.py` resolves each child plan archive-first, then requires the task text for FR-1 to FR-5 of the lesson page plan and for FR-1, FR-2, FR-3, and FR-5 of the seed plan. It rejects an unrelated task that happens to be `[x]`. Record browser evidence for `/en/student/read` and the article detail page: no raw `selectType.types.*` keys and no console errors from the fixed endpoints. Leave each registry entry open until P4.8 passes.

- [b] Task: P2.12 Measure - User Manual Verification 'Phase P2: Build path, local image, and QA closeouts' (Protocol in workflow.md) deferred:pm
  - Test-first note: no Red phase. The owner checks the config, image, and QA evidence after the phase tasks.
  - PM: run the manual verification of Phase P2 (review image, lesson page, seed); reply Pass or comments
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/phase-p2-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p2-verification.md`
  - The media and final deploy checks stay deferred. Record the owner answer for the rest.

## Remediation round 1 (Red, gap-closing): review A F1-F10, review B F1

- Red evidence (mid-red HEAD): Jest `qa-lesson-page/(demo-wiring|question-unavailable|graceful-states|activitylog-target|seed-guard)` exits 1 with 5 failed suites, 16 failed and 8 passed of 24 tests. F2 fails 4 (seeded-UUID cover mapping, ArticleCard, Phase1Introduction, Phase5DeepReading GCS instead of `/demo-lesson/`). F3 fails 3 (SA/LA null-result crash, MCQ empty results). F4 fails 4 (audio control enabled, no blank-panel placeholder, `<img>` without description, `not available`/`audio unavailable` keys absent in en+th). F5 fails 1 (pattern-valid but unstored UUID returns 200, not 400). B-F1 fails 4 (no DATABASE_URL hostname guard, no ALLOW_DEMO_SEED_REMOTE, no error without URL, no Lorem/ilike/orderBy scope). `check-types` and `eslint` on the new files are clean, so the failures are assertions, not setup. F1+F6: `seed-acceptance.sh --self-test` exits 0 with 17 of 17; new dataset assertions fail on the repeated-content and changed-counts fixtures. F7: `build-config.sh --self-test` exits 0 (fixed bad fixture from 1682daf0b rejected, fixed good passes) and the real check exits 0. F8: `evidence-consistency.py --self-test` exits 0 with 3 of 3; the real check exits 1 on a missing article title and the stale `deferred:pm` plan claim. F9 is Green's. F10 is characterization: the demo-media test first appears with its implementation at `74a6fe4`, so no separate failing-first demo-media commit exists.
- Live proof is left to Green: the seeded content at HEAD cannot satisfy the new assertions (3 MCQ, not 5; one repeated sentence; generic Thai labels).

## Remediation round 2 (Red, gap-closing): review A F1-F8, review B F1

- Red evidence (mid-red HEAD): Jest `qa-lesson-page` exits 1 with 8 failed suites of 13 and 28 failed of 69 tests. F2 fails 13 (formatted article drops the demo marker, GCS cover for two current seeded UUIDs plus a new UUID, ArticleCard, Phase1Introduction, absolute-URL mangling, fallback audio). F3 fails 1 (MCQuestionCard empty results stay actionable; SA/LA guard holds). F4 fails 4 (blank panel on the real 200 empty translation, missing-image placeholder label, all-five-catalog keys and genre/Poetry/Technology placement; audio-button disable and en/th keys already hold). F5 fails 8 (per-type and targetId-only unknown UUIDs return 200; live probe fixture now uses a seeded UUID). F1 fails 2 (Art generic Thai topic, 4-vs-14 Thai sentence alignment) plus dataset negatives. B-F1 fails at import (missing demo-seed-guard module). F1+F6: `seed-acceptance.sh --self-test` exits 0 with 27 of 27, including Thai alignment, generic-summary, genre-title, exact-5/single-option MCQ, changed/empty/missing/non-integer counts, validated counts, post-run dataset, and setup-failure contract checks. F7: `build-config.sh --self-test` exits 0 with 4 of 4 and the real check uses the parsed args on actual files with the wrong-context fixture rejected. F8: `evidence-consistency.py --self-test` exits 0 with 4 of 4; the real check exits 1 on the log-vs-record contradiction and the image-id mismatch. F9 is Green's. F10 stays characterization per round 1.
- Breakage proof: the 4909bf7a2 scripts pass the new negatives (old dataset_eval reports 0 fails on misaligned, generic-summary, sports-duplicate, remapped-genre and same-across-genres fixtures; old counts_compare accepts empty counts; old build-config exits 0 on the wrong-context fixture; old evidence check exits 0 on the current files); the new checks reject them.
- Live proof is left to Green: no isolated database exists in this worktree and the current seed cannot satisfy the new content assertions.

## Phase P3: Server-owned XP

Red/Green grouping: Red inventories the trust surface from `surface.tsv` and writes one authority test per family. Green derives XP on the server. An independent reviewer checks the diff.

- [ ] Task: P3.1 Derive the XP endpoint set from the surface list and map each to a test
  - Test-first note: write `checks/xp-coverage.py` first. It must fail while `xp-surface.md` is absent or a mapped test is missing.
  - Verification: `python3 measure/tracks/reading_standard_base_20261126/checks/xp-coverage.py`
  - Retained means `keep` or `replace:N`; `remove` is excluded. The check reads `surface.tsv` and derives the expected set from retained rows whose controller is one of the nine game controllers, `flashcard-controller.ts`, `question-controller.ts`, `stories-question-controller.ts`, or `user-controller.ts`. It rejects duplicate paths, a missing endpoint, an extra endpoint, and a row without a named behavioral test in the `xp-authority` test files. Write `xp-surface.md` with path, controller, browser field, test file, and test name for each endpoint.

- [ ] Task: P3.2 Red authority tests per controller family
  - Test-first note: write the tests first, then run them. Each test must fail on an assertion with the current handler before P3.3.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="xp-authority"'` exits non-zero before P3.3.
  - Use `gameCompletionInputSchema` and `calculateGameXP` for the game family. Cover all required fields and units. For each family, write four cases with exact expected status and XP: normal award, invalid evidence, duplicate, and rate-limited. Also cover an unknown activity log target. Use `jest.mock` for the DB layer and for `consumeRateLimit`.

- [ ] Task: P3.3 Green server-owned XP and client contract update
  - Test-first note: keep the P3.2 tests unchanged. Make them pass with the smallest server-side change.
  - Verification: the `xp-authority` test command exits 0; then `python3 measure/tracks/reading_standard_base_20261126/checks/xp-coverage.py`; then `bash measure/tracks/reading_standard_base_20261126/checks/xp-client-contract.sh`
  - `xp-client-contract.sh` scans every controller for destructured `xp`, `totalScore`, and `correctAnswers` fields. It requires each remaining field to be listed as accepted raw evidence in `xp-surface.md`. The authority tests send `xp: 9999` to both `rpg-battle-controller.ts` and `dragon-rider-controller.ts`, which destructure `const { xp } = body` today, and assert HTTP 400 with 0 XP.
  - When the diff changes `packages/domain/**` or `packages/game-contracts/**`, also run the `games-test` gate from Gate commands and save `gates/games-test.log`. The package filter is `vocabulary-games`.
  - Apply the four contracts in spec FR-3. Validate with `gameCompletionInputSchema`. Call `calculateGameXP` for game evidence and `xpForActivityType` for the other families. Reject a client XP amount with HTTP 400. Verify the activity log target. Use `createPostgresRateLimitStore` and `consumeRateLimit` with 5 credits in 15 minutes; return HTTP 429 with `Retry-After` on breach. Update the in-repo clients of the nine games so a legitimate game still works.

- [ ] Task: P3.4 Independent security and correctness review of P3
  - Test-first note: no Red phase. Review the P3 diff after the authority tests pass.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/security-review.md && grep -qx 'High: 0' measure/tracks/reading_standard_base_20261126/security-review.md && grep -qx 'Critical: 0' measure/tracks/reading_standard_base_20261126/security-review.md`
  - One reviewer checks the XP trust boundary. A second reviewer checks callers, contract shape, and test meaning against the four families. Record findings with severity and the fix for each. Stop if High or Critical remains.

- [ ] Task: P3.5 Measure - User Manual Verification 'Phase P3: Server-owned XP' (Protocol in workflow.md)
  - Test-first note: no Red phase. The owner checks the authority evidence after the review.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/phase-p3-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p3-verification.md`
  - Show the four families, the client updates, and the review report. Record the owner answer.

## Phase P4: Proxy, final gates, and the final review deploy

Red/Green grouping: Red writes the proxy behavior test through a stable entry point. Green renames the file and uses the auth adapter. Then run four gates in sequence and write the acceptance record. The deploy gate sits after all code is final.

- [ ] Task: P4.1 Red proxy behavior test through a stable entry point
  - Test-first note: write `apps/reading-advantage/__tests__/proxy/proxy-entry.ts` and the test before the rename. The helper loads `../../proxy` and falls back to `../../middleware`, so Red fails on the session assertion, not on an import error.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="proxy-session"'` exits non-zero before P4.2.
  - Mock `@reading-advantage/auth` with `jest.mock`; do not use `vi.hoisted`. Cover no cookie, expired session, lookup failure, role `USER`, missing level or XP, each role redirect, locale preserved in redirects, and public routes. Assert that `getSession(db, token)` is used and that no request fetches `/api/auth/session`.

- [ ] Task: P4.2 Green proxy with a direct session check
  - Test-first note: keep the P4.1 test and helper unchanged. Rename the file and make the test pass.
  - Verification: the `proxy-session` test command exits 0. Then `test -f apps/reading-advantage/proxy.ts && test ! -e apps/reading-advantage/middleware.ts && ! grep -q 'export const runtime' apps/reading-advantage/proxy.ts`
  - Call `getSession(db, token)` from `@reading-advantage/auth`. Keep next-intl routing, the public page list, and the `/session`, `/csrf`, and `/signout` redirects. Preserve the session failure behavior covered in P4.1.

- [ ] Task: P4.3 Run the final `test` gate and compare subsets
  - Test-first note: no Red phase. The Red evidence is `gates/baseline-test.txt`.
  - Verification: the `test` gate finishes; then `python3 measure/tracks/reading_standard_base_20261126/checks/gate-failure-names.py measure/tracks/reading_standard_base_20261126/gates/test.log > measure/tracks/reading_standard_base_20261126/gates/test.txt && python3 measure/tracks/reading_standard_base_20261126/checks/subset.py measure/tracks/reading_standard_base_20261126/gates/test.txt measure/tracks/reading_standard_base_20261126/gates/baseline-test.txt --exit "$(cat measure/tracks/reading_standard_base_20261126/gates/test.exit)"`
  - If the baseline did not finish, capture a fresh finished baseline first and compare against it. A new failure name blocks the phase.
  - A final comparison without `--exit <code>` is invalid. Pass the exit recorded in `gates/<gate>.exit` for that gate.

- [ ] Task: P4.4 Run the final `check-types` gate and compare subsets
  - Test-first note: no Red phase. The Red evidence is `gates/baseline-check-types.txt`.
  - Verification: the `check-types` gate finishes; then `python3 measure/tracks/reading_standard_base_20261126/checks/gate-failure-names.py measure/tracks/reading_standard_base_20261126/gates/check-types.log > measure/tracks/reading_standard_base_20261126/gates/check-types.txt && python3 measure/tracks/reading_standard_base_20261126/checks/subset.py measure/tracks/reading_standard_base_20261126/gates/check-types.txt measure/tracks/reading_standard_base_20261126/gates/baseline-check-types.txt --exit "$(cat measure/tracks/reading_standard_base_20261126/gates/check-types.exit)"`

- [ ] Task: P4.5 Run the final `lint` gate and compare subsets
  - Test-first note: no Red phase. The Red evidence is `gates/baseline-lint.txt`.
  - Verification: the `lint` gate finishes; then `python3 measure/tracks/reading_standard_base_20261126/checks/gate-failure-names.py measure/tracks/reading_standard_base_20261126/gates/lint.log > measure/tracks/reading_standard_base_20261126/gates/lint.txt && python3 measure/tracks/reading_standard_base_20261126/checks/subset.py measure/tracks/reading_standard_base_20261126/gates/lint.txt measure/tracks/reading_standard_base_20261126/gates/baseline-lint.txt --exit "$(cat measure/tracks/reading_standard_base_20261126/gates/lint.exit)"`

- [ ] Task: P4.6 Run the final `build` gate with `HEAVY_MEMORY_MAX=8G` and compare subsets
  - Test-first note: no Red phase. The Red evidence is `gates/baseline-build.txt`.
  - Verification: the `build` gate finishes; then `python3 measure/tracks/reading_standard_base_20261126/checks/gate-failure-names.py measure/tracks/reading_standard_base_20261126/gates/build.log > measure/tracks/reading_standard_base_20261126/gates/build.txt && python3 measure/tracks/reading_standard_base_20261126/checks/subset.py measure/tracks/reading_standard_base_20261126/gates/build.txt measure/tracks/reading_standard_base_20261126/gates/baseline-build.txt --exit "$(cat measure/tracks/reading_standard_base_20261126/gates/build.exit)"`

- [ ] Task: P4.7 Write the final acceptance record
  - Test-first note: no Red phase. The record gathers the evidence for the five plan criteria.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/acceptance.md && test "$(grep -c '^## AC' measure/tracks/reading_standard_base_20261126/acceptance.md)" -eq 5`
  - For AC-1, link to `checks/seed-acceptance.sh`, `child-browser-evidence.md`, and P2.10. For AC-2, link to the four authority families. For AC-3, link to `gates/`. For AC-4, link to `surface.tsv`. For AC-5, link to P4.8. State that the record is not complete until P4.8 passes.

- [b] Task: P4.8 Deploy the FINAL revision to the review service and close the QA tracks deferred:pm
  - Test-first note: no Red phase. This is a human gate. The PM runs the deploy after P3 and P4 code is final; no agent calls `gcloud`.
  - Verification: paste the deployed commit SHA, the review URL, the curl transcript, the browser transcript for image, audio, translation, and questions, and the production traffic check into `measure/tracks/reading_standard_base_20261126/phase-p4-review.md`. Then `python3 measure/tracks/reading_standard_base_20261126/checks/child-closeout.py && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p4-review.md`
  - `child-closeout.py` uses archive-first path resolution for both child plans. The child registry entries stay open here until that check passes.
  - The deployed revision must include the final `proxy.ts`, the server-owned XP fixes, the seed fixes, and the media adapter. The team confirms that no production service revision or traffic changed. Only then mark the two QA tracks `[x]` in `measure/tracks.md`.

- [ ] Task: P4.9 Measure - User Manual Verification 'Phase P4: Proxy, final gates, and the final review deploy' (Protocol in workflow.md)
  - Test-first note: no Red phase. The owner checks the gates and the acceptance record.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/phase-p4-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p4-verification.md`
  - Record the owner answer. Closeout waits for P2.10, P4.8, and this answer.
