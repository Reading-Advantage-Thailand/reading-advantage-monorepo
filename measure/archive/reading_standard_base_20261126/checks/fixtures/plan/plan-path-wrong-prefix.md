# Fixture: a command path with junk before the track prefix.

- [ ] Task: P1.4 Install the workspace before any gate
  - Verification: `python3 wrong/measure/tracks/reading_standard_base_20261126/checks/example.py`
  - Record the install exit with `pnpm install --frozen-lockfile` in the worktree root.

- [b] Task: P1.9 Measure - User Manual Verification 'Phase P1' (Protocol in workflow.md) deferred:pm
  - Verification: `test -f measure/tracks/reading_standard_base_20261126/phase-p1-verification.md`
