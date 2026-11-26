# Specification: Reading Standard Base

Track ID: `reading_standard_base_20261126`. Type: feature. Program: Reading Advantage. App: `apps/reading-advantage`.

## Overview

Daniel approved all eight phases of the Reading app upgrade on 2026-11-26. This track opens Phase 1. The source is `/home/daniebo/Desktop/handoff/2026-11-26-reading-app-upgrade-plan.md`, sections 1, 5, and 6. Phase 1 establishes the base. Phases 2 to 8 replace journeys in later tracks.

The work runs in the worktree on branch `reading/standard-base`. Production stays untouched. No push, no `gcloud` call, and no traffic change occur in this track.

This spec uses a classic FR list. Phase 1 is foundation work with five fixed acceptance criteria. The parent request names those criteria as the source of truth.

## Functional Requirements

### FR-1: Review build configuration

`apps/reading-advantage/cloudbuild.yaml` builds a `./web` context that does not exist. Change the build to use the repository root and the app Dockerfile. Add `apps/reading-advantage/cloudbuild-review.yaml` on the Storytime pattern. The review config holds only a build step and a push step. It holds no deploy step, no secret, and no environment flag.

### FR-2: Close the two open QA tracks

Close `reading_qa_lesson_page_20260918` and `reading_qa_lesson_seed_20260918` inside this track. Fix the lesson page defects: question endpoint 500s, translate 404, activitylog 400, missing `selectType.types.*` keys, and missing graceful states. Fix the demo seed: the `xp_logs` crash, idempotency, readable passages, image descriptions, questions, and Thai translations. Preserve all demo logins.

### FR-3: Server-owned XP

No endpoint that stays accepts an XP amount from the browser. Cover the nine old game controllers, the flashcard result savers, the question and story LAQ rating endpoints, and the activity log path. Reuse `calculateGameXP` in `packages/domain/src/games/xp.ts` and `xpForActivityType` in `apps/reading-advantage/server/controllers/user-controller.ts`. Derive XP on the server. For game scores, validate raw answers and timings on the server. Verify the activity log target exists before credit. Apply a rate limit per user and activity type. Add one authority test per controller family.

### FR-4: Proxy with a direct session check

Rename `apps/reading-advantage/middleware.ts` to `proxy.ts`. Check the session through `@reading-advantage/auth` in the proxy. Remove the self-fetch of `/api/auth/session`. Keep the next-intl routing. Do not export a `runtime` value; Next.js 16 defaults the proxy to the Node.js runtime.

### FR-5: Gates that finish

`check-types`, `test`, `lint`, and `build` finish for the app on the work machine. Record a baseline with every failure listed by name. Run each heavy command through `/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh`, in the foreground, one at a time.

### FR-6: Surface list

List every page, route, and controller of `apps/reading-advantage`. Give each row one decision: `keep`, `remove`, or `replace in phase N` for N between 2 and 8. Store the list in the track folder. The list drives the later phases.

### FR-7: Recorded decisions

Record the answers to D1 to D16 in `decisions.md` in the track folder. Take the recommended answer from the approved plan for each decision except D3 and D9. For D3 write: open: the Mastery Advantage session decides, asked through the PM. For D9 write: learners with no school use one reserved school row; new public sign-up closes until shared_accounts_20261009 is built.

## Non-Functional Requirements

- NFR-1: All new prose follows ASD-STE100.
- NFR-2: No new dependency and no major framework upgrade.
- NFR-3: Unit tests mock the DB layer. No real Postgres is needed for unit tests.
- NFR-4: Commit with explicit pathspecs only. Do not use `git add -A`.
- NFR-5: Do not add hashing for provenance. Use tests and commit identity.

## Lane

This track uses the light classic Measure lane for a single Reading lane (decision D14). P1, P2, and P4 use author work plus one reviewer check. Each phase keeps a Red task before the Green task.

FR-3 is a security change. It uses the heavier gates: Red authority tests before the fix, a Green fix, and an independent security review of the P3 diff. An independent correctness review also checks P3 callers and contract shape. P3 reaches phase acceptance only with zero High or Critical findings.

Gates chosen: spec review before Red; authority tests per controller family in P3; `test`, `check-types`, `lint`, and `build` after P4; final acceptance before closeout. The review deploy and all browser checks against it are a human gate with `deferred:pm`. These gates are the lightest set that covers the XP trust boundary and leaves the deploy with the PM.

## Acceptance Criteria

These are the five criteria of Phase 1 in the approved plan.

1. The review URL serves the monorepo build with the demo seed. The lesson page shows the image, audio, translation, and questions.
2. No endpoint accepts an XP amount from the browser. An authority test proves it for each controller family.
3. `check-types`, `lint`, `test`, and `build` finish for the app, with the failures listed by name.
4. Every surface has a decision in the surface list.
5. The team did the review deploy. No production change.

## Out of Scope

- Deployment, any `gcloud` call, and any production traffic change. The config and a dry-run check are in scope.
- Implementation of phases 2 to 8 and any content authoring beyond the demo seed.
- Mastery Advantage content, the re-cut level map, and Primary code changes.
- Push, merge, and public dates.
