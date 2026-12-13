# Plan — Architecture V2 pin refresh (light card)

After the Vitest 5.1.2 merge (92d4aae97) the doctor reports a stale analyzer input snapshot hash. Mechanical refresh as in ad1037137 and 7d2cdadba. Light card: no spec, no review, no gates.

## Phase 1

- [x] 1.1 Refresh the V2 analyzer pin (only analyzer-reconciliation.v2.json changes); bash measure/doctor.sh exits 0; push. `38b2a6988`
  - Evidence: bash measure/doctor.sh exit 0 (the accounting next-env.d.ts MODULE_RESOLUTION_ERROR in the architecture step does not gate).
  - Evidence: only analyzer-reconciliation.v2.json changed, 2 insertions and 2 deletions (analyzerInputSnapshotSha256 and reviewSubjectSha256; reportSha256s did not change).
  - Evidence: pushed 2026-12-13 07:14:56 UTC (14:14:56 ICT); affected-apps printed [].
