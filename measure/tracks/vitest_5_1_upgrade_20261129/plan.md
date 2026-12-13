# Plan — Vitest 5.1 upgrade (light card)

PM order (2026-11-29, from Daniel's links): "Vitest 5.1 adds `--changed <git-ref>` and `--since-last-run`, which run only the tests a change can affect. You are on Vitest 4.1. After your current In-progress card, take a small tooling card: upgrade to Vitest 5.1, then use `--changed` in Red/Green inner loops and keep the full suite for gates (add both lines to AGENTS.md). Lightest gates: the full suite passes on 5.1."
Started 2026-12-13: typescript7_native_migration_20260710 is archived (2026-12-08). Version policy: this card is the explicit migration task for the Vitest major upgrade.

## Phase 1

- [~] 1.1 Find every vitest pin (package.json files, catalogs, the lockfile) and the latest 5.1.x on npm; record them.
- [ ] 1.2 Upgrade all vitest pins (and @vitest/* companions) to 5.1.x in one change; refresh the lockfile.
- [ ] 1.3 Full suite on 5.1: every workspace with a vitest test script passes, or each failure matches the pre-upgrade failure set by name.
- [ ] 1.4 Add two lines to AGENTS.md: Red/Green inner loops use `vitest --changed <base>`; gates run the full suite.
- [ ] 1.5 Commit, push, and record the commit on each task.
