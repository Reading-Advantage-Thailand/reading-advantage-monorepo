# Plan — CI red after the lazy bundles push (light card)

Light card, created 2026-12-14. No spec. CI run 49224276271 on master at 0bbddbec1 failed for two reasons. This card fixes reason 2 and opens the repair card. Reason 1 is fixed by a later job.

Cause: CI run 49224276271 at 0bbddbec1 failed: two DATABASE_BOUNDARY violations (pg import and client in the runtime check script) and the AI closeout test missing the tech-debt row audit_20260603_housekeeping_batch (a build session of the lazy bundles track moved it to the archive). The product code and the bundle targets are not affected. No deploy ran.

Gates: Light card. No spec, no review, no phase gates.

## Phase 1

- [x] 1.1 Restore the tech-debt row audit_20260603_housekeeping_batch in measure/tech-debt.md; archive a row that no test needs. `341259966`
  - Evidence: the row came back verbatim from `measure/tech-debt-archive.md` (old line 21) into `measure/tech-debt.md` line 15. The 2026-05-14 `codecamp_curriculum, codecamp_advantage, codecamp_qa_prod_20260517` row moved verbatim to `measure/tech-debt-archive.md` line 23; no test reads it (grep for its date, its item, and its phrases finds only code comments and the pinned deployment-gate row of 2026-06-08, which stays). `tech-debt.md` stays at 50 lines. AI closeout test: 1 file, 11 passed. `bash measure/doctor.sh` exit 0; the three structural guards pass and the architecture step returns a boundary verdict. No V2 pin hash mismatch appeared.
- [x] 1.2 Replace the pg import of apps/reading-advantage/scripts/lazy-bundles-runtime-check.mjs by psql through the container. `f4e657a8c`, `bf404185a`, V2 pin `4aa92708e`. — bf404185a
  - Docker receives only PATH and HOME. The script refuses all non-empty PG* variables, both database URLs and POSTGRES_PASSWORD, POSTGRES_USER and POSTGRES_DB before client access.
  - Jest (scripts, lazy bundles and popup): 20 suites and 291 tests passed. ESLint and check-types reported no errors.
  - Full app: 239 suites and 1895 tests passed. Jest skipped 14 suites and 14 tests. No failures.
  - `pnpm architecture:check --skip-input-snapshot-pin --policy v2`: `architecture check: analysis-error (files=7385, findings=877, parseErrors=1)`. Local error: `MODULE_RESOLUTION_ERROR apps/accounting/next-env.d.ts:4:1`.
  - The JSON report showed zero findings for the script and its new test. Other files accounted for all 750 DATABASE_BOUNDARY findings.
  - The production build `.next/bundle-fix` passed the runtime check with the disposable database (`INSERT 0 5`).

  ```text
  PASS R1 14 of 14 phases: heading visible, phase-skeleton 0, marker chunk received, browser POST 0 each
  PASS R2 4 of 4 games: ready element visible, game-loading 0, marker chunk received, browser POST 0 each
  PASS R3 K=3: aborts 4, boundary shown, browser POST 0, setup POST 1, GET 3 after failure, GET 3 and heading visible after reload
  PASS R4 aborts 6, browser POST 1, setup POST 0, GET 1 before Start, GET 1 and rows 1 after failure, GET 1 and phase 1 heading after reload
  PASS R5 game wizardZombie: aborts 2, boundary shown, browser POST 0, setup POST 1, GET 10
  RESULT: 5 of 5 cases passed
  script-exit=0
  ```

  - The trap stopped the server and removed the container and `.next/bundle-fix`. Docker listed no matching container. `ss` showed no listeners on 3111 or 5544.
  - `next typegen` succeeded. `next-env.d.ts` imports `.next/types/` and contains no `bundle-fix`.
- [x] 1.3 Push master and show CI green. CI run 49257951153 passed at f04412af9. The selector test failed at a910129db because Storytime increased utils_rows to 8 (case A). Timeout fix run 49249809663 passed. — f04412af9
  - Evidence: Push held: HEAD would select www-reading-advantage (direct production deploy) because of packages/ui/src/; a deploy is the owner gate; the CI timeout fix (3 tests, 10 s) is committed locally in 591e86661, 3fbad3855, 5cc9d1bac; CI run 49232606851 is red on three timeouts (the repair push bd729c765)
  - Evidence: Three tests exceeded 5 s in CI run 49232606851 (5,336 to 5,714 ms). They took 2,966 to 3,419 ms in the last green run and 592 to 1,687 ms locally. Commit 3fbad3855 sets a 10 s timeout for these three tests.
- [x] 1.4 Close the card with evidence. Timeout fix run 49249809663 passed. Run 49257951153 passed after the selector fix for Storytime (case A, utils_rows=8) corrected the failure at a910129db. — f04412af9
  - www-reading-advantage live check after the approved rebuild: CD run 49255790447 succeeded; revision www-reading-advantage-00287-jtz serves 100%; https://www.reading-advantage.com/en and /en/about answer 200 with 0 console errors, 0 page errors, 0 failed requests; the rollback tag www-rollback (00274-pp5) is intact; no rollback
- [x] 1.5 Fix the CI selector test after the Storytime change. Repair card: ed58a3c4b; selector suite 269 passed, 1 skipped. — f04412af9

Facts changed (for the PM): none
