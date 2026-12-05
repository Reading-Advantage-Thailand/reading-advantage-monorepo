# P4.8 review deploy: browser evidence, round 4 (revision 00004-nkn)

- Date: 2026-12-02, about 14:40 to 15:00 UTC.
- Target: `http://127.0.0.1:31881`, the proxy to `reading-advantage-review`. The orchestrator states that the proxy serves `reading-advantage-review-00004-nkn` at 100 %, from app SHA `056df364568be4aaeba3bb9e8abb4f7de1e99685`.
- Browser: headless Chromium 1255 (`chrome-headless-shell`) through Playwright. The same method as round 3.
- Student: `demo-student-b2` (Diana Davis (B2), id `f4a5b0ce-ba99-4185-98dc-a8bcac3c012b`).
  - Before the run, b2 had no MCQ answer on either article (`progress [2,2,2,2,2]` on both) and 0 `game:` ledger entries (`round4/probe-b2.log`).
  - Sign-in: 200, Secure `session_token` cookie (`round4/00-signed-in.png`). `password_in_dom 0`.
- I blocked `/api/v1/assistant/**`. No call hit the block (0 `BLOCKED` lines).
- No file holds the password (a grep of `round4/` finds no match).
- Full record: `round4/run-demo-student-b2.json` and `round4/run-demo-student-b2.log`. Scripts: `round4/scripts/` (`lib.js`, `probe.js`, `item4.js`).

## Revision proof

- The HTML carries the Next.js build id `dO4Yz_DaOhIytBonB5VBN`. The curl read (`round4/signin.html`) and the signed-in browser read agree.
- Round 3 saw `s7MQefsWiFvtNKlGzSb07` on 00003-425. The id is new.
- The service sends no response header that names the revision (`round4/headers-signin.txt`).
- Behavior marker: the card now stays on the answered question (check 3). This is the fix in `612802e45` (`mc-question-card.tsx`), which is in `056df36`.

## Results

| # | Check | Fiction (`8d82198b-...`) | Mystery (`395cb390-...`) |
|---|---|---|---|
| 1 | Cover image | Pass | Pass |
| 2 | Thai translation, 0 raw keys | Pass | Pass |
| 3 | Questions: hold on question 1, then a clean question 2 | Pass (wrong answer) | Pass (right answer) |
| 4 | Game completion once (Magic Defense) | Pass (one run) | |
| 5 | `GET /api/v1/users/<own id>/xp-logs` returns 200 | Pass (one run) | |

### 1. Cover image

Both `/th/student/read/<id>` pages return 200. Each page has `<img src="/demo-lesson/cover.webp">` with `naturalWidth 640`, `complete true` and `alt "Demo lesson title card"`. Screenshots: `round4/fiction-1-cover.png`, `round4/mystery-1-cover.png`.

### 2. Thai translation

The "แปล" button opens the panel. A click on sentence 3 shows its Thai line in green. Each passage has 15 sentences. I did not judge the quality of the Thai text.
- Fiction: "A girl picks up an old novel from the lower shelf." shows `เด็กหญิงคนหนึ่งหยิบนิยายเล่มเก่าจากชั้นล่าง` (`round4/fiction-2-thai.png`).
- Mystery: "A man in a grey coat steps down without a word." shows `ชายสวมเสื้อกันหนาวสีเทาลงจากรถโดยไม่พูด` (`round4/mystery-2-thai.png`).
- Raw `selectType.types.*` keys in the full DOM: 0 after the translation and 0 after the quiz, on both pages.

### 3. Questions

The "เริ่มทำแบบทดสอบ" click opens the card on `คำถามที่ 1 จาก 5`. The script reads the question id from the hidden `Question ID:` span on each step. It takes the correct option from `scripts/seed/demo-seed.ts` at `056df36`, and the POST response confirms it.

| Article | Request | Status | Response |
|---|---|---|---|
| Fiction (wrong) | `POST /api/v1/articles/8d82198b-.../questions/mcq/ab017a83-447c-4380-bd5c-1a950c2facbb` `{"selectedAnswer":"The shop turns off its light","timeRecorded":3}` | 200 | `{"correct":false,"correctAnswer":"The hero returns home","textualEvidence":null,"xpEarned":0,"userXp":null,"duplicate":false}` |
| Mystery (right) | `POST /api/v1/articles/395cb390-.../questions/mcq/3b50bd7c-713e-487b-b126-5d98ab77d66e` `{"selectedAnswer":"Under a tile","timeRecorded":3}` | 200 | `{"correct":true,"correctAnswer":"Under a tile","textualEvidence":null,"xpEarned":2,"userXp":105483,"duplicate":false}` |

`users.xp` (`GET /api/v1/users/<id>`): Fiction 105481 to 105481. Mystery 105481 to 105483 (+2).

Card state after the answer. I read it at 2 s and again at 6 s. Both reads are the same.

| Article | Heading | Question id | Correct Answer line | Your Answer line | Option colors | Progress row |
|---|---|---|---|---|---|---|
| Fiction | `คำถามที่ 1 จาก 5` | `ab017a83-...` (question 1) | `The hero returns home` | `The shop turns off its light` | option 2 red, option 1 green, all 4 disabled | red, gray x4 |
| Mystery | `คำถามที่ 1 จาก 5` | `3b50bd7c-...` (question 1) | `Under a tile` | `Under a tile` | option 1 green, no red, all 4 disabled | green, gray x4 |

Screenshots: `round4/fiction-3-after-answer.png`, `round4/mystery-3-after-answer.png`.

Card state after the "คำถามต่อไป" click:

| Article | Heading | Question id | Correct Answer line | Your Answer line | Red / green options | Options enabled |
|---|---|---|---|---|---|---|
| Fiction | `คำถามที่ 2 จาก 5` | `a84cb259-...` "Who reads the passage to the class?" | none | none | 0 / 0 | 4 of 4 |
| Mystery | `คำถามที่ 2 จาก 5` | `9e834069-...` "What do the police examine?" | none | none | 0 / 0 | 4 of 4 |

Screenshots: `round4/fiction-4-after-next.png`, `round4/mystery-4-after-next.png`. The progress row keeps the mark for question 1. F-R3.1 is closed on this revision.

Observation (not a check in this round): the header XP bar on the Mystery page still shows 105481 after the +2 answer. Round 2 saw the same behavior after an SA answer. The API value is correct.

### 4. Game completion once (Magic Defense)

On `/en/student/games/apk/magic-defense`, I clicked "Play now" and clicked the correct lane for each prompt.

| Step | Request | Status | Response | Header XP | `users.xp` |
|---|---|---|---|---|---|
| Before | none | none | none | 105483 | 105483 |
| Completion (UI) | `POST /api/v1/apk/complete` `{"gameType":"magic-defense","difficulty":"medium","score":1000,"accuracy":1,"correctAnswers":10,"totalAttempts":10,"victory":true,"idempotencyKey":"65819cd1-...",...}` | 200 | `{"xpEarned":10,"activityId":"game:magic-defense:65819cd1-a6a4-4e95-953d-ff6e976d4f12","duplicate":false,"status":200,"completionId":"6e886758-ba5c-40da-88c2-61090a943800"}` | 105493 | 105493 |
| Retry (same body, page `fetch`) | `POST /api/v1/apk/complete` | 200 | `{"xpEarned":0,"activityId":"game:magic-defense:65819cd1-...","duplicate":true,"status":200}` | not read | 105493 |

- The page shows no "The game-progress response is invalid." text and no "Retry save" button.
- The header shows 105493 without a reload (`round4/05b-game-complete.png`).

### 5. xp-logs

`GET /api/v1/users/f4a5b0ce-.../xp-logs` returns 200 before the run (30 entries) and after the run (32 entries). The two new entries:
- `{"id":"game:magic-defense:65819cd1-a6a4-4e95-953d-ff6e976d4f12","activityType":"GAME_COMPLETION","xpEarned":10}`, one time.
- `{"id":"314c5d48-875e-46cb-9634-72f0577d4c7a","activityType":"MC_QUESTION","xpEarned":2,"targetId":"3b50bd7c-713e-487b-b126-5d98ab77d66e"}`.

The wrong Fiction answer (0 XP) adds no ledger entry. The game retry adds no ledger entry.

## Data written to the review DB by this run

demo-student-b2:
- 2 MCQ Start activity logs (one for each article, 0 XP).
- 2 MCQ answers: 1 on Fiction (incorrect, 0 XP), 1 on Mystery (correct, +2 XP).
- 1 Magic Defense completion (+10 XP) and 1 duplicate retry (0 XP, no new row).
- 2 xp-log rows (MC_QUESTION +2, GAME_COMPLETION +10). `users.xp` 105481 to 105493.

No other student wrote data. The probe was read-only.

## Facts changed

None.
