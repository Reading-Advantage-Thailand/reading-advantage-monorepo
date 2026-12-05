# Build-config self-test fixtures

- `bad/` holds the exact pre-change bytes from `1682daf0b`
  (`apps/reading-advantage/Dockerfile`, `cloudbuild.yaml`,
  `next.config.ts`). There is no `bad/cloudbuild-review.yaml`
  because the review config did not exist before the Green fix.
- `good/` holds fixed copies of the Green files at the remediation base:
  `cloudbuild.yaml`, `cloudbuild-review.yaml`, `Dockerfile`,
  `next.config.ts`.

- `wrong-context/` holds the good review config with the build context
  changed from `.` to `./wrong-context`. The parser must reject it.
