# Fixture: commands carry the full prefix, prose stays short.

- [ ] Task: P1.4 Install the workspace before any gate
  - Test-first note: write `checks/example.py` first. It must fail on the missing file.
  - Verification: `python3 measure/tracks/reading_standard_base_20261126/checks/example.py measure/tracks/reading_standard_base_20261126/decisions.md`
  - Green evidence: `test -f measure/tracks/reading_standard_base_20261126/gates/README.md` exits 0. Raw files stay as `gates/example-before-deps.*`. The `gates/<gate>.log` pattern names each log.
  - Record the install exit with `pnpm install --frozen-lockfile` in the worktree root.

- [b] Task: P1.9 Measure - User Manual Verification 'Phase P1: Surface list, decisions, and four gate baselines' (Protocol in workflow.md) deferred:pm
  - Test-first note: no Red phase.
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/phase-p1-verification.md && grep -q 'Pass' measure/tracks/reading_standard_base_20261126/phase-p1-verification.md`
