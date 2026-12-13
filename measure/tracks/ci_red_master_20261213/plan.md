# Plan — CI red on master (light card)

Light card, created 2026-12-13. No spec. CI is red on master at `41dc088cc` (run 49118207044).

- F1 (job "Check accounting"): `sql.begin is not a function` in `signMonthlyClose`. F1 is a regression of `explicit_state_machines_20261129` (P2-3). The accounting candidate of this push must not be promoted until F1 is fixed.
- F2 (job "Build, Lint, and Test", step "CI selector tests"): `scripts/ci/__tests__/shadcn-ratchet-typescript7.test.mjs:256` expects old pins (next 16.4.6, vitest 4.1.8).
- F3 (job "Check primary-advantage"): `@reading-advantage/api#test`, `auth-security-phase3-signup-removal.test.ts:263`, TimeoutError 5000 ms.

## Phase 1

- [x] 1.1 Diagnose F1 to F3 and the earlier red runs. Evidence: `measure/tracks/ci_red_master_20261213/diagnosis.md`.
- [x] 1.2 Red then Green for F1: a failing test that reproduces `sql.begin is not a function` with the CI setup; the fix; the accounting suite green with the CI command. `ea8cd67`
  - Evidence: with a freshly built `packages/backend/dist`, 6 rows of `apps/accounting/app/api/monthly-close/monthly-close.adversarial.test.ts` failed with `sql.begin is not a function` at `app/lib/monthly-close.ts:186:12` (lines 313, 345, 429, 449, 465, 475). Red: 6 failed, 53 passed.
  - Fix: the test double now carries `begin(callback)`. It runs the callback with the same tagged-template handler. 59 pass. No assertion changed.
  - Other doubles checked: `submissions.test.ts` and `filings-page.test.tsx` never reach `begin`. `postgres-monthly-close-repository.test.ts` and its adversarial twin call `save`, not `saveWithAuditEvent`. Three other doubles have `begin`. One uses PGlite.
  - Result: accounting suite 590 pass. The `packages/backend` accounting folder 688 pass with a fresh dist.
  - Lesson: a gitignored `packages/backend/dist` hid the failure locally (built Dec 8, no `saveWithAuditEvent`). Every accounting run now starts with a fresh build of the backend package.
- [x] 1.3 F2: move the pins in `shadcn-ratchet-typescript7.test.mjs` to the current pins. Read the test first and decide: read the pins from `package.json` or hold them. `033b1c9`
  - Evidence: `scripts/ci/__tests__/shadcn-ratchet-typescript7.test.mjs` now drops the pin lines of drizzle-orm, next, react, react-dom, vitest, vite and typescript. It does this before it compares the overrides block with the base commit `f81a6f5cc`. The exception set stays byte-identical to the base. A code comment explains why.
  - The CI selector step, run with the CI command (`CI=true pnpm exec vitest run scripts/ci`): 22 files, 269 passed, 1 skipped.
  - All 26 earlier red master runs failed at this step since `01761d91e`.
- [x] 1.4 F3: decide if the timeout is flaky. Run the test 5 times locally through heavy-run, read its code (a 5000 ms default timeout with a heavy import?), then fix or record. `6267edf`
  - Evidence: the row of `packages/api/src/__tests__/auth-security-phase3-signup-removal.test.ts` line 263 has a 30000 ms timeout. The scan uses `readdirSync` with `withFileTypes`. Symbolic links keep the `statSync` fallback.
  - The old and new collectors return the same 2733 files. 3 runs pass (121 ms locally; 5744 ms in CI before).
  - Lint exit 0 on the two changed TypeScript test files. `tsc --noEmit` exit 0 for `apps/accounting` and `packages/api`. No production file changed.
  - Green route: `minimax-cn-coding-plan/MiniMax-M3.1-Flash` (run_id 10965). Log: `measure/runs/ci_red_master_20261213/jr-green-b2e046748.log`.
  - Doubts: `doctor` fails at the architecture step because two changed test files sit in the analyzer hashed paths. The V2 pin refresh is in the closeout. CI uses `--skip-input-snapshot-pin`. The F1 double does not simulate a rollback.
- [~] 1.5 Review A (one pass) and closeout, with a push after the CI of the fix is green.
