# P2.11 child browser evidence — reading_standard_base_20261126

Signed-in real browser run with Playwright headless Chromium against review
image `reading-standard-base-review:local` (build `1ac5ec7975f3`) on loopback
31879 with isolated DB `reading_advantage_demo_review`. The browser used the
session cookie from `POST /api/auth/login` for `demo-student-b1` / `demo123`,
which returned 200. Transcript:
`measure/tracks/reading_standard_base_20261126/live-evidence.log`.

| Page | Final URL | HTTP status | Raw `selectType.types.*` keys |
|---|---|---|---|
| Read list | `/en/student/read` | 200 | 0 |
| Article detail | `/en/student/read/7a6ba408-ffe5-4ef4-af83-965c199261a7` | 200 | 0 |

Title: "Article 1: Fiction Sample".

Lesson phases visited: signed-in read list, seeded article detail. Endpoint
requests: `/api/auth/login`, `/api/auth/session`, `/api/v1/articles`,
`/api/v1/articles/7a6ba408-ffe5-4ef4-af83-965c199261a7/questions/mcq`,
`/api/v1/articles/7a6ba408-ffe5-4ef4-af83-965c199261a7/questions/sa`,
`/api/v1/articles/7a6ba408-ffe5-4ef4-af83-965c199261a7/questions/laq`,
`/api/v1/assignment-notifications`, `/api/v1/goals`. The signed-in activitylog
matrix returned 200, 200, 400, 400 with a seeded UUID; see
`activitylog-probe.md`.

Media elements: the read list rendered no image or audio; the article detail
rendered one `<img>` (the demo cover path) and one `<audio>` element. The cover
file is not supplied yet, so the browser logged one 404 for
`/demo-lesson/cover.webp`. That is the P2.10 human media gate, not an endpoint
error. No console error came from the question, translation or activitylog
endpoints.

The two child plans record their exact FR tasks as `[x]` with SHAs `5400f37`
and `cc22564`. Registries stay open until P4.8.
