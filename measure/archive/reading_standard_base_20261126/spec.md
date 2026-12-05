# Specification: Reading Standard Base

Track ID: `reading_standard_base_20261126`. Type: feature. Program: Reading Advantage. App: `apps/reading-advantage`.

## Overview

Daniel approved all eight phases of the Reading app upgrade on 2026-11-26. This track opens Phase 1. The source is `/home/daniebo/Desktop/handoff/2026-11-26-reading-app-upgrade-plan.md`, sections 1, 5, and 6. Phase 1 establishes the base. Phases 2 to 8 replace journeys in later tracks.

The work runs in the worktree on branch `reading/standard-base`. Production stays untouched. No push, no `gcloud` call, and no traffic change occur in this track.

This spec uses a classic FR list. Phase 1 is foundation work with five fixed acceptance criteria. The parent request names those criteria as the source of truth.

## Functional Requirements

### FR-1: Review build configuration and image

`apps/reading-advantage/cloudbuild.yaml` builds a `./web` context that does not exist. Change the build to use the repository root and `apps/reading-advantage/Dockerfile`. The current Dockerfile runs `npm ci`, copies a missing `prisma/` directory, and runs the root build. Rewrite it on the pnpm workspace pattern of `apps/storytime/Dockerfile` and `apps/primary-advantage/Dockerfile`: `node:22-alpine`, Corepack with pnpm 11.8.0, `turbo prune reading-advantage --docker`, `pnpm install --frozen-lockfile`, `pnpm turbo run build --filter=reading-advantage`, and a standalone runner on port 8080. Copy `apps/reading-advantage/public` into the runner so demo media ships. Set `output: "standalone"` in `apps/reading-advantage/next.config.ts`. Do not bake secrets into the image.

Add `apps/reading-advantage/cloudbuild-review.yaml` on the Storytime pattern. It holds one build step and one push step. It holds no deploy step, no `gcloud` action, and no service runtime environment. `DOCKER_BUILDKIT=1` is a build-time flag on the build step; it is not a service runtime flag. Tag the review image `reading-advantage-review:$BUILD_ID` in the `primary-advantage-repo` registry. That tag differs from the production tag `web/reading-advantage-web`.

Prove the image locally. Build it through `heavy-run.sh` with `docker build`, then start that exact image on an exclusive loopback port and check the HTTP response. Preflight the port with `ss -ltn`. Check the container id and its running state. Require the response body to hold the sign-in form text `Sign in`. Clean up in a trap and check the cleanup exit. The config text check alone is not image proof; the build and the start check are required Green evidence. They push nothing and call no cloud tool.

### FR-2: Close the two open QA tracks and map demo media

Close `reading_qa_lesson_page_20260918` and `reading_qa_lesson_seed_20260918` inside this track. Fix the lesson page defects: question endpoint 500s, translate 404, the reported activitylog 400, missing `selectType.types.*` keys, and missing graceful states. A live probe posts every payload from the activitylog test to the built image. If all payloads return 200, restate that defect as "reject `xpEarned`" only. Fix the demo seed in `apps/reading-advantage/scripts/seed/demo-seed.ts`. That file has no `insert(articles)` call today and reads the 25 public articles inserted by `seed.ts`. Give each article a readable passage of 150 to 300 words, plus the other seed content. Preserve all demo logins and stable user counts.

Child closeout uses `checks/child-closeout.py`. The script resolves each child plan archive-first and requires the exact defect tasks, not a count of `[x]` lines.

The two child specs stay unchanged. The seed spec keeps `audio_url` null and permits empty `timepoints`. An image description is text, not an image file. `article-content.tsx` builds player URLs with `getGcsTtsAudioUrl` from `timepoints[].file` or from `<article.id>.mp3`; `lib/gcs-url.ts` points at the GCS bucket. Local media must reach the same player through a review-only adapter: when a timepoint file is listed in the demo media manifest, the adapter returns `/demo-lesson/<file>` from `public/demo-lesson/`; otherwise `getGcsTtsAudioUrl` stays unchanged. The lesson introduction renders the cover image from `public/demo-lesson/cover.webp`, with `image_description` as the alt text. Add the adapter, the manifest, the image element, and the runner copy. No agent buys or generates paid media.

Define one isolated server lifecycle for the seed checks. Start the locally built review image through `heavy-run.sh` on loopback port 31878 with `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/reading_advantage_demo_review` and a cleanup trap. Log in as `demo-student-b1` with password `demo123`, then request the article detail and the question endpoints with the cookie jar. Assert the child criteria: two seed runs exit 0 with stable article, user, and question counts; each passage has 150 to 300 readable words; every article has a summary, `image_description`, and Thai translations; each article has 3 to 5 MCQ, 2 SA, and 1 LA question; the live detail response carries the image description and translations; the question endpoints return non-empty arrays; word records keep the `{ vocabulary, definition }` shape; and every demo login returns 200. Require browser evidence for the child lesson page defects: no raw `selectType.types.*` keys and no console errors from the fixed endpoints.

The media part of AC-1 stays a human gate. A `[b] deferred:pm` task asks for two files in `apps/reading-advantage/public/demo-lesson/`: `cover.webp` and one short lesson audio file that matches a timepoint file in the demo article. Use files already in the repository or free local generation; Daniel supplies or approves anything else.

### FR-3: Server-owned XP

No endpoint that stays accepts an XP amount from the browser. The server accepts raw evidence only. Define one validated contract per controller family before Red.

**Game controllers.** Reuse `gameCompletionInputSchema` in `packages/domain/src/games/schema.ts` and `calculateGameXP` in `packages/domain/src/games/xp.ts`. The schema is `.strict()` and rejects `xp` and `totalScore`. Required fields and units: `gameType` from `gameTypeEnum`; `difficulty` from `gameDifficultyEnum`; `score` integer at least 0; `accuracy` fraction from 0 to 1, not a percent; `correctAnswers` integer at least 0; `totalAttempts` integer at least 0; `duration` integer milliseconds at least 0; `victory` boolean; `idempotencyKey` a UUID; `clientTimestamp` integer milliseconds; optional `challengeRunId` UUID; optional `metadata`. Check that `accuracy` agrees with `correctAnswers / totalAttempts` within 0.01, and that `correctAnswers <= totalAttempts`. Award `calculateGameXP` capped at 10. A duplicate `idempotencyKey` returns HTTP 200 with `duplicate: true` and zero new XP, per `gameCompletionResultSchema`. Map the nine legacy clients as follows: `magic-defense`, `rpg-battle`, `castle-defense`, `dragon-flight`, `wizard-zombie`, `rune-match`, `enchanted-library`, `potion-rush`, and `dragon-rider` each send its controller id as `gameType` (the `wizard-zombie` controller uses `wizard-vs-zombie`), `score` from the raw game score, `accuracy` as a fraction, `correctAnswers` and `totalAttempts` as counts, `duration` in milliseconds, `victory` as the win flag, a fresh UUID as `idempotencyKey`, and `Date.now()` as `clientTimestamp`. Update every in-repo client of those nine controllers.

**Flashcard savers.** Accept `results` as an array of `{ sentenceId | wordId, correct: boolean }`, `totalQuestions` as an integer from 1 to 100, `timeTaken` as integer milliseconds, and `difficulty` from `gameDifficultyEnum`. Completion is true when `results.length === totalQuestions` and every row has a boolean `correct`. Reject `xpEarned` and `totalScore`. Every referenced sentence or word must belong to the signed-in user; otherwise return HTTP 400 and award 0. Call `xpForActivityType` with the matching type and the completion flag. Use the existing `UserXpEarned` values in `components/models/user-activity-log-model.ts`: cloze 2, sentence ordering 5, word ordering 5, sentence flashcards 15. A repeat for the same user, type, and target returns HTTP 200 with zero new XP.

**Question and story LAQ rating.** Accept an integer `rating` from 1 to 5 as evidence. Reject a client XP amount. Award `UserXpEarned.LA_Question` (5) or `UserXpEarned.Chapter_Rating` (10) through `xpForActivityType`. A rating outside 1 to 5 returns HTTP 400 and 0 XP.

**Activity log.** Accept `activityType`, `targetId`, and `completed`. Verify the target exists before credit. Keep `pending-level-test-assessment` reserved for the level test. An unknown target returns HTTP 400 and 0 XP. Call `xpForActivityType`.

Rate limit awards per user and activity type with `createPostgresRateLimitStore` and `consumeRateLimit` from `@reading-advantage/auth`. Use 5 credits in a 15-minute window from `DEFAULT_RATE_LIMIT_CONFIG`. On breach, return HTTP 429 with `Retry-After` and 0 XP. These numbers are conservative and owner-adjustable.

Test cases per family: normal award returns HTTP 200 with the server XP; invalid evidence returns HTTP 400 with 0; a duplicate returns HTTP 200 with no second award; a sixth award in the window returns HTTP 429 with 0. Add one authority test per family. `rpg-battle-controller.ts` and `dragon-rider-controller.ts` destructure `const { xp } = body` today. The authority tests send `xp: 9999` to both and assert HTTP 400 with 0 XP. `checks/xp-client-contract.sh` scans every controller for destructured `xp`, `totalScore`, and `correctAnswers` fields and requires a listed reason for each field that stays. Update the in-repo clients so a legitimate game still works.

### FR-4: Proxy with a direct session check

Rename `apps/reading-advantage/middleware.ts` to `proxy.ts`. Read the session through `getSession(db, token)` from `@reading-advantage/auth`. `getSession` calls `validateSession(db, token)` in `packages/auth/src/session.ts`; mock that package in tests. Remove the self-fetch of `/api/auth/session`. Keep next-intl routing, the public page list, and the `/session`, `/csrf`, and `/signout` redirects. Do not export a `runtime` value; Next.js 16 defaults the proxy to the Node.js runtime.

Use a stable Jest behavioral entry point that loads `proxy.ts` after the rename and `middleware.ts` before it. The Red test fails on the session assertion, not on an import error. Cover these cases: no cookie, expired session, session lookup failure, role `USER` to role selection, missing level or XP to level test, each role redirect, locale preserved in redirects, and public routes passing to next-intl.

### FR-5: Gates that finish and comparable baselines

`check-types`, `test`, `lint`, and `build` finish for the app on the work machine. Record the initial result of all four gates in `baseline.md`, including tool failures. Use one failure-name file per gate: `gates/baseline-test.txt`, `gates/baseline-check-types.txt`, `gates/baseline-lint.txt`, and `gates/baseline-build.txt`. An empty file is a valid baseline. Do not require a literal `FAIL` string.

For each gate, save the command output as `gates/<gate>.log`, the child exit code as `gates/<gate>.exit`, and the new lines of the wrapper log as `gates/<gate>-wrapper.log`. The wrapper writes its `job ended exit <code>` line to `$HEAVY_RUN_LOG`, which defaults to `$HOME/.local/state/heavy-run.log`, and not to the command output. A gate "finishes" when that wrapper line matches the saved child exit, the exit is not an infrastructure code, and neither log holds an OOM-kill or hang-kill line. Infrastructure codes are 2, 64, 65, 70, 75, 76, 77, 78, 124, and 201, as documented in `heavy-run.sh`. Verify the summary marker in the command output: a Jest run summary, the final `tsc` diagnostics or clean exit, the ESLint summary or clean exit, or `Compiled successfully` or `Failed to compile` for Next build. Record the `ignoreBuildErrors: true` setting beside the build baseline.

The app build asks for an 8192 MB Node heap, while the wrapper default scope is 6G. Run the build gate with the documented wrapper option `HEAVY_MEMORY_MAX=8G`; the caller heap value stays in `NODE_OPTIONS` in `package.json`. If a baseline gate did not finish, record `TOOL-FAILURE` with the reason, apply the resource remedy, capture a fresh baseline, and compare the final gate against that fresh baseline. Never claim a regression pass from an unfinished baseline.

Compare a final gate by subset: every failure name in the final file must occur in the baseline file. A disappeared failure is a pass. A new failure blocks the phase. Use `checks/subset.py`; do not use `diff -u`.

Every command in the plan runs from the worktree root. Check, gate, and artifact paths carry the full prefix `measure/tracks/reading_standard_base_20261126/`.

When the diff changes `packages/domain/**` or `packages/game-contracts/**`, also run `HEAVY_PRIORITY=p1` with the `games-test` gate from `plan.md` and save its log. The workspace filter is `vocabulary-games`, the package name of `apps/advantage-games`.

Run each heavy command through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh`, in the foreground, one at a time.

### FR-6: Surface list

List every page, route, and controller of `apps/reading-advantage`. Give each row one decision: `keep`, `remove`, or `replace:N` with N between 2 and 8. Retained means `keep` or `replace:N`; `remove` is excluded. Store the list in the track folder. The check rejects duplicate paths, missing paths, and unknown decisions. The retained routes and controllers are the independent source for the XP endpoint inventory in FR-3. The list drives the later phases.

### FR-7: Recorded decisions

Record the answers to D1 to D16 in `decisions.md` in the track folder. Take the recommended answer from the approved plan for each decision except D3 and D9. For D3 write: open: the Mastery Advantage session decides, asked through the PM. For D9 write: learners with no school use one reserved school row; new public sign-up closes until shared_accounts_20261009 is built. Check each answer against `checks/decisions-reference.md`, a fixed copy of the approved answers. Prove the check rejects a bad fixture with one answer removed.

## Non-Functional Requirements

- NFR-1: All new prose follows ASD-STE100.
- NFR-2: No new dependency, no paid generation, and no major framework upgrade.
- NFR-3: Unit tests mock the DB layer. The seed checks use an isolated local demo database and a local server lifecycle.
- NFR-4: Commit with explicit pathspecs only. Do not use `git add -A`.
- NFR-5: Do not add hashing for provenance. Use tests and commit identity.

## Lane

This track uses the light classic Measure lane for a single Reading lane (decision D14). P1, P2, and P4 use author work plus one reviewer check. Each phase keeps a Red task before the Green task.

FR-3 is a security change. It uses the heavier gates: Red authority tests before the fix, a Green fix, and an independent security review of the P3 diff. An independent correctness review also checks callers, contract shape, and test meaning. P3 reaches phase acceptance only with zero High or Critical findings.

Accepted deviation: this track runs in the named worktree `/home/daniebo/Desktop/rama-worktrees/reading-standard-base`. The catalog calls for one shared master tree. The PM accepted this worktree; do not create a second worktree.

Gates chosen: spec review before Red; authority tests per controller family in P3; `test`, `check-types`, `lint`, and `build` after P4; final acceptance before closeout. The media ask in FR-2, the review deploy, the lesson page browser check, and the QA track closeout are human gates with `deferred:pm`. These gates are the lightest set that covers the XP trust boundary and leaves paid generation and deployment with the PM.

## Acceptance Criteria

These are the five criteria of Phase 1 in the approved plan.

1. The review URL serves the monorepo build with the demo seed. The lesson page shows the image, audio, translation, and questions.
2. No endpoint accepts an XP amount from the browser. An authority test proves it for each controller family.
3. `check-types`, `lint`, `test`, and `build` finish for the app, with the failures listed by name.
4. Every surface has a decision in the surface list.
5. The team did the review deploy. No production change.

AC-1 media and AC-5 deploy wait for the two `deferred:pm` tasks. AC-2, AC-3, and AC-4 are agent-verifiable.

## Out of Scope

- Deployment, any `gcloud` call, and any production traffic change. The config, the local image build, the local start check, and a dry-run review of the config are in scope.
- Paid media generation and any change to the two child specs.
- Implementation of phases 2 to 8 and any content authoring beyond the demo seed.
- Mastery Advantage content, the re-cut level map, and Primary code changes.
- Push, merge, and public dates.
