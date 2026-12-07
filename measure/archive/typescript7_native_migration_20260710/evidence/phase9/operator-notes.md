# Operator notes: TypeScript 7.0.2 native CLI

The one default compiler is TypeScript 7.0.2. The root `package.json` declares
`typescript: 7.0.2` and `pnpm-workspace.yaml` holds `overrides.typescript: 7.0.2`.
Every workspace with a `check-types` script declares `typescript: 7.0.2`.

Five exact TypeScript 5.9.3 copies stay in named tool scopes. The config host is
`packages/config`, and its scope key is `@reading-advantage/config>typescript`.
The `typescript5` alias owners are `packages/architecture-enforcement`,
`apps/marketing`, `apps/reading-advantage`, and `apps/advantage-games`.

The CI gate is `node scripts/ci/typescript-resolution.mjs --mode gate`. It runs in
the `packages` job after the frozen install and before `pnpm turbo run check-types`.
It runs in the `affected` job after its install. It fails on a second default
compiler in a `check-types` workspace, and it prints one `RESOLVED_typescript_`
line for each scope.

The two pin files are the root `package.json` and `pnpm-workspace.yaml`. The
lockfile is `pnpm-lock.yaml`. A dependency change needs a frozen install.

The rollback sequence is `git revert --no-edit <P9_SWITCH_COMMIT>`, then restore
`overrides.typescript` to `5.9.3` and root `devDependencies.typescript` to
`^5.8.3`, then `corepack pnpm@11.8.0 install` to regenerate the lockfile, then
`corepack pnpm@11.8.0 install --frozen-lockfile`. The evidence is
`evidence/phase9/raw-logs/P9.5-rollback.log`.
