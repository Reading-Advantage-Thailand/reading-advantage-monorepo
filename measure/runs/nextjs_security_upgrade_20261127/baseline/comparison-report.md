# Controlled baseline comparison — Next.js patch (2026-11-30)

## Scope and provenance

- Baseline worktree: `/home/daniebo/Desktop/rama-worktrees/nextjs-security-baseline`,
  detached at exact `00db249a385216b14ee9ac94bfbf500b554b2707` (pre-patch Red HEAD,
  parent of patch commit `9613f5f8f`). Verified clean, pins 16.4.1.
- Patched worktree: `/home/daniebo/Desktop/rama-worktrees/nextjs-security-upgrade`,
  final Green HEAD `a4803dbab0f7941098d46acb26ca21f850615125` plus record-only
  commit `6f0f32c960585c5d7416d9b42629234609f4ec1e`.
- Baseline install: `HEAVY_MIN_AVAIL_MB=1500 HEAVY_PRIORITY=p2 ... heavy-run.sh -c 'cd <baseline> && timeout 900 corepack pnpm@11.8.0 install --frozen-lockfile'` exit 0, installed root `next` 16.4.1. No source or pin was edited in the baseline worktree.
- Prerequisite workspace builds were replicated in the baseline before comparison
  with the same existing scripts. `api` and `codecamp-knowledge` builds exit 2 on
  both trees with the same source diagnostics. Raw logs: `prebuild-*.log`.
- Every comparison command ran one at a time in the foreground through the same
  heavy-run settings, runner, CWD, and DB runtime as the Green run. Raw stdout and
  stderr are in `patched-<name>.log` and `baseline-<name>.log` in this directory.
  Exit codes are in `summary.txt`.

## Per-app comparison

Classification: `identical` = same exact failing test names / diagnostic codes and
files on both trees; `non-comparable, resolved` = the first recorded run had a
different prerequisite dist state, a matched-precondition re-run is identical;
`path-only` = same failure, only the worktree path in the message differs.

| App / command | Green exit | Baseline exit | Exact identifiers compared | Classification |
|---|---|---|---|---|
| www / test | 1 | 1 | `primary-page-images.test.ts > drift guard > finds every fixture string in the brief and the image list` | identical |
| accounting / test | 1 | 1 | `intake-documents-list.test.tsx > renders a year-file duplicate row...` (self-declared missing component) | identical |
| accounts / test | 1 | 1 | `product-role-rejection.test.ts` collection block; first run named `codecamp-knowledge`, matched re-run and baseline named `knowledge-space-core` | non-comparable first report, identical on re-run |
| advantage-games / check-types | 2 | 2 | `content-route.ts(211,13) TS2322` | non-comparable first run (309 lines from missing dists), matched re-run identical |
| advantage-games / test | 1 | 0 | Green first run: 14 suites blocked on missing `api`/`game-cartridges` dists; matched patched re-run 193 suites / 1868 tests pass, same as baseline | non-comparable, resolved by matched preconditions |
| advantage-games / build | 1 | 1 | `Module not found: Can't resolve '@reading-advantage/game-cartridges'` then `content-route.ts TS2322` | identical |
| codecamp / check-types | 2 | 2 | 21 identical TS identifiers (implicit-any, missing `activity-react`) | identical |
| codecamp / test | 1 | 1 | 11 identical identifiers: session-expiry, cold-start, Cloud Run contract, collection errors | identical |
| codecamp / build | 1 | 1 | 9 identical `Module not found` identifiers from unbuilt `domain` dist | identical |
| reading / check-types | 134 | 134 | `FATAL ERROR: Ineffective mark-compacts near heap limit` | identical |
| reading / test | 1 | 1 | `assignment-status-enum-red.test.ts > packages/api check-types exits 0 (proves progress.ts:54 TS2322 fixed)` | identical |
| reading / build | 1 | 1 | 7 identical `Module not found` identifiers from unbuilt `domain` dist | identical |
| sales / test | 1 | 1 | 12 identical identifiers: approval metadata, curriculum graph, unbuilt knowledge packages | identical |
| sales / build | 1 | 1 | 5 identical `Module not found` identifiers from unbuilt `domain` dist | identical |
| science / test | 1 | 1 | `ECONNREFUSED 127.0.0.1:5432`, Drizzle migrate exit 1 | identical |
| science / unit config | 1 | 1 | 16 identical audit/graph and sales-knowledge identifiers | identical |
| storytime / check-types | 2 | 2 | 4 identical `TS2307` missing generated `.webp`/`.svg` assets | identical |
| storytime / test | 1 | 1 | 11 identifiers; only difference is the worktree path in `Missing .../media-list-w01.md` | path-only, same failure |
| workbooks / test | 1 | 1 | 12 identical identifiers, `knowledge-space-core` collection block | identical |
| workbooks / build | 1 | 1 | 5 identical `Module not found` identifiers from unbuilt `domain` dist | identical |
| primary / check-types | 2 | 2 | `route.ts(79,50) TS2339 Property 'learningEvidence' does not exist` | identical |
| primary / test | 1 | 1 | 65 identical identifiers including `app-nav.test.tsx`, `chapter-page.test.tsx`, preview guard | identical |
| primary / build | 65 | not run | standing deny, see below | non-comparable by policy, not a test result |

## Primary build policy

`heavy-run.sh:1352` denies before the lock and exits 65 with
`heavy-run: refused: PM rule 11-10 03:20: no local Primary Next build on this machine (tower)`.
Rules live in `/home/daniebo/.config/ra-slots/heavy-deny.txt`; the fourth rule matches
`pnpm .*--filter[ =]primary-advantage.* (build|start|dev)`. The script documents the
path as fixed with no override variable. This is a standing protected-build rule, not
an order-only constraint. No bypass was attempted on either tree; the baseline Primary
build was not run. A local Primary build needs a PM policy decision, not a rerun order.

## Result

- No patch-only regression was identified. Every nonzero Green command has an exact
  baseline counterpart with the same failing test names, diagnostic codes, and files,
  after matched-precondition re-runs for the two dist-state artifacts.
- No baseline-only improvement remains after matched preconditions.
- Storytime differs only in the checkout path embedded in an assertion message.
- Primary build is a policy refusal on both trees, not a comparison result.
- Attribution is established by these exact logs, not by the fact that a source file
  is untouched. The review pass still owns the final verdict. This report does not
  claim AC5 or the aggregate suite passed.

## Raw evidence

- `summary.txt`, `comparison.txt`: exit codes and automatic identifier diffs.
- `patched-*.log`, `baseline-*.log`: full stdout and stderr for each command.
- `patched-rerun-ag-test.log`, `patched-rerun-ag-check-types.log`,
  `patched-rerun-accounts-test.log`: matched-precondition re-runs; originals retained
  as `patched-ag-test.log`, `patched-ag-check-types.log`, `patched-accounts-test.log`.
- `prebuild-*.log`: replicated prerequisite workspace builds on the baseline.
