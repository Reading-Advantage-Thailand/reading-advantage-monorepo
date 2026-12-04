# Plan — Reading Phase 1 (board mirror)

The real track is `reading_standard_base_20261126` on branch `reading/standard-base` in worktree `/home/daniebo/Desktop/rama-worktrees/reading-standard-base`. That branch is unpushed. Do not copy product code to master. This card mirrors the four phases of that track as board tasks.

## Phase 1

- [x] P1: Surface list, decisions, and four gate baselines. Evidence: phase acceptance at 1682daf0b (1682daf)
  - [ ] D3 objective set: continue with the recommended answer from plan section 6.1; confirm after Mastery delivers
- [x] P2: Build path, local image, and QA closeouts. Evidence: phase acceptance at 8711c047f, Reading app tests 1181 passed, live seed check exit 0
- [x] P3: Server-owned XP. Evidence: phase acceptance at b91d07da5 (round 6 fixed F1, F21, F22, 5D.4; adversarial testing found and fixed three zero-XP edge cases; final Review A/B and adversarial pass at 6671f2965, High: 0, Critical: 0; PM P3.5 pass 2026-11-29)
  - [x] R3.11-R3.15: Red and Green rounds. Evidence: 31adc9eeb, 20b6a5f5d, b753dd4f5, c5eb79411, 8efaabbb5
  - [x] P3.4/P3.5: review record and PM pass. Evidence: 2094b5b18, 9c415174a
- [x] P4: Proxy, final gates, final review-service deploy [commit: 908a5a5] (PM approved the review-service deploy 2026-11-27). Evidence: phase acceptance at 908a5a537 (review revision 00004-nkn, private; production unchanged)
- [~] P5: Production data migration and cutover into a new database reading_advantage_v2 (PM 2026-12-02). Evidence so far: P5.0 sign-in parity closed (c6f39d950); P5.1 to P5.4 transform and review closed (77b7bf496, Review A pass at 3008a10f4). P5.5 rehearsal passed on Cloud SQL (0cd60d0f4; about 26 minutes of data steps). Pre-cutover fixes done: submitRating and activity-log XP keys, rating clamp, release build files (P5.6a to P5.6d, 46feadc50). P5.6 deploy plan and P5.7 night runbook written (8de68b763). Phase P5 (P5.0 to P5.7) accepted 2026-12-03 at e2e3e618d; APP_SHA e2e3e618d0a7022cc02df8af6e2f6cee6832549d; host https://app.reading-advantage.com. Scope changed 2026-12-04 (Daniel): Google sign-in removed (P5.9) and content-only cutover, no user data moves, the legacy DB stays untouched as the archive (P5.10); both passed review at b71e8b451. Release image built 2026-12-04 (Cloud Build 0a4cdc49, APP_SHA 494c8b636, digest sha256:ed322c2700daae9a48dc026dc64ecc103c183e63c7f2643f2dd2e888533a1741); the night deploys by digest. Cutover night: Saturday 2026-12-05 from 23:00 ICT (PM 2026-12-04 19:50); the PM runs the traffic move and any rollback. P5.8 checks follow the cutover.
