# Plan — Measure housekeeping (light card)

PM outcome: none (housekeeping of the Measure registry after the CI green work)

Why: measure/tech-debt.md grew to 73 lines; its header and the test packages/ai/src/__tests__/phase-10-closeout.test.ts cap it at 50.

Rules: light gates, rows move verbatim, no row is deleted.

## Phase 1

- [x] 1.1 Move 24 December 2026 rows of measure/tech-debt.md verbatim to measure/archive/tech-debt-archive-2026-12.md and add one pointer row; the file is at most 50 lines; phase-10-closeout.test.ts exits 0. `b2e421e`
  Evidence: node line count is 49; phase-10-closeout.test.ts exit code 0; 24 rows moved verbatim.
- [x] 1.2 Close out the card: archive it to measure/archive/ and record it in the Archived section of measure/tracks.md. `92c6a63`
  Archived to measure/archive/measure_housekeeping_20261209 and recorded in Archived.
