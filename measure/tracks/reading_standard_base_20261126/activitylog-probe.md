# P2.5 activitylog probe — reading_standard_base_20261126

Signed-in probe of `ACTIVITYLOG_PAYLOADS` from
`apps/reading-advantage/__tests__/qa-lesson-page/activitylog-payload.test.ts`.
Image `reading-standard-base-review:local` on loopback 31879 with
`DATABASE_URL=postgresql://postgres:postgres@localhost:5432/reading_advantage_demo_review`.
Container `p2-login-verify` was running (`state=true`) and `/en/auth/signin`
returned 200. `POST /api/auth/login` for `demo-student-b1` / `demo123` returned
200 and supplied a cookie jar. Transcript:
`measure/tracks/reading_standard_base_20261126/live-evidence.log`.

| Payload | Body | Status |
|---|---|---|
| known-read | `ARTICLE_READ`, `article-1`, completed | 200 |
| known-mcq | `MC_QUESTION`, `article-1`, completed | 200 |
| unknown-target | `ARTICLE_READ`, `missing-article-9`, completed | 400 |
| reserved-target | `ARTICLE_READ`, `pending-level-test-assessment`, completed | 400 |

The live statuses match the committed Red unit-test contract. R4 is resolved:
the unknown target and the reserved target are rejected with 400, so the
child defect is not restated as "reject `xpEarned`" only. No child plan text
was changed for R4.

Earlier unsigned probe: all four payloads returned 403 and login returned 500.
Root cause one: the review image passed the check's `localhost:5432`
connection string, which is the container itself; a runtime shim now rewrites
that loopback form to podman's `host.containers.internal`. Root cause two: the
demo users had no credential account; the seed now inserts Argon2id hashes of
`demo123` for all eight demo users.
