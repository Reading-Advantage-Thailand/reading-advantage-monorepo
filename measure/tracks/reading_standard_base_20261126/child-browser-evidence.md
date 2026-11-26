# P2.11 child browser evidence — reading_standard_base_20261126

Real browser run with Playwright headless Chromium against the local review
image `reading-standard-base-review:local` on loopback 31879 with the seeded
isolated database `reading_advantage_demo_review`. The container was started
by one heavy-run job (`state=true`, `/en/auth/signin` HTTP 200) and removed by
its cleanup trap. Transcript:
`measure/tracks/reading_standard_base_20261126/live-evidence.log`.

| Page | HTTP status | Raw `selectType.types.*` keys | Console errors from fixed endpoints |
|---|---|---|---|
| `/en/student/read` | 200 | 0 | 0 |
| `/en/student/read/8b4778e3-679b-436f-914c-113e70966e25` | 200 | 0 | 0 |

The browser listened to `console` and `pageerror` events and read the rendered
body text. No raw i18n key and no console error appeared on either page.

The demo seed has no credential password for `demo-student-b1`, so
`POST /api/auth/login` returned 500 and an authenticated lesson flow could not
be entered. The pages above were read without a session. Deferred to PM: seed
demo login credentials and repeat this browser check signed in, including
question, translation and activitylog calls. The unauthenticated check above
does not prove the signed-in flow. See `activitylog-probe.md`.

The two child plans record their exact FR tasks as `[x]` with the
implementation SHAs (`5400f37` lesson page, `cc22564` seed). Registries stay
open until P4.8.
