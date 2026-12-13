# Diagnosis — CI red on master (2026-12-13)

Run 49118207044, commit `41dc088cc`. No product code changed. All facts come from read-only CI logs and local runs through heavy-run.

## F1 — job "Check accounting": `sql.begin is not a function`

**Cause: the test double is stale. The production code is correct.**

- Commit `1d583c20c` (explicit_state_machines_20261129, P2-3) changed `signMonthlyClose` to save through `saveWithAuditEvent`. The adapter `packages/backend/src/modules/accounting/postgres-monthly-close-repository.ts:271-296` runs it in one `sql.begin(...)` transaction.
- `apps/accounting/app/api/monthly-close/monthly-close.adversarial.test.ts:52-56` mocks `createAccountingRuntimeClient`. The mock returns a plain tagged-template function. It has no `begin` member. The file header says the real repository stays in the test, so the real adapter now reaches `sql.begin`.
- The commit updated the adversarial test of `packages/backend` (a fake repository) but not this app test. Since `cf441cfbb`, `apps/accounting` changed only in two intake review tests and `accounting-intake-document-repository.ts`.
- Six rows fail, at lines 313, 345, 429, 449, 465, 475. Each row signs a close through the route.

**Why local passes and CI fails: a stale build output, not a config difference.**

- `apps/accounting` imports `@reading-advantage/backend` through `packages/backend/dist` (the `exports` of its `package.json`).
- The local `dist` was built on 2026-12-08, before `1d583c20c`. It holds 0 uses of `saveWithAuditEvent`, so it ran the old two-step `save`. The old code needed no `begin`.
- CI builds the dependencies first (step "Build, lint, type check, and test the app and its dependencies"), so it loads the new adapter.
- Proof: `pnpm --filter @reading-advantage/backend run build`, then the same test file locally. Result: 6 failed, 53 passed, the same six rows as CI. This ran on the local runner v4.1.8, so the runner version (CI uses v5.1.2) is not the cause. The test config, env vars, and test selection are the same.
- The local install is also stale for the test runner (v4.1.8) and for the root typescript. Run `pnpm install` before a local check.

**Production risk: none from this defect.** `createAccountingRuntimeClient` returns a `postgres.Sql` from postgres.js (`packages/db/src/accounting/client.ts:107-145`), and that type has `begin`. `apps/accounting/app/lib/monthly-close.ts:38-41` passes it unchanged to the repository. No wrapper or pool object sits between them.

**Fix (task 1.2).** Give the SQL double in this test a `begin(callback)` member. It runs the callback with the same statement handler and keeps the compare-and-swap rule. Red first: rebuild `packages/backend/dist` so the test fails locally as in CI. The two other mocks of `createAccountingRuntimeClient` (`app/lib/__tests__/submissions.test.ts`, `app/filings/__tests__/filings-page.test.tsx`) passed in CI, so they need no change.

**Regression of the state machine work: yes** (test side only).

**Side note.** The workflow "CD — apps" for `41dc088cc` finished with success, and its job "Build and deploy accounting" ran, while CI is red. The PM must confirm that the accounting candidate has no traffic and does not get promoted until F1 is fixed.

## F2 — step "CI selector tests": stale pins in the ratchet test

**Cause.** `scripts/ci/__tests__/shadcn-ratchet-typescript7.test.mjs:256` compares the `overrides:` block of `pnpm-workspace.yaml` with the block at `BASE_SHA` `f81a6f5cc`. Two pins moved, so the blocks differ:

| Pin | Base | Now | Moved by |
| --- | --- | --- | --- |
| next | 16.4.6 | 16.5.1 | `3c1095e78` (nextjs_16_5_20261203), merged by `01761d91e` |
| test runner | 4.1.8 | 5.1.2 | `ba18e090d` (vitest_5_1_upgrade_20261129) |

Neither card updated the test.

**Older than the state machine card: yes.** Master CI was green until 2026-12-12 11:33Z (run 48969269147). Run 48969556071 on `01761d91e` (the Next 16.5.1 merge) was the first red. Every later red run on master fails in this step. CI stops there, so the later steps never ran. Other failures can hide behind it.

**Local check.** The test fails locally too (2 rows: the overrides row, and "root typescript is 7.0.2" because the local install is stale). The second row does not fail in CI.

**Proposed fix (task 1.3).** The test guards the exception set (the `typescript` and `typescript-estree` override lines), not the version pins. Compare the two blocks after removing the pin lines that other cards own (`next`, the test runner, and likely `react`, `react-dom`, `vite`, `drizzle-orm`). Do not hold new numbers: the pins would go stale at the next upgrade. Keep the check that the block has no `@typescript-eslint/typescript-estree>typescript` line.

## F3 — job "Check primary-advantage": test timeout

**Cause: a slow synchronous file scan with the default timeout of 5000 ms. Flaky, not a logic fault.**

- Test: `packages/api/src/__tests__/auth-security-phase3-signup-removal.test.ts:263` ("scans apps/** and reports zero auth-client register consumers"). It walks the whole `apps/**` tree with `readdirSync` and `statSync`. It was added on 2026-06-12 and has not changed since.
- Local: 121 ms, and 5 of 5 runs passed. CI: 5744 ms in this run (runner v5.1.2). The same test took 3912 ms in run 49061385566 (runner v4.1.8) and passed. The CI api suite takes about 160 s, with many files in parallel and a cold disk. The test sits at 80% to 115% of the limit.
- The code does not depend on the state machine work or on the runner version.

**Older than the state machine card: yes** (near the limit before it, and the tree only grows).

**Proposed fix (task 1.4).** Set an explicit timeout of 30 s on this row. Replace `statSync` per entry with `readdirSync(dir, { withFileTypes: true })`. Optionally list files with `git ls-files`.

## Earlier red runs

All 26 red CI runs on master before this one (since 2026-12-12 11:37Z) fail in "CI selector tests" with the F2 assertion. This includes the three named runs: 49084311080 (`b2e11225e`), 49082280635 (`346a8e433`), and 49080829354 (`3a31e7e3d`). Their only failing job is "Build, Lint, and Test".

Two other failures appear once each, beside F2, and not in later runs:

- 49061385566: job "Check primary-advantage", test `merge-characterization.order-word.test.tsx` ("Unable to find ... 0:00"). A timer text row.
- 49076034586: job "Check codecamp-advantage", `check-types` errors (`toHaveTextContent` missing on `Assertion`). A jest-dom matcher typing issue.

None of these relates to the state machine card (commit `1d583c20c`, 2026-12-13 15:50 +0700). F1 appears first in run 49118207044. The earlier runs stopped at F2 or did not select the accounting app. F3 failed first in this run.

## Summary

| Item | Cause | State machine regression | Production risk |
| --- | --- | --- | --- |
| F1 | Stale `sql` double without `begin`; local `dist` was stale | Yes (test only) | None |
| F2 | Test holds old `next` and runner pins | No (older, Next 16.5.1 merge) | None |
| F3 | Default 5000 ms timeout on a tree scan; CI takes 4 to 6 s | No | None |
