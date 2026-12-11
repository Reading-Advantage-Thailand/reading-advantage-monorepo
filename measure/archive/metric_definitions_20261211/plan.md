# Plan — Metric definitions and collector

Track: `metric_definitions_20261211`. Outcome: auth-dashboards. Track 4 of the one sign-in and dashboards plan.

Source: PM order 2026-12-10 23:35 (card 7). Plan: `/home/daniebo/Desktop/advantage-pr/measure/tracks/pm_ops_20261129/auth-dashboards-plan-20261204.md` (track 4 row, sections 5 and 6).

Contract: `measure/archive/directory_contract_20261207/spec.md` (DSH-9 to DSH-13, PRV-4, section 11, track 4 paragraph).

Rules: read-only on production; no migration; no sign-in change; no secret; no write to any production table.

Gates: TDD Red then Green on different families. Spec review on a family other than the author. The Measure phase roles run per the orchestrator skill.

## Phase 1: Definitions and documents

- [x] 1.1 Spec (spec.md of this card). spec.md written (300 lines, metrics M-01 to M-19, equality contract EQ-1 to EQ-6, tests, open questions QM-1 to QM-8); `3a5aa5d`
- [x] 1.2 metrics.md: one row for each metric with name, definition, source query, window and rule ids. metrics.md written (19 rows, M-01 to M-19, source queries on the real schema names, five spec corrections applied to the spec); `025d4ad`
- [x] 1.3 Spec review on a family other than the author. review round 1 failed (6 Blockers), the spec and metrics.md were revised, round 2 passed (gate PASS, 12 of 13 findings closed, no Blocker); the Majors F12 and F14 and the Nit F15 were fixed after the pass and were not reviewed again; `fbfbb40`

## Phase 2: Collector read side [checkpoint: be17456]

- [x] 2.1 Red: one failing test for each rule DSH-9 to DSH-13 and the cases of the spec. Tests added in `f4fb63c` and strengthened after review A in `df7405a`
- [x] 2.2 Green: collectStudentDay (read side) in packages/domain/src/directory/ so the tests pass; no write. The directory tests, the domain suite, check-types and lint pass; V2 pin refreshed in `759f343` and `b4a7fb6`; first Green commit `b58bcc8`; review A fix `74cd20e`; adversarial fix `26dd069`; round four fix `5ed665c`
  - Adversarial round 2 at 86303ea failed (ADV-4 to ADV-6, Blockers in the response guard; ADV-1 to ADV-3 closed). Round limit reached; escalation key added by the orchestrator under the PM board check of 2026-12-11; one bounded third round for ADV-4 to ADV-6 follows; later findings go to tech-debt.
  - Review A round 2 passed at 856096c (gate PASS, no Blocker); review B passed. Listed for the PM, not blocking: A1 residual (Major: the exported helper studentDayEventsSql has no date check; the collector validates the day first, so no collector result changes), A9 (Major: the schoolRow and classRow window tests set both bounds invalid; removing either single validation still throws), A10 (Minor: stale counts in this plan, fixed in this commit).
- Late finding ADV-7: tech-debt (invalid numeric types are coerced; malformed input from an injected view; no wrong result on valid input)
- Late finding ADV-8: tech-debt (conflicting duplicate membership rows overwrite each other; a valid users query cannot return them)
- Late finding ADV-9: tech-debt (a membership map entry with an invalid role is not rejected; injected view only)
- Late finding A11: tech-debt (the coercion and the null map value; lines that predate the remediation)
- Late finding A12: tech-debt (sparse arrays skip holes; three adversarial cases assert Error, not the fixed code; one uses a lowercase id)
- Phase 2 accepted at be17456 (phase acceptance gate PASS; reviews A and B and the adversarial pass repeated on that head and passed; nonblocking: A11, A12, ADV-7 to ADV-9 in tech debt)

## Phase 3: Production equality

- [x] 3.1 Read-only production comparison for one Bangkok day on Primary: the collector counts equal the Primary dashboard counts; evidence file with counts only; Bangkok day 2026-09-14 (90-day most-events rule of section 9 step 1). `d4ce35d`
  - 2026-09-14 (Bangkok): EQUAL; 1 school (label S1); events 355, lessons 0, items 46, XP 677, active students 17 on both sides, every diff 0; identity ok; rejected 0 of 0; week active 25 of 25; negative-XP rows 0; elapsed 2033 ms; the checker exits 0 on the new file and on the kept first-probe file equality-2026-12-11.md (ERROR, no_day).
  - CI on the merged head was red on a master breakage that the merge inherited. `packages/ai` `phase-10-closeout.test.ts` and `apps/science-advantage` `housekeeping-phase12-closeout.test.ts` both require the `audit_20260603_housekeeping_batch` row in `measure/tech-debt.md`. Commit `5b1adfe87` moved that row to `measure/tech-debt-archive.md` to hold the 50-line cap. The row is restored to `measure/tech-debt.md`, and the PM row `forge/filled-shelves-sync` moves to the archive. Master's own head run `48648694547` fails the same two tests, so no rerun was issued.
  - Fix committed at `8ead89b62`. PR #30 merged to master at `deff7d9e6`; master run `48665814385` is green and both test files pass there.
- [x] 3.2 Red: tests for the evidence checker (check-evidence.test.ts; the phase acceptance of Phase 3 found that the checker accepted an EQUAL file with no school); the first run failed on an empty EQUAL, a MISMATCH with no nonzero diff, labels out of order and an EQUAL on a weekend. `0505471`
- [x] 3.3 Green: check-evidence.ts rejects the four cases; the Red tests and both real evidence files pass. `73e27db`
- [x] 3.4 Red: tests for the checker findings of the Phase 3 audits (date window and closed day for EQUAL and MISMATCH, school with events, exact integers, negative source counts, fixed diagnostics, no_day only with step 1, the two test gaps). `cf146b6`
- [x] 3.5 Green: check-evidence.ts passes the new tests. `667368f`
- [x] 3.6 Red: tests for a MISMATCH with a school that has no events on either side and for a MISMATCH with a negative events, lessons, items or active source count (the Phase 3 re-review of Review A). `148bc7d`
- [x] 3.7 Green: check-evidence.ts passes the new tests. `ea626c8`
- Late finding F6: tech-debt (a MISMATCH shape of a gate script; no delivered product file; the committed evidence is correct)
- Late finding B-F2: tech-debt (the spec states no title shape; the committed titles are clean)

## Phase 4: Closeout

- [x] 4.1 Closeout. The Phase 1, 2 and 3 acceptances and the final acceptance passed at the final head (final-acceptance-3596559.json). The closeout role archived the card on 2026-12-11, recorded the run evidence and pushed master. Done SHA `3596559` (the final acceptance head) and the closeout record `closeout-7f96f56`.
  - Facts changed: none. No price, date, status, number or name moved.
  - The answers to QM-1 to QM-12 are recorded in spec.md section 12.
  - Nonblocking findings A11, A12, ADV-7 to ADV-9, F5, F6 and B-F2 stay in measure/tech-debt.md row 49, as the escalation key records.
