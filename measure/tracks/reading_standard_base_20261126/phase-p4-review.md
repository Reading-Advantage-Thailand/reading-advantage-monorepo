# Phase P4 review deploy record (P4.8, P4.8a, P4.8b, P4.8c)

Date: 2026-12-02
Runner: PM (the PM ran every `gcloud` and browser step; no agent called `gcloud`).
Recorded by: the record role. Run 7029 recorded rounds 1 and 2. Run 7158 recorded round 4. The source is the PM transcript and the PM summary of 2026-12-02.

Verdict: Pass. The final review revision `reading-advantage-review-00004-nkn` runs app SHA `056df364568be4aaeba3bb9e8abb4f7de1e99685` (Next.js 16.4.6). Every browser item passes on round 4. Production did not change.

The review service URL is not recorded here. The repository is public, and the service is private. The URL is replaced by `<review-service-url omitted>` in the copied transcript.

## Evidence files

All paths are relative to this track folder.

- [PM transcript, rounds 1 to 4](p48-evidence/p48a-transcript.md)
- [Browser evidence, round 1](p48-evidence/evidence-round1.md) (item 5 failed at `f687dc627`; the findings F1, F2, F3 led to P4.8b)
- [Browser evidence, round 2](p48-evidence/evidence-round2.md) (the check at `c2330c2`)
- [Browser evidence, round 4](p48-evidence/evidence-round4.md) (the check at `056df3645` on revision `reading-advantage-review-00004-nkn`)

Round 3 ran on revision `reading-advantage-review-00003-425` and recorded the finding F-R3.1. Its evidence file stays outside the repository in `/home/daniebo/review-p48/s9/evidence-round3.md`.

The screenshots and scripts stay outside the repository in `/home/daniebo/review-p48/s9/` (round 4: `s9/round4/`). The plan does not require a screenshot in the track folder. No password, token, or cookie value is in any copied file. The copied files were checked with a grep for password, secret, token, bearer, and connection-string patterns.

## Deployed state

| Item | Value |
|---|---|
| Deployed app SHA | `056df364568be4aaeba3bb9e8abb4f7de1e99685` (the P4.8c fix `612802e45` plus the master merge, Next.js 16.4.6) |
| Record commits after the app SHA | `measure/` only (runbook section 10.1 proves the later commits touch only `measure/`) |
| Migration change since the review DB migration | None. The diff lists only the Red test file `packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts`. The migrate job did not run in section 10 or in the section 10 rerun. |
| Migrate image | Cloud Build `af7b6ada-df68-48c0-92bd-3807aa4d9389`, SUCCESS, from `MIGRATE_SHA` `b648e88ebc1dbf62aadc93580764af4599b5c06d`, digest `sha256:7dcd9a669e96691b0d333e9c906ff29b7b31b9b08b1e29722a8e7cfc53627406` |
| First review image (round 1) | Cloud Build `292d9a91`, revision `reading-advantage-review-00002-nrf`, subject SHA `f687dc627717dc8d60c739c00582d1d6c49330c2` |
| Round 2 review image | Cloud Build `3da666c0-cd33-4c4b-8707-bc54f930ee84`, SUCCESS, digest `sha256:61a379d02cff175e0ecb0bd45e521343633815303a503e704e8730dcf593687b` |
| Round 2 and round 3 review revision | `reading-advantage-review-00003-425`, 100 % of traffic |
| Final review image (round 4) | Cloud Build `4017634b-4f28-47ca-abd3-9cb1f2ddb7dd`, SUCCESS, digest `sha256:3b201da5a738bc4d536bf61d6a36c778633778bc03aa4a17bf86d32dae5aae6d` |
| Final review revision | `reading-advantage-review-00004-nkn`, 100 % of traffic |
| Next.js build id | `dO4Yz_DaOhIytBonB5VBN` on the final revision (round 3 saw `s7MQefsWiFvtNKlGzSb07`) |
| Access | Private. `roles/run.invoker` members: `[]`. No `allUsers`, no `allAuthenticatedUsers`. Every `run.app` request carried an identity token. |
| Node runtime | The Dockerfile base and runner stages are `node:22-alpine`; the build log of `292d9a91` shows `FROM docker.io/library/node:22-alpine@sha256:1314fb30...`. The final image uses the same Dockerfile. |
| Production service | `reading-advantage-web-00794-sdj`, 100 % of traffic, URL unchanged. Compared with the preflight record before and after section 10 and before and after the section 10 rerun. The diff is empty. |
| Production SQL | Unchanged: 14 databases and the existing users, plus `reading_advantage_demo_review` and `reading_review_runtime` (P4.8) and `pm_review_admin` (P4.8a). No object in the review database belongs to a production role. |

## Section 10 rerun (2026-12-02, PM)

Evidence: [PM transcript](p48-evidence/p48a-transcript.md), section "Section 10 rerun and browser round 4".

- 10.1: Pass. `APP_SHA` `056df364568be4aaeba3bb9e8abb4f7de1e99685`. All seven checks pass. The migration diff lists only the Red test file `packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts`, so there is no migration change. No migration job ran.
- 10.2: Pass. The archive holds 159,365,301 bytes. Cloud Build `4017634b-4f28-47ca-abd3-9cb1f2ddb7dd` is SUCCESS. The image is `asia-southeast1-docker.pkg.dev/primary-advantage/primary-advantage-repo/reading-advantage-review:4017634b-4f28-47ca-abd3-9cb1f2ddb7dd`, digest `sha256:3b201da5a738bc4d536bf61d6a36c778633778bc03aa4a17bf86d32dae5aae6d`.
- 10.3: Pass. The review service runs revision `reading-advantage-review-00004-nkn` at 100 % of traffic. The `roles/run.invoker` members are `[]` (private). Production `reading-advantage-web-00794-sdj` serves 100 % of traffic and the before and after descriptions are identical. Production did not change.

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

Round 1 ran on `reading-advantage-review-00002-nrf` ([round 1 evidence](p48-evidence/evidence-round1.md)). Round 2 ran on `reading-advantage-review-00003-425` ([round 2 evidence](p48-evidence/evidence-round2.md)). Round 3 ran on `reading-advantage-review-00003-425` and found F-R3.1 (the evidence file stays outside the repository). Round 4 ran on `reading-advantage-review-00004-nkn` ([round 4 evidence](p48-evidence/evidence-round4.md)). The browser was headless Chromium through the `gcloud run services proxy`; the session cookie was `Secure` and `HttpOnly`.

| Item | Result | Evidence |
|---|---|---|
| Sign-in | Pass (rounds 1, 2, 3, and 4) | Demo students `b1`, `a2`, `c1`, and `b2` each sign in through the form. `/api/auth/session` returns 200. |
| Image | Pass (rounds 1, 3, and 4) | The cover `/demo-lesson/cover.webp` returns 200 with `naturalWidth=640` on both seeded articles (round 4: Fiction `8d82198b` and Mystery `395cb390`). |
| Audio | Pass | Article `8d82198b-354d-4a7f-8c7d-af3fa143a1cb` ("Article 1: Fiction Sample"). `/demo-lesson/demo-lesson-1.mp3` returns 206; `play()` resolved; current time moved (round 2: 0.77 s, no error). The Mystery article `395cb390` has no seeded narration by seed design; the runbook now uses the Fiction article. |
| Translation | Pass (rounds 1, 2, 3, and 4) | The Thai locale page shows the Thai sentence line from the stored `translatedPassage`; no assistant call ran. The quality of the Thai text is for Daniel to check. |
| Questions | Pass (round 4, after F-R3.1) | 0 raw `selectType.types.*` keys on the read and lesson pages in `en` and `th`. The MCQ card opens with 5 seeded questions. On round 4 the card holds on the answered question on both articles. |
| Signed-in game completion | Pass (rounds 2 and 4, after F1 and F2) | See below. |
| Start-then-answer | Pass (rounds 1, 2, and 4) | See below. |
| Node runtime | Pass | `node:22-alpine` in the base and runner stages. |
| Unchanged production traffic | Pass (section 10 and the section 10 rerun) | See the deployed state table. |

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

## Browser round 4 (revision `reading-advantage-review-00004-nkn`, app SHA `056df3645`)

Evidence: [round 4 evidence](p48-evidence/evidence-round4.md). The screenshots and the run record stay outside the repository in `/home/daniebo/review-p48/s9/round4/`. The student was `demo-student-b2` (Diana Davis (B2)). The proxy was on loopback. The service sends no response header that names the revision. The HTML carries the Next.js build id `dO4Yz_DaOhIytBonB5VBN`, and round 3 saw `s7MQefsWiFvtNKlGzSb07`.

| # | Check | Fiction (`8d82198b-...`) | Mystery (`395cb390-...`) |
|---|---|---|---|
| 1 | Cover image | Pass | Pass |
| 2 | Thai translation, 0 raw keys | Pass | Pass |
| 3 | Questions: hold on question 1, then a clean question 2 | Pass (wrong answer) | Pass (right answer) |
| 4 | Game completion once (Magic Defense) | Pass (one run) | |
| 5 | `GET /api/v1/users/<own id>/xp-logs` returns 200 | Pass (one run) | |

### Cover image and Thai translation

Both `/th/student/read/<id>` pages return 200. The cover `<img src="/demo-lesson/cover.webp">` has `naturalWidth 640` and `complete true` on both articles. The "แปล" button opens the Thai panel, and a click on a sentence shows its Thai line. Each passage has 15 sentences. The raw `selectType.types.*` key count is 0 after the translation and 0 after the quiz on both pages. The quality of the Thai text is for Daniel to check.

### Questions: F-R3.1 closed by P4.8c

Round 3 found F-R3.1 on revision `00003-425`. After the answer, the card moved to question 2 before the student pressed "คำถามต่อไป" and mixed the two questions. P4.8c (`612802e45`) holds the card on the answered question. Round 4 proves the fix on the final revision.

- Fiction, wrong answer: `POST .../questions/mcq/ab017a83-...` returns 200 `{"correct":false,"correctAnswer":"The hero returns home","xpEarned":0,"duplicate":false}`. The card holds on question 1 (`ab017a83-...`). It shows the correct answer and the student answer, marks option 2 red and option 1 green, and disables all 4 options.
- Mystery, right answer: `POST .../questions/mcq/3b50bd7c-...` returns 200 `{"correct":true,"correctAnswer":"Under a tile","xpEarned":2,"userXp":105483,"duplicate":false}`. The card holds on question 1 (`3b50bd7c-...`). It marks option 1 green, shows no red option, and disables all 4 options.
- The card state was read at 2 s and again at 6 s. Both reads are the same on both articles.
- After the "คำถามต่อไป" click, both cards show question 2 (`a84cb259-...` and `9e834069-...`). The card shows no result line, no red or green option, and all 4 options are enabled. The progress row keeps the mark for question 1.
- `users.xp` went from 105481 to 105483 (+2) after the Mystery answer. The wrong Fiction answer added 0 XP.

### Game completion and xp-logs on the final revision

- Magic Defense completion: `POST /api/v1/apk/complete` returns 200 `{"xpEarned":10,"duplicate":false,"completionId":"6e886758-..."}`. The page shows no "The game-progress response is invalid." text and no "Retry save" button. `users.xp` and the header both go from 105483 to 105493 (+10), once, without a reload.
- The retry with the same body returns 200 `{"xpEarned":0,"duplicate":true}`. `users.xp` stays at 105493.
- `GET /api/v1/users/<own id>/xp-logs` returns 200 with 30 entries before the run and 32 entries after. The new rows are `GAME_COMPLETION` 10 and `MC_QUESTION` 2, each one row. The wrong Fiction answer (0 XP) and the game retry add no row.

### Observation, not a failure

The header XP bar on the article page still shows 105481 after the +2 MCQ answer. The API value is correct. This is the same behavior as the P4.8b row in `measure/tech-debt.md` (the header XP updates only after the rating step). No new work and no new tech-debt row.

## Review database rows written by the browser runs

- Round 1, `demo-student-b1`: one quiz Start, one SA Start, one paid answer, one retry, and one game completion.
- Round 2, `demo-student-a2`: one game completion and its retry; one Start, one answer, and one retry on Article 1.
- Round 3, `demo-student-c1`: two MCQ Start logs, one MCQ answer on Fiction (incorrect, 0 XP), and one MCQ answer on Mystery (correct, +2 XP). `users.xp` went from 147152 to 147154.
- Round 4, `demo-student-b2`: two MCQ Start logs, two MCQ answers (one incorrect with 0 XP, one correct with +2 XP), and one Magic Defense completion with +10 XP. The run also made one duplicate retry with no new row and two xp-log rows. `users.xp` went from 105481 to 105493. The probe was read-only.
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

- P4.9 (manual verification) is closed. The PM answer is recorded in `phase-p4-verification.md` (Pass, 2026-12-02 15:29 ICT). Round 4 adds the live re-check on the final revision.

## Facts changed

None. This record changes no company-facing fact.
