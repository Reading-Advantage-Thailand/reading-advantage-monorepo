# Night run-time notes (P5.7, recorded 2026-12-03)

Track: `reading_standard_base_20261126`. Status: notes only. The runbook
stays as accepted at `e2e3e61`; no agent runs `gcloud` or `psql`. The PM
applies each item below at run time and pastes the output into the night
record. Source: `measure/runs/reading_standard_base_20261126/review-b-e2e3e61-p5final.json:20-23`
and `phase-acceptance-e2e3e61-p5-r2.json` (N3).

Folded into the runbook (PM accepted 2026-12-03 20:50). This file stays as
the source; the runbook carries the folded commands.

## Release image (PM 21:20 2026-12-03; build SUCCEEDED)

- Build id: `3d2b603b-03bd-43e1-9fa2-a960307a661e`, from a clean git archive
  of APP_SHA `e2e3e618d`.
- Image: `asia-southeast1-docker.pkg.dev/reading-advantage/web/reading-advantage-web:e2e3e618d0a7022cc02df8af6e2f6cee6832549d`.
- Digest: `sha256:5dbf5d6d0c89d61e6e8de40981439bb9b788cea06c873fcdf40df1909dfc990a`.
- PV-9: the build record carries only `_AR_REPO` and `_APP_SHA`.
- Transcript: `evidence/release-build-3d2b603b.log` (908 lines).
- Step 8 deploys by this digest. The night stays Friday 2026-12-04, write
  gap from 23:00 ICT.

## F32: list global triggers too (PM action at run time)

- The runbook trigger check lists only `asia-southeast1` triggers. `gcloud`
  lists global triggers when `--region` is unset, so a global trigger (for
  example the legacy Main) no longer appears and the step 8 and 10 stop
  rule cannot see it.
- Run both lists: the same two commands once with `--region=global` and
  once with `--region=asia-southeast1`. Paste both outputs into the night
  record. A trigger that would redeploy the legacy build and stays armed
  without a note stops the night here and before step 10.

## F33: psql -X and the DO-block behavior (PM action at run time)

- The DO block runs as `durable_job_audit_owner` after `SET LOCAL ROLE`.
  On a populated target that role cannot read `users` or the journal, so
  the block ends with a permission error instead of the STOP text. The
  script still stops, so this is safe; treat a permission error as a stop.
- A retry after a failed partial restore has no documented override,
  because a populated target now always stops. The PM states the override
  step for that case before rerunning (never drop the database itself).
- Add `-X` to the step-6 `psql` invocations at run time, so a `~/.psqlrc`
  cannot reset `ON_ERROR_STOP` or turn `ON_ERROR_ROLLBACK` on (which would
  let the drop run after a DO error).

## F34: traffic precondition project and form (PM action at run time)

- Run the step-6 describe with the project pinned:

```bash
gcloud run services describe reading-advantage-web --project=reading-advantage --region=asia-southeast1 --format='value(status.traffic)'
```

- Accepted forms: a latest rule whose latest revision is
  `reading-advantage-web-00794-sdj`, or a pin on it. At step 6 the rule is
  still `latestRevision: true` (PV-2), so `gcloud` prints latestRevision
  True and no revision name; that form passes only when the latest revision
  is `reading-advantage-web-00794-sdj`.

## N3: post-drop query is confirmation only (PM preflight)

- The post-drop reads (`pgcrypto ok`, `public_tables = 0`, `user_rows = 0`
  at cutover-runbook.md:294) only confirm the empty result; they cannot
  prevent the drop. The DO block before DROP OWNED is the gate. Carry this
  to the preflight: a red post-drop line means the empty step failed, never
  a reason to proceed.
