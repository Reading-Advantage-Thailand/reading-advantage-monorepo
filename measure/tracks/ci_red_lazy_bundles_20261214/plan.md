# Plan — CI red after the lazy bundles push (light card)

Light card, created 2026-12-14. No spec. CI run 49224276271 on master at 0bbddbec1 failed for two reasons. This card fixes reason 2 and opens the repair card. Reason 1 is fixed by a later job.

Cause: CI run 49224276271 at 0bbddbec1 failed: two DATABASE_BOUNDARY violations (pg import and client in the runtime check script) and the AI closeout test missing the tech-debt row audit_20260603_housekeeping_batch (a build session of the lazy bundles track moved it to the archive). The product code and the bundle targets are not affected. No deploy ran.

Gates: Light card. No spec, no review, no phase gates.

## Phase 1

- [~] 1.1 Restore the tech-debt row audit_20260603_housekeeping_batch in measure/tech-debt.md; archive a row that no test needs
- [ ] 1.2 Replace the pg import of apps/reading-advantage/scripts/lazy-bundles-runtime-check.mjs by psql through the container (architecture policy DATABASE_BOUNDARY); keep the safety tests green
- [ ] 1.3 Push master and show CI green for the pushed sha
- [ ] 1.4 Close the card with evidence
