# P2.5 activitylog probe — reading_standard_base_20261126

Live probe of `ACTIVITYLOG_PAYLOADS` from
`apps/reading-advantage/__tests__/qa-lesson-page/activitylog-payload.test.ts`.
Image `reading-standard-base-review:local` started on loopback 31879 with
`DATABASE_URL=postgresql://postgres:postgres@localhost:5432/reading_advantage_demo_review`.
Container `2a50f4251ebf81ec7042aedb517624fca16c39c102d158cca36f7378870c710d`
was running (`state=true`) and `/en/auth/signin` returned 200. Transcript:
`measure/tracks/reading_standard_base_20261126/live-evidence.log`.

| Payload | Body | Status |
|---|---|---|
| known-read | `ARTICLE_READ`, `article-1`, completed | 403 |
| known-mcq | `MC_QUESTION`, `article-1`, completed | 403 |
| unknown-target | `ARTICLE_READ`, `missing-article-9`, completed | 403 |
| reserved-target | `ARTICLE_READ`, `pending-level-test-assessment`, completed | 403 |

All four requests returned 403 because the probe had no authenticated
session. `POST /api/auth/login` with `demo-student-b1` / `demo123` returned
500: the demo seed creates users with no credential password, so the login
handler has no password to verify. The unit test calls the controller with an
injected session and remains the authority for the 200/400 payload contract.

This probe is inconclusive for R4. It does not show that every payload returns
200 and does not support restating the child defect as "reject `xpEarned`"
only. Deferred to PM: seed demo login credentials, then rerun the probe with a
cookie jar and record the four statuses here.
