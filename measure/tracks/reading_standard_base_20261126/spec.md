# Specification: Reading Standard Base

Track ID: `reading_standard_base_20261126`. Type: feature. Program: Reading Advantage. App: `apps/reading-advantage`.

## Overview

Daniel approved all eight phases of the Reading app upgrade on 2026-11-26. This track opens Phase 1. The source is `/home/daniebo/Desktop/handoff/2026-11-26-reading-app-upgrade-plan.md`, sections 1, 5, and 6. Phase 1 establishes the base. Phases 2 to 8 replace journeys in later tracks.

The work runs in the worktree on branch `reading/standard-base`. Production stays untouched. No push, no `gcloud` call, and no traffic change occur in this track.

This spec uses a classic FR list. Phase 1 is foundation work with five fixed acceptance criteria. The parent request names those criteria as the source of truth.

## Functional Requirements

### FR-1: Review build configuration and image

`apps/reading-advantage/cloudbuild.yaml` builds a `./web` context that does not exist. Change the build to use the repository root and `apps/reading-advantage/Dockerfile`. The current Dockerfile runs `npm ci`, copies a missing `prisma/` directory, and runs the root build. Rewrite it on the pnpm workspace pattern of `apps/storytime/Dockerfile` and `apps/primary-advantage/Dockerfile`: `node:22-alpine`, Corepack with pnpm 11.8.0, `turbo prune reading-advantage --docker`, `pnpm install --frozen-lockfile`, `pnpm turbo run build --filter=reading-advantage`, and a standalone runner on port 8080. Set `output: "standalone"` in `apps/reading-advantage/next.config.ts`. Do not bake secrets into the image.

Add `apps/reading-advantage/cloudbuild-review.yaml` on the Storytime pattern. It holds one build step and one push step. It holds no deploy step, no `gcloud` action, and no service runtime environment. `DOCKER_BUILDKIT=1` is a build-time flag on the build step; it is not a service runtime flag. Tag the review image `reading-advantage-review:$BUILD_ID` in the `primary-advantage-repo` registry. That tag differs from the production tag `web/reading-advantage-web`.

Prove the image locally. Build it through `heavy-run.sh` with `docker build`, and then start the image and check an HTTP response. The build and the start check are local. They push nothing and call no cloud tool.

### FR-2: Close the two open QA tracks

Close `reading_qa_lesson_page_20260918` and `reading_qa_lesson_seed_20260918` inside this track. Fix the lesson page defects: question endpoint 500s, translate 404, activitylog 400, missing `selectType.types.*` keys, and missing graceful states. Fix the demo seed: the `xp_logs` crash, idempotency, readable passages, image descriptions, questions, and Thai translations. Preserve all demo logins.

The two child specs stay unchanged. The seed spec keeps `audio_url` null and permits empty `timepoints`. The image description is text, not an image file. No lesson cover image or lesson audio asset exists in the repository. Demo media must come from files already in the repository or from free local generation; paid generation needs a Daniel gate. The image and audio part of AC-1 is therefore a human gate. A `[b] deferred:pm` task asks for two files in `apps/reading-advantage/public/demo-lesson/`: one cover image and one short lesson audio file, each made locally or supplied by Daniel. No agent buys or generates paid media.

Define executable seed checks against an isolated demo database `reading_advantage_demo_review` on local port 5432. Map each child acceptance criterion to a check: seed exit 0 twice with stable counts, every article with passage, summary, image description, and Thai translation, 3 to 5 MCQ plus 2 SA plus 1 LA question per article, non-empty question endpoints, and all demo logins returning 200.

### FR-3: Server-owned XP

No endpoint that stays accepts an XP amount from the browser. The server accepts raw evidence only. Define one contract per controller family before Red:

- **Game controllers:** accept `correctAnswers`, `totalAttempts`, `accuracy`, `victory`, and `duration`. Reject `xp` and `totalScore`. Check that `accuracy` agrees with `correctAnswers / totalAttempts`. Reuse `calculateGameXP` in `packages/domain/src/games/xp.ts`; cap at 10 XP per completion. Update the in-repo game clients to send the raw fields.
- **Flashcard savers:** accept `results` or `correctAnswers`, `totalQuestions`, and `timeTaken`. Reject `xpEarned` and `totalScore`. Call `xpForActivityType` in `apps/reading-advantage/server/controllers/user-controller.ts` with the matching type. Use the existing `UserXpEarned` values in `components/models/user-activity-log-model.ts`: cloze 2, ordering 5, sentence flashcards 15. Cap at the matching enum value.
- **Question and story LAQ rating:** accept an integer `rating` from 1 to 5 as evidence. Reject a client XP amount. Award `UserXpEarned.LA_Question` (5) or `UserXpEarned.Chapter_Rating` (10) through `xpForActivityType`. Reject a rating outside 1 to 5 with HTTP 400.
- **Activity log:** accept `activityType`, `targetId`, and `completed`. Verify the target exists before credit. Keep `pending-level-test-assessment` reserved for the level test. Reject an unknown target with HTTP 400. Call `xpForActivityType`.

Rate limit awards per user and activity type with `createPostgresRateLimitStore` and `consumeRateLimit` from `@reading-advantage/auth`. Use 5 credits in a 15-minute window. The values come from `DEFAULT_RATE_LIMIT_CONFIG` in `packages/auth/src/rate-limit.ts`. On breach, return HTTP 429 with `Retry-After`. These numbers are conservative and owner-adjustable.

Add one authority test per family. Each test sends a forged XP field or an unknown target and asserts the server value or the rejection. Keep a legitimate client working after the contract change.

### FR-4: Proxy with a direct session check

Rename `apps/reading-advantage/middleware.ts` to `proxy.ts`. Read the session through `getSession(db, token)` from `@reading-advantage/auth`. `getSession` calls `validateSession(db, token)` in `packages/auth/src/session.ts`; mock that package in tests. Remove the self-fetch of `/api/auth/session`. Keep next-intl routing, the public page list, and the `/session`, `/csrf`, and `/signout` redirects. Do not export a `runtime` value; Next.js 16 defaults the proxy to the Node.js runtime.

Use a stable Jest behavioral entry point that loads `proxy.ts` after the rename and `middleware.ts` before it. The Red test fails on the session assertion, not on an import error. Cover these cases: no cookie, expired session, session lookup failure, role `USER` to role selection, missing level or XP to level test, each role redirect, locale preserved in redirects, and public routes passing to next-intl.

### FR-5: Gates that finish

`check-types`, `test`, `lint`, and `build` finish for the app on the work machine. Record the initial result of all four gates in `baseline.md`, including tool failures. Use one comparable failure-name file per gate: `gates/baseline-test.txt`, `gates/baseline-check-types.txt`, `gates/baseline-lint.txt`, and `gates/baseline-build.txt`. A clean file is valid; do not require a literal `FAIL` string.

A gate "finishes" when the wrapper emits a `job ended exit <code>` line, the exit code is not an infrastructure code, and the log has no OOM-kill or hang-kill line. Infrastructure codes are 2, 64, 65, 70, 75, 76, 77, 78, 124, and 201, as documented in `heavy-run.sh`. A child exit from Jest, `tsc`, ESLint, or Next build is a finished gate. The test log must hold a Jest run summary; the type log must hold the final `tsc` diagnostics or a clean exit; the lint log must hold the ESLint summary or a clean exit; the build log must hold `Compiled successfully` or `Failed to compile`. Record the exit code and the output for each gate. Record that `next.config.ts` keeps `ignoreBuildErrors: true` in Phase 1.

Run each heavy command through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh`, in the foreground, one at a time.

### FR-6: Surface list

List every page, route, and controller of `apps/reading-advantage`. Give each row one decision: `keep`, `remove`, or `replace:N` with N between 2 and 8. Store the list in the track folder. The check rejects duplicate paths, missing paths, and unknown decisions. The list drives the later phases.

### FR-7: Recorded decisions

Record the answers to D1 to D16 in `decisions.md` in the track folder. Take the recommended answer from the approved plan for each decision except D3 and D9. For D3 write: open: the Mastery Advantage session decides, asked through the PM. For D9 write: learners with no school use one reserved school row; new public sign-up closes until shared_accounts_20261009 is built.

## Non-Functional Requirements

- NFR-1: All new prose follows ASD-STE100.
- NFR-2: No new dependency, no paid generation, and no major framework upgrade.
- NFR-3: Unit tests mock the DB layer. No real Postgres is needed for unit tests. The seed checks use an isolated local demo database.
- NFR-4: Commit with explicit pathspecs only. Do not use `git add -A`.
- NFR-5: Do not add hashing for provenance. Use tests and commit identity.

## Lane

This track uses the light classic Measure lane for a single Reading lane (decision D14). P1, P2, and P4 use author work plus one reviewer check. Each phase keeps a Red task before the Green task.

FR-3 is a security change. It uses the heavier gates: Red authority tests before the fix, a Green fix, and an independent security review of the P3 diff. An independent correctness review also checks callers, contract shape, and test meaning. P3 reaches phase acceptance only with zero High or Critical findings.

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
