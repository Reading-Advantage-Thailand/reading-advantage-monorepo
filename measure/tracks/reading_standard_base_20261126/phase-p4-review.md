# Phase P4 review deploy record (P4.8, P4.8a, P4.8b)

Date: 2026-12-02
Runner: PM (the PM ran every `gcloud` and browser step; no agent called `gcloud`).
Recorded by: the record role, run 7029, from the PM transcript and the PM summary of 2026-12-02.

Verdict: Pass. The final review revision runs app SHA `c2330c2271fb060b7c14cb7bdebb2dbeaffb0e94`. Every browser item passes on round 2. Production did not change.

The review service URL is not recorded here. The repository is public, and the service is private. The URL is replaced by `<review-service-url omitted>` in the copied transcript.

## Evidence files

All paths are relative to this track folder.

- [PM transcript, round 1 and round 2](p48-evidence/p48a-transcript.md)
- [Browser evidence, round 1](p48-evidence/evidence-round1.md) (item 5 failed at `f687dc627`; the findings F1, F2, F3 led to P4.8b)
- [Browser evidence, round 2](p48-evidence/evidence-round2.md) (the check at `c2330c2`)

The screenshots and scripts stay outside the repository in `/home/daniebo/review-p48/s9/` (round 2: `s9/round2/`). The plan does not require a screenshot in the track folder. No password, token, or cookie value is in any copied file. The copied files were checked with a grep for password, secret, token, bearer, and connection-string patterns.

## Deployed state

| Item | Value |
|---|---|
| Deployed app SHA | `c2330c2271fb060b7c14cb7bdebb2dbeaffb0e94` (P4.8b Green remediation) |
| Record commits after the app SHA | `measure/` only (runbook section 10.1 proves the later commits touch only `measure/`) |
| Migration change since the review DB migration | None. The diff lists only the Red test file `packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts`. The migrate job did not run in section 10. |
| Migrate image | Cloud Build `af7b6ada-df68-48c0-92bd-3807aa4d9389`, SUCCESS, from `MIGRATE_SHA` `b648e88ebc1dbf62aadc93580764af4599b5c06d`, digest `sha256:7dcd9a669e96691b0d333e9c906ff29b7b31b9b08b1e29722a8e7cfc53627406` |
| First review image (round 1) | Cloud Build `292d9a91`, revision `reading-advantage-review-00002-nrf`, subject SHA `f687dc627717dc8d60c739c00582d1d6c49330c2` |
| Final review image | Cloud Build `3da666c0-cd33-4c4b-8707-bc54f930ee84`, SUCCESS, digest `sha256:61a379d02cff175e0ecb0bd45e521343633815303a503e704e8730dcf593687b` |
| Final review revision | `reading-advantage-review-00003-425`, 100 % of traffic |
| Access | Private. `roles/run.invoker` members: `[]`. No `allUsers`, no `allAuthenticatedUsers`. Every `run.app` request carried an identity token. |
| Node runtime | The Dockerfile base and runner stages are `node:22-alpine`; the build log of `292d9a91` shows `FROM docker.io/library/node:22-alpine@sha256:1314fb30...`. The final image uses the same Dockerfile. |
| Production service | `reading-advantage-web-00794-sdj`, 100 % of traffic, URL unchanged. Compared with the preflight record before and after section 10. The diff is empty. |
| Production SQL | Unchanged: 14 databases and the existing users, plus `reading_advantage_demo_review` and `reading_review_runtime` (P4.8) and `pm_review_admin` (P4.8a). No object in the review database belongs to a production role. |

## P4.8a: review database without the production audit-owner role

Evidence: [PM transcript](p48-evidence/p48a-transcript.md), sections 6.0 to 6.3.1.

- 6.0 setup: Pass. Admin login `pm_review_admin` (not a superuser; a fresh random password each run, never kept). The SQL ran as one transaction. After the run: `review_audit_owner` and `review_queue_runtime` exist. The review login holds exactly one membership row (`review_audit_owner`, admin f, inherit f, set t). The `prod_roles` list was extended with the production database owners. The PM did not revoke `PUBLIC CONNECT`; that is a separate decision.
- 6.1 and 6.2: Pass. `MIGRATE_SHA` `b648e88eb`. The six-path diff check, the later-commits-only-`measure/` check, the archive size check, and the path list check all pass. Cloud Build `af7b6ada` SUCCESS.
- 6.3.0 empty-database check: Pass. Database `reading_advantage_demo_review`, user `reading_review_runtime`, 0 public tables, empty ledger table.
- 6.3.1 job: Pass. Execution `reading-advantage-review-db-migrate-cw7rf` exit 0. The first log line shows counts 13 (`durableJobAuditOwner`) and 6 (`durableJobQueueRuntime`). Seeds ran: 8 demo users and 8 credential logins. After the run: 77 ledger rows, 164 public tables, 25 demo-lesson articles, 28 users. Object owners are `reading_review_runtime` and `review_audit_owner`, and the extension functions belong to `cloudsqladmin`. No object belongs to a production role.

## Authenticated curl (runbook section 7): Pass

Evidence: [PM transcript](p48-evidence/p48a-transcript.md), section 7.

- 7.1: `/en/auth/signin` with an identity token returns 200 and the sign-in marker. Without the token it returns 403.
- 7.2: the login as `demo-student-b1` returns 200 and an HttpOnly cookie. `/api/auth/session` returns 200. `/api/v1/articles` returns 200. The detail of article `395cb390-ad91-4bf4-9ade-bce1223f0dee` returns 200 with topic `demo-lesson`.
- The runbook fix (login by `users.username`) went into `review-deploy.md` in P4.8b.

## Browser evidence per item

Round 1 ran on `reading-advantage-review-00002-nrf` ([round 1 evidence](p48-evidence/evidence-round1.md)). Round 2 ran on `reading-advantage-review-00003-425` ([round 2 evidence](p48-evidence/evidence-round2.md)). The browser was headless Chromium through the `gcloud run services proxy`; the session cookie was `Secure` and `HttpOnly`.

| Item | Result | Evidence |
|---|---|---|
| Sign-in | Pass (round 1 and round 2) | Demo students `b1`, `a2`, and `c1` each sign in through the form. `/api/auth/session` returns 200. |
| Image | Pass | The cover `/demo-lesson/cover.webp` returns 200 with `naturalWidth=640` on both seeded articles (round 1, item 4). |
| Audio | Pass | Article `8d82198b-354d-4a7f-8c7d-af3fa143a1cb` ("Article 1: Fiction Sample"). `/demo-lesson/demo-lesson-1.mp3` returns 206; `play()` resolved; current time moved (round 2: 0.77 s, no error). The Mystery article `395cb390` has no seeded narration by seed design; the runbook now uses the Fiction article. |
| Translation | Pass | The Thai locale page shows the Thai sentence line from the stored `translatedPassage`; no assistant call ran. The quality of the Thai text is for Daniel to check. |
| Questions | Pass | 0 raw `selectType.types.*` keys on the read and lesson pages in `en` and `th`. The MCQ card opens with 5 seeded questions (`mystery: Where does the bus stop?`). |
| Signed-in game completion | Pass (round 2, after F1 and F2) | See below. |
| Start-then-answer | Pass (round 1 and round 2) | See below. |
| Node runtime | Pass | `node:22-alpine` in the base and runner stages. |
| Unchanged production traffic | Pass | See the deployed state table. |

### Signed-in game completion (round 2, student `demo-student-a2`)

- Magic Defense reached Victory 6/6 with `Confirmed XP 10`.
- `POST /api/v1/apk/complete` returned 200 `{xpEarned:10, duplicate:false, completionId:"cf332043-..."}`. The page shows no "The game-progress response is invalid." text and no "Retry save" button (fixes F1).
- The header and `users.xp` both rose from 34326 to 34336 (+10), once, without a page reload (fixes F2).
- The retry returned 200 `{duplicate:true, xpEarned:0}`. `users.xp` stayed at 34336.
- Round 1 at `f687dc627` failed this item: F1 the strict client schema rejected `completionId`, and F2 the route did not add the award to `users.xp`.

### Start-then-answer (round 2, "Article 1: Fiction Sample")

- Start ("Start Writing"): 200, `xpEarned:0` (stored as `completed:false`).
- Paid answer: 200 `{xpEarned:3, duplicate:false}`; `users.xp` went from 34336 to 34339.
- Retry with the same answer: 200 `{duplicate:true, xpEarned:0}`; `users.xp` stayed at 34339.
- Round 1 on article `395cb390` gave the same pattern (56970 to 56973, then stable).
- Note, not a failure: on the article path the header XP updates after the rating step, not right after the answer save. The API rise is proven. `measure/tech-debt.md` records a row for it.

### XP logs (fixes F3)

`GET /api/v1/users/<id>/xp-logs` returned 200 for `a2` (the entries `GAME_COMPLETION` 10 and `SA_QUESTION` 3 each appear once), for `b1` (500 in round 1), and for `c1`. The retries added no ledger entry.

## Review database rows written by the browser runs

- Round 1, `demo-student-b1`: one quiz Start, one SA Start, one paid answer, one retry, and one game completion.
- Round 2, `demo-student-a2`: one game completion and its retry; one Start, one answer, and one retry on Article 1.
- No row went to the production database.

## Closeout checks

- `python3 measure/tracks/reading_standard_base_20261126/checks/child-closeout.py` exits 0 with `child_closeout_failed=0`:

```
label=lesson-child plan=measure/tracks/reading_qa_lesson_page_20260918/plan.md
label=lesson-child fr=FR-1 mark=x sha=5400f37 result=pass
label=lesson-child fr=FR-2 mark=x sha=5400f37 result=pass
label=lesson-child fr=FR-3 mark=x sha=5400f37 result=pass
label=lesson-child fr=FR-4 mark=x sha=5400f37 result=pass
label=lesson-child fr=FR-5 mark=x sha=5400f37 result=pass
label=seed-child plan=measure/tracks/reading_qa_lesson_seed_20260918/plan.md
label=seed-child fr=FR-1 mark=x sha=cc22564 result=pass
label=seed-child fr=FR-2 mark=x sha=cc22564 result=pass
label=seed-child fr=FR-3 mark=x sha=cc22564 result=pass
label=seed-child fr=FR-5 mark=x sha=cc22564 result=pass
child_closeout_failed=0
```

- P4.9 (manual verification) stays open. It needs the owner answer in `phase-p4-verification.md`.

## Facts changed

None. This record changes no company-facing fact.
