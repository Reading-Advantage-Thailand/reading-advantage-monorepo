# Plan — Architecture V2 pin refresh (light card)

After the Vitest 5.1.2 merge (92d4aae97) the doctor reports a stale analyzer input snapshot hash. Mechanical refresh as in ad1037137 and 7d2cdadba. Light card: no spec, no review, no gates.

## Phase 1

- [~] 1.1 Refresh the V2 analyzer pin (only analyzer-reconciliation.v2.json changes); bash measure/doctor.sh exits 0; push.
