# Plan — CodeCamp public origin fix (light card)

Light card, created 2026-11-30. It started 2026-12-02 after `nextjs_security_upgrade_20261127` closed (PM 2026-11-30 17:30). Closed 2026-12-02 (PM decision).

No spec, review, or phase gates apply. The PM runs every production traffic command. Agents run no traffic-changing `gcloud` commands. Record env and secret names only. Never write values to any file.

## Phase 1

- [x] 1.1 Find the expected public-origin setting. Read `apps/codecamp-advantage` for `PUBLIC_ORIGIN_INVALID`. Record the file, line, and validated env var or secret. Write the required value shape.
  - Result: Cause: `apps/codecamp-advantage/proxy.ts:137-144` redirects `/` to the locale path through `getPublicUrl()`; `lib/public-url.ts:79-103,146` accepts only approved origins (codecamp.reading-advantage.com, NEXT_PUBLIC_API_URL origin, COMPANY_AUTH_OIDC_REDIRECT_URI origin, CODECAMP_PREVIEW_ORIGINS) and throws PUBLIC_ORIGIN_INVALID on any other host. The `*.run.app` service and tag URLs are not approved, so `/` fails closed with 500 there by design. The real domain works: codecamp.reading-advantage.com/ -> 307 /th, /en -> 200.

- [x] 1.2 Compare the live service config by env and secret names only. Do not record values. Find why the check rejects.
  - Result: Env and secret names identical between live min0c and candidate 00029-jir (29 env, 13 secrets, comparison 2026-11-30). No config defect.
  - The logs contain `PUBLIC_ORIGIN_INVALID`.

- [x] 1.3 Write a Red test for the check. A valid origin must pass. A live-like invalid origin must fail closed with a clear error.
  - Result: No code change (PM 2026-12-02 agrees). Existing tests `lib/__tests__/public-url.test.ts` already cover the fail-closed check. Tech-debt row added: unapproved host returns 500; a 4xx would be cleaner.

- [x] 1.4 Smoke `/` on the candidate tag URL, then on the live URL. Accept 200 or the intended redirect. Record the revision and rollback target.
  - Result: PM 2026-12-02 ~12:00 ICT: candidate `/en`, `/th`, `/api/auth/session`, `/api/auth/mode` 200 `bad=0`; live after promote: `/` -> 307 https://codecamp.reading-advantage.com/th, `/en` 200, `/th` 200; no ERROR logs on 00029-jir in 10 min.

- [x] 1.5 Promote CodeCamp to Next.js 16.4.6 and record the rollback target.
  - Result: CodeCamp production now on Next.js 16.4.6: promoted `codecamp-advantage-00029-jir` to 100% (plain update-traffic, `--update-tags`; migrate/doctor/scheduler steps were no-ops). Rollback tag `rollback=codecamp-advantage-min0c`; rollback command: `gcloud run services update-traffic codecamp-advantage --project reading-advantage --region asia-southeast1 --to-revisions=codecamp-advantage-min0c=100`.
