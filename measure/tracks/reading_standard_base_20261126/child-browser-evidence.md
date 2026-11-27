# P2.11 child browser evidence — reading_standard_base_20261126

Signed-in real browser run with Playwright headless Chromium against review
image `reading-standard-base-review:local` (build `30f7e0893185`) on loopback
31879 with isolated DB `reading_advantage_demo_review`. The browser used the
session cookie from `POST /api/auth/login` for `demo-student-b1` / `demo123`,
which returned 200. Transcript:
`measure/tracks/reading_standard_base_20261126/live-evidence.log`.

| Page | Final URL | HTTP status | Raw `selectType.types.*` keys |
|---|---|---|---|
| Read list | `/en/student/read` | 200 | 0 |
| Article detail | `/en/student/read/0328fbe5-bdc6-48b2-a3da-b8005621d2f9` | 200 | 0 |

Title: "Article 1: Fiction Sample".

Lesson phases visited: signed-in read list, seeded article detail, cover image and lesson audio. Endpoint
requests: `/api/auth/login`, `/api/auth/session`, `/api/v1/articles`,
`/api/v1/articles/0328fbe5-bdc6-48b2-a3da-b8005621d2f9/questions/mcq`,
`/api/v1/articles/0328fbe5-bdc6-48b2-a3da-b8005621d2f9/questions/sa`,
`/api/v1/articles/0328fbe5-bdc6-48b2-a3da-b8005621d2f9/questions/laq`,
`/api/v1/assignment-notifications`, `/api/v1/goals`. The signed-in activitylog
matrix returned 200, 200, 400, 400 with a seeded UUID; see
`activitylog-probe.md`.

Media elements: the read list rendered no image or audio. The article detail
rendered one `<img>` with `src=/demo-lesson/cover.webp` and `naturalWidth=640`,
and one `<audio>` element with `src=/demo-lesson/demo-lesson-1.mp3`. Both
media URLs returned HTTP 200 (see `media_check` lines in the transcript). No
bad response and no console error came from any endpoint.

The two child plans record their exact FR tasks as `[x]` with SHAs `5400f37`
and `cc22564`. Registries stay open until P4.8.
