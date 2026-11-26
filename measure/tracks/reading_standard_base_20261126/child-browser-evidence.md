# P2.11 child browser evidence — reading_standard_base_20261126

Signed-in real browser run with Playwright headless Chromium against the local
review image `reading-standard-base-review:local` on loopback 31879 with the
seeded isolated database `reading_advantage_demo_review`. Login with
`demo-student-b1` / `demo123` returned 200 and the browser context used the
session cookies. The container was started by one job and removed afterward.
Transcript: `measure/tracks/reading_standard_base_20261126/live-evidence.log`.

| Page | HTTP status | Raw `selectType.types.*` keys | Console errors from fixed endpoints |
|---|---|---|---|
| `/en/student/read` | 200 | 0 | 0 |
| `/en/student/read/8b4778e3-679b-436f-914c-113e70966e25` | 200 | 0 | 0 |

The browser listened to `console` and `pageerror` events and read the rendered
body text. No raw i18n key and no console error appeared on either page. The
signed-in activitylog payload matrix returned 200, 200, 400, 400 in the same
run; see `activitylog-probe.md`.

Image and audio check: the two pages above rendered zero `<img>` and zero
`<audio>` elements. The approved demo cover and lesson audio are still absent,
so the media gate P2.10 stays `[b] deferred:pm`. The media adapter itself is
green at `74a6fe4` and maps manifest files to `/demo-lesson/*`; no media was
fabricated or generated. Deferred to PM: supply `cover.webp` and one matching
audio file, then repeat this browser check on the lesson page to confirm the
image loads and the audio element plays. This signed-in check does not prove
the media gate.

The two child plans record their exact FR tasks as `[x]` with the
implementation SHAs (`5400f37` lesson page, `cc22564` seed). Registries stay
open until P4.8.
