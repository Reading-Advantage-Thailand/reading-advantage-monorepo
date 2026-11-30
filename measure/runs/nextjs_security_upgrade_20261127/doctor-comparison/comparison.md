# Doctor comparison — Phase acceptance F3

## Scope

This record covers the Next.js security track only. It is evidence collection, not patch remediation. No source, test, manifest, pin, or lockfile changed.

## Immutable identities

- Track: `nextjs_security_upgrade_20261127`
- Phase: `Phase 1: Next.js security patch and verification`
- `phase_base_sha=7a4be820bba63408dda48b7ccf3308f5d468aa34`
- `role_base_sha=38619e4cba70191cdc7cc31e9033658246ab6ff6`
- Patched HEAD: `38619e4cba70191cdc7cc31e9033658246ab6ff6`
- Baseline HEAD: `00db249a385216b14ee9ac94bfbf500b554b2707`

Both worktrees were clean before their checks. Both HEADs remained unchanged after their checks.

## Environment parity

Both worktrees used Node `v24.19.0`, Corepack `0.35.0`, and pnpm `11.8.0`. The patched install resolves Next.js `16.4.6`. The baseline install resolves Next.js `16.4.1`.

The non-Next pnpm package-directory sets are identical. Raw environment evidence is in `environment.txt`.

## Exact doctor results

Patched command:

```bash
HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd /home/daniebo/Desktop/rama-worktrees/nextjs-security-upgrade && bash measure/doctor.sh'
```

Baseline command:

```bash
HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd /home/daniebo/Desktop/rama-worktrees/nextjs-security-baseline && bash measure/doctor.sh'
```

| Worktree | Exit | Structural steps | Architecture diagnostic |
|---|---:|---|---|
| Patched | 1 | Four PASS lines | Analyzer input snapshot hash does not match current bytes |
| Baseline | 1 | Four PASS lines | Analyzer input snapshot hash does not match current bytes |

The exact architecture diagnostic matches in both raw logs. The patched log also records two heavy-run load holds before execution. Both doctor runs classify the architecture result as a tool failure and exit 1.

Raw logs:

- `patched-doctor.log`
- `baseline-doctor.log`

## Snapshot identity versus semantic findings

The doctor diagnostic is a byte-identity failure. It is not an architecture boundary verdict.

`packages/architecture-enforcement/src/v2-manifest-validation.ts:889-898` includes these files in the analyzer input snapshot:

- `package.json`
- `pnpm-workspace.yaml`
- `apps/*/package.json`
- `packages/*/package.json`

The patch changes `pnpm-workspace.yaml` and twelve workspace manifests. All thirteen files are inside that snapshot scope. The patched snapshot mismatch is therefore expected from the declared dependency change.

The baseline produces the same mismatch before the patch. This proves the stale snapshot condition predates the Next.js patch.

## Semantic isolation attempt

Patched command:

```bash
HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd /home/daniebo/Desktop/rama-worktrees/nextjs-security-upgrade && corepack pnpm@11.8.0 architecture:check --skip-input-snapshot-pin --policy v2'
```

Baseline command:

```bash
HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd /home/daniebo/Desktop/rama-worktrees/nextjs-security-baseline && corepack pnpm@11.8.0 architecture:check --skip-input-snapshot-pin --policy v2'
```

Both commands exit 1 before the architecture checker starts. The nested package script selects pnpm `11.28.12`. The repository pin requires pnpm `11.8.0`.

Neither run produces an architecture verdict or findings count. Semantic parity remains unproven. No retry ran, as required.

Raw logs:

- `patched-architecture-skip-pin.log`
- `baseline-architecture-skip-pin.log`

## Evidence state

Files added under this directory only:

- `environment.txt`
- `patched-doctor.log`
- `baseline-doctor.log`
- `patched-architecture-skip-pin.log`
- `baseline-architecture-skip-pin.log`
- `comparison.md`
- `green-38619e4.log`

No commit was made. `git status --short` remains empty because `measure/runs/` is ignored. The audited patched HEAD remains `38619e4cba70191cdc7cc31e9033658246ab6ff6`.

## Direct pnpm 11.8.0 retry

`COREPACK_ENABLE_STRICT=1 corepack pnpm@11.8.0 --version` returned `11.8.0` before either check.

Patched command:

```bash
HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd /home/daniebo/Desktop/rama-worktrees/nextjs-security-upgrade && timeout 900 env COREPACK_ENABLE_STRICT=1 corepack pnpm@11.8.0 --filter @reading-advantage/architecture-enforcement exec tsx src/architecture-check-cli.ts --skip-input-snapshot-pin --policy v2'
```

Baseline command:

```bash
HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'cd /home/daniebo/Desktop/rama-worktrees/nextjs-security-baseline && timeout 900 env COREPACK_ENABLE_STRICT=1 corepack pnpm@11.8.0 --filter @reading-advantage/architecture-enforcement exec tsx src/architecture-check-cli.ts --skip-input-snapshot-pin --policy v2'
```

| Worktree | Heavy-run exit | Inner command exit | pnpm code | Semantic diagnostic |
|---|---:|---:|---|---|
| Patched | 1 | 2 | `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL` | V2 reconciliation manifest is invalid: Analyzer report hashes do not match current byte-identical reports |
| Baseline | 1 | 2 | `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL` | V2 reconciliation manifest is invalid: Analyzer report hashes do not match current byte-identical reports |

Both runs produced the same stderr line: `Architecture check failed: V2 reconciliation manifest is invalid: Analyzer report hashes do not match current byte-identical reports`. Stdout differs only by worktree path.

The direct command avoided the nested package script. The existing CI flag skipped only input snapshot pin validation.

Neither run reached architecture report generation. No finding names, finding codes, or findings count were produced. The observed failure matches, but architecture finding parity remains unproven.

Both HEADs stayed unchanged. Both worktrees stayed clean. Original logs were preserved.

New retry logs:

- `patched-architecture-direct-retry.log`
- `patched-architecture-direct-retry.stdout.log`
- `patched-architecture-direct-retry.stderr.log`
- `baseline-architecture-direct-retry.log`
- `baseline-architecture-direct-retry.stdout.log`
- `baseline-architecture-direct-retry.stderr.log`
