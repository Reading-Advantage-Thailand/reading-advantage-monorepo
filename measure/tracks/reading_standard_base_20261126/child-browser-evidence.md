# P2.11 child browser evidence — reading_standard_base_20261126

Signed-in real browser run with Playwright headless Chromium against the final
review image `reading-standard-base-review:local` (build `090ce554f12e2c7203d67efca55db5bae949c1db44edd7c466a6666f54ed2c5b`)
on loopback 31879 with isolated database `reading_advantage_demo_review`.
`POST /api/auth/login` for `demo-student-b1` / `demo123` returned 200 and the
browser context used the returned `session_token` cookie. Transcript:
`measure/tracks/reading_standard_base_20261126/live-evidence.log`.

| Page | Final URL | HTTP status | Raw `selectType.types.*` keys |
|---|---|---|---|
| Read list | `/en/student/read` | 200 | 0 |
| Article detail | `/en/student/read/1a824c41-bffe-4210-88f6-a304f39b053e` | 200 | 0 |

Title: "Article 1: Fiction Sample".

Lesson phases visited: the signed-in flow opened the read list, selected the
seeded article, then opened the article detail page. Both pages reached their
final URL with no redirect to sign-in and no 4xx/5xx response.

Endpoint requests observed from the browser:
`/api/auth/session`, `/api/v1/articles`,
`/api/v1/articles/1a824c41-bffe-4210-88f6-a304f39b053e/questions/mcq`,
`/api/v1/articles/1a824c41-bffe-4210-88f6-a304f39b053e/questions/sa`,
`/api/v1/articles/1a824c41-bffe-4210-88f6-a304f39b053e/questions/laq`,
`/api/v1/assignment-notifications`, `/api/v1/goals`.
The signed-in activitylog matrix returned 200, 200, 400, 400; see
`activitylog-probe.md`.

Console record: 0 errors from the fixed question, translation and activitylog
endpoints. Two i18n lookup warnings (`selectType.types.Poetry`,
`selectType.types.Technology`) were logged on the read list; the labels are
present in all five catalogs and the buttons render their English fallback, so
these warnings are not from the fixed endpoints and do not affect the lesson
page. No broken image request and no image or audio element was observed on
these two pages. Approved `cover.webp` and lesson audio are still absent, so
P2.10 stays `[b] deferred:pm`. No media was fabricated or generated.

The two child plans record their exact FR tasks as `[x]` with the
implementation SHAs (`5400f37` lesson page, `cc22564` seed). The child
registries stay open until P4.8.
