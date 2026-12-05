# P2.11 child browser evidence — reading_standard_base_20261126

Signed-in real browser run with Playwright headless Chromium against review
image `reading-standard-base-review:local` (build `7573d5284c3a`) on loopback
31879 with isolated DB `reading_advantage_demo_review`. The browser used the
session cookie from `POST /api/auth/login` for `demo-student-b1` / `demo123`,
which returned 200. Transcript:
`measure/tracks/reading_standard_base_20261126/live-evidence.log`.

| Page | Final URL | HTTP status | Raw `selectType.types.*` keys |
|---|---|---|---|
| Read list | `/en/student/read` | 200 | 0 |
| Article detail | `/en/student/read/87be64c1-c2ec-4ea0-888a-0c326f90a7fe` | 200 | 0 |

Title: "Article 1: Fiction Sample".

Lesson phases visited: signed-in read list, seeded article detail, cover image and lesson audio. Endpoint
requests: `/api/auth/login`, `/api/auth/session`, `/api/v1/articles`,
`/api/v1/articles/87be64c1-c2ec-4ea0-888a-0c326f90a7fe/questions/mcq`,
`/api/v1/articles/87be64c1-c2ec-4ea0-888a-0c326f90a7fe/questions/sa`,
`/api/v1/articles/87be64c1-c2ec-4ea0-888a-0c326f90a7fe/questions/laq`,
`/api/v1/assignment-notifications`, `/api/v1/goals`.

Media elements: the read list rendered no image or audio. The article detail
rendered one `<img>` with `src=/demo-lesson/cover.webp`, `naturalWidth=640`, and
`alt="Demo lesson title card"`. It rendered one `<audio>` element with
`src=/demo-lesson/demo-lesson-1.mp3`.

Playback: `audio_play_result=pass`, `audio_play_calls=1`,
`audio_play_resolved=1`, `audio_current_time=0.004226`, and `audio_paused=0`.
The signed-in click called the audio element's `play()` method. The play
promise resolved and current time advanced.

The browser recorded zero bad API responses, zero endpoint console errors,
and zero console errors. The two child plans keep their exact FR tasks `[x]`.
Registries stay open until P4.8.
