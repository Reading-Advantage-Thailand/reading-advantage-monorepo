#!/usr/bin/env python3
"""Falsification contracts for the TypeScript 7 Native Migration Phase 6, task P6.0.

Task P6.0 cuts the Phase 6 candidate tree and applies the package-scope Phase 3
fixes. This module holds the P6.0 guards of test-strategy.md sections 7b.3 to
7b.6. Later tasks get their own Red rounds and their own classes.

Targeted Red command (test-strategy.md section 7b.6):

    cd /home/daniebo/Desktop/rama-worktrees/ts7-phase5 && PYTHONDONTWRITEBYTECODE=1 P6_PHASE_BASE=<phase_base_sha> P6_CTRL_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-phase5 P6_CAND_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6 P6_P5_CAND_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-candidate P6_PROBE_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe P6_GREEN_COMMITS="" python3 -m unittest -v measure.tests.test_typescript7_native_migration_phase6_packages.P6CommonTests measure.tests.test_typescript7_native_migration_phase6_packages.P6ScopeTests measure.tests.test_typescript7_native_migration_phase6_packages.P6SetupTests

Expected base result: `FAILED (failures=N)` with no `errors=` part. The six
P6CommonTests cases pass. P6ScopeTests fails on the unset P6_GREEN_COMMITS.
The seven P6SetupTests cases fail on the missing candidate tree, the missing
package record, and the missing patch export. No test raises and none skips.

The P6.0 record is `evidence/phase6/package-record.json`:

    {
      "schema_version": "p6-package-record-1",
      "phase_base_sha": "<P6_PHASE_BASE>",
      "candidate": {
        "dir": "/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6",
        "branch": "ts7/candidate-p6",
        "base_commit": "<phase5 candidate.commit>",
        "task_commits": ["<p6.0 commit>"]
      },
      "gates": [
        {"id": "P6.0-install", "command": "...", "exit": 0,
         "log": "measure/tracks/.../evidence/phase6/raw-logs/P6.0-install.log",
         "start_epoch": 1762300000, "tree_dir": "<cand6 dir>"},
        {"id": "P6.0-ctl", ...}
      ]
    }

A gate log is newer than the commit it proves: its START_EPOCH line is at or
after the commit epoch, its TREE_DIR line names the tree, and EXIT is 0. The
install log also holds TSC_VERSION=Version 7.0.2 and FROZEN_EXIT=0.

Task P6.1 (config) adds the class `P6ConfigTests` with the guards of
test-strategy.md section 7b.5 P6.1. The owned row is `config-tests`. Its Red
command appends the P6ConfigTests class to the P6.0 command with P6_GREEN_COMMITS
set to the P6.0 Green commits. The six P6CommonTests cases, P6ScopeTests, and
the seven P6SetupTests cases pass; the ten P6ConfigTests cases fail on the
missing row, the missing patch export, and the missing gate logs.

The P6.1 row of the record carries the recompute inputs: `member_map` (one
parser node type per guard member), `parser_types` (the parser type file on the
candidate tree), `parity` (the parity script plus its logs), `n1` (the control
and candidate failing names of the N1 job), and the control and candidate test
logs with their title lists. The parity script takes exactly two arguments (the
control tree and the candidate tree) and prints one
`PARITY_CASE=<id> CLASS=<class> OLD=<v> NEW=<v>` line per case plus
`PARITY_CASES=<n>` and `PARITY_AGREE=<n>`. Case classes come from the closed set
`positive`, `comment`, `string`, `template`, `tsx`, `syntax-error`.

Task P6.2 (ai) adds the class `P6AiTests` with the guards of test-strategy.md
section 7b.5 P6.2. The owned row is `ai-tests`. Its Red command appends the
P6AiTests class to the P6.1 command with P6_GREEN_COMMITS set to the P6.0 and
P6.1 Green commits. The 26 earlier tests pass; the 8 P6AiTests cases fail on the
missing row, the missing P6-2 patch export, and the missing gate logs.

The P6.2 row carries `types` (control and candidate check-types logs),
`seeded` (control and candidate seeded-error logs), and the control and
candidate test logs with their title lists. A seeded log prints
`AI_TSC_VERSION=Version <v>`, `SEEDED_TSC_EXIT=<n>` with a non-zero exit,
`TREE_DIR=`, and `START_EPOCH=`. The lookup reads `bin.tsc` from
`typescript/package.json`; `typescript/bin/tsc` stays refused.

Task P6.3 (domain) adds the class `P6DomainTests` with the guards of
test-strategy.md section 7b.5 P6.3. The owned rows are `domain-tests` and
`domain-types`. Its Red command appends the P6DomainTests class to the P6.2
command with P6_GREEN_COMMITS extended by Green's P6.2 commits. The 35 earlier
tests pass; the 10 P6DomainTests cases fail on the missing rows, the missing
P6-3 patch export, and the missing gate logs.

The P6.3 declaration follows R4: `esbuild` `0.28.1` in the kind the exports
closure recomputes (`dependencies` only when the closure reaches
`print/sync.ts`). The lock diff of the P6.3 commit follows R10. The `P6.3-tests`
job may exit 1 under BE-P6-2 with the same five conditions. The `P6.3-root-tests`
job inherits the N3 allowance for the version-guard names.

Contract fix round (BE-P6-2 and R10, gap-closing): `test_cand6_lock_scope`
admits a task with an empty declared map only when its lock diff is empty, for
every task that declares no dependency. `test_ai_types_and_tests` and the
`P6.2-tests` part of `test_p62_gates` admit a non-zero suite exit only under
BE-P6-2, read from the raw logs: one identical cap-test failure with the same
identifier count on both trees, byte-identical `measure/tech-debt.md`, labeled
counts with 1 failed and at least 1 passed, and the Task 4 smoke test in the
passed set. `test_be_p62_guards` proves the helper admits the identical failure
and rejects a second failing test, a differing count, a missing Task 4, a
differing tech-debt file, and a non-empty lock diff with no declared dependency.

Contract fix round (root-test name keys and the N3 control set, gap-closing):
`test_domain_root_files` accepts a non-zero control exit when the control
failing-name set equals the Phase 5 N3 control set read from
`evidence/phase5/control-gates.json`, with both name forms normalized to one
canonical `file::describe test` key; the candidate set must equal the control
set plus a subset of `N3_ALLOWED_CANDIDATE_FAILURES`. `test_root_name_keys_guards`
proves mixed name forms match and the set rule rejects an extra candidate
failure, a control failure outside the N3 set, and a dropped name on either side.

Task P6.4 (activity-react) adds the class `P6ActivityReactTests` with the guards
of test-strategy.md section 7b.5 P6.4. The owned rows are `activity-react-tests`
and `activity-react-types`. Its Red command appends the P6ActivityReactTests
class to the P6.3 command with P6_GREEN_COMMITS extended by Green's P6.3 commits.
The 47 earlier tests pass; the 12 P6ActivityReactTests cases fail on the missing
rows, the missing P6-4 patch export, and the missing gate logs.

The P6.4 default class is `parser-swap` with a JSDoc parity corpus (the base R6
classes plus six JSDoc case classes); `alias` needs a refutation log and the
`typescript5` declaration. The `P6.4-prebuild` logs prove per-tree dist rebuilds
through fresh dist mtimes. The `P6.4-lint` candidate findings stay inside the
control set.

Task P6.5 (activity-tutorial) adds the class `P6ActivityTutorialTests` with the
guards of test-strategy.md section 7b.5 P6.5. The owned rows are
`activity-tutorial-tests` and `activity-tutorial-types`. Its Red command appends
the P6ActivityTutorialTests class to the P6.4 command with P6_GREEN_COMMITS
extended by Green's P6.4 commits. The 61 earlier tests pass; the 14
P6ActivityTutorialTests cases fail on the missing rows, the missing P6-5 patch
export, and the missing gate logs.

Contract fix round (declared removals, gap-closing): a task record may declare
`removed: [<dep>]` per package entry. `test_cand6_compilers` compares the owner
map minus the pairs that records up to HEAD declare as removed, still fails on
any other missing or added pair, and fails on a removed pair whose package
still imports it. `test_cand6_lock_scope` passes each task's declared removals,
where an importer-line removal is admitted only if declared and only for that
package. Guard proofs cover an undeclared removal, a declared removal of a
still-imported dep, and a removal in another package.

The P6.5 declaration is R4: `oxc-parser` `0.148.0` in `dependencies` (shipped
`src` imports it; the unused runtime `typescript` entry is dropped), with the
lock importer matching and R10 governing removals. The parity corpus covers the
parameter cases. The `P6.5-prebuild` gate uses the `<package>...` filter and
proves per-tree dist rebuilds. The plain-Node dist probe, the declaration export
equality, the lint subset, the resolution probe, the consumers list, and the
domain integration rerun each have their own guard.

Task P6.6 (architecture-enforcement) adds the class `P6ArchitectureTests` with
the guards of test-strategy.md section 7b.5 P6.6. The owned rows are
`architecture-enforcement-tests` and `architecture-enforcement-types`. Its Red
command appends the P6ArchitectureTests class to the P6.5 command with
P6_GREEN_COMMITS extended by Green's P6.5 commits. The 78 earlier tests pass;
the 11 P6ArchitectureTests cases fail on the missing rows, the missing P6-6
patch export, and the missing gate logs.

Decision gate G6.0 refreshes only the two existing tree pins with the repository
refresh command (preview first, then `--acknowledge`); the input snapshot pin
stays for Phase 9. The pin scope helper admits hash-only refreshes and rejects
a new field, a wider path list, or a `V2_*_PATHS` edit. The mock-follows-analyzer
guard, the narrow `types: ["node"]` guard, the `typescript5` alias declaration,
the BE-P6-1 subset rule, the `tsx` load probe, and the backend consumer rule each
have their own guard.

Contract fix round (declared removals, BE-P6-3, alias resolution, g60 ids;
gap-closing): a carried dependency needs no manifest or lock diff (R4, R10);
`test_cand6_compilers` compares the owner map minus declared removals. An
empty backend failing list passes only with exit 0 and a passing test on both
trees. The full suite admits exactly BE-P6-1 and BE-P6-3 with identical failure
lines, equal failing sets, matching counts, and the cost and pin tests in the
passed set. The alias resolves by installed directory name, not the inner
package name. The P6.6-res gate is checked once with typescript 7.0.2 and the
5.9.3 alias. The pin probe accepts PIN_INPUT_SNAPSHOT_MATCH=0 with the single
input-snapshot error and rejects any other pin error. P6.6-g60-* gate ids are
accepted through their log GATE= line.

Task P6.7 (watch_dts) adds the class `P6WatchDtsTests` with the guards of
test-strategy.md section 7b P6.7. There are no owned rows; the Phase 5 owner
item `watch_dts` lists `packages/utils` and `packages/ui`. The default folds
the two `dev:dts` scripts into one `dev` script with tsup `--onSuccess`
(`tsc -p tsconfig.build.json --emitDeclarationOnly`), proved by a short watch
probe log that shows declaration emit on change; when the fold is not
supported the rows stay `deferred` with owner `phase-9` and a reason (never
`phase-6`). R10 governs the lock: P6.7 declares no dependency, so its lock
diff is empty, and a fold that would need a new dependency is not allowed.
P6.7 exports the cumulative patch `evidence/phase6/patches/P6-all.patch`,
which equals the candidate diff from the Phase 5 base on the approved paths
with no escape. Its Red command is the full module with P6_GREEN_COMMITS
extended by Green's P6.6 commits. The 93 earlier tests pass; the 6
P6WatchDtsTests cases fail on the missing owner item, the missing P6.7 commit,
the missing probe log, and the missing cumulative patch export.

Remediation round (Review A F1, adversarial F1 to F3): the class
`P6PhaseTests` checks the 7b.6 closeout record `evidence/phase6/closeout.json`
and the CLOSEOUT-* logs step by step (fresh types and tests with the BE-P6-1,
BE-P6-2, and BE-P6-3 allowances; the N1 to N7 narrow gates with the N3 control
set and the N4/N6 skip proof; the frozen replay and the no-new-key lock scan;
the 48 to 47 owner map with only the declared removal; H2 under BE-1; the
81-test Phase 5 command; the Phase 6 module command with this class). The
parity rule requires a hit and a clean outcome, so an empty detector fails;
the declared totals must equal the parsed cases name by name; each parity
script must call the actual guard instead of copying its detectors; the
activity-react corpus gains the trailing-block JSDoc fixture
(`const a=1; /* x\\n */ /** doc */ export function f() {}`, undocumented on
both trees). The pin scope also checks the working tree: a dirty v2 manifest
fails.

Remediation round 2 (Review A r2 F1): every closeout gate check parses the raw
labeled EXIT= line of its log and requires it equal to the record; the step 7
check requires the recorded C7 log to show `Ran <n> tests` with `n` equal to
this module's current test count and to hold a line for every P6PhaseTests
test. Only the frozen closeout record and its logs are validated (pre-run
evidence), never the live run, so the gate is not circular.

Remediation round 3 (adversarial r2 F4, F5): the j10 trailing-block regression
row (exact id, class, fixture file, and fixture text) must stay in the live
parity corpus, and every parsed log must hold the j10 case with the observed
undocumented verdict on both trees; removing the row from the corpus, the logs,
and the totals together still fails. The step 7 check parses the closeout
command with comments stripped and requires P6PhaseTests as a real argument of
the unittest invocation; a comment naming it does not count.
"""

from __future__ import annotations

import difflib
import json
import os
import re
import shlex
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from typing import Any

from measure.tests.test_typescript7_native_migration_phase5_tooling import (
    NON_AST_MEMBERS,
    N3_ALLOWED_CANDIDATE_FAILURES,
    escape_added,
    js_api_members,
    track_dir_resolve,
    typescript_resolutions,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
TRACK_ID = "typescript7_native_migration_20260710"
TEST_MODULE_REL = "measure/tests/test_typescript7_native_migration_phase6_packages.py"
PLAN_REL = "measure/archive/typescript7_native_migration_20260710/plan.md"
STRATEGY_REL = "measure/archive/typescript7_native_migration_20260710/test-strategy.md"
EVIDENCE6_REL = "measure/archive/typescript7_native_migration_20260710/evidence/phase6"
P5_RECORD_REL = "measure/archive/typescript7_native_migration_20260710/evidence/phase5/candidate-record.json"
P5_PATCHES_REL = "measure/archive/typescript7_native_migration_20260710/evidence/phase3/trial/patches"
RUNS_REL = "measure/runs/typescript7_native_migration_20260710"
TECH_DEBT_REL = "measure/tech-debt.md"
ROOT_FREEZE_PATHS = (
    "package.json",
    "pnpm-workspace.yaml",
    "pnpm-lock.yaml",
    ".github/workflows/ci.yml",
    "turbo.json",
)
CAND6_BRANCH = "ts7/candidate-p6"
P5_CAND_BRANCH = "ts7/candidate-p5"
CONFIG_GUARD_REL = "packages/config/src/__tests__/wave2-observability-provider-guard.test.ts"
CONFIG_MANIFEST_REL = "packages/config/package.json"
CONFIG_IMPORTER = "packages/config"
CONFIG_ESLINT_REL = "packages/config/eslint"
SCIENCE_APP_REL = "apps/science-advantage"
OXC_VERSION = "0.148.0"
TSESLINT_VERSION = "8.61.0"
PARITY_MIN_CASES = 8
PARITY_REQUIRED_SINGLE = ("comment", "string", "template", "tsx", "syntax-error")
DOMAIN_SYNC_REL = "packages/domain/src/primary-books/print/sync.ts"
DOMAIN_MANIFEST_REL = "packages/domain/package.json"
DOMAIN_IMPORTER = "packages/domain"
DOMAIN_DIR_REL = "packages/domain"
DOMAIN_SRC_PREFIX = "src/primary-books/print/sync.ts"
AR_GUARD_REL = "packages/activity-react/src/__tests__/package-boundaries.test.ts"
AR_MANIFEST_REL = "packages/activity-react/package.json"
AR_IMPORTER = "packages/activity-react"
AR_DIR_REL = "packages/activity-react"
AR_TESTS_DIR_REL = "packages/activity-react/src/__tests__"
AR_TASK4_MARKERS = (
    "keeps recursive production imports framework",
    "documents every exported declaration",
)
AT_CHECKER_REL = "packages/activity-tutorial/src/checker.ts"
AT_MANIFEST_REL = "packages/activity-tutorial/package.json"
AT_IMPORTER = "packages/activity-tutorial"
AT_TESTS_DIR_REL = "packages/activity-tutorial/src/__tests__"
AT_PROTOCOL_MARKER = "protocol.test.ts"
AT_PARAM_CLASSES = (
    "param-plain",
    "param-default",
    "param-rest",
    "param-optional",
    "param-destructured",
    "param-invalid",
)
AI_GUARD_REL = "packages/ai/src/__tests__/phase-0-setup.test.ts"
AI_MANIFEST_REL = "packages/ai/package.json"
AI_TESTS_DIR_REL = "packages/ai/src/__tests__"
AI_TASK4_MARKER = "no tsc errors"
AI_LOOKUP_CLASS = "lookup"
AE_CHECKER_REL = "packages/architecture-enforcement/src/analyzer.ts"
AE_COST_TEST_REL = "packages/architecture-enforcement/src/__tests__/architecture-analyzer-cost.test.ts"
AE_MANIFEST_REL = "packages/architecture-enforcement/package.json"
AE_TSCONFIG_REL = "packages/architecture-enforcement/tsconfig.json"
AE_IMPORTER = "packages/architecture-enforcement"
AE_BACKEND_TEST = "packages/backend/src/jobs/__tests__/durable-job-architecture.red.test.ts"
AE_BE_MARKER = "exercises repository discovery and the production default boundaries"
AE_BE_ASSERTION = "to match /reading-advantage-monorepo$/"
AE_BE1_RAW = "src/__tests__/architecture-reconciliation-cli.test.ts > architecture reconciliation CLI > exercises repository discovery and the production default boundaries"
AE_BE3_RAW = "src/__tests__/architecture-v2-route-14d.test.ts > v2 four-file reconcile route (41e320d9d) > preview_stages_current_delta_and_rebinds_four_files"
AE_BE3_LINE = "Error: Architecture reconciliation preview found analyzer errors"
AE_COST_MARKER = "architecture-analyzer-cost"
AE_PIN_MARKER = "architecture-ci-input-pin"
AE_V2_MANIFEST_REL = "packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json"
BE_FAIL_LINE = (
    "src/__tests__/phase-10-closeout.test.ts > Phase 10 \u2014 Task 1: "
    "tech-debt.md marks F-101 + F-202 Resolved by this track > "
    "tech-debt.md stays at or below the 50-line bounded-memory cap"
)
BE_ID_PATTERN = r"^AssertionError: tech-debt\.md is ([0-9]+) lines; the file's own header caps it at 50"
BE_TASK4_FILE_RE = r"✓\s+src/__tests__/phase-0-setup\.test\.ts"
PARITY_CONFIG_SCRIPT = EVIDENCE6_REL + "/scripts/parity-config.js"
PARITY_AR_SCRIPT = EVIDENCE6_REL + "/scripts/parity-activity-react.js"
PARITY_AR_TRAILING_CLASS = "jsdoc-trailing-block"
PARITY_AR_TRAILING_FIXTURE = "const a=1; /* x\\n */ /** doc */ export function f() {}"
PARITY_AR_J10_VERDICT = "forbidden=0@-;undoc=1@2"
CLOSEOUT_RECORD_NAME = "closeout.json"
CLOSEOUT_LOGS_REL = EVIDENCE6_REL + "/raw-logs"
CLOSEOUT_PACKAGES = ("config", "ai", "domain", "activity-react", "activity-tutorial", "architecture-enforcement")
CLOSEOUT_NARROW_GATES = ("N1", "N2", "N3", "N5", "N7")
WATCH_PACKAGES = ("packages/utils", "packages/ui")
WATCH_PROBE_PREFIX = "P6.7-probe"
WATCH_ALL_PATCH_NAME = "P6-all.patch"
WATCH_ALL_APPROVED_FILE = "pnpm-lock.yaml"
G_PATCH_NAMES = ("G1.patch", "G2.patch", "G3.patch")
RECORD_NAME = "package-record.json"
PATCHES_DIR_NAME = "patches"
FROZEN_ROOTS = (
    "package.json",
    "pnpm-workspace.yaml",
    ".github/workflows/ci.yml",
    "turbo.json",
)
LOCKFILE_NAME = "pnpm-lock.yaml"
FORBIDDEN_KEY_NAMES = ("sha256", "checksum", "digest", "hash", "md5")
NOT_STRATEGY_BASE = "93bfd165a370ddbfc7b8152b572ff057b86aa71f"
RECORD_SCHEMA_PREFIX = "p6-package-record-"


def _phase_base() -> str:
    """Return the Phase 6 base commit from the environment.

    Returns:
        The P6_PHASE_BASE value, stripped of whitespace.
    """
    return os.environ.get("P6_PHASE_BASE", "").strip()


def _ctrl_dir() -> Path:
    """Return the control worktree, or fail when it is unset.

    Returns:
        The P6_CTRL_DIR directory.
    """
    value = os.environ.get("P6_CTRL_DIR", "").strip()
    return Path(value) if value else REPO_ROOT


def _require_dir(test: unittest.TestCase, name: str, what: str) -> Path:
    """Return a directory from the environment, or fail the calling test.

    Args:
        test: The calling test case.
        name: The environment variable name.
        what: The tree description for the message.

    Returns:
        The directory value.
    """
    value = os.environ.get(name, "").strip()
    if not value:
        test.fail(f"{name} is unset; {what} is required")
    directory = Path(value)
    if not directory.is_dir():
        test.fail(f"P6.0 candidate tree is missing: {directory}")
    return directory


def _read_text(path: Path) -> str | None:
    """Read a text file.

    Args:
        path: The file path.

    Returns:
        The text, or None when the file is missing or unreadable.
    """
    try:
        return path.read_text(encoding="utf-8")
    except (FileNotFoundError, NotADirectoryError, UnicodeDecodeError, OSError):
        return None


def _run_git(arguments: list[str]) -> tuple[int, str]:
    """Run a read-only git command in the repository.

    Args:
        arguments: The git arguments.

    Returns:
        The exit code and the combined output.
    """
    try:
        proc = subprocess.run(
            ["git", "-C", str(REPO_ROOT)] + arguments,
            capture_output=True,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError):
        return 1, "git could not run"
    return proc.returncode, proc.stdout + proc.stderr


def _tree_git(directory: Path, arguments: list[str]) -> tuple[int, str]:
    """Run a read-only git command in a tree.

    Args:
        directory: The tree directory.
        arguments: The git arguments.

    Returns:
        The exit code and the combined output.
    """
    try:
        proc = subprocess.run(
            ["git", "-C", str(directory)] + arguments,
            capture_output=True,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError):
        return 1, "git could not run"
    return proc.returncode, proc.stdout + proc.stderr


def _labeled_line_value(text: str, label: str) -> str | None:
    """Read a labeled value from the start of a log line.

    Args:
        text: The log text.
        label: The label with its `=` sign.

    Returns:
        The value, or None when no line starts with the label.
    """
    for line in text.splitlines():
        if line.startswith(label):
            return line[len(label):].strip()
    return None


def _labeled_int(text: str, label: str) -> int | None:
    """Read a labeled integer from the start of a log line.

    Args:
        text: The log text.
        label: The label with its `=` sign.

    Returns:
        The integer, or None when the label or the integer is absent.
    """
    value = _labeled_line_value(text, label)
    if value is None or not re.fullmatch(r"[0-9]+", value):
        return None
    return int(value)


def _patch_hunks(patch_text: str) -> list[tuple[str, tuple[str, ...]]]:
    """Split a unified patch into per-file hunks of added lines.

    Args:
        patch_text: The patch text.

    Returns:
        One (path, added lines) pair per file. Context and removed lines
        are dropped; only `+` lines count, without the `+++` header.
    """
    hunks: list[tuple[str, tuple[str, ...]]] = []
    path: str | None = None
    added: list[str] = []
    for line in patch_text.splitlines():
        match = re.match(r"^diff --git a/(\S+) b/\S+\s*$", line)
        if match:
            if path is not None:
                hunks.append((path, tuple(added)))
            path = match.group(1)
            added = []
            continue
        if path is None:
            continue
        if line.startswith("+") and not line.startswith("+++"):
            added.append(line[1:])
    if path is not None:
        hunks.append((path, tuple(added)))
    return hunks


def _package_only_patch(patch_text: str) -> str:
    """Keep the full diff blocks whose path starts with packages/.

    Args:
        patch_text: The patch text.

    Returns:
        The kept blocks joined with newlines.
    """
    blocks = re.split(r"(?m)^(?=diff --git )", patch_text)
    kept: list[str] = []
    for block in blocks:
        match = re.match(r"^diff --git a/(\S+) b/\S+", block)
        if match and match.group(1).startswith("packages/"):
            kept.append(block)
    return "".join(kept)


def _hunk_problems(
    expected: list[tuple[str, tuple[str, ...]]],
    actual: list[tuple[str, tuple[str, ...]]],
) -> list[str]:
    """Compare two hunk lists as multisets of (path, added lines).

    Args:
        expected: The hunks the G1 to G3 patches name.
        actual: The hunks the candidate commit holds.

    Returns:
        One problem per missing or extra hunk. An empty list means equality.
    """
    problems: list[str] = []
    remaining = list(actual)
    for path, added in expected:
        if (path, added) in remaining:
            remaining.remove((path, added))
        else:
            problems.append(f"missing hunk: {path} ({len(added)} added lines)")
    for path, added in remaining:
        problems.append(f"extra hunk: {path} ({len(added)} added lines)")
    return problems


def _typescript_owners(lock_text: str) -> set[tuple[str, str]]:
    """Read the (importer, version) pairs of TypeScript from a lockfile.

    Args:
        lock_text: The lockfile text.

    Returns:
        One (importer path, version) pair per importer that declares it.
    """
    pairs: set[tuple[str, str]] = set()
    lines = lock_text.splitlines()
    inside = False
    importer = ""
    waiting = False
    for line in lines:
        if re.fullmatch(r"importers:", line):
            inside = True
            continue
        if inside and line and not line.startswith(" "):
            break
        if not inside:
            continue
        match = re.fullmatch(r"  ([^ :][^:]*):", line)
        if match:
            importer = match.group(1)
            waiting = False
            continue
        if re.fullmatch(r"      typescript:", line):
            waiting = True
            continue
        if waiting:
            version = re.fullmatch(r"        version: ([^\s]+)", line)
            if version:
                pairs.add((importer, version.group(1).strip()))
                waiting = False
    return pairs


def _no_forbidden_keys(test: unittest.TestCase, node: Any, where: str) -> None:
    """Fail when a mapping key names a hash field.

    Args:
        test: The calling test case.
        node: The JSON node to scan.
        where: The location for the message.
    """
    if isinstance(node, dict):
        for key, value in node.items():
            if key in FORBIDDEN_KEY_NAMES:
                test.fail(f"Phase 6 record holds a hash key {key!r} at {where}")
            _no_forbidden_keys(test, value, f"{where}.{key}")
    elif isinstance(node, list):
        for index, value in enumerate(node):
            _no_forbidden_keys(test, value, f"{where}[{index}]")


def _track_dir() -> Path:
    """Return the track folder, archive first.

    Returns:
        The resolved track directory.
    """
    return track_dir_resolve(TRACK_ID)


def _p5_record(test: unittest.TestCase) -> dict[str, Any]:
    """Load the Phase 5 candidate record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record.
    """
    path = REPO_ROOT / P5_RECORD_REL
    text = _read_text(path)
    if text is None:
        test.fail(f"Phase 5 candidate record is missing: {path}")
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"Phase 5 candidate record does not parse: {exc}")
    assert isinstance(record, dict)
    return record


def _p5_candidate_commit(test: unittest.TestCase) -> str:
    """Return the frozen Phase 5 candidate commit from its record.

    Args:
        test: The calling test case.

    Returns:
        The 40-hex commit id.
    """
    record = _p5_record(test)
    candidate = record.get("candidate")
    if not isinstance(candidate, dict):
        test.fail("Phase 5 candidate record holds no candidate map")
    assert isinstance(candidate, dict)
    commit = candidate.get("commit")
    if not isinstance(commit, str) or not re.fullmatch(r"[0-9a-f]{40}", commit):
        test.fail("Phase 5 candidate record holds no full commit id")
    assert isinstance(commit, str)
    return commit


def _load_record(test: unittest.TestCase) -> dict[str, Any]:
    """Load the P6.0 package record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record.
    """
    path = _track_dir() / "evidence" / "phase6" / RECORD_NAME
    text = _read_text(path)
    if text is None:
        test.fail(f"P6.0 package record is missing: {path}")
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"P6.0 package record does not parse: {exc}")
    assert isinstance(record, dict)
    return record


def _expected_hunks(test: unittest.TestCase) -> list[tuple[str, tuple[str, ...]]]:
    """Read the package-scope hunks of the G1 to G3 trial patches.

    Args:
        test: The calling test case.

    Returns:
        The (path, added lines) pairs of every packages/ hunk.
    """
    hunks: list[tuple[str, tuple[str, ...]]] = []
    for name in G_PATCH_NAMES:
        path = REPO_ROOT / P5_PATCHES_REL / name
        text = _read_text(path)
        if text is None:
            test.fail(f"Phase 3 trial patch is missing: {path}")
        assert text is not None
        for hunk_path, added in _patch_hunks(text):
            if hunk_path.startswith("packages/"):
                hunks.append((hunk_path, added))
    if not hunks:
        test.fail("no packages/ hunk in the G1 to G3 trial patches")
    return hunks


def _first_commit(test: unittest.TestCase, cand: Path, base: str) -> str:
    """Return the first P6.0 commit of the candidate tree.

    Args:
        test: The calling test case.
        cand: The candidate directory.
        base: The Phase 5 candidate commit the tree descends from.

    Returns:
        The first commit id above the base.
    """
    code, output = _tree_git(cand, ["rev-list", "--reverse", f"{base}..HEAD"])
    if code != 0:
        test.fail(f"the P6.0 commit list could not be read: {output.strip()}")
    commits = [line.strip() for line in output.splitlines() if line.strip()]
    if not commits:
        test.fail("the candidate tree holds no commit above the Phase 5 base")
    return commits[0]


def _green_path_is_allowed(path: str) -> bool:
    """Decide whether a Green commit path stays in the Phase 6 scope.

    Args:
        path: A repository relative path from a Green commit.

    Returns:
        True when a Green commit may touch the path.
    """
    if path == PLAN_REL:
        return True
    if path == TEST_MODULE_REL:
        return True
    if path == TECH_DEBT_REL:
        return True
    if path.startswith(EVIDENCE6_REL + "/"):
        return True
    if path.startswith(RUNS_REL + "/"):
        return True
    return False


def _record_problems(record: dict[str, Any], base: str) -> list[str]:
    """Check the P6.0 record shape without touching the disk.

    Args:
        record: The parsed record.
        base: The expected phase_base_sha value.

    Returns:
        One problem per broken rule. An empty list means the shape holds.
    """
    problems: list[str] = []
    schema = record.get("schema_version")
    if not isinstance(schema, str) or not schema.startswith(RECORD_SCHEMA_PREFIX):
        problems.append("schema_version is not a p6 package record schema")
    if record.get("phase_base_sha") != base:
        problems.append("phase_base_sha differs from P6_PHASE_BASE")
    candidate = record.get("candidate")
    if not isinstance(candidate, dict):
        problems.append("candidate is not a map")
        return problems
    assert isinstance(candidate, dict)
    if candidate.get("branch") != CAND6_BRANCH:
        problems.append("candidate.branch is not ts7/candidate-p6")
    if not isinstance(candidate.get("base_commit"), str) or not re.fullmatch(
        r"[0-9a-f]{40}", str(candidate.get("base_commit"))
    ):
        problems.append("candidate.base_commit is not a full commit id")
    commits = candidate.get("task_commits")
    if not isinstance(commits, list) or not commits:
        problems.append("candidate.task_commits is empty")
    gates = record.get("gates")
    if not isinstance(gates, list) or not gates:
        problems.append("gates is empty")
    else:
        for gate in gates:
            if not isinstance(gate, dict):
                problems.append("a gate entry is not a map")
                continue
            for key in ("id", "command", "exit", "log"):
                if key not in gate:
                    problems.append(f"a gate entry holds no {key}")
    return problems


class P6CommonTests(unittest.TestCase):
    """Guards that hold at the base and stay green."""

    def test_positive_control(self) -> None:
        """A synthetic patch and record pass every pure rule."""
        patch = (
            "diff --git a/packages/domain/x.ts b/packages/domain/x.ts\n"
            "--- a/packages/domain/x.ts\n"
            "+++ b/packages/domain/x.ts\n"
            "@@ -1 +1 @@\n"
            "-const a = 1;\n"
            "+const a = 2;\n"
        )
        hunks = _patch_hunks(patch)
        self.assertEqual(hunks, [("packages/domain/x.ts", ("const a = 2;",))])
        self.assertEqual(_hunk_problems(hunks, list(hunks)), [])
        self.assertEqual(
            _package_only_patch(patch + "diff --git a/apps/y.ts b/apps/y.ts\n"),
            patch,
        )
        record = {
            "schema_version": "p6-package-record-1",
            "phase_base_sha": "0" * 40,
            "candidate": {
                "dir": "/tmp/cand6",
                "branch": CAND6_BRANCH,
                "base_commit": "1" * 40,
                "task_commits": ["2" * 40],
            },
            "gates": [{"id": "P6.0-install", "command": "x", "exit": 0, "log": "l"}],
        }
        self.assertEqual(_record_problems(record, "0" * 40), [])
        members = js_api_members('import ts from "typescript";\nts.createProgram();\n')
        self.assertIn("createProgram", members)
        self.assertEqual(escape_added("+const a = 1;\n"), [])
        self.assertEqual(typescript_resolutions("packages:\n\n  typescript@7.0.2:\n"), {"7.0.2"})
        self.assertIn("createProgram", NON_AST_MEMBERS)

    def test_negative_variants(self) -> None:
        """Each mutated input breaks exactly one pure rule."""
        good = [("packages/domain/x.ts", ("const a = 2;",))]
        extra = good + [("packages/domain/y.ts", ("const b = 1;",))]
        self.assertEqual(len(_hunk_problems(good, extra)), 1)
        self.assertEqual(len(_hunk_problems(extra, good)), 1)
        mutated = [("packages/domain/x.ts", ("const a = 3;",))]
        self.assertEqual(len(_hunk_problems(good, mutated)), 2)
        apps = [("apps/marketing/x.ts", ("const a = 2;",))]
        self.assertEqual(len(_hunk_problems(good, apps)), 2)
        escaped = "+// @ts-ignore\n+const a = 1;\n"
        self.assertEqual(len(escape_added(escaped)), 1)
        record: dict[str, Any] = {
            "schema_version": "p6-package-record-1",
            "phase_base_sha": "0" * 40,
            "candidate": {
                "dir": "/tmp/cand6",
                "branch": "wrong-branch",
                "base_commit": "1" * 40,
                "task_commits": ["2" * 40],
            },
            "gates": [{"id": "P6.0-install", "command": "x", "exit": 0, "log": "l"}],
        }
        self.assertEqual(len(_record_problems(record, "0" * 40)), 1)
        record["candidate"]["branch"] = CAND6_BRANCH
        record["phase_base_sha"] = "9" * 40
        self.assertEqual(len(_record_problems(record, "0" * 40)), 1)
        full = [
            ("p1", "positive", "1", "1"),
            ("p2", "positive", "1", "1"),
            ("p3", "positive", "1", "1"),
            ("c1", "comment", "0", "0"),
            ("s1", "string", "0", "0"),
            ("t1", "template", "0", "0"),
            ("x1", "tsx", "0", "0"),
            ("e1", "syntax-error", "0", "0"),
        ]
        self.assertEqual(_parity_problems(full), [])
        short = [("p1", "positive", "1", "1"), ("c1", "comment", "0", "0")]
        self.assertTrue(_parity_problems(short))
        disagree = [case for case in full]
        disagree[0] = ("p1", "positive", "1", "0")
        problems = _parity_problems(disagree)
        self.assertEqual(len(problems), 1)
        self.assertIn("p1", problems[0])
        sample_log = "Test Files  2 passed (2)\n      Tests  5 passed (5)\n"
        counts = _vitest_counts(sample_log)
        self.assertIsNotNone(counts)
        assert counts is not None
        self.assertEqual(counts["tests_passed"], 5)
        self.assertEqual(counts["tests_failed"], 0)
        self.assertIsNone(_vitest_counts("no counts here\n"))
        sample_lock = (
            "importers:\n\n  packages/config:\n    devDependencies:\n"
            "      oxc-parser:\n        specifier: 0.148.0\n        version: 0.148.0\n"
            "\n  packages/ai:\n    dependencies:\n"
            "      typescript:\n        specifier: 5.9.3\n        version: 5.9.3\n"
        )
        versions = _lock_importer_versions(sample_lock, "packages/config")
        self.assertEqual(versions, {"oxc-parser": "0.148.0"})

    def test_lock_scope_guards(self) -> None:
        """The lock scope helper admits the P6.1 diff and rejects three violations."""
        parent = (
            "lockfileVersion: '9.0'\n"
            "\n"
            "importers:\n"
            "\n"
            "  packages/config:\n"
            "    devDependencies:\n"
            "      globals:\n"
            "        specifier: 16.5.0\n"
            "        version: 16.5.0\n"
            "\n"
            "packages:\n"
            "\n"
            "  typescript@5.9.3:\n"
            "    resolution: {integrity: sha512-x}\n"
            "\n"
            "snapshots:\n"
            "\n"
            "  '@oxc-project/types@0.148.0':\n"
            "    optional: true\n"
        )
        child = parent.replace(
            "      globals:\n        specifier: 16.5.0\n        version: 16.5.0\n",
            "      globals:\n        specifier: 16.5.0\n        version: 16.5.0\n"
            "      oxc-parser:\n        specifier: 0.148.0\n        version: 0.148.0\n",
        ).replace(
            "  '@oxc-project/types@0.148.0':\n    optional: true\n",
            "  '@oxc-project/types@0.148.0': {}\n",
        )
        allowed = {("oxc-parser", "0.148.0")}
        self.assertEqual(_lock_scope_problems(parent, child, allowed, set()), [])
        rogue = child.replace(
            "      oxc-parser:\n        specifier: 0.148.0\n        version: 0.148.0\n",
            "      oxc-parser:\n        specifier: 0.148.0\n        version: 0.148.0\n"
            "      esbuild:\n        specifier: 0.28.1\n        version: 0.28.1\n",
        )
        problems = _lock_scope_problems(parent, rogue, allowed, set())
        self.assertEqual(len(problems), 1)
        self.assertIn("esbuild", problems[0])
        keyed = child + "  evil@9.9.9: {}\n"
        problems = _lock_scope_problems(parent, keyed, allowed, set())
        self.assertEqual(len(problems), 1)
        self.assertIn("evil@9.9.9", problems[0])
        named = _lock_scope_problems(parent, keyed, allowed, {"evil@9.9.9"})
        self.assertEqual(named, [])
        self.assertEqual(
            _frozen_root_problems({"a": "1"}, {"a": "1"}), []
        )
        changed = _frozen_root_problems({"package.json": "1"}, {"package.json": "2"})
        self.assertEqual(len(changed), 1)
        self.assertIn("package.json", changed[0])

    def test_be_p62_guards(self) -> None:
        """The BE-P6-2 helper admits the identical cap failure and rejects four violations."""
        def facts(
            fails: list[str],
            identifier: int | None,
            failed: int | None,
            passed: int | None,
        ) -> dict[str, Any]:
            return {
                "fails": fails,
                "id_n": identifier,
                "counts": {"tests_failed": failed, "tests_passed": passed}
                if failed is not None and passed is not None
                else None,
                "phase0_passed": True,
            }

        good = facts([BE_FAIL_LINE], 56, 1, 263)
        self.assertEqual(_be_p62_exception_problems(good, dict(good), True, True), [])
        two = facts([BE_FAIL_LINE, "src/other.test.ts > another"], 56, 2, 262)
        problems = _be_p62_exception_problems(two, dict(good), True, True)
        self.assertTrue(problems)
        self.assertTrue(any("control" in p for p in problems))
        other_n = facts([BE_FAIL_LINE], 57, 1, 263)
        problems = _be_p62_exception_problems(good, other_n, True, True)
        self.assertEqual(len(problems), 1)
        self.assertIn("differ", problems[0])
        self.assertTrue(_be_p62_exception_problems(good, dict(good), True, False))
        self.assertTrue(_be_p62_exception_problems(good, dict(good), False, True))
        self.assertEqual(
            _lock_scope_problems("importers:\n", "importers:\n", set(), set()), []
        )
        changed_lock = _lock_scope_problems(
            "importers:\n", "importers:\n  packages/ai:\n", set(), set()
        )
        self.assertTrue(changed_lock)

    def test_domain_declared_guards(self) -> None:
        """The kind helper follows the closure and the lock helper rejects ranges."""
        reached = {
            "src/a.ts": ["src/primary-books/print/sync.ts"],
            "src/primary-books/print/sync.ts": [],
        }
        self.assertEqual(_esbuild_kind_for(["src/a.ts"], reached), "dependencies")
        self.assertEqual(_esbuild_kind_for(["src/a.ts"], {"src/a.ts": []}), "devDependencies")
        parent = "importers:\n\n  packages/domain:\n    dependencies:\n"
        child = parent + "      esbuild:\n        specifier: ^0.28.1\n        version: 0.28.1\n"
        problems = _lock_scope_problems(parent, child, {("esbuild", "0.28.1")}, set())
        self.assertEqual(len(problems), 1)
        self.assertIn("inexact", problems[0])
        targets, import_map = _domain_src_closure(_ctrl_dir() / DOMAIN_IMPORTER)
        self.assertTrue(targets)
        self.assertTrue(import_map)
        self.assertEqual(_esbuild_kind_for(targets, import_map), "devDependencies")

    def test_root_name_keys_guards(self) -> None:
        """Name keys match across forms and the N3 set rule rejects three violations."""
        raw = "tests/a.test.ts > D1 > T1"
        key = "tests/a.test.ts::D1 T1"
        self.assertEqual(_canon_test_name(raw), key)
        self.assertEqual(_canon_test_name(key), key)
        self.assertEqual(_canon_test_name("tests/a.test.ts::D1  T1"), key)
        n3 = {key, "tests/a.test.ts::D2 T2"}
        allowed = {"tests/a.test.ts::D3 T3"}
        self.assertEqual(_root_name_problems(n3, n3 | {"tests/a.test.ts::D3 T3"}, n3, allowed), [])
        extra = _root_name_problems(n3, n3 | {"tests/a.test.ts::D4 T4"}, n3, allowed)
        self.assertEqual(len(extra), 1)
        self.assertIn("not allowed", extra[0])
        foreign = _root_name_problems(n3 | {"tests/a.test.ts::D9 T9"}, n3 | {"tests/a.test.ts::D9 T9"}, n3, allowed)
        self.assertEqual(len(foreign), 1)
        self.assertIn("not in the Phase 5 N3 set", foreign[0])
        missing = _root_name_problems({"tests/a.test.ts::D1 T1"}, {"tests/a.test.ts::D1 T1"}, n3, allowed)
        self.assertTrue(any("missing from the control" in p for p in missing))
        dropped = _root_name_problems(n3, {"tests/a.test.ts::D1 T1"}, n3, allowed)
        self.assertTrue(any("missing from the candidate" in p for p in dropped))

    def test_ar_parity_guards(self) -> None:
        """The JSDoc parity helper admits full coverage and rejects three violations."""
        full = [
            ("p1", "positive", "1", "1"),
            ("p2", "positive", "1", "1"),
            ("p3", "positive", "1", "1"),
            ("c1", "comment", "0", "0"),
            ("s1", "string", "0", "0"),
            ("t1", "template", "0", "0"),
            ("x1", "tsx", "0", "0"),
            ("e1", "syntax-error", "0", "0"),
            ("j1", "jsdoc-documented", "1", "1"),
            ("j2", "jsdoc-undocumented", "0", "0"),
            ("j3", "jsdoc-plain-block", "0", "0"),
            ("j4", "jsdoc-line", "0", "0"),
            ("j5", "jsdoc-separated", "1", "1"),
            ("j6", "jsdoc-default", "1", "1"),
            ("j7", "jsdoc-trailing-block", "imports=-;undoc=1@2", "imports=-;undoc=1@2"),
        ]
        self.assertEqual(_ar_parity_problems(full), [])
        short = [case for case in full if case[1] != "jsdoc-default"]
        problems = _ar_parity_problems(short)
        self.assertEqual(len(problems), 1)
        self.assertIn("jsdoc-default", problems[0])
        disagree = [case for case in full]
        disagree[8] = ("j1", "jsdoc-documented", "1", "0")
        problems = _ar_parity_problems(disagree)
        self.assertEqual(len(problems), 1)
        self.assertIn("j1", problems[0])

    def test_parity_outcome_guards(self) -> None:
        """The parity rule needs a hit and a clean case; an empty detector fails."""
        hit = ("h1", "positive", "imports=-;undoc=1@2", "imports=-;undoc=1@2")
        clean = ("c1", "comment", "imports=-;undoc=0@-", "imports=-;undoc=0@-")
        self.assertTrue(_verdict_hit("console=1@1|sentry=0@-"))
        self.assertTrue(_verdict_hit("passed=1"))
        self.assertTrue(_verdict_hit("1"))
        self.assertFalse(_verdict_hit("console=0@-|sentry=0@-"))
        self.assertFalse(_verdict_hit("passed=0"))
        self.assertFalse(_verdict_hit("0"))
        self.assertFalse(_verdict_hit("syntax-error"))
        self.assertTrue(_verdict_clean("console=0@-|sentry=0@-"))
        self.assertTrue(_verdict_clean("imports=-;undoc=0@-"))
        self.assertTrue(_verdict_clean("passed=0"))
        self.assertFalse(_verdict_clean("console=1@1|sentry=0@-"))
        self.assertFalse(_verdict_clean("syntax-error"))
        zeros = [("p%d" % i, "positive", "0", "0") for i in range(8)]
        problems = _parity_problems(zeros)
        self.assertTrue(any("no positive outcome" in p for p in problems))
        hits = [("p%d" % i, "positive", "1", "1") for i in range(8)]
        problems = _parity_problems(hits)
        self.assertTrue(any("no negative outcome" in p for p in problems))
        mixed = [
            ("p1", "positive", "1", "1"),
            ("p2", "positive", "1", "1"),
            ("p3", "positive", "1", "1"),
            ("c1", "comment", "0", "0"),
            ("s1", "string", "0", "0"),
            ("t1", "template", "0", "0"),
            ("x1", "tsx", "0", "0"),
            ("e1", "syntax-error", "syntax-error", "syntax-error"),
        ]
        self.assertEqual(_parity_problems(mixed), [])

    def test_parity_count_guards(self) -> None:
        """The declared totals must equal the parsed cases, name by name."""
        cases = [("p%d" % i, "positive", "1", "1") for i in range(7)]
        cases.append(("c1", "comment", "0", "0"))
        self.assertEqual(_parity_count_problems(cases, 8, 8), [])
        problems = _parity_count_problems(cases[:7], 8, 8)
        self.assertTrue(any("holds 7 cases but declares total 8" in p for p in problems))
        problems = _parity_count_problems(cases, 8, 7)
        self.assertTrue(any("agrees on 7 cases" in p for p in problems))
        duped = list(cases)
        duped[7] = ("p0", "comment", "0", "0")
        problems = _parity_count_problems(duped, 8, 8)
        self.assertTrue(any("repeats a case name" in p for p in problems))
        self.assertTrue(_parity_count_problems(cases, None, 8))

    def test_parity_script_guards(self) -> None:
        """A parity script must call the actual guard, not copy its detectors."""
        guard = "packages/config/src/__tests__/wave2-observability-provider-guard.test.ts"
        real = (
            'const guard = require("%s");\n'
            "function run(ts, text) { return guard.detect(text); }\n" % guard
        )
        self.assertEqual(_parity_script_problems(real, guard), [])
        copied = real + "\nfunction makeOld(ts) { return 0; }\n"
        problems = _parity_script_problems(copied, guard)
        self.assertTrue(any("duplicates the detectors" in p for p in problems))
        copied_new = real + "\nfunction makeNew(x) { return 0; }\n"
        problems = _parity_script_problems(copied_new, guard)
        self.assertTrue(any("duplicates the detectors" in p for p in problems))
        lonely = "function run(ts, text) { return 0; }\n"
        problems = _parity_script_problems(lonely, guard)
        self.assertTrue(any("never loads the actual guard" in p for p in problems))

    def test_pin_drift_guards(self) -> None:
        """A dirty pin manifest fails even when the commit is clean."""
        committed = '{\n  "analyzerImplementationTreeSha256": "aa",\n}\n'
        self.assertEqual(_manifest_drift_problems("", committed, committed), [])
        problems = _manifest_drift_problems(" M some/file\n", committed, committed)
        self.assertTrue(any("uncommitted changes" in p for p in problems))
        dirty = committed.replace('"aa"', '"aa",\n  "advProbeField": "x"')
        problems = _manifest_drift_problems("", dirty, committed)
        self.assertTrue(any("differs from its commit" in p for p in problems))
        problems = _manifest_drift_problems("", None, committed)
        self.assertTrue(any("unreadable" in p for p in problems))

    def test_closeout_not_run_guards(self) -> None:
        """Only the N4/N6 skips may stay not run."""
        self.assertEqual(_closeout_not_run_problems([]), [])
        self.assertEqual(
            _closeout_not_run_problems(["skipped N4: importer diff empty"]),
            [],
        )
        problems = _closeout_not_run_problems(["skipped N4", "C3 install never ran"])
        self.assertEqual(len(problems), 1)
        self.assertIn("C3 install", problems[0])
        self.assertTrue(_closeout_not_run_problems("N4"))

    def test_lock_removal_guards(self) -> None:
        """A declared manifest drop admits the lock removal and nothing else."""
        parent = (
            "importers:\n\n  packages/activity-tutorial:\n    dependencies:\n"
            "      typescript:\n        specifier: 5.9.3\n        version: 5.9.3\n"
            "      zod:\n        specifier: 'catalog:'\n        version: 1.0.0\n"
        )
        child = (
            "importers:\n\n  packages/activity-tutorial:\n    dependencies:\n"
            "      zod:\n        specifier: 'catalog:'\n        version: 1.0.0\n"
            "      oxc-parser:\n        specifier: 0.148.0\n        version: 0.148.0\n"
        )
        allowed = {("oxc-parser", "0.148.0")}
        owned = {("packages/activity-tutorial", "typescript")}
        self.assertEqual(
            _lock_scope_problems(
                parent, child, allowed, set(), owned, "packages/activity-tutorial"
            ),
            [],
        )
        problems = _lock_scope_problems(parent, child, allowed, set(), set(), "packages/activity-tutorial")
        self.assertTrue(problems)
        self.assertTrue(any("typescript" in p for p in problems))

    def test_declared_removal_guards(self) -> None:
        """Declared removals pass only in their own package with proof."""
        parent = (
            "importers:\n\n  packages/a:\n    dependencies:\n"
            "      typescript:\n        specifier: 5.9.3\n        version: 5.9.3\n"
            "\n  packages/b:\n    dependencies:\n"
            "      typescript:\n        specifier: 5.9.3\n        version: 5.9.3\n"
        )
        child = parent.replace(
            "  packages/b:\n    dependencies:\n      typescript:\n        specifier: 5.9.3\n        version: 5.9.3\n",
            "  packages/b:\n    dependencies:\n",
        )
        own = {("packages/a", "typescript")}
        problems = _lock_scope_problems(parent, child, set(), set(), own, "packages/a")
        self.assertEqual(len(problems), 1)
        self.assertTrue(any("outside its declared package" in p for p in problems))
        other = {("packages/b", "typescript")}
        self.assertEqual(
            _lock_scope_problems(parent, child, set(), set(), other, "packages/b"), []
        )
        root = Path(tempfile.mkdtemp(prefix="p6-removal-"))
        try:
            bad = root / "packages" / "bad"
            (bad / "src").mkdir(parents=True)
            (bad / "package.json").write_text(
                '{"dependencies": {"typescript": "5.9.3"}}', encoding="utf-8"
            )
            (bad / "src" / "x.ts").write_text(
                'import ts from "typescript";\n', encoding="utf-8"
            )
            problems = _removal_proof_problems(bad, {"typescript"})
            self.assertTrue(problems)
            self.assertTrue(any("still declared" in p for p in problems))
            stale = root / "packages" / "stale"
            (stale / "src").mkdir(parents=True)
            (stale / "package.json").write_text('{"dependencies": {}}', encoding="utf-8")
            (stale / "src" / "x.ts").write_text(
                'import ts from "typescript";\n', encoding="utf-8"
            )
            problems = _removal_proof_problems(stale, {"typescript"})
            self.assertEqual(len(problems), 1)
            self.assertIn("still imported", problems[0])
            clean = root / "packages" / "clean"
            (clean / "src").mkdir(parents=True)
            (clean / "package.json").write_text('{"dependencies": {}}', encoding="utf-8")
            (clean / "src" / "x.ts").write_text("const a = 1;\n", encoding="utf-8")
            self.assertEqual(_removal_proof_problems(clean, {"typescript"}), [])
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_pin_scope_guards(self) -> None:
        """The pin scope helper admits hash-only refreshes and rejects three violations."""
        parent = (
            "{\n"
            '  "version": 2,\n'
            '  "implementationTreeHash": "aabbcc",\n'
            '  "paths": [\n'
            '    "src/a.ts",\n'
            "  ]\n"
            "}\n"
        )
        same = _pin_scope_problems(parent, parent)
        self.assertEqual(same, [])
        refreshed = parent.replace('"aabbcc"', '"ddeeff"')
        self.assertEqual(_pin_scope_problems(parent, refreshed), [])
        added_key = parent.replace(
            '  "implementationTreeHash": "aabbcc",',
            '  "implementationTreeHash": "aabbcc",\n  "newReviewField": "x",',
        )
        problems = _pin_scope_problems(parent, added_key)
        self.assertEqual(len(problems), 1)
        self.assertIn("newReviewField", problems[0])
        widened = parent.replace(
            '    "src/a.ts",', '    "src/a.ts",\n    "src/extra.ts",'
        )
        problems = _pin_scope_problems(parent, widened)
        self.assertTrue(problems)
        self.assertTrue(any("non-field" in p for p in problems))
        v2_edit = parent + 'V2_ANALYZER_IMPLEMENTATION_PATHS = ["x"];\n'
        problems = _pin_scope_problems(parent, v2_edit)
        self.assertEqual(len(problems), 1)
        self.assertIn("V2", problems[0])

    def test_at_parity_guards(self) -> None:
        """The checker parity helper admits full coverage and rejects three violations."""
        full = [
            ("p1", "positive", "1", "1"),
            ("p2", "positive", "1", "1"),
            ("p3", "positive", "1", "1"),
            ("c1", "comment", "0", "0"),
            ("s1", "string", "0", "0"),
            ("t1", "template", "0", "0"),
            ("x1", "tsx", "0", "0"),
            ("e1", "syntax-error", "0", "0"),
            ("q1", "param-plain", "1", "1"),
            ("q2", "param-default", "1", "1"),
            ("q3", "param-rest", "0", "0"),
            ("q4", "param-optional", "1", "1"),
            ("q5", "param-destructured", "0", "0"),
            ("q6", "param-invalid", "0", "0"),
        ]
        self.assertEqual(_at_parity_problems(full), [])
        short = [case for case in full if case[1] != "param-rest"]
        problems = _at_parity_problems(short)
        self.assertEqual(len(problems), 1)
        self.assertIn("param-rest", problems[0])
        disagree = [case for case in full]
        disagree[8] = ("q1", "param-plain", "1", "0")
        problems = _at_parity_problems(disagree)
        self.assertEqual(len(problems), 1)
        self.assertIn("q1", problems[0])

    def test_carried_dependency_guards(self) -> None:
        """A carried dependency needs no manifest or lock diff; a new one does."""
        parent = {"typescript5": "npm:typescript@5.9.3", "zod": "catalog:"}
        carried_only = {("typescript5", "npm:typescript@5.9.3")}
        self.assertEqual(_carried_deps(parent, carried_only), carried_only)
        mixed = carried_only | {("oxc-parser", "0.148.0")}
        self.assertEqual(_carried_deps(parent, mixed), carried_only)
        self.assertEqual(_carried_deps({}, carried_only), set())
        mismatch = {("typescript5", "npm:typescript@5.9.4")}
        self.assertEqual(_carried_deps(parent, mismatch), set())

    def test_be_p63_guards(self) -> None:
        """The BE-P6-3 helper admits the identical pair and rejects four violations."""
        def facts(fails, lines, failed, passed, cost=True, pin=True):
            names = [f for f, _ in fails]
            return {
                "fails": names,
                "id_lines": lines,
                "counts": {"tests_failed": failed, "tests_passed": passed},
                "passed_cost": cost,
                "passed_pin": pin,
            }

        be1 = _canon_test_name(AE_BE1_RAW)
        be3 = _canon_test_name(AE_BE3_RAW)
        line = [AE_BE3_LINE]
        good = facts([(be1, None), (be3, None)], line, 2, 413)
        other = dict(good)
        self.assertEqual(_be_p63_exception_problems(good, other), [])
        third = facts(
            [(be1, None), (be3, None), ("other.test.ts :: extra failure", None)],
            line,
            3,
            413,
        )
        problems = _be_p63_exception_problems(dict(good), third)
        self.assertTrue(any("not a baseline exception" in p for p in problems))
        self.assertTrue(any("differ between the trees" in p for p in problems))
        different = facts([(be1, None), (be3, None)], ["Error: something else failed"], 2, 413)
        problems = _be_p63_exception_problems(dict(good), different)
        self.assertTrue(any("failure line" in p for p in problems))
        no_cost = facts([(be1, None), (be3, None)], line, 2, 413, cost=False)
        problems = _be_p63_exception_problems(no_cost, dict(no_cost))
        self.assertTrue(any("cost test" in p for p in problems))
        no_pin = facts([(be1, None), (be3, None)], line, 2, 413, pin=False)
        problems = _be_p63_exception_problems(dict(no_pin), no_pin)
        self.assertTrue(any("pin tests" in p for p in problems))
        empty_abort = facts([], [], 0, 413)
        problems = _be_p63_exception_problems(empty_abort, dict(empty_abort))
        self.assertTrue(any("missing from the candidate passed set" in p or "failure line" in p for p in problems))

    def test_alias_dirname_guards(self) -> None:
        """The alias resolver follows the directory name, not the package name."""
        root = Path(tempfile.mkdtemp(prefix="p6-alias-"))
        try:
            alias_dir = root / "node_modules" / "typescript5"
            (alias_dir).mkdir(parents=True)
            (alias_dir / "package.json").write_text(
                '{"name": "typescript", "version": "5.9.3"}', encoding="utf-8"
            )
            self.assertEqual(_resolve_aliased_version(root, "typescript5"), "5.9.3")
            wrong = root / "node_modules" / "typescript"
            wrong.mkdir(parents=True)
            (wrong / "package.json").write_text(
                '{"name": "typescript", "version": "5.9.3"}', encoding="utf-8"
            )
            missing = root / "node_modules" / "nope"
            missing.mkdir(parents=True)
            (missing / "package.json").write_text('{"name": "nope", "version": "1.0.0"}', encoding="utf-8")
            self.assertIsNone(_resolve_aliased_version(root / "nowhere", "typescript5"))
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_g60_log_gate_id_guards(self) -> None:
        """The log gate id helper accepts Phase 6 gates and rejects strangers."""
        self.assertEqual(_log_gate_id("GATE=P6.6-pin\nTREE_DIR=x\n"), "P6.6-pin")
        self.assertEqual(_log_gate_id("GATE=P6.6-g60-refresh\n"), "P6.6-g60-refresh")
        self.assertIsNone(_log_gate_id("TREE_DIR=x\nSTART_EPOCH=1\n"))
        self.assertIsNone(_log_gate_id(""))
        self.assertTrue(_gate_log_matches_id("P6.6-g60-refresh", "GATE=P6.6-pin-refresh"))
        self.assertTrue(_gate_log_matches_id("P6.6-pin", "GATE=P6.6-pin"))
        self.assertFalse(_gate_log_matches_id("P6.6-res", "GATE=P6.6-pin"))
        self.assertFalse(_gate_log_matches_id("P6.6-pin", "GATE="))

    def test_watch_contract_guards(self) -> None:
        """The watch classifier admits the fold and the phase-9 hold, nothing else."""
        dev = (
            "tsup src/index.ts --format esm --watch "
            '--onSuccess "tsc -p tsconfig.build.json --emitDeclarationOnly"'
        )
        folded = {"package": "packages/utils", "status": "folded"}
        self.assertEqual(_watch_entry_problems(folded, dev, False), [])
        problems = _watch_entry_problems(dict(folded), dev, True)
        self.assertTrue(any("dev:dts" in p for p in problems))
        problems = _watch_entry_problems(dict(folded), "tsup --watch", False)
        self.assertTrue(any("--onSuccess" in p for p in problems))
        problems = _watch_entry_problems(dict(folded), "tsup --onSuccess x", False)
        self.assertTrue(any("--watch" in p for p in problems))
        held = {
            "package": "packages/ui",
            "status": "deferred",
            "owner_phase": "phase-9",
            "reason": "the probe shows no declaration emit on change",
        }
        self.assertEqual(_watch_entry_problems(dict(held), "tsup --watch", True), [])
        bad_owner = dict(held)
        bad_owner["owner_phase"] = "phase-6"
        problems = _watch_entry_problems(bad_owner, "tsup --watch", True)
        self.assertTrue(any("phase-6" in p for p in problems))
        no_reason = dict(held)
        no_reason["reason"] = ""
        problems = _watch_entry_problems(no_reason, "tsup --watch", True)
        self.assertTrue(any("reason" in p for p in problems))
        bogus = {"package": "packages/utils", "status": "later"}
        self.assertTrue(_watch_entry_problems(bogus, dev, False))
        good_probe = "WATCH_FOLD_OK=1\nWATCH_DECL_utils=1\nWATCH_DECL_ui=1\n"
        self.assertEqual(_watch_probe_problems(good_probe), [])
        short_probe = "WATCH_FOLD_OK=1\nWATCH_DECL_utils=1\n"
        problems = _watch_probe_problems(short_probe)
        self.assertTrue(any("ui" in p for p in problems))
        self.assertEqual(_watch_probe_problems("WATCH_FOLD_OK=0\n"), [])
        self.assertTrue(_watch_probe_problems("START_EPOCH=1\n"))
        self.assertTrue(_watch_probe_problems("WATCH_FOLD_OK=2\n"))

    def test_phase_base_capture(self) -> None:
        """P6_PHASE_BASE is the strategy commit, not a recomputed HEAD."""
        base = _phase_base()
        if not base:
            self.fail("P6_PHASE_BASE is unset or empty")
        code, output = _run_git(["cat-file", "-t", base])
        self.assertEqual(code, 0, output)
        self.assertEqual(output.strip(), "commit")
        self.assertNotEqual(base, NOT_STRATEGY_BASE)
        code, _ = _run_git(["merge-base", "--is-ancestor", NOT_STRATEGY_BASE, base])
        self.assertEqual(code, 0, "the phase base must descend from the prior strategy")
        code, output = _run_git(["show", f"{base}:{STRATEGY_REL}"])
        self.assertEqual(code, 0, output)
        self.assertIn("## 7b. Phase 6", output)

    def test_p5_candidate_unmoved(self) -> None:
        """The frozen Phase 5 candidate keeps its commit and a clean tree."""
        cand = _require_dir(self, "P6_P5_CAND_DIR", "the frozen Phase 5 candidate")
        commit = _p5_candidate_commit(self)
        code, output = _tree_git(cand, ["rev-parse", "--abbrev-ref", "HEAD"])
        self.assertEqual(code, 0, output)
        self.assertEqual(output.strip(), P5_CAND_BRANCH)
        code, output = _tree_git(cand, ["rev-parse", "HEAD"])
        self.assertEqual(code, 0, output)
        self.assertEqual(output.strip(), commit)
        code, output = _tree_git(cand, ["status", "--porcelain"])
        self.assertEqual(code, 0, output)
        self.assertEqual(output.strip(), "")
        code, output = _run_git(["worktree", "list", "--porcelain"])
        self.assertEqual(code, 0, output)
        self.assertIn(str(cand.resolve()), output)

    def test_role_branch_root_files_equal_phase5_base(self) -> None:
        """The role branch root files equal the Phase 5 base commit."""
        record = _p5_record(self)
        p5_base = record.get("phase_base_sha")
        if not isinstance(p5_base, str) or not re.fullmatch(r"[0-9a-f]{40}", p5_base):
            self.fail("Phase 5 candidate record holds no phase base commit")
        assert isinstance(p5_base, str)
        code, _ = _run_git(["cat-file", "-t", p5_base])
        self.assertEqual(code, 0, "the Phase 5 base does not resolve")
        code, output = _run_git(["diff", "--quiet", p5_base, "HEAD", "--", *ROOT_FREEZE_PATHS])
        self.assertEqual(code, 0, output)

    def test_helpers_imported_not_copied(self) -> None:
        """The shared helpers resolve to the Phase 5 module."""
        import measure.tests.test_typescript7_native_migration_phase5_tooling as phase5

        for name in (
            "track_dir_resolve",
            "js_api_members",
            "escape_added",
            "typescript_resolutions",
            "NON_AST_MEMBERS",
        ):
            self.assertTrue(hasattr(phase5, name), name)
        self.assertEqual(track_dir_resolve.__module__, phase5.__name__)
        self.assertEqual(escape_added.__module__, phase5.__name__)
        self.assertEqual(typescript_resolutions.__module__, phase5.__name__)
        self.assertEqual(js_api_members.__module__, phase5.__name__)


class P6ScopeTests(unittest.TestCase):
    """Guards that hold the Green commits inside the Phase 6 scope."""

    def test_green_commits_scope(self) -> None:
        """Every Green commit touches only the Phase 6 paths."""
        commits = os.environ.get("P6_GREEN_COMMITS", "").strip()
        if not commits:
            self.fail("P6_GREEN_COMMITS is unset or empty")
        base = _phase_base()
        if not base:
            self.fail("P6_PHASE_BASE is unset or empty")
        for commit in commits.split():
            code, output = _run_git(["cat-file", "-t", commit])
            if code != 0 or output.strip() != "commit":
                self.fail(f"Green commit does not resolve: {commit}")
            code, output = _run_git(["show", "--name-only", "--format=", commit])
            if code != 0:
                self.fail(f"Green commit paths could not be read: {commit}")
            for line in output.splitlines():
                path = line.strip()
                if not path:
                    continue
                self.assertTrue(
                    _green_path_is_allowed(path),
                    f"Green commit {commit} touches an out-of-scope path: {path}",
                )


class P6SetupTests(unittest.TestCase):
    """Guards for the P6.0 candidate tree and its patch export."""

    def test_cand6_worktree(self) -> None:
        """The P6.0 tree is a worktree on ts7/candidate-p6 from the Phase 5 commit."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        base = _p5_candidate_commit(self)
        code, output = _tree_git(cand, ["rev-parse", "--abbrev-ref", "HEAD"])
        self.assertEqual(code, 0, output)
        self.assertEqual(output.strip(), CAND6_BRANCH)
        code, _ = _tree_git(cand, ["merge-base", "--is-ancestor", base, "HEAD"])
        self.assertEqual(code, 0, "the candidate must descend from the Phase 5 commit")
        code, output = _run_git(["worktree", "list", "--porcelain"])
        self.assertEqual(code, 0, output)
        self.assertIn(str(cand.resolve()), output)

    def test_p60_record_parses(self) -> None:
        """The P6.0 record holds the candidate, the phase base, and no hash key."""
        record = _load_record(self)
        base = _phase_base()
        if not base:
            self.fail("P6_PHASE_BASE is unset or empty")
        _no_forbidden_keys(self, record, "record")
        problems = _record_problems(record, base)
        for problem in problems:
            self.fail(f"P6.0 record shape is broken: {problem}")
        candidate = record["candidate"]
        assert isinstance(candidate, dict)
        self.assertEqual(candidate["base_commit"], _p5_candidate_commit(self))

    def test_g_hunks_exact(self) -> None:
        """The first P6.0 commit equals the packages/ hunks of G1 to G3."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        expected = _expected_hunks(self)
        base = _p5_candidate_commit(self)
        first = _first_commit(self, cand, base)
        code, output = _tree_git(cand, ["show", "--format=", first])
        if code != 0:
            self.fail(f"the P6.0 commit could not be read: {output.strip()}")
        actual = _patch_hunks(output)
        for path, _ in actual:
            if not path.startswith("packages/"):
                self.fail(f"the P6.0 commit applies a non-packages hunk: {path}")
        for problem in _hunk_problems(expected, actual):
            self.fail(f"P6.0 hunks differ from the G1 to G3 packages hunks: {problem}")
        combined = "".join(
            _package_only_patch(
                _read_text(REPO_ROOT / P5_PATCHES_REL / name) or "",
            )
            for name in G_PATCH_NAMES
        )
        with tempfile.NamedTemporaryFile("w", suffix=".patch", delete=False) as handle:
            handle.write(combined)
            patch_path = handle.name
        try:
            proc = subprocess.run(
                ["git", "-C", str(cand), "apply", "--check", "--reverse", patch_path],
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the reverse apply could not run: {exc}")
        finally:
            try:
                os.unlink(patch_path)
            except OSError:
                pass
        self.assertEqual(proc.returncode, 0, proc.stderr)

    def test_cand6_root_files(self) -> None:
        """The frozen root files equal the P6.0 candidate commit and the Phase 5 base.

        The lockfile is out of this byte-equality: test_cand6_lock_scope
        governs it. The other four root files stay frozen.
        """
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        p5cand = _require_dir(self, "P6_P5_CAND_DIR", "the frozen Phase 5 candidate")
        base = _p5_candidate_commit(self)
        record = _load_record(self)
        commits = record.get("candidate", {}).get("task_commits", [])
        if not isinstance(commits, list) or not commits:
            self.fail("package record names no task commit")
        first = commits[0]
        expected: dict[str, str] = {}
        for name in FROZEN_ROOTS:
            code, text = _tree_git(p5cand, ["show", f"{base}:{name}"])
            self.assertEqual(code, 0, f"the Phase 5 root file could not be read: {name}")
            expected[name] = text
        actual: dict[str, str] = {}
        for name in FROZEN_ROOTS:
            code, text = _tree_git(cand, ["show", f"{first}:{name}"])
            self.assertEqual(code, 0, f"the P6.0 root file could not be read: {name}")
            actual[name] = text
        for problem in _frozen_root_problems(expected, actual):
            self.fail(f"the P6.0 roots differ from the Phase 5 candidate: {problem}")
        head_actual: dict[str, str] = {}
        for name in FROZEN_ROOTS:
            code, text = _tree_git(cand, ["show", f"HEAD:{name}"])
            self.assertEqual(code, 0, f"the candidate root file could not be read: {name}")
            head_actual[name] = text
        for problem in _frozen_root_problems(actual, head_actual):
            self.fail(f"a later task moves a frozen root file: {problem}")

    def test_cand6_lock_scope(self) -> None:
        """Each task lock diff holds only its declared importer entries and flag changes."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        record = _load_record(self)
        candidate = record.get("candidate")
        if not isinstance(candidate, dict):
            self.fail("package record holds no candidate map")
        assert isinstance(candidate, dict)
        base = candidate.get("base_commit")
        commits = candidate.get("task_commits")
        if not isinstance(base, str) or not re.fullmatch(r"[0-9a-f]{40}", base):
            self.fail("package record holds no base commit")
        if not isinstance(commits, list) or not commits:
            self.fail("package record names no task commit")
        assert isinstance(base, str)
        assert isinstance(commits, list)
        packages = record.get("packages")
        if not isinstance(packages, list):
            self.fail("package record holds no packages list")
        assert isinstance(packages, list)
        previous = base
        for index, commit in enumerate(commits):
            if not isinstance(commit, str) or not re.fullmatch(r"[0-9a-f]{40}", commit):
                self.fail("package record names a bad task commit")
            if index > 0:
                code, output = _tree_git(cand, ["rev-parse", f"{commit}^"])
                if code != 0 or output.strip() != previous:
                    self.fail("a task commit does not follow the previous one")
            code, parent_lock = _tree_git(cand, ["show", f"{previous}:{LOCKFILE_NAME}"])
            self.assertEqual(code, 0, "the parent lockfile could not be read")
            code, child_lock = _tree_git(cand, ["show", f"{commit}:{LOCKFILE_NAME}"])
            self.assertEqual(code, 0, "the task lockfile could not be read")
            task = f"P6.{index}"
            if index == 0:
                if parent_lock != child_lock:
                    self.fail("P6.0 must not change the lockfile")
                previous = commit
                continue
            declared: dict[str, str] = {}
            new_keys: set[str] = set()
            task_importers: set[str] = set()
            task_removed: set[tuple[str, str]] = set()
            for entry in packages:
                if not isinstance(entry, dict) or entry.get("task") != task:
                    continue
                name = entry.get("name")
                if isinstance(name, str) and name:
                    task_importers.add(f"packages/{name}")
                declared_map = entry.get("declared", {})
                if not isinstance(declared_map, dict):
                    continue
                for dep, version in declared_map.items():
                    if dep == "kind":
                        continue
                    if not isinstance(dep, str) or not isinstance(version, str):
                        self.fail(f"package record declares a bad dependency for {task}")
                    declared[(dep, version)] = entry.get("name", "")
                for key in entry.get("new_package_keys", []):
                    if isinstance(key, str):
                        new_keys.add(key)
                removed = entry.get("removed", [])
                if isinstance(removed, list) and isinstance(name, str) and name:
                    for dep in removed:
                        if isinstance(dep, str) and dep:
                            task_removed.add((f"packages/{name}", dep))
            if not declared and not new_keys and not task_removed:
                if parent_lock != child_lock:
                    self.fail(f"{task} declares no dependency but changes the lockfile")
                previous = commit
                continue
            parent_specs: dict[str, str] = {}
            for importer in task_importers:
                code, parent_manifest = _tree_git(cand, ["show", f"{previous}:{importer}/package.json"])
                if code != 0:
                    continue
                try:
                    parent_data = json.loads(parent_manifest)
                except ValueError:
                    continue
                if not isinstance(parent_data, dict):
                    continue
                for section in ("dependencies", "devDependencies"):
                    section_map = parent_data.get(section)
                    if isinstance(section_map, dict):
                        for dep_name, dep_ver in section_map.items():
                            if isinstance(dep_name, str) and isinstance(dep_ver, str):
                                parent_specs.setdefault(dep_name, dep_ver)
            carried = _carried_deps(parent_specs, set(declared))
            if not declared and not new_keys and not task_removed:
                if parent_lock != child_lock:
                    self.fail(f"{task} declares no dependency but changes the lockfile")
                previous = commit
                continue
            if set(declared) - carried == set() and not new_keys and not task_removed:
                if parent_lock != child_lock:
                    self.fail(f"{task} carries every dependency but changes the lockfile")
                previous = commit
                continue
            code, manifest_diff = _tree_git(
                cand, ["diff", previous, commit, "--", "packages/*/package.json"]
            )
            self.assertEqual(code, 0, "the manifest diff could not be read")
            for (dep, version), importer in declared.items():
                if (dep, version) in carried:
                    continue
                if f'"{dep}": "{version}"' not in manifest_diff:
                    self.fail(f"the manifest diff adds no {dep} {version} for {importer}")
            package: str | None = next(iter(task_importers)) if len(task_importers) == 1 else None
            if task_removed and package is None:
                self.fail(f"{task} declares removals across several packages")
            allowed = set(declared)
            problems = _lock_scope_problems(
                parent_lock, child_lock, allowed, new_keys, task_removed, package
            )
            for problem in problems:
                self.fail(f"{task} lock diff is out of scope: {problem}")
            previous = commit

    def test_cand6_compilers(self) -> None:
        """The TypeScript owners match the Phase 5 map minus declared removals."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        commit = _p5_candidate_commit(self)
        p5cand = _require_dir(self, "P6_P5_CAND_DIR", "the frozen Phase 5 candidate")
        code, expected_lock = _tree_git(p5cand, ["show", f"{commit}:pnpm-lock.yaml"])
        self.assertEqual(code, 0, "the Phase 5 lockfile could not be read")
        code, actual_lock = _tree_git(cand, ["show", "HEAD:pnpm-lock.yaml"])
        self.assertEqual(code, 0, "the candidate lockfile could not be read")
        record = _load_record(self)
        removals = _declared_removals(record)
        dropped_importers = {
            importer for _, importer, dep in removals if dep == "typescript"
        }
        expected = _typescript_owners(expected_lock)
        actual = _typescript_owners(actual_lock)
        adjusted = {pair for pair in expected if pair[0] not in dropped_importers}
        if actual != adjusted:
            for pair in sorted(adjusted - actual):
                self.fail(f"TypeScript owner is missing from the candidate: {pair}")
            for pair in sorted(actual - adjusted):
                self.fail(f"TypeScript owner is added on the candidate: {pair}")
            self.fail("the TypeScript owner map differs from the Phase 5 map")
        for _task, importer, dep in removals:
            if dep != "typescript":
                continue
            pkg_dir = cand / importer
            if not pkg_dir.is_dir():
                self.fail(f"declared removal package is missing: {importer}")
            for problem in _removal_proof_problems(pkg_dir, {dep}):
                self.fail(f"declared removal is not proven: {problem}")
        log_path = _track_dir() / "evidence" / "phase6" / "raw-logs" / "P6.0-install.log"
        text = _read_text(log_path)
        if text is None:
            self.fail(f"P6.0 install log is missing: {log_path}")
        assert text is not None
        self.assertEqual(_labeled_line_value(text, "TSC_VERSION="), "Version 7.0.2")
        self.assertEqual(_labeled_int(text, "FROZEN_EXIT="), 0)

    def test_patches_match_tree(self) -> None:
        """The P6.0 patch export matches the first candidate commit."""
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-0-*.patch"))
        if not exports:
            self.fail(f"P6.0 patch export is missing: {patches_dir}/P6-0-*.patch")
        if len(exports) != 1:
            self.fail(f"P6.0 patch export names more than one file: {exports}")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6.0 patch export is unreadable: {exports[0]}")
        assert text is not None
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        base = _p5_candidate_commit(self)
        first = _first_commit(self, cand, base)
        code, output = _tree_git(cand, ["show", "--format=", first])
        if code != 0:
            self.fail(f"the P6.0 commit could not be read: {output.strip()}")
        for problem in _hunk_problems(_patch_hunks(text), _patch_hunks(output)):
            self.fail(f"the P6.0 patch export differs from the tree: {problem}")

    def test_no_escape(self) -> None:
        """The P6.0 hunks add no type-safety escape."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        base = _p5_candidate_commit(self)
        first = _first_commit(self, cand, base)
        code, output = _tree_git(cand, ["show", "--format=", first])
        if code != 0:
            self.fail(f"the P6.0 commit could not be read: {output.strip()}")
        hits = escape_added(output)
        if hits:
            self.fail(f"the P6.0 hunks add an escape: {hits[0]}")


def _load_config_row(test: unittest.TestCase) -> dict[str, Any]:
    """Load the config-tests row of the package record.

    Args:
        test: The calling test case.

    Returns:
        The row map.
    """
    record = _load_record(test)
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("package record holds no rows list; P6.1 Green adds it")
    for row in rows:
        if isinstance(row, dict) and row.get("id") == "config-tests":
            assert isinstance(row, dict)
            return row
    test.fail("package record holds no config-tests row; P6.1 Green adds it")
    raise AssertionError("unreachable")


def _lock_importer_versions(lock_text: str, importer: str) -> dict[str, str]:
    """Read the dependency versions of one lockfile importer.

    Args:
        lock_text: The lockfile text.
        importer: The importer path, such as packages/config.

    Returns:
        One version per declared dependency of that importer.
    """
    lines = lock_text.splitlines()
    versions: dict[str, str] = {}
    inside = False
    active = False
    for index, line in enumerate(lines):
        if re.fullmatch(r"importers:", line):
            inside = True
            continue
        if inside and line and not line.startswith(" "):
            break
        if not inside:
            continue
        match = re.fullmatch(r"  ([^ :][^:]*):", line)
        if match:
            active = match.group(1) == importer
            continue
        if active:
            dep = re.fullmatch(r"      ([^ :][^:]*):", line)
            if dep and index + 2 < len(lines):
                version = re.fullmatch(
                    r"        version: ([^\s]+)", lines[index + 2]
                )
                if version:
                    versions[dep.group(1)] = version.group(1).strip()
    return versions


def _vitest_counts(log_text: str) -> dict[str, int] | None:
    """Read the passed and failed counts from a vitest log.

    Args:
        log_text: The gate log text.

    Returns:
        The file and test counts, or None when no labeled line exists.
    """
    counts: dict[str, int] = {}
    for line in log_text.splitlines():
        segment = line.strip()
        key_prefix = ""
        if segment.startswith("Test Files"):
            key_prefix = "files"
        elif segment.startswith("Tests"):
            key_prefix = "tests"
        else:
            continue
        passed = re.search(r"(\d+) passed", segment)
        failed = re.search(r"(\d+) failed", segment)
        if passed:
            counts[f"{key_prefix}_passed"] = int(passed.group(1))
        if failed:
            counts[f"{key_prefix}_failed"] = int(failed.group(1))
    if "files_passed" not in counts or "tests_passed" not in counts:
        return None
    counts.setdefault("files_failed", 0)
    counts.setdefault("tests_failed", 0)
    return counts


def _row_side(test: unittest.TestCase, row: dict[str, Any], side: str) -> tuple[dict[str, Any], str]:
    """Load one side log of the config row.

    Args:
        test: The calling test case.
        row: The config-tests row.
        side: Either control or candidate.

    Returns:
        The side map and its log text.
    """
    side_map = row.get(side)
    if not isinstance(side_map, dict):
        test.fail(f"config-tests row holds no {side} map")
    assert isinstance(side_map, dict)
    log_value = side_map.get("log")
    if not isinstance(log_value, str) or not log_value:
        test.fail(f"config-tests row {side} holds no log path")
    path = REPO_ROOT / log_value
    text = _read_text(path)
    if text is None:
        test.fail(f"config-tests {side} log is missing: {path}")
    assert text is not None
    return side_map, text


def _gate_entries(
    test: unittest.TestCase, record: dict[str, Any], prefix: str
) -> list[dict[str, Any]]:
    """Collect the gate entries whose id starts with a prefix.

    Args:
        test: The calling test case.
        record: The package record.
        prefix: The gate id prefix, such as P6.1-tests.

    Returns:
        The matching gate maps.
    """
    gates = record.get("gates")
    if not isinstance(gates, list):
        test.fail("package record holds no gates list")
    assert isinstance(gates, list)
    entries = [
        gate
        for gate in gates
        if isinstance(gate, dict) and str(gate.get("id", "")).startswith(prefix)
    ]
    if not entries:
        test.fail(f"package record holds no {prefix} gate entry")
    return entries


def _gate_log(
    test: unittest.TestCase,
    gate: dict[str, Any],
    tree_dir: str,
    allowed_exits: tuple[int, ...] = (0,),
) -> str:
    """Load and check one gate log.

    Args:
        test: The calling test case.
        gate: The gate entry.
        tree_dir: The expected TREE_DIR value, or an empty string when the
            caller collects the tree itself.
        allowed_exits: The accepted exit codes. BE-P6-2 admits 1 for the
            ai suite gates.

    Returns:
        The log text.
    """
    if gate.get("exit") not in allowed_exits:
        test.fail(f"gate {gate.get('id')} has an unaccepted exit")
    log_value = gate.get("log")
    if not isinstance(log_value, str) or not log_value:
        test.fail(f"gate {gate.get('id')} holds no log path")
    path = REPO_ROOT / log_value
    text = _read_text(path)
    if text is None:
        test.fail(f"gate {gate.get('id')} log is missing: {path}")
    assert text is not None
    if tree_dir and _labeled_line_value(text, "TREE_DIR=") != tree_dir:
        test.fail(f"gate {gate.get('id')} log names another tree")
    if _labeled_int(text, "START_EPOCH=") is None:
        test.fail(f"gate {gate.get('id')} log holds no START_EPOCH line")
    return text


def _resolve_package_version(start: Path, spec: str) -> str | None:
    """Resolve a bare specifier from a directory and read its version.

    Args:
        start: The directory the bare specifier resolves from.
        spec: The package name, such as typescript.

    Returns:
        The resolved version, or None when resolution fails.
    """
    try:
        proc = subprocess.run(
            ["node", "-e", "console.log(require.resolve(process.argv[1]))", spec],
            cwd=str(start),
            capture_output=True,
            text=True,
            timeout=60,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if proc.returncode != 0:
        return None
    target = Path(proc.stdout.strip())
    for parent in [target, *target.parents]:
        manifest = parent / "package.json"
        if manifest.is_file():
            try:
                data = json.loads(manifest.read_text(encoding="utf-8"))
            except (ValueError, OSError):
                return None
            if data.get("name") == spec:
                version = data.get("version")
                return str(version) if isinstance(version, str) else None
    return None


def _parse_parity_cases(text: str) -> tuple[list[tuple[str, str, str, str]], int | None, int | None]:
    """Parse the parity case lines of a parity log.

    Args:
        text: The parity output text.

    Returns:
        The (id, class, old, new) cases plus the CASES and AGREE totals.
    """
    cases: list[tuple[str, str, str, str]] = []
    for line in text.splitlines():
        match = re.fullmatch(
            r"PARITY_CASE=(\S+) CLASS=(\S+) OLD=(\S+) NEW=(\S+)", line.strip()
        )
        if match:
            cases.append((match.group(1), match.group(2), match.group(3), match.group(4)))
    return cases, _labeled_int(text, "PARITY_CASES="), _labeled_int(text, "PARITY_AGREE=")


def _parity_problems(cases: list[tuple[str, str, str, str]]) -> list[str]:
    """Check one parity run against rule R6.

    Args:
        cases: The parsed parity cases.

    Returns:
        One problem per broken rule. An empty list means the run agrees.
    """
    problems: list[str] = []
    if len(cases) < PARITY_MIN_CASES:
        problems.append(f"parity run holds {len(cases)} cases, need {PARITY_MIN_CASES}")
    by_class: dict[str, int] = {}
    for _case_id, cls, old, new in cases:
        by_class[cls] = by_class.get(cls, 0) + 1
        if old != new:
            problems.append(f"parity case disagrees: {_case_id}")
    if by_class.get("positive", 0) < 3:
        problems.append("parity run holds fewer than 3 positive cases")
    for cls in PARITY_REQUIRED_SINGLE:
        if by_class.get(cls, 0) < 1:
            problems.append(f"parity run holds no {cls} case")
    old_verdicts = [old for _, _, old, _ in cases]
    if not any(_verdict_hit(v) for v in old_verdicts):
        problems.append("parity run holds no positive outcome; an empty detector passes")
    if not any(_verdict_clean(v) for v in old_verdicts):
        problems.append("parity run holds no negative outcome")
    return problems


def _verdict_hit(verdict: str) -> bool:
    """Check whether one parity verdict reports a finding.

    Args:
        verdict: The OLD verdict of one parity case.

    Returns:
        True when the verdict holds a nonzero count or a passed hit.
    """
    if verdict == "syntax-error":
        return False
    if verdict in ("1", "passed=1", "true"):
        return True
    if verdict in ("0", "passed=0", "false", "-", ""):
        return False
    return re.search(r"=([1-9][0-9]*)@", verdict) is not None


def _verdict_clean(verdict: str) -> bool:
    """Check whether one parity verdict reports a clean fixture.

    Args:
        verdict: The OLD verdict of one parity case.

    Returns:
        True when the verdict holds only zero counts or a clean signal.
    """
    if verdict == "syntax-error":
        return False
    if verdict in ("0", "passed=0", "false", "-", ""):
        return True
    if verdict in ("1", "passed=1", "true"):
        return False
    if "@" in verdict and "=" in verdict:
        return not _verdict_hit(verdict)
    return False


def _parity_count_problems(
    cases: list[tuple[str, str, str, str]],
    total: int | None,
    agreed: int | None,
) -> list[str]:
    """Check the declared totals against the parsed parity cases.

    Args:
        cases: The parsed parity cases.
        total: The declared PARITY_CASES value.
        agreed: The declared PARITY_AGREE value.

    Returns:
        One problem per broken count rule. An empty list admits the log.
    """
    problems: list[str] = []
    if total is None or agreed is None:
        problems.append("parity log holds no PARITY_CASES or PARITY_AGREE line")
        return problems
    if len(cases) != total:
        problems.append(
            f"parity log holds {len(cases)} cases but declares total {total}"
        )
    if agreed != total:
        problems.append(
            f"parity log agrees on {agreed} cases but declares total {total}"
        )
    names = [case_id for case_id, _, _, _ in cases]
    if len(set(names)) != len(names):
        problems.append("parity log repeats a case name")
    return problems


def _parity_script_problems(script_text: str, guard_rel: str) -> list[str]:
    """Check that a parity script calls the actual guard.

    Args:
        script_text: The parity script text.
        guard_rel: The guard file the script must load.

    Returns:
        One problem per broken rule. An empty list admits the script.
    """
    problems: list[str] = []
    if "function makeOld(" in script_text or "function makeNew(" in script_text:
        problems.append(
            "parity script duplicates the detectors instead of calling the guard"
        )
    if guard_rel not in script_text:
        problems.append("parity script never loads the actual guard")
    return problems


def _manifest_drift_problems(
    status_output: str, live_text: str | None, committed_text: str
) -> list[str]:
    """Check the working tree of a pin manifest against its commit.

    Args:
        status_output: The git status output for the manifest path.
        live_text: The working tree manifest text, or None when unreadable.
        committed_text: The committed manifest text.

    Returns:
        One problem per drift sign. An empty list means the tree is clean.
    """
    problems: list[str] = []
    if status_output.strip():
        problems.append("the pin manifest has uncommitted changes")
    if live_text is None:
        problems.append("the live pin manifest is unreadable")
    elif live_text != committed_text:
        problems.append("the live pin manifest differs from its commit")
    return problems


def _lock_key_set(lock_text: str) -> set[str]:
    """Read the package and snapshot keys of a lockfile text.

    Args:
        lock_text: The lockfile text.

    Returns:
        The `name@version` keys of the packages and snapshots sections.
    """
    keys: set[str] = set()
    for match in re.finditer(r"^  ('?[^ :@][^:]*@[^:]+'?):", lock_text, re.M):
        keys.add(match.group(1).strip("'"))
    return keys


def _child_sections(child_lines: list[str]) -> list[tuple[int, str]]:
    """Index the top-level sections of a lockfile text.

    Args:
        child_lines: The lockfile lines.

    Returns:
        One (line index, section name) pair per top-level section header.
    """
    headers: list[tuple[int, str]] = []
    for index, line in enumerate(child_lines):
        match = re.fullmatch(r"([A-Za-z][A-Za-z0-9_-]*):", line)
        if match:
            headers.append((index, match.group(1)))
    return headers


def _section_at(headers: list[tuple[int, str]], index: int) -> str:
    """Name the section that holds a line index.

    Args:
        headers: The section headers of the file.
        index: The line index.

    Returns:
        The section name, or an empty string above the first header.
    """
    section = ""
    for header_index, name in headers:
        if header_index <= index:
            section = name
        else:
            break
    return section


def _frozen_root_problems(
    expected: dict[str, str], actual: dict[str, str]
) -> list[str]:
    """Compare frozen root file contents.

    Args:
        expected: The file name to expected text map.
        actual: The file name to actual text map.

    Returns:
        One problem per missing or differing file.
    """
    problems: list[str] = []
    for name, text in expected.items():
        if name not in actual:
            problems.append(f"root file is missing: {name}")
        elif actual[name] != text:
            problems.append(f"root file differs: {name}")
    return problems


def _declared_removals(record: dict[str, Any]) -> list[tuple[str, str, str]]:
    """Read every declared manifest removal of the package record.

    Args:
        record: The package record.

    Returns:
        One (task label, importer, dependency) triple per declared removal.
    """
    found: list[tuple[str, str, str]] = []
    packages = record.get("packages")
    if not isinstance(packages, list):
        return found
    for entry in packages:
        if not isinstance(entry, dict):
            continue
        task = entry.get("task")
        name = entry.get("name")
        removed = entry.get("removed", [])
        if not isinstance(task, str) or not isinstance(name, str):
            continue
        if not isinstance(removed, list):
            continue
        for dep in removed:
            if isinstance(dep, str) and dep:
                found.append((task, f"packages/{name}", dep))
    return found


def _non_test_importers(pkg_src: Path, spec: str) -> list[str]:
    """List the non-test sources that import a bare specifier.

    Args:
        pkg_src: The package src directory.
        spec: The bare package name, such as typescript.

    Returns:
        The relative paths of the importing non-test files.
    """
    try:
        proc = subprocess.run(
            [
                "rg", "-l",
                "--glob", "!node_modules/**",
                "--glob", "!__tests__/**",
                "--glob", "!*.test.*",
                "--glob", "!*.spec.*",
                "-e", f"from ['\"]{spec}['\"]",
                "-e", f"require(['\"]{spec}['\"])",
                ".",
            ],
            cwd=str(pkg_src),
            capture_output=True,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError):
        return []
    if proc.returncode == 2:
        return []
    if proc.returncode != 0:
        return []
    return [line.strip() for line in proc.stdout.splitlines() if line.strip()]


def _removal_proof_problems(pkg_dir: Path, removed: set[str]) -> list[str]:
    """Prove a declared removal against the package tree.

    Args:
        pkg_dir: The package directory.
        removed: The dependency names the record declares as removed.

    Returns:
        One problem per dependency that is still declared or imported.
    """
    problems: list[str] = []
    manifest_text = _read_text(pkg_dir / "package.json")
    if manifest_text is None:
        return [f"package manifest is missing: {pkg_dir}"]
    try:
        manifest = json.loads(manifest_text)
    except ValueError:
        return ["package manifest does not parse"]
    declared: set[str] = set()
    if isinstance(manifest, dict):
        for section in ("dependencies", "devDependencies"):
            section_map = manifest.get(section)
            if isinstance(section_map, dict):
                declared.update(str(k) for k in section_map)
    src = pkg_dir / "src"
    for dep in sorted(removed):
        if dep in declared:
            problems.append(f"declared removal {dep} is still declared")
            continue
        if not src.is_dir():
            continue
        importers = _non_test_importers(src, dep)
        if importers:
            problems.append(f"declared removal {dep} is still imported by {importers[0]}")
    return problems


def _task_lock_allowances(
    test: unittest.TestCase, record: dict[str, Any], task: str, importer: str
) -> tuple[set[tuple[str, str]], set[str], set[tuple[str, str]]]:
    """Read the lock allowances of one task from the package record.

    Args:
        test: The calling test case.
        record: The package record.
        task: The task label, such as P6.5.
        importer: The task package importer the scope is limited to.

    Returns:
        The allowed (dependency, version) adds, the allowed new package
        keys, and the allowed (importer, dependency) removals.
    """
    packages = record.get("packages")
    if not isinstance(packages, list):
        test.fail("package record holds no packages list")
    assert isinstance(packages, list)
    allowed: set[tuple[str, str]] = set()
    new_keys: set[str] = set()
    removals: set[tuple[str, str]] = set()
    seen = False
    for entry in packages:
        if not isinstance(entry, dict) or entry.get("task") != task:
            continue
        seen = True
        declared = entry.get("declared", {})
        if isinstance(declared, dict):
            for dep, version in declared.items():
                if dep == "kind":
                    continue
                if not isinstance(dep, str) or not isinstance(version, str):
                    test.fail(f"package record declares a bad dependency for {task}")
                allowed.add((dep, version))
        for key in entry.get("new_package_keys", []):
            if isinstance(key, str):
                new_keys.add(key)
        removed = entry.get("removed", [])
        if isinstance(removed, list):
            for dep in removed:
                if isinstance(dep, str) and dep:
                    removals.add((importer, dep))
    if not seen:
        test.fail(f"package record holds no {task} packages entry")
    return allowed, new_keys, removals


def _carried_deps(
    parent: dict[str, str], declared: set[tuple[str, str]]
) -> set[tuple[str, str]]:
    """Find the declared pairs the previous manifest already holds.

    Args:
        parent: The dependency to version map of the previous manifest.
        declared: The (dependency, version) pairs the task record declares.

    Returns:
        The subset already present at the same version. Those need no
        manifest diff and no lock diff.
    """
    return {(dep, ver) for (dep, ver) in declared if parent.get(dep) == ver}


def _importer_of_lines(lines: list[str]) -> list[str]:
    """Name the lockfile importer that holds each line.

    Args:
        lines: The lockfile lines.

    Returns:
        One importer name per line, or an empty string outside the
        importers section and its named blocks.
    """
    owners: list[str] = []
    section = ""
    importer = ""
    for line in lines:
        if line and not line.startswith(" "):
            header = re.fullmatch(r"([A-Za-z][A-Za-z0-9_-]*):", line)
            section = header.group(1) if header else ""
            importer = ""
            owners.append("")
            continue
        if section == "importers":
            block = re.fullmatch(r"  ([^ :][^:]*):", line)
            if block:
                importer = block.group(1)
        owners.append(importer if section == "importers" else "")
    return owners


def _lock_scope_problems(
    parent_text: str,
    child_text: str,
    allowed_adds: set[tuple[str, str]],
    allowed_new_keys: set[str],
    allowed_removals: set[tuple[str, str]] | frozenset[tuple[str, str]] = frozenset(),
    package: str | None = None,
) -> list[str]:
    """Check one task lock diff against the lock scope rules.

    The diff may only add importer entries for the declared dependencies at
    their exact versions, and only inside the task package; may only touch
    flag lines on existing snapshot keys; and may only remove an importer
    entry whose dependency the task record declares as removed for that same
    package. A new package key fails unless the record names it.

    Args:
        parent_text: The lockfile text before the task commit.
        child_text: The lockfile text after the task commit.
        allowed_adds: The (dependency, version) pairs the task declares.
        allowed_new_keys: The package keys the record names for the task.
        allowed_removals: The (importer, dependency) pairs the record
            declares as removed for the task.
        package: The task package importer, such as
            packages/activity-tutorial. When set, importer additions and
            removals outside it fail.

    Returns:
        One problem per out-of-scope change. An empty list means the diff
        holds only declared additions, flag-only snapshot changes, and
        declared removals in the task package.
    """
    problems: list[str] = []
    parent_lines = parent_text.splitlines()
    child_lines = child_text.splitlines()
    parent_headers = _child_sections(parent_lines)
    child_headers = _child_sections(child_lines)
    parent_keys = _lock_key_set(parent_text)
    child_keys = _lock_key_set(child_text)
    matcher = difflib.SequenceMatcher(
        a=parent_lines, b=child_lines, autojunk=False
    )
    parent_owner = _importer_of_lines(parent_lines)
    child_owner = _importer_of_lines(child_lines)
    removed_deps = {dep for _, dep in allowed_removals}
    allowed_block = False
    skip = 0
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            allowed_block = False
            skip = 0
            continue
        removed = parent_lines[i1:i2] if tag in ("delete", "replace") else []
        added = child_lines[j1:j2] if tag in ("insert", "replace") else []
        rskip = 0
        for offset, line in enumerate(removed):
            section = _section_at(parent_headers, i1 + offset)
            stripped = line.strip()
            if rskip > 0:
                rskip -= 1
                continue
            if section == "importers":
                dep = re.fullmatch(r"([^ :][^:]*):", stripped)
                owner = parent_owner[i1 + offset]
                if dep and (owner, dep.group(1)) in allowed_removals:
                    rskip = 2
                    continue
                if dep and dep.group(1) in removed_deps:
                    problems.append(
                        f"lock diff removes {dep.group(1)} outside its declared package: {owner}"
                    )
                    rskip = 2
                    continue
                problems.append(f"lock diff removes an importer line: {stripped}")
            elif section in ("packages", "snapshots"):
                if line.startswith("  ") and not line.startswith("   "):
                    key = re.fullmatch(r"('?[^ :@][^:]*@[^:]+'?):", stripped)
                    if key and key.group(1).strip("'") in child_keys:
                        continue
                    problems.append(f"lock diff removes a package key: {stripped}")
                elif re.fullmatch(r"(optional|dev): (true|false)", stripped):
                    continue
                else:
                    problems.append(f"lock diff removes a non-flag line: {stripped}")
            else:
                problems.append(f"lock diff touches section {section}: {stripped}")
        for offset, line in enumerate(added):
            section = _section_at(child_headers, j1 + offset)
            stripped = line.strip()
            if not stripped:
                allowed_block = False
                continue
            if skip > 0:
                skip -= 1
                continue
            dep = re.fullmatch(r"([^ :][^:]*):", line[6:]) if line.startswith("      ") and not line.startswith("       ") else None
            if section == "importers" and dep and not line[6:].startswith(" "):
                name = dep.group(1)
                owner = child_owner[j1 + offset]
                spec = re.fullmatch(r"specifier: (\S+)", added[offset + 1].strip()) if offset + 1 < len(added) else None
                ver = re.fullmatch(r"version: (\S+)", added[offset + 2].strip()) if offset + 2 < len(added) else None
                skip = 2
                if spec is None or ver is None:
                    problems.append(f"lock diff adds a bare importer entry: {name}")
                    allowed_block = False
                elif package is not None and owner != package:
                    problems.append(f"lock diff adds an importer entry outside the task package: {owner}")
                    allowed_block = False
                elif (name, ver.group(1)) not in allowed_adds:
                    problems.append(f"lock diff adds an unapproved importer entry: {name} {ver.group(1)}")
                    allowed_block = False
                elif spec.group(1) != ver.group(1):
                    problems.append(f"lock diff adds an inexact specifier: {name} {spec.group(1)}")
                    allowed_block = False
                else:
                    allowed_block = True
                continue
            if section == "importers" and allowed_block and re.fullmatch(r"(specifier|version): \S+", stripped):
                continue
            allowed_block = False
            if section in ("packages", "snapshots"):
                if line.startswith("  ") and not line.startswith("   "):
                    key = re.fullmatch(r"('?[^ :@][^:]*@[^:]+'?):.*", stripped)
                    if key:
                        key_name = key.group(1).rstrip(":").strip("'")
                        if key_name in allowed_new_keys:
                            allowed_block = True
                            continue
                        if key_name in parent_keys:
                            continue
                        problems.append(f"lock diff adds a new package key: {key_name}")
                        continue
                    problems.append(f"lock diff adds a bad key line: {stripped}")
                    continue
                if allowed_block:
                    continue
                if re.fullmatch(r"(optional|dev): (true|false)", stripped):
                    continue
                problems.append(f"lock diff adds a non-flag line: {stripped}")
            else:
                problems.append(f"lock diff touches section {section}: {stripped}")
    return problems


def _tree_tsc_entry(start: Path) -> str | None:
    """Resolve the tree TypeScript compiler through its package map.

    Args:
        start: The directory the bare specifier resolves from.

    Returns:
        The compiler JS path read from bin.tsc, or None when it fails.
    """
    try:
        proc = subprocess.run(
            ["node", "-e", "console.log(require.resolve('typescript/package.json'))"],
            cwd=str(start),
            capture_output=True,
            text=True,
            timeout=60,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if proc.returncode != 0:
        return None
    manifest_path = Path(proc.stdout.strip())
    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (ValueError, OSError):
        return None
    entry = data.get("bin", {}).get("tsc") if isinstance(data.get("bin"), dict) else None
    if not isinstance(entry, str) or not entry:
        return None
    return str(manifest_path.parent / entry)


def _tsc_version(compiler_js: str) -> str | None:
    """Read the version line of a TypeScript compiler entry.

    Args:
        compiler_js: The compiler JS path.

    Returns:
        The version string, or None when the compiler does not run.
    """
    try:
        proc = subprocess.run(
            ["node", compiler_js, "--version"],
            capture_output=True,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if proc.returncode != 0:
        return None
    match = re.search(r"Version (\d+\.\d+\.\d+)", proc.stdout)
    return match.group(1) if match else None


def _seeded_tsc_exit(compiler_js: str, scratch: Path) -> int | None:
    """Run a compiler with --noEmit on a scratch directory.

    Args:
        compiler_js: The compiler JS path.
        scratch: The directory holding a scratch tsconfig.

    Returns:
        The exit code, or None when the compiler does not run.
    """
    try:
        proc = subprocess.run(
            ["node", compiler_js, "--noEmit"],
            cwd=str(scratch),
            capture_output=True,
            text=True,
            timeout=300,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    return proc.returncode


def _make_seeded_scratch() -> Path:
    """Create a scratch directory with one TypeScript type error.

    Returns:
        The scratch directory. The caller removes it afterwards.
    """
    scratch = Path(tempfile.mkdtemp(prefix="p62-seeded-"))
    (scratch / "tsconfig.json").write_text(
        '{"compilerOptions": {"noEmit": true, "strict": true}, "include": ["bad.ts"]}\n',
        encoding="utf-8",
    )
    (scratch / "bad.ts").write_text(
        "const answer: number = 'not a number';\nconsole.log(answer);\n",
        encoding="utf-8",
    )
    return scratch


class P6ConfigTests(unittest.TestCase):
    """Guards for the P6.1 config package migration."""

    def test_config_row_fixed(self) -> None:
        """The config-tests row is fixed with equal titles and a failing subset."""
        row = _load_config_row(self)
        self.assertEqual(row.get("status"), "fixed")
        self.assertEqual(row.get("fix_class"), "parser-swap")
        self.assertEqual(row.get("task"), "P6.1")
        control, control_log = _row_side(self, row, "control")
        candidate, candidate_log = _row_side(self, row, "candidate")
        self.assertEqual(control.get("exit"), 0)
        self.assertEqual(candidate.get("exit"), 0)
        control_titles = control.get("titles")
        candidate_titles = candidate.get("titles")
        if not isinstance(control_titles, list) or not control_titles:
            self.fail("config-tests control titles are empty")
        if not isinstance(candidate_titles, list) or not candidate_titles:
            self.fail("config-tests candidate titles are empty")
        assert isinstance(control_titles, list)
        assert isinstance(candidate_titles, list)
        self.assertEqual(sorted(str(t) for t in candidate_titles), sorted(str(t) for t in control_titles))
        control_failing = control.get("failing")
        candidate_failing = candidate.get("failing")
        if not isinstance(control_failing, list) or not isinstance(candidate_failing, list):
            self.fail("config-tests failing lists are not lists")
        assert isinstance(control_failing, list)
        assert isinstance(candidate_failing, list)
        for name in candidate_failing:
            self.assertIn(name, control_failing)
        for side_log, titles in ((control_log, control_titles), (candidate_log, candidate_titles)):
            counts = _vitest_counts(side_log)
            if counts is None:
                self.fail("config-tests log holds no vitest count lines")
            assert counts is not None
            total = counts["tests_passed"] + counts["tests_failed"]
            self.assertEqual(len(titles), total)

    def test_config_class(self) -> None:
        """The guard class is parser-swap and no first-party file leaks the pin."""
        row = _load_config_row(self)
        if row.get("fix_class") == "none":
            self.fail("class none is refused: the row would pass on the pinned copy")
        self.assertEqual(row.get("fix_class"), "parser-swap")
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        try:
            proc = subprocess.run(
                [
                    "rg", "-l",
                    "--glob", "!node_modules/**",
                    "--glob", "!eslint/**",
                    "-e", "from ['\"]typescript['\"]",
                    "-e", "require(['\"]typescript['\"])",
                    CONFIG_IMPORTER,
                ],
                cwd=str(cand),
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the leak detector could not run: {exc}")
        if proc.returncode == 2:
            self.fail(f"the leak detector failed: {proc.stderr.strip()}")
        if proc.returncode == 0:
            self.fail(f"first-party files leak the pinned copy: {proc.stdout.strip().splitlines()}")

    def test_config_members_mapped(self) -> None:
        """Every guard member maps to a parser node type found in the type file."""
        row = _load_config_row(self)
        member_map = row.get("member_map")
        if not isinstance(member_map, dict) or not member_map:
            self.fail("config-tests row holds no member_map")
        assert isinstance(member_map, dict)
        guard_text = _read_text(_ctrl_dir() / CONFIG_GUARD_REL)
        if guard_text is None:
            self.fail(f"control guard file is missing: {CONFIG_GUARD_REL}")
        assert guard_text is not None
        expected = set(js_api_members(guard_text))
        self.assertEqual(set(member_map), expected)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        types_rel = row.get("parser_types")
        if not isinstance(types_rel, str) or not types_rel:
            self.fail("config-tests row holds no parser_types file")
        assert isinstance(types_rel, str)
        types_path = cand / types_rel
        if not types_path.is_file():
            self.fail(f"parser type file is missing: {types_path}")
        for member in expected:
            if member in NON_AST_MEMBERS:
                self.fail(f"member {member} needs the compiler; parser-swap is refused")
        for member, node_type in member_map.items():
            if not isinstance(node_type, str) or not node_type:
                self.fail(f"member {member} maps to no node type")
            try:
                proc = subprocess.run(
                    ["rg", "-F", "-c", "--", node_type, str(types_path)],
                    capture_output=True,
                    text=True,
                    timeout=120,
                )
            except (OSError, subprocess.SubprocessError) as exc:
                self.fail(f"the member detector could not run: {exc}")
            if proc.returncode == 2:
                self.fail(f"the member detector failed: {proc.stderr.strip()}")
            if proc.returncode != 0:
                self.fail(f"member {member} maps to a missing node type: {node_type}")

    def test_config_parity(self) -> None:
        """The parity corpus agrees on the control and on the candidate."""
        row = _load_config_row(self)
        parity = row.get("parity")
        if not isinstance(parity, dict):
            self.fail("config-tests row holds no parity map")
        assert isinstance(parity, dict)
        script_value = parity.get("script")
        if not isinstance(script_value, str) or not script_value.startswith(
            EVIDENCE6_REL + "/scripts/"
        ):
            self.fail("config-tests parity names no script under evidence/phase6/scripts/")
        assert isinstance(script_value, str)
        script_text = _read_text(REPO_ROOT / script_value)
        if script_text is None:
            self.fail(f"parity script is missing: {script_value}")
        assert script_text is not None
        if "console.error(" not in script_text:
            self.fail("parity corpus holds no console.error fixture")
        if "?." not in script_text:
            self.fail("parity corpus holds no optional-call fixture")
        for problem in _parity_script_problems(script_text, CONFIG_GUARD_REL):
            self.fail(f"parity script does not call the guard: {problem}")
        texts: list[str] = []
        for key in ("control_log", "candidate_log", "log"):
            value = parity.get(key)
            if isinstance(value, str) and value:
                text = _read_text(REPO_ROOT / value)
                if text is None:
                    self.fail(f"parity {key} is missing: {value}")
                assert text is not None
                texts.append(text)
        if not texts:
            self.fail("config-tests parity names no log")
        reference: tuple[int | None, int | None] | None = None
        recorded_ids: set[str] | None = None
        for text in texts:
            cases, total, agreed = _parse_parity_cases(text)
            for problem in _parity_count_problems(cases, total, agreed):
                self.fail(f"recorded parity run miscounts: {problem}")
            ids = {case_id for case_id, _, _, _ in cases}
            if recorded_ids is None:
                recorded_ids = ids
            elif recorded_ids != ids:
                self.fail("recorded parity logs name different cases")
            for problem in _parity_problems(cases):
                self.fail(f"recorded parity run is broken: {problem}")
            self.assertEqual(agreed, total)
            if reference is None:
                reference = (total, agreed)
            else:
                self.assertEqual((total, agreed), reference)
        ctrl = _ctrl_dir()
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        try:
            proc = subprocess.run(
                ["node", script_value, str(ctrl), str(cand)],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
                timeout=300,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the parity script could not run: {exc}")
        if proc.returncode != 0:
            self.fail(f"the parity script exits non-zero: {proc.stderr.strip()[-500:]}")
        cases, total, agreed = _parse_parity_cases(proc.stdout)
        for problem in _parity_count_problems(cases, total, agreed):
            self.fail(f"fresh parity run miscounts: {problem}")
        for problem in _parity_problems(cases):
            self.fail(f"fresh parity run is broken: {problem}")
        self.assertEqual(agreed, total)
        self.assertEqual((total, agreed), reference)
        if recorded_ids is not None:
            fresh_ids = {case_id for case_id, _, _, _ in cases}
            if fresh_ids != recorded_ids:
                self.fail("fresh parity run names other cases than the record")

    def test_config_declared(self) -> None:
        """oxc-parser 0.148.0 is an exact devDependency of the config package."""
        _load_config_row(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        manifest_text = _read_text(cand / CONFIG_MANIFEST_REL)
        if manifest_text is None:
            self.fail(f"candidate manifest is missing: {CONFIG_MANIFEST_REL}")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except json.JSONDecodeError as exc:
            self.fail(f"candidate manifest does not parse: {exc}")
        dev = manifest.get("devDependencies")
        if not isinstance(dev, dict) or dev.get("oxc-parser") != OXC_VERSION:
            self.fail("oxc-parser 0.148.0 is not an exact devDependency of config")
        deps = manifest.get("dependencies")
        if isinstance(deps, dict) and "oxc-parser" in deps:
            self.fail("oxc-parser belongs in devDependencies, not dependencies")
        lock_text = _read_text(cand / "pnpm-lock.yaml")
        if lock_text is None:
            self.fail("candidate lockfile is missing")
        assert lock_text is not None
        versions = _lock_importer_versions(lock_text, CONFIG_IMPORTER)
        if versions.get("oxc-parser") != OXC_VERSION:
            self.fail("the lock importer of config holds no oxc-parser 0.148.0")

    def test_config_pin_intact(self) -> None:
        """The host pin stays 5.9.3 while the app resolves the candidate 7.0.2."""
        row = _load_config_row(self)
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        entries = _gate_entries(self, record, "P6.1-res")
        dirs = set()
        for gate in entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            dirs.add(tree)
            if tree == str(cand) and _labeled_line_value(text, "RESOLVED_config_eslint=") != "5.9.3":
                self.fail(f"gate {gate.get('id')} log holds no pinned resolution")
        self.assertIn(str(cand), dirs)
        n1_entries = _gate_entries(self, record, "P6.1-n1")
        seen: set[str] = set()
        for gate in n1_entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen.add(tree)
        self.assertIn(str(cand), seen)
        self.assertIn(str(_ctrl_dir()), seen)
        n1 = row.get("n1")
        if not isinstance(n1, dict):
            self.fail("config-tests row holds no n1 map")
        assert isinstance(n1, dict)
        control_failing = n1.get("control_failing")
        candidate_failing = n1.get("candidate_failing")
        if not isinstance(control_failing, list) or not isinstance(candidate_failing, list):
            self.fail("config-tests n1 failing lists are not lists")
        assert isinstance(control_failing, list)
        assert isinstance(candidate_failing, list)
        for name in candidate_failing:
            self.assertIn(name, control_failing)
        eslint_dir = cand / CONFIG_ESLINT_REL
        version = _resolve_package_version(eslint_dir, "typescript")
        if version != "5.9.3":
            self.fail(f"the eslint host resolves typescript {version}, not 5.9.3")
        engine = _resolve_package_version(eslint_dir, "typescript-eslint")
        if engine != TSESLINT_VERSION:
            self.fail(f"the eslint host resolves typescript-eslint {engine}, not {TSESLINT_VERSION}")
        app_dir = cand / SCIENCE_APP_REL
        if _resolve_package_version(app_dir, "typescript") != "7.0.2":
            self.fail("apps/science-advantage does not resolve typescript 7.0.2")

    def test_config_no_types_script(self) -> None:
        """The config package keeps no check-types script and the record says so."""
        row = _load_config_row(self)
        packages = _load_record(self).get("packages")
        if not isinstance(packages, list):
            self.fail("package record holds no packages list")
        entry = next(
            (p for p in packages if isinstance(p, dict) and p.get("name") == "config"),
            None,
        )
        if entry is None:
            self.fail("package record holds no config packages entry")
        assert isinstance(entry, dict)
        if entry.get("check_types") != "absent":
            self.fail("package record does not mark config check-types absent")
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        manifest_text = _read_text(cand / CONFIG_MANIFEST_REL)
        if manifest_text is None:
            self.fail(f"candidate manifest is missing: {CONFIG_MANIFEST_REL}")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except json.JSONDecodeError as exc:
            self.fail(f"candidate manifest does not parse: {exc}")
        scripts = manifest.get("scripts", {})
        if isinstance(scripts, dict) and "check-types" in scripts:
            self.fail("the config manifest gains a check-types script")

    def test_p61_patch_scope(self) -> None:
        """The P6-1 patch touches only packages/config and its lock entry."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-1-*.patch"))
        if not exports:
            self.fail(f"P6-1 patch export is missing: {patches_dir}/P6-1-*.patch")
        if len(exports) != 1:
            self.fail(f"P6-1 patch export names more than one file: {exports}")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-1 patch export is unreadable: {exports[0]}")
        assert text is not None
        record = _load_record(self)
        commits = record.get("candidate", {}).get("task_commits", [])
        if not isinstance(commits, list) or len(commits) < 2:
            self.fail("package record names no P6.1 task commit")
        fix = commits[1]
        code, output = _tree_git(cand, ["show", "--format=", fix])
        if code != 0:
            self.fail(f"the P6.1 commit could not be read: {output.strip()}")
        for problem in _hunk_problems(_patch_hunks(text), _patch_hunks(output)):
            self.fail(f"the P6-1 patch export differs from the tree: {problem}")
        for path, _ in _patch_hunks(text):
            if path == "pnpm-lock.yaml" or path.startswith("packages/config/"):
                continue
            self.fail(f"the P6-1 patch touches an out-of-scope path: {path}")
        lock_hunks = [block for block in text.split("diff --git ") if "pnpm-lock.yaml" in block.split("\n", 1)[0]]
        for block in lock_hunks:
            added = [line for line in block.splitlines() if line.startswith("+") and not line.startswith("+++")]
            for line in added:
                key = re.fullmatch(r"\+  ([^ :@][^:]*@[^:]+):", line)
                if key:
                    self.fail(f"the P6-1 lock hunk adds a package key: {key.group(1)}")
            for index, line in enumerate(added):
                version = re.fullmatch(r"\+        version: ([^\s]+)", line)
                if version and index >= 2 and added[index - 2].strip() == "oxc-parser:":
                    self.assertEqual(version.group(1), OXC_VERSION)

    def test_p61_no_escape(self) -> None:
        """The P6-1 patch adds no type-safety escape."""
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-1-*.patch"))
        if not exports:
            self.fail(f"P6-1 patch export is missing: {patches_dir}/P6-1-*.patch")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-1 patch export is unreadable: {exports[0]}")
        assert text is not None
        hits = escape_added(text)
        if hits:
            self.fail(f"the P6-1 patch adds an escape: {hits[0]}")

    def test_p61_gates(self) -> None:
        """The P6.1 gates cover tests, resolution, parity, and N1 on both trees."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        tests_entries = _gate_entries(self, record, "P6.1-tests")
        tests_dirs = set()
        for gate in tests_entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            tests_dirs.add(tree)
            if _vitest_counts(text) is None:
                self.fail(f"gate {gate.get('id')} log holds no vitest count lines")
        self.assertEqual(tests_dirs, {ctrl, cand_dir})
        res_entries = _gate_entries(self, record, "P6.1-res")
        for gate in res_entries:
            text = _gate_log(self, gate, cand_dir)
            if _labeled_line_value(text, "RESOLVED_config_eslint=") != "5.9.3":
                self.fail(f"gate {gate.get('id')} log holds no pinned resolution")
        parity_entries = _gate_entries(self, record, "P6.1-parity")
        for gate in parity_entries:
            text = _gate_log(self, gate, "")
            cases, total, agreed = _parse_parity_cases(text)
            if total is None or agreed != total:
                self.fail(f"gate {gate.get('id')} log holds no agreeing parity totals")
            for problem in _parity_problems(cases):
                self.fail(f"gate {gate.get('id')} parity run is broken: {problem}")
        n1_entries = _gate_entries(self, record, "P6.1-n1")
        n1_dirs = set()
        for gate in n1_entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            n1_dirs.add(tree)
        self.assertEqual(n1_dirs, {ctrl, cand_dir})


def _load_ai_row(test: unittest.TestCase) -> dict[str, Any]:
    """Load the ai-tests row of the package record.

    Args:
        test: The calling test case.

    Returns:
        The row map.
    """
    record = _load_record(test)
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("package record holds no rows list; P6.2 Green adds it")
    for row in rows:
        if isinstance(row, dict) and row.get("id") == "ai-tests":
            assert isinstance(row, dict)
            return row
    test.fail("package record holds no ai-tests row; P6.2 Green adds it")
    raise AssertionError("unreachable")


def _ai_side_titles(
    test: unittest.TestCase, row: dict[str, Any], side: str
) -> tuple[list[Any], list[Any], str]:
    """Load one ai row side and return its titles, failing names, and log.

    Args:
        test: The calling test case.
        row: The ai-tests row.
        side: Either control or candidate.

    Returns:
        The titles list, the failing list, and the log text.
    """
    side_map, log_text = _row_side(test, row, side)
    titles = side_map.get("titles")
    failing = side_map.get("failing")
    if not isinstance(titles, list) or not titles:
        test.fail(f"ai-tests {side} titles are empty")
    if not isinstance(failing, list):
        test.fail(f"ai-tests {side} failing list is not a list")
    assert isinstance(titles, list)
    assert isinstance(failing, list)
    counts = _vitest_counts(log_text)
    if counts is None:
        test.fail(f"ai-tests {side} log holds no vitest count lines")
    assert counts is not None
    total = counts["tests_passed"] + counts["tests_failed"]
    if len(titles) != total:
        test.fail(f"ai-tests {side} titles do not match the log counts")
    return titles, failing, log_text


def _be_p62_log_facts(text: str) -> dict[str, Any]:
    """Parse one ai suite log for the BE-P6-2 exception facts.

    Args:
        text: The gate log text.

    Returns:
        The FAIL lines, the identifier count, the vitest counts, and whether
        the phase-0-setup file passed.
    """
    fails: list[str] = []
    for line in text.splitlines():
        match = re.match(r"^ FAIL\s+(.+)$", line.rstrip())
        if match:
            fails.append(match.group(1).strip())
    identifier: int | None = None
    for line in text.splitlines():
        match = re.match(BE_ID_PATTERN, line.strip())
        if match:
            identifier = int(match.group(1))
            break
    return {
        "fails": fails,
        "id_n": identifier,
        "counts": _vitest_counts(text),
        "phase0_passed": re.search(BE_TASK4_FILE_RE, text, re.M) is not None,
    }


def _be_p62_exception_problems(
    ctrl: dict[str, Any],
    cand: dict[str, Any],
    debt_identical: bool,
    task4_passed: bool,
) -> list[str]:
    """Check the BE-P6-2 pass rule against two parsed suite logs.

    Args:
        ctrl: The control log facts.
        cand: The candidate log facts.
        debt_identical: Whether measure/tech-debt.md is byte-identical in
            both trees.
        task4_passed: Whether the Task 4 build smoke test is in the
            candidate passed set.

    Returns:
        One problem per broken condition. An empty list admits the exit 1.
    """
    problems: list[str] = []
    if ctrl["fails"] != [BE_FAIL_LINE]:
        problems.append("BE-P6-2 control failing set is not the cap test alone")
    if cand["fails"] != [BE_FAIL_LINE]:
        problems.append("BE-P6-2 candidate failing set is not the cap test alone")
    if ctrl["id_n"] is None or cand["id_n"] is None:
        problems.append("BE-P6-2 identifier line is missing on a tree")
    elif ctrl["id_n"] != cand["id_n"]:
        problems.append("BE-P6-2 identifier counts differ between the trees")
    if not debt_identical:
        problems.append("BE-P6-2 tech-debt.md differs between the trees")
    for side_name, facts in (("control", ctrl), ("candidate", cand)):
        counts = facts["counts"]
        if not isinstance(counts, dict):
            problems.append(f"BE-P6-2 {side_name} log holds no vitest count lines")
            continue
        if counts.get("tests_failed") != 1:
            problems.append(f"BE-P6-2 {side_name} failed count is not 1")
        if not isinstance(counts.get("tests_passed"), int) or counts["tests_passed"] < 1:
            problems.append(f"BE-P6-2 {side_name} passed count is below 1")
    if not task4_passed:
        problems.append("BE-P6-2 Task 4 build smoke test is not in the passed set")
    return problems


def _vitest_failed_names(log_text: str) -> list[str]:
    """Read the failing test names of a vitest log.

    Args:
        log_text: The gate log text.

    Returns:
        The stripped FAIL lines without the FAIL marker.
    """
    names: list[str] = []
    for line in log_text.splitlines():
        match = re.match(r"^ FAIL\s+(.+)$", line.rstrip())
        if match:
            names.append(match.group(1).strip())
    return names


def _canon_test_name(raw: str) -> str:
    """Normalize one failing-test name into the canonical file::name key.

    Args:
        raw: A FAIL line name in file > describe > test form, or the
            file::describe test form of the record (which may keep a
            " > " separator and a packages/ prefix).

    Returns:
        The file::describe test key with single spaces and no
        packages/<package>/ prefix.    """
    text = " ".join(str(raw).strip().split())
    text = re.sub(r"^packages/[^/]+/", "", text)
    if "::" in text:
        file_part, _, rest = text.partition("::")
        rest = " ".join(rest.replace(" > ", " ").split())
        return file_part.strip() + "::" + rest
    parts = [part.strip() for part in text.split(" > ")]
    if len(parts) >= 2 and parts[0].endswith((".test.ts", ".test.tsx", ".test.js", ".test.mjs")):
        return parts[0] + "::" + " ".join(parts[1:])
    return text


def _n3_control_failing(test: unittest.TestCase) -> list[str]:
    """Read the Phase 5 N3 control failing set from its gate record.

    Args:
        test: The calling test case.

    Returns:
        The recorded failing names in canonical form.
    """
    path = REPO_ROOT / "measure" / "archive" / TRACK_ID / "evidence" / "phase5" / "control-gates.json"
    text = _read_text(path)
    if text is None:
        test.fail(f"Phase 5 control gate record is missing: {path}")
    assert text is not None
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"Phase 5 control gate record does not parse: {exc}")
    assert isinstance(record, dict)
    gates = record.get("gates")
    if not isinstance(gates, list):
        test.fail("Phase 5 control gate record holds no gates list")
    assert isinstance(gates, list)
    for gate in gates:
        if isinstance(gate, dict) and gate.get("id") == "N3":
            failing = gate.get("failing_tests")
            if not isinstance(failing, list) or not failing:
                test.fail("Phase 5 N3 gate holds no failing test list")
            assert isinstance(failing, list)
            names = [n for n in failing if isinstance(n, str)]
            if len(names) != len(failing):
                test.fail("Phase 5 N3 failing list holds a non-name entry")
            return names
    test.fail("Phase 5 control gate record holds no N3 gate")
    raise AssertionError("unreachable")


def _root_name_problems(
    ctrl: set[str], cand: set[str], n3: set[str], allowed: set[str]
) -> list[str]:
    """Check the root adversarial failing sets against the N3 control set.

    Args:
        ctrl: The canonical control failing names.
        cand: The canonical candidate failing names.
        n3: The canonical Phase 5 N3 control failing names.
        allowed: The canonical N3 allowance names.

    Returns:
        One problem per broken rule. An empty list admits the run.
    """
    problems: list[str] = []
    if ctrl != n3:
        for name in sorted(ctrl - n3):
            problems.append(f"control failure is not in the Phase 5 N3 set: {name}")
        for name in sorted(n3 - ctrl):
            problems.append(f"Phase 5 N3 failure is missing from the control: {name}")
    extra = cand - ctrl
    if not extra <= allowed:
        for name in sorted(extra - allowed):
            problems.append(f"candidate failure is not allowed: {name}")
    for name in sorted(ctrl - cand):
        problems.append(f"control failure is missing from the candidate: {name}")
    return problems


def _resolve_aliased_version(start: Path, spec: str) -> str | None:
    """Resolve an aliased package by its installed directory name.

    Args:
        start: The directory the bare specifier resolves from.
        spec: The alias name, such as typescript5.

    Returns:
        The installed version when the resolved directory is named for
        the alias, otherwise None. The package inside may carry the
        original name (for example typescript), so the directory name,
        not the inner name, decides.
    """
    try:
        proc = subprocess.run(
            ["node", "-e", "console.log(require.resolve(process.argv[1]))", spec + "/package.json"],
            cwd=str(start),
            capture_output=True,
            text=True,
            timeout=60,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if proc.returncode != 0:
        return None
    manifest_path = Path(proc.stdout.strip())
    if manifest_path.parent.name != spec:
        return None
    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (ValueError, OSError):
        return None
    version = data.get("version")
    return str(version) if isinstance(version, str) else None


def _be_p63_facts(text: str) -> dict[str, Any]:
    """Parse one architecture-enforcement suite log for the BE-P6-3 facts.

    Args:
        text: The gate log text.

    Returns:
        The canonical failing names, the failure lines, the vitest counts,
        and whether the cost test file passed.
    """
    fails = [_canon_test_name(n) for n in _vitest_failed_names(text)]
    lines = [line.strip() for line in text.splitlines() if line.strip() == AE_BE3_LINE]
    counts = _vitest_counts(text)
    passed_cost = bool(re.search(r"^\s*✓\s*\S*architecture-analyzer-cost\.test\.ts", text, re.M))
    passed_pin = bool(re.search(r"^\s*✓\s*\S*architecture-ci-input-pin\.test\.ts", text, re.M))
    return {
        "fails": fails,
        "id_lines": lines,
        "counts": counts,
        "passed_cost": passed_cost,
        "passed_pin": passed_pin,
    }


def _be_p63_exception_problems(
    ctrl: dict[str, Any], cand: dict[str, Any]
) -> list[str]:
    """Check the BE-P6-3 pass rule against two parsed suite logs.

    Args:
        ctrl: The control log facts.
        cand: The candidate log facts.

    Returns:
        One problem per broken condition. An empty list admits the exit 1.
    """
    problems: list[str] = []
    allowed = {_canon_test_name(AE_BE1_RAW), _canon_test_name(AE_BE3_RAW)}
    for side_name, facts in (("control", ctrl), ("candidate", cand)):
        for name in facts["fails"]:
            if name not in allowed:
                problems.append(f"BE-P6-3 {side_name} failure is not a baseline exception: {name}")
    if set(ctrl["fails"]) != set(cand["fails"]):
        problems.append("BE-P6-3 failing sets differ between the trees")
    for facts in (ctrl, cand):
        counts = facts["counts"]
        if not isinstance(counts, dict):
            problems.append("BE-P6-3 log holds no vitest count lines")
            continue
        if counts.get("tests_failed", 0) != len(set(facts["fails"])):
            problems.append("BE-P6-3 failed count does not match the failing set")
        if not isinstance(counts.get("tests_passed"), int) or counts["tests_passed"] < 1:
            problems.append("BE-P6-3 passed count is below 1")
    if ctrl["id_lines"] != cand["id_lines"] or not ctrl["id_lines"]:
        problems.append("BE-P6-3 failure line differs between the trees or is missing")
    if not cand.get("passed_cost"):
        problems.append("BE-P6-3 cost test is missing from the candidate passed set")
    if not cand.get("passed_pin"):
        problems.append("BE-P6-3 pin tests are missing from the candidate passed set")
    return problems


def _log_gate_id(text: str) -> str | None:
    """Read the GATE id line of a gate log.

    Args:
        text: The gate log text.

    Returns:
        The GATE= value, or None when the log names no gate.
    """
    return _labeled_line_value(text, "GATE=")


def _gate_log_matches_id(record_id: str, text: str) -> bool:
    """Check a gate log against its record id, accepting the g60 ids.

    Args:
        record_id: The gate id from the package record.
        text: The gate log text.

    Returns:
        True when the log names the record id, or when the record id is a
        P6.6-g60-* refresh id and the log names any Phase 6 gate.
    """
    gate_id = _log_gate_id(text)
    if gate_id is None:
        return False
    if gate_id == record_id:
        return True
    return record_id.startswith("P6.6-g60-") and gate_id.startswith("P6.6-")


def _gate_entries_for_prefix(
    test: unittest.TestCase, record: dict[str, Any], prefix: str
) -> list[dict[str, Any]]:
    """Collect the gate entries whose id starts with a prefix.

    Args:
        test: The calling test case.
        record: The package record.
        prefix: The gate id prefix.

    Returns:
        The matching gate maps. Fails when none match.
    """
    gates = record.get("gates")
    if not isinstance(gates, list):
        test.fail("package record holds no gates list")
    assert isinstance(gates, list)
    entries = [
        gate for gate in gates
        if isinstance(gate, dict) and str(gate.get("id", "")).startswith(prefix)
    ]
    if not entries:
        test.fail(f"package record holds no {prefix} gate entry")
    return entries


def _watch_entries(test: unittest.TestCase, record: dict[str, Any]) -> list[dict[str, Any]]:
    """Return the two watch_dts owner entries, or fail the calling test.

    Args:
        test: The calling test case.
        record: The package record.

    Returns:
        The owner entries for packages/utils and packages/ui, in that order.
    """
    owner = record.get("owner_items")
    items: Any = None
    if isinstance(owner, dict):
        items = owner.get("watch_dts")
    elif isinstance(owner, list):
        items = owner
    if not isinstance(items, list) or not items:
        test.fail("package record holds no watch_dts owner item; P6.7 Green adds it")
    assert isinstance(items, list)
    by_pkg: dict[str, dict[str, Any]] = {}
    for entry in items:
        if isinstance(entry, dict) and isinstance(entry.get("package"), str):
            by_pkg.setdefault(str(entry["package"]), entry)
    missing = [pkg for pkg in WATCH_PACKAGES if pkg not in by_pkg]
    if missing:
        test.fail(f"watch_dts owner item misses packages: {', '.join(missing)}")
    return [by_pkg[pkg] for pkg in WATCH_PACKAGES]


def _watch_entry_problems(
    entry: dict[str, Any], dev_script: str, has_dev_dts: bool
) -> list[str]:
    """Check one watch_dts owner entry against its live dev scripts.

    Args:
        entry: The owner entry with status, owner_phase, and reason.
        dev_script: The live dev script text of the package.
        has_dev_dts: Whether the live manifest keeps a dev:dts script.

    Returns:
        One problem per broken condition. An empty list admits the entry.
    """
    problems: list[str] = []
    status = entry.get("status")
    if status == "folded":
        for token in ("--watch", "--onSuccess", "tsc"):
            if token not in dev_script:
                problems.append(f"folded dev script holds no {token}")
        if has_dev_dts:
            problems.append("folded package keeps a dev:dts script")
    elif status == "deferred":
        if entry.get("owner_phase") != "phase-9":
            problems.append("deferred watch row names no phase-9 owner")
        reason = entry.get("reason")
        if not isinstance(reason, str) or not reason:
            problems.append("deferred watch row names no reason")
    else:
        problems.append(f"watch row status is neither folded nor deferred: {status!r}")
    if entry.get("owner_phase") == "phase-6":
        problems.append("watch row defers to phase-6; the phase cannot defer to itself")
    return problems


def _watch_probe_problems(text: str) -> list[str]:
    """Check the P6.7 probe log labels.

    Args:
        text: The probe log text.

    Returns:
        One problem per broken condition. An empty list admits the probe.
    """
    problems: list[str] = []
    fold = _labeled_int(text, "WATCH_FOLD_OK=")
    if fold is None:
        problems.append("probe log holds no WATCH_FOLD_OK line")
        return problems
    if fold == 1:
        for pkg in ("utils", "ui"):
            if _labeled_int(text, f"WATCH_DECL_{pkg}=") != 1:
                problems.append(f"probe log shows no declaration emit for {pkg}")
    elif fold != 0:
        problems.append("probe log WATCH_FOLD_OK is neither 0 nor 1")
    return problems


def _load_closeout(test: unittest.TestCase) -> dict[str, Any]:
    """Load the Phase 6 closeout record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed closeout record.
    """
    path = _track_dir() / "evidence" / "phase6" / CLOSEOUT_RECORD_NAME
    text = _read_text(path)
    if text is None:
        test.fail(f"Phase 6 closeout record is missing: {path}")
        raise AssertionError("unreachable")
    assert text is not None
    try:
        record = json.loads(text)
    except ValueError:
        test.fail("Phase 6 closeout record does not parse")
        raise AssertionError("unreachable")
    assert isinstance(record, dict)
    if record.get("schema_version") != "p6-closeout-1":
        test.fail("Phase 6 closeout record holds a wrong schema version")
    if record.get("phase_base_sha") != _phase_base():
        test.fail("Phase 6 closeout record names another phase base")
    return record


def _closeout_gate_log(
    test: unittest.TestCase,
    gate: dict[str, Any],
    tree_dir: str,
    allowed_exits: tuple[int, ...] = (0,),
) -> str:
    """Load and check one closeout gate log.

    Args:
        test: The calling test case.
        gate: The gate map with id, log, exit, start_epoch, and tree_dir.
        tree_dir: The expected TREE_DIR value.
        allowed_exits: The accepted exit codes.

    Returns:
        The log text.
    """
    gate_id = gate.get("id", "?")
    if gate.get("exit") not in allowed_exits:
        test.fail(f"closeout gate {gate_id} has an unaccepted exit")
    log_value = gate.get("log")
    if not isinstance(log_value, str) or not log_value:
        test.fail(f"closeout gate {gate_id} holds no log path")
        raise AssertionError("unreachable")
    assert isinstance(log_value, str)
    text = _read_text(REPO_ROOT / log_value)
    if text is None:
        test.fail(f"closeout gate {gate_id} log is missing: {log_value}")
        raise AssertionError("unreachable")
    assert text is not None
    if _labeled_line_value(text, "TREE_DIR=") != tree_dir:
        test.fail(f"closeout gate {gate_id} log names another tree")
    if _labeled_int(text, "START_EPOCH=") is None:
        test.fail(f"closeout gate {gate_id} log holds no START_EPOCH line")
    raw_exit = _labeled_int(text, "EXIT=")
    if raw_exit is None:
        test.fail(f"closeout gate {gate_id} log holds no EXIT line")
        raise AssertionError("unreachable")
    assert raw_exit is not None
    if raw_exit != gate.get("exit"):
        test.fail(f"closeout gate {gate_id} record exit differs from its log")
    start = gate.get("start_epoch")
    logged_start = _labeled_int(text, "START_EPOCH=")
    if isinstance(start, int) and logged_start != start:
        test.fail(f"closeout gate {gate_id} record start differs from its log")
    return text


def _shell_code_words(script_text: str) -> list[str]:
    """Split shell text into words, stripping comments outside quotes.

    Args:
        script_text: The shell script text.

    Returns:
        The words of the code with each `#` comment removed. A `#` inside
        single or double quotes stays part of the word.
    """
    stripped: list[str] = []
    for line in script_text.splitlines():
        out: list[str] = []
        quote: str | None = None
        for ch in line:
            if quote is not None:
                out.append(ch)
                if ch == quote:
                    quote = None
            elif ch in ("'", '"'):
                quote = ch
                out.append(ch)
            elif ch == "#":
                break
            else:
                out.append(ch)
        stripped.append("".join(out))
    return shlex.split("\n".join(stripped), comments=False, posix=True)


def _unittest_arg_problems(script_text: str, required_arg: str) -> list[str]:
    """Check that a shell script passes an argument to python3 -m unittest.

    Args:
        script_text: The shell script text.
        required_arg: The unittest argument that must be present.

    Returns:
        One problem per broken rule. An empty list admits the script. A
        comment naming the argument does not count; only a real argument
        of the unittest invocation does.
    """
    try:
        words = _shell_code_words(script_text)
    except ValueError as exc:
        return [f"closeout command script does not parse: {exc}"]
    for i in range(len(words) - 2):
        if words[i] == "python3" and words[i + 1] == "-m" and words[i + 2] == "unittest":
            if required_arg in words[i + 3 :]:
                return []
            return [f"closeout command omits {required_arg} as a unittest argument"]
    return ["closeout command script holds no python3 -m unittest invocation"]


def _module_test_names() -> list[str]:
    """List every test method of this module, by class and name.

    Returns:
        The sorted Class.test names defined in this module. The count equals
        the Ran total of a full-module run.
    """
    names: list[str] = []
    for obj in list(globals().values()):
        if (
            isinstance(obj, type)
            and issubclass(obj, unittest.TestCase)
            and obj is not unittest.TestCase
        ):
            for name in vars(obj):
                if name.startswith("test_") and callable(getattr(obj, name)):
                    names.append(f"{obj.__name__}.{name}")
    return sorted(names)


def _closeout_not_run_problems(not_run: Any) -> list[str]:
    """Check the closeout not_run list against the strategy allowance.

    Args:
        not_run: The raw not_run value of the closeout record.

    Returns:
        One problem per unallowed entry. An empty list admits the record.
    """
    if not isinstance(not_run, list):
        return ["closeout record holds no not_run list"]
    problems: list[str] = []
    for entry in not_run:
        text = str(entry)
        if "N4" not in text and "N6" not in text:
            problems.append(f"closeout step not run without allowance: {text[:80]}")
    return problems


def _p67_task_commit(test: unittest.TestCase, record: dict[str, Any]) -> tuple[str, str]:
    """Return the P6.6 and P6.7 task commits, or fail the calling test.

    Args:
        test: The calling test case.
        record: The package record.

    Returns:
        The (parent, fix) commit pair.
    """
    candidate = record.get("candidate")
    if not isinstance(candidate, dict):
        test.fail("package record holds no candidate map")
    assert isinstance(candidate, dict)
    commits = candidate.get("task_commits")
    if not isinstance(commits, list) or len(commits) < 8:
        test.fail("package record names no P6.7 task commit")
    assert isinstance(commits, list)
    parent, fix = commits[6], commits[7]
    if not isinstance(parent, str) or not isinstance(fix, str):
        test.fail("package record names a bad P6.7 task commit")
    assert isinstance(parent, str) and isinstance(fix, str)
    return parent, fix


def _resolve_src_import(from_file: str, spec: str) -> str | None:
    """Resolve a relative import to a src-relative TypeScript path.

    Args:
        from_file: The importing file, src-relative with posix separators.
        spec: The relative import specifier.

    Returns:
        The resolved src-relative path, or None when it has no TS form.
    """
    import posixpath

    base = posixpath.normpath(posixpath.join(posixpath.dirname(from_file), spec))
    if base.endswith(".js"):
        base = base[: -len(".js")] + ".ts"
    elif base.endswith(".jsx"):
        base = base[: -len(".jsx")] + ".tsx"
    for candidate in (base, base + ".ts", base + ".tsx", base + "/index.ts", base + "/index.tsx"):
        if not candidate.startswith(".."):
            return candidate
    return None


def _is_test_file(path: str) -> bool:
    """Decide whether a src-relative path is a test file.

    Args:
        path: The src-relative path.

    Returns:
        True for test files and files under test folders.
    """
    return (
        path.endswith(".test.ts")
        or path.endswith(".test.tsx")
        or path.endswith(".spec.ts")
        or path.endswith(".spec.tsx")
        or "/__tests__/" in path
        or path.startswith("__tests__/")
    )


def _esbuild_kind_for(targets: list[str], import_map: dict[str, list[str]]) -> str:
    """Decide the manifest kind from the exports closure.

    Args:
        targets: The src-relative entry files of the exports map.
        import_map: The src-relative file to imported src-relative file map.

    Returns:
        dependencies when the closure reaches print/sync.ts, else
        devDependencies.
    """
    seen: set[str] = set(targets)
    queue = [t for t in targets if not _is_test_file(t)]
    reached: set[str] = set()
    while queue:
        current = queue.pop()
        if current in reached:
            continue
        reached.add(current)
        for imported in import_map.get(current, []):
            if imported not in seen and not _is_test_file(imported):
                seen.add(imported)
                queue.append(imported)
    if DOMAIN_SRC_PREFIX in reached:
        return "dependencies"
    return "devDependencies"


def _domain_src_closure(pkg_dir: Path) -> tuple[list[str], dict[str, list[str]]]:
    """Build the exports closure inputs of the domain package.

    Args:
        pkg_dir: The package directory.

    Returns:
        The entry files and the relative import map of non-test sources.
    """
    try:
        manifest = json.loads((pkg_dir / "package.json").read_text(encoding="utf-8"))
    except (ValueError, OSError):
        return [], {}
    targets: list[str] = []
    exports = manifest.get("exports", {})
    if isinstance(exports, dict):
        for target in exports.values():
            entry = target if isinstance(target, str) else (target.get("import") if isinstance(target, dict) else None)
            if not isinstance(entry, str) or not entry.startswith("./"):
                continue
            rest = entry[2:]
            if rest.startswith("dist/"):
                rest = "src/" + rest[len("dist/") :]
            if rest.endswith(".js"):
                rest = rest[: -len(".js")] + ".ts"
            elif rest.endswith(".jsx"):
                rest = rest[: -len(".jsx")] + ".tsx"
            elif rest.endswith(".d.ts"):
                rest = rest[: -len(".d.ts")] + ".ts"
            targets.append(rest)
    import_map: dict[str, list[str]] = {}
    for path in sorted((pkg_dir / "src").rglob("*.ts")):
        try:
            rel = path.relative_to(pkg_dir).as_posix()
        except ValueError:
            continue
        if _is_test_file(rel):
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except OSError:
            continue
        imports: list[str] = []
        for match in re.finditer(
            r"(?:import|export)[^'\"]*?from\s*['\"](\.[^'\"]+)['\"]"
            r"|import\s*\(\s*['\"](\.[^'\"]+)['\"]"
            r"|require\(\s*['\"](\.[^'\"]+)['\"]",
            text,
        ):
            spec = match.group(1) or match.group(2) or match.group(3)
            resolved = _resolve_src_import(rel, spec)
            if resolved is not None:
                imports.append(resolved)
        import_map[rel] = imports
    return targets, import_map


class P6AiTests(unittest.TestCase):
    """Guards for the P6.2 ai package lookup migration."""

    def test_ai_row_fixed(self) -> None:
        """The ai-tests row is fixed with the lookup class and exit 0 both trees."""
        row = _load_ai_row(self)
        self.assertEqual(row.get("status"), "fixed")
        self.assertEqual(row.get("fix_class"), AI_LOOKUP_CLASS)
        self.assertEqual(row.get("task"), "P6.2")

    def test_ai_lookup(self) -> None:
        """The Task 4 lookup reads bin.tsc from typescript/package.json."""
        _load_ai_row(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        text = _read_text(cand / AI_GUARD_REL)
        if text is None:
            self.fail(f"candidate guard file is missing: {AI_GUARD_REL}")
        assert text is not None
        if '"typescript/bin/tsc"' in text or "'typescript/bin/tsc'" in text:
            self.fail("the Task 4 lookup still reads the unexported subpath")
        if "typescript/package.json" not in text:
            self.fail("the Task 4 lookup does not read typescript/package.json")
        if "bin.tsc" not in text and '"tsc"' not in text:
            self.fail("the Task 4 lookup does not read the bin.tsc entry")
        for keeper in ("execFile", "--noEmit", "PKG_ROOT", "toBe(0)"):
            if keeper not in text:
                self.fail(f"the Task 4 lookup drops its gate: {keeper}")

    def test_ai_compiler_is_tree_root(self) -> None:
        """The package-map lookup resolves to the root compiler of each tree."""
        _load_ai_row(self)
        ctrl = _ctrl_dir()
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        control_entry = _tree_tsc_entry(ctrl / AI_TESTS_DIR_REL)
        if control_entry is None:
            self.fail("control compiler does not resolve through the package map")
        candidate_entry = _tree_tsc_entry(cand / AI_TESTS_DIR_REL)
        if candidate_entry is None:
            self.fail("candidate compiler does not resolve through the package map")
        assert control_entry is not None
        assert candidate_entry is not None
        self.assertEqual(_tsc_version(control_entry), "5.9.3")
        self.assertEqual(_tsc_version(candidate_entry), "7.0.2")

    def test_ai_seeded_error(self) -> None:
        """A seeded type error exits non-zero through the same lookup on both trees."""
        row = _load_ai_row(self)
        seeded = row.get("seeded")
        if not isinstance(seeded, dict):
            self.fail("ai-tests row holds no seeded map")
        assert isinstance(seeded, dict)
        ctrl = _ctrl_dir()
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        trees = {"control": (ctrl, "5.9.3"), "candidate": (cand, "7.0.2")}
        for side, (tree, version) in trees.items():
            log_value = seeded.get(f"{side}_log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"ai-tests seeded holds no {side} log")
            path = REPO_ROOT / log_value
            text = _read_text(path)
            if text is None:
                self.fail(f"ai-tests seeded {side} log is missing: {path}")
            assert text is not None
            if _labeled_line_value(text, "AI_TSC_VERSION=") != f"Version {version}":
                self.fail(f"ai-tests seeded {side} log names another compiler")
            if _labeled_int(text, "SEEDED_TSC_EXIT=") in (None, 0):
                self.fail(f"ai-tests seeded {side} log shows a passing error file")
            entry = _tree_tsc_entry(tree / AI_TESTS_DIR_REL)
            if entry is None:
                self.fail(f"the {side} compiler does not resolve")
            assert entry is not None
            scratch = _make_seeded_scratch()
            try:
                fresh_exit = _seeded_tsc_exit(entry, scratch)
                fresh_version = _tsc_version(entry)
            finally:
                import shutil

                shutil.rmtree(scratch, ignore_errors=True)
            if fresh_exit in (None, 0):
                self.fail(f"the {side} scratch error file exits green")
            if fresh_version != version:
                self.fail(f"the {side} scratch run uses another compiler")
            if _labeled_line_value(text, "TREE_DIR=") != str(tree):
                self.fail(f"ai-tests seeded {side} log names another tree")

    def test_ai_types_and_tests(self) -> None:
        """Types are clean and the candidate failures stay inside the control set.

        A non-zero suite exit passes only under BE-P6-2, read from the raw
        logs: one identical cap-test failure with the same identifier count
        on both trees, and the Task 4 smoke test in the passed set.
        """
        row = _load_ai_row(self)
        types = row.get("types")
        if not isinstance(types, dict):
            self.fail("ai-tests row holds no types map")
        assert isinstance(types, dict)
        for side in ("control", "candidate"):
            log_value = types.get(f"{side}_log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"ai-tests types holds no {side} log")
            path = REPO_ROOT / log_value
            text = _read_text(path)
            if text is None:
                self.fail(f"ai-tests types {side} log is missing: {path}")
            assert text is not None
            if _labeled_int(text, "TYPES_EXIT=") != 0:
                self.fail(f"ai-tests types {side} exit is not 0")
            if _labeled_int(text, "DIAGNOSTICS=") != 0:
                self.fail(f"ai-tests types {side} diagnostics are not 0")
        control_map = row.get("control")
        candidate_map = row.get("candidate")
        if not isinstance(control_map, dict) or not isinstance(candidate_map, dict):
            self.fail("ai-tests row holds no control and candidate maps")
        assert isinstance(control_map, dict)
        assert isinstance(candidate_map, dict)
        control_exit = control_map.get("exit")
        candidate_exit = candidate_map.get("exit")
        if control_exit not in (0, 1) or candidate_exit not in (0, 1):
            self.fail("ai-tests exits are not 0 or 1")
        control_titles, control_failing, control_log = _ai_side_titles(self, row, "control")
        candidate_titles, candidate_failing, candidate_log = _ai_side_titles(self, row, "candidate")
        self.assertEqual(
            sorted(str(t) for t in candidate_titles),
            sorted(str(t) for t in control_titles),
        )
        for name in candidate_failing:
            self.assertIn(name, control_failing)
        task4 = [t for t in candidate_titles if AI_TASK4_MARKER in str(t)]
        if not task4:
            self.fail("the Task 4 build smoke test is missing from the candidate titles")
        for name in candidate_failing:
            self.assertNotIn(AI_TASK4_MARKER, str(name))
        if control_exit == 0 and candidate_exit == 0:
            return
        if control_exit != 1 or candidate_exit != 1:
            self.fail("ai-tests trees differ in exit; BE-P6-2 needs both non-zero")
        ctrl_debt = _read_text(_ctrl_dir() / TECH_DEBT_REL)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        cand_debt = _read_text(cand / TECH_DEBT_REL)
        if ctrl_debt is None or cand_debt is None:
            self.fail("BE-P6-2 tech-debt.md is missing in a tree")
        assert ctrl_debt is not None
        assert cand_debt is not None
        task4_ok = bool(task4) and all(AI_TASK4_MARKER not in str(n) for n in candidate_failing)
        task4_ok = task4_ok and _be_p62_log_facts(candidate_log)["phase0_passed"]
        for problem in _be_p62_exception_problems(
            _be_p62_log_facts(control_log),
            _be_p62_log_facts(candidate_log),
            ctrl_debt == cand_debt,
            task4_ok,
        ):
            self.fail(problem)

    def test_p62_patch_scope(self) -> None:
        """The P6-2 patch touches only packages/ai and adds no lock line."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-2-*.patch"))
        if not exports:
            self.fail(f"P6-2 patch export is missing: {patches_dir}/P6-2-*.patch")
        if len(exports) != 1:
            self.fail(f"P6-2 patch export names more than one file: {exports}")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-2 patch export is unreadable: {exports[0]}")
        assert text is not None
        record = _load_record(self)
        commits = record.get("candidate", {}).get("task_commits", [])
        if not isinstance(commits, list) or len(commits) < 3:
            self.fail("package record names no P6.2 task commit")
        fix = commits[2]
        code, output = _tree_git(cand, ["rev-parse", f"{fix}^"])
        if code != 0 or output.strip() != commits[1]:
            self.fail("the P6.2 commit does not follow the P6.1 commit")
        code, output = _tree_git(cand, ["show", "--format=", fix])
        if code != 0:
            self.fail(f"the P6.2 commit could not be read: {output.strip()}")
        for problem in _hunk_problems(_patch_hunks(text), _patch_hunks(output)):
            self.fail(f"the P6-2 patch export differs from the tree: {problem}")
        for path, _ in _patch_hunks(text):
            if path == "pnpm-lock.yaml":
                self.fail("the P6-2 patch touches the lockfile; ai declares nothing")
            if path.endswith("package.json"):
                self.fail(f"the P6-2 patch touches a manifest: {path}")
            if not path.startswith("packages/ai/"):
                self.fail(f"the P6-2 patch touches an out-of-scope path: {path}")
        code, parent_lock = _tree_git(cand, ["show", f"{commits[1]}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P6.2 lockfile could not be read")
        for problem in _lock_scope_problems(parent_lock, child_lock, set(), set()):
            self.fail(f"P6.2 lock diff is out of scope: {problem}")

    def test_p62_no_escape(self) -> None:
        """The P6-2 patch adds no type-safety escape."""
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-2-*.patch"))
        if not exports:
            self.fail(f"P6-2 patch export is missing: {patches_dir}/P6-2-*.patch")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-2 patch export is unreadable: {exports[0]}")
        assert text is not None
        hits = escape_added(text)
        if hits:
            self.fail(f"the P6-2 patch adds an escape: {hits[0]}")

    def test_p62_gates(self) -> None:
        """The P6.2 gates cover types, tests, and the seeded error on both trees."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        types_entries = _gate_entries(self, record, "P6.2-types")
        types_dirs = set()
        for gate in types_entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            types_dirs.add(tree)
            if _labeled_int(text, "TYPES_EXIT=") != 0:
                self.fail(f"gate {gate.get('id')} types exit is not 0")
            if _labeled_int(text, "DIAGNOSTICS=") != 0:
                self.fail(f"gate {gate.get('id')} diagnostics are not 0")
        self.assertEqual(types_dirs, {ctrl, cand_dir})
        tests_entries = _gate_entries(self, record, "P6.2-tests")
        tests_texts: dict[str, str] = {}
        tests_exits: dict[str, int] = {}
        for gate in tests_entries:
            text = _gate_log(self, gate, "", (0, 1))
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            tests_texts[tree] = text
            if gate.get("exit") not in (0, 1):
                self.fail(f"gate {gate.get('id')} exit is not 0 or 1")
            tests_exits[tree] = gate.get("exit")
            if gate.get("exit") == 0 and _vitest_counts(text) is None:
                self.fail(f"gate {gate.get('id')} log holds no vitest count lines")
        if set(tests_texts) != {ctrl, cand_dir}:
            self.fail("P6.2-tests gates cover other trees")
        if set(tests_exits.values()) == {0}:
            return
        if set(tests_exits.values()) != {1}:
            self.fail("P6.2-tests gates differ in exit; BE-P6-2 needs both non-zero")
        row = _load_ai_row(self)
        candidate_titles = row.get("candidate", {}).get("titles", []) if isinstance(row.get("candidate"), dict) else []
        candidate_failing = row.get("candidate", {}).get("failing", []) if isinstance(row.get("candidate"), dict) else []
        task4 = [t for t in candidate_titles if AI_TASK4_MARKER in str(t)] if isinstance(candidate_titles, list) else []
        task4_ok = bool(task4) and isinstance(candidate_failing, list) and all(
            AI_TASK4_MARKER not in str(n) for n in candidate_failing
        )
        task4_ok = task4_ok and _be_p62_log_facts(tests_texts[cand_dir])["phase0_passed"]
        ctrl_debt = _read_text(_ctrl_dir() / TECH_DEBT_REL)
        cand_debt = _read_text(cand / TECH_DEBT_REL)
        if ctrl_debt is None or cand_debt is None:
            self.fail("BE-P6-2 tech-debt.md is missing in a tree")
        assert ctrl_debt is not None
        assert cand_debt is not None
        for problem in _be_p62_exception_problems(
            _be_p62_log_facts(tests_texts[ctrl]),
            _be_p62_log_facts(tests_texts[cand_dir]),
            ctrl_debt == cand_debt,
            task4_ok,
        ):
            self.fail(problem)
        seeded_entries = _gate_entries(self, record, "P6.2-seeded")
        seeded_dirs = set()
        for gate in seeded_entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seeded_dirs.add(tree)
            version = _labeled_line_value(text, "AI_TSC_VERSION=")
            expected = "Version 5.9.3" if tree == ctrl else "Version 7.0.2"
            if version != expected:
                self.fail(f"gate {gate.get('id')} log names another compiler")
            if _labeled_int(text, "SEEDED_TSC_EXIT=") in (None, 0):
                self.fail(f"gate {gate.get('id')} log shows a passing error file")
        self.assertEqual(seeded_dirs, {ctrl, cand_dir})


def _load_domain_row(test: unittest.TestCase, row_id: str) -> dict[str, Any]:
    """Load one domain row of the package record.

    Args:
        test: The calling test case.
        row_id: Either domain-tests or domain-types.

    Returns:
        The row map.
    """
    record = _load_record(test)
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("package record holds no rows list; P6.3 Green adds it")
    for row in rows:
        if isinstance(row, dict) and row.get("id") == row_id:
            assert isinstance(row, dict)
            return row
    test.fail(f"package record holds no {row_id} row; P6.3 Green adds it")
    raise AssertionError("unreachable")


def _domain_side_titles(
    test: unittest.TestCase, row: dict[str, Any], side: str
) -> tuple[list[Any], list[Any], str]:
    """Load one domain row side and return its titles, failing names, and log.

    Args:
        test: The calling test case.
        row: The domain row.
        side: Either control or candidate.

    Returns:
        The titles list, the failing list, and the log text.
    """
    side_map, log_text = _row_side(test, row, side)
    titles = side_map.get("titles")
    failing = side_map.get("failing")
    if not isinstance(titles, list) or not titles:
        test.fail(f"{row.get('id')} {side} titles are empty")
    if not isinstance(failing, list):
        test.fail(f"{row.get('id')} {side} failing list is not a list")
    assert isinstance(titles, list)
    assert isinstance(failing, list)
    counts = _vitest_counts(log_text)
    if counts is None:
        test.fail(f"{row.get('id')} {side} log holds no vitest count lines")
    assert counts is not None
    total = counts["tests_passed"] + counts["tests_failed"]
    if len(titles) != total:
        test.fail(f"{row.get('id')} {side} titles do not match the log counts")
    return titles, failing, log_text


def _domain_required_markers() -> tuple[str, str]:
    """Return the suite markers that must pass on the candidate.

    Returns:
        The sync-print-kit and mastery-persistence-public-api markers.
    """
    return ("sync-print-kit", "mastery-persistence-public-api")


def _newest_dist_mtime(path: Path) -> int | None:
    """Read the newest modification time under a dist folder.

    Args:
        path: The dist directory.

    Returns:
        The newest mtime as epoch seconds, or None when it holds no file.
    """
    newest: int | None = None
    try:
        entries = list(path.rglob("*"))
    except OSError:
        return None
    for entry in entries:
        try:
            if entry.is_file():
                mtime = int(entry.stat().st_mtime)
                if newest is None or mtime > newest:
                    newest = mtime
        except OSError:
            continue
    return newest


def _eslint_rule_lines(log_text: str) -> set[tuple[str, int]]:
    """Read the (rule, line) pairs of an eslint JSON log.

    Args:
        log_text: The eslint --format json output.

    Returns:
        One (rule id, line) pair per reported message.
    """
    try:
        data = json.loads(log_text)
    except ValueError:
        return set()
    pairs: set[tuple[str, int]] = set()
    if not isinstance(data, list):
        return pairs
    for file_entry in data:
        if not isinstance(file_entry, dict):
            continue
        messages = file_entry.get("messages")
        if not isinstance(messages, list):
            continue
        for message in messages:
            if not isinstance(message, dict):
                continue
            rule = message.get("ruleId") or ""
            line = message.get("line") or 0
            if isinstance(rule, str) and isinstance(line, int):
                pairs.add((rule, line))
    return pairs


def _load_ar_row(test: unittest.TestCase, row_id: str) -> dict[str, Any]:
    """Load one activity-react row of the package record.

    Args:
        test: The calling test case.
        row_id: Either activity-react-tests or activity-react-types.

    Returns:
        The row map.
    """
    record = _load_record(test)
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("package record holds no rows list; P6.4 Green adds it")
    for row in rows:
        if isinstance(row, dict) and row.get("id") == row_id:
            assert isinstance(row, dict)
            return row
    test.fail(f"package record holds no {row_id} row; P6.4 Green adds it")
    raise AssertionError("unreachable")


def _load_ar_row(test: unittest.TestCase, row_id: str) -> dict[str, Any]:
    """Load one activity-react row of the package record.

    Args:
        test: The calling test case.
        row_id: Either activity-react-tests or activity-react-types.

    Returns:
        The row map.
    """
    record = _load_record(test)
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("package record holds no rows list; P6.4 Green adds it")
    for row in rows:
        if isinstance(row, dict) and row.get("id") == row_id:
            assert isinstance(row, dict)
            return row
    test.fail(f"package record holds no {row_id} row; P6.4 Green adds it")
    raise AssertionError("unreachable")


def _ar_row_titles(
    test: unittest.TestCase, row: dict[str, Any], side: str
) -> tuple[list[Any], list[Any], str]:
    """Load one activity-react row side and return its titles, failing names, and log.

    Args:
        test: The calling test case.
        row: The activity-react row.
        side: Either control or candidate.

    Returns:
        The titles list, the failing list, and the log text.
    """
    side_map, log_text = _row_side(test, row, side)
    titles = side_map.get("titles")
    failing = side_map.get("failing")
    if not isinstance(titles, list) or not titles:
        test.fail(f"{row.get('id')} {side} titles are empty")
    if not isinstance(failing, list):
        test.fail(f"{row.get('id')} {side} failing list is not a list")
    assert isinstance(titles, list)
    assert isinstance(failing, list)
    counts = _vitest_counts(log_text)
    if counts is None:
        test.fail(f"{row.get('id')} {side} log holds no vitest count lines")
    assert counts is not None
    total = counts["tests_passed"] + counts["tests_failed"]
    if len(titles) != total:
        test.fail(f"{row.get('id')} {side} titles do not match the log counts")
    return titles, failing, log_text


def _ar_alias_holds(test: unittest.TestCase, row: dict[str, Any]) -> None:
    """Re-verify the alias evidence for tests that only apply to parser-swap.

    Args:
        test: The calling test case.
        row: The activity-react-tests row.
    """
    refutation = row.get("refutation_log")
    if not isinstance(refutation, str) or not refutation:
        test.fail("alias class names no refutation log")
    text = _read_text(REPO_ROOT / refutation)
    if text is None or not text.strip():
        test.fail("alias refutation log is missing or empty")
    assert text is not None
    if "getJSDocCommentsAndTags" not in text:
        test.fail("alias refutation log does not name the member")
    cand = _require_dir(test, "P6_CAND_DIR", "the Phase 6 candidate")
    manifest_text = _read_text(cand / AR_MANIFEST_REL)
    if manifest_text is None:
        test.fail("candidate activity-react manifest is missing")
    assert manifest_text is not None
    try:
        manifest = json.loads(manifest_text)
    except json.JSONDecodeError as exc:
        test.fail(f"candidate manifest does not parse: {exc}")
    dev = manifest.get("devDependencies")
    if not isinstance(dev, dict) or dev.get("typescript5") != "npm:typescript@5.9.3":
        test.fail("alias class declares no typescript5 npm:typescript@5.9.3")


def _ar_parity_problems(cases: list[tuple[str, str, str, str]]) -> list[str]:
    """Check one JSDoc parity run against rule R6 plus the six JSDoc cases.

    Args:
        cases: The parsed parity cases.

    Returns:
        One problem per broken rule. An empty list means the run agrees.
    """
    problems = _parity_problems(cases)
    by_class: dict[str, int] = {}
    for _case_id, cls, _old, _new in cases:
        by_class[cls] = by_class.get(cls, 0) + 1
    for cls in (
        "jsdoc-documented",
        "jsdoc-undocumented",
        "jsdoc-plain-block",
        "jsdoc-line",
        "jsdoc-separated",
        "jsdoc-default",
        PARITY_AR_TRAILING_CLASS,
    ):
        if by_class.get(cls, 0) < 1:
            problems.append(f"parity run holds no {cls} case")
    return problems


def _j10_verdict_problems(cases: list[tuple[str, str, str, str]]) -> list[str]:
    """Check that the j10 regression case is undocumented on both trees.

    Args:
        cases: The parsed parity cases.

    Returns:
        One problem per broken binding. An empty list admits the j10 row.
        The exact fixture row must stay in the live corpus; removing it from
        the script, the logs, and the totals together still fails here.
    """
    rows = [case for case in cases if case[0] == "j10"]
    if len(rows) != 1:
        return ["parity log holds no single j10 case"]
    _, cls, old, new = rows[0]
    if cls != PARITY_AR_TRAILING_CLASS:
        return ["parity j10 case names another class"]
    if old != PARITY_AR_J10_VERDICT or new != PARITY_AR_J10_VERDICT:
        return ["parity j10 verdict is not undocumented on both trees"]
    return []


class P6DomainTests(unittest.TestCase):
    """Guards for the P6.3 domain package esbuild declaration."""

    def test_domain_row_fixed(self) -> None:
        """The domain rows are fixed, or the tests row is held by P6.5."""
        for row_id in ("domain-tests", "domain-types"):
            row = _load_domain_row(self, row_id)
            self.assertEqual(row.get("task"), "P6.3")
        tests_row = _load_domain_row(self, "domain-tests")
        status = tests_row.get("status")
        if status == "fixed":
            self.assertEqual(tests_row.get("control", {}).get("exit"), 0)
            self.assertEqual(tests_row.get("candidate", {}).get("exit"), 0)
            return
        if status != "held":
            self.fail("domain-tests is neither fixed nor held")
        self.assertEqual(tests_row.get("blocked_by"), "P6.5")
        owner = tests_row.get("owner_task")
        if not isinstance(owner, str) or not owner:
            self.fail("held domain-tests names no owner task")
        types_row = _load_domain_row(self, "domain-types")
        self.assertEqual(types_row.get("status"), "fixed")

    def test_domain_declared(self) -> None:
        """esbuild 0.28.1 is declared in the kind the exports closure requires."""
        row = _load_domain_row(self, "domain-tests")
        packages = _load_record(self).get("packages")
        if not isinstance(packages, list):
            self.fail("package record holds no packages list")
        entry = next(
            (p for p in packages if isinstance(p, dict) and p.get("name") == "domain"),
            None,
        )
        if entry is None:
            self.fail("package record holds no domain packages entry")
        assert isinstance(entry, dict)
        declared = entry.get("declared")
        if not isinstance(declared, dict):
            self.fail("domain packages entry holds no declared map")
        assert isinstance(declared, dict)
        if declared.get("esbuild") != "0.28.1":
            self.fail("domain packages entry names no esbuild 0.28.1")
        kind = declared.get("kind")
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        targets, import_map = _domain_src_closure(cand / DOMAIN_IMPORTER)
        if not targets:
            self.fail("domain exports map yields no entry file")
        expected_kind = _esbuild_kind_for(targets, import_map)
        if kind != expected_kind:
            self.fail(f"domain declared kind {kind} differs from the closure {expected_kind}")
        manifest_text = _read_text(cand / DOMAIN_MANIFEST_REL)
        if manifest_text is None:
            self.fail("candidate domain manifest is missing")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except json.JSONDecodeError as exc:
            self.fail(f"candidate domain manifest does not parse: {exc}")
        section = manifest.get(kind) if isinstance(kind, str) else None
        if not isinstance(section, dict) or section.get("esbuild") != "0.28.1":
            self.fail("candidate manifest holds no exact esbuild 0.28.1 entry")
        lock_text = _read_text(cand / "pnpm-lock.yaml")
        if lock_text is None:
            self.fail("candidate lockfile is missing")
        assert lock_text is not None
        if _lock_importer_versions(lock_text, DOMAIN_IMPORTER).get("esbuild") != "0.28.1":
            self.fail("the lock importer of domain holds no esbuild 0.28.1")

    def test_domain_prebuild(self) -> None:
        """Each tree builds the domain closure with its own compiler."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        entries = _gate_entries(self, record, "P6.3-prebuild")
        seen: dict[str, str] = {}
        for gate in entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen[tree] = text
            if _labeled_int(text, "PREBUILD_EXIT=") != 0:
                self.fail(f"gate {gate.get('id')} prebuild exit is not 0")
        self.assertEqual(set(seen), {str(_ctrl_dir()), str(cand)})
        self.assertEqual(
            _labeled_line_value(seen[str(_ctrl_dir())], "DIST_CHECKER_IMPORT="), "typescript"
        )
        self.assertEqual(
            _labeled_line_value(seen[str(cand)], "DIST_CHECKER_IMPORT="), "oxc-parser"
        )

    def test_domain_rows(self) -> None:
        """The candidate failures stay inside the control set with equal titles."""
        row = _load_domain_row(self, "domain-tests")
        control_titles, control_failing, _ = _domain_side_titles(self, row, "control")
        candidate_titles, candidate_failing, _ = _domain_side_titles(self, row, "candidate")
        self.assertEqual(
            sorted(str(t) for t in candidate_titles),
            sorted(str(t) for t in control_titles),
        )
        for name in candidate_failing:
            self.assertIn(name, control_failing)
        if row.get("status") != "fixed":
            return
        for marker in _domain_required_markers():
            found = [t for t in candidate_titles if marker in str(t)]
            if not found:
                self.fail(f"required domain suite {marker} is missing from the titles")
            for name in candidate_failing:
                self.assertNotIn(marker, str(name))

    def test_domain_integration_row(self) -> None:
        """The drizzle integration row passes, or it is held by P6.5."""
        row = _load_domain_row(self, "domain-tests")
        candidate_titles = row.get("candidate", {}).get("titles", []) if isinstance(row.get("candidate"), dict) else []
        candidate_failing = row.get("candidate", {}).get("failing", []) if isinstance(row.get("candidate"), dict) else []
        if not isinstance(candidate_titles, list) or not isinstance(candidate_failing, list):
            self.fail("domain-tests candidate titles are not lists")
        assert isinstance(candidate_titles, list)
        assert isinstance(candidate_failing, list)
        integrated = [t for t in candidate_titles if "activity-drizzle-integration" in str(t)]
        if not integrated:
            self.fail("activity-drizzle-integration is missing from the candidate titles")
        if row.get("status") == "fixed":
            for name in candidate_failing:
                self.assertNotIn("activity-drizzle-integration", str(name))
            return
        self.assertEqual(row.get("blocked_by"), "P6.5")
        self.assertTrue(
            any("activity-drizzle-integration" in str(n) for n in candidate_failing),
            "held domain-tests names no failing integration test",
        )

    def test_domain_no_second_compiler(self) -> None:
        """Domain resolves the root compiler and esbuild 0.28.1 on each tree."""
        _load_domain_row(self, "domain-tests")
        for tree, version in ((_ctrl_dir(), "5.9.3"), (_require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate"), "7.0.2")):
            start = tree / DOMAIN_IMPORTER
            resolved = _resolve_package_version(start, "typescript")
            if resolved is None:
                self.fail(f"typescript does not resolve from {start}")
            assert resolved is not None
            self.assertEqual(resolved, version)
            esbuild = _resolve_package_version(start, "esbuild")
            if esbuild != "0.28.1":
                self.fail(f"domain resolves esbuild {esbuild}, not 0.28.1")

    def test_domain_root_files(self) -> None:
        """The root adversarial failures equal the N3 control set plus allowance.

        The control exit may be non-zero when its failing-name set equals the
        Phase 5 N3 control set. The candidate failing set must equal the
        control set plus a subset of N3_ALLOWED_CANDIDATE_FAILURES. Both name
        forms normalize to one canonical key before any comparison.
        """
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        entries = _gate_entries(self, record, "P6.3-root-tests")
        texts: dict[str, str] = {}
        exits: dict[str, int] = {}
        for gate in entries:
            text = _gate_log(self, gate, "", (0, 1))
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            texts[tree] = text
            if gate.get("exit") not in (0, 1):
                self.fail(f"gate {gate.get('id')} exit is not 0 or 1")
            exits[tree] = gate.get("exit")
        self.assertEqual(set(texts), {str(_ctrl_dir()), str(cand)})
        ctrl_names = {_canon_test_name(n) for n in _vitest_failed_names(texts[str(_ctrl_dir())])}
        cand_names = {_canon_test_name(n) for n in _vitest_failed_names(texts[str(cand)])}
        n3_names = {_canon_test_name(n) for n in _n3_control_failing(self)}
        allowed_names = {_canon_test_name(n) for n in N3_ALLOWED_CANDIDATE_FAILURES}
        for problem in _root_name_problems(ctrl_names, cand_names, n3_names, allowed_names):
            self.fail(problem)
        for tree, names in ((str(_ctrl_dir()), ctrl_names), (str(cand), cand_names)):
            if bool(names) == (exits[tree] == 0):
                self.fail(f"exit and failing set disagree on {tree}")

    def test_p63_patch_scope(self) -> None:
        """The P6-3 patch touches only packages/domain plus the declared lock lines."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-3-*.patch"))
        if not exports:
            self.fail(f"P6-3 patch export is missing: {patches_dir}/P6-3-*.patch")
        if len(exports) != 1:
            self.fail(f"P6-3 patch export names more than one file: {exports}")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-3 patch export is unreadable: {exports[0]}")
        assert text is not None
        record = _load_record(self)
        commits = record.get("candidate", {}).get("task_commits", [])
        if not isinstance(commits, list) or len(commits) < 4:
            self.fail("package record names no P6.3 task commit")
        fix = commits[3]
        code, output = _tree_git(cand, ["rev-parse", f"{fix}^"])
        if code != 0 or output.strip() != commits[2]:
            self.fail("the P6.3 commit does not follow the P6.2 commit")
        code, output = _tree_git(cand, ["show", "--format=", fix])
        if code != 0:
            self.fail(f"the P6.3 commit could not be read: {output.strip()}")
        for problem in _hunk_problems(_patch_hunks(text), _patch_hunks(output)):
            self.fail(f"the P6-3 patch export differs from the tree: {problem}")
        for path, _ in _patch_hunks(text):
            if path == "pnpm-lock.yaml":
                continue
            if not path.startswith("packages/domain/"):
                self.fail(f"the P6-3 patch touches an out-of-scope path: {path}")
        allowed, new_keys, removals = _task_lock_allowances(self, record, "P6.3", "packages/domain")
        code, parent_lock = _tree_git(cand, ["show", f"{commits[2]}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P6.3 lockfile could not be read")
        for problem in _lock_scope_problems(
            parent_lock, child_lock, allowed, new_keys, removals, "packages/domain"
        ):
            self.fail(f"P6.3 lock diff is out of scope: {problem}")

    def test_p63_no_escape(self) -> None:
        """The P6-3 patch adds no type-safety escape."""
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-3-*.patch"))
        if not exports:
            self.fail(f"P6-3 patch export is missing: {patches_dir}/P6-3-*.patch")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-3 patch export is unreadable: {exports[0]}")
        assert text is not None
        hits = escape_added(text)
        if hits:
            self.fail(f"the P6-3 patch adds an escape: {hits[0]}")

    def test_p63_gates(self) -> None:
        """The P6.3 gates cover prebuild, types, tests, root tests, and resolution."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        for prefix, kinds in (
            ("P6.3-prebuild", {"control", "candidate"}),
            ("P6.3-types", {"control", "candidate"}),
            ("P6.3-tests", {"control", "candidate"}),
            ("P6.3-root-tests", {"control", "candidate"}),
        ):
            entries = _gate_entries(self, record, prefix)
            seen: set[str] = set()
            for gate in entries:
                allowed = (0, 1) if prefix == "P6.3-root-tests" else (0,)
                text = _gate_log(self, gate, "", allowed)
                tree = _labeled_line_value(text, "TREE_DIR=")
                if tree is None:
                    self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
                assert tree is not None
                seen.add("control" if tree == ctrl else "candidate" if tree == cand_dir else tree)
                if prefix == "P6.3-types":
                    if _labeled_int(text, "TYPES_EXIT=") != 0:
                        self.fail(f"gate {gate.get('id')} types exit is not 0")
                    if _labeled_int(text, "DIAGNOSTICS=") != 0:
                        self.fail(f"gate {gate.get('id')} diagnostics are not 0")
                if prefix == "P6.3-tests" and _vitest_counts(text) is None:
                    self.fail(f"gate {gate.get('id')} log holds no vitest count lines")
                if prefix == "P6.3-prebuild":
                    if _labeled_int(text, "PREBUILD_EXIT=") != 0:
                        self.fail(f"gate {gate.get('id')} prebuild exit is not 0")
                    if _labeled_line_value(text, "DIST_CHECKER_IMPORT=") is None:
                        self.fail(f"gate {gate.get('id')} log holds no dist import line")
            self.assertEqual(seen, kinds)
        res_entries = _gate_entries(self, record, "P6.3-res")
        res_dirs = set()
        for gate in res_entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            res_dirs.add(tree)
        self.assertIn(cand_dir, res_dirs)


class P6ActivityReactTests(unittest.TestCase):
    """Guards for the P6.4 activity-react parser migration."""

    def test_ar_row_fixed(self) -> None:
        """Both activity-react rows are fixed by P6.4."""
        for row_id in ("activity-react-tests", "activity-react-types"):
            row = _load_ar_row(self, row_id)
            self.assertEqual(row.get("status"), "fixed")
            self.assertEqual(row.get("task"), "P6.4")
            for side in ("control", "candidate"):
                side_map = row.get(side)
                if not isinstance(side_map, dict):
                    self.fail(f"{row_id} holds no {side} map")
                assert isinstance(side_map, dict)
                if side_map.get("exit") != 0:
                    self.fail(f"{row_id} {side} exit is not 0")

    def test_ar_class(self) -> None:
        """The guard class is parser-swap, or alias with a refutation log."""
        row = _load_ar_row(self, "activity-react-tests")
        fix_class = row.get("fix_class")
        if fix_class == "alias":
            refutation = row.get("refutation_log")
            if not isinstance(refutation, str) or not refutation:
                self.fail("alias class names no refutation log")
            text = _read_text(REPO_ROOT / refutation)
            if text is None or not text.strip():
                self.fail("alias refutation log is missing or empty")
            assert text is not None
            if "getJSDocCommentsAndTags" not in text:
                self.fail("alias refutation log does not name the member")
            return
        self.assertEqual(fix_class, "parser-swap")
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        try:
            proc = subprocess.run(
                [
                    "rg", "-l",
                    "--glob", "!node_modules/**",
                    "-e", "from ['\"]typescript['\"]",
                    "-e", "require(['\"]typescript['\"])",
                    AR_IMPORTER,
                ],
                cwd=str(cand),
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the leak detector could not run: {exc}")
        if proc.returncode == 2:
            self.fail(f"the leak detector failed: {proc.stderr.strip()}")
        if proc.returncode == 0:
            self.fail(f"first-party files leak the pinned copy: {proc.stdout.strip().splitlines()}")

    def test_ar_members_mapped(self) -> None:
        """Every guard member maps to a parser node type found in the type file."""
        row = _load_ar_row(self, "activity-react-tests")
        if row.get("fix_class") == "alias":
            _ar_alias_holds(self, row)
            return
        member_map = row.get("member_map")
        if not isinstance(member_map, dict) or not member_map:
            self.fail("activity-react-tests row holds no member_map")
        assert isinstance(member_map, dict)
        guard_text = _read_text(_ctrl_dir() / AR_GUARD_REL)
        if guard_text is None:
            self.fail(f"control guard file is missing: {AR_GUARD_REL}")
        assert guard_text is not None
        expected = set(js_api_members(guard_text))
        self.assertEqual(set(member_map), expected)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        types_rel = row.get("parser_types")
        if not isinstance(types_rel, str) or not types_rel:
            self.fail("activity-react-tests row holds no parser_types file")
        assert isinstance(types_rel, str)
        types_path = cand / types_rel
        if not types_path.is_file():
            self.fail(f"parser type file is missing: {types_path}")
        for member in expected:
            if member in NON_AST_MEMBERS:
                self.fail(f"member {member} needs the compiler; parser-swap is refused")
        for member, node_type in member_map.items():
            if not isinstance(node_type, str) or not node_type:
                self.fail(f"member {member} maps to no node type")
            try:
                proc = subprocess.run(
                    ["rg", "-F", "-c", "--", node_type, str(types_path)],
                    capture_output=True,
                    text=True,
                    timeout=120,
                )
            except (OSError, subprocess.SubprocessError) as exc:
                self.fail(f"the member detector could not run: {exc}")
            if proc.returncode == 2:
                self.fail(f"the member detector failed: {proc.stderr.strip()}")
            if proc.returncode != 0:
                self.fail(f"member {member} maps to a missing node type: {node_type}")

    def test_ar_parity_jsdoc(self) -> None:
        """The JSDoc parity corpus agrees on the control and on the candidate."""
        row = _load_ar_row(self, "activity-react-tests")
        if row.get("fix_class") == "alias":
            _ar_alias_holds(self, row)
            return
        parity = row.get("parity")
        if not isinstance(parity, dict):
            self.fail("activity-react-tests row holds no parity map")
        assert isinstance(parity, dict)
        script_value = parity.get("script")
        if not isinstance(script_value, str) or not script_value.startswith(
            EVIDENCE6_REL + "/scripts/"
        ):
            self.fail("activity-react-tests parity names no script under evidence/phase6/scripts/")
        assert isinstance(script_value, str)
        script_text = _read_text(REPO_ROOT / script_value)
        if script_text is None:
            self.fail(f"parity script is missing: {script_value}")
        assert script_text is not None
        if "/**" not in script_text:
            self.fail("parity corpus holds no JSDoc fixture")
        if "export default" not in script_text:
            self.fail("parity corpus holds no default-export fixture")
        if PARITY_AR_TRAILING_CLASS not in script_text:
            self.fail("parity corpus holds no trailing-block JSDoc fixture")
        if not re.search(
            r'\["j10",\s*"jsdoc-trailing-block",\s*"fixture\.ts",\s*"'
            + re.escape(PARITY_AR_TRAILING_FIXTURE)
            + r'"\]',
            script_text,
        ):
            self.fail("parity corpus holds no j10 trailing-block regression row")
        for problem in _parity_script_problems(script_text, AR_GUARD_REL):
            self.fail(f"parity script does not call the guard: {problem}")
        texts: list[str] = []
        for key in ("control_log", "candidate_log", "log"):
            value = parity.get(key)
            if isinstance(value, str) and value:
                text = _read_text(REPO_ROOT / value)
                if text is None:
                    self.fail(f"parity {key} is missing: {value}")
                assert text is not None
                texts.append(text)
        if not texts:
            self.fail("activity-react-tests parity names no log")
        reference: tuple[int | None, int | None] | None = None
        recorded_ids: set[str] | None = None
        for text in texts:
            cases, total, agreed = _parse_parity_cases(text)
            for problem in _parity_count_problems(cases, total, agreed):
                self.fail(f"recorded parity run miscounts: {problem}")
            ids = {case_id for case_id, _, _, _ in cases}
            if recorded_ids is None:
                recorded_ids = ids
            elif recorded_ids != ids:
                self.fail("recorded parity logs name different cases")
            for problem in _ar_parity_problems(cases):
                self.fail(f"recorded parity run is broken: {problem}")
            for problem in _j10_verdict_problems(cases):
                self.fail(f"recorded parity run loses j10: {problem}")
            self.assertEqual(agreed, total)
            if reference is None:
                reference = (total, agreed)
            else:
                self.assertEqual((total, agreed), reference)
        ctrl = _ctrl_dir()
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        try:
            proc = subprocess.run(
                ["node", script_value, str(ctrl), str(cand)],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
                timeout=300,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the parity script could not run: {exc}")
        if proc.returncode != 0:
            self.fail(f"the parity script exits non-zero: {proc.stderr.strip()[-500:]}")
        cases, total, agreed = _parse_parity_cases(proc.stdout)
        for problem in _parity_count_problems(cases, total, agreed):
            self.fail(f"fresh parity run miscounts: {problem}")
        for problem in _ar_parity_problems(cases):
            self.fail(f"fresh parity run is broken: {problem}")
        for problem in _j10_verdict_problems(cases):
            self.fail(f"fresh parity run loses j10: {problem}")
        self.assertEqual(agreed, total)
        self.assertEqual((total, agreed), reference)
        if recorded_ids is not None:
            fresh_ids = {case_id for case_id, _, _, _ in cases}
            if fresh_ids != recorded_ids:
                self.fail("fresh parity run names other cases than the record")

    def test_ar_declared(self) -> None:
        """The chosen parser dependency is exact in the manifest and the lock."""
        row = _load_ar_row(self, "activity-react-tests")
        packages = _load_record(self).get("packages")
        if not isinstance(packages, list):
            self.fail("package record holds no packages list")
        entry = next(
            (p for p in packages if isinstance(p, dict) and p.get("name") == "activity-react"),
            None,
        )
        if entry is None:
            self.fail("package record holds no activity-react packages entry")
        assert isinstance(entry, dict)
        declared = entry.get("declared", {})
        if not isinstance(declared, dict):
            self.fail("activity-react packages entry holds no declared map")
        assert isinstance(declared, dict)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        manifest_text = _read_text(cand / AR_MANIFEST_REL)
        if manifest_text is None:
            self.fail("candidate activity-react manifest is missing")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except json.JSONDecodeError as exc:
            self.fail(f"candidate manifest does not parse: {exc}")
        if row.get("fix_class") == "alias":
            if declared.get("typescript5") != "npm:typescript@5.9.3":
                self.fail("alias class declares no typescript5 npm:typescript@5.9.3")
            kind = declared.get("kind")
            section = manifest.get(kind) if isinstance(kind, str) else None
            if not isinstance(section, dict) or section.get("typescript5") != "npm:typescript@5.9.3":
                self.fail("candidate manifest holds no exact typescript5 entry")
            lock_text = _read_text(cand / "pnpm-lock.yaml")
            if lock_text is None:
                self.fail("candidate lockfile is missing")
            assert lock_text is not None
            if _lock_importer_versions(lock_text, AR_IMPORTER).get("typescript5") != "npm:typescript@5.9.3":
                self.fail("the lock importer of activity-react holds no typescript5 alias")
            return
        if declared.get("oxc-parser") != "0.148.0":
            self.fail("parser-swap class declares no oxc-parser 0.148.0")
        try:
            proc = subprocess.run(
                ["rg", "-l", "--glob", "!node_modules/**", "-e", "from ['\"]oxc-parser['\"]", AR_IMPORTER],
                cwd=str(cand),
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the oxc importer scan could not run: {exc}")
        if proc.returncode == 2:
            self.fail(f"the oxc importer scan failed: {proc.stderr.strip()}")
        if proc.returncode != 0:
            self.fail("no activity-react file imports oxc-parser")
        importers = [p for p in proc.stdout.strip().splitlines() if p.strip()]
        non_test = [p for p in importers if "/__tests__/" not in p and not p.endswith(".test.ts")]
        kind = declared.get("kind")
        recomputed = "dependencies" if non_test else "devDependencies"
        if kind != recomputed:
            self.fail(f"declared kind {kind} differs from the recomputed {recomputed}")
        section = manifest.get(kind) if isinstance(kind, str) else None
        if not isinstance(section, dict) or section.get("oxc-parser") != "0.148.0":
            self.fail("candidate manifest holds no exact oxc-parser entry")
        lock_text = _read_text(cand / "pnpm-lock.yaml")
        if lock_text is None:
            self.fail("candidate lockfile is missing")
        assert lock_text is not None
        if _lock_importer_versions(lock_text, AR_IMPORTER).get("oxc-parser") != "0.148.0":
            self.fail("the lock importer of activity-react holds no oxc-parser 0.148.0")

    def test_ar_rows(self) -> None:
        """Types are clean and the candidate failures stay inside the control set."""
        types_row = _load_ar_row(self, "activity-react-types")
        for side in ("control", "candidate"):
            side_map = types_row.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"activity-react-types holds no {side} map")
            assert isinstance(side_map, dict)
            if side_map.get("exit") != 0:
                self.fail(f"activity-react-types {side} exit is not 0")
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"activity-react-types {side} holds no log path")
            text = _read_text(REPO_ROOT / log_value)
            if text is None:
                self.fail(f"activity-react-types {side} log is missing: {log_value}")
            assert text is not None
            if _labeled_int(text, "TYPES_EXIT=") != 0:
                self.fail(f"activity-react-types {side} types exit is not 0")
            if _labeled_int(text, "DIAGNOSTICS=") != 0:
                self.fail(f"activity-react-types {side} diagnostics are not 0")
        row = _load_ar_row(self, "activity-react-tests")
        control_titles, control_failing, _ = _ar_row_titles(self, row, "control")
        candidate_titles, candidate_failing, _ = _ar_row_titles(self, row, "candidate")
        self.assertEqual(
            sorted(str(t) for t in candidate_titles),
            sorted(str(t) for t in control_titles),
        )
        for name in candidate_failing:
            self.assertIn(name, control_failing)
        for marker in AR_TASK4_MARKERS:
            found = [t for t in candidate_titles if marker in str(t)]
            if not found:
                self.fail(f"required boundary test is missing from the titles: {marker}")
            for name in candidate_failing:
                self.assertNotIn(marker, str(name))

    def test_ar_prebuild(self) -> None:
        """Each tree rebuilds the activity-react dependency dists from its own source."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        entries = _gate_entries(self, record, "P6.4-prebuild")
        seen: dict[str, str] = {}
        for gate in entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen[tree] = text
            if _labeled_int(text, "PREBUILD_EXIT=") != 0:
                self.fail(f"gate {gate.get('id')} prebuild exit is not 0")
            start = _labeled_int(text, "START_EPOCH=")
            if start is None:
                self.fail(f"gate {gate.get('id')} log holds no START_EPOCH line")
            assert start is not None
            for dist in ("packages/activity-runtime/dist", "packages/practice-core/dist"):
                newest = _newest_dist_mtime(Path(tree) / dist)
                if newest is None:
                    self.fail(f"gate {gate.get('id')} built no dist: {dist}")
                assert newest is not None
                if newest < start:
                    self.fail(f"gate {gate.get('id')} dist is older than the gate: {dist}")
        self.assertEqual(set(seen), {str(_ctrl_dir()), str(cand)})

    def test_ar_lint(self) -> None:
        """The candidate eslint findings stay inside the control set."""
        row = _load_ar_row(self, "activity-react-tests")
        lint = row.get("lint")
        if not isinstance(lint, dict):
            self.fail("activity-react-tests row holds no lint map")
        assert isinstance(lint, dict)
        pairs: dict[str, set[tuple[str, int]]] = {}
        for side in ("control", "candidate"):
            value = lint.get(f"{side}_log")
            if not isinstance(value, str) or not value:
                self.fail(f"activity-react-tests lint holds no {side} log")
            text = _read_text(REPO_ROOT / value)
            if text is None:
                self.fail(f"activity-react-tests lint {side} log is missing: {value}")
            assert text is not None
            pairs[side] = _eslint_rule_lines(text)
        for pair in pairs["candidate"]:
            self.assertIn(pair, pairs["control"])

    def test_ar_res(self) -> None:
        """oxc-parser resolves exact on the candidate from the package directory."""
        row = _load_ar_row(self, "activity-react-tests")
        if row.get("fix_class") == "alias":
            _ar_alias_holds(self, row)
            return
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        entries = _gate_entries(self, record, "P6.4-res")
        seen: set[str] = set()
        for gate in entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen.add(tree)
            if _labeled_line_value(text, "RESOLVED_oxc-parser_activity-react=") != "0.148.0":
                self.fail(f"gate {gate.get('id')} log holds no pinned oxc-parser resolution")
        self.assertEqual(seen, {str(cand)})
        version = _resolve_package_version(cand / AR_IMPORTER, "oxc-parser")
        if version != "0.148.0":
            self.fail(f"oxc-parser resolves {version} from the candidate package, not 0.148.0")

    def test_p64_patch_scope(self) -> None:
        """The P6-4 patch touches only packages/activity-react plus the declared lock lines."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-4-*.patch"))
        if not exports:
            self.fail(f"P6-4 patch export is missing: {patches_dir}/P6-4-*.patch")
        if len(exports) != 1:
            self.fail(f"P6-4 patch export names more than one file: {exports}")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-4 patch export is unreadable: {exports[0]}")
        assert text is not None
        record = _load_record(self)
        commits = record.get("candidate", {}).get("task_commits", [])
        if not isinstance(commits, list) or len(commits) < 5:
            self.fail("package record names no P6.4 task commit")
        fix = commits[4]
        code, output = _tree_git(cand, ["rev-parse", f"{fix}^"])
        if code != 0 or output.strip() != commits[3]:
            self.fail("the P6.4 commit does not follow the P6.3 commit")
        code, output = _tree_git(cand, ["show", "--format=", fix])
        if code != 0:
            self.fail(f"the P6.4 commit could not be read: {output.strip()}")
        for problem in _hunk_problems(_patch_hunks(text), _patch_hunks(output)):
            self.fail(f"the P6-4 patch export differs from the tree: {problem}")
        for path, _ in _patch_hunks(text):
            if path == "pnpm-lock.yaml":
                continue
            if not path.startswith("packages/activity-react/"):
                self.fail(f"the P6-4 patch touches an out-of-scope path: {path}")
        allowed, new_keys, removals = _task_lock_allowances(self, record, "P6.4", "packages/activity-react")
        code, parent_lock = _tree_git(cand, ["show", f"{commits[3]}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P6.4 lockfile could not be read")
        for problem in _lock_scope_problems(
            parent_lock, child_lock, allowed, new_keys, removals, "packages/activity-react"
        ):
            self.fail(f"P6.4 lock diff is out of scope: {problem}")

    def test_p64_no_escape(self) -> None:
        """The P6-4 patch adds no type-safety escape."""
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-4-*.patch"))
        if not exports:
            self.fail(f"P6-4 patch export is missing: {patches_dir}/P6-4-*.patch")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-4 patch export is unreadable: {exports[0]}")
        assert text is not None
        hits = escape_added(text)
        if hits:
            self.fail(f"the P6-4 patch adds an escape: {hits[0]}")

    def test_p64_gates(self) -> None:
        """The P6.4 gates cover prebuild, types, tests, parity, resolution, and lint."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        for prefix, kinds in (
            ("P6.4-prebuild", {"control", "candidate"}),
            ("P6.4-types", {"control", "candidate"}),
            ("P6.4-tests", {"control", "candidate"}),
            ("P6.4-parity", {"control", "candidate"}),
            ("P6.4-lint", {"control", "candidate"}),
        ):
            entries = _gate_entries(self, record, prefix)
            seen = set()
            for gate in entries:
                text = _gate_log(self, gate, "")
                tree = _labeled_line_value(text, "TREE_DIR=")
                if tree is None:
                    self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
                assert tree is not None
                seen.add("control" if tree == ctrl else "candidate" if tree == cand_dir else tree)
                if prefix == "P6.4-types":
                    if _labeled_int(text, "TYPES_EXIT=") != 0:
                        self.fail(f"gate {gate.get('id')} types exit is not 0")
                    if _labeled_int(text, "DIAGNOSTICS=") != 0:
                        self.fail(f"gate {gate.get('id')} diagnostics are not 0")
                if prefix == "P6.4-tests" and _vitest_counts(text) is None:
                    self.fail(f"gate {gate.get('id')} log holds no vitest count lines")
                if prefix == "P6.4-prebuild" and _labeled_int(text, "PREBUILD_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} prebuild exit is not 0")
            self.assertEqual(seen, kinds)
        res_entries = _gate_entries(self, record, "P6.4-res")
        res_dirs = set()
        for gate in res_entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            res_dirs.add(tree)
        self.assertEqual(res_dirs, {cand_dir})


def _load_at_row(test: unittest.TestCase, row_id: str) -> dict[str, Any]:
    """Load one activity-tutorial row of the package record.

    Args:
        test: The calling test case.
        row_id: Either activity-tutorial-tests or activity-tutorial-types.

    Returns:
        The row map.
    """
    record = _load_record(test)
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("package record holds no rows list; P6.5 Green adds it")
    for row in rows:
        if isinstance(row, dict) and row.get("id") == row_id:
            assert isinstance(row, dict)
            return row
    test.fail(f"package record holds no {row_id} row; P6.5 Green adds it")
    raise AssertionError("unreachable")


def _at_row_titles(
    test: unittest.TestCase, row: dict[str, Any], side: str
) -> tuple[list[Any], list[Any], str]:
    """Load one activity-tutorial row side and return its titles, failing names, and log.

    Args:
        test: The calling test case.
        row: The activity-tutorial row.
        side: Either control or candidate.

    Returns:
        The titles list, the failing list, and the log text.
    """
    side_map, log_text = _row_side(test, row, side)
    titles = side_map.get("titles")
    failing = side_map.get("failing")
    if not isinstance(titles, list) or not titles:
        test.fail(f"{row.get('id')} {side} titles are empty")
    if not isinstance(failing, list):
        test.fail(f"{row.get('id')} {side} failing list is not a list")
    assert isinstance(titles, list)
    assert isinstance(failing, list)
    counts = _vitest_counts(log_text)
    if counts is None:
        test.fail(f"{row.get('id')} {side} log holds no vitest count lines")
    assert counts is not None
    total = counts["tests_passed"] + counts["tests_failed"]
    if len(titles) != total:
        test.fail(f"{row.get('id')} {side} titles do not match the log counts")
    return titles, failing, log_text


def _at_parity_problems(cases: list[tuple[str, str, str, str]]) -> list[str]:
    """Check one checker parity run against rule R6 plus the parameter cases.

    Args:
        cases: The parsed parity cases.

    Returns:
        One problem per broken rule. An empty list means the run agrees.
    """
    problems = _parity_problems(cases)
    by_class: dict[str, int] = {}
    for _case_id, cls, _old, _new in cases:
        by_class[cls] = by_class.get(cls, 0) + 1
    for cls in AT_PARAM_CLASSES:
        if by_class.get(cls, 0) < 1:
            problems.append(f"parity run holds no {cls} case")
    return problems


def _dts_exports(
    text: str, base_dir: Path | None = None, _seen: frozenset[str] | None = None
) -> set[str]:
    """Read the exported names of a declaration file.

    Args:
        text: The .d.ts text.
        base_dir: The directory of the file, used to follow star exports.
            When None, star exports are not followed.
        _seen: The already visited files, to stop export cycles.

    Returns:
        The exported declaration names, including star-exported ones.
    """
    names: set[str] = set()
    for match in re.finditer(
        r"export\s+(?:declare\s+)?(?:const|let|var|function|class|interface|type|enum|namespace|abstract\s+class)\s+([A-Za-z_$][\w$]*)",
        text,
    ):
        names.add(match.group(1))
    for match in re.finditer(r"export\s*\{([^}]*)\}", text):
        for raw in match.group(1).split(","):
            item = raw.strip()
            if item.startswith("type "):
                item = item[len("type ") :].strip()
            item = item.split(" as ")[-1].strip()
            if re.fullmatch(r"[A-Za-z_$][\w$]*", item):
                names.add(item)
    if base_dir is not None:
        seen = set(_seen or ())
        for match in re.finditer(r"export\s*\*\s*from\s*['\"](\.[^'\"]+)['\"]", text):
            spec = match.group(1)
            rest = spec[2:]
            if rest.endswith(".js"):
                rest = rest[: -len(".js")] + ".d.ts"
            elif not rest.endswith(".d.ts"):
                rest += ".d.ts"
            target = (base_dir / rest).resolve()
            key = str(target)
            if key in seen or not target.is_file():
                continue
            try:
                sub_text = target.read_text(encoding="utf-8")
            except OSError:
                continue
            names |= _dts_exports(sub_text, target.parent, seen | {key})
    return names


def _tutorial_consumers() -> set[str]:
    """Find every manifest that depends on the domain or activity-tutorial packages.

    Returns:
        The relative manifest paths of the dependent packages.
    """
    found: set[str] = set()
    for manifest_path in sorted(REPO_ROOT.glob("packages/*/package.json")) + sorted(
        REPO_ROOT.glob("apps/*/package.json")
    ):
        try:
            data = json.loads(manifest_path.read_text(encoding="utf-8"))
        except (ValueError, OSError):
            continue
        deps: dict[str, Any] = {}
        if isinstance(data, dict):
            for section in ("dependencies", "devDependencies"):
                section_map = data.get(section)
                if isinstance(section_map, dict):
                    deps.update(section_map)
        if "@reading-advantage/domain" in deps or "@reading-advantage/activity-tutorial" in deps:
            found.add(str(manifest_path.relative_to(REPO_ROOT)))
    return found


def _pin_scope_problems(parent_text: str, child_text: str) -> list[str]:
    """Check a v2 manifest refresh diff against decision gate G6.0.

    Only existing pin fields may change. A new field, a wider path list,
    or an edit of a V2_*_PATHS constant fails.

    Args:
        parent_text: The pin file text before the task commit.
        child_text: The pin file text after the task commit.

    Returns:
        One problem per out-of-scope change. An empty list admits the diff.
    """
    problems: list[str] = []
    parent_keys: set[str] = set()
    for match in re.finditer(r"^\s*['\"]?([A-Za-z_$][\w$.-]*)['\"]?\s*:", parent_text, re.M):
        parent_keys.add(match.group(1))
    differ = difflib.SequenceMatcher(
        a=parent_text.splitlines(), b=child_text.splitlines(), autojunk=False
    )
    for tag, _, _, j1, j2 in differ.get_opcodes():
        if tag == "equal":
            continue
        for line in child_text.splitlines()[j1:j2]:
            stripped = line.strip()
            if not stripped or re.fullmatch(r"[\[\]{},]*", stripped):
                continue
            if re.search(r"V2_[A-Z0-9_]*PATHS", stripped):
                problems.append(f"pin edit touches a V2 paths constant: {stripped[:80]}")
                continue
            key = re.fullmatch(r"['\"]?([A-Za-z_$][\w$.-]*)['\"]?\s*:.*", stripped)
            if key is None:
                problems.append(f"pin edit adds a non-field line: {stripped[:80]}")
                continue
            name = key.group(1)
            if name not in parent_keys:
                if re.search(r"review|accept|hash|digest|checksum|md5", name, re.I):
                    problems.append(f"pin edit adds a review or hash field: {name}")
                else:
                    problems.append(f"pin edit adds a new field: {name}")
    return problems


def _test_file_titles(text: str) -> list[str]:
    """Read the describe and it titles of a test file.

    Args:
        text: The test file text.

    Returns:
        The title strings in file order.
    """
    titles: list[str] = []
    for match in re.finditer(r"^\s*(?:describe|it)\(\s*['\"`]([^'\"`]+)['\"`]", text, re.M):
        titles.append(match.group(1))
    return titles


def _load_ae_row(test: unittest.TestCase, row_id: str) -> dict[str, Any]:
    """Load one architecture-enforcement row of the package record.

    Args:
        test: The calling test case.
        row_id: Either architecture-enforcement-tests or -types.

    Returns:
        The row map.
    """
    record = _load_record(test)
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("package record holds no rows list; P6.6 Green adds it")
    for row in rows:
        if isinstance(row, dict) and row.get("id") == row_id:
            assert isinstance(row, dict)
            return row
    test.fail(f"package record holds no {row_id} row; P6.6 Green adds it")
    raise AssertionError("unreachable")


def _ae_row_titles(
    test: unittest.TestCase, row: dict[str, Any], side: str
) -> tuple[list[Any], list[Any], str]:
    """Load one architecture-enforcement row side and return its titles, failing names, and log.

    Args:
        test: The calling test case.
        row: The architecture-enforcement row.
        side: Either control or candidate.

    Returns:
        The titles list, the failing list, and the log text.
    """
    side_map, log_text = _row_side(test, row, side)
    titles = side_map.get("titles")
    failing = side_map.get("failing")
    if not isinstance(titles, list) or not titles:
        test.fail(f"{row.get('id')} {side} titles are empty")
    if not isinstance(failing, list):
        test.fail(f"{row.get('id')} {side} failing list is not a list")
    assert isinstance(titles, list)
    assert isinstance(failing, list)
    counts = _vitest_counts(log_text)
    if counts is None:
        test.fail(f"{row.get('id')} {side} log holds no vitest count lines")
    assert counts is not None
    total = counts["tests_passed"] + counts["tests_failed"]
    if len(titles) != total:
        test.fail(f"{row.get('id')} {side} titles do not match the log counts")
    return titles, failing, log_text


def _gate_exit_for(
    test: unittest.TestCase, record: dict[str, Any], prefix: str, tree: str
) -> int:
    """Read the exit code of the gate entry that ran on one tree.

    Args:
        test: The calling test case.
        record: The package record.
        prefix: The gate id prefix.
        tree: The expected TREE_DIR value.

    Returns:
        The integer exit code.
    """
    for gate in _gate_entries(test, record, prefix):
        text = _read_text(REPO_ROOT / str(gate.get("log", "")))
        if text is None:
            continue
        if _labeled_line_value(text, "TREE_DIR=") == tree:
            exit_code = gate.get("exit")
            if not isinstance(exit_code, int):
                test.fail(f"gate {gate.get('id')} holds no integer exit")
            assert isinstance(exit_code, int)
            return exit_code
    test.fail(f"no {prefix} gate entry ran on {tree}")
    raise AssertionError("unreachable")


def _ts_import_specifier(source: str) -> str | None:
    """Read the specifier of the `import ts` line of a source file.

    Args:
        source: The source text.

    Returns:
        The module specifier, or None when the file has no `import ts` line.
    """
    match = re.search(r"^import\s+ts\s+from\s*[\"']([^\"']+)[\"']", source, re.M)
    return match.group(1) if match else None


def _mock_specifiers(source: str) -> tuple[list[str], list[str]]:
    """Read the vi.mock and importOriginal specifiers of a test file.

    Args:
        source: The test file text.

    Returns:
        The vi.mock first arguments and the importOriginal module names.
    """
    mocks = re.findall(r"vi\.mock\(\s*[\"']([^\"']+)[\"']", source)
    originals = re.findall(r"importOriginal<typeof import\([\"']([^\"']+)[\"']\)", source)
    return mocks, originals


class P6ActivityTutorialTests(unittest.TestCase):
    """Guards for the P6.5 activity-tutorial oxc-parser declaration."""

    def test_at_row_fixed(self) -> None:
        """Both activity-tutorial rows are fixed by P6.5."""
        for row_id in ("activity-tutorial-tests", "activity-tutorial-types"):
            row = _load_at_row(self, row_id)
            self.assertEqual(row.get("status"), "fixed")
            self.assertEqual(row.get("task"), "P6.5")
            for side in ("control", "candidate"):
                side_map = row.get(side)
                if not isinstance(side_map, dict):
                    self.fail(f"{row_id} holds no {side} map")
                assert isinstance(side_map, dict)
                if side_map.get("exit") != 0:
                    self.fail(f"{row_id} {side} exit is not 0")

    def test_at_declared(self) -> None:
        """oxc-parser 0.148.0 is a runtime dependency; unused typescript is dropped."""
        row = _load_at_row(self, "activity-tutorial-tests")
        packages = _load_record(self).get("packages")
        if not isinstance(packages, list):
            self.fail("package record holds no packages list")
        entry = next(
            (p for p in packages if isinstance(p, dict) and p.get("name") == "activity-tutorial"),
            None,
        )
        if entry is None:
            self.fail("package record holds no activity-tutorial packages entry")
        assert isinstance(entry, dict)
        declared = entry.get("declared", {})
        if not isinstance(declared, dict):
            self.fail("activity-tutorial packages entry holds no declared map")
        assert isinstance(declared, dict)
        if declared.get("oxc-parser") != "0.148.0":
            self.fail("activity-tutorial packages entry declares no oxc-parser 0.148.0")
        if declared.get("kind") != "dependencies":
            self.fail("oxc-parser belongs in dependencies: shipped src imports it")
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        try:
            proc = subprocess.run(
                ["rg", "-l", "--glob", "!node_modules/**", "-e", "from ['\"]oxc-parser['\"]", AT_IMPORTER],
                cwd=str(cand),
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the oxc importer scan could not run: {exc}")
        if proc.returncode == 2:
            self.fail(f"the oxc importer scan failed: {proc.stderr.strip()}")
        if proc.returncode != 0:
            self.fail("no activity-tutorial file imports oxc-parser")
        non_test = [
            p for p in proc.stdout.strip().splitlines()
            if p.strip() and "/__tests__/" not in p and not p.strip().endswith(".test.ts")
        ]
        if not non_test:
            self.fail("only test files import oxc-parser; the kind cannot be dependencies")
        manifest_text = _read_text(cand / AT_MANIFEST_REL)
        if manifest_text is None:
            self.fail("candidate activity-tutorial manifest is missing")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except json.JSONDecodeError as exc:
            self.fail(f"candidate manifest does not parse: {exc}")
        deps = manifest.get("dependencies")
        if not isinstance(deps, dict) or deps.get("oxc-parser") != "0.148.0":
            self.fail("candidate manifest holds no exact oxc-parser 0.148.0 dependency")
        try:
            proc = subprocess.run(
                ["rg", "-l", "--glob", "!node_modules/**", "--glob", "!__tests__/**", "-e", "from ['\"]typescript['\"]", AT_IMPORTER],
                cwd=str(cand),
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the typescript importer scan could not run: {exc}")
        if proc.returncode == 2:
            self.fail(f"the typescript importer scan failed: {proc.stderr.strip()}")
        if proc.returncode == 0:
            still = [p for p in proc.stdout.strip().splitlines() if p.strip()]
            self.assertIn("typescript", deps, f"typescript is still imported by {still}")
        else:
            self.assertNotIn("typescript", deps if isinstance(deps, dict) else {})
        lock_text = _read_text(cand / "pnpm-lock.yaml")
        if lock_text is None:
            self.fail("candidate lockfile is missing")
        assert lock_text is not None
        if _lock_importer_versions(lock_text, AT_IMPORTER).get("oxc-parser") != "0.148.0":
            self.fail("the lock importer of activity-tutorial holds no oxc-parser 0.148.0")

    def test_at_parity(self) -> None:
        """The checker parity corpus agrees on the control and on the candidate."""
        row = _load_at_row(self, "activity-tutorial-tests")
        parity = row.get("parity")
        if not isinstance(parity, dict):
            self.fail("activity-tutorial-tests row holds no parity map")
        assert isinstance(parity, dict)
        script_value = parity.get("script")
        if not isinstance(script_value, str) or not script_value.startswith(
            EVIDENCE6_REL + "/scripts/"
        ):
            self.fail("activity-tutorial-tests parity names no script under evidence/phase6/scripts/")
        assert isinstance(script_value, str)
        script_text = _read_text(REPO_ROOT / script_value)
        if script_text is None:
            self.fail(f"parity script is missing: {script_value}")
        assert script_text is not None
        if "parseSync" not in script_text:
            self.fail("parity corpus never calls the parser")
        texts: list[str] = []
        for key in ("control_log", "candidate_log", "log"):
            value = parity.get(key)
            if isinstance(value, str) and value:
                text = _read_text(REPO_ROOT / value)
                if text is None:
                    self.fail(f"parity {key} is missing: {value}")
                assert text is not None
                texts.append(text)
        if not texts:
            self.fail("activity-tutorial-tests parity names no log")
        reference: tuple[int | None, int | None] | None = None
        recorded_ids: set[str] | None = None
        for text in texts:
            cases, total, agreed = _parse_parity_cases(text)
            for problem in _parity_count_problems(cases, total, agreed):
                self.fail(f"recorded parity run miscounts: {problem}")
            ids = {case_id for case_id, _, _, _ in cases}
            if recorded_ids is None:
                recorded_ids = ids
            elif recorded_ids != ids:
                self.fail("recorded parity logs name different cases")
            for problem in _at_parity_problems(cases):
                self.fail(f"recorded parity run is broken: {problem}")
            self.assertEqual(agreed, total)
            if reference is None:
                reference = (total, agreed)
            else:
                self.assertEqual((total, agreed), reference)
        ctrl = _ctrl_dir()
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        try:
            proc = subprocess.run(
                ["node", script_value, str(ctrl), str(cand)],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
                timeout=300,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the parity script could not run: {exc}")
        if proc.returncode != 0:
            self.fail(f"the parity script exits non-zero: {proc.stderr.strip()[-500:]}")
        cases, total, agreed = _parse_parity_cases(proc.stdout)
        for problem in _parity_count_problems(cases, total, agreed):
            self.fail(f"fresh parity run miscounts: {problem}")
        for problem in _at_parity_problems(cases):
            self.fail(f"fresh parity run is broken: {problem}")
        self.assertEqual(agreed, total)
        self.assertEqual((total, agreed), reference)
        if recorded_ids is not None:
            fresh_ids = {case_id for case_id, _, _, _ in cases}
            if fresh_ids != recorded_ids:
                self.fail("fresh parity run names other cases than the record")

    def test_at_rows(self) -> None:
        """Types are clean and the candidate failures stay inside the control set."""
        types_row = _load_at_row(self, "activity-tutorial-types")
        for side in ("control", "candidate"):
            side_map = types_row.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"activity-tutorial-types holds no {side} map")
            assert isinstance(side_map, dict)
            if side_map.get("exit") != 0:
                self.fail(f"activity-tutorial-types {side} exit is not 0")
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"activity-tutorial-types {side} holds no log path")
            text = _read_text(REPO_ROOT / log_value)
            if text is None:
                self.fail(f"activity-tutorial-types {side} log is missing: {log_value}")
            assert text is not None
            if _labeled_int(text, "TYPES_EXIT=") != 0:
                self.fail(f"activity-tutorial-types {side} types exit is not 0")
            if _labeled_int(text, "DIAGNOSTICS=") != 0:
                self.fail(f"activity-tutorial-types {side} diagnostics are not 0")
        row = _load_at_row(self, "activity-tutorial-tests")
        control_titles, control_failing, _ = _at_row_titles(self, row, "control")
        candidate_titles, candidate_failing, _ = _at_row_titles(self, row, "candidate")
        self.assertEqual(
            sorted(str(t) for t in candidate_titles),
            sorted(str(t) for t in control_titles),
        )
        for name in candidate_failing:
            self.assertIn(name, control_failing)
        protocol = [t for t in candidate_titles if AT_PROTOCOL_MARKER in str(t)]
        if len(protocol) < 3:
            self.fail("the three protocol tests are missing from the candidate titles")
        for name in candidate_failing:
            self.assertNotIn(AT_PROTOCOL_MARKER, str(name))

    def test_at_prebuild(self) -> None:
        """Each tree rebuilds the activity-tutorial dist from its own source."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        entries = _gate_entries(self, record, "P6.5-prebuild")
        seen: dict[str, str] = {}
        for gate in entries:
            command = gate.get("command", "")
            if "@reading-advantage/activity-tutorial..." not in str(command):
                self.fail(f"gate {gate.get('id')} uses no '<package>...' prebuild filter")
            if "@reading-advantage/activity-tutorial^" in str(command):
                self.fail(f"gate {gate.get('id')} uses the deps-only prebuild filter")
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen[tree] = text
            if _labeled_int(text, "PREBUILD_EXIT=") != 0:
                self.fail(f"gate {gate.get('id')} prebuild exit is not 0")
            start = _labeled_int(text, "START_EPOCH=")
            if start is None:
                self.fail(f"gate {gate.get('id')} log holds no START_EPOCH line")
            assert start is not None
            dist_dir = Path(tree) / "packages" / "activity-tutorial" / "dist"
            checker = dist_dir / "checker.js"
            if not checker.is_file():
                self.fail(f"gate {gate.get('id')} built no dist/checker.js")
            try:
                newest = max(p.stat().st_mtime for p in dist_dir.rglob("*") if p.is_file())
            except (OSError, ValueError):
                self.fail(f"gate {gate.get('id')} dist holds no file")
                raise AssertionError("unreachable")
            if int(newest) < start:
                self.fail(f"gate {gate.get('id')} dist is older than the gate")
        self.assertEqual(set(seen), {str(_ctrl_dir()), str(cand)})

    def test_at_dist_probe(self) -> None:
        """The built checker loads in plain Node against the declared parser."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        ctrl = _ctrl_dir()
        entries = _gate_entries(self, record, "P6.5-dist-probe")
        seen: set[str] = set()
        for gate in entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen.add(tree)
            if _labeled_line_value(text, "DIST_CHECKER_IMPORT=") != ("oxc-parser" if tree == str(cand) else "typescript"):
                self.fail(f"gate {gate.get('id')} log names another checker import")
            if _labeled_int(text, "DIST_LOAD_OK=") != 1:
                self.fail(f"gate {gate.get('id')} dist probe did not load")
        self.assertEqual(seen, {str(ctrl), str(cand)})
        for tree, expected in ((ctrl, "typescript"), (cand, "oxc-parser")):
            checker = tree / "packages" / "activity-tutorial" / "dist" / "checker.js"
            checker_text = _read_text(checker)
            if checker_text is None:
                self.fail(f"dist checker is missing on {tree}")
            assert checker_text is not None
            if not re.search(rf"""from\s*["']{expected}["']|require\(\s*["']{expected}["']\s*\)""", checker_text):
                self.fail(f"dist checker on {tree} does not import {expected}")
        cand_dist = cand / "packages" / "activity-tutorial" / "dist" / "checker.js"
        try:
            proc = subprocess.run(
                ["node", "--input-type=module", "-e",
                 f"import({str(cand_dist)!r}).then(() => console.log('DIST_LOAD_OK=1'))"],
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the dist load probe could not run: {exc}")
        if proc.returncode != 0:
            self.fail(f"the candidate dist checker does not load in plain Node: {proc.stderr.strip()[-300:]}")
        if _labeled_int(proc.stdout, "DIST_LOAD_OK=") != 1:
            self.fail("the candidate dist load probe prints no DIST_LOAD_OK=1")

    def test_at_exports_equal(self) -> None:
        """The declaration export names are equal on both trees."""
        row = _load_at_row(self, "activity-tutorial-tests")
        exports = row.get("exports")
        if not isinstance(exports, dict):
            self.fail("activity-tutorial-tests row holds no exports map")
        assert isinstance(exports, dict)
        for side in ("control", "candidate"):
            value = exports.get(f"{side}_log")
            if not isinstance(value, str) or not value:
                self.fail(f"activity-tutorial-tests exports holds no {side} log")
            path = REPO_ROOT / value
            text = _read_text(path)
            if text is None:
                self.fail(f"activity-tutorial-tests exports {side} log is missing: {value}")
            assert text is not None
            if _labeled_int(text, "DTS_EXPORTS_EQUAL=") != 1:
                self.fail(f"activity-tutorial-tests exports {side} are not equal")
        ctrl = _ctrl_dir()
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        for name in ("dist/checker.d.ts", "dist/index.d.ts"):
            sets = []
            for tree in (ctrl, cand):
                path = tree / "packages" / "activity-tutorial" / name
                text = _read_text(path)
                if text is None:
                    self.fail(f"declaration is missing: {name} on {tree}")
                assert text is not None
                names = _dts_exports(text, path.parent)
                if not names:
                    self.fail(f"declaration exports nothing: {name} on {tree}")
                sets.append(names)
            if sets[0] != sets[1]:
                self.fail(f"declaration exports differ: {name}")

    def test_at_lint(self) -> None:
        """The candidate eslint findings stay inside the control set."""
        row = _load_at_row(self, "activity-tutorial-tests")
        lint = row.get("lint")
        if not isinstance(lint, dict):
            self.fail("activity-tutorial-tests row holds no lint map")
        assert isinstance(lint, dict)
        pairs: dict[str, set[tuple[str, int]]] = {}
        for side in ("control", "candidate"):
            value = lint.get(f"{side}_log")
            if not isinstance(value, str) or not value:
                self.fail(f"activity-tutorial-tests lint holds no {side} log")
            text = _read_text(REPO_ROOT / value)
            if text is None:
                self.fail(f"activity-tutorial-tests lint {side} log is missing: {value}")
            assert text is not None
            pairs[side] = _eslint_rule_lines(text)
        for pair in pairs["candidate"]:
            self.assertIn(pair, pairs["control"])

    def test_at_res(self) -> None:
        """oxc-parser resolves exact on the candidate from the package directory."""
        _load_at_row(self, "activity-tutorial-tests")
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        entries = _gate_entries(self, record, "P6.5-res")
        seen: set[str] = set()
        for gate in entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen.add(tree)
            if _labeled_line_value(text, "RESOLVED_oxc-parser_activity-tutorial=") != "0.148.0":
                self.fail(f"gate {gate.get('id')} log holds no pinned oxc-parser resolution")
        self.assertIn(str(cand), seen)
        version = _resolve_package_version(cand / AT_IMPORTER, "oxc-parser")
        if version != "0.148.0":
            self.fail(f"oxc-parser resolves {version} from the candidate package, not 0.148.0")

    def test_at_consumers_listed(self) -> None:
        """The record lists every app that loads domain or activity-tutorial."""
        row = _load_at_row(self, "activity-tutorial-tests")
        consumers = row.get("consumers")
        if not isinstance(consumers, list) or not consumers:
            self.fail("activity-tutorial-tests row holds no consumers list")
        assert isinstance(consumers, list)
        expected = _tutorial_consumers()
        if not expected:
            self.fail("no manifest depends on domain or activity-tutorial")
        covered: set[str] = set()
        for entry in consumers:
            if not isinstance(entry, str) or not entry:
                self.fail("activity-tutorial-tests consumers holds a bad entry")
            for manifest in expected:
                name = manifest.split("/")[-2] if "/" in manifest else manifest
                if entry == manifest or entry == name or manifest.endswith("/" + entry):
                    covered.add(manifest)
                    break
        missing = expected - covered
        if missing:
            self.fail(f"consumers list is short: {sorted(missing)}")

    def test_domain_row_closed(self) -> None:
        """The integration test passes on the candidate after the tutorial build."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        entries = _gate_entries(self, record, "P6.5-domain-int")
        seen: set[str] = set()
        for gate in entries:
            command = gate.get("command", "")
            if "activity-drizzle-integration" not in str(command):
                self.fail(f"gate {gate.get('id')} does not run the integration test")
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen.add(tree)
            if _vitest_counts(text) is None:
                self.fail(f"gate {gate.get('id')} log holds no vitest count lines")
        self.assertIn(str(cand), seen)

    def test_p65_patch_scope(self) -> None:
        """The P6-5 patch touches only packages/activity-tutorial plus the declared lock lines."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-5-*.patch"))
        if not exports:
            self.fail(f"P6-5 patch export is missing: {patches_dir}/P6-5-*.patch")
        if len(exports) != 1:
            self.fail(f"P6-5 patch export names more than one file: {exports}")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-5 patch export is unreadable: {exports[0]}")
        assert text is not None
        record = _load_record(self)
        commits = record.get("candidate", {}).get("task_commits", [])
        if not isinstance(commits, list) or len(commits) < 6:
            self.fail("package record names no P6.5 task commit")
        fix = commits[5]
        code, output = _tree_git(cand, ["rev-parse", f"{fix}^"])
        if code != 0 or output.strip() != commits[4]:
            self.fail("the P6.5 commit does not follow the P6.4 commit")
        code, output = _tree_git(cand, ["show", "--format=", fix])
        if code != 0:
            self.fail(f"the P6.5 commit could not be read: {output.strip()}")
        for problem in _hunk_problems(_patch_hunks(text), _patch_hunks(output)):
            self.fail(f"the P6-5 patch export differs from the tree: {problem}")
        for path, _ in _patch_hunks(text):
            if path == "pnpm-lock.yaml":
                continue
            if not path.startswith("packages/activity-tutorial/"):
                self.fail(f"the P6-5 patch touches an out-of-scope path: {path}")
        packages = record.get("packages", [])
        allowed, new_keys, removals = _task_lock_allowances(
            self, record, "P6.5", "packages/activity-tutorial"
        )
        code, parent_lock = _tree_git(cand, ["show", f"{commits[4]}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P6.5 lockfile could not be read")
        code, child_manifest = _tree_git(cand, ["show", f"{fix}:{AT_MANIFEST_REL}"])
        self.assertEqual(code, 0, "the P6.5 manifest could not be read")
        try:
            child_data = json.loads(child_manifest)
        except json.JSONDecodeError as exc:
            self.fail(f"the P6.5 manifest does not parse: {exc}")
        assert isinstance(child_data, dict)
        child_deps: dict[str, Any] = {}
        for section in ("dependencies", "devDependencies"):
            section_map = child_data.get(section)
            if isinstance(section_map, dict):
                child_deps.update(section_map)
        for _importer, dep in sorted(removals):
            if dep in child_deps:
                self.fail(f"declared removal {dep} is still declared by the P6.5 manifest")
        for problem in _lock_scope_problems(
            parent_lock, child_lock, allowed, new_keys, removals, "packages/activity-tutorial"
        ):
            self.fail(f"P6.5 lock diff is out of scope: {problem}")

    def test_p65_no_escape(self) -> None:
        """The P6-5 patch adds no type-safety escape."""
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-5-*.patch"))
        if not exports:
            self.fail(f"P6-5 patch export is missing: {patches_dir}/P6-5-*.patch")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-5 patch export is unreadable: {exports[0]}")
        assert text is not None
        hits = escape_added(text)
        if hits:
            self.fail(f"the P6-5 patch adds an escape: {hits[0]}")

    def test_p65_gates(self) -> None:
        """The P6.5 gates cover prebuild, types, dist, tests, parity, res, and lint."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        for prefix, kinds in (
            ("P6.5-prebuild", {"control", "candidate"}),
            ("P6.5-types", {"control", "candidate"}),
            ("P6.5-dist-probe", {"control", "candidate"}),
            ("P6.5-tests", {"control", "candidate"}),
            ("P6.5-parity", {"control", "candidate"}),
            ("P6.5-lint", {"control", "candidate"}),
        ):
            entries = _gate_entries(self, record, prefix)
            seen = set()
            for gate in entries:
                text = _gate_log(self, gate, "")
                tree = _labeled_line_value(text, "TREE_DIR=")
                if tree is None:
                    self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
                assert tree is not None
                seen.add("control" if tree == ctrl else "candidate" if tree == cand_dir else tree)
                if prefix == "P6.5-types":
                    if _labeled_int(text, "TYPES_EXIT=") != 0:
                        self.fail(f"gate {gate.get('id')} types exit is not 0")
                    if _labeled_int(text, "DIAGNOSTICS=") != 0:
                        self.fail(f"gate {gate.get('id')} diagnostics are not 0")
                if prefix == "P6.5-tests" and _vitest_counts(text) is None:
                    self.fail(f"gate {gate.get('id')} log holds no vitest count lines")
                if prefix == "P6.5-prebuild" and _labeled_int(text, "PREBUILD_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} prebuild exit is not 0")
                if prefix == "P6.5-dist-probe" and _labeled_int(text, "DIST_LOAD_OK=") != 1:
                    self.fail(f"gate {gate.get('id')} dist probe did not load")
                if prefix == "P6.5-dist-probe" and _labeled_line_value(text, "DIST_CHECKER_IMPORT=") is None:
                    self.fail(f"gate {gate.get('id')} log holds no dist import line")
            self.assertEqual(seen, kinds)


class P6ArchitectureTests(unittest.TestCase):
    """Guards for the P6.6 architecture-enforcement alias follow-through."""

    def test_ae_row_fixed(self) -> None:
        """Both architecture-enforcement rows are fixed by P6.6."""
        for row_id in ("architecture-enforcement-tests", "architecture-enforcement-types"):
            row = _load_ae_row(self, row_id)
            self.assertEqual(row.get("status"), "fixed")
            self.assertEqual(row.get("task"), "P6.6")
            for side in ("control", "candidate"):
                side_map = row.get(side)
                if not isinstance(side_map, dict):
                    self.fail(f"{row_id} holds no {side} map")
                assert isinstance(side_map, dict)
                if side_map.get("exit") != 0 and not (
                    row_id == "architecture-enforcement-tests" and side_map.get("exit") == 1
                ):
                    self.fail(f"{row_id} {side} exit is not 0 or the BE-P6-1 1")

    def test_ae_cost_mock_follows_analyzer(self) -> None:
        """The cost mock, its importOriginal, and its ts import follow the analyzer to typescript5."""
        _load_ae_row(self, "architecture-enforcement-tests")
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        analyzer_text = _read_text(cand / AE_CHECKER_REL)
        if analyzer_text is None:
            self.fail(f"candidate analyzer is missing: {AE_CHECKER_REL}")
        assert analyzer_text is not None
        analyzer_spec = _ts_import_specifier(analyzer_text)
        if analyzer_spec != "typescript5":
            self.fail(f"candidate analyzer imports {analyzer_spec}, not typescript5")
        test_text = _read_text(cand / AE_COST_TEST_REL)
        if test_text is None:
            self.fail(f"candidate cost test is missing: {AE_COST_TEST_REL}")
        assert test_text is not None
        test_spec = _ts_import_specifier(test_text)
        if test_spec != analyzer_spec:
            self.fail("the cost test ts import does not name the analyzer specifier")
        mocks, originals = _mock_specifiers(test_text)
        if analyzer_spec not in mocks:
            self.fail("no vi.mock names the analyzer specifier")
        for original in originals:
            if "typescript" in original and original != analyzer_spec:
                self.fail("an importOriginal names another compiler module")
        ctrl_test = _read_text(_ctrl_dir() / AE_COST_TEST_REL)
        if ctrl_test is None:
            self.fail(f"control cost test is missing: {AE_COST_TEST_REL}")
        assert ctrl_test is not None
        self.assertEqual(
            sorted(_test_file_titles(ctrl_test)),
            sorted(_test_file_titles(test_text)),
            "the cost test titles differ between the trees",
        )
        row = _load_ae_row(self, "architecture-enforcement-tests")
        candidate_titles = row.get("candidate", {}).get("titles", []) if isinstance(row.get("candidate"), dict) else []
        candidate_failing = row.get("candidate", {}).get("failing", []) if isinstance(row.get("candidate"), dict) else []
        control_titles = row.get("control", {}).get("titles", []) if isinstance(row.get("control"), dict) else []
        control_failing = row.get("control", {}).get("failing", []) if isinstance(row.get("control"), dict) else []
        assert isinstance(candidate_titles, list)
        assert isinstance(candidate_failing, list)
        assert isinstance(control_titles, list)
        assert isinstance(control_failing, list)
        cost_titles = [t for t in candidate_titles if AE_COST_MARKER in str(t)]
        if not cost_titles:
            self.fail("the cost test is missing from the candidate titles")
        for name in candidate_failing:
            self.assertNotIn(AE_COST_MARKER, str(name))
        for name in control_failing:
            self.assertNotIn(AE_COST_MARKER, str(name))

    def test_ae_types_narrow(self) -> None:
        """tsconfig sets types to ["node"] and the manifest adds no @types package."""
        _load_ae_row(self, "architecture-enforcement-types")
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        for label, tree in (("control", _ctrl_dir()), ("candidate", cand)):
            text = _read_text(tree / AE_TSCONFIG_REL)
            if text is None:
                self.fail(f"{label} tsconfig is missing")
            assert text is not None
            try:
                config = json.loads(text)
            except json.JSONDecodeError as exc:
                self.fail(f"{label} tsconfig does not parse: {exc}")
            assert isinstance(config, dict)
            if label == "candidate":
                if config.get("compilerOptions", {}).get("types") != ["node"]:
                    self.fail('candidate tsconfig sets no narrow "types": ["node"]')
        for path in (AE_MANIFEST_REL,):
            control_manifest = _read_text(_ctrl_dir() / path)
            candidate_manifest = _read_text(cand / path)
            if control_manifest is None or candidate_manifest is None:
                self.fail("an architecture-enforcement manifest is missing")
            assert control_manifest is not None
            assert candidate_manifest is not None
            try:
                control_data = json.loads(control_manifest)
                candidate_data = json.loads(candidate_manifest)
            except json.JSONDecodeError as exc:
                self.fail(f"a manifest does not parse: {exc}")
            assert isinstance(control_data, dict)
            assert isinstance(candidate_data, dict)
            control_types = {k for k in control_data.get("devDependencies", {}) if isinstance(k, str) and k.startswith("@types/")}
            control_types |= {k for k in control_data.get("dependencies", {}) if isinstance(k, str) and k.startswith("@types/")}
            candidate_types = {k for k in candidate_data.get("devDependencies", {}) if isinstance(k, str) and k.startswith("@types/")}
            candidate_types |= {k for k in candidate_data.get("dependencies", {}) if isinstance(k, str) and k.startswith("@types/")}
            if candidate_types != control_types:
                self.fail("the candidate manifest changes the @types set")

    def test_ae_alias_declared(self) -> None:
        """typescript5 is an exact alias dependency and typescript is unchanged."""
        row = _load_ae_row(self, "architecture-enforcement-tests")
        packages = _load_record(self).get("packages")
        if not isinstance(packages, list):
            self.fail("package record holds no packages list")
        entry = next(
            (p for p in packages if isinstance(p, dict) and p.get("name") == "architecture-enforcement"),
            None,
        )
        if entry is None:
            self.fail("package record holds no architecture-enforcement packages entry")
        assert isinstance(entry, dict)
        declared = entry.get("declared", {})
        if not isinstance(declared, dict):
            self.fail("architecture-enforcement packages entry holds no declared map")
        assert isinstance(declared, dict)
        if declared.get("typescript5") != "npm:typescript@5.9.3":
            self.fail("the record declares no typescript5 npm:typescript@5.9.3")
        if declared.get("kind") != "dependencies":
            self.fail("typescript5 belongs in dependencies: shipped code imports it")
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        manifest_text = _read_text(cand / AE_MANIFEST_REL)
        if manifest_text is None:
            self.fail("candidate architecture-enforcement manifest is missing")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except json.JSONDecodeError as exc:
            self.fail(f"candidate manifest does not parse: {exc}")
        assert isinstance(manifest, dict)
        deps = manifest.get("dependencies")
        if not isinstance(deps, dict):
            self.fail("candidate manifest holds no dependencies map")
        assert isinstance(deps, dict)
        if deps.get("typescript5") != "npm:typescript@5.9.3":
            self.fail("candidate manifest holds no exact typescript5 alias")
        if deps.get("typescript") != "5.9.3":
            self.fail("candidate manifest moves the typescript pin")
        lock_text = _read_text(cand / "pnpm-lock.yaml")
        if lock_text is None:
            self.fail("candidate lockfile is missing")
        assert lock_text is not None
        versions = _lock_importer_versions(lock_text, AE_IMPORTER)
        if versions.get("typescript5") is None or "5.9.3" not in versions["typescript5"]:
            self.fail("the lock importer of architecture-enforcement holds no typescript5 5.9.3")
        if versions.get("typescript") != "7.0.2":
            self.fail("the lock importer of architecture-enforcement holds no typescript 7.0.2")

    def test_ae_full_suite(self) -> None:
        """The candidate failures stay inside {BE-P6-1, BE-P6-3} with identical lines."""
        row = _load_ae_row(self, "architecture-enforcement-tests")
        control_titles, control_failing, control_log = _ae_row_titles(self, row, "control")
        candidate_titles, candidate_failing, candidate_log = _ae_row_titles(self, row, "candidate")
        self.assertEqual(
            sorted(str(t) for t in candidate_titles),
            sorted(str(t) for t in control_titles),
        )
        control = _be_p63_facts(control_log)
        candidate = _be_p63_facts(candidate_log)
        if sorted(control["fails"]) != sorted(_canon_test_name(str(n)) for n in control_failing):
            self.fail("the control record differs from the raw log failing set")
        if sorted(candidate["fails"]) != sorted(_canon_test_name(str(n)) for n in candidate_failing):
            self.fail("the candidate record differs from the raw log failing set")
        for side, facts in (("control", control), ("candidate", candidate)):
            if bool(facts["fails"]) != (row[side].get("exit") == 1):
                self.fail(f"architecture-enforcement-tests {side} exit contradicts its failing set")
        for problem in _be_p63_exception_problems(control, candidate):
            self.fail(problem)
        if AE_BE_ASSERTION not in control_log or AE_BE_ASSERTION not in candidate_log:
            self.fail("the BE-P6-1 identifier assertion is missing from a log")
        for name in candidate_failing:
            self.assertNotIn(AE_COST_MARKER, str(name))
        for name in candidate_failing:
            self.assertNotIn("architecture-ci-input-pin", str(name))
        for name in control_failing:
            self.assertNotIn(AE_COST_MARKER, str(name))
            self.assertNotIn("architecture-ci-input-pin", str(name))

    def test_ae_pin_scope(self) -> None:
        """Decision gate G6.0: only existing pin fields change, and the pin tests pass."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        pin = record.get("pin")
        if not isinstance(pin, dict):
            self.fail("package record holds no pin map; G6.0 Green adds it")
        assert isinstance(pin, dict)
        decision = pin.get("decision")
        if decision == "blocked":
            owner = pin.get("owner_task")
            question = pin.get("owner_question")
            if owner != "orchestrator" or not isinstance(question, str) or not question:
                self.fail("a blocked G6.0 names no orchestrator owner question")
            return
        if decision != "refresh":
            self.fail('G6.0 decision is neither "refresh" nor "blocked"')
        errors = pin.get("errors_before")
        expected_errors = {
            "Analyzer implementation tree hash does not match current bytes",
            "Implementation and test tree hash does not match current bytes",
            "Analyzer input snapshot hash does not match current bytes",
            "Analyzer report hashes do not match current byte-identical reports",
        }
        if not isinstance(errors, list) or set(errors) != expected_errors:
            self.fail("G6.0 names other pin errors than the four recorded ones")
        for key in ("command_preview_log", "preview_log", "refresh_log", "pin_tests_log"):
            value = pin.get(key)
            if not isinstance(value, str) or not value:
                self.fail(f"G6.0 pin map holds no {key}")
            text = _read_text(REPO_ROOT / value)
            if text is None:
                self.fail(f"G6.0 {key} is missing: {value}")
        assert isinstance(pin.get("command_preview_log"), str)
        assert isinstance(pin.get("preview_log"), str)
        assert isinstance(pin.get("refresh_log"), str)
        assert isinstance(pin.get("pin_tests_log"), str)
        preview = _read_text(REPO_ROOT / pin["preview_log"])
        refresh = _read_text(REPO_ROOT / pin["refresh_log"])
        pin_tests = _read_text(REPO_ROOT / pin["pin_tests_log"])
        assert preview is not None
        assert refresh is not None
        assert pin_tests is not None
        if _labeled_int(preview, "PREVIEW_OK=") != 1:
            self.fail("the pin preview did not pass")
        if _labeled_line_value(preview, "TREE_VALUES_MATCH_COMMAND_PREVIEW=") != "1":
            self.fail("the pin preview values differ from the command preview")
        for label in ("REFRESH_OK=", "REFRESH_NEW_FIELD=", "REFRESH_WIDER_PATHS=", "REFRESH_NEW_HASH="):
            value = _labeled_int(refresh, label)
            if value is None:
                self.fail(f"the pin refresh log holds no {label} line")
            expected = 1 if label == "REFRESH_OK=" else 0
            if value != expected:
                self.fail(f"the pin refresh log breaks G6.0: {label}{value}")
        if _labeled_int(pin_tests, "EXIT=") != 0:
            self.fail("the pin tests do not pass on the candidate")
        pin_counts = _vitest_counts(pin_tests)
        if pin_counts is None or pin_counts.get("tests_passed", 0) < 1:
            self.fail("the pin tests log holds no passing test count")
        files = pin.get("files")
        if not isinstance(files, list) or not files:
            self.fail("G6.0 pin map holds no refreshed file list")
        assert isinstance(files, list)
        refreshed = pin.get("refreshed_fields")
        expected_refreshed = [
            "analyzerImplementationTreeSha256",
            "implementationAndTestTreeSha256",
            "reviewSubjectSha256",
        ]
        if not isinstance(refreshed, list) or sorted(refreshed) != sorted(expected_refreshed):
            self.fail("G6.0 refreshed fields are not exactly the two tree pins and the review subject")
        not_refreshed = pin.get("not_refreshed")
        if not isinstance(not_refreshed, list) or not {"analyzerInputSnapshotSha256", "reportSha256s"} <= set(not_refreshed):
            self.fail("G6.0 leaves the input snapshot and report hashes out of the held list")
        changed = [line for line in refresh.splitlines() if line.startswith("REFRESH_CHANGED_FIELD=")]
        if sorted(line.split("=", 1)[1] for line in changed) != sorted(expected_refreshed):
            self.fail("the refresh log changes other fields than the three refreshed ones")
        commits = record.get("candidate", {}).get("task_commits", [])
        if not isinstance(commits, list) or len(commits) < 7:
            self.fail("package record names no P6.6 task commit")
        fix = commits[6]
        code, output = _tree_git(cand, ["rev-parse", f"{fix}^"])
        if code != 0 or output.strip() != commits[5]:
            self.fail("the P6.6 commit does not follow the P6.5 commit")
        FileChanges = dict[str, list[str]]
        file_changes: FileChanges = {"added": [], "removed": []}
        for name in files:
            if not isinstance(name, str) or not name.startswith("packages/architecture-enforcement/"):
                self.fail(f"G6.0 pin file is out of scope: {name}")
            code, parent_text = _tree_git(cand, ["show", f"{commits[5]}:{name}"])
            if code != 0:
                self.fail(f"the parent pin file could not be read: {name}")
            code, child_text = _tree_git(cand, ["show", f"{fix}:{name}"])
            if code != 0:
                self.fail(f"the P6.6 pin file could not be read: {name}")
            for problem in _pin_scope_problems(parent_text, child_text):
                self.fail(f"G6.0 pin edit is out of scope in {name}: {problem}")
            code, diff_text = _tree_git(cand, ["diff", "--unified=0", commits[5], fix, "--", name])
            if code != 0:
                self.fail(f"the P6.6 pin diff could not be read: {name}")
            for line in diff_text.splitlines():
                if line.startswith("+") and not line.startswith("+++"):
                    body = line[1:].strip()
                    if body and body not in ("{", "}", "[", "]", ","):
                        file_changes["added"].append(body)
                elif line.startswith("-") and not line.startswith("---"):
                    body = line[1:].strip()
                    if body and body not in ("{", "}", "[", "]", ","):
                        file_changes["removed"].append(body)
        if len(file_changes["added"]) != 3 or len(file_changes["removed"]) != 3:
            self.fail(
                "the P6.6 pin manifest diff is not exactly three scalar lines: "
                f"{len(file_changes['added'])} added, {len(file_changes['removed'])} removed"
            )
        child_manifest_text = _read_text(cand / "packages" / "architecture-enforcement" / "src" / "config" / "analyzer-reconciliation.v2.json")
        if child_manifest_text is None:
            child_manifest_text = _tree_git(cand, ["show", f"{fix}:packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json"])[1]
        try:
            child_manifest = json.loads(child_manifest_text)
        except ValueError:
            self.fail("the P6.6 v2 manifest does not parse")
            raise AssertionError("unreachable")
        assert isinstance(child_manifest, dict)
        for field in expected_refreshed:
            preview_value = _labeled_line_value(preview, f"TWO_TREE_{field}_NEW=")
            if preview_value is None:
                self.fail(f"the pin preview names no new value for {field}")
            if child_manifest.get(field) != preview_value:
                self.fail(f"the refreshed {field} differs from the command preview")
        code, status = _tree_git(cand, ["status", "--short", "--", AE_V2_MANIFEST_REL])
        if code != 0:
            self.fail("the working tree status of the v2 manifest could not be read")
        code, committed_manifest = _tree_git(cand, ["show", f"{fix}:{AE_V2_MANIFEST_REL}"])
        if code != 0:
            self.fail("the committed v2 manifest could not be read")
        live_manifest = _read_text(cand / AE_V2_MANIFEST_REL)
        for problem in _manifest_drift_problems(status, live_manifest, committed_manifest):
            self.fail(f"G6.0 dirty tree: {problem}")

    def test_ae_tsx_load(self) -> None:
        """tsx loads the analyzer on both trees against TypeScript 5.9.3."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        cand_dir = str(cand)
        entries = _gate_entries(self, record, "P6.6-tsx-load")
        seen: set[str] = set()
        for gate in entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen.add(tree)
            if _labeled_int(text, "ANALYZER_LOAD_OK=") != 1:
                self.fail(f"gate {gate.get('id')} analyzer load did not pass")
            if _labeled_line_value(text, "ANALYZER_COMPILER_VERSION=") != "5.9.3":
                self.fail(f"gate {gate.get('id')} analyzer uses another compiler")
            expected_import = "typescript5" if tree == cand_dir else "typescript"
            if _labeled_line_value(text, "ANALYZER_IMPORT=") != expected_import:
                self.fail(f"gate {gate.get('id')} analyzer imports another module")
        self.assertEqual(seen, {str(_ctrl_dir()), cand_dir})
        version = _resolve_aliased_version(cand / AE_IMPORTER, "typescript5")
        if version != "5.9.3":
            self.fail("typescript5 does not resolve to 5.9.3 from the candidate package")

    def test_ae_backend_consumer(self) -> None:
        """The indirect backend consumer passes on both trees, or fails closed."""
        row = _load_ae_row(self, "architecture-enforcement-tests")
        backend = row.get("backend_consumer")
        if not isinstance(backend, dict):
            self.fail("architecture-enforcement-tests row holds no backend_consumer map")
        assert isinstance(backend, dict)
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        gate_entries = _gate_entries(self, record, "P6.6-backend-consumer")
        seen: dict[str, str] = {}
        for gate in gate_entries:
            text = _gate_log(self, gate, "", (0, 1))
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen[tree] = text
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        self.assertEqual(set(seen), {str(_ctrl_dir()), str(cand)})
        for side, tree in (("control", str(_ctrl_dir())), ("candidate", str(cand))):
            failing = backend.get(f"{side}_failing")
            log_value = backend.get(f"{side}_log")
            if not isinstance(failing, list):
                self.fail(f"backend consumer {side} failing names are not a list")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"backend consumer {side} holds no log path")
            text = seen[tree]
            parsed = [_canon_test_name(n) for n in _vitest_failed_names(text)]
            if sorted(_canon_test_name(str(n)) for n in failing) != sorted(parsed):
                self.fail(f"backend consumer {side} record differs from the raw log")
            counts = _vitest_counts(text)
            if counts is None:
                self.fail(f"backend consumer {side} log holds no vitest count lines")
            assert counts is not None
            if not parsed:
                if _gate_exit_for(self, record, "P6.6-backend-consumer", tree) != 0:
                    self.fail(f"backend consumer {side} is empty but the gate exits non-zero")
                if counts["tests_passed"] < 1:
                    self.fail(f"backend consumer {side} passes no test")
            else:
                control_names = backend.get("control_failing", [])
                assert isinstance(control_names, list)
                for name in parsed:
                    self.assertIn(name, [_canon_test_name(str(n)) for n in control_names])
                if _gate_exit_for(self, record, "P6.6-backend-consumer", tree) != 1:
                    self.fail(f"backend consumer {side} fails but the gate exits 0")

    def test_p66_patch_scope(self) -> None:
        """The P6-6 patch touches only packages/architecture-enforcement plus allowed lock lines."""
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-6-*.patch"))
        if not exports:
            self.fail(f"P6-6 patch export is missing: {patches_dir}/P6-6-*.patch")
        if len(exports) != 1:
            self.fail(f"P6-6 patch export names more than one file: {exports}")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-6 patch export is unreadable: {exports[0]}")
        assert text is not None
        record = _load_record(self)
        commits = record.get("candidate", {}).get("task_commits", [])
        if not isinstance(commits, list) or len(commits) < 7:
            self.fail("package record names no P6.6 task commit")
        fix = commits[6]
        code, output = _tree_git(cand, ["rev-parse", f"{fix}^"])
        if code != 0 or output.strip() != commits[5]:
            self.fail("the P6.6 commit does not follow the P6.5 commit")
        code, output = _tree_git(cand, ["show", "--format=", fix])
        if code != 0:
            self.fail(f"the P6.6 commit could not be read: {output.strip()}")
        for problem in _hunk_problems(_patch_hunks(text), _patch_hunks(output)):
            self.fail(f"the P6-6 patch export differs from the tree: {problem}")
        for path, _ in _patch_hunks(text):
            if path == "pnpm-lock.yaml":
                continue
            if not path.startswith("packages/architecture-enforcement/"):
                self.fail(f"the P6-6 patch touches an out-of-scope path: {path}")
        allowed, new_keys, removals = _task_lock_allowances(self, record, "P6.6", AE_IMPORTER)
        code, parent_lock = _tree_git(cand, ["show", f"{commits[5]}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P6.6 lockfile could not be read")
        for problem in _lock_scope_problems(parent_lock, child_lock, allowed, new_keys, removals, AE_IMPORTER):
            self.fail(f"P6.6 lock diff is out of scope: {problem}")

    def test_p66_no_escape(self) -> None:
        """The P6-6 patch adds no type-safety escape."""
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob("P6-6-*.patch"))
        if not exports:
            self.fail(f"P6-6 patch export is missing: {patches_dir}/P6-6-*.patch")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-6 patch export is unreadable: {exports[0]}")
        assert text is not None
        hits = escape_added(text)
        if hits:
            self.fail(f"the P6-6 patch adds an escape: {hits[0]}")

    def test_p66_gates(self) -> None:
        """The P6.6 gates cover types, tests, pin, tsx-load, res, lint, backend, and g60."""
        # The single P6.6-res check requires typescript 7.0.2 with the 5.9.3 alias.
        # The pin probe must show PIN_INPUT_SNAPSHOT_MATCH=0 with exactly the input
        # snapshot error; any other pin error fails. P6.6-g60-* entries are accepted
        # when their logs name a Phase 6 gate and ran on the candidate tree.
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        for prefix, kinds in (
            ("P6.6-types", {"control", "candidate"}),
            ("P6.6-tests", {"control", "candidate"}),
            ("P6.6-tsx-load", {"control", "candidate"}),
            ("P6.6-lint", {"control", "candidate"}),
            ("P6.6-backend-consumer", {"control", "candidate"}),
        ):
            entries = _gate_entries(self, record, prefix)
            seen = set()
            for gate in entries:
                allowed = (0, 1) if prefix in ("P6.6-tests", "P6.6-backend-consumer") else (0,)
                text = _gate_log(self, gate, "", allowed)
                tree = _labeled_line_value(text, "TREE_DIR=")
                if tree is None:
                    self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
                assert tree is not None
                seen.add("control" if tree == ctrl else "candidate" if tree == cand_dir else tree)
                if prefix == "P6.6-types":
                    if _labeled_int(text, "TYPES_EXIT=") != 0:
                        self.fail(f"gate {gate.get('id')} types exit is not 0")
                    if _labeled_int(text, "DIAGNOSTICS=") != 0:
                        self.fail(f"gate {gate.get('id')} diagnostics are not 0")
                if prefix == "P6.6-tests" and _vitest_counts(text) is None:
                    self.fail(f"gate {gate.get('id')} log holds no vitest count lines")
                if prefix == "P6.6-tsx-load" and _labeled_int(text, "ANALYZER_LOAD_OK=") != 1:
                    self.fail(f"gate {gate.get('id')} analyzer load did not pass")
            self.assertEqual(seen, kinds)
        pin_entries = _gate_entries(self, record, "P6.6-pin")
        pin_seen = set()
        for gate in pin_entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            pin_seen.add(tree)
            if _labeled_int(text, "PIN_IMPL_TREE_MATCH=") != 1:
                self.fail(f"gate {gate.get('id')} implementation tree pin does not match")
            if _labeled_int(text, "PIN_IMPL_AND_TEST_MATCH=") != 1:
                self.fail(f"gate {gate.get('id')} implementation-and-test pin does not match")
            errors = [
                line.strip()
                for line in text.splitlines()
                if re.match(r"^PIN_ERROR_\d+\s*=", line.strip())
            ]
            if _labeled_int(text, "PIN_INPUT_SNAPSHOT_MATCH=") != 0:
                problems = [f"gate {gate.get('id')} input snapshot pin unexpectedly matches"]
            elif len(errors) != 1:
                problems = [f"gate {gate.get('id')} names {len(errors)} pin errors, want exactly one"]
            elif errors[0] != "PIN_ERROR_1=Analyzer input snapshot hash does not match current bytes":
                problems = [f"gate {gate.get('id')} names an unexpected pin error: {errors[0][:80]}"]
            else:
                problems = []
            for problem in problems:
                self.fail(problem)
        self.assertEqual(pin_seen, {cand_dir})
        res_entries = _gate_entries(self, record, "P6.6-res")
        res_seen = set()
        for gate in res_entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            res_seen.add(tree)
            if _labeled_line_value(text, "RESOLVED_typescript_arch-enforcement=") != "7.0.2":
                self.fail(f"gate {gate.get('id')} log holds no pinned typescript resolution")
            if _labeled_line_value(text, "RESOLVED_typescript5_arch-enforcement=") != "5.9.3":
                self.fail(f"gate {gate.get('id')} log holds no pinned typescript5 resolution")
        self.assertEqual(res_seen, {cand_dir})
        for gate in _gate_entries_for_prefix(self, record, "P6.6-g60-"):
            text = _gate_log(self, gate, "")
            if not _gate_log_matches_id(str(gate.get("id", "")), text):
                self.fail(f"gate {gate.get('id')} log names no matching Phase 6 gate")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree != cand_dir:
                self.fail(f"gate {gate.get('id')} runs outside the candidate tree")
            if _labeled_int(text, "START_EPOCH=") is None:
                self.fail(f"gate {gate.get('id')} log holds no START_EPOCH line")
            if gate.get("exit") != 0:
                self.fail(f"gate {gate.get('id')} exits non-zero")

class P6WatchDtsTests(unittest.TestCase):
    """Close the Phase 5 owner item watch_dts for utils and ui."""

    def test_watch_folded_or_owned(self) -> None:
        """The watch rows are folded into one dev script or owned by phase-9."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        entries = _watch_entries(self, record)
        for entry, pkg in zip(entries, WATCH_PACKAGES):
            manifest_text = _read_text(cand / pkg / "package.json")
            if manifest_text is None:
                self.fail(f"candidate manifest is missing: {pkg}/package.json")
            assert manifest_text is not None
            try:
                manifest = json.loads(manifest_text)
            except ValueError:
                self.fail(f"candidate manifest does not parse: {pkg}/package.json")
                raise AssertionError("unreachable")
            assert isinstance(manifest, dict)
            scripts = manifest.get("scripts")
            if not isinstance(scripts, dict):
                self.fail(f"candidate manifest holds no scripts map: {pkg}")
            assert isinstance(scripts, dict)
            dev = scripts.get("dev")
            if not isinstance(dev, str) or not dev:
                self.fail(f"candidate manifest holds no dev script: {pkg}")
            assert isinstance(dev, str)
            for problem in _watch_entry_problems(entry, dev, "dev:dts" in scripts):
                self.fail(f"{pkg}: {problem}")

    def test_watch_probe_live(self) -> None:
        """The P6.7 probe proves one dev command or a held probe."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        cand_dir = str(cand)
        entries = _gate_entries(self, record, WATCH_PROBE_PREFIX)
        seen: set[str] = set()
        folded: bool | None = None
        for gate in entries:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen.add(tree)
            for problem in _watch_probe_problems(text):
                self.fail(f"gate {gate.get('id')}: {problem}")
            outcome = _labeled_int(text, "WATCH_FOLD_OK=")
            assert outcome in (0, 1)
            if folded is None:
                folded = outcome == 1
            elif folded != (outcome == 1):
                self.fail("P6.7 probe gates disagree on the fold outcome")
        self.assertEqual(seen, {cand_dir})
        assert folded is not None
        for entry in _watch_entries(self, record):
            if folded and entry.get("status") != "folded":
                self.fail("the probe folds but the owner entry is not folded")
            if not folded and entry.get("status") != "deferred":
                self.fail("the probe holds but the owner entry is not deferred")

    def test_watch_build_equal(self) -> None:
        """The fold keeps the declaration emit of build."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        _watch_entries(self, record)
        parent, fix = _p67_task_commit(self, record)
        code, output = _tree_git(cand, ["rev-parse", f"{fix}^"])
        if code != 0 or output.strip() != parent:
            self.fail("the P6.7 commit does not follow the P6.6 commit")
        for pkg in WATCH_PACKAGES:
            code, parent_text = _tree_git(cand, ["show", f"{parent}:{pkg}/package.json"])
            if code != 0:
                self.fail(f"the parent manifest could not be read: {pkg}")
            code, child_text = _tree_git(cand, ["show", f"{fix}:{pkg}/package.json"])
            if code != 0:
                self.fail(f"the P6.7 manifest could not be read: {pkg}")
            try:
                parent_build = json.loads(parent_text).get("scripts", {}).get("build")
                child_build = json.loads(child_text).get("scripts", {}).get("build")
            except ValueError:
                self.fail(f"a {pkg} manifest does not parse")
                raise AssertionError("unreachable")
            if not isinstance(child_build, str) or (
                "emitDeclarationOnly" not in child_build and "--dts" not in child_build
            ):
                self.fail(f"the P6.7 build of {pkg} emits no declarations")
            if parent_build != child_build:
                self.fail(f"the P6.7 edit changes the build of {pkg}")

    def test_p67_lock_empty(self) -> None:
        """P6.7 declares no dependency, so its lock diff is empty (R10)."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        packages = record.get("packages")
        if not isinstance(packages, list):
            self.fail("package record holds no packages list")
        assert isinstance(packages, list)
        for entry in packages:
            if not isinstance(entry, dict) or entry.get("task") != "P6.7":
                continue
            declared = entry.get("declared", {})
            if isinstance(declared, dict):
                named = {k: v for k, v in declared.items() if k != "kind"}
                if named:
                    self.fail(f"P6.7 declares a dependency: {sorted(named)}")
            if entry.get("new_package_keys"):
                self.fail("P6.7 names a new package key")
            if entry.get("removed"):
                self.fail("P6.7 declares a removal")
        parent, fix = _p67_task_commit(self, record)
        code, parent_lock = _tree_git(cand, ["show", f"{parent}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P6.7 lockfile could not be read")
        if parent_lock != child_lock:
            self.fail("P6.7 declares no dependency but changes the lockfile")

    def test_p67_all_patch(self) -> None:
        """P6-all.patch equals the cumulative candidate diff on approved paths."""
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob(WATCH_ALL_PATCH_NAME))
        if not exports:
            self.fail(f"P6-all patch export is missing: {patches_dir}/{WATCH_ALL_PATCH_NAME}")
        if len(exports) != 1:
            self.fail(f"P6-all patch export names more than one file: {exports}")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-all patch export is unreadable: {exports[0]}")
        assert text is not None
        candidate = record.get("candidate")
        if not isinstance(candidate, dict):
            self.fail("package record holds no candidate map")
        assert isinstance(candidate, dict)
        base = candidate.get("base_commit")
        if not isinstance(base, str) or not re.fullmatch(r"[0-9a-f]{40}", base):
            self.fail("package record holds no base commit")
        assert isinstance(base, str)
        _, fix = _p67_task_commit(self, record)
        code, names = _tree_git(cand, ["diff", "--name-only", base, fix])
        if code != 0:
            self.fail(f"the cumulative diff could not be read: {names.strip()}")
        for name in names.splitlines():
            if not name.strip():
                continue
            if name.strip() == WATCH_ALL_APPROVED_FILE:
                continue
            if not name.strip().startswith("packages/"):
                self.fail(f"the cumulative diff touches an out-of-scope path: {name.strip()}")
        code, live = _tree_git(cand, ["diff", base, fix])
        if code != 0:
            self.fail("the cumulative diff text could not be read")
        for problem in _hunk_problems(_patch_hunks(text), _patch_hunks(live)):
            self.fail(f"the P6-all patch export differs from the tree: {problem}")

    def test_p67_all_no_escape(self) -> None:
        """The P6-all patch adds no type-safety escape."""
        patches_dir = _track_dir() / "evidence" / "phase6" / PATCHES_DIR_NAME
        exports = sorted(patches_dir.glob(WATCH_ALL_PATCH_NAME))
        if not exports:
            self.fail(f"P6-all patch export is missing: {patches_dir}/{WATCH_ALL_PATCH_NAME}")
        text = _read_text(exports[0])
        if text is None:
            self.fail(f"P6-all patch export is unreadable: {exports[0]}")
        assert text is not None
        hits = escape_added(text)
        if hits:
            self.fail(f"the P6-all patch adds an escape: {hits[0]}")


class P6PhaseTests(unittest.TestCase):
    """Check the Phase 6 closeout record against its logs (7b.6)."""

    def test_closeout_record_parses(self) -> None:
        """The closeout record exists and names the live candidate."""
        closeout = _load_closeout(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        head = closeout.get("candidate", {}).get("head")
        if not isinstance(head, str) or not re.fullmatch(r"[0-9a-f]{40}", head):
            self.fail("closeout record holds no candidate head")
        assert isinstance(head, str)
        code, actual = _tree_git(cand, ["rev-parse", "HEAD"])
        if code != 0 or actual.strip() != head:
            self.fail("closeout candidate head differs from the live tree")
        for problem in _closeout_not_run_problems(closeout.get("not_run")):
            self.fail(problem)

    def test_closeout_step1_types_tests(self) -> None:
        """The six closeout package gates match the record and the exceptions."""
        closeout = _load_closeout(self)
        record = _load_record(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        cand_dir = str(cand)
        step1 = closeout.get("step1_packages")
        if not isinstance(step1, dict):
            self.fail("closeout record holds no step1 packages map")
        assert isinstance(step1, dict)
        allowed: dict[str, list[str]] = {}
        for app in closeout.get("baseline_exception_applications", []):
            if isinstance(app, dict) and app.get("step") == 1:
                failing = app.get("failing")
                if isinstance(app.get("package"), str) and isinstance(failing, list):
                    allowed[str(app["package"])] = [str(n) for n in failing]
        for pkg in CLOSEOUT_PACKAGES:
            entry = step1.get(pkg)
            if not isinstance(entry, dict):
                self.fail(f"closeout step 1 holds no {pkg} entry")
                continue
            assert isinstance(entry, dict)
            gate = entry.get("tests_gate")
            if not isinstance(gate, dict):
                self.fail(f"closeout step 1 {pkg} holds no tests gate")
                continue
            assert isinstance(gate, dict)
            text = _closeout_gate_log(self, gate, cand_dir, (0, 1))
            counts = _vitest_counts(text)
            if counts is None:
                self.fail(f"closeout step 1 {pkg} log holds no vitest count lines")
                continue
            assert counts is not None
            recorded_counts = entry.get("tests_counts", {})
            assert isinstance(recorded_counts, dict)
            for key in ("files_passed", "files_failed", "tests_passed", "tests_failed"):
                if counts.get(key) != recorded_counts.get(key):
                    self.fail(f"closeout step 1 {pkg} count {key} differs from its log")
            failing = sorted(_canon_test_name(n) for n in _vitest_failed_names(text))
            recorded_failing = entry.get("tests_failing", [])
            assert isinstance(recorded_failing, list)
            if failing != sorted(_canon_test_name(str(n)) for n in recorded_failing):
                self.fail(f"closeout step 1 {pkg} failing set differs from its log")
            if counts.get("tests_failed", 0) != len(failing):
                self.fail(f"closeout step 1 {pkg} failed count differs from its names")
            exc = str(entry.get("exception_rule", "none")).replace("BE:", "").strip()
            if failing:
                if exc not in ("BE-P6-2", "BE-P6-1, BE-P6-3"):
                    self.fail(f"closeout step 1 {pkg} failure names no exception rule")
                if pkg not in allowed:
                    self.fail(f"closeout step 1 {pkg} failure names no allowance")
                elif failing != sorted(_canon_test_name(n) for n in allowed[pkg]):
                    self.fail(f"closeout step 1 {pkg} failures differ from the allowance")
            elif exc != "none":
                self.fail(f"closeout step 1 {pkg} passes but names {exc}")
            ctrl_log_value = entry.get("control_log_recorded")
            if not isinstance(ctrl_log_value, str) or not ctrl_log_value:
                self.fail(f"closeout step 1 {pkg} holds no control log path")
                continue
            assert isinstance(ctrl_log_value, str)
            ctrl_text = _read_text(REPO_ROOT / ctrl_log_value)
            if ctrl_text is None:
                self.fail(f"closeout step 1 {pkg} control log is missing")
                continue
            assert ctrl_text is not None
            ctrl_failing = sorted(_canon_test_name(n) for n in _vitest_failed_names(ctrl_text))
            recorded_ctrl = entry.get("control_failing_recorded", [])
            assert isinstance(recorded_ctrl, list)
            if ctrl_failing != sorted(_canon_test_name(str(n)) for n in recorded_ctrl):
                self.fail(f"closeout step 1 {pkg} control failing differs from its log")
            if not entry.get("failing_subset_of_control"):
                self.fail(f"closeout step 1 {pkg} failures are not a control subset")
            types_gate = entry.get("types_gate")
            if types_gate is None:
                if pkg != "config":
                    self.fail(f"closeout step 1 {pkg} holds no types gate")
                elif not isinstance(entry.get("types"), str):
                    self.fail("closeout step 1 config names no absent-types reason")
                continue
            if not isinstance(types_gate, dict):
                self.fail(f"closeout step 1 {pkg} types gate is not a map")
                continue
            assert isinstance(types_gate, dict)
            types_text = _closeout_gate_log(self, types_gate, cand_dir)
            if _labeled_int(types_text, "TYPES_EXIT=") != 0:
                self.fail(f"closeout step 1 {pkg} types exit is not 0")
            if _labeled_int(types_text, "DIAGNOSTICS=") != 0:
                self.fail(f"closeout step 1 {pkg} diagnostics are not 0")
            if entry.get("types_exit") != 0 or entry.get("diagnostics") != 0:
                self.fail(f"closeout step 1 {pkg} record types differ from its log")
        if closeout.get("step1_control_input_diff_exit") != 0:
            self.fail("closeout control input diff exit is not 0")
        if closeout.get("step1_control_logs_valid") is not True:
            self.fail("closeout control logs are not valid")

    def test_closeout_step2_narrow_gates(self) -> None:
        """The N1 to N7 gates match the record; extras stay in the N3 allowance."""
        closeout = _load_closeout(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        step2 = closeout.get("step2_gates")
        if not isinstance(step2, dict):
            self.fail("closeout record holds no step2 gates map")
        assert isinstance(step2, dict)
        extra_allow: list[str] = []
        for app in closeout.get("baseline_exception_applications", []):
            if isinstance(app, dict) and app.get("step") == 2 and app.get("gate") == "N3":
                extra = app.get("extra_in_allowance")
                if isinstance(extra, list):
                    extra_allow = [str(n) for n in extra]
        allowed_extra = {_canon_test_name(n) for n in extra_allow}
        for gate_name in CLOSEOUT_NARROW_GATES:
            entry = step2.get(gate_name)
            if not isinstance(entry, dict):
                self.fail(f"closeout step 2 holds no {gate_name} entry")
                continue
            assert isinstance(entry, dict)
            sides: dict[str, list[str]] = {}
            for side, tree in (("control", ctrl), ("candidate", cand_dir)):
                side_map = entry.get(side)
                if not isinstance(side_map, dict):
                    self.fail(f"closeout step 2 {gate_name} holds no {side} map")
                    continue
                assert isinstance(side_map, dict)
                gate = side_map.get("gate")
                if not isinstance(gate, dict):
                    self.fail(f"closeout step 2 {gate_name} {side} holds no gate")
                    continue
                assert isinstance(gate, dict)
                exits = (0, 1) if gate_name == "N3" else (0,)
                text = _closeout_gate_log(self, gate, tree, exits)
                if side_map.get("combined_exit") != gate.get("exit"):
                    self.fail(f"closeout step 2 {gate_name} {side} exit differs from its log")
                step_exits = side_map.get("step_exits", {})
                if isinstance(step_exits, dict):
                    for step_no, step_exit in step_exits.items():
                        logged = _labeled_int(text, f"STEP_EXIT_{step_no}=")
                        if logged is None or logged != step_exit:
                            self.fail(
                                f"closeout step 2 {gate_name} {side} "
                                f"step {step_no} differs from its log"
                            )
                failing = sorted(_canon_test_name(n) for n in _vitest_failed_names(text))
                recorded = side_map.get("failing", [])
                assert isinstance(recorded, list)
                if failing != sorted(_canon_test_name(str(n)) for n in recorded):
                    self.fail(f"closeout step 2 {gate_name} {side} failing differs from its log")
                sides[side] = failing
            if set(sides) != {"control", "candidate"}:
                continue
            extra = set(sides["candidate"]) - set(sides["control"])
            if not extra:
                if entry.get("candidate_subset_of_control") is not True:
                    self.fail(f"closeout step 2 {gate_name} names no subset proof")
                continue
            if gate_name != "N3":
                self.fail(f"closeout step 2 {gate_name} candidate adds failures: {sorted(extra)[0]}")
                continue
            if not extra <= allowed_extra:
                self.fail("closeout step 2 N3 extras leave the allowance")
            recorded_extra = entry.get("candidate_extra_failing", [])
            assert isinstance(recorded_extra, list)
            if set(sides["candidate"]) - set(sides["control"]) != {
                _canon_test_name(str(n)) for n in recorded_extra
            }:
                self.fail("closeout step 2 N3 recorded extras differ from the logs")
            if entry.get("candidate_extra_all_in_n3_allowance") is not True:
                self.fail("closeout step 2 N3 names no allowance proof")
            if len(sides["control"]) != 10 or len(sides["candidate"]) != 14:
                self.fail("closeout step 2 N3 holds other counts than 10 and 14")
        skips = closeout.get("step2_skips")
        if not isinstance(skips, dict):
            self.fail("closeout record holds no step2 skips map")
            return
        assert isinstance(skips, dict)
        for name in ("N4", "N6"):
            proof = skips.get(name)
            if not isinstance(proof, str) or "IMPORTER_DIFF" not in proof:
                self.fail(f"closeout names no {name} skip proof")
        scan_value = closeout.get("step3_lock_scan", {}).get("gate", {}).get("log", "")
        scan_text = _read_text(REPO_ROOT / str(scan_value)) if scan_value else None
        if scan_text is None:
            self.fail("closeout lock-scan log is missing")
        elif "IMPORTER_DIFF_marketing=0" not in scan_text:
            self.fail("closeout lock-scan log holds no marketing importer proof")

    def test_closeout_step3_install_scan(self) -> None:
        """The frozen replay exits 0 and the lock scan finds no new key."""
        closeout = _load_closeout(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        cand_dir = str(cand)
        install = closeout.get("step3_install")
        if not isinstance(install, dict):
            self.fail("closeout record holds no step3 install map")
            return
        assert isinstance(install, dict)
        gate = install.get("gate")
        if not isinstance(gate, dict):
            self.fail("closeout step 3 install holds no gate")
            return
        assert isinstance(gate, dict)
        text = _closeout_gate_log(self, gate, cand_dir)
        if _labeled_int(text, "FROZEN_EXIT=") != 0:
            self.fail("closeout frozen install replay exits non-zero")
        if install.get("frozen_exit") != 0:
            self.fail("closeout record frozen exit differs from its log")
        if "Version 7.0.2" not in text or install.get("tsc_version") != "Version 7.0.2":
            self.fail("closeout install proves no 7.0.2 compiler")
        scan = closeout.get("step3_lock_scan")
        if not isinstance(scan, dict):
            self.fail("closeout record holds no step3 lock scan map")
            return
        assert isinstance(scan, dict)
        scan_gate = scan.get("gate")
        if not isinstance(scan_gate, dict):
            self.fail("closeout step 3 lock scan holds no gate")
            return
        assert isinstance(scan_gate, dict)
        scan_text = _closeout_gate_log(self, scan_gate, cand_dir)
        for label in (
            "ADDED_PACKAGE_KEYS=",
            "REMOVED_PACKAGE_KEYS=",
            "ADDED_SNAPSHOT_KEYS=",
            "REMOVED_SNAPSHOT_KEYS=",
            "ADDED_WITH_INSTALL_SCRIPT=",
            "ADDED_WITH_BINARY=",
        ):
            if _labeled_int(scan_text, label) != 0:
                self.fail(f"closeout lock scan {label}is not 0")
            if scan.get(label.rstrip("="), 99) != 0 and label.rstrip("=") in scan:
                self.fail(f"closeout record {label}differs from its log")
        if scan.get("result") != "no new key":
            self.fail("closeout lock scan result is not no new key")

    def test_closeout_step4_owners_pins(self) -> None:
        """The owner map drops only the declared removal and the pins hold."""
        closeout = _load_closeout(self)
        cand = _require_dir(self, "P6_CAND_DIR", "the Phase 6 candidate")
        cand_dir = str(cand)
        owners = closeout.get("step4_owner_map")
        if not isinstance(owners, dict):
            self.fail("closeout record holds no step4 owner map")
            return
        assert isinstance(owners, dict)
        if owners.get("owners_p5") != 48 or owners.get("owners_p6") != 47:
            self.fail("closeout owner map holds other counts than 48 and 47")
        if owners.get("only_in_p6") not in ([], "[]"):
            self.fail("closeout owner map adds an owner")
        if owners.get("declared_removal_in_record") != ["typescript"]:
            self.fail("closeout owner map declares another removal than typescript")
        if owners.get("equals_p5_minus_declared_removal") is not True:
            self.fail("closeout owner map names no equality proof")
        packages = _load_record(self).get("packages")
        if not isinstance(packages, list):
            self.fail("package record holds no packages list")
            return
        assert isinstance(packages, list)
        tutorial = next(
            (
                p
                for p in packages
                if isinstance(p, dict)
                and p.get("name") == "activity-tutorial"
                and p.get("task") == "P6.5"
            ),
            None,
        )
        if not isinstance(tutorial, dict):
            self.fail("package record holds no P6.5 activity-tutorial entry")
        elif tutorial.get("removed") != ["typescript"]:
            self.fail("the P6.5 record declares another removal than typescript")
        resolution = closeout.get("step4_resolution")
        if not isinstance(resolution, dict):
            self.fail("closeout record holds no step4 resolution map")
            return
        assert isinstance(resolution, dict)
        res_gate = resolution.get("gate")
        if not isinstance(res_gate, dict):
            self.fail("closeout step 4 resolution holds no gate")
            return
        assert isinstance(res_gate, dict)
        res_text = _closeout_gate_log(self, res_gate, cand_dir)
        if _labeled_int(res_text, "PIN_ROWS_HOLD=") != 1:
            self.fail("closeout resolution pin rows do not hold")
        if resolution.get("pin_rows_hold") != 1:
            self.fail("closeout record pin rows differ from the log")
        if not resolution.get("rows"):
            self.fail("closeout resolution names no pin rows")

    def test_closeout_step5_h2(self) -> None:
        """H2 passes under baseline exception BE-1 with the one version failure."""
        closeout = _load_closeout(self)
        ctrl = str(_ctrl_dir())
        step5 = closeout.get("step5_h2")
        if not isinstance(step5, dict):
            self.fail("closeout record holds no step5 H2 map")
            return
        assert isinstance(step5, dict)
        gate = step5.get("gate")
        if not isinstance(gate, dict):
            self.fail("closeout step 5 H2 holds no gate")
            return
        assert isinstance(gate, dict)
        text = _closeout_gate_log(self, gate, ctrl, (1,))
        failing = sorted(_canon_test_name(n) for n in _vitest_failed_names(text))
        recorded = step5.get("failing_tests", [])
        assert isinstance(recorded, list)
        if failing != sorted(_canon_test_name(str(n)) for n in recorded):
            self.fail("closeout H2 failing set differs from its log")
        allowed = [
            str(n)
            for n in closeout.get("baseline_exception_applications", [])
            if isinstance(n, dict) and n.get("step") == 5
            for n in (n.get("failing", []))
        ]
        if failing != sorted(_canon_test_name(n) for n in allowed):
            self.fail("closeout H2 failures leave the BE-1 allowance")
        counts = None
        tests_match = re.search(r"Tests\s+(\d+) failed \| (\d+) passed", text)
        if tests_match is None:
            self.fail("closeout H2 log holds no Tests failed/passed line")
        else:
            counts = {
                "tests_failed": int(tests_match.group(1)),
                "tests_passed": int(tests_match.group(2)),
            }
        assert counts is not None
        tests_line = step5.get("tests_line", {})
        assert isinstance(tests_line, dict)
        if counts.get("tests_failed") != tests_line.get("failed"):
            self.fail("closeout H2 failed count differs from its log")
        if counts.get("tests_passed") != tests_line.get("passed"):
            self.fail("closeout H2 passed count differs from its log")
        conditions = step5.get("be1_conditions", {})
        assert isinstance(conditions, dict)
        for name, holds in conditions.items():
            if holds is not True:
                self.fail(f"closeout H2 BE-1 condition fails: {name}")
        if step5.get("pin_test_status") != "passed":
            self.fail("closeout H2 pin test did not pass")
        h2_record = step5.get("record")
        if not isinstance(h2_record, str) or _read_text(REPO_ROOT / h2_record) is None:
            self.fail("closeout H2 record file is missing")

    def test_closeout_step6_phase5_command(self) -> None:
        """The last Phase 5 Green command passes 81 of 81 tests."""
        closeout = _load_closeout(self)
        ctrl = str(_ctrl_dir())
        step6 = closeout.get("step6_phase5_command")
        if not isinstance(step6, dict):
            self.fail("closeout record holds no step6 Phase 5 command map")
            return
        assert isinstance(step6, dict)
        gate = step6.get("gate")
        if not isinstance(gate, dict):
            self.fail("closeout step 6 holds no gate")
            return
        assert isinstance(gate, dict)
        text = _closeout_gate_log(self, gate, ctrl)
        if f"Ran {step6.get('ran')} tests" not in text:
            self.fail("closeout step 6 log holds another run count than the record")
        if step6.get("ran") != 81 or step6.get("ok_lines") != 81:
            self.fail("closeout step 6 holds other counts than 81 and 81")
        if step6.get("result_line") != "OK" or "\nOK" not in text:
            self.fail("closeout step 6 result is not OK")

    def test_closeout_step7_phase6_module(self) -> None:
        """The Phase 6 module command covers P6PhaseTests and exits 0."""
        # Pre-run evidence (the frozen closeout record and its logs) is validated
        # here; the live run is never read, so the gate is not circular.
        closeout = _load_closeout(self)
        ctrl = str(_ctrl_dir())
        step7 = closeout.get("step7_phase6_module")
        if not isinstance(step7, dict):
            self.fail("closeout record holds no step7 Phase 6 module map")
            return
        assert isinstance(step7, dict)
        gate = step7.get("gate")
        if not isinstance(gate, dict):
            self.fail("closeout step 7 holds no gate")
            return
        assert isinstance(gate, dict)
        text = _closeout_gate_log(self, gate, ctrl)
        script_path = _track_dir() / "evidence" / "phase6" / "scripts" / "closeout-p6-command.sh"
        script_text = _read_text(script_path)
        if script_text is None:
            self.fail(f"closeout Phase 6 command script is missing: {script_path}")
        else:
            for problem in _unittest_arg_problems(
                script_text,
                "measure.tests.test_typescript7_native_migration_phase6_packages.P6PhaseTests",
            ):
                self.fail(problem)
        module_names = _module_test_names()
        phase_names = [n for n in module_names if n.startswith("P6PhaseTests.")]
        if not phase_names:
            self.fail("this module holds no P6PhaseTests tests")
        if f"Ran {len(module_names)} tests" not in text:
            self.fail(
                "closeout step 7 log runs another count than "
                f"this module holds ({len(module_names)} tests)"
            )
        for name in phase_names:
            short = name.split(".", 1)[1]
            if short not in text:
                self.fail(f"closeout step 7 log ran no {short}")
        if f"Ran {step7.get('ran')} tests" not in text:
            self.fail("closeout step 7 log holds another run count than the record")
        if step7.get("ran") != step7.get("ok_lines"):
            self.fail("closeout step 7 ran and ok counts differ")
        if step7.get("result_line") != "OK" or "\nOK" not in text:
            self.fail("closeout step 7 result is not OK")


if __name__ == "__main__":
    unittest.main()
