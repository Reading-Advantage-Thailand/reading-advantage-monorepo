# P2.5 activitylog probe — reading_standard_base_20261126

Signed-in probe of `ACTIVITYLOG_PAYLOADS` from
`apps/reading-advantage/__tests__/qa-lesson-page/activitylog-payload.test.ts`.
Image `reading-standard-base-review:local`, final build
`090ce554f12e2c7203d67efca55db5bae949c1db44edd7c466a6666f54ed2c5b`, on
loopback 31879 with `DATABASE_URL` pointing at isolated DB
`reading_advantage_demo_review`. `POST /api/auth/login` for `demo-student-b1` /
`demo123`. `POST /api/auth/login returned 200` and supplied a cookie jar. Transcript:
`measure/tracks/reading_standard_base_20261126/live-evidence.log`.

| Payload | Body | Status |
|---|---|---|
| known-read | `ARTICLE_READ`, `article-1`, completed | 200 |
| known-mcq | `MC_QUESTION`, `article-1`, completed | 200 |
| unknown-target | `ARTICLE_READ`, `missing-article-9`, completed | 400 |
| reserved-target | `ARTICLE_READ`, `pending-level-test-assessment`, completed | 400 |

The signed-in matrix is 200, 200, 400, 400 and matches the committed Red
contract. R4 is resolved: unknown and reserved targets are rejected, so the
child defect is not restated as "reject `xpEarned`" only. The controller now
also checks stored article content for lesson article targets before credit.

Earlier unsigned probe returned 403 for all four payloads because the demo
users had no credential account. The seed now stores Argon2id hashes of
`demo123` for all eight demo users, and the review-image entrypoint rewrites a
localhost:5432 DATABASE_URL to podman's `host.containers.internal`.
