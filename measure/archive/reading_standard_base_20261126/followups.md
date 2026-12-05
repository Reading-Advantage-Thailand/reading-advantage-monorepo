# Follow-up Items: Reading Standard Base, Phase P4

- Date: 2026-12-02
- Track: reading_standard_base_20261126
- Owner: Monorepo orchestrator (Reading lane)
- Reason for this file: `measure/tech-debt.md` keeps one pointer row because its own header caps it at 50 lines.

No item below blocks the P4 acceptance or the review deploy. Each item names the source record, the gap, and the next step.

## P4.8a and P4.8b adversarial gaps

Source: `measure/runs/reading_standard_base_20261126/adversarial-testing-7d569f2.json` (status pass).

| Id | Gap | Next step |
|----|-----|-----------|
| F1 | The entry tests exercise the migration helpers, not the entry script. The count-guard and identity-guard integration mutants pass all 36 database tests. | Add an entry-script integration test of `packages/db/scripts/review-migrate.ts`. |
| F2 | The runbook tests detect a changed role attribute, but not a replaced final verification statement in section 6.0. | Add a committed assertion runner for the 6.0 setup SQL final check. |
| F3 | The explicit production-target rejection mutant passes all 36 database tests. The independent leftover-name guard still rejects those targets. | Add distinct assertions for each target-name validation stage. |
| F4 | The APK route tests pass all 84 tests when the response omits `completionId`. | Add a route receipt-body assertion for `completionId`. |
| F5 | The 6.0 proof scripts print results for inspection. An exit-code check on the shell script alone does not prove every stated assertion. | Make the 6.0 proof script exit machine-enforced. |

## P4.8c adversarial gaps

Source: `measure/runs/reading_standard_base_20261126/adversarial-testing-650d8a1.json` (status pass).

| Id | Gap | Next step |
|----|-----|-----------|
| F1 | The reset effect on index change (`apps/reading-advantage/components/questions/mc-question-card.tsx:604-607`) has no test of its own. Its removal passes all 9 P4.8c tests. | Add a test that changes the index without the next-button reset. |
| F2 | The cross-user xp-logs test gives the session user and the route user the same value. A join scoped to the session user passes all 9 tests. | Add a fixture with different session and route users, and assert the collected activity conditions. |

## Review B findings

Source: `measure/runs/reading_standard_base_20261126/review-b-650d8a1.json` (status pass).

| Id | Gap | Next step |
|----|-----|-----------|
| N1 | The cross-user xp-logs test gives the session user and the route user the same value (`apps/reading-advantage/__tests__/controllers/user-xp-logs-cross-user-red.test.ts:137,141`). | Add a staff-request fixture for xp-logs. |
| N2 | `packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts` does not assert section 10.1 of `review-deploy.md`. | Add a committed test for runbook section 10.1. |

## P5.0 Review B residual Nits

Source: `measure/runs/reading_standard_base_20261126/review-b-d49c16a-p50.json` (status pass).

| Id | Gap | Next step |
|----|-----|-----------|
| F4 | A missing configuration returns 503 without clearing the OAuth cookies (`packages/api/src/routes/auth/google.ts:103-106,175-177`). No provider call or session occurs. The cookies expire after ten minutes. | Clear `oauth_state` and `oauth_code_verifier` in the 503 response. |
| F6 | Full login timing equivalence is unproven (`packages/api/src/routes/auth/login.ts:173-179,190-203`). An email-shaped identifier that is a username skips the email lookup. A known alias runs one more canonical rate check. The unknown-email test counts direct select calls only. | Add a timing or response-equivalence test for known and unknown email identifiers. |

## P5.3 Review A r4 follow-up

Source: `measure/runs/reading_standard_base_20261126/review-a-3008a10-p53.json` (status pass).

| Id | Gap | Next step |
|----|-----|-----------|
| F11 | `tables.ts:136-140,174-183`: an unmapped chapter-shaped key (`<id>_<digits>`) is treated as certainly a story key only for `CHAPTER_READ` and `CHAPTER_RATING`. A chapter-shaped `SA_QUESTION` or `LA_QUESTION` reference with no mapped story can stay unchanged. The shape alone does not prove a story reference. Row counts and per-user XP sums do not catch it, and an MCQ smoke test does not open SA or LA history. | P5.5 check: count `user_activity.target_id` and `xp_logs.activity_id` values that are chapter-shaped and name no mapped story (0 expected), and open one migrated SA and one LA history if such rows exist. Tech debt, not a Green defect. |

## P5.5 rehearsal follow-ups

Source: `rehearsal-p55.md`, rounds 2 and 3.

| Id | Gap | Next step |
| --- | --- | --- |
| F-I | 141 users carry an empty-string `license_id`. The transform nulls them like a missing license, and the report line prints a blank id for them (cosmetic). | Print `(empty)` for a blank id and count the empty-string users apart from the missing-license ids. |
| F-H | A transform rerun reads the existing target rows and needs a large Node heap (`NODE_OPTIONS=--max-old-space-size=8192`; the default heap ran out of memory). The runbook command sets the option. | Stream or page the existing-row comparison so the default heap suffices. |

## P5.6a Review B r2 nits

Source: `measure/runs/reading_standard_base_20261126/review-b-50c5a1f-p56a.json` (status pass).

| Id | Gap | Next step |
|----|-----|-----------|
| F7 | The unique-violation catch maps to success even when the rating was not stored. | Make the rating insert an upsert. |
| F8 | No test reaches the catch branch that maps a unique-violation race to a normal result. | Add a test that reaches the catch branch. |

## P5.6c Review B r2 nits

Source: `measure/runs/reading_standard_base_20261126/review-b-7948a3f-p56c.json` (status pass).

| Id | Gap | Next step |
|----|-----|-----------|
| F14 | The unique-violation catch read-back selects only the row id, so a row with no rating counts as stored. Near-unreachable (upsert cannot raise the rating-key error; the ledger insert sits under the user row lock with a prior check). | Select details.rating and require a positive value. |
| F16 | `writeActivityRecord` reads the row then updates it as two statements. A reopen POST that reads just before submitRating commits can write back details without the new rating. Small window (requires reopening during the submit). | Use one jsonb merge update, or lock the row in a transaction. |
| F13 | Carried, unchanged: `verifyActivityTarget` accepts a bare chapters.id uuid but `canonicalChapterTarget` returns null without an underscore, so the route answers 400. Fail-closed; no client sends that form. | None (fail-closed by design). |
| F5 | Carried, unchanged: `readServerArticle` checks existence only, not published, isPublished, isDraft, or isApproved. | None (deferred: no task claims publish gating). |
| F6 | Carried, unchanged: `rateArticle` (question-controller.ts:1261-1301) has no article existence check and no route imports it. | None (deferred: outside the rating-popup path). |
| F8 | Partly closed: the unique-violation catch now has two mock-transaction tests; a real race on the update branch is still untested because the fake serializes submits. | None (accepted test gap). |

## P5.7 cutover follow-ups

| Id | Gap | Next step |
|----|-----|-----------|
| F4-ABS | Tag-URL smoke cannot cover flows that build absolute `NEXT_PUBLIC_BASE_URL`/`NEXT_PUBLIC_APP_URL` self-calls (they reach the public host). Server: `utils/fetch-data.ts`, `lib/fetchMoreArticles.ts`, `lib/classroom-utils.ts`, `actions/flashcard.ts`, `actions/pratice.ts`, server pages (schooldashboard, class-roster, create-new-student, admin, reports, passages), OAuth callbacks. Client (baked at build): `useClassroomActions`, `classroom-store`, `user-role-management`, `handle-article`, teacher/admin/dashboard components, `create-firestore-service`. | After the cutover, replace absolute self-calls with direct domain calls or relative URLs. Until then the post-move smoke (runbook step 11) covers them with the rollback ready. |

## P5.7 acceptance remediation follow-ups (Review B r2, recorded per orchestrator routing)

| Id | Gap | Next step |
|----|-----|-----------|
| F22 | Record drift in `production-deploy-plan.md` (Review B r2; recorded, not fixed, per routing). Stale at audit HEAD: the line 17 table row says the Dockerfile has no `ARG` (P5.6b added `ARG`/`ENV NEXT_PUBLIC_BASE_URL`; the no-secret half still holds); section 2 (lines 24-33) names the legacy file at `apps/reading-advantage/cloudbuild.yaml`, which P5.6b renamed to `cloudbuild.legacy.yaml`; line 63 still calls `cloudbuild-web.yaml` a follow-up task although the file exists; section 8 keeps P1 open (P5.6a merged long ago), C2/C3 as "to be tasked" (both done in P5.6b); section 7 step 4 still signs in two synthetic users (the runbook step 9 uses the dedicated smoke user); the traffic pin stays conditional ("if the service follows the latest revision") although PV-2 answered `latestRevision: true`. | Refresh the stale lines when the plan is next touched for content. |
| F23 | Data-boundary notes (Review B r2; runbook notes added, behavior unchanged per routing). Legacy writes after the export never reach v2 (the write gap makes the export the cutoff; step 7 compares only with the export). On rollback the v2 dump runs before traffic returns to the legacy revision, preserving post-move v2 writes for later analysis (step 12). The reviewer suggested moving traffic first and then dumping; the current order stands so the dump captures the failing revision's exact state. | Keep the order; revisit only if a rollback dump proves too slow. |
| F25 | Chapter rating route writes aggregates from an unvalidated body (`stories-controller.ts:653-713` rounds `data.rating` without a range check, overwrites `chapters.rating`, and adds 1 to `userRatingCount` on every call), so one user can skew a chapter and story average by repeating calls. The F15 fix covers `ARTICLE_RATING` only. | Clamp chapter ratings to integers 1 to 5 (or reuse the article-rating validator) and make repeats idempotent per user. |
| F31 | Whole-star dialog is shared with chapter ratings (Review B r3; noted, not changed, per routing). The dialog now sends integers 1 to 5 everywhere it appears, including chapter ratings; the chapter route still rounds to quarters and the read-only average still shows halves. The article average (`rating.ts:257-263`) ignores stored x.5 article values. | No code change; state the chapter behavior to the owner at sign-off. |

## Notes

- Review A N1 (the stale Next.js 16.4.1 line in `plan.md:437`) was corrected on 2026-12-02.
- Review A N4 and Review B N3 name the same fake-scoping weakness. A stronger cross-user fixture fixes both.
- Review A N3 (no test for a response object that changes after the first mount) is not routed here. It stays in the review record.
