# P4.8 review deploy: browser evidence, round 2 (fixes F1, F2, F3)

- Date: 2026-12-02, about 08:20 to 08:30 UTC.
- Target: `http://127.0.0.1:31881`, the proxy to `reading-advantage-review`, revision `reading-advantage-review-00003-425`. Cloud Build `3da666c0`. App SHA `c2330c2271fb060b7c14cb7bdebb2dbeaffb0e94`.
- Source diff `f687dc6..c2330c2` (read only):
  - `apk/complete/route.ts` passes `options: { addToUserXp: true }`.
  - `StudentCartridgeHost.tsx` uses `gameCompletionResultSchema` and calls `router.refresh()` after a saved completion.
  - `getUserXpLogs` keeps only UUID-shaped keys for the `user_activity` join.
- Browser: headless Chromium 1255 through Playwright 1.61.0. The same setup as round 1.
- Files: `/home/daniebo/review-p48/s9/round2/`.
  - Full record: `run-demo-student-a2.json` and `run-demo-student-a2.log`.
  - Scripts: `scripts/`.
- No file holds the password (a grep finds no match). The DOM password check reports `password_in_dom 0`.
- Test student: `demo-student-a2` (Beth Brown (A2), id `00f49695-498a-4acb-baee-edc40c37c48e`). Before the run, a2 had 0 `game:magic-defense` ledger entries.

## Item 5: paid game completion (F1, F2). Pass

Flow:
1. On `/en/student/games/apk/magic-defense`, I clicked "Play now".
2. I answered every prompt with a pointer click on the correct lane.
3. The game reached Victory: `Score 600`, `Accuracy 100%`, `Correct 6/6`, `Confirmed XP 10` (`05b-game-complete.png`).

| Step | Request | Status | Response | Header XP | `users.xp` (`GET /api/v1/users/<id>`) |
|---|---|---|---|---|---|
| Before | none | none | none | 34326 | 34326 |
| Completion (UI) | `POST /api/v1/apk/complete` body `{"gameType":"magic-defense","difficulty":"medium","score":600,"accuracy":1,"correctAnswers":6,"totalAttempts":6,"victory":true,"idempotencyKey":"db59f5cb-...",...}` | 200 | `{"xpEarned":10,"activityId":"game:magic-defense:db59f5cb-b4aa-407e-a47a-f161af47a4fc","duplicate":false,"status":200,"completionId":"cf332043-cf52-4e69-ac83-3cba247a87e9"}` | 34336 | 34336 |
| Retry (same body, page `fetch`) | `POST /api/v1/apk/complete` | 200 | `{"xpEarned":0,"activityId":"game:magic-defense:db59f5cb-...","duplicate":true,"status":200}` | not read | 34336 |

- F1: the page shows no "The game-progress response is invalid." text (`invalidMessage false`). It has no "Retry save" button (count 0). The result panel shows "Confirmed XP 10".
- F2: `users.xp` rises by exactly `xpEarned` (34326 to 34336, +10).
  - The header shows 34336, 5 s after the completion. The script did no navigation and no reload after "Play now" (`05a-game-before.png` shows 34326, `05b-game-complete.png` shows 34336).
  - The retry returns `duplicate:true` with 0 XP. `users.xp` stays at 34336.

## Item 6: Start-then-answer on "Article 1: Fiction Sample". Pass

Article `8d82198b-354d-4a7f-8c7d-af3fa143a1cb`. SA question `15afbda3-9e88-4cd0-8b01-8202959c0b21` (`fiction: What do students write after the fiction discussion?`). Before the run, `GET .../questions/sa` returns `state:1`.

| Step | Request | Status | Response | `users.xp` after |
|---|---|---|---|---|
| Start ("Start Writing" click) | `POST /api/v1/users/00f49695-.../activitylog` body `{"activityType":"sa_question","articleId":"8d82198b-..."}` (no `completed`, so the server stores `completed:false`) | 200 | `{"message":"Success","xpEarned":0,"duplicate":false}` | 34336 |
| Paid answer ("Save Answer" click) | `POST /api/v1/articles/8d82198b-.../questions/sa/15afbda3-...` body `{"answer":"The girl finds a letter ...","timeRecorded":3}` | 200 | `{"state":2,"xpEarned":3,"userXp":34339,"duplicate":false}` | 34339 |
| Retry (same body, page `fetch`) | the same path | 200 | `{"state":2,"xpEarned":0,"userXp":34339,"duplicate":true}` | 34339 |

The Start pays 0. The answer pays 3 one time (34336 to 34339). The retry pays 0 with `duplicate:true`. Screenshots: `06a-after-start.png`, `06b-after-answer.png`.

Note (outside the F1 to F3 fixes): the header still showed 34336 2.5 s after the SA answer. The article card calls `router.refresh()` after the rating step, not after the answer, and the run did not rate. The brief asks for the rise through the API only.

## Item 10: xp-logs (F3). Pass

- `demo-student-a2`: `GET /api/v1/users/00f49695-.../xp-logs` returns 200 with 15 entries. It returned 200 before the run as well. The new entries appear:
  - `{"id":"game:magic-defense:db59f5cb-b4aa-407e-a47a-f161af47a4fc","activityType":"GAME_COMPLETION","xpEarned":10}`
  - `{"id":"22c8af35-6fe0-493c-932e-9f68a3cb62a2","activityType":"SA_QUESTION","xpEarned":3,"targetId":"8d82198b-354d-4a7f-8c7d-af3fa143a1cb"}`
  - The game key appears one time, and the SA entry appears one time. The retries added no ledger entry.
- `demo-student-b1` (500 in round 1): `GET /api/v1/users/71d78003-.../xp-logs` returns 200 (`10-xplogs-b1.log`).
- `demo-student-c1` returns 200 as well (read-only probe).

## Rechecks

- Sign-in: Pass. a2, b1 and c1 each sign in through the form. Each gets 200 from `/api/auth/session` and has a Secure `session_token` cookie (`03-signed-in.png`).
- Fiction audio: Pass. `src=http://127.0.0.1:31881/demo-lesson/demo-lesson-1.mp3`, `play()` calls 1, resolved 1, `currentTime 0.77`, no error (`04-fiction-audio.png`).

## Data written to the review DB by this run

- demo-student-a2: one Magic Defense completion (+10) and one duplicate retry.
- demo-student-a2: one SA Start, one SA answer (+3) and one duplicate retry, on Article 1.
- demo-student-b1 and demo-student-c1: sign-in and read-only GET calls only.

## Facts changed

None.
