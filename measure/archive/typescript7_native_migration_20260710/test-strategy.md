# Test Strategy: TypeScript 7 Native Compiler Migration (one-compiler design)

Revision: 2026-11-05 amendment. role_base_sha: `0daf3547808319142ae02a3f62d61c3c7aed78c4` (the
commit that rewrote `spec.md` and `plan.md`). Author model: claude-code/claude-sonnet-5-5.

This strategy covers the amended plan: Phase 2 (vinext 1.x), Phase 3 (TypeScript 7 trial), Phase 4
(Cloudflare preparation), and Phase 5 (gated rollout). Phase 2 has the full section. Phases 3 and 4
have outlines. The full sections come before each phase starts. Phase 5 waits for Daniel.

Revision 2026-11-28 (Phase 3, first task). Author model: claude-code/claude-sonnet-5-5. The strategy
role started from `190c38252` (origin/master). That value is not the `phase_base_sha` (sections 2 and 5a.4).
Section 5a is new: the full section for the first Phase 3 task. Sections 1, 5, and 8 changed. The
other Phase 3 tasks keep an outline in section 5; each gets its own strategy round later.

Revision 2026-11-28, round 2 (Phase 3, trial tasks TR1 to TR8). Author model: claude-code/claude-sonnet-5-5.
The strategy role started from `41307a208` (origin/master). That value is not the `phase_base_sha`
(section 5b.3). Section 5b is new: the full section for the eight remaining Phase 3 tasks. Sections
5 and 8 changed. Section 5b wins on any conflict with the section 5 outline (5b.0).

Revision 2026-11-28, round 3 (Phase 3, task TR5). Author model: claude-code/claude-sonnet-5-5. The strategy
role started from `8cd7c2169`. That value is not `P3_PHASE_BASE` and not `P3_TR5_BASE` (section 5c.3).
Section 5c is new: the TR5 addendum that section 5b.9 required. `P3_PHASE_BASE` is unchanged. Section 8 has
new rows 21 to 29. Section 5c wins on any conflict with section 5b.9.

Revision 2026-12-02 (Phase 5, tooling exceptions). Author model: claude-code/claude-sonnet-5-5. The strategy role
started from `db16b5820` (master at the activation commit). That value is not the `phase_base_sha` (section 7a.3).
Section 7a is new: the full section for the two Phase 5 tasks. Section 7 is superseded in name. Section 8 has new
rows 30 to 37. Sections 1 to 6 stay valid history.

Amendment 2026-12-02 (Phase 5 acceptance block, record-only). Author model: claude-code/claude-sonnet-5-5. The strategy
role started from `ce731b34d`. Section 7a.13 is new. It names one baseline exception for gate H2 and defines the
post-H0 Phase 2 baseline observation. The amendment changes no test, no gate command, no guard, and no
`P5_PHASE_BASE`. Section 8 has new rows 38 and 39.

Revision 2026-12-02 (Phase 6, package regressions). Author model: claude-code/claude-sonnet-5-5. The strategy role started from
`93bfd165a` (the Phase 5 acceptance). That value is not the `phase_base_sha` (section 7b.3). Section 7b is new: the full section for the
eight Phase 6 tasks (a candidate tree, six package tasks, and the `watch_dts` owner item). Section 8 has new rows 40 to 52. Sections 1 to
7a stay valid history. The Phase 5 module and `P5_PHASE_BASE` are unchanged.

Amendment 2026-12-02 (Phase 6, P6.2 records, record-only). Author model: claude-code/claude-sonnet-5-5. The strategy role started from
`de158f5df`. Section 7b gets the baseline exception BE-P6-2 (7b.7) and the lock-scope rule R10 (7b.4). Rule R1 and the P6.2 and P6.7
task rows get one pointer each. The amendment changes no test, no gate command, and no guard. It does not change `P6_PHASE_BASE`: the
value that the orchestrator captured stays in force. Section 8 has new rows 53 and 54.

Amendment 2026-12-02 (Phase 6, P6.6 records, record-only). Author model: claude-code/claude-sonnet-5-5. The strategy role started from
`2b7e5a51a`. Section 7b gets the decision G6.0 (7b.5, P6.6), the baseline exception BE-P6-3 (7b.7), a carried-dependency clarification
in R4 and R10 (7b.4), and an empty-failing-list rule (7b.6). The amendment changes no test, no gate command, and no guard. It does not
change `P6_PHASE_BASE`: the value that the orchestrator captured stays in force. Section 8 has new rows 55 to 58.

Revision 2026-12-03 (Phase 7, app regressions). Author model: claude-code/claude-sonnet-5-5. The strategy role started from the HEAD of
`ts7/phase5-20261202` that the orchestrator fixed as `P7_PHASE_BASE` (section 7c.3). This file holds no value for it. Section 7c is new:
the full section for the six Phase 7 sub-tasks (a candidate tree and five app tasks, with Primary Advantage last). Section 8 has new rows
59 to 79. Sections 1 to 7b stay valid history. The Phase 6 module and `P6_PHASE_BASE` are unchanged.

Amendment 2026-12-03 (Phase 7, P7.5 Cloud Build evidence, record-only). Author model: claude-code/claude-sonnet-5-5. The strategy role started from
`56c2061de`. Section 7c.12 is new. Sections 7c.4 to 7c.6, 7c.9, and 7c.11 get pointer edits. The amendment changes no test and no gate that already ran.
It does not change `P7_PHASE_BASE` or `P7_STRATEGY_COMMIT`: the values that the orchestrator holds stay in force. Section 8 has new rows 80 to 84.

Revision 2026-12-04 (Phase 8, fresh current-code revalidation). Author model: claude-code/claude-sonnet-5-5. The strategy role started from `197b68ece` (the Phase 7 acceptance). That value is not the `phase_base_sha` (section 8c.3). Section 8c is new: the full section for the six Phase 8 sub-tasks (a fresh control tree and candidate tree, 40 rows in three groups, and a carry-over register). Section 8 has new rows 85 to 98. Sections 1 to 7c stay valid history. The Phase 5, 6, and 7 modules and their bases are unchanged.

Revision 2026-12-05 (Phase 9, switch to the TypeScript 7 native CLI and CI). Author model: deepseek-v4.1-flash#high (Measure Strategy). The strategy role started from `df5f97cfa` on branch `ts7/phase5-20261202`. That value is the role base and history only. It is not `P9_PHASE_BASE` (section 9c.3). Section 9c is new: the full section for the two Phase 9 tasks (a fresh candidate branch, the root and CI switch, the per-app gates with Primary last, operator documents, doctor, aggregate gates, and final acceptance). Section 8 has new rows 99 to 116. Sections 1 to 8c stay valid history. The Phase 1, 2, 3, 5, 6, 7, and 8 modules and their bases are unchanged.

## Contents

- [Superseded history](#superseded-history-2026-11-05)
- [1. Constraints for every phase](#1-constraints-for-every-phase)
- [2. phase_base_sha capture point](#2-phase_base_sha-capture-point)
- [3. Anti-pattern vocabulary used here](#3-anti-pattern-vocabulary-used-here)
- [4. Phase 2: vinext 1.x upgrade (full section)](#4-phase-2-vinext-1x-upgrade-pm-step-0)
- [5. Phase 3 outline](#5-phase-3-outline-typescript-7-trial)
- [5a. Phase 3 Task 1: vinext 1.4.6 (full section)](#5a-phase-3-task-1-bump-vinext-to-146)
- [5b. Phase 3 trial tasks TR1 to TR8 (full section)](#5b-phase-3-tasks-tr1-to-tr8-the-typescript-7-trial)
- [5c. TR5 addendum: fix the regression list (full section)](#5c-tr5-addendum-fix-the-regression-list-rounds-by-cause-class)
- [6. Phase 4 outline](#6-phase-4-outline-cloudflare-preparation)
- [7. Phase 5 note (superseded)](#7-phase-5-note-gated-rollout)
- [7a. Phase 5: Tooling exceptions (full section)](#7a-phase-5-revised-2026-11-30-tooling-exceptions)
- [7b. Phase 6: Package regressions (full section)](#7b-phase-6-2026-12-02-package-regressions)
- [7c. Phase 7: App regressions (full section)](#7c-phase-7-2026-12-03-app-regressions)
- [8c. Phase 8: Fresh current-code revalidation (full section)](#8c-phase-8-2026-12-04-fresh-current-code-revalidation)
- [9c. Phase 9: Switch to TypeScript 7 native CLI and CI (full section)](#9c-phase-9-2026-12-05-switch-to-typescript-7-native-cli-and-ci)
- [8. Open questions and defaults](#8-open-questions-and-defaults)

## Superseded history (2026-11-05)

The earlier version of this file (734 lines) described a dual-compiler design. It paired
TypeScript 6 with TypeScript 7 through catalog aliases. It also defined a diagnostic parity
ledger, a compatibility command set, and a TypeScript 6 oracle. On 2026-11-05 Daniel chose one
compiler. The TypeScript 6 oracle no longer exists. Therefore all of that content is superseded.

This file keeps a one-paragraph summary and not the full text. Reason: the old rules contradict
the new design, and a role that reads both could apply a rule that no longer holds. Git keeps the
full text. Run `git show 0daf35478:measure/tracks/typescript7_native_migration_20260710/test-strategy.md`
to read it. Treat it as history only.

Two ideas from the old file stay valid and appear again below: a fail-closed measurement (a
faster run with missing diagnostics is a failed measurement), and the resource signals for a
constrained host (peak RSS, wall time, swap delta, and OOM exit codes).

## 1. Constraints for every phase

| Constraint | Rule |
| --- | --- |
| Heavy steps | Run each through `bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c '<cmd>'`. Run one at a time. |
| What is heavy | Any command that starts `pnpm`, `vitest`, `vinext`, `tsc`, or a browser. A heavy step also includes `pnpm install`. |
| What is light | A Python unit test that reads files, `git` read commands, `rg`, and `curl` reads of the npm registry. Light steps may run at any time. |
| Time window | **Lifted 2026-11-28** (PM, 07:35). Phase 2 ran after 22:00 ICT. Phase 3 and later run at any hour. `heavy-run.sh` holds the lock, so the rule is: one heavy step at a time. |
| Storytime priority | Run every heavy step at `HEAVY_PRIORITY=p2`. Do not raise it to `p1`. If `heavy-run.sh` names a holder, wait. Do not start a second heavy job beside it. |
| Memory | The machine has 7 GB of memory. Run vitest with `--maxWorkers=1`. Run no second heavy job at the same time. |
| Pipes | A heavy command that pipes to `tee` starts with `set -o pipefail;`. Without it the exit code of the tool is lost. |
| No push, no deploy | This holds for every phase. A deploy command or a `git push` in any gate is a failure. |
| No new hash | Add no hash field, checksum, or manifest hash (AGENTS.md hashing policy). Lockfile integrity lines are normal lockfile content and are not new fields. |
| Staging | The repository has many untracked files from other sessions. Every commit names its paths. A Storytime role commits on master at the same time. |
| Worktrees | Phases 2 and 4 use the shared master tree only (A16). Phase 3 uses worktrees: one for each Green round, and one trial worktree. The main checkout holds uncommitted owner edits, so no role works in it. See section 8, questions 2 and 10. |
| Heavy job cap | A p2 job stops at 1800 s (`maxLockSecondsP2`, exit 124). Each gate is its own job and must finish under the cap. A gate that hits the cap splits. Do not raise the priority. |

## 2. phase_base_sha capture point

The strategy commit is the point where Phase 2 starts. The orchestrator captures the immutable
`phase_base_sha` in this order:

1. The strategy commit lands on master.
2. The orchestrator runs
   `git log -1 --format=%H -- measure/tracks/typescript7_native_migration_20260710/test-strategy.md`.
3. The output is the `phase_base_sha`. The orchestrator writes it into the prompt of Mid Red.

Do not use `git rev-parse HEAD` for this value. A Storytime role commits on master at the same
time, so HEAD can move before the capture. This file holds no SHA, so a later edit cannot
invalidate it. Every later diff for this phase uses a pathspec or a named commit list. A plain
`git diff phase_base_sha..HEAD` would include the Storytime commits.

## 3. Anti-pattern vocabulary used here

Source: `measure/anti-patterns.md`. The list names the entries that matter for this track.

| ID | Meaning in this track | Standing defense |
| --- | --- | --- |
| A3 | A digit is not a labeled count. | Parse labeled integers (`Tests  12 passed`, `Test Files  5 passed`). Do not match a bare `[0-9]+`. |
| A4 | A pass with nothing done. | Every check needs a non-zero minimum (rows, files, tests, lock entries). An empty list fails. |
| A5 | Claim text differs from test reality. | A note cites a command, an exit code, and a log. A test recomputes the claim from the source. |
| A6 | A registry or plan note overstates. | `plan.md` and `tracks.md` say "upgraded" only after the phase gate exits 0. |
| A7 | A filter drops real hits. | Compare failures by test file and test name. Do not drop log lines with bare words such as "never" or "warn". |
| A8 | The `[ ]` marker is ambiguous. | The plan uses `[ ]` for Phase 2 to 4 tasks. The plan-update step must set `[~]` before Mid Red (see section 8, question 5). |
| A9 | A test reads an archived track path. | The Python tests resolve the track folder with `track_dir_resolve` (archive first, then `tracks`). |
| A14 | `rg -nE` makes a detector fail. | Use `rg -n`. Treat `rg` exit code 2 as a failed detector. Exit 1 with no output means zero hits. |
| A16 | One shared master tree. | No worktree in Phases 2 and 4. Phase 3 needs a recorded exception. |

A1, A2, A10, A11, A12, A13, and A15 do not apply: this track has no supervisor heuristic, no
publish gate, no generated Measure facts, no review track, no archive move, and no role receipt
that lists file hashes.

## 4. Phase 2: vinext 1.x upgrade (PM step 0)

Scope: `apps/marketing` and `apps/activity-vinext-fixture` move from vinext 0.2.0 to vinext 1.x.
The change touches the two `package.json` files and the lockfile entries that follow.

### 4.1 Facts observed at strategy time (2026-11-05, read-only)

These facts are inputs. Task 1 must re-verify each one and record the result.

| Fact | Value | Source |
| --- | --- | --- |
| Current declared version | `vinext` 0.2.0 in both apps | `apps/marketing/package.json:24`, `apps/activity-vinext-fixture/package.json:12` |
| Latest 1.x | 1.4.3 (2026-11-03) | npm registry |
| 1.4.3 peers | `vite ^8.0.0`, `react ^19.3.1`, `react-dom ^19.3.1`, `@vitejs/plugin-react ^5.1.4 \|\| ^6.0.0`, `@vitejs/plugin-rsc ^0.5.37` (optional), node `>=22` | npm registry |
| Repo values | React 19.2.9 (`pnpm-workspace.yaml:119`, `overrides.react`, and 13 app manifests); Vite 8.1.6 (`pnpm-workspace.yaml:122`); plugin-react 6.0.3 (`:126`); plugin-rsc 0.5.27 in the lockfile; Node 22.22.3 | `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `node --version` |
| React peer change | The peer moved from `^19.2.6` to `^19.3.1` in vinext 1.2.1 (2026-10-15). vinext 1.2.0 still asks for `^19.2.6`. | npm registry, version list |
| Shim and CLI paths | `dist/cli.js` and the six `dist/shims/*.js` files that `apps/marketing/vitest.config.ts` uses exist in 0.2.0, 1.2.0, and 1.4.3. | jsDelivr file lists |
| New transitive packages | 1.x adds `@vinext/types` and `vite-plugin-commonjs`. It drops the `vite-tsconfig-paths` peer. | npm registry |

**Expected result of Task 1: the React peer is "not met" for 1.4.3.** React 19.2.9 does not satisfy
`^19.3.1`. React is pinned for the whole repository by `overrides.react` in
`pnpm-workspace.yaml`. A React change would touch 13 apps and several packages. That breaks
FR-2 ("keep the change to these two apps") and is a framework upgrade that AGENTS.md forbids
inside unrelated work. The plan already says: if any range is "not met", Task 1 stops and asks
the PM before Task 2. This strategy keeps that rule. Section 8 (question 1) holds the options and
the default.

The Vite major does not change (Vite 8 stays Vite 8). The Node range is met.

### 4.2 Risk classification

| Task | Risk | Reason |
| --- | --- | --- |
| 1. Peer check | low | Read-only research. It is decision-critical, because it decides if Task 2 starts. |
| 2. Upgrade | medium | A 0.x to 1.x change of the server framework of an app with an auth boundary. It adds transitive packages and edits the lockfile under a `hoisted` linker. It becomes **high** if the PM chooses a repo-wide React change. A high result needs a new strategy before Red. |
| 3. Record result | low | A note only. It feeds the Phase 3 baseline for two workspaces. |
| Phase | **medium** | |

### 4.3 Test files that Red writes

Red writes exactly one new file: `measure/tests/test_typescript7_native_migration_phase2.py`.
It uses the Python standard library only. It does not extend
`test_typescript7_native_migration_phase1.py` (history, per `spec.md`). It adds no Node
dependency and no hash.

Red also creates no evidence note. The note is Green output. A missing note is the expected
Red failure for Task 1.

Shared helpers inside the file:

- `track_dir_resolve()`: archive folder first, then `measure/tracks/` (A9).
- `satisfies(version, range)`: a checker for three forms only: caret (`^`), `>=`, and `||`.
  It follows the npm caret rule (`^0.5.37` means `>=0.5.37 <0.6.0`). Any other form, and any
  version that has a `-` pre-release part, raises `UnsupportedRange`. The test then fails. It
  never passes by default (A4).
- `resolve_installed(app, package)`: read `apps/<app>/node_modules/<package>/package.json`, then
  the root `node_modules`. This follows Node resolution under the `hoisted` linker.
- `parse_note_blocks()`: read the fenced JSON blocks named `peer-check`, `resolved-after`, and
  `gate-results` from `evidence/phase2-vinext-peer-check.md`.

Test classes and their falsification conditions:

| Class and test | State at base | What it proves | Falsification (how a broken copy fails it) |
| --- | --- | --- | --- |
| `P2CheckerTests` (5 tests) | green (guard) | The range checker is correct: `^19.3.1` vs `19.2.9` is "not met"; `^0.5.37` vs `0.5.27` is "not met"; `^5.1.4 \|\| ^6.0.0` vs `6.0.3` is "met"; `>=22` vs `22.22.3` is "met"; `~1.2` raises `UnsupportedRange`. | Change the caret rule in the helper: at least one case fails. |
| `P2T1PeerNoteTests.test_note_exists_and_parses` | red (note missing) | The note exists. The `peer-check` block parses and has the keys `checked_on`, `vinext_candidate`, `registry_command`, `registry_peers`, `registry_engines`, `rows`, `overall`, `decision`. | Delete the note, or drop one key: fail. |
| `...test_candidate_is_stable_1x` | red | `vinext_candidate` matches `^1\.\d+\.\d+$`. A pre-release such as `1.0.0-beta.13` fails. | Set the candidate to `0.2.0` or a beta: fail. |
| `...test_rows_cover_every_registry_peer` | red | Every key in `registry_peers` has a row, and a `node` row exists. `len(rows) >= 6` (A3, A4). | Remove one row or empty the list: fail. |
| `...test_verdicts_recomputed` | red | For each row, `satisfies(repo_value, range)` equals the stated verdict. | Flip one verdict: fail. |
| `...test_repo_values_are_cited` | red | `repo_source` has the form `path:line`. That line contains `repo_value`. The form `cmd:<command>` is allowed for `node` only. | Cite a wrong line: fail (A5). |
| `...test_decision_follows_verdicts` | red | A blocking "not met" row gives `overall: "not met"` and `decision: "stop-ask-pm"`. All "met" gives `overall: "met"`. A peer is blocking when it is not optional, or when it is optional and installed. | Write `proceed` next to a "not met" row: fail (A5, A6). |
| `P2T2DeclarationTests.test_both_apps_declare_candidate` | red | Both apps declare the same exact version. It equals `vinext_candidate` and its major is 1. The value has no `^` or `~`. | Leave one app at 0.2.0: fail. |
| `...test_lock_importers` | red | The lockfile has exactly 2 importer entries named `vinext` (the line `      vinext:` followed by `specifier:` and `version:`). Both `specifier` values equal the candidate. Both `version` values start with the candidate. | Edit one specifier: fail. A count other than 2 fails (A3). |
| `...test_lock_has_no_old_version` | red | The text `vinext@0.2.0` appears 0 times in `pnpm-lock.yaml`, and `vinext@<candidate>` appears at least once as a package key. | Keep one old entry: fail. |
| `...test_installed_matches_declared` | red | `node_modules/vinext/package.json` (app first, then root) has the declared version. | Skip the install: fail. |
| `P2T2PeerGuardTests.test_installed_peers_satisfied` | green at base (guard) | For each app, every peer in the installed vinext `peerDependencies` is satisfied by the installed package. It checks `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, and `@vitejs/plugin-rsc`. Optional peers that are absent are skipped and listed. Node uses `node --version`. | Install 1.4.3 under React 19.2.9: fail. This is the decisive refutation of a peer violation. |
| `...test_hardcoded_vinext_paths_exist` | green at base (guard) | Each path of the form `vinext/dist/...` found in `apps/marketing/vitest.config.ts`, `apps/marketing/Dockerfile`, and `apps/marketing/scripts/verify-vinext-runtime.mjs` exists in the installed package. A path without an extension may match `<path>.js`. At least 7 distinct paths are found (A4). | Point one alias at a missing shim: fail. |
| `P2T2ScopeTests.test_green_commits_in_scope` | red (env unset) | The environment variable `P2_GREEN_COMMITS` lists the Green commits. Each commit touches only: the two app folders, `pnpm-lock.yaml`, the evidence folder of this track, and `plan.md` of this track. The test **fails** when the variable is unset or empty (A4). A touched app file other than `package.json` needs an `app_changes_justified` entry in the note with a build log reference. **Amended 2026-11-06: the allowed paths and the commit list are in 4.12.2.** | Add a stray file to a scratch commit: fail. |
| `...test_lock_diff_in_scope` | red (env unset) | In the Green commits, each lockfile change is inside the importer blocks of the two apps, or inside the `packages:` and `snapshots:` sections. Another importer block must not change. | Edit another app's importer block: fail. |
| `P2T3ResolvedNoteTests.test_resolved_after_matches_disk` | red | The `resolved-after` block gives `vinext`, `vite`, and `react`. Each value equals the version on disk. `reproduce_commands` is exactly `["pnpm why vinext", "pnpm why vite"]`. | Edit a version in the note: fail. |
| `...test_gate_results_complete` | red | The `gate-results` block has one entry for each gate id in section 4.6. Each entry has `command`, `exit`, `log`, and `start_epoch`. Each `exit` is 0. Each log exists and is not empty. | Remove an entry or log: fail. |
| `...test_counts_match_logs` | red | The vitest counts in the note equal the labeled lines in the raw logs (`Test Files  N passed`, `Tests  M passed`). The post-upgrade file count equals the baseline file count. The post-upgrade passed count is at least the baseline passed count. Failures after are a subset of failures before, compared by test file and name (A3, A7). | Change one count in the note, or drop a test file from the run: fail. |
| `...test_warning_counts_match_logs` | red | For each build log, `warning_line_count` equals the number of lines that match `(?i)warn`. The test uses the whole log and no pre-filter (A7). | Edit the log or the count: fail. |

Count at base: 23 tests. These are 5 checker tests, 6 note tests, 4 declaration tests, 2 guards,
2 scope tests, and 4 result tests. 16 fail at base and 7 pass (the checker tests and the two
guards). Red may split a row into more tests. A missing note must make a test **fail** with
`self.fail(...)`. It must not raise an exception. The Red run must show a failure count above 0
and an error count of 0. An error (for example `ImportError` or `SyntaxError`) means a broken
test and not a valid Red.

### 4.4 Targeted Red command

```
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v \
  measure.tests.test_typescript7_native_migration_phase2
```

This command is light. It exits non-zero at base. Expected output: `FAILED (failures=N)` with
`N = 16`, and no `errors=` part. Red parses the labeled integer (A3). Red lists which tests
passed at base (the `P2CheckerTests` class and the two guards in `P2T2PeerGuardTests`). Any
failing test must fail because the note is missing, the version is 0.2.0, or the environment
variable is unset. It must not fail for another reason.

### 4.5 Order of work and decision gate

1. **Red** (light). Commit the test file. The orchestrator sets task 1 to `[~]` first (A8).
2. **Task 1 Green** (light: registry reads and a file write). Write the `peer-check` block.
   Command: `npm view vinext@<v> peerDependencies engines --json` for the candidate and for
   each older 1.x that the note considers. `npm view` only reads the registry.
3. **Gate G2.1**:
   `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase2.P2CheckerTests measure.tests.test_typescript7_native_migration_phase2.P2T1PeerNoteTests`
   exits 0. This gate checks that the note is **true**. It does not require the verdict "met".
4. **Decision point.** If `overall` is "met", go to step 5. If `overall` is "not met", Task 1
   ends with `status: blocked`. The orchestrator asks the PM (section 8, question 1). Tasks 2 and 3
   do not start until the PM answers.
5. **Baseline run H0** (heavy; before any install). See section 4.6.
6. **Task 2 Green** (heavy). Edit the two `package.json` files and refresh the lockfile.
   Before the install, read the active release-age policy through `heavy-run.sh` (the command
   starts `pnpm`): `pnpm config get minimum-release-age`. The workspace file sets no value, so the pnpm default
   applies. vinext 1.4.3 is two days old on 2026-11-05. If the install fails with a "no mature
   matching version" error, stop. The fix is an edit of `pnpm-workspace.yaml`, which is outside
   the allowed paths. Ask the PM, or wait until the version is old enough. Do not widen the scope.
   Do not add a `minimumReleaseAgeExclude` entry without PM approval.
7. **Task 3 Green** (light after the heavy post-run). Write the `resolved-after` and
   `gate-results` blocks.
8. **Phase gate** (section 4.7).

### 4.6 Heavy gates (live behavior proof)

Python tests and artifact checks cannot prove that the apps work. These gates prove behavior.
Each row is one `heavy-run.sh` call. Prefix `H0` rows run on the unchanged tree. Prefix `H1` rows
run after Task 2. All rows write their output to
`measure/tracks/typescript7_native_migration_20260710/evidence/phase2/raw-logs/<id>.log`.
Each command starts with `set -o pipefail;` and records `T0=$(date +%s)` first.

| Id | Command (inside `heavy-run.sh -c`) | Pass condition | Refutation (what must make it fail) |
| --- | --- | --- | --- |
| `H0-test` / `H1-test` | `pnpm --filter marketing exec vitest run --maxWorkers=1` | Exit 0 for H1. For H0, record the numbers only. `Test Files` and `Tests` lines parse as labeled integers. H1 counts meet the rule in `test_counts_match_logs`. | A run that collects fewer files than H0 fails the file-count rule (A4). |
| `H0-build-marketing` / `H1-build-marketing` | `rm -rf apps/marketing/dist && MARKETING_RUNTIME_SMOKE_PORT=<free port> pnpm --filter marketing build` | Exit 0. The build script runs `vinext build` and then `verify-vinext-runtime.mjs`. That script boots the compiled server. It needs HTTP 200 on `/` and HTTP 401 on `/api/campaigns`. After the run, `find apps/marketing/dist -type f -newermt "@$T0"` lists at least 1 file. | The `rm -rf` removes the stale 0.2.0 output (both `dist` folders are git-ignored). A build that leaves no new file fails (A5). The port must have no listener first (`ss -ltn "sport = :<port>"`). |
| `H0-build-fixture` / `H1-build-fixture` | `rm -rf apps/activity-vinext-fixture/dist && pnpm --filter activity-vinext-fixture build` | Exit 0. At least 1 file is newer than `T0`. If `packages/activity-react/dist` or `packages/activity-runtime/dist` is missing, build those two packages first and record it. | Same as above. |
| `H0-probe-fixture` / `H1-probe-fixture` | Start `node node_modules/vinext/dist/cli.js start` in the fixture folder with `PORT=<free port> HOSTNAME=127.0.0.1`. Poll with `curl -s -o body.txt -w '%{http_code}'`. | HTTP 200 and `body.txt` contains the marker `Verify the shared package renders under Vinext.` Stop the server by the PID that `ss -ltnp` shows for the port (never by process name). | Run the same grep on a body without the marker: it must exit 1. Mid Red confirms at `H0` that the marker is present on 0.2.0. If it is absent, Mid Red picks another marker that is present and records it. |
| `H0-types-marketing` / `H1-types-marketing` | `pnpm --filter marketing run check-types` | Exit 0 and 0 diagnostics. These equal the Phase 1 baseline entry for `apps/marketing`. | A new diagnostic fails. It would be a vinext 1.x type change that the Phase 3 trial must not blame on TypeScript 7. |
| `H0-types-fixture` / `H1-types-fixture` | `pnpm --filter activity-vinext-fixture run check-types` | Same rule against the Phase 1 entry for the fixture. | Same. |
| `H1-install` | `pnpm install --frozen-lockfile` | Exit 0 after Task 2. This is the same command that `apps/marketing/cloudbuild.yaml` runs, so a lockfile mismatch would break the next deploy build. | Edit one specifier in a scratch copy of the manifest: the command must fail. |

Order: `H0-types-*`, `H0-build-*`, `H0-probe-fixture`, `H0-test`; then Task 2 (install); then
`H1-install`, `H1-types-*`, `H1-build-*`, `H1-probe-fixture`, `H1-test`. Heavy steps run one at a
time. The orchestrator may merge `H0` rows into fewer calls only if each row keeps its own log
and exit code.

The Phase 1 baseline for both workspaces is exit 0 and 0 diagnostics
(`phase1-workspace-baseline.json`). Those values are old (2026-07-14). The `H0-types-*` rows
refresh them on the current tree. If `H0` fails, record the result as the new baseline and use
that value as the comparison for `H1`.

### 4.7 Green gate, phase gate, and closeout

- **Green gate (Task 2 and Task 3):**
  `PYTHONDONTWRITEBYTECODE=1 P2_GREEN_COMMITS="<sha> <sha>" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase2`
  exits 0, and all `H1-*` rows exit 0. **Amended 2026-11-06 (4.12.2 and 4.12.4):** the orchestrator
  passes every Green commit in `P2_GREEN_COMMITS` and records the list. The `HR-*` rows run after
  the remediation.
- **Phase gate (build and tests of the two apps):** the `H1-*` sequence above, each row through
  `heavy-run.sh`. The orchestrator also runs these light checks:
  - `git show --name-only --format= <green sha>` for each Green commit. Every path is in the
    allowed list of `test_green_commits_in_scope`.
  - `rg -n "git push|vinext deploy|gcloud|wrangler" <gate logs>` finds 0 lines (`rg` exit 1 and
    no output). Exit 2 is a failed detector (A14). No deploy ran.
  - `git diff --stat -- pnpm-workspace.yaml` is empty for the Green commits.
- **Closeout (Phase 2):** `plan.md` marks Tasks 1 to 3 as `[x]` with the commit SHA. The
  `plan.md` and `tracks.md` text says "upgraded" only if the phase gate exited 0 (A6). The manual
  verification task stays `[b]` with `deferred:product-owner`. The `H1` rows are the Phase 3
  starting point for the two workspaces.

### 4.8 Fixtures, mocks, and live behavior

- Mocks: none new. The marketing suite mocks the database layer and uses `pglite` for the live
  tests. The suite is not edited in this phase.
- Fixtures: none new. The fixture app is the existing `apps/activity-vinext-fixture`.
- Live behavior proof: `H1-build-marketing` (compiled server answers 200 and 401),
  `H1-probe-fixture` (server-rendered page contains the marker), and `H1-test` (the whole
  marketing suite).
- Artifact and documentation tests: all `P2T1*`, `P2T3*`, and the lockfile tests. They prove
  that the notes and manifests are true. They do not prove that the apps work. Only the `H1`
  rows prove that.

### 4.9 Architecture guardrails and changed-contract risks

| Risk | Defense |
| --- | --- |
| The hard-coded `vinext/dist/...` paths move. The vitest aliases, the `Dockerfile` start command, and the runtime check use them. | `test_hardcoded_vinext_paths_exist`. Strategy-time check: the paths exist in 1.2.0 and 1.4.3. |
| The peer rule is bypassed with a warning only (pnpm prints a peer warning and continues). | `test_installed_peers_satisfied`. |
| Hoisting changes the resolved version of a shared package for other apps. | `test_lock_diff_in_scope`: no other importer block changes. |
| New transitive packages bring install scripts. | Review B step (section 4.10). |
| Stale `dist` output gives a false pass. | `rm -rf` before each build and the `-newermt` check. |
| The runtime check uses a fixed default port. A squatter on that port can answer. | Choose a free port. The adversarial role tests the squatter case (section 4.10). |
| `pnpm-workspace.yaml` keeps stale text: `minimumReleaseAgeExclude: vinext@0.2.0` and a comment about the 0.2.0 `image-size` pin. | Do not edit it in this phase (outside the allowed paths). Record it in the note as a follow-up. |
| The Cloud Build install breaks. | `H1-install` uses the same frozen-lockfile command. |

### 4.10 Review roles for Phase 2

| Role | Applies? | Scope and reason |
| --- | --- | --- |
| Review A (correctness) | **Yes** | Check the note against the registry output. Check the scope rule and the lockfile diff. Check that no test passes with nothing done. |
| Review B (security) | **Yes** | Reason: a new framework major with an auth boundary, and new transitive packages. Check: (1) the list of new lockfile package keys is justified by the vinext dependency list; (2) `git diff -U0 pnpm-lock.yaml \| rg -c '^\+.*requiresBuild: true'` shows no new build-script package, or each one is in `allowBuilds` (exit 1 with no output means 0); (3) the 401 probe and the marketing auth tests still pass (`marketing-proxy`, `phase-w3-*-auth`, `runtime-headers`); (4) the `next/headers` and `next/server` shims that the tests alias still resolve. |
| Review C (UX/API) | **Conditional** | Run Review C only if a Green commit touches a file under `apps/*/app`, `proxy.ts`, `vite.config.ts`, or `tsconfig*.json`. The plan allows such a change only if the build fails. Skip reason when no such file changed: the Green diff holds only `package.json` and the lockfile, so a UX/API review has no code to read and would pass with nothing done (A4). The runtime probe and the route-handler inventory test already cover the HTTP contract. The orchestrator records the skip and its reason. |
| Adversarial testing | **Yes**, narrow | Attacks: (1) set a note verdict to "met" for a "not met" range and confirm `test_verdicts_recomputed` fails; (2) leave a stale `dist` and confirm the `-newermt` check fails; (3) change one lockfile specifier and confirm `pnpm install --frozen-lockfile` fails; (4) request `/api/campaigns` with no cookie, a malformed cookie, and a forged header, and confirm 401 each time; (5) start a squatter on the chosen port that answers 200 on `/` and 401 on `/api/campaigns`, then run `verify-vinext-runtime.mjs`. The script may pass falsely (it checks the child exit only per poll). If so, report a finding for tech debt. Do not fix it in this phase. `PROJECT_TESTS` for the role gate is the `H1-test` command. |
| UX browser review | **Yes**, narrow | Reason: jsdom tests and server-side fetches do not run the client bundle of vinext 1.x. A hydration or client-runtime break is invisible to them. Open the production build (`vinext start`) of the marketing app (`/`) and of the fixture (`/`). Check: no console error, no hydration warning, and the fixture check control gives a visible result. The role gate flags a browser review only when UX files change. This diff has none, so the orchestrator starts the role explicitly and sets `PROJECT_DEV_URL`. Daniel called the app non-critical, so two pages are enough. |
| Phase acceptance | **Yes** | Standard. It counts only non-deferred tasks. |

### 4.11 Anti-pattern coverage for Phase 2

| Anti-pattern | Defense in this phase |
| --- | --- |
| A3 | The lock importer count is exactly 2. Vitest counts come from `Test Files` and `Tests` labeled lines. The path count is at least 7. Warning counts are compared with log lines. |
| A4 | Empty `rows` fails. `P2_GREEN_COMMITS` unset fails. A vitest run with fewer files than baseline fails. A build with no new file fails. |
| A5 | The checker recomputes every verdict. Every repo value has a `path:line` citation that the test reads. The note counts equal the raw logs. |
| A6 | `plan.md` and `tracks.md` do not say "upgraded" until the phase gate exits 0. A "not met" peer is never written as "met". |
| A7 | Failures compare by file and name. The warning count uses every log line. No filter drops lines with bare English words. |
| A8 | The orchestrator converts the `[ ]` markers of Phase 2 to `[~]` before Mid Red. |
| A9 | The test file uses `track_dir_resolve`. |
| A14 | Detectors use `rg -n`. Exit 2 fails the gate. |
| A16 | No worktree in this phase. |

### 4.12 Amendment of 2026-11-06 (after the Phase 2 reviews)

Decision owner: the Measure Strategy role (this file). Role base: `6716a15462ec8e380d3f2bd893dc7fa6ecd0c00b`.
`phase_base_sha` does not change: it stays the commit of section 2. Evidence: the three Review
results `review-a-0e5a85543.json`, `review-b-0e5a85543.json`, and `review-c-0e5a85543.json` in
`measure/runs/typescript7_native_migration_20260710/` (all `pass`), and the Green log
`green-p2-t2-acf282174.log` in the same folder. This amendment does not widen the product scope.
The product scope stays the two apps, their `package.json` files, and the lockfile entries.

Trimmed 2026-11-06 (orchestrator request, same day as the amendment). Reason: AGENTS.md has the
Ponytail rules (the minimum that works) and the hashing and provenance policy (do not improve
auditability or provenance unless asked). Removed: the test `test_green_commit_list_is_complete`
and the justification `kind` rule with its tests. The review findings do not ask for them.
A1 came from a short list that the orchestrator passed. The orchestrator now passes the full list.
C2 asked only to archive the failing build log.

#### 4.12.1 Decisions

| Finding | Decision | Reason |
| --- | --- | --- |
| A1 [Major] scope test rejects two bookkeeping paths | **Allow two bookkeeping paths, with narrow rules** (see 4.12.2). The orchestrator passes the full Green commit list in the gate command. | The tech-debt row is a required workflow step (`workflow.md` step 8). The role log is an orchestration artifact. Both belong to this track. The short list, and not the scope rule alone, left two Green commits unchecked. |
| A4 [Nit] `vite.config.ts` outside the fixture type check | **Tech debt, no `tsconfig` change.** | The plan allows an app file only when the build fails. A wider `include` is not a build failure. The build runs the file (esbuild), and it holds three lines. A `tsconfig` change also moves the Phase 3 baseline of this workspace. Severity: low. |
| A2 [Major] `next-env.d.ts` rewritten by the build | **Evidence rule** (see 4.12.4, step 2). | The H1 type checks ran before the rewrite, so no gate covers the new content. |
| A3 and C1 probe logs hold no HTTP status | **New probe logs with labeled lines.** Do not edit the old logs. | A log must show the status it claims (A5). The `H0` run cannot repeat, because vinext 0.2.0 is gone. The note must say that the `H0` status was not archived and that the body file holds the marker. |
| C2 failing fixture build not archived | **Reproduce and archive it** (row `HR-build-fixture-no-vite-config`). | A justification must point to the failure it cites. |
| B1 dead pins in `pnpm-workspace.yaml` | **Tech debt, low.** | The file is outside the allowed paths (section 4.9). |
| B2 acorn repoint (four snapshots, no new key) | **Record only**, in the evidence note. | Both acorn versions were already in the tree. The lock scope test accepts the change. |
| B3 no runtime probe of the `proxy.ts` redirect | **Run the probe now** (row `HR-probe-marketing-redirect`). No repo file changes. | Reviews B and C both name the gap. The cost is one request on a server that the gate starts anyway. |
| B4 `vinext start` binds `0.0.0.0` | **Tech debt, low.** | Not a regression: the 0.2.0 log shows the same bind. |

#### 4.12.2 Scope rule after the amendment

This rule replaces the allowed-path list in the `test_green_commits_in_scope` row of 4.3 and the
list in 4.7. A Green commit may touch only:

- the two app `package.json` files, `pnpm-lock.yaml`, `plan.md` of this track, and the evidence
  folder of this track (as before);
- an app file other than `package.json`, only with an `app_changes_justified` entry in the note.
  The existing check stays as it is: the entry has `path` and `build_log`, and the log exists
  and is not empty. For `vite.config.ts` the log is the failing build log (step 6 of 4.12.4).
  For a `next-env.d.ts` file the log is the clean-state type check of the generated text;
- `measure/tech-debt.md`, only if the commit diff has **no removed line**, and every added line
  starts with `| 2026-` and holds the text `typescript7_native_migration_20260710`;
- one file `measure/runs/typescript7_native_migration_20260710/green-p2-*.log` (a flat file, not
  a sub-folder). Review files (`review-*`) and probe scripts are not allowed in a Green commit.

The orchestrator passes **every** Green commit of the phase in `P2_GREEN_COMMITS` and records the
list in its run log. The list includes the plan and evidence commits. For the audited HEAD
`0e5a85543` it holds 7 commits: `3abb7dcc1`, `6b67d4920`, `c0e2cfbb1`, `71ae73509`, `b4c127a86`,
`627a784cd`, and `0e5a85543`. The accepted list held 2. The new Green commits of the remediation
join the list. The Red, strategy, and review commits are not Green commits, and the Green rules do
not apply to them. No test checks the list. The orchestrator owns it.

#### 4.12.3 Work for Red (test file only)

Red edits `measure/tests/test_typescript7_native_migration_phase2.py`. Red adds no product file.

1. Extend `P2T2ScopeTests.test_green_commits_in_scope` with the bookkeeping rules of 4.12.2. Use a
   pure helper, as `_lock_change_is_in_scope` does, so that synthetic tests can call it.
2. Add synthetic falsification tests for that helper. Each case must fail on a broken input:
   a tech-debt diff with one added row and the track id (accepted); the same diff with one removed
   line (rejected); an added row with another track id (rejected); an added line that does not
   start with `| 2026-` (rejected); `green-p2-t2-x.log` in the track run folder (accepted);
   a log in another run folder (rejected); `review-a-x.json` in the track run folder (rejected);
   a `.py` file in the track run folder (rejected).
3. Add the gate ids of 4.12.5 to the `gate-results` completeness test. Add
   `test_probe_logs_hold_status`: the log of `HR-probe-fixture` has the line `HTTP_STATUS=200`;
   the log of `HR-probe-marketing-redirect` has `HTTP_STATUS=307` and a line `LOCATION=` whose
   path starts with `/login?returnTo=`. Parse the labeled lines at the line start (A3). A log
   with only the server banner fails (the two H1 probe logs are such logs).

Red adds no other test. Expected Red result: the gate-id and status tests fail at the current
HEAD, because the `HR-*` logs do not exist. The helper tests pass when Red supplies the full
Green list. The Red run must show an error count of 0 (section 4.4).

#### 4.12.4 Work for Green (in this order; all heavy steps through `heavy-run.sh`)

1. **Start state.** `git status --porcelain --untracked-files=no -- apps/marketing apps/activity-vinext-fixture`
   shows exactly the two `next-env.d.ts` files. Record the output in the Green log.
2. **A2 control matrix.** Both regenerated files hold the same text, and `.next/` is git-ignored.
   For each app and each content `blank` (empty file), `generated` (the current rewritten text),
   and `committed` (the text at HEAD, from `git show HEAD:<path>`): write the content, run
   `rm -rf apps/<app>/.next` (and `apps/marketing/tsconfig.tsbuildinfo` for marketing, because
   `incremental` is on), then run `pnpm --filter <app> run check-types` into the log
   `HR-types-<app>-<content>.log`. Append the lines `EXIT=<n>` and `DIAGNOSTICS=<n>`. Compute
   `n` with `rg -c 'error TS[0-9]+' <log>`: exit 1 with no output means 0, and exit 2 stops the
   gate (A14). That gives 6 runs.
3. **Choose the content.**
   - If `generated` gives `EXIT=0` and `DIAGNOSTICS=0` for both apps, commit the generated text
     for both files, with an `app_changes_justified` entry for each that cites its
   `HR-types-<app>-generated` log. Reason: the build then rewrites the same
     text, and the tree stays clean after each build.
   - If `blank` also gives 0 for an app, write in the note: "`next-env.d.ts` has no effect on
     this type check". The choice stays the same. A 0 result from `blank` shows that the check
     cannot judge the content (A4). It does not change the idempotency reason.
   - If `generated` fails for any app, restore the committed text, stop with `status: blocked`,
     and ask the PM. Do not hide the churn with a `.gitignore` change.
4. **Idempotency.** Run the `H1` build rows again as `HR-build-marketing` and `HR-build-fixture`
   (same commands as section 4.6, same free-port rule). Afterwards
   `git status --porcelain --untracked-files=no -- apps/marketing apps/activity-vinext-fixture`
   must print nothing. The current tree (two modified files) is the refutation.
5. **Probes.** `HR-probe-fixture`: the `H1` fixture probe with
   `curl -s -o body.txt -w 'HTTP_STATUS=%{http_code}\n'` appended to the log; the marker must be
   in the body. `HR-probe-marketing-redirect`: start `node node_modules/vinext/dist/cli.js start`
   in `apps/marketing` with `NODE_ENV=production`, `PORT=<free port>`, and the dummy
   `DATABASE_URL` that `verify-vinext-runtime.mjs` uses. Run
   `curl -s -o /dev/null --max-redirs 0 -w 'HTTP_STATUS=%{http_code}\nLOCATION=%{redirect_url}\n' http://127.0.0.1:<port>/campaigns`
   and the same for `/` as a control. Expected: 307 with a `LOCATION=` path that starts with
   `/login?returnTo=` for `/campaigns`, and 200 for `/`. If both answer the same, the probe
   cannot tell cases apart and does not count. Stop each server by the PID that `ss -ltnp` shows
   for its port. If `/campaigns` does not give 307, that is a finding: stop with `status: blocked`.
6. **C2 reproduction.** `HR-build-fixture-no-vite-config`: move
   `apps/activity-vinext-fixture/vite.config.ts` to a folder outside the repository, run the
   fixture build, append `EXIT=<n>`, and move the file back, also when the build fails (use a
   `trap`). The log must hold `EXIT=` with `n` of 1 or more and the text
   `No Vite config was found for this project`. Then `git status` must show no change for that
   file. Point the `vite.config.ts` justification (`build_log`) at this log.
7. **Note.** Update `evidence/phase2-vinext-peer-check.md`: point each justification entry at its
   `HR-*` log; add the `HR-*` entries to `gate-results`; state that the `H0` probe status
   was not archived and that the `H0` body file holds the marker; correct the "HTTP 200" claim to
   cite `HR-probe-fixture`; add the B2 record (four snapshots moved from acorn 8.17.0 to 8.19.0,
   no new package key). Do not edit an old log.
8. **Tech debt.** One append-only commit to `measure/tech-debt.md` with three rows, each holding
   the track id: A4 (fixture `vite.config.ts` is outside the type check); B1 (dead
   `image-size` override and `minimumReleaseAgeExclude` entry, and the stale comment, in
   `pnpm-workspace.yaml`); B4 (`vinext start` binds `0.0.0.0` and ignores `HOSTNAME`). The file
   already has more than 50 lines. Default: append anyway, as the earlier Green commit did. The
   orchestrator may ask the PM to prune the file.
9. **Commits and gate.** Every commit names its paths and carries the track id. Write a Green log
   `green-p2-amend-<sha>.log` with all new commits. The orchestrator then runs the full module
   command with `P2_GREEN_COMMITS` set to the 7 earlier commits plus the new ones. The result
   must be exit 0.

Not repeated, with the reason: `H1-install`, `H1-build-*` in their old form, and `H1-test`. The
inputs (`package.json` files, lockfile, `vite.config.ts`, and sources) do not change. Review A
re-ran both builds on the audited HEAD with exit 0.

#### 4.12.5 New gate rows

| Id | Pass condition (labeled lines) | Refutation |
| --- | --- | --- |
| `HR-types-marketing-{blank,generated,committed}`, `HR-types-fixture-{blank,generated,committed}` | `EXIT=` and `DIAGNOSTICS=` lines; the chosen content gives 0 and 0 | A `.next` folder left in place, or a stale `tsbuildinfo`, makes the run invalid (the log must show `rm -rf` ran first). |
| `HR-build-marketing`, `HR-build-fixture` | Exit 0, and tracked files unchanged afterwards | The current tree fails the clean check. |
| `HR-probe-fixture` | `HTTP_STATUS=200` and the marker in the body | A banner-only log fails `test_probe_logs_hold_status`. |
| `HR-probe-marketing-redirect` | `/campaigns` gives `HTTP_STATUS=307` and `LOCATION=/login?returnTo=...`; `/` gives 200 | If `/` also redirects, the probe is void. |
| `HR-build-fixture-no-vite-config` | `EXIT=` of 1 or more and the vinext error text; the file restored | A run with the file in place gives `EXIT=0` and does not count. |

#### 4.12.6 Review roles after the remediation

| Role | Decision | Reason |
| --- | --- | --- |
| Review A | **Rerun** on the new HEAD | The scope test and the note change. |
| Review B | **Carry forward**; rerun only if the Green diff touches a `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `proxy.ts`, or `apps/marketing/scripts/` | The remediation holds type declarations, evidence, and tech-debt rows. No dependency, auth, or runtime file changes. The B3 probe result is evidence for the file list, not a new security surface. |
| Review C | **Carry forward**; rerun only if a Green commit touches `apps/*/app`, `proxy.ts`, `vite.config.ts`, or `tsconfig*.json` | `next-env.d.ts` is not in the trigger list, and the A4 decision keeps `tsconfig.json` unchanged. |
| Adversarial and UX browser review | As in 4.10 | Add one attack to the adversarial list: add a removed line to a tech-debt diff and confirm that the scope test fails. |

The carry-forward check is `git diff --name-only 0e5a85543..<new head> -- apps pnpm-lock.yaml pnpm-workspace.yaml`.
The orchestrator records its output with the decision.

#### 4.12.7 Anti-pattern coverage for the amendment

| Anti-pattern | Defense |
| --- | --- |
| A3 | `HTTP_STATUS=` and `LOCATION=` are labeled lines that the status test parses at the line start. `EXIT=` and `DIAGNOSTICS=` are labeled lines for the reader of the Green log. |
| A4 | The scope test still fails when `P2_GREEN_COMMITS` is unset. A `blank` control run shows if the type check can judge the content. The redirect probe has a `/` control. |
| A5 | The note cites `HR-*` logs for every status it claims. The `H0` gap is stated and not hidden. Old logs are never edited. |
| A6 | `plan.md` and `tracks.md` say "reviews pass" only with the three result files. They say nothing on a rerun that has not happened. |
| A7 | The tech-debt rule rejects any removed line and requires the full track id text, not a bare word. |
| A14 | Every `rg` detector in a gate treats exit 2 as a failure. |

## 5. Phase 3 outline: TypeScript 7 trial

The full section comes before Phase 3 starts. These points are fixed now.

**Superseded in part by section 5b (2026-11-28, round 2).** Section 5b is the full strategy for the
trial tasks. Where this outline differs, section 5b wins. The main differences: the 5.9.3 control runs
inside the regression task, the run set is a live scan, and the 7.1 beta uses a side tool directory
(5b.0).

**First Phase 3 task (PM 2026-11-21): the vinext bump.** Section 5a holds the full strategy. The
report target moved to 2026-12-02 (orchestrator default, 2026-11-28).

**Outline of the later Phase 3 tasks.** Each task gets its own strategy round before its Red role
starts. The risk values below are planning values. The round may change them.

| Task (plan order) | Risk | Security | UX/API | Adversarial | Browser | Main concern |
| --- | --- | --- | --- | --- | --- | --- |
| Create the trial worktree (7.0.x) | low | skip | skip | skip | skip | The worktree branches from the commit that holds the vinext bump. The check is the lockfile snapshot rule below. |
| Type checks, memory and time | medium | skip | skip | yes | skip | A fast run with missing diagnostics is a failed measurement (A4, A5). The 5.9.3 control run comes first. |
| Tests on the trial install | medium | skip | skip | yes | skip | Compare failures by file and name against the control (A7). |
| List the regressions | low | skip | skip | yes | skip | The classifier. No entry stays unclassified (A4). |
| Fix the regressions | **high** | yes | conditional | yes | conditional | The task changes product files. It needs a full strategy that names each file after the list exists. |
| Run the 7.1 beta | low | skip | skip | skip | skip | A test removes the beta rows and recomputes the verdict. |
| One-compiler plan and report | low | skip | skip | skip | skip | A wrong claim, not a code defect (A5, A6). |
| Remove the trial worktree | low | skip | skip | skip | skip | The task deletes paths. Look at each target first. The proof is `git worktree list` and `git branch -a`. |
| Manual verification task | low | skip | skip | skip | skip | PM 2026-11-21: closed on automated evidence. |

The trial worktree must start from a commit that holds the vinext bump of section 5a. Then the
5.9.3 control and the 7.0.x runs use the same vinext version.

**Baseline facts that shape the method.**

- `compiler-baseline.json` and `phase1-workspace-baseline.json` give wall time per workspace but
  peak RSS only for `packages/types` (397,052 KiB). They cannot support a memory table for 31
  workspaces. Therefore Phase 3 must add a **paired control**: run TypeScript 5.9.3 in the trial
  worktree, on the same clean tree, with `/usr/bin/time -v`, before the compiler swap.
- The baseline ran on a dirty main tree with swap at 71 percent. 15 of 31 workspaces are marked
  contaminated. The trial worktree comes from committed master and is clean. So the control also
  separates "dirty tree" effects from "compiler" effects.
- Phase 1 has no test baseline. Therefore the control also runs the tests (vitest with
  `--maxWorkers=1`, one workspace at a time) before the swap. Without the control, a failing test
  cannot be classified.
- The table has these columns: `baseline-5.9.3` (from the JSON, wall time only), `control-5.9.3`
  (worktree, RSS and time), `stable-7.0.x`, and `beta-7.1-extra`. The plan asks for a 5.9.3 and a
  7.0.x column; the extra columns do not conflict with it.

**What counts as a regression.** Each of the 31 workspaces gets exactly one class:

| Class | Definition |
| --- | --- |
| `regression` | The control passes (exit 0, 0 diagnostics) and 7.0.x exits non-zero or reports a diagnostic. Or a diagnostic exists in 7.0.x and not in the control for the same file and code. Or a test passes in the control and fails on 7.0.x. Each entry has a cause class (`types` default, removed option, diagnostic change, emit change, other). |
| `pre-existing` | The failure is in the control too, with the same file, code, and test name. It cites its `phase1-pre-existing-failures.json` or baseline entry. |
| `improved` | The control fails and 7.0.x passes. Record it. It is not a defect. |
| `invalid-measurement` | The run ended with exit 134 or 137, a swap delta above the ceiling, or a diagnostic set smaller than the control without an explanation. A faster run with missing diagnostics is this class (spec FR-3). `apps/reading-advantage` has no valid 5.9.3 baseline; its class is `invalid-measurement` unless the control completes. |

Compare diagnostics by file, line, and code. Do not compare message text. Do not use a bare
count (A3). The report adds a separate "performance finding" list. A slower or larger 7.0.x run is
a finding, not a correctness regression.

**Measurement.**

- Peak memory: `Maximum resident set size` from `/usr/bin/time -v`, in KiB, parsed by label.
  Also record `SwapFree` before and after, and the exit code. Exit 134 or 137 means out of memory.
- Wall time: `Elapsed (wall clock) time` from the same output. Run each workspace once. Run
  `packages/types`, `packages/domain`, and `apps/primary-advantage` three times each and report
  the median and the range. Record `loadavg` before each run. Discard and repeat a run that
  starts while another heavy job runs.
- Each workspace runs alone, under `heavy-run.sh`, with `TURBO_CONCURRENCY=1`.
- Record the checker setting that 7.0.x uses by default. For the three heaviest workspaces add
  one run with a lower checker count, labeled as such. Do not set a Phase 5 value from it.

**Gate version.** The gate is the latest stable 7.0.x on the day of the trial. The exact number is
written in the report. The 7.1 beta runs only on `packages/types`, `packages/domain`, and
`apps/primary-advantage`, in the `beta-7.1-extra` column. A test recomputes the verdict from the
stable rows alone. If the verdict changes when beta rows are removed, the report is invalid.

**Isolation.** The main lockfile must not change. The main tree is dirty and other sessions may
edit the lockfile. So the check compares a snapshot of
`git diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml` taken before the trial with a
snapshot taken after. Equal snapshots pass. The plan text says `git diff --quiet` exits 0. That
holds only if no other session edits those files. The snapshot rule is the safe form.

**Worktree.** The trial needs `git worktree add`. A16 forbids it. Section 8 (question 2) asks the
PM for a recorded exception. The cleanup task must end with `git worktree list` and
`git branch -a` showing no trial item. Check free disk before the install (`df`).

**Roles (planned).** Review A: yes. Review B: skip (no code or dependency change in the main
tree). Review C: skip (no UI or API). Adversarial: yes, against the classifier (a swapped
diagnostic, a missing diagnostic, a beta row that changes the verdict). UX browser: skip.

## 5a. Phase 3 Task 1: bump vinext to 1.4.6

Scope: `apps/marketing` and `apps/activity-vinext-fixture` move from vinext 1.2.0 to vinext 1.4.6.
The change touches two `package.json` files and the lockfile entries that follow. The task also
records one check or one defer decision for each Oxc lesson, and the build time before and after.
Evidence class: automated. Risk: **medium** (5a.2). The target version is the constant `TARGET`
in the Red test file. Its value is `1.4.6` (PM, 2026-11-21).

### 5a.1 Facts observed at strategy time (2026-11-28, read-only)

These facts are inputs. Green must re-verify each one and record the result.

| Fact | Value | Source |
| --- | --- | --- |
| Declared version | `vinext` `1.2.0`, exact, in both apps | `apps/marketing/package.json:24`, `apps/activity-vinext-fixture/package.json:12` |
| Lockfile entries | two importer `vinext:` blocks, the package key `vinext@1.2.0:`, and one snapshot key | `rg -n 'vinext' pnpm-lock.yaml` (lines 525, 915, 14130, 26439) |
| Other pins | None. Only the two manifests declare `vinext`. `pnpm-workspace.yaml:145` holds the stale entry `vinext@0.2.0` in `minimumReleaseAgeExclude`. It does not pin 1.2.0. | `rg -n 'vinext' pnpm-workspace.yaml` |
| Registry | 1.4.6 was published 2026-11-16. 1.4.7 was published 2026-11-26 and is now the `latest` tag. Both have the same peers. | `npm view vinext time --json`, `npm view vinext dist-tags --json` |
| 1.4.6 peers | `vite ^8.0.0`, `react ^19.3.1`, `react-dom ^19.3.1`, `@vitejs/plugin-react ^5.1.4 \|\| ^6.0.0`, `@vitejs/plugin-rsc ^0.5.37` (optional), node `>=22` | `npm view vinext@1.4.6 peerDependencies engines --json` |
| 1.4.6 dependencies | The same six packages as 1.2.0. Only `@vinext/types` moves from `^1.0.1` to `^1.0.2`. The lockfile already resolves 1.0.2. | `npm view vinext@1.4.6 dependencies --json` |
| Repo values | React and React DOM `19.2.9`, exact, in both manifests and in `overrides`. Vite override `8.1.6`. plugin-react `6.0.3`. Node `24.19.0`. | manifests, `pnpm-workspace.yaml` |
| React pin guard | `tests/security-upgrade-adversarial.test.ts` holds `react: "19.2.9"` in `STRATEGY_REQUIRED_PINS`. `measure/tech-debt.md:25` says a React upgrade needs its own track. | those two files |

**Expected result: the React peer is "not met" for 1.4.6.** React 19.2.9 does not satisfy
`^19.3.1`. Each other peer is met. Phase 2 met the same case for 1.4.3, and the PM chose 1.2.0 to
avoid it. The PM decision of 2026-11-21 asks for 1.4.x and does not name React. Section 5a.3 holds
the decision gate.

Facts that shape the method:

- No tracked manifest declares `oxlint`, `oxfmt`, or `tsrs`. No `.oxlintrc.json`, `.oxfmtrc.json`,
  or `.git-blame-ignore-revs` exists. Lint is ESLint (`eslint .` in marketing, shared base config).
  The fixture has no lint script.
- The fixture has no `test` script and no vitest. Its live proof is the build and the probe.
- The workspace packages that the apps import export from `dist/`. That folder is git-ignored. A
  fresh worktree has none. Green builds the packages first (gate `P-prereq-build`).
- Both `next-env.d.ts` files are tracked. `vinext build` rewrites them. The main checkout holds
  uncommitted owner edits of both files.
- `.gitignore` lists `.next/` and `dist/`. It does not list `.vinext/`.
- `next` stays installed (override `next: 16.4.1`). Marketing imports `@reading-advantage/api`, which
  lists `next` as a required peer (`packages/api/package.json:73`). Many other apps declare `next`
  (`rg -l '^\s+"next":' apps/*/package.json` lists them). Some declare `eslint-config-next`.
  Marketing and the fixture declare neither.
- Math compared vinext 0.0.55 with 1.4.6 and got ratios of 0.34 to 0.59. This task compares 1.2.0
  with 1.4.6. The Math ratio is not the expected ratio here. No ratio threshold applies.

### 5a.2 Risk classification and review applicability

| Item | Risk | Reason |
| --- | --- | --- |
| Task 1 | **medium** | A server framework moves three minor versions on an app with an auth boundary. The React peer is not met. The lockfile changes under the `hoisted` linker. The app is non-critical (Daniel, 2026-11-05) and no deploy runs. |
| Task 1 under option B (5a.3) | **high** | A repo-wide React change touches `pnpm-workspace.yaml`, the manifests of many apps, and a guard test. It needs a new strategy before Red. |

| Role | Applies? | Scope and reason |
| --- | --- | --- |
| Review A (correctness) | **Yes** | Check each note block against its raw log and the registry output. Check the scope rule and the lockfile diff. Check that no test passes with nothing done. |
| Security review (Review B) | **Yes** | Reason: new framework minors, new lockfile keys, and an unmet peer. Check (1) each added lockfile package key is vinext, a vinext dependency, or an `explained_drift` entry. (2) `git diff -U0 pnpm-lock.yaml \| rg -c '^\+.*requiresBuild: true'` shows no new build-script package. Each one that appears must be in `allowBuilds`. Exit 1 with no output means 0. Exit 2 fails the detector (A14). (3) The 401 on `/api/campaigns` holds. The `marketing-proxy`, `phase-w3-*-auth`, and `runtime-headers` tests pass. (4) `verify-vinext-runtime.mjs` is byte-equal to the base. |
| UX/API review (Review C) | **Conditional** | Run only if a Green commit touches `apps/*/app`, `proxy.ts`, `vite.config.ts`, or `tsconfig*.json`. The expected diff has two manifests and the lockfile, so the role has no code to read. The orchestrator records the skip and the reason (A4). |
| Adversarial testing | **Yes**, narrow | The attacks are in 5a.9. |
| Browser review | **Yes**, narrow | jsdom tests and server-side fetches do not run the client bundle. An unmet React peer makes a hydration break more likely, and these tests cannot see it. The gate rows `H1-browser-*` do the work. If no browser tool exists, the gate ends `blocked`. It does not skip (lesson L9). |
| Phase acceptance | At the end of Phase 3 | Later tasks remain in the phase. The orchestrator may run a task-level Review A after this task. |

### 5a.3 Decision gate G3.0 (before Green edits a manifest)

Green runs G3.0 first. It is a light step.

1. Run `npm view vinext@1.4.6 peerDependencies engines --json` and
   `npm view vinext@1.4.6 dependencies --json`. Save both outputs in the note block `peer-check-p3`.
2. Compare each peer range with its repo value. Cite each repo value as `path:line`. Use
   `cmd:node --version` for Node.
3. If every non-optional row is "met", go to step 4 of the order of work in 5a.9.
4. If a non-optional row is "not met", the default below applies until the orchestrator records a
   PM answer.

| Option | Meaning | Effect |
| --- | --- | --- |
| A | Stay on vinext 1.2.0. | The task becomes a record. No manifest changes. |
| B | Move React and React DOM to 19.3.1 for the whole repository, in its own track. | `pnpm-workspace.yaml`, the manifests of many apps, and a guard test change. Risk becomes high. |
| **C (default)** | Install 1.4.6 under React 19.2.9. Record the unmet peer as a named finding. Live gates decide. | The task stays inside the two apps. The PM can reverse it. |
| D | Use 1.4.7 instead of 1.4.6. | The peers are the same. Change the constant `TARGET`. |

Default C has three conditions:

1. The `peer-check-p3` block holds a `waiver` object with the keys `peer`, `range`, `repo_value`,
   `decision_ref`, and `live_gates`. The value of `decision_ref` is `strategy default C, 2026-11-28`
   or a PM reference. `live_gates` is a list of gate ids.
2. Every gate in `live_gates` has exit 0, and both `H1-browser-*` gates report `CONSOLE_ERRORS=0`.
3. The orchestrator records the waiver in `plan.md` before the Green commit merges to master.

If a condition fails, Green runs the rollback (5a.8) and ends with `status: blocked`. The
orchestrator then asks the PM to choose option B.

### 5a.4 phase_base_sha capture point

The strategy commit is the point where Phase 3 starts. The orchestrator captures the immutable
`phase_base_sha` in this order:

1. The strategy commit exists on the branch that Red starts from.
2. The orchestrator runs
   `git log -1 --format=%H -- measure/tracks/typescript7_native_migration_20260710/test-strategy.md`.
3. The output is the `phase_base_sha`. The orchestrator writes it to its run log and to the prompt
   of Mid Red **before any later edit of this file**.

A later strategy round for another Phase 3 task edits this file and moves the output of step 2.
Therefore the orchestrator never recomputes the value. It reads the value from its run log.

Two checks refute a wrong capture: the value is not equal to `190c38252` (the role base, which
predates the strategy), and `git merge-base --is-ancestor 190c38252 <value>` exits 0. This file
holds no phase SHA, so no edit can invalidate it.

### 5a.5 Test file that Red writes

Red writes one new file: `measure/tests/test_typescript7_native_migration_phase3_vinext.py`. It uses
the Python standard library only. Red does not edit `test_typescript7_native_migration_phase2.py`
(history, section 5a.7 explains the effect). Red may import the Phase 2 helpers `satisfies`,
`resolve_installed`, `_lock_vinext_importer_entries`, `_declared_vinext`, `_lock_sections`,
`_lock_change_is_in_scope`, `_changed_lock_lines`, `_bookkeeping_path_is_allowed`,
`_parse_vitest_counts`, and `_labeled_values`. Red may copy them instead. The file adds no
dependency and no hash. It resolves the track folder with `track_dir_resolve` (A9).

The decisive Red tests read tracked files only. A worktree with no `node_modules` cannot fake
them. Tests that read an installed package fail with a message that names the missing install.

| Class and test | State at base | What it proves | Falsification |
| --- | --- | --- | --- |
| `P3T1TargetTests.test_target_is_stable_1_4_x` | green (guard) | `TARGET` matches `^1\.4\.\d+$`. It has no `^` and no `~`. | Set `TARGET` to `1.5.0` or `^1.4.6`: fail. |
| `...test_both_apps_pin_target` | **red** | Both apps declare `vinext` equal to `TARGET`, exact. | Leave one app at 1.2.0: fail. |
| `...test_exactly_two_manifests_declare_vinext` | green (guard) | A scan of every tracked `package.json` finds exactly 2 declarations of `vinext`. Both are the two apps. The count is a labeled integer (A3, A4). | Add a third manifest that declares vinext: fail. |
| `...test_lock_importers_resolve_target` | **red** | The lockfile has exactly 2 importer entries for `vinext`. Each `specifier` equals `TARGET`. Each `version` starts with `TARGET`. | Edit one specifier: fail. |
| `...test_lock_has_one_vinext_key` | **red** | The `packages:` section has exactly one key `vinext@<version>:`. It is `vinext@TARGET`. The text `vinext@1.2.0` appears 0 times. | Keep the old key beside the new key: fail (A3). |
| `...test_installed_matches_target` | red (no install) | For each app, `resolve_installed(app, "vinext")` has the version `TARGET`. | Skip the install: fail. |
| `P3T1PeerTests.test_note_blocks_parse` | **red** | The note `evidence/phase3-vinext-1-4-6.md` exists. It has the seven fenced JSON blocks of 5a.10. | Delete the note or one block: fail. |
| `...test_peer_rows_recomputed` | **red** | Each row of `peer-check-p3` has a verdict. `satisfies(repo_value, range)` gives the same verdict. Each `repo_source` is `path:line` and that line holds the value. At least 6 rows exist (A4, A5). | Flip one verdict, or cite a wrong line: fail. |
| `...test_unmet_peer_has_waiver_or_fix` | **red** | A non-optional "not met" row needs a `waiver` that meets 5a.3. The object is complete. Every `live_gates` entry has exit 0 in `gate-results-p3`. Both browser gates are present. | Write `met` for a "not met" range, or drop a live gate: fail (A5, A6). |
| `...test_hardcoded_vinext_paths_exist` | red (no install) | Each `vinext/dist/...` path in `apps/marketing/vitest.config.ts`, `apps/marketing/Dockerfile`, and `verify-vinext-runtime.mjs` exists in the installed package. At least 7 distinct paths are found. | Point one alias at a missing shim: fail. |
| `P3T1PinInventoryTests.test_pin_inventory_matches_scan` | **red** | The `pin-inventory` block lists each tracked file that names `vinext` in `package.json`, `pnpm-workspace.yaml`, `.npmrc`, and `.pnpmfile.cjs`. The test rescans and compares. The stale `vinext@0.2.0` entry is a row with `changed: false`. At least 3 rows (A4). | Remove a row, or mark the stale entry as changed: fail. |
| `P3T1ScopeTests.test_green_commits_in_scope` | **red** (env unset) | `P3_GREEN_COMMITS` lists the Green commits. Each commit touches only these paths: the two app `package.json` files, `pnpm-lock.yaml`, the evidence folder of this track, and `plan.md` of this track. It may also touch one flat `measure/runs/<track>/green-p3-*.log`. It may touch `measure/tech-debt.md` under the Phase 2 append rule. The test **fails** when the variable is unset (A4). | Add a stray file to a scratch commit: fail. |
| `...test_denied_paths_untouched` | **red** (env unset) | No Green commit touches `pnpm-workspace.yaml`, `tests/security-upgrade-*.test.ts`, `apps/*/next-env.d.ts`, `.gitignore`, `apps/marketing/scripts/verify-vinext-runtime.mjs`, or `apps/marketing/vitest.config.ts`. | Touch one denied path: fail. |
| `...test_lock_diff_in_scope` | **red** (env unset) | In the Green commits each lockfile change is inside the two app importer blocks or inside `packages:` and `snapshots:`. Another importer block must not change. | Edit another importer: fail. |
| `...test_lock_key_changes_explained` | **red** | The `lock-key-changes` block lists the `packages:` keys added and removed. The test recomputes both sets from the Green diff. Each added key is vinext, a vinext dependency (from the registry output in the note), or an `explained_drift` entry with a reason. | Add an unexplained key: fail (A5). |
| `P3T1GateEvidenceTests.test_gate_results_complete` | **red** | `gate-results-p3` has one entry for each gate id of 5a.6. Each has `command`, `exit`, `log`, `start_epoch`. Each exit follows the pass condition. Each log exists and is not empty. Each heavy command holds `HEAVY_PRIORITY=p2` and `heavy-run.sh`. | Remove an entry, or lower the priority: fail. |
| `...test_log_claims_match_labels` | **red** | For each gate, the labeled lines `GATE=`, `EXIT=`, and `ELAPSED_S=` at the start of a log line equal the note entry. No `ELAPSED_S` is 1800 or more (lesson L7). | Edit the log or the note: fail (A3, A5). |
| `...test_vitest_counts_match_logs` | **red** | The labeled lines `Test Files  N passed (N)` and `Tests  M passed (M)` equal the note counts. `H1` files are not fewer than `H0` files. `H1` passed tests are not fewer than `H0`. A failure after the bump must be in the `H0` failure set, compared by file and name (A3, A7). The command holds `--maxWorkers=1`. | Drop a test file from the run: fail (A4). |
| `...test_warning_counts_match_logs` | **red** | For each build and install log, `warning_line_count` equals the number of lines that match `(?i)warn`, and `peer_line_count` equals the lines that match `(?i)unmet peer`. The test uses the whole log (A7). | Edit the log or a count: fail. |
| `...test_verify_script_is_oracle` | **red** (env unset) | No Green commit changes `verify-vinext-runtime.mjs`. The script text still holds the checks `!== 200` and `!== 401`. The gate log `H1-verify-marketing` holds `PORT_FREE=1` and `EXIT=0`. | Weaken the script: fail. |
| `...test_build_times_recomputed` | **red** | See 5a.7. The test recomputes each median and ratio from the labeled `BUILD_RUN=` lines. | Edit one value in the note: fail. |
| `...test_oxc_lessons_complete` | **red** | See 5a.8. The block has each lesson id once. | Delete a row: fail (A3, A4). |
| `...test_rollback_proven` | **red** | See 5a.8. | Break the command: fail. |
| `...test_no_deploy_or_push_in_logs` | **red** | The gate logs hold 0 lines that match `git push\|vinext deploy\|gcloud\|wrangler`. A read error is a failure (A14). | Add a deploy line to a log: fail. |
| Synthetic tests for the helpers | green (guard) | The scope helpers accept a good input and reject a bad one. The bad inputs are: a lock edit in another importer, `pnpm-workspace.yaml`, `apps/marketing/next-env.d.ts`, and a `.py` file in the run folder. | Break a helper: at least one case fails. |

The Red run shows `FAILED (failures=N)` and no `errors=` part. An error (for example an
`ImportError`) means a broken test, not a valid Red. A missing note must make a test `self.fail(...)`.
It must not raise. Red parses `N` as a labeled integer and lists the green guards by name (A3).
Red does not write counts into `spec.md` or `plan.md`.

### 5a.6 Targeted Red command, Green gate, and heavy gates

**RED_TEST_COMMAND** (light, exits non-zero at base):

```
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v \
  measure.tests.test_typescript7_native_migration_phase3_vinext
```

**GREEN_TEST_COMMAND** (run from the repo root of the Green worktree, in this order; stop at the
first non-zero exit; `$WT` is that root; each `PORT` has no listener, checked with
`ss -ltn "sport = :<port>"`):

```
HR() { HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 HEAVY_PREFLIGHT_WAIT_S=5400 \
  bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "$1"; }
cd "$WT" && \
PYTHONDONTWRITEBYTECODE=1 P3_GREEN_COMMITS="<sha> <sha>" \
  python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase3_vinext && \
HR "cd $WT && set -o pipefail; rm -rf apps/activity-vinext-fixture/dist && pnpm --filter activity-vinext-fixture build" && \
HR "cd $WT && set -o pipefail; rm -rf apps/marketing/dist && MARKETING_RUNTIME_SMOKE_PORT=4391 pnpm --filter marketing build" && \
HR "cd $WT && set -o pipefail; pnpm --filter marketing exec vitest run --maxWorkers=1" && \
HR "cd $WT && set -o pipefail; MARKETING_RUNTIME_SMOKE_PORT=4393 node apps/marketing/scripts/verify-vinext-runtime.mjs"
```

The `marketing build` script runs `vinext build` and then the verify script once. The last line runs
the verify script a second time on the finished build, as the plan asks. The fixture has no test
script, so the fixture row is the build and the probe `H1-probe-fixture`. The note records "no test
script" and does not claim a pass (A5).

Each gate below is one `HR` call. Each command starts with `set -o pipefail;`. Each log
starts with the labeled lines `GATE=<id>` and `CMD=<command>`, and ends with `EXIT=<n>` and
`ELAPSED_S=<n>`. Logs go to `evidence/phase3/raw-logs/<id>.log`. Prefix `P` rows prepare the
worktree. Prefix `H0` rows run on the base tree (vinext 1.2.0). Prefix `H1` rows run after the bump.

| Id | Command (inside `HR`) | Pass condition | Refutation |
| --- | --- | --- | --- |
| `P-install-base` | `pnpm install --frozen-lockfile`, then print `VINEXT=` from `node -p "require('vinext/package.json').version"` | Exit 0 and `VINEXT=1.2.0`. The log holds `DISK_FREE_MB=<n>`. | A different version means the base is wrong: stop. |
| `P-prereq-build` | `pnpm --workspace-concurrency=1 --filter 'marketing^...' --filter 'activity-vinext-fixture^...' run build` | Exit 0 and `DIST_MISSING=0` (the count of imported workspace packages with no `dist/`). Not timed. | A package with no `dist/` fails the count. A failure that has no link to vinext ends `blocked`. |
| `H0-types-marketing`, `H0-types-fixture` | `pnpm --filter <app> run check-types` | Record exit and `DIAGNOSTICS=<n>` (`rg -c 'error TS[0-9]+'`; exit 1 means 0; exit 2 stops the gate, A14). This is the base. | A base failure is a pre-existing result. `H1` compares with it. |
| `H0-build-marketing`, `H0-build-fixture` | the build commands of the Green gate, with `T0=$(date +%s)` first | Exit 0. `NEWFILES=<n>` (`find <app>/dist -type f -newermt "@$T0"`) is 1 or more. | Stale `dist/` gives `NEWFILES=0` and fails (A5). |
| `H0-probe-fixture` | Start `node node_modules/vinext/dist/cli.js start` in the fixture folder with `PORT`, `HOSTNAME=127.0.0.1`. Run `curl -s -o body.txt -w 'HTTP_STATUS=%{http_code}\n'`. Stop by the PID of `ss -ltnp` for the port. | `HTTP_STATUS=200` and `body.txt` holds `Verify the shared package renders under Vinext.` | A body with no marker: `rg` exits 1 and the gate fails. |
| `H0-time-marketing`, `H0-time-fixture` | The timed loop of 5a.7 | Three lines `BUILD_RUN=` with `EXIT=0`. | See 5a.7. |
| `H0-test` | `pnpm --filter marketing exec vitest run --maxWorkers=1` | Record exit, counts, and failures. This is the base. | A base failure is pre-existing. |
| `H0-guard`, `H1-guard` | `pnpm exec vitest run --maxWorkers=1 tests/security-upgrade-version-guard.test.ts tests/security-upgrade-adversarial.test.ts` (root) | Exit 0 at both points. The lockfile floors and the React pin still hold. | A changed override or floor fails the guard. |
| `H0-lint-marketing`, `H1-lint-marketing` | `pnpm --filter marketing run lint` | The exit code at `H1` equals the exit code at `H0`. | A new lint failure from the bump shows as a difference. |
| `H0-vitest-list`, `H1-vitest-list` | `pnpm --filter marketing exec vitest list --filesOnly` | See lesson L8. | |
| `G3-edit` (no gate) | Green edits the two `package.json` files to `TARGET` | `git diff --stat` shows exactly those two files. | |
| `H1-install-refresh` | `pnpm install --no-frozen-lockfile` | Exit 0. The log holds `peer_line_count`. If the job hits the cap (exit 124), split it. Do not edit `pnpm-workspace.yaml`. | A "no mature matching version" error stops the task: ask the PM. Do not add `minimumReleaseAgeExclude`. |
| `H1-install` | `pnpm install --frozen-lockfile` (the Cloud Build form) | Exit 0. The lockfile is up to date. | Edit one specifier in a scratch copy: the command must fail. |
| `H1-types-marketing`, `H1-types-fixture` | as `H0` | Exit 0 and `DIAGNOSTICS=0`, or equal to `H0`. | A new diagnostic is a vinext type change. The TypeScript 7 trial must not blame it on TypeScript 7. |
| `H1-build-marketing`, `H1-build-fixture` | as `H0` | Exit 0 and `NEWFILES` is 1 or more. | as `H0` |
| `H1-probe-fixture` | as `H0` | `HTTP_STATUS=200` and the marker. | as `H0` |
| `H1-verify-marketing` | `MARKETING_RUNTIME_SMOKE_PORT=<port> node apps/marketing/scripts/verify-vinext-runtime.mjs`, after the log lines `PORT_FREE=1` | Exit 0. The script answers 200 on `/` and 401 on `/api/campaigns`. | A squatter on the port: the adversarial role tests it (5a.9). |
| `H1-time-marketing`, `H1-time-fixture` | the timed loop of 5a.7 | as `H0` | |
| `H1-test` | as `H0` | Exit 0. Counts follow `test_vitest_counts_match_logs`. | |
| `H1-seed-lint` | Seed A: add the untracked file `apps/marketing/app/__p3_seed__.ts` with the line `debugger;` (error level). Run the marketing lint script. Seed B: replace the file text with `const p3Unused = 1;` (warning level). Run the script again. Remove the file in a `trap`. | `SEED_A_EXIT` is non-zero. `SEED_B_EXIT=0` and `SEED_B_WARNINGS` is 1 or more: the shared config sets `no-unused-vars` to `warn`, and the script has no `--max-warnings`. Record that as a finding. The log holds `SEED_REMOVED=1` and `git status` shows no change. | Run with no seed: the exit must equal `H1-lint-marketing`. Lessons L2 and L3. |
| `H1-seed-tsc` | The same, with `const p3: number = "a";` in `apps/marketing/app/__p3_seed__.ts`. Run `check-types`. | Exit is non-zero and the log holds `SEED_CODE=TS2322`. `SEED_REMOVED=1`. | Lesson L6. |
| `H1-check-marketing` | `pnpm --filter marketing exec vinext check` | Informational. Record the exit and each issue class. It never fails the gate. | Lesson L15. |
| `H1-why-next` | `pnpm --filter marketing why next` and `pnpm --filter activity-vinext-fixture why next`, at `H0` and `H1` | The output at `H1` equals the output at `H0`. | Lesson L13. |
| `H1-browser-marketing`, `H1-browser-fixture` | Start `vinext start` for each app on a free port. Open `/` in a browser. Read the console. | `BROWSER_TOOL=<name>`, `CONSOLE_ERRORS=0`, `HYDRATION_WARNINGS=0`. The fixture check control gives a visible result. | A tool of `none` ends `blocked` (lesson L9). |
| `R-rollback` | The rollback of 5a.8, after the Green commit | `ROLLBACK_BYTES_EQUAL=1` and `REAPPLY_BYTES_EQUAL=1`. | A wrong path gives 0 and fails. |

Order: `P-install-base`, `P-prereq-build`, the `H0` rows, `G3-edit`, `H1-install-refresh`,
`H1-install`, the `H1` rows, the Green commit, `R-rollback`. Heavy steps run one at a time. A gate
may merge with another only if it keeps its own log and exit code. Each job must finish in less than
1800 s. If a job hits the cap, split it by app or by test folder. Do not raise the priority.

### 5a.7 Build-time method (before and after)

Both conditions use the same worktree, the same Node (24.19.0), the same install state, and no
other heavy job. The `H0` condition has vinext 1.2.0. The `H1` condition has `TARGET`.

1. The gate build (`H0-build-*` or `H1-build-*`) runs first. It fills the caches the same way for
   both conditions. It is not a timed run.
2. One `HR` job per app and per condition runs the timed loop. It runs inside the job, so a lock
   wait is not part of the value:

   ```
   for i in 1 2 3; do
     rm -rf apps/<app>/dist
     wait until load1 (from /proc/loadavg) is 1.5 or less, for at most 600 s
     L=$(cut -d' ' -f1 /proc/loadavg); S=$(date +%s%N)
     pnpm --filter <app> exec vinext build >"run-$i.log" 2>&1; RC=$?
     E=$(date +%s%N)
     echo "BUILD_RUN=$i EXIT=$RC MS=$(( (E-S)/1000000 )) LOAD1_START=$L NEWFILES=$(find apps/<app>/dist -type f -newermt "@$((S/1000000000))" | wc -l) VINEXT=$(node -p "require('vinext/package.json').version")"
   done
   ```

3. The loop times `vinext build` alone. It leaves out the verify script, whose server start
   adds a fixed delay. The gate build runs the whole `pnpm --filter marketing build` once.
4. A run is valid when four rules hold. `EXIT=0`. `NEWFILES` is 1 or more. `LOAD1_START` is 1.5 or
   less. `VINEXT` equals the condition (1.2.0 at `H0`, `TARGET` at `H1`). A run that fails a rule is
   invalid. Repeat it. Record each repeat.
5. The note block `build-times` holds these values for each app: the three `MS` values before, the
   three after, and the two medians. It also holds `ratio` (the after median divided by the before
   median, two decimals) and `performance_finding`. `performance_finding` is true when the ratio is
   above 1.00. A slower result is a finding. It is not a regression. The plan text "Math reports 2
   to 3 times faster" is not a claim of this task (A6).

The test `test_build_times_recomputed` reads the labeled lines from the logs. It recomputes the
medians and the ratio. It fails in three cases. The note differs from the logs. A run is invalid or
a `VINEXT` label does not match its condition. `performance_finding` does not follow the ratio
(A3, A5).

### 5a.8 Oxc lessons and rollback

Source: `/home/daniebo/Desktop/ra-math-advantage/measure/archive/vinext-oxc-toolchain_20261114/oxc-evidence.md`,
sections 6, 8, and 11. The role reads it only. The block `oxc-lessons` holds one row for each
lesson id below, with `disposition` (`check` or `defer`), `result` or `reason`, and `gate` or
`owner`. A `check` row names an existing gate log. A `defer` row has a reason of 20 characters or
more and an owner (a plan task or `tech-debt`).

| Id | Math source | Disposition | What Green records, or the reason |
| --- | --- | --- | --- |
| L1 | §6 S2 Green record | **check** (light) | `rg -n 'oxlint' <manifests>` finds 0 hits (exit 1). No `.oxlintrc.json` exists. Math found no rule gap because no ESLint config remains. Here the ESLint config remains (`packages/config/eslint`, `apps/marketing/eslint.config.mjs`). Record both facts. |
| L2 | §11 Lint | **check** | Gate `H1-seed-lint`: seed A (error level) makes the lint script exit non-zero. Seed B (warning level) exits 0, so the script does not enforce zero warnings. `H1-lint-marketing` equals `H0-lint-marketing`. |
| L3 | §11 Lint, order step 3 | **defer** | Oxlint, a root `.oxlintrc.json`, and `--max-warnings 0` in the lint scripts. Reason: a tool migration and a script change are outside a pins-only task. Seed B shows the gap. Owner: Phase 5 task "Move linting off the TypeScript 5 API". |
| L4 | §11 Format, order step 5 | **defer** | oxfmt, a format-only commit, and `.git-blame-ignore-revs`. Reason: a repo-wide reformat touches thousands of files. The formatter today is Prettier (catalog). Owner: a separate formatting decision by the PM. |
| L5 | §11 Type check, order step 4 | **defer** | `TSRS_FAST=1 oxlint --type-aware --type-check`. Reason: the spec keeps tsrs out (FR-4, Out of Scope), and oxlint is not installed. Owner: none in this track. |
| L6 | §11 Type check | **check** | Gate `H1-seed-tsc`: the named fallback `tsc --noEmit` (the only type-check line here) reports TS2322 on a seeded probe. Record `SEED_CODE=TS2322`. |
| L7 | §8 heavy-run 1800 s cap | **check** | Each gate log has `ELAPSED_S` below 1800 and no exit 124. A gate that hit the cap shows how Green split it. |
| L8 | §8 vitest `include` gap | **check** | Compare `git ls-files 'apps/marketing/**/*.test.*'` with the `vitest list --filesOnly` output. Unmatched files must be 0, or each is a row with a reason. The `H1` file count is not below `H0` (A4). |
| L9 | §8 missing browser tool | **check** | Record `BROWSER_TOOL=<name or none>` (try `agent-browser`, then the repo Playwright, then the OpenChamber browser). `none` ends `blocked`. |
| L10 | §8 `vinext build` changes tracked files | **check** | After each build run `git status --porcelain --untracked-files=no`. Record `TRACKED_CHANGED=<n>` and the names. Also record each new untracked folder (for example `.vinext/`). Restore tracked files with `git checkout -- <path>` before the commit. Stage none of them. |
| L11 | §8 `vinext build` (ignore and commit) | **defer** | A `.gitignore` entry for `.vinext/`, and a commit of the generated `next-env.d.ts`. Reason: both are outside the pins-only scope, and the owner holds uncommitted edits of both files in the main checkout. Owner: `tech-debt` (append-only row). |
| L12 | §8 `eslint-config-next` config load | **check** | `rg -n 'eslint-config-next' apps/marketing apps/activity-vinext-fixture packages/config` finds 0 hits (exit 1). The lint gate loads its config with the same exit as `H0`. |
| L13 | §8 dead dependency reinstalls `next` | **check** | `rg` finds no `next` or `eslint-config-next` declaration in the two manifests. `H1-why-next` equals the `H0` output. Record the cause of `next` in the marketing tree: the peer in `packages/api/package.json:73`. |
| L14 | §8 removal of `next` | **defer** | Removing `next` from overrides and manifests. Reason: `packages/api` has `next` as a required peer, and other apps declare it. A removal changes files outside this task. Owner: none in this track. |
| L15 | §8 `vinext check` | **check** | Gate `H1-check-marketing`. Informational: record the exit and the issue classes. It never fails the task. |
| L16 | §8 no Vite config, and the `next/*` alias map | **check** | Both `vite.config.ts` files exist and call `vinext()`. Each alias target of `apps/marketing/vitest.config.ts` exists in 1.4.6 (`test_hardcoded_vinext_paths_exist`). |
| L17 | §8 TypeScript 7 rows (`typescript6` alias, `@typescript/native` bin shadow, tsconfig sweep, `tsc` heap) and tsrs rows (platform binary, scope) | **defer** | Reason: they need a TypeScript 7 install. Owner: the later Phase 3 tasks (trial install and type checks). The tsrs rows stay out of the track. |
| L18 | §8 rows that only Math has (Playwright `webServer`, `gates.sh` helper, S2 Red exception, ESLint "before" timing, npm re-resolve), and §11 order steps 2, 6, 7 | **defer** | Reason: this repository has no such script, uses exact pnpm pins, and plans steps 2, 6, and 7 in later tasks. Owner: the later Phase 3 tasks and Phase 5. Record `rg -n 'webServer' apps/marketing apps/activity-vinext-fixture` (exit 1) so the row is not empty (A4). |

`test_oxc_lessons_complete` requires exactly 18 rows with the ids L1 to L18 (a labeled integer, A3).
The expected row count changes only if a strategy amendment changes this table.

**Rollback.** The `rollback` block holds the command and a proof. The command has two forms.

Before the Green commit merges:

```
git checkout <role_base_sha> -- apps/marketing/package.json apps/activity-vinext-fixture/package.json pnpm-lock.yaml \
  && pnpm install --frozen-lockfile
```

After it merges: `git revert <green sha>`, then `pnpm install --frozen-lockfile`. No deploy and no push.
Here `<role_base_sha>` is the commit just before the Green commit. The gate `R-rollback` runs the
file restore from the first form, checks `git diff --quiet <role_base_sha> -- <three paths>` and
that the manifest text shows `"vinext": "1.2.0"`, and prints `ROLLBACK_BYTES_EQUAL=1`. It then
restores the Green commit with `git checkout HEAD -- <three paths>` and prints `REAPPLY_BYTES_EQUAL=1`.
Byte-equal files give the same frozen install as `H0`, so the gate needs no second install. The
test `test_rollback_proven` checks the command text names all three paths, both labels are 1, and
the `H0` logs show `VINEXT=1.2.0`.

### 5a.9 Order of work, closeout, adversarial attacks, and anti-pattern coverage

**Order of work.**

1. **Orchestrator.** Set the task to `[~]` (A8; section 8, question 5). Capture `phase_base_sha`
   (5a.4).
2. **Red** (light). Commit the test file. Run `RED_TEST_COMMAND`. Report `N` and the green guards.
3. **Green, light.** Gate G3.0 (5a.3). Write `peer-check-p3` and `pin-inventory`.
4. **Green, heavy.** `P-install-base`, `P-prereq-build`, the `H0` rows.
5. **Green, edit.** Edit the two manifests. Run `H1-install-refresh` and `H1-install`.
6. **Green, heavy.** The `H1` rows. Write `build-times`, `oxc-lessons`, `lock-key-changes`, and
   `gate-results-p3`.
7. **Green, commit.** Stage only the allowed paths (5a.5). Run `R-rollback`. Write the Green log
   `green-p3-<sha>.log` and the `rollback` block.
8. **Gate.** The orchestrator runs `GREEN_TEST_COMMAND` with the full `P3_GREEN_COMMITS` list and
   records the list in its run log.

**Closeout.** `plan.md` marks the task `[x]` with the commit SHA and the note path, only after the
gate exits 0 (A6). The text says "bumped" and never "upgraded in production". The manual
verification task of Phase 3 stays open until the other tasks end. The Green commit does not merge
to master before the orchestrator records the waiver of 5a.3 in `plan.md`. The `H1` type, build,
and test rows are the base for the 5.9.3 control of the later trial.

**Intentionally red tests after Green (aggregate-suite handling).** The Phase 2 module asserts the
Phase 2 end state (vinext 1.2.0). The bump changes that state on purpose. Under default C these six
Phase 2 tests fail after Green:

- `P2T2DeclarationTests.test_both_apps_declare_candidate`
- `P2T2DeclarationTests.test_lock_importers`
- `P2T2DeclarationTests.test_lock_has_no_old_version`
- `P2T2DeclarationTests.test_installed_matches_declared`
- `P2T2PeerGuardTests.test_installed_peers_satisfied` (React 19.2.9 against `^19.3.1`)
- `P2T3ResolvedNoteTests.test_resolved_after_matches_disk`

The module is history of a closed phase. Nobody edits it. Nobody edits the Phase 2 note. The
orchestrator runs this regression command after Green and compares the failure names with the list
above. The failure set must equal the list. A missing name means the bump is absent. An extra name
is a regression (A7). The command skips `P2T2ScopeTests`, which needs the Phase 2 commit list.

```
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v \
  measure.tests.test_typescript7_native_migration_phase2.P2CheckerTests \
  measure.tests.test_typescript7_native_migration_phase2.P2T1PeerNoteTests \
  measure.tests.test_typescript7_native_migration_phase2.P2T2DeclarationTests \
  measure.tests.test_typescript7_native_migration_phase2.P2T2PeerGuardTests \
  measure.tests.test_typescript7_native_migration_phase2.P2T2ScopeRuleTests \
  measure.tests.test_typescript7_native_migration_phase2.P2T2BookkeepingRuleTests \
  measure.tests.test_typescript7_native_migration_phase2.P2T3ResolvedNoteTests
```

Under option A or B the list changes. The orchestrator recomputes it from the same command. A
`measure/tests` run is not part of a CI aggregate gate today (`rg` finds no call in the workflows,
`measure/doctor.sh`, or `package.json`). If that changes, add the six names as a known failure.

**Adversarial attacks** (narrow). The role gate uses the `H1-test` command as `PROJECT_TESTS`.

1. Set the lock specifier of one app to `1.4.5` and confirm `test_lock_importers_resolve_target`
   and `pnpm install --frozen-lockfile` fail.
2. Leave a stale `dist/` and confirm `NEWFILES=0` fails the build gate.
3. Start a squatter on the verify port that answers 200 on `/` and 401 on `/api/campaigns`. Run the
   verify script. The script may pass falsely, because it polls the port and checks the child exit
   only. If it does, report a finding for tech debt. Do not edit the script (it is the oracle).
4. Flip the React row of `peer-check-p3` to `met` and confirm `test_peer_rows_recomputed` fails.
5. Add a third manifest that declares vinext and confirm the exact-two test fails.
6. Add a `build-times` run with `VINEXT=1.2.0` under the `H1` label and confirm the label check fails.
7. Touch `pnpm-workspace.yaml` in a scratch Green commit and confirm `test_denied_paths_untouched` fails.
8. Request `/api/campaigns` with no cookie, a malformed cookie, and a forged header. Each answer must
   be 401.

**Anti-pattern coverage for this task.**

| Anti-pattern | Defense in this task |
| --- | --- |
| A3 | Counts are labeled: `BUILD_RUN=`, `EXIT=`, `ELAPSED_S=`, `DIST_MISSING=`, `Test Files  N passed (N)`, `Tests  M passed (M)`. The vinext declaration count is exactly 2. The lesson count is exactly 18. |
| A4 | Empty rows fail: the pin inventory (3 or more), the peer rows (6 or more), the lessons (18), and the alias paths (7 or more). `P3_GREEN_COMMITS` unset fails. A build with no new file fails. A test run with fewer files than `H0` fails. |
| A5 | The note repeats nothing it cannot cite. Each repo value cites `path:line`. Each gate claim matches the labeled lines of its log. The tests recompute the medians, the ratios, and the lock key sets. The fixture row says "no test script". |
| A6 | `plan.md` says "bumped" only after the gate exits 0. A "not met" peer is never written as "met". The Math speed claim is not copied into this task. |
| A7 | Failures compare by file and name. Warning and peer counts use whole logs with no pre-filter. The Phase 2 expected-red check compares names, not a count. |
| A8 | The orchestrator sets `[~]` before Red. |
| A9 | The test file uses `track_dir_resolve`. |
| A14 | Every `rg` detector treats exit 2 as a failure. Exit 1 with no output means 0 hits. |
| A16 | A16 forbids a worktree. The brief and section 8, question 10 record the exception. The main checkout holds uncommitted owner edits, and no role works in it. |

### 5a.10 Evidence note and files

The note is `evidence/phase3-vinext-1-4-6.md`. Raw logs are in `evidence/phase3/raw-logs/`. The note
holds seven fenced JSON blocks, each with the name given here:

| Block | Content |
| --- | --- |
| `peer-check-p3` | The registry output, the peer rows, the dependencies, and the `waiver` object if a row is "not met". |
| `pin-inventory` | Each tracked file that names `vinext`, with `kind` and `changed`. |
| `lock-key-changes` | The `packages:` keys added and removed, and each `explained_drift` entry. |
| `gate-results-p3` | One entry for each gate id, with `command`, `exit`, `log`, `start_epoch`, and the counts. |
| `build-times` | The values of 5a.7 for each app. |
| `oxc-lessons` | The 18 rows of 5a.8. |
| `rollback` | The two command forms and the proof labels. |

The note also names the resolved `vinext`, `vite`, and `react` versions and the commands that
reproduce them (`pnpm why vinext`, `pnpm why vite`, `pnpm why react`). The note adds no hash field.

## 5b. Phase 3 tasks TR1 to TR8: the TypeScript 7 trial

Scope: the eight Phase 3 tasks after the T1b task, in plan order. TR1 creates the trial worktree.
TR2 runs the type checks. TR3 runs the tests. TR4 lists the regressions. TR5 fixes them. TR6 runs the
7.1 beta. TR7 writes the report. TR8 removes the trial. The ids TR1 to TR8 are new, so they do not clash
with "Task 1" (vinext) in section 5a. Evidence class: automated. The Phase 3 manual verification task
closes on the automated evidence of the phase (PM 2026-11-21).

### 5b.0 Changes to the section 5 outline (section 5b wins)

| # | Section 5 said | Section 5b says | Reason |
| --- | --- | --- | --- |
| 1 | The 5.9.3 control runs before the compiler swap. | The control runs inside TR4. The install state flips A, B, A, B (5b.5). | The plan makes TR1 end on 7.0.x. The control needs 5.9.3. |
| 2 | Each of the 31 workspaces. | Each workspace with `check-types` at the trial base. The 31 of Phase 1 are checked by name. | 12 workspaces joined after Phase 1 (5b.1). |
| 3 | The control also runs all tests. | The control runs tests only for workspaces that fail under 7.0.x. `improved` applies to type checks only. | A full control test pass costs hours and adds no class. |
| 4 | The 7.1 beta runs in the same worktree. | The beta runs from a side tool directory, paired with a stable re-run on the same tree. | One pnpm install state stays valid. |
| 5 | The trial starts from a commit with the vinext bump. | vinext stays 1.2.0 (option A). The base is a master commit that has the `phase_base_sha` as an ancestor. | The bump closed as a record. |
| 6 | TR4 (list regressions) is low risk. | TR4 is medium risk. | It holds the classifier and the control installs. |
| 7 | TR5 fixes land in the track. | Fixes live on the trial branch and ship as patch files in the evidence folder. They do not land on master in Phase 3. | The trial branch dies in TR8. The main tree keeps 5.9.3 until Phase 5. |

### 5b.1 Facts observed at strategy time (2026-11-28, read-only)

These facts are inputs. The Green role re-verifies each one and records the result.

| Fact | Value | Source |
| --- | --- | --- |
| Stable 7.0.x on the registry | `7.0.2` only, published 2026-07-08 (143 days old). `7.0.1-rc` is a pre-release. No stable 7.0.0 or 7.0.1 exists. | `npm view typescript versions --json`, `npm view typescript time --json` |
| Dist tags | `latest` 7.0.2. `beta` 7.1.0-beta (2026-10-20). `rc` 7.0.1-rc. `next` 7.1.0-dev.20261127.1. | `npm view typescript dist-tags --json` |
| The 7.0.2 package | The bin is `tsc`. Platform binaries are optional dependencies. `exports` holds `.` (to `./lib/version.cjs`) and `./unstable/*` only. The classic compiler API is not in the root export. | `npm view typescript@7.0.2 bin exports dependencies --json` |
| Preview package | `@typescript/native-preview` has `latest` 7.0.0-dev.20260707.2. This track does not use it. | `npm view @typescript/native-preview dist-tags --json` |
| Compiler pin | `pnpm-workspace.yaml:123` holds `typescript: 5.9.3` in `overrides`. Root `package.json:36` declares `"typescript": "^5.8.3"`. The lockfile has one package key and one snapshot key, both `typescript@5.9.3`. | `rg -n` |
| Linker | `nodeLinker: hoisted` (`pnpm-workspace.yaml:137`). | `rg -n` |
| Workspaces | The globs `apps/*`, `packages/*`, `packages/integrations/*`, and `services/*` give 48 manifests. 43 have `check-types`. 47 have `test`. | read of all manifests |
| New since Phase 1 | The 31 baseline workspaces are a subset of the 43. Twelve are new: `apps/accounting`, `apps/accounts`, `apps/storytime`, `apps/workbooks`, `packages/advantage-play-kit-3d`, `packages/architecture-enforcement`, `packages/avatar-kit`, `packages/backend`, `packages/game-cartridges-3d`, `packages/sales-knowledge`, `services/session-service`, `services/worker`. | read of manifests and `phase1-workspace-baseline.json` |
| Check-types forms | Most are `tsc --noEmit`. `packages/activity-react` and `packages/activity-runtime` run `pnpm build && tsc --noEmit -p tsconfig.test.json`. `packages/codecamp-knowledge` runs two `tsc` calls. | `surface-inventory.json` |
| Test forms | Vitest in most workspaces. Jest in `apps/reading-advantage` and `apps/advantage-games`. `node --test` in `packages/reading-advantage-scripts`. `apps/activity-vinext-fixture` has no `test` script. | manifests |
| Phase 1 baseline | TS 5.9.3. Exit code and wall time for 31 workspaces. Peak RSS only for `packages/types` (397052 KiB). Four failures: `apps/primary-advantage` (131 diagnostics), `apps/reading-advantage` (exit 134), `apps/sales-advantage` (2), `apps/science-advantage` (31). 15 rows are marked contaminated. | `compiler-baseline.json`, `phase1-workspace-baseline.json` |
| Pre-existing file | `phase1-pre-existing-failures.json` holds four surfaces: lint, tooling, architecture, and worktree-state. None maps to a type-check or test row of one workspace. | the file |
| Peer consumers | 19 package names in the `packages:` section of the lockfile declare a `typescript` peer. They include `tsup`, `ts-node`, `typescript-eslint`, the `@typescript-eslint/*` set, `eslint-config-next`, `next-intl`, `cosmiconfig`, and `@trpc/*`. | read of `pnpm-lock.yaml` |
| Heavy-run | The default is 3 slots. The p2 cap is 1800 s. The disk floor is 6000 MB. A deny list can refuse a command (exit 65). | header of `heavy-run.sh` |
| Phase 2 module | It fails 5 tests on master (`plan.md:168`). The names are in 5b.10. | `plan.md`, `mid-red-d3b7793.log` |

### 5b.2 Risk classification and review applicability

| Task | Risk | Security | UX/API | Adversarial | Browser | Reason |
| --- | --- | --- | --- | --- | --- | --- |
| TR1 | low | skip | skip | skip | skip | A throwaway worktree. A gate scans the lock diff for new build-script packages. The snapshot rule guards the main tree. |
| TR2 | medium | skip | skip | yes | skip | A fast run with missing diagnostics is a failed measurement (spec FR-3). |
| TR3 | medium | skip | skip | yes | skip | The control is partial by design. Name-based comparison needs care (A7). |
| TR4 | medium | skip | skip | yes | skip | The classifier decides the report. A wrong class misleads Daniel. |
| TR5 | **high** | yes | conditional | yes | conditional | It edits product config and types. It needs the addendum of 5b.9 before Red. |
| TR6 | low | skip | skip | skip | skip | One extra data point. No gate uses it. |
| TR7 | low | skip | skip | skip | skip | Documents only. A wrong claim is the risk. Review A recomputes each claim. |
| TR8 | low | skip | skip | skip | skip | It deletes paths. The rule is "look first". |
| Phase 3 trial | **high** | | | | | The maximum of its tasks. |

- UX/API review (TR5): run only if a fix touches `apps/*/app/**`, `proxy.ts`, or the exported types of
  `packages/api`. Otherwise the orchestrator records the skip and the reason (A4).
- Browser review (TR5): run only if a fix changes a rendered page. No gate of TR1 to TR8 starts an app.
- Review A runs after TR2, after TR4, after each TR5 group, and after TR7. Phase acceptance runs last.

### 5b.3 phase_base_sha capture point and the trial base

The strategy commit is the point where TR1 to TR8 start. The orchestrator captures the immutable
`phase_base_sha` in this order:

1. The strategy commit exists on the branch where Red starts.
2. The orchestrator runs
   `git log -1 --format=%H -- measure/tracks/typescript7_native_migration_20260710/test-strategy.md`.
3. The output is the `phase_base_sha` for TR1 to TR8. It replaces the value of the closed vinext task.
   The orchestrator writes it in its run log and in the Mid Red prompt before any later edit of this file.
4. The orchestrator never recomputes it. The TR5 addendum (5b.9) edits this file and moves the output.

Two checks refute a wrong capture. The value is not `41307a208`, and
`git merge-base --is-ancestor 41307a208 <value>` exits 0. The tests read the value from the
environment variable `P3_PHASE_BASE`. They fail when it is unset or empty (A4).

**Trial base.** `P3_TRIAL_BASE` is `git rev-parse origin/master` after `git fetch origin`, taken when
TR1 starts. The `phase_base_sha` must be an ancestor of it. The orchestrator records it in its run log.
The control and the 7.0.x runs share this base, so master drift cannot reach the comparison.

### 5b.4 Heavy-run discipline

```
HR() { HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 \
  bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "$1"; }
M=measure.tests.test_typescript7_native_migration_phase3_trial
ROLE_WT=/home/daniebo/Desktop/rama-worktrees/ts7-phase3
WT=/home/daniebo/Desktop/rama-worktrees/ts7-trial
MAIN=/home/daniebo/Desktop/reading-advantage-monorepo
```

1. Every command that starts `pnpm`, `vitest`, `jest`, `tsc`, or `node --test`, and every install,
   runs inside one `HR` call. Light steps are `git` reads, `rg`, `npm view`, Python tests, and reads
   of `/proc`. A light step may run at any time.
2. This track runs one `HR` call at a time. The next call starts after the earlier call exits. The
   Reading track uses the same slots. Do not hold a slot between calls.
3. Use `HEAVY_PRIORITY=p2`. Never raise it to `p1`. Each job must finish under 1800 s. A job that
   exits 124 splits (batch rule below). Exit 65 (deny list) or 75 to 77 stops the task. Report it.
4. A job script starts with `cd "$WT" && set -o pipefail`. It prints the header lines `GATE=`,
   `CMD=`, `START_EPOCH=`, `HEAVY_RUN_ACTIVE=`, `HEAVY_PRIORITY=`, `LOAD1_START=`,
   `MEMAVAIL_MB_START=`, `SWAPFREE_KIB_START=`, and `DISK_FREE_MB=`. It ends with `SWAPFREE_KIB_END=`,
   `EXIT=`, and `ELAPSED_S=`. `heavy-run.sh` exports `HEAVY_RUN_ACTIVE=1` and `HEAVY_PRIORITY` to the job.
   Those two lines are the proof that the job ran under `heavy-run.sh` at p2.
5. The job exit code is 0 when the harness finished. A tool failure is data. The script records
   `WS_EXIT=<n>` and goes on. A non-zero job exit means a harness defect and the gate fails.
6. Vitest and Jest run with `--maxWorkers=1`. Every job sets `CI=1` and `TURBO_CONCURRENCY=1`.
   The Phase 1 method sets `TURBO_CONCURRENCY=1` too.
7. **Method.** Copy `capture-phase1-baseline.py`: one workspace at a time, the command
   `pnpm --filter <package_name> run check-types`, the diagnostic regex `error TS\d+|warning TS\d+`,
   and the per-workspace timeout 300 s. Add `/usr/bin/time -v -o <file>` around `timeout`. Do not copy
   the `raw_output_sha256` field (hashing policy). `Maximum resident set size (kbytes)` is the largest
   single process in the tree (`getrusage` children). TS 7 is one native process, so the value is
   comparable with the 5.9.3 Node process.
8. **Noise rules.** A run is valid when three rules hold. `LOAD1_START` is 1.5 or less. The swap growth
   is under 1048576 KiB. The exit is not 124, 134, or 137. A run that fails a rule is invalid. Repeat it up
   to twice. Record every attempt. If the last attempt is still invalid, keep the row with
   `valid: false` and a reason. Memory does not depend on load. A row that is invalid for load only keeps
   its RSS, and its time is excluded from medians (`noisy: true`). Other jobs may use the other slots, so
   the load check is the only guard.
9. **Batches (type checks).** The run list is the live scan in the order of 5b.8 (TR2). Split it into
   jobs with a projected time under 1200 s. Use `elapsed_ms` of the Phase 1 row times 1.5, or 120 s for
   a new workspace. The JSON `batches` array lists them. The batches partition the run list: no
   duplicate and no gap. Each job stays under 1800 s.
10. **Tests.** One job for each test workspace, with `timeout 1500` around the command. An exit 124
    reruns the workspace in shards (`--shard=i/n`, with `n` chosen so a shard needs under 1200 s). The
    row lists the shard results.
11. **Stored logs.** Cap a stored log at 1 MiB. Keep the head, the tail, and every line that matches a
    diagnostic, `FAIL`, `●`, or summary pattern. Write `TRUNCATED=1` and `ORIGINAL_LINES=<n>`. The
    filter keeps all matching lines, so a recount gives the same result (A7).
12. **Disk.** `DISK_FREE_MB` is 6000 or more before each install (the floor of `heavy-run.sh`). Record
    it after the install too. If it drops below the floor, stop and report.
13. **No push, no deploy.** No gate holds `git push`, `vinext deploy`, `gcloud`, or `wrangler`.

### 5b.5 Trial layout, install states, and isolation

| Name | Value |
| --- | --- |
| `$ROLE_WT` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase3`, branch `ts7/phase3`. Evidence, plan edits, and tests are committed here. |
| `$WT` | `/home/daniebo/Desktop/rama-worktrees/ts7-trial`, branch `ts7/trial-p3`. Heavy runs only. Never merged. It is outside the main checkout. |
| `$MAIN` | `/home/daniebo/Desktop/reading-advantage-monorepo`. Read only, through `git -C`. |

`git worktree add` runs from `$ROLE_WT`, not from `$MAIN`. A16 forbids a worktree. The orchestrator
records the exception (section 8, question 2). The repository already has several worktrees.

**Install states in `$WT`.**

| State | Meaning | Entered by | Check line |
| --- | --- | --- | --- |
| A | TypeScript 5.9.3 (the control) | `git checkout <base> -- pnpm-workspace.yaml pnpm-lock.yaml`, then `pnpm install --frozen-lockfile` | `TSC_VERSION=Version 5.9.3` |
| B | The chosen 7.0.x | the install commit (one line of `pnpm-workspace.yaml` and the lockfile) | `TSC_VERSION=Version <chosen>` |

The order is A (TR1 install), B (TR1 swap), A (TR4 control), B (TR4 restore, for TR5 and later). The
first B install uses `pnpm install --no-frozen-lockfile` after one line changes: line 123 of
`pnpm-workspace.yaml` goes from `typescript: 5.9.3` to `typescript: <chosen>`. A commit on `ts7/trial-p3`
named `trial: typescript <chosen>` holds the change. Later swaps use that commit and
`--frozen-lockfile`. The check is `pnpm why typescript`. It shows exactly one version.

**The `dist/` rule.** Packages export from `dist/`, which git ignores. TR1 builds `dist/` once under state
A (`pnpm --workspace-concurrency=1 --filter './packages/**' run --if-present build`, split when a job nears
the cap). Both conditions then read the same `dist/`. The trial does not test emit. A package whose build
fails under 5.9.3 is listed in `dist_missing`. The two `pnpm build && tsc` workspaces rebuild `dist/`
inside their own run, so they run last in each condition (5b.8, TR2).

**Side tool directories.** `$WT/.ts71-beta` (TR6) and `$WT/.ts59` (TR5 dual-green check) come from
`npm install --prefix <dir> --no-package-lock --ignore-scripts typescript@<version>`. They never change the
pnpm install state. Each install is an `HR` call.

**Isolation.** Take a snapshot in `$MAIN` and in `$ROLE_WT` before TR1 starts. Take it again after the
last install of TR1. A snapshot is the text of `git -C <dir> diff -- pnpm-lock.yaml package.json
pnpm-workspace.yaml`, saved as a file. It also holds the exit code of `git -C <dir> diff --quiet` on the
same three paths. The two snapshots must be equal. The snapshot rule is the safe form of the plan text,
because another session may edit those files in `$MAIN`. The TR4 swaps and the TR8 end repeat the check.

### 5b.6 Evidence files and conventions

Folder: `evidence/phase3/trial/`. Raw logs: `evidence/phase3/trial/raw-logs/`. The report sits one level
up. Every file is new. No file adds a hash field. A key named `sha256`, `checksum`, `digest`, `hash`, or `md5`
fails the tests. A git commit id (`base_sha`) is repository identity and is allowed.

| File | Task | Content |
| --- | --- | --- |
| `trial-worktree.json` | TR1 | Registry check, worktree record, install states, isolation snapshots, lock diff scan, gate entries. |
| `typecheck-ts7.json` | TR2 | One row for each workspace under state B, the batches, the repeat summary, the checker variants. |
| `tests-ts7.json` | TR3 | One row for each test workspace under state B. |
| `typecheck-control.json` | TR4 | The same rows under state A. |
| `tests-control.json` | TR4 | Rows for the workspaces that fail under B. |
| `regressions.json` | TR4 | One classified row for each workspace and kind. |
| `fixes.json`, `patches/*.patch` | TR5 | One entry for each regression, one patch for each group. |
| `beta-extra.json` | TR6 | The beta rows and the paired stable rows. |
| `../ts7-trial-report.md` | TR7 | The report with fenced JSON blocks. |
| `trial-cleanup.json` | TR8 | The before and after state of the worktree and the branch. |

**Row of a type check** (TR2 and TR4): `workspace`, `package_name`, `script` (the manifest text),
`command`, `compiler` (`5.9.3` or the chosen), `exit_status`, `timed_out`, `diagnostic_count`,
`diagnostics` (every `[file, line, code]` triple, none dropped), `peak_rss_kib`, `peak_rss_mib` (KiB divided
by 1024, one decimal), `elapsed_ms`,
`load1_start`, `memavail_mb_start`, `swapfree_kib_start`, `swapfree_kib_end`, `valid`, `invalid_reason`,
`noisy`, `attempts`, `baseline_elapsed_ms` (`null` for a new workspace), `baseline_valid`, `baseline_note`,
`contaminated`, `log`, and `time_file`. `unparsed_tail` (the last 20 lines) is present when the exit is
not 0 and no diagnostic matched.

**Row of a test run** (TR3 and TR4): `workspace`, `runner` (`vitest`, `jest`, or `node-test`), `script`,
`command`, `exit_status`, `files_total`, `files_failed`, `tests_total`, `tests_passed`, `tests_failed`,
`tests_skipped`, `failures` (`[file, test name]` pairs), `shards` (empty or a list), `peak_rss_kib`,
`elapsed_ms`, `valid`, `invalid_reason`, `no_test_files`, `log`, and `time_file`.

**Gate entry** (every file): `id`, `heavy` (true or false), `heavy_command` (the `HR` text, for heavy gates),
`log`, `start_epoch`, `exit`, `elapsed_s`.

### 5b.7 Test module and rounds

Red writes one new file: `measure/tests/test_typescript7_native_migration_phase3_trial.py`. It uses the
Python standard library only. It adds no dependency and no hash. It does not edit the Phase 1, Phase 2, or
vinext test modules (history). It may copy their helpers. It resolves the track folder with
`track_dir_resolve` (A9). Tests read tracked evidence files. They never read live `git worktree` state, so
they stay true after TR8 removes the worktree. Live state is checked by gates and then saved as evidence.

| Class | Task | State at base |
| --- | --- | --- |
| `P3TrialHelperTests` | all | green (guards): the pure helpers and their synthetic cases |
| `P3TrialScopeTests` | all | red while `P3_GREEN_COMMITS` is unset |
| `P3TrialWorktreeTests` | TR1 | red (no record) |
| `P3TrialTypecheckTests` | TR2 | red |
| `P3TrialTestRunTests` | TR3 | red |
| `P3TrialRegressionTests` | TR4 | red |
| `P3TrialFixG<n>Tests` | TR5 | written by the TR5 addendum round |
| `P3TrialBetaTests` | TR6 | red |
| `P3TrialReportTests` | TR7 | red |
| `P3TrialCleanupTests` | TR8 | red |

**Rounds.** Red writes in rounds, so each round reads the real logs of the earlier round. TS 7 output
formats are not known now.

| Round | Classes | Starts after |
| --- | --- | --- |
| A | helpers, scope, TR1, TR2 | the strategy commit |
| B | TR3, TR4 (and parser fixes from the TR2 logs) | TR2 closes |
| TR5 addendum | one class for each fix group | TR4 closes (5b.9) |
| C | TR6, TR7, TR8 | TR5 closes |

**Pure helpers in `P3TrialHelperTests`** (each has synthetic cases that Red writes before any evidence
exists):

- `latest_stable_7_0(versions)`: keeps `^7\.0\.\d+$`, picks the maximum by numeric tuple, and raises on an
  empty result. Case: `["7.0.2","7.0.10","7.0.1-rc","7.1.0-beta"]` gives `7.0.10`.
- `parse_time_v(text)`: reads `Maximum resident set size (kbytes):`, `Elapsed (wall clock) time`, and
  `Exit status:` by label (A3).
- `parse_diagnostics(text)`: accepts the forms `file(line,col): error TSn:` and `file:line:col - error TSn:`.
  It returns `[file, line, code]` triples. It strips the repository root.
- `classify(kind, control_row, trial_row, flake, parity)`: the table of 5b.8 (TR4).
- `verdict(rows)`: the verdict of the classified rows (5b.8, TR4). It raises when a row has a
  `trial_compiler` outside `^7\.0\.\d+$` (5b.8, TR6).
- `test_command(script)`: the command builder of 5b.8 (TR3). It raises on an unknown runner form.
- `lock_peer_consumers(lock_text)`: the package names with a `typescript` peer (5b.8, TR7).
- `escape_added(diff)`: finds `@ts-ignore`, `@ts-nocheck`, `ignoreBuildErrors`, a wider `skipLibCheck`, and
  `"strict": false` on added lines (5b.9). It uses anchored patterns and no bare words (A7).

**Scope rule (`P3TrialScopeTests`).** A Green commit on `ts7/phase3` may touch only these paths:

- the `evidence/phase3/**` folder of this track;
- the `plan.md` of this track;
- one flat file `measure/runs/<track>/green-p3t-*.log`;
- `measure/tech-debt.md`, under the Phase 2 append rule.

It may not touch `pnpm-workspace.yaml`, `pnpm-lock.yaml`, a `package.json`, or a `tsconfig*.json`. It may
not touch a file under `apps/`, `packages/`, or `services/`. It may not touch `compiler-baseline.json`,
`phase1-*.json`, `surface-inventory.json`, `capture-phase1-baseline.py`, or an existing test module. The
orchestrator passes every Green commit in `P3_GREEN_COMMITS`. The tests fail when the variable is unset
(A4). Product edits happen only in `$WT`.

### 5b.8 Task contracts

Each task has Red evidence (tests that fail before the work), a RED command, a GREEN command, and heavy
gates. Every GREEN command first runs the light module command and then the heavy gates in order. Stop at
the first non-zero exit. `P3_PHASE_BASE` and `P3_GREEN_COMMITS` are in the environment. The light part is:

```
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v $M.P3TrialHelperTests $M.P3TrialScopeTests <classes>
```

Every `RED_TEST_COMMAND` below exits non-zero at the base of its round. It shows `FAILED (failures=N)`
and no `errors=` part. An error (for example an `ImportError`) is a broken test, not a valid Red. A missing
evidence file must make a test call `self.fail(...)`. Red parses `N` as a labeled integer (A3) and lists
the green guards by name. Red writes no count into `spec.md` or `plan.md`.

#### TR1: create the trial worktree with the latest stable 7.0.x

**RED_TEST_COMMAND:** `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v $M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialWorktreeTests`

**GREEN_TEST_COMMAND:** the light command with class `$M.P3TrialWorktreeTests`, then the gates below.

Red evidence (`P3TrialWorktreeTests`, all red at base):

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_record_parses` | `trial-worktree.json` exists, has the keys of 5b.6, and holds no hash key. | Delete the file or add a `sha256` key: fail. |
| `test_registry_choice_is_latest_stable` | `registry.chosen` equals `latest_stable_7_0(registry.versions_7_0_stable)`, and the log line `TS_CHOSEN=` has the same value. The list is not empty. | Choose `7.0.1-rc`, or pick by string order: fail. |
| `test_tsc_versions_match_logs` | State A shows `Version 5.9.3`. State B shows `Version <chosen>`. Both come from labeled log lines. | Swap the two values: fail. |
| `test_single_typescript_after_swap` | `ts_resolved` holds exactly one version, and it equals the chosen. | Add a second version: fail (A3). |
| `test_worktree_placement` | The path is `/home/daniebo/Desktop/rama-worktrees/ts7-trial`. The branch is `ts7/trial-p3`. The path is not under `$MAIN`. The saved porcelain text lists both. | Use a path under `$MAIN`: fail. |
| `test_base_follows_strategy` | `git merge-base --is-ancestor $P3_PHASE_BASE <base_sha>` exits 0. `git show <base_sha>:pnpm-workspace.yaml` holds `typescript: 5.9.3`. `git show <base_sha>:apps/marketing/package.json` holds `"vinext": "1.2.0"`. The test fails when `P3_PHASE_BASE` is unset (A4). | Use a base older than the strategy: fail. |
| `test_main_snapshots_unchanged` | Both snapshot files exist and have equal text for `$MAIN` and for `$ROLE_WT`. `snapshots.after_epoch` is not less than the end epoch of `TR1-swap-B`. Both quiet exit codes are saved. | Take the "after" snapshot before the install: fail (A5). |
| `test_install_commit_only_pins` | `install_commit_paths` is exactly `pnpm-lock.yaml` and `pnpm-workspace.yaml`. `ws_yaml_lines_changed` is 1. `override_before` is `5.9.3`. `override_after` is the chosen. | Edit a second line: fail. |
| `test_lock_keys_explained` | `lock_key_changes` equals the labeled log lines. `typescript@5.9.3` is removed. `typescript@<chosen>` is added. Each other added key is a `@typescript/typescript-*@<chosen>` package or an `explained_drift` entry with a reason. `requires_build_added` is 0, or each package is in `allowBuilds`. | Add an unexplained key: fail (A5). |
| `test_gate_entries_valid` | Each heavy entry has `HEAVY_PRIORITY=p2` and `HEAVY_MIN_AVAIL_MB=1500` in `heavy_command`. Its log shows `HEAVY_RUN_ACTIVE=1` and `HEAVY_PRIORITY=p2`. `exit` is 0. `ELAPSED_S` is below 1800. Job intervals (`start_epoch`, `elapsed_s`) do not overlap. | Lower the priority, or overlap two jobs: fail. |
| `test_disk_floor` | `disk_free_mb.before` is 6000 or more, and `after` is saved. | Save 5000: fail. |
| `test_no_deploy_or_push_in_logs` | No log of the task matches `git push\|vinext deploy\|gcloud\|wrangler`. A read error fails the test (A14). | Add a deploy line: fail. |

Guards in `P3TrialHelperTests` (green at base): `latest_stable_7_0` cases, and `parse_time_v` on a saved
sample of `/usr/bin/time -v` output.

Gates (`HR` = heavy; light = no `HR`):

| Id | Command | Pass condition |
| --- | --- | --- |
| `TR1-registry` (light) | `npm view typescript versions --json`, `npm view typescript dist-tags --json`, and a Python filter | Lines `TS_STABLE_7_0=`, `TS_CHOSEN=`, `TS_LATEST_TAG=`, and `TS_BETA_TAG=`. The chosen version is the numeric maximum of the stable 7.0.x list. At strategy time it is `7.0.2`. |
| `TR1-snapshot-before` (light) | The snapshot of 5b.5 for `$MAIN` and `$ROLE_WT` | Two text files and the lines `MAIN_DIFF_QUIET=` and `ROLE_DIFF_QUIET=`. |
| `TR1-worktree` (light) | `git -C $ROLE_WT worktree add -b ts7/trial-p3 $WT $P3_TRIAL_BASE`, then `git worktree list --porcelain` | `WT_HEAD` equals the base. `WT_CLEAN=1`. The porcelain text lists the path and the branch. |
| `TR1-install-A` (`HR`) | `pnpm install --frozen-lockfile`, then `echo TSC_VERSION=$(pnpm exec tsc --version)` | Exit 0. `TSC_VERSION=Version 5.9.3`. `DISK_FREE_MB` is 6000 or more. After an exit 124, rerun once (pnpm resumes). Log both attempts. |
| `TR1-build-dist-A` (`HR`, one or more jobs) | `pnpm --workspace-concurrency=1 --filter './packages/**' run --if-present build` | A `BUILD_EXIT=` line for each package and `DIST_MISSING=<n>` (packages that export from `dist/` and have no `dist/`). Split by package if a job nears 1800 s. |
| `TR1-swap-B` (`HR`) | The B transition of 5b.5, then `pnpm why typescript` | Exit 0. `WS_YAML_LINES_CHANGED=1`. `TSC_VERSION=Version <chosen>`. One resolved version. |
| `TR1-install-commit` (light) | `git -C $WT commit` of the two files, then `git show --name-only --format= <sha>` | `INSTALL_COMMIT=<sha>`. `INSTALL_COMMIT_PATHS` lists the two files. |
| `TR1-lock-scan` (light) | A Python diff of the lockfile `packages:` keys between the base and the install commit | `LOCK_KEYS_ADDED=`, `LOCK_KEYS_REMOVED=`, and `REQUIRES_BUILD_ADDED=<n>`. Use `rg -c`: exit 1 means 0, exit 2 fails the gate (A14). |
| `TR1-snapshot-after` (light) | The snapshot of 5b.5 again | `MAIN_SNAPSHOT_EQUAL=1` and `ROLE_SNAPSHOT_EQUAL=1`. |

Done when (plan text, with the snapshot rule): the snapshots are equal. `tsc --version` in `$WT` gives
the chosen 7.0.x. The record holds the exact number.

#### TR2: run the type checks on the trial install

**RED_TEST_COMMAND:** `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v $M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialTypecheckTests`

**GREEN_TEST_COMMAND:** the light command with `$M.P3TrialWorktreeTests $M.P3TrialTypecheckTests`, then the gates below.

**Run list.** Scan the manifests at `base_sha` (`git ls-tree` and `git show`). Keep each workspace that has a
`check-types` script. Sort by path. Move the workspaces whose script contains `pnpm build` to the end,
in path order. Record the list as `run_list`. TR4 reuses it.

Red evidence (`P3TrialTypecheckTests`, all red at base). The class reads the file that a class attribute names,
so TR4 reuses the same tests for `typecheck-control.json` with `compiler` `5.9.3`:

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_run_set_equals_live_scan` | The row workspaces equal the live scan at `base_sha`. The 31 names of `phase1-workspace-baseline.json` are a subset. The labeled line `WORKSPACES=<n>` equals the row count. | Delete a row, or add a fake workspace: fail. |
| `test_rows_complete` | Each row has the keys of 5b.6. `peak_rss_kib` and `elapsed_ms` are integers above 0. `diagnostic_count` equals the length of `diagnostics`. | Drop a key: fail. |
| `test_rows_match_raw_logs` | The test recomputes `exit_status`, the diagnostic triples, the count, `peak_rss_kib`, and `elapsed_ms` from the log and the `.time` file by label (A3, A5). | Change one value in the JSON: fail. |
| `test_compiler_label_per_row` | The log line `TSC_VERSION=` equals `Version <compiler>`. | Relabel a 5.9.3 log as 7.0.x: fail. |
| `test_fail_closed_rules` | A row with a non-zero exit and no matched diagnostic has `unparsed_tail` and `valid: false`. A row with exit 124, 134, or 137 has `valid: false` and the matching reason. An invalid row has `attempts` of 3, or a `final` flag with its reason. No invalid row is dropped (A4). | Delete a diagnostic from the JSON and the log: the exit-with-no-diagnostic rule fails. |
| `test_run_order_rule` | `run_list` equals the row order. The `pnpm build` workspaces are last. The `batches` partition the list (no gap, no duplicate). | Move one workspace: fail. |
| `test_no_tsconfig_edits` | Every job log holds `TSCONFIG_CHANGED=0` at its end. | Edit a `tsconfig`: fail. |
| `test_repeat_runs_and_summary` | `packages/types`, `packages/domain`, and `apps/primary-advantage` have 3 valid runs each. The summary median, minimum, and maximum equal the recomputed values. | Change the median: fail. |
| `test_checker_variants` | The three valid rows with the largest `elapsed_ms` have a row labeled `VARIANT=checkers-1`. If the log line is `CHECKERS_FLAG=absent`, each has a `not-available` row. A skipped row fails (A4). | Remove a variant row: fail. |
| `test_baseline_columns` | `baseline_elapsed_ms` equals the Phase 1 value for the 31 workspaces and is `null` for the others. `apps/reading-advantage` has `baseline_valid: false` and `baseline_note` equal to `no valid 5.9.3 baseline`. The Phase 1 JSON files have no diff against `base_sha`. | Edit a baseline value: fail. |
| `test_gate_entries_valid`, `test_no_deploy_or_push_in_logs` | As in TR1. | As in TR1. |

Gates:

| Id | Command | Pass condition |
| --- | --- | --- |
| `TR2-flags` (`HR`) | `pnpm exec tsc --help`, then `rg -n -- '--checkers'` | `CHECKERS_FLAG=present` or `absent`, and `CHECKERS_DEFAULT=<n or unknown>`. Exit 2 of `rg` fails the gate. |
| `TR2-B-<k>` (`HR`, one job for each batch) | The method of 5b.4 item 7 for each workspace of batch `k`, in `run_list` order | For each workspace: `WS=`, `TSC_VERSION=Version <chosen>`, `WS_EXIT=`, `DIAGNOSTICS=`, `PEAK_RSS_KIB=`, `ELAPSED_MS=`. The job ends with `TSCONFIG_CHANGED=0` and `EXIT=0`. |
| `TR2-B-repeat` (`HR`) | Runs 2 and 3 for the three named workspaces | `RUN=2` and `RUN=3` blocks. Each starts with `LOAD1_START` of 1.5 or less. |
| `TR2-B-checkers-<slug>` (`HR`) | `pnpm --filter <pkg> exec tsc --noEmit --checkers 1` for the three largest valid rows | `VARIANT=checkers-1`. Labeled as a variant. It never sets a Phase 5 value. |

Do not edit any `tsconfig`. Record each `types` default and `baseUrl` error as a finding. A `check-types`
failure never fails the job (5b.4 item 5).

#### TR3: run the tests on the trial install

**RED_TEST_COMMAND:** `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v $M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialTestRunTests`

**GREEN_TEST_COMMAND:** the light command with classes of TR1 to TR3, then the gates below.

**Command rule.** `test_command(script)` is a pure helper. `vitest run` gives
`pnpm --filter <pkg> exec vitest run --maxWorkers=1`. `vitest run --maxWorkers=1` gives the same text.
`jest` gives `pnpm --filter <pkg> exec jest --maxWorkers=1`. `node --test <file>` gives
`pnpm --filter <pkg> exec node --test <file>`. Any other form raises, and a test fails (A4). Playwright
end-to-end scripts are out of scope.

Red evidence (`P3TrialTestRunTests`, all red at base):

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_run_set_equals_live_scan` | The row workspaces equal the workspaces with a `test` script at `base_sha`. `runner` follows the script text. | Delete a row: fail. |
| `test_command_matches_rule` | Each `command` equals `test_command(script)`, and the vitest and Jest commands hold `--maxWorkers=1`. | Drop the flag: fail. |
| `test_counts_match_logs` | The counts equal the labeled lines of the log: `Test Files  N passed (N)` and `Tests  M passed (M)` (with `failed` forms) for Vitest, `Tests:` for Jest, and `# pass` and `# fail` for `node --test` (A3). | Edit a count: fail. |
| `test_failures_by_file_and_name` | `failures` equals the `[file, test name]` pairs parsed from `FAIL` or `●` lines. The pair count equals the failure line count. No line is dropped (A7). | Remove one pair: fail. |
| `test_no_vacuous_pass` | A row with exit 0 has `tests_total` of 1 or more, unless `no_test_files` is true and `TEST_FILES_GIT=0` in the log (A4). | Report 0 tests with exit 0: fail. |
| `test_timeouts_are_sharded` | A row with exit 124 has a `shards` list that covers `1/n` to `n/n`. | Leave one shard out: fail. |
| `test_failures_compared_with_phase1_file` | Each row with a failure has `phase1_ref`. The value is the `surface` text of a matching entry of `phase1-pre-existing-failures.json`, or the text `no matching entry`. An entry matches when its `type` is `test` and its text names the workspace. The test recomputes the match. At strategy time no entry matches. | Cite `primary-advantage ESLint` for a test failure: fail (its type is `lint`). |
| `test_no_playwright_rows` | No command contains `playwright`. | Add one: fail. |
| `test_gate_entries_valid`, `test_no_deploy_or_push_in_logs` | As in TR1. | As in TR1. |

Gate `TR3-B-<slug>` (`HR`, one job for each test workspace): `CI=1 /usr/bin/time -v -o <time> timeout 1500
<test_command>`. The log holds `WS=`, `RUNNER=`, `TEST_FILES_GIT=<n>`, `WS_EXIT=`, the tool output, and the job
footer. A test failure never fails the job.

#### TR4: list the regressions (control run and classifier)

**RED_TEST_COMMAND:** `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v $M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialRegressionTests`

**GREEN_TEST_COMMAND:** the light command with classes of TR1 to TR4, then the gates below.

**Control stage.** The install flips to state A, runs the control, and flips back to state B.

| Id | Command | Pass condition |
| --- | --- | --- |
| `TR4-swap-A` (`HR`) | The A transition of 5b.5 | Exit 0. `TSC_VERSION=Version 5.9.3`. |
| `TR4-A-<k>` (`HR`) | The TR2 method over `run_list` under state A, with the same batches | Rows pass `P3TrialTypecheckTests` with `compiler` `5.9.3`. |
| `TR4-A-tests-<slug>` (`HR`) | The TR3 method for each workspace whose B row has a non-zero exit or `tests_failed` above 0 | `tests-control.json` covers exactly that set (recomputed). |
| `TR4-parity-A-<slug>` (`HR`) | `pnpm --filter <pkg> exec tsc --noEmit --listFilesOnly` for each workspace in the parity set | The file list is saved. The parity set holds each workspace where a control diagnostic is missing in the B row. |
| `TR4-swap-B` (`HR`) | The B transition of 5b.5 (frozen install from the install commit) | `TSC_VERSION=Version <chosen>`. Then `TR4-snapshot` repeats the isolation check. |
| `TR4-parity-B-<slug>` (`HR`) | The same list command under state B | The B file list is saved. |
| `TR4-flake-<cond>-<slug>-<n>` (`HR`) | One rerun of each failing test file that fails in B and not in A, under B and under A | A test that passes on the rerun is `flaky`. |

**The classifier.** `classify(kind, control_row, trial_row, flake, parity)` is a pure helper. Red writes
its synthetic cases before any evidence exists. Each workspace and kind gets exactly one class:

| Condition (checked in this order) | Class |
| --- | --- |
| The control row is invalid (exit 124, 134, or 137, or an unparsed failure). | `invalid-measurement`. The row keeps the trial result as information. `apps/reading-advantage` is expected here. |
| The trial row has exit 134 or 137 and the control is valid, and the repeat with `MEMAVAIL_MB_START` of 3000 or more fails too. | `regression`, cause `memory`. |
| The trial row is otherwise invalid. | `invalid-measurement`. |
| Type check: both exit 0 with no diagnostic. Test: both exit 0. | `unchanged-pass` |
| Type check: a trial triple `[file, line, code]` is not in the control set, or the trial exits non-zero while the control exits 0. Test: a failing `[file, name]` pair is not in the control set, and the flake rerun fails. | `regression`. The row holds the difference. |
| Test: a failing `[file, name]` pair passes on the flake rerun. | `flaky` |
| Type check: the trial set is a strict subset of the control set, or the trial exits 0 while the control has diagnostics. | `improved` only if `parity` holds equal file lists. Otherwise `invalid-measurement` with reason `diagnostics-missing`. |
| The failing sets are equal. | `pre-existing` |

`improved` applies to type checks only (5b.0, row 3). A swapped diagnostic (same count, another code) is a
`regression`, because its triple is not in the control set. Compare triples. Never compare a bare count (A3).
A test workspace with a passing trial row and no control row is `unchanged-pass`. A failing trial row with no
control row is a harness defect (A4).

**Rows and verdict.** Each `regressions.json` row has `workspace`, `kind` (`types` or `tests`), `class`,
`cause_class`, `trial_compiler`, `control_ref`, `trial_ref`, `baseline_ref`, `diff`, and `reason`.
`summary.verdict` is the result of `verdict(rows)`. It is `regressions-found` when a `regression` row exists.
It is `incomplete` when an `invalid-measurement` row exists for any workspace other than
`apps/reading-advantage`. Otherwise it is `no-regression`.

**Cause classes.** Each `regression` row has one of: `types-default`, `baseurl-removed`, `removed-option`,
`diagnostic-change`, `js-api-consumer`, `peer-range`, `emit-change`, `memory`, or `other`. The row cites at
least one diagnostic line or test name, and the `tsconfig` line or the tool line that causes it. Typical
codes are a hint only: `TS2688`, `TS2304`, `TS2580`, `TS2582`, `TS2591`, and `TS2307` suggest `types-default`;
`TS5102` and `TS5107` suggest `removed-option`, and `baseurl-removed` when the line names `baseUrl`.

**Baseline references.** `pre-existing` is decided against the control on the same tree. The row also cites
`compiler-baseline.json#ts59_workspace_baseline.failures` when the workspace is in that list, with
`baseline_delta` (control count minus baseline count). Otherwise it cites `control-only`. The Phase 1 file
`phase1-pre-existing-failures.json` has no row that maps to a type-check or test result. Its text says a
failure absent from it is "migration-caused". The control wins when the two disagree, because a failure in
5.9.3 cannot come from TypeScript 7. The report states this.

Red evidence (`P3TrialRegressionTests`, all red at base):

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_control_rows_exist` | `typecheck-control.json` covers the run list. `tests-control.json` covers exactly the workspaces with a B failure (recomputed). Each control log shows `Version 5.9.3`. | Remove a control row: fail (A4). |
| `test_every_row_classified` | `regressions.json` has one row for each workspace and kind of the B files, and a class from the table. The labeled integer `ROWS=` equals the count. | Delete a row: fail. |
| `test_classes_recomputed` | `classify` returns the stored class for each row. | Change one class: fail (A5). |
| `test_regression_rows_have_cause` | Each `regression` row has a cause class and a cited line or test name. | Remove a cause: fail. |
| `test_pre_existing_cites_reference` | Each `pre-existing` row resolves `baseline_ref`: the entry exists in `compiler-baseline.json`, or the value is `control-only` and the control row fails. | Cite a workspace that is not in the file: fail. |
| `test_flake_rule` | Each `regression` test row has a failing rerun under B. Each `flaky` row has a passing rerun. | Delete a rerun log: fail. |
| `test_invalid_rows_listed` | Each `invalid-measurement` row appears in `summary.invalid` with a reason. | Hide a row: fail (A4). |
| `test_summary_recomputed` | The summary integers (`regression`, `pre-existing`, `improved`, `unchanged-pass`, `flaky`, `invalid`) equal the recount. | Edit a count: fail. |
| `test_state_restored` | The `TR4-swap-B` log shows `Version <chosen>`, and the snapshots are equal again. | Skip the restore: fail. |

#### TR5: fix the regression list

TR5 has its own strategy addendum, because the files are unknown until TR4 closes. Section 5b.9 holds
the split and the invariants. The addendum names the groups, the paths, and the class names.

**RED_TEST_COMMAND and GREEN_TEST_COMMAND:** named for each group by the addendum:
`... $M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialFixG<n>Tests`.

#### TR6: run the 7.1 beta as one extra data point

**RED_TEST_COMMAND:** `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v $M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialBetaTests`

**GREEN_TEST_COMMAND:** the light command with classes of TR1 to TR6, then the gates below.

Red evidence (`P3TrialBetaTests`, all red at base):

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_beta_rows_exact_set` | `beta-extra.json` has rows for exactly `packages/types`, `packages/domain`, and `apps/primary-advantage`. Each row has `label` equal to `extra data point` and `gate_use` false. `compiler` equals the registry `beta` tag saved in the file. | Add a fourth row, or drop the label: fail. |
| `test_beta_log_version` | Each beta log shows `TSC_VERSION=Version <beta>`. | Run the stable binary: fail. |
| `test_paired_stable_rerun` | Each beta row has a stable row from the same job and the same tree, with `Version <chosen>`. Each script is exactly `tsc --noEmit`; any other script gives a `not-available` row. | Drop the pair: fail. |
| `test_verdict_ignores_beta` | `verdict(stable rows)` equals `summary.verdict` of `regressions.json`. `verdict` raises when a row has a beta `trial_compiler`. The report states the same verdict. | Pass a beta row into the verdict: raise. |
| `test_side_install_isolated` | The log shows `npm install --prefix $WT/.ts71-beta --no-package-lock --ignore-scripts`. `LOCK_CHANGED=0` for `pnpm-lock.yaml` and `pnpm-workspace.yaml` in `$WT`. | Install the beta with pnpm: fail. |
| `test_gate_entries_valid`, `test_no_deploy_or_push_in_logs` | As in TR1. | As in TR1. |

Gates: `TR6-registry` (light): `npm view typescript dist-tags --json`, with the line `TS_BETA_TAG=`.
`TR6-install-beta` (`HR`): the side install. `TR6-pair-<slug>` (`HR`, one job for each of the three
workspaces): the stable re-run `pnpm --filter <pkg> run check-types`, then `cd $WT/<ws> && $WT/.ts71-beta/node_modules/.bin/tsc --noEmit`, both under `/usr/bin/time -v`.
The beta row names no regression and decides no gate. The report shows it in a separate column (TR7).

#### TR7: write the one-compiler plan and the report to the PM

**RED_TEST_COMMAND:** `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v $M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialReportTests`

**GREEN_TEST_COMMAND:** the light command with classes of TR1 to TR7, then the light gates below. TR7 has
no heavy gate.

The report is `evidence/phase3/ts7-trial-report.md`. It holds the fenced blocks `memory-time-table`,
`regression-summary`, `consumer-table`, and `decision-request`. Its last heading is `## Decision request to Daniel`.

Red evidence (`P3TrialReportTests`, all red at base):

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_blocks_parse` | The four blocks parse, and no block holds a hash key. | Delete a block: fail. |
| `test_table_matches_evidence` | Each workspace row equals the TR2 and TR4 files: exit, diagnostic count, `peak_rss_mib`, and `elapsed_s` for the 5.9.3 column and the 7.0.x column. The Phase 1 elapsed value equals the baseline JSON. The beta column exists only for the three beta workspaces. `compiler_stable` equals the chosen version. | Change one cell: fail. |
| `test_claims_recomputed` | `speed_claim` and `memory_claim` equal the recomputed value. The value comes from the median of per-workspace ratios (7.0.x over 5.9.3) over valid, non-noisy pairs. A median below 0.95 gives `faster` or `lower`. A median above 1.05 gives `slower` or `higher`. Any other median gives `similar`. `slower_workspaces` lists each ratio above 1.05. | Write `faster` for `similar` data: fail (A6). |
| `test_regression_summary_matches` | The block equals `regressions.json`. The text "no regressions" appears only when the count is 0. | Hide one regression: fail. |
| `test_consumer_rows_cover_matrix` | The block has one row for each `consumer` in `surface-inventory.json` `ownership_matrix`, by exact name. A labeled `MATRIX_ROWS=<n>` equals the matrix length. Each row has `ts7_state` (`works`, `breaks`, `partial`, or `not-run`), `basis` (`run` or `static`), `action` (20 characters or more), and `removes_second_install`. A `static` row cites a probe log with `PROBE_HITS=` or `TS_API_KEYS=`. | Delete a row: fail. |
| `test_peer_pass_covers_lock_consumers` | Every name from `lock_peer_consumers(<lockfile at base_sha>)` is a row or in `other_peer_consumers`. `PEER_CONSUMERS=<n>` equals the scan length. | Remove a name: fail. This is the second, independent pass (A4). |
| `test_typescript_eslint_row` | The `typescript-eslint` row has an `action` that names `Oxlint` and `tsgolint`, and `removes_second_install` is true. | Remove the words: fail. |
| `test_api_probe_gates_state` | `TS_API_KEYS=` is in the probe log. If `createProgram` is not in it, a row for `typescript-eslint`, `ts-node`, or `tsup` cannot be `works`. | Mark one `works`: fail. |
| `test_no_tsrs_item` | No consumer `action` and no decision option names tsrs. | Add tsrs as an option: fail. |
| `test_decision_request_last` | The last `##` heading is `Decision request to Daniel`. It has 2 options or more and a line that starts `Recommendation:`. | Move the heading up: fail. |

Light gates: `TR7-api-probe` runs `node -p "Object.keys(require('typescript')).join(',')"` in `$WT` and
prints `TS_API_KEYS=`. `TR7-consumer-probes` runs `rg -c` for `require\(.typescript.\)` and `from .typescript.`
over the installed package of each static consumer and prints `PROBE_HITS=<n>`; exit 1 means 0 and exit 2
fails the gate (A14). `next build` is not run: the deny list refuses a local Primary build, and the host has
7 GB of memory. Its row is `static`. The report ends with a decision request to Daniel. The options are:
roll out in Phase 5, stay on 5.9.3, or roll out after the open `pm-decision` items. A recommendation
follows the options. The report states only true, supported facts (`AGENTS.md` section 6).

#### TR8: remove the trial worktree and branch

**RED_TEST_COMMAND:** `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v $M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialCleanupTests`

**GREEN_TEST_COMMAND:** the light command with classes of TR1 to TR8, then the checks below.

Rule: look at each target first. TR8 runs only after the report (TR7) is committed.

Steps (all light): save `before` (`git worktree list --porcelain`, `git branch -a`,
`git -C $WT status --porcelain --ignored`, `git -C $WT log --format='%H %s' $BASE..HEAD`, and the patch
file list). Check that every commit above the base has a patch in `evidence/phase3/trial/patches/`.
Run `git -C $ROLE_WT worktree remove $WT`. If it stops because of untracked or ignored folders, list them. Use
`--force` only when each entry matches the generated allowlist: `node_modules`, `dist`, `.next`, `.vinext`,
`*.tsbuildinfo`, `.turbo`, `coverage`, `.ts59`, and `.ts71-beta`. Then run `git worktree prune`. Delete the
branch with `git branch -D ts7/trial-p3` after the patch check (`-d` refuses an unmerged branch). Do not
push. Save `after` and the repeat of the isolation snapshot.

Red evidence (`P3TrialCleanupTests`, all red at base):

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_before_shows_trial` | `before` lists the trial path and the branch. This makes the removal real (A4). | Save an empty `before`: fail. |
| `test_after_shows_no_trial` | `after.worktree_list` and `after.branch_list` hold neither `ts7-trial` nor `ts7/trial-p3`. `after.path_exists` is false. A remote branch with that name does not exist. | Leave the branch: fail. |
| `test_unmerged_commits_archived` | Each commit in `before.unmerged_commits` has a patch in `archived_patches`. Each patch file exists and is not empty. | Delete a patch: fail. |
| `test_force_is_justified` | If `force_used` is true, each listed entry matches the generated allowlist. | Force with a source file: fail. |
| `test_main_snapshot_equal_at_end` | The final isolation snapshot is equal to the first. | Edit the lockfile in `$MAIN`: fail. |
| `test_no_deploy_or_push_in_logs` | As in TR1. | As in TR1. |

The orchestrator also runs `git worktree list` and `git branch -a` in the closeout and records both outputs.

### 5b.9 TR5 split into Red and Green rounds

TR5 runs only after TR4 closes. If `regressions.json` has no `regression` row (the summary integer is 0,
recomputed), TR5 closes as a record. One test, `test_no_open_regressions`, proves the empty list. No
Red or Green round follows (A4: the proof is the recount, not the word "none").

If regressions exist, the strategy role writes an addendum (section 5c holds it) before any Red. The addendum
reads `regressions.json`. It groups the `regression` rows by `cause_class` and by owning workspace family. A
group has at most one cause class. It names, for each group: `fix_paths` (the paths the fix may touch), the
risk, the review roles, and the class name `P3TrialFixG<n>Tests`.

For each group `Gn`, one Red round and one Green round run in order.

| Step | Work | Gate |
| --- | --- | --- |
| Red `Gn` (light) | Write `P3TrialFixG<n>Tests`. The tests fail at base because `fixes.json` has no entry or an entry with `status: open`. | `RED_TEST_COMMAND` for the class: `FAILED`, no `errors=`. |
| Green `Gn` (heavy, in `$WT`) | Edit only `fix_paths`. Commit in `$WT` as `trial-fix: G<n>`. Export `git format-patch -1 --stdout` to `evidence/phase3/trial/patches/G<n>.patch`. Write the `fixes.json` entries. | The heavy gates below, then `GREEN_TEST_COMMAND`. |
| Review | Review A for each group. Security review when a fix touches `tsconfig` of an auth or db package, a `package.json`, or a lockfile. UX/API review only if 5b.2 says so. | The role result files. |

Red evidence for a group (`P3TrialFixG<n>Tests`):

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_entry_per_regression` | Each regression row of the group has a `fixes.json` entry with `status` `fixed` or `pm-decision`. None is `open`. | Leave one open: fail (A4). |
| `test_fix_scope` | The paths of the `diff --git` lines of `G<n>.patch` are inside the group `fix_paths`. | Add a stray path: fail. |
| `test_no_escapes` | `escape_added(patch)` finds nothing. | Add `@ts-ignore`: fail (A7). |
| `test_fix_results_recomputed` | Each `fixed` entry has a re-run row under state B. `classify` gives `unchanged-pass`, `pre-existing`, or `improved`, not `regression`. | Remove the re-run: fail (A5, A6). |
| `test_dual_green_recorded` | `dual_green` is `true`, `false`, or `not-checked`. A `true` value cites a log with `Version 5.9.3`. | Cite a B log: fail. |
| `test_pm_decision_complete` | A `pm-decision` entry names a file in this track with the options and the default taken. | Leave the file out: fail. |

Heavy gates for a group: `TR5-G<n>-B-<slug>` re-runs each affected row with the TR2 or TR3 method under state B.
`TR5-G<n>-A-<slug>` runs the dual-green check with `$WT/.ts59/node_modules/.bin/tsc --noEmit`, for plain `tsc --noEmit`
scripts only. Other scripts get `dual_green: not-checked` with a reason. `TR5-G<n>-patch` (light) runs
`git apply --check` of the patch against `$ROLE_WT` and prints `PATCH_APPLIES=1`.

Invariants for every group:

1. A fix edits types or configuration only. A fix that changes a runtime line becomes `pm-decision`. The
   default is: record the finding and defer the fix to Phase 5 (`AGENTS.md` section 5: act on the default).
2. A fix adds no `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `ignoreBuildErrors`, wider `skipLibCheck`,
   `"strict": false`, or monorepo-wide `types: ["*"]` (spec FR-6).
3. Three Green attempts for a group is the limit. After the third failure the group becomes `pm-decision`.
4. Fixes do not land on master in Phase 3. The patch files are the archive. A fix with `dual_green: true`
   may land early in Phase 5.
5. After the last group, a final B re-run covers each workspace that had a regression. The classifier gives
   no `regression` row, or each remaining row is `pm-decision`. The result is `regressions-after.json`.

### 5b.10 Aggregate-suite handling and known red tests

- **The new module is red until TR8.** Use the per-class commands of 5b.8 as gates. The whole-module
  command is a gate only at the phase closeout:
  `PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=<sha> P3_GREEN_COMMITS="<shas>" python3 -m unittest -v $M`.
- **Known stale Phase 2 failures (5).** `plan.md:168` records them. They are Measure Python tests. They are
  not type-check or test results of a workspace, so they never become a regression row. The causes are one
  drifted lock line (`pnpm-lock.yaml:939`), two tests that need `P2_GREEN_COMMITS`, and two tests that read
  `HR` logs that are not tracked. By that cause the names are most likely
  `P2T1PeerNoteTests.test_repo_values_are_cited`, `P2T2ScopeTests.test_green_commits_in_scope`,
  `P2T2ScopeTests.test_lock_diff_in_scope`, `P2T3ResolvedNoteTests.test_gate_results_complete`, and
  `P2T3ResolvedNoteTests.test_probe_logs_hold_status`. This mapping is an inference from the cause text
  (A5). The orchestrator runs the Phase 2 module once at `phase_base_sha` (light). It saves the observed
  names in its run log. That set is the known set. The observed set wins over the names here.
- **Known set check.** After each Green round the orchestrator reruns the Phase 2 module and the vinext
  Phase 3 module (`test_typescript7_native_migration_phase3_vinext`). The failure names must equal the
  known set. An extra name is a regression. A missing name is a note. Compare names, not counts (A7).
  The trial changes no vinext pin, so no new failure is expected.
- **No aggregate repository gate** (`pnpm turbo run lint`, `test`, `check-types`, `build`) runs in the trial.
  Phase 5 acceptance runs them. A `measure/tests` run is not part of a CI gate today.

### 5b.11 Adversarial attacks (narrow)

The role gate uses the TR2 gate command for one small workspace (`packages/types`) as `PROJECT_TESTS`.

1. Swap one diagnostic code in a TR2 row (same count). `test_rows_match_raw_logs` and the classifier cases fail.
2. Delete one diagnostic from a trial row and its log. The classifier gives `invalid-measurement`, not `improved`.
3. Lower `peak_rss_kib` in a row. The `.time` comparison fails.
4. Remove a workspace row, and add a fake workspace row. The live-scan test fails in both cases.
5. Relabel a 5.9.3 log as 7.0.x. `test_compiler_label_per_row` fails.
6. Set `ELAPSED_S=1800` in a log. The cap rule fails.
7. Overlap the epochs of two jobs. The no-overlap rule fails.
8. Put a beta row into a stable file. `verdict` raises and the label test fails.
9. Delete the `typescript-eslint` row, or one lockfile peer name, from the consumer table. The coverage tests fail.
10. Write `faster` where the recomputed claim is `similar`. `test_claims_recomputed` fails.
11. Touch `pnpm-lock.yaml` in a scratch Green commit on `ts7/phase3`. `P3TrialScopeTests` fails.
12. Pick `7.0.1-rc` or `7.0.2` by string order against `["7.0.2","7.0.10"]`. The helper case fails.
13. Edit `pnpm-lock.yaml` in `$MAIN` between the two snapshots. The isolation test fails.
14. Add `@ts-ignore` to a scratch patch. `test_no_escapes` fails.

### 5b.12 Anti-pattern coverage

| Anti-pattern | Defense in TR1 to TR8 |
| --- | --- |
| A3 | Counts are labeled: `TS_CHOSEN=`, `WORKSPACES=`, `ROWS=`, `MATRIX_ROWS=`, `PEER_CONSUMERS=`, `PROBE_HITS=`, `DIAGNOSTICS=`, `Maximum resident set size (kbytes):`, `EXIT=`, `ELAPSED_S=`, `Test Files  N passed (N)`. Diagnostics compare as triples, never as a bare count. |
| A4 | An empty list fails: registry versions, run list, rows, parity set, consumer rows, patches. A non-zero exit with no matched diagnostic is flagged. `P3_PHASE_BASE` and `P3_GREEN_COMMITS` unset fail. A test run with 0 tests fails. `before` must show the trial in TR8. An unsplit capped job fails. |
| A5 | Each JSON value is recomputed from a raw log or a `.time` file. Each report cell is recomputed from the evidence. The classifier output is recomputed. The inferred Phase 2 names are marked as inference. |
| A6 | `plan.md` says "recorded" and "listed", never "TypeScript 7 verified". The speed and memory claims come from the recomputation. The beta row is labeled and decides nothing. A fixed regression needs a gate log. |
| A7 | Failures compare by file and name. Diagnostics compare by file, line, and code. The log cap keeps every matching line. The version filter uses an anchored pattern. Escape detectors use anchored patterns. |
| A8 | The orchestrator sets `[~]` on the task before its Red round. |
| A9 | The module uses `track_dir_resolve`. |
| A14 | Every `rg` detector treats exit 2 as a failure. Exit 1 with no output means 0 hits. |
| A16 | The worktree exception is recorded (section 8, question 2). `$WT` lives outside the main checkout and dies in TR8. |

## 5c. TR5 addendum: fix the regression list (rounds by cause class)

Revision 2026-11-28, round 3 (Phase 3, task TR5). Section 5b.9 required this addendum before any TR5 Red.
It reads the frozen TR4 record `evidence/phase3/trial/regressions.json` and the TR2 and TR3 raw logs. It does
not change 5b.1 to 5b.8. It extends 5b.8 (TR5) and 5b.9 where the text says so. Evidence class: automated.

### 5c.1 Facts observed at strategy time (2026-11-28, read-only)

Red and Green recompute each fact. A recomputed value wins over this table (A5).

| Fact | Value | Source |
| --- | --- | --- |
| TR4 result | 40 `regression` rows: 25 type checks and 15 tests. Also 5 `pre-existing`, 17 `unchanged-pass`, and 28 `invalid-measurement`. | `regressions.json` |
| Cause classes | `types-default` 13 (types). `baseurl-removed` 6 (types). `js-api-consumer` 6 (types) and 12 (tests). `diagnostic-change` 3 (tests). | `regressions.json` |
| Mixed row | The `packages/architecture-enforcement` type row has class `js-api-consumer`. Its B log holds 256 Node-type diagnostics and 250 JS API diagnostics. | B log, bucket script |
| Follow-on codes | `TS7006` and `TS7031` follow unresolved names in the same file. They vanish when the names resolve. | B logs |
| Masked checks | `tsc` may skip the semantic pass when it reports option errors (`TS5102`, `TS5090`). The six `baseurl-removed` rows may hide more diagnostics. This is an inference (A5). | the TR2 rows |
| Compound scripts | `apps/accounts` and `packages/codecamp-knowledge` run `tsc && tsc -p <file>`. The second call never ran under 7.0.2. | `check-types` scripts |
| Narrow `types` precedent | 13 tracked tsconfig files already set `types`. Example: `services/worker` sets `["node", "vitest/globals"]`. | `git grep` |
| Hoisted types | `@types/node` and `vitest/globals.d.ts` exist in the root `node_modules` of `$WT`. Four G1 workspaces do not declare `@types/node`: `packages/advantage-play-kit-3d`, `packages/game-cartridges`, `packages/game-contracts`, and `packages/types`. | manifests |
| Test globals | `apps/sales-advantage` and `apps/science-advantage` use vitest `globals: true`. Their diagnostics need `vitest/globals` and no `node`. | vitest configs |
| Fixture configs | Five tsconfig files under `test-fixtures/architecture-enforcement/**` set `baseUrl` on purpose. They are test data for the alias analyzer. | `git grep` |
| Generated tsconfig | `packages/advantage-play-kit/src/scaffolding/__tests__/scaffold-runtime.integration.test.ts:37` writes `baseUrl: REPO_ROOT` into a generated tsconfig. The test fails with `TS5102` and `TS5090`. | TR3 log |
| Knock-on tests | `packages/mastery-runtime-compat` tests run `tsc -p packages/sales-knowledge/tsconfig.json` and a `tsc` build of their own package. `packages/codecamp-knowledge` and `packages/domain` tests spawn `tsc` too. | TR3 logs |
| Unknown cause | The `packages/ai` test `pnpm -F @reading-advantage/ai build` exits 1 with empty stderr. The type check of `packages/ai` passes. The cause needs a repro. | TR3 log |
| JS API consumers | Direct `import ts from "typescript"` sites exist in 9 of the 12 `js-api-consumer` workspaces. The other 3 reach the API through `@typescript-eslint/typescript-estree` or a workspace package. `oxc-parser@0.148.0` is in `pnpm-lock.yaml`. `oxlint` and `tsgolint` are not. | `rg` over the base tree, TR3 logs |
| Missing-row labels | `regressions.json` labels 27 passing test workspaces `invalid-measurement` with reason `missing-row`. Section 5b.8 says `unchanged-pass`. The TR4 notes give Q3 as the cause. | `regressions.json` |
| Trial state | `$WT` is on `b345d890f` with `tsc` 7.0.2. `$WT/.ts59` holds `typescript` 5.9.3. `.puppeteerrc.cjs` is staged in `$WT`. No `patches/` folder exists. | read of `$WT` |

### 5c.2 Groups and round order

The order follows the number of rows that can turn green, then the dependency. A group has one cause class.
Amended 2026-11-28 (Q3 reversed): no row splits across groups; the whole architecture-enforcement type row stays in G4.

| Group | Cause class | Rows | Can turn green | Reason for the order |
| --- | --- | --- | --- | --- |
| G1 | `types-default` | 13 type rows | 13 | The largest group. Configuration only (amended 2026-11-28, Q3 reversed). |
| G2 | `baseurl-removed` | 6 type rows | 6 | Configuration only. It unmasks hidden checks. G3 needs it. |
| G3 | `diagnostic-change` | 3 test rows | 3 | Two rows are knock-ons of G1 and G2. G3 runs after both. |
| G4 | `js-api-consumer` | 6 type rows and 12 test rows | 0 | No code fix exists. The PM decides (5c.9). |
| GF | all | the 40 rows and any late regression | n/a | The final re-run of 5b.9 invariant 5. |

| Round | Group | Step | Starts after |
| --- | --- | --- | --- |
| R1 | G1 | Red (light): helper cases and `P3TrialFixG1Tests` | the addendum commit and the `P3_TR5_BASE` capture (5c.3) |
| R2 | G1 | Green (heavy, in `$WT`) | R1 |
| R3 | G1 | Review A and security | R2 |
| R4 | G2 | Red (light): `P3TrialFixG2Tests` | R3 |
| R5 | G2 | Green (heavy, in `$WT`) | R4 |
| R6 | G2 | Review A | R5 |
| R7 | G3 | Red (light): `P3TrialFixG3Tests` | R6 |
| R8 | G3 | Green (heavy, in `$WT`) | R7 |
| R9 | G3 | Review A | R8 |
| R10 | G4 | Red (light): `P3TrialFixG4Tests` | R9 |
| R11 | G4 | Green (light): the decision file | R10 |
| R12 | G4 | Review A | R11 |
| R13 | GF | Red (light): `P3TrialFixFinalTests` | R12 |
| R14 | GF | Green (heavy, in `$WT`): `regressions-after.json` | R13 |
| R15 | GF | Review A, security on the patch stack, adversarial testing, phase acceptance | R14 |

Each Red round reads the real logs of the earlier Green round (5b.7). Red G3 starts after Green G2 because
G3 needs the G1 and G2 commits in `$WT`. The orchestrator sets the TR5 marker to `[~]` before R1 (Q5, A8).

### 5c.3 phase_base_sha and the TR5 base

`P3_PHASE_BASE` stays `7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e`. The orchestrator never recomputes it
(5b.3, step 4). The TR1 to TR4 tests depend on it. This addendum edits the same file, so the
`git log -1 --format=%H -- <this file>` output moves. Do not use that output as `P3_PHASE_BASE`.

The orchestrator captures a second value, `P3_TR5_BASE`, in this order:

1. The last commit of this strategy round exists on `ts7/phase3`. It is the commit that holds this section
   or a later commit of the same round that changes this file.
2. The orchestrator runs
   `git log -1 --format=%H -- measure/tracks/typescript7_native_migration_20260710/test-strategy.md`.
3. The output is `P3_TR5_BASE`. The orchestrator writes it in its run log and in the Mid Red prompt of R1.
   It never recomputes the value.

Three checks refute a wrong capture. The value is not `8cd7c2169` (the role base of this round) and not
`7f86c5203`. `git merge-base --is-ancestor 8cd7c2169 <value>` exits 0. `git show <value>:<this file>` holds the
heading `## 5c. TR5 addendum`. The tests fail when `P3_TR5_BASE` is unset or empty (A4).

### 5c.4 Evidence files, schema, and helpers

Every file is new and sits in `evidence/phase3/trial/`. The TR2, TR3, and TR4 records stay frozen. No key is a
hash. A git commit id is repository identity and is allowed. The `index` lines of a `git format-patch` file are
git's own patch format and are not an evidence field.

| File | Round | Content |
| --- | --- | --- |
| `fixes.json` | R2, R5, R8, R11, R14 | Groups, entries, late regressions, gates, summary. |
| `patches/G1.patch`, `G2.patch`, `G3.patch` | R2, R5, R8 | One `git format-patch -1 --stdout` file for each trial commit. |
| `pm-decisions/js-api-consumer.md` | R11 | The question, the options, the default, and one row for each G4 entry. |
| `regressions-after.json` | R14 | One classified row for each regression row, plus late regressions. |
| `raw-logs/TR5-*` | all Green rounds | The logs, `.time`, `.hcmd`, and `.exit` files, as in TR3. |
| `capture-tr5.py` (optional) | Green | The driver script. It sits beside the TR2 to TR4 scripts. |

**`fixes.json` keys.** `schema_version`, `phase_base_sha`, `tr5_base_sha`, `trial_base_sha`,
`trial_install_commit`, `trial_compiler`, `control_compiler`, `load_policy` (`max_load1` 6, `wait_cap_s` 60),
`groups`, `entries`, `late_regressions`, `gates`, `summary`, `notes`.

- A group has `id`, `cause_class`, `order`, `patch`, `trial_commit`, `trial_commit_epoch`, `trial_commit_paths`,
  `attempts`, and `status` (`done` or `pm-decision`).
- An entry has `workspace`, `kind`, `group`, `bucket`, `status` (`fixed`, `pm-decision`, or `open`),
  `root_cause` (one log line that holds a diagnostic code), `evidence_log`, `fix_paths`, `masked`, `unmasked`,
  `rerun_b`, `rerun_a`, `dual_green` (`true`, `false`, or `not-checked`), `dual_green_reason`, `residual`,
  `follow_up`, `decision_file`, and `depends_on`.
- `rerun_b` and `rerun_a` are rows of the TR2 or TR3 shape (5b.6). A row for a `&&` script also holds
  `segments`: the list of `{index, command, exit_status, diagnostic_count}`.
- `summary` holds the labeled integers `fixed`, `pm-decision`, `open`, and `late`. Red recomputes each one.

**Helpers.** The first TR5 Red round adds these pure helpers to the test module. Each has synthetic cases in
`P3TrialHelperTests`. The cases pass at base (green guards). Later groups reuse the helpers.

| Helper | Rule |
| --- | --- |
| `diag_bucket(code, message)` | Returns one bucket of the table below. It uses anchored patterns on the code and the message. It returns `other` for any line that no rule matches. |
| `config_scope_violations(before, after, group)` | Deep-diffs two parsed tsconfig objects. It returns each changed JSON path that the group does not allow (5c.6 to 5c.8). It always forbids a change to `include`, `exclude`, `files`, `references`, and `extends`. It forbids every `compilerOptions` key that the group does not name. |
| `check_segments(script)` | Splits a script on ` && ` when every part starts with `tsc`. It returns the `tsc` argument lists. It raises on any other form. |
| `patch_paths(patch)` | Returns the paths of the `diff --git` lines. |
| `apply_patch_to_base(patch, base_sha)` | Writes `git show <base_sha>:<path>` for each patch path into an empty temp folder. It runs `git apply` there. It returns `{path: [before, after]}`. It never reads `$WT`. |
| `js_api_members(source)` | Returns the members used through the default, namespace, or named import of `typescript`. It uses anchored patterns. |

**Bucket rules of `diag_bucket`.** The synthetic cases use real message text from the B logs.

| Bucket | Rule |
| --- | --- |
| `node` | `TS2591`. `TS2503` for the `NodeJS` namespace. `TS2339` on `ImportMeta` for `dirname` or `filename`. `TS2304` for `process`, `global`, `Buffer`, `__dirname`, `__filename`, `setImmediate`, `require`, `module`, or `exports`. |
| `vitest-globals` | `TS2593` and `TS2582`. `TS2304` for `describe`, `it`, `test`, `expect`, `vi`, or a hook name (`beforeEach`, `afterEach`, `beforeAll`, `afterAll`). |
| `js-api` | `TS2339` or `TS2694` whose message names `typescript/lib/version`. |
| `baseurl` | `TS5102` and `TS5090`. |
| `asset-module` | `TS2307` for an image or style file. These exist under 5.9.3 too and are not TR5 targets. |
| `follow-on` | `TS7006`, `TS7031`, `TS2345`, and `TS2488`. |
| `other` | Every other line. A line in `other` after a fix is an unexplained diagnostic. |

**Allowed key paths of `config_scope_violations`.**

| Group | Allowed change |
| --- | --- |
| G1 | Add `compilerOptions.types` with entries from `node` and `vitest/globals`. |
| G2 | Remove `compilerOptions.baseUrl`. Change `compilerOptions.paths` values only. Add `compilerOptions.types` only for an entry with `cross_group`. |
| G3 | The key that the root cause names (`fix_key` in the entry, cited in the repro log), in `packages/ai/tsconfig*.json`. For the test-file literal: the `baseUrl` and `paths` keys of the generated object. |

No group may add an escape key. The escape keys include `strict`, `noImplicitAny`, `strictNullChecks`,
`skipLibCheck`, `skipDefaultLibCheck`, `noCheck`, `ignoreDeprecations`, `checkJs`, and `noEmit`.

### 5c.5 Common contract and commands

Group tests live in `P3TrialFixG1Tests`, `P3TrialFixG2Tests`, and `P3TrialFixG3Tests`. Red may share code through
a private base class. Each public class sets `GROUP`, `CAUSE`, and the allowed key paths. The tests recompute
the group rows from `regressions.json` and the B logs. They never hard-code workspace names (A5).

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_entry_per_regression` | Each group row, and each bucket part of a mixed row, has an entry with status `fixed` or `pm-decision`. None is `open`. The labeled line `GROUP_ROWS=<n>` equals the recount. | Leave one `open`, or delete an entry: fail (A4). |
| `test_patch_applies_to_base` | `patches/G<n>.patch` is not empty. `apply_patch_to_base` applies it to the base content. The gate log holds `PATCH_APPLIES=1`. | Break a hunk, or use a path that is not at base: fail. |
| `test_fix_scope` | Each patch path is in the group `fix_paths`. No patch path is a `package.json`, a lockfile, `pnpm-workspace.yaml`, a `test-fixtures/**` file, a `measure/tracks/*/fixtures/**` file, a file under `apps/*/app/**`, `proxy.ts`, or `packages/api/**`. | Add a stray path: fail. |
| `test_semantic_scope` | After the patch, `config_scope_violations` returns nothing for each tsconfig. | Add `"noImplicitAny": false` or widen `exclude`: fail. |
| `test_no_escapes` | `escape_added(patch)` finds nothing. The semantic check also holds. | Add `@ts-ignore` to a test file hunk: fail (A7). |
| `test_rerun_on_patched_tree` | Each rerun log shows `TRIAL_HEAD=` equal to the group `trial_commit` and `TSC_VERSION=Version 7.0.2`. Its `start_epoch` is not less than `trial_commit_epoch`. | Rerun before the commit, or relabel a base log: fail (A5). |
| `test_fix_results_recomputed` | The test recomputes each `rerun_b` row from its log and `.time` file by label. `classify` gives `unchanged-pass`, `pre-existing`, or `improved`. A residual entry uses the monotone rule: every after triple or pair was in the before set. | Edit one count, or add a new triple: fail (A3, A5). |
| `test_dual_green_recorded` | `dual_green` is `true`, `false`, or `not-checked`. A `true` value cites a log with `TSC_VERSION=Version 5.9.3` from `$WT/.ts59`. `classify` of the `rerun_a` row against the control row gives `unchanged-pass` or `pre-existing`. | Cite a B log: fail. |
| `test_commit_hygiene` | The trial commit subject is `chore(trial): fix G<n> <cause> (track_id: typescript7_native_migration_20260710)`. `trial_commit_paths` equals the patch paths. `.puppeteerrc.cjs` is not in it. | Commit the staged `.puppeteerrc.cjs`: fail. |
| `test_gate_entries_valid` | As in TR1, with `load_policy`. A row with `load1_start` above 6 after the wait cap has `noisy: true`. A noisy row stays valid, because TR5 compares diagnostics and pairs, not time. | Lower the priority, or overlap two jobs: fail. |
| `test_no_deploy_or_push_in_logs` | As in TR1. | Add a deploy line: fail. |
| `test_install_command_form` | A TR5 log that holds `pnpm install` uses exactly the form of 5c.10 item 5. A fix gate holds none. | Add a plain `pnpm install`: fail. |
| `test_green_commits_after_tr5_base` | Each Green commit in `P3_GREEN_COMMITS` that touches a TR5 evidence path has `P3_TR5_BASE` as an ancestor. `P3_TR5_BASE` follows the checks of 5c.3. | Pass a base older than this section: fail. |

**RED_TEST_COMMAND and GREEN_TEST_COMMAND.** Use these definitions. `P3_GREEN_COMMITS` lists every Green commit
so far. Every Red command exits non-zero at the base of its round. It shows `FAILED (failures=N)` and no
`errors=` part. Red lists the green guards by name and parses `N` as a labeled integer (A3).

```
M=measure.tests.test_typescript7_native_migration_phase3_trial
T() { PYTHONDONTWRITEBYTECODE=1 P3_PHASE_BASE=7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e \
      P3_TR5_BASE=<tr5_base> P3_GREEN_COMMITS="<shas>" python3 -m unittest -v "$@"; }
L14="$M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialWorktreeTests $M.P3TrialTypecheckTests \
     $M.P3TrialTestRunParserTests $M.P3TrialTestRunTests $M.P3TrialRegressionTests"
RED G<n>:   T $M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialFixG<n>Tests
GREEN G<n>: T $L14 $M.P3TrialFixG1Tests ... $M.P3TrialFixG<n>Tests    # then the heavy gates of the group
RED GF:     T $M.P3TrialHelperTests $M.P3TrialScopeTests $M.P3TrialFixFinalTests
GREEN GF:   T $L14 $M.P3TrialFixG1Tests $M.P3TrialFixG2Tests $M.P3TrialFixG3Tests \
              $M.P3TrialFixG4Tests $M.P3TrialFixFinalTests                     # then the heavy gates of GF
```

### 5c.6 G1: `types-default` (round R1 to R3)

**Fix shape.** Add an explicit narrow `compilerOptions.types` list to the tsconfig files that the `check-types`
script names. The default file is `tsconfig.json`. Add each `-p` argument file. Entries come from this closed set:
`node` and `vitest/globals`. Narrow means each entry has evidence. No `types: ["*"]` and no empty list (spec FR-6).

**`fix_paths`.** `<workspace>/tsconfig.json` for `apps/sales-advantage`, `apps/science-advantage`,
`packages/advantage-play-kit-3d`, `packages/architecture-enforcement`, `packages/auth`, `packages/auth-client`,
`packages/codecamp-knowledge`, `packages/db`, `packages/game-cartridges`, `packages/game-contracts`,
`packages/integrations/github`, `packages/mastery-runtime-compat`, `packages/types`, and `packages/webhooks`.
Add `packages/codecamp-knowledge/tsconfig.test.json` when the second `tsc` call needs it. Red recomputes this
list from the rows. The `tsconfig.build.json` files extend `tsconfig.json` in the same workspace and need no edit.

Amended 2026-11-28 by orchestrator decision (Q3 reversed): the whole `packages/architecture-enforcement` type row moves to G4 as one `js-api-consumer` decision row; G1 has no entry and no fix for it.

Amended 2026-11-28: `packages/db/tsconfig.build.json` has no `extends` and is in G1.

**Expected entries (inference from the B logs; the log wins).** `vitest/globals` alone for `apps/sales-advantage`
and `apps/science-advantage`. `node` for the other 12 workspaces. `packages/codecamp-knowledge` may need
`vitest/globals` in `tsconfig.test.json` after the second call runs.

Red evidence (`P3TrialFixG1Tests`, red at base: no `fixes.json`). The common tests of 5c.5 apply. Extra tests:

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_types_entries_are_evidenced` | Each added `types` entry is `node` or `vitest/globals`. It cites a pre-fix B log line. `diag_bucket` maps that line to the entry. | Add `node` to `apps/sales-advantage`, or add `*`: fail. |
| `test_residual_buckets_clean` | The after-fix diagnostics of each G1 workspace hold no `node` or `vitest-globals` bucket line. | Leave one `TS2591` line: fail (amended 2026-11-28, Q3 reversed). |
| `test_second_segment_ran` | For `packages/codecamp-knowledge`, `rerun_b.segments` has two entries and both have an exit status in the log (`SEGMENT=`, `SEG_EXIT=`). | Drop the second segment: fail (A4). |
| `test_undeclared_types_flagged` | The four workspaces without `@types/node` at base carry `follow_up` text. The test recomputes the set from the base manifests. No `package.json` or lockfile is in the patch. | Edit a manifest: fail. Omit the flag: fail. |
| `test_dependents_same_workspace` | Each tsconfig that extends a patched file lives in the same workspace. The test recomputes this with `git grep` at base. | Add a cross-workspace extends case to the synthetic data: fail. |

### 5c.7 G2: `baseurl-removed` (round R4 to R6)

**Fix shape.** Remove `compilerOptions.baseUrl`. Keep each `paths` key. A `paths` value that was relative to
`baseUrl` gets a leading `./` (`apps/marketing`: `app/*` becomes `./app/*`). Other values stay. Do not touch the
five fixture tsconfig files. Their `baseUrl` is test data.

**`fix_paths`.** `apps/accounts/tsconfig.json`, `apps/activity-vinext-fixture/tsconfig.json`,
`apps/marketing/tsconfig.json`, `apps/workbooks/tsconfig.json`, `packages/sales-knowledge/tsconfig.json`, and
`services/worker/tsconfig.json`. Red recomputes this list from the rows.

**Masking rule.** Each G2 entry has `masked: true`. After the edit, the semantic pass may show new diagnostics.
Green classifies each with `diag_bucket`. A new `node` or `vitest-globals` line uses the G1 shape in the same
patch, with `cross_group: "types-default"` in the entry and the G1 evidence rule. Any other new triple becomes a
`late_regressions` entry with `status` `fixed` or `pm-decision`. A late regression is never dropped.

Red evidence (`P3TrialFixG2Tests`, red at base). The common tests of 5c.5 apply. Extra tests:

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_baseurl_gone_paths_relative` | After the patch, no G2 tsconfig has `baseUrl`. The `paths` key set is unchanged. Each `paths` value starts with `./`, `../`, or `/`. | Keep `baseUrl`, rename a key, or leave `app/*`: fail. |
| `test_fixture_configs_untouched` | No patch path is under `test-fixtures/architecture-enforcement/` or `measure/tracks/*/fixtures/`. Those files still hold `baseUrl` at base. | A repo-wide edit that touches one fixture: fail (A7). |
| `test_unmasked_rows_classified` | Each entry lists `unmasked` triples with a bucket. Each non-empty `unmasked` entry is `cross_group` or has a `late_regressions` entry. The total matches the after logs. | Hide a new triple: fail (A4). |
| `test_second_segment_ran` | `apps/accounts` has two segment results in `rerun_b` and `rerun_a`. | Drop the second segment: fail. |
| `test_vinext_builds_before_and_after` | `apps/marketing` and `apps/activity-vinext-fixture` have `BUILD_BEFORE=` and `BUILD_AFTER=0`. The marketing log holds the verify result (HTTP 200 and 401). The fixture probe log holds `HTTP_STATUS=200`. A build that fails before the edit is a named finding, not a fix claim. | Report `BUILD_AFTER=1`, or drop `BUILD_BEFORE`: fail (A6). |
| `test_no_new_test_failures` | For each G2 workspace with a test script, every after-fix failing `[file, name]` pair was in the TR3 row. A new pair fails unless a flake rerun passes. | Add one new failing pair: fail (A7). |

### 5c.8 G3: `diagnostic-change` (round R7 to R9)

**Fix shape.** Per-row root cause first. Two rows are knock-ons. Green reruns the tests on the tree that holds the
G1 and G2 commits.

| Row | Expected root cause (inference; the log wins) | Fix shape |
| --- | --- | --- |
| `packages/advantage-play-kit` | The test writes `baseUrl` and non-relative `paths` into a generated tsconfig (`TS5102`, `TS5090`). | G2 shape, in the test file literal only. |
| `packages/mastery-runtime-compat` | The tests build `packages/sales-knowledge` (G2) and their own package (G1). | None. The rerun must show the tests green after G1 and G2. |
| `packages/ai` | Unknown. `tsc` exits 1 on the build and prints to stdout. | Repro first. Then a config fix in `packages/ai/tsconfig*.json`, or `pm-decision`. |

**`fix_paths`.** `packages/advantage-play-kit/src/scaffolding/__tests__/scaffold-runtime.integration.test.ts`
(the generated-tsconfig literal only) and `packages/ai/tsconfig*.json`. A change to any non-test file under
`packages/ai/src/**` is not a TR5 fix. It becomes `pm-decision` with the default "defer to Phase 5". The reason is
5b.9 invariant 1, because TR5 has no gate that proves a source edit is type-only.

Red evidence (`P3TrialFixG3Tests`, red at base). The common tests of 5c.5 apply. Extra tests:

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_root_cause_cited` | Each entry has a `root_cause` line with a diagnostic code. The line exists in the cited log. The `packages/ai` entry cites `raw-logs/TR5-G3-ai-repro.log`. | Cite a line that is not in the log: fail (A5). |
| `test_knock_on_rerun_order` | The rerun rows of the three entries start after the G1 and G2 `trial_commit_epoch` values. `depends_on` names the groups. | Rerun before G2: fail (A5). |
| `test_rerun_pairs_monotone` | The rerun failing pairs are a subset of the TR3 failing pairs. `classify` gives `unchanged-pass` or `pre-existing` for each `fixed` entry. | Add a new failing pair: fail (A7). |
| `test_test_file_edit_is_config_only` | In the test-file hunks, no added line holds `.skip(`, `.todo(`, `.only(`, `xit(`, or `xdescribe(`. No removed line starts with `expect(`. | Add `it.skip`: fail (A4). |
| `test_ai_edit_is_config_or_decision` | No patch path is under `packages/ai/src/`. A source change appears only as a `pm-decision` entry with options and the default. | Edit a source file: fail. |

### 5c.9 G4: `js-api-consumer` (round R10 to R12)

TypeScript 7.0.2 exports no JavaScript compiler API from `typescript`. The `exports` map holds `.` (version only)
and `./unstable/*` (5b.1). A code fix needs a replacement parser or a second TypeScript install. Daniel rejects
the second install (spec, owner point 2). Therefore G4 records a decision and changes no code.

**Question for the PM (default taken now; the PM can reverse it).** How do the 18 `js-api-consumer` rows reach a
green state under TypeScript 7? The options:

- **A (default).** Route all 18 rows to the one-compiler plan (TR7) and to the Phase 5 rollout decision. TR5
  makes no code change. The rows stay red under 7.0.2 until Phase 5. TR5 adds no second TypeScript install.
- **B.** Keep a private `typescript@5.9.3` alias for these tools. This is a second compiler. It contradicts
  Daniel's point 2. TR5 does not choose it.
- **C.** Replace each consumer with an AST-only parser in Phase 5. `oxc-parser@0.148.0` is in the lockfile. It
  gives no type information, so it fits a consumer that uses no type checker call.
- **D.** Use the `typescript/unstable/*` API of 7.0.x for a consumer that needs type information. TR7 probes
  it. Nothing is verified now.

**Default decision text (JA-1).** "TypeScript 7.0.2 exports no JavaScript compiler API. TR5 makes no code change
for the `js-api-consumer` rows. The one-compiler plan lists each consumer, its TypeScript 7 state, and a candidate
replacement. Phase 5 migrates the consumers after Daniel decides on the Phase 3 report. TR5 adds no second
TypeScript install. The PM can reverse this default."

**Consumers.** Direct import sites at base: `apps/accounts` (1 test), `apps/marketing` (2 helpers),
`apps/storytime` (7 tests), `apps/www-reading-advantage` (1 test and `scripts/i18n-update.ts`),
`packages/activity-react` (1 test), `packages/activity-tutorial` (`src/checker.ts`, product code),
`packages/architecture-enforcement` (`src/analyzer.ts`, `src/inventory.ts`, `src/counterexample-fixtures.ts`, and
tests), `packages/config` (1 test), and `packages/domain` (`src/primary-books/print/sync.ts`, product code).
Indirect rows: `apps/science-advantage` (the ESLint API loads `@typescript-eslint/typescript-estree`),
`packages/backend` and `packages/codecamp-knowledge` (through `packages/architecture-enforcement` and
`packages/activity-tutorial`). Red and Green recompute this list (A5). The list here is an inference.

Red evidence (`P3TrialFixG4Tests`, red at base: no decision file and no entries):

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_rows_equal_class` | The entries with group `G4` equal the `js-api-consumer` regression rows, recomputed from `regressions.json`. The labeled line `JS_API_ROWS=<n>` equals the count. No entry is `fixed`. | Mark a row `fixed`, or drop a row: fail (A4, A6). |
| `test_decision_file_complete` | `pm-decisions/js-api-consumer.md` has the sections Question, Options (3 or more, with ids), Default, and a fenced block `pm-decision-rows`. Each entry names this file. | Delete the Options section: fail. |
| `test_consumers_recomputed` | The recorded `direct_imports` equal `git grep` of the `typescript` import at base for the workspace. A row without a direct import has `indirect_via`. That value is a stack-frame line that exists in the raw test log, or a package name that the row workspace declares. | Delete a consumer, or cite an absent log line: fail (A5). |
| `test_api_members_recomputed` | The recorded `api_members` equal `js_api_members(source)` at base. A candidate that is an AST-only parser is allowed only when no member is a type-checker call (`createProgram`, `getTypeChecker`, `getTypeAtLocation`, `getSymbolAtLocation`, `getResolvedSignature`). | Name an AST-only parser for a `createProgram` consumer: fail. |
| `test_candidates_in_closed_set` | Each candidate is `oxc-parser`, `@babel/parser`, `acorn`, `typescript/unstable`, `oxlint`, or `none-yet`. `in_lockfile` equals the `rg -c` result on `pnpm-lock.yaml`. Exit 2 of `rg` fails the test (A14). | Name `oxlint` with `in_lockfile: true`: fail. |
| `test_default_is_not_second_compiler` | The `Default:` line names option A. No text of the file offers or defaults to a second TypeScript install or to tsrs. | Default to option B, or add a tsrs option: fail. |

Green G4 is light. It writes the decision file and the entries. It starts no `$WT` job. It appends one
`measure/tech-debt.md` row for the 18 red rows if the Phase 2 append rule allows it.

### 5c.10 Heavy gates and trial discipline

Use the `HR` function and the variables of 5b.4. Every gate follows 5b.4 items 3 to 13, with the PM deviation of
2026-11-28 16:32: `MAX_LOAD1` is 6 and the wait cap is 60 s. TR5 compares diagnostics and failing pairs. A noisy
row stays valid.

1. **Compilers.** `$WT` stays in install state B (7.0.2). The A side uses `$WT/.ts59/node_modules/.bin/tsc`.
   TR5 never flips the pnpm install state.
2. **Order inside a Green round.** `TR5-state`, then the edit, then `TR5-G<n>-commit`, then the B reruns, then
   the A reruns, then the group extras, then `TR5-G<n>-patch`, then the light `GREEN_TEST_COMMAND`.
3. **Attempts.** A retry amends the same trial commit. Logs end in `-attempt<k>`. Three attempts is the limit
   (5b.9 invariant 3). After the third failure the group entries become `pm-decision`.
4. **No product edit outside `$WT`.** Green commits on `ts7/phase3` touch only the paths of 5b.7 and the scope
   rule. The patches, the decision file, and `fixes.json` sit under `evidence/phase3/`.
5. **Installs.** TR5 needs none. If `TR5-state` shows a wrong compiler, the only repair is
   `PUPPETEER_SKIP_DOWNLOAD=1 timeout 900 pnpm install --config.manage-package-manager-versions=false --no-frozen-lockfile --fetch-timeout 60000 --network-concurrency 4`
   inside one `HR` call. Log it. Record the reason in `notes`.
6. **Commit form.** `git -C $WT commit -m "chore(trial): fix G<n> <cause> (track_id: typescript7_native_migration_20260710)" -- <fix_paths>`.
   Use explicit paths, so the staged `.puppeteerrc.cjs` stays out. Never use `--no-verify`. The repository hook
   validates conventional-commit types, and `trial-fix` is not one. The TR1 install commit used `chore(trial):`.
   This form replaces the `trial-fix: G<n>` text of 5b.9.

| Id | Command | Pass condition |
| --- | --- | --- |
| `TR5-state` (`HR`) | `cd $WT && set -o pipefail; echo TSC_VERSION=$(pnpm exec tsc --version); echo TSC59_VERSION=$($WT/.ts59/node_modules/.bin/tsc --version); git rev-parse HEAD; git status --porcelain` | Exit 0. `TSC_VERSION=Version 7.0.2`. `TSC59_VERSION=Version 5.9.3`. `git status` shows no unexpected path. |
| `TR5-G<n>-commit` (light) | The commit of item 6, then `git -C $WT show --name-only --format= HEAD` | `TRIAL_COMMIT=<sha>`, `TRIAL_COMMIT_PATHS=<paths>`, and the epoch. |
| `TR5-G<n>-B-<k>` (`HR`, one job for each batch) | For each workspace: `pnpm --filter <pkg> run check-types` (the TR2 method), then each segment of `check_segments(script)` as `pnpm --filter <pkg> exec tsc <args>`. Batches follow 5b.4 item 9. | Per workspace: `WS=`, `TSC_VERSION=Version 7.0.2`, `TRIAL_HEAD=`, `SCRIPT_EXIT=`, and for each segment `SEGMENT=`, `SEG_EXIT=`, `DIAGNOSTICS=`. The footer holds `TSCONFIG_CHANGED_PATHS=` equal to `trial_commit_paths`. |
| `TR5-G<n>-A-<k>` (`HR`) | For each plain or `&&` `tsc` script: `cd $WT/<ws> && $WT/.ts59/node_modules/.bin/tsc <args>` under `/usr/bin/time -v`. Other scripts give `dual_green: not-checked` with a reason. | `TSC_VERSION=Version 5.9.3` and the same labels. |
| `TR5-G2-pre-build-<slug>`, `TR5-G2-build-<slug>`, `TR5-G2-probe-fixture` (`HR`) | The commands of `H1-build-marketing`, `H1-build-fixture`, and `H1-probe-fixture` in section 4.6, in `$WT`. The `pre` gates run before the edit. | `BUILD_BEFORE=`, `BUILD_AFTER=0`, the verify result, and `HTTP_STATUS=200`. |
| `TR5-G<n>-T-<slug>` (`HR`, G2, G3, GF) | The command of `test_command(script)` (TR3) for each test workspace of the group, with `CI=1` and `timeout 1500`. | The TR3 labels. A test failure never fails the job. |
| `TR5-G3-ai-repro` (`HR`) | `cd $WT/packages/ai && $WT/node_modules/.bin/tsc -p tsconfig.json --outDir <tmp>/ai-b` with stdout and stderr both in the log | `TSC_EXIT=` and every diagnostic line. The output goes to a temp folder, so `packages/ai/dist` stays untouched. |
| `TR5-G<n>-patch` (light) | `git -C $WT format-patch -1 <sha> --stdout` to `patches/G<n>.patch`, then `apply_patch_to_base` | `PATCH_APPLIES=1`. |
| `TR5-final-B-*` and `TR5-final-T-*` (`HR`) | The B reruns of every workspace and kind that had a regression row, with the full test command for the tests | GF contract (5c.11). |
| `TR5-final-stack`, `TR5-final-snapshot`, `TR5-final-worktree` (light) | Apply G1, G2, G3 in order to the base content. Repeat the isolation snapshot. Read `git -C $WT status --porcelain`. | `PATCH_STACK_APPLIES=1`, `MAIN_SNAPSHOT_EQUAL=1`, `ROLE_SNAPSHOT_EQUAL=1`, `WT_DIRTY_UNEXPECTED=0`. |

### 5c.11 GF: the final re-run (round R13 to R15)

The final round implements 5b.9 invariant 5. It re-runs every workspace and kind that had a regression row, plus
the late regressions, on the tree that holds all patches. Test workspaces run the full command, so a new failure
elsewhere in the workspace shows up. The record is `regressions-after.json`. Green does not edit
`regressions.json`.

A workspace whose script holds `pnpm build` (`packages/activity-react` among the G4 rows) runs the full script
only. `check_segments` raises on that form. Its entry has `dual_green: not-checked` with the reason. The TR2
order rule keeps such workspaces last in each batch.

Red evidence (`P3TrialFixFinalTests`, red at base):

| Test | What it proves | Falsification |
| --- | --- | --- |
| `test_after_rows_cover_regressions` | The rows equal the 40 `regression` rows of `regressions.json` (recomputed) plus `late_regressions`. The labeled line `AFTER_ROWS=<n>` equals the count. | Drop a row: fail (A4). |
| `test_after_classes_recomputed` | `classify` returns the stored class for each row with a control row. A passing test row with no control row is `unchanged-pass` by 5b.8. The test lists those names. It does not use the `missing-row` label of TR4. | Change a class: fail (A5). |
| `test_no_open_regression` | `OPEN_REGRESSIONS=0`. Each remaining `regression` row has an entry with status `pm-decision`. Its `residual` equals the after diagnostics or pairs, bucket by bucket. | Hide a residual triple, or mark a row `fixed` while its log shows a triple: fail (A6). |
| `test_summary_recomputed` | The summary integers equal the recount. `verdict_after` equals `verdict(rows)`. | Edit a count: fail. |
| `test_reading_advantage_stays_invalid` | `apps/reading-advantage` stays `invalid-measurement`. No row claims it fixed. | Mark it `unchanged-pass`: fail (A6). |
| `test_patch_stack_applies` | G1, G2, and G3 apply in order to the base content (`PATCH_STACK_APPLIES=1`). Each patch also applies alone. | Reorder two patches that touch one file: fail. |
| `test_state_restored` | The final log shows `TSC_VERSION=Version 7.0.2`, `pnpm why typescript` with one version, and equal snapshots. | Skip the check: fail. |
| `test_known_red_set_unchanged` | The names that the Phase 2 module and the vinext module fail equal the known set of 5b.10. | Add a failing name: fail (A7). |

`regressions-after.json` rows keep the keys of `regressions.json` and add `before_class`, `fix_group`,
`fix_status`, and `decision_file`. The summary adds `open_regressions`, `pm_decision_regressions`, `late`, and
`verdict_after`. After TR5 the expected verdict is `regressions-found`: the 18 `js-api-consumer` rows stay red by
a recorded decision. TR5 closes on `OPEN_REGRESSIONS=0`, not on a green verdict.

### 5c.12 Risk, reviews, and architecture guardrails

| Group | Risk | Security | UX/API | Adversarial | Browser |
| --- | --- | --- | --- | --- | --- |
| G1 | medium | yes: it edits the tsconfig of `packages/auth`, `packages/auth-client`, and `packages/db` (5b.9) | skip: no `apps/*/app/**`, `proxy.ts`, or `packages/api` type changes | at GF | skip |
| G2 | medium | skip: no auth or db package, no manifest, no lockfile | skip: the guard test denies those paths | at GF | skip: the build and runtime verify gates prove the path change |
| G3 | high | skip unless a patch path leaves the `fix_paths` | skip | at GF | skip |
| G4 | low | skip: documents only | skip | at GF | skip |
| GF | medium | yes: review of the whole patch stack | skip | **yes** | skip |
| TR5 | **high** | | | | |

The orchestrator records each skip and its reason (A4). A patch that touches a UX/API path or a rendered page
changes the row to "yes" and needs a PM decision first.

Architecture guardrails and changed-contract risks:

- A `types` edit changes which global names a workspace sees. It changes no runtime line and no exported type.
  The `dist/` output stays as built in state A. TR5 does not test emit, so the `emit-change` class stays unused.
- A `types` list narrows what 5.9.3 included by default. The A-side dual-green gate shows any loss under 5.9.3.
- A `baseUrl` removal changes how bare imports resolve. The after logs and the build gates show any new `TS2307`.
- Provider adapters, storage, auth, and tenant scoping are not touched. No `package.json`, lockfile, or
  `pnpm-workspace.yaml` changes. No exported contract changes.
- Fixes ship as patch files only (section 8, question 15). TR8 needs a patch for each commit above the trial base:
  the three TR5 commits and the install commit `b345d890f`.

### 5c.13 Aggregate-suite handling, artifact tests, and live proof

- The new classes stay red until their Green round. The whole-module command is a gate only at the phase
  closeout (5b.10). Every other gate uses the per-class commands of 5c.5.
- The TR1 to TR4 classes keep the state they had when TR4 closed. They read frozen records. A Green commit that
  edits one of those records fails them.
- After each Green round the orchestrator reruns the Phase 2 module and the vinext Phase 3 module. The failure
  names must equal the known set (5b.10). Compare names, not counts (A7).
- **Artifact tests.** Every Python test in this section reads evidence files, patches, and logs. A test that
  applies a patch to the base content in a temp folder is an artifact test too. It proves the record, not the
  behavior.
- **Live proof.** The heavy gates are the behavior proof: `tsc` reruns on 7.0.2 and on 5.9.3, the vinext builds
  with the runtime verify, the workspace test reruns, and the final state check. A claim that a fix works needs a
  gate log (A6).
- No mock is used. The helpers use synthetic strings taken from real log lines.

### 5c.14 Adversarial attacks for TR5 (run once, after GF)

The role gate uses the G1 light command as `PROJECT_TESTS`.

1. Add `"noImplicitAny": false` to a G1 tsconfig in a scratch patch. `test_semantic_scope` fails. `escape_added`
   alone would not catch it, which is why the semantic check exists.
2. Add `"**/*.test.ts"` to an `exclude` list. `test_semantic_scope` fails (greening by exclusion).
3. Set `types` to `["*"]` or to `[]`. `test_semantic_scope` fails.
4. Add `node` to `apps/sales-advantage` without a diagnostic. `test_types_entries_are_evidenced` fails.
5. Keep `baseUrl` in one G2 file. `test_baseurl_gone_paths_relative` fails.
6. Edit one `test-fixtures/architecture-enforcement/**/tsconfig.json`. `test_fixture_configs_untouched` fails.
7. Edit a `package.json` or `pnpm-lock.yaml` in a scratch patch. `test_fix_scope` fails.
8. Replace a `rerun_b` log with its pre-fix log. `test_rerun_on_patched_tree` and `test_fix_results_recomputed`
   fail.
9. Mark a `js-api-consumer` row `fixed`. `test_rows_equal_class` fails.
10. Default the decision to option B. `test_default_is_not_second_compiler` fails.
11. Add `it.skip` to the G3 test-file patch. `test_test_file_edit_is_config_only` fails.
12. Drop the second `tsc` segment of `packages/codecamp-knowledge`. `test_second_segment_ran` fails.
13. Hide a late regression. `test_after_rows_cover_regressions` and `test_no_open_regression` fail.
14. Commit the staged `.puppeteerrc.cjs` with a trial fix. `test_commit_hygiene` fails.

### 5c.15 Anti-pattern coverage for TR5

| Anti-pattern | Defense in TR5 |
| --- | --- |
| A3 | Counts are labeled: `GROUP_ROWS=`, `JS_API_ROWS=`, `AFTER_ROWS=`, `OPEN_REGRESSIONS=`, `PATCH_APPLIES=`, `PATCH_STACK_APPLIES=`, `DIAGNOSTICS=`, `SEG_EXIT=`, `BUILD_AFTER=`. Diagnostics compare as `[file, line, code]` triples. |
| A4 | An empty list fails: group rows, patches, entries, segments, consumers. A group with no `fixes.json` fails at base. `P3_TR5_BASE` unset fails. A masked segment cannot be skipped. |
| A5 | The group rows, the buckets, the consumers, and the API members are recomputed from the base tree and the logs. Each rerun log must show the trial commit it ran on. Inferences in 5c.1 and 5c.9 are marked as inference. |
| A6 | `plan.md` says "recorded" and "listed". A `fixed` claim needs a gate log. A `js-api-consumer` row is never `fixed`. TR5 closes on `OPEN_REGRESSIONS=0` and says the 18 rows stay red by decision. |
| A7 | Failures compare by file and name. Diagnostics compare by file, line, and code. Bucket patterns are anchored. A repo-wide `baseUrl` edit fails on the fixtures. Test-weakening patterns are anchored. |
| A8 | The orchestrator sets `[~]` on the TR5 task before R1. |
| A9 | The tests use `track_dir_resolve`. |
| A14 | Every `rg` detector treats exit 2 as a failure. This includes the lockfile check of the candidates. |
| A16 | The worktree exception of section 8, question 2, covers `$WT`. TR5 adds no worktree. |

### 5c.16 Handoffs

- **TR7.** `pm-decisions/js-api-consumer.md` holds the repository consumers of the TypeScript API. The TR7 consumer
  table covers only the tool matrix of `surface-inventory.json`. The TR7 strategy round adds a second block for
  the repository consumers, with the rows of this file.
- **TR8.** The install commit `b345d890f` needs a patch next to `G1.patch`, `G2.patch`, and `G3.patch`.
- **Phase 5.** The four workspaces without `@types/node` need a declared dependency and a lockfile refresh.
  TR5 records the follow-up. It does not edit a manifest.

## 6. Phase 4 outline: Cloudflare preparation

The full section comes before Phase 4 starts. Phase 4 changes no code. Its deliverable is
`cloudflare-node-inventory.md` and a checker.

**What makes the inventory complete.** A hand-made list is not enough. The inventory uses two
independent passes, and a script compares them:

1. **Manifest pass.** A script reads every `package.json` in the repository (apps, packages, and
   `services/`). It lists each `dependencies` and `optionalDependencies` entry. It classifies a
   dependency as Node-only when one of these holds: the installed package declares `gypfile`, a
   `binary` field, or `os`/`cpu` fields; the name starts with `@node-rs/`; the package has
   platform-binary optional dependencies (for example `sharp`); or the name is in the A-49 study
   list. Every other dependency is `workers-ok` or `unreviewed`. The count of `unreviewed` must be
   0.
2. **Source pass.** A second script uses `rg -n` and `build-graph` to find imports of Node
   built-ins that Workers do not support (`fs`, `net`, `tls`, `child_process`, `dns`, `http2`,
   `cluster`) and imports of each Node-only package. Use no `rg -nE` (A14).

**Checks (Python, standard library).**

- Every manifest-pass Node-only pair `(workspace, dependency)` has a row. A deleted row fails.
- Every source-pass import of a Node-only package maps to a row. An import with no row fails.
- Each row has `path:line` for the `package.json` line. That line contains the dependency name.
  Each row has at least one import site or the exact text `no import site found`.
- The row count equals the number of distinct pairs (labeled integer, at least 1; A3, A4).
- A fake dependency added to a scratch manifest raises the manifest-pass count and fails the
  comparison.

**Adapter plan checks.** For `packages/db`, storage, auth, and integrations, a script counts
direct app imports (`rg -c` over `apps/` for the package specifiers). The plan and the answer
cite those numbers. Review A re-runs the script. A number in the text that differs from the
script output fails (A5). The answer to Daniel's question 3 names the separate Cloudflare track
as owner of the move. It does not say "ready" for any area without a count (A6).

**No code moved.** Each Green commit of the phase touches only files under this track folder and
`measure/tests/`. The check lists the paths of the named commits and not a range (concurrent
Storytime commits).

**Roles (planned).** Review A: yes. Review B: skip (documents only). Review C: skip. Adversarial:
yes, against the completeness checker (delete a row, change a line number, add a fake
dependency). UX browser: skip. Risk: low. The main risk is a wrong claim, not a code defect.

## 7. Phase 5 note: gated rollout

> **Superseded 2026-12-02.** The PM decision of 2026-11-30 06:05 replaced the old Phase 5 (rollout to one
> compiler, gated by Daniel). The name Phase 5 now means "Tooling exceptions". Section 7a holds its strategy.
> The old text below is history. Do not apply it. The old rollout work now sits in plan Phases 6 to 9.

Every Phase 5 task is `[b]` with `deferred:daniel`. No strategy section is written now. The
strategy role writes it after Daniel decides on the Phase 3 report. That section must cover at
least: `pnpm install --frozen-lockfile`, one `typescript` major in `pnpm why typescript`, no new
`@ts-ignore`, `@ts-nocheck`, or `ignoreBuildErrors`, a pinned Oxlint rule set, three observed CI
runs, and one rollback command. Risk will be high or critical for the CI and lint tasks.

## 7a. Phase 5 (revised 2026-11-30): Tooling exceptions

Scope: the two tasks under `## Phase 5: Tooling exceptions (future, 1 to 2 working days)` in `plan.md`. Task 1
decides pin or no pin for seven named tools. Task 2 proves those decisions on a candidate tree.

Phase 5 changes no product file, manifest, lockfile, `tsconfig`, CI file, or `turbo.json` on master or on `$ROLE_WT`.
Pins live on the candidate tree and ship as patch files. Phase 6 and Phase 7 apply them. Phase 9 switches the default.
Evidence class: automated. The plan has no manual verification task in Phase 5.

Words used here. A **named tool** is one row of the spec table. A **pin** is a tool-local `typescript@5.9.3`. The
**control** is install state A (TypeScript 5.9.3 everywhere). The **candidate** is install state B (TypeScript 7.0.x at
the root, plus the decided pins). The seven tool ids are `typescript-eslint`, `architecture-enforcement-analyzer`,
`domain-print-sync`, `marketing-phase-7-i18n-checker`, `activity-tutorial-checker`, `ts-node`, and `tsup-dts`.

### 7a.1 Facts observed at strategy time (2026-12-02, read-only)

These facts are inputs. Green re-verifies each one and records the result. No test pins a count. Each test recomputes
the value from source (A5).

| Fact | Value | Source |
| --- | --- | --- |
| Root pin | `pnpm-workspace.yaml:123` holds `typescript: 5.9.3` under `overrides`. Root `package.json:36` holds `"typescript": "^5.8.3"`. The lockfile has one `typescript@5.9.3` package key. Every `(typescript@...)` peer suffix reads `5.9.3`. No `catalog:` key named `typescript` exists. | `rg -n`, `rg -o` |
| Existing root guard | `tests/security-upgrade-version-guard.test.ts:168` pins the `typescript` override at `5.9.3`. Lines 577 to 581 pin the catalog entries `ts-node`, `tsup`, and `typescript-eslint`. The test fails when a root pin moves. It fails on the candidate by design. | read |
| Linker and manager | `nodeLinker: hoisted` (`pnpm-workspace.yaml:137`). `packageManager` is `pnpm@11.8.0`. There is no `packageExtensions` key. `peerDependencyRules` holds empty lists. | read |
| TypeScript 7.0.x shape (history, not proof) | Phase 3 saw a root export of `version` and `versionMajorMinor` only, an `exports` map of `.` and `./unstable/*`, and no `./bin/tsc` export. Phase 5 re-probes it (7a.7, H1). A Phase 3 log is never proof here (7a.4, rule D4). | `TR7-api-probe.log`, 5b.1 |
| Installed tool peers | typescript-eslint 8.61.1 declares `typescript >=4.8.4 <6.1.0`, so 7.x is outside its range. ts-node 10.9.2 declares `>=2.7`. tsup 8.5.1 declares an optional `>=4.5.0`. jest-config 30.4.2 loads `jest.config.ts` with `ts-node` or `esbuild-register`. | `node -p` on the main tree (read only) |
| Direct importers | 23 files import `typescript` at base. The JA-1 record lists 19. Four are missing from JA-1: `apps/www-reading-advantage/scripts/i18n-update.ts`, `packages/__tests__/mastery-engine-import-contract.test.ts`, `tests/security-upgrade-adversarial.test.ts`, and `tests/security-upgrade-p2-adversarial.test.ts`. The last two call `ts.transpileModule`. | `rg -l` |
| Lint config | `packages/config/eslint/index.js:2` loads `typescript-eslint` and spreads `tseslint.configs.recommended` (syntax rules only). No eslint config sets `project`, `projectService`, or a `*TypeChecked` set. 44 manifests run `eslint` in `lint`. | `rg` |
| ts-node | Scripts `backfill:schools` and `backfill:schools:dry` (`apps/reading-advantage/package.json:21-22`). A `jest.config.ts` in `apps/reading-advantage` and in `apps/advantage-games`. `apps/primary-advantage/package.json:128` declares it, and no consumer was found. | `rg` |
| tsup | `--dts` builds in `packages/utils`, `packages/ui`, `packages/avatar-kit`, `packages/game-contracts`, and `packages/auth-client`. `packages/game-cartridges` bundles with tsup and emits declarations with `tsc -p tsconfig.build.json --emitDeclarationOnly`. tsup requires `typescript` at `dist/rollup.js:6468` and `dist/index.js:1027`. Its declaration path calls `createProgram`, `createCompilerHost`, `getPreEmitDiagnostics`, `parseJsonConfigFileContent`, and `sys`. | `rg -n` on the main tree |
| Architecture CI step | `.github/workflows/ci.yml:213` runs `pnpm architecture:check`, which runs `tsx src/architecture-check-cli.ts` in the analyzer package. Lines 207 to 210 build two packages first. | read |
| Replacement parts in the lockfile | `oxc-parser` is present. `esbuild-register` is present only as an optional peer. `oxlint` and `tsconfck` are absent. | `rg -c` |
| Phase 2 module at base | 9 tests fail in a worktree with no install. Five of them are the Phase 3 `known_red_set`. Four need the install. See 7a.8. | `python3 -m unittest` |

**Resolver origin.** A tool picks its compiler from its own place. A guard must resolve from that place and never from
the repository root. Observed: typescript-estree runs a bare `require("typescript")` (`createParseSettings.js:45`).
tsup does the same from its own install.

ts-node loads the compiler that its `compiler` option names. It resolves that name from the project directory
(inference from `ts-node/dist/index.js:154-155`). jest-config loads `ts-node` from the config root. A first-party file
uses the specifier that its own import line names. Green re-verifies each origin from source and records it in the row
(`resolver_origin`).

### 7a.2 Risk classification and review applicability

| Task | Risk | Review A | Security (B) | UX/API (C) | Adversarial | Browser | Reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Task 1: decide | medium | yes | skip | skip | skip | skip | A wrong decision sets a wrong pin for Phases 6 to 9. The task writes no code. |
| Task 2: pin and verify | **high** | yes | yes, narrow | skip | yes | skip | It changes dependency resolution on the candidate. A wrong scope hides a second compiler in the type gate. |
| Phase 5 | **high** | one pass | one pass | skip | one pass | skip | The maximum of its tasks. |

- One review pass per phase (PM). Reviews A and B run together on the Task 2 HEAD and form one round. Review A covers
  both tasks. The adversarial pass is the second round. Phase acceptance runs last, on an immutable HEAD.
- Security (B) is narrow. It reads the candidate lock diff for three things: a new package key, a new install script
  or binary, and an alias that resolves to a name other than the registry package `typescript`. It also reads the pin
  mechanisms for scope. It reads no auth, secret, or network code, because Phase 5 adds none. If the lock diff adds no
  new package key, the result says "no new key" and records the scan log.
- UX/API (C) is not applicable. Phase 5 changes no route, no exported type, and no UI file on master. The orchestrator
  records the skip and this reason (A4).
- Browser review is not applicable. No page changes. No gate starts an app server. The `jsdom` test environment is not
  a browser.
- The plan has no User Manual Verification task in Phase 5, so no manual step is skipped.

### 7a.3 phase_base_sha capture point, trees, and install states

The strategy commit is the point where Task 1 starts. The orchestrator captures the immutable `phase_base_sha` in this
order. Do not use `git rev-parse HEAD`. Do not use `db16b5820` (it came before this strategy).

1. The strategy commit exists on branch `ts7/phase5-20261202` in `$ROLE_WT`.
2. The orchestrator runs
   `git -C $ROLE_WT log -1 --format=%H -- measure/tracks/typescript7_native_migration_20260710/test-strategy.md`.
3. The output is `P5_PHASE_BASE`. It covers Task 1 and Task 2. The orchestrator writes it in its run log and in the
   Mid Red prompt. It never recomputes it. This file holds no value for `P5_PHASE_BASE`, so a later edit cannot
   invalidate it. The one SHA in item 4 is an excluded value, not a base.
4. Two checks refute a wrong capture. The value is not `db16b58208c2ff63ebb7983fe9cb077e1bc76f76`, and
   `git merge-base --is-ancestor db16b5820 <value>` exits 0. `git show <value>:<this file>` holds the heading
   `## 7a. Phase 5`. The tests read the value from `P5_PHASE_BASE`. They fail when it is unset or empty (A4).
5. A later Green commit that edits this file moves the capture. The edit then needs a new Red round and a note in the
   handoff. Green does not edit this file.
6. The amendment of 2026-12-02 (7a.13) is record-only. It does not move `P5_PHASE_BASE`. The orchestrator keeps the
   value that it captured in item 3. The command of item 2 now names the amendment commit. Do not run it again for
   the phase base. The tests read the strategy file at `P5_PHASE_BASE`, so the amendment cannot change them.

| Name | Value |
| --- | --- |
| `$ROLE_WT` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase5`, branch `ts7/phase5-20261202`. Evidence, decisions, tests, and plan lines are committed here. It is install state A (the control). |
| `$CAND` | `/home/daniebo/Desktop/rama-worktrees/ts7-candidate`, branch `ts7/candidate-p5`. Cut from `P5_PHASE_BASE` in Task 2. Install state B. Never merged. It stays until Phase 9 closeout. Phase 9 removes it. |
| `$PROBE` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe`. A side directory made by `npm install --prefix`. It holds only the chosen 7.0.x package. It never changes a pnpm install state. |
| `$MAIN` | `/home/daniebo/Desktop/reading-advantage-monorepo`. Read only, through `git -C`. It holds uncommitted owner edits. No role works in it. |

**State A.** `HR "cd $ROLE_WT && timeout 900 $PNPM install --frozen-lockfile"`. The check line is
`TSC_VERSION=Version 5.9.3` from `$PNPM exec tsc --version`. **State B.** One candidate commit changes
`pnpm-workspace.yaml:123` to the chosen 7.0.x and adds the decided pins. The first install uses
`--no-frozen-lockfile`. A second install uses `--frozen-lockfile` and proves that the lock is complete.

**Isolation.** Save a snapshot of `git -C <dir> diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml` for `$MAIN`
and `$ROLE_WT` before the first Task 2 install and after the last one. Each pair must be equal. The snapshot form
fits a `$MAIN` that another session may edit.

### 7a.4 Evidence files and the decision record

Folder: `evidence/phase5/` under the track folder. Raw logs: `evidence/phase5/raw-logs/`. Every file is new.

No file adds a hash field. A key named `sha256`, `checksum`, `digest`, `hash`, or `md5` fails the tests. A git commit
id is repository identity and is allowed. A stored log keeps the head, the tail, and every matching line (5b.4,
item 11).

| File | Task | Content |
| --- | --- | --- |
| `tool-decisions.json` | 1 | The decision record (below). |
| `control-gates.json` | 1 | The seven narrow gates under state A. Each has an exit code and its labeled lines. |
| `candidate-record.json` | 2 | The candidate tree, the install states, the lock scan, the resolution map, the CLI proof, the narrow gate results, and the gate entries. |
| `patches/P5-candidate.patch` | 2 | The one candidate commit as a patch. |
| `scripts/` | 1 and 2 | Small Node helpers that Green may add. A test never trusts their output. It recomputes the value with its own code. |

**`tool-decisions.json`.** Top-level keys: `schema_version`, `phase_base_sha`, `ts7_chosen`, `probe`, `rows`, `routed`,
`root_pin`, and `gates`. `probe` holds `root_exports`, `unstable_files`, `unstable_loaded`, `unstable_failed`,
`unstable_exports` (a map of module to export names), and `log`. `rows` has exactly seven entries in the order of the id
list in 7a. Each row holds `tool`, `consumers` (`file`, `lines`, `members`), `resolver_origin`, `feature_needed`,
`present_members` (each with its export path), `absent_members`, `replacement` (`name`, `class`, `viable`, `unmet`,
`probe_log`), `decision`, `pin` (`null` or an object), `control_gate`, and `phase_gate` (the exact command that Phase 6
or Phase 7 reuses). `routed` lists each importer that no row owns, with `owner` set to `phase-6`, `phase-7`, or
`unassigned`. `root_pin` holds the override value, the manifest spec, and the lock versions.

**Closed sets.** `decision` is `no-pin` or `pin`. `replacement.class` is `ast-parser`, `transform`, `cli`, `loader`,
`lint-engine`, or `ts7-api`. `pin.mechanism` is `override-selector`, `package-extension`, `alias-dependency`, or
`tool-host-workspace`. The test constant `NON_AST_MEMBERS` is: `createProgram`, `createCompilerHost`,
`createWatchProgram`, `createLanguageService`, `createDocumentRegistry`, `createModuleResolutionCache`,
`getTypeChecker`, `getTypeAtLocation`, `getSymbolAtLocation`, `getResolvedSignature`, `getAliasedSymbol`,
`getPropertyOfType`, `getPreEmitDiagnostics`, `resolveModuleName`, `parseJsonConfigFileContent`,
`parseConfigFileTextToJson`, `readConfigFile`, `findConfigFile`, `getParsedCommandLineOfConfigFile`,
`getDefaultLibFilePath`, `sys`, `transpileModule`, and `transpile`.

**Decision rules (tested).**

- **D1.** A `pin` row has a non-empty `absent_members`. Its `replacement.viable` is `false`, and `replacement.unmet` is
  not empty. `pin.version` is `5.9.3`. `pin.scope` names one owner (one package name or one workspace path).
  `pin.why_absent` is a non-empty subset of `absent_members`.
- **D2.** A `no-pin` row has `replacement.viable` set to `true` and a `probe_log` from this phase. Each member of
  `absent_members` is covered by the replacement, or the row lists why the consumer no longer needs it.
- **D3.** `absent_members` equals the consumer members minus the union of `probe.root_exports` and every export that
  loaded from `./unstable/*`. `present_members` is the intersection, and each member names its export path.
- **D4.** No row cites a log under `evidence/phase3/` as proof. Phase 3 data may appear as input text only.
- **D5.** A replacement of class `ast-parser` is invalid when any consumer member is in `NON_AST_MEMBERS`. This rule
  rejects AST-only for each host, program, checker, symbol, signature, config, resolution, and emit consumer.

### 7a.5 Per-tool consumers and guards

For each row, Green recomputes the consumer list and the member list with `rg` on the base tree. For an indirect row it
recomputes the members from the installed tool source under state A. The replacement probe names what "supported
replacement already works" means for that row.

| Tool | Consumer proof at base | Exact TypeScript feature the code needs | Replacement probe (viable only if it holds) |
| --- | --- | --- | --- |
| `typescript-eslint` | `packages/config/eslint/index.js:2`; `apps/advantage-games/eslint.config.mjs`; the 44 `lint` scripts; JA-1 indirect row `apps/science-advantage` (6 tests, through `@typescript-eslint/typescript-estree`) | The syntax parse path: `createSourceFile`, `SyntaxKind`, `ScriptKind`, `ScriptTarget`, `sys`. The spec row says "type-aware / Program API". That need is not in current code: no config enables `project` or `projectService`. Task 1 records the mismatch. | (a) A typescript-eslint release whose peer range admits the chosen 7.0.x. Read the range from `npm view` and test it with `semver.satisfies` in `node`. Gate N1 must pass on the candidate. (b) Else `oxlint`: every active rule id of the sample files maps to an oxlint rule. `unmet` lists each unmapped id. |
| `architecture-enforcement-analyzer` | `packages/architecture-enforcement/src/analyzer.ts:3`, `inventory.ts:4`, `counterexample-fixtures.ts:3`; the CI entry `architecture:check`; the indirect `packages/backend` test through `../architecture-enforcement/src/analyzer.ts` | AST and about 40 node guards; `SyntaxKind`, `NodeFlags`; positions `getLineAndCharacterOfPosition` and `getStart`; `Diagnostic` and `DiagnosticCategory`; config parse `parseConfigFileTextToJson`, `parseJsonConfigFileContent`, `sys`. The spec row also names module resolution. Task 1 records whether `resolveModuleName` is called (JA-1 lists no such call). | An export of `typescript/unstable/*` that holds each absent member, or a `ts7-api` class replacement. A parser alone fails D5 (config parse and `sys`). Findings must stay byte-equal, because baselines pin them. |
| `domain-print-sync` | `packages/domain/src/primary-books/print/sync.ts:5,52`; and by the importer guard, `tests/security-upgrade-adversarial.test.ts:820` and `tests/security-upgrade-p2-adversarial.test.ts:684` | An emitter: `transpileModule` with `ModuleKind` and `ScriptTarget`. It turns a TypeScript string into a JavaScript string, with no type check. `sync.ts` evaluates the result with `new Function("exports","require",js)`, so it needs CommonJS output. | A `transform` replacement (for example an `esbuild` transform, which the lockfile holds). Node type stripping keeps `export`, so it is not viable unless the probe shows otherwise. Output parity: `getPrintStyles` strings and the extracted guard results are equal for the same input. |
| `marketing-phase-7-i18n-checker` | `apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts:4,531,559,600`, used by `phase-7-i18n-lang.red.test.tsx` | A host, a program, and a type checker: `createCompilerHost`, `createProgram`, `getTypeChecker`, `getTypeAtLocation`, `getSymbolAtLocation`, `getAliasedSymbol`, `getPropertyOfType`, `getResolvedSignature`, `SymbolFlags`, `ModuleResolutionKind`, `JsxEmit`. | A `ts7-api` export that holds each host, program, and checker member. `oxc-parser` fails D5. `route-handler-inventory.ts` in the same app is AST-only and routes to Phase 7. |
| `activity-tutorial-checker` | `packages/activity-tutorial/src/checker.ts:6` | Parse only: `createSourceFile`, `SyntaxKind`, `ScriptKind`, `ScriptTarget`, 20 node guards (including `isSatisfiesExpression` and `isShorthandPropertyAssignment`), and the type `Diagnostic`. No `NON_AST_MEMBERS` member. Task 1 records whether `Diagnostic` is a type only or a read of `sourceFile.parseDiagnostics`. | `ast-parser` class (`oxc-parser`) with a complete member map: each `ts` member maps to a node type that exists in the parser type file. A `none` entry makes the row a `pin`. |
| `ts-node` | `apps/reading-advantage/package.json:21-22`; `jest.config.ts` in two apps; the declaration with no consumer in `apps/primary-advantage/package.json:128` | A language service and config API: `createLanguageService`, `createDocumentRegistry`, `transpileModule`, `readConfigFile`, `parseJsonConfigFileContent`, `findConfigFile`, `sys`, `resolveModuleName`. All are in `NON_AST_MEMBERS`. | For the two scripts: a `loader` that needs no compiler API (`tsx` is in the catalog). For the two jest configs: the `@jest-config-loader` docblock with `esbuild-register`, or a JavaScript config. The row names what happens to the `primary-advantage` declaration. |
| `tsup-dts` | The five `--dts` packages of 7a.1. tsup requires `typescript` from its own install. | Program-based declaration emit: `createProgram`, `createCompilerHost`, `getPreEmitDiagnostics`, `parseJsonConfigFileContent`, `sys`. | A `cli` replacement: JavaScript from tsup with `dts` off, and declarations from `tsc --emitDeclarationOnly -p tsconfig.build.json` of the candidate. Parity: the set of exported names equals the control `.d.ts` for each of the five packages. |

**Guards that Red writes for each row** (class `P5DecisionTests` for Task 1, class `P5CandidateTests` for Task 2).
Each guard fails when the tool resolves the wrong compiler.

| Guard | Proves | Fails when (falsification) |
| --- | --- | --- |
| `test_row_<tool>_consumers` | The recorded consumers equal the recompute. The lines contain the import or call. | A consumer is deleted, or a line number is wrong. |
| `test_row_<tool>_members` | The recorded members equal the recompute. | One member is added or dropped. |
| `test_row_<tool>_resolution` (Task 2) | The candidate resolves `typescript` from the row origin with a node subprocess that the test starts itself. A `pin` row gives `5.9.3`. A `no-pin` row gives the chosen 7.0.x or does not load `typescript` at all. | A `pin` row resolves 7.x (the pin has no effect). A `no-pin` row resolves 5.x (a silent fallback). The probe resolves from the root. |
| `test_row_<tool>_gate` (Task 2) | The narrow gate of 7a.7 on the candidate passes on every test that passes in the control. Compare by test file and test name (A7). | A test that passes in the control fails on the candidate. A gate log comes from the control tree. |
| `test_eslint_not_type_aware` | The recompute of `project`, `projectService`, and `*TypeChecked` in all eslint configs equals the recorded value. The label is `ESLINT_TYPE_AWARE_CONFIGS=<n>`. | A scratch config adds `projectService: true` and the row still says syntax only. |
| `test_member_map_parse_only` | Each member of a parse-only row has a map entry. Each mapped node type is found by `rg -F` in the parser type file of state A. `rg` exit 2 fails (A14). A `none` entry forces `pin`. | A made-up node type is mapped. A `none` entry sits beside `no-pin`. |

### 7a.6 Common guards

Class `P5RootFreezeTests` is green at base. It stays green through Phase 8 and must also be green on every Phase 5
commit. Class `P5HelperTests` is also green at base. Class `P5ScopeTests` is red while `P5_GREEN_COMMITS` is unset.

| Guard | Class | Proves | Falsification |
| --- | --- | --- | --- |
| `test_root_files_equal_phase_base` | RootFreeze | `git diff --quiet P5_PHASE_BASE -- package.json pnpm-workspace.yaml pnpm-lock.yaml .github/workflows/ci.yml turbo.json` exits 0 on `$ROLE_WT`, for the commit and for the working tree. | Edit line 123 of `pnpm-workspace.yaml`, or any CI line. |
| `test_root_pin_values` | RootFreeze | The labeled parse gives `overrides.typescript` equal to `5.9.3`. The lock holds exactly one `typescript` key, and it is `5.9.3`. The helper `typescript_resolutions(lock_text)` reads both the peer suffix form and the `dependencies:` form, and the test gives it a synthetic lock with a `typescript@7` key. | Add a `typescript@7` key to the synthetic lock. |
| `test_no_blanket_forms` | RootFreeze | The `overrides` block holds no `typescript@` selector and no `npm:` alias of `typescript`. The `catalog:` block has no `typescript` key. | Add `typescript@*: 5.9.3`, or an alias named `typescript`. |
| `test_green_commits_scope` | Scope | Each Green commit touches only `evidence/phase5/**`, the Phase 5 test module, `plan.md`, `measure/runs/<track>/**`, and `measure/tech-debt.md`. No product file, manifest, lock, `tsconfig`, CI, or `turbo.json` file is in a commit. `P5_PHASE_BASE` follows the checks of 7a.3. | Stage a `package.json`, or pass a base older than this section. |
| `test_unlisted_importers_closed` | Decision | The recompute of every direct `typescript` importer equals the union of the row consumers and `routed`. The scan excludes only `node_modules`, `.next`, `dist`, `.turbo`, and `.git`. It uses `rg -l` (A7). | Add a scratch file that imports `typescript`. Delete a consumer. |
| `test_probe_recomputed` | Decision | The test runs `node` in `$PROBE` and compares `root_exports`. `unstable_loaded` plus `unstable_failed` equals `unstable_files` (labeled integers). `ts7_chosen` equals the latest stable 7.0.x of the registry log (helper `latest_stable_7_0`, not a constant). The `tsc` binary prints `Version <chosen>`. | Hard-code `7.0.2`. Drop one unstable file from the count. |
| `test_absent_present_recomputed` | Decision | Rule D3 holds for each row. | Name a member absent that the probe exports. |
| `test_decision_rules` | Decision | Rules D1, D2, D4, and D5 hold. `NON_AST_MEMBERS` names each exist in `typescript.d.ts` of state A (test `test_non_ast_list_real`). | Name `oxc-parser` for the marketing row. Cite a Phase 3 log. |
| `test_pin_scope_narrow` | Decision | No pin has the scope `root`, `*`, `all`, `catalog`, or `overrides` without a parent selector. | Set a pin scope to `root`. |
| `test_candidate_typescript_instances` | Candidate | The lock map and the installed tree give the set of `(owner, version)` pairs. The root is the chosen 7.0.x. A 5.x pair exists only for an owner that a `pin` row names. Each decided pin exists. | Add a blanket alias, or remove one decided pin. |
| `test_check_types_workspaces_use_ts7` | Candidate | Take each workspace with a `check-types` script (at least one, A4). From its directory, `typescript/package.json` resolves to the chosen 7.0.x. The `bin.tsc` target of that package exists. | Pin the `typescript` dependency of the analyzer workspace to 5.9.3. |
| `test_candidate_cli` | Candidate | The gate log holds `TSC_VERSION=Version <chosen>` for `$CAND`, and `TSC_VERSION=Version 5.9.3` for `$ROLE_WT`. `tsc --showConfig -p packages/types/tsconfig.json` exits 0. The log epoch is not older than the candidate commit. | Relabel a control log as the candidate proof. |
| `test_candidate_patch_scope` | Candidate | Each patch path is a lockfile, a workspace file, or a manifest of a named owner. A path may also be a one-line import specifier edit in a named consumer. A path may be a loader, emit, or lint config line of a named row. `escape_added(patch)` finds no `@ts-ignore`, `@ts-nocheck`, `ignoreBuildErrors`, wider `skipLibCheck`, or `types: ["*"]`. | Add `@ts-ignore` to a hunk, or edit a file outside the rows. |
| `test_lock_replay_and_scan` | Candidate | The frozen replay exits 0. The record lists added and removed package keys. It flags each new package that has an install script or a binary. | Skip the replay. Add a package without a flag. |
| `test_gate_entries_valid` | Both | As in 5b.6 and 5c.10: `HEAVY_RUN_ACTIVE=1`, `HEAVY_PRIORITY=p2`, load policy 6 with a 60 s wait cap, `start_epoch`, `exit`, `elapsed_s`. | Lower the priority, or overlap two jobs. |
| `test_no_deploy_or_push_in_logs` | Both | No gate holds `git push`, `vinext deploy`, `gcloud`, or `wrangler`. | Add one. |

### 7a.7 Commands and gates

```
HR() { HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 \
  bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "$1"; }
PNPM="corepack pnpm@11.8.0"
M=measure.tests.test_typescript7_native_migration_phase5_tooling
ROLE_WT=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
CAND=/home/daniebo/Desktop/rama-worktrees/ts7-candidate
PROBE=/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe
T() { cd "$ROLE_WT" && PYTHONDONTWRITEBYTECODE=1 P5_PHASE_BASE=<phase_base_sha> P5_CTRL_DIR="$ROLE_WT" \
      P5_PROBE_DIR="$PROBE" P5_CAND_DIR="$CAND" P5_GREEN_COMMITS="<shas>" python3 -m unittest -v "$@"; }
L="$M.P5HelperTests $M.P5ScopeTests $M.P5RootFreezeTests"
```

Red writes one new file: `measure/tests/test_typescript7_native_migration_phase5_tooling.py`. It uses the Python
standard library only, and it adds no dependency and no hash. It does not edit the Phase 1, 2, or 3 modules. It may copy
their helpers (`js_api_members`, `escape_added`, `latest_stable_7_0`). It resolves the track folder with
`track_dir_resolve` (A9).

A missing evidence file or a missing tree makes a test call `self.fail(...)`. A test never skips and never raises (A4).
A test that needs `P5_CTRL_DIR`, `P5_PROBE_DIR`, or `P5_CAND_DIR` fails when the directory is unset or not installed.

| Step | Command | Expected result |
| --- | --- | --- |
| Task 1 Red | `T $L $M.P5DecisionTests` | Exit non-zero. `FAILED (failures=N)` with no `errors=` part. `N` is a labeled integer (A3). `P5HelperTests` and `P5RootFreezeTests` pass by name. `P5ScopeTests` and `P5DecisionTests` fail. |
| Task 1 Green | `T $L $M.P5DecisionTests`, then the heavy gates H0 to H4 | Exit 0, and each heavy gate exits as its row says. |
| Task 2 Red | `T $L $M.P5DecisionTests $M.P5CandidateTests` | `P5CandidateTests` fails (no `candidate-record.json`). The rest passes. |
| Task 2 Green | `T $L $M.P5DecisionTests $M.P5CandidateTests`, then the heavy gates K1 to K5 | Exit 0, and each heavy gate exits as its row says. |
| Phase closeout | The Task 2 Green command again, then fresh K3 and K5 at the final candidate commit, and fresh H2 | Each log is newer than its commit. No gate reuses an older log. |

**Heavy gates, Task 1** (all under `HR`, one at a time, each under 1800 s; discipline of 5b.4 items 3 to 13):

| Id | Working directory | Command | Proof |
| --- | --- | --- | --- |
| H0 | `$ROLE_WT` | `timeout 900 $PNPM install --frozen-lockfile`, then `$PNPM exec tsc --version` | `TSC_VERSION=Version 5.9.3` |
| H1 | `$PROBE` (new, empty) | `timeout 600 npm install --prefix $PROBE --no-package-lock --ignore-scripts --no-audit --no-fund typescript@<chosen>`, then `node` probes of the root export and each `./unstable/*` file | `TS_CHOSEN=`, `TSC_VERSION=Version <chosen>`, `TS_ROOT_EXPORTS=`, `UNSTABLE_FILES=`, `UNSTABLE_LOADED=`, `UNSTABLE_FAILED=` |
| H2 | `$ROLE_WT` | `CI=true timeout 600 $PNPM exec vitest run tests/security-upgrade-version-guard.test.ts --maxWorkers=1` | `Test Files  1 passed` (labeled parse), or the baseline exception BE-1 of 7a.13 (the only other pass). The live proof that the root pins hold. |
| H3 | the dirs of N1 to N7 under `$ROLE_WT` | The seven narrow gates below, one job for each command (N3 and N6 have two jobs each) | The control record `control-gates.json` |
| H4 | `$ROLE_WT/packages/utils` | `timeout 300 $PNPM exec eslint --print-config src/index.ts`. Run it only when the peer probe of the `typescript-eslint` row finds no admitting release. | The rule id list for the oxlint map |

**Narrow gates N1 to N7.** `$X` is `$ROLE_WT` (control) or `$CAND` (candidate). Vitest runs add
`--reporter=default --reporter=json --outputFile.json=<abs log path>` so that the test compares names. Every job sets
`CI=1` and `TURBO_CONCURRENCY=1`.

| Id | Tool | Working directory | Command |
| --- | --- | --- | --- |
| N1 | `typescript-eslint` | `$X/apps/science-advantage` | `timeout 600 $PNPM exec vitest run lib/observability/__tests__/eslint-no-console.test.ts lib/observability/__tests__/eslint-no-console.exclusions.test.ts lib/observability/__tests__/eslint-no-console.adversarial.test.ts --maxWorkers=1` |
| N2 | analyzer | `$X/packages/architecture-enforcement` | `timeout 900 $PNPM exec vitest run src/__tests__/analyzer-resolution.test.ts src/__tests__/inventory.test.ts src/__tests__/analyzer-hardening.test.ts src/__tests__/database-counterexamples.test.ts --maxWorkers=1` |
| N3 | print sync | `$X/packages/domain`, then `$X` | `timeout 600 $PNPM exec vitest run src/primary-books/__tests__/sync-print-kit.test.ts --maxWorkers=1`; then `CI=true timeout 600 $PNPM exec vitest run tests/security-upgrade-adversarial.test.ts tests/security-upgrade-p2-adversarial.test.ts --maxWorkers=1` |
| N4 | marketing checker | `$X/apps/marketing` | `timeout 1500 $PNPM exec vitest run app/__tests__/phase-7-i18n-lang.red.test.tsx --maxWorkers=1` |
| N5 | tutorial checker | `$X/packages/activity-tutorial` | `timeout 600 $PNPM exec vitest run src/__tests__/protocol.test.ts --maxWorkers=1` |
| N6 | `ts-node` | `$X/apps/reading-advantage`, then `$X/apps/advantage-games` | `timeout 300 $PNPM exec jest --showConfig`. The script check writes `const n: number = 1; console.log("LOADER_OK=" + n);` to a temp file outside the repository and runs it with the decided loader. It never runs `backfill-schools.ts` (database writes). |
| N7 | `tsup-dts` | `$X/packages/game-contracts` | `timeout 600 $PNPM run build`, then a check that `dist/index.d.ts` exists (`DTS_OK=1`). The closeout adds the other four `--dts` packages in one job. |

**Heavy gates, Task 2:**

| Id | Working directory | Command | Proof |
| --- | --- | --- | --- |
| K0 (light) | `$ROLE_WT` | `git worktree add -b ts7/candidate-p5 $CAND $P5_PHASE_BASE`, then the candidate commit | `git worktree list --porcelain` lists `$CAND` and the branch |
| K1 | `$CAND` | `timeout 1700 $PNPM install --no-frozen-lockfile`, then `timeout 900 $PNPM install --frozen-lockfile` | Both exit 0. The lock scan of `test_lock_replay_and_scan`. |
| K2 | the independent resolution probe (light) | The Python test starts `node` from each recorded origin | `test_row_<tool>_resolution`, `test_candidate_typescript_instances`, `test_check_types_workspaces_use_ts7` |
| K3 | `$CAND`, then `$CAND/packages/types` | `$PNPM exec tsc --version`, then `$PNPM exec tsc --showConfig -p tsconfig.json` | `TSC_VERSION=Version <chosen>` and exit 0 |
| K4 | the dirs of N1 to N7 under `$CAND` | The seven narrow gates | The candidate rows of `candidate-record.json` |
| K5 (light) | `$ROLE_WT` | The Task 2 Python command | The test classes pass |

**Compare rule.** The control gate runs first. A control gate that fails at base sets `control_red: true` and lists the
failing test names. The candidate must pass every test that passes in the control. A candidate failure set must be a
subset of the control failure set. A test that passes in the control and fails on the candidate is a regression, and
the gate fails. Compare by test file and test name, never by count (A7).

**What the per-task gate leaves out.** It runs no `turbo` command, no aggregate `lint`, `test`, `check-types`, or
`build`, and no repository-wide `architecture:check`. That check needs a package build first (`ci.yml:207-210`).
Phase 8 and Phase 9 own those runs. The residual risk goes in the handoff.

### 7a.8 Baseline exceptions and intentionally red tests

| Item | Rule |
| --- | --- |
| Phase 2 module | The 5 names of the Phase 3 `known_red_set` stay red: `P2T1PeerNoteTests.test_repo_values_are_cited`, `P2T2ScopeTests.test_green_commits_in_scope`, `P2T2ScopeTests.test_lock_diff_in_scope`, `P2T3ResolvedNoteTests.test_gate_results_complete`, and `P2T3ResolvedNoteTests.test_probe_logs_hold_status`. Green records the failing set after H0 with the command of 7a.13 (P2B). The record is not a gate. No Phase 5 gate command runs that module. |
| Version guard at the phase base (BE-1) | `tests/security-upgrade-version-guard.test.ts` fails one test at the phase base: the `image-size 2.` row of the live version guard. H2 passes when that row is the only failure and the exact conditions of 7a.13 hold. Any other failure, or a different identifier, fails H2. Owner: security guard maintenance, outside TS7. |
| JA-1 rows | The 18 `js-api-consumer` regression rows stay red on the candidate until Phase 6 and Phase 7 migrate them. Phase 5 claims only the seven narrow gates. The four pre-existing rows count only when the exact failure matches. |
| Version guard on the candidate | `tests/security-upgrade-version-guard.test.ts` is red on `$CAND` by design, because it pins `typescript: 5.9.3`. Phase 5 runs it on `$ROLE_WT` only. Phase 9 must update it. This goes in the handoff. |
| Lint and type baselines | Phase 5 runs no aggregate lint and no repository type check. The four old type failures (`apps/primary-advantage`, `apps/reading-advantage`, `apps/sales-advantage`, `apps/science-advantage`) and the old lint debt do not enter a Phase 5 gate. |
| Control red gate | See the compare rule in 7a.7. |
| Historical proof | Phase 3 evidence is input only. It is never proof (rule D4). |

### 7a.9 Artifact tests, live behavior, and guardrails

- **Artifact tests.** The Python guards read JSON records, logs, manifests, and the lockfile. They prove that a record
  is complete and equals a recompute. They never replace a live gate. Each artifact test recomputes its claim from
  source, from `rg`, or from a fresh `node` subprocess.
- **Live behavior tests.** The `node` probe of the 7.0.x package, the independent resolution subprocesses, the seven
  narrow gates under both trees, `tsc --version`, `tsc --showConfig`, and the frozen replay install.
- **Mocks.** None. Each gate runs the real tool. A fixture is a real repository file or the temp loader file of N6.
- **Architecture guardrails.** AGENTS.md says no major framework upgrade without a migration task and review. This
  track is that task. The dependency order `db` to `auth` to `types` to `domain` to `api` stays. Phase 5 changes no
  package. The pin mechanisms add no new transport, no new provider SDK, and no new runtime behavior.
- **Hashing policy.** Add no new hash field. A lockfile integrity line is normal lockfile content.
- **Changed-contract risks.** Six risks apply. Each has its own guard or rule.

  1. A pin made as a dependency of a `check-types` workspace puts a second compiler in the type gate. A pin must use a
     mechanism of the closed set. `test_check_types_workspaces_use_ts7` guards it.
  2. Under `nodeLinker: hoisted`, a selector override may hoist or nest the copy. Only the resolution subprocess shows
     which one happened.
  3. typescript-eslint declares `<6.1.0`. A `pnpm` peer warning may appear. `peerDependencyRules` must not become a
     global switch.
  4. ts-node resolves its compiler from the project directory. A pin on the tool alone has no effect there.
  5. The CI analyzer step runs `tsx` at the package root. A pin must reach that entry.
  6. The master lockfile stays frozen. CI install behavior is unchanged in Phase 5.

### 7a.10 Adversarial attacks (narrow, run once after Task 2)

Each attack runs on a scratch copy and is never committed. The adversarial role reports the guard that failed.

| # | Attack | Guard that must fail |
| --- | --- | --- |
| 1 | Edit `overrides.typescript` on `$ROLE_WT` to 7.x | `test_root_files_equal_phase_base`, `test_root_pin_values`, H2 |
| 2 | Add a blanket alias of `typescript` to 5.9.3 on the candidate | `test_candidate_typescript_instances`, `test_no_blanket_forms` |
| 3 | Put the candidate root back to 5.9.3 and keep the tool pins (silent global fallback) | `test_candidate_cli`, `test_check_types_workspaces_use_ts7` |
| 4 | Pin the `typescript` dependency of `packages/architecture-enforcement` itself | `test_check_types_workspaces_use_ts7` |
| 5 | Name `oxc-parser` for the marketing or analyzer row | `test_decision_rules` (rule D5) |
| 6 | Claim an absent member that the probe exports, or a present member that it lacks | `test_absent_present_recomputed` |
| 7 | Relabel a control log as the candidate proof | `test_candidate_cli`, `test_gate_entries_valid` |
| 8 | Add a scratch file that imports `typescript`, and add `projectService: true` to the shared eslint config | `test_unlisted_importers_closed`, `test_eslint_not_type_aware` |

### 7a.11 Anti-pattern coverage for Phase 5

| ID | Defense in this phase |
| --- | --- |
| A3 | Parse labeled values only: `TSC_VERSION=Version <v>`, `UNSTABLE_FILES=<n>`, `ESLINT_TYPE_AWARE_CONFIGS=<n>`, `Test Files  <n> passed`, and `ROWS=<n>`. A version number alone, such as `5.9.3`, is never a match. |
| A4 | Each check has a non-zero minimum. The minimums are: seven rows, one consumer per direct row, one `check-types` workspace, one lock instance, and one probe export. A missing tree fails and never skips. |
| A5 | A test recomputes members, consumers, absent members, resolution, and the importer set. The tests need the three directory variables. A markdown summary is never an input. |
| A6 | `plan.md` and `tracks.md` say "pinned" or "verified" only after the Task 2 gate exits 0. Phase 5 never says that TypeScript 7 is live or the default. The root stays on 5.9.3 until Phase 9. |
| A7 | The importer scan uses `rg -l` with a fixed exclude list. Gates compare by test file and test name. No filter uses a bare English word. |
| A8 | Task 1 is `[~]` now. The orchestrator sets Task 2 to `[~]` before its Mid Red. This role changes no marker. |
| A9 | The tests resolve the track folder with `track_dir_resolve` (archive first). |
| A14 | Use `rg -n` and `rg -l`. Never `rg -nE`. A `rg` exit code 2 fails the detector. Exit 1 with no output means zero hits. |
| A16 | `$ROLE_WT` and `$CAND` break the one-worktree rule. Section 8, row 30 records the exception. `$CAND` has a named removal point. |

A1, A2, A10, A11, A12, A13, and A15 do not apply: no supervisor heuristic, no publish gate, no generated Measure facts,
no review track, no archive move, and no role receipt that lists file hashes.

Section 7a.13 adds the defenses for BE-1 and for the Phase 2 observation (A3, A4, A5, A6, and A7).

### 7a.12 Handoffs

- The orchestrator captures `P5_PHASE_BASE` after the strategy commit (7a.3) and passes it to Mid Red, with the three
  directory variables and `P5_GREEN_COMMITS`.
- Task 1 hands Task 2 the `tool-decisions.json` record. Task 2 hands Phase 6 and Phase 7 the candidate patch, the
  `phase_gate` command of each row, and the `routed` importers.
- The four importers that JA-1 does not list need an owner. The two root `transpileModule` tests join the print sync
  row. The `i18n-update.ts` script and the mastery contract test go to `routed` with owner `unassigned`. The PM may
  assign them.
- Phase 9 must update `tests/security-upgrade-version-guard.test.ts`, remove `$CAND`, and run the repository-wide
  `architecture:check`.
- The closeout H2 rule is the exception BE-1 (7a.13). The acceptance role runs H2 fresh at the final HEAD and applies
  that rule. Green produces the Phase 2 record `phase2-baseline.json` in one light step.

### 7a.13 Amendment of 2026-12-02: the H2 baseline exception and the Phase 2 baseline observation

Source: orchestrator decision of 2026-12-02 (Option B). It is record-only. The PM can reverse it. Phase acceptance
`measure/runs/typescript7_native_migration_20260710/phase-acceptance-ce731b3.json` stopped on two findings. F1: the fresh
H2 run exits 1 with the `image-size` row. F3: the post-H0 Phase 2 observation is missing. This section answers both.

**BE-1: the H2 baseline exception.**

| Field | Value |
| --- | --- |
| Id and gate | BE-1, on gate H2. It covers the control run and the fresh closeout run. |
| Test file | `tests/security-upgrade-version-guard.test.ts` |
| Failing test | Console form: `live version guard > fails while any locked version sits below the fixed version of a critical or high advisory`. JSON `fullName` form: the same words, joined with spaces and no `>`. |
| Failure identifier | Two exact lines in the failure message: `version-guard failures (1):` and `advisory=GHSA-5p2g-fcmc-qvqq GHSA-w3rx-r6r6-pgpr missing_line=image-size 2.` |
| Observation at the phase base | The control run in `$ROLE_WT`, saved in `evidence/phase5/raw-logs/H2-version-guard.log` and in `control-gates.json` (`h2_version_guard`, `control_red: true`). It shows exit 1, one failed test, and 29 passed tests out of 30. These values are a record, not a required count. |
| Same inputs as the phase base | At amendment time `git diff --quiet P5_PHASE_BASE HEAD -- tests/security-upgrade-version-guard.test.ts pnpm-lock.yaml pnpm-workspace.yaml ':(glob)**/package.json'` exits 0. At amendment time `master` is the activation commit `db16b5820`, and the phase base differs from it only in this strategy file. So `master` holds the same guard inputs. |
| Other record of the row | The Next.js track recorded the same row as a baseline failure: `measure/archive/nextjs_security_upgrade_20261127/plan.md:62`. |
| Owner of the fix | Security guard maintenance, outside TS7. Phase 5 edits no override pin and no guard test. |

**H2 pass rule.** H2 passes in exactly two cases. Any other result fails H2.

1. **Plain pass.** The exit is 0 and the labeled line is `Test Files  1 passed`. BE-1 is not used.
2. **BE-1 pass.** The exit is 1 and all six conditions hold.
   - The labeled line `Tests  <f> failed | <p> passed (<t>)` gives `f` equal to 1, `p` of at least 1, and `p + f` equal to `t`.
     The test pins no value for `t`.
   - The failing set holds one test. The set comes from the `FAIL` lines of the log, or from the JSON entries whose
     status is not `passed`. The one test equals the failing test of the BE-1 table by file and by name.
   - The failure message holds the two identifier lines of the BE-1 table, and holds no other `advisory=` line.
   - The passed set holds the test `workspace contract > keeps the ten override pins exact and allows only a same-line
     floor pin`. It is the live proof that the `typescript` pin holds. BE-1 never covers it.
   - The two `git diff --quiet` commands of the "Same inputs" row exit 0. The second one compares `HEAD` with the working tree.
   - The control record `control-gates.json` (`h2_version_guard`) has `control_red: true` with the same failing test and
     the same cause line. The closeout run equals that record.

BE-1 stops when the control run at the phase base passes plain, or when the identifier differs. A run that passes plain
needs no exception. After the owner fixes the row, H2 must pass plain.

| Falsification (run on a scratch copy) | H2 result |
| --- | --- |
| A second test fails, for example `keeps the ten override pins exact` after an edit of `overrides.typescript`. | Fail |
| The failing test is the same but the identifier names another advisory, or `missing_line=` names another package. | Fail |
| The failing test is another test of the file. | Fail |
| The guard reports `failures (2)`, even when the first line is the `image-size` line. | Fail |
| The pin test is absent from the passed set (for example because the run stops early). | Fail |
| A guard input differs from the phase base. | Fail |

**Defenses.** A3: parse the labeled lines `Tests  <f> failed | <p> passed (<t>)` and `version-guard failures (<n>):`.
Never match a bare digit. A4: the exception needs one passed test and the named pin test. An empty or aborted run fails.
A5: the acceptance role recomputes the failing set from the fresh log. It never copies the observation. A6: a record
says "H2 passed under baseline exception BE-1". It never says "H2 passed". A7: compare by test file, test name, and the
identifier line. Never compare by count and never drop a line with a bare word.

**P2B: the post-H0 Phase 2 baseline observation.** The record names the failing tests of
`measure.tests.test_typescript7_native_migration_phase2` in the installed control tree. It is a record and not a gate.
No gate command of 7a.7 runs this module, and `T` does not run it. It is a light step: Python only, and it needs no
`HR` call. Green produces it. The orchestrator may produce it instead, with the same record.

Precondition: H0 is done. In `$ROLE_WT`, `node_modules/.bin/vitest` exists and `raw-logs/H0-install.log` exists. Run the
command from the repository root of `$ROLE_WT`. Run it once, at the current HEAD, and record that HEAD.

```
cd /home/daniebo/Desktop/rama-worktrees/ts7-phase5 && \
  { PYTHONDONTWRITEBYTECODE=1 timeout 300 python3 -m unittest -v \
      measure.tests.test_typescript7_native_migration_phase2 2>&1; echo "EXIT=$?"; } \
  > measure/tracks/typescript7_native_migration_20260710/evidence/phase5/raw-logs/P2-baseline-post-H0.log
```

The record goes in two files under `evidence/phase5/`. Both are new, and both fall in the scope that
`test_green_commits_scope` allows.

- `raw-logs/P2-baseline-post-H0.log`: the raw output of the command.
- `phase2-baseline.json`: one object with the keys `schema_version` (`p5-phase2-baseline-1`), `command` (the text above),
  `head_sha`, `log`, `exit`, `ran`, `failures`, `failing_tests`, `known_red_set`, `extra_failures`, and `missing_known`.
  A separate file keeps the record safe, because `scripts/build_record.py` rewrites `control-gates.json` with fixed keys.

Parse rules. `ran` is the integer of the labeled line `Ran <n> tests in`. `failures` is the integer of the labeled line
`FAILED (failures=<n>)`. That line has no `errors=` part. `failing_tests` lists each `FAIL:` line as `Class.test_name`,
and its length equals `failures`. `known_red_set` is the five names of 7a.8. `extra_failures` is the observed set minus
`known_red_set`. `missing_known` is `known_red_set` minus the observed set. The observed set wins (section 8, row 20).

Observation at amendment time, in `$ROLE_WT` at HEAD `ce731b34d` with the install done: exit 1, `FAILED (failures=5)`, and
the failing set equals the five known-red names. `extra_failures` and `missing_known` are empty. Green recomputes these
values. No test pins them. The acceptance role reads `phase2-baseline.json` to close finding F3.

## 7b. Phase 6 (2026-12-02): Package regressions

Scope: the eight tasks under `## Phase 6: Package regressions (future, 2 to 3 working days)` in `plan.md`. Task 0 builds the
Phase 6 candidate tree. Tasks 1 to 6 fix one package each, in the PM order: `config`, `ai`, `domain`, `activity-react`,
`activity-tutorial`, `architecture-enforcement`. Task 7 closes the Phase 5 owner item `watch_dts`.

Phase 6 changes no product file, manifest, lockfile, `tsconfig`, CI file, or `turbo.json` on master or on `$ROLE_WT`. Fixes live
on a new candidate tree and ship as patch files. Phase 7 applies the app part. Phase 9 switches the default. Evidence class:
automated. The plan has no manual verification task in Phase 6. PM order of 2026-12-02: light gates, one review pass per phase.

Words used here. A **row** is one (workspace, kind) entry of the 18 regression rows. The **owned rows** are the 10 rows of the six
packages. The **control** is `$ROLE_WT` (TypeScript 5.9.3). The **candidate** is `$CAND6` (TypeScript 7.0.2 root plus the Phase 5
pins). A **prerequisite build** builds the workspace dependencies of a package, so that its tests find their `dist` files.

### 7b.1 Facts observed at strategy time (2026-12-02, read-only)

These facts are inputs. Green re-verifies each one and records the result. No test pins a count. Each test recomputes the value
from source (A5). Phase 3 data is input text only and never proof (rule D4 of 7a.4 applies here).

| Fact | Value | Source |
| --- | --- | --- |
| Owned rows | 10 rows: config tests; ai tests; domain tests and types; activity-react tests and types; activity-tutorial tests and types; architecture-enforcement tests and types. The other 8 rows (accounts, marketing, storytime, www) belong to Phase 7. | `regressions-after.json` (`class` `regression`, `fix_status` `pm-decision`) |
| Failing names at the trial | Config: 2 tests of `wave2-observability-provider-guard.test.ts`. AI: Task 4 of `phase-0-setup.test.ts`. Domain: `mastery-persistence-public-api`, three `sync-print-kit`, one `activity-drizzle-integration`. Activity-react: 2 of `package-boundaries.test.ts`. Activity-tutorial: 3 of `protocol.test.ts`. Architecture-enforcement: 97 tests in 18 files, plus one control failure. | `regressions-after.json` |
| Type rows at the trial | AI 0 diagnostics. Config has no `check-types` script. Domain 1 (`src/primary-books/print/sync.ts`). Activity-react 15 (`package-boundaries.test.ts`). Activity-tutorial 43 (`src/checker.ts`). Architecture-enforcement 507 in three buckets: `node` 256 (TS2591), `js-api` 250, `follow-on` 16. | `regressions-after.json` |
| Phase 5 edits on `37caa96df` | `checker.ts` (oxc-parser), the three analyzer files (`typescript5` alias), and domain `sync.ts` (esbuild). So some owned rows may be green already. Phase 5 ran the narrow gates N1 to N7 only: no `check-types` and no full package suite. | `git diff` `b2ae75e27..37caa96df` |
| Phase 3 fix set | No G1, G2, or G3 hunk touches the six packages. The package-scope hunks apply to `37caa96df` (`git apply --check --include='packages/**'` exits 0 for each). They repair the dependency closure of domain: auth, codecamp-knowledge, db, game-contracts, integrations/github, types, sales-knowledge. | `evidence/phase3/trial/patches/` |
| Direct importers in the six packages | Config: `wave2` guard. AI: the Task 4 lookup `typescript/bin/tsc`. Domain: `sync.ts` and a hard path in `mastery-persistence-public-api.test.ts`. Activity-react: `package-boundaries.test.ts` (it calls `getJSDocCommentsAndTags`). Activity-tutorial: `checker.ts`. Architecture-enforcement: three analyzer files and `architecture-analyzer-cost.test.ts`. | `rg -n` |
| TS7 export shape | `typescript/package.json` is exported and holds `bin.tsc` `./bin/tsc`. `typescript/bin/tsc` and `typescript/lib/tsc.js` give `ERR_PACKAGE_PATH_NOT_EXPORTED`. | `node` on `$CAND` |
| Scope leak | On the candidate, a bare `typescript` from `packages/config/src/__tests__` resolves to `packages/config/node_modules/typescript` 5.9.3. That copy belongs to the typescript-eslint host pin. The `wave2` guard may pass with no code change, on the wrong compiler. The other five packages resolve 7.0.2. | `node` probe from each directory |
| Dist coupling | Domain imports `@reading-advantage/activity-tutorial` through `dist` (`main`). The runtime closure of domain has 15 workspaces. The closure of activity-react has 2. In `$ROLE_WT` only five tsup packages have a `dist` folder. The Phase 3 trial built all dists under 5.9.3 before it swapped the compiler, so its domain row mixed two compilers. | `pnpm` manifests, `ls` |
| Hash pins | The v2 manifest pins the implementation tree (`analyzer.ts` and `inventory.ts` are in it), the implementation and test tree, and the analyzer input snapshot. The snapshot covers every tracked `package.json`, `pnpm-workspace.yaml`, and `tsconfig*.json`. CI runs `--skip-input-snapshot-pin` and keeps the other pins. | `reconciliation-manifest.ts`, `v2-manifest-validation.ts`, `ci.yml:213` |
| Declared dependencies | `esbuild`, `oxc-parser`: undeclared in domain, activity-tutorial, config, activity-react. `typescript5`: declared in architecture-enforcement and marketing. It is undeclared in `apps/reading-advantage` and `apps/advantage-games`, whose jest configs read it (Phase 7). The lock holds `oxc-parser@0.148.0` and four `esbuild` versions. The root hoist gives `esbuild` 0.28.1. | manifests, lock |
| Frozen Phase 5 guards | `P5CandidateTests.test_candidate_worktree_and_commit` fails when the HEAD of `$CAND` moves. | `phase5_tooling.py:2830` |
| Control failures at the trial | architecture-enforcement `architecture-reconciliation-cli` asserts the repository path matches `/reading-advantage-monorepo$/`. A worktree fails it. Domain `activity-drizzle-integration` failed in the control because of the mixed dist (above). Red recomputes both. | `TR5-final-A-tests-*.log` |
| Host | Node 24.19.0, pnpm 11.8.0, `nodeLinker: hoisted`. `git worktree list` shows 11 worktrees. | shell |

### 7b.2 Risk classification and review applicability

| Task | Risk | Review A | Security (B) | UX/API (C) | Adversarial | Browser | Reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P6.0 candidate tree | medium | yes | narrow | skip | skip | skip | The tree sets the base of every later patch. Wrong hunks hide a regression. |
| P6.1 config | medium | yes | narrow | skip | skip | skip | The package hosts the typescript-eslint pin. A scope leak gives a false green. |
| P6.2 ai | low | yes | skip | skip | skip | skip | One test-file lookup. No manifest change. |
| P6.3 domain | medium | yes | narrow | skip | skip | skip | One new dependency. A mixed-compiler dist can hide a failure. |
| P6.4 activity-react | medium | yes | narrow | skip | skip | skip | A guard test changes its parser. A weak parity gives a vacuous guard. |
| P6.5 activity-tutorial | **high** | yes | narrow | skip | skip | skip | Runtime parser and runtime dependency. Next apps import the package through domain. |
| P6.6 architecture-enforcement | **high** | yes | narrow | skip | skip | skip | Hash pins, the ownership analyzer, and the CI step. |
| P6.7 watch_dts | low | yes | skip | skip | skip | skip | Two dev scripts. |
| Phase 6 | **high** | one pass | one pass, narrow | skip | one pass | skip | The maximum of its tasks. |

- One review pass per phase (PM). Reviews A and B run together on the P6.7 HEAD and form one round. The adversarial pass is the
  second round. Phase acceptance runs last, on an immutable HEAD.
- Review A covers all eight tasks. It checks that each owned row is `fixed` or `held` by a recomputed proof.
- Security (B) is narrow. It reads the candidate lock diff for three things: a new package key, a new install script or
  binary, and an alias that names a registry package other than `typescript`. It reads the dependency kind and the exact
  version of each declared dependency. It reads the pin refresh of P6.6 for scope (7b.5, P6.6). If the lock diff adds no key, the result says
  "no new key" and records the scan log.
- UX/API (C) is not applicable. No route, no exported type, and no UI file changes on master. The package contracts that move
  (`activity-tutorial` `checker`) have the export parity guard of P6.5. The orchestrator records the skip and this reason (A4).
- Browser review is not applicable. No page changes. No gate starts an app server.

### 7b.3 phase_base_sha capture point, trees, and install states

The strategy commit is the point where P6.0 starts. The orchestrator captures the immutable `phase_base_sha` in this order. Do not
use `git rev-parse HEAD`. Do not use `93bfd165a370ddbfc7b8152b572ff057b86aa71f` (it came before this strategy).

1. The strategy commit exists on branch `ts7/phase5-20261202` in `$ROLE_WT`.
2. The orchestrator runs
   `git -C $ROLE_WT log -1 --format=%H -- measure/tracks/typescript7_native_migration_20260710/test-strategy.md`.
3. The output is `P6_PHASE_BASE`. It covers all eight tasks. The orchestrator writes it in its run log and in the Mid Red prompt.
   It never recomputes it. This file holds no value for `P6_PHASE_BASE`, so a later edit cannot invalidate it. The run-log
   commit of this role does not touch this file, so the command still returns the strategy commit at that point.
4. Two checks refute a wrong capture. The value is not `93bfd165a370ddbfc7b8152b572ff057b86aa71f`, and
   `git merge-base --is-ancestor 93bfd165a <value>` exits 0. `git show <value>:<this file>` holds the heading
   `## 7b. Phase 6`. The tests read the value from `P6_PHASE_BASE`. They fail when it is unset or empty (A4).
5. A later commit that edits this file moves the capture. The edit then needs a new Red round and a note in the handoff. Green does
   not edit this file. A record-only amendment states in its text that `P6_PHASE_BASE` stays unchanged, as 7a.3 item 6 did.
6. The amendments of 2026-12-02 (BE-P6-2 and R10; G6.0, BE-P6-3, and R4) are record-only. They do not move `P6_PHASE_BASE`. The orchestrator
   keeps the value that it captured in item 3. The command of item 2 now names the newest amendment commit, so do not run it again for the
   phase base. The tests read the value from the environment variable `P6_PHASE_BASE` and read this file at that value
   (`test_phase_base_capture`). The amendments cannot change how they capture the base.

| Name | Value |
| --- | --- |
| `$ROLE_WT` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase5`, branch `ts7/phase5-20261202`. Install state A (the control). Evidence, tests, plan lines, and run logs are committed here. Control gates run here. |
| `$CAND` | `/home/daniebo/Desktop/rama-worktrees/ts7-candidate`, branch `ts7/candidate-p5`, commit `37caa96df`. **Frozen.** Phase 6 reads it. It never moves its HEAD and never edits a file in it (7b.1, frozen guards). |
| `$CAND6` | `/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6`, branch `ts7/candidate-p6`. Cut from the commit in `candidate.commit` of `evidence/phase5/candidate-record.json`. Install state B6. One commit per task. Never merged. Phase 9 removes it. |
| `$PROBE` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe`. Side folder for JSON reports (`json6/`). It holds no install. |
| `$MAIN` | `/home/daniebo/Desktop/reading-advantage-monorepo`. Read only, through `git -C`. No role works in it. |

**State A6.** `HR "cd $ROLE_WT && $PNPM exec tsc --version"`. The check line is `TSC_VERSION=Version 5.9.3`. When it differs, run
`timeout 900 $PNPM install --frozen-lockfile` first.
**State B6.** P6.0 creates `$CAND6` and runs `timeout 1700 $PNPM install --frozen-lockfile`. The check line is `TSC_VERSION=Version 7.0.2`.
A task that edits a manifest runs `--no-frozen-lockfile` first and a `--frozen-lockfile` replay second. The replay proves the lock is complete.

**Isolation.** Save `git -C <dir> diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml` for `$MAIN`, `$ROLE_WT`, and `$CAND` before
the first install of P6.0 and after the last install of P6.7. Each pair must be equal.

### 7b.4 Evidence files, the Phase 6 record, and decision rules

Folder: `evidence/phase6/` under the track folder. Raw logs: `evidence/phase6/raw-logs/`. Patches: `evidence/phase6/patches/`. Scripts:
`evidence/phase6/scripts/`. Every file is new. No evidence file adds a hash field. A key named `sha256`, `checksum`, `digest`, `hash`,
or `md5` fails the tests. A git commit id is repository identity and is allowed. A stored log keeps the head, the tail, and every matching
line (5b.4, item 11).

| File | Task | Content |
| --- | --- | --- |
| `package-record.json` | 0 to 7 | Keys: `schema_version`, `phase_base_sha`, `candidate` (`dir`, `branch`, `base_commit`, `task_commits`), `rows`, `packages`, `owner_items`, `held`, `gates`. Each task adds its own entries. |
| `patches/P6-<n>-<name>.patch` | 0 to 7 | One candidate commit per file, from `git format-patch -1`. |
| `patches/P6-all.patch` | 7 | The cumulative diff from the base commit of `$CAND6` to its last commit. |
| `raw-logs/`, `scripts/` | all | Gate logs (labeled lines) and small helpers. A test never trusts a helper output. It recomputes the value with its own code. |

**`rows`.** Exactly the 10 owned rows. Each row holds `id` (`<package>-<kind>`), `package`, `kind`, `status` (`fixed` or `held`),
`control` (`exit`, `failing`), `candidate` (`exit`, `failing`, `diagnostics`), `fix_class`, `task`, and `log` paths. A `held` row
holds `blocked_by` and `owner_task`. A `held` row at phase close fails the phase (rule R9).

**Closed sets.** `fix_class` is `parser-swap`, `alias`, `lookup`, `config`, `manifest`, `rebuild`, or `none`. `kind` is `types` or
`tests`. The test constant `NON_AST_MEMBERS` is the list of 7a.4, copied from the Phase 5 module.

**Decision rules (tested).**

- **R1 Owned rows.** The row set equals the recompute from `regressions-after.json`. Every row is `fixed`, or `held` with a named
  owner task that has not run yet. A `fixed` row has a candidate log from `$CAND6` with exit 0 (types: `DIAGNOSTICS=0`). A tests row may also be `fixed` with exit 1. This holds when a baseline exception of 7b.7 covers each failing test and its conditions hold (BE-P6-2 for `ai-tests`).
- **R2 One class per consumer.** Each direct `typescript` consumer of the six packages has one class. `parser-swap` means oxc-parser:
  allowed only when no member is in `NON_AST_MEMBERS`, every member maps to a parser node type (found with `rg -F` in the parser type
  file), and the parity corpus agrees (R6). `alias` means `typescript5`: allowed only when the record names the absent member and a probe
  log refutes `parser-swap`. `lookup` means a path read from `typescript/package.json`. `none` is valid only when the consumer does not
  load `typescript` on the candidate and R3 holds.
- **R3 No scope leak.** From the directory of each first-party importer, a bare `typescript` resolves to the root compiler of the
  tree. The only exception is a file under `packages/config/eslint/`, the host of the typescript-eslint pin. A node subprocess that the
  test starts proves it. The probe never resolves from the repository root.
- **R4 Declared dependencies.** A package that imports `oxc-parser`, `esbuild`, or `typescript5` declares it in its own manifest. The
  spec is exact (no range, no `^`) and equals the version of the lock importer. `oxc-parser` is `0.148.0`. `esbuild` is `0.28.1`.
  `typescript5` is `npm:typescript@5.9.3`. The kind is `dependencies` when a non-test file under `src/` that the package `exports`
  entries reach imports it. Otherwise it is `devDependencies`. A task changes no `typescript` spec. The lock gains no package key.
  - **Carried dependency (clarified 2026-12-02).** A dependency that the task record declares may already exist in the package manifest
    at the candidate commit of the previous task. Phase 5 left such entries, for example `typescript5` in `architecture-enforcement`.
    The dependency is then carried. A carried dependency needs no manifest diff and no lock diff.
  - The record spec and kind of a carried dependency equal the manifest at the previous commit. If every declared dependency of a task
    is carried, the lock diff of the task is empty, and R10 applies.
- **R5 Test-edit rule.** An edit of a test file changes only the import line, the helper that walks the syntax tree, and the compiler lookup
  lines. The multiset of `describe`, `it`, and `test` titles stays equal. The migrated file passes on the control too (dual-green).
- **R6 Parity corpus.** Each migrated guard has a corpus of at least 8 cases: 3 positive, 3 negative (comment, string literal,
  template literal), 1 TSX case, 1 syntax-error case. A node script runs the old logic with the compiler of the control and the new logic
  with the parser. It prints `PARITY_CASE=<id> OLD=<v> NEW=<v>`, `PARITY_CASES=<n>`, and `PARITY_AGREE=<n>`. The test starts the script
  itself and requires `n >= 8` and equal counts.
- **R7 No escape.** `escape_added(patch)` finds no `@ts-ignore`, `@ts-nocheck`, `ignoreBuildErrors`, wider `skipLibCheck`, or
  `types: ["*"]`. A `types` list is narrow and names real packages.
- **R8 Dist provenance.** Each tree builds the prerequisite dists with its own compiler from its own source. The gate deletes the
  `dist` folder of each built package first. It prints `DIST_CHECKER_IMPORT=<specifier>` for `activity-tutorial`. The value is `typescript` on the
  control and `oxc-parser` on the candidate. A dist that came from the other tree fails.
- **R9 Closure.** At phase close no row is `held`. A control failure is a named baseline exception (7b.7) or the row is not a regression.
- **R10 Lock scope (clarified 2026-12-02).** A task commit of `$CAND6` changes the lockfile in two ways only. It adds importer entries for
  the dependencies that the task declares, at their exact versions. It changes flag lines on existing keys. A new package key needs a
  name in the record (R4).
  - A task commit that declares no dependency has an empty lock diff. The command `git diff <parent> <commit> -- pnpm-lock.yaml`
    prints nothing and exits 0.
  - P6.2 and P6.7 declare none by design. They are valid with an empty diff, and a non-empty diff fails them. Their record entries
    hold `declared: {}`.
  - Any other task still needs a declared dependency in its record. P6.0 keeps its own rule (no lock change).
  - Update (commit `ef392a8ee`): the guard `test_cand6_lock_scope` now admits an empty `declared` map when the lock diff is empty. It does not
    name P6.2 and P6.7, so it admits any such task. The rule above stays the intent.
  - A carried dependency (R4) leaves the lock diff empty, so R10 applies to it. At the time of the P6.6 amendment the same guard still
    requires each declared dependency line in the manifest diff. It fails on a carried one with `the manifest diff adds no typescript5
    npm:typescript@5.9.3 for architecture-enforcement`. A Red or Green round must change it to admit carried dependencies. The
    amendment edits no test.

### 7b.5 Task contracts

Class names are in 7b.6. Every Red run must fail for at least two reasons: the missing record entry, and the one real defect that the
task names. A guard below that passes at its base is a guard of an earlier fact, and it must be green by name. Package gates use the step
catalog of 7b.6.

#### P6.0 Create the Phase 6 candidate tree and apply the package-scope Phase 3 fixes

Owned rows: none. Class `P6SetupTests`. Real defect at base: the tree does not exist.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_cand6_worktree` | `$CAND6` is a worktree on `ts7/candidate-p6`. It descends from `candidate.commit` of the Phase 5 record. | The branch name differs, or the base is another commit. |
| `test_p5_candidate_unmoved` | `$CAND` HEAD equals `candidate.commit`. `git status --porcelain` there is empty. | A role commits in `$CAND`. |
| `test_g_hunks_exact` | The first `$CAND6` commit equals the hunks of `G1.patch`, `G2.patch`, and `G3.patch` whose path starts with `packages/`. The test compares (path, added lines). A reverse apply of those hunks exits 0. | A hunk is missing or extra, or an `apps/` or `services/` hunk is applied. |
| `test_cand6_root_files` | `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.github/workflows/ci.yml`, and `turbo.json` equal the Phase 5 candidate. | Any root file differs. |
| `test_cand6_compilers` | The set of `(owner, version)` pairs of `typescript` in `$CAND6` equals the set in `$CAND`. `TSC_VERSION=Version 7.0.2` and `FROZEN_EXIT=0` are in the log. | A new compiler instance appears. |

Gate: `P6.0-install` on `$CAND6`, `P6.0-ctl` on `$ROLE_WT`. Done when each guard passes and each log is newer than its commit.

#### P6.1 config

Owned row: `config-tests`. Class `P6ConfigTests`. Real defect at base: the `wave2` guard imports bare `typescript` (scope leak, fact 8)
and `oxc-parser` is undeclared.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_config_class` | The consumer class is `parser-swap`. Class `none` is refused: the row would pass on 5.9.3 by the leak. No file under `packages/config` outside `node_modules` and `eslint/` imports `typescript`. | The file keeps the import, or the record says `none`. |
| `test_config_members_mapped` | Each member of the guard (recomputed with `js_api_members`) maps to a parser node type. `rg` exit 2 fails (A14). | A member has no map entry. |
| `test_config_parity` | R6 for the console-call detector. The corpus includes `console.error(x)`, an optional call, and the same text in a comment, a string, and a template. | The new walk reports a different verdict. |
| `test_config_declared` | R4: `oxc-parser` `0.148.0` in `devDependencies`. | A caret range, or no entry. |
| `test_config_pin_intact` | After the manifest edit the resolution from `packages/config/eslint` is 5.9.3 with `typescript-eslint` 8.61.0. From `apps/science-advantage` it is 7.0.2. Gate N1 passes on the candidate by test name against a fresh control run. | The edit moves the host copy (hoisting). |
| `test_config_no_types_script` | The manifest has no `check-types` script. The record says `absent`. | The record claims a type run. |

Gate: `P6.1-tests`, `P6.1-res`, `P6.1-parity`, `P6.1-n1` (the N1 job of `evidence/phase5/scripts/n-job.sh` on both trees; the script of `$ROLE_WT` takes the
tree as its second argument, and `P5_JSON_DIR` and `P5_TREE_TAG` point to `$PROBE/json6` and the tree tag). Done when the row is `fixed` and
the candidate test titles equal the control titles.

#### P6.2 ai

Owned row: `ai-tests`. Class `P6AiTests`. Real defect at base: `packageRequire.resolve("typescript/bin/tsc")` throws on the candidate.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_ai_lookup` | The edit resolves `typescript/package.json`, reads `bin.tsc`, and joins the two. The rest of the test stays: `execFile`, `["--noEmit"]`, `cwd: PKG_ROOT`, `toBe(0)`. | The edit drops the exit assertion, or reads a path outside the package. |
| `test_ai_compiler_is_tree_root` | A node subprocess from `packages/ai/src/__tests__` resolves the compiler to the tree root: 5.9.3 on the control, 7.0.2 on the candidate. | The lookup finds a copy in another place. |
| `test_ai_seeded_error` | The gate runs the same lookup and the same command on a scratch tsconfig outside the repository. The scratch file has one type error. The exit code is non-zero and `AI_TSC_VERSION=Version <v>` matches the tree. | The command exits 0 on an error file (a vacuous compiler call, A4). |
| `test_ai_types_and_tests` | `check-types` exits 0 with `DIAGNOSTICS=0` on both trees. The test failure set is a subset of the control set. The control set holds at most BE-P6-2. The Task 4 test passes. | A sibling test that passes on the control fails. |

Gate: `P6.2-types`, `P6.2-tests`, `P6.2-seeded`. No manifest change, so the lock diff of the P6.2 commit is empty (R10). The `P6.2-tests`
job may exit 1 on both trees under BE-P6-2 (7b.7). Done when the row is `fixed`.

#### P6.3 domain

Owned rows: `domain-tests` and `domain-types`. Class `P6DomainTests`. Real defects at base: `esbuild` is undeclared, and the integration row
is unproven.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_domain_declared` | R4: `esbuild` `0.28.1`. The kind is `devDependencies` only when the closure from the `exports` entries does not reach `print/sync.ts` (the test recomputes the closure). | The kind is wrong, or the spec is a range. |
| `test_domain_prebuild` | The `P6.3-prebuild` log of each tree exits 0 and carries `DIST_CHECKER_IMPORT` of R8. | The control dist comes from the candidate, or a prebuild exits non-zero. |
| `test_domain_rows` | `check-types` exits 0 with `DIAGNOSTICS=0`. The candidate failure set is a subset of the control set. `sync-print-kit`, `mastery-persistence-public-api`, and the two root `security-upgrade` adversarial files pass. | A control-green test fails on the candidate. |
| `test_domain_integration_row` | `activity-drizzle-integration` passes on the candidate. Or it fails only because the `activity-tutorial` prerequisite build fails on the candidate. Then the row is `held` with `blocked_by` `P6.5`. P6.5 must rerun it (`test_domain_row_closed`). | The test fails and the record claims `fixed`. |
| `test_domain_no_second_compiler` | The compiler of `packages/domain` resolves to the root version. `esbuild` resolves to 0.28.1. | A copy of `typescript` appears below `packages/domain`. |

Gate: `P6.3-prebuild`, `P6.3-types`, `P6.3-tests`, `P6.3-root-tests` (the second step of N3), `P6.3-res`. A closure package that fails to build
on the candidate is a new finding. The status is `blocked`. Do not skip it and do not add an escape. Done when both rows are `fixed`,
or one is `held` with the owner task named.

#### P6.4 activity-react

Owned rows: `activity-react-tests` and `activity-react-types`. Class `P6ActivityReactTests`. Real defect at base: two tests fail and type
diagnostics remain, all from `package-boundaries.test.ts`.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_ar_class` | The default class is `parser-swap`. The JSDoc detector maps `getJSDocCommentsAndTags` to the parser comment list. If the parity corpus (R6) disagrees on a JSDoc case, the class is `alias`: the record names `getJSDocCommentsAndTags` and holds the probe log. The manifest then declares `typescript5` as a `devDependencies` entry. | The class is `alias` with no refutation log. |
| `test_ar_parity_jsdoc` | The corpus adds six cases. They are: a documented export, an undocumented export, a plain block comment, a line comment, a JSDoc separated by code, and a JSDoc above `export default`. | The new detector accepts an undocumented export. |
| `test_ar_declared` | R4 for the chosen class: `oxc-parser` `0.148.0`, or `typescript5` `npm:typescript@5.9.3`. | The manifest holds both without a reason. |
| `test_ar_rows` | `check-types` (`tsc --noEmit -p tsconfig.test.json`) exits 0 with `DIAGNOSTICS=0`. Both tests pass. Dual-green on the control. | A test title is missing or renamed. |
| `test_ar_prebuild` | R8 holds for `activity-runtime` and `practice-core`. | A dist from the other tree. |

Gate: `P6.4-prebuild`, `P6.4-types`, `P6.4-tests`, `P6.4-parity`, `P6.4-res`, `P6.4-lint` (eslint JSON on the edited file on both trees;
the (rule, line) set of the candidate is a subset of the control set). Done when both rows are `fixed`.

#### P6.5 activity-tutorial

Owned rows: `activity-tutorial-tests` and `activity-tutorial-types`. Class `P6ActivityTutorialTests`. Real defects at base: `oxc-parser` is undeclared, `typescript` is still a
runtime dependency, and the type row is unproven.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_at_declared` | R4: `oxc-parser` `0.148.0` in `dependencies`. The entry `typescript` is gone from `dependencies` when no non-test `src/` file imports it (recompute with `rg -l`). | The runtime dependency stays with no importer. |
| `test_at_parity` | R6 for the object-shape and function-result checks. Parameter cases: plain, default value, rest, optional, destructured, invalid. | One case gives a different verdict. |
| `test_at_dist_probe` | After `build`, `node --input-type=module` imports `dist/checker.js` and checks one fixture. The log holds `DIST_CHECKER_IMPORT=oxc-parser` and `DIST_LOAD_OK=1`. | The plain Node load fails (an ESM and CJS interop gap that vitest hides). |
| `test_at_exports_equal` | The set of exported names of `dist/checker.d.ts` and `dist/index.d.ts` is equal on both trees (`DTS_EXPORTS_EQUAL=1`). | A name appears or disappears. |
| `test_at_rows` | `check-types` exits 0 with `DIAGNOSTICS=0`. The three `protocol` tests pass. | A control-green test fails. |
| `test_domain_row_closed` | The candidate run of `activity-drizzle-integration` (after the `activity-tutorial` build) passes. A `held` row of P6.3 becomes `fixed` here. | The row stays `held`. |
| `test_at_consumers_listed` | The record lists each app that depends on `@reading-advantage/domain` or `@reading-advantage/activity-tutorial` (recompute from manifests). Each is an input of Phase 7: the `next build` must load `oxc-parser`. | The list is empty or short. |

Gate: `P6.5-types`, `P6.5-build`, `P6.5-dist-probe`, `P6.5-tests`, `P6.5-parity`, `P6.5-domain-int`, `P6.5-res`, `P6.5-lint`. Done when both rows
are `fixed` and no P6.3 row is `held`.

#### P6.6 architecture-enforcement

Owned rows: `architecture-enforcement-tests` and `architecture-enforcement-types`. Class `P6ArchitectureTests`. Real defects at base: the cost test
mocks `typescript` while the analyzer imports `typescript5`, the `node` types are missing, and the hash pins may be stale.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_ae_cost_mock_follows_analyzer` | The specifier of `vi.mock(...)`, `importOriginal<typeof import(...)>`, and `import ts` in `architecture-analyzer-cost.test.ts` equals the specifier of `import ts` in `analyzer.ts`. The walk-count seam (`seams.walkCounts`) holds at least one entry after the run (A4). | The mock points at another module. The test then passes with an empty counter. |
| `test_ae_types_narrow` | `tsconfig.json` sets `"types": ["node"]` and nothing wider. `check-types` exits 0 with `DIAGNOSTICS=0`. The manifest declares no new `@types` package (decision row 48). | `types: ["*"]`, or any escape of R7. |
| `test_ae_alias_declared` | `typescript5` `npm:typescript@5.9.3` is in `dependencies`. `typescript` is unchanged. The alias is carried from Phase 5: the P6.6 commit has no manifest diff and no lock diff for it (R4, R10). | The alias is missing or moved, or the P6.6 commit changes the manifest or the lock. |
| `test_ae_full_suite` | The full suite of the package runs on both trees. The candidate failure set is a subset of the control set. The control set holds at most the baseline exceptions BE-P6-1 and BE-P6-3. | A test fails on the candidate only. |
| `test_ae_pin_scope` | See decision gate G6.0 below. The manifest diff is exactly the three scalar lines of G6.0. The pin tests pass. | A new field, a wider path list, an edit of `V2_*_PATHS`, a fourth changed line, or a changed input snapshot pin or report hash. |
| `test_ae_tsx_load` | `tsx` loads `src/analyzer.ts` from the package root. The log holds `ANALYZER_LOAD_OK=1` and `ANALYZER_COMPILER_VERSION=5.9.3`. | The CI entry cannot resolve `typescript5`. |
| `test_ae_backend_consumer` | `packages/backend/src/jobs/__tests__/durable-job-architecture.red.test.ts` (an indirect importer) fails on the candidate only with names that also fail on the control. | A new failing name. |

**Decision gate G6.0 (decided 2026-12-02; it replaces the earlier default where the two conflict).** The two edited analyzer files are in the
implementation-tree pin, so a pin test may fail on the candidate. Green first records which pin errors occur (the four messages named in
`architecture-ci-input-pin.test.ts`). The repository command `pin:refresh` writes four pins together: the implementation tree, the
implementation-and-test tree, the input snapshot, and the report hashes. It cannot refresh only the tree pins. The orchestrator decided
as follows (reversible).

- P6.6 writes only two existing fields of the v2 manifest: `analyzerImplementationTreeSha256` and `implementationAndTestTreeSha256`. It
  computes each value with the repository's own tree function (`reconciliation-manifest.ts`: the `V2Sync` forms). Each value equals the
  value in the preview of the repository command.
- P6.6 recomputes the existing field `reviewSubjectSha256` with the repository function
  `computeAnalyzerReconciliationReviewSubjectSha256`. Review A recomputes it again and compares.
- P6.6 runs no `--acknowledge`. It adds no field, no wider path list, and no new hash field.
- The input snapshot pin (`analyzerInputSnapshotSha256`) and the report hashes (`reportSha256s`) stay unchanged. The report hashes go with the
  full `architecture:check` in Phase 8. Phase 9 refreshes the input snapshot pin once.
- The record names three scalar lines as the only manifest diff, one for each of the three fields above. A fourth changed line fails
  `test_ae_pin_scope`.
- If a repository function needs a new review or acceptance field, a wider path list, or a new hash field, stop. Status `blocked`.
  AGENTS.md says to explain a new hash before the work. The `held` rows then name `owner_task` `orchestrator`.

After the refresh, the `P6.6-pin` probe prints `PIN_IMPL_TREE_MATCH=1` and `PIN_IMPL_AND_TEST_MATCH=1`. It may print `PIN_INPUT_SNAPSHOT_MATCH=0` with
the one pin error `Analyzer input snapshot hash does not match current bytes`. Phase 9 owns that mismatch, so it does not fail P6.6. Any other
pin error fails the gate.

| G6.0 falsification (run on a scratch copy) | Guard that fails |
| --- | --- |
| A fourth line of the manifest changes. | `test_ae_pin_scope` |
| The manifest gains a field, or a path list gets wider. | `test_ae_pin_scope` |
| The input snapshot pin or a report hash changes. An `--acknowledge` run of the repository command does this. | `test_ae_pin_scope` |
| A tree pin differs from the repository function value. | `P6.6-pin` (`PIN_IMPL_TREE_MATCH=0` or `PIN_IMPL_AND_TEST_MATCH=0`) |
| The `reviewSubjectSha256` value differs from the repository function. | Review A recompute |

Gate: `P6.6-types`, `P6.6-tests` (cap 1500 s, shard if needed), `P6.6-pin` (a `tsx` probe that recomputes both tree pins and prints
`PIN_IMPL_TREE_MATCH=<0|1>` and `PIN_IMPL_AND_TEST_MATCH=<0|1>`), `P6.6-tsx-load`, `P6.6-res`, `P6.6-lint`, `P6.6-backend-consumer`.
The full repository `architecture:check` needs a package build first (`ci.yml:207-210`). Phase 8 owns it. The report-hash pin goes with it.

#### P6.7 watch_dts (Phase 5 owner item)

Owned rows: none. Class `P6WatchDtsTests`. Real defect at base: the `watch_dts` rows of `packages/utils` and `packages/ui` are `deferred` with `owner_phase`
`phase-6`.

Default: fold the two scripts into one `dev` script with the tsup option `--onSuccess "tsc -p tsconfig.build.json --emitDeclarationOnly"`.
Remove `dev:dts`. No new dependency.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_watch_folded_or_owned` | Status `folded`: the `dev` script holds `--watch` and `--onSuccess` and `tsc`, no `dev:dts` script exists, and the log holds `WATCH_FOLD_OK=1` for both packages. Status `deferred`: the log holds `WATCH_FOLD_OK=0`, and `owner_phase` is `phase-9`. | A row is `deferred` with owner `phase-6`. The phase cannot defer to itself. |
| `test_watch_probe_live` | The probe starts `pnpm run dev`, waits for `dist/index.js` and `dist/index.d.ts`, touches one source file, and sees the declaration time advance. It stops the process group. | The probe never started the script, or the declaration time did not advance. |
| `test_watch_build_equal` | `build` still emits `dist/index.d.ts` for both packages. | The edit changes `build`. |

Gate: `P6.7-probe` on `$CAND6`. The default adds no dependency, so the lock diff of the P6.7 commit is empty (R10). After this task the
orchestrator runs the closeout of 7b.6.

### 7b.6 Commands and gates

```
HR() { HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 \
  bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "$1"; }
PNPM="corepack pnpm@11.8.0"
M6=measure.tests.test_typescript7_native_migration_phase6_packages
M5=measure.tests.test_typescript7_native_migration_phase5_tooling
ROLE_WT=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
CAND=/home/daniebo/Desktop/rama-worktrees/ts7-candidate
CAND6=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6
PROBE=/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe
T6() { cd "$ROLE_WT" && PYTHONDONTWRITEBYTECODE=1 P6_PHASE_BASE=<phase_base_sha> P6_CTRL_DIR="$ROLE_WT" \
       P6_CAND_DIR="$CAND6" P6_P5_CAND_DIR="$CAND" P6_PROBE_DIR="$PROBE" P6_GREEN_COMMITS="<shas>" \
       python3 -m unittest -v "$@"; }
L6="$M6.P6CommonTests $M6.P6ScopeTests"
```

Red writes one new file: `measure/tests/test_typescript7_native_migration_phase6_packages.py`. It uses the Python standard library only. It adds no
dependency and no hash. It does not edit the Phase 1, 2, 3, or 5 modules. It may import or copy their pure helpers (`js_api_members`,
`escape_added`, `typescript_resolutions`, `yaml_block`, `track_dir_resolve`). It resolves the track folder with `track_dir_resolve` (A9). A missing evidence
file or tree makes a test call `self.fail(...)`. A test never skips and never raises (A4). A test that needs `P6_CTRL_DIR`, `P6_CAND_DIR`,
or `P6_P5_CAND_DIR` fails when the directory is unset or not installed.

Classes. `P6CommonTests` (helpers, role-branch root freeze, `test_p5_candidate_unmoved`) is green at base and stays green. `P6ScopeTests` is red while
`P6_GREEN_COMMITS` is unset. One class for each task: `P6SetupTests`, `P6ConfigTests`, `P6AiTests`, `P6DomainTests`, `P6ActivityReactTests`,
`P6ActivityTutorialTests`, `P6ArchitectureTests`, `P6WatchDtsTests`. `P6PhaseTests` holds the closeout checks. `P6ScopeTests` also holds
`test_green_commits_scope`: a role-branch commit touches only `evidence/phase6/**`, the Phase 6 test module, `plan.md`, `measure/runs/<track>/**`,
and `measure/tech-debt.md`. It touches no product file, manifest, lock, `tsconfig`, CI file, or `turbo.json`.

| Step | Command | Expected result |
| --- | --- | --- |
| Task `n` Red | `T6 $L6 <classes of tasks 0 to n>` | Exit non-zero. `FAILED (failures=N)` with no `errors=` part. `N` is a labeled integer (A3). The class of task `n` fails. Earlier classes and `P6CommonTests` pass by name. |
| Task `n` Green | The Red command again, then the gates of task `n` | Exit 0, and each gate exits as its row says. |
| Phase closeout | The closeout list below | Each log is newer than its commit. No gate reuses an older log. |

**Step catalog.** `X` is the tree directory. `$ROLE_WT` is the control. `$CAND6` is the candidate. Every job runs under `HR` through a
gate script that prints `GATE`, `CMD`, `START_EPOCH`, `HEAVY_RUN_ACTIVE`, `HEAVY_PRIORITY`, `TREE_DIR`, `EXIT`, and `ELAPSED_S`. Every
job sets `CI=1` and `TURBO_CONCURRENCY=1`. Vitest JSON reports go to `$PROBE/json6/`. One job runs under 1500 s. A job that needs more splits with
`vitest --shard=<i>/<n>`, and the comparison unions the shards.

| Step | Directory | Command | Labels |
| --- | --- | --- | --- |
| `<n>-prebuild` | `X` | `timeout 1700 $PNPM --workspace-concurrency=1 --filter '<pkg>^...' run --if-present build`. The job first removes `dist` of each package it builds. | `PREBUILD_EXIT=`, `DIST_CHECKER_IMPORT=` |
| `<n>-types` | `X/packages/<dir>` | `timeout 600 $PNPM run check-types` | `TYPES_EXIT=`, `DIAGNOSTICS=` (count of `error TS` lines), every `error TS` line kept |
| `<n>-tests` | `X/packages/<dir>` | `timeout <cap> $PNPM exec vitest run --maxWorkers=1 --reporter=default --reporter=json --outputFile.json=<abs>`. Caps: config 300, ai 600, activity-* 600, domain 1500, architecture-enforcement 1500. | `Test Files`, `Tests` lines, JSON report |
| `<n>-res` | `X` | A node subprocess from each recorded origin directory. | `RESOLVED_<spec>_<dir>=<version>` |
| `<n>-parity` | `X` | `node evidence/phase6/scripts/parity-<pkg>.js` on both trees. | `PARITY_CASES=`, `PARITY_AGREE=` |
| `<n>-lint` | `X/packages/<dir>` | `timeout 300 $PNPM exec eslint --format json <edited files>` | `LINT_ERRORS=`, rule and line pairs |

Package directories: `config`, `ai`, `domain`, `activity-react`, `activity-tutorial`, `architecture-enforcement`. The prebuild filters are
`@reading-advantage/domain^...` and `@reading-advantage/activity-react^...`. The prebuild of the control tree runs before its first domain gate. A gate that
does not apply to a package is absent from its task row. The record says so (A4).

**Compare rule.** The control gate runs first. A control gate that fails sets `control_red` and lists the failing names. The
candidate must pass every test that passes in the control. A candidate failure set must be a subset of the control failure set. Compare by
test file and test name, never by count (A7). A control failure that is not a baseline exception of 7b.7 makes the row not a
regression: the record says `control-red` and the row stays out of the done count. A test that fails on the candidate and passes in the control gets one rerun
before it counts (load policy of 5c.10: `MAX_LOAD1` 6, wait cap 60 s).

**Empty failing lists (clarified 2026-12-02).** A gate whose suite passes on both trees records empty failing lists. That is valid and
needs no exception. The record shows exit 0 and a labeled `Tests  <p> passed` line with `p` of at least 1 on each tree. An empty list
with a non-zero exit is an aborted run, and it fails (A4).

**Closeout (after P6.7).** The orchestrator runs the list in this order. Green produces the logs. Each log is newer than the last commit of `$CAND6`.

1. Fresh `<n>-types` and `<n>-tests` of the six packages on `$CAND6`. Control logs stay valid only when `git diff --quiet <phase base> HEAD --
   packages apps services tests package.json pnpm-workspace.yaml pnpm-lock.yaml .github turbo.json` exits 0 on `$ROLE_WT`.
2. The Phase 5 narrow gates N1, N2, N3, N5, and N7 on `$CAND6`, with the job bodies of `evidence/phase5/scripts/n-job.sh`. N4 and N6 run only when the lock importer diff
   for `apps/marketing`, `apps/reading-advantage`, or `apps/advantage-games` is not empty. The record names the skip and its proof.
3. `timeout 900 $PNPM install --frozen-lockfile` on `$CAND6`, then the lock scan (added and removed package keys, install scripts, binaries). The expected
   result is "no new key".
4. The map of `(owner, version)` pairs of `typescript` equals the Phase 5 map. The resolution of each Phase 5 pin row still holds.
5. H2 on `$ROLE_WT` under the rule of 7a.13 and BE-1, with `P6_PHASE_BASE` as the base.
6. The last Phase 5 Green command (`$M5` classes `P5HelperTests`, `P5ScopeTests`, `P5RootFreezeTests`, `P5DecisionTests`, `P5CandidateTests`,
   `P5R3GapTests`, `P5R3GuardProofTests`), with the `P5_PHASE_BASE` and `P5_GREEN_COMMITS` values of the Phase 5 closeout. Exit 0. It proves that Phase 6
   broke no Phase 5 fact.
7. The Phase 6 module: `T6 $L6 <all classes> $M6.P6PhaseTests`, exit 0.

**What the per-task gates leave out.** They run no `turbo` command, no aggregate `lint`, `test`, `check-types`, or `build`, and no repository-wide
`architecture:check`. Phase 8 and Phase 9 own those runs. The residual risk goes in the handoff.

### 7b.7 Baseline exceptions and intentionally red tests

| Item | Rule |
| --- | --- |
| BE-1 (gate H2) | The `image-size 2.` row carries over unchanged from 7a.13. H2 runs on `$ROLE_WT` only. The pass rule and the six conditions apply with `P6_PHASE_BASE`. |
| BE-P6-1 | Test: `architecture reconciliation CLI > exercises repository discovery and the production default boundaries` in `architecture-reconciliation-cli.test.ts`. Identifier: the assertion text `to match /reading-advantage-monorepo$/` and the worktree path in the received value. Cause: a worktree directory name. Both `$ROLE_WT` and `$CAND6` fail it. The file is in the pinned reconciliation tree, so Phase 6 does not edit it. It applies only when the control run shows the failure with this identifier. The candidate must fail with the same identifier and no other name. Owner: architecture-enforcement maintenance, outside TS7. |
| BE-P6-2 | The `ai` package suite (`P6.2-tests`) may exit non-zero on both trees when its only failing test is the 50-line cap test of `tech-debt.md`. The message must be the same on both trees. Any other failure, or a difference between the trees, fails the gate. Owner: tech-debt registry maintenance, outside TS7. Details below the table. |
| BE-P6-3 | The `architecture-enforcement` suite (`P6.6-tests`) may fail on both trees the test `architecture-v2-route-14d.test.ts > preview_stages_current_delta_and_rebinds_four_files`, when the failure line is identical on both trees. Any other failure (besides BE-P6-1), or a difference between the trees, fails the gate. Owner: the analyzer report-hash and input pin refresh (Phase 8 and Phase 9). Details below the table. |
| Control failures | A control failure at the phase base needs its exact message lines in the record. It is then a named exception for that package only. No exception covers a test that passes in the control. |
| Held rows | `held` is a record state with a named owner task. It is never an exception at phase close (rule R9). |
| Phase 7 rows | The 8 app rows stay red on the candidate. Phase 6 claims none of them. |
| Pre-existing rows | The four identical-baseline rows (backend, codecamp-knowledge, mastery-runtime-compat, science-advantage) are not run, except the one backend file of `test_ae_backend_consumer`. |
| Version guard | `tests/security-upgrade-version-guard.test.ts` is red on `$CAND6` by design (it pins `typescript: 5.9.3`). Phase 6 never runs it there. Phase 9 updates it. |
| Phase 2 module | The five known-red names stay red. No Phase 6 gate runs that module. |

**BE-P6-2 detail (orchestrator decision of 2026-12-02, record-only; the PM can reverse it).**

| Field | Value |
| --- | --- |
| Gate | `P6.2-tests`, and every later run of the `ai` package suite (the closeout run of 7b.6, step 1). |
| Failing test | Console form: `src/__tests__/phase-10-closeout.test.ts > Phase 10 — Task 1: tech-debt.md marks F-101 + F-202 Resolved by this track > tech-debt.md stays at or below the 50-line bounded-memory cap`. The test file is `packages/ai/src/__tests__/phase-10-closeout.test.ts`. |
| Identifier | The failure line that starts `AssertionError: tech-debt.md is <n> lines; the file's own header caps it at 50`. The value `<n>` is the same on both trees. |
| Cause | The test counts the lines of `measure/tech-debt.md` in its own tree. It has no link to the compiler. The test expects at most 51 counted lines. |
| Observation at amendment time | `P6.2-tests-control.log` and `P6.2-tests-candidate.log` each show one failed test and the same message. `<n>` is 56 in both, because the test counts with `split` and `wc -l` gives 55. `measure/tech-debt.md` is identical in both trees. These values are a record, not a required count. |
| Owner of the fix | Tech-debt registry maintenance, outside TS7. Phase 6 edits no `tech-debt.md` row to clear this test. |

**BE-P6-2 pass rule.** The `P6.2-tests` job may exit 1. It passes when all five conditions hold. Any other result fails the gate.

- The failing set of each tree holds one test. It equals the failing test of the table by file and by name. The set comes from the `FAIL`
  lines of the log, or from the JSON entries whose status is not `passed`.
- The failure message of the control and the failure message of the candidate carry the identifier line with the same `<n>`. The two
  trees show the same test name and the same message text.
- The labeled lines `Tests  <f> failed | <p> passed | <s> skipped (<t>)` give `f` equal to 1 and `p` of at least 1 on each tree. The gate pins
  no value for `p` or `t`.
- The passed set of the candidate holds the Task 4 build smoke test of `phase-0-setup.test.ts` (`pnpm -F @reading-advantage/ai build`
  succeeds with no tsc errors). It is the regression of the `ai-tests` row. BE-P6-2 never covers it.
- The compare rule of 7b.6 holds for every other test: each test that passes in the control passes on the candidate.

BE-P6-2 stops when the control run passes plain, or when the identifier differs. A suite that passes plain needs no exception. The count
`<n>` ties the exception to the file in each tree. An edit of `measure/tech-debt.md` in one tree changes `<n>` there, and the exception
then fails. The orchestrator decides what follows.

| Falsification (run on a scratch copy) | `P6.2-tests` result |
| --- | --- |
| A second test fails on either tree. | Fail |
| The failing test is another test of the file, for example the `lessons-learned.md` cap test. | Fail |
| The control and the candidate show the same test but a different `<n>`. | Fail |
| The candidate fails the cap test and the control passes it. | Fail |
| The suite exits 1 and the log names no failing test (an aborted run). | Fail |
| The Task 4 build smoke test is absent from the passed set of the candidate. | Fail |

**Defenses.**

| ID | Defense for BE-P6-2 and R10 |
| --- | --- |
| A3 | Parse the labeled lines `Tests  <f> failed ...` and the identifier line with `<n>`. Never match a bare digit. |
| A4 | The exception needs one passed test and the Task 4 test in the passed set. An empty or aborted run fails. An empty lock diff is valid only for a task with `declared: {}`. |
| A5 | The acceptance role recomputes each failing set and each lock diff from fresh logs and `git`. It never copies the observation. |
| A6 | A record says "`P6.2-tests` passed under baseline exception BE-P6-2". It never says "passed". |
| A7 | Compare by test file, test name, and the identifier line. Never compare by count. |

**BE-P6-3 detail (orchestrator decision of 2026-12-02, record-only; the PM can reverse it).**

| Field | Value |
| --- | --- |
| Gate | `P6.6-tests`, and every later run of the `architecture-enforcement` suite (the closeout run of 7b.6, step 1). |
| Failing test | Console form: `src/__tests__/architecture-v2-route-14d.test.ts > v2 four-file reconcile route (41e320d9d) > preview_stages_current_delta_and_rebinds_four_files`. The test file is `packages/architecture-enforcement/src/__tests__/architecture-v2-route-14d.test.ts`. |
| Identifier | The failure line `Error: Architecture reconciliation preview found analyzer errors`. The test name and this line are the same on both trees. |
| Cause | The preview of the reconciliation reports `status === "analysis-error"` and throws. The control tree fails it too, so the failure exists before any TypeScript 7 edit. The orchestrator reads the cause as the input snapshot pin and the report hashes, which G6.0 leaves unchanged. No test here proves that reading. The owner phase proves it when it refreshes them. |
| Observation at amendment time | `P6.6-tests-control.log` and `P6.6-tests-candidate.log` each show two failed tests: BE-P6-1 and this test. The two failure blocks of this test are identical (name, message line, and frames). These values are a record, not a required count. |
| Owner of the fix | The analyzer report-hash and input pin refresh. Phase 8 refreshes the report hashes with the full `architecture:check`. Phase 9 refreshes the input snapshot pin. Phase 6 edits neither. |

**BE-P6-3 pass rule.** The `P6.6-tests` job may exit 1. It passes when all five conditions hold. Any other result fails the gate.

- The failing set of each tree holds only tests that a baseline exception covers: the BE-P6-1 test and the BE-P6-3 test. Each exception
  keeps its own conditions. The sets of the two trees are equal by file and by name.
- The BE-P6-3 test fails on both trees or on neither. When it fails, the failure line is identical on both trees. A failure on one tree
  only is a tree difference, and it fails the gate.
- The labeled lines `Tests  <f> failed | <p> passed (<t>)` give `f` equal to the size of the failing set and `p` of at least 1 on each tree.
  The gate pins no value for `f`, `p`, or `t`.
- The passed set of the candidate holds the cost test `architecture-analyzer-cost.test.ts` and the pin tests of G6.0
  (`architecture-ci-input-pin.test.ts`). They are the proof of the row. BE-P6-3 never covers them.
- The compare rule of 7b.6 holds for every other test: each test that passes in the control passes on the candidate.

BE-P6-3 stops when the control run passes plain, or when the failure line differs. After the Phase 8 and Phase 9 refreshes, the test must pass
plain, and the exception ends.

| Falsification (run on a scratch copy) | `P6.6-tests` result |
| --- | --- |
| A third test fails on either tree, besides the BE-P6-1 test and the BE-P6-3 test. | Fail |
| The BE-P6-3 test fails on one tree only. | Fail |
| The BE-P6-3 test fails on both trees with a different message line. | Fail |
| The suite exits 1 and the log names no failing test (an aborted run). | Fail |
| The cost test or a pin test of G6.0 is absent from the passed set of the candidate. | Fail |
| The BE-P6-1 test fails with another identifier. | Fail |

| ID | Defense for G6.0, BE-P6-3, R4, and the empty-list rule |
| --- | --- |
| A3 | Parse the labeled lines `Tests  <f> failed ...`, `PIN_IMPL_TREE_MATCH=`, `PIN_IMPL_AND_TEST_MATCH=`, and `PIN_INPUT_SNAPSHOT_MATCH=`. Never match a bare digit. |
| A4 | The exception needs a passed set that holds the cost test and the pin tests. An empty failing list is valid only with exit 0 and `p` of at least 1. An empty list with exit 1 fails. |
| A5 | The acceptance role recomputes the failing sets, the manifest diff, and the three tree and subject values from fresh logs and from the repository functions. It never copies an observation. |
| A6 | A record says "`P6.6-tests` passed under baseline exceptions BE-P6-1 and BE-P6-3". It never says "passed". It never says that the analyzer pins are refreshed: two of them are not. |
| A7 | Compare by test file, test name, and failure line. Never compare by count. |

### 7b.8 Artifact tests, live behavior, and guardrails

- **Artifact tests.** The Python guards read JSON records, logs, manifests, patches, and the lockfile. They prove that a record is complete and
  equals a recompute. They never replace a live gate.
- **Live behavior tests.** The package type checks, the package suites, the prerequisite builds, the `dist` probe of P6.5, the parity scripts, the `tsx` load,
  the resolution probes, the watch probe, and the frozen replay install.
- **Mocks.** None in the gates. Each gate runs the real tool. The parity corpus is a set of source strings in a script.
- **Architecture guardrails.** AGENTS.md says no framework upgrade without a migration task and review. This track is that task. The dependency order `db`
  to `auth` to `types` to `domain` to `api` stays. Phase 6 adds no transport, no provider SDK, and no runtime behavior. Its new dependencies are two
  build-time parsers (`oxc-parser`, `esbuild`).
- **Hashing policy.** Add no new hash field. The pin refresh of P6.6 edits existing fields only (decision gate G6.0).
- **Changed-contract risks.** Seven risks apply. Each has its own guard or rule.

  1. A tool-local pin leaks into first-party code. Guard: R3 and `test_config_class`.
  2. A guard that changes its parser can become vacuous. Guards: R5, R6, and the dual-green run.
  3. A mock follows a module name. When the importer moves to `typescript5`, a spy on `typescript` sees nothing. Guard: `test_ae_cost_mock_follows_analyzer`.
  4. A dist built by one compiler feeds the tests of the other tree. Guard: R8.
  5. `oxc-parser` is a native module. A Next server bundle may need it as an external package. Phase 7 owns the proof (`test_at_consumers_listed`).
  6. Edits of hashed files make the analyzer pins stale. Guard: `test_ae_pin_scope`.
  7. A manifest edit inside a pinned scope can move the hoisted copy. Guards: `test_config_pin_intact` and the resolution map of the closeout.

### 7b.9 Adversarial attacks (narrow, run once after P6.7)

Each attack runs on a scratch copy and is never committed. The adversarial role reports the guard that failed.

| # | Attack | Guard that must fail |
| --- | --- | --- |
| 1 | Commit in `$CAND`, or move its HEAD | `test_p5_candidate_unmoved`, `P5CandidateTests.test_candidate_worktree_and_commit` |
| 2 | Drop the `@reading-advantage/config>typescript` selector on `$CAND6` | `test_config_pin_intact`, the closeout resolution map |
| 3 | Add `import ts from "typescript"` to a file in `packages/config/src` | `test_config_class` (R3) |
| 4 | Make a migrated detector return an empty list | `test_config_parity`, `test_ar_parity_jsdoc`, `test_at_parity` |
| 5 | Point the `vi.mock` of the cost test back at `typescript` | `test_ae_cost_mock_follows_analyzer` |
| 6 | Set `types: ["*"]`, or widen `skipLibCheck`, in a tsconfig of the six packages | `test_ae_types_narrow`, rule R7 |
| 7 | Declare `esbuild` as `^0.28.1`, or with another version | `test_domain_declared` (R4) |
| 8 | Add a new field to the v2 manifest, or add a path to `V2_ANALYZER_IMPLEMENTATION_PATHS` | `test_ae_pin_scope` |
| 9 | Relabel a control log as a candidate proof | `test_gate_entries_valid`, the `TREE_DIR` label check |

### 7b.10 Anti-pattern coverage for Phase 6

| ID | Defense in this phase |
| --- | --- |
| A3 | Parse labeled values only: `TYPES_EXIT=`, `DIAGNOSTICS=`, `PARITY_AGREE=`, `PIN_IMPL_TREE_MATCH=`, `Test Files  <n> passed`, `WATCH_FOLD_OK=`. A version string alone, such as `5.9.3`, is never a match. |
| A4 | Each check has a non-zero minimum. The minimums are: 10 owned rows, 8 parity cases, one consumer per package, one title per test file, and one walk count in the cost seam. A missing tree fails and never skips. A `none` class or a `held` row needs a named reason. |
| A5 | A test recomputes rows, importers, members, closures, resolution, dist origin, and pins from source and from fresh node subprocesses. A markdown summary and the Phase 3 data are never inputs. |
| A6 | `plan.md` says "fixed" or "verified" only after the gate of that task exits 0. Phase 6 never says that TypeScript 7 is live or the default. The root stays on 5.9.3 until Phase 9. |
| A7 | Gates compare by test file and test name. The importer scan uses `rg -l` with a fixed exclude list. No filter uses a bare English word. |
| A8 | P6.0 is `[~]` now. The orchestrator sets each next task to `[~]` before its Red. This role changes only the task list that the orchestrator asked for. |
| A9 | The tests resolve the track folder with `track_dir_resolve` (archive first). |
| A14 | Use `rg -n` and `rg -l`. Never `rg -nE`. A `rg` exit code 2 fails the detector. Exit 1 with no output means zero hits. |
| A16 | `$CAND6` is a new worktree on top of `$ROLE_WT` and `$CAND`. Section 8, row 49 records the exception. `$CAND6` has a named removal point. |

A1, A2, A10, A11, A12, A13, and A15 do not apply: no supervisor heuristic, no publish gate, no generated Measure facts, no review
track, no archive move, and no role receipt that lists file hashes.

### 7b.11 Handoffs

- The orchestrator captures `P6_PHASE_BASE` after the strategy commit (7b.3) and passes it to Mid Red, with the four directory variables and
  `P6_GREEN_COMMITS`. It sets P6.1 to `[~]` only after P6.0 is `[x]`, and so on.
- Each task hands the next task its commit in `$CAND6` and its patch file. P6.7 hands Phase 7 the file `patches/P6-all.patch`.
- Phase 7 receives: the app hunks of G1, G2, and G3; the `typescript5` declaration for `apps/reading-advantage` and `apps/advantage-games`; the list of apps
  that load `oxc-parser` through `activity-tutorial` or domain (the Next server bundle proof); the routed importers of `tool-decisions.json`.
- Phase 8 receives: the full `architecture:check` run and the report-hash pin; the held-row list (expected empty); the watch outcome; the
  BE-P6-3 test, which must pass plain after the report hashes are refreshed.
- Phase 9 receives: the input snapshot pin refresh (the BE-P6-3 test must pass plain after it); the update of
  `tests/security-upgrade-version-guard.test.ts`; the `typescript` specs of the manifests; the removal of `$CAND` and `$CAND6`; the operator
  note for the dev flow of `utils` and `ui`.
- A role session never runs `opencode` or `openchamber` in a shell (AGENTS.md section 4a).

## 7c. Phase 7 (2026-12-03): App regressions

Scope: the one task under `## Phase 7: App regressions (future, 1 to 2 working days)` in `plan.md`. This section splits it into six sub-tasks. P7.0 builds the Phase 7 candidate tree and fixes the workspaces that have no named task. P7.1 to P7.5 fix one app each in the PM order: `accounts`, `storytime`, `www-reading-advantage`, `marketing`, and `primary-advantage`. Primary Advantage is last.

Phase 7 changes no product file, manifest, lockfile, `tsconfig`, CI file, or `turbo.json` on master or on `$ROLE_WT`. Fixes live on a new candidate tree and ship as patch files. Phase 8 revalidates them. Phase 9 switches the default. Evidence class: automated. The plan has no manual verification task in Phase 7. The PM order of 2026-12-02 stays. Gates are light: one set for each app, no `turbo` run, and no aggregate run. The phase has one review pass.

Words used here. A **row** is one (workspace, kind) entry of the 18 regression rows. The **owned rows** are the 8 rows of four apps: accounts, storytime, www-reading-advantage, and marketing. Primary Advantage owns no row. The **control** is `$ROLE_WT` (TypeScript 5.9.3). The **candidate** is `$CAND7` (TypeScript 7.0.2 at the root, the Phase 5 pins, and the Phase 6 fixes). The **build proof** is the set of labeled lines that name the compiler that a build used (rule R11). A **cold state** is an app folder with no `.next` folder and no `tsconfig.tsbuildinfo` file (rule R13).

### 7c.1 Facts observed at strategy time (2026-12-03, read-only)

These facts are inputs. Green re-verifies each one and records the result. No test pins a count. Each test recomputes the value from source (A5). Phase 3 data is input text only and never proof (rule D4 of 7a.4 applies here).

| Fact | Value | Source |
| --- | --- | --- |
| Owned rows | 8 rows: accounts tests and types; storytime tests and types; www-reading-advantage tests and types; marketing tests and types. Each has class `regression` and `fix_status` `pm-decision`. Primary Advantage has no regression row: its types are `unchanged-pass`, and its test failures are `pre-existing` with pairs equal to the control. | `regressions-after.json` |
| Failing values at the trial | Accounts: 4 tests (one file), 28 type diagnostics. Marketing: 149 tests in 3 files, 503 diagnostics. Storytime: 24 tests in 9 files (10 tests in 2 files also fail in the control), 80 diagnostics (4 also fail in the control). Www: 2 tests (1 also fails in the control), 9 diagnostics. | `regressions-after.json` |
| App hunks of the Phase 3 fix set | G1: a `types` list in `apps/sales-advantage` and `apps/science-advantage`. G2: `baseUrl` removed in `apps/accounts`, `apps/workbooks`, `apps/activity-vinext-fixture`, `apps/marketing` (it also gets `types` and the path `./app/*`), and `services/worker`. G3: one literal in `apps/marketing/app/__tests__/phase-1-boot.test.ts`. No hunk exists for storytime, www, or primary. `P6-all.patch` holds no `apps/` or `services/` hunk. | `evidence/phase3/trial/patches/`, `evidence/phase6/patches/P6-all.patch` |
| Phase 5 decisions in apps | The Phase 5 candidate holds the marketing checker edit: `phase-7-i18n-contract.ts` imports `typescript5`, and `apps/marketing/package.json:39` declares the alias. The jest configs of `apps/reading-advantage` and `apps/advantage-games` resolve `typescript5/bin/tsc`, but neither manifest declares `typescript5`. `apps/primary-advantage/package.json:128` declares `ts-node`, and no file uses it. The tool decision says that Phase 6 or Phase 7 removes it. Phase 6 did not. | `tool-decisions.json`, `$CAND6` |
| Routed importers | 10 files have owner `phase-7`: accounts 1, marketing 1 (`route-handler-inventory.ts`), storytime 7, and www 1. 2 files have owner `unassigned`: `apps/www-reading-advantage/scripts/i18n-update.ts` and `packages/__tests__/mastery-engine-import-contract.test.ts`. | `tool-decisions.json` (`routed`) |
| Members | 9 of the 10 phase-7 files use parse-only members. Storytime `phase1-boundary.test.ts` also uses `resolveModuleName`, `readConfigFile`, `parseJsonConfigFileContent`, and `sys`. These members are in `NON_AST_MEMBERS`, so `oxc-parser` alone is not allowed (rule R2). | JA-1 rows (`js-api-consumer.md`) |
| Next 16.4.6 and TypeScript 7 | `experimental.useTypeScriptCli` defaults to `true` (`node_modules/next/dist/server/config-shared.js:263`). `next build` then resolves `typescript/package.json` from the app folder and reads `bin.tsc` (the file `lib/tsc.js` for the TypeScript 7 wrapper). It spawns that file with `--noEmit`, and with `--tsBuildInfoFile <cache>/.tsbuildinfo` when the config sets `incremental`. With the CLI mode off and no `lib/typescript.js`, the build throws `does not provide the compiler API` (`verify-typescript-setup.js:129`). `typescript.ignoreBuildErrors` skips the check and logs `Skipping validation of types`. | `sed`, `rg -n` on `node_modules/next/dist` |
| Build commands | `accounts`, `storytime`, and `www-reading-advantage` run `next build`. `primary-advantage` runs `NODE_OPTIONS=--max-old-space-size=4096 next build`, and its `prebuild` hook runs `pnpm sync:3d-assets`. An inline `NODE_OPTIONS` replaces an inherited value, so a preload set in the environment is lost unless the gate merges it. `marketing` runs `vinext build && node scripts/verify-vinext-runtime.mjs`: Vite, no type check, and the script boots the built server on a port. Every Dockerfile sets `NEXT_TELEMETRY_DISABLED=1`, so a telemetry event cannot serve as proof. | `package.json`, `Dockerfile` |
| Resolution | From each of the five app folders on `$CAND6`, `typescript/package.json` resolves to 7.0.2 at the tree root. A root `require("typescript")` loads an object with `version` and `versionMajorMinor` only. | `node` probe |
| Consumers of `activity-tutorial` | 8 apps reach `@reading-advantage/activity-tutorial` through workspace dependencies: `advantage-games`, `codecamp-advantage`, `marketing`, `primary-advantage`, `reading-advantage`, `sales-advantage`, `science-advantage`, and `workbooks`. `accounts`, `storytime`, and `www-reading-advantage` do not. The Phase 6 list of 12 manifests holds direct dependents only, so it omits `marketing`. | manifest closure recompute |
| Generated files | `next-env.d.ts` is tracked in `accounts`, `marketing`, `sales-advantage`, `science-advantage`, `workbooks`, `activity-vinext-fixture`, and `accounting`. It is ignored in `storytime` (`apps/storytime/.gitignore:13`). It is untracked and absent in `www-reading-advantage` and `primary-advantage`. `next build` writes it. The H0 builds of Phase 3 rewrote one tracked `next-env.d.ts` each. All five app `tsconfig` files set `incremental: true`. | `git ls-files`, `git check-ignore`, `oxc-lessons.md` L10 |
| Control failures at the trial | Storytime tests: 10 tests in two files fail with `Missing <tree>/measure/runs/storytime_app_rebuild_20261025/media-list-w01.md`. The file is not tracked in git. Storytime types: 4 `TS2307` diagnostics on asset imports, because `next-env.d.ts` is absent. Www tests: 1 test of `primary-page-images.test.ts` fails. Primary tests: 6 entries fail (4 tests and 2 files that do not load). Accounts and marketing pass in the control. | `TR4-A-*` logs |
| Control timing (5.9.3, Phase 3) | Test suites: accounts 24 s, marketing 71 s, storytime 172 s, www 149 s, primary 480 s. Phase 3 ran no build, so no build baseline exists. | `tests-control.json` |
| Trees | `$CAND6` is at the last task commit of `package-record.json` (`30de2a8f2`) and is clean. `$CAND` is at `37caa96df` and is clean. 12 worktrees exist. | `git worktree list` |
| Frozen Phase 6 module | `measure/tests/test_typescript7_native_migration_phase6_packages.py` (7147 lines) passed 113 tests at the Phase 6 closeout. It holds the accepted residuals ADV3-F4 and ADV3-F5 (`followups.md`). | `followups.md` |

### 7c.2 Risk classification and review applicability

| Task | Risk | Review A | Security (B) | UX/API (C) | Adversarial | Browser | Reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P7.0 candidate tree and residual scope | medium | yes | narrow | skip | skip | skip | The tree sets the base of every later patch. Five `tsconfig` hunks and two manifest edits. |
| P7.1 accounts | **high** | yes | narrow | skip | skip | skip | A permission-registry guard changes its parser. A vacuous guard hides an unprotected route. |
| P7.2 storytime | **high** | yes | narrow | skip | skip | skip | Seven guards change parser, and one needs a resolver (G7.1). The boundary guard protects the one-program-one-app rule. |
| P7.3 www-reading-advantage | medium | yes | narrow | skip | skip | skip | One AST guard and one script. One new dev dependency. |
| P7.4 marketing | **high** | yes | narrow | skip | skip | skip | A route-permission inventory changes its parser. The vinext runtime smoke, the carried alias, and the G2 and G3 hunks apply. |
| P7.5 primary-advantage | **high** | yes | narrow | skip | skip | skip | The largest build. The native parser must reach the standalone output. One declared removal and one possible config edit. |
| Phase 7 | **high** | one pass | one pass, narrow | skip | one pass | skip | The maximum of its tasks. |

- One review pass per phase (PM). Reviews A and B run together on the P7.5 HEAD and form one round. The adversarial pass is the second round. Phase acceptance runs last, on an immutable HEAD.
- Review A covers all six tasks. It checks that each owned row is `fixed` by a recomputed proof, and that each build proof names the candidate compiler.
- Security (B) is narrow. It reads the candidate lock diff for three things. The first is a new package key. The second is a new install script or binary. The third is an alias that names a registry package other than `typescript`. It reads the kind and the exact version of each declared dependency. It reads the parity logs of the three permission or boundary guards (accounts, marketing inventory, storytime boundary) for guard integrity. It reads any `next.config.ts` edit. If the lock diff adds no key, the result says "no new key" and records the scan log.
- UX/API (C) is not applicable. No route, exported type, or UI file changes on master. The one possible `next.config.ts` edit (G7.4) changes bundle tracing and not behavior. The orchestrator records the skip and this reason (A4).
- Browser review is not applicable. No page changes. The marketing smoke is an HTTP check that the app script runs, and it is not a browser.

### 7c.3 phase_base_sha capture point, trees, and install states

The orchestrator fixed `P7_PHASE_BASE` before this strategy. It is the role base: the HEAD of `$ROLE_WT` when this strategy role started, and the parent of the strategy commit. This file holds no value for it. This differs from 7b.3, where the strategy commit was the base. The reason is that the strategy commit changes no code, so both values name the same code state. After the strategy commit, the orchestrator verifies the base and captures a second value in this order.

1. The strategy commit exists on branch `ts7/phase5-20261202` in `$ROLE_WT`.
2. The orchestrator runs `git -C $ROLE_WT log -1 --format=%H -- measure/tracks/typescript7_native_migration_20260710/test-strategy.md`. The output is `P7_STRATEGY_COMMIT`. The orchestrator writes it in its run log and in the Mid Red prompt.
3. `P7_PHASE_BASE` is the value that the orchestrator holds. It never recomputes it. Do not use `git rev-parse HEAD` for it.
4. Three checks refute a wrong pair. First, `git merge-base --is-ancestor $P7_PHASE_BASE $P7_STRATEGY_COMMIT` exits 0. Second, the diff of `$P7_PHASE_BASE..$P7_STRATEGY_COMMIT` touches only this file, `plan.md`, and files under `measure/runs/<track>/`. Third, `git show $P7_PHASE_BASE:<this file>` holds no heading `## 7c.`, and `git show $P7_STRATEGY_COMMIT:<this file>` holds the heading `## 7c. Phase 7`. The tests read both values from the environment and fail when either is unset or empty (A4).
5. A later commit that edits this file moves `P7_STRATEGY_COMMIT` only. A record-only amendment says so in its text, as 7a.3 item 6 and 7b.3 item 6 did. The orchestrator then keeps both values. An edit that is not an amendment needs a new Red round.
6. Every later diff for this phase uses `P7_PHASE_BASE` or a pathspec.

| Name | Value |
| --- | --- |
| `$ROLE_WT` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase5`, branch `ts7/phase5-20261202`. Install state A (the control). Evidence, tests, plan lines, and run logs are committed here. Control gates run here. |
| `$CAND` | `/home/daniebo/Desktop/rama-worktrees/ts7-candidate`, branch `ts7/candidate-p5`, commit `37caa96df`. **Frozen.** |
| `$CAND6` | `/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6`, branch `ts7/candidate-p6`. **Frozen** at the last entry of `candidate.task_commits` in `evidence/phase6/package-record.json`. Phase 7 reads it. Its HEAD never moves and no role edits a file in it. |
| `$CAND7` | `/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7`, branch `ts7/candidate-p7`. Cut from the last entry of `candidate.task_commits` in `evidence/phase6/package-record.json`. Install state B7. One commit for each sub-task. Never merged. Phase 9 removes it with `$CAND` and `$CAND6`. |
| `$PROBE` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe`. Side folder for JSON reports (`json7/`). It holds no install. |
| `$MAIN` | `/home/daniebo/Desktop/reading-advantage-monorepo`. Read only, through `git -C`. No role works in it. |

**Why a new tree.** The Phase 6 module pins the task commits and the clean state of `$CAND6`. A Phase 7 commit there breaks it. The closeout runs that module again (7c.6, step 8).

**State A7.** `HR "cd $ROLE_WT && $PNPM exec tsc --version"`. The check line is `TSC_VERSION=Version 5.9.3`. When it differs, run `timeout 900 $PNPM install --frozen-lockfile` first.
**State B7.** P7.0 creates `$CAND7` and runs `timeout 1700 $PNPM install --frozen-lockfile`. The check line is `TSC_VERSION=Version 7.0.2`. A task that edits a manifest runs `--no-frozen-lockfile` first and a `--frozen-lockfile` replay second. The replay proves that the lock is complete.

**Isolation.** Save `git -C <dir> diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml` for `$MAIN`, `$ROLE_WT`, `$CAND`, and `$CAND6` before the first install of P7.0 and after the last install of P7.5. Each pair must be equal.

### 7c.4 Evidence files, the Phase 7 record, and decision rules

Folder: `evidence/phase7/` under the track folder. Raw logs: `evidence/phase7/raw-logs/`. Patches: `evidence/phase7/patches/`. Scripts: `evidence/phase7/scripts/`. Every file is new. No evidence file adds a hash field. A key named `sha256`, `checksum`, `digest`, `hash`, or `md5` fails the tests. A git commit id is repository identity and is allowed. A stored log keeps the head, the tail, and every matching line (5b.4, item 11).

| File | Task | Content |
| --- | --- | --- |
| `app-record.json` | 0 to 5 | Keys: `schema_version`, `phase_base_sha`, `strategy_commit`, `candidate` (`dir`, `branch`, `base_commit`, `task_commits`), `rows`, `apps`, `residual`, `consumers`, `exceptions`, `owner_items`, `gates`. Each task adds its own entries. |
| `patches/P7-<n>-<name>.patch` | 0 to 5 | One candidate commit per file, from `git format-patch -1`. |
| `patches/P7-all.patch` | 5 | The cumulative diff from `candidate.base_commit` of `$CAND7` to its last task commit (C1 for P7.5). It excludes the evidence-tooling commit C2 of 7c.12. |
| `patches/P7-5-cloudbuild-tooling.patch` | 5 | The patch of C2 (7c.12), from `git format-patch -1`. Phase 9 does not apply it. |
| `raw-logs/`, `scripts/` | all | Gate logs (labeled lines) and small helpers. Green may copy `evidence/phase6/scripts/gate.sh`. A test never trusts a helper output. It recomputes the value with its own code. |

**`rows`.** Exactly the 8 owned rows. Each row holds `id` (`<app>-<kind>`), `app`, `kind`, `status`, `control`, `candidate`, `fix_class`, `task`, `exceptions`, and `log` paths. `kind` is `types` or `tests`. `status` is `fixed` or `held`. `control` holds `exit` and `failing`. `candidate` holds `exit`, `failing`, and `diagnostics`. `exceptions` lists the BE ids that the row uses. A `held` row holds `blocked_by` and `owner_task`. A `held` row at phase close fails the phase (rule R9).
**`apps`.** Exactly 5 entries, one for each named app. Each holds `app`, `dir`, `task`, `reaches_tutorial` (recomputed), `build` (the control proof and the candidate proof), `types`, `tests`, `declared`, `hunks`, and `exceptions`. The Primary entry holds `rows: []` and the reason `no regression row`.
**`residual`, `consumers`, `owner_items`.** `residual` holds the P7.0 hunks and declarations. `consumers` holds the 8 apps of 7c.1 with their R18 results. `owner_items` holds `routed_unassigned` (2 files), `ts_node_primary` (G7.2), and `g71_decision` (G7.1).

**Closed sets.** `fix_class` is `parser-swap`, `resolver-swap`, `alias`, `lookup`, `config`, `manifest`, `rebuild`, or `none`. The test constant `NON_AST_MEMBERS` is the list of 7a.4, imported from the Phase 5 module.

**Decision rules (tested).** Rules R1 to R10 of 7b.4 apply with `app` read for `package`, `$CAND7` for `$CAND6`, and `P7_PHASE_BASE` for `P6_PHASE_BASE`. These parts differ.

- **R1 Owned rows.** The row set equals the recompute from `regressions-after.json` for the four apps (8 rows). A `fixed` row has a candidate log from `$CAND7` with exit 0 (types: `DIAGNOSTICS=0` for each segment). A tests row may be `fixed` with exit 1 only when a baseline exception of 7c.7 covers each failing test and its conditions hold.
- **R2 One class per consumer.** The classes of 7b.4 apply, and one is added: `resolver-swap` (G7.1). `parser-swap` is allowed only when no member is in `NON_AST_MEMBERS`. An `alias` outside the closed set of R12 means status `blocked`.
- **R3 No scope leak.** From the folder of each first-party importer, a bare `typescript` resolves to the root compiler of the tree. The one file that imports `typescript5` is `apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts` (Phase 5 decision). The two jest configs of 7c.1 use `typescript5` by the same decision.
- **R4 Declared dependencies.** `oxc-parser` is `0.148.0` in `devDependencies` of each app whose test or script files import it. `typescript5` is `npm:typescript@5.9.3`. A G7.1 resolver package has the exact version of the lock. The spec is exact (no range, no `^`). A task changes no `typescript` spec. The lock gains no package key. A carried dependency needs no manifest diff and no lock diff (7b.4, R4).
- **R5 Test-edit rule.** An edit of a test file changes only the import line, the helper that walks the syntax tree, and the compiler lookup lines. The multiset of `describe`, `it`, and `test` titles stays equal. One literal edit is allowed: the G3 hunk in marketing `phase-1-boot.test.ts`, exactly as in `G3.patch`.
- **R6 Parity corpus.** Rule R15 below replaces R6 for Phase 7 guards.
- **R7 No escape.** `escape_added(patch)` finds no `@ts-ignore`, `@ts-nocheck`, `ignoreBuildErrors` set to `true`, `experimental.useTypeScriptCli` set to `false`, wider `skipLibCheck`, or `types: ["*"]`. A `types` list is narrow and names real packages.
- **R8 Dist provenance.** Each tree builds the prerequisite `dist` folders with its own compiler from its own source. The gate deletes each `dist` folder first and prints `PREBUILD_TSC_VERSION=Version <v>`. The value is 5.9.3 on the control and 7.0.2 on the candidate.
- **R10 Lock scope.** A task commit changes the lockfile in three ways only. It adds importer entries for its declared dependencies at exact versions. It removes the importer entry of a declared removal. It changes flag lines on existing keys. A declared removal needs an `rg -l` proof of no consumer. P7.0 declares two `typescript5` entries. Each app task declares `oxc-parser` (and the G7.1 packages when used). No task adds a package key.
- **R11 Build proof.** Each build gate prints labeled lines that name the compiler of the build.
  - For a Next app: `BUILD_EXIT=0`, `BUILD_TSC_SPAWNS=<n>` with `n` of at least 1, `BUILD_TSC_ARGV1=<absolute path>`, `BUILD_TSC_PKG_VERSION=<version>`, `BUILD_TS_API_REQUESTS=0`, `BUILD_TYPECHECK_DONE=1` (the log holds `Finished TypeScript`), and `BUILD_VALIDATION_SKIPPED=0` (the log has no line `Skipping validation of types`). `BUILD_TS_API_REQUESTS` counts the requests for a `typescript` package whose version differs from the tree root.
  - The test computes the expected path itself with the rule of Next: `bin.tsc` of `typescript/package.json`, resolved from the app folder, and `lib/tsc.js` when the package `type` is `module` and the bin has no extension. It requires `BUILD_TSC_ARGV1` equal to that path. It requires `BUILD_TSC_PKG_VERSION` equal to the `TSC_VERSION` of the tree: 7.0.2 on the candidate and 5.9.3 on the control.
  - The mechanism is a Node preload. It records each process whose script path ends in `tsc.js` or `tsc`, and each request for `typescript`. The gate adds the preload to the `NODE_OPTIONS` of the manifest script. When the script sets `NODE_OPTIONS=<x>` inline, the gate writes `NODE_OPTIONS="<x> --require <probe>"`. Otherwise it exports the variable. The test recomputes the expected command from the manifest script.
  - A second proof is the `version` key of `.next/cache/.tsbuildinfo`: `BUILD_BUILDINFO_VERSION=<v>`. When both proofs exist, they must agree. When the preload sees no spawn, the second proof must exist. Otherwise the status is `blocked`.
  - The test runs the preload against a scratch `typescript/lib/tsc.js` stub and requires that the preload records its path and version. A preload that records nothing fails.
  - For `marketing` (vinext): `BUILD_TSC_SPAWNS=0` and `BUILD_TS_API_REQUESTS=0`. The compiler proof of marketing is its `check-types` gate, which prints `TSC_VERSION=Version 7.0.2` from the app folder.
  - A build proof that shows another compiler is an unapproved fallback. The run stops with status `blocked`. No role retries it.
  - For the Primary candidate, the build log comes from a Cloud Build log (7c.12). The same labels apply, with the added `CB_*` labels.
- **R12 Alias closed set.** The alias `typescript5` is allowed in four owners: `packages/architecture-enforcement` (carried), `apps/marketing` (carried, one file), `apps/reading-advantage`, and `apps/advantage-games` (P7.0). A fifth owner needs decision G7.1 and the orchestrator's word. The test scans every manifest and every first-party file with `rg -l`. At closeout, the instance map of `typescript` equals the Phase 6 closeout map plus the two P7.0 entries.
- **R13 Cold state.** Before each build gate and each type gate, the gate removes `<app>/.next` and `<app>/tsconfig.tsbuildinfo`. It then proves that both are absent (`COLD_STATE=1`). The reason: all five apps set `incremental`, and build information of the other compiler can hide a diagnostic or skip work.
- **R14 Tracked-file stability.** Before a build gate, `git status --porcelain --untracked-files=no` prints nothing (`TREE_CLEAN_BEFORE=1`). After it, the only allowed entry is `apps/<app>/next-env.d.ts`. The gate restores that file with `git checkout -- <path>` and prints `NEXT_ENV_RESTORED=<0|1>`. Any other tracked change fails the gate (`TRACKED_DRIFT=<n>`). A rewrite of `tsconfig.json` by `next build` is a finding. The fix is the committed line that Next writes, with no other edit (fix class `config`). The control must show the same rewrite or none. For the Primary candidate, `TSCONFIG_UNCHANGED=1` in the Cloud Build log replaces these labels (7c.12).
- **R15 Guard integrity.** A guard that changes its parser gets three proofs. A node script runs the old logic with the control compiler and the new logic with the parser. The test starts the script itself and reads the lines that it prints. The test never matches script text.
  - Parity corpus: at least 8 cases for each guard. The cases are 3 positive cases and 3 negative cases (a comment, a string literal, and a template literal). One case uses TSX when the guard reads TSX. One case is a syntax error. Lines: `PARITY_FILE=<file>`, `PARITY_CASE=<id> OLD=<v> NEW=<v>`, `PARITY_CASES=<n>`, `PARITY_AGREE=<n>`. The counts are equal and `n` is at least 8.
  - Real-tree diff: the script runs both detectors over the real files that the guard scans. It prints `REAL_FILES=<n>` with `n` of at least 1, and `REAL_DIFFS=0`.
  - Mutation kill: the script seeds one violation in a scratch copy of a real input. Examples: an unregistered route method, an import across the app boundary, and a type-assertion bypass. The migrated guard must report it. The script prints `MUTANT_KILLED=<n>` with `n` of at least 1. The unmodified input gives no report.
  - The Phase 7 module reads the closeout command with a command-boundary parser (7c.6). The Phase 6 weaknesses ADV3-F4 and ADV3-F5 stay in the frozen Phase 6 module and are not repeated.
- **R16 Generated types order.** A type gate runs after the build gate of the same app in the same tree, so `next-env.d.ts` exists. The log prints `GENERATED_TYPES_PRESENT=1`. A run before the build in a fresh tree shows `TS2307` on asset imports and exits non-zero. Tests run before the build gate (7c.6). Primary is the exception: it has no local candidate build, so it uses the aside form of 7c.12.
- **R17 Build environment.** A build gate sets only variables that the Dockerfile sets at build time: `NODE_ENV=production`, `NEXT_TELEMETRY_DISABLED=1`, and a non-secret placeholder for each build argument (`NEXT_PUBLIC_APP_URL` for www, `NEXT_PUBLIC_STORAGE_BUCKET_NAME` for primary). The log lists names only (`BUILD_ENV_NAMES=`). Both trees use the same names and values. A secret, a database URL, or a network credential never enters a gate. A control build that fails for such a cause is a finding. The status is `blocked`.
- **R18 Native parser in the build output.** This rule applies to an app with `reaches_tutorial` true (7c.1).
  - The dist probe of P6.5 runs from the app folder: `DIST_CHECKER_IMPORT=oxc-parser`, `DIST_LOAD_OK=1`, and `OXC_RESOLVED=<path inside the tree>`.
  - For a Next app with `output: "standalone"`, the probe prints `STANDALONE_SERVER_REFS_OXC=<n>`: the number of files in the standalone server output that name `oxc-parser`. A workspace package may be bundled, so the `activity-tutorial` folder is not a valid test of the server graph. When `n` is 1 or more, the standalone folder holds `oxc-parser` and its platform binding (`STANDALONE_OXC_PKG=1`, `STANDALONE_OXC_BINDING=1`). A probe that starts in the standalone app folder must load the package (`STANDALONE_OXC_LOAD_OK=1`). It uses no `NODE_PATH`, and the resolved path lies inside the standalone folder. When `n` is 0, the record says `not_in_graph`, and these three lines are not required. For Primary, the labels are in 7c.12 and the probe runs in the Cloud Build.
  - For `marketing`: the `verify-vinext-runtime.mjs` smoke runs inside the build script and must pass.
  - When the standalone proof fails, decision G7.4 applies.

### 7c.5 Task contracts

Class names are in 7c.6. Every Red run must fail for at least two reasons: the missing record entry, and the one real defect that the task names. A guard below that passes at its base is a guard of an earlier fact, and it is green by name. App gates use the step catalog of 7c.6.

**Decision gates (decided 2026-12-03; reversible by the orchestrator or the PM).**

- **G7.1 Storytime boundary resolver.** `phase1-boundary.test.ts` needs `resolveModuleName`, `readConfigFile`, `parseJsonConfigFileContent`, and `sys`. Default: class `resolver-swap` with a resolver that the lock already holds. At strategy time the lock holds `unrs-resolver` 1.12.2 and `get-tsconfig` 4.14.0. Green probes them. The probe resolves every specifier of the real scan set with the control logic on 5.9.3, and then with the candidate logic. It prints `RESOLVE_CASES=<n>` and `RESOLVE_AGREE=<n>`. The counts must be equal. If they differ, or if a package needs a new package key, the status is `blocked`. The row is `held`, and `owner_task` is `orchestrator`. The orchestrator may then approve one named exception: a `typescript5` alias in `devDependencies` of `storytime`. Without that word, no fifth owner appears (R12).
- **G7.2 Primary `ts-node` declaration.** Default: P7.5 removes the unused declaration at `apps/primary-advantage/package.json:128` and no other. The jest configs of `reading-advantage` and `advantage-games` keep theirs. Phase 9 revisits them.
- **G7.3 Unassigned importers.** Default: `apps/www-reading-advantage/scripts/i18n-update.ts` joins P7.3, because it lives in the app. `packages/__tests__/mastery-engine-import-contract.test.ts` stays `unassigned`: it has no manifest, so a dependency for it needs a root manifest edit. The root files are frozen until Phase 9. The closeout records its state on both trees. The PM may assign it.
- **G7.4 Standalone tracing.** If the standalone proof of R18 fails for an app, the fix is one added key in the `next.config.ts` of that app. The key is one `serverExternalPackages` entry or one `outputFileTracingIncludes` entry. The record names the failed proof. A second key, or a change to `output`, means status `blocked`.

#### P7.0 Create the Phase 7 candidate tree and apply the residual app-scope fixes

Owned rows: none. Class `P7SetupTests`. Real defects at base: the tree does not exist. Five workspaces still hold the G1 or G2 defect (`sales-advantage`, `science-advantage`, `workbooks`, `activity-vinext-fixture`, `services/worker`). `typescript5` is undeclared in `apps/reading-advantage` and `apps/advantage-games`, although their jest configs resolve it. The named apps take their own hunks in their own tasks.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_cand7_worktree` | `$CAND7` is a worktree on `ts7/candidate-p7`. It descends from the last entry of `candidate.task_commits` in the Phase 6 record. | The branch name differs, or the base is another commit. |
| `test_p5_p6_candidates_unmoved` | `$CAND` keeps `37caa96df`. `$CAND6` keeps the Phase 6 record's last task commit. `git status --porcelain` is empty in both. | A role commits in either tree. |
| `test_residual_hunks_exact` | The first `$CAND7` commit holds the G1 and G2 hunks of exactly five paths: `apps/sales-advantage/tsconfig.json`, `apps/science-advantage/tsconfig.json`, `apps/workbooks/tsconfig.json`, `apps/activity-vinext-fixture/tsconfig.json`, and `services/worker/tsconfig.json`. The test compares (path, added lines, removed lines). A reverse apply exits 0. | A hunk is missing or extra. A hunk of accounts, marketing, or G3 is applied. |
| `test_residual_declared` | `typescript5` `npm:typescript@5.9.3` is in `devDependencies` of `apps/reading-advantage` and `apps/advantage-games` (R4, R12). The lock diff holds two importer entries and no package key (R10). | A range, another kind, or a new package key. |
| `test_cand7_root_files` | `package.json`, `pnpm-workspace.yaml`, `.github/workflows/ci.yml`, and `turbo.json` equal `$CAND6` HEAD. | Any root file differs. |
| `test_cand7_compilers` | The instance map of `typescript` equals the Phase 6 closeout map. The install log holds `TSC_VERSION=Version 7.0.2` and `FROZEN_EXIT=0`. | A new compiler instance appears. |
| `test_residual_types_dual_green` | For each of the five workspaces, `check-types` exits 0 with `DIAGNOSTICS=0` on both trees. | The candidate fails (a hunk is wrong), or the control fails. |
| `test_residual_jest_gate` | `jest --showConfig` exits 0 in `reading-advantage` and `advantage-games` on `$CAND7`. A node probe from each app folder resolves `typescript5/package.json` to 5.9.3 inside the tree and prints `RESOLVED_typescript5_<app>=5.9.3`. | The alias resolves from outside the app, or the config throws. |
| `test_control_valid` | `git diff --quiet P7_PHASE_BASE HEAD -- packages apps services tests package.json pnpm-workspace.yaml pnpm-lock.yaml .github turbo.json` exits 0 on `$ROLE_WT`. | The control tree has a source change. |

Gates: `P7.0-install` on `$CAND7`, `P7.0-ctl` on `$ROLE_WT`, `P7.0-types` (five workspaces, both trees), `P7.0-jest` (two apps, `$CAND7`). Done when each guard passes and each log is newer than its commit.

#### P7.1 accounts

Owned rows: `accounts-tests` and `accounts-types`. Class `P7AccountsTests`. Real defects at base: `lib/server/company-identity-route-bindings.test.ts` imports bare `typescript`. `tsconfig.json` sets `baseUrl`. `oxc-parser` is undeclared. The `check-types` script has two segments (`tsconfig.json` and `tsconfig.test.json`).

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_acc_class` | The class is `parser-swap`. The 15 members map to parser node types found with `rg -F` (`rg` exit 2 fails, A14). No file under `apps/accounts` outside `node_modules` imports `typescript` (R3). | The file keeps the import, or a member has no map entry. |
| `test_acc_tsconfig` | The diff of `apps/accounts/tsconfig.json` equals the G2 hunk: the `baseUrl` line goes, and nothing is added. `tsconfig.test.json` is unchanged. | A second line changes, or `baseUrl` stays. |
| `test_acc_declared` | R4 and R10: `oxc-parser` `0.148.0` in `devDependencies`. The lock diff holds one importer entry and no package key. | A range, no entry, or a new package key. |
| `test_acc_parity` | R15 for the route-method detector. The corpus holds `export function GET`, `export const POST = ...`, `export { handler as PUT }`, `export async function DELETE`, the same text in a comment, in a string, and in a template, `export default`, and a syntax-error file. The real-tree diff runs over every `route.ts` of `apps/accounts/app`. The mutant adds an unregistered method to a scratch route and the guard reports it. | The new walk reports another verdict, the real tree differs, or the mutant passes. |
| `test_acc_rows` | Types: both segments exit 0 with `DIAGNOSTICS=0` after the build (R16). Tests: the candidate failing set is empty and the titles equal the control titles (R5). The labeled `Tests  <p> passed` line has `p` of at least 1. | A title is missing or renamed, or a segment fails. |
| `test_acc_build` | R11, R13, and R14 hold on both trees: 5.9.3 on the control and 7.0.2 on the candidate. `reaches_tutorial` is false (recompute), so R18 does not apply. | The proof names another compiler, or a tracked file drifts. |
| `test_acc_res` | From `apps/accounts`, `typescript` resolves to 7.0.2 at the tree root and `oxc-parser` to 0.148.0. | A copy of `typescript` appears below the app. |

Gates: `P7.1-prebuild`, `P7.1-tests`, `P7.1-build`, `P7.1-types`, `P7.1-parity`, `P7.1-res`, `P7.1-lint`. Baseline exception: none (the control passes). Done when both rows are `fixed` and the candidate titles equal the control titles.

#### P7.2 storytime

Owned rows: `storytime-tests` and `storytime-types`. Class `P7StorytimeTests`. Real defects at base: 7 test files import bare `typescript`. `phase1-boundary.test.ts` needs resolver members (G7.1). `oxc-parser` is undeclared. The control type gate shows 4 `TS2307` diagnostics when `next-env.d.ts` is absent.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_st_classes` | Six files have class `parser-swap`. `phase1-boundary.test.ts` has class `resolver-swap` (G7.1) or its row is `held` with `owner_task` `orchestrator`. Class `parser-swap` is refused for the boundary file. No file under `apps/storytime` outside `node_modules` imports `typescript` (R3). | `parser-swap` covers a `NON_AST_MEMBERS` member, or an import stays. |
| `test_st_members_mapped` | Each member of the six files maps to a parser node type found with `rg -F`. Each of the four absent members has a named provider and a probe log. | A member has no map entry. |
| `test_st_resolver_probe` | The probe of G7.1 prints `RESOLVE_CASES=<n>` with `n` of at least 1 and `RESOLVE_AGREE=<n>` with equal counts. | A specifier resolves to another file. |
| `test_st_parity` | R15 for the seven guards (at least 8 cases each). The real-tree diff runs over `apps/storytime`. The boundary mutant adds an import into `apps/primary-advantage` in a scratch file and the migrated guard reports it. | A verdict differs, the real tree differs, or the mutant passes. |
| `test_st_declared` | R4 and R10: `oxc-parser` `0.148.0` in `devDependencies`. A G7.1 resolver package has the exact lock version. The lock diff holds importer entries only. | A range, or a new package key. |
| `test_st_rows` | Tests: the candidate failing set is a subset of the control failing set, and the control set is a subset of BE-P7-1. Each migrated file has at least one passed test (A4). Types: `DIAGNOSTICS=0` on both trees after the build. | A migrated file has no passed test, or a control-green test fails. |
| `test_st_build` | R11, R13, and R14 hold on both trees. The record says `generated_untracked` for `next-env.d.ts`. `reaches_tutorial` is false. | The proof names another compiler. |
| `test_st_generated_order` | The type gate log holds `GENERATED_TYPES_PRESENT=1`. A seeded run in a scratch tree without `next-env.d.ts` shows `TS2307` and exits non-zero. | The gate runs the types before the build. |

Gates: `P7.2-prebuild`, `P7.2-tests`, `P7.2-build`, `P7.2-types`, `P7.2-parity`, `P7.2-resolve`, `P7.2-res`, `P7.2-lint`. Baseline exception: BE-P7-1 (tests, control only). Storytime keeps the heavy-run priority. When `heavy-run.sh` names a holder, wait, and start no second job. Done when both rows are `fixed`, or the boundary row is `held` with the owner named.

#### P7.3 www-reading-advantage

Owned rows: `www-reading-advantage-tests` and `www-reading-advantage-types`. Class `P7WwwTests`. Real defects at base: `src/__tests__/phase-3-group-b-types.test.ts` imports bare `typescript`. `scripts/i18n-update.ts` imports it too (G7.3). `oxc-parser` is undeclared.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_ww_class` | The guard and `i18n-update.ts` have class `parser-swap` (10 members, none in `NON_AST_MEMBERS`; each maps to a parser node type). No first-party file under `apps/www-reading-advantage` outside `node_modules` imports `typescript`. | An import stays, or a member has no map entry. |
| `test_ww_parity` | R15 for the AST guard. The corpus holds a value assertion, a type assertion, an alias bypass, and the three negative forms. The real-tree diff runs over `apps/www-reading-advantage/src`. The mutant seeds an assertion bypass in a scratch file and the guard reports it. | A verdict differs, or the mutant passes. |
| `test_ww_i18n_dry_run` | `i18n-update.ts` runs with `--dry-run` for one fixed key on both trees, in a scratch copy of the locale folder. The outputs are equal, and the scratch copy is unchanged: `I18N_DRY_RUN_EQUAL=1`. | The outputs differ, or the script writes a file. |
| `test_ww_declared` | R4 and R10: `oxc-parser` `0.148.0` in `devDependencies`. The lock diff holds one importer entry. | A range, or a new package key. |
| `test_ww_rows` | Tests: the control failing set is empty or equals BE-P7-2. The candidate set is a subset of it. All tests of `phase-3-group-b-types.test.ts` pass. Types: `DIAGNOSTICS=0` after the build. | A migrated test fails. |
| `test_ww_build` | R11, R13, and R14 hold on both trees. `next.config.ts` keeps `ignoreBuildErrors: false` (recompute). The build env holds the `NEXT_PUBLIC_APP_URL` placeholder (R17). `reaches_tutorial` is false. | The proof names another compiler. |

Gates: `P7.3-prebuild`, `P7.3-tests`, `P7.3-build`, `P7.3-types`, `P7.3-parity`, `P7.3-dryrun`, `P7.3-res`, `P7.3-lint`. Baseline exception: BE-P7-2 (tests, control only). Done when both rows are `fixed`.

#### P7.4 marketing

Owned rows: `marketing-tests` and `marketing-types`. Class `P7MarketingTests`. Real defects at base: `tsconfig.json` sets `baseUrl` and the `types` default is empty under TypeScript 7. `phase-1-boot.test.ts` expects the old path literal. `route-handler-inventory.ts` imports bare `typescript`. `oxc-parser` is undeclared. The build is `vinext build`, with a runtime smoke.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_mk_hunks` | The diff of `apps/marketing/tsconfig.json` equals the G2 hunk: `baseUrl` goes, `types: ["vitest/globals"]` is added, and the path becomes `./app/*`. The diff of `phase-1-boot.test.ts` equals the G3 hunk. No other app hunk exists. | A fourth line changes, or `types` widens. |
| `test_mk_class` | `route-handler-inventory.ts` has class `parser-swap` (12 members, none in `NON_AST_MEMBERS`). `phase-7-i18n-contract.ts` keeps `typescript5` (carried, R12). No other first-party file of the app imports `typescript` or `typescript5`. | A second file imports the alias, or an import stays. |
| `test_mk_declared` | R4 and R10: `oxc-parser` `0.148.0` in `devDependencies`. `typescript5` is carried: the manifest diff and the lock diff hold no `typescript5` line. | A range, a moved alias, or a new package key. |
| `test_mk_parity` | R15 for the route-handler inventory. The corpus holds function, const, and `export { x as GET }` exports, the three negative forms, `export default`, and a syntax-error file. The real-tree diff runs over every route file of `apps/marketing/app`. The mutant removes one protected handler from a scratch inventory input and the permission test reports it. | A verdict differs, or the mutant passes. |
| `test_mk_rows` | Tests: the candidate failing set is empty and the titles equal the control titles. `phase-7-i18n-lang.red.test.tsx` passes inside the suite. Types: `DIAGNOSTICS=0`. | A title is missing, or the checker test fails. |
| `test_mk_build` | The build script exits 0, including `verify-vinext-runtime.mjs`. R11 (vinext form), R13, and R14 hold. The port is free before the job (`PORT_FREE=1`) and has no listener after it (`PORT_LEFTOVER=0`). The two trees use two ports. | A leftover server answers for the other tree. |
| `test_mk_oxc` | R18: `reaches_tutorial` is true. The dist probe from `apps/marketing` prints `DIST_CHECKER_IMPORT=oxc-parser` and `DIST_LOAD_OK=1`. | The plain Node load fails. |

Gates: `P7.4-prebuild`, `P7.4-tests`, `P7.4-build`, `P7.4-types`, `P7.4-parity`, `P7.4-oxc`, `P7.4-res`, `P7.4-lint`. The N4 gate of Phase 5 runs again at closeout. Baseline exception: none (the control passes). Done when both rows are `fixed`.

#### P7.5 primary-advantage (last)

Owned rows: none. Class `P7PrimaryTests`. Real defects at base: `ts-node` is declared and unused (G7.2). The build proof does not exist. The native-parser proof (R18) does not exist for the largest app that reaches `activity-tutorial`. The control build log is `P7.5-build-control.log` (7c.12).

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_pr_no_row` | The record holds no `primary-advantage` row and the `apps` entry says `no regression row` (recompute from `regressions-after.json`). | A row appears, or the entry is missing. |
| `test_pr_ts_node_removed` | `apps/primary-advantage/package.json` no longer declares `ts-node`. `rg -l ts-node` over the app (excluding `node_modules` and `.next`) exits 1 (A14). The lock diff removes that importer entry and changes flags only. No package key goes, because another importer still declares `ts-node`. The frozen replay exits 0. | A consumer file exists, or a package key goes. |
| `test_pr_rows` | Types: `DIAGNOSTICS=0`, `TS2307_COUNT=0`, and `GENERATED_TYPES_PRESENT=0` on both trees (the aside form of 7c.12). Tests: the control failing set is a subset of BE-P7-3. The candidate set is a subset of the control set. | A control-green test fails on the candidate, or a type gate runs with a generated file on one tree only. |
| `test_pr_build` | The prebuild gates of both trees and the control build gate hold R11, R13, R14, and R17. `PREBUILD_SCRIPT_RAN=<0\|1>` is recorded, and `sync:3d-assets` exits 0 when it ran. The candidate build proof is in the Cloud Build log (`test_cloud_log_build`, 7c.12). | The proof names another compiler, or the script fails. |
| `test_pr_oxc_dist` | R18: the dist probe from `apps/primary-advantage` prints `DIST_LOAD_OK=1`. | The plain Node load fails. |
| `test_pr_standalone` | Moved to the Cloud Build log (`test_cloud_log_standalone`, 7c.12). It reads the R18 standalone labels. A scratch copy with the binding deleted prints `STANDALONE_SCRATCH_OXC_LOAD_OK=0`. | The probe passes on a copy without the binding (a vacuous probe). |
| `test_pr_config_edit` | If `next.config.ts` changed in C1: one `serverExternalPackages` entry added to the existing array (a one-line change), or one added `outputFileTracingIncludes` key (G7.4). No other line changes. The record names the failed proof. If it is unchanged, the record says `none`. | A second key, a second changed line, or a changed `output` line. |
| `test_consumers_closed` | The record lists the 8 consumer apps (recompute from manifests). Each has a dist probe result. `marketing` and `primary-advantage` also have their own build gates. The six other apps get the dist probe only, and their builds belong to Phase 9. | The list is short. |

**Amended 2026-12-03 (7c.12, PM decision 09:35).** The tower rule refuses a local Primary `next build`. The candidate build and the standalone proof come from one Cloud Build that the PM submits, and the existing control build log is the control. P7.5 runs in two stages. Stage A gates (local): `P7.5-install` (the removal of `ts-node`), `P7.5-prebuild-control`, `P7.5-prebuild-candidate`, `P7.5-tests-control`, `P7.5-tests-candidate`, `P7.5-standalone-control`, `P7.5-types-control`, `P7.5-types-candidate`, `P7.5-oxc-candidate`, `P7.5-res-control`, `P7.5-res-candidate`, `P7.5-consumers`, `P7.5-lint`, and `P7.5-cloud-config`. Stage B gates (the Cloud Build log): `P7.5-build-candidate` and `P7.5-standalone-candidate`. The gate `P7.5-build-control` is the existing control log. Baseline exception: BE-P7-3 (tests, control only). Done when the guards of both stages pass. After this task the orchestrator runs the closeout of 7c.6.

### 7c.6 Commands and gates

```
HR() { HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 \
  bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "$1"; }
PNPM="corepack pnpm@11.8.0"
M7=measure.tests.test_typescript7_native_migration_phase7_apps
M6=measure.tests.test_typescript7_native_migration_phase6_packages
M5=measure.tests.test_typescript7_native_migration_phase5_tooling
ROLE_WT=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
CAND=/home/daniebo/Desktop/rama-worktrees/ts7-candidate
CAND6=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6
CAND7=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7
PROBE=/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe
T7() { cd "$ROLE_WT" && PYTHONDONTWRITEBYTECODE=1 P7_PHASE_BASE=<phase_base_sha> \
       P7_STRATEGY_COMMIT=<strategy_commit> P7_CTRL_DIR="$ROLE_WT" P7_CAND_DIR="$CAND7" \
       P7_P6_CAND_DIR="$CAND6" P7_P5_CAND_DIR="$CAND" P7_PROBE_DIR="$PROBE" \
       P7_GREEN_COMMITS="<shas>" python3 -m unittest -v "$@"; }
L7="$M7.P7CommonTests $M7.P7ScopeTests"
```

Red writes one new file: `measure/tests/test_typescript7_native_migration_phase7_apps.py`. The Phase 6 module and every earlier module stay frozen. The new file uses the Python standard library only. It adds no dependency and no hash. It may import the pure helpers of the Phase 5 and Phase 6 modules (`js_api_members`, `escape_added`, `typescript_resolutions`, `yaml_block`, `track_dir_resolve`) and never edits those modules. It does not import the Phase 6 helper `_unittest_arg_problems`. It resolves the track folder with `track_dir_resolve` (A9). A missing evidence file or tree makes a test call `self.fail(...)`. A test never skips and never raises (A4). A test that needs `P7_CTRL_DIR`, `P7_CAND_DIR`, `P7_P6_CAND_DIR`, or `P7_P5_CAND_DIR` fails when the directory is unset or not installed.

Classes. `P7CommonTests` is green at base and stays green. It holds the helpers, the root freeze, the frozen modules, the unmoved `$CAND` and `$CAND6`, and the capture check of 7c.3. `P7ScopeTests` is red while `P7_GREEN_COMMITS` is unset. One class for each task: `P7SetupTests`, `P7AccountsTests`, `P7StorytimeTests`, `P7WwwTests`, `P7MarketingTests`, and `P7PrimaryTests`. `P7PhaseTests` holds the closeout checks. `P7ScopeTests` holds `test_green_commits_scope`: a role-branch commit touches only `evidence/phase7/**`, the Phase 7 module, `plan.md`, `followups.md`, `measure/runs/<track>/**`, and `measure/tech-debt.md`. It touches no product file, manifest, lock, `tsconfig`, CI file, or `turbo.json`. `P7CommonTests.test_earlier_modules_frozen` requires that `git diff --quiet P7_PHASE_BASE HEAD -- measure/tests/test_typescript7_native_migration_phase1.py` (and the Phase 2, 3, 5, and 6 modules) exits 0.

| Step | Command | Expected result |
| --- | --- | --- |
| Task `n` Red | `T7 $L7 <classes of tasks 0 to n>` | Exit non-zero. `FAILED (failures=N)` with no `errors=` part. `N` is a labeled integer (A3). The class of task `n` fails. Earlier classes and `P7CommonTests` pass by name. |
| Task `n` Green | The Red command again, then the gates of task `n` | Exit 0, and each gate exits as its row says. |
| Phase closeout | The closeout list below | Each log is newer than its commit. No gate reuses an older log. |

**Step catalog.** `X` is the tree directory. `$ROLE_WT` is the control. `$CAND7` is the candidate. Every job runs under `HR` through a gate script that prints `GATE`, `CMD`, `START_EPOCH`, `HEAVY_RUN_ACTIVE`, `HEAVY_PRIORITY`, `TREE_DIR`, `EXIT`, and `ELAPSED_S`. Every job sets `CI=1` and `TURBO_CONCURRENCY=1`. Vitest JSON reports go to `$PROBE/json7/`. Per app, the control chain runs first and the candidate chain second. The order in a chain is: prebuild, tests, build, types, then the light steps.

| Step | Directory | Command | Labels |
| --- | --- | --- | --- |
| `<n>-prebuild` | `X` | `timeout 1700 $PNPM --workspace-concurrency=1 --filter '<app>^...' run --if-present build`. The job first removes `dist` of each package it builds. It may split by package. Each job ends under 1500 s. | `PREBUILD_EXIT=`, `PREBUILD_TSC_VERSION=`, `DIST_CHECKER_IMPORT=` |
| `<n>-tests` | `X/apps/<dir>` | `timeout <cap> $PNPM exec vitest run --maxWorkers=1 --reporter=default --reporter=json --outputFile.json=<abs>`. Caps: accounts 600, marketing 1200, storytime 900, www 900, primary 1500. | `Test Files`, `Tests` lines, JSON report |
| `<n>-build` | `X/apps/<dir>` | The cold state of R13, then `timeout <cap> $PNPM run build` with the preload and the environment of R11 and R17. Caps: accounts 900, marketing 900, storytime 1200, www 1200, primary 1700. For `primary-advantage` the candidate build is the Cloud Build of 7c.12, and no local candidate build runs. | the R11 lines, `COLD_STATE=`, `TREE_CLEAN_BEFORE=`, `TRACKED_DRIFT=`, `NEXT_ENV_RESTORED=`, `BUILD_ENV_NAMES=` |
| `<n>-types` | `X/apps/<dir>` | The cold state of R13, then each segment of the `check-types` script as its own command, with `timeout 600`. | `SEG_<i>_EXIT=`, `SEG_<i>_DIAGNOSTICS=`, `DIAGNOSTICS=`, `TSC_VERSION=`, `GENERATED_TYPES_PRESENT=`, every `error TS` line |
| `<n>-parity` | `X` | `node evidence/phase7/scripts/parity-<app>.js` on both trees | the R15 lines |
| `<n>-res` | `X` | A node subprocess from each recorded origin folder. | `RESOLVED_<spec>_<app>=` |
| `<n>-lint` | `X/apps/<dir>` | `timeout 300 $PNPM exec eslint --format json <edited files>` | `LINT_ERRORS=`, rule and line pairs |
| `<n>-oxc` | `X/apps/<dir>` | The dist probe of P6.5 (`evidence/phase6/scripts/dist-probe.js`) from the app folder. | `DIST_CHECKER_IMPORT=`, `DIST_LOAD_OK=`, `OXC_RESOLVED=` |
| `P7.5-standalone-control` | `$ROLE_WT/apps/primary-advantage` | A read-only probe of the existing control `.next/standalone`. It runs no build and runs before `P7.5-types-control` (7c.12). | the `CONTROL_STANDALONE_*` lines |
| `P7.5-standalone-candidate` | the Cloud Build log | The standalone step of `cloudbuild-p75.yaml`: the probe of R18, and the same probe on a scratch copy with the binding deleted. The gate reads the saved log (7c.12). | the `STANDALONE_*` lines |

App directories: `accounts`, `storytime`, `www-reading-advantage`, `marketing`, and `primary-advantage`. A step that does not apply to an app is absent from its task row, and the record says so (A4). A gate that hits its cap does not split (a build cannot). The status is `blocked`, and the orchestrator decides. No role raises the priority.

**Compare rule.** The control chain runs first. A control gate that fails sets `control_red` and lists the failing names. The candidate must pass every test that passes in the control. A candidate failure set must be a subset of the control failure set. Compare by test file and test name, never by count (A7). A control failure that no baseline exception of 7c.7 covers makes the row `control-red`. The record keeps its exact message lines. The row stays out of the done count, and the status is `blocked`. A control build that fails is a finding of the same kind. A test that fails on the candidate and passes in the control gets one rerun before it counts (load policy of 5c.10: `MAX_LOAD1` 6, wait cap 60 s).

**Empty failing lists.** A suite that passes on both trees records empty failing lists. That is valid. The record shows exit 0 and a labeled `Tests  <p> passed` line with `p` of at least 1 on each tree. An empty list with a non-zero exit is an aborted run, and it fails (A4).

**Closeout (after P7.5).** The orchestrator runs the list in this order. Green produces the logs. Each log is newer than the last commit of `$CAND7`.

1. Fresh `<n>-tests`, `<n>-build`, and `<n>-types` of the five apps on `$CAND7`. Control logs stay valid only when `git diff --quiet P7_PHASE_BASE HEAD -- packages apps services tests package.json pnpm-workspace.yaml pnpm-lock.yaml .github turbo.json` exits 0 on `$ROLE_WT`. For Primary, the build gate is the Cloud Build log, and the freshness rule of 7c.12 applies.
2. The P7.0 gates again: `P7.0-types` for the five residual workspaces, and `P7.0-jest` for the two jest apps.
3. The dist probe of each of the 8 consumer apps from its own folder (`C3-consumers`). The record names the build of the six non-named consumers as Phase 9 work.
4. `timeout 900 $PNPM install --frozen-lockfile` on `$CAND7`, then the lock scan (added and removed package keys, install scripts, binaries). The expected result is "no new key".
5. The instance map of `typescript` equals the Phase 6 closeout map plus the two P7.0 entries (R12). The resolution of each Phase 5 pin row still holds (`evidence/phase6/scripts/closeout-resolution.js`).
6. The Phase 5 narrow gates N1, N4, and N6 on `$CAND7`, with the job bodies of `evidence/phase5/scripts/n-job.sh`. N2, N3, N5, and N7 run only when the lock importer diff of their packages is not empty. The record names the skip and its proof.
7. H2 on `$ROLE_WT` under the rule of 7a.13 and BE-1, with `P7_PHASE_BASE` as the base.
8. The last Phase 5 command (`evidence/phase6/scripts/closeout-p5-command.sh`) and the last Phase 6 command (`evidence/phase6/scripts/closeout-p6-command.sh`). Each exits 0. They prove that Phase 7 broke no earlier fact.
9. The Phase 7 module: `T7 $L7 <all classes> $M7.P7PhaseTests`, exit 0. The closeout command script is checked by splitting it into simple commands at `;`, `&&`, `||`, and newline. The test takes the class names from the words of the command whose first word is `python3` with `-m unittest`. It takes none from any other command.

**What the per-task gates leave out.** They run no `turbo` command, no aggregate `lint`, `test`, `check-types`, or `build`, and no repository-wide `architecture:check`. They run no package suite. Phase 8 and Phase 9 own those runs. The residual risk goes in the handoff.

### 7c.7 Baseline exceptions and intentionally red tests

| Item | Rule |
| --- | --- |
| BE-1 (gate H2) | The `image-size 2.` row carries over unchanged from 7a.13. H2 runs on `$ROLE_WT` only (closeout step 7). |
| BE-P6-1, BE-P6-2, BE-P6-3 | These are not Phase 7 gates, because Phase 7 runs no package suite. They matter only inside the Phase 6 module command of closeout step 8, which reads its own frozen records. |
| BE-P7-1, BE-P7-2, BE-P7-3 | Below. Each covers the control failures of one app test suite, for that app only. |
| Other control failures | A control failure that no exception covers needs its exact message lines in the record. The status is `blocked`. Only the orchestrator names a new exception (form BE-P7-n, same fields as below). |
| Build baseline | None exists. A failing control build is a finding (7c.6, compare rule). |
| Held rows | `held` is a record state with a named owner task. It is never an exception at phase close (rule R9). |
| Phase 8 rows | Phase 7 claims only its 8 rows. The four identical-baseline rows (backend, codecamp-knowledge, mastery-runtime-compat, science-advantage tests) are not run. Phase 8 revalidates every row. |
| Version guard | `tests/security-upgrade-version-guard.test.ts` is red on `$CAND7` by design (it pins `typescript: 5.9.3`). Phase 7 never runs it there. Phase 9 updates it. |
| Phase 2 module | The five known-red names stay red. No Phase 7 gate runs that module. |
| Test-tooling residuals | ADV3-F4 and ADV3-F5 stay in the frozen Phase 6 module (`followups.md`). The Phase 7 module avoids both patterns (R15). |
| Lint | No aggregate lint runs. Each task lints its edited files, and the (rule, line) set of the candidate must be a subset of the control set. |

**BE-P7-1, BE-P7-2, and BE-P7-3 (orchestrator decision of 2026-12-03, record-only; the PM can reverse it).**

| Id | Gate and failing tests | Identifier | Cause | Owner |
| --- | --- | --- | --- | --- |
| BE-P7-1 | `P7.2-tests`. 10 tests of `__tests__/phase5-adversarial.test.ts` (3: `names the hand-off package, the week file, and the media list document`; `holds no duplicated file row in the media list`; `kills a media list that duplicates a file row (mutant document)`) and `__tests__/phase5-media-list.test.ts` (7: `holds the media list document`; `counts every media file of the receiver output once`; `counts the audio, the picture, and the video files of the list`; `gives every media row its kind, its rule, its size, and its type`; `names the six label items that hold no file`; `shows the bitrate deviation of the received phoneme bank`; `holds every media file that sits under 192 kbps`). | A failure line `AssertionError: Missing <tree>/measure/runs/storytime_app_rebuild_20261025/media-list-w01.md: expected false to be true` or `Error: ENOENT: no such file or directory, open '<tree>/measure/runs/storytime_app_rebuild_20261025/media-list-w01.md'`. The folder `<tree>` is replaced by the literal `<tree>` before comparison. | The file `media-list-w01.md` is not tracked in git, so a tree that is cut from git does not hold it. It exists as an untracked file in the main checkout. | Storytime team, outside TS7. Phase 7 edits no Storytime test and copies no file into a tree. |
| BE-P7-2 | `P7.3-tests`. 1 test: `src/lib/__tests__/primary-page-images.test.ts` > `drift guard` > `finds every fixture string in the brief and the image list`. | The failure line `AssertionError: fixture strings that are not a cell of the brief: expected [ …(2) ] to deeply equal []`. | The fixture strings of the drift guard no longer match the brief. This is content drift and has no link to the compiler. | www content maintenance, outside TS7. |
| BE-P7-3 | `P7.5-tests`. 6 entries. (1) `chapter-page.test.tsx` > `chapter page` > `shows the chapter number, the title, the passage, and the player` (the `src` attribute does not contain `images/story/cl123.png`). (2) `components/__tests__/component-deduplication-behavior.test.tsx`, which does not load. (3) `components/__tests__/loading-state-flow.behavior.test.tsx`, which does not load. (4) `components/nav/__tests__/app-nav.test.tsx` > `nav item lists per role` > `keeps the current admin and SYSTEM menu items`. (5) `lib/__tests__/api-no-direct-db.test.ts` > `fails a NEW direct @reading-advantage/db import in a route.ts` (names `app/api/v1/help/events/route.ts`). (6) `lib/__tests__/preview-guard-coverage.test.ts` > `guards every non-GET handler under the student API folders` (names `articles/[articleId]/route.ts`). | For (2) and (3): `ENOENT` on `<tree>/packages/sales-knowledge/dist/data/evidence/release-candidate.json`. For (4): the `expected [ 'systemdashboard', 'schools', …(2) ] to deeply equal [ 'systemdashboard', 'schools', …(1) ]` line. For (5) and (6): the named route path in the assertion line. For (1): the `toHaveAttribute("src", StringContaining "images/story/cl123.png")` line. | Repository content drift in (1), (4), (5), and (6). A missing `dist` folder of `sales-knowledge` in (2) and (3). The prerequisite build of this phase may create that `dist`, and then the two files pass and leave the set. | Primary Advantage maintenance, outside TS7. |

Observation at strategy time: the Phase 3 control logs (`TR4-A-*`) show these sets. For Primary, Phase 3 also recorded failing pairs equal on 5.9.3 and 7.0.2. These values are a record and not a required count. Green recomputes them from fresh control runs.

**Pass rule for BE-P7-1, BE-P7-2, and BE-P7-3.** The `<n>-tests` job may exit 1 on a tree. It passes when all five conditions hold. Any other result fails the gate.

- The failing set of each tree is a subset of the set of its exception, equal by test file and test name. The set comes from the `FAIL` lines of the log, or from the JSON entries whose status is not `passed`.
- The candidate failing set is a subset of the control failing set. A test that passes in the control and fails on the candidate fails the gate.
- Each remaining failure shows the identifier of its table row. The control and the candidate show the same text after the tree folder is replaced.
- The labeled lines `Tests  <f> failed | <p> passed ... (<t>)` give `f` equal to the size of the failing set and `p` of at least 1 on each tree. The gate pins no value for `f`, `p`, or `t`.
- The passed set of the candidate holds the proof of the row. BE-P7-1: at least one passed test in each of the seven migrated Storytime files. BE-P7-2: every test of `phase-3-group-b-types.test.ts`. BE-P7-3: the compare rule of 7c.6 for every other test. The exception never covers a proof test.

Each exception stops when the control run passes plain. A suite that passes plain needs no exception.

| Falsification (run on a scratch copy) | Tests job result |
| --- | --- |
| A second test fails on either tree, outside the exception set. | Fail |
| The failing test is the same, but the identifier line names another cause or another file. | Fail |
| A test of the exception set fails on the candidate and passes in the control. | Fail |
| The suite exits 1 and the log names no failing test (an aborted run). | Fail |
| A proof test is absent from the candidate passed set. | Fail |
| The control and the candidate show the same test with different message text (after the tree folder is replaced). | Fail |

| ID | Defense for BE-P7-1, BE-P7-2, and BE-P7-3 |
| --- | --- |
| A3 | Parse the labeled lines `Tests  <f> failed ...` and the identifier lines. Never match a bare digit. |
| A4 | The exception needs one passed test and the proof tests in the passed set. An empty or aborted run fails. |
| A5 | The acceptance role recomputes each failing set from fresh logs. It never copies the observation. |
| A6 | A record says "`P7.2-tests` passed under baseline exception BE-P7-1". It never says "passed". |
| A7 | Compare by test file, test name, and identifier line. Never compare by count. |

### 7c.8 Artifact tests, live behavior, and guardrails

- **Artifact tests.** The Python guards read JSON records, logs, manifests, patches, and the lockfile. They prove that a record is complete and equals a recompute. They never replace a live gate.
- **Live behavior tests.** These are live gates. Group one: the app type checks, the app suites, the prerequisite builds, the app builds with their build proof, and the preload self-test. Group two: the standalone probe, the vinext runtime smoke, the dist probes, and the parity scripts. Group three: the resolution probes, the jest configuration gate, the `i18n-update.ts` dry run, and the frozen replay install.
- **Mocks.** None in the gates. Each gate runs the real tool. A parity corpus is a set of source strings in a script. The preload self-test uses one scratch stub of `tsc.js`.
- **Architecture guardrails.** AGENTS.md says that each program is its own app and that no app edits another program. Phase 7 edits no program across the boundary. It adds no transport, no provider SDK, and no runtime behavior. Its new dependencies are build-time and test-time parsers (`oxc-parser`, and a G7.1 resolver if used). The one config edit that G7.4 allows changes bundle tracing only. The dependency order `db` to `auth` to `types` to `domain` to `api` stays.
- **Hashing policy.** Add no new hash field. The preload and the probes print versions and counts, not hashes.
- **Changed-contract risks.** Nine risks apply. Each has its own guard or rule.

  1. A parser swap in a permission or boundary guard can weaken it. Guards: R15 and the three mutants.
  2. A build can fall back to another compiler without a message. Guards: R11 and R12.
  3. Stale `tsbuildinfo` or `.next` can hide a diagnostic. Guard: R13.
  4. `next build` rewrites tracked files. Guard: R14.
  5. A native parser can be missing from the standalone output. Guard: R18.
  6. A type gate before the build gives false `TS2307` diagnostics. Guard: R16.
  7. An app manifest edit can move a hoisted copy. Guards: the resolution map and `test_cand7_compilers`.
  8. A `dist` folder from the other tree feeds a build. Guard: R8.
  9. Storytime roles run heavy jobs at the same time and hold the priority. Guard: the p2 rule and the one-job rule.

### 7c.9 Adversarial attacks (narrow, run once after P7.5)

Each attack runs on a scratch copy and is never committed. The adversarial role reports the guard that failed.

| # | Attack | Guard that must fail |
| --- | --- | --- |
| 1 | Commit in `$CAND` or `$CAND6`, or move a HEAD | `test_p5_p6_candidates_unmoved`, the Phase 5 and Phase 6 unmoved guards |
| 2 | Set `typescript.ignoreBuildErrors: true` in the `next.config.ts` of one Next app | `BUILD_VALIDATION_SKIPPED` guard of `test_<app>_build`, rule R7 |
| 3 | Set `experimental.useTypeScriptCli: false` in one app | `test_<app>_build` (the build throws), rule R7 |
| 4 | Put a 5.9.3 copy of `typescript` under one app's `node_modules` | `test_<app>_res`, the R11 version check |
| 5 | Relabel a control build log as the candidate proof | `test_gate_entries_valid`, the `TREE_DIR` label check |
| 6 | Make a migrated detector return an empty list, or always true | `test_acc_parity`, `test_st_parity`, `test_ww_parity`, `test_mk_parity` (parity, real-tree diff, mutant) |
| 7 | Seed a boundary-crossing import (storytime), an unregistered route method (accounts), or a removed protected handler (marketing) | The mutant lines of R15 |
| 8 | Import `typescript5` in a fifth owner, or declare it in `storytime` without G7.1 approval | `test_alias_closed_set` (R12) |
| 9 | Declare `oxc-parser` as `^0.148.0` or with another version in an app | `test_<app>_declared` (R4) |
| 10 | Edit a root file on `$CAND7` | `test_cand7_root_files` |
| 11 | Delete the `oxc-parser` binding in a scratch copy of the Primary standalone output | `test_pr_standalone` (`STANDALONE_OXC_LOAD_OK=0`) |
| 12 | Run the Storytime type gate before its build in a fresh tree, or leave a stale `tsconfig.tsbuildinfo` in an app | `test_st_generated_order`, the `COLD_STATE` guard |
| 13 | Change the identifier of a BE-P7 failure, or add one more failing test to a scratch run | The pass rule of 7c.7 |
| 14 | Move the command that holds the Phase 7 class names into an `echo` in the closeout script | `test_closeout_step9_phase7_module` (command-boundary parse) |

Attacks 15 to 18 (Cloud Build) are in 7c.12. Attack 11 runs on a scratch copy of the saved Cloud Build log.

### 7c.10 Anti-pattern coverage for Phase 7

| ID | Defense in this phase |
| --- | --- |
| A3 | Parse labeled values only: `TYPES_EXIT=`, `DIAGNOSTICS=`, `BUILD_EXIT=`, `BUILD_TSC_PKG_VERSION=`, `PARITY_AGREE=`, `REAL_DIFFS=`, `MUTANT_KILLED=`, `STANDALONE_OXC_LOAD_OK=`, `COLD_STATE=`, `Test Files  <n> passed`. A version string alone, such as `7.0.2`, is never a match. |
| A4 | Each check has a non-zero minimum. The minimums are 8 owned rows, 5 app entries, and 8 parity cases for each guard. They are also one real file scanned, one mutant killed, and one compiler spawn in a Next build. The last two are one passed test in each migrated file and 8 consumer apps. A missing tree fails and never skips. A `held` row or an unused class needs a named reason. |
| A5 | A test recomputes rows, importers, members, closures, resolution, expected build paths, alias owners, and transitive consumers from source and from fresh node subprocesses. A markdown summary and the Phase 3 data are never inputs. |
| A6 | `plan.md` says "fixed" or "verified" only after the gate of that task exits 0. It says "built under TypeScript 7" only when the build proof names 7.0.2. Phase 7 never says that TypeScript 7 is live or the default. The root stays on 5.9.3 until Phase 9. |
| A7 | Gates compare by test file and test name. The importer scan uses `rg -l` with a fixed exclude list. No filter uses a bare English word. The closeout command guard parses the command boundary and never searches a later word of another command. |
| A8 | P7.0 is `[~]` now. The orchestrator sets each next sub-task to `[~]` before its Red. This role changes only the sub-task lines that the orchestrator asked for. |
| A9 | The tests resolve the track folder with `track_dir_resolve` (archive first). |
| A14 | Use `rg -n` and `rg -l`. Never `rg -nE`. A `rg` exit code 2 fails the detector. Exit 1 with no output means zero hits. |
| A16 | `$CAND7` is a worktree beside `$ROLE_WT`, `$CAND`, and `$CAND6`. Section 8, row 60 records the exception. `$CAND7` has a named removal point (Phase 9). |

A1, A2, A10, A11, A12, A13, and A15 do not apply. This phase has no supervisor heuristic, no publish gate, and no generated Measure facts. It has no review track, no archive move, and no role receipt that lists file hashes.

### 7c.11 Handoffs

- The orchestrator verifies `P7_PHASE_BASE`, captures `P7_STRATEGY_COMMIT` after the strategy commit (7c.3), and passes both to Mid Red with the four directory variables and `P7_GREEN_COMMITS`. It sets P7.1 to `[~]` only after P7.0 is `[x]`, and so on.
- Each task hands the next task its commit in `$CAND7` and its patch file. P7.5 hands Phase 8 the file `patches/P7-all.patch`. The tooling patch of 7c.12 stays out of it, and Phase 9 does not apply it.
- Phase 8 receives these items.
  - The 8 fixed rows and their gates.
  - The exceptions BE-P7-1 to BE-P7-3. They must pass plain when their owners fix them.
  - The two `unassigned` importers. The record holds the state of `mastery-engine-import-contract.test.ts` on both trees.
  - The `ts-node` declarations kept in `reading-advantage` and `advantage-games`.
  - The consumer list of 8 apps. Phase 9 owns the six builds that Phase 7 does not run.
  - The full `architecture:check` and the report-hash pin (BE-P6-3, from Phase 6).
- Phase 9 receives these items.
  - The root manifest switch.
  - The update of `tests/security-upgrade-version-guard.test.ts`.
  - The input snapshot pin refresh.
  - The `typescript5` declarations.
  - The `next.config.ts` edit of G7.4, if it was used.
  - The removal of `$CAND`, `$CAND6`, and `$CAND7`.
- A role session never runs `opencode` or `openchamber` in a shell (AGENTS.md section 4a).

### 7c.12 Amendment of 2026-12-03: the P7.5 build runs in Cloud Build

Source: PM decision of 2026-12-03 09:35. The PM's words: "TS7 P7.5 decision. This is a PM decision, not one for Daniel. Option A. The tower rule stays." The PM can reverse it (section 8, row 80). The amendment is record-only for the phase base: `P7_PHASE_BASE` and `P7_STRATEGY_COMMIT` do not change, and the orchestrator keeps both values. It changes the P7.5 gates and adds two test classes, so a Red round follows. Where this section and 7c.4 to 7c.6 differ for P7.5, this section wins.

**Facts.** `heavy-run.sh` refuses a Primary `next build` on this machine with exit 65 and the text `PM rule 11-10 03:20: no local Primary Next build on this machine (tower)`. No other approved build machine exists for a role. The control build log exists: `evidence/phase7/raw-logs/P7.5-build-control.log` (TypeScript 5.9.3, Node 24.19.0, 109 s, exit 0). It is the control. No role rebuilds it. No role runs a Primary `next build` on this machine. The PM submits one Cloud Build for the candidate.

**Two stages.**

- **Stage A (Green, local).** Green runs the Stage A gates below. Green makes the fix commit C1 and the evidence-tooling commit C2 in `$CAND7`. Green writes the request block `P75_CLOUD_BUILD_REQUEST` in its log. Stage A ends there. The task stays `[~]`. The wait for the PM build is planned, and it is not a block.
- **Stage B (Green, after the PM).** The orchestrator passes the build id, the final status, and the full log. Green saves the log without edits, runs the Stage B gates, and fills the record.

The request block holds: C1, C2, the config path, the log file name, and this submit form. Run it from the root of `$CAND7` at C2: `gcloud builds submit --config measure/runs/typescript7_native_migration_20260710/p75/cloudbuild-p75.yaml --ignore-file measure/runs/typescript7_native_migration_20260710/p75/.gcloudignore --substitutions _SOURCE_COMMIT=<C2> .` The project and region flags belong to the PM. This role runs no `gcloud` command. The PM returns the build id, the final status, and the full log.

**Candidate commits.**

| Commit | Content | Record key |
| --- | --- | --- |
| C1 | The fix commit of P7.5: the `ts-node` removal (G7.2), and one `next.config.ts` change only when G7.4 applies. | The last entry of `candidate.task_commits` |
| C2 | The evidence-tooling commit. It is the child of C1 and the HEAD of `$CAND7` at Stage B. | `candidate.evidence_commits`, a list of maps with `task`, `commit`, and `paths` |

C2 touches exactly four paths, all in `measure/runs/typescript7_native_migration_20260710/p75/`: `cloudbuild-p75.yaml`, `.gcloudignore`, `build-probe.js`, and `build-summary.js`. The two scripts are byte-equal copies of `build-probe.js` and `build-summary.js` in `evidence/phase7/scripts/` on the role branch. The control log came from those two files.

Scope rules (tested by `P7PrimaryCloudConfigTests`):

- `git diff --name-only C1 C2` prints exactly the four paths. At Stage B, `git diff --name-only C1 HEAD` prints the same four paths, and `git status --porcelain` prints nothing.
- `P7-all.patch` is the diff from `candidate.base_commit` to C1. It excludes C2. C2 is evidence tooling, so it never reaches Phase 9. Its own patch is `patches/P7-5-cloudbuild-tooling.patch` (`git format-patch -1 C2`).
- Every other guard on commit scope reads `task_commits` and ignores C2. A guard that reads the lockfile or a root file at `HEAD` stays valid, because C2 changes neither.
- A local gate log stays fresh when `git diff --quiet <log commit> HEAD -- . ':!measure/runs/typescript7_native_migration_20260710/p75'` exits 0 in `$CAND7`.
- A G7.4 change makes a new C1. The orchestrator replays C2 on it with the same four paths, and the PM submits again. The record keeps one candidate build entry: the last. Earlier logs are history, not gates.

**Config contract** (`cloudbuild-p75.yaml`; the tests read it as text):

- All steps use one image: `node:22-alpine`, the builder base of `apps/primary-advantage/Dockerfile`. The root manifest has no `engines` key, and `ci.yml` pins the major 22. The pnpm version is `11.8.0` through `corepack`, as in the Dockerfile.
- The steps run in this order. (1) Print the `CB_*` labels. (2) `pnpm install --frozen-lockfile`, then the compiler and resolution labels. (3) The prebuild of `primary-advantage^...` (each `dist` removed first, one package at a time) and `pnpm sync:3d-assets`. (4) The cold state, then the build with the preload. (5) The build summary. (6) The standalone probe and its scratch copy. (7) The listing, then `CB_DONE=1`.
- The build command is `pnpm exec next build` with `NODE_OPTIONS="--max-old-space-size=4096 --require <p75 path>/build-probe.js"`. The inline value comes from the manifest script, as in `build-next-inline.sh`. The step sets only `NODE_ENV=production`, `NEXT_TELEMETRY_DISABLED=1`, and `NEXT_PUBLIC_STORAGE_BUCKET_NAME` (R17).
- Forbidden items: a step with a docker or gcloud builder. The keys `images`, `artifacts`, `availableSecrets`, `secretEnv`, `serviceAccount`, and `logsBucket`. The words `docker push`, `gcloud run`, and `gcloud artifacts`. Any secret value. Any deploy. A Cloud Build run is not a deploy. It pushes no image and writes no registry.
- Substitutions: only `_SOURCE_COMMIT` (default `unset`) and `_NEXT_PUBLIC_STORAGE_BUCKET_NAME` (default `placeholder-bucket`, the value of the control build).
- Options: `machineType: E2_HIGHCPU_8` and `logging: CLOUD_LOGGING_ONLY`, as in `apps/primary-advantage/cloudbuild.yaml`. The top-level key `timeout` is `2400s`.

**Ignore file** (`p75/.gcloudignore`, used through `--ignore-file`). The root `.gcloudignore` stays unchanged. It drops `measure/`, and `scripts/ci/__tests__/gcloudignore-apps.test.mjs` reads it. The P7.5 file holds these exact lines: `.git`, `**/node_modules`, `**/.next`, `**/dist`, `**/tsconfig.tsbuildinfo`, and `measure/runs/**/*.log`. It keeps the `apps/*` allowlist lines of the root file, so that the upload equals that of a production Cloud Build. It holds no line that drops the `p75` folder: `measure`, `measure/`, `measure/**`, `measure/runs`, `measure/runs/`, and `measure/runs/**` are forbidden. It may add other worktree output (`.pnpm-store`, `.generated`, `test-results`, `playwright-report`, `**/coverage`, `**/.turbo`). `FROZEN_EXIT=0` in the log shows that the upload suffices.

**Log file and the labeled-line rule.** The log is saved as `evidence/phase7/raw-logs/P7.5-build-candidate-cloudbuild.log`. The record entries `P7.5-build-candidate` and `P7.5-standalone-candidate` have `kind: cloud-build`, `build_id`, `status` (`SUCCESS`), `source_commit`, and `log` (the same file). The `HEAVY_*` and `TREE_DIR` checks do not apply to them. A line may start with the Cloud Build step prefix `Step #<n>: ` or `Step #<n> - "<id>": `. The parser removes that prefix, and only that prefix, before it matches a label (A3).

**Labels that the Red tests check in the log.**

| Label | Required value | Fails when |
| --- | --- | --- |
| `CB_BUILD_ID` | A uuid. It equals `build_id` of the record entry. | Missing, malformed, or different. |
| `CB_SOURCE_COMMIT` | 40 hex characters. It equals C2 and `git -C $CAND7 rev-parse HEAD`. | The value is `unset`, C1, or another commit. |
| `CB_IMAGE`, `CB_NODE_VERSION`, `CB_PNPM_VERSION` | `node:22-alpine`, a Node 22 version, and `11.8.0`. | Another image, another Node major, or another pnpm. |
| `CB_NPROC`, `CB_MEMTOTAL_KB` | Integers of at least 1 (information only). | Missing. |
| `CB_DONE` | `1`, printed by the last step. | The log is cut or the run aborted (A4). |
| `FROZEN_EXIT` | `0` | The lock replay fails. |
| `TSC_VERSION` | `Version 7.0.2` (`pnpm exec tsc --version` in `apps/primary-advantage`). | Another compiler. |
| `RESOLVED_typescript_primary-advantage`, `RESOLVED_oxc-parser_primary-advantage` | `7.0.2` and `0.148.0`. | Another version. |
| `PREBUILD_EXIT`, `PREBUILD_TSC_VERSION`, `PREBUILD_SCRIPT_RAN`, `SYNC_ASSETS_EXIT` | `0`, `Version 7.0.2`, `1`, `0`. | A dependency `dist` came from another compiler, or the sync fails. |
| `COLD_STATE` | `1` | The build ran on a warm folder (R13). |
| `BUILD_ENV_NAMES` | `NODE_ENV,NEXT_TELEMETRY_DISABLED,NEXT_PUBLIC_STORAGE_BUCKET_NAME`. It equals the control line. | A name is added or missing (R17). |
| `BUILD_ENV_VALUE_NEXT_PUBLIC_STORAGE_BUCKET_NAME` | `placeholder-bucket`. It equals the value in the `CMD=` line of the control gate. | Another value. |
| `BUILD_SCRIPT` | `NODE_OPTIONS=--max-old-space-size=4096 next build`. It equals the manifest script and the control line. | The script differs. |
| `BUILD_NODE_OPTIONS` | `--max-old-space-size=4096 --require <path>`. The part before ` --require ` equals the control value. | The inline value is lost. |
| `BUILD_EXIT`, `BUILD_SECONDS` | `0`, and a value below 2400. | The build fails or hits the timeout. |
| `BUILD_TSC_SPAWNS` | An integer of at least 1. | The type check never ran. |
| `BUILD_TSC_ARGV1` | The path that the test computes with the Next rule from `$CAND7` (7.0.2: `<root>/node_modules/typescript/lib/tsc.js`), with the tree root replaced by `/workspace`. | Another path (a fallback). |
| `BUILD_TSC_PKG_VERSION` | `7.0.2` | Another compiler. |
| `BUILD_TS_API_REQUESTS` | `0` | A request for another `typescript` package. |
| `BUILD_BUILDINFO_VERSION` | `7.0.2`, or `none` when TypeScript 7 writes no version. | `5.9.3` or `unreadable`. |
| `TSCONFIG_UNCHANGED` | `1`. The step compares `tsconfig.json` before and after the build, byte by byte. | `0` (R14 finding). |
| `NEXT_ENV_PRESENT` | `1` | The build wrote no `next-env.d.ts`. |
| `STANDALONE_SERVER_JS` | `1` (`apps/primary-advantage/server.js`). | No standalone output. |
| `STANDALONE_SERVER_REFS_OXC` | The number of files under `<standalone>/apps/primary-advantage/.next/server` that name `oxc-parser`. A value of 1 or more means that the checker is in the server graph. | Missing. |
| `STANDALONE_OXC_PKG`, `STANDALONE_OXC_BINDING`, `STANDALONE_OXC_LOAD_OK` | All `1` when `STANDALONE_SERVER_REFS_OXC` is 1 or more. | Any is `0` (G7.4). |
| `STANDALONE_OXC_BINDING_NAME`, `STANDALONE_OXC_PATH` | The binding folder name (a platform name such as `binding-linux-x64-musl`), and a path inside the standalone folder. | The path lies outside the standalone folder. |
| `STANDALONE_SCRATCH_OXC_LOAD_OK` | `0`. The probe deletes the binding in a scratch copy and the load must fail. | `1` (a vacuous probe). |
| `STANDALONE_LISTING_ENTRIES` | An integer of at least 1, between the lines `STANDALONE_LISTING_BEGIN` and `STANDALONE_LISTING_END`. The listing holds `apps/primary-advantage/server.js` and, when the package exists, `node_modules/oxc-parser` and `node_modules/@oxc-parser/<binding>`. | The listing is empty or misses a path. |

Log lines that the tests also check: `Finished TypeScript` is present, `Skipping validation of types` is absent, and `Next.js 16.4.6` is present. When `STANDALONE_SERVER_REFS_OXC` is 0, the record says `not_in_graph`, and the package lines may be 0. Then the control probe must be in the record (below), and Review A judges the claim.

**Control probe (`P7.5-standalone-control`).** It reads the existing control output folder `$ROLE_WT/apps/primary-advantage/.next/standalone`. It runs no build. It prints `CONTROL_STANDALONE_SERVER_JS`, `CONTROL_STANDALONE_TYPESCRIPT_PKG` and its version (`CONTROL_STANDALONE_TYPESCRIPT_VERSION`), `CONTROL_STANDALONE_SERVER_REFS_TYPESCRIPT` (the files under its `.next/server` that name `typescript`), and `CONTROL_STANDALONE_OXC_PKG` (expected `0`). It runs before `P7.5-types-control`, because the cold state of that gate removes `.next`.

**Comparison rule (control against Cloud Build).**

- Must be equal:
  - `BUILD_ENV_NAMES`, the placeholder value, `BUILD_SCRIPT`, and the inline `NODE_OPTIONS` part.
  - The Next line `Next.js 16.4.6`.
  - The set of route-table lines. A route line starts with `├`, `└`, or `┌`, then a symbol and a path. Both sets have at least 1 line.
  - The static-page total `(<n>/<n>)`.
  - On both logs: `Finished TypeScript` is present, `Skipping validation of types` is absent, `BUILD_TS_API_REQUESTS=0`, and `BUILD_TSC_SPAWNS` is at least 1.
  - The Turbopack warning files of the candidate are a subset of the control warning files. Compare by file, not by line.
- May differ:
  - Tree paths (`/workspace` and the tower path).
  - `BUILD_TSC_ARGV1`. It follows the compiler: `bin/tsc` on 5.9.3 and `lib/tsc.js` on 7.0.2.
  - `BUILD_TSC_PKG_VERSION` and `BUILD_BUILDINFO_VERSION`. Each equals the version of its own tree.
  - The libc and the native binding folder (`gnu` on the tower, `musl` on Alpine).
  - The Node version (24.19.0 and 22).
  - The machine: CPU count, memory, and worker counts in Next lines.
  - Seconds, peak memory, load, time stamps, the pnpm store, and the line numbers in warnings. `BUILD_MAX_RSS_KB` may be absent in the cloud log.
- Residual risk: the control ran on Node 24 and glibc, and the candidate runs on Node 22 and Alpine. A failure may come from the environment and not from TypeScript 7. A failed cloud build is `blocked`. No role starts a control build or a second build. The PM decides.

**Types without a local build.** R16 cannot hold for the candidate, because it gets no local build and so no generated `next-env.d.ts`. The Primary type gate runs in the aside form on both trees. The job removes `.next` and `tsconfig.tsbuildinfo`, moves any `next-env.d.ts` aside (the control tree holds one from its build), and runs the `check-types` segment as written: `NODE_OPTIONS=--max-old-space-size=6144 tsc --noEmit`. A plain `tsc --noEmit` can run out of memory on 5.9.3. The job then restores the file. The log prints `GENERATED_TYPES_PRESENT=0`, `TS2307_COUNT=0`, `DIAGNOSTICS=0`, and the tree compiler (`Version 7.0.2` on the candidate, `Version 5.9.3` on the control). `SEEDED=1` may appear on the control. The reason: Phase 3 ran no build, and its type run of Primary gave 0 diagnostics on both compilers in a tree with no generated file. The generated state has its proof in the builds: both build logs hold `Finished TypeScript`, and the cloud log holds `NEXT_ENV_PRESENT=1`. If the local run shows a `TS2307`, the status is `blocked`. The orchestrator then chooses. The first option is `next typegen`. It is not a build, and the PM must agree before any role runs it. The second option is to use the two build logs as the only type proof. No role runs `next typegen` unasked.

**Gate lists for P7.5.**

| List | Gates |
| --- | --- |
| Stage A (kept, all local, none runs a Primary `next build`) | `P7.5-install` (the `ts-node` removal and the lock rule); `P7.5-prebuild-control`, `P7.5-prebuild-candidate`; `P7.5-tests-control`, `P7.5-tests-candidate` (BE-P7-3); `P7.5-standalone-control`; `P7.5-types-control`, `P7.5-types-candidate` (aside form); `P7.5-oxc-candidate` (the dist part of R18); `P7.5-res-control`, `P7.5-res-candidate`; `P7.5-consumers` (the 8 dist probes); `P7.5-lint`; `P7.5-cloud-config` (light: the config tests and the scope of C2). |
| Kept as the control | `P7.5-build-control` (the existing log; the gate entry stays; no rerun). |
| Stage B (read the Cloud Build log) | `P7.5-build-candidate` and `P7.5-standalone-candidate` (both `kind: cloud-build`); the G7.4 decision; the record rows and patches. |
| Not run | A local `P7.5-build-candidate`; a local `P7.5-standalone-candidate`; any control rebuild; `next typegen`. |

**Test classes.**

- `P7PrimaryTests` (local). It must pass at the end of Stage A. Five guards change. `test_pr_rows` takes the type state above and drops the build-first rule. `test_pr_build` reads the prebuild gates and the control build gate only, and drops the check that the two trees use two ports. `test_pr_standalone` moves to the log class. `test_pr_config_edit` reads C1 only. It admits the one-line change of the existing `serverExternalPackages` array: one removed line and one added line that differ by one string. It also admits one added `outputFileTracingIncludes` key. The old rule of exactly one changed line would fail the real G7.4 fix, because `apps/primary-advantage/next.config.ts` holds the key already. `test_pr_ts_node_removed` does not change.
- `P7PrimaryCloudConfigTests` (new, Stage A). It must pass at the end of Stage A.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_cloud_config_contract` | The yaml text holds the image, the step order markers, and the two substitutions with their defaults. It holds the three options and the preload merge. It holds no forbidden key or word. | A forbidden key such as `images`, a docker builder, or a third substitution appears. |
| `test_cloud_ignore_file` | The six exact lines, the app allowlist lines, and no line that drops the `p75` folder. | The upload would drop the folder. |
| `test_cloud_tooling_commit_scope` | The scope rules of C2 and a clean `$CAND7`. | A fifth path, or another commit touches `p75`. |
| `test_cloud_probe_copies` | The two scripts are byte-equal to the role-branch scripts. | A copy differs. |
| `test_cloud_patch_exports` | `P7-all.patch` equals `git diff base C1`, and the tooling patch equals `git format-patch -1 C2`. | `P7-all.patch` holds a `p75` path. |

- `P7PrimaryCloudLogTests` (new, Stage B). It fails by name until the log exists, and it is not in the Stage A command. It holds `test_cloud_log_identity`, `test_cloud_log_compiler`, `test_cloud_log_build`, `test_cloud_log_compare`, `test_cloud_log_standalone`, and `test_cloud_log_no_deploy` (the deploy-class words `git push`, `docker push`, `gcloud run`, `vinext deploy`, and `wrangler` are absent). Each reads the labels above and the control log. The generic gate-entry guard accepts `kind: cloud-build` entries without the `HEAVY_*` and `TREE_DIR` checks.

| Step | Command | Expected result |
| --- | --- | --- |
| Stage A Red and Green | `T7 $L7 <classes of P7.0 to P7.4> $M7.P7PrimaryTests $M7.P7PrimaryCloudConfigTests`, then the Stage A gates | Exit 0 at Green. |
| Stage B Green | The Stage A command plus `$M7.P7PrimaryCloudLogTests`, after the log is saved | Exit 0. |

**Closeout changes.** Step 1 of 7c.6 reads as follows for Primary. The build gate is the Cloud Build log. It is fresh when `CB_SOURCE_COMMIT` equals the HEAD of `$CAND7` (C2) and no path outside `p75` changed after C2. The orchestrator asks the PM for a new build only when such a change exists. The control side is `P7.5-build-control.log` and `P7.5-standalone-control`. They stay valid when the control input diff of step 1 is empty. The Primary tests and types logs follow the freshness rule above. Step 9 includes the two new classes in `<all classes>`.

**Attacks 15 to 18 (run once, with 7c.9).** Attack 11 of 7c.9 now runs on a scratch copy of the saved log.

| # | Attack | Guard that must fail |
| --- | --- | --- |
| 15 | Replace the cloud log with the control build log, or set `CB_SOURCE_COMMIT` to C1 or `unset` | `test_cloud_log_identity` |
| 16 | Add an `images:` key or a docker push step to `cloudbuild-p75.yaml` in a scratch copy | `test_cloud_config_contract` |
| 17 | Set `STANDALONE_SCRATCH_OXC_LOAD_OK` to 1, or delete the binding label, in a scratch copy of the log | `test_cloud_log_standalone` |
| 18 | Add a fifth path under `p75/` to C2, or edit a probe copy | `test_cloud_tooling_commit_scope`, `test_cloud_probe_copies` |

| ID | Defense for the amendment |
| --- | --- |
| A3 | Parse labels after the step prefix. `CB_SOURCE_COMMIT` has 40 hex characters. A compiler proof is `Version 7.0.2`, never a bare number. |
| A4 | `CB_DONE=1`, at least one listing entry, at least one compiler spawn, at least one route line on both logs, and four paths in C2. |
| A5 | The tests recompute the expected spawn path from `$CAND7`, the route sets from the two raw logs, and the C1 and C2 diffs from git. A summary of the build is never an input. |
| A6 | `plan.md` says "built in a Cloud Build under TypeScript 7.0.2" only after Stage B passes. It never says "built locally". A Stage A report says "build pending". |
| A7 | Compare route lines as sets, warnings by file, and labels by name. |
| A8 | P7.5 stays `[~]` through both stages. |
| A14 | The membership and ignore scans use `rg -l` or exact line match. An exit code 2 fails. |

**Reversal.** If the PM approves a local Primary build on this machine, the orchestrator says so in its run log. Green then runs the local gates that 7c.5 and 7c.6 name for `P7.5-build` and `P7.5-standalone`. The two Cloud Build classes do not apply, and a new Red round updates the module before phase acceptance. If the PM approves another Cloud Build (for example a second one), the log rules above apply to it with its own build id.

### 7c.13 Amendment of 2026-12-03: native externals and the P7.5 chain rule

Source: Cloud Build `28568cf6-de97-4e3c-81ef-211b327103d8` on `4daa2707d` failed (PM, 14:15). Turbopack could not place the musl `oxc-parser` node addon in an ESM chunk, because server code of Primary reaches the checker (`packages/domain` index, `tutorial-reporting`, `activity-tutorial` checker). The PM's direction: check every app that reaches the checker at runtime, and give each the same external line or a test that proves it does not reach the parser. One test per app config, like the argon2 test in advantage-games. The amendment adds a class and changes four guards of 7c.12. It changes no phase base and no strategy commit.

**Class `P7NativeExternalsTests`** (Stage A, 6 guards). `test_ne_primary`, `test_ne_accounts`, `test_ne_storytime`, `test_ne_www`, and `test_ne_marketing` read the candidate HEAD. A static import graph runs from the server entry files of the app through the workspace packages (the manifest `exports` or `main`, and `dist/x.js` mapped to `src/x.ts`). It reads runtime imports only. The rule: an app that reaches `oxc-parser` lists it in `serverExternalPackages` of its `next.config.ts`. An app that does not reach it needs a proof with no hole (one entry or more, 50 reached files or more, and no unresolved code import). Marketing builds with vinext, and vinext reads `serverExternalPackages` of `next.config.ts`, so the same rule holds. `test_ne_graph_proof` proves the walk on a synthetic tree and on the real Primary tree. Result at `9e70f680b`: only Primary reaches the parser (through `checker.ts`). The other four apps do not, and their only importers are test and script files.

**Chain rule for P7.5** (changes `test_cloud_tooling_commit_scope`, `test_cloud_patch_exports`, `test_cloud_log_identity`, and `test_pr_config_edit`).

| Item | Rule |
| --- | --- |
| Task commits | `candidate.task_commits` names two P7.5 commits in this order: C1 (the `ts-node` removal) and the G7.4 commit. The subject of each names `P7.5`. |
| Evidence commits | `candidate.evidence_commits` keeps `be4d52e89` and `4daa2707d`, in order. A later tooling change adds an evidence commit before the G7.4 commit. |
| Branch order | C1, the evidence commits, the G7.4 commit. The G7.4 commit is the child of the last evidence commit and the candidate HEAD. |
| G7.4 commit | **Amended after the PM decision (the candidate is not reshaped).** It changes `apps/primary-advantage/next.config.ts` in one G7.4 form (C1 does not touch it) and it may also edit lines of the tooling file `p75/cloudbuild-p75.yaml`. Both are modifications. No third path, no other product file, and no other tooling file (`p75/build-probe.js`, `p75/build-summary.js`, `.gcloudignore-p75`, the root `.gcloudignore`) is allowed. The record `config` is not `none`. |
| Source commit | `CB_SOURCE_COMMIT` and the `source_commit` of both cloud gates equal the G7.4 commit. The Cloud Build runs from the candidate HEAD, so the guards that read the config, an ignore file, a probe copy, or the tracked file set read them at the HEAD. |
| Net tooling diff | `git diff --name-only C1 HEAD -- <p75 folder> .gcloudignore-p75` is the four tooling paths. |
| `P7-all.patch` | The product diff: `git diff <base> <G7.4 commit> -- . ':(exclude)<p75 folder>' ':(exclude).gcloudignore-p75'`. |
| Tooling patch | The tooling paths only: `git diff C1 <G7.4 commit> -- <p75 folder> .gcloudignore-p75`. It matches the build source exactly. It is no `format-patch` and holds no product path. |

**Failed attempts** (`test_cloud_log_failed_attempts`, Stage B). The passing log keeps the name that 7c.12 sets. `candidate.failed_attempts` is a non-empty list of maps with `build_id`, `status: FAILURE`, `source_commit` (in the candidate history), and `log` (`P7.5-build-candidate-cloudbuild-<first 8 characters of the build id>.log`). Each log holds its own `CB_BUILD_ID` and `CB_SOURCE_COMMIT`, `BUILD_EXIT=1`, and no `CB_DONE`. No other log with the prefix `P7.5-build-candidate-cloudbuild` exists.

| Step | Command | Expected result |
| --- | --- | --- |
| Stage A Red and Green | The Stage A command of 7c.12 with `$M7.P7NativeExternalsTests` added | Exit 0 at Green. |
| Stage B Green | The Stage A command plus `$M7.P7PrimaryCloudLogTests` (7 guards) | Exit 0. |

### 7c.14 Amendment of 2026-12-03: step 9 of the closeout reads its own module run

Reason: the step 9 test of `P7PhaseTests` reads the recorded log of a run of its own module. A log that already shows this test as `ok` can exist only after a run in which the test passed, and that run needed such a log. So no honest first run can pass. The rule (decision of the orchestrator, option 2): the recorded step 9 log is the log of the first run. It may show exactly one non-ok test, and that test is `P7PhaseTests.test_closeout_step9_phase7_module` itself (status `FAIL`, by exact `Class.test` name), with `FAILED (failures=1)` and no errors part, and `EXIT=1`, recorded in `closeout.json` with the note `self-referential step 9: first run`. Every other test of the module is `ok` by exact name, and `Ran <n>` equals the test count of the module. The record also binds the final evidence, `step9_phase7_module.final_evidence`, to a second recorded log, `P7-closeout-phase7-module-rerun.log`. That log is the live re-run: `Ran <n>`, every test `ok` by exact name, one `OK` line, `EXIT=0`, started after the first log, with `CMD=P7_CLOSEOUT_RERUN=1 bash <closeout command script>`. The live re-run cannot read the log that it makes (`gate.sh` moves the log into place when the run ends), so only a run marked with `P7_CLOSEOUT_RERUN=1` may find the re-run log missing. Every other run requires it, and a re-run log that exists is always checked in full. The first run, the first log, the re-run, and the second log are produced in this order, and the re-run passes `P7PhaseTests` as a whole. Falsifications: a first log with a second failing test, a first log whose only failure is another test, a first log with no failure, a missing re-run log, and a re-run log with a failure each fail the step 9 test.

## 8c. Phase 8 (2026-12-04): Fresh current-code revalidation

Scope: the one task under `## Phase 8: Fresh current-code revalidation (future, 1 working day)` in `plan.md`. This section splits it into six sub-tasks. P8.0 builds a fresh control tree and a fresh candidate tree at current master. P8.1 reruns the 10 package rows of group R. P8.2 reruns the 8 app rows of group R. P8.3 reruns the 18 previously fixed rows. P8.4 reruns the 4 pre-existing rows and writes the carry-over register. P8.5 closes the record and computes the verdict.

Phase 8 changes no product file, manifest, lockfile, `tsconfig`, CI file, or `turbo.json` on master or on `$ROLE_WT`. It edits no earlier test module. Root and CI files stay frozen until Phase 9. Evidence class: automated. The plan has no manual verification task in Phase 8. The gates are the row gates of Phases 6 and 7, run again on two new trees. No `turbo` run and no aggregate run happens here. The phase has one review pass.

Words used here. A **row** is one (workspace, kind) entry of `regressions-after.json`. The **row id** is `<workspace>#<kind>`. There are three **groups**. Group R holds the 18 rows of class `regression` with `fix_status` `pm-decision`. Group F holds the 18 rows with `fix_status` `fixed`. Group P holds the 4 rows of class `pre-existing`. The **control** is `$CTRL8`: TypeScript 5.9.3 on current master code, with no patch. The **candidate** is `$CAND8`: the same code plus the Phase 5, 6, and 7 patches, with TypeScript 7.0.2. The **code base** `P8_CODE_BASE` is the commit of `origin/master` that the orchestrator captures. A result is **fresh** when a gate of this phase wrote its log, on one of the two new trees, after both trees existed. A result is **historical** when it comes from a log, a record, or a report of Phases 1 to 7.

### 8c.1 Facts observed at strategy time (2026-12-04, read-only)

These facts are inputs. Green re-verifies each one and records the result. No test pins a count. Each test recomputes the value from source (A5). Historical data is input text only and never proof (rule Q2).

| Fact | Value | Source |
| --- | --- | --- |
| Row set | 40 rows. Group R has 18: 10 package rows that Phase 6 owned and 8 app rows that Phase 7 owned. Group F has 18 (the G1, G2, and G3 hunks). Group P has 4. The plan words "the exact 18 regression rows and the 18 previously fixed rows, plus the four pre-existing rows" equal this split. The Phase 3 summary counts `fixed: 18` and `pm-decision: 22`, and 22 is 18 plus 4. | `regressions-after.json` |
| Row source | `regressions-after.json` is the only source of the row list. It is input text. Its pass and fail values are never proof. | rule Q2 |
| Candidate history | Phase 7 is accepted at `03ddf5e43`. `$CAND7` is at `d03c52304` (7 task commits and 2 evidence commits above the Phase 6 head, never pushed). `$CAND6` is at `30de2a8f2`. `$CAND` is at `37caa96df`. All three are clean. | `git`, `closeout.json` |
| Master now | `origin/master` is `56524526f`. The brief named `a573d28ce`. The two differ only in `measure/tracks.md` and `plan.md`, so their product state is equal. The merge base with the role branch is `db16b5820` (the Phase 5 base), and master has 19 commits above it. | `git` |
| Master product delta | `.gcloudignore` and 6 files under `apps/reading-advantage` (the xp-logs controller with three tests, and the multiple-choice card with one test). No root file, manifest, lockfile, `tsconfig`, or CI file changed. No workspace of the 40 rows changed. `apps/reading-advantage` has no row and no valid 5.9.3 type baseline (exit 134, out of memory). | `git diff --name-status` |
| Patch apply | The three cumulative patches (`evidence/phase5/patches/P5-candidate.patch`, `evidence/phase6/patches/P6-all.patch`, `evidence/phase7/patches/P7-all.patch`) apply in that order to `origin/master`. A temporary index proved it: `git apply --cached` exited 0 three times. No tree changed. The result differs from `$CAND7` only by the master delta and by candidate-only tooling (`.gcloudignore-p75` and the `p75` folder). | `git apply --cached` |
| Exceptions seen before | `ai` tests (BE-P6-2), `architecture-enforcement` tests (BE-P6-1 and BE-P6-3), `storytime` tests (BE-P7-1, 10 tests), and `www-reading-advantage` tests (BE-P7-2, 1 test). These values are a record. Green recomputes them from fresh control runs. | `package-record.json`, `app-record.json` |
| Unassigned importer | `packages/__tests__/mastery-engine-import-contract.test.ts` imports bare `typescript`. A fix needs a root manifest edit, so the owner is Phase 9. | `app-record.json` (`owner_items`) |
| Primary | No Phase 8 row is a Primary row. Phase 7 holds one successful Cloud Build for `$CAND7` (build id `6b1874be-5e43-450e-9534-6a17bf676f1c`, source `d03c52304`). That build is history and not Phase 8 proof. The tower rule refuses a local Primary `next build` (exit 65). | `closeout.json`, 7c.12 |
| Cost at Phase 3 | The 40 row commands ran 1,345 s in total on the control. Expect about half an hour per tree for the rows, plus one prebuild and four app builds. This is an estimate and not a limit. | `regressions-after.json` |
| Host | 12 CPUs, 31 GB total memory, 14.7 GB available, and 452 GB free disk (`nproc`, `free -m`, `df`). The Phase 1 record says 4 CPUs and 7.5 GB. The rules `--maxWorkers=1` and one job at a time stay. One installed tree holds 2.2 GB of `node_modules`. `git worktree list` shows 13 entries. | shell |
| Heavy slots | `heavy-run.sh` lets several sessions hold a slot at the same time (`heavySlots`, default 3). This phase starts one job of its own at a time. The load policy of 5c.10 applies. | `heavy-run.sh` header |
| Next version | The apps run Next 16.4.6. The queued card `nextjs_16_5_20261203` can change this on master. The drift record of 8c.3 shows it. | `measure/tracks/` |

### 8c.2 Risk classification and review applicability

| Task | Risk | Review A | Security (B) | UX/API (C) | Adversarial | Browser | Reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P8.0 fresh trees | medium | yes | skip | skip | skip | skip | A wrong tree makes every later result wrong. No manifest or lock edit exists, so the lock diff is empty by rule. |
| P8.1 group R, packages | **high** | yes | skip | skip | skip | skip | 10 rows, three baseline exceptions, and the meaning gates of Phase 6. A vacuous guard hides a regression. |
| P8.2 group R, apps | **high** | yes | skip | skip | skip | skip | 8 rows, four app builds, two exceptions, and four migrated guards. |
| P8.3 group F | medium | yes | skip | skip | skip | skip | 18 rows must stay green on both trees after the three patches merge on current master. |
| P8.4 group P and carry-over | medium | yes | skip | skip | skip | skip | The exact-failure rule decides if a row counts. Four carry-over probes are record-only. |
| P8.5 record and verdict | medium | yes | skip | skip | skip | skip | The verdict decides if Phase 9 starts. |
| Phase 8 | **high** | one pass | skip | skip | one pass | skip | A false baseline lets Phase 9 start on a false claim. |

- One review pass per phase (PM). Review A runs on the P8.5 HEAD and covers all six tasks. It recomputes the classification of each row, the tree equality, and the exact-failure matches. The adversarial pass is the second round. Phase acceptance runs last, on an immutable HEAD.
- Security (B) is not applicable. Phase 8 adds no dependency, manifest edit, lock edit, install script, or alias. Its evidence is `git diff --quiet $CAND7 $CAND8 -- pnpm-lock.yaml package.json pnpm-workspace.yaml` (exit 0) and the two frozen install logs. If either differs, B becomes narrow and reads the diff. The orchestrator records the skip and this reason (A4).
- UX/API (C) is not applicable. No route, exported type, or UI file changes. Browser review is not applicable. No page changes, and the marketing smoke is an HTTP check.
- The adversarial pass runs once after P8.5, with the 16 attacks of 8c.11.

### 8c.3 phase_base_sha capture point, code base, trees, and install states

The orchestrator captures two immutable values after the strategy commit, in this order. It never recomputes either value. Do not use `git rev-parse HEAD` for `P8_PHASE_BASE`. Do not use `197b68ecec9ea59d55c3caf3edefb580d9adee49` (the role base, which came before this strategy).

1. The strategy commit exists on branch `ts7/phase5-20261202` in `$ROLE_WT`.
2. The orchestrator runs `git -C $ROLE_WT log -1 --format=%H -- measure/tracks/typescript7_native_migration_20260710/test-strategy.md`. The output is `P8_PHASE_BASE`. The run-log commit of this role touches only files under `measure/runs/`, so the command still prints the strategy commit.
3. The orchestrator runs `git -C $ROLE_WT rev-parse origin/master`. The output is `P8_CODE_BASE`. No role fetches. The orchestrator may fetch first. It writes both values in its run log and in the Mid Red prompt.
4. Four checks refute a wrong pair. The value `P8_PHASE_BASE` is not the role base, and `git merge-base --is-ancestor 197b68ece <value>` exits 0. `git show 197b68ece:<this file>` holds no heading `## 8c.`, and `git show <value>:<this file>` holds `## 8c. Phase 8`. The diff `197b68ece..<value>` touches only files under `measure/`. `P8_CODE_BASE` has `db16b5820` as an ancestor. The tests read both values from the environment and fail when either is unset or empty (A4).
5. The overlap check: the product-path diff `db16b5820..P8_CODE_BASE` holds no root file (`package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json`, `.github/**`) and no path that a Phase 5, 6, or 7 patch edits. If it does, the status is `blocked`, and the orchestrator decides (re-pin or resolve).
6. A later commit that edits this file moves `P8_PHASE_BASE` only when it is not record-only. A record-only amendment says so in its text, as 7c.3 item 5 did.
7. Drift. Master moves while the phase runs. At closeout the test records `git diff --name-only P8_CODE_BASE origin/master -- apps packages services tests scripts package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json .github .gcloudignore` as `drift_paths`. An empty or a non-empty list is a record and not a failure. The status is `drifted` when the list holds a root, manifest, lock, `tsconfig`, or CI path. It is also `drifted` for a path inside a workspace of the 40 rows. The orchestrator then decides whether to re-pin before Phase 9.

| Name | Value |
| --- | --- |
| `$ROLE_WT` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase5`, branch `ts7/phase5-20261202`. Evidence, tests, and run logs are committed here. Its product tree stays equal to the bases of the earlier phases, so the Phase 5, 6, and 7 module commands stay valid. It is not the control. |
| `$CAND`, `$CAND6`, `$CAND7` | The frozen Phase 5, 6, and 7 candidates. No role edits or moves them. Phase 8 reads them for the patch-equality and unmoved checks only, never as proof of a row. |
| `$CTRL8` | `/home/daniebo/Desktop/rama-worktrees/ts7-control-p8`, branch `ts7/control-p8`. Cut from `P8_CODE_BASE` with no commit above it. Install state A8. |
| `$CAND8` | `/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p8`, branch `ts7/candidate-p8`. Cut from `P8_CODE_BASE`. Three commits: C8-5 (the Phase 5 patch), C8-6 (the Phase 6 patch), and C8-7 (the Phase 7 patch). Install state B8. Never merged, never pushed. |
| `$PROBE` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe`. Side folder for the JSON reports (`json8/`). It holds no install. |
| `$MAIN` | `/home/daniebo/Desktop/reading-advantage-monorepo`. Read only, through `git -C`. No role works in it. |

**Decision D8.1: a fresh pair, not `$CAND7`.** The orchestrator can reverse it (section 8, row 85).

- "Current code" means master now. `$CAND7` descends from `db16b5820` and lacks 19 master commits. Phase 9 lands on master and not on a Phase 5 base.
- A fresh tree is the only proof that the three patches apply to master, and that a frozen install of their lock works there. Phase 9 needs both facts.
- Phase 6 ran the 10 package rows on `$CAND6`, and Phase 7 ran the 8 app rows on `$CAND7`. Phase 7 ran no package suite. Phase 8 is the first run of all 40 rows on one tree.
- A control at the same pin makes the pair differ by the patch set only. `$ROLE_WT` lacks the master delta, and it must not move.
- A rerun of `$CAND7` would read the logs of Phase 7. The plan forbids that as proof.
- Cost: two frozen installs of at most 1700 s each, two prebuilds, and four app builds on each tree. This adds about two hours. The phase budget holds it.
- Reversal: the orchestrator may name `$CAND7` as the candidate and `$ROLE_WT` as the control. The gates stay the same. The record then says `candidate_kind` `reused-p7`, the tree guards of P8.0 become unmoved guards, and the claim shrinks to "the Phase 5 base" (A6).

**State A8.** Create `$CTRL8` with `git worktree add -b ts7/control-p8 $CTRL8 $P8_CODE_BASE`. Run `HR "cd $CTRL8 && timeout 1700 $PNPM install --frozen-lockfile"`. The check line is `TSC_VERSION=Version 5.9.3`.
**State B8.** Create `$CAND8` with `git worktree add -b ts7/candidate-p8 $CAND8 $P8_CODE_BASE`. Apply the three cumulative patches in order with `git apply`, one commit for each. The subjects are `chore(ts7): p8 candidate p5 patch (track_id: typescript7_native_migration_20260710)`, and the same form for `p6` and `p7`. Run `HR "cd $CAND8 && timeout 1700 $PNPM install --frozen-lockfile"`. The check line is `TSC_VERSION=Version 7.0.2`. Phase 8 never runs `--no-frozen-lockfile`. A lock edit is a product edit, and the lock must stay equal to the C8-7 value (`LOCK_UNCHANGED=1` in each gate log).

**Isolation.** Save `git -C <dir> diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml` for `$MAIN`, `$ROLE_WT`, `$CAND`, `$CAND6`, and `$CAND7` before the first install of P8.0 and after the last gate of P8.5. Each pair must be equal.

### 8c.4 Evidence files, the Phase 8 record, and decision rules

Folder: `evidence/phase8/` under the track folder. Raw logs: `evidence/phase8/raw-logs/`. Scripts: `evidence/phase8/scripts/`. Every file is new. No evidence file adds a hash field. A key named `sha256`, `checksum`, `digest`, `hash`, or `md5` fails the tests. A git commit id is repository identity and is allowed. A stored log keeps the head, the tail, and every matching line (5b.4, item 11).

| File | Task | Content |
| --- | --- | --- |
| `revalidation-record.json` | 0 to 5 | Keys: `schema_version` (`p8-revalidation-1`), `phase_base_sha`, `code_base` (`commit`, `drift_paths`), `trees` (`control`, `candidate`: `dir`, `branch`, `head`, `commits`, `install`, `compiler`), `rows`, `exceptions`, `meaning`, `carry_over`, `consumers`, `verdict`, `isolation`, `gates`. Each task adds its own entries. |
| `closeout.json` | closeout | One entry for each step of 8c.7. |
| `raw-logs/`, `scripts/` | all | Gate logs (labeled lines) and helpers. Green copies the job bodies of the carried Phase 6 and Phase 7 gates. Examples: `gate.sh`, `tests-job.sh`, `types-app.sh`, `build-gate.sh`, `prebuild-multi.sh`, and the parity, probe, and resolution scripts. A test never trusts a helper output. It recomputes the value with its own code. |

**`rows`.** Exactly 40 entries. Each holds `id`, `workspace`, `kind`, `group` (`R`, `F`, or `P`), `owner_phase` (the phase that fixed the row), and `gates` (gate ids). It also holds `control` and `candidate` (`exit`, `failing`, `passed`, `diagnostics`, `compiler`), `classification`, `exceptions` (BE ids), and `counted`. The last keys are `rerun` (`null` or both logs) and `finding` (`null` or `owner` and `reason`). A `failing` entry of a tests row holds `file`, `name`, and `line` (the first line of the failure message). An entry of a types row holds `segment` and `diagnostics`.

**Closed sets.** `classification` is `fixed`, `baseline-equal`, `baseline-subset`, `regression`, `control-red-uncovered`, or `blocked`. `finding.owner` is `phase-9`, `orchestrator`, or `pm`. `carry_over.class` is `same`, `migration-caused`, or `by-design-red`. `verdict.status` is `clean` or `findings`.

**Decision rules (tested).**

- **Q1 Row set.** The record holds exactly 40 rows. The (workspace, kind) pairs equal the recompute from `regressions-after.json`. The groups are 18 R, 18 F, and 4 P (A4). Each row holds every key.
- **Q2 Fresh results, no historical proof.** Each gate entry has `TREE_DIR` equal to `$CTRL8` or `$CAND8`, `HEAVY_RUN_ACTIVE=1`, and `HEAVY_PRIORITY=p2`. Its `START_EPOCH` is newer than the HEAD commit time of its tree. Its log sits under `evidence/phase8/raw-logs/`. No row, gate entry, plan note, or handoff cites a log or record of Phases 1 to 7 as proof. It may name such a record as input text. This extends rule D4 of 7a.4 to Phases 5, 6, and 7.
- **Q3 Classification.** Each row gets one class, recomputed from its two fresh logs.
  - `fixed`: the candidate is green. Types: each segment exits 0 with `DIAGNOSTICS=0`. Tests: exit 0 with a labeled `Tests  <p> passed` line, `p` of at least 1, and no failed test.
  - `baseline-equal`: the candidate failing set equals the control failing set, and it is not empty. The comparison uses file, test name, and the first line of the failure message, after the tree folder is replaced by `<tree>`. No other normalization exists.
  - `baseline-subset`: the candidate failing set is a strict subset of the control failing set.
  - `regression`: the candidate has a failure that the control lacks. The same test with another first message line is a regression too. So is a type diagnostic where the control shows none.
  - `control-red-uncovered`: the control fails, and no exception of 8c.8 covers the failure.
  - `blocked`: an aborted run (exit 124, 134, or 137, or no labeled lines), a hit cap, a missing tree, or a build that used another compiler.
- **Q4 Counted rows.** Group R counts when the class is `fixed`. It also counts for `baseline-equal` or `baseline-subset` when an exception covers every failing test and its own pass rule holds (8c.8). Group F counts only when the class is `fixed` (green on both trees). Group P counts only when the class is `baseline-equal`. A `baseline-subset` row of group P is recorded with the names that left the set and does not count: the plan counts a pre-existing row only when the exact failure matches. A row of class `regression`, `control-red-uncovered`, or `blocked` does not count. It is a finding with a named owner. `counted_total` equals the recomputed number of counted rows.
- **Q5 Real baseline.** The control of a row is the fresh `$CTRL8` run of the same command. A test never reads a failing set of an earlier phase, and it never reads one from Phase 3. A control failure needs an exception of 8c.8. Without one, the record keeps its exact lines and the class is `control-red-uncovered`. Only the orchestrator names a new exception (form BE-P8-n).
- **Q6 One verdict.** `verdict.status` is `clean` when every row counts and no carry-over item has class `migration-caused`. Otherwise it is `findings`. A `findings` verdict is a valid result: a classified failure is a measurement and not a defect of the record. The Phase 8 module passes with either value. Expect `findings` when C1 fails on the candidate. Its owner is `phase-9` (the root manifest owner item). The orchestrator must not start Phase 9 while a row has class `regression`, `control-red-uncovered`, or `blocked`, or a `migration-caused` item has no owner. Section 8, row 89 holds the default.
- **Q7 Compiler proof.** The type gates print `TSC_VERSION=Version 5.9.3` on `$CTRL8` and `Version 7.0.2` on `$CAND8`. A resolution gate starts one node subprocess from the folder of each of the 29 distinct workspaces of the 40 rows. From each folder, `typescript/package.json` resolves inside the tree to the root version of that tree (`TS_COPY_BELOW_WS=0`). There are two closed exceptions on the candidate. The first is the host copy below `packages/config` (5.9.3, the typescript-eslint pin of Phase 5). For it, the probe also proves that no first-party file outside `packages/config/eslint/` imports `typescript` (R3 of 7b.4). The second is the alias `typescript5` (5.9.3) in four owners (R12 of 7c.4). The control has no `typescript5` entry and no 7.x entry. The lock of the control holds one `typescript@` key, and it is `5.9.3`.
- **Q8 Dist provenance (R8).** Each tree builds the dependency closure of the 40 row workspaces with its own compiler, from its own source. The job removes each `dist` first. It prints `PREBUILD_EXIT=0`, `PREBUILD_TSC_VERSION=`, `DIST_CHECKER_IMPORT=` (`typescript` on the control, `oxc-parser` on the candidate), and `DIST_STALE=0`. `DIST_STALE` counts the closure packages with a build script whose `dist` is older than the job start.
- **Q9 App builds.** Rules R11, R13, R14, R16, and R17 of 7c.4 apply to four apps: `accounts`, `storytime`, `www-reading-advantage`, and `marketing`. Read the tree names of this phase. Primary has no build gate here (8c.13).
- **Q10 Cold state.** Each app build gate and each app types gate calls the shared prelude `evidence/phase8/scripts/cold-state.sh`. It removes `.next` and `tsconfig.tsbuildinfo`, then prints `COLD_REMOVED=<n>` and `COLD_STATE=1` after it proves both paths absent.
- **Q11 No escape.** `escape_added` finds no `@ts-ignore`, `@ts-nocheck`, `ignoreBuildErrors` set to `true`, `experimental.useTypeScriptCli` set to `false`, wider `skipLibCheck`, or `types: ["*"]` in the diff `P8_CODE_BASE..$CAND8`. A `types` list is narrow and names real packages.
- **Q12 Exact failure of a pre-existing row.** The control failing set of each group P row is not empty and is a fresh recompute. The row counts only under Q4. The record keeps both first-line values of any pair that differs.
- **Q13 Flake rerun.** A test that fails on the candidate and passes in the control gets one rerun before it counts (load policy of 5c.10: `MAX_LOAD1` 6, wait cap 60 s). The record keeps both logs under `rerun`. A test that fails in the control and passes on the candidate gets no rerun.

### 8c.5 The 40 row ids

The id is `<workspace>#<kind>`. `T` is the test gate. `Y` is the type gate: each segment of the `check-types` script runs as its own command. The carried extra gates are the job bodies of the same-named Phase 6 and Phase 7 gates. A test recomputes each script from the manifest of the tree (A5).

| # | Row id | Group | Gate | Carried extra gates |
| --- | --- | --- | --- | --- |
| 1 | `packages/config#tests` | R | T | `P6.1-res`, `P6.1-parity` |
| 2 | `packages/ai#tests` | R | T | `P6.2-seeded` |
| 3 | `packages/domain#tests` | R | T | `P6.3-root-tests` |
| 4 | `packages/domain#types` | R | Y | none |
| 5 | `packages/activity-react#tests` | R | T | `P6.4-parity` |
| 6 | `packages/activity-react#types` | R | Y | none |
| 7 | `packages/activity-tutorial#tests` | R | T | `P6.5-dist-probe`, `P6.5-parity`, `P6.5-domain-int`, the declaration export equality (`DTS_EXPORTS_EQUAL`) |
| 8 | `packages/activity-tutorial#types` | R | Y | none |
| 9 | `packages/architecture-enforcement#tests` | R | T | `P6.6-pin`, `P6.6-tsx-load`, `P6.6-backend-consumer` |
| 10 | `packages/architecture-enforcement#types` | R | Y | none |
| 11 | `apps/accounts#tests` | R | T | `P7.1-parity` |
| 12 | `apps/accounts#types` | R | Y (2 segments) | after its build gate |
| 13 | `apps/storytime#tests` | R | T | `P7.2-parity`, `P7.2-resolve` |
| 14 | `apps/storytime#types` | R | Y | after its build gate (R16) |
| 15 | `apps/www-reading-advantage#tests` | R | T | `P7.3-parity`, `P7.3-dryrun` |
| 16 | `apps/www-reading-advantage#types` | R | Y | after its build gate (R16) |
| 17 | `apps/marketing#tests` | R | T | `P7.4-parity`, `P7.4-oxc` |
| 18 | `apps/marketing#types` | R | Y | after its build gate |
| 19 | `packages/advantage-play-kit#tests` | F | T | none |
| 20 | `packages/advantage-play-kit-3d#types` | F | Y | none |
| 21 | `packages/auth#types` | F | Y | none |
| 22 | `packages/auth-client#types` | F | Y | none |
| 23 | `packages/codecamp-knowledge#types` | F | Y (2 segments) | none |
| 24 | `packages/db#types` | F | Y | none |
| 25 | `packages/game-cartridges#types` | F | Y | none |
| 26 | `packages/game-contracts#types` | F | Y | none |
| 27 | `packages/integrations/github#types` | F | Y | none |
| 28 | `packages/mastery-runtime-compat#types` | F | Y | none |
| 29 | `packages/sales-knowledge#types` | F | Y | none |
| 30 | `packages/types#types` | F | Y | none |
| 31 | `packages/webhooks#types` | F | Y | none |
| 32 | `services/worker#types` | F | Y | none |
| 33 | `apps/activity-vinext-fixture#types` | F | Y | none |
| 34 | `apps/sales-advantage#types` | F | Y | none |
| 35 | `apps/science-advantage#types` | F | Y | none |
| 36 | `apps/workbooks#types` | F | Y | none |
| 37 | `packages/backend#tests` | P | T | none |
| 38 | `packages/codecamp-knowledge#tests` | P | T | none |
| 39 | `packages/mastery-runtime-compat#tests` | P | T | none |
| 40 | `apps/science-advantage#tests` | P | T | none |

Rows 1 to 10 are the Phase 6 rows in the PM order (`config`, `ai`, `domain`, `activity-react`, `activity-tutorial`, `architecture-enforcement`). Rows 11 to 18 are the Phase 7 rows in the PM order (`accounts`, `storytime`, `www-reading-advantage`, `marketing`). Phase 8 has no lint gate, because it edits no source file. The `watch_dts` owner item of Phase 6 is not a row, and Phase 8 does not rerun it.

### 8c.6 Task contracts

Class names are in 8c.7. Every Red run must fail for at least two reasons: the missing record entry, and the missing fresh log. Phase 8 names no product defect, because it is a revalidation. A real defect shows only when a gate runs, as a classified finding. A guard that passes at its base is a guard of an earlier fact, and it must be green by name. An unset environment variable fails a test (A4). A missing tree or file makes a test call `self.fail(...)`. A test never skips and never raises.

#### P8.0 Fresh trees and tree guards (class `P8TreeTests`)

Gates: `P8.0-isolation-before`, `P8.0-install-ctl`, `P8.0-install-cand`, `P8.0-prebuild-ctl`, `P8.0-prebuild-cand`, `P8.0-res-ctl`, `P8.0-res-cand`, and the light selftests. Real defect at base: no tree exists at current master, and every older candidate lacks the master delta.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_capture_values` | The four checks of 8c.3 item 4 and the overlap check of item 5, from `P8_PHASE_BASE` and `P8_CODE_BASE`. | A value is unset, equals the role base, or the master delta overlaps a patch path or a root file. |
| `test_ctrl8_tree` | `$CTRL8` is a worktree on `ts7/control-p8`. Its HEAD equals `P8_CODE_BASE`. `git diff --quiet P8_CODE_BASE HEAD -- . ':(exclude)measure'` exits 0. The tracked tree is clean. | A commit sits above the base, or a tracked file differs. |
| `test_cand8_chain` | `$CAND8` holds exactly three commits above `P8_CODE_BASE`. The path set of each equals the `diff --git` paths of its patch file. `git diff --quiet $CAND7_HEAD $CAND8_HEAD -- <all patch paths>` exits 0. `git diff --quiet P8_CODE_BASE $CAND8_HEAD -- . ':(exclude)<all patch paths>' ':(exclude)measure'` exits 0. | A fourth commit, an extra edited line outside the patch paths, or a patch path with another blob. |
| `test_root_chain` (ADV7-F3) | In every commit of `$CAND8`, `package.json`, `.github/workflows/ci.yml`, and `turbo.json` are unchanged. `pnpm-workspace.yaml` changes only in C8-5. At HEAD, these four files and `pnpm-lock.yaml` equal their `$CAND7` HEAD blobs. | A later commit edits a root file. |
| `test_alias_closed_set` (ADV7-F2) | A scan with `rg -l` of the whole `$CAND8` tree (fixed exclude list: `node_modules`, `.next`, `dist`, `.turbo`, `.git`, `measure`) finds each `typescript5` importer inside a folder whose manifest declares `typescript5`. The set of declaring manifests equals the four owners of R12. `rg` exit 2 fails (A14). | A fifth owner, or an importer outside an owner folder. |
| `test_ctrl8_real_5_9_3` | The `$CTRL8` lock holds one `typescript@` key, and it is `5.9.3`. No manifest holds a `typescript5` entry or an `npm:` alias of `typescript`. `overrides.typescript` is `5.9.3`. The install log holds `TSC_VERSION=Version 5.9.3`, and the resolution gate holds Q7. | A 7.x instance or an alias exists in the control. |
| `test_cand8_instances` | The map of `(owner, version)` pairs of `typescript` in `$CAND8` equals the map of `$CAND7`, both recomputed from their locks with `typescript_resolutions`. The install log holds `TSC_VERSION=Version 7.0.2`. | A new compiler instance appears. |
| `test_installs_frozen` | Both install logs hold `FROZEN_EXIT=0` and no `ERR_PNPM_OUTDATED_LOCKFILE`. `LOCK_UNCHANGED=1` holds in each later log. | A lock edit, or a non-frozen install. |
| `test_no_escape_in_candidate` | Q11 on the diff `P8_CODE_BASE..$CAND8`. | An escape appears in a hunk. |
| `test_isolation_pairs` | The five before and after snapshots of 8c.3 are equal pairs. | A root diff appears in `$MAIN` or a frozen tree. |
| `test_cold_state_prelude` (ADV7-F4) | The test runs `cold-state.sh` on a scratch app folder that holds both `.next` and a stale `tsconfig.tsbuildinfo`. It requires `COLD_REMOVED=2`, `COLD_STATE=1`, and absent paths afterwards. A second scratch run with only one entry gives `COLD_REMOVED=1`. | The prelude prints `COLD_STATE=1` with a path still present. |
| `test_probes_selftest` | The config probe (8c.10) flags a live `useTypeScriptCli: false` and reports `absent` for the same text in a comment and in a string. The R11 preload records a scratch `tsc.js` stub. | The probe reads a comment as a live key, or the preload records nothing. |

#### P8.1 Group R, packages (class `P8PackageRowTests`)

Rows 1 to 10. Gates: for each row, the gate of its kind on both trees, then the carried extra gates of 8c.5. Real defect at base: the 10 rows have no fresh result.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_pkg_row_set` | The 10 ids equal the recompute. Each row holds a control log and a candidate log. | A row or a log is missing. |
| `test_pkg_prebuild` | Q8 holds on both trees. | A `dist` is older than the job start, or the compiler version is wrong. |
| `test_pkg_rows_recompute` | Q3 and Q4 recompute each class from the two logs and the JSON reports. Types: the exit code of each segment and its `error TS` count, never the count alone. | The record says `fixed` while a log shows exit 1 outside an exception. |
| `test_pkg_exceptions` | BE-P6-1, BE-P6-2, and BE-P6-3 hold their pass rules (8c.8) on the fresh logs. | A second failing test, or another identifier line. |
| `test_pkg_extra_gates` | Each carried gate prints its labels: `PARITY_AGREE`, `DIST_LOAD_OK`, `DTS_EXPORTS_EQUAL`, `PIN_IMPL_TREE_MATCH`, `ANALYZER_LOAD_OK`, `AI_TSC_VERSION`, and `RESOLVED_*`. | A label is missing or has the wrong value. |
| `test_pkg_parity_executed` (ADV7-F6) | The test starts the three package parity scripts itself on both trees. It counts the `PARITY_CASE=<id>` lines. `PARITY_CASES` and `PARITY_AGREE` equal that count, which is at least 8. | A case is commented out, or the total is edited. |
| `test_pkg_domain_integration` | `activity-drizzle-integration` passes on both trees, after the `activity-tutorial` prebuild of each tree. | The test fails and the row says `fixed`. |

#### P8.2 Group R, apps (class `P8AppRowTests`)

Rows 11 to 18. Gates: tests, build, and types on both trees for each app, in the order of 8c.7, then the carried extra gates. Primary Advantage has no gate. Real defect at base: the 8 rows have no fresh result.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_app_row_set` | The 8 ids equal the recompute. Each row holds two logs. | A row or a log is missing. |
| `test_app_rows_recompute` | Q3 and Q4 for the 8 rows. A tests row may exit 1 only under BE-P7-1 or BE-P7-2. | The record claims `fixed` over a failing log. |
| `test_app_builds` | Q9 for four apps on both trees. For a Next app, `BUILD_TSC_ARGV1` equals the path that the test computes from the tree with the Next rule. `BUILD_TSC_PKG_VERSION` equals `TSC_VERSION` of the tree. For marketing, `BUILD_TSC_SPAWNS=0`, the vinext smoke passes, `PORT_FREE=1`, and `PORT_LEFTOVER=0`. | A build used another compiler, or a tracked file drifted. |
| `test_app_config_probe` (ADV7-F1, ADV7-F5) | The AST probe of 8c.10 gives equal values on both trees. Neither tree shows `USE_TS_CLI=false` or `IGNORE_BUILD_ERRORS=true`. The www value is `false`. | A live key appears, or the www key moves into a comment. |
| `test_app_types_order` | The types gates of `storytime` and `www-reading-advantage` log `GENERATED_TYPES_PRESENT=1` after the build gate of the same tree. The seeded run of `apps/storytime#types` shows `TS2307` and exits non-zero. The seeded run of `apps/www-reading-advantage#types` may exit with any code, because that app imports no static asset module, and the row records the run. | The types gate runs before the build, a storytime seeded run exits zero, or a www seeded run is not recorded. |
| `test_app_cold_logs` (ADV7-F4) | Each app build and types log holds `COLD_REMOVED=<n>` and `COLD_STATE=1`. Each app gate script calls `cold-state.sh` as a simple command (command-boundary parse). | The call sits in a comment, an `echo`, or a quoted word. |
| `test_app_exceptions` (ADV7-F7) | BE-P7-1 holds its pass rule with the exact ten (file, name) pairs of 8c.8 as constants. BE-P7-2 holds with its one pair. The storytime row may hold one named control failure outside the ten pairs: the row 4b test of `apps/storytime/__tests__/p6-r8-review-build-files.test.ts`. It must hold on both trees with the same first message line, and the record must carry a finding for it with a non-empty owner. | One extra failing test in the two files, a renamed one, the row 4b test on one tree only, or the row 4b failure without a finding. |
| `test_app_parity_executed` (ADV7-F6) | As `test_pkg_parity_executed`, for the four app parity scripts. These scripts follow R15 and add three more checks. `REAL_FILES` is at least 1, `REAL_DIFFS=0`, and `MUTANT_KILLED` is at least 1. | As there, or the real-tree diff or the mutant check fails. |
| `test_app_extra_gates` | `P7.2-resolve` prints `RESOLVE_CASES` equal to `RESOLVE_AGREE`. `P7.3-dryrun` prints `I18N_DRY_RUN_EQUAL=1`. `P7.4-oxc` prints `DIST_LOAD_OK=1`. | A count differs, or a label is missing. |
| `test_app_res` | Q7 holds for the four app folders. | A `typescript` copy sits below an app. |

#### P8.3 Group F (class `P8FixedRowTests`)

Rows 19 to 36. Gates: the gate of each row on both trees. Real defect at base: the 18 rows have no fresh result on current master.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_f_row_set` | The 18 ids equal the recompute. | A row is missing. |
| `test_f_dual_green` | Each row is `fixed` on both trees. | A row is red on either tree. |
| `test_f_commands_equal_manifest` | The logged segments equal the segments of the `check-types` script in the tree (split at ` && `). Each segment shows exit 0, and `DIAGNOSTICS` equals the count of `error TS` lines. | A segment is missing, or `DIAGNOSTICS=0` appears with a non-zero exit. |
| `test_f_types_narrow` | Each `types` list in a group F `tsconfig` on the candidate has no `*`. Each name in it resolves from that workspace. The four G2 workspaces of group F (`apps/activity-vinext-fixture`, `apps/workbooks`, `packages/sales-knowledge`, `services/worker`) hold no `baseUrl`. | A wide list, or a `baseUrl` stays. |

#### P8.4 Group P and the carry-over register (class `P8PreexistingTests`)

Rows 37 to 40. Gates: the test gate on both trees. Carry-over probes C1 to C4 (below) and the consumer probe run in the same task. The consumer probe runs on `$CAND8` only, because the control `activity-tutorial` imports `typescript` and not `oxc-parser`. Real defect at base: the 4 rows and the register have no fresh result.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_p_row_set` | The 4 ids equal the recompute. | A row is missing. |
| `test_p_exact_failure` | `baseline-equal` holds only when the two sets are equal by file, name, and first message line. The test runs three scratch variants of the log pair: one name dropped, one message line changed, and one name added. Each variant must not give `baseline-equal`. A row with an empty control failing set is fixed at current master, stays uncounted, and needs a record finding with a non-empty owner. | A subset or a changed line counts, or an empty control row has no finding. |
| `test_p_no_exception` | No group P row names a BE id. | A row hides behind an exception. |
| `test_carry_items` | C1 to C4 each hold both exits, both failing lists, a class, and an owner (`none` is allowed for class `same`). A `migration-caused` item has an owner from the closed set. | An item has no owner, or a probe did not run. |
| `test_consumers_top_level` (Review A F4) | The top-level key `consumers` lists the 8 apps of the manifest closure of `activity-tutorial` (recompute from manifests). Each entry holds `DIST_LOAD_OK=1` and an `OXC_RESOLVED` path inside `$CAND8`. | The list is empty or short, or it sits under another key. |

**Carry-over probes (record-only).** They never change a row. They give Phase 9 the fresh baseline of the known open items.

| Id | Item | Command (both trees) | Expected class |
| --- | --- | --- | --- |
| C1 | The unassigned importer | `CI=true timeout 600 $PNPM exec vitest run packages/__tests__/mastery-engine-import-contract.test.ts --maxWorkers=1` from the tree root (the root `vitest.config.ts` applies) | `migration-caused` on the candidate if it fails. Owner `phase-9`. |
| C2 | The version guard | `CI=true timeout 600 $PNPM exec vitest run tests/security-upgrade-version-guard.test.ts --maxWorkers=1` from the tree root | Class `by-design-red`. The candidate fails the typescript pin tests, because the guard pins `typescript: 5.9.3`. The control may show BE-1 only. The record lists the exact names for Phase 9. |
| C3 | The full analyzer check | The two builds of `ci.yml` lines 207 to 210, run as `$PNPM --workspace-concurrency=1 --filter '@reading-advantage/backend...' --filter '@reading-advantage/knowledge-space-core...' run build` (no `turbo` call). Then `$PNPM architecture:check --skip-input-snapshot-pin --policy v2` from the tree root. | `same` when both trees fail with the same first error line. Otherwise `migration-caused`. No pin refresh happens (8c.13). |
| C4 | The jest configs | `jest --showConfig` in `apps/reading-advantage` and `apps/advantage-games` | `same` when both exit 0. |

C3 runs once for each tree and records its exit and its first 40 output lines. A cap of 1500 s applies. A hit cap is `blocked` for the item and not for a row.

#### P8.5 Record, classification, and verdict (class `P8RecordTests`)

Gates: `P8.5-isolation-after`, `P8.5-res-ctl`, `P8.5-res-cand`, and the light record build. Real defect at base: the record does not exist.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_record_complete` | Q1, Q3, Q4, and Q6 recompute from the logs. `counted_total` and `verdict` equal the recompute. | A stored value differs from the recompute. |
| `test_no_historical_proof` | Q2: no row, gate entry, or note cites a log of Phases 1 to 7. | A log path points into `evidence/phase3`, `phase5`, `phase6`, or `phase7`. |
| `test_gate_entries_valid` | Each entry holds the Q2 fields. `START_EPOCH` is newer than the tree HEAD commit time. | An entry has an old epoch, a wrong `TREE_DIR`, or a priority other than `p2`. |
| `test_trees_unmoved_after_gates` | The HEAD of `$CTRL8`, `$CAND8`, `$CAND`, `$CAND6`, and `$CAND7` equals the recorded value, and each tracked tree is clean. | A commit lands in a tree after the first gate. A move voids every log and restarts from P8.0. |
| `test_final_resolution` | Q7 holds in the two final resolution logs. Each log starts after the last row gate of its tree. | A later gate left a stray `typescript` copy below a workspace. |
| `test_findings_owned` | Each uncounted row and each `migration-caused` item has a `finding` with an owner from the closed set and a reason. | A finding has no owner. |
| `test_drift_recorded` | `code_base.drift_paths` equals the recompute (8c.3 item 7). | The list is absent or stale. |
| `test_no_cloud_or_deploy` | No gate log, script, or record under `evidence/phase8/` holds a deploy or cloud command: `gcloud` with a gcloud command group or a gcloud flag after it (for example `gcloud builds submit`, `gcloud run deploy`, `gcloud app deploy`, `gcloud sql`, `gcloud workflows deploy`, `gcloud composer environments create`, `gcloud deploy`), `docker push`, `git push`, `vinext deploy`, or `wrangler`. A file name in which `gcloud` is immediately followed by `ignore` holds no command, so `.gcloudignore` and `review.gcloudignore` in a test name, an assertion line, or a path do not fail the guard. | One appears. |
| `test_hash_free` | No key named `sha256`, `checksum`, `digest`, `hash`, or `md5` exists. | One appears. |
| `test_plan_claims` | `plan.md` says "revalidated" only after the record exists, and it never says that TypeScript 7 is live or the default. | A claim outruns the record. |

### 8c.7 Commands and gates

```
HR() { HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 \
  bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "$1"; }
PNPM="corepack pnpm@11.8.0"
M8=measure.tests.test_typescript7_native_migration_phase8_revalidation
ROLE_WT=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
CAND=/home/daniebo/Desktop/rama-worktrees/ts7-candidate
CAND6=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6
CAND7=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7
CTRL8=/home/daniebo/Desktop/rama-worktrees/ts7-control-p8
CAND8=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p8
PROBE=/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe
T8() { cd "$ROLE_WT" && PYTHONDONTWRITEBYTECODE=1 P8_PHASE_BASE=<phase_base_sha> \
       P8_CODE_BASE=<code_base> P8_ROLE_DIR="$ROLE_WT" P8_CTRL_DIR="$CTRL8" P8_CAND_DIR="$CAND8" \
       P8_P5_CAND_DIR="$CAND" P8_P6_CAND_DIR="$CAND6" P8_P7_CAND_DIR="$CAND7" P8_PROBE_DIR="$PROBE" \
       P8_GREEN_COMMITS="<shas>" python3 -m unittest -v "$@"; }
L8="$M8.P8CommonTests $M8.P8ScopeTests"
```

Red writes one new file: `measure/tests/test_typescript7_native_migration_phase8_revalidation.py`. The Phase 1, 2, 3, 5, 6, and 7 modules stay frozen. The new file uses the Python standard library only. It adds no dependency and no hash. It may import the pure helpers of the earlier modules: `js_api_members`, `escape_added`, `typescript_resolutions`, `yaml_block`, and `track_dir_resolve`. It may also import pure parse helpers of the Phase 7 module. Examples: the labeled-line parser that removes the Cloud Build step prefix, the failing-set reader, and the Next build-path computation of R11. A reused helper must be pure: it reads no record. It may copy the shape of a Phase 7 guard that recomputes its claim. Examples: the capture check, the unmoved-tree guards, the gate-entry validator, and the exception pass-rule reader. A test never calls a Phase 7 guard as proof of a Phase 8 claim. Seven Phase 7 guards read text where a recompute is due (8c.10), so Phase 8 writes its own guard for each. The file resolves the track folder with `track_dir_resolve` (A9).

Classes. `P8CommonTests` is green at base and stays green. It holds the helpers, the frozen earlier modules, the root freeze of `$ROLE_WT`, the unmoved `$CAND`, `$CAND6`, and `$CAND7`, and the row-set recompute of Q1. `P8ScopeTests` is red while `P8_GREEN_COMMITS` is unset. It holds `test_green_commits_scope`: a role-branch commit touches only `evidence/phase8/**`, the Phase 8 module, `plan.md`, `followups.md`, `measure/runs/<track>/**`, and `measure/tech-debt.md`. It touches no product file, manifest, lock, `tsconfig`, CI file, or `turbo.json`. `P8CommonTests.test_earlier_modules_frozen` requires `git diff --quiet P8_PHASE_BASE HEAD -- <each earlier module>` to exit 0. The task classes are `P8TreeTests`, `P8PackageRowTests`, `P8AppRowTests`, `P8FixedRowTests`, `P8PreexistingTests`, and `P8RecordTests`. `P8PhaseTests` holds the closeout checks.

| Step | Command | Expected result |
| --- | --- | --- |
| Task `n` Red | `T8 $L8 <classes of tasks 0 to n>` | Exit non-zero. `FAILED (failures=N)` with no `errors=` part. `N` is a labeled integer (A3). The class of task `n` fails. Earlier classes and `P8CommonTests` pass by name. |
| Task `n` Green | The Red command again, then the gates of task `n` | Exit 0, and each gate exits as its row says. |
| Phase closeout | The closeout list below | Each log is newer than the HEAD commit of its tree. |

**Step catalog.** `X` is the tree: `$CTRL8` (control) or `$CAND8` (candidate). Run the control chain first and the candidate chain second, for each task. Every job runs under `HR` through the gate script `evidence/phase8/scripts/gate.sh`. It prints `GATE`, `CMD`, `START_EPOCH`, `HEAVY_RUN_ACTIVE`, `HEAVY_PRIORITY`, `TREE_DIR`, `EXIT`, and `ELAPSED_S`. Every job sets `CI=1` and `TURBO_CONCURRENCY=1`. The gate id is `P8.<task>-<workspace tail>-<kind>-<ctl|cand>`. Vitest JSON reports go to `$PROBE/json8/`. One job ends under 1500 s, and the p2 cap is 1800 s.

| Step | Directory | Command | Labels |
| --- | --- | --- | --- |
| `P8.0-install-<tree>` | `X` | `timeout 1700 $PNPM install --frozen-lockfile`, then `$PNPM exec tsc --version` | `FROZEN_EXIT=`, `TSC_VERSION=`, `LOCK_UNCHANGED=` |
| `P8.0-prebuild-<tree>` | `X` | `prebuild-multi.sh X '<name>^...'` for each distinct workspace name of the 40 rows. It splits by filter group when a job nears the cap. | `BUILD_PACKAGE_COUNT=`, `PREBUILD_EXIT=`, `PREBUILD_TSC_VERSION=`, `DIST_CHECKER_IMPORT=`, `DIST_STALE=` |
| `P8.0-res-<tree>` and `P8.5-res-<tree>` | `X` | One node subprocess from the folder of each distinct workspace of the 40 rows | `RESOLVED_typescript_<ws>=`, `RESOLVED_INSIDE_TREE_`, `TS_COPY_BELOW_WS=` |
| `<id>` (tests) | `X/<workspace>` | `timeout <cap> $PNPM exec vitest run --maxWorkers=1 --reporter=default --reporter=json --outputFile.json=<abs>`. Caps: 900 s, domain and architecture-enforcement 1500 s, marketing 1200 s. | `Test Files`, `Tests` lines, JSON report, `TESTS_EXIT=` |
| `<id>` (types) | `X/<workspace>` | For an app, the prelude `cold-state.sh`. Then each segment of the `check-types` script as its own command, `timeout 600`. | `COLD_REMOVED=`, `COLD_STATE=`, `SEG_<i>_CMD=`, `SEG_<i>_EXIT=`, `SEG_<i>_DIAGNOSTICS=`, `DIAGNOSTICS=`, `TSC_VERSION=`, `GENERATED_TYPES_PRESENT=` |
| `P8.2-<app>-build-<tree>` | `X/apps/<app>` | The prelude, then `build-gate.sh` as in 7c.6 (R11, R14, R17). Caps: accounts 900 s, marketing 900 s, storytime 1200 s, www 1200 s. | The R11 labels, `COLD_REMOVED=`, `TREE_CLEAN_BEFORE=`, `TRACKED_DRIFT=`, `NEXT_ENV_RESTORED=`, `BUILD_ENV_NAMES=` |
| carried extra gates | as 8c.5 | The job body of the same-named Phase 6 or 7 gate, copied into `scripts/` byte for byte | their own labels |
| `P8.4-C1` to `C4` | `X` | as the carry-over table | exit and failing names |
| `P8.4-consumers` | `$CAND8` | The dist probe from the folder of each of the 8 consumer apps | `DIST_LOAD_OK=`, `OXC_RESOLVED=` |

The order inside a tree is: prebuild, package rows, app tests, app builds, app types (R16), carried extra gates, and the light steps. A step that does not apply to a task is absent from its task row, and the record says so (A4). A gate that hits its cap does not split (a build cannot). The status is `blocked`, and the orchestrator decides. No role raises the priority. A registry or store failure in an install is `blocked`, and no role guesses a version.

**Compare rule.** The control chain runs first. A control gate that fails sets `control_red` and lists the failing names. Compare by test file, test name, and first message line, never by count (A7). The candidate must pass every test that passes in the control. Q3 and Q4 give the class. A control failure that no exception covers makes the row `control-red-uncovered`. A control build that fails is a finding of the same kind.

**Empty failing lists.** A suite that passes on both trees records empty failing lists. That is valid. The record shows exit 0 and a labeled `Tests  <p> passed` line with `p` of at least 1 on each tree. An empty list with a non-zero exit is an aborted run, and it fails (A4).

**Closeout (after P8.5).** The orchestrator runs this list in order. No row gate reruns: the trees do not move after P8.0 (`test_trees_unmoved_after_gates`).

1. The after-snapshot of `P8.5-isolation-after`. Each pair of the five trees is equal.
2. The drift record of 8c.3 item 7 and the unmoved check of the five trees.
3. The final resolution gates `P8.5-res-ctl` and `P8.5-res-cand`. Each starts after the last row gate of its tree and repeats Q7.
4. The last Phase 5, Phase 6, and Phase 7 commands: `evidence/phase6/scripts/closeout-p5-command.sh`, `evidence/phase6/scripts/closeout-p6-command.sh`, and `evidence/phase7/scripts/closeout-p7-command.sh`. Each exits 0. They prove that Phase 8 broke no earlier fact.
5. The Phase 8 module: `T8 $L8 <all classes> $M8.P8PhaseTests`, exit 0. The self-reference rule of 7c.14 applies, with `P8PhaseTests.test_closeout_step5_phase8_module` as the one allowed first-run failure and `P8_CLOSEOUT_RERUN=1` for the live re-run. The test splits the closeout script into simple commands at `;`, `&&`, `||`, and newline. It takes class names from the words of the command whose first word is `python3` with `-m unittest`, and from no other command.

**What the per-task gates leave out.** They run no `turbo` command, no aggregate `lint`, `test`, `check-types`, or `build`, and no Primary build. They do not touch the 27 workspaces that were `unchanged-pass` at Phase 3, or the 43-workspace type sweep. Phase 9 owns those runs. The residual risk goes in the handoff (8c.13).

### 8c.8 Baseline exceptions and intentionally red tests

Each exception is a record-only orchestrator decision from an earlier phase. It stays in force with a fresh recompute. The PM can reverse each one.

| Item | Rule in Phase 8 |
| --- | --- |
| BE-P6-1 | `architecture-reconciliation-cli.test.ts` fails in any worktree (the path must match `/reading-advantage-monorepo$/`). It applies to row 9 only when the fresh control shows the same identifier. The candidate fails it with the same identifier and no other name. |
| BE-P6-2 | Row 2. The `ai` suite may exit 1 when its only failing test is the 50-line cap test of `tech-debt.md`. The identifier line `AssertionError: tech-debt.md is <n> lines; the file's own header caps it at 50` holds the same `<n>` on both trees. The tests do not pin `<n>`: both trees hold the master file, so the values are equal. The Task 4 build smoke test of `phase-0-setup.test.ts` is in the candidate passed set. |
| BE-P6-3 | Row 9. The test `architecture-v2-route-14d.test.ts > preview_stages_current_delta_and_rebinds_four_files` may fail on both trees with the identical line `Error: Architecture reconciliation preview found analyzer errors`. The cost test and the pin tests are in the candidate passed set. The test must pass plain after Phase 9 refreshes the pins. |
| BE-P7-1 | Row 13. The control fails the ten tests below, because the untracked `media-list-w01.md` is absent from a tree cut from git. The failing set of each tree is a subset of these ten (file and name), with the identifier text of 7c.7. The candidate set is a subset of the control set. Each of the seven migrated Storytime files has one passed test. The ten tests are in `__tests__/phase5-adversarial.test.ts` (3) and `__tests__/phase5-media-list.test.ts` (7), and the Phase 8 module holds their exact names as constants copied from 7c.7. |
| BE-P7-2 | Row 15. The one test `primary-page-images.test.ts > drift guard > finds every fixture string in the brief and the image list` may fail with the identifier `fixture strings that are not a cell of the brief`. All tests of `phase-3-group-b-types.test.ts` pass on the candidate. |
| Not carried | BE-P7-3 (Primary has no row). BE-1 (the H2 gate does not run; C2 is record-only). No exception covers a build. |
| Aggregate suites | No aggregate suite runs in Phase 8. Phase 9 owns them. |
| Intentionally red | C2 on the candidate (the version guard pins `typescript: 5.9.3`). C1 on the candidate if the root importer fails. The five known-red names of the Phase 2 module and the known failures of the Phase 3 trial module. No Phase 8 gate runs the last two modules. |
| Held rows | A row has no `held` state in Phase 8. A row is counted, or it is a finding with an owner (Q4). |
| Control failures | A control failure that no exception covers needs its exact message lines and the class `control-red-uncovered`. Only the orchestrator names a new exception. |

**Pass rule for BE-P6-1 to BE-P7-2.** A `tests` job may exit 1. It passes when all conditions hold. Any other result fails the gate.

- The failing set of each tree holds only tests that an exception of its row covers, equal by file and name. The set comes from the `FAIL` lines or from the JSON entries with status `failed`.
- The candidate failing set is a subset of the control failing set.
- Each remaining failure shows the identifier of its table row. The control and the candidate show the same text after the tree folder is replaced.
- The labeled lines `Tests  <f> failed | <p> passed ... (<t>)` give `f` equal to the size of the failing set and `p` of at least 1 on each tree. The gate pins no value for `f`, `p`, or `t`.
- The passed set of the candidate holds the proof tests named in the table. An exception never covers a proof test.

| Falsification (scratch copy) | Tests job result |
| --- | --- |
| A second test fails on either tree, outside the exception set. | Fail |
| The failing test is the same, but the identifier line names another cause or file. | Fail |
| A test of the exception set fails on the candidate and passes in the control. | Fail |
| The suite exits 1 and the log names no failing test (an aborted run). | Fail |
| A proof test is absent from the candidate passed set. | Fail |
| One extra failing test sits in a file of the exception pair, on both trees. | Fail |

### 8c.9 Artifact tests, live behavior, and guardrails

- **Artifact tests.** The Python guards read JSON records, logs, manifests, and git objects. They prove that a record is complete and equals a recompute. They never replace a live gate.
- **Live behavior tests.** Group one: the 40 row gates, the prerequisite builds, the four app builds with their build proof, and the carry-over probes. Group two: the parity scripts, the config probe, the dist probes, and the resolve, dry-run, pin, and `tsx` probes. Group three: the resolution gates, the frozen installs, the cold-state selftest, and the isolation snapshots.
- **Mocks.** None in the gates. Each gate runs the real tool. A parity corpus is a set of source strings in a script. The selftests use scratch folders and one `tsc.js` stub.
- **Architecture guardrails.** AGENTS.md says that each program is its own app, and that no major framework upgrade lands without a migration task and review. Phase 8 edits no program, adds no transport or provider SDK, and changes no runtime behavior. The dependency order `db` to `auth` to `types` to `domain` to `api` stays.
- **Hashing policy.** Add no new hash field. The record holds versions, counts, and git commit ids only.
- **Changed-contract risks.** Ten risks apply. Each has its own guard or rule.
  1. A candidate that is not the three patches on current master. Guard: `test_cand8_chain`.
  2. A control that is not an actual 5.9.3 install. Guards: `test_ctrl8_real_5_9_3` and Q7.
  3. A `dist` built by the other compiler. Guard: Q8.
  4. A cited historical log. Guard: Q2.
  5. A pre-existing row counted on a changed failure. Guards: Q4 and `test_p_exact_failure`.
  6. A config key that sits only in a comment. Guard: `test_app_config_probe`.
  7. A warm build cache that hides a diagnostic. Guards: Q10 and `test_cold_state_prelude`.
  8. A flaky test that counts as a regression, or hides one. Guard: Q13.
  9. A master that moves during the phase. Guard: the drift record.
  10. Other sessions that hold heavy slots. Guard: the load policy and the one-job rule.

### 8c.10 Closure of the ADV7 gaps and the Review A follow-ups

The Phase 7 module stays frozen, so the seven gaps stay open there (`followups.md`, owner: the next phase that edits that module). Phase 8 does not edit it. The Phase 8 module must avoid each gap in its own guards. This table names the closing guard.

| Gap | Phase 8 guard | What it recomputes | Falsification (scratch copy) |
| --- | --- | --- | --- |
| ADV7-F1 (build config key, build log trusted) and ADV7-F5 (comment accepted) | `test_app_config_probe` | The probe `evidence/phase8/scripts/config-probe.js` parses each `next.config.ts` of the four apps with `oxc-parser`. It walks the object keys and ignores comments and strings. It prints `CFG_<app>_USE_TS_CLI=` and `CFG_<app>_IGNORE_BUILD_ERRORS=` as `absent`, `true`, `false`, or `dynamic`. The values equal on both trees. A `dynamic` value fails (A4). | Add a live `experimental.useTypeScriptCli: false` to the accounts config: fail. Move the www `ignoreBuildErrors: false` into a comment: the probe prints `absent` and the test fails. |
| ADV7-F2 (alias set scans one app) | `test_alias_closed_set` | A whole-tree scan with `rg -l` and the manifests (P8.0). | A first-party `typescript5` import under another app: fail. |
| ADV7-F3 (root file guard checks one commit) | `test_root_chain` | Every commit of `$CAND8` (P8.0). | Edit `turbo.json` in a later commit: fail. |
| ADV7-F4 (cold state trusted from the log) | `test_cold_state_prelude`, `test_app_cold_logs` | The test runs the prelude on a seeded scratch folder, and it parses each app gate script by command boundary. | A stale `tsconfig.tsbuildinfo` survives the prelude: fail. |
| ADV7-F6 (parity case list read from script text) | `test_pkg_parity_executed`, `test_app_parity_executed`, and a byte-equal check of each copied script against its Phase 6 or Phase 7 original | The executed `PARITY_CASE=<id>` lines, counted by the test. | Comment out a case and edit the total: the byte-equal check and the executed count both fail. |
| ADV7-F7 (BE-P7-1 names not pinned) | `test_app_exceptions` | The exact ten (file, name) pairs as constants, and the identifier lines. | Add one failing test to the two files on both trees: fail. |
| Review A F4 (consumer placement) | `test_consumers_top_level` | The top-level `consumers` key. | Move the list under another key: fail. |
| Review A F5 (standalone control input) | Not applicable | Phase 8 has no Primary gate and no standalone probe. A later probe records `INPUT_PRESENT=<0\|1>` for its input. | Not applicable. |

ADV3-F4 and ADV3-F5 stay in the frozen Phase 6 module. The Phase 8 module avoids both patterns: parity guards read executed output, and the closeout guard parses the command boundary.

### 8c.11 Adversarial attacks (narrow, run once after P8.5)

Each attack runs on a scratch copy and is never committed. The adversarial role reports the guard that failed.

| # | Attack | Guard that must fail |
| --- | --- | --- |
| 1 | Commit in `$CAND`, `$CAND6`, or `$CAND7`, or move a HEAD | `test_trees_unmoved_after_gates`, the unmoved guards of `P8CommonTests` |
| 2 | Add one edited line in a product file of `$CAND8` outside the patch paths | `test_cand8_chain` |
| 3 | Edit a root file in a later `$CAND8` commit | `test_root_chain` |
| 4 | Install TypeScript 7 in `$CTRL8`, or relabel a candidate log as a control log | `test_ctrl8_real_5_9_3`, `test_gate_entries_valid` (`TREE_DIR`) |
| 5 | Cite a Phase 7 raw log as the proof of a row | `test_no_historical_proof` |
| 6 | Make a group P candidate set a strict subset, and mark it `baseline-equal` | `test_p_exact_failure` |
| 7 | Change one failure message line of a group P row on the candidate | `test_p_exact_failure` |
| 8 | Add one failing test to the BE-P7-1 files on both trees | `test_app_exceptions` |
| 9 | Put `useTypeScriptCli: false` live in an app config, and put `ignoreBuildErrors: false` only in a comment | `test_app_config_probe` |
| 10 | Import `typescript5` in a fifth place | `test_alias_closed_set` |
| 11 | Comment out one parity case and edit the recorded total | `test_pkg_parity_executed`, `test_app_parity_executed`, the byte-equal check |
| 12 | Leave a stale `tsconfig.tsbuildinfo` before an app gate | `test_cold_state_prelude`, `test_app_cold_logs` |
| 13 | Make a migrated detector return an empty list | The parity lines of the package scripts, and the parity and mutant lines (`MUTANT_KILLED`) of the app scripts |
| 14 | Move the class names of the Phase 8 module into an `echo` in the closeout script | `test_closeout_step5_phase8_module` (command-boundary parse) |
| 15 | Mark a group R row `fixed` while its candidate log shows exit 1 outside an exception | `test_pkg_rows_recompute`, `test_app_rows_recompute` |
| 16 | Add a `gcloud` command (for example `gcloud builds submit`), a Cloud Build log, or a deploy word to a Phase 8 gate script or log | `test_no_cloud_or_deploy` |

### 8c.12 Anti-pattern coverage for Phase 8

| ID | Defense in this phase |
| --- | --- |
| A3 | Parse labeled values only: `TSC_VERSION=`, `SEG_<i>_EXIT=`, `DIAGNOSTICS=`, `FROZEN_EXIT=`, `PARITY_AGREE=`, `COLD_REMOVED=`, `DIST_STALE=`, `Tests  <p> passed`. A version string alone, such as `7.0.2`, is never a match. |
| A4 | Each check has a non-zero minimum. The minimums are 40 rows, 8 parity cases for each guard, and 8 consumer apps. They also include one passed test in each migrated file, one mutant killed, and one compiler spawn in a Next build. An empty failing list needs exit 0 and `p` of at least 1. A missing tree or variable fails and never skips. |
| A5 | A test recomputes rows, groups, scripts, importers, aliases, and instance maps from source. It recomputes build paths, tree diffs, and the drift list from git and fresh node subprocesses. It never reads a markdown summary or a Phase 3 value as input to a result. |
| A6 | `plan.md` says "revalidated" only after the record exists and `verdict` is recomputed. It says "clean" only when `verdict.status` is `clean`. It never says that TypeScript 7 is live or the default. A reuse of `$CAND7` says "the Phase 5 base". |
| A7 | Gates compare by test file, test name, and first message line. The importer scan uses `rg -l` with a fixed exclude list. No filter uses a bare English word. The closeout guard parses the command boundary. |
| A8 | This role changes no plan marker and edits no `plan.md` line. The orchestrator adds the sub-task lines P8.0 to P8.5 and sets each `[~]` before its Red. |
| A9 | The tests resolve the track folder with `track_dir_resolve` (archive first). |
| A14 | Use `rg -n` and `rg -l`. Never `rg -nE`. A `rg` exit code 2 fails the detector. Exit 1 with no output means zero hits. |
| A16 | `$CTRL8` and `$CAND8` are new worktrees beside `$ROLE_WT`, `$CAND`, `$CAND6`, and `$CAND7`. Section 8, row 86 records the exception. Both have a named removal point (Phase 9 closeout). |

A1, A2, A10, A11, A12, A13, and A15 do not apply. This phase has no supervisor heuristic, no publish gate, and no generated Measure facts. It has no review track and no archive move. It has no role receipt that lists file hashes.

### 8c.13 Handoffs, Cloud Build, and residual risk

- **Cloud Build.** Phase 8 needs no Cloud Build and no `gcloud` command. No Phase 8 row is a Primary row, so no row needs a Primary build, and the tower rule (exit 65) stays in force. The Phase 7 Cloud Build is history. No Phase 8 record cites it as proof. If the orchestrator wants a Primary build proof on `$CAND8` before Phase 9, that is a separate request. It waits for the PM's word, and Phase 8 does not wait for it. Phase 9 owns the Primary build, last in its order.
- The orchestrator verifies the role base. It captures `P8_PHASE_BASE` and `P8_CODE_BASE` after the strategy commit (8c.3). It passes both to Mid Red with the directory variables and `P8_GREEN_COMMITS`. It adds the sub-task lines P8.0 to P8.5 to `plan.md` and sets P8.0 to `[~]` before Red. This role did not edit `plan.md`.
- Each task hands the next task its tree state. P8.0 hands the two trees. P8.5 hands Phase 9 the record, the verdict, the carry-over register, and the drift list.
- Phase 9 receives these items.
  - The fresh baseline: `revalidation-record.json`, with the control and candidate result of each of the 40 rows.
  - Each finding with its owner. The root importer C1 and the version guard C2 are expected items.
  - The analyzer report-hash and input snapshot pin refresh (BE-P6-3, C3). Phase 8 refreshes none: a refresh edits a product file, and Phase 9 changes manifests, `tsconfig` files, and CI that can change the analyzer input. One refresh at the end keeps manifest churn low (section 8, row 90).
  - The update of `tests/security-upgrade-version-guard.test.ts`, the root manifest switch, and the `typescript5` declarations.
  - The six consumer app builds that no phase ran, and the Primary build with the PM's word.
  - The removal of `$CAND`, `$CAND6`, `$CAND7`, `$CTRL8`, and `$CAND8`, with their branches.
- Residual risk. The 27 workspaces that were `unchanged-pass` at Phase 3 and the 43-workspace type sweep are not rerun. The master delta touches only `apps/reading-advantage`, which has no row, so the risk is low. A config that passes under 5.9.3 after the TypeScript 7 hunks (the rollback case) is not run here. Phase 9 records the rollback evidence.
- A role session never runs `opencode` or `openchamber` in a shell (AGENTS.md section 4a).

## 9c. Phase 9 (2026-12-05): Switch to TypeScript 7 native CLI and CI

Scope: the two tasks under `## Phase 9: Switch to TypeScript 7 native CLI and CI (future, 2 working days)` in `plan.md`. Task 1 switches the root compiler and CI, one app at a time, with Primary Advantage last. Task 2 updates the operator documents, runs Measure `generate.sh` and `doctor.sh`, runs the aggregate gates, and prepares final acceptance. This section splits the work into P9.0 to P9.6. Task 1 holds P9.0 to P9.3. Task 2 holds P9.4 to P9.6.

Phase 9 is the first phase that changes product files on the way to master. It changes the root pin, the workspace manifests, and the lockfile. It also changes the CI file, the security version guard, and one root test. It changes one Primary manifest, the analyzer pins, and the operator documents. It changes no runtime behavior, no route, no exported type, and no database schema. The evidence class is automated. It includes one PM-gated Cloud Build and one PM-gated real CI observation set.

Words used here. The **switch** is the product change set of P9.1 and P9.2. The **candidate** is `$CAND9`: current master plus the three cumulative patches plus the Phase 9 switch. The **control** is `$ROLE_WT`: the same product code at TypeScript 5.9.3. An **exception** is one named, tool-local TypeScript 5.9.3 copy of 9c.9. The **resolution gate** is the exact per-scope compiler proof of 9c.6. A **gate** is one heavy job under `heavy-run.sh`.

### 9c.1 Facts observed at strategy time (2026-12-05, read-only)

These facts are inputs. Green re-verifies each one and records the result. No test pins a count. Each test recomputes the value from source (A5). Historical records are input text only and never proof.

| Fact | Value | Source |
| --- | --- | --- |
| Phase 8 result | Accepted at `bc58348f5`. Record `evidence/phase8/revalidation-record.json`: 40 rows, 37 counted, `verdict.status=findings`. C1 is `migration-caused` with owner `phase-9`. C2 is `by-design-red` with owner `phase-9`. | `phase-acceptance-bc58348.json` |
| Phase 8 row-list finding F2 | `packages/codecamp-knowledge#tests` and `packages/mastery-runtime-compat#tests` are class `fixed` at master. They are uncounted. Their finding says "drop from the row list", owner `phase-9`. | `revalidation-record.json` rows 38 and 39 |
| Master now | `origin/master` is `d01ba7227` at strategy time. The brief named `7e31c9b2e`. The range `7e31c9b2e..d01ba7227` holds 3 commits and touches only `measure/`. The product delta since the Phase 8 code base `56524526f` is one file: `apps/storytime/__tests__/p6-r8-review-build-files.test.ts` (the accepted F1 fix). No root file, manifest, lock, `tsconfig`, or CI file changed. | `git diff --name-only` |
| Root pin | Root `package.json` declares `"typescript": "^5.8.3"` in `devDependencies`. This is a floating range. `pnpm-workspace.yaml` line 123 holds `overrides.typescript: 5.9.3`. No `catalog:typescript` key exists. | `rg -n` |
| Workspace pins | 47 workspace manifests declare `typescript`; all 47 declare exactly `5.9.3`. 43 of them have a `check-types` script. The 4 without it are `packages/config`, `packages/read-along`, `packages/ui`, and `packages/utils`. | manifest scan |
| Config host | `packages/config` has no `check-types`. Its `devDependencies` holds `typescript: 5.9.3` and `typescript-eslint: catalog:`. `packages/config/eslint/index.js:2` loads `typescript-eslint`. | manifest read |
| Alias owners on the candidate | The three cumulative patches add `typescript5: npm:typescript@5.9.3` to `packages/architecture-enforcement` (`dependencies`), `apps/marketing` (`devDependencies`), `apps/reading-advantage` (`devDependencies`), and `apps/advantage-games` (`devDependencies`). The Phase 7 closed set allows these four and no fifth (R12). | `P5-candidate.patch`, `P7-all.patch` |
| CI type gate | `.github/workflows/ci.yml:233` runs `pnpm turbo run check-types` once in the `packages` job. The `affected` job at line 358 runs `pnpm turbo run build lint check-types test --filter=<id>...` for each app. Both jobs install with `pnpm install --frozen-lockfile`. Node is 22. pnpm is 11.8.0. | `ci.yml` |
| CI install steps | The `packages` job install is at line 152. The `affected` job install is at line 329. A new step can sit after each install. | `ci.yml` |
| Security guard | `tests/security-upgrade-version-guard.test.ts` holds `OVERRIDES_EXPECTED.typescript = "5.9.3"` at line 168. An added override key must name a package in `GUARD_ENTRIES`, with an exact value on the same major as its floor (line 7). The candidate fails the override contract, because the override moved to 7.0.2. | read, C2 |
| Root importer | `packages/__tests__/mastery-engine-import-contract.test.ts:5` imports `* as ts from "typescript"` and calls `ts.createSourceFile` with `ts.ScriptTarget.Latest` (line 155). TypeScript 7.0.2 exports no compiler API. The candidate adds 4 failures of the form `TypeError: Cannot read properties of undefined (reading 'Latest')`. | C1, test read |
| Primary parser declaration | `apps/primary-advantage/package.json` does not declare `oxc-parser`. The app reaches the parser at runtime through `@reading-advantage/activity-tutorial`. The Phase 7 Cloud Build loaded the parser and its musl binding. Phase 9 declares it (Review B F1). | `followups.md`, `package.json` |
| Tower rule | `heavy-run.sh` refuses a local Primary `next build` with exit 65 and `no local Primary Next build on this machine (tower)`. The Primary build runs in Cloud Build after an explicit PM word. | 7c.12 |
| Cloud tooling | `measure/runs/typescript7_native_migration_20260710/p75/` holds the Phase 7 build config, ignore file, and two probe scripts. Phase 9 needs its own `p9/` folder, because current master does not hold `p75/`. | `ls` |
| Analyzer pins | Phase 8 ran `architecture:check --skip-input-snapshot-pin` and recorded C3 as `same`. BE-P6-3 says the route test must pass plain after Phase 9 refreshes the pins. | 8c.7, 7b.7 |
| Operator document | `measure/tech-stack.md:48` says `Language | TypeScript 5.x`. It is the only tech-stack row that names the compiler. | read |
| Doctor | `measure/doctor.sh` runs three structural guard scripts, then `pnpm architecture:check` on its own bare line. It accepts a boundary verdict or the known drift line. Phase 9 removes the known drift. | `measure/doctor.sh` |
| Host | 12 CPUs, 31 GB memory, 452 GB free disk. The rules stay: `--maxWorkers=1`, one heavy job at a time, `HEAVY_PRIORITY=p2`, each job under 1500 s, and the p2 cap of 1800 s. | shell |
| Frozen trees | `$CAND` `37caa96df`, `$CAND6` `30de2a8f2`, `$CAND7` `d03c52304`, `$CTRL8` `56524526f`, and `$CAND8` `935f7089c` exist and are clean. Phase 9 removes them at closeout. | `git worktree list` |

### 9c.2 Risk classification and review applicability

| Sub-task | Risk | Review A | Security (B) | UX/API (C) | Adversarial | Browser | Reason |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P9.0 candidate branch | medium | yes | skip | skip | skip | skip | A wrong base makes every later result wrong. No product edit exists yet. |
| P9.1 root, manifests, CI | **critical** | yes | **yes (narrow)** | skip | yes | skip | One wrong default compiler invalidates the whole track and the CI type gate. The lock and the manifests change. |
| P9.2 version guard, root importer, Primary declaration | **high** | yes | **yes (narrow)** | skip | yes | skip | A security guard and a root test change. A weakened guard hides a real advisory. |
| P9.3 app gates | **high** | yes | skip | skip | yes | skip | 13 apps, 12 local build paths, and one Cloud Build. A red app hides behind a broad claim. |
| P9.4 docs, generate, doctor | low | yes | skip | skip | skip | skip | Documents and generated facts only. A false claim is the risk (A6). |
| P9.5 aggregate gates, rollback | **high** | yes | skip | skip | yes | skip | OOM, known-red suites, and the tower rule can make a gate invalid. |
| P9.6 final acceptance | medium | one pass | skip | skip | one pass | skip | Final acceptance decides whether the PM may merge. |
| Phase 9 | **high** | one pass | one narrow pass | skip | one pass | skip | The switch is critical inside the phase, but it is narrow and reversible. |

- Review A runs on the P9.5 HEAD. It covers P9.0 to P9.5. The adversarial pass runs once after P9.5. Phase acceptance runs last, on an immutable evidence HEAD.
- Security (B) is yes for P9.1 and P9.2, and narrow. It reads the manifest and lock diff for six items. One: a new package key. Two: a new install script or binary. Three: an alias that names a registry package other than `typescript`. Four: the exact version and kind of each declared dependency. Five: the security guard edit. Six: no secret and no deploy credential. A new key that the three patches did not add is a finding.
- Security (B) is skip for P9.3 to P9.6. They add no dependency and edit no guard. The orchestrator records each skip and its reason (A4).
- UX/API (C) is skip for the whole phase. No route, page, exported type, or UI component changes. Browser review is skip. No page changes. The app builds and the marketing smoke are HTTP and Node checks.
- The adversarial pass uses the 16 attacks of 9c.14.

### 9c.3 phase_base_sha capture point, code base, trees, install states, and the landing decision

The orchestrator captures two immutable values after the strategy commit. It never recomputes either value. Do not use `git rev-parse HEAD` for `P9_PHASE_BASE`.

1. The strategy commit exists on branch `ts7/phase5-20261202` in `$ROLE_WT`.
2. The orchestrator runs `git -C $ROLE_WT log -1 --format=%H -- measure/tracks/typescript7_native_migration_20260710/test-strategy.md`. The output is `P9_PHASE_BASE`. The run-log commit of this role touches only `measure/runs/`, so the command still prints the strategy commit.
3. The orchestrator runs `git -C $ROLE_WT rev-parse origin/master`. The output is `P9_CODE_BASE`. No role fetches. The orchestrator may fetch first. It writes both values in its run log and in the Mid Red prompt.
4. Five checks refute a wrong pair. One: `P9_PHASE_BASE` is not the role base `df5f97cfa` (history only), and `git merge-base --is-ancestor df5f97cfa <value>` exits 0. Two: `git show df5f97cfa:<this file>` holds no heading `## 9c.`, and `git show <value>:<this file>` holds `## 9c. Phase 9`. Three: the diff `df5f97cfa..<value>` touches only files under `measure/`. Four: `P9_CODE_BASE` has the Phase 8 code base `56524526f` as an ancestor. Five: the product-path diff `56524526f..P9_CODE_BASE` holds no root file (`package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json`, `.github/**`) and no `tsconfig`. At strategy time it holds one test path. A root path makes the status `blocked`.
5. A later commit that edits this file moves `P9_PHASE_BASE` only when it is not record-only. A record-only amendment says so in its text.

The values above are observations at strategy time. They are not the captured values. No SHA that predates this strategy is `P9_PHASE_BASE`.

| Name | Value |
| --- | --- |
| `$ROLE_WT` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase5`, branch `ts7/phase5-20261202`. It holds the tests, evidence, and run logs. Its product tree equals current master. It is the **control**, at TypeScript 5.9.3. |
| `$CAND9` | `/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p9`, branch `ts7/phase9-20261205`. Cut from `P9_CODE_BASE`. It holds the three cumulative patches and the Phase 9 switch. It is the **candidate**, at TypeScript 7.0.2. Never pushed. Never merged without the PM word. |
| `$CAND`, `$CAND6`, `$CAND7`, `$CTRL8`, `$CAND8` | Frozen. No role edits or moves them. Phase 9 reads them only for patch equality and unmoved checks. |
| `$MAIN` | `/home/daniebo/Desktop/reading-advantage-monorepo`. Read only, through `git -C`. No role works in it. |
| `$PROBE` | `/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe`. Side folder for JSON reports (`json9/`). It holds no install. |

**Decision D9.1: a fresh candidate branch, merged locally only on a PM word.** The orchestrator can reverse it (section 8, row 99).

- Current master is the landing target. The frozen `$CAND8` was cut from `56524526f` and lacks the accepted storytime test fix. Phase 9 must start from current master.
- The role tree must stay product-equal to master and to the earlier bases. The Phase 5 to Phase 8 module commands read it. A root switch there would break them.
- A branch keeps the switch reversible. One `git revert` of the switch commit, plus the pin restore of 9c.12, returns the tree to 5.9.3. A direct edit on master would mix the switch with other sessions.
- The branch is not pushed. The merge to master is a local merge and waits for an explicit PM word. A push is a separate decision and stays out of this track.
- The candidate proves that the three cumulative patches and the root switch apply to current master. Phase 8 proved the patches on `56524526f`. The one product delta is a test file, so the proof is short.

**State A9 (control).** `$ROLE_WT` at `P9_PHASE_BASE`, with its existing install. The check line is `TSC_VERSION=Version 5.9.3` from `$ROLE_WT` root. If it differs, run `HR "cd $ROLE_WT && $PNPM install --frozen-lockfile"` and record it. Phase 9 makes no product edit here.

**State B9 (candidate).** Create `$CAND9` with `git worktree add -b ts7/phase9-20261205 $CAND9 $P9_CODE_BASE`. Apply the three cumulative patches in order with `git apply`, one commit for each. The subjects are `chore(ts9): p9 candidate p5 patch (track_id: typescript7_native_migration_20260710)`, and the same form for `p6` and `p7`. Then land the Phase 9 commits of 9c.6. Run `HR "cd $CAND9 && timeout 1700 $PNPM install --frozen-lockfile"`. The check line is `TSC_VERSION=Version 7.0.2`. Phase 9 never runs `--no-frozen-lockfile` after the switch commit. A lock edit after it is a new switch commit with its own evidence.

**Isolation.** Save `git -C <dir> diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml` for `$MAIN`, `$ROLE_WT`, `$CAND`, `$CAND6`, `$CAND7`, `$CTRL8`, and `$CAND8` before the first install of P9.0 and after the last gate of P9.5. Each pair must be equal.

### 9c.4 Evidence files, the Phase 9 record, and decision rules

Folder: `evidence/phase9/` under the track folder. Raw logs: `evidence/phase9/raw-logs/`. Scripts: `evidence/phase9/scripts/`. Cloud tooling: `measure/runs/typescript7_native_migration_20260710/p9/`. Every file is new. No evidence file adds a hash field. A key named `sha256`, `checksum`, `digest`, `hash`, or `md5` fails the tests. A git commit id is repository identity and is allowed. A stored log keeps the head, the tail, and every matching line (5b.4, item 11).

| File | Task | Content |
| --- | --- | --- |
| `switch-record.json` | 0 to 5 | Keys: `schema_version` (`p9-switch-1`), `phase_base_sha`, `code_base` (`commit`, `drift_paths`), `candidate` (`dir`, `branch`, `base_commit`, `task_commits`, `evidence_commits`, `install`, `compiler`), `root_switch`, `exceptions`, `ci`, `apps`, `aggregate`, `docs`, `rollback`, `findings_closed`, `gates`, `verdict`. |
| `closeout.json` | closeout | One entry for each step of 9c.8. |
| `operator-notes.md` | P9.4 | The one-compiler setup, the five named exceptions, the CI gate, and one rollback command. |
| `raw-logs/`, `scripts/` | all | Gate logs with labeled lines, and helpers. A test never trusts a helper output. It recomputes the value with its own code. |
| `p9/cloudbuild-p9.yaml`, `p9/.gcloudignore`, `p9/build-probe.js`, `p9/build-summary.js` | P9.3 | The Cloud Build request for the Primary build. The two scripts are byte-equal to the Phase 7 copies. The config follows 7c.12 with the `p9` path. |

**`root_switch`.** It holds three groups. The first group is `root_manifest` (`path`, `before`, `after`) and `workspace_override` (`before`, `after`). The second group is `scoped_exceptions` (two entries) and `workspace_manifests` (count, `changed`, `before`, `after`). The third group is `lock` (`typescript_keys_before`, `typescript_keys_after`, `new_keys`), `resolution`, `ci`, and `escapes` (empty list).

**`exceptions`.** Exactly five entries. Each holds `id`, `owner`, `kind` (`host` or `alias`), `pin` (`npm:typescript@5.9.3`), `scope`, `consumer`, `proof` (log), and `root_effect` (`none`). A sixth entry fails.

**`apps`.** Exactly 13 entries, in the order of 9c.5. Each holds `id`, `dir`, `order`, `check_types`, `tests`, `build`, `gates`, `result`, `baseline` (named exceptions or `none`), and `finding` (`null` or owner and reason).

**Closed sets.** `result` is `pass`, `baseline-equal`, or `blocked`. `finding.owner` is `phase-9`, `orchestrator`, or `pm`. `verdict.status` is `clean` or `findings`.

**Decision rules (tested).**

- **Q1 Root pin.** `pnpm-workspace.yaml` `overrides.typescript` is exactly `7.0.2`. Root `package.json` `devDependencies.typescript` is exactly `7.0.2`. The two scoped keys are exactly `5.9.3` and `8.61.0`. No `typescript@` selector, no `catalog:typescript`, and no `npm:` alias named `typescript`. The recompute reads the files (A5).
- **Q2 Workspace pins.** Each of the 43 `check-types` manifests declares `typescript: 7.0.2` exactly. Each of the 4 non-`check-types` manifests declares `typescript: 7.0.2`, except `packages/config`, which declares `5.9.3` and is the host exception. A missing manifest or script fails (A4).
- **Q3 Exact resolution.** Run `node scripts/ci/typescript-resolution.mjs --mode gate` from `$CAND9` root. It prints one `RESOLVED_typescript_<workspace>=7.0.2` line for each `check-types` workspace, `TS_CHECK_TYPES_WORKSPACES` equal to the recomputed count, `TS_DEFAULT_MATCH` equal to that count, and `TS_SECOND_DEFAULT=0`. From the host folder it prints `RESOLVED_typescript_packages/config=5.9.3`. From each alias owner it prints `RESOLVED_typescript5_<owner>=5.9.3`. No `typescript` 5.x copy exists below a `check-types` workspace (`TS_COPY_BELOW_WS=0`). `pnpm why typescript` is observation text only. It is not the gate.
- **Q4 CI contract.** `ci.yml` holds the resolution step in both jobs. The step sits after install and before the type gate. Its `run:` line is one simple command. The `packages` type gate is exactly `pnpm turbo run check-types`, and it is the only one. No second compiler command exists in a `run:` line.
- **Q5 App order.** The 13 app ids equal the recompute from the manifests, in the order of 9c.5. Primary is last. Each app has a typecheck, a test, and a build entry. A missing script is `not-applicable` with a recorded reason, never a silent skip.
- **Q6 App pass rule.** Types pass with exit 0 and `DIAGNOSTICS=0`. Tests pass with exit 0 and a labeled `Tests  <p> passed`, `p` of at least 1. A build passes with exit 0 and its compiler labels. A named Phase 8 baseline row may hold its exact failing set. No new failure is allowed.
- **Q7 Compiler labels.** Every app build log prints `BUILD_TSC_PKG_VERSION=7.0.2` and `RESOLVED_typescript_<app>=7.0.2`. The Primary Cloud Build log prints `TSC_VERSION=Version 7.0.2`. A 5.9.3 label fails the gate. The Primary Cloud Build log is read after stripping the `Step #N - "<id>": ` prefix (and a leading timestamp when present), as in Phase 7. The native TS7 `tsc` loads no preload, so the compiler proof also passes with `BUILD_TSC_SPAWNS=0` together with `BUILD_BUILDINFO_VERSION=7.0.2` and a `Finished TypeScript` line; any `5.9.x` value anywhere still fails. `CB_SOURCE_COMMIT` holds at least 9 hex characters and is the candidate HEAD or an ancestor of it; when it is an ancestor, `git diff --name-only <logged>..<candidate HEAD>` in the candidate tree lists only `scripts/ci/typescript-resolution.mjs`, and any other path or a non-ancestor fails.
- **Q8 Aggregate baseline.** The control chain runs first on `$ROLE_WT`. The candidate failing set must be a subset of the control set. Tests compare by workspace and test name. Lint compares by workspace and task. Types compare by workspace and segment. Builds compare by workspace. A new failure is a finding.
- **Q9 No escape.** The diff `P9_CODE_BASE..$CAND9` holds no `@ts-ignore`, `@ts-nocheck`, `ignoreBuildErrors` set to `true`, `experimental.useTypeScriptCli` set to `false`, wider `skipLibCheck`, or `types: ["*"]`. A `types` list is narrow and names real packages.
- **Q10 No push, no deploy.** No gate log, script, or record holds `git push`, `docker push`, `gcloud run`, `vinext deploy`, or `wrangler`. The only `gcloud builds submit` text sits in the PM request block and the `p9` config, never in a role command. A file name where `gcloud` is followed by `ignore` is not a command.
- **Q11 Fresh logs.** Each gate entry holds five fields. `TREE_DIR` is `$ROLE_WT` or `$CAND9`. `HEAVY_RUN_ACTIVE=1`. `HEAVY_PRIORITY=p2`. `START_EPOCH` is newer than the tree HEAD commit time. The log sits under `evidence/phase9/raw-logs/`. A historical log is input text only.
- **Q12 Rollback proof.** The rollback runs on a scratch branch of `$CAND9`. It runs five steps in order. One: `git revert --no-edit <P9_SWITCH_COMMIT>`. Two: restore the pin of `P9_PHASE_BASE`. `overrides.typescript` in `pnpm-workspace.yaml` is `5.9.3`, and `devDependencies.typescript` in the root `package.json` is `^5.8.3`. Three: `pnpm install` with the restored pin regenerates the lockfile. Four: `pnpm install --frozen-lockfile`. Five: one app gate. `evidence/phase9/raw-logs/P9.5-rollback.log` holds, in this order, `ROLLBACK_COMMIT=<switch commit>`, `PIN_RESTORE_TS=5.9.3`, `PIN_RESTORE_ROOT=^5.8.3`, `LOCK_REGENERATE_EXIT=0`, `FROZEN_EXIT=0`, `TSC_VERSION=Version 5.9.3`, `RESOLVED_typescript=5.9.3`, and `APP_GATE_EXIT=0` for one app. The guard recomputes both pin values from `P9_PHASE_BASE`.
- **Q13 Findings closed.** Each entry of `findings_closed` names the Phase 8 id, the closure, the proving gate, and the residual. C1 and C2 require a candidate failing set equal to the control set after the fix. F2 requires the two row ids absent from the Phase 9 row list. F4 and F5 require a disposition.
- **Q14 Docs.** `measure/tech-stack.md` names `TypeScript 7.0.2`, the five exceptions, and one rollback command. `operator-notes.md` names the same facts. No document says "three CI runs observed" unless the record holds them.
- **Q15 Doctor.** `measure/doctor.sh` exits 0. Its log holds `DOCTOR:` and an architecture verdict. It holds no `known drift` line.

### 9c.5 Order of apps and per-app gates

The order follows three rules. First, the four apps with accepted Phase 7 gates repeat at the new root. Second, the six consumer apps whose builds no phase ran come next (8c.13). Third, the two remaining apps come before Primary. Primary is last.

| # | App | Why here | Typecheck command | Build note |
| --- | --- | --- | --- | --- |
| 1 | `accounts` | Phase 7 gate accepted. | `pnpm --filter accounts check-types` | `next build` |
| 2 | `storytime` | Phase 7 gate accepted. | `pnpm --filter storytime check-types` | `next build`; the type gate runs after the build (R16). |
| 3 | `www-reading-advantage` | Phase 7 gate accepted. | `pnpm --filter www-reading-advantage check-types` | `next build`; the type gate runs after the build (R16). |
| 4 | `marketing` | Phase 7 gate accepted. | `pnpm --filter marketing check-types` | `vinext build` plus the runtime smoke. |
| 5 | `advantage-games` | Consumer; build not run before. | `pnpm --filter advantage-games check-types` | `next build`; jest tests. |
| 6 | `codecamp-advantage` | Consumer; build not run before. | `pnpm --filter codecamp-advantage check-types` | `next build`. |
| 7 | `reading-advantage` | Consumer; build not run before. | `pnpm --filter reading-advantage check-types` | `next build`; jest tests. |
| 8 | `sales-advantage` | Consumer; build not run before. | `pnpm --filter sales-advantage check-types` | `next build`. |
| 9 | `science-advantage` | Consumer; build not run before. | `pnpm --filter science-advantage check-types` | `next build`; BE-P7-3 tests baseline. |
| 10 | `workbooks` | Consumer; build not run before. | `pnpm --filter workbooks check-types` | `next build`. |
| 11 | `accounting` | Remaining app; no earlier row. | `pnpm --filter accounting check-types` | `next build`. |
| 12 | `activity-vinext-fixture` | Remaining app; no test script. | `pnpm --filter activity-vinext-fixture check-types` | `vinext build`; test entry is `not-applicable` with a manifest proof. |
| 13 | `primary-advantage` | **Last.** Tower rule. | Aside form: run the `check-types` segment with no generated file and `NODE_OPTIONS=--max-old-space-size=6144`. | **Cloud Build only, after the PM word.** |

Per-app rules:

- Run one app at a time, in the table order. Each app runs its **typecheck**, then its **test**, then its **build**. Storytime and www run build before types (R16), because the build writes `next-env.d.ts`.
- Each job runs under `HR` through `evidence/phase9/scripts/gate.sh`. It prints `GATE`, `CMD`, `START_EPOCH`, `HEAVY_RUN_ACTIVE`, `HEAVY_PRIORITY`, `TREE_DIR`, `EXIT`, and `ELAPSED_S`. Every job sets `CI=1` and `TURBO_CONCURRENCY=1`. Vitest runs with `--maxWorkers=1`. Jest apps run their declared script as written.
- A test gate passes on a named Phase 8 baseline set only when the file, test name, and first message line match. The baseline set is recomputed on `$ROLE_WT` at `P9_PHASE_BASE`, not read from Phase 8. The expected names come from 8c.8. A new failure is a finding.
- A type gate passes with `DIAGNOSTICS=0`. The Phase 8 group F apps are expected at 0. `primary-advantage` uses the aside form of 7c.12: `GENERATED_TYPES_PRESENT=0`, `TS2307_COUNT=0`, and no local build.
- A build gate passes with exit 0, `COLD_STATE=1`, `TRACKED_DRIFT=0`, `NEXT_ENV_RESTORED=1`, and `BUILD_TSC_PKG_VERSION=7.0.2`. Marketing also needs `BUILD_TSC_SPAWNS=0` and the runtime smoke (HTTP 200 on `/`, HTTP 401 on `/api/campaigns`).
- The Primary build is a Cloud Build. Green writes the request block `P9_CLOUD_BUILD_REQUEST` at the candidate HEAD. The PM submits it and returns the build id, the final status, and the full log. Green saves the log and runs the log gates. No role runs `gcloud`.
- `reading-advantage` has no valid 5.9.3 type baseline (exit 134, out of memory). Phase 9 adds no escape. If its plain check-types does not finish, the status is `blocked` and the orchestrator decides. The default is to add the same `NODE_OPTIONS=--max-old-space-size=6144` prefix that Primary uses, record the control and candidate times, and rerun. That is a memory setting, not a type escape.

### 9c.6 Task contracts P9.0 to P9.6

Class names are in 9c.7. Every Red run fails for at least two reasons: a missing record entry and a missing fresh log. A guard that passes at its base is a guard of an earlier fact, and it must be green by name. An unset environment variable fails a test (A4). A missing tree or file makes a test call `self.fail(...)`. A test never skips and never raises.

#### P9.0 Candidate branch and switch plan (class `P9RootTests`)

Gates: `P9.0-isolation-before`, `P9.0-patch-apply`, `P9.0-install-cand`, `P9.0-res-cand`. Real defect at base: no candidate branch exists at current master.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_capture_values` | The five checks of 9c.3 item 4, from `P9_PHASE_BASE` and `P9_CODE_BASE`. | A value is unset, equals the role base, or the master delta holds a root path. |
| `test_cand9_chain` | `$CAND9` holds exactly three patch commits above `P9_CODE_BASE`. Each patch path set equals the `diff --git` paths of its file. `git apply --check` of the three files on a temp index exits 0. | A fourth patch commit, an extra edited path, or a patch that does not apply. |
| `test_cand9_clean` | The tracked tree is clean before the switch commits. `git diff --quiet P9_CODE_BASE HEAD -- . ':(exclude)measure'` exits 0 on the three patch commits. | A tracked product edit outside a patch. |
| `test_install_frozen` | The install log holds `FROZEN_EXIT=0`, `TSC_VERSION=Version 7.0.2`, and no `ERR_PNPM_OUTDATED_LOCKFILE`. `LOCK_UNCHANGED=1`. | A non-frozen install, or a lock edit. |
| `test_res_cand` | The resolution gate of Q3 prints `TS_SECOND_DEFAULT=0`. | A second default compiler in a `check-types` workspace. |
| `test_isolation_pairs` | The seven before and after snapshots of 9c.3 are equal pairs. | A root diff appears in a frozen tree. |

#### P9.1 Root, manifests, CI, guard, importer, Primary declaration (class `P9RootTests`)

Gates: `P9.1-switch`, `P9.1-res`, `P9.1-ci-contract`, `P9.1-guard`, `P9.1-importer`, `P9.1-primary-decl`, `P9.1-install`. Real defect at base: the root is still 5.9.3 and the CI file has no resolution step.

The switch is one commit, `P9_SWITCH_COMMIT`. It changes every path that still differs: `package.json`, the 47 workspace manifests, `pnpm-lock.yaml`, `.github/workflows/ci.yml`, `scripts/ci/typescript-resolution.mjs`, `tests/security-upgrade-version-guard.ts`, `packages/__tests__/mastery-engine-import-contract.test.ts`, and `apps/primary-advantage/package.json`. `pnpm-workspace.yaml` is checked at the candidate HEAD. The Phase 5 patch already holds the override and the two scoped keys, so the record marks the file `already-set` when it is byte-equal. No other path changes.

The switch may also carry the new root helper file `packages/__tests__/helpers/oxc-ast.ts` when the importer uses a local copy. The record lists it. A file outside the declared set fails `test_manifest_scope`.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_root_pin` | Q1. `pnpm-workspace.yaml` override is `7.0.2`. Root devDependency is `7.0.2`. The two scoped keys are exact. No blanket alias or selector. | A range, a wrong value, or a third scoped key. |
| `test_workspace_pins` | Q2. 43 `check-types` manifests and 4 others declare `7.0.2`, except the config host. | A 5.9.3 spec stays, or a new `typescript` dependency appears. |
| `test_resolution_gate` | Q3. The exact per-scope lines, `TS_DEFAULT_MATCH` equal to the workspace count, and `TS_SECOND_DEFAULT=0`. | A `check-types` workspace resolves 5.9.3, or a stray 5.x copy sits below one. |
| `test_ci_contract` | Q4. Both jobs hold the step, after install and before the gate. The command is a simple command. One type gate. | The step sits in a comment, an `echo`, or a `run:` of another step. |
| `test_no_escape` | Q9 on the switch diff and on the whole candidate. | An escape appears. |
| `test_guard_updated` | The security guard's `typescript` expected pin is `7.0.2`. The two scoped keys are in the allowed set with exact floors. Every other floor is unchanged. | A floor drops, a range appears, or a third scoped key is allowed. |
| `test_importer_parser` | The root test imports a supported parser (`oxc-parser`), not `typescript` and not `typescript5`. The root `devDependencies` declares `oxc-parser` at the lock version. | The test imports `typescript5`, or the dependency is missing. |
| `test_importer_parity` | The old helper on `$ROLE_WT` and the new helper on `$CAND9` produce the same specifier set over the four package source trees. At least 1 specifier and at least 4 trees. | A specifier differs, or the set is empty. |
| `test_primary_declared` | `apps/primary-advantage/package.json` declares `oxc-parser` at `0.148.0` in `dependencies`. The lock importer entry matches. No new package key. | A range, a `devDependencies` entry, or another version. |
| `test_manifest_scope` | The switch commit touches only the declared path set, plus a path that the record marks `already-set`. It touches no `tsconfig`, `turbo.json`, or source file outside the new helper. | Another path appears. |
| `test_escape_free_install` | The post-switch install log holds `FROZEN_EXIT=0`, `TSC_VERSION=Version 7.0.2`, and `LOCK_UNCHANGED=1` after the switch. | A non-frozen install. |

#### P9.2 Version guard, root importer, and Primary declaration

P9.2 is the evidence task for the three closing items of 9c.10. It runs no new product edit. It runs the three live gates and writes the records. Gates: `P9.2-C1`, `P9.2-C2`, `P9.2-primary`. Real defect at base: the three items are still open.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_c1_closed` | Run `CI=true pnpm exec vitest run packages/__tests__/mastery-engine-import-contract.test.ts --maxWorkers=1` on both trees. The candidate failing set equals the control set, and the 4 `TypeError ... Latest` failures are absent. At least 1 test passes. | A `TypeError` remains, or a new failure appears. |
| `test_c2_closed` | Run `CI=true pnpm exec vitest run tests/security-upgrade-version-guard.test.ts --maxWorkers=1` on both trees. The candidate failing set equals the control set, and the `override contract` failure is absent. | The override contract failure remains, or another guard test fails. |
| `test_primary_declaration_proof` | The manifest entry and its lock importer line. The Cloud Build standalone probe of P9.3 prints `STANDALONE_OXC_PKG=1`, `STANDALONE_OXC_LOAD_OK=1`, and `STANDALONE_SCRATCH_OXC_LOAD_OK=0`, read after stripping the Cloud Build step prefix. | The probe is vacuous, or the parser is absent from the standalone output. |
| `test_no_new_history` | The C1 and C2 logs are fresh, under `evidence/phase9/raw-logs/`, with `TREE_DIR` and `START_EPOCH`. | A Phase 8 log is cited. |

#### P9.3 App gates, Primary last (class `P9AppTests`)

Gates: one `typecheck`, one `test`, and one `build` per app, in the order of 9c.5. Primary: `P9.3-primary-types` (aside form) and `P9.3-primary-cloudbuild` (Stage B). Real defect at base: no app log exists.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_app_order` | Q5. The 13 ids and the order equal the recompute. Primary is last. | A missing app, a duplicate, or Primary before another app. |
| `test_app_type_pass` | Q6 for each type entry. `DIAGNOSTICS=0`, or the named baseline triplets. | A diagnostic appears, or `DIAGNOSTICS=0` sits with a non-zero exit. |
| `test_app_test_pass` | Q6 for each test entry. Labeled `Tests <p> passed`, `p>=1`. A baseline set matches by file, name, and first line. | A new failure, or an empty suite with exit 0. |
| `test_app_build_proof` | Q7 for each build. The compiler labels, `COLD_STATE=1`, `TRACKED_DRIFT=0`, and `NEXT_ENV_RESTORED=1`. Marketing also needs `BUILD_TSC_SPAWNS=0` and the smoke. | Another compiler, a tracked drift, or a warm state. |
| `test_primary_types_aside` | `GENERATED_TYPES_PRESENT=0`, `TS2307_COUNT=0`, `DIAGNOSTICS=0`, and `TSC_VERSION=Version 7.0.2`. | A `TS2307`, or a local Primary build. |
| `test_primary_cloud_log` | Stage B, read after stripping the Cloud Build step prefix. `CB_SOURCE_COMMIT` holds at least 9 hex characters and is the candidate HEAD or an ancestor of it; when it is an ancestor, `git diff --name-only <logged>..<candidate HEAD>` lists only `scripts/ci/typescript-resolution.mjs`, and any other path or a non-ancestor fails. `CB_BUILD_ID` equals the record, `TSC_VERSION=Version 7.0.2`, `RESOLVED_oxc-parser_primary-advantage=0.148.0`, `CB_DONE=1`, and the standalone labels. The compiler proof is `BUILD_TSC_PKG_VERSION=7.0.2`, or `BUILD_TSC_SPAWNS=0` with `BUILD_BUILDINFO_VERSION=7.0.2` and `Finished TypeScript`; any `5.9.x` fails. | A missing label, another compiler, or a deploy word. |
| `test_no_cloud_before_pm` | No `gcloud` command sits in a script or gate log. The request block is text only. | A role ran `gcloud`. |

#### P9.4 Operator documents, generated facts, doctor (class `P9DocsTests`)

Gates: `P9.4-generate`, `P9.4-doctor`, `P9.4-docs`. Real defect at base: the documents still say TypeScript 5.x, and `measure/generated/` may be stale.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_tech_stack` | `measure/tech-stack.md` names `TypeScript 7.0.2` and the native CLI. It names the config host and the four alias owners. It names one rollback command. | A 5.x default, a missing exception, or two rollback commands. |
| `test_operator_notes` | `operator-notes.md` names the same facts, the CI gate, the pin paths, and the rollback evidence path. | A claim has no record. |
| `test_docs_claims` | No document says "three CI runs observed" or "deployed". | A claim outruns the record. |
| `test_generate_clean` | `bash measure/generate.sh` exits 0. `git status --porcelain -- measure/generated` is empty, or the diff is committed in the P9.4 commit. | A stale generated file remains. |
| `test_doctor_green` | `bash measure/doctor.sh` exits 0. The log holds `DOCTOR:` and no `known drift` line. | The architecture step fails, or the known drift line remains. |
| `test_architecture_pin` | `pnpm architecture:check --policy v2` exits 0, or exits 1 with a boundary verdict and the BE-P6-3 test passes plain. | BE-P6-3 still fails, or a new analysis error appears. |

#### P9.5 Aggregate gates and rollback (class `P9AggregateTests`)

Gates: `P9.5-lint-ctl`, `P9.5-lint-cand`, `P9.5-types-ctl`, `P9.5-types-cand`, `P9.5-test-ctl`, `P9.5-test-cand`, `P9.5-build-ctl`, `P9.5-build-cand`, `P9.5-rollback`. Real defect at base: no aggregate result exists at the new root.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_aggregate_sets` | The recomputed task set of each aggregate equals the turbo task set. A narrowed filter is a finding. | A workspace is missing from a gate. |
| `test_aggregate_compare` | Q8. The candidate failing set is a subset of the control set, by the named key. | A new failure, or a control set read from an earlier phase. |
| `test_aggregate_labels` | Each log holds `TSC_VERSION`, the task counts, and the exit. A types log holds `DIAGNOSTICS`. | A count is unlabeled or absent. |
| `test_no_primary_build` | Every local build log names the `!primary-advantage` filter. No local log holds a Primary Next build. | A local Primary build appears. |
| `test_rollback` | Q12. The revert, the frozen install, the 5.9.3 label, and one app gate. | The rollback uses 7.x, or no app gate runs. |
| `test_closeout_earlier_commands` | The Phase 5 and Phase 7 closeout commands exit 0. The Phase 6 command exits 1 on exactly the two BE-P6-2 checks, with the recorded line counts. | Another Phase 6 failure appears. |

#### P9.6 Final acceptance prerequisites (class `P9PhaseTests`)

Gates: the closeout list of 9c.8. Real defect at base: `closeout.json` does not exist.

| Guard | Proves | Fails when |
| --- | --- | --- |
| `test_closeout_steps` | Each step of 9c.8 has an entry with a log, an exit, and a label. | A step is missing. |
| `test_closeout_module` | The full Phase 9 module runs. The 7c.14 self-reference rule applies, with `P9PhaseTests.test_closeout_module` as the one allowed first-run failure and `P9_CLOSEOUT_RERUN=1` for the live re-run. | A second failure, or a missing re-run. |
| `test_final_record` | The record holds every closed set and every finding owner. `verdict.status` equals the recompute. | A finding has no owner. |
| `test_no_open_high` | Review A, Review B, and the adversarial pass hold no open Critical or High finding. | One is open. |
| `test_merge_not_done` | The candidate is not merged and not pushed. `git log origin/master..ts7/phase9-20261205` holds the switch commits. | A merge or push ran without the PM word. |
| `test_cleanup_plan` | The record names the five frozen trees, `$CAND9`, and their branches, with a removal point. | A tree has no plan. |

### 9c.7 Commands and gates

```
HR() { HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 \
  bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "$1"; }
PNPM="corepack pnpm@11.8.0"
M9=measure.tests.test_typescript7_native_migration_phase9_ci
ROLE_WT=/home/daniebo/Desktop/rama-worktrees/ts7-phase5
CAND9=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p9
CAND=/home/daniebo/Desktop/rama-worktrees/ts7-candidate
CAND6=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6
CAND7=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7
CTRL8=/home/daniebo/Desktop/rama-worktrees/ts7-control-p8
CAND8=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p8
PROBE=/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe
T9() { cd "$ROLE_WT" && PYTHONDONTWRITEBYTECODE=1 P9_PHASE_BASE=<phase_base_sha> \
       P9_CODE_BASE=<code_base> P9_ROLE_DIR="$ROLE_WT" P9_CAND_DIR="$CAND9" \
       P9_P5_CAND_DIR="$CAND" P9_P6_CAND_DIR="$CAND6" P9_P7_CAND_DIR="$CAND7" \
       P9_CTRL8_DIR="$CTRL8" P9_CAND8_DIR="$CAND8" P9_PROBE_DIR="$PROBE" \
       P9_GREEN_COMMITS="<shas>" python3 -m unittest -v "$@"; }
L9="$M9.P9CommonTests $M9.P9ScopeTests"
```

Red writes one new file: `measure/tests/test_typescript7_native_migration_phase9_ci.py`. The Phase 1, 2, 3, 5, 6, 7, and 8 modules stay frozen. The new file uses the Python standard library only. It adds no dependency and no hash. It may import pure helpers of the earlier modules: `track_dir_resolve`, `escape_added`, `typescript_resolutions`, the labeled-line parser, and the failing-set reader. A reused helper must be pure. A test never calls a Phase 8 guard as proof of a Phase 9 claim.

Classes. `P9CommonTests` is green at base and stays green. It holds the helpers, the frozen earlier modules, the product freeze of `$ROLE_WT`, the unmoved frozen trees, and the app-set recompute. `P9ScopeTests` is red while `P9_GREEN_COMMITS` is unset. It holds `test_green_commits_scope`: a role-branch commit touches only `evidence/phase9/**`, the Phase 9 module, `plan.md`, `followups.md`, `measure/runs/<track>/**`, `measure/tech-debt.md`, and `measure/generated/**`. It touches no product file, manifest, lock, `tsconfig`, CI file, or `turbo.json`. The task classes are `P9RootTests`, `P9AppTests`, `P9DocsTests`, `P9AggregateTests`, and `P9PhaseTests`.

| Step | Command | Expected result |
| --- | --- | --- |
| Task 1 Red | `T9 $L9 $M9.P9RootTests` | Exit non-zero. `FAILED (failures=N)` with no `errors=` part. `N` is a labeled integer (A3). |
| Task 1 Green | The Red command again, then the gates of P9.0 to P9.2 and the 13 app sequences | Exit 0, and each gate exits as its row says. |
| Task 2 Red | `T9 $L9 $M9.P9RootTests $M9.P9AppTests $M9.P9DocsTests $M9.P9AggregateTests $M9.P9PhaseTests` | Exit non-zero on the task 2 classes. Earlier classes pass by name. |
| Task 2 Green | The Red command again, then P9.4 to P9.5 and the closeout list | Exit 0. |
| Closeout | The list below | Each log is newer than the HEAD commit of its tree. |

**Step catalog.** `X` is the tree: `$ROLE_WT` (control) or `$CAND9` (candidate). Run the control chain first and the candidate chain second. Every job runs under `HR` through `evidence/phase9/scripts/gate.sh`. Every job sets `CI=1` and `TURBO_CONCURRENCY=1`. One job ends under 1500 s, and the p2 cap is 1800 s. A job that nears the cap splits by `--filter` group; the split is recorded.

| Step | Directory | Command | Labels |
| --- | --- | --- | --- |
| `P9.0-install-cand` | `$CAND9` | `timeout 1700 $PNPM install --frozen-lockfile`, then `$PNPM exec tsc --version` | `FROZEN_EXIT=`, `TSC_VERSION=`, `LOCK_UNCHANGED=` |
| `P9.1-res` | `$CAND9` | `node scripts/ci/typescript-resolution.mjs --mode gate` | `TS_CHECK_TYPES_WORKSPACES=`, `TS_DEFAULT_MATCH=`, `TS_SECOND_DEFAULT=`, `TS_COPY_BELOW_WS=`, `RESOLVED_*` |
| `P9.1-ci-contract` | `$CAND9` | The CI contract test of `P9RootTests.test_ci_contract` | `CI_STEPS=`, `CI_TYPE_GATES=` |
| `P9.1-guard` | `$CAND9` | `CI=true timeout 600 $PNPM exec vitest run tests/security-upgrade-version-guard.test.ts --maxWorkers=1` | `Tests` line, `TESTS_EXIT=` |
| `P9.1-importer` | both | `CI=true timeout 600 $PNPM exec vitest run packages/__tests__/mastery-engine-import-contract.test.ts --maxWorkers=1` | `Tests` line, `TESTS_EXIT=`, the failing set |
| `P9.1-importer-parity` | both | The parity helper over the four package source trees | `PARITY_SPECIFIERS=`, `PARITY_AGREE=` |
| `P9.1-primary-decl` | `$CAND9` | Static check of the manifest and the lock importer | `PRIMARY_OXC=`, `LOCK_IMPORTER=` |
| `<app>-types` | `X/apps/<app>` | The `check-types` script as written, one segment per command. For Primary, the aside form. | `SEG_<i>_CMD=`, `SEG_<i>_EXIT=`, `DIAGNOSTICS=`, `TSC_VERSION=`, `GENERATED_TYPES_PRESENT=` |
| `<app>-test` | `X/apps/<app>` | The declared test script. Vitest adds `--maxWorkers=1`. | `Test Files`, `Tests`, `TESTS_EXIT=` |
| `<app>-build` | `X/apps/<app>` | The prelude `cold-state.sh`, then the declared build script. Marketing also runs the smoke. | `COLD_REMOVED=`, `COLD_STATE=`, `BUILD_TSC_PKG_VERSION=`, `TRACKED_DRIFT=`, `NEXT_ENV_RESTORED=`, `BUILD_TSC_SPAWNS=` |
| `P9.3-primary-cloudbuild` | `$CAND9` | Read the saved Cloud Build log | `CB_*`, `TSC_VERSION=`, `BUILD_TSC_PKG_VERSION=`, `STANDALONE_*`, `CB_DONE=1` |
| `P9.4-generate` | `$ROLE_WT` | `bash measure/generate.sh` | `GENERATE_EXIT=`, generated file list |
| `P9.4-doctor` | `$ROLE_WT` | Prerequisite: the two architecture input builds. Then `bash measure/doctor.sh`. | `DOCTOR_EXIT=`, `ARCHITECTURE:`, `DOCTOR:` |
| `P9.5-lint-<tree>` | `X` | `CI=1 TURBO_CONCURRENCY=1 timeout 1500 $PNPM lint` | task counts, `LINT_EXIT=` |
| `P9.5-types-<tree>` | `X` | `CI=1 TURBO_CONCURRENCY=1 timeout 1500 $PNPM turbo run check-types` | task counts, `DIAGNOSTICS=`, `TSC_VERSION=` |
| `P9.5-test-<tree>` | `X` | `CI=1 TURBO_CONCURRENCY=1 timeout 1500 $PNPM test --continue` | task counts, the failing set, `TESTS_EXIT=` |
| `P9.5-build-<tree>` | `X` | `CI=1 TURBO_CONCURRENCY=1 timeout 1500 $PNPM turbo run build --filter='!primary-advantage'` | task counts, `BUILD_EXIT=`, `BUILD_TSC_PKG_VERSION=` |
| `P9.5-rollback` | scratch branch of `$CAND9` | `git revert --no-edit <P9_SWITCH_COMMIT>`, restore the `P9_PHASE_BASE` pin (`pnpm-workspace.yaml` `overrides.typescript: 5.9.3`, root `package.json` `devDependencies.typescript: ^5.8.3`), `pnpm install` (lockfile regeneration), the frozen install, then one app gate | `ROLLBACK_COMMIT=`, `PIN_RESTORE_TS=`, `PIN_RESTORE_ROOT=`, `LOCK_REGENERATE_EXIT=`, `FROZEN_EXIT=`, `TSC_VERSION=Version 5.9.3`, `APP_GATE_EXIT=` |
| `P9.5-closeout-earlier` | `$ROLE_WT` | The Phase 5, Phase 6, and Phase 7 closeout command scripts | exit codes and the named Phase 6 drift |

The aggregate test set is recomputed from `turbo.json` and the manifests. The set must hold every task of the control run. A shard is a recorded subset. A workspace that appears in the control set and not in the candidate set is a finding, unless the record names it.

**Closeout (after P9.5).** The orchestrator runs this list in order.

1. The after-snapshot of `P9.5-isolation-after`. Each pair of the seven trees is equal.
2. The drift record. `git diff --name-only P9_CODE_BASE origin/master -- apps packages services tests scripts package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json .github` is `drift_paths`. A non-empty list is a record, not a failure. A root, manifest, lock, `tsconfig`, or CI path makes the status `drifted`, and the orchestrator decides.
3. The final resolution gates on both trees. The candidate gate repeats Q3 after the last app gate.
4. The earlier closeout commands of `P9.5-closeout-earlier`. The Phase 5 and Phase 7 commands exit 0. The Phase 6 command exits 1 on exactly the two BE-P6-2 checks, with its recorded line counts. Any other failure is real.
5. The Phase 9 module: `T9 $L9 <all classes> $M9.P9PhaseTests`, exit 0. The self-reference rule of 7c.14 applies, with `P9PhaseTests.test_closeout_module` as the one allowed first-run failure and `P9_CLOSEOUT_RERUN=1` for the live re-run.
6. The final record and the verdict. `verdict.status` is `clean` when every item closes. It is `findings` otherwise. A `findings` verdict is valid. A `migration-caused` item without an owner stops final acceptance.

### 9c.8 The exact resolution proof and the CI proof without a push

The single implementation is `scripts/ci/typescript-resolution.mjs`. It runs in CI and in the P9.1 gate. It has no network call, no install, and no write.

**What it reads.** The root manifest, `pnpm-workspace.yaml`, the lockfile importer section, and each workspace manifest. It computes the `check-types` set itself.

**What it asserts.** The five rules of 9c.6:

1. The root override is exactly `7.0.2`. The root devDependency is exactly `7.0.2`.
2. The two scoped exception keys are exact. No `typescript@` selector, no `catalog:typescript`, and no `npm:` alias named `typescript`.
3. Every `check-types` workspace manifest declares `typescript: 7.0.2`, and resolves `typescript/package.json` to 7.0.2 from its own folder.
4. The config host resolves 5.9.3 and has no `check-types` script. The four alias owners resolve `typescript5` to 5.9.3 and `typescript` to 7.0.2.
5. No `typescript` 5.x copy sits below a `check-types` workspace. The only 5.9.3 copies are the five named exceptions.

**Why this is the gate and `pnpm why` is not.** `pnpm why typescript` lists both majors in scoped tool contexts. A global one-major assertion would fail on the five allowed exceptions, or would force a dropped pin. The contract is exact per-scope resolution. The gate fails on a second default compiler in a `check-types` workspace. It accepts the named tool contexts.

**CI file changes.** Two steps and one new script:

```
- name: TypeScript resolution gate
  run: node scripts/ci/typescript-resolution.mjs --mode gate
```

The `packages` job gets it after `pnpm install --frozen-lockfile` and before `pnpm turbo run check-types`. The `affected` job gets it after its install and before the app command, with `--workspace "${{ matrix.id }}"`. The type gate command stays `pnpm turbo run check-types`. The app command stays `pnpm turbo run build lint check-types test --filter=<id>...`. No other CI line changes.

**Proof without a push.**

- The CI contract test reads `ci.yml` and proves the step order, the simple-command form, and the one type gate.
- The P9.1 gate runs the exact new step on `$CAND9`.
- The P9.5 aggregate gates run the exact `packages` job commands on both trees. The set is install, `pnpm build`, `pnpm lint`, `pnpm turbo run check-types`, and the `pnpm test` filter line.
- `CI=true pnpm exec vitest run scripts/ci` runs on `$CAND9`.
- The three real CI observations of AC 15 need a push. A push needs an explicit PM word. Until then, the record says `ci_observed_runs=0`, the reason, and the owner `pm`. No document claims three runs.
- `actionlint` runs when it is installed. Its absence is a recorded gap, not a pass.

### 9c.9 Named TypeScript 5.9.3 exceptions kept isolated

| Id | Owner | Kind | Pin | Consumer | Root effect | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| EX-1 | `packages/config` | host | `@reading-advantage/config>typescript: 5.9.3` | `packages/config/eslint/index.js` loads `typescript-eslint` 8.61.0 | none | `RESOLVED_typescript_packages/config=5.9.3`, no `check-types` there |
| EX-2 | `packages/architecture-enforcement` | alias | `typescript5: npm:typescript@5.9.3` | `analyzer.ts`, `counterexample-fixtures.ts`, `inventory.ts` | none | `RESOLVED_typescript5_...=5.9.3`; `RESOLVED_typescript_...=7.0.2` |
| EX-3 | `apps/marketing` | alias | `typescript5: npm:typescript@5.9.3` | `phase-7-i18n-contract.ts` | none | the same pair |
| EX-4 | `apps/reading-advantage` | alias | `typescript5: npm:typescript@5.9.3` | `jest.config.ts` reads the 5.9.3 `tsc --showConfig` | none | the same pair |
| EX-5 | `apps/advantage-games` | alias | `typescript5: npm:typescript@5.9.3` | `jest.config.ts` reads the 5.9.3 `tsc --showConfig` | none | the same pair |

Rules:

- The alias name is `typescript5`, never `typescript`. No alias of the name `typescript` appears.
- Each alias is an exact `npm:typescript@5.9.3`. No range.
- The `typescript` spec of each alias owner is `7.0.2`. Its `check-types` runs 7.0.2.
- A fifth alias owner, or a moved pin, fails `test_candidate_typescript_instances` and the resolution gate.
- The config host is the only root-visible 5.9.3 copy. Its scope is one workspace edge. It never serves a `check-types` script.
- The spec table says a consumer that only parses uses a supported parser. That is why the root importer uses `oxc-parser` and not a fifth alias.

### 9c.10 Phase 8 findings that Phase 9 closes

| Phase 8 item | Closure in Phase 9 | Proving gate | Residual |
| --- | --- | --- | --- |
| F2 row-list drop | `packages/codecamp-knowledge#tests` and `packages/mastery-runtime-compat#tests` leave the Phase 9 row list. They are green at master. The aggregate test still covers them. | `test_aggregate_sets` recomputes the suites; the two workspaces appear in the turbo test set. | none |
| C1 `migration-caused` | The root test uses `oxc-parser` and `packages/__tests__/helpers/` holds the parser helper. The root manifest declares `oxc-parser` at the lock version. The 4 `TypeError ... Latest` failures leave. The candidate set equals the control set. | `P9.2-C1`, `test_c1_closed`, `test_importer_parity` | The 5 control failures (missing provenance artifact and 4 build failures) stay. Owner: the mastery track, not Phase 9. |
| C2 `by-design-red` | The version guard pins `typescript: 7.0.2` and the two scoped keys. The candidate set equals the control set. The `override contract` failure leaves. | `P9.2-C2`, `test_c2_closed`, `test_guard_updated` | The one control failure (BE-1, the `image-size` advisory) stays. Owner: security guard maintenance. |
| Closeout step-4 drift | The three earlier closeout commands rerun. The Phase 6 command exits 1 on exactly the two BE-P6-2 checks. The record keeps the line counts. | `test_closeout_earlier_commands` | The frozen `$CAND6` still holds 55 lines. The role tree may hold more. The drift is one named check. |
| Review B F1 Primary parser | `apps/primary-advantage/package.json` declares `oxc-parser` 0.148.0 in `dependencies`. | `test_primary_declared`, `P9.3-primary-cloudbuild` | none |
| Review A F4 consumer placement | No move. The frozen Phase 7 module reads `apps[].consumers` under the Primary entry (line 5646). A move would fail it. The Phase 8 record holds the top-level list of 8 apps. The disposition is recorded. | `test_findings_closed` reads the disposition | The Phase 7 record keeps the list under the app entry. |
| Review A F5 standalone control input | The record says `CONTROL_INPUT_AVAILABLE=0`. The Phase 7 `.next/standalone` folder was removed. The Cloud Build log carries the new standalone proof. | `test_findings_closed` reads the flag | The old labels stay history and are not reproducible. |

No other Phase 8 item is Phase 9 work. The ADV8 findings stay tech-debt for the Phase 8 module. The storytime row 4b finding was resolved on master before Phase 9.

### 9c.11 Operator documents, doctor, and aggregate gates

**Documents.**

- `measure/tech-stack.md`: change the Language row to `TypeScript 7.0.2 (native CLI)`. Add a short "One compiler" block. It names the root pin, the five exceptions, the CI gate, and the rollback command.
- `evidence/phase9/operator-notes.md`: the operator note. It holds the same facts in more detail. It names the two pin files, the manifest rule, the CI step, and the rollback evidence path.
- `followups.md`: new open items only. `measure/tech-debt.md` stays at its line cap. Phase 9 adds no row there.

**Doctor.**

- Run `bash measure/generate.sh` on `$ROLE_WT`. Commit any changed file under `measure/generated/`.
- Build the two architecture inputs. Then run `HR "cd $ROLE_WT && bash measure/doctor.sh"`.
- Doctor exits 0. The architecture step shows a verdict and no `known drift` line.
- The analyzer pin refresh runs once, after the last product edit. It uses the repository command of G6.0. It refreshes the report hashes and the input snapshot pin that the switch changed. It stops `blocked` when it needs a new field, a wider path list, or a new hash. Then `pnpm architecture:check --policy v2` runs without `--skip-input-snapshot-pin`. The BE-P6-3 route test passes plain.

**Aggregate gates.** Run one at a time through `HR`. Run the control first.

| Gate | Control and candidate command | Baseline rule |
| --- | --- | --- |
| Lint | `CI=1 TURBO_CONCURRENCY=1 pnpm lint` | Candidate set is a subset of the control set, by workspace and task. |
| Type check | `CI=1 TURBO_CONCURRENCY=1 pnpm turbo run check-types` | Same rule, by workspace and segment. The resolution gate must pass first. |
| Test | `CI=1 TURBO_CONCURRENCY=1 pnpm test --continue` | Same rule, by workspace, file, name, and first line. |
| Build | `CI=1 TURBO_CONCURRENCY=1 pnpm turbo run build --filter='!primary-advantage'` | Same rule, by workspace. Primary is absent by the tower rule. |

**Intentionally red and baseline sets.**

- The aggregate test gate is not an absolute green gate. The following sets are the expected baseline. Each is recomputed on `$ROLE_WT` at `P9_PHASE_BASE`. A stored Phase 8 set is not proof.
- `packages/backend#tests`: 5 failures, baseline-equal.
- `apps/science-advantage#tests`: 10 failures, baseline-equal (BE-P7-3).
- `apps/www-reading-advantage#tests`: 1 failure (BE-P7-2).
- `apps/storytime#tests`: the ten BE-P7-1 pairs, if the untracked media file is absent. Row 4b is fixed on master.
- `packages/ai#tests`: 1 failure, the BE-P6-2 `tech-debt.md` cap.
- `packages/architecture-enforcement#tests`: BE-P6-1 may keep the worktree path failure. BE-P6-3 must pass plain after the pin refresh.
- Root `tests/security-upgrade-version-guard.test.ts`: 1 failure (BE-1), after the P9.2 fix.
- Root `packages/__tests__/mastery-engine-import-contract.test.ts`: 5 failures, after the P9.2 fix. They are master-caused.
- Root tests are not part of `pnpm test`. Their gates are separate.
- A failure outside these sets is a finding. A set name that disappears is also a record change; the test records it.

### 9c.12 Rollback sequence and evidence

The rollback sequence is one line:

```
git revert --no-edit <P9_SWITCH_COMMIT> && <restore the pin> && corepack pnpm@11.8.0 install && corepack pnpm@11.8.0 install --frozen-lockfile && corepack pnpm@11.8.0 exec tsc --version && corepack pnpm@11.8.0 --filter accounts run <one app gate>
```

Rules:

- `<P9_SWITCH_COMMIT>` is the one switch commit of P9.1. It holds the root pin, the manifests, the lock, the CI file, the guard, the importer, and the Primary declaration.
- The pin restore puts back the two values of `P9_PHASE_BASE`: `overrides.typescript: 5.9.3` in `pnpm-workspace.yaml`, and `devDependencies.typescript: ^5.8.3` in the root `package.json`. The override sets the resolved 5.9.3.
- Why the restore is needed: the Phase 5 patch already sets `overrides.typescript` to `7.0.2`. The switch commit leaves `pnpm-workspace.yaml` unchanged (`already-set`). A revert alone keeps 7.0.2.
- The lockfile regeneration is a non-frozen install with the restored pin. It is recorded. Then the frozen install runs. It is the one install outside the frozen rule, and it runs on the rollback branch only.
- If the switch is already merged, the revert is `git revert -m 1 --no-edit <P9_MERGE_COMMIT>`.
- The revert runs on a scratch branch. It never runs on `$CAND9` after the gates close.
- The evidence log holds, in this order, `ROLLBACK_COMMIT`, `PIN_RESTORE_TS=5.9.3`, `PIN_RESTORE_ROOT=^5.8.3`, `LOCK_REGENERATE_EXIT=0`, `FROZEN_EXIT=0`, `TSC_VERSION=Version 5.9.3`, `RESOLVED_typescript=5.9.3`, and `APP_GATE_EXIT=0` for one app (default `accounts`).
- The rollback proof also runs the resolution gate. It must print a 5.9.3 default and no 7.x default.
- The docs name this one sequence. A second sequence in the docs fails `test_tech_stack`.
- Falsification: a rollback that keeps 7.0.2, a rollback with no pin restore, a rollback with no lockfile regeneration, a rollback with no frozen install, or a rollback with no app gate fails `test_rollback`.

### 9c.13 Artifact tests, live behavior, and guardrails

- **Artifact tests.** The Python guards read the JSON record, the logs, the CI file, the manifests, the lock, the docs, and git objects. They prove that a record is complete and equals a recompute. They never replace a live gate.
- **Live behavior tests.** Group one: the root `tsc --version`, the resolution gate, and the version guard and importer runs. Group two: 13 app type, test, and build sequences. Group three: the Primary Cloud Build log. Group four: `generate.sh`, `doctor.sh`, and `architecture:check`. Group five: the four aggregate gates and the rollback.
- **Mocks.** None in the gates. Each gate runs the real tool. The CI contract test uses a synthetic `ci.yml` string only for its negative variants. The resolution gate has a synthetic workspace fixture only for its selftest.
- **Architecture guardrails.** AGENTS.md says each program is its own app. No app hosts another. Phase 9 changes no program boundary, no transport, no provider SDK, and no runtime behavior. The dependency order `db` to `auth` to `types` to `domain` to `api` stays. The tenant registry is untouched.
- **Hashing policy.** Add no hash field. The record holds versions, counts, labels, and git commit ids only.
- **Changed-contract risks.**
  1. A wrong default compiler. Guards: Q1 to Q3 and the CI step.
  2. A second compiler in a `check-types` workspace. Guard: Q3.
  3. The config host leaks into a type gate. Guards: Q3 and `test_manifest_scope`.
  4. An alias becomes a blanket `typescript` alias. Guards: Q1 and `test_no_blanket_forms`.
  5. The security guard weakens. Guard: `test_guard_updated`.
  6. The root importer changes its specifier set. Guard: `test_importer_parity`.
  7. The CI step is inert. Guard: `test_ci_contract` and the live P9.1 run.
  8. A local Primary build. Guard: `test_no_primary_build`.
  9. A warm build hides a diagnostic. Guards: `COLD_STATE=1` and `test_app_build_proof`.
  10. A known-red suite hides a new failure. Guard: Q8 and the baseline table.
  11. A push or deploy. Guard: Q10.
  12. A stale analyzer pin. Guard: `test_architecture_pin`.

### 9c.14 Adversarial attacks (narrow, run once after P9.5)

Each attack runs on a scratch copy and is never committed. The adversarial role reports the guard that failed.

| # | Attack | Guard that must fail |
| --- | --- | --- |
| 1 | Put one `check-types` manifest back to `5.9.3` | `test_workspace_pins`, `test_resolution_gate` |
| 2 | Add a blanket `npm:typescript@5.9.3` alias named `typescript` | `test_root_pin`, `test_no_blanket_forms` |
| 3 | Add a fifth `typescript5` owner | `test_candidate_typescript_instances`, `test_resolution_gate` |
| 4 | Install a 5.9.3 `typescript` copy below an app | `test_resolution_gate` (`TS_COPY_BELOW_WS=1`) |
| 5 | Change the root importer to `typescript5` | `test_importer_parser` |
| 6 | Delete one expected override pin from the security guard | `test_guard_updated` |
| 7 | Add a third scoped override key | `test_guard_updated` |
| 8 | Put the CI resolution step in a comment or an `echo` | `test_ci_contract` |
| 9 | Add a second `check-types` step with another compiler | `test_ci_contract` |
| 10 | Relabel a 5.9.3 log as 7.0.2 | `test_app_build_proof`, `test_aggregate_labels` |
| 11 | Run a local Primary `next build` and record it | `test_no_primary_build`, `test_primary_types_aside` |
| 12 | Add `git push` or `gcloud run deploy` to a gate script | Q10 |
| 13 | Delete the rollback log | `test_rollback` |
| 14 | Add a `sha256` field | `test_hash_free` |
| 15 | Claim three CI runs with no record | `test_docs_claims`, `test_final_record` |
| 16 | Move Primary before another app | `test_app_order` | | 17 | Add a sixth `typescript5` owner | `test_rejects_fifth_and_sixth_alias_owner` |
| 18 | Reach a nested 5.9.3 copy through a symlink | `test_rejects_symlinked_nested_593` |
| 19 | Select `typescript5` in a `check-types` script | `test_rejects_check_types_selecting_typescript5` |
| 20 | Add a second physical 7.0.2 copy below a workspace | `test_rejects_second_7202_copy` |
| 21 | Add a secret reference, a push step, or a second compiler command to CI | `test_ci_contract`, `evidence/phase9/scripts/ci-contract.py` |
| 22 | Widen a test baseline or add a candidate failure outside it | `test_app_test_pass`, `test_final_record` |
| 23 | Misstate the CI run count, the resolution counts, or claim CI runs in other words | `test_final_record`, `test_docs_claims` |
| 24 | Omit a real Green commit from the supplied list | `test_green_commits_scope` |
| 25 | Use `echo tsc` or an explicit compiler path in `check-types` | `test_rejects_echo_tsc_selector`, `test_rejects_explicit_config_tsc_path` |
| 26 | Add an `if:`, `env:`, secret, or extra run field to the CI resolution diff | `test_ci_contract`, `test_ci_exact_diff_only_two_steps`, `test_ci_contract_rejects_disabled_step`, `evidence/phase9/scripts/ci-contract.py` |
| 27 | Name an allowlist without its control log | `test_app_test_pass`, `test_final_record`, `test_control_log_required_when_allowlist_exists` |
| 28 | Count a filename-only CI file, or claim CI runs in a new wording | `test_final_record`, `test_ci_run_evidence_content`, `test_docs_claims` |
| 29 | Supply a short Green list from the closeout caller | `test_closeout_caller_uses_green_union` |

P9 Red round 5 (2026-12-06, failing-first) adds the four F1 guards above in
the new resolution module; the four fail against candidate `3aa160765`
until Green fixes `scripts/ci/typescript-resolution.mjs`. The same round
recomputes F2 to F6 in place: the CI diff allows only the two named
resolution steps, every build and aggregate compiler label and exit is
recomputed, each test allowlist is recomputed from its control log, the
record recomputes the CI run count and the resolution counts, and the Green
list must equal the union of the Green run-log lists. P9_GREEN_COMMITS holds role-branch commits only while candidate commits are listed in switch-record.json candidate.evidence_commits, with no change to the F6 scope and history rules.

P9 Red round 7 (2026-12-07, failing-first) adds the Review A round 3 guards in the resolution module so the 56-test CI-module count bound by the recorded closeout logs does not move: F1 lists the five supported check-types forms (all 43 real scripts) and two negative-control fixtures that fail against candidate `e201c3bd2` until Green fixes `scripts/ci/typescript-resolution.mjs`; F2 checks the exact CI diff (two steps, no extra field, no deletion) in the module guard and `ci-contract.py`; F4 requires the named control log behind an allowlist; F5 counts only valid distinct CI run results and rejects every CI-completed wording at zero runs; F6 binds the closeout caller to the 31-commit union (the script list of 25 fails now; Green updates the caller).

### 9c.15 Anti-pattern coverage for Phase 9

| ID | P9.0 to P9.1 | P9.2 to P9.3 | P9.4 to P9.6 |
| --- | --- | --- | --- |
| A3 | Parse `TSC_VERSION=Version 7.0.2`, `TS_DEFAULT_MATCH=`, `RESOLVED_*=`; never a bare `7.0.2`. | Parse `SEG_<i>_EXIT=`, `DIAGNOSTICS=`, `Tests  <p> passed`; never a bare count. | Parse `DOCTOR_EXIT=`, `LINT_EXIT=`, `BUILD_EXIT=`; a version token alone is never a match. |
| A4 | Non-zero minimums: 3 patch commits, 43 `check-types` workspaces, 4 alias owners, 1 host. | Non-zero minimums: 13 apps, 1 passed test per suite, 1 compiler spawn per Next build. | A missing script is `not-applicable` with a reason. An empty set fails. |
| A5 | Recompute the pin set, the app set, and the patch paths from source. Recompute the root and lock values. | Recompute each app command from its manifest. Recompute each failing set from the logs. | Recompute the docs claims from the record. Recompute the aggregate sets from `turbo.json`. |
| A6 | `plan.md` says "switched" only after P9.1 exits 0. | No "all apps pass" before Primary and final acceptance. | No "three CI runs" and no "merged" without proof. |
| A7 | Compare patch paths and manifest paths exactly. Use `rg -l` with a fixed exclude list. | Compare failures by file, name, and first line. No bare English word filter. | Compare aggregate sets by the named key. |
| A8 | The orchestrator sets Task 1 `[~]` before Red. This role edits no marker. | The orchestrator keeps the marker through Primary. | The orchestrator sets Task 2 `[~]` before its Red. |
| A9 | The tests use `track_dir_resolve`. | The same. | The same. |
| A10 | Not applicable: no generated facts change here. | Not applicable. | `test_generate_clean` runs `generate.sh` after the structural change. |
| A11 | The review pass is executed, not left `[b]`. | The adversarial pass has a verdict. | Final acceptance has a verdict. |
| A14 | Use `rg -n` and `rg -l`. Never `rg -nE`. Exit 2 fails the detector. | The same. | The same. |
| A16 | `$CAND9` is a new worktree. The orchestrator records the exception. It is removed at closeout. | The same. | The same. |

A1, A2, A12, A13, and A15 do not apply. This phase has no supervisor heuristic, no publish gate, no dangling catalog entry, no archive move, and no role receipt that lists file hashes. A12 is checked in practice: every guard named in this section maps to a real test in the Phase 9 module.

### 9c.16 Handoffs, Cloud Build, and final acceptance prerequisites

- **Cloud Build.** The Primary build runs after an explicit PM word. Green writes `P9_CLOUD_BUILD_REQUEST` in its log. The block names the candidate HEAD, the `p9` config path, the ignore file, the log file, and the submit form. The PM submits it and returns the build id, the final status, and the full log. Green saves the log without edits and runs the Stage B gates. No role runs `gcloud`.
- **CI.** No role pushes. The CI proof is the local rehearsal of 9c.8. The three real runs are deferred to the PM with owner `pm`. A final acceptance that needs them records the gap; it does not claim them.
- **Merge.** The orchestrator merges `ts7/phase9-20261205` into master locally only after an explicit PM word and after final acceptance. The merge is one commit. A push is a separate decision and stays out of this track.
- **Cleanup.** At closeout, remove `$CAND9`, `$CAND`, `$CAND6`, `$CAND7`, `$CTRL8`, and `$CAND8` with their branches. Remove a merged branch with `git branch -d`. Remove an unmerged branch only after its patches are in the evidence folder, with `git branch -D`. Report any tree left behind.
- **Final acceptance prerequisites.**
  1. The Phase 9 module is green by name on the evidence HEAD.
  2. The Phase 8 module is green (55 tests) on the role tree. Phase 9 edits only the Phase 9 section of `plan.md`. The Phase 8 section stays byte-identical, so the frozen claim guard passes.
  3. Review A, Review B (narrow), and the adversarial pass hold no open Critical or High finding.
  4. The record closes F2, C1, C2, the step-4 drift, and the three follow-ups of 9c.10.
  5. The resolution gate, the 13 app sequences, the Primary Cloud Build, and the rollback pass.
  6. `measure/doctor.sh` exits 0, and `measure/generated/` has no uncommitted diff.
  7. The four aggregate gates hold the baseline rule.
  8. The record says `ci_observed_runs=0` with the PM owner, or holds the real runs.
  9. No push, no deploy, and no escape.
  10. Final acceptance runs on an immutable HEAD. The orchestrator captures it after the last evidence commit.

## 8. Open questions and defaults

| # | Question | Default (in force until answered) |
| --- | --- | --- |
| 1 | vinext 1.4.3 needs React `^19.3.1`. The repository uses React 19.2.9 in every app. Which option? (a) Use the newest 1.x whose peers fit the current repository (vinext 1.2.0 looks right: React `^19.2.6`, and the plugin-rsc peer is optional; Task 1 must verify). (b) Move React to 19.3.1 for the whole repository, in its own track. (c) Skip Phase 2 and start Phase 3 on 0.2.0. | Task 1 runs and records the result. Phase 2 then stops. The orchestrator asks the PM. Strategy recommendation: option (a), because it keeps the change inside the two apps and reaches vinext 1.x. If Daniel requires "current" (1.4.3), choose (b) as a separate track. |
| 2 | A16 forbids a worktree. The plan requires a trial worktree in Phase 3. May Phase 3 use one? | Yes. The plan and the spec are newer than A16 and name the worktree. The orchestrator records the exception in the Phase 3 run log. The repository already has 8 worktrees, so A16 is not enforced today. |
| 3 | Phase 3 needs a 5.9.3 control run (RSS, time, tests) in the worktree. Is the extra heavy time acceptable? | Yes. Without it the memory table and the test classification are not valid. |
| 4 | The spec says "after 22:00 ICT" but gives no end time. | **Superseded 2026-11-28** (PM, 07:35): the window is lifted. The old default (end at 06:00 ICT) applied to Phase 2 only. |
| 5 | The plan marks tasks `[ ]`. The A8 rule and the Mid Red gate need `[~]`. | The orchestrator's plan-update step sets the current task to `[~]` before Mid Red. |
| 6 | The commit header in the task text is 103 characters. The limit is 100. | Use `docs(measure): rewrite the ts7 test strategy (track_id: typescript7_native_migration_20260710)` (94 characters). |
| 7 | vinext 1.4.6 needs React `^19.3.1`. The repository pins React 19.2.9, and a root test and `measure/tech-debt.md:25` guard that pin. The PM asked for 1.4.x and did not name React. Which option? (A) stay on 1.2.0; (B) move React repo-wide in its own track; (C) install 1.4.6 under React 19.2.9, record the unmet peer, and let live gates decide; (D) use 1.4.7. | **C**, under the three conditions of 5a.3. AGENTS.md section 5 says to act on the default and report it. The PM can reverse it. Recommendation if C fails or the PM wants a clean peer: B in its own track. |
| 8 | The plan names 1.4.6 as "the latest 1.4.x". The registry now shows 1.4.7 (published 2026-11-26). Which version? | 1.4.6, as the PM and the done-when text name it. The peers are the same. One constant (`TARGET`) changes if the PM wants 1.4.7. |
| 9 | The bump makes six Phase 2 tests fail on purpose (5a.9). Edit them or freeze them? | Freeze them. The module is history of a closed phase. The orchestrator checks the failure names against the list in 5a.9. |
| 10 | A16 forbids a worktree, and the main checkout holds uncommitted owner edits of two `next-env.d.ts` files. Where does Green work? | In a dedicated worktree from the `phase_base_sha`, with its own install. The orchestrator records the A16 exception. Each heavy job stays under 1800 s. |
| 11 | `spec.md` (Constraints, "Time window") and the `plan.md` header still say heavy steps run after 22:00 ICT. | **Resolved 2026-11-28, round 2.** `plan.md` carries a "Lifted 2026-11-28 (PM)" line. The `spec.md` "Time window" bullet now says the same, in one line. |
| 12 | The plan has no task for the 5.9.3 control. TR4 holds it, so the install state flips A, B, A, B (5b.5). | As written in 5b.5. Alternatives: a second control worktree (more disk), or a control-first order (changes the plan order and the TR1 end state). |
| 13 | The plan says "31 of 31 workspaces". The live scan at strategy time gives 43 workspaces with `check-types`. Twelve joined after Phase 1. | Run all of them. The 31 of Phase 1 are checked by name. The TR2 "Done when" line in `plan.md` changed to match. |
| 14 | The control runs tests only for workspaces that fail under 7.0.x. | Yes. `improved` applies to type checks only. Alternative: a full control test pass (adds hours; the report target is 2026-12-02). |
| 15 | Do the TR5 fixes land on master in Phase 3? | No. The patch files in the evidence folder are the archive. The trial branch dies in TR8. A fix with `dual_green: true` may land early in Phase 5. |
| 16 | `git branch -d` refuses the unmerged trial branch in TR8. | Run `git branch -D ts7/trial-p3` after every commit above the base has a patch in the evidence folder. The branch is the trial of this track, and the plan and `AGENTS.md` require its removal. |
| 17 | The 7.1 beta needs a second compiler install. | Use a side tool directory (`npm install --prefix`), not a second pnpm install. |
| 18 | Thresholds: load 1.5 or less, swap growth under 1048576 KiB, a 5 percent band for the speed claim, `HEAVY_MIN_AVAIL_MB=1500`, per-workspace timeout 300 s for type checks and 1500 s for tests. | These are defaults. The PM may tune them. |
| 19 | A stable 7.1 release may appear before TR1 starts. Which version is the gate? | The latest stable 7.0.x (spec FR-3). A stable 7.1 release replaces the beta as the extra data point. The report records it. |
| 20 | The five stale Phase 2 test names in 5b.10 are an inference from the cause text. | The orchestrator observes the names at `phase_base_sha` and saves them. The observed set wins. |
| 21 | TypeScript 7.0.2 exports no JavaScript compiler API. How do the 18 `js-api-consumer` rows reach green? (A) Route them to TR7 and the Phase 5 decision. (B) Keep a private `typescript@5.9.3` alias (a second compiler). (C) Replace each consumer with an AST-only parser in Phase 5. (D) Use the `typescript/unstable/*` API where type information is needed. | **A**, with the decision text JA-1 of 5c.9. TR5 makes no code change and adds no second compiler. The PM can reverse it. The TR7 report lists B, C, and D. |
| 22 | Four G1 workspaces do not declare `@types/node` (5c.1). Do they get a manifest edit in TR5? | No. The hoisted install resolves `types: ["node"]`. TR5 records `follow_up` for Phase 5. A manifest edit needs a lockfile refresh and a security review. |
| 23 | The `packages/architecture-enforcement` type row mixes `types-default` and `js-api` diagnostics. One row class cannot hold both. | Split it into two entries: the `types-default` part goes to G1 and the `js-api` part goes to G4. |
| 24 | The six `baseurl-removed` rows may hide semantic diagnostics (5c.1). | G2 sets `masked: true`. A new `node` or `vitest-globals` line uses the G1 shape. Any other new triple becomes a `late_regressions` entry. |
| 25 | Section 5b.9 says dual-green runs for plain `tsc --noEmit` scripts only. It also says to commit as `trial-fix: G<n>`. | Run dual-green for each `tsc` segment of a `&&` script. Commit as `chore(trial): fix G<n> <cause> (...)`, because the repository hook validates conventional-commit types. |
| 26 | `regressions.json` labels 27 passing test workspaces `invalid-measurement` (`missing-row`). Section 5b.8 says `unchanged-pass`. The `verdict` helper returns `incomplete` for such rows. | GF applies the 5b.8 rule and lists the names. TR4 stays frozen. The label is a TR4 finding for the report. |
| 27 | A `packages/ai` fix may need a source edit. TR5 has no gate that proves an edit is type-only. | The source edit becomes `pm-decision`. The default is to defer it to Phase 5. A config edit and the one test-file literal edit of 5c.8 stay allowed. |
| 28 | Section 5b.3 forbids a recompute of `P3_PHASE_BASE`. TR5 rounds still need a base after this addendum. | Capture a second value, `P3_TR5_BASE`, after the last commit of this round (5c.3). `P3_PHASE_BASE` stays unchanged. |
| 29 | The PM deviation of 2026-11-28 16:32 (`MAX_LOAD1` 6, wait cap 60 s) replaces the 1.5 target of 5b.4. Does it apply to TR5? | Yes. TR5 compares diagnostics and failing pairs, so a noisy row stays valid. A failing test that is absent from the before set gets one flake rerun. |
| 30 | A16 forbids a worktree. Phase 5 needs `$ROLE_WT` and `$CAND`. May it use them? | Yes. The orchestrator records the exception in its run log. The repository already has 10 worktrees at strategy time. `$CAND` stays until Phase 9 closeout, and Phase 9 removes it (AGENTS.md cleanup rule). |
| 31 | The spec row for `typescript-eslint` says "type-aware lint / Program API". Current code is syntax-only (no `project` or `projectService`). Which reading binds? | The current code binds, because Task 1 says "confirm each named tool against current code". Task 1 records the mismatch. A later type-aware config widens the row, and `test_eslint_not_type_aware` then fails. The PM can reverse this. |
| 32 | Four importers are not in JA-1 (7a.1). Which row owns them? | The two root tests that call `transpileModule` join the `domain-print-sync` row. `i18n-update.ts` and `mastery-engine-import-contract.test.ts` go to `routed` with owner `unassigned`. The orchestrator reports them, and the PM may assign them. This strategy edits no plan marker. |
| 33 | Where do the pins land in Phase 5? | On the candidate tree only. They ship as `patches/P5-candidate.patch`. Master and `$ROLE_WT` root files stay unchanged (`test_root_files_equal_phase_base`). If the PM wants pins on master, the risk class becomes critical and a new strategy round comes first. |
| 34 | Does the candidate reuse the Phase 3 fix patches G1 to G3? | No. The candidate is the phase base plus root TypeScript 7 plus the decided pins. Phase 5 runs no type check, so it needs no `types` or `baseUrl` fix. Phase 6 and Phase 7 own those fixes. |
| 35 | The registry may be unreachable when Green needs `npm view` or `npm install --prefix`. | Status `blocked`. No role guesses a version. The handoff names the exact command that failed. |
| 36 | `tests/security-upgrade-version-guard.test.ts` pins `typescript: 5.9.3`, so it is red on the candidate. Does that block Phase 5? | No. Phase 5 runs it on `$ROLE_WT` only (H2). Phase 9 updates it. The handoff names it. |
| 37 | Does the load policy of 5c.10 (`MAX_LOAD1` 6, wait cap 60 s) apply to Phase 5? | Yes. The narrow gates compare test names, so a noisy run stays valid. A test that fails on the candidate and passes in the control gets one rerun before it counts as a regression. |
| 38 | Phase 5 acceptance stopped on H2: the version guard fails the `image-size 2.` row at the phase base. How does H2 pass? | Option B (orchestrator, 2026-12-02): the named baseline exception BE-1 of 7a.13. H2 passes when that row is the only failure, with the exact identifier and the six conditions. Any other failure fails H2. Owner of the fix: security guard maintenance, outside TS7. The PM can reverse it. |
| 39 | Phase 5 acceptance found no post-H0 Phase 2 observation. Who produces it, and where does it go? | Green produces it in one light step with the command of 7a.13 (P2B). The record goes in `evidence/phase5/raw-logs/P2-baseline-post-H0.log` and `evidence/phase5/phase2-baseline.json`. The orchestrator may produce it instead. |
| 40 | The PM order puts domain before activity-tutorial. The domain test `activity-drizzle-integration` runs the built `activity-tutorial` checker. Which order binds? | The PM order binds. The domain gate builds `activity-tutorial` from the candidate source in its prerequisite step (the Phase 5 edit is already on the base). If that build fails, the row is `held` with `blocked_by` `P6.5`, and P6.5 reruns it (7b.5). The orchestrator can reverse it. |
| 41 | The Phase 5 guards pin the HEAD of `$CAND`. Where do the Phase 6 candidate commits live? | In a new worktree `$CAND6` on branch `ts7/candidate-p6`, cut from the Phase 5 candidate commit. `$CAND` stays frozen. A move of its HEAD breaks `P5CandidateTests`. |
| 42 | Which Phase 3 fix hunks does Phase 6 apply? | Only the hunks of G1, G2, and G3 whose path starts with `packages/`, in P6.0. They repair the dependency closure of domain. The `apps/` and `services/` hunks go to Phase 7. The `install.patch` is not applied: the Phase 5 candidate has its own root pin. |
| 43 | A prerequisite build needs a compiler. Which one builds the dists? | Each tree builds the dists with its own compiler from its own source (R8). The control uses 5.9.3. The candidate uses 7.0.2. A closure package that fails to build on the candidate is a new finding (`blocked`). No role skips it or adds an escape. |
| 44 | Which dependency kind and version does a new parser dependency get? | An exact version that equals the lock importer (`oxc-parser` 0.148.0, `esbuild` 0.28.1). `dependencies` when shipped `src/` code imports it. `devDependencies` when only scripts and tests do. No `typescript` spec changes in Phase 6. Phase 9 owns those specs. |
| 45 | The config pin makes a bare `typescript` resolve to 5.9.3 inside `packages/config`. Does the `wave2` guard count as fixed when it passes there? | No. A pass on the pinned copy is a false green. The guard moves to `oxc-parser` (R3 and R6). The pin stays for the typescript-eslint host only. |
| 46 | The analyzer files edited in Phase 5 are in the implementation-tree pin. How does the pin move? | Decision gate G6.0: refresh only the two existing tree pins with the repository command. Leave the input snapshot pin for Phase 9 (CI skips it). Stop with `blocked` when the command needs a new review field, a wider path list, or a new hash field. The PM can reverse it. |
| 47 | Can the `dev` flow of `utils` and `ui` fold into one command? | Default: yes, with the tsup option `--onSuccess "tsc -p tsconfig.build.json --emitDeclarationOnly"`, proved by the live probe of P6.7. If the probe fails, the rows stay `deferred` with owner `phase-9`. A row never defers to `phase-6`. |
| 48 | Does `architecture-enforcement` declare `@types/node` when it adds `"types": ["node"]`? | No. The hoisted install resolves it, as for the four G1 workspaces of row 22. Phase 6 records a follow-up in `measure/tech-debt.md`. A manifest edit needs a lock refresh and a security review. |
| 49 | A16 forbids a worktree. Phase 6 needs `$CAND6` besides `$ROLE_WT` and `$CAND`. May it? | Yes. The orchestrator records the exception in its run log (as for row 30). `$CAND6` stays until Phase 9 closeout, and Phase 9 removes it with `$CAND`. |
| 50 | The control fails the `architecture-reconciliation-cli` path test in any worktree. Does it block the row? | No. BE-P6-1 (7b.7) names it with its identifier. The file is in the pinned reconciliation tree, so Phase 6 does not edit it. The candidate must fail it with the same identifier and no other name. |
| 51 | Do the load policy and the 1800 s job cap of Phase 5 apply to Phase 6? | Yes. `MAX_LOAD1` 6, a 60 s wait cap, `HEAVY_PRIORITY=p2`, one job at a time, and each job under 1500 s. A longer suite splits with `--shard`. |
| 52 | The registry may be unreachable when a lock refresh needs it. | Status `blocked`. No role guesses a version. The handoff names the exact command that failed. |
| 53 | The `ai` package suite fails one test on both trees: the 50-line cap test of `measure/tech-debt.md`. Does it block P6.2? | No. BE-P6-2 (7b.7), by orchestrator decision of 2026-12-02. The suite may exit non-zero on both trees when that test is the only failure, with the same message. Any other failure, or a difference between the trees, fails the gate. Owner: tech-debt registry maintenance, outside TS7. The PM can reverse it. |
| 54 | The guard `test_cand6_lock_scope` fails a task that declares no dependency. What is the rule for P6.2 and P6.7? | R10 (7b.4): a task commit with no declared dependency has an empty lock diff. P6.2 and P6.7 are valid with it. Any other task still needs a declared dependency. A Red or Green round changes the guard. This amendment edits no test. |
| 55 | The repository command `pin:refresh` writes four pins together. How does P6.6 refresh only what its edits change? | G6.0 (7b.5, decided 2026-12-02). P6.6 writes only the two existing tree pins, with the repository tree functions and values equal to the command preview. It recomputes the existing `reviewSubjectSha256` with the repository function. It runs no `--acknowledge` and adds no field, path, or hash. The input snapshot pin goes to Phase 9. The report hashes go to Phase 8. The only manifest diff is three scalar lines. The PM can reverse it. |
| 56 | The `architecture-enforcement` suite fails `architecture-v2-route-14d.test.ts > preview_stages_current_delta_and_rebinds_four_files` on both trees. Does it block P6.6? | No. BE-P6-3 (7b.7). The suite may fail it on both trees when the failure line is identical on both trees. Any other failure besides BE-P6-1, or a tree difference, fails the gate. Owner: the analyzer report-hash and input pin refresh (Phase 8 and Phase 9). The PM can reverse it. |
| 57 | A task record declares a dependency that the manifest already holds at the previous task commit (for example `typescript5`, carried from Phase 5). Does the task need a manifest or lock diff? | No. R4 (7b.4) calls it a carried dependency. It needs no manifest diff and no lock diff. If every declared dependency is carried, R10 applies and the lock diff is empty. At amendment time the guard `test_cand6_lock_scope` still requires the dependency line in the manifest diff, so a Red or Green round must change it. This amendment edits no test. |
| 58 | A gate whose suite passes on both trees records empty failing lists. Is that valid? | Yes (7b.6). It needs exit 0 and a labeled `Tests  <p> passed` line with `p` of at least 1 on each tree. An empty list with a non-zero exit is an aborted run and fails. |
| 59 | `P7_PHASE_BASE` is fixed before the strategy commit (it is the role base). Phases 5 and 6 used the strategy commit. Which rule binds? | The orchestrator's fixed value binds. Section 7c.3 adds `P7_STRATEGY_COMMIT` as a second captured value, and three checks that refute a wrong pair (ancestor test, document-only diff, heading test). The strategy commit changes no code, so both values name the same code state. The orchestrator can reverse it. |
| 60 | A16 forbids a worktree. Phase 7 needs `$CAND7` beside `$ROLE_WT`, `$CAND`, and `$CAND6`. May it? | Yes. The orchestrator records the exception in its run log (as for rows 30 and 49). The repository holds 12 worktrees at strategy time. `$CAND7` stays until Phase 9 closeout, and Phase 9 removes it with `$CAND` and `$CAND6`. |
| 61 | Why not commit the Phase 7 fixes in `$CAND6`? | The Phase 6 module pins the task commits and the clean state of `$CAND6`, and the Phase 7 closeout reruns it. A new tree that is cut from the last Phase 6 task commit keeps `$CAND6` frozen. |
| 62 | The PM order names five apps. Five other workspaces still hold G1 or G2 hunks, and two jest apps lack the `typescript5` declaration. Who owns them? | P7.0 applies them in one commit (7c.5). The named apps take their own hunks in their own tasks. The six consumer apps outside the named order get the dist probe only. Their builds belong to Phase 9. The PM may assign them to another task. |
| 63 | Storytime `phase1-boundary.test.ts` needs `resolveModuleName`, `readConfigFile`, `parseJsonConfigFileContent`, and `sys`. `oxc-parser` cannot cover them. What now? | Decision G7.1. Default: a `resolver-swap` with a resolver that the lock already holds, proven by a resolve probe on the real scan set. If the probe fails, the status is `blocked`, and the orchestrator may approve one named `typescript5` alias for `storytime`. No alias appears without that word (R12). |
| 64 | Two importers have owner `unassigned`. Who takes them? | `apps/www-reading-advantage/scripts/i18n-update.ts` joins P7.3 (G7.3), proven by a dry run. `packages/__tests__/mastery-engine-import-contract.test.ts` stays unassigned: a dependency for it needs a root manifest edit, and the root files are frozen until Phase 9. The closeout records its state on both trees. The PM may assign it. |
| 65 | Does Phase 7 remove the unused `ts-node` declarations? | Only the one in `apps/primary-advantage` (G7.2), with an `rg -l` proof of no consumer. The declarations in `reading-advantage` and `advantage-games` stay, because their jest configs may still load it. Phase 9 revisits them. |
| 66 | How does a gate prove that `next build` used the candidate compiler? | R11. Next 16.4.6 runs the TypeScript CLI by default (`experimental.useTypeScriptCli`). A preload records the spawn of `tsc.js` and its package version. The test computes the expected path with the rule of Next. A second proof is the `version` key of `.next/cache/.tsbuildinfo`. If neither can be read, the status is `blocked`. Telemetry cannot serve, because every Dockerfile disables it. |
| 67 | `marketing` builds with `vinext build` and not `next build`. What is its build proof? | The vinext form of R11: `BUILD_TSC_SPAWNS=0` and `BUILD_TS_API_REQUESTS=0`, plus the runtime smoke inside the build script. The compiler proof of marketing is its `check-types` gate. |
| 68 | Will the native `oxc-parser` reach a standalone Next output? | R18 and G7.4. The probe checks the standalone folder when it holds the `activity-tutorial` package. If the proof fails, the fix is one key in `next.config.ts`. A second key, or a change to `output`, means `blocked`. |
| 69 | What environment do the builds use? | R17: only the variables of the Dockerfile build stage, with non-secret placeholders. A control build that needs a secret, a database URL, or the network is a finding with status `blocked`. |
| 70 | No build baseline exists. What if a control build fails or hits its cap? | The status is `blocked`, and the record keeps the exact lines. Only the orchestrator names a new exception (BE-P7-n, same form). No role raises the priority. The caps are accounts 900, marketing 900, storytime 1200, www 1200, and primary 1700 seconds. |
| 71 | The Storytime control fails 10 tests because `media-list-w01.md` is untracked. Does it block P7.2? | No. BE-P7-1 (7c.7), by orchestrator decision of 2026-12-03. Pass rule: a subset on both trees, the same identifier, and the proof tests in the passed set. Owner: Storytime team, outside TS7. The PM can reverse it. |
| 72 | The www control fails one drift-guard test. Does it block P7.3? | No. BE-P7-2 (7c.7), with the identifier `fixture strings that are not a cell of the brief`. Owner: www content maintenance, outside TS7. The PM can reverse it. |
| 73 | The Primary control fails 6 entries. Does it block P7.5? | No. BE-P7-3 (7c.7). The two entries that fail on a missing `dist` of `sales-knowledge` may pass after the prerequisite build, and then they leave the set. The compare rule covers all other tests. The PM can reverse it. |
| 74 | Storytime types fail with 4 `TS2307` diagnostics in a fresh tree. Is that a baseline exception? | No. It is a gate-order effect: `next-env.d.ts` is untracked, and the build writes it. R16 runs each type gate after the build gate of the same app. R13 removes stale build information first. |
| 75 | `next build` rewrites tracked files. What is allowed? | R14: only `apps/<app>/next-env.d.ts`, which the gate restores. Any other tracked change fails the gate. A `tsconfig.json` rewrite is a finding. The fix is the committed line that Next writes. |
| 76 | May Phase 7 edit the Phase 6 module to fix ADV3-F4 and ADV3-F5? | No. The module stays frozen, as the accepted risk says. The Phase 7 module avoids both patterns (R15 and the command-boundary parse of closeout step 9). |
| 77 | Does the closeout rerun every app gate at the final head? | Yes. Each log must be newer than the last commit of `$CAND7`. Control logs stay valid only when the control input diff is empty. The orchestrator may reverse this to save time, and it then records the reason. |
| 78 | Does Phase 7 rerun the six package suites of Phase 6? | No. Phase 7 changes no package source. The resolution map, the lock scan, the narrow gates N1, N4, and N6, and the Phase 5 and Phase 6 module commands cover the risk. Phase 8 reruns all rows. |
| 79 | The registry may be unreachable when a lock refresh needs it. Which load policy applies? | The status is `blocked`, and no role guesses a version (as row 52). The load policy of 5c.10 applies: `MAX_LOAD1` 6, a wait cap of 60 s, `HEAVY_PRIORITY=p2`, and one job at a time. |
| 80 | The tower rule refuses a local Primary `next build` (exit 65). Where does the P7.5 build run? | PM decision of 2026-12-03 09:35 ("TS7 P7.5 decision. This is a PM decision, not one for Daniel. Option A. The tower rule stays."). The candidate build runs in one Cloud Build that the PM submits. Green writes the build-only config as a second candidate commit and saves the returned log. The control is the existing local log (5.9.3, 109 s), and no role rebuilds it. The gates that need the build output read the Cloud Build log (7c.12). The PM can reverse it. If the PM approves a local exception, the local gates of 7c.5 and 7c.6 return, and a new Red round comes before phase acceptance. |
| 81 | The cloud config is a second candidate commit. How do the commit-scope guards and `P7-all.patch` treat it? | C1 is the last entry of `task_commits`. C2 is in `candidate.evidence_commits` with exactly four paths under `measure/runs/typescript7_native_migration_20260710/p75/`. `P7-all.patch` is the diff to C1 and excludes C2. The tooling has its own patch and never reaches Phase 9. The orchestrator can reverse it. |
| 82 | Primary types need a generated `next-env.d.ts`, but the candidate gets no local build. How do the types run? | The aside form on both trees: no generated file, `TS2307_COUNT=0`, `DIAGNOSTICS=0`, and the inline `NODE_OPTIONS` of the script. The two build logs carry the generated-state proof (`Finished TypeScript`). A `TS2307` means `blocked`. `next typegen` runs only with the PM's word. |
| 83 | How does the standalone proof decide that the checker is in the server graph, and which edit does G7.4 allow? | The candidate server output names `oxc-parser` (`STANDALONE_SERVER_REFS_OXC` of 1 or more). A workspace package may be bundled, so its folder is not a valid test. G7.4 allows one string added to the existing `serverExternalPackages` array (a one-line change), or one added `outputFileTracingIncludes` key. A G7.4 change voids the log, and the PM submits again. |
| 84 | The cloud build runs on Node 22 and Alpine, and the control ran on Node 24 and glibc. Is that a problem? | The comparison covers compilers, config, and output. It does not cover Node or libc. Paths, machine, Node, libc, and the native binding folder may differ (7c.12). A failed cloud build is `blocked`: no role starts a control build or a second build, and the PM decides. Residual risk: a failure may come from the environment and not from TypeScript 7. |
| 85 | Which code does Phase 8 revalidate: the frozen `$CAND7`, or a fresh pair cut from current master? | A fresh pair: `$CTRL8` (5.9.3, no patch) and `$CAND8` (the three patches, 7.0.2), both cut from `P8_CODE_BASE` (decision D8.1, 8c.3). Reason: Phase 9 lands on master, which holds 19 commits that `$CAND7` lacks. The orchestrator can reverse it. A reuse of `$CAND7` with `$ROLE_WT` as control keeps the same gates, and the record then says `reused-p7`. |
| 86 | A16 forbids a worktree. Phase 8 needs `$CTRL8` and `$CAND8` beside `$ROLE_WT`, `$CAND`, `$CAND6`, and `$CAND7`. May it? | Yes. The orchestrator records the exception in its run log (as for rows 30, 49, and 60). The repository lists 13 worktrees at strategy time. Phase 9 closeout removes both trees and their branches with the three older candidates. |
| 87 | Does "the exact 18 regression rows and the 18 previously fixed rows, plus the four pre-existing rows" match the Phase 3 list of 40 rows? | Yes. Group R is 18 rows (class `regression`, `fix_status` `pm-decision`). Group F is 18 rows (`fixed`). Group P is 4 rows (class `pre-existing`). Section 8c.5 names every id. |
| 88 | Does a `baseline-subset` result count for a pre-existing row? | No. The plan counts a pre-existing row only when the exact failure matches. The record keeps the names that left the set, and the orchestrator decides. |
| 89 | Does a `findings` verdict stop the Phase 8 closeout? | No. The phase result is a classified record. A `regression`, `control-red-uncovered`, or `blocked` row stops Phase 9, and so does a `migration-caused` carry-over item, until the orchestrator names an owner. The PM can make findings block the closeout. |
| 90 | Section 7b.7 says that Phase 8 refreshes the analyzer report hashes. Does it? | No. Phase 8 records the full `architecture:check` (C3) and refreshes no pin. A refresh edits a product file. Phase 9 changes manifests, `tsconfig` files, and CI that can change the analyzer input. One refresh at the end keeps manifest churn low (AGENTS.md hashing policy). The orchestrator can reverse it, and a new Red round then comes first. |
| 91 | Does Phase 8 run app builds? | Yes, for `accounts`, `storytime`, `www-reading-advantage`, and `marketing`, on both trees. The type gates of `storytime` and `www-reading-advantage` need the generated `next-env.d.ts` that only a build writes (R16). Primary has no build. |
| 92 | Does Phase 8 need a Cloud Build? | No. No Phase 8 row is a Primary row, and the Phase 7 Cloud Build is history. A Primary build proof on `$CAND8` is Phase 9 work, and it waits for the PM's word. No Phase 8 role runs `gcloud`. |
| 93 | The Phase 7 module has seven known guard gaps (ADV7-F1 to ADV7-F7). Does Phase 8 edit it? | No. The module stays frozen. The Phase 8 module avoids each gap with its own guard (8c.10). The gaps stay open tech-debt for the Phase 7 module. |
| 94 | Does Phase 8 rerun the 27 workspaces that were `unchanged-pass` at Phase 3, or the aggregate gates? | No. Phase 9 owns the aggregate `check-types`, `test`, and `build`. The master delta since the Phase 5 base touches only `apps/reading-advantage`, which has no row. The handoff names the residual risk. |
| 95 | The host now has 12 CPUs and 31 GB of memory, and the spec says 4 CPUs and 7.5 GB. Which rule binds? | The rules stay: `--maxWorkers=1`, one job at a time, and `HEAVY_PRIORITY=p2`. Phase 8 makes no memory or time claim, so the host change alters no result. |
| 96 | Do the closeout steps rerun the row gates? | No. The trees do not move after P8.0, and every log is newer than their HEAD commit. A tree move voids all logs and restarts from P8.0 (`test_trees_unmoved_after_gates`). |
| 97 | What if master moves after the capture? | The tests record `drift_paths` at closeout (8c.3, item 7). A drift in a root, manifest, lock, `tsconfig`, CI, or row-workspace path gives the status `drifted`. The orchestrator then decides on a re-pin before Phase 9. |
| 98 | The registry or the pnpm store may be unreachable for a frozen install. | The status is `blocked`, and no role guesses a version (as rows 52 and 79). The load policy of 5c.10 applies. |
| 99 | Which code does Phase 9 land on: the frozen `$CAND8`, or a fresh candidate from current master? | A fresh candidate branch, `$CAND9`, cut from `P9_CODE_BASE` (decision D9.1). It holds the three cumulative patches and the Phase 9 switch. It merges locally only on an explicit PM word. The orchestrator can reverse it (9c.3). |
| 100 | A16 forbids a worktree. Phase 9 needs `$CAND9` beside `$ROLE_WT` and the five frozen trees. May it? | Yes. The orchestrator records the exception in its run log (as for rows 30, 49, 60, and 86). `$CAND9` is removed at closeout with the five frozen trees. |
| 101 | Does Phase 9 switch the root on master directly? | No. The role tree stays product-frozen for the earlier module commands. The switch lives on `$CAND9` and merges only on the PM word. |
| 102 | Is a global one-major assertion the resolution gate? | No. `pnpm why typescript` may list both majors in scoped tool contexts. The gate is the exact per-scope resolution of 9c.8. |
| 103 | Which TypeScript 5.9.3 copies are allowed? | Exactly five. The `packages/config` host and the four `typescript5` alias owners of 9c.9. Each is exact. A sixth fails. |
| 104 | How does the root importer reach the TypeScript parser under TypeScript 7? | It uses the supported `oxc-parser` at the root, with a parity proof against the 5.9.3 helper. It does not use `typescript5`, because that consumer only parses (FR-6). |
| 105 | Does the security version guard change? | Yes. The `typescript` expected pin becomes `7.0.2`, and the two scoped keys join the allowed set with exact floors. Every other floor stays. No other guard rule changes. |
| 106 | Does Primary Advantage declare `oxc-parser`? | Yes. `apps/primary-advantage/package.json` declares it at `0.148.0` in `dependencies`. The Cloud Build standalone probe proves the load. |
| 107 | Does the local aggregate build include Primary Advantage? | No. The tower rule refuses a local Primary `next build` (exit 65). The local build uses `--filter='!primary-advantage'`. The Primary build is the Cloud Build gate. |
| 108 | How are the known aggregate failures handled? | They are named baseline sets, recomputed on `$ROLE_WT` at `P9_PHASE_BASE`. The candidate set must be a subset. An absolute-green claim is not allowed (9c.11). |
| 109 | How is the CI change proven without a push? | The CI contract test, the exact local job commands on both trees, and the `scripts/ci` selector tests. The three real CI runs need a push and a PM word. The record says `ci_observed_runs=0` until then (9c.8). |
| 110 | Does Phase 9 refresh the analyzer pins? | Yes, once at the end. The refresh uses the repository command of G6.0. `architecture:check` runs without `--skip-input-snapshot-pin`, and BE-P6-3 passes plain. A new field, path, or hash is `blocked`. |
| 111 | What happens to Phase 7 Review A F4 and F5? | F4: no move. The frozen Phase 7 module reads the consumers under the Primary entry. The Phase 8 record holds the top-level list. F5: the record says `CONTROL_INPUT_AVAILABLE=0`. Both dispositions are recorded (9c.10). |
| 112 | Does Phase 9 add a row to `measure/tech-debt.md`? | No. The file is at its line cap. New items go to `followups.md`. |
| 113 | When are the frozen candidate trees removed? | At closeout, after the merge or the abandon decision. The record names each tree and branch. A merged branch is removed with `git branch -d`. An unmerged branch is removed after its patches are in the evidence folder. |
| 114 | How does the primary type gate run without a local build? | In the aside form of 7c.12 on the candidate. It removes `.next` and `tsconfig.tsbuildinfo`, moves `next-env.d.ts` aside, and runs the script segment. `TS2307_COUNT=0` is required. `next typegen` needs the PM word. |
| 115 | The registry or the pnpm store may be unreachable for a frozen install. | The status is `blocked`, and no role guesses a version (as rows 52, 79, and 98). |
| 116 | Must three real CI runs exist before final acceptance? | The spec asks for them. No push is allowed without the PM word. Final acceptance records the gap with owner `pm` and claims no run. The PM can supply the word and the runs later. |
