# Fixture: a Verification command uses a bare checks/ path.

- [ ] Task: P1.4 Install the workspace before any gate
  - Verification: `python3 checks/example.py measure/tracks/reading_standard_base_20261126/decisions.md`
  - Record the install exit with `pnpm install --frozen-lockfile` in the worktree root.

- [b] Task: P1.9 Measure - User Manual Verification 'Phase P1: Surface list, decisions, and four gate baselines' (Protocol in workflow.md) deferred:pm
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/phase-p1-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p1-verification.md`
