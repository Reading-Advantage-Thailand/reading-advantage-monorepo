# Plan — Vitest 5.1 upgrade (light card)

PM order (2026-11-29, from Daniel's links): "Vitest 5.1 adds `--changed <git-ref>` and `--since-last-run`, which run only the tests a change can affect. You are on Vitest 4.1. After your current In-progress card, take a small tooling card: upgrade to Vitest 5.1, then use `--changed` in Red/Green inner loops and keep the full suite for gates (add both lines to AGENTS.md). Lightest gates: the full suite passes on 5.1."
Started 2026-12-13: typescript7_native_migration_20260710 is archived (2026-12-08). Version policy: this card is the explicit migration task for the Vitest major upgrade.

## Phase 1

- [x] 1.1 Find every vitest pin (package.json files, catalogs, the lockfile) and the latest 5.1.x on npm; record them. `232e906f5`
  - Evidence: `measure/tracks/vitest_5_1_upgrade_20261129/pins.md`.
  - 44 `package.json` files hold a vitest pin (44 `vitest`, 18 `@vitest/coverage-v8`, 1 `@vitest/ui`; 63 lines). Override `vitest: 4.1.8` in `pnpm-workspace.yaml` line 121.
  - Lockfile resolves `vitest` to `4.1.8` only (44 importers); `@vitest/ui` to `4.1.9` (1 importer).
  - Latest 5.1.x is `5.1.2` (2026-11-25). Peers: `vite ^6.4 || ^7 || ^8` (repo has `8.1.6`), Node `^22.12 || ^24 || >=26` (repo CI and Docker use 22). No Vite or Node change needed; `@types/node` 20 gives a peer warning only.
  - Jest workspaces: `apps/advantage-games`, `apps/reading-advantage`, `packages/reading-advantage-scripts`.
- [~] 1.2 Upgrade all vitest pins (and @vitest/* companions) to 5.1.x in one change; refresh the lockfile.
- [ ] 1.3 Full suite on 5.1: every workspace with a vitest test script passes, or each failure matches the pre-upgrade failure set by name.
- [ ] 1.4 Add two lines to AGENTS.md: Red/Green inner loops use `vitest --changed <base>`; gates run the full suite.
- [ ] 1.5 Commit, push, and record the commit on each task.
