# Implementation Plan: Reading Standard Base

Track ID: `reading_standard_base_20261126`. Spec: `spec.md`. Type: feature (classic). Phase: 1.

All commands run from the worktree root `/home/daniebo/Desktop/rama-worktrees/reading-standard-base`. All file paths are relative to that root. Heavy commands run in the foreground, one at a time. Never run two heavy commands in parallel. No command in this plan calls `gcloud`, pushes, merges, deploys, or changes production traffic.

## Gate commands

- `test`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand'`
- `check-types`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter reading-advantage check-types'`
- `lint`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage lint'`
- `build`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage build'`

A gate that reports known failures still "finishes" when it returns without a hang or an out-of-memory error. Record every named failure in `baseline.md` and in the final gate log.

## Phase P1: Surface list, decisions, and check baseline

Red/Green grouping: Red creates the missing-document checks and the failing baseline. Green writes the documents and makes the two heavy gates finish.

- [ ] Task: P1.1 Record decisions D1 to D16
  - Test-first note: assert that `decisions.md` is absent; the assert fails before the file exists.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/decisions.md && test "$(grep -c '^## D' measure/tracks/reading_standard_base_20261126/decisions.md)" -eq 16 && grep -q 'open: the Mastery Advantage session decides' measure/tracks/reading_standard_base_20261126/decisions.md && grep -q 'reserved school row' measure/tracks/reading_standard_base_20261126/decisions.md`
  - Write the answer for each decision on one line under its `## D<n>` heading. D3 and D9 use the exact text in FR-7.

- [ ] Task: P1.2 Build the surface list and its check
  - Test-first note: write `checks/surface-check.py` first. Run it against the missing list; it must fail.
  - Verification: `python3 measure/tracks/reading_standard_base_20261126/checks/surface-check.py`
  - The check compares every `page.tsx` and `route.ts` under `apps/reading-advantage/app` and every `*-controller.ts` under `apps/reading-advantage/server/controllers` with the first column of `surface.tsv`. It also rejects a row whose decision is not `keep`, `remove`, or `replace:<2..8>`. Write `surface.tsv` with three tab-separated columns: path, decision, and reason. Give Phase 2 the nine game controllers and the old game host. Give Phase 8 the report views and admin generators. Give Phase 3 no row unless cutover removes it.

- [ ] Task: P1.3 Make `check-types` finish and record the baseline
  - Test-first note: run the gate before any change. Record the out-of-memory line as the Red evidence.
  - Verification: the `check-types` gate command in Gate commands returns without an OOM error; then `test -s measure/tracks/reading_standard_base_20261126/baseline.md && grep -q 'check-types' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Use `NODE_OPTIONS=--max-old-space-size=4096` in the gate command. List every remaining type error by file, line, and message in `baseline.md`. Do not hide an error with `ignoreBuildErrors`.

- [ ] Task: P1.4 Make `test` finish and record named failures
  - Test-first note: run the gate before any change. Record the hang, the last suite reached, and the elapsed time as Red evidence.
  - Verification: the `test` gate command in Gate commands returns; then `grep -q 'FAIL' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Set `maxWorkers: 1` in `jest.config.ts` and pass `--runInBand`. List each failing suite by name in `baseline.md`. Do not mark a hanging suite as passing.

- [ ] Task: P1.5 Measure - User Manual Verification 'Phase P1: Surface list, decisions, and check baseline' (Protocol in workflow.md)
  - Test-first note: no Red phase. The owner checks the documents after the phase tasks.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/phase-p1-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p1-verification.md`
  - Ask the owner to review `decisions.md`, `surface.tsv`, and `baseline.md`. Record the answer and any comment.

## Phase P2: Build path, review config, and QA closeouts

Red/Green grouping: Red writes the config check and the QA defect tests. Green fixes the config, the lesson page, and the seed. The deploy stays at a human gate.

- [ ] Task: P2.1 Red check for the build path and review config
  - Test-first note: write `checks/build-config.sh` before editing any config. Run it; it must fail on the `./web` context and on the missing review config.
  - Verification: `bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh` exits 1 before P2.2 and 0 after P2.2.
  - The check asserts that `apps/reading-advantage/cloudbuild.yaml` uses `-f apps/reading-advantage/Dockerfile` and `.` as the context. It asserts that `cloudbuild-review.yaml` has one build step and one push step. It fails if the review config holds `gcloud`, `run deploy`, a secret, or an env flag.

- [ ] Task: P2.2 Green build path and review config
  - Test-first note: the Red check from P2.1 stays unchanged. Make it pass with the smallest config edit.
  - Verification: `bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh && git diff --check`
  - Change only `apps/reading-advantage/cloudbuild.yaml` and add `apps/reading-advantage/cloudbuild-review.yaml`. Copy the image pattern and the `DOCKER_BUILDKIT=1` flag from `apps/storytime/cloudbuild-review.yaml`. Do not run a build submit.

- [ ] Task: P2.3 Red tests for the lesson page defects
  - Test-first note: add tests for the five defects in spec FR-2 before the fixes. Confirm each test fails.
  - Verification: the targeted test command below exits non-zero before P2.4. `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPattern="qa-lesson-page"'`
  - Cover empty question arrays, stored translation, the activitylog payload, all five locale catalogs, and the three graceful states.

- [ ] Task: P2.4 Green fixes for the lesson page defects
  - Test-first note: keep the P2.3 tests unchanged. Fix each diagnosed point with the smallest edit.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPattern="qa-lesson-page"'` exits 0.
  - Fix `question-controller.ts`, `translation-controller.ts`, the activitylog payload, `selectType.types.*` in all five catalogs, and the missing-content states. Record each root cause in the QA lesson page plan.

- [ ] Task: P2.5 Red checks for the demo seed
  - Test-first note: add checks for seed completion and idempotency before the seed edit. Record the baseline counts: 25 articles and zero question rows.
  - Verification: the targeted test command below exits non-zero before P2.6. `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPattern="qa-lesson-seed"'`

- [ ] Task: P2.6 Green fixes for the demo seed
  - Test-first note: keep the P2.5 checks unchanged. Fix the `xp_logs` insert and generate deterministic content.
  - Verification: the targeted test command below exits 0. Then run the seed twice with `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/reading_advantage` and record both transcripts. `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPattern="qa-lesson-seed"'`
  - Fix `scripts/seed/demo-seed.ts` and the same crash in `scripts/seed/seed.ts`. Keep word records in the `{ vocabulary, definition }` shape. Keep every demo login working.

- [ ] Task: P2.7 Record the QA fixes in the two child tracks
  - Test-first note: no Red phase. The checks in P2.3 and P2.5 are the evidence.
  - Verification: `test "$(grep -c '^- \[x\]' measure/tracks/reading_qa_lesson_page_20260918/plan.md)" -ge 6 && test "$(grep -c '^- \[x\]' measure/tracks/reading_qa_lesson_seed_20260918/plan.md)" -ge 5`
  - Mark the code and data tasks `[x]` with the 7-character commit SHA. Leave the browser check to P2.8.

- [b] Task: P2.8 Deploy the review image, run the lesson page browser check, and close both QA tracks deferred:pm
  - Test-first note: no Red phase. This is a human gate. The PM runs the deploy and the team checks the URL.
  - Verification: paste the review URL, the curl transcript, and the browser transcript into `phase-p2-review.md`. Then `grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p2-review.md`
  - Only after the pass, mark the two QA tracks `[x]` in `measure/tracks.md`. Do not move traffic from the old production service.

- [ ] Task: P2.9 Measure - User Manual Verification 'Phase P2: Build path, review config, and QA closeouts' (Protocol in workflow.md)
  - Test-first note: no Red phase. The owner checks the config and the QA evidence after the phase tasks.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/phase-p2-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p2-verification.md`
  - The review URL check stays deferred to P2.8. Record the owner answer for the rest.

## Phase P3: Server-owned XP

Red/Green grouping: Red inventories the trust surface and writes one authority test per controller family. Green derives XP on the server. An independent reviewer checks the diff.

- [ ] Task: P3.1 Inventory every XP trust surface
  - Test-first note: assert that `xp-surface.md` is absent; the assert fails before the file exists.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/xp-surface.md && test "$(grep -c '^- ' measure/tracks/reading_standard_base_20261126/xp-surface.md)" -ge 13`
  - List each endpoint with its controller, its HTTP route, and the browser field it trusts. Cover all nine game controllers, flashcard savers, question and story LAQ rating, and the activity log target path from deferred items plan items 1 and 2.

- [ ] Task: P3.2 Red authority tests per controller family
  - Test-first note: write the tests first, then run them. Each test must fail with the current handler before P3.3.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPattern="xp-authority"'` exits non-zero before P3.3.
  - Write four families: game controllers, flashcard savers, question and story rating, and activity log. Send a forged `xp`, `totalScore`, `correctAnswers`, `rating`, or unknown `targetId`. Assert the server value and the rejection.

- [ ] Task: P3.3 Green server-owned XP
  - Test-first note: keep the P3.2 tests unchanged. Make them pass with the smallest server-side change.
  - Verification: the `xp-authority` test command exits 0. Then `! grep -rn 'req\.body\.xp\|body\.xp' apps/reading-advantage/server/controllers/`
  - Call `calculateGameXP` from `packages/domain/src/games/xp.ts` for game evidence. Call `xpForActivityType` for activity XP. Validate raw game answers and timings on the server. Reject an unknown activity log target. Apply the per-user and per-activity-type rate limit. Keep a legitimate game client working.

- [ ] Task: P3.4 Independent security and correctness review of P3
  - Test-first note: no Red phase. Review the P3 diff after the authority tests pass.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/security-review.md && grep -q 'High: 0' measure/tracks/reading_standard_base_20261126/security-review.md && grep -q 'Critical: 0' measure/tracks/reading_standard_base_20261126/security-review.md`
  - One reviewer checks the XP trust boundary. A second reviewer checks callers, contract shape, and test meaning. Record findings with severity and the fix for each. Stop if High or Critical remains.

- [ ] Task: P3.5 Measure - User Manual Verification 'Phase P3: Server-owned XP' (Protocol in workflow.md)
  - Test-first note: no Red phase. The owner checks the authority evidence after the review.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/phase-p3-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p3-verification.md`
  - Show the four families and the review report. Record the owner answer.

## Phase P4: Proxy and final gates

Red/Green grouping: Red writes the proxy session test. Green renames the file and uses the auth adapter. Then run four gates in sequence and write the acceptance record.

- [ ] Task: P4.1 Red proxy session test
  - Test-first note: write the test before the rename. It must fail while `middleware.ts` still self-fetches the session.
  - Verification: the targeted test command below exits non-zero before P4.2. `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPattern="proxy-session"'`
  - Use the Vitest hoisted-mock pattern from `measure/lessons-learned.md` (2026-05-26). Assert one direct session check and no fetch to `/api/auth/session`.

- [ ] Task: P4.2 Green proxy with a direct session check
  - Test-first note: keep the P4.1 test unchanged. Rename the file and make the test pass.
  - Verification: the `proxy-session` test command exits 0. Then `test -f apps/reading-advantage/proxy.ts && test ! -e apps/reading-advantage/middleware.ts && ! grep -q 'export const runtime' apps/reading-advantage/proxy.ts`
  - Import the session check from `@reading-advantage/auth`. Keep next-intl routing and the public page list. Do not add a `runtime` export.

- [ ] Task: P4.3 Run the `test` gate and compare names with the baseline
  - Test-first note: no Red phase. The Red evidence is in `baseline.md`.
  - Verification: the `test` gate returns; then `diff -u measure/tracks/reading_standard_base_20261126/baseline.md measure/tracks/reading_standard_base_20261126/gates/test.txt` shows no new failure name.
  - Save the gate output under `gates/test.txt`. A known failure stays named. A new name blocks the phase.

- [ ] Task: P4.4 Run the `check-types` gate and compare names with the baseline
  - Test-first note: no Red phase. The Red evidence is in `baseline.md`.
  - Verification: the `check-types` gate returns; then `diff -u measure/tracks/reading_standard_base_20261126/baseline.md measure/tracks/reading_standard_base_20261126/gates/check-types.txt` shows no new failure name.
  - Save the gate output under `gates/check-types.txt`.

- [ ] Task: P4.5 Run the `lint` gate
  - Test-first note: no Red phase. Run the gate once the code changes are complete.
  - Verification: the `lint` gate returns; save the output under `gates/lint.txt`; list every warning and error name in that file.

- [ ] Task: P4.6 Run the `build` gate
  - Test-first note: no Red phase. Run the gate after the other three gates.
  - Verification: the `build` gate returns; save the output under `gates/build.txt`; list every named warning in that file.

- [ ] Task: P4.7 Write the final acceptance record
  - Test-first note: no Red phase. The record gathers the evidence for the five plan criteria.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/acceptance.md && test "$(grep -c '^## AC' measure/tracks/reading_standard_base_20261126/acceptance.md)" -eq 5`
  - For AC-1 and AC-5, link to P2.8 and state that the deploy stays with the PM. For AC-2, link to the four authority test families. For AC-3, link to `gates/`. For AC-4, link to `surface.tsv`.

- [ ] Task: P4.8 Measure - User Manual Verification 'Phase P4: Proxy and final gates' (Protocol in workflow.md)
  - Test-first note: no Red phase. The owner checks the gates and the acceptance record.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/phase-p4-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p4-verification.md`
  - Record the owner answer. Closeout waits for P2.8 and for this answer.
