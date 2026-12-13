# Plan — CI red on master (light card)

Light card, created 2026-12-13. No spec. CI is red on master at `41dc088cc` (run 49118207044).

- F1 (job "Check accounting"): `sql.begin is not a function` in `signMonthlyClose`. F1 is a regression of `explicit_state_machines_20261129` (P2-3). The accounting candidate of this push must not be promoted until F1 is fixed.
- F2 (job "Build, Lint, and Test", step "CI selector tests"): `scripts/ci/__tests__/shadcn-ratchet-typescript7.test.mjs:256` expects old pins (next 16.4.6, vitest 4.1.8).
- F3 (job "Check primary-advantage"): `@reading-advantage/api#test`, `auth-security-phase3-signup-removal.test.ts:263`, TimeoutError 5000 ms.

## Phase 1

- [~] 1.1 Diagnose F1 to F3 and the earlier red runs. Evidence in `measure/tracks/ci_red_master_20261213/diagnosis.md`.
- [ ] 1.2 Red then Green for F1: a failing test that reproduces `sql.begin is not a function` with the CI setup; the fix; the accounting suite green with the CI command.
- [ ] 1.3 F2: move the pins in `shadcn-ratchet-typescript7.test.mjs` to the current pins. Read the test first and decide: read the pins from `package.json` or hold them.
- [ ] 1.4 F3: decide if the timeout is flaky. Run the test 5 times locally through heavy-run, read its code (a 5000 ms default timeout with a heavy import?), then fix or record.
- [ ] 1.5 Review A (one pass) and closeout, with a push after the CI of the fix is green.
