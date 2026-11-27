# P2.5 activitylog probe — reading_standard_base_20261126

Signed-in probe of `ACTIVITYLOG_PAYLOADS` from
`apps/reading-advantage/__tests__/qa-lesson-page/activitylog-payload.test.ts`
against review image `reading-standard-base-review:local` (build
`30f7e0893185`), loopback 31879, isolated DB `reading_advantage_demo_review`.
`POST /api/auth/login` for `demo-student-b1` / `demo123` returned 200 and
supplied the cookie jar. Known targets use the seeded article UUID
`0328fbe5-bdc6-48b2-a3da-b8005621d2f9`, not the synthetic `article-1`.
Transcript: `measure/tracks/reading_standard_base_20261126/live-evidence.log`.

| Payload | Body | Status |
|---|---|---|
| known-read | `ARTICLE_READ`, seeded UUID, completed | 200 |
| known-mcq | `MC_QUESTION`, seeded UUID, completed | 200 |
| unknown-target | `ARTICLE_READ`, `aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee`, completed | 400 |
| reserved-target | `ARTICLE_READ`, `pending-level-test-assessment`, completed | 400 |

The matrix is 200, 200, 400, 400 and matches the committed Red contract. R4 is
resolved: unknown and reserved targets are rejected. The controller validates
the resolved target against stored article content for every covered activity
type, including payloads with only `targetId`.
