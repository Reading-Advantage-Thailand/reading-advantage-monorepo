# P4.8a review deploy: PM transcript (2026-12-02)

Runbook: `review-deploy.md` at 8736db84b (branch reading/standard-base). Logs in `/home/daniebo/review-p48/`.

## 6.0 Review-DB role setup: PASS (log `s60-read.log`, `s60-apply.log`, script `s60.sh`)
- Admin: stable Cloud SQL login `pm_review_admin` (NOT superuser), a fresh random password each run, never kept. Reason: the admin is the grantor of the runtime grant and owns the creator rows, so a throwaway admin can not be deleted afterwards, and a rerun must use the same admin.
- Server: PostgreSQL 17.10. Before: neither review role existed; the review login held no membership.
- prod_roles: 'durable_job_audit_owner', 'durable_job_queue_runtime', 'postgres', 'cloudsqlsuperuser', 'cloudsqladmin', 'accounting_migration', 'company_identity_migration', 'marketing_migration', 'sales_migration', 'reading-advantage-production' (every production DB owner and the owner of all 183 production objects in reading_advantage, which is postgres).
- The SQL ran byte for byte from the runbook heredoc except that one line. BEGIN, DO, CREATE FUNCTION, check(false), GRANT ROLE, check(true), COMMIT.
- After: review_audit_owner and review_queue_runtime f/f/f/f/f/f/f. Login member_of review_audit_owner, admin f, inherit f, set t. One row only.
- PUBLIC CONNECT check (read only): PUBLIC can connect to all 15 non-template databases. No revoke done (separate decision).

## 6.1 + 6.2: PASS (log `s61-62.log`)
- MIGRATE_SHA b648e88ebc1dbf62aadc93580764af4599b5c06d (equals yours). Six-path diff check, later-commits-only-measure check, archive size check, path list: all pass.
- Cloud Build af7b6ada-df68-48c0-92bd-3807aa4d9389 SUCCESS. Image asia-southeast1-docker.pkg.dev/primary-advantage/primary-advantage-repo/reading-review-migrate:b648e88ebc1dbf62aadc93580764af4599b5c06d, digest sha256:7dcd9a669e96691b0d333e9c906ff29b7b31b9b08b1e29722a8e7cfc53627406.

## 6.3.0 empty-DB check: PASS (log `s630.log`)
- reading_advantage_demo_review / reading_review_runtime; public_tables 0; ledger_table empty; any user tables 0.

## 6.3.1 job: PASS (logs `s631.log`, `s631-exec.log`)
- Old job showed image 292d9a91 and the plain migrate command; replaced (UPDATE). Resource verify passed (image, SA, review-migrate, guards, secret ref, both role env values, seed opt-in).
- Execution reading-advantage-review-db-migrate-cw7rf: exit(0).
- First JSON log line: {"changedFiles": ["0052_durable_jobs.sql", "0054_chunky_dazzler.sql"], "counts": {"durableJobAuditOwner": 13, "durableJobQueueRuntime": 6}, "operation": "review_migrate"}
- Seeds: "Created 8 demo users", "Seeded credential logins for 8 demo users".
- DB after (read only, as the review login): 77 ledger rows; 164 public tables; object owners reading_review_runtime 571, review_audit_owner 4; function owners reading_review_runtime 11, review_audit_owner 1, cloudsqladmin 36 (extension functions); NO object owned by any production role; 25 demo-lesson articles; 28 users.

## 7 Authenticated curl: PASS (log `s7.log`)
- 7.1: /en/auth/signin with identity token 200, sign-in marker present; without token 403.
- 7.2: login as demo-student-b1 200, HttpOnly cookie in jar; /api/auth/session 200; /api/v1/articles list 200; detail of 395cb390-ad91-4bf4-9ade-bce1223f0dee 200, topic demo-lesson, title "Article 25: Mystery Sample". Every run.app request carried an identity token.
- RUNBOOK FIX: the login looks users up by users.username. The username is `demo-student-b1`; the email address gives 401 "Invalid username or password". Section 7.2 should say "username (users.username, e.g. demo-student-b1)".

## 8 Production after-state: PASS
- reading-advantage-web latestReady reading-advantage-web-00794-sdj, traffic 100 % on it, url unchanged.
- RUNBOOK FIX: no section 2.2 BEFORE_DIR file was kept. Compared against the preflight record in the runbook (00794-sdj, 100 %): equal.
- SQL databases: 14 + reading_advantage_demo_review (added in P4.8). SQL users: added reading_review_runtime (P4.8) and pm_review_admin (PM admin for 6.0, see above).
- Subject SHA contains proxy.ts and demo-media.ts.

## 9 Browser evidence (evidence file `/home/daniebo/review-p48/s9/evidence.md`, screenshots in `s9/`)
1. Review URL <review-service-url omitted>, service reading-advantage-review, revision reading-advantage-review-00002-nrf, image from Cloud Build 292d9a91, subject SHA f687dc627717dc8d60c739c00582d1d6c49330c2.
2. Node: Cloud Build 292d9a91 log "FROM docker.io/library/node:22-alpine@sha256:1314fb30..."; Dockerfile base and runner stages are node:22-alpine.
3. Sign-in: PASS. demo-student-b1 lands on /en/student/read; menu shows "Chris Chen (B1)"; Chromium kept the Secure session_token cookie on 127.0.0.1 (gcloud run services proxy).
4. Lesson page: PASS with one finding. Cover naturalWidth 640; Thai translation rendered; 0 raw selectType.types.* keys; real seeded question ("mystery: Where does the bus stop?"). Audio proven on "Article 1: Fiction Sample" (/demo-lesson/demo-lesson-1.mp3, play() resolved, 206). FINDING: article 395cb390 has no seeded narration, its listen button is disabled and its audio falls back to a GCS URL that returns 403. Use the Fiction article in section 9 and in 7.2.
5. Legitimate game completion: FAIL.
   - F1 (blocker): Magic Defense, 10 correct, Victory. POST /api/v1/apk/complete 200 {xpEarned:10, duplicate:false, completionId:...}. The page then shows "The game-progress response is invalid." Cause: completionResponseSchema in apps/reading-advantage/components/apk/StudentCartridgeHost.tsx:65-70 is .strict() and the server adds completionId. Every new paid game completion shows this error to the student.
   - F2 (blocker): users.xp and the header stay at 56970 after the paid completion. The game route does not add the award to the user's XP total (no addToUserXp or equivalent).
   - F3 (pre-existing, record): GET /api/v1/users/<id>/xp-logs returns 500 for b1 and for a1 (a1 played no game).
6. Start-then-answer: PASS. Article 395cb390: Start Writing (completed:false) 200, 0 XP; Save Answer 200 {xpEarned:3, duplicate:false}, users.xp 56970 -> 56973; same answer again 200 {xpEarned:0, duplicate:true}, users.xp stays 56973.
7. Production diff: section 8 above.
8. curl: section 7 above.

Review DB rows written by the browser run (b1, all on 395cb390): one quiz Start, one Start, one paid answer, one retry; plus one game completion.

# P4.8b rebuild, redeploy and browser re-check (2026-12-02 15:00-16:00)

## Section 10 (log `s10.log`, script `run-s10.sh`, blocks byte for byte from the runbook at b70b8dbfd)
- 10.1: APP_SHA c2330c2271fb060b7c14cb7bdebb2dbeaffb0e94 (equals yours). Exact 11-path diff from b648e88eb; later commits only measure/. Migration diff: only packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts, so no migration change. Migrate job not run.
- 10.2: archive 159,360,371 bytes; path list check passed. Cloud Build 3da666c0-cd33-4c4b-8707-bc54f930ee84 SUCCESS. Image asia-southeast1-docker.pkg.dev/primary-advantage/primary-advantage-repo/reading-advantage-review:3da666c0-cd33-4c4b-8707-bc54f930ee84, digest sha256:61a379d02cff175e0ecb0bd45e521343633815303a503e704e8730dcf593687b.
- Before 10.3 (read only): the live review revision had exactly the env and secrets the block sets (NODE_ENV, DATABASE_POOL_MAX, DATABASE_URL and NEXT_PUBLIC_BASE_URL secret refs), SA reading-review-run, timeout 3600, cpu 1, memory 1Gi, cpu-throttling, the Cloud SQL instance. Nothing dropped.
- 10.3: review service revision reading-advantage-review-00003-425, 100 %, image 3da666c0. roles/run.invoker members: [] (private; no allUsers, no allAuthenticatedUsers).
- Production: reading-advantage-web-00794-sdj 100 % before and after section 10; diff empty.

## Browser round 2 (evidence `/home/daniebo/review-p48/s9/evidence-round2.md`, screenshots `s9/round2/`), proxy to revision 00003-425
- Item 5 (F1, F2): PASS. demo-student-a2, Magic Defense Victory 6/6. POST /api/v1/apk/complete 200 {xpEarned:10, duplicate:false, completionId:"cf332043-..."}. No "game-progress response is invalid" text, no Retry save button; page shows "Confirmed XP 10". Header 34326 -> 34336 without reload; users.xp 34326 -> 34336 (+10). Retry: 200 {duplicate:true, xpEarned:0}; users.xp stays 34336.
- Item 6: PASS. Same student, "Article 1: Fiction Sample": Start 200, 0 XP; paid answer 200 {xpEarned:3, duplicate:false}, users.xp 34336 -> 34339; retry 200 {duplicate:true, xpEarned:0}, stays 34339. Note: the header updates only after the rating step (not done); API rise proven.
- Item 10 (F3): PASS. GET /api/v1/users/<id>/xp-logs 200 for a2 (GAME_COMPLETION 10 and SA_QUESTION 3, each once), 200 for b1 (500 in round 1), 200 for c1.
- Sign-in a2, b1, c1: PASS (Secure cookie kept). Fiction audio /demo-lesson/demo-lesson-1.mp3: PASS (play() resolved, time 0.77 s).
- Review DB rows written for a2: one game completion and its retry; one Start, one answer and one retry on Article 1.

## Section 10 rerun and browser round 4 (2026-12-02 21:00-22:40 ICT, PM)
- Script: /home/daniebo/review-p48/run-s10b.sh (runbook 10.1-10.3 blocks byte for byte), log s10b.log, exit 0.
- 10.1: APP_SHA=056df364568be4aaeba3bb9e8abb4f7de1e99685; all seven checks pass; migration diff only packages/db/src/__tests__/review-deploy-runbook-p48b.test.ts; "no migration change". No migration job ran.
- 10.2: archive 159,365,301 bytes; Cloud Build 4017634b-4f28-47ca-abd3-9cb1f2ddb7dd SUCCESS; image .../reading-advantage-review:4017634b-4f28-47ca-abd3-9cb1f2ddb7dd, digest sha256:3b201da5a738bc4d536bf61d6a36c778633778bc03aa4a17bf86d32dae5aae6d.
- 10.3: revision reading-advantage-review-00004-nkn serves 100 %; roles/run.invoker members []; production reading-advantage-web-00794-sdj 100 %, before/after describe identical (PASS: production unchanged).
- Browser round 4 (evidence s9/evidence-round4.md, screenshots s9/round4/), proxy 127.0.0.1:31881, Next build id dO4Yz_DaOhIytBonB5VBN (round 3: s7MQefsWiFvtNKlGzSb07), student demo-student-b2:
  1. Cover image: PASS on Fiction 8d82198b and Mystery 395cb390 (naturalWidth 640, complete).
  2. Thai translation: PASS on both, 0 raw selectType.types.* keys.
  3. Questions: PASS on both. Fiction wrong answer (POST 200 correct:false xpEarned 0), Mystery right answer (POST 200 correct:true xpEarned 2). The card stays on question 1 with its own result at 2 s and 6 s; after Next, question 2 shows clean (no result lines, all options enabled). F-R3.1 closed.
  4. Magic Defense completion: +10 once; retry duplicate:true, 0 XP.
  5. GET /api/v1/users/<own id>/xp-logs: 200.
  Observation: the article-page header XP bar did not refresh after the +2 MCQ answer (API value correct); same as the P4.8b tech-debt row (header XP updates only after the rating step).
  Review-DB rows (b2 only): 2 MCQ Start logs, 2 MCQ answers, 1 game completion, 2 xp-log rows (30 -> 32), users.xp 105481 -> 105493.
