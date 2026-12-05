# P4.8 review deploy: browser evidence, runbook section 9, items 3 to 6

- Date: 2026-12-02, 06:26 to 06:50 UTC.
- Target: `http://127.0.0.1:31881`, the private-service proxy to `reading-advantage-review`, revision `reading-advantage-review-00002-nrf`.
- Subject SHA: `f687dc627717dc8d60c739c00582d1d6c49330c2`. The source under `apps/reading-advantage` has no diff between this SHA and the worktree HEAD `8736db84b`. I read the source at the worktree.
- Browser: headless Chromium 1255 (Playwright 1.61.0 from the worktree `node_modules`). The `agent-browser` CLI is not installed on this machine.
- Chromium accepted the Secure cookie on 127.0.0.1: `session_token`, `secure:true`, `httpOnly:true`.
- All files are in `/home/daniebo/review-p48/s9/`. The scripts are in `scripts/`. No password is in a log or a screenshot. The DOM password check reports `password_in_dom 0`.
- I blocked `**/api/v1/assistant/**` in the lesson runs so that no paid translation call could start. No call hit the block.

## Item 3: sign-in as the demo student. Pass

Proof:
- `03a-signin-form.png`: the form at `/en/auth/signin`.
- `03b-signed-in.png`: the signed-in read list at `/en/student/read`.
- `03c-signed-in-account-menu.png`: the account menu shows `Chris Chen (B1)`, `demo-student-b1@reading-advantage.com`, `Student`.
- `03-signin.log`: the network and session excerpts.

Excerpt:
```
POST /api/auth/login -> 200
url http://127.0.0.1:31881/en/student/read
cookies [{"name":"session_token","secure":true,"httpOnly":true,"domain":"127.0.0.1"}]
GET /api/auth/session -> 200
{"session":{"user":{"id":"71d78003-35a3-4020-84d0-f7ac4d0b79a1","username":"demo-student-b1","name":"Chris Chen (B1)","role":"STUDENT","schoolId":"853f3ce2-...","level":8,"cefrLevel":"B1"}}}
password_in_dom 0
```

## Item 4: lesson page. Pass, with one finding on the named article

I checked two seeded articles on `/th/student/read/<id>` and `/en/student/read/<id>`:
- `395cb390-ad91-4bf4-9ade-bce1223f0dee` = "Article 25: Mystery Sample" (the article in the brief).
- `8d82198b-354d-4a7f-8c7d-af3fa143a1cb` = "Article 1: Fiction Sample".

| Check | 395cb390 (Mystery) | 8d82198b (Fiction) |
|---|---|---|
| Cover `/demo-lesson/cover.webp` | Pass: 200, `naturalWidth=640`, `alt="Demo lesson title card"` | Pass: same values |
| Audio `/demo-lesson/demo-lesson-1.mp3` | Fail: no demo audio. See the finding. | Pass: the audio plays |
| Thai translation | Pass | Pass |
| Raw `selectType.types.*` keys | 0 | 0 |
| Question cards | Pass | Not opened (the GET calls return 200) |

Audio proof (Fiction, `04-fiction-8d82198b-audio.png`, `04-lesson.log`):
```
audio {"src":"http://127.0.0.1:31881/demo-lesson/demo-lesson-1.mp3","paused":true,"currentTime":0.984304,"readyState":4,"error":null,"play":{"calls":1,"resolved":1,"rejected":0}}
GET /demo-lesson/demo-lesson-1.mp3 -> 206
```
The click on the play button called `play()` one time. The promise resolved, and the current time moved to 0.98 s. A direct GET of the file returns `200 audio/mpeg 111156` bytes.

Thai translation proof (`04-lesson-thai-questions.log`, `04-mystery-395cb390-thai-sentence.png`, `04-fiction-8d82198b-thai-sentence.png`). The Thai locale page has 15 sentences. The "แปล" button opens the panel, and a sentence click shows its Thai line:
```
395cb390 sentence[4] en="Inside is a photograph of a garden behind the school." th=["ภายในซองมีรูปถ่ายของสวนลับหลังโรงเรียน"]
8d82198b sentence[0] en="This is reading article number 1 ..." th=["นี่คือบทความอ่านที่ ๑ ซึ่งเริ่มต้นด้วยการอ่านเรื่องนิยายอย่างตั้งใจสำหรับทุกคนในชั้นเรียน"]
```
The text comes from the stored `translatedPassage`. No assistant call was made. I did not check the quality of the Thai text. Daniel checks all Thai text.

Raw-key proof: the full `outerHTML` holds 0 `selectType.types.*` matches on these pages: both read pages (en and th), both lesson pages (en and th), `/en/student/read`, `/th/student/read`, `/en/student/stories`, `/th/student/stories`, and the Mystery page after the quiz opened.

Question-card proof (`04-mystery-395cb390-mcq-card.png`). The "เริ่มทำแบบทดสอบ" click opened the MCQ card:
```
คำถามที่ 1 จาก 5
mystery: Where does the bus stop?
1. A mailbox  2. A wet garden path  3. A clock  4. An old house
```
The seeded questions for 395cb390 are 5 MCQ, 1 SA (`mystery: What happens to the owner of the house?`), and 1 LAQ (`mystery: Explain how the envelope, photograph, footprints, clock, and key solve this mystery.`). The `mystery:` prefix comes from the seed (`demo-seed.ts:1135`).

Finding F-4.1 (named article has no audio). The seed gives narration only to the Fiction, Non-Fiction and Fantasy topics (`demo-seed.ts:1071-1075`). Article 395cb390 is a Mystery article, so `audio_url` is null. Its "ฟังและอ่านตาม" button is disabled and shows "ไม่มีเสียง". Its `<audio>` source falls back to `https://storage.googleapis.com/.../tts/395cb390-....mp3`, which returns 403 (`error:4`). This is the seed design, not a P3 regression. Use Article 1 (Fiction) for the audio check. The other seeded articles without one of these three topics also have no audio.

## Item 5: signed-in legitimate game completion. Fail

The server pays the award correctly. The browser shows a save error, and the header XP does not change.

Flow (`05-game.log`, `05-game-network.json`, `05a-game-briefing.png`, `05b-game-after-first-answer.png`, `05c-game-complete.png`):
1. Start: `/en/student/games/apk/magic-defense`, then "Play now".
   - `GET /api/v1/apk/rpg -> 200`
   - `GET /api/v1/apk/content?mode=vocabulary&locale=th -> 200` (10 items, `achieve`/`บรรลุ` to `success`/`ความสำเร็จ`)
2. Answer: 10 pointer clicks on the canvas, each on the correct lane. The host fixes seed 29 (`StudentCartridgeHost.tsx:445`). The lane comes from the same rule as `choicesFor()` in `magic-defense.ts`. Prompt 1 shows `[important, example, achieve]`, the same as the computed choices.
3. Finish: the result screen shows `Victory`, `Score 1000`, `Accuracy 100%`, `Correct 10/10`.

Award call:
```
POST /api/v1/apk/complete -> 200
request:  {"gameType":"magic-defense","difficulty":"medium","score":1000,"accuracy":1,"correctAnswers":10,"totalAttempts":10,"duration":8107,"victory":true,"idempotencyKey":"f079c4cb-...","metadata":{"contentSource":"student-flashcards","inputMode":"vocabulary","host":"reading-advantage"}}
response: {"xpEarned":10,"activityId":"game:magic-defense:f079c4cb-8298-41a5-ae2b-542e81541506","duplicate":false,"status":200,"completionId":"6a69ff55-80e7-4d67-8428-c7da4ccd9905"}
```
The request has no client XP field.

Finding F-5.1 (blocker for this check). After the 200, the result screen shows "The game-progress response is invalid." and a "Retry save" button. Cause: the client schema `completionResponseSchema` in `components/apk/StudentCartridgeHost.tsx:65-70` is `.strict()` and allows only `xpEarned`, `activityId`, `duplicate`, `status`. The server adds `completionId` (`packages/domain/src/games/mutations.ts:289`). The `safeParse` fails, and the host throws at line 362. Every new paid completion on this route shows the error to the student.

Finding F-5.2. The 10 XP does not reach `users.xp`:
- Before the game: `xp_before 56970`.
- After the game: `xp_after 56970` (`/api/auth/session` and `GET /api/v1/users/<id>` both show this value).
- The header XP bar in `05c-game-complete.png` shows 56970.

`app/api/v1/apk/complete/route.ts` calls `recordGameCompletion` without `addToUserXp`, so the domain code writes the `xp_logs` row only (`mutations.ts:231`). By contrast, the SA answer in item 6 updates `users.xp` (56970 to 56973). I could not read the ledger row: see F-5.3.

Finding F-5.3 (existing, not caused by this run). `GET /api/v1/users/<id>/xp-logs` returns `500 {"message":"Internal server error"}` for demo-student-b1. It also returns 500 for demo-student-a1, who played no game in this run (`05-xplogs-a1-before.log`). So the 500 existed before this run.

Side notes (not item verdicts):
- `/en/student/games` gets 404 for 7 catalog cover images, for example `/_next/image?url=%2Fgames%2Fcover%2Fcover-dragon-rider.png` (`05-explore2.log`).
- The Thai prompt on the game canvas shows wrong glyphs in this headless browser. The canvas font list is `Tahoma, 'Noto Sans Thai'`, and this machine has no Thai system font. DOM text renders Thai correctly. Do not treat this as a product finding.

## Item 6: signed-in Start-then-answer. Pass

Article 395cb390, SA question `60fddf22-6432-4a92-b20a-d70af3be6dff` (`mystery: What do students use to order events in this mystery?`). Before the run, `GET .../questions/sa` returns `state:1` (not answered). All calls use the browser session cookie: the first two come from UI clicks, and the retry is a `fetch` inside the same page.

Proof: `06-start-answer.log`, `06-start-answer-network.json`, `06a-after-start.png`, `06b-after-answer.png`.

| Step | Request | Status | Response (relevant fields) | `users.xp` after |
|---|---|---|---|---|
| Start ("Start Writing" click) | `POST /api/v1/users/71d78003-35a3-4020-84d0-f7ac4d0b79a1/activitylog` body `{"activityType":"sa_question","articleId":"395cb390-..."}` | 200 | `{"message":"Success","xpEarned":0,"duplicate":false}` | 56970 |
| Paid answer ("Save Answer" click) | `POST /api/v1/articles/395cb390-.../questions/sa/60fddf22-...` body `{"answer":"The owner of the house finds the key and the police check the footprints.","timeRecorded":3}` | 200 | `{"state":2,"xpEarned":3,"userXp":56973,"duplicate":false}` | 56973 |
| Retry (same answer, page `fetch`) | the same path, the same answer, `timeRecorded:30` | 200 | `{"state":2,"xpEarned":0,"userXp":56973,"duplicate":true}` | 56973 |

Start body: it has no `completed` field. The server sets `completed = data.completed === true || data.activityStatus === "completed"`, which is false (`user-controller.ts`, `processActivityLog`). So this Start is the `completed:false` Start, and it pays 0. The answer pays 3 XP one time. The retry returns `duplicate:true` and pays 0. `users.xp` goes 56970 to 56973, then stays at 56973. No second award. After the run, `GET .../questions/sa` returns `"User already answered"`, `state:2`. I could not count ledger rows directly, because the xp-logs endpoint returns 500 (F-5.3).

## Data written to the review DB by this run

- demo-student-b1: one MCQ Start log on 395cb390 (quiz card opened).
- demo-student-b1: one SA Start, one SA answer (+3 XP) and one duplicate retry on 395cb390.
- demo-student-b1: one Magic Defense completion (+10 XP ledger award per the response).
- demo-student-a1: one sign-in, then read-only GET calls.

## Facts changed

None. This run changed no company-facing facts.
