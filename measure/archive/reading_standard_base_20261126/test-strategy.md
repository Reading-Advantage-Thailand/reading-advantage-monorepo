# Test strategy: Reading Standard Base

> **Track:** `reading_standard_base_20261126` · **Spec:** [spec.md](./spec.md) · **Plan:** [plan.md](./plan.md)
> **Scope:** all four phases, tasks P1.1 to P4.9.
> **Role base:** `c7acc6e0a`. The strategy adds no SHA. Section 1.4 names the capture point.
> **Model:** opencode-go/deepseek-v4.1-flash.
> **Spec review:** round 2 failed at `measure/runs/reading_standard_base_20261126/spec-review-0e08b28f7.json`. The author revised the spec and plan at `c7acc6e0a`. No third review ran. Section 3 maps each round-2 Blocker and Major to the test that proves the fix. Section 9 lists the findings that still look open.
> **No hash, no checksum, no manifest.** The track adds none (root AGENTS.md, Hashing and Provenance Policy). Git commit identity is the only provenance.

## 1. Rules for the track

### 1.1 Machine and command rules

- All commands run from the worktree root `/home/daniebo/Desktop/rama-worktrees/reading-standard-base`.
- A heavy command runs only through the wrapper, in the foreground, one at a time:

  ```bash
  HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<command>'
  ```

- A light command runs as plain `bash`, `python3`, `rg -n`, `grep`, `git`, or `test`. It takes no heavy lock.
- The four gate commands are the plan commands in the "Gate commands" section. The build gate keeps `HEAVY_MEMORY_MAX=8G`.
- The app uses Jest 30.4.2. Every targeted test command uses `--testPathPatterns` (plural), `--runInBand`, and `jest.mock`. The tests never use `vi`.
- Detectors use `rg -n '<regex>'` or `grep`. No command uses `rg -nE` (A14). An `rg` exit code of 2 is a failure, never a zero-hit result.
- The worktree has no `node_modules` at role start. Section 9, R1 is the install risk. No Red or gate is valid before the workspace installs.
- No command in this track calls `gcloud`, pushes, merges, deploys, or changes production traffic.

### 1.2 Evidence classes

- **Artifact test:** reads a file and checks text or structure. The Python checks, the shell config check, the locale key test, and the acceptance link check are artifact tests. They never prove runtime behavior.
- **Function-level live test:** runs the real handler or module with a mocked DB and a mocked auth package. The `qa-lesson-page`, `xp-authority`, `demo-media`, and `proxy-session` Jest files are function-level live tests. They prove handler logic, not a deployed service.
- **Recorded live run:** runs the real image, the real isolated database, or the real gate wrapper. P2.3, P2.4, P2.7, P2.8, P4.3, P4.4, P4.5, and P4.6 are recorded live runs. The evidence is the saved log and the exit code.
- **Recorded browser run:** a browser session on the local review image. The P2.11 evidence is a recorded browser run.
- **Human gate:** a PM or owner action. P2.10 and P4.8 are human gates. No agent runs them.
- A plan `[x]` note quotes the command, the exit code, and the labeled counts. A note that says "pass" with no exit code is a defect (A5).

### 1.3 Intentionally-red suites

- The four new Jest files are red by design until their Green tasks: `qa-lesson-page` (P2.5), `demo-media` (P2.9), `xp-authority` (P3.2), and `proxy-session` (P4.1).
- The aggregate `test` gate is captured once at P1.5. It is not a Green gate for P2 or P3. It runs once at P4.3, after every Red file is green.
- A Red file left in the suite at P4.3 adds a new failure name. The subset check blocks the phase. That is the intended behavior.
- The baseline `test` gate may hold pre-existing failures. The subset rule allows a failure to disappear. A new failure blocks.
- The `build` gate uses `ignoreBuildErrors: true` in `next.config.ts`. A Red test file with a type error does not break the build. It can still break `check-types` and `lint`. Every Red file must type-check and lint clean while its assertions fail.
- The two child QA tracks stay open until P4.8. Their plans are not gates for P1 to P3. P2.11 and P4.8 read them as artifacts.

### 1.4 Capture of `phase_base_sha`

- This file embeds no `phase_base_sha`. A value from before the strategy commit is not valid.
- The strategy commit and the role-log commit land first. Then the orchestrator captures the base:
  - `git -C /home/daniebo/Desktop/rama-worktrees/reading-standard-base rev-parse HEAD`
  - `git cat-file -e <sha>:measure/tracks/reading_standard_base_20261126/test-strategy.md` exits 0.
- Capture before P1.1 starts. Record the full value in the P1.1 Red evidence.
- P2: capture after the P1 acceptance commit and before P2.1 starts.
- P3: capture after the P2 acceptance commit and before P3.1 starts.
- P4: capture after the P3 acceptance commit and before P4.1 starts.
- A redirection or a log commit after the capture does not change the base. The base is immutable for its phase.

### 1.5 Labeled counts and floors

- Every count in a test message, a log line, or a plan note is a labeled integer `label=<n>`. A bare digit never counts (A3).
- A loop over a set asserts its size before it runs. A loop over an empty set is a defect (A4).
- Floors for this track:
  - `decisions_total=16`.
  - `surface_rows == page_files + route_files + controller_files` at run time.
  - `selftest_cases>=8` for `gate-status.py`; `selftest_cases>=4` for `subset.py`.
  - `xp_families=4`, `xp_cases_per_family>=4`.
  - `proxy_cases>=12`.
  - `seed_articles_checked>=3`; `demo_logins_checked == 8`.
- A Red run names each failing case. A run that fails on a missing file, a missing module, or a syntax error is a setup failure, not Red.

## 2. Risk and review applicability

| Phase | Risk | Security review | UX/API review | Adversarial testing | Browser review |
|---|---|---|---|---|---|
| P1 documents, checks, baselines | **medium** | no (no product change) | no | yes, small (checks can be gamed) | no |
| P2 build path, image, QA closeouts | **high** | **yes** (no secrets in the image, review config) | **yes** (lesson page, API shapes, i18n) | **yes** (seed and config checks can be vacuous) | **yes, required** (lesson page, media, console) |
| P3 server-owned XP | **critical** | **yes, required** (XP trust boundary) | **yes** (four API families, clients) | **yes, required** (forge, replay, cross-user) | limited (one legitimate game) |
| P4 proxy and final gates | **high** | **yes, required** (auth bypass, open redirect) | limited (redirect behavior) | **yes** (cookie, role, locale edges) | no (HTTP checks suffice) |

- **Why P1 is medium.** The checks decide whether P4 can call a regression a pass. A weak check hides a real failure. The phase changes no product code.
- **Why P2 is high.** The image build, the isolated seed, and the lesson page carry the review acceptance. A false green here hides a broken review build or missing content.
- **Why P3 is critical.** The change moves XP authority from the browser to the server. A defect lets a student mint XP, replay an award, or farm a fake target. The review needs zero High or Critical findings.
- **Why P4 is high.** The proxy decides who enters each route. A defect locks out a role, bypasses a guard, or leaks a locale redirect.

## 3. Round-2 finding closure map

The current spec and plan are at `c7acc6e0a`. Each row names the test or check that proves the fix.

| Finding | Current text that claims the fix | Proving test or check | Verdict |
|---|---|---|---|
| F2 [Blocker] media is not connected | FR-2 paragraph 2; P2.9 | `__tests__/demo-media/demo-media-adapter.test.tsx`: a manifest timepoint renders `/demo-lesson/<file>`; an unlisted file keeps the GCS URL; the cover renders `/demo-lesson/cover.webp` with `image_description` as alt. P2.10 is the live browser proof. | Fixed in text. The human file remains a gate. |
| F4 [Blocker] gate completion and comparison | FR-5; P1.3; the Gate commands section | `checks/gate-status.py --self-test` rejects 124, 201, an OOM line, a hang line, a wrapper/exit mismatch, and a missing summary marker. `checks/subset.py --self-test` rejects a new name, accepts a missing name, accepts an empty final set, and rejects a non-subset. | Fixed in text. The baseline cannot finish without the install (section 9, R1). |
| F5 [Blocker] XP contracts | FR-3 paragraphs for games, flashcards, rating, activity log | `__tests__/xp-authority/*.test.ts`: four families, four cases each, plus the cross-field game rules. `checks/xp-coverage.py` maps each endpoint to a named test. | Fixed in text. The accuracy cross-field rule is not in `gameCompletionInputSchema`; the Green must add it. |
| F6 [Blocker] seed and live evidence | FR-2 paragraph 3; P2.7; P2.8 | `checks/seed-acceptance.sh`: one image, one isolated DB, one login, the child AC labels, two seed runs, stable counts, 150 to 300 words, question counts, translations, word shape, all demo logins. | Fixed in text. The demo seed creates no articles today (section 9, R5). |
| F9 [Major] decisions check | FR-7; P1.1 | `checks/decisions-check.py` exits 0 on `decisions.md` and 1 on `checks/bad-decisions-fixture.md` with `missing=<id>`. | Fixed. |
| F10 [Major] endpoint inventory source | FR-6; FR-3 last paragraph; P3.1 | `checks/xp-coverage.py` derives the set from `surface.tsv` and rejects a missing, extra, duplicate, or untested endpoint. | Fixed in text. The word "retained" is still ambiguous (section 9, R2). |
| F15 [Blocker] image start can pass without the container | P2.4 | The command checks `cid`, `State.Running=true`, an exclusive loopback port, `curl -L` to 200, and a trap exit. The strategy adds a body marker and a free-port preflight. | Fixed in text. |
| F16 [Blocker] paths conflict with the working directory | FR-5 last paragraph; every command in the plan | `checks/plan-path-check.sh`: every artifact path in `plan.md` starts with `measure/tracks/reading_standard_base_20261126/`; no root `checks/` or `gates/`. | Fixed in text. |

## 4. Phase P1: surface list, decisions, and four gate baselines

**Risk: medium.** Security review: no. UX/API review: no. Adversarial: yes, small. Browser: no.

### 4.1 Tasks

Let `T = measure/tracks/reading_standard_base_20261126`.

| Task | Test layer | Red failure expected (assertion, not setup) | Fixtures and mocks | Command |
|---|---|---|---|---|
| P1.1 decisions | artifact (Python) | `checks/bad-decisions-fixture.md` (one answer removed) exits 1 with `decisions_failed=1 missing=<id>`. The real file exits 0. If the script crashes, it is a setup failure. | `decisions.md`, `checks/decisions-reference.md` (16 fixed answers), the bad fixture. No mocks. | `python3 T/checks/decisions-check.py T/decisions.md && ! python3 T/checks/decisions-check.py T/checks/bad-decisions-fixture.md` |
| P1.2 surface | artifact (Python) | Four bad fixtures exit 1 with `duplicates=1`, `missing=1`, `unknown=1`, `extra=1`. The absent real file exits 1 with `surface_missing=1`. | `surface.tsv`; four fixture copies under `checks/fixtures/surface/`. No mocks. | `python3 T/checks/surface-check.py` |
| P1.3 gate rules | artifact (Python + shell) | `gate-status.py --self-test` fails on exit 124, exit 201, an OOM line, a hang line, a wrapper/exit mismatch, and a missing summary marker. `subset.py --self-test` fails on a new name and on a non-subset. | Fixture wrapper logs and name sets under `checks/fixtures/gates/`. No mocks. | `test -f T/gates/README.md && python3 T/checks/gate-status.py --self-test && python3 T/checks/subset.py --self-test` |
| P1.4 install | recorded live run | **No Red.** The workspace installs before any gate. | Root `node_modules`. | `HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'pnpm install --frozen-lockfile'` |
| P1.5 test baseline | recorded live run | **No Red.** The gate runs before any code change. `gate-status.py` prints `FINISHED` or `TOOL-FAILURE` with the reason. | The app test suite. The wrapper log. | `HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd /home/daniebo/Desktop/rama-worktrees/reading-standard-base && CI=true pnpm --filter reading-advantage test --runInBand'` |
| P1.6 check-types baseline | recorded live run | **No Red.** | `tsc`. | `HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter reading-advantage check-types'` |
| P1.7 lint baseline | recorded live run | **No Red.** | `eslint .`. | `HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && pnpm --filter reading-advantage lint'` |
| P1.8 build baseline | recorded live run | **No Red.** | Next build. `HEAVY_MEMORY_MAX=8G`. | `HEAVY_MEMORY_MAX=8G HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && pnpm --filter reading-advantage build'` |
| P1.9 owner check | none | **No Red.** Human gate, deferred:pm. | `phase-p1-verification.md`. | `test -f T/phase-p1-verification.md && grep -q 'Pass' T/phase-p1-verification.md` |

**Check contracts the Green must meet.**

- `decisions-check.py` compares all 16 ids and the exact answer text. It fails on a missing id, a duplicate id, an extra id, or a changed answer. The D3 and D9 text is exact.
- `surface-check.py` computes the file set at run time. It fails on a missing path, a duplicate path, an extra row, and a decision outside `keep|remove|replace:[2-8]`. It prints `surface_rows=<n> page_files=<n> route_files=<n> controller_files=<n> duplicates=<n> missing=<n> unknown=<n> extra=<n>`.
- `gate-status.py` reads `gates/<gate>.log`, `<gate>.exit`, and `<gate>-wrapper.log`. It matches the `job ended exit <n>` line to the exit file. It rejects 2, 64, 65, 70, 75, 76, 77, 78, 124, and 201. It rejects an OOM or hang line. It checks the summary marker for the gate. It prints `gate=<name> status=FINISHED|TOOL-FAILURE exit=<n> marker=<bool>`.
- `subset.py` exits 0 only when the final name set is a subset of the baseline set. It prints `baseline_names=<n> final_names=<n> new_names=<n> missing_names=<n>`.
- `plan-path-check.sh` fails when a `checks/` or `gates/` reference in `plan.md` lacks the `T/` prefix. It is an artifact check for F16.

### 4.2 Green gate (P1)

```bash
python3 T/checks/decisions-check.py T/decisions.md
! python3 T/checks/decisions-check.py T/checks/bad-decisions-fixture.md
python3 T/checks/surface-check.py
python3 T/checks/gate-status.py --self-test
python3 T/checks/subset.py --self-test
bash T/checks/plan-path-check.sh
```

All exit 0. The four baselines report `FINISHED desktop` or a recorded `TOOL-FAILURE` with the reason. A `TOOL-FAILURE` baseline is honest. It is not a pass.

### 4.3 Closeout gate (P1)

- The Green gate above.
- `gate-status.py` ran for all four gates. `baseline-test.txt`, `baseline-check-types.txt`, `baseline-lint.txt`, and `baseline-build.txt` exist. An empty file is valid.
- `baseline.md` holds the four results and the `ignoreBuildErrors: true` note.
- `phase-p1-verification.md` holds `Pass`.
- No new `[ ]` task remains in the plan.

### 4.4 Anti-pattern coverage (P1)

| A-class | Defense in P1 |
|---|---|
| A1 substring-as-signal | `gate-status.py` parses `job ended exit <n>` with a regex and compares the integer to the exit file. It never uses `grep -q 'job ended'`. |
| A3 digit-only count | Every check prints `label=<n>`. `surface-check` computes the file count and compares it to the row count. |
| A4 vacuous pass | `decisions_total=16`; `surface_rows == files`; `selftest_cases` floors; an empty scope fails. |
| A5 false claim | `baseline.md` quotes the command, the exit, and `FINISHED` or `TOOL-FAILURE`. |
| A7 over-broad filter | The checks use anchored patterns and explicit paths. No `grep -v` with bare English words. |
| A9 archived path | P2.11 and P4.8 read child plans through a resolver that prefers `measure/archive/<id>` when it exists. |
| A14 invalid `rg` option | `rg -n` only. `rg` exit 2 fails the check. |
| A16 one worktree | The track runs in the worktree the orchestrator named. No new worktree is created. |

## 5. Phase P2: build path, local image, and QA closeouts

**Risk: high.** Security review: yes. UX/API review: yes. Adversarial: yes. Browser: yes, required.

### 5.1 Tasks

| Task | Test layer | Red failure expected (assertion, not setup) | Fixtures and mocks | Command |
|---|---|---|---|---|
| P2.1 build config | artifact (shell + Python) | The bad fixture (current `cloudbuild.yaml` + Dockerfile) exits 1 with `fail=3` naming `context_web`, `dockerfile_npm_ci`, `review_config_missing`. The good fixture (Storytime pattern) exits 0. | `checks/fixtures/build-config/bad/` (current files), `.../good/` (Storytime copies). No mocks. | `bash T/checks/build-config.sh --self-test && bash T/checks/build-config.sh` |
| P2.2 Green config | artifact | The check exits 0. `git diff --check` exits 0. | The real files. | `bash T/checks/build-config.sh && git diff --check` |
| P2.3 image build | recorded live run | **No Red.** The P2.1 check defines the shape. | Docker, root context. | `HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && DOCKER_BUILDKIT=1 docker build -f apps/reading-advantage/Dockerfile -t reading-standard-base-review:local .'` |
| P2.4 image start | recorded live run | **No Red.** The command must print `container=<id> state=true http=200`. A failed `docker run`, an empty `cid`, a false state, a non-200, or a failed cleanup exits non-zero. | The local image. Port 31877. `DATABASE_URL` placeholder. | The P2.4 command in the plan, with a free-port preflight and a body marker assertion. |
| P2.5 lesson Red | Jest (node + jsdom) | Each of the five files fails on an `expect`, not an import: empty questions 500 vs 200; unavailable translation 404 vs 200; the activitylog case that 400s; the nine missing locale keys; the three graceful states. | Mocked `@reading-advantage/db` (the `assignment-controller-security.test.ts` chain pattern); mocked AI generators for the empty-question case; real locale files. | `HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="qa-lesson-page"'` |
| P2.6 lesson Green | Jest | All five files exit 0. | Unchanged tests. | Same command. |
| P2.7 seed Red | recorded live shell | Exit 1 on a data assertion: `articles_with_image_description=0`, `mcq_articles_in_range=0`, or `translated_articles=0`. A missing DB, image, or login is exit 2 (setup), not Red. | Isolated DB `reading_advantage_demo_review`; image; port 31878; cookie jar. | `bash T/checks/seed-acceptance.sh` |
| P2.8 seed Green | recorded live shell | The same check exits 0 after two seed runs. Counts are stable. | Same. | Same, plus `seed-evidence.md`. |
| P2.9 demo media | Jest (jsdom) | At base, `ArticleContent` renders the GCS URL for a manifest-listed timepoint; the test expects `/demo-lesson/<file>` and fails. The cover helper returns the GCS image URL; the test expects `/demo-lesson/cover.webp` and fails. | `lib/demo-media.ts` stub in the Red commit (passthrough, no behavior change); a fixture manifest; `image_description`. `jest.mock` for `next/navigation`. | `HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="demo-media"'` |
| P2.10 media supply | human gate | **No Red.** | `cover.webp`, one audio file. | The P2.10 verification. |
| P2.11 child evidence | artifact | **No Red.** The check names the exact child task ids, not only a count. | Child plans; `child-browser-evidence.md`. | The P2.11 command plus `checks/child-closeout.py`. |
| P2.12 owner check | none | **No Red.** | `phase-p2-verification.md`. | The P2.12 command. |

**P2.1 check assertions.**

- `cloudbuild.yaml`: the build step has `-f apps/reading-advantage/Dockerfile` and `.`; no `./web`.
- `cloudbuild-review.yaml`: exactly two steps; no `gcloud`, no `run deploy`, no `--set-env-vars`, no service runtime env; the tag is `reading-advantage-review:$BUILD_ID` in `primary-advantage-repo`; it differs from `web/reading-advantage-web`; `DOCKER_BUILDKIT=1` appears only on the build step.
- `Dockerfile`: `node:22-alpine`, `corepack`, pnpm 11.8.0, `turbo prune reading-advantage --docker`, `pnpm install --frozen-lockfile`, `pnpm turbo run build --filter=reading-advantage`, a `public` copy, `PORT=8080`, and `CMD ["node", "apps/reading-advantage/server.js"]`; no `npm ci`, no `prisma`.
- No secret is baked: no `ARG` or `ENV` line holds `SECRET`, `KEY`, `PASSWORD`, or `TOKEN`, except `NEXT_PUBLIC_*` and the placeholder `DATABASE_URL`.

**P2.5 test files.**

- `__tests__/qa-lesson-page/questions-empty.test.ts`: `getMCQuestions`, `getSAQuestion`, `getLAQuestion` with a valid article and zero rows return 200 `[]` (or the defined empty shape). The AI generator is mocked to throw. At base the response is 500 or a generation error.
- `__tests__/qa-lesson-page/translate-stored.test.ts`: a stored `translatedPassage.th` returns 200 with the stored sentences (characterization); an article with no stored translation and no sentences returns the defined 200 unavailable shape (Red at base, 404).
- `__tests__/qa-lesson-page/activitylog-payload.test.ts`: a fixture matrix of the exact lesson POST payloads. Each known article target returns 200. An unknown target returns 400. The reserved target returns 400. The fixture omits `xpEarned`, because FR-3 rejects it. If every case passes at base, record them as characterization and open section 9, R4.
- `__tests__/qa-lesson-page/select-type-keys.test.ts`: the five catalogs hold the keys `Article`, `Art`, `Novel Excerpt`, `Essay`, `Biography`, `Report`, `Fiction`, `Short Story`, and `Non-Fiction` under `selectType.types`. Each value is non-empty. A non-English catalog value is not the key text. At base the keys are absent.
- `__tests__/qa-lesson-page/graceful-states.test.tsx`: `LessonIntroduction` with no `image_description` renders the placeholder and makes no broken image request; `ArticleContent` with no audio hides or disables the player with a label; the translation area shows a "not available" state. At base the states are missing.

**P2.7 seed check labels.** `seed_run1_exit`, `seed_run2_exit`, `articles_run1`, `articles_run2`, `users_run1`, `users_run2`, `questions_run1`, `questions_run2`, `articles_checked`, `passage_words_min`, `passage_words_max`, `summary_present`, `image_description_present`, `thai_translation_present`, `mcq_min`, `mcq_max`, `sa_count`, `la_count`, `word_shape_ok`, `demo_logins_checked`, `demo_logins_ok`. The script asserts `articles_checked>=3`, `demo_logins_checked==8`, and `seed_run1_exit==0 && seed_run2_exit==0`.

**P2.9 media contract.** A manifest maps one timepoint file to `/demo-lesson/<file>`. `resolveDemoMediaUrl(file)` returns the manifest path when the file is listed; otherwise it returns `getGcsTtsAudioUrl(file)`. `resolveDemoCoverUrl(article)` returns `/demo-lesson/cover.webp` for the demo article and the GCS image URL otherwise. `LessonIntroduction` uses the helper and sets `alt={image_description}`.

### 5.2 Green gate (P2)

```bash
bash T/checks/build-config.sh
git diff --check
HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="qa-lesson-page"'
bash T/checks/seed-acceptance.sh
HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="demo-media"'
```

All exit 0. The image build and start commands exit 0 with the printed container id, state, and HTTP code.

### 5.3 Closeout gate (P2)

- The Green gate above.
- P2.3 and P2.4 logs are saved. The P2.4 transcript holds `container=`, `state=true`, `http=200`, and a sign-in body marker.
- `seed-evidence.md` holds the two run transcripts and the count table.
- `child-browser-evidence.md` holds the browser transcript for `/en/student/read` and the article detail page: no raw `selectType.types.*` key and no console error from the fixed endpoints.
- `phase-p2-verification.md` holds `Pass`. P2.10 may stay `[b]`.
- No new failure in the aggregate suite. The aggregate suite is not run as a P2 gate.

### 5.4 Anti-pattern coverage (P2)

| A-class | Defense in P2 |
|---|---|
| A1 substring-as-signal | The build check parses the YAML step arrays and the Dockerfile instructions. It does not use `grep -q 'gcloud'`. The seed check compares labeled integers and HTTP codes. |
| A3 digit-only count | `passage_words_min`, `passage_words_max`, `mcq_min`, and `mcq_max` are parsed from integer columns. A bare `grep '[0-9]\+'` never passes. |
| A4 vacuous pass | `articles_checked>=3`; `demo_logins_checked==8`; the seed loop fails on an empty article set; the bad fixture proves the build check can fail. |
| A5 false claim | `seed-evidence.md` quotes both exit codes and the counts; the P2.12 note quotes the command and exit. |
| A7 over-broad filter | The bad fixture and the good fixture both run. A check that always fails is a defect. No bare-word `grep -v`. |
| A9 archived path | The child plan and browser-evidence reads use `track_dir_resolve`. |
| A14 invalid `rg` option | `rg -n` only. |
| A16 one worktree | No new worktree. |

## 6. Phase P3: server-owned XP

**Risk: critical.** Security review: yes, required. UX/API review: yes. Adversarial: yes, required. Browser: limited (one legitimate game).

### 6.1 Tasks

| Task | Test layer | Red failure expected (assertion, not setup) | Fixtures and mocks | Command |
|---|---|---|---|---|
| P3.1 inventory | artifact (Python) | Bad fixtures exit 1: a missing endpoint, an extra endpoint, a duplicate, a row with no test name, and a test name absent from the files. The absent `xp-surface.md` exits 1. | `surface.tsv`, `xp-surface.md`, the `xp-authority` test files, five bad fixtures. | `python3 T/checks/xp-coverage.py` |
| P3.2 authority Red | Jest (node) | Each family fails on an `expect`: the game XP value differs; `xp: 9999` returns 200 and awards; the cloze `totalScore: 999` awards 1998 vs 2; the rating awards 0 vs 5/10; the unknown activity target awards vs 400; the sixth award returns 200 vs 429. | Mocked `@reading-advantage/db`; `jest.mock("@reading-advantage/auth")` with `consumeRateLimit` stateful; a fixture table of the nine game ids. | `HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="xp-authority"'` |
| P3.3 Green XP and clients | Jest + artifact shell | The four files exit 0. `xp-coverage.py` exits 0. `xp-client-contract.sh` exits 0. Its bad fixture exits 1. | The controllers and the in-repo clients. | The P3.2 command, then `python3 T/checks/xp-coverage.py`, then `bash T/checks/xp-client-contract.sh`. |
| P3.4 review | artifact | **No Red.** The security review holds `High: 0` and `Critical: 0` as exact integer lines. | `security-review.md`. | `test -f T/security-review.md && bash T/checks/review-counts.sh` |
| P3.5 owner check | none | **No Red.** | `phase-p3-verification.md`. | The P3.5 command. |

**Game family contract.** Use `gameCompletionInputSchema` as the only input contract. It is `.strict()` and rejects `xp` and `totalScore`. The tests send a valid input with `gameType`, `difficulty`, `score`, `accuracy` (fraction), `correctAnswers`, `totalAttempts`, `duration` (ms), `victory`, `idempotencyKey` (UUID), `clientTimestamp` (ms). The cross-field rules: `accuracy` agrees with `correctAnswers / totalAttempts` within 0.01; `correctAnswers <= totalAttempts`. The XP is `calculateGameXP` capped at 10. A duplicate key returns 200 `{ duplicate: true }` and 0 new XP. The nine ids: `magic-defense`, `rpg-battle`, `castle-defense`, `dragon-flight`, `wizard-vs-zombie`, `rune-match`, `enchanted-library`, `potion-rush`, `dragon-rider`.

**Flashcard family contract.** `results` is `{ sentenceId | wordId, correct: boolean }[]`. `totalQuestions` is an integer 1 to 100. `timeTaken` is integer ms. `difficulty` is from `gameDifficultyEnum`. Completion is `results.length === totalQuestions` and every row has a boolean `correct`. Reject `xpEarned` and `totalScore`. Every sentence or word belongs to the signed-in user; otherwise 400 and 0. Use `xpForActivityType`: cloze 2, sentence ordering 5, word ordering 5, sentence flashcards 15. A repeat returns 200 and 0 new XP.

**Rating family contract.** `rating` is an integer 1 to 5. Reject a client XP amount. `UserXpEarned.LA_Question` is 5; `UserXpEarned.Chapter_Rating` is 10. A rating outside 1 to 5 returns 400 and 0.

**Activity log contract.** `activityType`, `targetId`, `completed`. Verify the target exists before credit. Keep `pending-level-test-assessment` reserved. An unknown target returns 400 and 0. Use `xpForActivityType`.

**Rate limit.** `createPostgresRateLimitStore` and `consumeRateLimit`; 5 credits in a 15-minute window from `DEFAULT_RATE_LIMIT_CONFIG`. On breach, 429 with `Retry-After` and 0 XP. The test mock is stateful: it returns `{ allowed: true }` for the first five calls and `{ allowed: false, retriesAfter: 600 }` for the sixth.

**P3.2 case matrix.** For each family: normal (200 + exact XP), invalid evidence (400 + 0), duplicate (200 + 0 new), rate limited (429 + 0). Add: an unknown activity target (400 + 0), a foreign flashcard target (400 + 0), an out-of-range rating (400 + 0), a game `accuracy` mismatch (400), and `correctAnswers > totalAttempts` (400). `xp_families=4`; `xp_cases_per_family>=4`.

**P3.3 client contract check.** `checks/xp-client-contract.sh` fails when a controller destructures `xp`, `totalScore`, or `xpEarned` from the body. The current offenders are `rpg-battle-controller.ts` and `dragon-rider-controller.ts` (`const { xp } = body`). The plan's `! grep 'req\.body\.xp\|body\.xp'` does not catch them. The check also fails when an in-repo completion client sends `xp:` in the request body. The inventory in `xp-surface.md` names each client, or states `clients=0`.

### 6.2 Green gate (P3)

```bash
HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="xp-authority"'
python3 T/checks/xp-coverage.py
bash T/checks/xp-client-contract.sh
```

All exit 0. The P3.4 review holds zero High and zero Critical findings.

### 6.3 Closeout gate (P3)

- The Green gate above.
- `xp-surface.md` maps every retained endpoint to a named test.
- `security-review.md` holds exact `High: 0` and `Critical: 0` lines and lists each finding with severity and fix.
- `phase-p3-verification.md` holds `Pass`.
- The legitimate-game test passes with the updated client payload.

### 6.4 Anti-pattern coverage (P3)

| A-class | Defense in P3 |
|---|---|
| A1 substring-as-signal | The tests assert integer status and integer XP with `toBe`. The review check reads exact integer lines, not a substring. |
| A3 digit-only count | `xp_families=4`, `xp_cases_per_family=<n>`, `clients_checked=<n>`. |
| A4 vacuous pass | A missing family fails `xp_coverage`; each family has at least four cases; the client loop asserts its input size. |
| A5 false claim | The P3.5 note quotes the test command, exit, and family counts. No "resolved" claim before the review passes. |
| A6 registry overstatement | `measure/tracks.md` is not marked complete before P4.8. |
| A7 over-broad filter | The client check includes the destructuring pattern and explicit app paths. It does not exclude test files with a bare word. |
| A14 invalid `rg` option | `rg -n` only. |
| A16 one worktree | No new worktree. |

## 7. Phase P4: proxy, final gates, and the final review deploy

**Risk: high.** Security review: yes, required. UX/API review: limited. Adversarial: yes. Browser: no.

### 7.1 Tasks

| Task | Test layer | Red failure expected (assertion, not setup) | Fixtures and mocks | Command |
|---|---|---|---|---|
| P4.1 proxy Red | Jest (node) | The helper loads `../../proxy` or `../../middleware`, so the import works at base. The test fails on `expect(getSession).toHaveBeenCalledWith(db, token)` (0 calls at base), on the expired and lookup-failure redirects, and on `expect(fetch).not.toHaveBeenCalledWith('/api/auth/session')` (base calls it). | `__tests__/proxy/proxy-entry.ts`; `jest.mock("@reading-advantage/auth")`; a db stub; `next-intl` routing real. | `HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="proxy-session"'` |
| P4.2 proxy Green | Jest + artifact | All cases exit 0. `proxy.ts` exists; `middleware.ts` is absent; `proxy.ts` has no `export const runtime`. The helper reports `loadedPath` ending `proxy.ts`. `server/middleware.ts` is unchanged. | Unchanged test. | The P4.1 command, then the P4.2 static checks. |
| P4.3 final test | recorded live run | **No Red.** The baseline is the Red evidence. | The app suite. | The `test` gate, `gate-failure-names.py`, `subset.py`. |
| P4.4 final check-types | recorded live run | **No Red.** | `tsc`. | The `check-types` gate and the subset check. |
| P4.5 final lint | recorded live run | **No Red.** | `eslint`. | The `lint` gate and the subset check. |
| P4.6 final build | recorded live run | **No Red.** `HEAVY_MEMORY_MAX=8G`. | Next build. | The `build` gate and the subset check. |
| P4.7 acceptance | artifact | **No Red.** Five `## AC` sections, each with a resolvable evidence link. | `acceptance.md`; the plan heading check and independent relative-link check. No `checks/acceptance-links.py` exists. | `test -f measure/tracks/reading_standard_base_20261126/acceptance.md && test "$(grep -c '^## AC' measure/tracks/reading_standard_base_20261126/acceptance.md)" -eq 5`; run this Python link check from the repository root: `python3 -c 'import pathlib,re,sys; p=pathlib.Path("measure/tracks/reading_standard_base_20261126/acceptance.md"); text=p.read_text(); links=re.findall(r"\[[^\]]*\]\(([^)]+)\)",text); missing=[u for u in links if not (p.parent / u.split("#",1)[0]).exists()]; headings=len(re.findall(r"^## AC",text,re.M)); print(f"acceptance_links={len(links)} missing_links={len(missing)} acceptance_headings={headings}"); [print(f"missing={u}") for u in missing]; sys.exit(bool(missing) or len(links)!=20 or headings!=5)'` |
| P4.8 review deploy | human gate | **No Red.** The transcript names the deployed SHA, the URL, the curl, the browser evidence, and the production traffic check. | `phase-p4-review.md`. | The P4.8 verification. |
| P4.9 owner check | none | **No Red.** | `phase-p4-verification.md`. | The P4.9 command. |

**P4.1 case list.** No cookie; expired session; session lookup throws; role `USER` to role selection; missing level or XP to level test; `TEACHER` to `/teacher/my-classes`; `ADMIN` to `/admin/dashboard`; `SYSTEM` to `/system/dashboard`; `STUDENT` to `/student/read`; locale preserved in each redirect; public routes to next-intl; `/session`, `/csrf`, and `/signout` redirects; `getSession(db, token)` called; no self-fetch. `proxy_cases>=12`.

**P4.2 static checks.** `test -f apps/reading-advantage/proxy.ts`; `test ! -e apps/reading-advantage/middleware.ts`; `! rg -n 'export const runtime' apps/reading-advantage/proxy.ts`; `git diff --name-only | rg -q 'server/middleware.ts'` is false.

### 7.2 Green gate (P4)

```bash
HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && CI=true pnpm --filter reading-advantage test --runInBand --testPathPatterns="proxy-session"'
test -f apps/reading-advantage/proxy.ts
test ! -e apps/reading-advantage/middleware.ts
! rg -n 'export const runtime' apps/reading-advantage/proxy.ts
```

All exit 0.

### 7.3 Closeout gate (P4)

- The Green gate above.
- Four final gates finish. `gate-failure-names.py` writes the four `.txt` files. `subset.py` exits 0 for each.
- If a baseline was `TOOL-FAILURE`, a fresh finished baseline was captured first. No regression pass comes from an unfinished baseline.
- `acceptance.md` holds five AC sections. Each section links a file that exists and names the exit code or the transcript.
- `phase-p4-verification.md` holds `Pass`.
- P2.10 and P4.8 are done. The two QA tracks are marked `[x]` only after P4.8.

### 7.4 Anti-pattern coverage (P4)

| A-class | Defense in P4 |
|---|---|
| A1 substring-as-signal | The proxy test asserts the mock call and the redirect status/location. It does not grep the source for `getSession`. |
| A3 digit-only count | `proxy_cases>=12`; the redirect status is an integer; the target path is an exact string. |
| A4 vacuous pass | The case list runs in full; a loop over roles asserts `roles_checked=4`; the helper asserts the loaded module path. |
| A5 false claim | Each gate note quotes the exit and the summary marker. The acceptance links check resolves every link. |
| A7 over-broad filter | The subset uses named failures. The final name file is produced by `gate-failure-names.py`, not a `grep -v`. |
| A14 invalid `rg` option | `rg -n` only. |
| A16 one worktree | No new worktree. |

## 8. Architecture guardrails and changed-contract risks

### 8.1 Guardrails

- No new dependency. The tests use Jest 30.4.2, React Testing Library, and the Python standard library. No YAML parser is added; the config check uses anchored text and structure counts.
- Unit tests mock the DB layer. No Jest test opens a real Postgres connection.
- The live checks use the isolated database `reading_advantage_demo_review` and the loopback ports 31877 and 31878. No check pushes an image or calls a cloud tool.
- The `surface.tsv` is the only endpoint inventory. P3 does not hard-code the endpoint set.
- `gameCompletionInputSchema` is the only game input contract. `calculateGameXP` is the only game XP formula. `xpForActivityType` is the only XP table.
- The proxy reads `getSession(db, token)`. It does not fetch `/api/auth/session`. It does not export `runtime`.
- No hash, checksum, or manifest is added.
- Every Red file type-checks and lints clean while its assertions fail.
- Commits use explicit pathspecs.

### 8.2 Changed-contract risks

| Contract | Change | Risk | Test |
|---|---|---|---|
| Game completion | `.strict()` schema with 10 required fields; `accuracy` is a fraction; `difficulty` is `easy|medium|hard|extreme` | An old client sends `xp`, `difficulty: "NORMAL"`, or a percent accuracy and gets 400 | A per-client contract test; a legitimate-game test with the new payload |
| Flashcard savers | `results[]` replaces `correctAnswers` and `totalScore` | An old client gets 400; XP changes from `correctAnswers * base` to a fixed award | A test for each saver; a caller inventory; the old field returns 400 |
| Activity log | Rejects `xpEarned`; verifies the target; rate limits | A lesson component sends `xpEarned` and gets 400 | The lesson payload matrix; the client update in P2.6/P3.3 |
| Rating | Integer 1 to 5; server XP | A client sends 0 or a float and gets 400 | The rating cases |
| Translate | A defined 200 unavailable shape | The client expects `translated_sentences` and breaks | Both the stored and unavailable paths |
| Questions | No live generation on an empty pool | A page that relied on generation shows no questions | The empty path; a non-empty path; a caller search |
| Proxy | `middleware.ts` to `proxy.ts`; `getSession` | A missed import or a second fetch breaks auth | The proxy cases; the loaded-path assertion; `server/middleware.ts` unchanged |
| Standalone output | `output: "standalone"`; a pnpm Dockerfile | A wrong runner path breaks the image | P2.3 and P2.4 |

## 9. Residual spec risks

I did not edit `spec.md` or `plan.md`. These findings look open. The exact command or text would settle each one.

**R1 [plan defect, blocks all gates] No task installs the workspace.**
`test -d node_modules` returns 1 in the worktree. Every Jest and gate command fails before it runs. The plan records a `TOOL-FAILURE` baseline and then cannot compare a final gate.
Settle with a new first task or an explicit authorization: `pnpm install --frozen-lockfile` in the worktree root. Add it before P1.4. Record its exit.

**R2 [plan ambiguity, blocks P3.1] "Retained" is undefined.**
P1.2 says "Give Phase 2 the nine game controllers". P3.1 says "retained rows whose controller is one of the nine game controllers". If `retained` means `keep` only, the nine `replace:2` rows are excluded, and `xp-coverage.py` rejects the game endpoints as extra.
Settle with one sentence in `plan.md`: `retained = keep or replace:N; remove is excluded`. This strategy uses that reading.

**R3 [plan defect, blocks P3.3] The XP grep misses destructuring.**
`apps/reading-advantage/server/controllers/rpg-battle-controller.ts:23` and `dragon-rider-controller.ts:23` hold `const { xp } = body`. The plan check `! grep -rn 'req\.body\.xp\|body\.xp'` passes while raw XP is still accepted.
Settle with the destructuring pattern in `checks/xp-client-contract.sh`, or replace the grep with an authority test that sends `xp: 9999` to both controllers.

**R4 [spec claim unproven] The activitylog 400 is not reproduced.**
Every lesson POST I read sends a known activity type and an `articleId` target. The child spec cites a dev log only.
Settle with a base-server probe: start the image, POST each payload from `__tests__/qa-lesson-page/activitylog-payload.test.ts`, and record the status. If all return 200, restate the defect as "reject `xpEarned`" only.

**R5 [plan gap, blocks P2.8] The demo seed creates no articles.**
`rg -n 'insert\(articles\)' apps/reading-advantage/scripts/seed/demo-seed.ts` returns no hit. The seed reads public articles. P2.8 says "generate deterministic content" but names no file or owner.
Settle with a line in P2.8 that names `demo-seed.ts` and the article count, or a new seed script. Without it, P2.7's Red is "no articles" and P2.8 is much larger than written.

**R6 [A4 risk, P2.11 and P4.8] The child closeout checks can pass on unrelated tasks.**
The commands count `^- \[x\]` lines with floors 6 and 5. Unrelated child tasks can meet the floor.
Settle with the exact child task ids, or a text match on each fixed defect. `checks/child-closeout.py` does this.

**R7 [A9 risk, P2.11 and P4.8] The child plan paths break after archive.**
`measure/tracks/reading_qa_lesson_page_20260918/plan.md` and `measure/tracks/reading_qa_lesson_seed_20260918/plan.md` are read directly. If either moves to `measure/archive/`, the command fails.
Settle with `track_dir_resolve` (archive first) or keep both children open until P4.8.

**R8 [A1/A5 risk, P3.4] `High: 0` is a substring.**
`grep -q 'High: 0'` accepts `High: 0.5` and `High: 0 open, 2 fixed`.
Settle with exact lines `High: 0` and `Critical: 0`, or a JSON with integer counts. `checks/review-counts.sh` does this.

**R9 [scope risk, P3] `apps/advantage-games` is outside the Reading gates.**
If `packages/domain` or `packages/game-contracts` changes, the games app tests do not run in P4.
Settle with one command when those packages change: `HEAVY_PRIORITY=p1 .../heavy-run.sh -c 'cd ... && CI=true pnpm --filter advantage-games test --runInBand'`.

**R10 [spec gap, P2.1] The static config check cannot prove a working image.**
The check proves the text shape. P2.3 and P2.4 prove the image.
Settle by treating P2.3 and P2.4 as required Green evidence, not optional. A config check pass alone is not the image proof.

**R11 [spec gap, P2.4] HTTP 200 can be a generic page.**
A 200 from a different process or a static error page passes the current command.
Settle with a free-port preflight and a body marker: `ss -ltn` shows 31877 free; `curl` body holds the sign-in form or the text `Sign in`.

**R12 [accepted deviation, A16] The track runs in a worktree.**
The catalog says one shared master tree. The orchestrator named `/home/daniebo/Desktop/rama-worktrees/reading-standard-base`.
Record this as an accepted deviation. Do not create a second worktree.

## 10. Anti-pattern matrix for the whole track

| ID | Applies to | Phase defense |
|---|---|---|
| A1 | P1, P2, P3, P4 | Parsed fields and exact integers; no substring as a pass signal. |
| A2 | none | No publish gate. |
| A3 | P1, P2, P3, P4 | Every count is `label=<n>` and parsed as an integer. |
| A4 | P1, P2, P3, P4 | Input-size assertions and case floors before every loop. |
| A5 | P1, P2, P3, P4 | Every note quotes the command, exit, and count. |
| A6 | P3, P4 | No registry "complete" claim before P4.8. |
| A7 | P1, P2, P3, P4 | Exact paths and patterns; no bare-word `grep -v`. |
| A8 | P1 | No new `[ ]` marker. P2.10 and P4.8 stay `[b]`. |
| A9 | P2, P4 | Child plan paths use `track_dir_resolve`. |
| A10 | none | No generated-facts directory. |
| A11 | none | No review track in this scope. |
| A12 | none | No new guard reference in the catalog. |
| A13 | closeout | The closeout role removes the track directory. |
| A14 | P1, P2, P3, P4 | `rg -n` only; exit 2 fails. |
| A15 | none | No hash receipt. |
| A16 | all | One worktree; the orchestrator's worktree is the accepted deviation. |
