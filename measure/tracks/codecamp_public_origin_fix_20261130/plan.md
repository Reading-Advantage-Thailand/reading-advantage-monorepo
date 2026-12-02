# Plan — CodeCamp public origin fix (light card)

QUEUED light card, created 2026-11-30. It starts after `nextjs_security_upgrade_20261127` closes (PM 2026-11-30 17:30). It is not In progress.

No spec, review, or phase gates apply. The PM runs every production traffic command. Agents run no traffic-changing `gcloud` commands. Record env and secret names only. Never write values to any file.

## Phase 1

- [~] 1.1 Find the expected public-origin setting. Read `apps/codecamp-advantage` for `PUBLIC_ORIGIN_INVALID`. Record the file, line, and validated env var or secret. Write the required value shape.
  - Evidence: (pending).

- [ ] 1.2 Compare the live service config by env and secret names only. Do not record values. Find why the check rejects.
  - Live revision `codecamp-advantage-min0c` and candidate `codecamp-advantage-00029-jir` return HTTP 500 on `/`.
  - `/en`, `/api/auth/session`, and `/api/auth/mode` return 200.
  - The logs contain `PUBLIC_ORIGIN_INVALID`.
  - Evidence: (pending).

- [ ] 1.3 Write a Red test for the check. A valid origin must pass. A live-like invalid origin must fail closed with a clear error.
  - Fix the env value or the check after Red.
  - The PM decides whether a secret or env change is needed.
  - The PM runs that change. Agents run no `gcloud`.
  - Evidence: (pending).

- [ ] 1.4 Smoke `/` on the candidate tag URL, then on the live URL. Accept 200 or the intended redirect. Record the revision and rollback target.
  - Evidence: (pending).

- [ ] 1.5 Record that CodeCamp remains on Next.js 16.4.1 in production because of this 500.
  - Promote candidate `codecamp-advantage-00029-jir` to Next.js 16.4.6 in this card after the fix.
  - Rollback target: `codecamp-advantage-min0c`.
  - Evidence: (pending).
