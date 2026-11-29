# Phase 3 Manual Verification — TypeScript 7 trial (PM step 1)

Track: `typescript7_native_migration_20260710`.
Phase: Phase 3: TypeScript 7 trial (PM step 1).
Worktree: `/home/daniebo/Desktop/rama-worktrees/ts7-phase3`, branch `ts7/phase3`.
Role base SHA: `6d4c3695a61c9977e5952f0a8393ae53e22a743e`.
Record-only author route: `opencode-go/hy4-flash-free#none`, picker run 6565.
Delegation: PM 2026-11-30 04:50 (manual verification at immutable HEAD after TR7 review and TR8 Green).

## Scope

This record closes the manual verification task of Phase 3. The PM accepted the Phase 3 trial
evidence and closed this task on the recorded results below. The PM explicitly does not accept
the Phase 3 mechanical gate. Phase acceptance still runs as a separate step. The phase is not
marked accepted and no closeout metadata is written by this record.

This record changes only the plan marker, this verification file, and `measure/tech-debt.md`.
No test, report, source file, metadata file, registry, Phase 4 marker, or Phase 5 marker changed.
No push, deploy, install, cleanup, worktree, branch, gcloud, or background shell action ran. The
remainder stays shelved until the immutable Phase 3 acceptance runs (PM instruction).

## PM decision (preserved exactly)

PM decision 2026-11-30 04:50, preserved word for word from the delegation:

- 42 valid pairs. Median TypeScript 7 / TypeScript 5.9.3 time is 1.389 (38.9% slower).
  Median TypeScript 7 / TypeScript 5.9.3 peak RSS is 0.471 (52.9% lower).
- 40 regressions: 18 fixed, 22 held, 0 open. The PM accepts this disposition.
- 19 peers and 20 JA-1 pairs verified. The PM accepts these counts.
- TR7 Review A failed on test meaning. The report is accepted as trial evidence only.
  The report is DO NOT USE FOR ROLLOUT.
- The repository stays on TypeScript 5.9.3. No rollout. No second compiler in CI.
  Phase 5 is not started.

## Immutable evidence accepted by the PM

| Evidence | Location | Result |
|---|---|---|
| Type checks (time, RSS, diagnostics) | `evidence/phase3/trial/typecheck-ts7.json` | 43 workspaces; medians and dispositions accepted by PM as recorded above |
| Trial report | `evidence/phase3/ts7-trial-report.md` | Four fenced blocks; consumer table, peer pass, JA-1 reconciliation, decision request |
| Regression record | `evidence/phase3/trial/regressions-after.json` | 40 rows: fixed 18, pm-decision 22, open 0; verdict `regressions-found` |
| Fix record | `evidence/phase3/trial/fixes.json` | G1 to G4 fixes and JA-1 deferrals |
| Beta extra data point | `evidence/phase3/trial/beta-extra.json` | 7.1 beta rows labeled extra data point, `gate_use` false |
| TR7 Green correction | `green-p3t-tr7-99ca892.log`, commit `c4f70e9bf` | Peer pass 19 exact names; 20 JA-1 pairs reconciled |
| TR7 Final Review A | `review-a-tr7-ad02118.json`, `.log` | Status `fail`; test meaning defect F2; `retry_recommendation: retry_implementation` |
| TR8 Green | `green-p3t-tr8-0fe5ab1.log`, commit `2c0df4cd` | Trial worktree and branch removed; 58-test TR8 gate OK |

## Review and rollout boundary

The corrected TR7 report is accurate in content. Independent joins in Review A confirm all 20
JA-1 pairs, 37 direct file entries, three indirect paths, 19 exact peer names, and the 16-name
`other_peer_consumers` set. Review A fails on test meaning only: `_ja1_contract_problems` checks a
Phase 5 action only in the indirect branch. Removing `action` and `phase5_gate` from all eight
unresolved direct rows leaves all 17 `P3TrialReportTests` passing. The report values are correct;
the test is the defect. The PM closes TR7 with the defect in tech debt and a `DO NOT USE FOR
ROLLOUT` note. The Phase 3 report stays trial evidence only. No rollout follows from this
verification.

## Known test residuals preserved (not product defects)

- Ten `P3TrialFixFinalTests` TR5-GF-1..5 closeout record-shape failures. These stay under the PM
  cap of 2026-11-29 17:35. They are unchanged by this record.
- Five Phase 2 stale-evidence failures: `test_gate_results_complete`, `test_green_commits_in_scope`,
  `test_lock_diff_in_scope`, `test_probe_logs_hold_status`, `test_repo_values_are_cited`. These are
  from plan line 168 and strategy 5b.10. They stay unchanged.
- Two `P3TrialFixG4Tests` guards, `test_positive_control_exact_consumers` and
  `test_negative_variants_exact_consumers`, now fail with `FileNotFoundError` in
  `_g4_unstable_members`. They read the live trial TypeScript install, which the PM removed in
  TR8. These two are consequences of the mandated trial removal, not product defects. Both are
  recorded in `measure/tech-debt.md` with the repro command from the TR8 Green log. No committed
  test changed.

## Repro command for the two G4 guard residuals

From `measure/runs/typescript7_native_migration_20260710/green-p3t-tr8-0fe5ab1.log`:

```bash
PYTHONDONTWRITEBYTECODE=1 \
P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e \
P3_TR5_BASE=28742976da03bd8c677087996fe7bab828b3f2b1 \
P3_GREEN_COMMITS="366734bb6191c166845dacb8a7ede7934c163e70 8e988bf24450fcc4312b4690cb8ff8428a51a972 578e8feac7a5d68e17008f69ff5c2b2bbe9a5574 56042129748565599c98459bf579b2e432d8a3a4 8dd9804721a5771bf2b4982a77ff437032ce522d 437840ccef267bae442fcdf2b47c0d92382db939 3018355fba62b3a1c3723e3bdbf6cc797b291fc0 be578b6d0b9c18307da789c780373c20345b84e5 727cacca44f62eaf714f8f0469feaed97930a059 a17031aa8cafa5a1a10beb899c86f321443cc38a 7a71477e8f5774c70c916946c2fbae28eda70b02 c4f70e9bff62a457b9d466d3d1c42f065dbe96e5" \
python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_trial
```

Whole trial module result: exit 1, `Ran 244 tests`, `FAILED (failures=12)`, no `errors=` part.
Ten are the known GF residuals. Two are the G4 guards above.

## Outcome

Manual verification task: closed complete on the PM decision. The PM accepts trial evidence only.
Phase 3 phase acceptance remains to run. No rollout, no second compiler in CI, no Phase 5 start.
The repository stays on TypeScript 5.9.3.
