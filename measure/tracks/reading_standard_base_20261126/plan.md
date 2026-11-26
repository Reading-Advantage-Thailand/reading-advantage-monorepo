# Implementation Plan: Reading Standard Base

Track ID: `reading_standard_base_20261126`. Spec: `spec.md`. Type: feature (classic). Phase: 1.

All commands run from the worktree root `/home/daniebo/Desktop/rama-worktrees/reading-standard-base`. All file paths are relative to that root. Heavy commands run in the foreground, one at a time. Never run two heavy commands in parallel. No command in this plan calls `gcloud`, pushes, merges, deploys, or changes production traffic. The app uses Jest 30.4.2, so every targeted test command uses `--testPathPatterns` (plural) and every mock uses `jest.mock`.

## Gate commands

- `test`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand'`
- `check-types`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter reading-advantage check-types'`
- `lint`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage lint'`
- `build`: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm --filter reading-advantage build'`
- Targeted tests replace the last argument with `--testPathPatterns="<pattern>"`.

A gate "finishes" when the wrapper emits `job ended exit <code>`, the code is not an infrastructure code, and the log has no OOM-kill or hang-kill line. Infrastructure codes are 2, 64, 65, 70, 75, 76, 77, 78, 124, and 201. Save the output as `gates/<gate>.log` and the exit code as `gates/<gate>.exit`. Extract comparable failure names with `python3 checks/gate-failure-names.py gates/<gate>.log > gates/<gate>.txt`. A clean name file is valid.

## Phase P1: Surface list, decisions, and four gate baselines

Red/Green grouping: Red creates the missing-document checks. Green writes the documents and captures all four initial gate results.

- [ ] Task: P1.1 Record decisions D1 to D16
  - Test-first note: write `checks/decisions-check.py` first. It must fail while `decisions.md` is absent, then fail until all 16 answers are present.
  - Verification: `python3 measure/tracks/reading_standard_base_20261126/checks/decisions-check.py`
  - The check reads `decisions.md`, asserts one `## D<n>` section for each id from D1 to D16, asserts a non-empty answer under each heading, and asserts the exact D3 and D9 text from FR-7.

- [ ] Task: P1.2 Build the surface list and its check
  - Test-first note: write `checks/surface-check.py` first. Run it against the missing list; it must fail.
  - Verification: `python3 measure/tracks/reading_standard_base_20261126/checks/surface-check.py`
  - Write `surface.tsv` with three tab-separated columns: path, decision, and reason. Use `keep`, `remove`, or `replace:N` with N from 2 to 8. The check compares every `page.tsx` and `route.ts` under `apps/reading-advantage/app` and every `*-controller.ts` under `apps/reading-advantage/server/controllers` with the first column. It fails on a missing path, a duplicate path, an extra row, or an unknown decision. Give Phase 2 the nine game controllers and the old game host. Give Phase 8 the report views and the admin generators.

- [ ] Task: P1.3 Define gate completion and failure-name extraction
  - Test-first note: write the two check scripts before collecting a baseline. Assert that `gate-status.py` rejects exit codes 124 and 201.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/gates/README.md && python3 measure/tracks/reading_standard_base_20261126/checks/gate-status.py --self-test`
  - `gates/README.md` states the exit-code rules and the per-gate summary markers from the Gate commands section. `gate-failure-names.py` drops timings and counts, then emits a sorted unique name per Jest suite, `tsc` diagnostic, ESLint file, or Next build error.

- [ ] Task: P1.4 Capture the initial `test` gate
  - Test-first note: run the gate before any code change. Keep the raw log, even when the wrapper reports a tool failure.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/gates/baseline-test.txt && grep -q 'test:' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Save `gates/test.log` and `gates/test.exit`. Run `python3 checks/gate-status.py gates/test.log gates/test.exit` and record `FINISHED` or `TOOL-FAILURE` with the reason. Extract `gates/baseline-test.txt`. List every failure name in `baseline.md`.

- [ ] Task: P1.5 Capture the initial `check-types` gate
  - Test-first note: run the gate before any code change. Record an OOM line as a tool failure, not as a clean gate.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/gates/baseline-check-types.txt && grep -q 'check-types:' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Use the same capture, status, and extraction steps. Do not hide an error with `ignoreBuildErrors`.

- [ ] Task: P1.6 Capture the initial `lint` gate
  - Test-first note: run the gate before any code change. A clean ESLint exit is a valid baseline.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/gates/baseline-lint.txt && grep -q 'lint:' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Use the same capture, status, and extraction steps.

- [ ] Task: P1.7 Capture the initial `build` gate
  - Test-first note: run the gate before any code change. A deny-list exit 65 is a tool failure and stays in `baseline.md`.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/gates/baseline-build.txt && grep -q 'build:' measure/tracks/reading_standard_base_20261126/baseline.md`
  - Use the same capture, status, and extraction steps. Record the `ignoreBuildErrors: true` setting beside the baseline.

- [ ] Task: P1.8 Measure - User Manual Verification 'Phase P1: Surface list, decisions, and four gate baselines' (Protocol in workflow.md)
  - Test-first note: no Red phase. The owner checks the documents after the phase tasks.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/phase-p1-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p1-verification.md`
  - Ask the owner to review `decisions.md`, `surface.tsv`, and `baseline.md`. Record the answer and any comment.

## Phase P2: Build path, local image, and QA closeouts

Red/Green grouping: Red writes the config check and the QA checks. Green fixes the config, the image, the lesson page, and the seed. The media ask and the final review deploy stay at human gates.

- [ ] Task: P2.1 Red check for the build path, Dockerfile, and review config
  - Test-first note: write `checks/build-config.sh` before editing any config. Run it; it must fail on the `./web` context, the `npm ci` Dockerfile, and the missing review config.
  - Verification: `bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh` exits 1 before P2.2 and 0 after P2.2.
  - The check asserts that `cloudbuild.yaml` uses `-f apps/reading-advantage/Dockerfile` and `.` as the context. It allows `DOCKER_BUILDKIT=1` only as a build-time flag. It rejects `gcloud`, `run deploy`, service runtime environment, and secrets in `cloudbuild-review.yaml`. It asserts the review tag differs from `web/reading-advantage-web`. It asserts the Dockerfile uses pnpm and the standalone runner, and rejects `npm ci`, a `prisma/` copy, and the root build.

- [ ] Task: P2.2 Green build config, Dockerfile, and standalone output
  - Test-first note: keep the P2.1 check unchanged. Make it pass with the smallest config and image edits.
  - Verification: `bash measure/tracks/reading_standard_base_20261126/checks/build-config.sh && git diff --check`
  - Fix `apps/reading-advantage/cloudbuild.yaml`, add `apps/reading-advantage/cloudbuild-review.yaml`, rewrite `apps/reading-advantage/Dockerfile` on the Storytime and Primary pattern, and set `output: "standalone"` in `next.config.ts`. Do not submit a build.

- [ ] Task: P2.3 Build the review image locally through heavy-run
  - Test-first note: no Red phase. The P2.1 check defines the expected image shape.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'DOCKER_BUILDKIT=1 docker build -f apps/reading-advantage/Dockerfile -t reading-standard-base-review:local .'` exits 0 and the log shows the tagged image.
  - Build only. Do not push the image and do not call a cloud tool. Record the build log under `measure/tracks/reading_standard_base_20261126/image-build.log`.

- [ ] Task: P2.4 Start the local image and check an HTTP response
  - Test-first note: no Red phase. The Red evidence is the missing runner before P2.2.
  - Verification: run one foreground heavy-run command that starts `reading-standard-base-review:local` on port 3101, polls `http://127.0.0.1:3101/en/auth/signin` up to 30 times, accepts HTTP 200 or 307, removes the container, and exits with the check result.
  - Use this command: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cid=$(docker run -d -p 3101:8080 -e DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder reading-standard-base-review:local); code=000; for i in $(seq 1 30); do code=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3101/en/auth/signin || true); case "$code" in 200|307) break;; esac; sleep 2; done; docker rm -f "$cid" >/dev/null; case "$code" in 200|307) exit 0;; *) exit 1;; esac'`
  - Record the transcript. No push, no cloud tool, and no traffic change.

- [ ] Task: P2.5 Red tests for the lesson page defects
  - Test-first note: add tests for the five defects in spec FR-2 before the fixes. Confirm each test fails on an assertion.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="qa-lesson-page"'` exits non-zero before P2.6.
  - Cover empty question arrays, stored translation, the activitylog payload, all five locale catalogs, and the three graceful states. Confirm the summary names the new test files; a missing test file is a setup failure.

- [ ] Task: P2.6 Green fixes for the lesson page defects
  - Test-first note: keep the P2.5 tests unchanged. Fix each diagnosed point with the smallest edit.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="qa-lesson-page"'` exits 0.
  - Fix `question-controller.ts`, `translation-controller.ts`, the activitylog payload, `selectType.types.*` in all five catalogs, and the missing-content states. Record each root cause in the QA lesson page plan.

- [ ] Task: P2.7 Red checks for every child acceptance criterion
  - Test-first note: write `checks/seed-acceptance.sh` before the seed edit. It must fail on the current seed.
  - Verification: `bash measure/tracks/reading_standard_base_20261126/checks/seed-acceptance.sh` exits non-zero before P2.8.
  - The script uses `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/reading_advantage_demo_review`. It checks exit 0 of two seed runs, stable article and question counts, a passage and summary on every article, non-empty `image_description`, non-empty Thai `translated_passage` and `translated_summary`, 3 to 5 MCQ plus 2 SA plus 1 LA question per article, non-empty question endpoints, and HTTP 200 for each demo login. It labels each check with the child AC it proves.

- [ ] Task: P2.8 Green seed fixes and isolated database run
  - Test-first note: keep the P2.7 checks unchanged. Fix the `xp_logs` insert and generate deterministic content.
  - Verification: `bash measure/tracks/reading_standard_base_20261126/checks/seed-acceptance.sh` exits 0 after two seed runs; record both transcripts and the count table.
  - Create the isolated database if absent, apply migrations, then run `pnpm --filter reading-advantage db:seed:demo` twice with the demo URL. Fix `scripts/seed/demo-seed.ts` and the same crash in `scripts/seed/seed.ts`. Keep word records in the `{ vocabulary, definition }` shape. Keep `audio_url` null and `timepoints` empty, as the child seed spec requires.

- [b] Task: P2.9 Supply approved demo cover image and lesson audio deferred:pm
  - Test-first note: no Red phase. This is a paid or owner-gated media decision. No agent buys or generates paid media.
  - Verification: paste the paths of two files in `apps/reading-advantage/public/demo-lesson/` and a browser transcript showing the image and the audio control on the lesson page into `phase-p2-media.md`; then `grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p2-media.md`
  - Exact media ask: one cover image for the demo article and one short lesson audio file. Use files already in the repository or free local generation; Daniel supplies or approves anything else. This gate covers only the media part of AC-1. The final review deploy stays in P4.8.

- [ ] Task: P2.10 Record the QA fixes in the two child tracks
  - Test-first note: no Red phase. The checks in P2.5 and P2.7 are the evidence.
  - Verification: `test "$(grep -c '^- \[x\]' measure/tracks/reading_qa_lesson_page_20260918/plan.md)" -ge 6 && test "$(grep -c '^- \[x\]' measure/tracks/reading_qa_lesson_seed_20260918/plan.md)" -ge 5`
  - Mark the code and data tasks `[x]` with the 7-character commit SHA. Leave each registry entry open until P4.8 passes.

- [ ] Task: P2.11 Measure - User Manual Verification 'Phase P2: Build path, local image, and QA closeouts' (Protocol in workflow.md)
  - Test-first note: no Red phase. The owner checks the config, image, and QA evidence after the phase tasks.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/phase-p2-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p2-verification.md`
  - The media and final deploy checks stay deferred. Record the owner answer for the rest.

## Phase P3: Server-owned XP

Red/Green grouping: Red inventories the trust surface and writes one authority test per family. Green derives XP on the server. An independent reviewer checks the diff.

- [ ] Task: P3.1 Inventory endpoints and map each to a behavioral test
  - Test-first note: write `checks/xp-coverage.py` first. It must fail while `xp-surface.md` is absent or a row has no test.
  - Verification: `python3 measure/tracks/reading_standard_base_20261126/checks/xp-coverage.py`
  - Write `xp-surface.md` with one row per retained endpoint: path, controller, browser field, test file, and test name. The check rejects duplicate paths, a missing endpoint, and a row whose named test does not exist in the `xp-authority` test files. Cover the nine game controllers, the three flashcard savers, the question and story LAQ rating handlers, and both activity log handlers. Delete a row only when its endpoint leaves the app.

- [ ] Task: P3.2 Red authority tests per controller family
  - Test-first note: write the tests first, then run them. Each test must fail on an assertion with the current handler before P3.3.
  - Verification: `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="xp-authority"'` exits non-zero before P3.3.
  - Write four families: game controllers, flashcard savers, question and story rating, and activity log. Send a forged `xp`, `totalScore`, `xpEarned`, `rating`, or unknown `targetId`. Assert the server value, the HTTP 400, or the HTTP 429. Use `jest.mock` for the DB layer.

- [ ] Task: P3.3 Green server-owned XP and client contract update
  - Test-first note: keep the P3.2 tests unchanged. Make them pass with the smallest server-side change.
  - Verification: the `xp-authority` test command exits 0. Then `! grep -rn 'req\.body\.xp\|body\.xp' apps/reading-advantage/server/controllers/`
  - Apply the four contracts in spec FR-3. Call `calculateGameXP` for game evidence and `xpForActivityType` for the other families. Reject a client XP amount with HTTP 400. Verify the activity log target. Use `createPostgresRateLimitStore` and `consumeRateLimit` with 5 credits in 15 minutes; return HTTP 429 with `Retry-After` on breach. Update the in-repo clients that send the old fields so a legitimate game still works.

- [ ] Task: P3.4 Independent security and correctness review of P3
  - Test-first note: no Red phase. Review the P3 diff after the authority tests pass.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/security-review.md && grep -q 'High: 0' measure/tracks/reading_standard_base_20261126/security-review.md && grep -q 'Critical: 0' measure/tracks/reading_standard_base_20261126/security-review.md`
  - One reviewer checks the XP trust boundary. A second reviewer checks callers, contract shape, and test meaning against the four families. Record findings with severity and the fix for each. Stop if High or Critical remains.

- [ ] Task: P3.5 Measure - User Manual Verification 'Phase P3: Server-owned XP' (Protocol in workflow.md)
  - Test-first note: no Red phase. The owner checks the authority evidence after the review.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/phase-p3-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p3-verification.md`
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

- [ ] Task: P4.3 Run the final `test` gate and compare failure names
  - Test-first note: no Red phase. The Red evidence is `gates/baseline-test.txt`.
  - Verification: the `test` gate finishes; then `python3 checks/gate-failure-names.py gates/test.log > gates/test.txt && diff -u gates/baseline-test.txt gates/test.txt` shows no new failure name.
  - A failure name that disappears is a pass. A new name blocks the phase.

- [ ] Task: P4.4 Run the final `check-types` gate and compare failure names
  - Test-first note: no Red phase. The Red evidence is `gates/baseline-check-types.txt`.
  - Verification: the `check-types` gate finishes; then `python3 checks/gate-failure-names.py gates/check-types.log > gates/check-types.txt && diff -u gates/baseline-check-types.txt gates/check-types.txt` shows no new failure name.

- [ ] Task: P4.5 Run the final `lint` gate and compare failure names
  - Test-first note: no Red phase. The Red evidence is `gates/baseline-lint.txt`.
  - Verification: the `lint` gate finishes; then `python3 checks/gate-failure-names.py gates/lint.log > gates/lint.txt && diff -u gates/baseline-lint.txt gates/lint.txt` shows no new failure name.

- [ ] Task: P4.6 Run the final `build` gate and compare failure names
  - Test-first note: no Red phase. The Red evidence is `gates/baseline-build.txt`.
  - Verification: the `build` gate finishes; then `python3 checks/gate-failure-names.py gates/build.log > gates/build.txt && diff -u gates/baseline-build.txt gates/build.txt` shows no new failure name.

- [ ] Task: P4.7 Write the final acceptance record
  - Test-first note: no Red phase. The record gathers the evidence for the five plan criteria.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/acceptance.md && test "$(grep -c '^## AC' measure/tracks/reading_standard_base_20261126/acceptance.md)" -eq 5`
  - For AC-1, link to `checks/seed-acceptance.sh`, the P2.10 QA evidence, and the media gate P2.9. For AC-2, link to the four authority families. For AC-3, link to `gates/`. For AC-4, link to `surface.tsv`. For AC-5, link to P4.8. State that the record is not complete until P4.8 passes.

- [b] Task: P4.8 Deploy the FINAL revision to the review service and close the QA tracks deferred:pm
  - Test-first note: no Red phase. This is a human gate. The PM runs the deploy after P3 and P4 code is final; no agent calls `gcloud`.
  - Verification: paste the deployed commit SHA, the review URL, the curl transcript, the browser transcript for image, audio, translation, and questions, and the production traffic check into `phase-p4-review.md`. Then `test "$(grep -c '^- \[x\]' measure/tracks/reading_qa_lesson_page_20260918/plan.md)" -ge 6 && test "$(grep -c '^- \[x\]' measure/tracks/reading_qa_lesson_seed_20260918/plan.md)" -ge 5 && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p4-review.md`
  - The deployed revision must include the final `proxy.ts`, the server-owned XP fixes, and the seed fixes. The team confirms that no production service revision or traffic changed. Only then mark the two QA tracks `[x]` in `measure/tracks.md`.

- [ ] Task: P4.9 Measure - User Manual Verification 'Phase P4: Proxy, final gates, and the final review deploy' (Protocol in workflow.md)
  - Test-first note: no Red phase. The owner checks the gates and the acceptance record.
  - Verification: `test -s measure/tracks/reading_standard_base_20261126/phase-p4-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p4-verification.md`
  - Record the owner answer. Closeout waits for P2.9, P4.8, and this answer.
