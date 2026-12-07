"""Phase 7 app regressions: P7.0 candidate tree and residual fixes.

Scope: the one task under `## Phase 7: App regressions` in `plan.md`, split
into six sub-tasks by test-strategy.md section 7c. P7.0 cuts the Phase 7
candidate tree and applies the residual app-scope fixes. P7.1 to P7.5 fix one
app each in the PM order, with Primary Advantage last.

Task P7.0 (this Red round) adds the class `P7SetupTests` with the guards of
section 7c.5 P7.0. Owned rows: none. The real defects at base: the tree
`ts7-candidate-p7` does not exist; five workspaces still hold the G1 or G2
defect; `typescript5` is undeclared in `apps/reading-advantage` and
`apps/advantage-games`. The named apps take their own hunks in their own
tasks. Its Red command is `T7 $L7` (P7CommonTests, P7ScopeTests) plus
P7SetupTests with P7_GREEN_COMMITS unset. The P7ScopeTests case fails on the
unset list; every P7SetupTests case fails on the missing record, the missing
tree, or the missing gates.

Later tasks add one class each in their own Red rounds. P7.1 adds `P7AccountsTests`,
P7.2 adds `P7StorytimeTests`, P7.3 adds `P7WwwTests`, P7.4 adds `P7MarketingTests`,
and P7.5 adds `P7PrimaryTests`. Every check reads the tree its contract names,
gate ids match exactly, versions compare as strings, and title sets compare as
one string form. The Phase 6 module stays frozen and is never imported for
helpers beyond the named pure ones.

Task P7.5 (this Red round) follows the strategy amendment 7c.12 of 2026-12-03.
The tower rule refuses a local Primary `next build`, so the candidate build runs
in one Cloud Build that the PM submits. The class `P7PrimaryTests` changes five
guards: `test_pr_rows` takes the type state of the aside form, `test_pr_build`
reads the prebuild gates and the control build gate only, `test_pr_standalone`
moves to the log class, `test_pr_config_edit` admits the G7.4 one-string form,
and `test_pr_ts_node_removed` does not change. Two classes are new.
`P7PrimaryCloudConfigTests` (Stage A) holds the five config guards of 7c.12 and
five upload guards of the orchestrator decision: the ignore file includes the
root and every nested `.gitignore`, the recorded upload listing holds only
tracked files that the ignore rules keep, the upload stays under its size
bound, the frozen install passes on a copy of the listing, and no step of the
config downloads assets with a credential. `P7PrimaryCloudLogTests` (Stage B)
holds the six log guards of 7c.12 and is not in the Stage A command. The
gate-entry guard accepts a `kind: cloud-build` entry without the `HEAVY_*` and
`TREE_DIR` checks.

Contract fix of 2026-12-03 (the orchestrator decision, Option A): Primary
Advantage owns no regression row. `test_pr_no_row` keeps its ban on every
`primary-advantage` row id, and `test_pr_rows` reads the Primary apps entry
instead of a row. The apps entry holds what the row would have held: a `tests`
map and a `types` map, each with a `control` and a `candidate` side, and the
`exceptions` list. The five other guards that used the row as a precondition
(`test_pr_build`, `test_pr_oxc_dist`, `test_pr_config_edit`,
`test_pr_consumers_closed`, and `test_pr_res`) read the record and the apps
entry only. No guard of this module reads a Primary row.

Contract fix of 2026-12-03 (the second one, the name form): the default
Vitest reporter prints a suite path with ` > ` and the JSON reporter joins the
same parts with a space. The two forms name one test, so the helper
`_normalize_failure_name` folds them into the one `file :: title` form before
any set is built. The count of the log is the size of the normalized set. The
BE-P7-3 allowance holds the file and the test name of 7c.7, so a failing name
is inside the exception when the file is the same and the title of the name
ends with the title of the entry.

Contract fix of 2026-12-03 (the third one, the task commit): a guard finds
its own task commit by the task id in the subject of the commit, never by its
position in the list of task commits. The helper `_task_commit` reads the
record, and the candidate tree, and returns the commit of that task. A later
task commit cannot shift it. The Phase 6 package record keeps its own last
commit rule, because that phase is closed.

Contract fix of 2026-12-03 (the fourth one, the root ignore file): gcloud
refuses an `#!include:` of a file in another folder, and Cloud Build reads
every `$NAME` or `${NAME}` in the step args as a substitution. The evidence
tooling is now an ordered list of commits in `candidate.evidence_commits`. The
ignore file is the root `.gcloudignore-p75`, with one include line for
`.gitignore` and every nested `.gitignore` written out with its folder prefix.
The config holds no `$NAME` except `BUILD_ID` and the declared substitutions,
and every declared substitution has a default. The recorded upload listing
equals the tracked files of the Cloud Build source commit that the ignore file keeps.

Contract fix of 2026-12-03 (the fifth one, native externals): Cloud Build
28568cf6 failed on `4daa2707d`. Turbopack could not place the musl `oxc-parser`
node addon in an ESM chunk, because server code of Primary Advantage reaches the
checker (`packages/domain` index, `tutorial-reporting`, `activity-tutorial`
checker). The class `P7NativeExternalsTests` holds one guard per app config. A
static import graph runs from the server entry files of the app through the
workspace packages. An app that reaches `oxc-parser` must list it in
`serverExternalPackages` of its `next.config.ts`. An app that does not reach it
needs a graph proof without holes. Marketing builds with vinext, and vinext reads
`serverExternalPackages` of `next.config.ts`, so the same rule holds there.

The P7.5 chain rule changes with it. `candidate.task_commits` holds two P7.5
commits: C1 (the `ts-node` removal) and the G7.4 commit (the one-string config
change). The tooling commits `be4d52e89` and `4daa2707d` stay in
`candidate.evidence_commits`. The branch order is C1, the evidence commits, then
the G7.4 commit, which is the candidate HEAD. `CB_SOURCE_COMMIT` equals the G7.4
commit. `P7-all.patch` is the diff from the base to the G7.4 commit without the
tooling files. A failed Cloud Build attempt is history in
`candidate.failed_attempts`, and its log has another name and `BUILD_EXIT=1`.

Contract fix of 2026-12-03 (the sixth one, the G7.4 tooling scope): the G7.4
commit may change exactly two files, both as modifications: `next.config.ts` of
Primary Advantage (it must change it) and `p75/cloudbuild-p75.yaml`. No other
path and no other tooling file is allowed. The Cloud Build runs from the
candidate HEAD, so the guards that read the config, an ignore file, a probe
copy, or the tracked file set read them at the HEAD. The tooling patch is the
net diff of the tooling paths only (the `p75` folder and `.gcloudignore-p75`)
from C1 to the G7.4 commit, so it matches the build source exactly.
`P7-all.patch` stays the product diff to the G7.4 commit without the tooling
paths.
"""

from __future__ import annotations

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
    track_dir_resolve,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
TRACK_ID = "typescript7_native_migration_20260710"
TEST_MODULE_REL = "measure/tests/test_typescript7_native_migration_phase7_apps.py"
PLAN_REL = "measure/archive/typescript7_native_migration_20260710/plan.md"
STRATEGY_REL = "measure/archive/typescript7_native_migration_20260710/test-strategy.md"
EVIDENCE7_REL = "measure/archive/typescript7_native_migration_20260710/evidence/phase7"
P5_RECORD_REL = "measure/archive/typescript7_native_migration_20260710/evidence/phase5/candidate-record.json"
P3_PATCHES_REL = "measure/archive/typescript7_native_migration_20260710/evidence/phase3/trial/patches"
RUNS_REL = "measure/runs/typescript7_native_migration_20260710"
FROZEN_MODULES = (
    "measure/tests/test_typescript7_native_migration_phase1.py",
    "measure/tests/test_typescript7_native_migration_phase2.py",
    "measure/tests/test_typescript7_native_migration_phase3_trial.py",
    "measure/tests/test_typescript7_native_migration_phase3_vinext.py",
    "measure/tests/test_typescript7_native_migration_phase5_tooling.py",
    "measure/tests/test_typescript7_native_migration_phase6_packages.py",
)
P7_CAND_BRANCH = "ts7/candidate-p7"
P6_CAND_BRANCH = "ts7/candidate-p6"
P5_CAND_BRANCH = "ts7/candidate-p5"
RESIDUAL_PATHS = (
    "apps/sales-advantage/tsconfig.json",
    "apps/science-advantage/tsconfig.json",
    "apps/workbooks/tsconfig.json",
    "apps/activity-vinext-fixture/tsconfig.json",
    "services/worker/tsconfig.json",
)
JEST_APPS = ("apps/reading-advantage", "apps/advantage-games")
JEST_APPS_MANIFESTS = tuple(f"{app}/package.json" for app in JEST_APPS)
TYPESCRIPT5_VERSION = "npm:typescript@5.9.3"
TYPESCRIPT5_LOCK_VERSION = "5.9.3"
P70_DECLARED_MANIFEST_ADDED = (
    '    "typescript": "5.9.3",',
    '    "typescript5": "npm:typescript@5.9.3"',
)
P70_DECLARED_MANIFEST_REMOVED = ('    "typescript": "5.9.3"',)
P70_LOCK_ADDED_LINES = (
    "      typescript5:",
    "        specifier: npm:typescript@5.9.3",
    "        version: typescript@5.9.3",
)
ROOT_FILES = (
    "package.json",
    "pnpm-workspace.yaml",
    ".github/workflows/ci.yml",
    "turbo.json",
)
CONTROL_INPUT_PATHS = (
    "packages",
    "apps",
    "services",
    "tests",
    "package.json",
    "pnpm-workspace.yaml",
    "pnpm-lock.yaml",
    ".github",
    "turbo.json",
)
RECORD_NAME = "app-record.json"
PATCHES_DIR_NAME = "patches"
LOCKFILE_NAME = "pnpm-lock.yaml"
RECORD_SCHEMA_PREFIX = "p7-app-record-"
FORBIDDEN_KEY_NAMES = ("sha256", "checksum", "digest", "hash", "md5")
NOT_STRATEGY_BASE = "93bfd165a370ddbfc7b8152b572ff057b86aa71f"


def _phase_base() -> str:
    """Return the Phase 7 base commit from the environment.

    Returns:
        The P7_PHASE_BASE value, stripped of whitespace.
    """
    return os.environ.get("P7_PHASE_BASE", "").strip()


def _strategy_commit() -> str:
    """Return the Phase 7 strategy commit from the environment.

    Returns:
        The P7_STRATEGY_COMMIT value, stripped of whitespace.
    """
    return os.environ.get("P7_STRATEGY_COMMIT", "").strip()


def _ctrl_dir() -> Path:
    """Return the control worktree, or fail when it is unset.

    Returns:
        The P7_CTRL_DIR directory.
    """
    value = os.environ.get("P7_CTRL_DIR", "").strip()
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
        test.fail(f"Phase 7 tree is missing: {directory}")
    return directory


def _read_text(path: Path) -> str | None:
    """Read a text file.

    Args:
        path: The file path.

    Returns:
        The text, or None when the file cannot be read.
    """
    try:
        return path.read_text(encoding="utf-8")
    except OSError:
        return None


def _tree_git(directory: Path, arguments: list[str]) -> tuple[int, str]:
    """Run git in a tree and return its exit code and output.

    Args:
        directory: The tree to run git in.
        arguments: The git arguments without the `-C` prefix.

    Returns:
        The exit code and the combined output.
    """
    try:
        proc = subprocess.run(
            ["git", "-C", str(directory), *arguments],
            capture_output=True,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        return 128, str(exc)
    return proc.returncode, (proc.stdout or "") + (proc.stderr or "")


def _tree_git_bytes(directory: Path, arguments: list[str]) -> tuple[int, bytes]:
    """Run git in a tree and return its exit code and its raw output.

    Args:
        directory: The tree to run git in.
        arguments: The git arguments without the `-C` prefix.

    Returns:
        The exit code and the raw stdout bytes.
    """
    try:
        proc = subprocess.run(
            ["git", "-C", str(directory), *arguments],
            capture_output=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        return 128, str(exc).encode("utf-8", "replace")
    return proc.returncode, proc.stdout or b""


def _track_dir() -> Path:
    """Return the track folder, archive first.

    Returns:
        The resolved track directory.
    """
    return track_dir_resolve(TRACK_ID)


def _labeled_line_value(text: str, label: str) -> str | None:
    """Read a labeled value from the start of a log line.

    Args:
        text: The log text.
        label: The label with its `=` sign.

    Returns:
        The value, or None when the label line is absent.
    """
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith(label):
            return stripped[len(label) :].strip()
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


def _load_record(test: unittest.TestCase) -> dict[str, Any]:
    """Load the P7.0 app record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record.
    """
    path = _track_dir() / "evidence" / "phase7" / RECORD_NAME
    text = _read_text(path)
    if text is None:
        test.fail(f"P7.0 app record is missing: {path}")
    assert text is not None
    try:
        record = json.loads(text)
    except ValueError:
        test.fail("P7.0 app record does not parse")
        raise AssertionError("unreachable")
    assert isinstance(record, dict)
    return record


def _load_p6_record(test: unittest.TestCase) -> dict[str, Any]:
    """Load the Phase 6 package record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed Phase 6 record.
    """
    path = _track_dir() / "evidence" / "phase6" / "package-record.json"
    text = _read_text(path)
    if text is None:
        test.fail(f"Phase 6 package record is missing: {path}")
    assert text is not None
    try:
        record = json.loads(text)
    except ValueError:
        test.fail("Phase 6 package record does not parse")
        raise AssertionError("unreachable")
    assert isinstance(record, dict)
    return record


def _p6_last_commit(test: unittest.TestCase) -> str:
    """Return the last Phase 6 task commit, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The full commit id of the last Phase 6 task commit.
    """
    record = _load_p6_record(test)
    commits = record.get("candidate", {}).get("task_commits", [])
    if not isinstance(commits, list) or not commits:
        test.fail("Phase 6 package record names no task commit")
    assert isinstance(commits, list)
    last = commits[-1]
    if not isinstance(last, str) or not re.fullmatch(r"[0-9a-f]{40}", last):
        test.fail("Phase 6 package record names a bad task commit")
    assert isinstance(last, str)
    return last


def _patch_file_hunks(patch_text: str) -> dict[str, tuple[tuple[str, ...], tuple[str, ...]]]:
    """Split a unified patch into per-file added and removed lines.

    Only lines inside `@@` hunks count. The `+++` and `---` headers and the
    patch footer never count.

    Args:
        patch_text: The patch text.

    Returns:
        One (added lines, removed lines) pair per file path.
    """
    hunks: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {}
    path: str | None = None
    added: list[str] = []
    removed: list[str] = []
    in_hunk = False
    for line in patch_text.splitlines():
        match = re.match(r"^diff --git a/(\S+) b/\S+\s*$", line)
        if match:
            if path is not None:
                hunks[path] = (tuple(added), tuple(removed))
            path = match.group(1)
            added = []
            removed = []
            in_hunk = False
            continue
        if path is None:
            continue
        if line.startswith("@@"):
            in_hunk = True
            continue
        if line == "-- ":
            in_hunk = False
            continue
        if not in_hunk:
            continue
        if line.startswith("+") and not line.startswith("+++"):
            added.append(line[1:])
        elif line.startswith("-") and not line.startswith("---"):
            removed.append(line[1:])
    if path is not None:
        hunks[path] = (tuple(added), tuple(removed))
    return hunks


def _hunk_problems(
    expected: dict[str, tuple[tuple[str, ...], tuple[str, ...]]],
    actual: dict[str, tuple[tuple[str, ...], tuple[str, ...]]],
) -> list[str]:
    """Compare two hunk maps by path with added and removed lines.

    Args:
        expected: The (added, removed) lines that the trial patches name.
        actual: The (added, removed) lines that the candidate commit holds.

    Returns:
        One problem per missing, extra, or changed hunk. An empty list means
        the maps are equal.
    """
    problems: list[str] = []
    for path, lines in expected.items():
        if path not in actual:
            problems.append(f"missing hunk: {path}")
        elif actual[path] != lines:
            problems.append(f"changed hunk: {path}")
    for path in actual:
        if path not in expected:
            problems.append(f"extra hunk: {path}")
    return problems


def _lock_importer_versions(lock_text: str, importer: str) -> dict[str, str]:
    """Read the dependency specifiers of one lockfile importer.

    Args:
        lock_text: The lockfile text.
        importer: The importer path, such as apps/reading-advantage.

    Returns:
        The dependency to specifier map of its dependencies and
        devDependencies sections.
    """
    versions: dict[str, str] = {}
    lines = lock_text.splitlines()
    wanted = f"  {importer}:"
    inside = False
    section = False
    for line in lines:
        if line == wanted:
            inside = True
            continue
        if inside and re.fullmatch(r"  [^ :][^:]*:", line):
            break
        if not inside:
            continue
        if re.fullmatch(r"    (dependencies|devDependencies):", line):
            section = True
            continue
        if re.fullmatch(r"    [^ :][^:]*:", line):
            section = False
            continue
        if section:
            dep = re.fullmatch(r"      ([^ :][^:]*):", line)
            if dep:
                current = dep.group(1)
                versions[current] = ""
                continue
            spec = re.fullmatch(r"        specifier: ([^\s]+)", line)
            if spec and current and not versions[current]:
                versions[current] = spec.group(1).strip().strip("'")
    return {dep: ver for dep, ver in versions.items() if ver}


def _lock_package_keys(lock_text: str) -> set[str]:
    """Read the package keys of a lockfile.

    Args:
        lock_text: The lockfile text.

    Returns:
        The `name@version` keys of the packages section.
    """
    keys: set[str] = set()
    inside = False
    for line in lock_text.splitlines():
        if re.fullmatch(r"packages:", line):
            inside = True
            continue
        if inside and line and not line.startswith(" "):
            break
        if not inside:
            continue
        match = re.fullmatch(r"  ('?[^ :@][^:]*@[^:]+'?):", line)
        if match:
            keys.add(match.group(1).strip("'"))
    return keys


def _typescript_owners(lock_text: str) -> set[tuple[str, str]]:
    """Read the (importer, version) pairs of TypeScript from a lockfile.

    Args:
        lock_text: The lockfile text.

    Returns:
        One (importer path, version) pair per importer that declares it.
    """
    pairs: set[str] = set()
    lines = lock_text.splitlines()
    inside = False
    importer = ""
    waiting: str | None = None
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
            waiting = None
            continue
        if re.fullmatch(r"      typescript:", line):
            waiting = importer
            continue
        if waiting is not None:
            version = re.fullmatch(r"        version: ([^\s]+)", line)
            if version:
                pairs.add((waiting, version.group(1).strip()))
                waiting = None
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
                test.fail(f"Phase 7 record holds a hash key {key!r} at {where}")
            _no_forbidden_keys(test, value, f"{where}.{key}")
    elif isinstance(node, list):
        for index, value in enumerate(node):
            _no_forbidden_keys(test, value, f"{where}[{index}]")


def _expected_residual_hunks(test: unittest.TestCase) -> dict[str, tuple[tuple[str, ...], tuple[str, ...]]]:
    """Read the G1 and G2 hunks of the five P7.0 workspaces.

    Args:
        test: The calling test case.

    Returns:
        The (added, removed) lines per residual path.
    """
    expected: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {}
    for name in ("G1.patch", "G2.patch"):
        path = REPO_ROOT / P3_PATCHES_REL / name
        text = _read_text(path)
        if text is None:
            test.fail(f"Phase 3 trial patch is missing: {path}")
        assert text is not None
        for hunk_path, lines in _patch_file_hunks(text).items():
            if hunk_path in RESIDUAL_PATHS:
                if hunk_path in expected:
                    test.fail(f"trial patches name {hunk_path} twice")
                expected[hunk_path] = lines
    missing = [path for path in RESIDUAL_PATHS if path not in expected]
    if missing:
        test.fail(f"trial patches hold no hunk for: {', '.join(missing)}")
    return expected


def _gate_entries(
    test: unittest.TestCase,
    record: dict[str, Any],
    prefix: str,
    exact: tuple[str, ...] | None = None,
) -> list[dict[str, Any]]:
    """Collect the gate entries whose id starts with a prefix.

    Args:
        test: The calling test case.
        record: The app record.
        prefix: The gate id prefix, such as P7.0-types.
        exact: When given, only the listed ids match, and every listed id
            must exist. Use it when another gate id shares the prefix (such
            as P7.2-types-seeded-candidate under P7.2-types, or
            P7.2-resolve-control under P7.2-res).

    Returns:
        The matching gate maps.
    """
    gates = record.get("gates")
    if not isinstance(gates, list):
        test.fail("app record holds no gates list")
    assert isinstance(gates, list)
    if exact is not None:
        found = [
            gate
            for gate in gates
            if isinstance(gate, dict) and str(gate.get("id", "")) in exact
        ]
        have = {str(gate.get("id", "")) for gate in found}
        missing = [name for name in exact if name not in have]
        if missing:
            test.fail(f"app record holds no gate entry: {', '.join(missing)}")
        return found
    entries = [
        gate
        for gate in gates
        if isinstance(gate, dict) and str(gate.get("id", "")).startswith(prefix)
    ]
    if not entries:
        test.fail(f"app record holds no {prefix} gate entry")
    return entries


def _gate_log(
    test: unittest.TestCase,
    gate: dict[str, Any],
    tree_dir: str,
    allowed_exits: tuple[int, ...] = (0,),
) -> str:
    """Load and check one gate log.

    A `kind: cloud-build` entry has no local run. It carries a build status
    instead of an exit code, and the `HEAVY_*` and `TREE_DIR` checks do not
    apply to it (7c.12).

    Args:
        test: The calling test case.
        gate: The gate entry.
        tree_dir: The expected TREE_DIR value, or an empty string when the
            caller collects the tree itself.
        allowed_exits: The accepted exit codes.

    Returns:
        The log text.
    """
    if gate.get("kind") == "cloud-build":
        if gate.get("status") != "SUCCESS":
            test.fail(f"gate {gate.get('id')} names another status than SUCCESS")
        log_value = gate.get("log")
        if not isinstance(log_value, str) or not log_value:
            test.fail(f"gate {gate.get('id')} holds no log path")
        path = REPO_ROOT / str(log_value)
        text = _read_text(path)
        if text is None:
            test.fail(f"gate {gate.get('id')} log is missing: {path}")
        assert text is not None
        return text
    if gate.get("exit") not in allowed_exits:
        test.fail(f"gate {gate.get('id')} has an unaccepted exit")
    log_value = gate.get("log")
    if not isinstance(log_value, str) or not log_value:
        test.fail(f"gate {gate.get('id')} holds no log path")
    path = REPO_ROOT / str(log_value)
    text = _read_text(path)
    if text is None:
        test.fail(f"gate {gate.get('id')} log is missing: {path}")
    assert text is not None
    if tree_dir and _labeled_line_value(text, "TREE_DIR=") != tree_dir:
        test.fail(f"gate {gate.get('id')} log names another tree")
    if _labeled_int(text, "START_EPOCH=") is None:
        test.fail(f"gate {gate.get('id')} log holds no START_EPOCH line")
    return text


def _node_resolve_version(start: Path, spec: str) -> str | None:
    """Resolve a bare specifier from a directory and read its version.

    Args:
        start: The directory the bare specifier resolves from.
        spec: The package name, such as typescript5.

    Returns:
        The resolved version, or None when resolution fails.
    """
    try:
        proc = subprocess.run(
            [
                "node",
                "-p",
                f"require.resolve({spec!r} + '/package.json',"
                f" {{paths: [{str(start)!r}]}})",
            ],
            capture_output=True,
            text=True,
            timeout=60,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if proc.returncode != 0:
        return None
    resolved = proc.stdout.strip().splitlines()
    if not resolved:
        return None
    text = _read_text(Path(resolved[-1]))
    if text is None:
        return None
    try:
        data = json.loads(text)
    except ValueError:
        return None
    if not isinstance(data, dict):
        return None
    version = data.get("version")
    return version if isinstance(version, str) else None


def _docker_arg_names(docker_text: str) -> list[str]:
    """Read the build argument names of a Dockerfile.

    Args:
        docker_text: The Dockerfile text.

    Returns:
        The ARG names in file order.
    """
    names: list[str] = []
    for line in docker_text.splitlines():
        match = re.match(r"^\s*ARG\s+([A-Za-z_][A-Za-z0-9_]*)", line)
        if match:
            names.append(match.group(1))
    return names


def _node_resolve_path(start: Path, spec: str) -> str | None:
    """Resolve a bare specifier from a directory to its package file.

    Args:
        start: The directory the bare specifier resolves from.
        spec: The package name, such as typescript.

    Returns:
        The resolved package.json path, or None when resolution fails.
    """
    try:
        proc = subprocess.run(
            [
                "node",
                "-p",
                f"require.resolve({spec!r} + '/package.json',"
                f" {{paths: [{str(start)!r}]}})",
            ],
            capture_output=True,
            text=True,
            timeout=60,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if proc.returncode != 0:
        return None
    resolved = proc.stdout.strip().splitlines()
    if not resolved:
        return None
    return resolved[-1]


def _node_package_version(pkg_file: str) -> str | None:
    """Read the version field of a package.json file.

    Args:
        pkg_file: The package.json path.

    Returns:
        The version string, or None when it cannot be read.
    """
    text = _read_text(Path(pkg_file))
    if text is None:
        return None
    try:
        data = json.loads(text)
    except ValueError:
        return None
    if not isinstance(data, dict):
        return None
    version = data.get("version")
    return version if isinstance(version, str) else None


def _ts_module_members(source: str) -> set[str]:
    """Extract the TypeScript module members that a guard file uses.

    Only `ts.X` names count where X is a type (uppercase start) or a known
    API function prefix (`is`, `get`, `create`, `forEach`, `canHave`). Plain
    property reads such as `ts.session` do not count.

    Args:
        source: The guard file text.

    Returns:
        The member names without the `ts.` prefix.
    """
    members: set[str] = set()
    for name in re.findall(r"\bts\.([A-Za-z][A-Za-z0-9]*)", source):
        if re.match(r"^(?:is[A-Z]|get[A-Z]|create[A-Z]|forEach[A-Z]|canHave[A-Z])", name):
            members.add(name)
        elif re.match(r"^[A-Z]", name):
            members.add(name)
    return members


def _rg_findings(test: unittest.TestCase, pattern: str, directory: Path) -> bool:
    """Check that a fixed string occurs under a directory with rg -F.

    Args:
        test: The calling test case.
        pattern: The fixed string to find.
        directory: The directory to search.

    Returns:
        True when rg finds the string. A missing rg binary or an rg exit
        code of 2 fails the calling test (A14).
    """
    try:
        proc = subprocess.run(
            ["rg", "-F", "-l", "--no-messages", pattern, str(directory)],
            capture_output=True,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError):
        test.fail("rg is not installed")
        raise AssertionError("unreachable")
    if proc.returncode == 2:
        test.fail(f"rg failed on {pattern}: {proc.stderr.strip()[:200]}")
    return proc.returncode == 0


def _oxc_types_dir(test: unittest.TestCase, start: Path) -> Path:
    """Resolve the parser node-type folder for the member map check.

    Args:
        test: The calling test case.
        start: The directory the parser resolves from.

    Returns:
        The @oxc-project/types folder.
    """
    resolved = _node_resolve_path(start, "@oxc-project/types")
    if resolved is None:
        test.fail("the parser types do not resolve from the app folder")
        raise AssertionError("unreachable")
    assert resolved is not None
    return Path(resolved).parent


def _expected_tsc_argv1(tree: Path, app_rel: str) -> tuple[str, str]:
    """Compute the expected tsc spawn path of a Next build.

    The rule of R11: `bin.tsc` of `typescript/package.json`, resolved from the
    app folder, and `lib/tsc.js` when the package `type` is `module` and the
    bin has no extension.

    Args:
        tree: The tree root.
        app_rel: The app folder relative to the tree.

    Returns:
        The (expected absolute path, tree TypeScript version) pair.
    """
    pkg_file = tree / "node_modules" / "typescript" / "package.json"
    text = _read_text(pkg_file)
    if text is None:
        raise ValueError(f"typescript package.json is missing: {pkg_file}")
    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("typescript package.json does not parse")
    bin_value = data.get("bin")
    if isinstance(bin_value, dict):
        bin_rel = str(bin_value.get("tsc", ""))
    elif isinstance(bin_value, str):
        bin_rel = bin_value
    else:
        raise ValueError("typescript package.json holds no bin entry")
    if not bin_rel:
        raise ValueError("typescript package.json holds no tsc bin")
    if data.get("type") == "module" and "." not in Path(bin_rel).name:
        expected = tree / "node_modules" / "typescript" / "lib" / "tsc.js"
    else:
        expected = tree / "node_modules" / "typescript" / bin_rel
    version = data.get("version")
    if not isinstance(version, str):
        raise ValueError("typescript package.json holds no version")
    return (str(expected), version)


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


def _vitest_json_sets(json_text: str) -> tuple[set[str], set[str]]:
    """Read the titles and the failing names of a vitest JSON report.

    Args:
        json_text: The JSON report text.

    Returns:
        The (titles, failing) sets keyed by file basename and full title.
        A skipped test is neither passing nor failing proof. A file that
        fails without any failed assertion (it does not load) contributes a
        file-level `basename ::` name to the failing set.
    """
    try:
        data = json.loads(json_text)
    except ValueError:
        raise ValueError("vitest JSON report does not parse")
    if not isinstance(data, dict):
        raise ValueError("vitest JSON report is not a map")
    results = data.get("testResults")
    if not isinstance(results, list):
        raise ValueError("vitest JSON report holds no testResults list")
    titles: set[str] = set()
    failing: set[str] = set()
    for file_result in results:
        if not isinstance(file_result, dict):
            continue
        name = str(file_result.get("name", ""))
        short = name.rsplit("/", 1)[-1]
        assertions = file_result.get("assertionResults", [])
        if not isinstance(assertions, list):
            continue
        file_failed = False
        for case in assertions:
            if not isinstance(case, dict):
                continue
            full = " ".join(
                [str(part) for part in case.get("ancestorTitles", [])]
                + [str(case.get("title", ""))]
            ).strip()
            key = f"{short} :: {' '.join(full.split())}".rstrip()
            status = case.get("status")
            if status == "passed":
                titles.add(key)
            elif status == "failed":
                failing.add(key)
                titles.add(key)
                file_failed = True
        if file_result.get("status") == "failed" and not file_failed:
            failing.add(f"{short} ::")
    return titles, failing


def _fail_line_names(log_text: str) -> set[str]:
    """Read the failing names of the FAIL lines of a vitest log.

    Args:
        log_text: The gate log text.

    Returns:
        The failing names in `basename :: title` form. An unloadable file
        contributes its bare `basename ::` name.
    """
    names: set[str] = set()
    for line in log_text.splitlines():
        stripped = line.strip()
        if not stripped.startswith("FAIL"):
            continue
        rest = stripped[len("FAIL") :].strip()
        if " > " in rest:
            file_part, _, title = rest.partition(" > ")
            short = file_part.rsplit("/", 1)[-1]
            names.add(f"{short} :: {' '.join(title.split())}".rstrip())
        elif " [ " in rest:
            short = rest.split(" [ ", 1)[0].rsplit("/", 1)[-1]
            names.add(f"{short} ::")
        elif rest:
            names.add(f"{rest.rsplit('/', 1)[-1]} ::")
    return names


def _normalize_failure_name(name: str) -> str:
    """Normalize one failing name into the one `file :: title` form.

    The default reporter prints the suite path with ` > ` and the JSON
    reporter joins the same parts with a space. The two forms name one test.

    Args:
        name: The failing name.

    Returns:
        The normalized name.
    """
    text = " ".join(str(name).split())
    if text.endswith(" ::"):
        return text
    head, sep, tail = text.partition(" :: ")
    if not sep:
        return text
    return f"{head} :: {' '.join(tail.replace(' > ', ' ').split())}"


def _failure_name_parts(name: str) -> tuple[str, str]:
    """Split one normalized failing name into its file and its title.

    Args:
        name: The normalized failing name.

    Returns:
        The (file basename, title) pair. The title is empty for a file that
        does not load.
    """
    if name.endswith(" ::"):
        return name[: -len(" ::")].rsplit("/", 1)[-1], ""
    head, sep, tail = name.partition(" :: ")
    if not sep:
        return "", ""
    title = " ".join(tail.replace(" > ", " ").split())
    return head.rsplit("/", 1)[-1], title


def _be_allowed(name: str, entries: tuple[tuple[str, str | None, str], ...]) -> bool:
    """Return True when the failing name is inside the exception set.

    A name matches an entry when the file is the same and the title of the
    name ends with the title of the entry. An entry with no title covers the
    file-level name of a file that does not load.

    Args:
        name: The normalized failing name.
        entries: The exception entries.

    Returns:
        True when the name is inside the exception set.
    """
    file_part, title = _failure_name_parts(name)
    if not file_part:
        return False
    for entry_file, entry_title, _identifier in entries:
        if entry_file.rsplit("/", 1)[-1] != file_part:
            continue
        if entry_title is None:
            if not title:
                return True
            continue
        if title.endswith(entry_title):
            return True
    return False


class P7CommonTests(unittest.TestCase):
    """Helpers, root freeze, frozen modules, and the capture check."""

    def test_helpers_imported_not_copied(self) -> None:
        """The module reuses the named pure helpers instead of copying them."""
        text = _read_text(REPO_ROOT / TEST_MODULE_REL)
        if text is None:
            self.fail("the Phase 7 module is missing itself")
        assert text is not None
        for name in ("track_dir_resolve",):
            if f"def {name}(" in text:
                self.fail(f"the Phase 7 module copies {name}")
            if name not in text:
                self.fail(f"the Phase 7 module never uses {name}")

    def test_phase_base_capture(self) -> None:
        """P7_PHASE_BASE and P7_STRATEGY_COMMIT name the 7c.3 pair."""
        base = _phase_base()
        strategy = _strategy_commit()
        if not base:
            self.fail("P7_PHASE_BASE is unset or empty")
        if not strategy:
            self.fail("P7_STRATEGY_COMMIT is unset or empty")
        if base == NOT_STRATEGY_BASE:
            self.fail("P7_PHASE_BASE is the superseded capture")
        code, _ = _tree_git(
            _ctrl_dir(), ["merge-base", "--is-ancestor", base, strategy]
        )
        if code != 0:
            self.fail("P7_PHASE_BASE is not an ancestor of P7_STRATEGY_COMMIT")
        code, names = _tree_git(
            _ctrl_dir(), ["diff", "--name-only", base, strategy]
        )
        if code != 0:
            self.fail("the strategy diff could not be read")
        allowed = {
            STRATEGY_REL,
            PLAN_REL,
        }
        for name in names.splitlines():
            if not name.strip():
                continue
            if name.strip() in allowed:
                continue
            if name.strip().startswith(RUNS_REL + "/"):
                continue
            self.fail(f"the strategy diff touches another path: {name.strip()}")
        code, old = _tree_git(
            _ctrl_dir(), ["show", f"{base}:{STRATEGY_REL}"]
        )
        if code != 0 or "## 7c." in old:
            self.fail("P7_PHASE_BASE already holds the 7c heading")
        code, new = _tree_git(
            _ctrl_dir(), ["show", f"{strategy}:{STRATEGY_REL}"]
        )
        if code != 0 or "## 7c. Phase 7" not in new:
            self.fail("P7_STRATEGY_COMMIT holds no 7c heading")

    def test_earlier_modules_frozen(self) -> None:
        """The Phase 1, 2, 3, 5, and 6 modules are unchanged since the base."""
        code, _ = _tree_git(
            _ctrl_dir(),
            ["diff", "--quiet", _phase_base(), "HEAD", "--", *FROZEN_MODULES],
        )
        if code != 0:
            self.fail("a frozen module differs from P7_PHASE_BASE")

    def test_hunk_parse_guards(self) -> None:
        """The hunk parser reads added and removed lines inside hunks only."""
        patch = (
            "diff --git a/apps/workbooks/tsconfig.json b/apps/workbooks/tsconfig.json\n"
            "index 4ed5f9ec4..0c8628414 100644\n"
            "--- a/apps/workbooks/tsconfig.json\n"
            "+++ b/apps/workbooks/tsconfig.json\n"
            "@@ -4,7 +4,6 @@\n"
            '     "noEmit": true,\n'
            '     "incremental": true,\n'
            '-    "baseUrl": ".",\n'
            '     "paths": { "@/*": ["./*"] }\n'
            "-- \n"
            "2.53.0\n"
        )
        hunks = _patch_file_hunks(patch)
        self.assertEqual(
            hunks,
            {"apps/workbooks/tsconfig.json": ((), ('    "baseUrl": ".",',))},
        )
        added_patch = patch.replace('-    "baseUrl": ".",\n', '+    "types": ["x"],\n')
        hunks = _patch_file_hunks(added_patch)
        self.assertEqual(
            hunks["apps/workbooks/tsconfig.json"][0], ('    "types": ["x"],',)
        )
        self.assertEqual(
            len(
                _hunk_problems(
                    {"a/b": (("x",), ())},
                    {"a/b": (("x",), ()), "c/d": ((), ())},
                )
            ),
            1,
        )
        self.assertEqual(_hunk_problems({}, {}), [])
        self.assertTrue(_hunk_problems({"a/b": (("x",), ())}, {}))
        changed = {"a/b": (("y",), ())}
        problems = _hunk_problems({"a/b": (("x",), ())}, changed)
        self.assertEqual(len(problems), 1)
        self.assertIn("changed hunk", problems[0])

    def test_lock_scope_guards(self) -> None:
        """The lock helpers read importer specifiers and package keys."""
        parent = (
            "importers:\n\n  apps/reading-advantage:\n    dependencies:\n"
            "      typescript:\n        specifier: 5.9.3\n        version: 5.9.3\n"
            "\npackages:\n\n  typescript@5.9.3:\n"
            "    resolution: {integrity: sha512-x}\n"
        )
        child = parent.replace(
            "      typescript:\n        specifier: 5.9.3\n        version: 5.9.3\n",
            "      typescript:\n        specifier: 5.9.3\n        version: 5.9.3\n"
            "      typescript5:\n        specifier: npm:typescript@5.9.3\n        version: 5.9.3\n",
        )
        self.assertEqual(
            _lock_importer_versions(parent, "apps/reading-advantage"),
            {"typescript": "5.9.3"},
        )
        self.assertEqual(
            _lock_importer_versions(child, "apps/reading-advantage")["typescript5"],
            "npm:typescript@5.9.3",
        )
        self.assertEqual(
            _lock_importer_versions(child, "apps/reading-advantage")["typescript"],
            "5.9.3",
        )
        self.assertEqual(_lock_package_keys(parent), {"typescript@5.9.3"})
        self.assertEqual(_lock_package_keys(child), {"typescript@5.9.3"})
        keyed = child.replace(
            "  typescript@5.9.3:\n",
            "  typescript@5.9.3:\n  oxc-parser@0.148.0:\n",
        )
        self.assertIn("oxc-parser@0.148.0", _lock_package_keys(keyed))
        self.assertEqual(
            _typescript_owners(child),
            {("apps/reading-advantage", "5.9.3")},
        )

    def test_member_extract_guards(self) -> None:
        """The member extractor keeps API names and drops plain reads."""
        source = (
            "import * as ts from \"typescript\";\n"
            "const a = ts.createSourceFile(f, s, ts.ScriptTarget.Latest, true);\n"
            "if (ts.isIdentifier(n)) {}\n"
            "const t: ts.Node = n;\n"
            "const k = ts.SyntaxKind.ExportKeyword;\n"
            "const x = ts.session;\n"
            "arr.find((v) => v);\n"
        )
        self.assertEqual(
            _ts_module_members(source),
            {
                "createSourceFile",
                "ScriptTarget",
                "isIdentifier",
                "Node",
                "SyntaxKind",
            },
        )
        self.assertEqual(_ts_module_members("no guard here\n"), set())

    def test_argv1_rule_guards(self) -> None:
        """The expected spawn path follows the bin rule of R11."""
        root = Path(tempfile.mkdtemp(prefix="p7-argv1-"))
        try:
            pkg = root / "node_modules" / "typescript"
            pkg.mkdir(parents=True)
            (pkg / "package.json").write_text(
                '{"name": "typescript", "version": "7.0.2",'
                ' "bin": {"tsc": "./bin/tsc"}}',
                encoding="utf-8",
            )
            (pkg / "bin").mkdir()
            (pkg / "bin" / "tsc").write_text("#!/usr/bin/env node\n")
            path, version = _expected_tsc_argv1(root, "apps/accounts")
            self.assertEqual(version, "7.0.2")
            self.assertTrue(path.endswith("node_modules/typescript/bin/tsc"))
            (pkg / "package.json").write_text(
                '{"name": "typescript", "version": "7.0.2",'
                ' "type": "module", "bin": {"tsc": "./bin/tsc"}}',
                encoding="utf-8",
            )
            path, _ = _expected_tsc_argv1(root, "apps/accounts")
            self.assertTrue(path.endswith("node_modules/typescript/lib/tsc.js"))
            (pkg / "package.json").write_text('{"name": "x"}', encoding="utf-8")
            with self.assertRaises(ValueError):
                _expected_tsc_argv1(root, "apps/accounts")
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_vitest_json_guards(self) -> None:
        """The JSON sets split titles from failing names."""
        report = json.dumps(
            {
                "testResults": [
                    {
                        "name": "/t/apps/accounts/lib/server/x.test.ts",
                        "assertionResults": [
                            {
                                "title": "shows the number",
                                "ancestorTitles": ["chapter page", "shows"],
                                "status": "passed",
                            },
                            {
                                "title": "shows the player",
                                "ancestorTitles": ["chapter page"],
                                "status": "failed",
                            },
                            {
                                "title": "skipped one",
                                "ancestorTitles": [],
                                "status": "skipped",
                            },
                        ],
                    }
                ]
            }
        )
        titles, failing = _vitest_json_sets(report)
        self.assertEqual(len(titles), 2)
        self.assertEqual(len(failing), 1)
        self.assertTrue(all("x.test.ts ::" in name for name in titles))
        with self.assertRaises(ValueError):
            _vitest_json_sets("not json")
        with self.assertRaises(ValueError):
            _vitest_json_sets("{}")

    def test_failure_name_guards(self) -> None:
        """The normalized failing set holds one name per failed test."""
        log = (
            "FAIL  lib/__tests__/api-no-direct-db.test.ts > AC-1: no direct imports > "
            "fails a NEW direct import\n"
            "FAIL  components/nav/__tests__/app-nav.test.tsx > nav item lists per role > "
            "keeps the current admin menu items\n"
            "FAIL  lib/__tests__/preview-guard-coverage.test.ts > preview guard coverage > "
            "guards every non-GET handler\n"
            "FAIL  app/stories/__tests__/chapter-page.test.tsx > chapter page > shows the player\n"
            "FAIL  components/__tests__/component-deduplication-behavior.test.tsx "
            "[ components/__tests__/component-deduplication-behavior.test.tsx ]\n"
            "Test Files  4 passed | 1 failed (5)\n"
            "Tests  4 failed | 10 passed (14)\n"
        )
        report = json.dumps(
            {
                "testResults": [
                    {
                        "name": "/t/lib/__tests__/api-no-direct-db.test.ts",
                        "status": "failed",
                        "assertionResults": [
                            {
                                "title": "fails a NEW direct import",
                                "ancestorTitles": ["AC-1: no direct imports"],
                                "status": "failed",
                            }
                        ],
                    },
                    {
                        "name": "/t/components/nav/__tests__/app-nav.test.tsx",
                        "status": "failed",
                        "assertionResults": [
                            {
                                "title": "keeps the current admin menu items",
                                "ancestorTitles": ["nav item lists per role"],
                                "status": "failed",
                            }
                        ],
                    },
                    {
                        "name": "/t/lib/__tests__/preview-guard-coverage.test.ts",
                        "status": "failed",
                        "assertionResults": [
                            {
                                "title": "guards every non-GET handler",
                                "ancestorTitles": ["preview guard coverage"],
                                "status": "failed",
                            }
                        ],
                    },
                    {
                        "name": "/t/app/stories/__tests__/chapter-page.test.tsx",
                        "status": "failed",
                        "assertionResults": [
                            {
                                "title": "shows the player",
                                "ancestorTitles": ["chapter page"],
                                "status": "failed",
                            }
                        ],
                    },
                    {
                        "name": "/t/components/__tests__/component-deduplication-behavior.test.tsx",
                        "status": "failed",
                        "assertionResults": [],
                    },
                ]
            }
        )
        _titles, json_failing = _vitest_json_sets(report)
        log_failing = _fail_line_names(log)
        union = {_normalize_failure_name(name) for name in json_failing} | {
            _normalize_failure_name(name) for name in log_failing
        }
        test_level = {name for name in union if not name.endswith(" ::")}
        self.assertEqual(len(union), 5)
        self.assertEqual(len(test_level), 4)
        counts = _vitest_counts(log)
        self.assertIsNotNone(counts)
        assert counts is not None
        self.assertEqual(counts.get("tests_failed"), len(test_level))
        extra_log = log.replace(
            "Tests  4 failed | 10 passed (14)",
            "FAIL  lib/__tests__/preview-guard-coverage.test.ts > preview guard coverage > "
            "guards another handler\n"
            "Tests  5 failed | 10 passed (15)",
        )
        extra_names = {
            _normalize_failure_name(name) for name in _fail_line_names(extra_log)
        }
        extra_level = {name for name in extra_names if not name.endswith(" ::")}
        self.assertEqual(len(extra_level), 5)
        self.assertNotEqual(counts.get("tests_failed"), len(extra_level))
        self.assertEqual(
            _failure_name_parts("a.test.ts :: suite > title"),
            ("a.test.ts", "suite title"),
        )
        self.assertEqual(_failure_name_parts("a.test.ts ::"), ("a.test.ts", ""))
        self.assertTrue(
            _be_allowed("a.test.ts :: suite keeps the menu items", (("a.test.ts", "keeps the menu items", "id"),))
        )
        self.assertFalse(
            _be_allowed("a.test.ts :: suite drops the menu items", (("a.test.ts", "keeps the menu items", "id"),))
        )
        self.assertTrue(_be_allowed("a.test.ts ::", (("a.test.ts", None, "id"),)))

    def test_parity7_contract_guards(self) -> None:
        """The R15 rule admits full agreement and rejects four violations."""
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
        self.assertEqual(_parity7_problems(full), [])
        self.assertEqual(_parity7_count_problems(full, 8, 8), [])
        zeros = [("p%d" % i, "positive", "0", "0") for i in range(6)]
        zeros += [("c1", "comment", "0", "0"), ("e1", "syntax-error", "0", "0")]
        self.assertTrue(
            any("no positive outcome" in p for p in _parity7_problems(zeros))
        )
        self.assertTrue(_parity7_problems([c for c in full if c[1] != "syntax-error"]))
        disagree = [c for c in full]
        disagree[0] = ("p1", "positive", "1", "0")
        self.assertTrue(any("p1" in p for p in _parity7_problems(disagree)))
        self.assertTrue(
            any("holds 7 cases" in p for p in _parity7_count_problems(full[:7], 8, 8))
        )
        duped = list(full)
        duped[7] = ("p1", "syntax-error", "0", "0")
        self.assertTrue(any("repeats" in p for p in _parity7_count_problems(duped, 8, 8)))
        self.assertTrue(_parity7_count_problems(full, None, 8))

    def test_rg_findings_guards(self) -> None:
        """The rg probe finds a hit, misses clean text, and fails closed."""
        root = Path(tempfile.mkdtemp(prefix="p7-rg-"))
        try:
            target = root / "sub" / "guard.ts"
            target.parent.mkdir(parents=True)
            target.write_text("const t = isVariableStatement(x);\n", encoding="utf-8")
            (root / "plain.ts").write_text("const t = 1;\n", encoding="utf-8")
            self.assertTrue(_rg_findings(self, "isVariableStatement", root))
            self.assertFalse(_rg_findings(self, "no-such-member-xyz", root))
            with self.assertRaises(AssertionError):
                _rg_findings(self, "isVariableStatement", root / "missing-dir")
        finally:
            shutil.rmtree(root, ignore_errors=True)

    def test_st_held_guards(self) -> None:
        """Only an orchestrator-owned boundary hold passes."""
        self.assertTrue(
            _storytime_held_ok(
                {
                    "status": "held",
                    "owner_task": "orchestrator",
                    "blocked_by": "phase1 boundary needs G7.1",
                }
            )
        )
        self.assertFalse(_storytime_held_ok({"status": "fixed"}))
        self.assertFalse(
            _storytime_held_ok(
                {"status": "held", "owner_task": "phase-6", "blocked_by": "boundary"}
            )
        )
        self.assertFalse(
            _storytime_held_ok(
                {"status": "held", "owner_task": "orchestrator", "blocked_by": ""}
            )
        )
        self.assertFalse(_storytime_held_ok(None))

    def test_be_subset_guards(self) -> None:
        """The BE set check admits subsets and rejects leavers."""
        allowed = {("f.test.ts", "drift guard finds x"), ("g.test.ts", "other")}
        self.assertEqual(_subset_problems(set(), set(), allowed), [])
        self.assertEqual(_subset_problems({("f.test.ts", "drift guard finds x")}, {("f.test.ts", "drift guard finds x")}, allowed), [])
        self.assertTrue(
            _subset_problems({("f.test.ts", "new failure")}, set(), allowed)
        )
        self.assertTrue(
            _subset_problems(set(), {("f.test.ts", "outside")}, allowed)
        )

    def test_docker_arg_guards(self) -> None:
        """Build env names match the Dockerfile args exactly, not a fragment."""
        docker = "FROM x\nARG NEXT_PUBLIC_APP_URL\nENV FOO=1\n"
        self.assertEqual(_docker_arg_names(docker), ["NEXT_PUBLIC_APP_URL"])
        self.assertEqual(_docker_arg_names("FROM x\n"), [])
        names = [n.strip() for n in "NODE_ENV,NEXT_TELEMETRY_DISABLED,NEXT_PUBLIC_APP_URL".split(",")]
        self.assertIn("NEXT_PUBLIC_APP_URL", names)
        self.assertNotIn("NEXT_APP_URL", names)


class P7ScopeTests(unittest.TestCase):
    """The Green commit scope of Phase 7."""

    def test_green_commits_scope(self) -> None:
        """Every Green commit touches only Phase 7 evidence and docs."""
        raw = os.environ.get("P7_GREEN_COMMITS", "").strip()
        if not raw:
            self.fail("P7_GREEN_COMMITS is unset")
        allowed_prefixes = (
            "measure/archive/typescript7_native_migration_20260710/evidence/phase7/",
            TEST_MODULE_REL,
            PLAN_REL,
            "measure/archive/typescript7_native_migration_20260710/followups.md",
            RUNS_REL + "/",
            "measure/tech-debt.md",
        )
        allowed_exact = ("pnpm-lock.yaml",)
        forbidden = (
            "measure/tests/test_typescript7_native_migration_phase6_packages.py",
            "measure/tests/test_typescript7_native_migration_phase5_tooling.py",
        )
        for sha in raw.split():
            if not re.fullmatch(r"[0-9a-f]{40}", sha):
                self.fail(f"P7_GREEN_COMMITS names a bad commit: {sha}")
            code, output = _tree_git(_ctrl_dir(), ["rev-parse", "--verify", sha])
            if code != 0:
                self.fail(f"P7_GREEN_COMMITS names an unknown commit: {sha}")
            code, names = _tree_git(
                _ctrl_dir(), ["show", "--format=", "--name-only", sha]
            )
            if code != 0:
                self.fail(f"the Green commit could not be read: {sha}")
            for name in names.splitlines():
                if not name.strip():
                    continue
                if name.strip() in forbidden:
                    self.fail(f"Green commit {sha} edits a frozen module")
                if name.strip() in allowed_exact:
                    continue
                if not name.strip().startswith(allowed_prefixes):
                    self.fail(f"Green commit {sha} touches {name.strip()}")


class P7SetupTests(unittest.TestCase):
    """Create the Phase 7 candidate tree and apply the residual fixes."""

    def test_p70_record_parses(self) -> None:
        """The app record exists and names the P7.0 candidate."""
        record = _load_record(self)
        _no_forbidden_keys(self, record, "record")
        if not str(record.get("schema_version", "")).startswith(
            RECORD_SCHEMA_PREFIX
        ):
            self.fail("app record holds a wrong schema version")
        if record.get("phase_base_sha") != _phase_base():
            self.fail("app record names another phase base")
        if record.get("strategy_commit") != _strategy_commit():
            self.fail("app record names another strategy commit")
        candidate = record.get("candidate")
        if not isinstance(candidate, dict):
            self.fail("app record holds no candidate map")
        assert isinstance(candidate, dict)
        if candidate.get("branch") != P7_CAND_BRANCH:
            self.fail("app record names another candidate branch")
        base = candidate.get("base_commit")
        if not isinstance(base, str) or not re.fullmatch(r"[0-9a-f]{40}", base):
            self.fail("app record holds no base commit")
        assert isinstance(base, str)
        if base != _p6_last_commit(self):
            self.fail("app record base is not the last Phase 6 task commit")
        commits = candidate.get("task_commits")
        if not isinstance(commits, list) or not commits:
            self.fail("app record names no task commit")
        assert isinstance(commits, list)
        for commit in commits:
            if not isinstance(commit, str) or not re.fullmatch(
                r"[0-9a-f]{40}", commit
            ):
                self.fail("app record names a bad task commit")

    def test_cand7_worktree(self) -> None:
        """$CAND7 is a worktree on ts7/candidate-p7 above the Phase 6 head."""
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        base = _p6_last_commit(self)
        code, branch = _tree_git(cand, ["branch", "--show-current"])
        if code != 0 or branch.strip() != P7_CAND_BRANCH:
            self.fail(f"$CAND7 is on another branch: {branch.strip()}")
        code, _ = _tree_git(cand, ["merge-base", "--is-ancestor", base, "HEAD"])
        if code != 0:
            self.fail("$CAND7 does not descend from the Phase 6 head")
        code, output = _tree_git(_ctrl_dir(), ["worktree", "list", "--porcelain"])
        if code != 0:
            self.fail("the worktree list could not be read")
        if str(cand) not in output or P7_CAND_BRANCH not in output:
            self.fail("$CAND7 is not a listed worktree")

    def test_p5_p6_candidates_unmoved(self) -> None:
        """$CAND and $CAND6 keep their commits and stay clean."""
        frozen = _require_dir(self, "P7_P5_CAND_DIR", "the frozen Phase 5 candidate")
        code, head = _tree_git(frozen, ["rev-parse", "HEAD"])
        if code != 0 or head.strip() != "37caa96df37c53f2b60c5bc05d701f3931c86c65":
            self.fail("$CAND moved from the frozen commit")
        code, status = _tree_git(frozen, ["status", "--porcelain"])
        if code != 0 or status.strip():
            self.fail("$CAND is not clean")
        p6 = _require_dir(self, "P7_P6_CAND_DIR", "the frozen Phase 6 candidate")
        code, head = _tree_git(p6, ["rev-parse", "HEAD"])
        if code != 0 or head.strip() != _p6_last_commit(self):
            self.fail("$CAND6 moved from the Phase 6 head")
        code, status = _tree_git(p6, ["status", "--porcelain"])
        if code != 0 or status.strip():
            self.fail("$CAND6 is not clean")

    def test_residual_hunks_exact(self) -> None:
        """The first $CAND7 commit holds the five residual hunks and only declared extras."""
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        base = _p6_last_commit(self)
        code, output = _tree_git(
            cand, ["rev-list", "--reverse", f"{base}..HEAD"]
        )
        if code != 0:
            self.fail("the $CAND7 commit list could not be read")
        commits = [line.strip() for line in output.splitlines() if line.strip()]
        if not commits:
            self.fail("the candidate tree holds no commit above the Phase 6 head")
        first = commits[0]
        code, diff = _tree_git(cand, ["show", "--format=", first])
        if code != 0:
            self.fail("the first $CAND7 commit could not be read")
        actual = _patch_file_hunks(diff)
        residual_actual = {
            path: lines for path, lines in actual.items() if path in RESIDUAL_PATHS
        }
        for problem in _hunk_problems(_expected_residual_hunks(self), residual_actual):
            self.fail(f"the first $CAND7 commit is out of scope: {problem}")
        for path, (added, removed) in actual.items():
            if path in RESIDUAL_PATHS:
                continue
            if path in JEST_APPS_MANIFESTS:
                if tuple(added) != P70_DECLARED_MANIFEST_ADDED:
                    self.fail(f"the first $CAND7 commit adds more than typescript5 to {path}")
                if tuple(removed) != P70_DECLARED_MANIFEST_REMOVED:
                    self.fail(f"the first $CAND7 commit removes more than the comma line in {path}")
                continue
            if path == LOCKFILE_NAME:
                if removed:
                    self.fail("the first $CAND7 commit removes lock lines")
                for line in added:
                    if line not in P70_LOCK_ADDED_LINES:
                        self.fail(f"the first $CAND7 lock diff adds another line: {line}")
                continue
            self.fail(f"the first $CAND7 commit touches an extra path: {path}")
        with tempfile.NamedTemporaryFile(
            mode="w", suffix=".patch", delete=False, encoding="utf-8"
        ) as handle:
            handle.write(diff)
            patch_path = handle.name
        try:
            code, _ = _tree_git(
                cand, ["apply", "--check", "--reverse", patch_path]
            )
        finally:
            Path(patch_path).unlink(missing_ok=True)
        if code != 0:
            self.fail("the first $CAND7 commit does not reverse-apply")

    def test_residual_declared(self) -> None:
        """The two jest apps declare typescript5 with no new package key."""
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        base = _p6_last_commit(self)
        for app in JEST_APPS:
            manifest_text = _read_text(cand / app / "package.json")
            if manifest_text is None:
                self.fail(f"candidate manifest is missing: {app}/package.json")
            assert manifest_text is not None
            try:
                manifest = json.loads(manifest_text)
            except ValueError:
                self.fail(f"candidate manifest does not parse: {app}")
                raise AssertionError("unreachable")
            assert isinstance(manifest, dict)
            dev = manifest.get("devDependencies")
            if not isinstance(dev, dict):
                self.fail(f"candidate manifest holds no devDependencies: {app}")
            assert isinstance(dev, dict)
            if dev.get("typescript5") != TYPESCRIPT5_VERSION:
                self.fail(f"{app} declares another typescript5 than {TYPESCRIPT5_VERSION}")
        code, output = _tree_git(
            cand, ["rev-list", "--reverse", f"{base}..HEAD"]
        )
        if code != 0:
            self.fail("the $CAND7 commit list could not be read")
        commits = [line.strip() for line in output.splitlines() if line.strip()]
        if not commits:
            self.fail("the candidate tree holds no commit above the Phase 6 head")
        first = commits[0]
        code, parent_lock = _tree_git(cand, ["show", f"{first}^:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{first}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P7.0 lockfile could not be read")
        if _lock_package_keys(child_lock) != _lock_package_keys(parent_lock):
            self.fail("the P7.0 lock diff adds or removes a package key")
        for app in JEST_APPS:
            parent_versions = _lock_importer_versions(parent_lock, app)
            child_versions = _lock_importer_versions(child_lock, app)
            if child_versions.get("typescript5") != TYPESCRIPT5_VERSION:
                self.fail(f"the P7.0 lock diff holds no typescript5 for {app}")
            want = dict(parent_versions)
            want["typescript5"] = TYPESCRIPT5_VERSION
            if child_versions != want:
                self.fail(f"the P7.0 lock diff touches another entry of {app}")

    def test_cand7_root_files(self) -> None:
        """The root files equal the Phase 6 candidate."""
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        base = _p6_last_commit(self)
        code, output = _tree_git(
            cand, ["rev-list", "--reverse", f"{base}..HEAD"]
        )
        if code != 0:
            self.fail("the $CAND7 commit list could not be read")
        commits = [line.strip() for line in output.splitlines() if line.strip()]
        if not commits:
            self.fail("the candidate tree holds no commit above the Phase 6 head")
        first = commits[0]
        p6 = _require_dir(self, "P7_P6_CAND_DIR", "the frozen Phase 6 candidate")
        for name in ROOT_FILES:
            code, parent_text = _tree_git(p6, ["show", f"{base}:{name}"])
            if code != 0:
                self.fail(f"the Phase 6 root file could not be read: {name}")
            code, child_text = _tree_git(cand, ["show", f"{first}:{name}"])
            if code != 0:
                self.fail(f"the P7.0 root file could not be read: {name}")
            if parent_text != child_text:
                self.fail(f"the P7.0 root file differs: {name}")

    def test_cand7_compilers(self) -> None:
        """The TypeScript owner map is unchanged and the install is 7.0.2."""
        record = _load_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        p6 = _require_dir(self, "P7_P6_CAND_DIR", "the frozen Phase 6 candidate")
        base = _p6_last_commit(self)
        code, p6_lock = _tree_git(p6, ["show", f"{base}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the Phase 6 lockfile could not be read")
        code, head = _tree_git(cand, ["rev-parse", "HEAD"])
        self.assertEqual(code, 0, "the $CAND7 HEAD could not be read")
        code, cand_lock = _tree_git(cand, ["show", f"{head.strip()}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the $CAND7 lockfile could not be read")
        if _typescript_owners(cand_lock) != _typescript_owners(p6_lock):
            self.fail("the TypeScript owner map differs from Phase 6")
        entries = _gate_entries(self, record, "P7.0-install")
        seen: set[str] = set()
        for gate in entries:
            text = _gate_log(self, gate, str(cand))
            seen.add(str(cand))
            if _labeled_line_value(text, "TSC_VERSION=") != "Version 7.0.2":
                self.fail(f"gate {gate.get('id')} install is not 7.0.2")
            if _labeled_int(text, "FROZEN_EXIT=") != 0:
                self.fail(f"gate {gate.get('id')} frozen replay exits non-zero")
        if not seen:
            self.fail("no P7.0-install gate ran on $CAND7")

    def test_residual_types_dual_green(self) -> None:
        """check-types exits 0 with no diagnostics on both trees."""
        record = _load_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        prebuild = _gate_entries(self, record, "P7.0-prebuild")
        seen_prebuild: set[str] = set()
        for gate in prebuild:
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree is None:
                self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
            assert tree is not None
            seen_prebuild.add(tree)
        if seen_prebuild != {ctrl, str(cand)}:
            self.fail("P7.0-prebuild misses a tree")
        entries = _gate_entries(self, record, "P7.0-types")
        for workspace in RESIDUAL_PATHS:
            short = workspace.split("/")[1]
            seen: set[str] = set()
            for gate in entries:
                if short not in str(gate.get("id", "")):
                    continue
                text = _gate_log(self, gate, "")
                tree = _labeled_line_value(text, "TREE_DIR=")
                if tree is None:
                    self.fail(f"gate {gate.get('id')} log holds no TREE_DIR line")
                assert tree is not None
                seen.add(tree)
                if _labeled_int(text, "DIAGNOSTICS=") != 0:
                    self.fail(f"gate {gate.get('id')} diagnostics are not 0")
            if seen != {ctrl, str(cand)}:
                self.fail(f"P7.0-types misses a tree for {workspace}")

    def test_residual_jest_gate(self) -> None:
        """jest --showConfig exits 0 and typescript5 resolves inside the tree."""
        record = _load_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        entries = _gate_entries(self, record, "P7.0-jest")
        for app in JEST_APPS:
            short = app.split("/", 1)[1]
            probe = short.replace("-", "_")
            seen = False
            for gate in entries:
                if short not in str(gate.get("id", "")):
                    continue
                text = _gate_log(self, gate, str(cand))
                seen = True
                if (
                    _labeled_line_value(text, f"RESOLVED_typescript5_{probe}=")
                    != "5.9.3"
                ):
                    self.fail(f"gate {gate.get('id')} resolves another typescript5")
            if not seen:
                self.fail(f"P7.0-jest holds no gate for {app}")
            version = _node_resolve_version(cand / app, "typescript5")
            if version != "5.9.3":
                self.fail(f"typescript5 resolves outside {app}: {version}")
            resolved_path = _node_resolve_path(cand / app, "typescript5")
            if resolved_path is None or not resolved_path.startswith(str(cand)):
                self.fail(f"typescript5 resolves outside the tree for {app}")

    def test_control_valid(self) -> None:
        """The control tree has no source change and the ctl gate is 5.9.3."""
        code, _ = _tree_git(
            _ctrl_dir(),
            ["diff", "--quiet", _phase_base(), "HEAD", "--", *CONTROL_INPUT_PATHS],
        )
        if code != 0:
            self.fail("the control tree has a source change")
        record = _load_record(self)
        entries = _gate_entries(self, record, "P7.0-ctl")
        for gate in entries:
            text = _gate_log(self, gate, str(_ctrl_dir()))
            if _labeled_line_value(text, "TSC_VERSION=") != "Version 5.9.3":
                self.fail(f"gate {gate.get('id')} control is not 5.9.3")


def _load_acc_row(
    test: unittest.TestCase, record: dict[str, Any], row_id: str
) -> dict[str, Any]:
    """Load one accounts record row, or fail the calling test.

    Args:
        test: The calling test case.
        record: The app record.
        row_id: The row id, such as accounts-tests.

    Returns:
        The row map.
    """
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("app record holds no rows list")
    assert isinstance(rows, list)
    row = next(
        (r for r in rows if isinstance(r, dict) and r.get("id") == row_id),
        None,
    )
    if not isinstance(row, dict):
        test.fail(f"app record holds no {row_id} row")
        raise AssertionError("unreachable")
    assert isinstance(row, dict)
    return row


def _load_acc_app(test: unittest.TestCase, record: dict[str, Any]) -> dict[str, Any]:
    """Load the accounts apps entry, or fail the calling test.

    Args:
        test: The calling test case.
        record: The app record.

    Returns:
        The apps entry for accounts.
    """
    apps = record.get("apps")
    if not isinstance(apps, list):
        test.fail("app record holds no apps list")
    assert isinstance(apps, list)
    entry = next(
        (a for a in apps if isinstance(a, dict) and a.get("app") == "accounts"),
        None,
    )
    if not isinstance(entry, dict):
        test.fail("app record holds no accounts apps entry")
        raise AssertionError("unreachable")
    assert isinstance(entry, dict)
    return entry


def _tutorial_consumers(root: Path) -> set[str]:
    """Recompute the apps that reach activity-tutorial through workspaces.

    Args:
        root: The tree root.

    Returns:
        The app directories that depend on it, directly or transitively.
    """
    manifests: dict[str, set[str]] = {}
    dir_of_name: dict[str, str] = {}
    for base in ("apps", "packages"):
        basedir = root / base
        if not basedir.is_dir():
            continue
        for manifest_path in basedir.rglob("package.json"):
            if "node_modules" in manifest_path.parts:
                continue
            try:
                data = json.loads(manifest_path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            if not isinstance(data, dict):
                continue
            name = data.get("name")
            if not isinstance(name, str):
                continue
            deps: set[str] = set()
            for section in ("dependencies", "devDependencies", "peerDependencies"):
                section_map = data.get(section)
                if isinstance(section_map, dict):
                    deps.update(str(k) for k in section_map if isinstance(k, str))
            manifests[name] = deps
            rel = str(manifest_path.parent.relative_to(root))
            dir_of_name[name] = rel
    reaching = {"@reading-advantage/activity-tutorial"}
    changed = True
    while changed:
        changed = False
        for name, deps in manifests.items():
            if name not in reaching and reaching & deps:
                reaching.add(name)
                changed = True
    return {
        d
        for n, d in dir_of_name.items()
        if n in reaching and d.startswith("apps/")
    }


    return {
        d
        for n, d in dir_of_name.items()
        if n in reaching and d.startswith("apps/")
    }


def _parse_parity7_cases(
    text: str,
) -> tuple[list[tuple[str, str, str, str]], int | None, int | None]:
    """Parse the parity case lines of an R15 parity log.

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
            cases.append(
                (match.group(1), match.group(2), match.group(3), match.group(4))
            )
    return cases, _labeled_int(text, "PARITY_CASES="), _labeled_int(text, "PARITY_AGREE=")


def _parity7_count_problems(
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
        problems.append(f"parity log holds {len(cases)} cases but declares total {total}")
    if agreed != total:
        problems.append(f"parity log agrees on {agreed} cases but declares total {total}")
    names = [case_id for case_id, _, _, _ in cases]
    if len(set(names)) != len(names):
        problems.append("parity log repeats a case name")
    return problems


def _parity7_verdict_hit(verdict: str) -> bool:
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


def _parity7_verdict_clean(verdict: str) -> bool:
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
        return not _parity7_verdict_hit(verdict)
    return False


def _parity7_problems(cases: list[tuple[str, str, str, str]]) -> list[str]:
    """Check one R15 parity run for the corpus rule and agreement.

    Args:
        cases: The parsed parity cases.

    Returns:
        One problem per broken rule. An empty list means the run agrees.
    """
    problems: list[str] = []
    if len(cases) < 8:
        problems.append(f"parity run holds {len(cases)} cases, need 8")
    by_class: dict[str, int] = {}
    for _case_id, cls, old, new in cases:
        by_class[cls] = by_class.get(cls, 0) + 1
        if old != new:
            problems.append(f"parity case disagrees: {_case_id}")
    if by_class.get("positive", 0) < 3:
        problems.append("parity run holds fewer than 3 positive cases")
    for cls in ("comment", "string", "template", "syntax-error"):
        if by_class.get(cls, 0) < 1:
            problems.append(f"parity run holds no {cls} case")
    olds = [old for _, _, old, _ in cases]
    if not any(_parity7_verdict_hit(v) for v in olds):
        problems.append("parity run holds no positive outcome; an empty detector passes")
    if not any(_parity7_verdict_clean(v) for v in olds):
        problems.append("parity run holds no negative outcome")
    return problems


ST_GUARD_FILES = (
    "look-frame.test.tsx",
    "look-2d-sound.test.ts",
    "look-reduced-motion.test.ts",
    "look-brand-chrome.test.ts",
    "phase2-shared-package.test.ts",
    "phase2-program.test.ts",
    "phase1-boundary.test.ts",
)
ST_BOUNDARY_FILE = "phase1-boundary.test.ts"
ST_RESOLVER_MEMBERS = (
    "resolveModuleName",
    "readConfigFile",
    "parseJsonConfigFileContent",
    "sys",
)
ACC_GUARD_REL = "apps/accounts/lib/server/company-identity-route-bindings.test.ts"
ACC_CORPUS_SNIPPETS = (
    "export function GET",
    "export const POST",
    " as PUT",
    "export async function DELETE",
    "export default",
)


WW_GUARD_REL = "apps/www-reading-advantage/src/__tests__/phase-3-group-b-types.test.ts"
WW_I18N_REL = "apps/www-reading-advantage/scripts/i18n-update.ts"
WW_APP = "apps/www-reading-advantage"
WW_BE_TEST = ("primary-page-images.test.ts", "drift guard finds every fixture string in the brief and the image list")
WW_BE_IDENTIFIER = "fixture strings that are not a cell of the brief"
MK_GUARD_REL = "apps/marketing/app/__tests__/helpers/route-handler-inventory.ts"
MK_I18N_REL = "apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts"
MK_APP = "apps/marketing"
MK_I18N_TEST = "phase-7-i18n-lang.red.test.tsx"


def _load_mk_row(
    test: unittest.TestCase, record: dict[str, Any], row_id: str
) -> dict[str, Any]:
    """Load one marketing record row, or fail the calling test.

    Args:
        test: The calling test case.
        record: The app record.
        row_id: The row id, such as marketing-tests.

    Returns:
        The row map.
    """
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("app record holds no rows list")
    assert isinstance(rows, list)
    row = next(
        (r for r in rows if isinstance(r, dict) and r.get("id") == row_id),
        None,
    )
    if not isinstance(row, dict):
        test.fail(f"app record holds no {row_id} row")
        raise AssertionError("unreachable")
    assert isinstance(row, dict)
    return row


def _load_mk_app(test: unittest.TestCase, record: dict[str, Any]) -> dict[str, Any]:
    """Load the marketing apps entry, or fail the calling test.

    Args:
        test: The calling test case.
        record: The app record.

    Returns:
        The apps entry for marketing.
    """
    apps = record.get("apps")
    if not isinstance(apps, list):
        test.fail("app record holds no apps list")
    assert isinstance(apps, list)
    entry = next(
        (a for a in apps if isinstance(a, dict) and a.get("app") == "marketing"),
        None,
    )
    if not isinstance(entry, dict):
        test.fail("app record holds no marketing apps entry")
        raise AssertionError("unreachable")
    assert isinstance(entry, dict)
    return entry


def _expected_mk_hunks(test: unittest.TestCase) -> dict[str, tuple[tuple[str, ...], tuple[str, ...]]]:
    """Read the G2 and G3 hunks of the marketing app-scope files.

    Args:
        test: The calling test case.

    Returns:
        The (added, removed) lines per marketing hunk path.
    """
    wanted = {
        "apps/marketing/tsconfig.json",
        "apps/marketing/app/__tests__/phase-1-boot.test.ts",
    }
    expected: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {}
    for name in ("G2.patch", "G3.patch"):
        path = REPO_ROOT / P3_PATCHES_REL / name
        text = _read_text(path)
        if text is None:
            test.fail(f"Phase 3 trial patch is missing: {path}")
        assert text is not None
        for hunk_path, lines in _patch_file_hunks(text).items():
            if hunk_path in wanted:
                if hunk_path in expected:
                    test.fail(f"trial patches name {hunk_path} twice")
                expected[hunk_path] = lines
    missing = [path for path in wanted if path not in expected]
    if missing:
        test.fail(f"trial patches hold no hunk for: {', '.join(missing)}")
    return expected


def _subset_problems(
    candidate: set[str], control: set[str], allowed: set[str]
) -> list[str]:
    """Check a baseline-exception failing set against its allowance.

    Args:
        candidate: The candidate failing names.
        control: The control failing names.
        allowed: The exception set names.

    Returns:
        One problem per broken rule. An empty list means the candidate set
        is a subset of the control set inside the allowance.
    """
    problems: list[str] = []
    if candidate - control:
        problems.append("candidate failing set leaves the control set")
    if control - allowed:
        problems.append("control failing set leaves the exception set")
    return problems


def _load_ww_row(
    test: unittest.TestCase, record: dict[str, Any], row_id: str
) -> dict[str, Any]:
    """Load one www record row, or fail the calling test.

    Args:
        test: The calling test case.
        record: The app record.
        row_id: The row id, such as www-reading-advantage-tests.

    Returns:
        The row map.
    """
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("app record holds no rows list")
    assert isinstance(rows, list)
    row = next(
        (r for r in rows if isinstance(r, dict) and r.get("id") == row_id),
        None,
    )
    if not isinstance(row, dict):
        test.fail(f"app record holds no {row_id} row")
        raise AssertionError("unreachable")
    assert isinstance(row, dict)
    return row


def _load_ww_app(test: unittest.TestCase, record: dict[str, Any]) -> dict[str, Any]:
    """Load the www apps entry, or fail the calling test.

    Args:
        test: The calling test case.
        record: The app record.

    Returns:
        The apps entry for www-reading-advantage.
    """
    apps = record.get("apps")
    if not isinstance(apps, list):
        test.fail("app record holds no apps list")
    assert isinstance(apps, list)
    entry = next(
        (a for a in apps if isinstance(a, dict) and a.get("app") == "www-reading-advantage"),
        None,
    )
    if not isinstance(entry, dict):
        test.fail("app record holds no www-reading-advantage apps entry")
        raise AssertionError("unreachable")
    assert isinstance(entry, dict)
    return entry


def _storytime_held_ok(row: Any) -> bool:
    """Check whether a storytime tests row is properly held by the orchestrator.

    Args:
        row: The storytime-tests row map.

    Returns:
        True only when the row is held with the orchestrator as owner and a
        boundary reason. Anything else means the guards apply in full.
    """
    if not isinstance(row, dict) or row.get("status") != "held":
        return False
    if row.get("owner_task") != "orchestrator":
        return False
    blocked = row.get("blocked_by", "")
    text = blocked if isinstance(blocked, str) else " ".join(
        str(part) for part in blocked if isinstance(blocked, list)
    )
    lowered = text.lower()
    return "boundary" in lowered or "g7.1" in lowered


def _load_st_row(
    test: unittest.TestCase, record: dict[str, Any], row_id: str
) -> dict[str, Any]:
    """Load one storytime record row, or fail the calling test.

    Args:
        test: The calling test case.
        record: The app record.
        row_id: The row id, such as storytime-tests.

    Returns:
        The row map.
    """
    rows = record.get("rows")
    if not isinstance(rows, list):
        test.fail("app record holds no rows list")
    assert isinstance(rows, list)
    row = next(
        (r for r in rows if isinstance(r, dict) and r.get("id") == row_id),
        None,
    )
    if not isinstance(row, dict):
        test.fail(f"app record holds no {row_id} row")
        raise AssertionError("unreachable")
    assert isinstance(row, dict)
    return row


def _load_st_app(test: unittest.TestCase, record: dict[str, Any]) -> dict[str, Any]:
    """Load the storytime apps entry, or fail the calling test.

    Args:
        test: The calling test case.
        record: The app record.

    Returns:
        The apps entry for storytime.
    """
    apps = record.get("apps")
    if not isinstance(apps, list):
        test.fail("app record holds no apps list")
    assert isinstance(apps, list)
    entry = next(
        (a for a in apps if isinstance(a, dict) and a.get("app") == "storytime"),
        None,
    )
    if not isinstance(entry, dict):
        test.fail("app record holds no storytime apps entry")
        raise AssertionError("unreachable")
    assert isinstance(entry, dict)
    return entry


class P7AccountsTests(unittest.TestCase):
    """Fix app regressions: accounts."""

    def test_acc_class(self) -> None:
        """The route guard has class parser-swap with a mapped member set."""
        record = _load_record(self)
        row = _load_acc_row(self, record, "accounts-tests")
        if row.get("fix_class") != "parser-swap":
            self.fail("accounts-tests has another class than parser-swap")
        app = _load_acc_app(self, record)
        guard_text = _read_text(_ctrl_dir() / ACC_GUARD_REL)
        if guard_text is None:
            self.fail(f"control guard file is missing: {ACC_GUARD_REL}")
        assert guard_text is not None
        members = _ts_module_members(guard_text)
        if not members:
            self.fail("the guard file uses no TypeScript member")
        member_map = app.get("members")
        if not isinstance(member_map, dict) or not member_map:
            self.fail("accounts apps entry holds no member map")
        assert isinstance(member_map, dict)
        missing = sorted(m for m in members if m not in member_map)
        if missing:
            self.fail(f"member map misses: {', '.join(missing)}")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        types_dir = _oxc_types_dir(self, cand / "apps" / "accounts")
        for member in sorted(members):
            target = member_map[member]
            if not isinstance(target, str) or not target:
                self.fail(f"member {member} maps to no parser node type")
            if not _rg_findings(self, target, types_dir):
                self.fail(f"member {member} maps to a missing node type: {target}")
        try:
            proc = subprocess.run(
                [
                    "rg",
                    "-l",
                    "--no-messages",
                    "-g",
                    "!node_modules/**",
                    "-g",
                    "!.next/**",
                    "-e",
                    "from ['\"]typescript['\"]",
                    "-e",
                    "require\\(['\"]typescript['\"]\\)",
                    "apps/accounts",
                ],
                cwd=str(cand),
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError):
            self.fail("rg is not installed")
            raise AssertionError("unreachable")
        if proc.returncode == 2:
            self.fail(f"rg failed: {proc.stderr.strip()[:200]}")
        if proc.returncode == 0:
            self.fail(f"a file still imports typescript: {proc.stdout.strip()[:200]}")

    def test_acc_tsconfig(self) -> None:
        """The tsconfig diff equals the G2 hunk; the test config is unchanged."""
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        base = _p6_last_commit(self)
        code, diff = _tree_git(
            cand, ["diff", base, "HEAD", "--", "apps/accounts/tsconfig.json", "apps/accounts/tsconfig.test.json"]
        )
        if code != 0:
            self.fail("the accounts tsconfig diff could not be read")
        hunks = _patch_file_hunks(diff)
        main = hunks.get("apps/accounts/tsconfig.json")
        if main is None:
            self.fail("the candidate holds no accounts tsconfig hunk")
            return
        assert main is not None
        added, removed = main
        if tuple(removed) != ('    "baseUrl": ".",',) or tuple(added) != ():
            self.fail("the accounts tsconfig diff is not exactly the G2 hunk")
        if "apps/accounts/tsconfig.test.json" in hunks:
            self.fail("the P7.1 edit changes tsconfig.test.json")

    def test_acc_declared(self) -> None:
        """oxc-parser 0.148.0 is an exact devDependency with a clean lock diff."""
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        manifest_text = _read_text(cand / "apps" / "accounts" / "package.json")
        if manifest_text is None:
            self.fail("candidate manifest is missing: apps/accounts/package.json")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except ValueError:
            self.fail("candidate manifest does not parse: apps/accounts/package.json")
            raise AssertionError("unreachable")
        assert isinstance(manifest, dict)
        dev = manifest.get("devDependencies")
        if not isinstance(dev, dict):
            self.fail("candidate manifest holds no devDependencies map: apps/accounts")
        assert isinstance(dev, dict)
        if dev.get("oxc-parser") != "0.148.0":
            self.fail("apps/accounts declares another oxc-parser than 0.148.0")
        record = _load_record(self)
        try:
            fix = _task_commit(cand, record, "P7.1")
            parent = _parent_commit(cand, fix)
        except ValueError as exc:
            self.fail(f"the app record names no P7.1 task commit: {exc}")
            return
        code, parent_lock = _tree_git(cand, ["show", f"{parent}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P7.1 lockfile could not be read")
        if _lock_package_keys(child_lock) != _lock_package_keys(parent_lock):
            self.fail("the P7.1 lock diff adds or removes a package key")
        parent_versions = _lock_importer_versions(parent_lock, "apps/accounts")
        child_versions = _lock_importer_versions(child_lock, "apps/accounts")
        want = dict(parent_versions)
        want["oxc-parser"] = "0.148.0"
        if child_versions != want:
            self.fail("the P7.1 lock diff touches another entry than oxc-parser")

    def test_acc_parity(self) -> None:
        """The R15 parity corpus agrees and kills the mutant."""
        record = _load_record(self)
        row = _load_acc_row(self, record, "accounts-tests")
        parity = row.get("parity")
        if not isinstance(parity, dict):
            self.fail("accounts-tests row holds no parity map")
        assert isinstance(parity, dict)
        script_value = parity.get("script")
        if not isinstance(script_value, str) or not script_value.startswith(
            EVIDENCE7_REL + "/scripts/"
        ):
            self.fail("accounts-tests parity names no script under evidence/phase7/scripts/")
        assert isinstance(script_value, str)
        script_text = _read_text(REPO_ROOT / script_value)
        if script_text is None:
            self.fail(f"parity script is missing: {script_value}")
        assert script_text is not None
        for snippet in ACC_CORPUS_SNIPPETS:
            if snippet not in script_text:
                self.fail(f"parity corpus holds no fixture: {snippet}")
        for label, pattern in (
            ("comment", r"(?m)^\s*//.*export"),
            ("string", r"['\"].*export.*['\"]"),
            ("template", r"`[^`]*export[^`]*`"),
        ):
            if not re.search(pattern, script_text):
                self.fail(f"parity corpus holds no {label} negative form")
        for name in ("PARITY_FILE=", "PARITY_CASE=", "PARITY_CASES=", "PARITY_AGREE=", "REAL_FILES=", "REAL_DIFFS=", "MUTANT_KILLED="):
            if name not in script_text:
                self.fail(f"parity script prints no {name} line")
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
            self.fail("accounts-tests parity names no log")
        recorded_ids: set[str] | None = None
        for text in texts:
            cases, total, agreed = _parse_parity7_cases(text)
            for problem in _parity7_count_problems(cases, total, agreed):
                self.fail(f"recorded parity run miscounts: {problem}")
            for problem in _parity7_problems(cases):
                self.fail(f"recorded parity run is broken: {problem}")
            ids = {case_id for case_id, _, _, _ in cases}
            if recorded_ids is None:
                recorded_ids = ids
            elif recorded_ids != ids:
                self.fail("recorded parity logs name different cases")
            self.assertEqual(agreed, total)
        ctrl = _ctrl_dir()
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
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
        cases, total, agreed = _parse_parity7_cases(proc.stdout)
        for problem in _parity7_count_problems(cases, total, agreed):
            self.fail(f"fresh parity run miscounts: {problem}")
        for problem in _parity7_problems(cases):
            self.fail(f"fresh parity run is broken: {problem}")
        self.assertEqual(agreed, total)
        if recorded_ids is not None:
            fresh_ids = {case_id for case_id, _, _, _ in cases}
            if fresh_ids != recorded_ids:
                self.fail("fresh parity run names other cases than the record")
        if _labeled_int(proc.stdout, "REAL_FILES=") is None:
            self.fail("fresh parity run names no real file count")
        if _labeled_int(proc.stdout, "REAL_FILES=") < 1:
            self.fail("fresh parity run scans no real file")
        if _labeled_int(proc.stdout, "REAL_DIFFS=") != 0:
            self.fail("fresh parity run differs on real files")
        if _labeled_int(proc.stdout, "MUTANT_KILLED=") is None:
            self.fail("fresh parity run names no mutant kill count")
        if _labeled_int(proc.stdout, "MUTANT_KILLED=") < 1:
            self.fail("fresh parity run kills no mutant")

    def test_acc_rows(self) -> None:
        """Types are clean and the candidate test set equals the control set."""
        record = _load_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        types_row = _load_acc_row(self, record, "accounts-types")
        if types_row.get("status") != "fixed":
            self.fail("accounts-types is not fixed")
        for side in ("control", "candidate"):
            side_map = types_row.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"accounts-types holds no {side} map")
            assert isinstance(side_map, dict)
            if side_map.get("exit") != 0:
                self.fail(f"accounts-types {side} exit is not 0")
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"accounts-types {side} holds no log path")
            text = _read_text(REPO_ROOT / log_value)
            if text is None:
                self.fail(f"accounts-types {side} log is missing: {log_value}")
            assert text is not None
            if _labeled_int(text, "DIAGNOSTICS=") != 0:
                self.fail(f"accounts-types {side} diagnostics are not 0")
            for key in ("SEG_1_EXIT=", "SEG_2_EXIT="):
                if _labeled_int(text, key) != 0:
                    self.fail(f"accounts-types {side} {key.rstrip('=')} is not 0")
        tests_row = _load_acc_row(self, record, "accounts-tests")
        if tests_row.get("status") != "fixed":
            self.fail("accounts-tests is not fixed")
        if tests_row.get("exceptions"):
            self.fail("accounts-tests needs no exception: the control passes")
        control_titles: set[str] | None = None
        for side in ("control", "candidate"):
            side_map = tests_row.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"accounts-tests holds no {side} map")
            assert isinstance(side_map, dict)
            if side_map.get("exit") != 0:
                self.fail(f"accounts-tests {side} exit is not 0")
            failing = side_map.get("failing", [])
            if not isinstance(failing, list) or failing:
                self.fail(f"accounts-tests {side} failing set is not empty")
            json_value = side_map.get("json")
            if not isinstance(json_value, str) or not json_value:
                self.fail(f"accounts-tests {side} holds no JSON report path")
            json_text = _read_text(REPO_ROOT / json_value)
            if json_text is None:
                self.fail(f"accounts-tests {side} JSON report is missing: {json_value}")
            assert json_text is not None
            try:
                titles, failed = _vitest_json_sets(json_text)
            except ValueError as exc:
                self.fail(f"accounts-tests {side} JSON report is broken: {exc}")
                raise AssertionError("unreachable")
            if failed:
                self.fail(f"accounts-tests {side} JSON report holds failures")
            if not titles:
                self.fail(f"accounts-tests {side} JSON report holds no titles")
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"accounts-tests {side} holds no log path")
            log_text = _read_text(REPO_ROOT / log_value)
            if log_text is None:
                self.fail(f"accounts-tests {side} log is missing: {log_value}")
            assert log_text is not None
            counts = _vitest_counts(log_text)
            if counts is None or counts.get("tests_passed", 0) < 1:
                self.fail(f"accounts-tests {side} log holds no passing test count")
            if control_titles is None:
                control_titles = titles
            elif titles != control_titles:
                self.fail("accounts-tests candidate titles differ from the control")
        assert control_titles is not None
        for side, tree in (("control", str(_ctrl_dir())), ("candidate", str(cand))):
            side_map = tests_row.get(side)
            assert isinstance(side_map, dict)
            log_text = _read_text(REPO_ROOT / str(side_map.get("log")))
            assert log_text is not None
            if _labeled_line_value(log_text, "TREE_DIR=") != tree:
                self.fail(f"accounts-tests {side} log ran on another tree")

    def test_acc_build(self) -> None:
        """The Next build uses the tree compiler with a cold, clean tree."""
        record = _load_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        prebuild = _gate_entries(self, record, "P7.1-prebuild")
        for side, tree in (("control", ctrl), ("candidate", cand_dir)):
            seen = False
            for gate in prebuild:
                text = _gate_log(self, gate, "")
                logged = _labeled_line_value(text, "TREE_DIR=")
                if logged != tree:
                    continue
                seen = True
                if _labeled_int(text, "PREBUILD_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} prebuild exits non-zero")
                expected_tsc = _node_package_version(
                    str(Path(tree) / "node_modules" / "typescript" / "package.json")
                )
                if expected_tsc is None:
                    self.fail(f"the {side} TypeScript version could not be read")
                    continue
                assert expected_tsc is not None
                if _labeled_line_value(text, "PREBUILD_TSC_VERSION=") != (
                    f"Version {expected_tsc}"
                ):
                    self.fail(f"gate {gate.get('id')} prebuild uses another compiler")
            if not seen:
                self.fail(f"P7.1-prebuild holds no {side} gate")
        builds = _gate_entries(self, record, "P7.1-build")
        for side, tree in (("control", ctrl), ("candidate", cand_dir)):
            seen = False
            for gate in builds:
                text = _gate_log(self, gate, "")
                logged = _labeled_line_value(text, "TREE_DIR=")
                if logged != tree:
                    continue
                seen = True
                if _labeled_int(text, "BUILD_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} build exits non-zero")
                if (_labeled_int(text, "BUILD_TSC_SPAWNS=") or 0) < 1:
                    self.fail(f"gate {gate.get('id')} build spawns no tsc")
                try:
                    expected_argv1, tree_tsc = _expected_tsc_argv1(Path(tree), "apps/accounts")
                except ValueError as exc:
                    self.fail(f"the {side} expected spawn could not be computed: {exc}")
                    continue
                if _labeled_line_value(text, "BUILD_TSC_ARGV1=") != expected_argv1:
                    self.fail(f"gate {gate.get('id')} build spawns another tsc")
                if _labeled_line_value(text, "BUILD_TSC_PKG_VERSION=") != tree_tsc:
                    self.fail(f"gate {gate.get('id')} build names another version")
                if _labeled_int(text, "BUILD_TS_API_REQUESTS=") != 0:
                    self.fail(f"gate {gate.get('id')} build requests another compiler")
                if "Finished TypeScript" not in text:
                    self.fail(f"gate {gate.get('id')} build never finishes type checking")
                if "Skipping validation of types" in text:
                    self.fail(f"gate {gate.get('id')} build skips validation")
                if _labeled_int(text, "COLD_STATE=") != 1:
                    self.fail(f"gate {gate.get('id')} build runs on a warm tree")
                if _labeled_int(text, "TREE_CLEAN_BEFORE=") != 1:
                    self.fail(f"gate {gate.get('id')} build starts on a dirty tree")
                if _labeled_int(text, "TRACKED_DRIFT=") != 0:
                    self.fail(f"gate {gate.get('id')} build drifts tracked files")
                if _labeled_int(text, "NEXT_ENV_RESTORED=") is None:
                    self.fail(f"gate {gate.get('id')} build names no restore line")
            if not seen:
                self.fail(f"P7.1-build holds no {side} gate")
        app = _load_acc_app(self, record)
        if app.get("reaches_tutorial") is not False:
            self.fail("accounts reaches_tutorial is not false")
        if "accounts" in _tutorial_consumers(cand):
            self.fail("accounts reaches activity-tutorial")
        if "accounts" in _tutorial_consumers(Path(ctrl)):
            self.fail("control accounts reaches activity-tutorial")

    def test_acc_res(self) -> None:
        """typescript and oxc-parser resolve inside the tree at exact versions."""
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = _ctrl_dir()
        for tree, expected in ((cand, "7.0.2"), (ctrl, "5.9.3")):
            resolved = _node_resolve_path(tree / "apps" / "accounts", "typescript")
            if resolved is None:
                self.fail(f"typescript does not resolve from apps/accounts on {tree}")
                continue
            assert resolved is not None
            if not resolved.startswith(str(tree)):
                self.fail(f"typescript resolves outside the tree: {resolved}")
            if _node_package_version(resolved) != expected:
                self.fail(f"the app resolves another TypeScript than {expected}")
        resolved = _node_resolve_path(cand / "apps" / "accounts", "oxc-parser")
        if resolved is None:
            self.fail("oxc-parser does not resolve from apps/accounts")
        else:
            if not resolved.startswith(str(cand)):
                self.fail(f"oxc-parser resolves outside the tree: {resolved}")
            if _node_package_version(resolved) != "0.148.0":
                self.fail("the app resolves another oxc-parser than 0.148.0")
        for tree in (cand, ctrl):
            for manifest_path in (tree / "apps" / "accounts").rglob("package.json"):
                if "node_modules" not in manifest_path.parts:
                    continue
                rel = manifest_path.parent.relative_to(tree / "apps" / "accounts")
                if rel.parts and rel.parts[0] == "node_modules" and manifest_path.parent.name == "typescript":
                    self.fail(f"a TypeScript copy sits below the app: {rel}")


class P7StorytimeTests(unittest.TestCase):
    """Fix app regressions: Storytime."""

    def test_st_classes(self) -> None:
        """Six guards have class parser-swap; the boundary file does not."""
        record = _load_record(self)
        row = _load_st_row(self, record, "storytime-tests")
        if _storytime_held_ok(row):
            return
        app = _load_st_app(self, record)
        classes = app.get("classes")
        if not isinstance(classes, dict):
            self.fail("storytime apps entry holds no classes map")
        assert isinstance(classes, dict)
        for stem in ST_GUARD_FILES:
            if stem == ST_BOUNDARY_FILE:
                if classes.get(stem) == "parser-swap":
                    self.fail("parser-swap is refused for the boundary file")
                if classes.get(stem) != "resolver-swap":
                    self.fail(f"boundary file has another class: {classes.get(stem)}")
                continue
            if classes.get(stem) != "parser-swap":
                self.fail(f"{stem} has another class than parser-swap: {classes.get(stem)}")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        types_dir = _oxc_types_dir(self, cand / "apps" / "storytime")
        members = app.get("members")
        if not isinstance(members, dict) or not members:
            self.fail("storytime apps entry holds no member map")
        assert isinstance(members, dict)
        for stem in ST_GUARD_FILES:
            guard_text = _read_text(cand / "apps" / "storytime" / "__tests__" / stem)
            if guard_text is None:
                self.fail(f"candidate guard is missing: {stem}")
            assert guard_text is not None
            if stem == ST_BOUNDARY_FILE:
                resolver_uses = {
                    name
                    for name in ST_RESOLVER_MEMBERS
                    if re.search(r"\bts\." + re.escape(name) + r"\b", guard_text)
                }
                if not resolver_uses:
                    self.fail("boundary file uses no resolver member")
            used = _ts_module_members(guard_text)
            if stem == ST_BOUNDARY_FILE:
                checkable = {m for m in used if m not in ST_RESOLVER_MEMBERS}
            else:
                checkable = used
            missing = sorted(m for m in checkable if m not in members)
            if missing:
                self.fail(f"member map misses: {', '.join(missing)} for {stem}")
            for member in sorted(checkable):
                target = members[member]
                if not isinstance(target, str) or not target:
                    self.fail(f"member {member} maps to no parser node type")
                if not _rg_findings(self, target, types_dir):
                    self.fail(f"member {member} maps to a missing node type: {target}")
        try:
            proc = subprocess.run(
                [
                    "rg",
                    "-l",
                    "--no-messages",
                    "-g",
                    "!node_modules/**",
                    "-g",
                    "!.next/**",
                    "-e",
                    "from ['\"]typescript['\"]",
                    "-e",
                    "require\\(['\"]typescript['\"]\\)",
                    "apps/storytime",
                ],
                cwd=str(cand),
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError):
            self.fail("rg is not installed")
            raise AssertionError("unreachable")
        if proc.returncode == 2:
            self.fail(f"rg failed: {proc.stderr.strip()[:200]}")
        if proc.returncode == 0:
            self.fail(f"a file still imports typescript: {proc.stdout.strip()[:200]}")

    def test_st_members_mapped(self) -> None:
        """Six guards map every member; the four absent ones name a provider."""
        record = _load_record(self)
        row = _load_st_row(self, record, "storytime-tests")
        if _storytime_held_ok(row):
            return
        app = _load_st_app(self, record)
        resolver = app.get("resolver")
        if not isinstance(resolver, dict):
            self.fail("storytime apps entry holds no resolver map")
        assert isinstance(resolver, dict)
        providers = app.get("resolver_members")
        if not isinstance(providers, dict):
            self.fail("storytime apps entry names no resolver providers")
        assert isinstance(providers, dict)
        for member in ST_RESOLVER_MEMBERS:
            provider = providers.get(member)
            if not isinstance(provider, str) or not provider:
                self.fail(f"absent member {member} names no provider")

    def test_st_resolver_probe(self) -> None:
        """The G7.1 probe resolves every specifier on both trees."""
        record = _load_record(self)
        row = _load_st_row(self, record, "storytime-tests")
        if _storytime_held_ok(row):
            return
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        entries = _gate_entries(self, record, "P7.2-resolve")
        for side, tree in (("control", ctrl), ("candidate", str(cand))):
            seen = False
            for gate in entries:
                text = _gate_log(self, gate, "")
                if _labeled_line_value(text, "TREE_DIR=") != tree:
                    continue
                seen = True
                total = _labeled_int(text, "RESOLVE_CASES=")
                agreed = _labeled_int(text, "RESOLVE_AGREE=")
                if total is None or total < 1:
                    self.fail(f"gate {gate.get('id')} resolves no specifier")
                if agreed != total:
                    self.fail(f"gate {gate.get('id')} resolutions differ")
            if not seen:
                self.fail(f"P7.2-resolve holds no {side} gate")

    def test_st_parity(self) -> None:
        """R15 parity holds for the seven guards with mutant and real-tree proof."""
        record = _load_record(self)
        row = _load_st_row(self, record, "storytime-tests")
        if _storytime_held_ok(row):
            return
        parity = row.get("parity")
        if not isinstance(parity, dict):
            self.fail("storytime-tests row holds no parity map")
        assert isinstance(parity, dict)
        script_value = parity.get("script")
        if not isinstance(script_value, str) or not script_value.startswith(
            EVIDENCE7_REL + "/scripts/"
        ):
            self.fail("storytime-tests parity names no script under evidence/phase7/scripts/")
        assert isinstance(script_value, str)
        script_text = _read_text(REPO_ROOT / script_value)
        if script_text is None:
            self.fail(f"parity script is missing: {script_value}")
        assert script_text is not None
        for stem in ST_GUARD_FILES:
            if stem not in script_text:
                self.fail(f"parity script never runs the {stem} guard")
        for name in (
            "PARITY_CASE=",
            "PARITY_CASES=",
            "PARITY_AGREE=",
            "REAL_FILES=",
            "REAL_DIFFS=",
            "MUTANT_KILLED=",
        ):
            if name not in script_text:
                self.fail(f"parity script prints no {name} line")
        texts: list[str] = []
        for key in ("control_log", "candidate_log"):
            value = parity.get(key)
            if not isinstance(value, str) or not value:
                self.fail(f"storytime-tests parity holds no {key}")
            text = _read_text(REPO_ROOT / value)
            if text is None:
                self.fail(f"parity {key} is missing: {value}")
            assert text is not None
            texts.append(text)
        recorded_ids: set[str] | None = None
        for text in texts:
            cases, total, agreed = _parse_parity7_cases(text)
            for problem in _parity7_count_problems(cases, total, agreed):
                self.fail(f"recorded parity run miscounts: {problem}")
            for problem in _parity7_problems(cases):
                self.fail(f"recorded parity run is broken: {problem}")
            self._check_guard_namespaces(cases, "recorded")
            ids = {case_id for case_id, _, _, _ in cases}
            if recorded_ids is None:
                recorded_ids = ids
            elif recorded_ids != ids:
                self.fail("recorded parity logs name different cases")
            self.assertEqual(agreed, total)
        ctrl = _ctrl_dir()
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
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
        cases, total, agreed = _parse_parity7_cases(proc.stdout)
        for problem in _parity7_count_problems(cases, total, agreed):
            self.fail(f"fresh parity run miscounts: {problem}")
        for problem in _parity7_problems(cases):
            self.fail(f"fresh parity run is broken: {problem}")
        self._check_guard_namespaces(cases, "fresh")
        self.assertEqual(agreed, total)
        if recorded_ids is not None:
            fresh_ids = {case_id for case_id, _, _, _ in cases}
            if fresh_ids != recorded_ids:
                self.fail("fresh parity run names other cases than the record")
        if _labeled_int(proc.stdout, "REAL_FILES=") is None:
            self.fail("fresh parity run names no real file count")
        if (_labeled_int(proc.stdout, "REAL_FILES=") or 0) < 1:
            self.fail("fresh parity run scans no real file")
        if _labeled_int(proc.stdout, "REAL_DIFFS=") != 0:
            self.fail("fresh parity run differs on real files")
        if (_labeled_int(proc.stdout, "MUTANT_KILLED=") or 0) < 1:
            self.fail("fresh parity run kills no mutant")

    def _check_guard_namespaces(
        self, cases: list[tuple[str, str, str, str]], where: str
    ) -> None:
        """Check the per-guard corpus rule of R15 on parsed parity cases.

        Args:
            cases: The parsed parity cases.
            where: The run label for the message.
        """
        by_guard: dict[str, list[tuple[str, str, str, str]]] = {}
        for case in cases:
            case_id = case[0]
            stem = next(
                (
                    known
                    for known in ST_GUARD_FILES
                    if case_id == known or case_id.startswith(known + ":")
                ),
                "",
            )
            if not stem:
                self.fail(f"{where} parity case names no guard: {case_id}")
                continue
            by_guard.setdefault(stem, []).append(case)
        missing = [stem for stem in ST_GUARD_FILES if stem not in by_guard]
        if missing:
            self.fail(f"{where} parity run never exercises: {', '.join(missing)}")
        for stem, guard_cases in by_guard.items():
            if len(guard_cases) < 8:
                self.fail(f"{where} parity run holds fewer than 8 {stem} cases")
            by_class: dict[str, int] = {}
            for _, cls, _, _ in guard_cases:
                by_class[cls] = by_class.get(cls, 0) + 1
            if by_class.get("positive", 0) < 3:
                self.fail(f"{where} parity run holds fewer than 3 positive {stem} cases")
            for cls in ("comment", "string", "template", "syntax-error"):
                if by_class.get(cls, 0) < 1:
                    self.fail(f"{where} parity run holds no {cls} {stem} case")
            if stem.endswith(".tsx") and by_class.get("tsx", 0) < 1:
                self.fail(f"{where} parity run holds no tsx {stem} case")
            olds = [old for _, _, old, _ in guard_cases]
            if not any(_parity7_verdict_hit(v) for v in olds):
                self.fail(f"{where} parity run never hits on {stem}; the detector is empty")
            if not any(_parity7_verdict_clean(v) for v in olds):
                self.fail(f"{where} parity run never misses on {stem}")

    def test_st_declared(self) -> None:
        """oxc-parser and the G7.1 resolver are exact with a clean lock diff."""
        record = _load_record(self)
        row = _load_st_row(self, record, "storytime-tests")
        if _storytime_held_ok(row):
            return
        app = _load_st_app(self, record)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        manifest_text = _read_text(cand / "apps" / "storytime" / "package.json")
        if manifest_text is None:
            self.fail("candidate manifest is missing: apps/storytime/package.json")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except ValueError:
            self.fail("candidate manifest does not parse: apps/storytime/package.json")
            raise AssertionError("unreachable")
        assert isinstance(manifest, dict)
        dev = manifest.get("devDependencies")
        if not isinstance(dev, dict):
            self.fail("candidate manifest holds no devDependencies map: apps/storytime")
        assert isinstance(dev, dict)
        if dev.get("oxc-parser") != "0.148.0":
            self.fail("apps/storytime declares another oxc-parser than 0.148.0")
        resolver = app.get("resolver")
        if not isinstance(resolver, dict):
            self.fail("storytime apps entry holds no resolver map")
        assert isinstance(resolver, dict)
        package = resolver.get("package")
        version = resolver.get("version")
        if not isinstance(package, str) or not package:
            self.fail("storytime resolver names no package")
        if not isinstance(version, str) or not version:
            self.fail("storytime resolver names no version")
        assert isinstance(package, str) and isinstance(version, str)
        if dev.get(package) != version:
            self.fail(f"apps/storytime declares another {package} than {version}")
        try:
            fix = _task_commit(cand, record, "P7.2")
            parent = _parent_commit(cand, fix)
        except ValueError as exc:
            self.fail(f"the app record names no P7.2 task commit: {exc}")
            return
        code, parent_lock = _tree_git(cand, ["show", f"{parent}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P7.2 lockfile could not be read")
        if _lock_package_keys(child_lock) != _lock_package_keys(parent_lock):
            self.fail("the P7.2 lock diff adds or removes a package key")
        parent_versions = _lock_importer_versions(parent_lock, "apps/storytime")
        child_versions = _lock_importer_versions(child_lock, "apps/storytime")
        want = dict(parent_versions)
        want["oxc-parser"] = "0.148.0"
        want[package] = version
        if child_versions != want:
            self.fail("the P7.2 lock diff touches another entry than the declared ones")

    def test_st_rows(self) -> None:
        """Tests stay inside BE-P7-1 with proof; types are clean after the build."""
        record = _load_record(self)
        row = _load_st_row(self, record, "storytime-tests")
        if _storytime_held_ok(row):
            return
        types_row = _load_st_row(self, record, "storytime-types")
        if types_row.get("status") != "fixed":
            self.fail("storytime-types is not fixed")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        for side, tree in (("control", ctrl), ("candidate", str(cand))):
            side_map = types_row.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"storytime-types holds no {side} map")
            assert isinstance(side_map, dict)
            if side_map.get("exit") != 0:
                self.fail(f"storytime-types {side} exit is not 0")
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"storytime-types {side} holds no log path")
            text = _read_text(REPO_ROOT / log_value)
            if text is None:
                self.fail(f"storytime-types {side} log is missing: {log_value}")
            assert text is not None
            if _labeled_int(text, "DIAGNOSTICS=") != 0:
                self.fail(f"storytime-types {side} diagnostics are not 0")
            want_tsc = "Version 7.0.2" if side == "candidate" else "Version 5.9.3"
            if _labeled_line_value(text, "TSC_VERSION=") != want_tsc:
                self.fail(f"storytime-types {side} runs another compiler")
        if row.get("exceptions") != ["BE-P7-1"]:
            self.fail("storytime-tests names another exception than BE-P7-1")
        failing_control: set[str] | None = None
        failing_candidate: set[str] | None = None
        be_files = {"phase5-adversarial.test.ts", "phase5-media-list.test.ts"}
        for side in ("control", "candidate"):
            side_map = row.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"storytime-tests holds no {side} map")
            assert isinstance(side_map, dict)
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"storytime-tests {side} holds no log path")
            log_text = _read_text(REPO_ROOT / log_value)
            if log_text is None:
                self.fail(f"storytime-tests {side} log is missing: {log_value}")
            assert log_text is not None
            json_value = side_map.get("json")
            if not isinstance(json_value, str) or not json_value:
                self.fail(f"storytime-tests {side} holds no JSON report path")
            json_text = _read_text(REPO_ROOT / json_value)
            if json_text is None:
                self.fail(f"storytime-tests {side} JSON report is missing: {json_value}")
            assert json_text is not None
            try:
                titles, failing = _vitest_json_sets(json_text)
            except ValueError as exc:
                self.fail(f"storytime-tests {side} JSON report is broken: {exc}")
                raise AssertionError("unreachable")
            recorded = side_map.get("failing", [])
            if not isinstance(recorded, list):
                self.fail(f"storytime-tests {side} failing names are not a list")
            assert isinstance(recorded, list)
            parsed: set[str] = set()
            for name in recorded:
                if not isinstance(name, str) or "::" not in name:
                    self.fail(f"storytime-tests {side} failing name is not a file pair: {name}")
                    continue
                parsed.add(" ".join(str(name).split()))
            if failing != parsed:
                self.fail(f"storytime-tests {side} failing set differs from its JSON")
            files = {name.split(" :: ")[0].rsplit("/", 1)[-1] for name in failing}
            if not failing:
                self.fail(f"storytime-tests {side} failing set is empty")
            if not files <= be_files:
                self.fail(f"storytime-tests {side} failures leave the BE-P7-1 files")
            if "media-list-w01.md" not in log_text:
                self.fail(f"storytime-tests {side} log names no BE-P7-1 identifier")
            if side == "control":
                failing_control = failing
            else:
                failing_candidate = failing
                if side_map.get("exit") not in (0, 1):
                    self.fail("storytime-tests candidate exit is neither 0 nor 1")
                by_file: dict[str, int] = {}
                for key in titles:
                    short = key.split(" :: ")[0]
                    by_file[short] = by_file.get(short, 0) + 1
                for stem in ST_GUARD_FILES:
                    if stem not in by_file:
                        self.fail(f"candidate passed set misses the migrated file {stem}")
        assert failing_control is not None and failing_candidate is not None
        if failing_candidate != failing_control:
            self.fail("storytime-tests candidate set differs from the control set")
        for side, tree in (("control", ctrl), ("candidate", str(cand))):
            side_map = row.get(side)
            assert isinstance(side_map, dict)
            log_text = _read_text(REPO_ROOT / str(side_map.get("log")))
            assert log_text is not None
            if _labeled_line_value(log_text, "TREE_DIR=") != tree:
                self.fail(f"storytime-tests {side} log ran on another tree")

    def test_st_build(self) -> None:
        """The Next build uses the tree compiler with a cold, clean tree."""
        record = _load_record(self)
        row = _load_st_row(self, record, "storytime-tests")
        if _storytime_held_ok(row):
            return
        app = _load_st_app(self, record)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        prebuild = _gate_entries(self, record, "P7.2-prebuild")
        for side, tree in (("control", ctrl), ("candidate", cand_dir)):
            seen = False
            for gate in prebuild:
                text = _gate_log(self, gate, "")
                if _labeled_line_value(text, "TREE_DIR=") != tree:
                    continue
                seen = True
                if _labeled_int(text, "PREBUILD_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} prebuild exits non-zero")
            if not seen:
                self.fail(f"P7.2-prebuild holds no {side} gate")
        builds = _gate_entries(self, record, "P7.2-build")
        names: list[str] | None = None
        for side, tree in (("control", ctrl), ("candidate", cand_dir)):
            seen = False
            for gate in builds:
                text = _gate_log(self, gate, "")
                if _labeled_line_value(text, "TREE_DIR=") != tree:
                    continue
                seen = True
                if _labeled_int(text, "BUILD_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} build exits non-zero")
                if (_labeled_int(text, "BUILD_TSC_SPAWNS=") or 0) < 1:
                    self.fail(f"gate {gate.get('id')} build spawns no tsc")
                try:
                    expected_argv1, tree_tsc = _expected_tsc_argv1(Path(tree), "apps/storytime")
                except ValueError as exc:
                    self.fail(f"the {side} expected spawn could not be computed: {exc}")
                    continue
                if _labeled_line_value(text, "BUILD_TSC_ARGV1=") != expected_argv1:
                    self.fail(f"gate {gate.get('id')} build spawns another tsc")
                if _labeled_line_value(text, "BUILD_TSC_PKG_VERSION=") != tree_tsc:
                    self.fail(f"gate {gate.get('id')} build names another version")
                if _labeled_int(text, "BUILD_TS_API_REQUESTS=") != 0:
                    self.fail(f"gate {gate.get('id')} build requests another compiler")
                if "Finished TypeScript" not in text:
                    self.fail(f"gate {gate.get('id')} build never finishes type checking")
                if "Skipping validation of types" in text:
                    self.fail(f"gate {gate.get('id')} build skips validation")
                if _labeled_int(text, "COLD_STATE=") != 1:
                    self.fail(f"gate {gate.get('id')} build runs on a warm tree")
                if _labeled_int(text, "TREE_CLEAN_BEFORE=") != 1:
                    self.fail(f"gate {gate.get('id')} build starts on a dirty tree")
                if _labeled_int(text, "TRACKED_DRIFT=") != 0:
                    self.fail(f"gate {gate.get('id')} build drifts tracked files")
                if _labeled_int(text, "NEXT_ENV_RESTORED=") is None:
                    self.fail(f"gate {gate.get('id')} build names no restore line")
                current_names = _labeled_line_value(text, "BUILD_ENV_NAMES=")
                if current_names is None:
                    self.fail(f"gate {gate.get('id')} build names no env names")
                elif names is None:
                    names = current_names
                elif names != current_names:
                    self.fail("build env names differ between the trees")
            if not seen:
                self.fail(f"P7.2-build holds no {side} gate")
        if app.get("reaches_tutorial") is not False:
            self.fail("storytime reaches_tutorial is not false")
        if "apps/storytime" in _tutorial_consumers(cand):
            self.fail("storytime reaches activity-tutorial")
        if "apps/storytime" in _tutorial_consumers(Path(ctrl)):
            self.fail("control storytime reaches activity-tutorial")

    def test_st_generated_order(self) -> None:
        """The type gate runs after the build; a fresh tree without it fails."""
        record = _load_record(self)
        row = _load_st_row(self, record, "storytime-tests")
        if _storytime_held_ok(row):
            return
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        found = False
        for gate in _gate_entries(
            self, record, "P7.2-types", exact=("P7.2-ctl-types", "P7.2-types-candidate")
        ):
            text = _gate_log(self, gate, "")
            tree = _labeled_line_value(text, "TREE_DIR=")
            if tree not in (str(_ctrl_dir()), str(cand)):
                self.fail(f"gate {gate.get('id')} runs outside the two trees")
                continue
            found = True
            if _labeled_int(text, "GENERATED_TYPES_PRESENT=") != 1:
                self.fail(f"gate {gate.get('id')} types run before the build")
        if not found:
            self.fail("P7.2-types holds no gate")
        seeded = False
        for gate in _gate_entries(
            self, record, "P7.2-types-seeded", exact=("P7.2-types-seeded-candidate",)
        ):
            text = _gate_log(self, gate, str(cand), (1, 2))
            seeded = True
            if "TS2307" not in text:
                self.fail(f"gate {gate.get('id')} seeded run shows no TS2307")
        if not seeded:
            self.fail("P7.2-types-seeded holds no candidate gate")

    def test_st_res(self) -> None:
        """typescript and oxc-parser resolve inside the tree at exact versions."""
        record = _load_record(self)
        row = _load_st_row(self, record, "storytime-tests")
        if _storytime_held_ok(row):
            return
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = _ctrl_dir()
        for tree, expected in ((cand, "7.0.2"), (ctrl, "5.9.3")):
            resolved = _node_resolve_path(tree / "apps" / "storytime", "typescript")
            if resolved is None:
                self.fail(f"typescript does not resolve from apps/storytime on {tree}")
                continue
            assert resolved is not None
            if not resolved.startswith(str(tree)):
                self.fail(f"typescript resolves outside the tree: {resolved}")
            if _node_package_version(resolved) != expected:
                self.fail(f"the app resolves another TypeScript than {expected}")
        resolved = _node_resolve_path(cand / "apps" / "storytime", "oxc-parser")
        if resolved is None:
            self.fail("oxc-parser does not resolve from apps/storytime")
        else:
            if not resolved.startswith(str(cand)):
                self.fail(f"oxc-parser resolves outside the tree: {resolved}")
            if _node_package_version(resolved) != "0.148.0":
                self.fail("the app resolves another oxc-parser than 0.148.0")
        for tree in (cand, ctrl):
            for manifest_path in (tree / "apps" / "storytime").rglob("package.json"):
                if "node_modules" not in manifest_path.parts:
                    continue
                rel = manifest_path.parent.relative_to(tree / "apps" / "storytime")
                if rel.parts and rel.parts[0] == "node_modules" and manifest_path.parent.name == "typescript":
                    self.fail(f"a TypeScript copy sits below the app: {rel}")
        entries = _gate_entries(
            self, record, "P7.2-res", exact=("P7.2-res-control", "P7.2-res-candidate")
        )
        for side, tree in (("control", str(ctrl)), ("candidate", str(cand))):
            seen = False
            for gate in entries:
                text = _gate_log(self, gate, "")
                if _labeled_line_value(text, "TREE_DIR=") != tree:
                    continue
                seen = True
                want_ts = "5.9.3" if side == "control" else "7.0.2"
                if _labeled_line_value(text, "RESOLVED_typescript_storytime=") != want_ts:
                    self.fail(f"gate {gate.get('id')} resolves another TypeScript")
                if _labeled_line_value(text, "RESOLVED_oxc-parser_storytime=") != "0.148.0":
                    self.fail(f"gate {gate.get('id')} resolves another oxc-parser")
            if not seen:
                self.fail(f"P7.2-res holds no {side} gate")


PR_APP = "apps/primary-advantage"
PR_BE = (
    ("chapter-page.test.tsx", "shows the chapter number, the title, the passage, and the player", "images/story/cl123.png"),
    ("component-deduplication-behavior.test.tsx", None, "release-candidate.json"),
    ("loading-state-flow.behavior.test.tsx", None, "release-candidate.json"),
    ("app-nav.test.tsx", "keeps the current admin and SYSTEM menu items", "systemdashboard"),
    ("api-no-direct-db.test.ts", "fails a NEW direct @reading-advantage/db import in a route.ts", "app/api/v1/help/events/route.ts"),
    ("preview-guard-coverage.test.ts", "guards every non-GET handler under the student API folders", "articles/[articleId]/route.ts"),
)

CLOUD_DIR_REL = "measure/runs/typescript7_native_migration_20260710/p75"
CLOUD_CONFIG_NAME = "cloudbuild-p75.yaml"
CLOUD_IGNORE_NAME = ".gcloudignore-p75"
CLOUD_OLD_IGNORE_REL = f"{CLOUD_DIR_REL}/.gcloudignore"
CLOUD_PROBE_NAME = "build-probe.js"
CLOUD_SUMMARY_NAME = "build-summary.js"
CLOUD_ROLE_SCRIPTS_REL = (
    "measure/archive/typescript7_native_migration_20260710/evidence/phase7/scripts"
)
CLOUD_LOG_NAME = "P7.5-build-candidate-cloudbuild.log"
CLOUD_LOG_REL = EVIDENCE7_REL + "/raw-logs/" + CLOUD_LOG_NAME
CLOUD_PATCH_ALL_NAME = "P7-all.patch"
CLOUD_PATCH_TOOLING_NAME = "P7-5-cloudbuild-tooling.patch"
CLOUD_FILE_NAMES = (
    CLOUD_CONFIG_NAME,
    CLOUD_PROBE_NAME,
    CLOUD_SUMMARY_NAME,
)
CLOUD_FILE_PATHS = tuple(f"{CLOUD_DIR_REL}/{name}" for name in CLOUD_FILE_NAMES) + (
    CLOUD_IGNORE_NAME,
)
CLOUD_G74_PATH = "apps/primary-advantage/next.config.ts"
CLOUD_G74_TOOLING_PATH = f"{CLOUD_DIR_REL}/{CLOUD_CONFIG_NAME}"
CLOUD_TOOLING_EXCLUDES = (
    f":(exclude){CLOUD_DIR_REL}",
    f":(exclude){CLOUD_IGNORE_NAME}",
)
CLOUD_TOOLING_ONLY = (CLOUD_DIR_REL, CLOUD_IGNORE_NAME)
CLOUD_FAILED_STATUS = "FAILURE"
CLOUD_BUILD_ID_RE = re.compile(
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
)
CLOUD_SUBSTITUTION_REF = re.compile(r"(?<!\$)\$\{?([A-Za-z_][A-Za-z0-9_]*)")
CLOUD_BUILTIN_SUBSTITUTIONS = ("BUILD_ID",)
CLOUD_IMAGE = "node:22-alpine"
CLOUD_TIMEOUT = "2400s"
CLOUD_MACHINE_TYPE = "E2_HIGHCPU_8"
CLOUD_LOGGING = "CLOUD_LOGGING_ONLY"
CLOUD_PNPM_VERSION = "11.8.0"
CLOUD_TSC_VERSION = "7.0.2"
CLOUD_OXC_VERSION = "0.148.0"
CLOUD_SOURCE_DEFAULT = "unset"
CLOUD_BUCKET_DEFAULT = "placeholder-bucket"
CLOUD_BUCKET_NAME = "NEXT_PUBLIC_STORAGE_BUCKET_NAME"
CLOUD_WORKSPACE = "/workspace"
CLOUD_STANDALONE_REL = "apps/primary-advantage/.next/standalone"
CLOUD_FORBIDDEN_KEYS = (
    "images",
    "artifacts",
    "availableSecrets",
    "secretEnv",
    "serviceAccount",
    "logsBucket",
)
CLOUD_FORBIDDEN_WORDS = (
    "docker push",
    "gcloud run",
    "gcloud artifacts",
    "vinext deploy",
    "wrangler",
    "kubectl apply",
)
CLOUD_SECRET_WORDS = ("password", "private key", "-----begin")
CLOUD_IGNORE_EXACT = (
    ".git",
    "**/node_modules",
    "**/.next",
    "**/dist",
    "**/tsconfig.tsbuildinfo",
    "measure/runs/**/*.log",
)
CLOUD_IGNORE_DROPS = (
    "measure",
    "measure/",
    "measure/**",
    "measure/runs",
    "measure/runs/",
    "measure/runs/**",
)
CLOUD_INCLUDE_GITIGNORE = "#!include:.gitignore"
CLOUD_SUBSTITUTIONS = {
    "_SOURCE_COMMIT": CLOUD_SOURCE_DEFAULT,
    "_NEXT_PUBLIC_STORAGE_BUCKET_NAME": CLOUD_BUCKET_DEFAULT,
}
CLOUD_CONFIG_LABELS = (
    "CB_BUILD_ID",
    "CB_SOURCE_COMMIT",
    "CB_IMAGE",
    "CB_NODE_VERSION",
    "CB_PNPM_VERSION",
    "CB_NPROC",
    "CB_MEMTOTAL_KB",
    "CB_DONE",
    "FROZEN_EXIT",
    "TSC_VERSION",
    "RESOLVED_typescript_primary-advantage",
    "RESOLVED_oxc-parser_primary-advantage",
    "PREBUILD_EXIT",
    "PREBUILD_TSC_VERSION",
    "PREBUILD_SCRIPT_RAN",
    "SYNC_ASSETS_EXIT",
    "COLD_STATE",
    "BUILD_ENV_NAMES",
    "BUILD_ENV_VALUE_NEXT_PUBLIC_STORAGE_BUCKET_NAME",
    "BUILD_SCRIPT",
    "BUILD_NODE_OPTIONS",
    "BUILD_EXIT",
    "BUILD_SECONDS",
    "BUILD_TSC_SPAWNS",
    "BUILD_TSC_ARGV1",
    "BUILD_TSC_PKG_VERSION",
    "BUILD_TS_API_REQUESTS",
    "BUILD_BUILDINFO_VERSION",
    "TSCONFIG_UNCHANGED",
    "NEXT_ENV_PRESENT",
    "STANDALONE_SERVER_JS",
    "STANDALONE_SERVER_REFS_OXC",
    "STANDALONE_OXC_PKG",
    "STANDALONE_OXC_BINDING",
    "STANDALONE_OXC_LOAD_OK",
    "STANDALONE_OXC_BINDING_NAME",
    "STANDALONE_OXC_PATH",
    "STANDALONE_SCRATCH_OXC_LOAD_OK",
    "STANDALONE_LISTING_BEGIN",
    "STANDALONE_LISTING_ENTRIES",
    "STANDALONE_LISTING_END",
)
CLOUD_STEP_MARKERS = (
    ("CB_BUILD_ID=",),
    ("pnpm install --frozen-lockfile", "FROZEN_EXIT="),
    ("primary-advantage^...", "sync:3d-assets"),
    ("COLD_STATE=", "TSCONFIG_UNCHANGED="),
    ("build-summary.js",),
    ("STANDALONE_SERVER_JS=", "STANDALONE_SCRATCH_OXC_LOAD_OK="),
    ("STANDALONE_LISTING_BEGIN", "CB_DONE=1"),
)
CLOUD_ROUTE_PREFIXES = ("├", "└", "┌")
CLOUD_UPLOAD_LIST_NAME = "P7.5-cloud-upload-list.log"
CLOUD_UPLOAD_LIST_REL = EVIDENCE7_REL + "/raw-logs/" + CLOUD_UPLOAD_LIST_NAME
CLOUD_UPLOAD_MAX_BYTES = 600000000
CLOUD_UPLOAD_DENY_NAMES = ("node_modules", ".next", "dist")
CLOUD_INCLUDE_PREFIX = "#!include:"
CLOUD_SECRET_REFERENCE_WORDS = (
    "secret",
    "credential",
    "password",
    "token",
    "gsutil",
    "gcloud",
    "activate-service-account",
    "service-account.json",
    "google_application_credentials",
    "private key",
    "aws_access_key",
)


def _cloud_log_lines(text: str) -> list[str]:
    """Strip the Cloud Build step prefixes from a saved build log.

    Only the prefix `Step #<n>: ` or `Step #<n> - "<id>": ` is removed, from
    the start of a line. Every other line passes through unchanged (A3).

    Args:
        text: The raw saved log text.

    Returns:
        The code lines of the log.
    """
    out: list[str] = []
    for line in text.splitlines():
        out.append(re.sub(r"^Step #\d+(?:: | - \"[^\"]*\": )", "", line))
    return out


def _cloud_labeled_value(text: str, label: str) -> str | None:
    """Read a labeled value from a Cloud Build log.

    Args:
        text: The raw saved log text.
        label: The label with its `=` sign.

    Returns:
        The value, or None when the label line is absent.
    """
    for line in _cloud_log_lines(text):
        stripped = line.strip()
        if stripped.startswith(label):
            return stripped[len(label):].strip()
    return None


def _cloud_labeled_int(text: str, label: str) -> int | None:
    """Read a labeled integer from a Cloud Build log.

    Args:
        text: The raw saved log text.
        label: The label with its `=` sign.

    Returns:
        The integer, or None when the label or the integer is absent.
    """
    value = _cloud_labeled_value(text, label)
    if value is None or not re.fullmatch(r"[0-9]+", value):
        return None
    return int(value)


def _yaml_comment_lines(text: str) -> list[str]:
    """Drop full-line and trailing `#` comments outside quotes.

    Args:
        text: The YAML-ish text.

    Returns:
        The code lines with comments removed.
    """
    kept: list[str] = []
    for line in text.splitlines():
        out: list[str] = []
        quote: str | None = None
        i = 0
        while i < len(line):
            ch = line[i]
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
            i += 1
        kept.append("".join(out))
    return kept


def _cloud_chain(test: unittest.TestCase, record: dict[str, Any]) -> list[tuple[str, list[str]]]:
    """Read the ordered evidence commits of P7.5 from the app record.

    Args:
        test: The calling test case.
        record: The app record.

    Returns:
        The (commit, recorded paths) pairs, in the order of the record.
    """
    candidate = record.get("candidate")
    if not isinstance(candidate, dict):
        test.fail("app record holds no candidate map")
        raise AssertionError("unreachable")
    evidence = candidate.get("evidence_commits", [])
    if not isinstance(evidence, list):
        test.fail("app record holds no evidence_commits list")
        raise AssertionError("unreachable")
    assert isinstance(evidence, list)
    chain: list[tuple[str, list[str]]] = []
    for entry in evidence:
        if not isinstance(entry, dict) or str(entry.get("task", "")) != "P7.5":
            continue
        commit = entry.get("commit")
        if not isinstance(commit, str) or not re.fullmatch(r"[0-9a-f]{40}", commit):
            test.fail("app record holds no P7.5 evidence commit id")
            raise AssertionError("unreachable")
        paths = entry.get("paths")
        if not isinstance(paths, list) or not all(isinstance(path, str) for path in paths):
            test.fail(f"app record holds no path list for the evidence commit {commit}")
            raise AssertionError("unreachable")
        chain.append((commit, list(paths)))
    if not chain:
        test.fail("app record holds no P7.5 evidence commit")
        raise AssertionError("unreachable")
    return chain


def _load_cloud_record(test: unittest.TestCase) -> tuple[dict[str, Any], str, str]:
    """Load the P7.5 cloud evidence: record, C1, and the last evidence commit.

    The evidence commits are an ordered list. The last one is the source
    commit of the Cloud Build.

    Args:
        test: The calling test case.

    Returns:
        The app record, the C1 commit, and the last evidence commit.
    """
    record = _load_record(test)
    cand = _require_dir(test, "P7_CAND_DIR", "the Phase 7 candidate")
    try:
        fix = _task_commit(cand, record, "P7.5")
    except ValueError as exc:
        test.fail(f"app record names no P7.5 C1 task commit: {exc}")
        raise AssertionError("unreachable")
    chain = _cloud_chain(test, record)
    return record, fix, chain[-1][0]


def _cloud_g74(
    test: unittest.TestCase,
    record: dict[str, Any],
    cand: Path,
    chain: list[tuple[str, list[str]]],
) -> str:
    """Check the chain rule of the G7.4 commit and return it.

    The record names exactly two P7.5 task commits: C1 and the G7.4 commit.
    The G7.4 commit is the child of the last evidence commit and it is the
    candidate HEAD. It may change exactly two files, both as modifications
    (no add, no delete): `next.config.ts` of Primary Advantage, which it must
    change, and the tooling file `p75/cloudbuild-p75.yaml`. No other path, no
    other product file, and no other tooling file is allowed. The Cloud Build
    source commit is this commit.

    Args:
        test: The calling test case.
        record: The app record.
        cand: The Phase 7 candidate tree.
        chain: The evidence commits of the record.

    Returns:
        The G7.4 commit id.
    """
    try:
        commits = _task_commits(cand, record, "P7.5")
    except ValueError as exc:
        test.fail(f"app record names no P7.5 task commit: {exc}")
        raise AssertionError("unreachable")
    if len(commits) != 2:
        test.fail(
            f"app record names {len(commits)} P7.5 task commits, "
            "and the rule is C1 and the G7.4 commit"
        )
    g74 = commits[1]
    last = chain[-1][0]
    try:
        parent = _parent_commit(cand, g74)
    except ValueError as exc:
        test.fail(str(exc))
        raise AssertionError("unreachable")
    if parent != last:
        test.fail("the G7.4 commit is not the child of the last evidence commit")
    code, head = _tree_git(cand, ["rev-parse", "HEAD"])
    if code != 0:
        test.fail("the candidate HEAD could not be read")
    if head.strip() != g74:
        test.fail("the candidate HEAD is not the G7.4 commit")
    code, status = _tree_git(
        cand, ["diff-tree", "--no-commit-id", "--name-status", "-r", g74]
    )
    if code != 0:
        test.fail("the G7.4 commit paths could not be read")
    rows = [line.split("\t") for line in status.splitlines() if line.strip()]
    allowed = (CLOUD_G74_PATH, CLOUD_G74_TOOLING_PATH)
    if (
        CLOUD_G74_PATH not in [row[-1] for row in rows]
        or any(len(row) != 2 or row[0] != "M" or row[1] not in allowed for row in rows)
    ):
        test.fail(f"the G7.4 commit changes another path list: {rows}")
    return g74


def _cloud_source(test: unittest.TestCase, cand: Path) -> str:
    """Return the Cloud Build source commit: the candidate HEAD.

    The scope guard proves that the HEAD is the G7.4 commit. A guard that
    reads the config or an ignore file reads it at this commit, because the
    G7.4 commit may edit `p75/cloudbuild-p75.yaml` and the build runs from the
    HEAD.

    Args:
        test: The calling test case.
        cand: The Phase 7 candidate tree.

    Returns:
        The HEAD commit id.
    """
    code, head = _tree_git(cand, ["rev-parse", "HEAD"])
    if code != 0:
        test.fail("the candidate HEAD could not be read")
    return head.strip()


def _cloud_c2_text(test: unittest.TestCase, cand: Path, commit: str, name: str) -> str:
    """Read one p75 folder file at the Cloud Build source commit.

    Args:
        test: The calling test case.
        cand: The Phase 7 candidate tree.
        commit: The Cloud Build source commit id.
        name: The file name under the p75 folder.

    Returns:
        The file text.
    """
    code, text = _tree_git(cand, ["show", f"{commit}:{CLOUD_DIR_REL}/{name}"])
    if code != 0 or not text:
        test.fail(f"the p75 file is missing at the Cloud Build source commit: {name}")
        raise AssertionError("unreachable")
    assert text
    return text


def _cloud_c2_bytes(test: unittest.TestCase, cand: Path, commit: str, name: str) -> bytes:
    """Read one p75 folder file at the Cloud Build source commit as bytes.

    Args:
        test: The calling test case.
        cand: The Phase 7 candidate tree.
        commit: The Cloud Build source commit id.
        name: The file name under the p75 folder.

    Returns:
        The file bytes.
    """
    code, raw = _tree_git_bytes(cand, ["show", f"{commit}:{CLOUD_DIR_REL}/{name}"])
    if code != 0 or not raw:
        test.fail(f"the p75 file is missing at the Cloud Build source commit: {name}")
        raise AssertionError("unreachable")
    assert raw
    return raw


def _cloud_ignore_text(test: unittest.TestCase, cand: Path, commit: str) -> str:
    """Read the root ignore file at the Cloud Build source commit.

    Args:
        test: The calling test case.
        cand: The Phase 7 candidate tree.
        commit: The Cloud Build source commit id.

    Returns:
        The text of the root `.gcloudignore-p75`.
    """
    code, text = _tree_git(cand, ["show", f"{commit}:{CLOUD_IGNORE_NAME}"])
    if code != 0 or not text:
        test.fail(f"the root ignore file is missing at the Cloud Build source commit: {CLOUD_IGNORE_NAME}")
        raise AssertionError("unreachable")
    assert text
    return text


def _cloud_substitution_refs(text: str) -> list[str]:
    """List the names that Cloud Build reads as substitutions in a config.

    Cloud Build reads every `$NAME` and `${NAME}` of the whole config text,
    comments of a block scalar included. A shell variable must be written as
    `$$NAME`, and an escaped `$$` is not a reference.

    Args:
        text: The config text.

    Returns:
        The referenced names, in file order.
    """
    return [match.group(1) for match in CLOUD_SUBSTITUTION_REF.finditer(text)]


def _yaml_code_lines(text: str) -> list[str]:
    """Return the YAML code lines without comments and block scalar bodies.

    Args:
        text: The YAML text.

    Returns:
        The code lines, in file order.
    """
    kept: list[str] = []
    block_indent: int | None = None
    for raw in _yaml_comment_lines(text):
        if not raw.strip():
            continue
        indent = len(raw) - len(raw.lstrip(" "))
        if block_indent is not None:
            if indent > block_indent:
                continue
            block_indent = None
        line = raw.rstrip()
        if not line.strip():
            continue
        kept.append(line)
        if re.search(r"(?:^|[:\-]\s)[|>][-+]?\d*\s*$", line):
            block_indent = indent
    return kept


def _yaml_keys(text: str) -> list[str]:
    """Return the YAML key names of a config, in file order.

    Args:
        text: The YAML text.

    Returns:
        The key names.
    """
    keys: list[str] = []
    for line in _yaml_code_lines(text):
        match = re.match(r"^\s*(?:-\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*:", line)
        if match:
            keys.append(match.group(1))
    return keys


def _yaml_step_images(text: str) -> list[str]:
    """Return the image of every build step of a config, in order.

    Args:
        text: The YAML text.

    Returns:
        The image names.
    """
    images: list[str] = []
    for line in _yaml_code_lines(text):
        match = re.match(r"^\s*-\s+name:\s*(.+?)\s*$", line)
        if match:
            images.append(match.group(1).strip().strip("\"'"))
    return images


def _yaml_substitutions(text: str) -> dict[str, str]:
    """Return the substitution names and defaults of a config.

    Args:
        text: The YAML text.

    Returns:
        The substitution map.
    """
    subs: dict[str, str] = {}
    for line in _yaml_code_lines(text):
        match = re.match(r"^\s*(_[A-Za-z0-9_]+)\s*:\s*(.*?)\s*$", line)
        if match:
            subs[match.group(1)] = match.group(2).strip().strip("\"'")
    return subs


def _yaml_option(text: str, key: str) -> str | None:
    """Read one YAML option value of a config.

    Args:
        text: The YAML text.
        key: The option key.

    Returns:
        The value, or None when the key is absent.
    """
    for line in _yaml_code_lines(text):
        match = re.match(rf"^\s*{re.escape(key)}\s*:\s*(.*?)\s*$", line)
        if match:
            return match.group(1).strip().strip("\"'")
    return None


def _quoted_strings(line: str) -> list[str]:
    """Return the string literals of one source line.

    Args:
        line: The source line.

    Returns:
        The literal values, in order.
    """
    return [
        match.group(1) if match.group(1) is not None else match.group(2)
        for match in re.finditer(r"\"([^\"]*)\"|'([^']*)'", line)
    ]


def _g74_edit_ok(added: list[str], removed: list[str]) -> bool:
    """Check the G7.4 config edit form of 7c.12.

    The form is one removed line and one added line that differ by one string
    inside the existing `serverExternalPackages` array, or one added
    `outputFileTracingIncludes` key.

    Args:
        added: The added lines of the config diff.
        removed: The removed lines of the config diff.

    Returns:
        True when the edit has one of the two allowed forms.
    """
    added = [line for line in added if line.strip()]
    removed = [line for line in removed if line.strip()]
    if len(removed) == 1 and len(added) == 1:
        old = removed[0]
        new = added[0]
        if "serverExternalPackages" not in old or "serverExternalPackages" not in new:
            return False
        extra = _quoted_strings(new)
        for value in _quoted_strings(old):
            if value not in extra:
                return False
            extra.remove(value)
        return len(extra) == 1
    if not removed and len(added) == 1:
        return "outputFileTracingIncludes" in added[0]
    return False


def _cloud_route_lines(text: str) -> list[str]:
    """Return the route table lines of a build log.

    Args:
        text: The log text.

    Returns:
        The route lines, one per line, with the spaces normalized.
    """
    routes: list[str] = []
    for line in _cloud_log_lines(text):
        stripped = line.strip()
        if not stripped or stripped[0] not in CLOUD_ROUTE_PREFIXES:
            continue
        routes.append(" ".join(stripped.split()))
    return routes


def _cloud_warning_files(text: str) -> set[str]:
    """Return the Turbopack warning files of a build log.

    Args:
        text: The log text.

    Returns:
        The warning file paths.
    """
    files: set[str] = set()
    for line in _cloud_log_lines(text):
        match = re.match(r"^\s*(\./[^\s:]+):\d+:\d+\s*$", line)
        if match:
            files.add(match.group(1))
    return files


def _cloud_static_total(text: str) -> str | None:
    """Read the static page total of a build log.

    Args:
        text: The log text.

    Returns:
        The `(n/n)` total, or None when the line is absent.
    """
    total: str | None = None
    for line in _cloud_log_lines(text):
        if "Generating static pages using" not in line:
            continue
        for match in re.finditer(r"\((\d+)/(\d+)\)", line):
            if match.group(1) == match.group(2):
                total = match.group(1)
    return total


def _cloud_listing(text: str) -> list[str]:
    """Return the standalone listing lines of a Cloud Build log.

    Args:
        text: The log text.

    Returns:
        The listing lines between the begin and end markers.
    """
    entries: list[str] = []
    inside = False
    for line in _cloud_log_lines(text):
        stripped = line.strip()
        if stripped == "STANDALONE_LISTING_BEGIN":
            inside = True
            continue
        if stripped == "STANDALONE_LISTING_END":
            inside = False
            continue
        if inside and stripped:
            entries.append(stripped)
    return entries


def _cloud_gate_entries(
    test: unittest.TestCase, record: dict[str, Any]
) -> list[dict[str, Any]]:
    """Collect the two Cloud Build gate entries of P7.5.

    Args:
        test: The calling test case.
        record: The app record.

    Returns:
        The two gate maps.
    """
    return _gate_entries(
        test,
        record,
        "P7.5",
        exact=("P7.5-build-candidate", "P7.5-standalone-candidate"),
    )


def _cloud_log_text(test: unittest.TestCase, record: dict[str, Any]) -> str:
    """Load the saved Cloud Build log of the P7.5 candidate build.

    Args:
        test: The calling test case.
        record: The app record.

    Returns:
        The log text.
    """
    for gate in _cloud_gate_entries(test, record):
        if gate.get("kind") != "cloud-build":
            test.fail(f"gate {gate.get('id')} is not a cloud-build entry")
        if gate.get("status") != "SUCCESS":
            test.fail(f"gate {gate.get('id')} names another status than SUCCESS")
        log_value = gate.get("log")
        if log_value != CLOUD_LOG_REL:
            test.fail(f"gate {gate.get('id')} names another log than {CLOUD_LOG_REL}")
        path = REPO_ROOT / str(log_value)
        text = _read_text(path)
        if text is None:
            test.fail(f"the Cloud Build log is missing: {path}")
        assert text is not None
        return text
    raise AssertionError("unreachable")


def _control_build_log(test: unittest.TestCase, record: dict[str, Any]) -> str:
    """Load the control build log of P7.5.

    Args:
        test: The calling test case.
        record: The app record.

    Returns:
        The log text.
    """
    gates = _gate_entries(test, record, "P7.5-build", exact=("P7.5-build-control",))
    for gate in gates:
        log_value = gate.get("log")
        if not isinstance(log_value, str) or not log_value:
            test.fail("gate P7.5-build-control holds no log path")
        path = REPO_ROOT / log_value
        text = _read_text(path)
        if text is None:
            test.fail(f"the control build log is missing: {path}")
        assert text is not None
        return text
    raise AssertionError("unreachable")


def _gate_ids(record: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """Map the gate ids of the record to their entries.

    Args:
        record: The app record.

    Returns:
        The gate map, keyed by the gate id.
    """
    gates = record.get("gates")
    if not isinstance(gates, list):
        return {}
    assert isinstance(gates, list)
    return {
        str(gate.get("id", "")): gate
        for gate in gates
        if isinstance(gate, dict)
    }


def _task_commit(cand: Path, record: dict[str, Any], task_id: str) -> str:
    """Find the first task commit of one task in the candidate tree.

    The commit is found by the task id in its subject, so a later task
    commit cannot shift it. The record must name it. A task with a second
    commit (P7.5 has the G7.4 commit) reads the list with `_task_commits`.

    Args:
        cand: The Phase 7 candidate tree.
        record: The app record.
        task_id: The task id, such as P7.4.

    Returns:
        The commit id.

    Raises:
        ValueError: When the record names no commit of that task.
    """
    return _task_commits(cand, record, task_id)[0]


def _task_commits(cand: Path, record: dict[str, Any], task_id: str) -> list[str]:
    """Find every task commit of one task in the candidate tree.

    A commit counts when the record names it and its subject names the task
    id. The order is the order of the record.

    Args:
        cand: The Phase 7 candidate tree.
        record: The app record.
        task_id: The task id, such as P7.5.

    Returns:
        The commit ids, in record order.

    Raises:
        ValueError: When the record names no commit of that task.
    """
    candidate = record.get("candidate")
    if not isinstance(candidate, dict):
        raise ValueError("app record holds no candidate map")
    commits = candidate.get("task_commits", [])
    if isinstance(commits, dict):
        entries = [(str(key), value) for key, value in commits.items()]
    elif isinstance(commits, list):
        entries = [(None, value) for value in commits]
    else:
        entries = []
    pattern = re.compile(
        rf"(?<![0-9a-z]){re.escape(task_id.lower())}(?![0-9a-z])"
    )
    found: list[str] = []
    for key, commit in entries:
        if not isinstance(commit, str) or not re.fullmatch(r"[0-9a-f]{40}", commit):
            continue
        if key is not None and key.lower() != task_id.lower():
            continue
        code, subject = _tree_git(cand, ["show", "-s", "--format=%s", commit])
        if code != 0:
            continue
        if pattern.search(subject.lower()):
            found.append(commit)
    if not found:
        raise ValueError(f"no task commit names {task_id}")
    return found


def _parent_commit(cand: Path, commit: str) -> str:
    """Read the parent commit of one commit.

    Args:
        cand: The Phase 7 candidate tree.
        commit: The commit id.

    Returns:
        The parent commit id.

    Raises:
        ValueError: When the parent cannot be read.
    """
    code, output = _tree_git(cand, ["rev-parse", f"{commit}^"])
    if code != 0:
        raise ValueError(f"the parent of {commit} could not be read")
    return output.strip()


def _load_pr_app(test: unittest.TestCase, record: dict[str, Any]) -> dict[str, Any]:
    """Load the primary-advantage apps entry, or fail the calling test.

    Args:
        test: The calling test case.
        record: The app record.

    Returns:
        The apps entry for primary-advantage.
    """
    apps = record.get("apps")
    if not isinstance(apps, list):
        test.fail("app record holds no apps list")
    assert isinstance(apps, list)
    entry = next(
        (a for a in apps if isinstance(a, dict) and a.get("app") == "primary-advantage"),
        None,
    )
    if not isinstance(entry, dict):
        test.fail("app record holds no primary-advantage apps entry")
        raise AssertionError("unreachable")
    assert isinstance(entry, dict)
    return entry


class P7WwwTests(unittest.TestCase):
    """Fix app regressions: www-reading-advantage."""

    def test_ww_class(self) -> None:
        """The guard and i18n-update.ts have class parser-swap."""
        record = _load_record(self)
        row = _load_ww_row(self, record, "www-reading-advantage-tests")
        if row.get("fix_class") != "parser-swap":
            self.fail("www-reading-advantage-tests has another class than parser-swap")
        app = _load_ww_app(self, record)
        members = app.get("members")
        if not isinstance(members, dict) or not members:
            self.fail("www-reading-advantage apps entry holds no member map")
        assert isinstance(members, dict)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        types_dir = _oxc_types_dir(self, cand / "apps" / "www-reading-advantage")
        for rel in (WW_GUARD_REL, WW_I18N_REL):
            guard_text = _read_text(cand / rel)
            if guard_text is None:
                self.fail(f"candidate file is missing: {rel}")
            assert guard_text is not None
            used = _ts_module_members(guard_text)
            if not used:
                self.fail(f"candidate file uses no TypeScript member: {rel}")
            missing = sorted(m for m in used if m not in members)
            if missing:
                self.fail(f"member map misses: {', '.join(missing)} for {rel}")
            for member in sorted(used):
                target = members[member]
                if not isinstance(target, str) or not target:
                    self.fail(f"member {member} maps to no parser node type")
                if not _rg_findings(self, target, types_dir):
                    self.fail(f"member {member} maps to a missing node type: {target}")
        try:
            proc = subprocess.run(
                [
                    "rg",
                    "-l",
                    "--no-messages",
                    "-g",
                    "!node_modules/**",
                    "-g",
                    "!.next/**",
                    "-e",
                    "from ['\"]typescript['\"]",
                    "-e",
                    "require\\(['\"]typescript['\"]\\)",
                    "apps/www-reading-advantage",
                ],
                cwd=str(cand),
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError):
            self.fail("rg is not installed")
            raise AssertionError("unreachable")
        if proc.returncode == 2:
            self.fail(f"rg failed: {proc.stderr.strip()[:200]}")
        if proc.returncode == 0:
            self.fail(f"a file still imports typescript: {proc.stdout.strip()[:200]}")

    def test_ww_parity(self) -> None:
        """R15 parity holds for the AST guard with real-tree diff and mutant."""
        record = _load_record(self)
        row = _load_ww_row(self, record, "www-reading-advantage-tests")
        parity = row.get("parity")
        if not isinstance(parity, dict):
            self.fail("www-reading-advantage-tests row holds no parity map")
        assert isinstance(parity, dict)
        script_value = parity.get("script")
        if not isinstance(script_value, str) or not script_value.startswith(
            EVIDENCE7_REL + "/scripts/"
        ):
            self.fail("www-reading-advantage-tests parity names no script under evidence/phase7/scripts/")
        assert isinstance(script_value, str)
        script_text = _read_text(REPO_ROOT / script_value)
        if script_text is None:
            self.fail(f"parity script is missing: {script_value}")
        assert script_text is not None
        if WW_GUARD_REL.rsplit("/", 1)[-1] not in script_text:
            self.fail("parity script never runs the actual guard")
        if "function makeOld(" in script_text or "function makeNew(" in script_text:
            self.fail("parity script duplicates the detectors instead of calling the guard")
        for name in (
            "PARITY_CASE=",
            "PARITY_CASES=",
            "PARITY_AGREE=",
            "REAL_FILES=",
            "REAL_DIFFS=",
            "MUTANT_KILLED=",
        ):
            if name not in script_text:
                self.fail(f"parity script prints no {name} line")
        if "apps/www-reading-advantage/src" not in script_text:
            self.fail("parity script scans no real tree")
        texts: list[str] = []
        for key in ("control_log", "candidate_log"):
            value = parity.get(key)
            if not isinstance(value, str) or not value:
                self.fail(f"www-reading-advantage-tests parity holds no {key}")
            text = _read_text(REPO_ROOT / value)
            if text is None:
                self.fail(f"parity {key} is missing: {value}")
            assert text is not None
            texts.append(text)
        recorded_ids: set[str] | None = None
        for text in texts:
            cases, total, agreed = _parse_parity7_cases(text)
            for problem in _parity7_count_problems(cases, total, agreed):
                self.fail(f"recorded parity run miscounts: {problem}")
            for problem in _parity7_problems(cases):
                self.fail(f"recorded parity run is broken: {problem}")
            ids = {case_id for case_id, _, _, _ in cases}
            if recorded_ids is None:
                recorded_ids = ids
            elif recorded_ids != ids:
                self.fail("recorded parity logs name different cases")
            self.assertEqual(agreed, total)
        ctrl = _ctrl_dir()
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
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
        cases, total, agreed = _parse_parity7_cases(proc.stdout)
        for problem in _parity7_count_problems(cases, total, agreed):
            self.fail(f"fresh parity run miscounts: {problem}")
        for problem in _parity7_problems(cases):
            self.fail(f"fresh parity run is broken: {problem}")
        self.assertEqual(agreed, total)
        if recorded_ids is not None:
            fresh_ids = {case_id for case_id, _, _, _ in cases}
            if fresh_ids != recorded_ids:
                self.fail("fresh parity run names other cases than the record")
        if (_labeled_int(proc.stdout, "REAL_FILES=") or 0) < 1:
            self.fail("fresh parity run scans no real file")
        if _labeled_int(proc.stdout, "REAL_DIFFS=") != 0:
            self.fail("fresh parity run differs on real files")
        if (_labeled_int(proc.stdout, "MUTANT_KILLED=") or 0) < 1:
            self.fail("fresh parity run kills no mutant")

    def test_ww_i18n_dry_run(self) -> None:
        """i18n-update.ts runs with --dry-run on both trees."""
        record = _load_record(self)
        _load_ww_row(self, record, "www-reading-advantage-tests")
        for gate_id in ("P7.3-dryrun-control", "P7.3-dryrun-candidate"):
            gates = _gate_entries(self, record, gate_id, exact=(gate_id,))
            for gate in gates:
                text = _gate_log(self, gate, "")
                if _labeled_int(text, "I18N_DRY_RUN_EQUAL=") != 1:
                    self.fail(f"gate {gate.get('id')} dry run differs")

    def test_ww_declared(self) -> None:
        """oxc-parser 0.148.0 is an exact devDependency with a clean lock diff."""
        record = _load_record(self)
        _load_ww_row(self, record, "www-reading-advantage-tests")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        manifest_text = _read_text(cand / "apps" / "www-reading-advantage" / "package.json")
        if manifest_text is None:
            self.fail("candidate manifest is missing: apps/www-reading-advantage/package.json")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except ValueError:
            self.fail("candidate manifest does not parse: apps/www-reading-advantage/package.json")
            raise AssertionError("unreachable")
        assert isinstance(manifest, dict)
        dev = manifest.get("devDependencies")
        if not isinstance(dev, dict):
            self.fail("candidate manifest holds no devDependencies map: apps/www-reading-advantage")
        assert isinstance(dev, dict)
        if dev.get("oxc-parser") != "0.148.0":
            self.fail("apps/www-reading-advantage declares another oxc-parser than 0.148.0")
        try:
            fix = _task_commit(cand, record, "P7.3")
            parent = _parent_commit(cand, fix)
        except ValueError as exc:
            self.fail(f"the app record names no P7.3 task commit: {exc}")
            return
        code, parent_lock = _tree_git(cand, ["show", f"{parent}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P7.3 lockfile could not be read")
        if _lock_package_keys(child_lock) != _lock_package_keys(parent_lock):
            self.fail("the P7.3 lock diff adds or removes a package key")
        parent_versions = _lock_importer_versions(parent_lock, "apps/www-reading-advantage")
        child_versions = _lock_importer_versions(child_lock, "apps/www-reading-advantage")
        want = dict(parent_versions)
        want["oxc-parser"] = "0.148.0"
        if child_versions != want:
            self.fail("the P7.3 lock diff touches another entry than oxc-parser")

    def test_ww_rows(self) -> None:
        """Tests stay inside BE-P7-2 with proof; types are clean after the build."""
        record = _load_record(self)
        row = _load_ww_row(self, record, "www-reading-advantage-tests")
        types_row = _load_ww_row(self, record, "www-reading-advantage-types")
        if types_row.get("status") != "fixed":
            self.fail("www-reading-advantage-types is not fixed")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        for side, tree in (("control", ctrl), ("candidate", str(cand))):
            side_map = types_row.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"www-reading-advantage-types holds no {side} map")
            assert isinstance(side_map, dict)
            if side_map.get("exit") != 0:
                self.fail(f"www-reading-advantage-types {side} exit is not 0")
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"www-reading-advantage-types {side} holds no log path")
            text = _read_text(REPO_ROOT / log_value)
            if text is None:
                self.fail(f"www-reading-advantage-types {side} log is missing: {log_value}")
            assert text is not None
            if _labeled_int(text, "DIAGNOSTICS=") != 0:
                self.fail(f"www-reading-advantage-types {side} diagnostics are not 0")
            if _labeled_line_value(text, "TSC_VERSION=") != ("Version 7.0.2" if side == "candidate" else "Version 5.9.3"):
                self.fail(f"www-reading-advantage-types {side} runs another compiler")
            if _labeled_int(text, "GENERATED_TYPES_PRESENT=") != 1:
                self.fail(f"www-reading-advantage-types {side} ran before the build")
        if row.get("exceptions") != ["BE-P7-2"]:
            self.fail("www-reading-advantage-tests names another exception than BE-P7-2")
        be_name = "primary-page-images.test.ts :: drift guard finds every fixture string in the brief and the image list"
        failing_control: set[str] | None = None
        failing_candidate: set[str] | None = None
        for side, tree in (("control", ctrl), ("candidate", str(cand))):
            side_map = row.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"www-reading-advantage-tests holds no {side} map")
            assert isinstance(side_map, dict)
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"www-reading-advantage-tests {side} holds no log path")
            log_text = _read_text(REPO_ROOT / log_value)
            if log_text is None:
                self.fail(f"www-reading-advantage-tests {side} log is missing: {log_value}")
            assert log_text is not None
            if _labeled_line_value(log_text, "TREE_DIR=") != tree:
                self.fail(f"www-reading-advantage-tests {side} log ran on another tree")
            json_value = side_map.get("json")
            if not isinstance(json_value, str) or not json_value:
                self.fail(f"www-reading-advantage-tests {side} holds no JSON report path")
            json_text = _read_text(REPO_ROOT / json_value)
            if json_text is None:
                self.fail(f"www-reading-advantage-tests {side} JSON report is missing: {json_value}")
            assert json_text is not None
            try:
                titles, failing = _vitest_json_sets(json_text)
            except ValueError as exc:
                self.fail(f"www-reading-advantage-tests {side} JSON report is broken: {exc}")
                raise AssertionError("unreachable")
            recorded = side_map.get("failing", [])
            if not isinstance(recorded, list):
                self.fail(f"www-reading-advantage-tests {side} failing names are not a list")
            assert isinstance(recorded, list)
            parsed = {" ".join(str(name).split()) for name in recorded if isinstance(name, str)}
            if failing != parsed:
                self.fail(f"www-reading-advantage-tests {side} failing set differs from its JSON")
            if side == "control":
                failing_control = failing
            else:
                failing_candidate = failing
            if failing and WW_BE_IDENTIFIER not in log_text:
                self.fail(f"www-reading-advantage-tests {side} log names no BE-P7-2 identifier")
            if side == "candidate":
                by_file: dict[str, int] = {}
                for key in titles:
                    short = key.split(" :: ")[0]
                    by_file[short] = by_file.get(short, 0) + 1
                if "phase-3-group-b-types.test.ts" not in by_file:
                    self.fail("candidate passed set misses the migrated guard tests")
        assert failing_control is not None and failing_candidate is not None
        for problem in _subset_problems(failing_candidate, failing_control, {be_name}):
            self.fail(f"www-reading-advantage-tests BE-P7-2: {problem}")

    def test_ww_build(self) -> None:
        """The Next build uses the tree compiler with a cold, clean tree."""
        record = _load_record(self)
        _load_ww_row(self, record, "www-reading-advantage-tests")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        next_config = _read_text(cand / "apps" / "www-reading-advantage" / "next.config.ts")
        if next_config is None:
            self.fail("candidate next.config.ts is missing: apps/www-reading-advantage")
        elif "ignoreBuildErrors: false" not in next_config:
            self.fail("the candidate next.config.ts changes ignoreBuildErrors")
        for gate_id in ("P7.3-prebuild-control", "P7.3-prebuild-candidate"):
            gates = _gate_entries(self, record, gate_id, exact=(gate_id,))
            for gate in gates:
                text = _gate_log(self, gate, "")
                tree = _labeled_line_value(text, "TREE_DIR=")
                want_tree = ctrl if gate_id.endswith("control") else cand_dir
                if tree != want_tree:
                    self.fail(f"gate {gate.get('id')} log names another tree")
                if _labeled_int(text, "PREBUILD_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} prebuild exits non-zero")
                expected = "Version 5.9.3" if gate_id.endswith("control") else "Version 7.0.2"
                if _labeled_line_value(text, "PREBUILD_TSC_VERSION=") != expected:
                    self.fail(f"gate {gate.get('id')} prebuild uses another compiler")
        builds = _gate_entries(self, record, "P7.3-build", exact=("P7.3-build-control", "P7.3-build-candidate"))
        names: str | None = None
        for side, tree in (("control", ctrl), ("candidate", cand_dir)):
            seen = False
            for gate in builds:
                text = _gate_log(self, gate, "")
                if _labeled_line_value(text, "TREE_DIR=") != tree:
                    continue
                seen = True
                if _labeled_int(text, "BUILD_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} build exits non-zero")
                if (_labeled_int(text, "BUILD_TSC_SPAWNS=") or 0) < 1:
                    self.fail(f"gate {gate.get('id')} build spawns no tsc")
                try:
                    expected_argv1, tree_tsc = _expected_tsc_argv1(Path(tree), "apps/www-reading-advantage")
                except ValueError as exc:
                    self.fail(f"the {side} expected spawn could not be computed: {exc}")
                    continue
                if _labeled_line_value(text, "BUILD_TSC_ARGV1=") != expected_argv1:
                    self.fail(f"gate {gate.get('id')} build spawns another tsc")
                if _labeled_line_value(text, "BUILD_TSC_PKG_VERSION=") != tree_tsc:
                    self.fail(f"gate {gate.get('id')} build names another version")
                if _labeled_int(text, "BUILD_TS_API_REQUESTS=") != 0:
                    self.fail(f"gate {gate.get('id')} build requests another compiler")
                if "Finished TypeScript" not in text:
                    self.fail(f"gate {gate.get('id')} build never finishes type checking")
                if "Skipping validation of types" in text:
                    self.fail(f"gate {gate.get('id')} build skips validation")
                if _labeled_int(text, "COLD_STATE=") != 1:
                    self.fail(f"gate {gate.get('id')} build runs on a warm tree")
                if _labeled_int(text, "TREE_CLEAN_BEFORE=") != 1:
                    self.fail(f"gate {gate.get('id')} build starts on a dirty tree")
                if _labeled_int(text, "TRACKED_DRIFT=") != 0:
                    self.fail(f"gate {gate.get('id')} build drifts tracked files")
                if _labeled_int(text, "NEXT_ENV_RESTORED=") is None:
                    self.fail(f"gate {gate.get('id')} build names no restore line")
                current_names = _labeled_line_value(text, "BUILD_ENV_NAMES=")
                if current_names is None:
                    self.fail(f"gate {gate.get('id')} build names no env names")
                elif names is None:
                    names = current_names
                elif names != current_names:
                    self.fail("build env names differ between the trees")
                docker_text = _read_text(
                    Path(tree) / "apps" / "www-reading-advantage" / "Dockerfile"
                )
                if docker_text is None:
                    self.fail(f"the {side} Dockerfile is missing")
                    continue
                assert docker_text is not None
                allowed = ["NODE_ENV", "NEXT_TELEMETRY_DISABLED"] + _docker_arg_names(
                    docker_text
                )
                env_names = [
                    part.strip()
                    for part in str(current_names).split(",")
                    if part.strip()
                ]
                missing = [name for name in allowed if name not in env_names]
                if missing:
                    self.fail(f"gate {gate.get('id')} build env names miss {missing[0]}")
                extra = [name for name in env_names if name not in allowed]
                if extra:
                    self.fail(f"gate {gate.get('id')} build env adds {extra[0]} outside the Dockerfile")
            if not seen:
                self.fail(f"P7.3-build holds no {side} gate")
        app = _load_ww_app(self, record)
        if app.get("reaches_tutorial") is not False:
            self.fail("www reaches_tutorial is not false")

    def test_ww_res(self) -> None:
        """typescript and oxc-parser resolve inside the tree at exact versions."""
        record = _load_record(self)
        _load_ww_row(self, record, "www-reading-advantage-tests")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = _ctrl_dir()
        for tree, expected in ((cand, "7.0.2"), (ctrl, "5.9.3")):
            resolved = _node_resolve_path(tree / "apps" / "www-reading-advantage", "typescript")
            if resolved is None:
                self.fail(f"typescript does not resolve from apps/www-reading-advantage on {tree}")
                continue
            assert resolved is not None
            if not resolved.startswith(str(tree)):
                self.fail(f"typescript resolves outside the tree: {resolved}")
            if _node_package_version(resolved) != expected:
                self.fail(f"the app resolves another TypeScript than {expected}")
        resolved = _node_resolve_path(cand / "apps" / "www-reading-advantage", "oxc-parser")
        if resolved is None:
            self.fail("oxc-parser does not resolve from apps/www-reading-advantage")
        else:
            if not resolved.startswith(str(cand)):
                self.fail(f"oxc-parser resolves outside the tree: {resolved}")
            if _node_package_version(resolved) != "0.148.0":
                self.fail("the app resolves another oxc-parser than 0.148.0")
        for tree in (cand, ctrl):
            for manifest_path in (tree / "apps" / "www-reading-advantage").rglob("package.json"):
                if "node_modules" not in manifest_path.parts:
                    continue
                rel = manifest_path.parent.relative_to(tree / "apps" / "www-reading-advantage")
                if rel.parts and rel.parts[0] == "node_modules" and manifest_path.parent.name == "typescript":
                    self.fail(f"a TypeScript copy sits below the app: {rel}")
        entries = _gate_entries(self, record, "P7.3-res", exact=("P7.3-res-control", "P7.3-res-candidate"))
        for side, tree in (("control", str(ctrl)), ("candidate", str(cand))):
            seen = False
            for gate in entries:
                text = _gate_log(self, gate, "")
                if _labeled_line_value(text, "TREE_DIR=") != tree:
                    continue
                seen = True
                want = "5.9.3" if side == "control" else "7.0.2"
                if _labeled_line_value(text, "RESOLVED_typescript_www-reading-advantage=") != want:
                    self.fail(f"gate {gate.get('id')} resolves another TypeScript")
                if _labeled_line_value(text, "RESOLVED_oxc-parser_www-reading-advantage=") != "0.148.0":
                    self.fail(f"gate {gate.get('id')} resolves another oxc-parser")
            if not seen:
                self.fail(f"P7.3-res holds no {side} gate")


class P7MarketingTests(unittest.TestCase):
    """Fix app regressions: marketing."""

    def test_mk_class(self) -> None:
        """The guard has class parser-swap; only i18n keeps the alias."""
        record = _load_record(self)
        row = _load_mk_row(self, record, "marketing-tests")
        if row.get("fix_class") != "parser-swap":
            self.fail("marketing-tests has another class than parser-swap")
        app = _load_mk_app(self, record)
        members = app.get("members")
        if not isinstance(members, dict) or not members:
            self.fail("marketing apps entry holds no member map")
        assert isinstance(members, dict)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        guard_text = _read_text(cand / MK_GUARD_REL)
        if guard_text is None:
            self.fail(f"candidate guard is missing: {MK_GUARD_REL}")
        assert guard_text is not None
        used = _ts_module_members(guard_text)
        if not used:
            self.fail(f"candidate guard uses no TypeScript member: {MK_GUARD_REL}")
        missing = sorted(m for m in used if m not in members)
        if missing:
            self.fail(f"member map misses: {', '.join(missing)}")
        types_dir = _oxc_types_dir(self, cand / "apps" / "marketing")
        for member in sorted(used):
            target = members[member]
            if not isinstance(target, str) or not target:
                self.fail(f"member {member} maps to no parser node type")
            if not _rg_findings(self, target, types_dir):
                self.fail(f"member {member} maps to a missing node type: {target}")
        bare = self._importers(cand, "typescript")
        if bare:
            self.fail(f"a file still imports typescript: {sorted(bare)[0]}")
        aliased = self._importers(cand, "typescript5")
        if aliased != {"apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts"}:
            self.fail(f"the alias lives outside the carried file: {sorted(aliased)}")

    def _importers(self, tree: Path, spec: str) -> set[str]:
        """List the first-party files importing a bare specifier.

        Args:
            tree: The tree to scan.
            spec: The bare module name.

        Returns:
            The importing paths relative to the tree.
        """
        try:
            proc = subprocess.run(
                [
                    "rg",
                    "-l",
                    "--no-messages",
                    "-g",
                    "!node_modules/**",
                    "-g",
                    "!.next/**",
                    "-e",
                    f"from ['\"]{spec}['\"]",
                    "-e",
                    f"require\\(['\"]{spec}['\"]\\)",
                    "apps/marketing",
                ],
                cwd=str(tree),
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError):
            self.fail("rg is not installed")
            raise AssertionError("unreachable")
        if proc.returncode == 2:
            self.fail(f"rg failed: {proc.stderr.strip()[:200]}")
            raise AssertionError("unreachable")
        assert proc.returncode in (0, 1)
        return {
            line.strip()
            for line in proc.stdout.splitlines()
            if line.strip()
        }

    def test_mk_hunks(self) -> None:
        """The commit holds the G2 and G3 hunks and only declared extras."""
        record = _load_record(self)
        _load_mk_row(self, record, "marketing-tests")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        try:
            fix = _task_commit(cand, record, "P7.4")
            parent = _parent_commit(cand, fix)
        except ValueError as exc:
            self.fail(f"the app record names no P7.4 task commit: {exc}")
            return
        code, diff = _tree_git(cand, ["diff", parent, fix])
        if code != 0:
            self.fail("the P7.4 commit diff could not be read")
        actual = _patch_file_hunks(diff)
        expected = _expected_mk_hunks(self)
        for path, lines in expected.items():
            if path not in actual:
                self.fail(f"the P7.4 commit is missing hunk: {path}")
            elif actual[path] != lines:
                self.fail(f"the P7.4 commit changes the {path} hunk")
        allowed = {
            "apps/marketing/tsconfig.json",
            "apps/marketing/app/__tests__/phase-1-boot.test.ts",
            "apps/marketing/app/__tests__/helpers/route-handler-inventory.ts",
            "apps/marketing/package.json",
            "pnpm-lock.yaml",
        }
        for path in actual:
            if path not in allowed:
                self.fail(f"the P7.4 commit touches an extra path: {path}")
        manifest = actual.get("apps/marketing/package.json", ((), ()))
        if any("typescript5" in line for line in list(manifest[0]) + list(manifest[1])):
            self.fail("the P7.4 manifest diff touches the carried alias")
        code, parent_lock = _tree_git(cand, ["show", f"{parent}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P7.4 lockfile could not be read")
        if _lock_package_keys(child_lock) != _lock_package_keys(parent_lock):
            self.fail("the P7.4 lock diff adds or removes a package key")

    def test_mk_declared(self) -> None:
        """oxc-parser 0.148.0 is exact; typescript5 stays carried."""
        record = _load_record(self)
        _load_mk_row(self, record, "marketing-tests")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        manifest_text = _read_text(cand / "apps" / "marketing" / "package.json")
        if manifest_text is None:
            self.fail("candidate manifest is missing: apps/marketing/package.json")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except ValueError:
            self.fail("candidate manifest does not parse: apps/marketing/package.json")
            raise AssertionError("unreachable")
        assert isinstance(manifest, dict)
        dev = manifest.get("devDependencies")
        if not isinstance(dev, dict):
            self.fail("candidate manifest holds no devDependencies map: apps/marketing")
        assert isinstance(dev, dict)
        if dev.get("oxc-parser") != "0.148.0":
            self.fail("apps/marketing declares another oxc-parser than 0.148.0")
        if dev.get("typescript5") != "npm:typescript@5.9.3":
            self.fail("apps/marketing moves the carried typescript5 alias")
        try:
            fix = _task_commit(cand, record, "P7.4")
            parent = _parent_commit(cand, fix)
        except ValueError as exc:
            self.fail(f"the app record names no P7.4 task commit: {exc}")
            return
        code, parent_lock = _tree_git(cand, ["show", f"{parent}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P7.4 lockfile could not be read")
        parent_versions = _lock_importer_versions(parent_lock, "apps/marketing")
        child_versions = _lock_importer_versions(child_lock, "apps/marketing")
        want = dict(parent_versions)
        want["oxc-parser"] = "0.148.0"
        if child_versions != want:
            self.fail("the P7.4 lock diff touches another entry than oxc-parser")

    def test_mk_parity(self) -> None:
        """R15 parity holds for the route-handler inventory."""
        record = _load_record(self)
        row = _load_mk_row(self, record, "marketing-tests")
        parity = row.get("parity")
        if not isinstance(parity, dict):
            self.fail("marketing-tests row holds no parity map")
        assert isinstance(parity, dict)
        script_value = parity.get("script")
        if not isinstance(script_value, str) or not script_value.startswith(
            EVIDENCE7_REL + "/scripts/"
        ):
            self.fail("marketing-tests parity names no script under evidence/phase7/scripts/")
        assert isinstance(script_value, str)
        script_text = _read_text(REPO_ROOT / script_value)
        if script_text is None:
            self.fail(f"parity script is missing: {script_value}")
        assert script_text is not None
        if "route-handler-inventory" not in script_text:
            self.fail("parity script never runs the actual guard")
        if "function makeOld(" in script_text or "function makeNew(" in script_text:
            self.fail("parity script duplicates the detectors instead of calling the guard")
        for snippet in (
            "export function",
            "export const",
            "export {",
            "export default",
            "syntax-error",
        ):
            if snippet not in script_text:
                self.fail(f"parity corpus holds no fixture: {snippet}")
        for name in (
            "PARITY_CASE=",
            "PARITY_CASES=",
            "PARITY_AGREE=",
            "REAL_FILES=",
            "REAL_DIFFS=",
            "MUTANT_KILLED=",
        ):
            if name not in script_text:
                self.fail(f"parity script prints no {name} line")
        if "apps/marketing/app" not in script_text:
            self.fail("parity script scans no real route tree")
        texts: list[str] = []
        for key in ("control_log", "candidate_log"):
            value = parity.get(key)
            if not isinstance(value, str) or not value:
                self.fail(f"marketing-tests parity holds no {key}")
            text = _read_text(REPO_ROOT / value)
            if text is None:
                self.fail(f"parity {key} is missing: {value}")
            assert text is not None
            texts.append(text)
        recorded_ids: set[str] | None = None
        for text in texts:
            cases, total, agreed = _parse_parity7_cases(text)
            for problem in _parity7_count_problems(cases, total, agreed):
                self.fail(f"recorded parity run miscounts: {problem}")
            for problem in _parity7_problems(cases):
                self.fail(f"recorded parity run is broken: {problem}")
            ids = {case_id for case_id, _, _, _ in cases}
            if recorded_ids is None:
                recorded_ids = ids
            elif recorded_ids != ids:
                self.fail("recorded parity logs name different cases")
            self.assertEqual(agreed, total)
        ctrl = _ctrl_dir()
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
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
        cases, total, agreed = _parse_parity7_cases(proc.stdout)
        for problem in _parity7_count_problems(cases, total, agreed):
            self.fail(f"fresh parity run miscounts: {problem}")
        for problem in _parity7_problems(cases):
            self.fail(f"fresh parity run is broken: {problem}")
        self.assertEqual(agreed, total)
        if recorded_ids is not None:
            fresh_ids = {case_id for case_id, _, _, _ in cases}
            if fresh_ids != recorded_ids:
                self.fail("fresh parity run names other cases than the record")
        if (_labeled_int(proc.stdout, "REAL_FILES=") or 0) < 1:
            self.fail("fresh parity run scans no real file")
        if _labeled_int(proc.stdout, "REAL_DIFFS=") != 0:
            self.fail("fresh parity run differs on real files")
        if (_labeled_int(proc.stdout, "MUTANT_KILLED=") or 0) < 1:
            self.fail("fresh parity run kills no mutant")

    def test_mk_rows(self) -> None:
        """Tests pass plain with equal titles; types are clean after the build."""
        record = _load_record(self)
        row = _load_mk_row(self, record, "marketing-tests")
        if row.get("exceptions"):
            self.fail("marketing-tests needs no exception: the control passes")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        types_row = _load_mk_row(self, record, "marketing-types")
        if types_row.get("status") != "fixed":
            self.fail("marketing-types is not fixed")
        for side, tree in (("control", ctrl), ("candidate", str(cand))):
            side_map = types_row.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"marketing-types holds no {side} map")
            assert isinstance(side_map, dict)
            if side_map.get("exit") != 0:
                self.fail(f"marketing-types {side} exit is not 0")
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"marketing-types {side} holds no log path")
            text = _read_text(REPO_ROOT / log_value)
            if text is None:
                self.fail(f"marketing-types {side} log is missing: {log_value}")
            assert text is not None
            if _labeled_line_value(text, "TREE_DIR=") != tree:
                self.fail(f"marketing-types {side} log ran on another tree")
            if _labeled_int(text, "DIAGNOSTICS=") != 0:
                self.fail(f"marketing-types {side} diagnostics are not 0")
            want = "Version 7.0.2" if side == "candidate" else "Version 5.9.3"
            if _labeled_line_value(text, "TSC_VERSION=") != want:
                self.fail(f"marketing-types {side} proves another compiler than {want}")
        control_titles: set[str] | None = None
        for side, tree in (("control", ctrl), ("candidate", str(cand))):
            side_map = row.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"marketing-tests holds no {side} map")
            assert isinstance(side_map, dict)
            if side_map.get("exit") != 0:
                self.fail(f"marketing-tests {side} exit is not 0")
            failing = side_map.get("failing", [])
            if not isinstance(failing, list) or failing:
                self.fail(f"marketing-tests {side} failing set is not empty")
            json_value = side_map.get("json")
            if not isinstance(json_value, str) or not json_value:
                self.fail(f"marketing-tests {side} holds no JSON report path")
            json_text = _read_text(REPO_ROOT / json_value)
            if json_text is None:
                self.fail(f"marketing-tests {side} JSON report is missing: {json_value}")
            assert json_text is not None
            try:
                titles, failed = _vitest_json_sets(json_text)
            except ValueError as exc:
                self.fail(f"marketing-tests {side} JSON report is broken: {exc}")
                raise AssertionError("unreachable")
            if failed:
                self.fail(f"marketing-tests {side} JSON report holds failures")
            if not titles:
                self.fail(f"marketing-tests {side} JSON report holds no titles")
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"marketing-tests {side} holds no log path")
            log_text = _read_text(REPO_ROOT / log_value)
            if log_text is None:
                self.fail(f"marketing-tests {side} log is missing: {log_value}")
            assert log_text is not None
            if _labeled_line_value(log_text, "TREE_DIR=") != tree:
                self.fail(f"marketing-tests {side} log ran on another tree")
            counts = _vitest_counts(log_text)
            if counts is None or counts.get("tests_passed", 0) < 1:
                self.fail(f"marketing-tests {side} log holds no passing test count")
            if not any(MK_I18N_TEST in name for name in titles):
                self.fail("candidate passed set misses the i18n-lang proof")
            if control_titles is None:
                control_titles = titles
            elif titles != control_titles:
                self.fail("marketing-tests candidate titles differ from the control")

    def test_mk_build(self) -> None:
        """The vinext build exits 0 with the smoke and a clean, cold tree."""
        record = _load_record(self)
        _load_mk_row(self, record, "marketing-tests")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        docker_text = _read_text(cand / "apps" / "marketing" / "Dockerfile")
        if docker_text is None:
            self.fail("candidate Dockerfile is missing: apps/marketing")
        assert docker_text is not None
        docker_args = _docker_arg_names(docker_text)
        builds = _gate_entries(
            self, record, "P7.4-build", exact=("P7.4-build-control", "P7.4-build-candidate")
        )
        names: str | None = None
        ports: dict[str, str] = {}
        for side, tree in (("control", ctrl), ("candidate", cand_dir)):
            seen = False
            for gate in builds:
                text = _gate_log(self, gate, "")
                if _labeled_line_value(text, "TREE_DIR=") != tree:
                    continue
                seen = True
                if _labeled_int(text, "BUILD_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} build exits non-zero")
                if _labeled_int(text, "BUILD_TSC_SPAWNS=") != 0:
                    self.fail(f"gate {gate.get('id')} build spawns tsc")
                if _labeled_int(text, "BUILD_TS_API_REQUESTS=") != 0:
                    self.fail(f"gate {gate.get('id')} build requests typescript")
                if _labeled_int(text, "COLD_STATE=") != 1:
                    self.fail(f"gate {gate.get('id')} build runs on a warm tree")
                if _labeled_int(text, "TREE_CLEAN_BEFORE=") != 1:
                    self.fail(f"gate {gate.get('id')} build starts on a dirty tree")
                if _labeled_int(text, "TRACKED_DRIFT=") != 0:
                    self.fail(f"gate {gate.get('id')} build drifts tracked files")
                if _labeled_int(text, "NEXT_ENV_RESTORED=") is None:
                    self.fail(f"gate {gate.get('id')} build names no restore line")
                current_names = _labeled_line_value(text, "BUILD_ENV_NAMES=")
                if current_names is None:
                    self.fail(f"gate {gate.get('id')} build names no env names")
                    continue
                env_names = [n.strip() for n in current_names.split(",") if n.strip()]
                want = ["NODE_ENV", "NEXT_TELEMETRY_DISABLED"] + docker_args
                missing = [n for n in want if n not in env_names]
                if missing:
                    self.fail(f"gate {gate.get('id')} build env names miss {missing[0]}")
                extra = [n for n in env_names if n not in want]
                if extra:
                    self.fail(f"gate {gate.get('id')} build env adds {extra[0]}")
                if names is None:
                    names = current_names
                elif names != current_names:
                    self.fail("build env names differ between the trees")
                port_match = re.search(r"(?:^|\n)(?:BUILD_)?PORT=(\d+)", text)
                if port_match is None:
                    self.fail(f"gate {gate.get('id')} build names no port")
                else:
                    ports[side] = port_match.group(1)
            if not seen:
                self.fail(f"P7.4-build holds no {side} gate")
        if set(ports) == {"control", "candidate"} and ports["control"] == ports["candidate"]:
            self.fail("the two trees share one build port")
        if len(ports) != 2:
            self.fail("the build logs name no port per tree")
        prebuild = _gate_entries(
            self, record, "P7.4-prebuild", exact=("P7.4-prebuild-control", "P7.4-prebuild-candidate")
        )
        for side, tree in (("control", ctrl), ("candidate", cand_dir)):
            seen = any(
                _labeled_line_value(_gate_log(self, gate, ""), "TREE_DIR=") == tree
                and _labeled_int(_gate_log(self, gate, ""), "PREBUILD_EXIT=") == 0
                for gate in prebuild
            )
            if not seen:
                self.fail(f"P7.4-prebuild holds no passing {side} gate")

    def test_mk_oxc(self) -> None:
        """The dist probe loads oxc-parser from the app folder."""
        record = _load_record(self)
        _load_mk_row(self, record, "marketing-tests")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        found = False
        for gate in _gate_entries(self, record, "P7.4-oxc", exact=("P7.4-oxc-candidate",)):
            text = _gate_log(self, gate, str(cand))
            found = True
            if _labeled_line_value(text, "DIST_CHECKER_IMPORT=") != "oxc-parser":
                self.fail(f"gate {gate.get('id')} dist loads another checker")
            if _labeled_int(text, "DIST_LOAD_OK=") != 1:
                self.fail(f"gate {gate.get('id')} dist load fails")
        if not found:
            self.fail("P7.4-oxc holds no candidate gate")

    def test_mk_res(self) -> None:
        """typescript, oxc-parser, and typescript5 resolve inside the tree."""
        record = _load_record(self)
        _load_mk_row(self, record, "marketing-tests")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = _ctrl_dir()
        for tree, expected in ((cand, "7.0.2"), (ctrl, "5.9.3")):
            resolved = _node_resolve_path(tree / "apps" / "marketing", "typescript")
            if resolved is None:
                self.fail(f"typescript does not resolve from apps/marketing on {tree}")
                continue
            assert resolved is not None
            if not resolved.startswith(str(tree)):
                self.fail(f"typescript resolves outside the tree: {resolved}")
            if _node_package_version(resolved) != expected:
                self.fail(f"the app resolves another TypeScript than {expected}")
        for spec, want in (("oxc-parser", "0.148.0"), ("typescript5", "5.9.3")):
            resolved = _node_resolve_path(cand / "apps" / "marketing", spec)
            if resolved is None:
                self.fail(f"{spec} does not resolve from apps/marketing")
                continue
            assert resolved is not None
            if not resolved.startswith(str(cand)):
                self.fail(f"{spec} resolves outside the tree: {resolved}")
            if _node_package_version(resolved) != want:
                self.fail(f"the app resolves another {spec} than {want}")
        for tree in (cand, ctrl):
            for manifest_path in (tree / "apps" / "marketing").rglob("package.json"):
                if "node_modules" not in manifest_path.parts:
                    continue
                rel = manifest_path.parent.relative_to(tree / "apps" / "marketing")
                if rel.parts and rel.parts[0] == "node_modules" and manifest_path.parent.name == "typescript":
                    self.fail(f"a TypeScript copy sits below the app: {rel}")
        if _node_resolve_path(ctrl / "apps" / "marketing", "typescript5") is not None:
            self.fail("typescript5 resolves on the control tree; it is carried only on the candidate")
        entries = _gate_entries(self, record, "P7.4-res", exact=("P7.4-res-control", "P7.4-res-candidate"))
        for side, tree in (("control", str(ctrl)), ("candidate", str(cand))):
            seen = False
            for gate in entries:
                text = _gate_log(self, gate, "")
                if _labeled_line_value(text, "TREE_DIR=") != tree:
                    continue
                seen = True
                want = "5.9.3" if side == "control" else "7.0.2"
                if _labeled_line_value(text, "RESOLVED_typescript_marketing=") != want:
                    self.fail(f"gate {gate.get('id')} resolves another TypeScript")
                if _labeled_line_value(text, "RESOLVED_oxc-parser_marketing=") != "0.148.0":
                    self.fail(f"gate {gate.get('id')} resolves another oxc-parser")
                if side == "candidate":
                    if _labeled_line_value(text, "RESOLVED_typescript5_marketing=") != "5.9.3":
                        self.fail(f"gate {gate.get('id')} resolves another typescript5")
                    if _labeled_int(text, "RESOLVED_INSIDE_TREE_typescript5=") != 1:
                        self.fail(f"gate {gate.get('id')} resolves typescript5 outside the tree")
                else:
                    if _labeled_line_value(text, "RESOLVED_typescript5_marketing=") != "unresolved(MODULE_NOT_FOUND)":
                        self.fail(f"gate {gate.get('id')} control resolves typescript5")
                    if _labeled_int(text, "RESOLVED_INSIDE_TREE_typescript5=") != 0:
                        self.fail(f"gate {gate.get('id')} control resolves typescript5 inside the tree")
            if not seen:
                self.fail(f"P7.4-res holds no {side} gate")


class P7PrimaryTests(unittest.TestCase):
    """Fix app regressions: Primary Advantage (last)."""

    def test_pr_no_row(self) -> None:
        """The record holds no primary-advantage row for a rowless app."""
        record = _load_record(self)
        rows = record.get("rows")
        if not isinstance(rows, list):
            self.fail("app record holds no rows list")
        assert isinstance(rows, list)
        for row in rows:
            if isinstance(row, dict) and str(row.get("id", "")).startswith("primary-advantage"):
                self.fail(f"app record holds a primary-advantage row: {row.get('id')}")
        app = _load_pr_app(self, record)
        if app.get("rows", []) != []:
            self.fail("primary-advantage apps entry names rows")
        if "no regression row" not in str(app.get("reason", "")):
            self.fail("primary-advantage apps entry names no reason")
        expected = {
            "apps/advantage-games",
            "apps/codecamp-advantage",
            "apps/marketing",
            "apps/primary-advantage",
            "apps/reading-advantage",
            "apps/sales-advantage",
            "apps/science-advantage",
            "apps/workbooks",
        }
        if set(_tutorial_consumers(_ctrl_dir())) != expected:
            self.fail("the consumer recompute differs from the record")

    def test_pr_ts_node_removed(self) -> None:
        """ts-node is gone from the manifest with no consumer and a clean lock."""
        record = _load_record(self)
        _load_pr_app(self, record)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        manifest_text = _read_text(cand / "apps" / "primary-advantage" / "package.json")
        if manifest_text is None:
            self.fail("candidate manifest is missing: apps/primary-advantage/package.json")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except ValueError:
            self.fail("candidate manifest does not parse: apps/primary-advantage/package.json")
            raise AssertionError("unreachable")
        assert isinstance(manifest, dict)
        dev = manifest.get("devDependencies")
        if not isinstance(dev, dict):
            self.fail("candidate manifest holds no devDependencies map: apps/primary-advantage")
        assert isinstance(dev, dict)
        if "ts-node" in dev:
            self.fail("apps/primary-advantage still declares ts-node")
        try:
            proc = subprocess.run(
                [
                    "rg",
                    "-l",
                    "--no-messages",
                    "-g",
                    "!node_modules/**",
                    "-g",
                    "!.next/**",
                    "-e",
                    "ts-node",
                    "apps/primary-advantage",
                ],
                cwd=str(cand),
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError):
            self.fail("rg is not installed")
            raise AssertionError("unreachable")
        if proc.returncode == 2:
            self.fail(f"rg failed: {proc.stderr.strip()[:200]}")
        if proc.returncode == 0:
            self.fail(f"a ts-node consumer remains: {proc.stdout.strip()[:200]}")
        try:
            fix = _task_commit(cand, record, "P7.5")
            parent = _parent_commit(cand, fix)
        except ValueError as exc:
            self.fail(f"the app record names no P7.5 task commit: {exc}")
            return
        code, diff = _tree_git(cand, ["diff", parent, fix, "--", "apps/primary-advantage/package.json"])
        if code != 0:
            self.fail("the P7.5 manifest diff could not be read")
        hunks = _patch_file_hunks(diff)
        remaining = {
            path: lines
            for path, lines in hunks.items()
            if path != "apps/primary-advantage/package.json"
        }
        if remaining:
            self.fail(f"the P7.5 commit touches another path: {sorted(remaining)[0]}")
        code, parent_manifest = _tree_git(cand, ["show", f"{parent}:apps/primary-advantage/package.json"])
        self.assertEqual(code, 0, "the parent manifest could not be read")
        try:
            parent_data = json.loads(parent_manifest)
        except ValueError:
            self.fail("the parent manifest does not parse")
            raise AssertionError("unreachable")
        assert isinstance(parent_data, dict)
        parent_dev = parent_data.get("devDependencies", {})
        assert isinstance(parent_dev, dict)
        if parent_dev.get("ts-node") != "catalog:":
            self.fail("the parent manifest declares another ts-node than catalog:")
        code, parent_lock = _tree_git(cand, ["show", f"{parent}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the parent lockfile could not be read")
        code, child_lock = _tree_git(cand, ["show", f"{fix}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the P7.5 lockfile could not be read")
        if _lock_package_keys(child_lock) != _lock_package_keys(parent_lock):
            self.fail("the P7.5 lock diff adds or removes a package key")
        parent_versions = _lock_importer_versions(parent_lock, "apps/primary-advantage")
        child_versions = _lock_importer_versions(child_lock, "apps/primary-advantage")
        want = {dep: ver for dep, ver in parent_versions.items() if dep != "ts-node"}
        if child_versions != want:
            self.fail("the P7.5 lock diff touches another entry than the ts-node removal")
        for gate in _gate_entries(self, record, "P7.5-install", exact=("P7.5-install",)):
            text = _gate_log(self, gate, str(cand))
            if _labeled_int(text, "FROZEN_EXIT=") != 0:
                self.fail(f"gate {gate.get('id')} frozen replay exits non-zero")

    def test_pr_rows(self) -> None:
        """The apps entry holds the aside-form tests, the types, and BE-P7-3."""
        record = _load_record(self)
        app = _load_pr_app(self, record)
        if app.get("exceptions") != ["BE-P7-3"]:
            self.fail("primary-advantage apps entry names another exception than BE-P7-3")
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        tests = app.get("tests")
        if not isinstance(tests, dict):
            self.fail("primary-advantage apps entry holds no tests map")
            return
        types = app.get("types")
        if not isinstance(types, dict):
            self.fail("primary-advantage apps entry holds no types map")
            return
        assert isinstance(tests, dict) and isinstance(types, dict)
        gates = _gate_ids(record)
        for side, tree in (("control", ctrl), ("candidate", cand_dir)):
            side_map = types.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"primary-advantage types holds no {side} map")
                return
            assert isinstance(side_map, dict)
            gate = gates.get(f"P7.5-types-{side}")
            if gate is None:
                self.fail(f"the primary-advantage apps entry names no P7.5-types-{side} gate")
                return
            if side_map.get("exit") != gate.get("exit"):
                self.fail(f"the P7.5-types-{side} gate exit differs from the apps entry")
            if side_map.get("exit") != 0:
                self.fail(f"primary-advantage types {side} exit is not 0")
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"primary-advantage types {side} holds no log path")
                return
            if gate.get("log") != log_value:
                self.fail(f"the P7.5-types-{side} gate names another log than the apps entry")
            text = _read_text(REPO_ROOT / log_value)
            if text is None:
                self.fail(f"primary-advantage types {side} log is missing: {log_value}")
                return
            assert text is not None
            if _labeled_line_value(text, "TREE_DIR=") != tree:
                self.fail(f"primary-advantage types {side} log ran on another tree")
            if _labeled_int(text, "DIAGNOSTICS=") != 0:
                self.fail(f"primary-advantage types {side} diagnostics are not 0")
            want = "Version 7.0.2" if side == "candidate" else "Version 5.9.3"
            if _labeled_line_value(text, "TSC_VERSION=") != want:
                self.fail(f"primary-advantage types {side} proves another compiler than {want}")
            if _labeled_int(text, "GENERATED_TYPES_PRESENT=") != 0:
                self.fail(f"primary-advantage types {side} ran with generated types")
            if _labeled_int(text, "TS2307_COUNT=") != 0:
                self.fail(f"primary-advantage types {side} is blocked on TS2307")
        failing_control: set[str] | None = None
        failing_candidate: set[str] | None = None
        passed_control: set[str] | None = None
        passed_candidate: set[str] | None = None
        tests_logs: dict[str, str] = {}
        for side, tree in (("control", ctrl), ("candidate", cand_dir)):
            side_map = tests.get(side)
            if not isinstance(side_map, dict):
                self.fail(f"primary-advantage tests holds no {side} map")
                return
            assert isinstance(side_map, dict)
            gate = gates.get(f"P7.5-tests-{side}")
            if gate is None:
                self.fail(f"the primary-advantage apps entry names no P7.5-tests-{side} gate")
                return
            if side_map.get("exit") != gate.get("exit"):
                self.fail(f"the P7.5-tests-{side} gate exit differs from the apps entry")
            if side_map.get("exit") not in (0, 1):
                self.fail(f"primary-advantage tests {side} exit is neither 0 nor 1")
            log_value = side_map.get("log")
            if not isinstance(log_value, str) or not log_value:
                self.fail(f"primary-advantage tests {side} holds no log path")
                return
            if gate.get("log") != log_value:
                self.fail(f"the P7.5-tests-{side} gate names another log than the apps entry")
            log_text = _read_text(REPO_ROOT / log_value)
            if log_text is None:
                self.fail(f"primary-advantage tests {side} log is missing: {log_value}")
                return
            assert log_text is not None
            tests_logs[side] = log_text
            if _labeled_line_value(log_text, "TREE_DIR=") != tree:
                self.fail(f"primary-advantage tests {side} log ran on another tree")
            json_value = side_map.get("json")
            if not isinstance(json_value, str) or not json_value:
                self.fail(f"primary-advantage tests {side} holds no JSON report path")
                return
            json_text = _read_text(REPO_ROOT / json_value)
            if json_text is None:
                self.fail(f"primary-advantage tests {side} JSON report is missing: {json_value}")
                return
            assert json_text is not None
            try:
                titles, json_failing = _vitest_json_sets(json_text)
            except ValueError as exc:
                self.fail(f"primary-advantage tests {side} JSON report is broken: {exc}")
                raise AssertionError("unreachable")
            log_failing = {
                _normalize_failure_name(name) for name in _fail_line_names(log_text)
            }
            failing = {
                _normalize_failure_name(name) for name in json_failing
            } | log_failing
            counts = _vitest_counts(log_text)
            if counts is None:
                self.fail(f"primary-advantage tests {side} log holds no count lines")
                continue
            assert counts is not None
            test_failing = {name for name in failing if not name.endswith(" ::")}
            if counts.get("tests_failed", -1) != len(test_failing):
                self.fail(f"primary-advantage tests {side} failed count differs from its names")
            if counts.get("tests_passed", 0) < 1:
                self.fail(f"primary-advantage tests {side} passes no test")
            recorded = side_map.get("failing", [])
            if not isinstance(recorded, list):
                self.fail(f"primary-advantage tests {side} failing names are not a list")
            assert isinstance(recorded, list)
            parsed = {
                _normalize_failure_name(name)
                for name in recorded
                if isinstance(name, str)
            }
            if failing != parsed:
                self.fail(f"primary-advantage tests {side} failing set differs from its JSON and FAIL lines")
            if side == "control":
                failing_control = failing
                passed_control = titles
            else:
                failing_candidate = failing
                passed_candidate = titles
        assert failing_control is not None and failing_candidate is not None
        assert passed_control is not None and passed_candidate is not None
        leaver = sorted(failing_candidate - failing_control)
        if leaver:
            self.fail(f"BE-P7-3 candidate leaves the control set: {leaver[0]}")
        for side, failing in (("control", failing_control), ("candidate", failing_candidate)):
            outside = sorted(name for name in failing if not _be_allowed(name, PR_BE))
            if outside:
                self.fail(f"BE-P7-3 {side} failing name is outside the allowance: {outside[0]}")
        for side, failing in (("control", failing_control), ("candidate", failing_candidate)):
            text = tests_logs.get(side)
            if text is None:
                self.fail(f"primary-advantage tests holds no {side} log")
                continue
            for name in failing:
                file_part, _title = _failure_name_parts(name)
                ident = next((i for f, _, i in PR_BE if f == file_part), None)
                if ident is None:
                    self.fail(f"BE-P7-3 failing name is outside the allowance: {name}")
                    continue
                if ident not in text:
                    self.fail(f"BE-P7-3 {side} log names no identifier for {file_part}")
        if passed_control != passed_candidate:
            self.fail("primary-advantage passed sets differ between the trees")
        if not passed_candidate:
            self.fail("primary-advantage candidate passes no test")

    def test_pr_build(self) -> None:
        """The control Next build uses the tree compiler with a cold, clean tree."""
        record = _load_record(self)
        app = _load_pr_app(self, record)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        docker_text = _read_text(cand / "apps" / "primary-advantage" / "Dockerfile")
        if docker_text is None:
            self.fail("candidate Dockerfile is missing: apps/primary-advantage")
        assert docker_text is not None
        docker_args = _docker_arg_names(docker_text)
        if "NEXT_PUBLIC_STORAGE_BUCKET_NAME" not in docker_args:
            self.fail("Dockerfile names no storage bucket build argument")
        manifest_text = _read_text(cand / "apps" / "primary-advantage" / "package.json")
        if manifest_text is None:
            self.fail("candidate manifest is missing: apps/primary-advantage/package.json")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except ValueError:
            self.fail("candidate manifest does not parse: apps/primary-advantage/package.json")
            raise AssertionError("unreachable")
        assert isinstance(manifest, dict)
        build_script = manifest.get("scripts", {}).get("build", "") if isinstance(manifest.get("scripts"), dict) else ""
        if not isinstance(build_script, str) or not build_script.startswith("NODE_OPTIONS=--max-old-space-size=4096 next build"):
            self.fail("candidate build script loses the NODE_OPTIONS merge")
        prebuild = _gate_entries(self, record, "P7.5-prebuild", exact=("P7.5-prebuild-control", "P7.5-prebuild-candidate"))
        for side, tree in (("control", ctrl), ("candidate", cand_dir)):
            seen = False
            for gate in prebuild:
                text = _gate_log(self, gate, "")
                if _labeled_line_value(text, "TREE_DIR=") != tree:
                    continue
                seen = True
                if _labeled_int(text, "PREBUILD_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} prebuild exits non-zero")
                if _labeled_int(text, "PREBUILD_SCRIPT_RAN=") not in (0, 1):
                    self.fail(f"gate {gate.get('id')} prebuild names no script run line")
                if _labeled_int(text, "PREBUILD_SCRIPT_RAN=") == 1 and _labeled_int(text, "SYNC_ASSETS_EXIT=") != 0:
                    self.fail(f"gate {gate.get('id')} sync assets did not exit 0")
            if not seen:
                self.fail(f"P7.5-prebuild holds no {side} gate")
        builds = _gate_entries(self, record, "P7.5-build", exact=("P7.5-build-control",))
        seen_build = False
        for gate in builds:
            text = _gate_log(self, gate, str(ctrl))
            seen_build = True
            if _labeled_int(text, "BUILD_EXIT=") != 0:
                self.fail(f"gate {gate.get('id')} build exits non-zero")
            if (_labeled_int(text, "BUILD_TSC_SPAWNS=") or 0) < 1:
                self.fail(f"gate {gate.get('id')} build spawns no tsc")
            try:
                expected_argv1, tree_tsc = _expected_tsc_argv1(Path(ctrl), "apps/primary-advantage")
            except ValueError as exc:
                self.fail(f"the control expected spawn could not be computed: {exc}")
                continue
            if _labeled_line_value(text, "BUILD_TSC_ARGV1=") != expected_argv1:
                self.fail(f"gate {gate.get('id')} build spawns another tsc")
            if _labeled_line_value(text, "BUILD_TSC_PKG_VERSION=") != tree_tsc:
                self.fail(f"gate {gate.get('id')} build names another version")
            if _labeled_int(text, "BUILD_TS_API_REQUESTS=") != 0:
                self.fail(f"gate {gate.get('id')} build requests another compiler")
            if "Finished TypeScript" not in text:
                self.fail(f"gate {gate.get('id')} build never finishes type checking")
            if "Skipping validation of types" in text:
                self.fail(f"gate {gate.get('id')} build skips validation")
            if _labeled_int(text, "COLD_STATE=") != 1:
                self.fail(f"gate {gate.get('id')} build runs on a warm tree")
            if _labeled_int(text, "TREE_CLEAN_BEFORE=") != 1:
                self.fail(f"gate {gate.get('id')} build starts on a dirty tree")
            if _labeled_int(text, "TRACKED_DRIFT=") != 0:
                self.fail(f"gate {gate.get('id')} build drifts tracked files")
            if _labeled_int(text, "NEXT_ENV_RESTORED=") is None:
                self.fail(f"gate {gate.get('id')} build names no restore line")
            current_names = _labeled_line_value(text, "BUILD_ENV_NAMES=")
            if current_names is None:
                self.fail(f"gate {gate.get('id')} build names no env names")
                continue
            env_names = [n.strip() for n in current_names.split(",") if n.strip()]
            want = ["NODE_ENV", "NEXT_TELEMETRY_DISABLED"] + docker_args
            missing = [n for n in want if n not in env_names]
            if missing:
                self.fail(f"gate {gate.get('id')} build env names miss {missing[0]}")
            extra = [n for n in env_names if n not in want]
            if extra:
                self.fail(f"gate {gate.get('id')} build env adds {extra[0]}")
        if not seen_build:
            self.fail("P7.5-build holds no control gate")
        # The candidate build proof lives in the Cloud Build log (Stage B);
        # no local candidate build runs on this machine.
        if app.get("reaches_tutorial") is not True:
            self.fail("primary reaches_tutorial is not true")
        if "apps/primary-advantage" not in _tutorial_consumers(cand):
            self.fail("primary-advantage is missing from the consumer closure")

    def test_pr_oxc_dist(self) -> None:
        """The dist probe loads oxc-parser from the app folder."""
        record = _load_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        found = False
        for gate in _gate_entries(self, record, "P7.5-oxc", exact=("P7.5-oxc-candidate",)):
            text = _gate_log(self, gate, str(cand))
            found = True
            if _labeled_line_value(text, "DIST_CHECKER_IMPORT=") != "oxc-parser":
                self.fail(f"gate {gate.get('id')} dist loads another checker")
            if _labeled_int(text, "DIST_LOAD_OK=") != 1:
                self.fail(f"gate {gate.get('id')} dist load fails")
            resolved = _labeled_line_value(text, "OXC_RESOLVED=")
            if not resolved or not resolved.startswith(str(cand)):
                self.fail(f"gate {gate.get('id')} resolves oxc outside the tree")
        if not found:
            self.fail("P7.5-oxc holds no candidate gate")

    def test_pr_config_edit(self) -> None:
        """C1 leaves the config alone, and the G7.4 commit makes one G7.4 edit."""
        record = _load_record(self)
        app = _load_pr_app(self, record)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        try:
            commits = _task_commits(cand, record, "P7.5")
        except ValueError as exc:
            self.fail(f"the app record names no P7.5 task commit: {exc}")
            return
        if len(commits) != 2:
            self.fail(
                f"the app record names {len(commits)} P7.5 task commits, "
                "and the rule is C1 and the G7.4 commit"
            )
        sides: list[tuple[list[str], list[str]]] = []
        for commit in commits:
            try:
                parent = _parent_commit(cand, commit)
            except ValueError as exc:
                self.fail(str(exc))
                return
            code, diff = _tree_git(cand, ["diff", parent, commit, "--", CLOUD_G74_PATH])
            if code != 0:
                self.fail("the P7.5 config diff could not be read")
            added: list[str] = []
            removed: list[str] = []
            for add_lines, rem_lines in _patch_file_hunks(diff).values():
                added.extend(add_lines)
                removed.extend(rem_lines)
            sides.append((added, removed))
        c1_added, c1_removed = sides[0]
        if [line for line in c1_added + c1_removed if line.strip()]:
            self.fail("the P7.5 commit C1 changes the config")
        added, removed = sides[1]
        changed = [line for line in added + removed if line.strip()]
        if not changed:
            self.fail("the G7.4 commit leaves the config unchanged")
        if not _g74_edit_ok(added, removed):
            self.fail(f"the G7.4 config edit is not one G7.4 form: {changed[0]}")
        if app.get("config") in (None, "", "none"):
            self.fail("the G7.4 config changed but the record says none")

    def test_pr_consumers_closed(self) -> None:
        """The record lists the 8 consumer apps with dist probe results."""
        record = _load_record(self)
        app = _load_pr_app(self, record)
        consumers = app.get("consumers")
        if not isinstance(consumers, list):
            self.fail("primary-advantage apps entry holds no consumers list")
            return
        assert isinstance(consumers, list)
        expected = {
            "apps/advantage-games",
            "apps/codecamp-advantage",
            "apps/marketing",
            "apps/primary-advantage",
            "apps/reading-advantage",
            "apps/sales-advantage",
            "apps/science-advantage",
            "apps/workbooks",
        }
        if {c.get("app") for c in consumers if isinstance(c, dict)} != expected:
            self.fail("the consumer list is not the 8 workspace apps")
        recomputed = _tutorial_consumers(_ctrl_dir())
        if {c.get("app") for c in consumers if isinstance(c, dict)} != recomputed:
            self.fail("the consumer list differs from the recompute")
        for entry in consumers:
            if not isinstance(entry, dict):
                self.fail("a consumer entry is not a map")
                continue
            assert isinstance(entry, dict)
            if entry.get("dist_import") != "oxc-parser":
                self.fail(f"consumer {entry.get('app')} dist loads another checker")
            if entry.get("dist_load") != 1:
                self.fail(f"consumer {entry.get('app')} dist load fails")

    def test_pr_res(self) -> None:
        """typescript and oxc-parser resolve inside the tree at exact versions."""
        record = _load_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = _ctrl_dir()
        for tree, expected in ((cand, "7.0.2"), (ctrl, "5.9.3")):
            resolved = _node_resolve_path(tree / "apps" / "primary-advantage", "typescript")
            if resolved is None:
                self.fail(f"typescript does not resolve from apps/primary-advantage on {tree}")
                continue
            assert resolved is not None
            if not resolved.startswith(str(tree)):
                self.fail(f"typescript resolves outside the tree: {resolved}")
            if _node_package_version(resolved) != expected:
                self.fail(f"the app resolves another TypeScript than {expected}")
        resolved = _node_resolve_path(cand / "apps" / "primary-advantage", "oxc-parser")
        if resolved is None:
            self.fail("oxc-parser does not resolve from apps/primary-advantage")
        else:
            if not resolved.startswith(str(cand)):
                self.fail(f"oxc-parser resolves outside the tree: {resolved}")
            if _node_package_version(resolved) != "0.148.0":
                self.fail("the app resolves another oxc-parser than 0.148.0")
        for tree in (cand, ctrl):
            for manifest_path in (tree / "apps" / "primary-advantage").rglob("package.json"):
                if "node_modules" not in manifest_path.parts:
                    continue
                rel = manifest_path.parent.relative_to(tree / "apps" / "primary-advantage")
                if rel.parts and rel.parts[0] == "node_modules" and manifest_path.parent.name == "typescript":
                    self.fail(f"a TypeScript copy sits below the app: {rel}")
        entries = _gate_entries(self, record, "P7.5-res", exact=("P7.5-res-control", "P7.5-res-candidate"))
        for side, tree in (("control", str(ctrl)), ("candidate", str(cand))):
            seen = False
            for gate in entries:
                text = _gate_log(self, gate, "")
                if _labeled_line_value(text, "TREE_DIR=") != tree:
                    continue
                seen = True
                want = "5.9.3" if side == "control" else "7.0.2"
                if _labeled_line_value(text, "RESOLVED_typescript_primary-advantage=") != want:
                    self.fail(f"gate {gate.get('id')} resolves another TypeScript")
                if _labeled_line_value(text, "RESOLVED_oxc-parser_primary-advantage=") != "0.148.0":
                    self.fail(f"gate {gate.get('id')} resolves another oxc-parser")
            if not seen:
                self.fail(f"P7.5-res holds no {side} gate")


def _docker_base_image(docker_text: str) -> str | None:
    """Read the base image of a Dockerfile.

    Args:
        docker_text: The Dockerfile text.

    Returns:
        The image name, or None when the file holds no FROM line.
    """
    for line in docker_text.splitlines():
        match = re.match(r"^\s*FROM\s+(\S+)", line, re.IGNORECASE)
        if match:
            return match.group(1)
    return None


def _ignore_translate(pattern: str) -> str:
    """Translate one ignore pattern into a regular expression body.

    Args:
        pattern: The pattern without its trailing slash.

    Returns:
        The regular expression body.
    """
    out: list[str] = []
    index = 0
    size = len(pattern)
    while index < size:
        char = pattern[index]
        if char == "*":
            if pattern[index:index + 3] == "**/":
                out.append("(?:.*/)?")
                index += 3
                continue
            if pattern[index:index + 2] == "**":
                out.append(".*")
                index += 2
                continue
            out.append("[^/]*")
            index += 1
            continue
        if char == "?":
            out.append("[^/]")
            index += 1
            continue
        if char == "[":
            end = index + 1
            if end < size and pattern[end] in "!^":
                end += 1
            if end < size and pattern[end] == "]":
                end += 1
            while end < size and pattern[end] != "]":
                end += 1
            if end >= size:
                out.append(re.escape(char))
                index += 1
                continue
            body = pattern[index + 1:end]
            if body.startswith("!"):
                body = "^" + body[1:]
            out.append("[" + body + "]")
            index = end + 1
            continue
        out.append(re.escape(char))
        index += 1
    return "".join(out)


def _ignore_rules(text: str, base: str) -> list[tuple[str, bool, str]]:
    """Read the ignore rules of one file.

    Args:
        text: The ignore file text.
        base: The directory the patterns are relative to.

    Returns:
        The (base, negated, pattern) triples, in file order.
    """
    rules: list[tuple[str, bool, str]] = []
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        negated = False
        pattern = line
        if pattern.startswith("!"):
            negated = True
            pattern = pattern[1:]
        if pattern.startswith("\\"):
            pattern = pattern[1:]
        if not pattern:
            continue
        rules.append((base, negated, pattern))
    return rules


def _cloud_commit_rules(
    test: unittest.TestCase, cand: Path, commit: str
) -> list[tuple[str, bool, str]]:
    """Expand the include directives of the root ignore file at a commit.

    An include target is a file of the root folder, read from the same
    commit. The rules of the included file keep the position of the
    directive, so a later negation still wins.

    Args:
        test: The calling test case.
        cand: The Phase 7 candidate tree.
        commit: The Cloud Build source commit id.

    Returns:
        The effective rule list, in order.
    """
    rules: list[tuple[str, bool, str]] = []
    for raw in _cloud_ignore_text(test, cand, commit).splitlines():
        line = raw.strip()
        if line.startswith(CLOUD_INCLUDE_PREFIX):
            target = line[len(CLOUD_INCLUDE_PREFIX):].strip()
            if not target:
                continue
            code, body = _tree_git(cand, ["show", f"{commit}:{target}"])
            if code != 0:
                test.fail(f"the include target is missing at the Cloud Build source commit: {target}")
            rules.extend(_ignore_rules(body, ""))
            continue
        rules.extend(_ignore_rules(line, ""))
    return rules


def _compile_rules(
    rules: list[tuple[str, bool, str]]
) -> list[tuple[str, bool, re.Pattern[str], str]]:
    """Compile the ignore rules into matchers with a literal pre-filter.

    Args:
        rules: The rule list.

    Returns:
        The (base, negated, regex, literal) tuples.
    """
    compiled: list[tuple[str, bool, re.Pattern[str], str]] = []
    for base, negated, pattern in rules:
        body = pattern.rstrip("/")
        if not body:
            continue
        regex = _ignore_translate(body)
        if "/" in body:
            full = f"^{regex}(?:/.*)?$"
        else:
            full = f"^(?:.*/)?{regex}(?:/.*)?$"
        literal = ""
        for char in body:
            if char in "*?[":
                break
            literal += char
        literal = literal.rstrip("/")
        compiled.append((base, negated, re.compile(full), literal))
    return compiled


def _is_ignored(
    compiled: list[tuple[str, bool, re.Pattern[str], str]],
    path: str,
    cache: dict[str, bool] | None = None,
) -> bool:
    """Return True when the rules drop the path.

    The last matching rule of one component decides that component. A
    component that the rules drop drops everything below it: a later negation
    cannot bring a file back out of a dropped folder, as in git and gcloud.

    Args:
        compiled: The compiled rule list.
        path: The repo relative path.
        cache: The component decision cache, when the caller keeps one.

    Returns:
        True when the path is dropped.
    """
    parts = path.split("/")
    for depth in range(1, len(parts) + 1):
        sub = "/".join(parts[:depth])
        decision = cache.get(sub) if cache is not None else None
        if decision is None:
            decision = False
            for base, negated, regex, literal in reversed(compiled):
                rel = sub
                if base:
                    if not sub.startswith(base + "/"):
                        continue
                    rel = sub[len(base) + 1:]
                if literal and literal not in rel:
                    continue
                if regex.match(rel):
                    decision = not negated
                    break
            if cache is not None:
                cache[sub] = decision
        if decision:
            return True
    return False


def _pattern_covered(nested: str, directory: str, patterns: list[str]) -> bool:
    """Return True when the p75 patterns cover one rule of a nested ignore file.

    A rule is written out when a p75 pattern with the same negation equals the
    rule with the folder prefix: `<folder>/<rule>` or `<folder>/**/<rule>`.
    A positive rule is also covered by the global form `**/<rule>`.

    Args:
        nested: The rule of the nested ignore file.
        directory: The folder of the nested ignore file, relative to the root.
        patterns: The p75 patterns.

    Returns:
        True when a p75 pattern covers the nested rule.
    """
    negated = nested.startswith("!")
    body = nested[1:] if negated else nested
    normalized = body.strip().lstrip("/").rstrip("/")
    if not normalized:
        return True
    wanted = {f"{directory}/{normalized}", f"{directory}/**/{normalized}"}
    if not negated:
        wanted.add(f"**/{normalized}")
    for pattern in patterns:
        if pattern.startswith("!") != negated:
            continue
        candidate = (pattern[1:] if negated else pattern).strip().lstrip("/").rstrip("/")
        if candidate in wanted:
            return True
    return False


def _cloud_tracked_paths(cand: Path, commit: str) -> list[str]:
    """List the tracked paths of a commit.

    The names come from `ls-tree -z`, so a non-ASCII name is not quoted.

    Args:
        cand: The Phase 7 candidate tree.
        commit: The commit id.

    Returns:
        The tracked paths, in file order.
    """
    code, raw = _tree_git_bytes(cand, ["ls-tree", "-r", "-z", "--name-only", commit])
    if code != 0:
        raise ValueError("the tracked file list could not be read")
    names = raw.decode("utf-8", "surrogateescape").split("\0")
    return [name for name in names if name]


def _cloud_upload_listing(test: unittest.TestCase) -> tuple[int, int, list[str]]:
    """Read the recorded upload listing of the P7.5 Cloud Build.

    The log holds the labels `UPLOAD_FILES` and `UPLOAD_BYTES`, and one
    uploaded path per line.

    Args:
        test: The calling test case.

    Returns:
        The file count, the byte count, and the uploaded paths.
    """
    path = REPO_ROOT / CLOUD_UPLOAD_LIST_REL
    text = _read_text(path)
    if text is None:
        test.fail(f"the upload listing log is missing: {path}")
    assert text is not None
    files: int | None = None
    size: int | None = None
    paths: list[str] = []
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.startswith("UPLOAD_FILES="):
            files = _labeled_int(text, "UPLOAD_FILES=")
            continue
        if line.startswith("UPLOAD_BYTES="):
            size = _labeled_int(text, "UPLOAD_BYTES=")
            continue
        paths.append(line)
    if files is None:
        test.fail("the upload listing log holds no UPLOAD_FILES label")
    if size is None:
        test.fail("the upload listing log holds no UPLOAD_BYTES label")
    assert files is not None and size is not None
    return files, size, paths


def _cloud_denied_upload_path(path: str) -> str | None:
    """Return the denied component of an uploaded path, or None.

    Args:
        path: The repo relative path.

    Returns:
        The denied component, or None when the path holds none.
    """
    for part in path.split("/"):
        if part in CLOUD_UPLOAD_DENY_NAMES:
            return part
        if part == ".env" or part.startswith(".env."):
            return part
    return None


class P7PrimaryCloudConfigTests(unittest.TestCase):
    """The P7.5 Cloud Build config and the evidence tooling commit (Stage A)."""

    def test_cloud_config_contract(self) -> None:
        """The build config holds the image, the step order, the options, and no deploy."""
        _record, _fix, _evidence = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        commit = _cloud_source(self, cand)
        text = _cloud_c2_text(self, cand, commit, CLOUD_CONFIG_NAME)
        images = _yaml_step_images(text)
        if not images:
            self.fail("the Cloud Build config holds no step")
        for image in images:
            if image != CLOUD_IMAGE:
                self.fail(f"the Cloud Build config uses another image: {image}")
        docker_text = _read_text(cand / "apps" / "primary-advantage" / "Dockerfile")
        if docker_text is None:
            self.fail("candidate Dockerfile is missing: apps/primary-advantage")
        assert docker_text is not None
        base_image = _docker_base_image(docker_text)
        if base_image != CLOUD_IMAGE:
            self.fail(f"the Dockerfile builder base is another image: {base_image}")
        subs = _yaml_substitutions(text)
        for name, default in subs.items():
            if not default:
                self.fail(f"the Cloud Build substitution has no default: {name}")
        allowed = set(CLOUD_BUILTIN_SUBSTITUTIONS) | set(subs)
        for name in _cloud_substitution_refs(text):
            if name not in allowed:
                self.fail(f"the Cloud Build config holds an undeclared substitution: {name}")
        if subs != CLOUD_SUBSTITUTIONS:
            self.fail(f"the Cloud Build substitutions differ: {subs}")
        if _yaml_option(text, "machineType") != CLOUD_MACHINE_TYPE:
            self.fail("the Cloud Build machineType is another value")
        if _yaml_option(text, "logging") != CLOUD_LOGGING:
            self.fail("the Cloud Build logging is another value")
        if _yaml_option(text, "timeout") != CLOUD_TIMEOUT:
            self.fail("the Cloud Build timeout is another value")
        for key in _yaml_keys(text):
            if key in CLOUD_FORBIDDEN_KEYS:
                self.fail(f"the Cloud Build config holds the forbidden key: {key}")
        lowered = text.lower()
        for word in CLOUD_FORBIDDEN_WORDS:
            if word in lowered:
                self.fail(f"the Cloud Build config holds the forbidden word: {word}")
        for word in CLOUD_SECRET_WORDS:
            if word in lowered:
                self.fail(f"the Cloud Build config holds a secret value: {word}")
        for label in CLOUD_CONFIG_LABELS:
            if not re.search(
                rf"(?<![A-Za-z0-9_]){re.escape(label)}(?![A-Za-z0-9_])", text
            ):
                self.fail(f"the Cloud Build config prints no {label} label")
        previous = -1
        for group in CLOUD_STEP_MARKERS:
            positions = []
            for marker in group:
                position = text.find(marker)
                if position < 0:
                    self.fail(f"the Cloud Build config holds no step marker: {marker}")
                positions.append(position)
            if max(positions) <= previous:
                self.fail("the Cloud Build steps run in another order")
            previous = max(positions)
        if "exec next build" not in text:
            self.fail("the Cloud Build config runs another build command")
        if (
            "--max-old-space-size=4096" not in text
            and "scripts.build" not in text
        ):
            self.fail("the Cloud Build config takes no inline NODE_OPTIONS value")
        if f"{CLOUD_DIR_REL}/{CLOUD_PROBE_NAME}" not in text:
            self.fail("the Cloud Build config loads no build probe")
        for name in ("NODE_ENV=production", "NEXT_TELEMETRY_DISABLED=1", CLOUD_BUCKET_NAME):
            if name not in text:
                self.fail(f"the Cloud Build config sets no {name}")

    def test_cloud_ignore_file(self) -> None:
        """The root ignore file keeps the p75 folder, and the root .gcloudignore stays unchanged."""
        record, _fix, _evidence = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        commit = _cloud_source(self, cand)
        text = _cloud_ignore_text(self, cand, commit)
        lines = [line.strip() for line in text.splitlines()]
        code, _old = _tree_git(cand, ["cat-file", "-e", f"{commit}:{CLOUD_OLD_IGNORE_REL}"])
        if code == 0:
            self.fail(f"the old p75 ignore file still exists: {CLOUD_OLD_IGNORE_REL}")
        for exact in CLOUD_IGNORE_EXACT:
            if exact not in lines:
                self.fail(f"the p75 ignore file holds no {exact} line")
        root_text = _read_text(REPO_ROOT / ".gcloudignore")
        if root_text is None:
            self.fail("the root .gcloudignore is missing")
        assert root_text is not None
        for line in root_text.splitlines():
            stripped = line.strip()
            if not stripped.lstrip("!").startswith("apps/"):
                continue
            if stripped not in lines:
                self.fail(f"the p75 ignore file drops the app allowlist line: {stripped}")
        for line in lines:
            if not line or line.startswith("#") or line.startswith("!"):
                continue
            if line in CLOUD_IGNORE_DROPS:
                self.fail(f"the p75 ignore file drops the p75 folder: {line}")
        includes = [line for line in lines if line.startswith(CLOUD_INCLUDE_PREFIX)]
        if includes != [CLOUD_INCLUDE_GITIGNORE]:
            self.fail(f"the p75 ignore file holds another include list: {includes}")
        base = record.get("candidate", {}).get("base_commit")
        if not isinstance(base, str) or not re.fullmatch(r"[0-9a-f]{40}", base):
            self.fail("app record names no candidate base commit")
        assert isinstance(base, str)
        code, base_root = _tree_git(cand, ["show", f"{base}:.gcloudignore"])
        self.assertEqual(code, 0, "the candidate base .gcloudignore could not be read")
        code, commit_root = _tree_git(cand, ["show", f"{commit}:.gcloudignore"])
        self.assertEqual(code, 0, "the build source .gcloudignore could not be read")
        if base_root != commit_root:
            self.fail("the root .gcloudignore changed in the candidate")
        if root_text != commit_root:
            self.fail("the root .gcloudignore differs from the role tree")

    def test_cloud_tooling_commit_scope(self) -> None:
        """The evidence commits form one chain after C1 and hold the four net paths.

        The G7.4 commit follows the last evidence commit and is the HEAD. It
        changes `next.config.ts` and may edit `p75/cloudbuild-p75.yaml`, and
        nothing else. The net tooling diff from C1 to the HEAD is still the
        four tooling paths.
        """
        record, fix, commit = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        chain = _cloud_chain(self, record)
        code, listed = _tree_git(cand, ["rev-list", "--reverse", f"{fix}..{commit}"])
        if code != 0:
            self.fail("the evidence commit list could not be read")
        actual = [line.strip() for line in listed.splitlines() if line.strip()]
        if actual != [item for item, _paths in chain]:
            self.fail(f"the record names another evidence commit list than the tree: {actual}")
        code, parent = _tree_git(cand, ["rev-parse", f"{chain[0][0]}^"])
        self.assertEqual(code, 0, "the first evidence commit parent could not be read")
        if parent.strip() != fix:
            self.fail("the first evidence commit is not the child of C1")
        _cloud_g74(self, record, cand, chain)
        allowed = set(CLOUD_FILE_PATHS) | {CLOUD_OLD_IGNORE_REL}
        for item, recorded in chain:
            code, output = _tree_git(
                cand, ["diff-tree", "--no-commit-id", "--name-only", "-r", item]
            )
            if code != 0:
                self.fail(f"the path list of the evidence commit {item} could not be read")
            touched = sorted(line.strip() for line in output.splitlines() if line.strip())
            if touched != sorted(recorded):
                self.fail(f"the record names another path list for {item}: {touched}")
            for path in touched:
                if path not in allowed:
                    self.fail(f"the evidence commit {item} touches another path: {path}")
        code, output = _tree_git(cand, ["diff", "--name-only", fix, commit])
        if code != 0:
            self.fail("the evidence path list could not be read")
        paths = sorted(line.strip() for line in output.splitlines() if line.strip())
        if paths != sorted(CLOUD_FILE_PATHS):
            self.fail(f"the evidence diff holds another path list: {paths}")
        code, output = _tree_git(cand, ["diff", "--name-only", commit, "HEAD"])
        if code != 0:
            self.fail("the G7.4 path list could not be read")
        paths = sorted(line.strip() for line in output.splitlines() if line.strip())
        if paths not in ([CLOUD_G74_PATH], sorted([CLOUD_G74_PATH, CLOUD_G74_TOOLING_PATH])):
            self.fail(f"the diff after the last evidence commit holds another path list: {paths}")
        code, output = _tree_git(
            cand, ["diff", "--name-only", fix, "HEAD", "--", *CLOUD_TOOLING_ONLY]
        )
        if code != 0:
            self.fail("the tooling path list could not be read")
        paths = sorted(line.strip() for line in output.splitlines() if line.strip())
        if paths != sorted(CLOUD_FILE_PATHS):
            self.fail(f"the tooling diff at the build source holds another path list: {paths}")
        code, status = _tree_git(cand, ["status", "--porcelain"])
        if code != 0:
            self.fail("the candidate status could not be read")
        if status.strip():
            self.fail(f"the candidate tree is not clean: {status.strip().splitlines()[0]}")

    def test_cloud_probe_copies(self) -> None:
        """The two evidence scripts equal the role branch scripts byte for byte."""
        _record, _fix, _evidence = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        commit = _cloud_source(self, cand)
        for name in (CLOUD_PROBE_NAME, CLOUD_SUMMARY_NAME):
            copied = _cloud_c2_bytes(self, cand, commit, name)
            role_path = REPO_ROOT / CLOUD_ROLE_SCRIPTS_REL / name
            try:
                original = role_path.read_bytes()
            except OSError:
                self.fail(f"the role branch script is missing: {name}")
                raise AssertionError("unreachable")
            if copied != original:
                self.fail(f"the evidence copy of {name} differs from the role branch script")

    def test_cloud_patch_exports(self) -> None:
        """The two patch exports equal the git output of the candidate tree.

        `P7-all.patch` is the product diff from the base to the last task
        commit (the G7.4 commit) without the tooling paths. The tooling patch
        is the net diff of the tooling paths only, from C1 to the Cloud Build
        source commit (the G7.4 commit), so it equals the build source.
        """
        record, fix, _evidence = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        g74 = _cloud_g74(self, record, cand, _cloud_chain(self, record))
        base = record.get("candidate", {}).get("base_commit")
        if not isinstance(base, str) or not re.fullmatch(r"[0-9a-f]{40}", base):
            self.fail("app record names no candidate base commit")
        assert isinstance(base, str)
        patches = REPO_ROOT / EVIDENCE7_REL / "patches"
        code, all_diff = _tree_git(
            cand, ["diff", base, g74, "--", ".", *CLOUD_TOOLING_EXCLUDES]
        )
        if code != 0:
            self.fail("the P7-all diff could not be read")
        expected_all = _read_text(patches / CLOUD_PATCH_ALL_NAME)
        if expected_all is None:
            self.fail(f"the patch export is missing: {CLOUD_PATCH_ALL_NAME}")
        assert expected_all is not None
        if expected_all != all_diff:
            self.fail("the P7-all patch differs from the git diff of the base to the G7.4 commit without the tooling files")
        for header in re.findall(r"(?m)^diff --git a/(\S+) b/", expected_all):
            if header == CLOUD_IGNORE_NAME or header.startswith(CLOUD_DIR_REL + "/"):
                self.fail(f"the P7-all patch holds a tooling file: {header}")
        code, tooling = _tree_git(cand, ["diff", fix, g74, "--", *CLOUD_TOOLING_ONLY])
        if code != 0:
            self.fail("the tooling patch could not be read")
        expected_tooling = _read_text(patches / CLOUD_PATCH_TOOLING_NAME)
        if expected_tooling is None:
            self.fail(f"the patch export is missing: {CLOUD_PATCH_TOOLING_NAME}")
        assert expected_tooling is not None
        if expected_tooling != tooling:
            self.fail("the tooling patch differs from the git diff of the tooling paths from C1 to the G7.4 commit")

    def test_cloud_ignore_includes(self) -> None:
        """The ignore file includes the root .gitignore and writes out every nested one."""
        _record, _fix, _evidence = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        commit = _cloud_source(self, cand)
        text = _cloud_ignore_text(self, cand, commit)
        lines = [line.strip() for line in text.splitlines()]
        if CLOUD_INCLUDE_GITIGNORE not in lines:
            self.fail("the p75 ignore file includes no .gitignore")
        patterns = [line for line in lines if line and not line.startswith("#")]
        tracked = _cloud_tracked_paths(cand, commit)
        nested = [path for path in tracked if path.endswith("/.gitignore")]
        if not nested:
            self.fail("the candidate tree holds no nested .gitignore")
        for path in nested:
            directory = path[: -len("/.gitignore")]
            code, body = _tree_git(cand, ["show", f"{commit}:{path}"])
            self.assertEqual(code, 0, f"the nested ignore file could not be read: {path}")
            for rule in body.splitlines():
                stripped = rule.strip()
                if not stripped or stripped.startswith("#"):
                    continue
                if not _pattern_covered(stripped, directory, patterns):
                    self.fail(f"the p75 ignore file does not cover {path}: {stripped}")

    def test_cloud_upload_listing(self) -> None:
        """The upload listing equals the tracked files that the root ignore file keeps."""
        _record, _fix, _evidence = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        commit = _cloud_source(self, cand)
        files, _size, paths = _cloud_upload_listing(self)
        if files < 1:
            self.fail("the upload listing holds no file")
        if files != len(paths):
            self.fail("the upload file count differs from the listed paths")
        if len(set(paths)) != len(paths):
            self.fail("the upload listing holds a path twice")
        tracked_list = _cloud_tracked_paths(cand, commit)
        tracked = set(tracked_list)
        for path in paths:
            if path not in tracked:
                self.fail(f"the upload listing holds an untracked path: {path}")
        rules = _compile_rules(_cloud_commit_rules(self, cand, commit))
        cache: dict[str, bool] = {}
        for path in paths:
            if _is_ignored(rules, path, cache):
                self.fail(f"the upload listing holds a path the ignore rules drop: {path}")
            denied = _cloud_denied_upload_path(path)
            if denied is not None:
                self.fail(f"the upload listing holds a denied path part: {denied}")
        listed = set(paths)
        for path in tracked_list:
            if path not in listed and not _is_ignored(rules, path, cache):
                self.fail(f"the upload listing lacks a tracked path the ignore rules keep: {path}")
        for name in (CLOUD_CONFIG_NAME, CLOUD_PROBE_NAME, CLOUD_SUMMARY_NAME):
            if f"{CLOUD_DIR_REL}/{name}" not in paths:
                self.fail(f"the upload listing holds no {name}")

    def test_cloud_upload_size(self) -> None:
        """The upload stays under the size bound and under the tracked file count."""
        _record, _fix, _evidence = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        commit = _cloud_source(self, cand)
        files, size, _paths = _cloud_upload_listing(self)
        if size >= CLOUD_UPLOAD_MAX_BYTES:
            self.fail(f"the upload is too large: {size} bytes")
        tracked = _cloud_tracked_paths(cand, commit)
        if files >= len(tracked):
            self.fail("the upload holds every tracked file")

    def test_cloud_frozen_install(self) -> None:
        """The frozen install passes on a copy of the upload listing."""
        record = _load_record(self)
        gates = _gate_entries(self, record, "P7.5-cloud", exact=("P7.5-cloud-frozen",))
        found = False
        for gate in gates:
            text = _gate_log(self, gate, "")
            found = True
            if _labeled_int(text, "FROZEN_EXIT=") != 0:
                self.fail("the P7.5-cloud-frozen install exits non-zero")
            if CLOUD_UPLOAD_LIST_NAME not in text:
                self.fail("the P7.5-cloud-frozen gate names no upload listing")
        if not found:
            self.fail("P7.5-cloud holds no frozen gate")

    def test_cloud_sync_no_secret(self) -> None:
        """No step of the config downloads assets with a credential or a secret."""
        _record, _fix, _evidence = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        commit = _cloud_source(self, cand)
        text = _cloud_c2_text(self, cand, commit, CLOUD_CONFIG_NAME)
        lowered = text.lower()
        for word in CLOUD_SECRET_REFERENCE_WORDS:
            if word in lowered:
                self.fail(f"the Cloud Build config references a secret: {word}")
        if "SYNC_ASSETS_EXIT=" not in text:
            self.fail("the Cloud Build config prints no SYNC_ASSETS_EXIT label")
        if "sync:3d-assets" not in text:
            self.fail("the Cloud Build config runs no asset sync")


class P7PrimaryCloudLogTests(unittest.TestCase):
    """The saved Cloud Build log of the P7.5 candidate build (Stage B)."""

    def test_cloud_log_identity(self) -> None:
        """The log names its build id, the G7.4 source commit, and the end of the run."""
        record, _fix, _evidence = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        commit = _cloud_g74(self, record, cand, _cloud_chain(self, record))
        text = _cloud_log_text(self, record)
        gates = _cloud_gate_entries(self, record)
        for gate in gates:
            if gate.get("source_commit") != commit:
                self.fail(f"gate {gate.get('id')} names another source commit than the G7.4 commit")
        build_id = _cloud_labeled_value(text, "CB_BUILD_ID=")
        if build_id is None or not re.fullmatch(
            r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", build_id
        ):
            self.fail("the Cloud Build log holds no build id")
        for gate in gates:
            if gate.get("build_id") != build_id:
                self.fail(f"gate {gate.get('id')} names another build id")
        source = _cloud_labeled_value(text, "CB_SOURCE_COMMIT=")
        if source is None or not re.fullmatch(r"[0-9a-f]{40}", source):
            self.fail("the Cloud Build log holds no source commit")
        assert source is not None
        if source != commit:
            self.fail("the Cloud Build log names another source commit than the G7.4 commit")
        code, head = _tree_git(cand, ["rev-parse", "HEAD"])
        self.assertEqual(code, 0, "the candidate HEAD could not be read")
        if source != head.strip():
            self.fail("the Cloud Build log names another source commit than the candidate head")
        if _cloud_labeled_int(text, "CB_DONE=") != 1:
            self.fail("the Cloud Build log holds no CB_DONE line")

    def test_cloud_log_compiler(self) -> None:
        """The log proves the image, the Node major, the pnpm, and the compiler."""
        record = _load_record(self)
        text = _cloud_log_text(self, record)
        if _cloud_labeled_value(text, "CB_IMAGE=") != CLOUD_IMAGE:
            self.fail("the Cloud Build log names another image")
        node = _cloud_labeled_value(text, "CB_NODE_VERSION=")
        if node is None or not re.fullmatch(r"v22\.[0-9]+\.[0-9]+", node):
            self.fail(f"the Cloud Build log names another Node version: {node}")
        if _cloud_labeled_value(text, "CB_PNPM_VERSION=") != CLOUD_PNPM_VERSION:
            self.fail("the Cloud Build log names another pnpm version")
        for label in ("CB_NPROC", "CB_MEMTOTAL_KB"):
            value = _cloud_labeled_int(text, f"{label}=")
            if value is None or value < 1:
                self.fail(f"the Cloud Build log holds no {label} value")
        if _cloud_labeled_int(text, "FROZEN_EXIT=") != 0:
            self.fail("the Cloud Build lock replay fails")
        if _cloud_labeled_value(text, "TSC_VERSION=") != f"Version {CLOUD_TSC_VERSION}":
            self.fail("the Cloud Build log proves another compiler")
        if _cloud_labeled_value(text, "RESOLVED_typescript_primary-advantage=") != CLOUD_TSC_VERSION:
            self.fail("the Cloud Build log resolves another TypeScript")
        if _cloud_labeled_value(text, "RESOLVED_oxc-parser_primary-advantage=") != CLOUD_OXC_VERSION:
            self.fail("the Cloud Build log resolves another oxc-parser")
        if _cloud_labeled_int(text, "PREBUILD_EXIT=") != 0:
            self.fail("the Cloud Build prebuild fails")
        if _cloud_labeled_value(text, "PREBUILD_TSC_VERSION=") != f"Version {CLOUD_TSC_VERSION}":
            self.fail("the Cloud Build prebuild proves another compiler")
        if _cloud_labeled_int(text, "PREBUILD_SCRIPT_RAN=") != 1:
            self.fail("the Cloud Build prebuild ran no script")
        if _cloud_labeled_int(text, "SYNC_ASSETS_EXIT=") != 0:
            self.fail("the Cloud Build asset sync fails")

    def test_cloud_log_build(self) -> None:
        """The build proof names the tree compiler, a cold tree, and a clean config."""
        record = _load_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        text = _cloud_log_text(self, record)
        if _cloud_labeled_int(text, "COLD_STATE=") != 1:
            self.fail("the Cloud Build ran on a warm tree")
        if _cloud_labeled_int(text, "BUILD_EXIT=") != 0:
            self.fail("the Cloud Build fails")
        seconds = _cloud_labeled_int(text, "BUILD_SECONDS=")
        if seconds is None or seconds >= 2400:
            self.fail("the Cloud Build hits the timeout")
        if (_cloud_labeled_int(text, "BUILD_TSC_SPAWNS=") or 0) < 1:
            self.fail("the Cloud Build spawns no tsc")
        if _cloud_labeled_int(text, "BUILD_TS_API_REQUESTS=") != 0:
            self.fail("the Cloud Build requests another compiler")
        if _cloud_labeled_value(text, "BUILD_TSC_PKG_VERSION=") != CLOUD_TSC_VERSION:
            self.fail("the Cloud Build names another compiler version")
        buildinfo = _cloud_labeled_value(text, "BUILD_BUILDINFO_VERSION=")
        if buildinfo not in (CLOUD_TSC_VERSION, "none"):
            self.fail(f"the Cloud Build names another build info version: {buildinfo}")
        if _cloud_labeled_int(text, "TSCONFIG_UNCHANGED=") != 1:
            self.fail("the Cloud Build rewrote tsconfig.json")
        if _cloud_labeled_int(text, "NEXT_ENV_PRESENT=") != 1:
            self.fail("the Cloud Build wrote no next-env.d.ts")
        try:
            expected_argv1, tree_tsc = _expected_tsc_argv1(cand, "apps/primary-advantage")
        except ValueError as exc:
            self.fail(f"the candidate expected spawn could not be computed: {exc}")
            return
        if tree_tsc != CLOUD_TSC_VERSION:
            self.fail(f"the candidate tree holds another compiler: {tree_tsc}")
        want_argv1 = expected_argv1.replace(str(cand), CLOUD_WORKSPACE, 1)
        if _cloud_labeled_value(text, "BUILD_TSC_ARGV1=") != want_argv1:
            self.fail("the Cloud Build spawns another tsc")
        manifest_text = _read_text(cand / "apps" / "primary-advantage" / "package.json")
        if manifest_text is None:
            self.fail("candidate manifest is missing: apps/primary-advantage/package.json")
        assert manifest_text is not None
        try:
            manifest = json.loads(manifest_text)
        except ValueError:
            self.fail("candidate manifest does not parse: apps/primary-advantage/package.json")
            raise AssertionError("unreachable")
        assert isinstance(manifest, dict)
        scripts = manifest.get("scripts")
        build_script = scripts.get("build", "") if isinstance(scripts, dict) else ""
        if not isinstance(build_script, str) or not build_script:
            self.fail("the candidate manifest holds no build script")
            return
        if _cloud_labeled_value(text, "BUILD_SCRIPT=") != build_script:
            self.fail("the Cloud Build names another build script")
        node_options = _cloud_labeled_value(text, "BUILD_NODE_OPTIONS=")
        if node_options is None or " --require " not in node_options:
            self.fail("the Cloud Build holds no preload merge")
        assert node_options is not None
        if node_options.split(" --require ")[0].strip() != "--max-old-space-size=4096":
            self.fail("the Cloud Build loses the inline NODE_OPTIONS value")
        if "Finished TypeScript" not in text:
            self.fail("the Cloud Build never finishes type checking")
        if "Skipping validation of types" in text:
            self.fail("the Cloud Build skips validation")
        if "Next.js 16.4.6" not in text:
            self.fail("the Cloud Build names another Next version")

    def test_cloud_log_compare(self) -> None:
        """The control and the cloud log agree on the proof and differ on the tree."""
        record = _load_record(self)
        cloud = _cloud_log_text(self, record)
        control = _control_build_log(self, record)
        cloud_names = _cloud_labeled_value(cloud, "BUILD_ENV_NAMES=")
        control_names = _labeled_line_value(control, "BUILD_ENV_NAMES=")
        if cloud_names is None or control_names is None:
            self.fail("a build log names no env names")
        if cloud_names != control_names:
            self.fail("the build env names differ between the logs")
        bucket = _cloud_labeled_value(cloud, "BUILD_ENV_VALUE_NEXT_PUBLIC_STORAGE_BUCKET_NAME=")
        if bucket != CLOUD_BUCKET_DEFAULT:
            self.fail("the Cloud Build names another bucket value")
        cmd = _labeled_line_value(control, "CMD=")
        if cmd is None or f"{CLOUD_BUCKET_NAME}={CLOUD_BUCKET_DEFAULT}" not in cmd:
            self.fail("the control gate names another bucket value")
        cloud_script = _cloud_labeled_value(cloud, "BUILD_SCRIPT=")
        control_script = _labeled_line_value(control, "BUILD_SCRIPT=")
        if cloud_script is None or cloud_script != control_script:
            self.fail("the build scripts differ between the logs")
        cloud_options = _cloud_labeled_value(cloud, "BUILD_NODE_OPTIONS=")
        control_options = _labeled_line_value(control, "BUILD_NODE_OPTIONS=")
        if cloud_options is None or control_options is None:
            self.fail("a build log names no inline options")
        assert cloud_options is not None and control_options is not None
        if cloud_options.split(" --require ")[0] != control_options.split(" --require ")[0]:
            self.fail("the inline NODE_OPTIONS differ between the logs")
        for side, text, int_of in (
            ("cloud", cloud, _cloud_labeled_int),
            ("control", control, _labeled_int),
        ):
            if "Next.js 16.4.6" not in text:
                self.fail(f"the {side} log names another Next version")
            if "Finished TypeScript" not in text:
                self.fail(f"the {side} log never finishes type checking")
            if "Skipping validation of types" in text:
                self.fail(f"the {side} log skips validation")
            if int_of(text, "BUILD_TS_API_REQUESTS=") != 0:
                self.fail(f"the {side} log requests another compiler")
            if (int_of(text, "BUILD_TSC_SPAWNS=") or 0) < 1:
                self.fail(f"the {side} log spawns no tsc")
        cloud_routes = _cloud_route_lines(cloud)
        control_routes = _cloud_route_lines(control)
        if not cloud_routes or not control_routes:
            self.fail("a build log holds no route line")
        if set(cloud_routes) != set(control_routes):
            self.fail("the route tables differ between the logs")
        cloud_total = _cloud_static_total(cloud)
        control_total = _cloud_static_total(control)
        if cloud_total is None or control_total is None:
            self.fail("a build log holds no static page total")
        if cloud_total != control_total:
            self.fail("the static page totals differ between the logs")
        extra = sorted(_cloud_warning_files(cloud) - _cloud_warning_files(control))
        if extra:
            self.fail(f"the Cloud Build holds a warning file the control lacks: {extra[0]}")
        for label, cloud_value, control_value in (
            (
                "BUILD_TSC_ARGV1",
                _cloud_labeled_value(cloud, "BUILD_TSC_ARGV1="),
                _labeled_line_value(control, "BUILD_TSC_ARGV1="),
            ),
            (
                "BUILD_TSC_PKG_VERSION",
                _cloud_labeled_value(cloud, "BUILD_TSC_PKG_VERSION="),
                _labeled_line_value(control, "BUILD_TSC_PKG_VERSION="),
            ),
        ):
            if cloud_value is None or control_value is None:
                self.fail(f"a build log names no {label}")
            if cloud_value == control_value:
                self.fail(f"the {label} equals on both logs; the may-differ list is wrong")
        cloud_node = _cloud_labeled_value(cloud, "CB_NODE_VERSION=")
        control_node = _labeled_line_value(control, "NODE_VERSION=")
        if cloud_node is None or control_node is None:
            self.fail("a build log names no Node version")
        if cloud_node == control_node:
            self.fail("the Node version equals on both logs; the may-differ list is wrong")

    def test_cloud_log_standalone(self) -> None:
        """The standalone output carries the parser, and the scratch copy fails."""
        record = _load_record(self)
        text = _cloud_log_text(self, record)
        app = _load_pr_app(self, record)
        if _cloud_labeled_int(text, "STANDALONE_SERVER_JS=") != 1:
            self.fail("the Cloud Build holds no standalone server")
        refs = _cloud_labeled_int(text, "STANDALONE_SERVER_REFS_OXC=")
        if refs is None:
            self.fail("the Cloud Build holds no server reference count")
        assert refs is not None
        standalone = app.get("standalone")
        if refs >= 1:
            if standalone == "not_in_graph":
                self.fail("the record says not_in_graph but the server names oxc-parser")
            for label in (
                "STANDALONE_OXC_PKG",
                "STANDALONE_OXC_BINDING",
                "STANDALONE_OXC_LOAD_OK",
            ):
                if _cloud_labeled_int(text, f"{label}=") != 1:
                    self.fail(f"the Cloud Build {label} is not 1")
            binding = _cloud_labeled_value(text, "STANDALONE_OXC_BINDING_NAME=")
            if binding is None or not re.fullmatch(r"binding-[a-z0-9-]+", binding):
                self.fail(f"the Cloud Build names another binding folder: {binding}")
            path = _cloud_labeled_value(text, "STANDALONE_OXC_PATH=")
            want = f"{CLOUD_WORKSPACE}/{CLOUD_STANDALONE_REL}"
            if path is None or not path.startswith(want + "/"):
                self.fail("the Cloud Build resolves oxc outside the standalone folder")
        else:
            if standalone != "not_in_graph":
                self.fail("the server names no oxc-parser but the record claims a proof")
            for gate in _gate_entries(
                self, record, "P7.5-standalone", exact=("P7.5-standalone-control",)
            ):
                control = _gate_log(self, gate, "")
                if _labeled_int(control, "CONTROL_STANDALONE_OXC_PKG=") != 0:
                    self.fail("the control probe finds oxc-parser in the standalone output")
        if _cloud_labeled_int(text, "STANDALONE_SCRATCH_OXC_LOAD_OK=") != 0:
            self.fail("the scratch copy loads the parser; the probe is vacuous")
        listing = _cloud_listing(text)
        count = _cloud_labeled_int(text, "STANDALONE_LISTING_ENTRIES=")
        if count is None or count < 1:
            self.fail("the Cloud Build holds no standalone listing")
        if len(listing) != count:
            self.fail("the standalone listing count differs from its lines")
        if "apps/primary-advantage/server.js" not in listing:
            self.fail("the standalone listing holds no server.js")
        if refs >= 1:
            if not any(entry.startswith("node_modules/oxc-parser") for entry in listing):
                self.fail("the standalone listing holds no oxc-parser folder")
            if not any(entry.startswith("node_modules/@oxc-parser/") for entry in listing):
                self.fail("the standalone listing holds no binding folder")

    def test_cloud_log_no_deploy(self) -> None:
        """The Cloud Build log holds no deploy command."""
        record = _load_record(self)
        text = _cloud_log_text(self, record)
        lowered = text.lower()
        for word in CLOUD_FORBIDDEN_WORDS:
            if word in lowered:
                self.fail(f"the Cloud Build log holds the forbidden word: {word}")

    def test_cloud_log_failed_attempts(self) -> None:
        """A failed Cloud Build attempt is history with another log name and BUILD_EXIT=1."""
        record, _fix, _evidence = _load_cloud_record(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        candidate = record.get("candidate")
        assert isinstance(candidate, dict)
        attempts = candidate.get("failed_attempts")
        if not isinstance(attempts, list) or not attempts:
            self.fail("app record holds no failed attempt")
        assert isinstance(attempts, list)
        passing = _cloud_labeled_value(_cloud_log_text(self, record), "CB_BUILD_ID=")
        recorded: set[str] = set()
        for entry in attempts:
            if not isinstance(entry, dict):
                self.fail("a failed attempt entry is not a map")
                continue
            build_id = entry.get("build_id")
            if not isinstance(build_id, str) or not CLOUD_BUILD_ID_RE.fullmatch(build_id):
                self.fail("a failed attempt holds no build id")
                continue
            if build_id == passing:
                self.fail("a failed attempt names the build id of the passing build")
            if entry.get("status") != CLOUD_FAILED_STATUS:
                self.fail(f"failed attempt {build_id} names another status than {CLOUD_FAILED_STATUS}")
            source = entry.get("source_commit")
            if not isinstance(source, str) or not re.fullmatch(r"[0-9a-f]{40}", source):
                self.fail(f"failed attempt {build_id} holds no source commit")
                continue
            code, _out = _tree_git(cand, ["merge-base", "--is-ancestor", source, "HEAD"])
            if code != 0:
                self.fail(f"failed attempt {build_id} names a source commit outside the candidate")
            want = f"{EVIDENCE7_REL}/raw-logs/{CLOUD_LOG_NAME[:-len('.log')]}-{build_id[:8]}.log"
            if entry.get("log") != want:
                self.fail(f"failed attempt {build_id} names another log than {want}")
            text = _read_text(REPO_ROOT / want)
            if text is None:
                self.fail(f"the failed attempt log is missing: {want}")
                continue
            if _cloud_labeled_value(text, "CB_BUILD_ID=") != build_id:
                self.fail(f"the failed attempt log names another build id: {want}")
            if _cloud_labeled_value(text, "CB_SOURCE_COMMIT=") != source:
                self.fail(f"the failed attempt log names another source commit: {want}")
            if _cloud_labeled_int(text, "BUILD_EXIT=") != 1:
                self.fail(f"the failed attempt log holds no BUILD_EXIT=1 line: {want}")
            if _cloud_labeled_value(text, "CB_DONE=") is not None:
                self.fail(f"the failed attempt log holds a CB_DONE line: {want}")
            recorded.add(want)
        stem = CLOUD_LOG_NAME[: -len(".log")]
        for path in sorted((REPO_ROOT / EVIDENCE7_REL / "raw-logs").glob(f"{stem}*")):
            rel = f"{EVIDENCE7_REL}/raw-logs/{path.name}"
            if path.name == CLOUD_LOG_NAME or rel in recorded:
                continue
            self.fail(f"a Cloud Build log exists with no failed attempt entry: {path.name}")


NE_APPS = (
    "accounts",
    "storytime",
    "www-reading-advantage",
    "primary-advantage",
    "marketing",
)
NE_PACKAGE = "oxc-parser"
NE_CODE_EXTS = (".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs")
NE_ASSET_EXTS = (
    ".css", ".svg", ".json", ".png", ".jpg", ".jpeg", ".webp", ".ico", ".woff",
    ".woff2", ".mp3", ".md", ".mdx", ".gif", ".avif", ".txt", ".pdf", ".mp4", ".wav",
)
NE_ENTRY_FILE = re.compile(
    r"(?:^|/)(?:page|layout|template|default|error|global-error|loading|not-found|route)"
    r"\.(?:tsx?|jsx?)$"
)
NE_ENTRY_ROOT = ("proxy.ts", "middleware.ts", "instrumentation.ts")
NE_NOT_SERVER = re.compile(r"(?:^|/)(?:__tests__|e2e|scripts|node_modules|dist)/|\.(?:test|spec)\.")
NE_IMPORT = re.compile(
    r"(?:^|[\s;{}()])(?:import|export)\s+(?P<clause>[^'\"`;]*?)\s+from\s+['\"](?P<from>[^'\"]+)['\"]"
    r"|(?:^|[\s;{}()])import\s+['\"](?P<side>[^'\"]+)['\"]"
    r"|\bimport\s*\(\s*['\"](?P<dyn>[^'\"]+)['\"]\s*\)"
    r"|\brequire\s*\(\s*['\"](?P<req>[^'\"]+)['\"]\s*\)"
)
NE_MIN_FILES = 50
NE_PRIMARY_MUST_REACH = (
    "packages/activity-tutorial/src/checker.ts",
    "packages/domain/src/activity/tutorial-reporting.ts",
    "packages/domain/src/index.ts",
    "apps/primary-advantage/actions/flashcard.ts",
    "apps/primary-advantage/app/api/v1/apk/rpg/route.ts",
)


class _NeTree:
    """The tracked files of one tree, read on demand.

    The tree comes from one git commit (a persistent `git cat-file --batch`
    process reads the blobs) or from a dict of path and text (the self proof).
    """

    def __init__(
        self,
        paths: set[str],
        files: dict[str, str] | None = None,
        cand: Path | None = None,
        commit: str | None = None,
    ) -> None:
        self.paths = paths
        self._files = files
        self._commit = commit
        self._cache: dict[str, str | None] = {}
        self._proc: subprocess.Popen[bytes] | None = None
        if files is None and cand is not None:
            self._proc = subprocess.Popen(
                ["git", "-C", str(cand), "cat-file", "--batch"],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
            )

    @classmethod
    def from_git(cls, cand: Path, commit: str) -> "_NeTree":
        """Open the tracked files of a commit.

        Args:
            cand: The tree that holds the git directory.
            commit: The commit id.

        Returns:
            The tree reader.

        Raises:
            ValueError: When the file list cannot be read.
        """
        code, raw = _tree_git_bytes(cand, ["ls-tree", "-r", "-z", "--name-only", commit])
        if code != 0:
            raise ValueError("the tracked file list could not be read")
        names = raw.decode("utf-8", "surrogateescape").split("\0")
        return cls({name for name in names if name and "\n" not in name}, None, cand, commit)

    @classmethod
    def from_files(cls, files: dict[str, str]) -> "_NeTree":
        """Open an in-memory tree.

        Args:
            files: The path to text map.

        Returns:
            The tree reader.
        """
        return cls(set(files), dict(files))

    def read(self, path: str) -> str | None:
        """Read one tracked file.

        Args:
            path: The repo relative path.

        Returns:
            The text, or None when the path is not tracked.
        """
        if path not in self.paths:
            return None
        if self._files is not None:
            return self._files.get(path)
        if path in self._cache:
            return self._cache[path]
        proc = self._proc
        assert proc is not None and proc.stdin is not None and proc.stdout is not None
        proc.stdin.write(f"{self._commit}:{path}\n".encode("utf-8", "surrogateescape"))
        proc.stdin.flush()
        header = proc.stdout.readline().decode("utf-8", "replace").split()
        if len(header) != 3:
            self._cache[path] = None
            return None
        data = proc.stdout.read(int(header[2]))
        proc.stdout.read(1)
        text = data.decode("utf-8", "replace")
        self._cache[path] = text
        return text

    def close(self) -> None:
        """Stop the blob reader."""
        proc = self._proc
        if proc is None:
            return
        if proc.stdin is not None:
            proc.stdin.close()
        proc.wait(timeout=30)
        if proc.stdout is not None:
            proc.stdout.close()
        self._proc = None


NE_COMMENT = re.compile(
    r"(?P<string>\"(?:\\.|[^\"\\\n])*\"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)"
    r"|/\*.*?\*/|//[^\n]*",
    re.S,
)


def _ne_strip_comments(text: str) -> str:
    """Remove the comments of a source text and keep every string literal.

    A `/*` inside a string (a glob such as `"@/*"`) starts no comment.

    Args:
        text: The source text.

    Returns:
        The text without block comments and line comments.
    """
    return NE_COMMENT.sub(lambda m: m.group("string") or "", text)


def _ne_specs(text: str) -> list[str]:
    """List the runtime import specifiers of a source text.

    A type-only import (`import type ...`, or a clause of only `type` members)
    leaves no runtime edge, so it is skipped.

    Args:
        text: The source text.

    Returns:
        The specifiers, in file order.
    """
    out: list[str] = []
    for match in NE_IMPORT.finditer(_ne_strip_comments(text)):
        spec = match.group("from")
        if spec is not None:
            clause = (match.group("clause") or "").strip()
            if re.match(r"type\s", clause):
                continue
            braces = re.fullmatch(r"\{(.*)\}", clause, re.S)
            if braces:
                members = [m.strip() for m in braces.group(1).split(",") if m.strip()]
                if members and all(re.match(r"type\s", m) for m in members):
                    continue
            out.append(spec)
            continue
        spec = match.group("side") or match.group("dyn") or match.group("req")
        if spec:
            out.append(spec)
    return out


def _ne_try_file(code: set[str], base: str) -> str | None:
    """Resolve a path base to a tracked code file.

    Args:
        code: The tracked code files.
        base: The normalized path without a guaranteed extension.

    Returns:
        The tracked file, or None.
    """
    candidates = [base]
    stem, ext = os.path.splitext(base)
    swap = {".js": (".ts", ".tsx"), ".mjs": (".mts",), ".cjs": (".cts",), ".jsx": (".tsx",)}
    candidates += [stem + other for other in swap.get(ext, ())]
    candidates += [base + e for e in NE_CODE_EXTS]
    candidates += [f"{base}/index{e}" for e in NE_CODE_EXTS]
    for candidate in candidates:
        if candidate in code:
            return candidate
    return None


def _ne_packages(tree: _NeTree) -> dict[str, tuple[str, dict[str, Any]]]:
    """Map the workspace package names to their folder and manifest.

    Args:
        tree: The tracked tree.

    Returns:
        The name to (folder, manifest) map.
    """
    packages: dict[str, tuple[str, dict[str, Any]]] = {}
    for path in sorted(tree.paths):
        if not path.endswith("/package.json") or path.count("/") != 2:
            continue
        if not (path.startswith("packages/") or path.startswith("apps/")):
            continue
        text = tree.read(path)
        if text is None:
            continue
        try:
            data = json.loads(text)
        except ValueError:
            continue
        if isinstance(data, dict) and isinstance(data.get("name"), str):
            packages[data["name"]] = (path.rsplit("/", 1)[0], data)
    return packages


def _ne_package_target(
    code: set[str], folder: str, manifest: dict[str, Any], sub: str
) -> str | None:
    """Resolve a workspace package specifier to its tracked source file.

    The manifest points at `dist`, so the path `dist/x.js` maps to
    `src/x.ts`. The `exports` map is read first, then `main`.

    Args:
        code: The tracked code files.
        folder: The package folder.
        manifest: The package manifest.
        sub: The subpath after the package name, or an empty string.

    Returns:
        The tracked source file, or None.
    """
    exports = manifest.get("exports")
    target: Any = None
    if isinstance(exports, dict):
        key = "." if not sub else f"./{sub}"
        target = exports.get(key)
        if target is None:
            for pattern, value in exports.items():
                if "*" not in pattern:
                    continue
                prefix, suffix = pattern.split("*", 1)
                if key.startswith(prefix) and key.endswith(suffix) and isinstance(value, str):
                    middle = key[len(prefix): len(key) - len(suffix)]
                    target = value.replace("*", middle)
                    break
        while isinstance(target, dict):
            target = (
                target.get("import")
                or target.get("default")
                or target.get("require")
                or next(iter(target.values()), None)
            )
    elif isinstance(exports, str) and not sub:
        target = exports
    if target is None and not sub:
        target = manifest.get("main") or "./src/index.ts"
    if target is None:
        target = f"./{sub}"
    if not isinstance(target, str):
        return None
    rel = os.path.normpath(target)
    if rel.startswith("dist" + os.sep):
        rel = "src/" + rel[len("dist" + os.sep):]
    return _ne_try_file(code, f"{folder}/{rel}")


def _ne_aliases(tree: _NeTree, appdir: str) -> dict[str, str]:
    """Read the path aliases of the app tsconfig.

    Args:
        tree: The tracked tree.
        appdir: The app folder.

    Returns:
        The alias prefix to folder map.
    """
    text = tree.read(f"{appdir}/tsconfig.json")
    if text is None:
        return {}
    try:
        data = json.loads(_ne_strip_comments(text))
    except ValueError:
        return {}
    paths = data.get("compilerOptions", {}).get("paths", {}) if isinstance(data, dict) else {}
    aliases: dict[str, str] = {}
    if isinstance(paths, dict):
        for key, value in paths.items():
            if key.endswith("/*") and isinstance(value, list) and value:
                aliases[key[:-2]] = os.path.normpath(
                    f"{appdir}/{str(value[0]).rstrip('*').rstrip('/')}"
                )
    return aliases


def _ne_entries(code: set[str], appdir: str) -> list[str]:
    """List the server entry files of an app.

    An entry is a Next route file (`page`, `layout`, `route`, and the other
    reserved names under `app` or `src/app`, or under `pages`), or a root
    `proxy`, `middleware`, or `instrumentation` file. Test, script, and
    end-to-end folders are no entries.

    Args:
        code: The tracked code files.
        appdir: The app folder.

    Returns:
        The entry files, sorted.
    """
    out: list[str] = []
    for path in code:
        if not path.startswith(appdir + "/"):
            continue
        rel = path[len(appdir) + 1:]
        if NE_NOT_SERVER.search(rel):
            continue
        routed = rel.startswith(("app/", "src/app/", "pages/", "src/pages/"))
        if routed and NE_ENTRY_FILE.search(rel):
            out.append(path)
        elif rel in NE_ENTRY_ROOT or rel in tuple(f"src/{n}" for n in NE_ENTRY_ROOT):
            out.append(path)
    return sorted(out)


def _ne_reach(
    tree: _NeTree, appdir: str
) -> tuple[list[str], dict[str, str | None], list[str], list[tuple[str, str]]]:
    """Walk the static import graph of an app from its server entry files.

    Args:
        tree: The tracked tree.
        appdir: The app folder.

    Returns:
        The entry files, the reached files with the file that first reached
        each one, the reached files that import `oxc-parser`, and the holes:
        code specifiers that no tracked file resolves.
    """
    code = {path for path in tree.paths if os.path.splitext(path)[1] in NE_CODE_EXTS}
    packages = _ne_packages(tree)
    aliases = _ne_aliases(tree, appdir)
    entries = _ne_entries(code, appdir)
    seen: dict[str, str | None] = {}
    hits: set[str] = set()
    holes: list[tuple[str, str]] = []
    stack: list[tuple[str, str | None]] = [(entry, None) for entry in entries]
    while stack:
        current, parent = stack.pop()
        if current in seen:
            continue
        seen[current] = parent
        text = tree.read(current)
        if text is None:
            continue
        for spec in _ne_specs(text):
            asset = os.path.splitext(spec)[1].lower() in NE_ASSET_EXTS
            target: str | None = None
            if spec.startswith("."):
                target = _ne_try_file(code, os.path.normpath(f"{os.path.dirname(current)}/{spec}"))
                if target is None and not asset:
                    holes.append((current, spec))
            else:
                alias = next((k for k in aliases if spec == k or spec.startswith(k + "/")), None)
                if alias is not None:
                    target = _ne_try_file(code, os.path.normpath(aliases[alias] + spec[len(alias):]))
                    if target is None and not asset:
                        holes.append((current, spec))
                elif spec.startswith(("@/", "~/")):
                    if not asset:
                        holes.append((current, spec))
                else:
                    parts = spec.split("/")
                    name = "/".join(parts[:2]) if spec.startswith("@") else parts[0]
                    sub = spec[len(name) + 1:]
                    if name == NE_PACKAGE:
                        hits.add(current)
                    elif name in packages:
                        folder, manifest = packages[name]
                        target = _ne_package_target(code, folder, manifest, sub)
                        if target is None and not asset:
                            holes.append((current, spec))
            if target is not None and target not in seen:
                stack.append((target, current))
    return entries, seen, sorted(hits), holes


def _ne_chain(seen: dict[str, str | None], hit: str) -> list[str]:
    """Return the import chain from a reached file back to its entry file.

    Args:
        seen: The reached files with their first parent.
        hit: The reached file.

    Returns:
        The files, from the hit to the entry.
    """
    chain = [hit]
    while seen.get(chain[-1]) is not None:
        parent = seen[chain[-1]]
        assert parent is not None
        chain.append(parent)
    return chain


def _ne_external_packages(config_text: str) -> list[str] | None:
    """Read the `serverExternalPackages` array of a Next config text.

    Args:
        config_text: The `next.config.ts` text.

    Returns:
        The package names, or None when the config holds no array literal.
    """
    match = re.search(
        r"serverExternalPackages\s*:\s*\[([^\]]*)\]", _ne_strip_comments(config_text), re.S
    )
    if match is None:
        return None
    return [value for value in _quoted_strings(match.group(1))]


def _ne_check_app(test: unittest.TestCase, app: str) -> None:
    """Apply the native externals rule to one app config.

    An app whose server code reaches `oxc-parser` lists it in
    `serverExternalPackages`. An app that does not reach it needs a graph
    proof: at least one server entry, a graph of at least `NE_MIN_FILES`
    files, and no hole. Marketing builds with vinext, which reads
    `serverExternalPackages` of `next.config.ts`, so the rule is the same.

    Args:
        test: The calling test case.
        app: The app folder name under `apps`.
    """
    cand = _require_dir(test, "P7_CAND_DIR", "the Phase 7 candidate")
    code, head = _tree_git(cand, ["rev-parse", "HEAD"])
    if code != 0:
        test.fail("the candidate HEAD could not be read")
    try:
        tree = _NeTree.from_git(cand, head.strip())
    except ValueError as exc:
        test.fail(str(exc))
        raise AssertionError("unreachable")
    try:
        appdir = f"apps/{app}"
        entries, seen, hits, holes = _ne_reach(tree, appdir)
        if not entries:
            test.fail(f"{app} holds no server entry file")
        if len(seen) < NE_MIN_FILES:
            test.fail(f"the import graph of {app} holds only {len(seen)} files")
        config = tree.read(f"{appdir}/next.config.ts")
        if config is None:
            test.fail(f"{app} holds no next.config.ts")
        assert config is not None
        externals = _ne_external_packages(config)
        if hits:
            chain = " <- ".join(_ne_chain(seen, hits[0])[:6])
            if externals is None:
                test.fail(f"{app} reaches {NE_PACKAGE} ({chain}) and lists no serverExternalPackages")
            assert externals is not None
            if NE_PACKAGE not in externals:
                test.fail(
                    f"{app} reaches {NE_PACKAGE} ({chain}) and serverExternalPackages lacks it"
                )
            return
        if holes:
            test.fail(f"the no-reach proof of {app} holds an unresolved import: {holes[0][0]} -> {holes[0][1]}")
    finally:
        tree.close()


class P7NativeExternalsTests(unittest.TestCase):
    """The native `oxc-parser` addon stays out of every server bundle (G7.4).

    Cloud Build 28568cf6 failed because Turbopack could not place the musl
    addon in an ESM chunk. One guard per app config follows the shape of the
    argon2 guard in `apps/advantage-games/next.config.test.ts`: the config
    array holds the package name.
    """

    def test_ne_graph_proof(self) -> None:
        """The graph walk finds known chains and misses nothing it should find."""
        tree = _NeTree.from_files(
            {
                "apps/demo/package.json": '{"name": "demo"}',
                "apps/demo/tsconfig.json": '{"compilerOptions": {"paths": {"@/*": ["./*"]}}}',
                "apps/demo/app/page.tsx": "import { run } from '@scope/lib';\nimport './style.css';\n",
                "apps/demo/app/api/route.ts": "import { once } from '@/lib/once';\nimport type { T } from 'oxc-parser';\n",
                "apps/demo/lib/once.ts": "import { type A, type B } from 'oxc-parser';\nexport const once = 1;\n",
                "apps/demo/app/__tests__/page.test.ts": "import 'oxc-parser';\n",
                "apps/demo/lib/dead.ts": "import 'oxc-parser';\n",
                "packages/lib/package.json": '{"name": "@scope/lib", "main": "./dist/index.js"}',
                "packages/lib/src/index.ts": "export * from './check.js';\n",
                "packages/lib/src/check.ts": "export async function run() { return import('oxc-parser'); }\n",
            }
        )
        entries, seen, hits, holes = _ne_reach(tree, "apps/demo")
        self.assertEqual(entries, ["apps/demo/app/api/route.ts", "apps/demo/app/page.tsx"])
        self.assertEqual(hits, ["packages/lib/src/check.ts"])
        self.assertEqual(
            _ne_chain(seen, "packages/lib/src/check.ts"),
            ["packages/lib/src/check.ts", "packages/lib/src/index.ts", "apps/demo/app/page.tsx"],
        )
        self.assertNotIn("apps/demo/lib/dead.ts", seen)
        self.assertNotIn("apps/demo/app/__tests__/page.test.ts", seen)
        self.assertEqual(holes, [])
        holey = _NeTree.from_files(
            {
                "apps/demo/package.json": '{"name": "demo"}',
                "apps/demo/app/page.tsx": "import './missing';\nimport './asset.css';\n",
            }
        )
        self.assertEqual(_ne_reach(holey, "apps/demo")[3], [("apps/demo/app/page.tsx", "./missing")])
        self.assertEqual(
            _ne_external_packages('const c = { serverExternalPackages: ["a", \'oxc-parser\'] };'),
            ["a", "oxc-parser"],
        )
        self.assertIsNone(_ne_external_packages("const c = {};"))
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        code, head = _tree_git(cand, ["rev-parse", "HEAD"])
        self.assertEqual(code, 0, "the candidate HEAD could not be read")
        real = _NeTree.from_git(cand, head.strip())
        try:
            _entries, reached, real_hits, _holes = _ne_reach(real, "apps/primary-advantage")
        finally:
            real.close()
        for path in NE_PRIMARY_MUST_REACH:
            if path not in reached:
                self.fail(f"the graph of primary-advantage misses {path}")
        if "packages/activity-tutorial/src/checker.ts" not in real_hits:
            self.fail("the graph of primary-advantage finds no oxc-parser importer")

    def test_ne_accounts(self) -> None:
        """Accounts lists oxc-parser as external or the graph proves it unreached."""
        _ne_check_app(self, "accounts")

    def test_ne_storytime(self) -> None:
        """Storytime lists oxc-parser as external or the graph proves it unreached."""
        _ne_check_app(self, "storytime")

    def test_ne_www(self) -> None:
        """The www app lists oxc-parser as external or the graph proves it unreached."""
        _ne_check_app(self, "www-reading-advantage")

    def test_ne_primary(self) -> None:
        """Primary lists oxc-parser as external or the graph proves it unreached."""
        _ne_check_app(self, "primary-advantage")

    def test_ne_marketing(self) -> None:
        """Marketing (vinext) lists oxc-parser as external or the graph proves it unreached."""
        _ne_check_app(self, "marketing")


CLOSE7_MODULE = "measure.tests.test_typescript7_native_migration_phase7_apps"
CLOSE7_RECORD_NAME = "closeout.json"
CLOSE7_SCHEMA = "p7-closeout-1"
CLOSE7_LOGS_REL = EVIDENCE7_REL + "/raw-logs"
CLOSE7_CMD_REL = EVIDENCE7_REL + "/scripts/closeout-p7-command.sh"
CLOSE7_P5_CMD_REL = (
    "measure/archive/typescript7_native_migration_20260710/evidence/phase6/scripts/closeout-p5-command.sh"
)
CLOSE7_P6_CMD_REL = (
    "measure/archive/typescript7_native_migration_20260710/evidence/phase6/scripts/closeout-p6-command.sh"
)
CLOSE7_P5_HEAD = "37caa96df37c53f2b60c5bc05d701f3931c86c65"
CLOSE7_P5_RAN = 81
CLOSE7_P6_RAN = 113
CLOSE7_P6_PHASE_CLASS = "measure.tests.test_typescript7_native_migration_phase6_packages.P6PhaseTests"
CLOSE7_CLOUD_BUILD_PREFIX = "6b1874be"
CLOSE7_CLOUD_SOURCE = "d03c52304d0a907ce3abcc7fe9402d8a6fef3905"
CLOSE7_CLOUD_GATE_ID = "P7.5-build-candidate"
CLOSE7_TSC = "Version 7.0.2"
CLOSE7_STEP9_SELF = "P7PhaseTests.test_closeout_step9_phase7_module"
CLOSE7_STEP9_NOTE = "self-referential step 9: first run"
CLOSE7_RERUN_ID = "P7-closeout-phase7-module-rerun"
CLOSE7_RERUN_ENV = "P7_CLOSEOUT_RERUN"
CLOSE7_APPS = (
    ("accounts", "P7.1", True, None),
    ("storytime", "P7.2", True, "BE-P7-1"),
    ("www-reading-advantage", "P7.3", True, "BE-P7-2"),
    ("marketing", "P7.4", True, None),
    ("primary-advantage", "P7.5", False, "BE-P7-3"),
)
CLOSE7_BUILD_TSC = {
    "accounts": "7.0.2",
    "storytime": "7.0.2",
    "www-reading-advantage": "7.0.2",
    "marketing": "none",
}
CLOSE7_BE: dict[str, tuple[tuple[tuple[str, str | None], ...], tuple[str, ...]]] = {
    "BE-P7-1": (
        (
            ("phase5-adversarial.test.ts", "names the hand-off package, the week file, and the media list document"),
            ("phase5-adversarial.test.ts", "holds no duplicated file row in the media list"),
            ("phase5-adversarial.test.ts", "kills a media list that duplicates a file row (mutant document)"),
            ("phase5-media-list.test.ts", "holds the media list document"),
            ("phase5-media-list.test.ts", "counts every media file of the receiver output once"),
            ("phase5-media-list.test.ts", "counts the audio, the picture, and the video files of the list"),
            ("phase5-media-list.test.ts", "gives every media row its kind, its rule, its size, and its type"),
            ("phase5-media-list.test.ts", "names the six label items that hold no file"),
            ("phase5-media-list.test.ts", "shows the bitrate deviation of the received phoneme bank"),
            ("phase5-media-list.test.ts", "holds every media file that sits under 192 kbps"),
        ),
        ("media-list-w01.md",),
    ),
    "BE-P7-2": (
        (
            (
                "primary-page-images.test.ts",
                "drift guard finds every fixture string in the brief and the image list",
            ),
        ),
        ("fixture strings that are not a cell of the brief",),
    ),
    "BE-P7-3": (
        tuple((entry[0], entry[1]) for entry in PR_BE),
        tuple(entry[2] for entry in PR_BE),
    ),
}
CLOSE7_RESIDUAL_TYPES = (
    "sales-advantage",
    "science-advantage",
    "workbooks",
    "activity-vinext-fixture",
    "worker",
)
CLOSE7_RESIDUAL_JEST = ("reading-advantage", "advantage-games")
CLOSE7_CONSUMERS = (
    "advantage-games",
    "codecamp-advantage",
    "marketing",
    "primary-advantage",
    "reading-advantage",
    "sales-advantage",
    "science-advantage",
    "workbooks",
)
CLOSE7_LOCK_LABELS = (
    "ADDED_PACKAGES_KEYS",
    "REMOVED_PACKAGES_KEYS",
    "ADDED_SNAPSHOTS_KEYS",
    "REMOVED_SNAPSHOTS_KEYS",
    "ADDED_WITH_INSTALL_SCRIPT",
    "ADDED_WITH_BINARY",
)
CLOSE7_NARROW_RUN = {
    "N1": ((1,), "vitest"),
    "N4": ((1,), "vitest"),
    "N6": ((1, 2, 3, 4, 5), "jest"),
}
CLOSE7_NARROW_SKIPPABLE = ("N2", "N3", "N5", "N7")
CLOSE7_H2_NAME = (
    "security-upgrade-version-guard.test.ts :: live version guard fails while any locked "
    "version sits below the fixed version of a critical or high advisory"
)
CLOSE7_H2_IDENTIFIER = "missing_line=image-size 2."
CLOSE7_ALIAS_OWNERS_P7 = (
    "apps/advantage-games",
    "apps/marketing",
    "apps/reading-advantage",
    "packages/architecture-enforcement",
)


def _module_test_names() -> list[str]:
    """List every test method of this module, by class and name.

    Returns:
        The sorted `Class.test` names defined in this module. The count equals
        the `Ran` total of a full-module run.
    """
    names: list[str] = []
    for obj in list(globals().values()):
        if (
            isinstance(obj, type)
            and issubclass(obj, unittest.TestCase)
            and obj is not unittest.TestCase
            and obj.__module__ == __name__
        ):
            for name in vars(obj):
                if name.startswith("test_") and callable(getattr(obj, name)):
                    names.append(f"{obj.__name__}.{name}")
    return sorted(names)


def _module_test_classes() -> list[str]:
    """List the unittest classes defined in this module.

    Returns:
        The sorted class names.
    """
    return sorted({name.split(".", 1)[0] for name in _module_test_names()})


def _close7_strip_comments(script_text: str) -> str:
    """Remove the `#` comments of a shell script, outside quotes.

    A `#` starts a comment only at the start of a word. A `#` inside a quote
    or inside a word stays.

    Args:
        script_text: The shell script text.

    Returns:
        The script text without comments. Newlines stay, so a comment never
        joins two commands.
    """
    out: list[str] = []
    for line in script_text.split("\n"):
        kept: list[str] = []
        quote: str | None = None
        index = 0
        while index < len(line):
            ch = line[index]
            if quote is not None:
                kept.append(ch)
                if ch == "\\" and quote == '"' and index + 1 < len(line):
                    index += 1
                    kept.append(line[index])
                elif ch == quote:
                    quote = None
            elif ch == "\\" and index + 1 < len(line):
                kept.append(ch)
                index += 1
                kept.append(line[index])
            elif ch in ("'", '"'):
                quote = ch
                kept.append(ch)
            elif ch == "#" and (not kept or kept[-1] in " \t;&|()"):
                break
            else:
                kept.append(ch)
            index += 1
        out.append("".join(kept))
    return "\n".join(out)


def _close7_commands(script_text: str) -> list[list[str]]:
    """Split a shell script into simple commands at the command boundaries.

    The boundaries are `;`, `&&`, `||`, `|`, `&`, a newline, and a bracket.
    A `#` comment outside quotes is dropped, and a backslash newline joins
    two lines.

    Args:
        script_text: The shell script text.

    Returns:
        One word list per simple command. An empty command is dropped.

    Raises:
        ValueError: When the script does not parse (an open quote).
    """
    joined = _close7_strip_comments(script_text.replace("\\\r\n", " ").replace("\\\n", " "))
    lexer = shlex.shlex(joined, posix=True, punctuation_chars=";&|()\n")
    lexer.commenters = ""
    lexer.whitespace = " \t\r"
    lexer.whitespace_split = True
    commands: list[list[str]] = []
    current: list[str] = []
    for token in lexer:
        if token and set(token) <= set(";&|()\n"):
            if current:
                commands.append(current)
            current = []
            continue
        current.append(token)
    if current:
        commands.append(current)
    return commands


def _close7_unittest_words(script_text: str) -> list[str]:
    """Return the words after `python3 -m unittest` in the one command that runs it.

    The command whose first word (after any `NAME=value` words) is `python3`
    with `-m unittest` is the only source. Every other command, an `echo`
    included, gives no word.

    Args:
        script_text: The shell script text.

    Returns:
        The words after `unittest`.

    Raises:
        ValueError: When no such command, or more than one, exists.
    """
    found: list[list[str]] = []
    for command in _close7_commands(script_text):
        words = list(command)
        while words and re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*=.*", words[0], re.S):
            words = words[1:]
        if words[:3] == ["python3", "-m", "unittest"]:
            found.append(words[3:])
    if not found:
        raise ValueError("the script holds no python3 -m unittest command")
    if len(found) > 1:
        raise ValueError("the script holds more than one python3 -m unittest command")
    return found[0]


def _close7_command_problems(script_text: str, classes: list[str]) -> list[str]:
    """Check that the unittest command names exactly the given classes.

    Args:
        script_text: The closeout command script text.
        classes: The class ids that the command must pass as arguments.

    Returns:
        One problem per broken rule. An empty list admits the script.
    """
    try:
        words = _close7_unittest_words(script_text)
    except ValueError as exc:
        return [f"closeout command script is not usable: {exc}"]
    given = [word for word in words if not word.startswith("-")]
    problems: list[str] = []
    for cls in classes:
        if cls not in given:
            problems.append(f"closeout command omits {cls} as a unittest argument")
    for word in given:
        if word not in classes:
            problems.append(f"closeout command passes an unknown unittest argument: {word}")
    if len(set(given)) != len(given):
        problems.append("closeout command repeats a unittest argument")
    return problems


def _close7_command_has(script_text: str, required: str) -> list[str]:
    """Check that the one unittest command of a script passes one argument.

    Args:
        script_text: The closeout command script text.
        required: The unittest argument that must be present.

    Returns:
        One problem per broken rule. An empty list admits the script.
    """
    try:
        words = _close7_unittest_words(script_text)
    except ValueError as exc:
        return [f"closeout command script is not usable: {exc}"]
    if required not in words:
        return [f"closeout command omits {required} as a unittest argument"]
    return []


def _close7_label_values(text: str, label: str) -> list[str]:
    """List every value of a labeled line, in file order.

    Args:
        text: The log text.
        label: The label with its `=` sign.

    Returns:
        The values of every line that starts with the label.
    """
    values: list[str] = []
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith(label):
            values.append(stripped[len(label):].strip())
    return values


def _close7_one_int(text: str, label: str) -> int | None:
    """Read a labeled integer that occurs exactly once.

    Args:
        text: The log text.
        label: The label with its `=` sign.

    Returns:
        The integer, or None when the label is absent, repeated, or no integer.
    """
    values = _close7_label_values(text, label)
    if len(values) != 1 or not re.fullmatch(r"[0-9]+", values[0]):
        return None
    return int(values[0])


def _close7_result_lines(text: str, module: str) -> dict[str, str]:
    """Read the verbose unittest result line of every test of one module.

    Args:
        text: The unittest log text.
        module: The dotted module id of the tests.

    Returns:
        A map from `Class.test` to its status (`ok`, `FAIL`, `ERROR`, ...).
    """
    lines = text.splitlines()
    head = re.compile(
        r"^(test\w*) \(" + re.escape(module) + r"\.(\w+)\.(\w+)\)(?: \.\.\. (.+))?$"
    )
    tail = re.compile(r".* \.\.\. (ok|FAIL|ERROR|skipped.*|expected failure|unexpected success)$")
    out: dict[str, str] = {}
    for index, line in enumerate(lines):
        match = head.match(line)
        if match is None:
            continue
        key = f"{match.group(2)}.{match.group(3)}"
        status = match.group(4)
        if status is None:
            for follow in lines[index + 1 : index + 8]:
                if head.match(follow):
                    break
                done = tail.match(follow)
                if done:
                    status = done.group(1)
                    break
        out[key] = status or "missing"
    return out


def _close7_unittest_total(text: str) -> int | None:
    """Read the `Ran <n> tests` total of a unittest log, which occurs once.

    Args:
        text: The unittest log text.

    Returns:
        The total, or None when the line is absent or repeated.
    """
    totals = re.findall(r"(?m)^Ran (\d+) tests? in ", text)
    if len(totals) != 1:
        return None
    return int(totals[0])


def _close7_final_ok(text: str) -> bool:
    """Check that the unittest log ends with one exact `OK` line and no failure line.

    Args:
        text: The unittest log text.

    Returns:
        True when the result is a plain `OK`.
    """
    if re.search(r"(?m)^FAILED \(", text):
        return False
    return len(re.findall(r"(?m)^OK$", text)) == 1


def _close7_failed_once(text: str) -> bool:
    """Check that the unittest log ends with `FAILED (failures=1)` and no `OK` line.

    Args:
        text: The unittest log text.

    Returns:
        True when the one result line is `FAILED (failures=1)` with no errors part.
    """
    if re.search(r"(?m)^OK$", text):
        return False
    return re.findall(r"(?m)^FAILED \((.*)\)$", text) == ["failures=1"]


def _close7_not_run_problems(not_run: Any, skips: Any) -> list[str]:
    """Check the closeout not_run list against the allowance of 7c.6 step 6.

    Only the narrow gates N2, N3, N5, and N7 may be skipped, and each skip
    needs its proof. No other step may be absent.

    Args:
        not_run: The raw not_run value of the closeout record.
        skips: The raw step6 skips map of the closeout record.

    Returns:
        One problem per unallowed entry. An empty list admits the record.
    """
    if not isinstance(not_run, list):
        return ["closeout record holds no not_run list"]
    problems: list[str] = []
    named: set[str] = set()
    for entry in not_run:
        text = str(entry).strip()
        gate = text.split(" ", 1)[0].rstrip(":")
        if gate not in CLOSE7_NARROW_SKIPPABLE:
            problems.append(f"closeout step not run without allowance: {text[:80]}")
            continue
        named.add(gate)
    if not isinstance(skips, dict):
        problems.append("closeout record holds no step6 skips map")
        return problems
    if set(skips) != named:
        problems.append("closeout not_run gates differ from the step6 skips")
    for gate, proof in skips.items():
        if not isinstance(proof, str) or f"IMPORTER_DIFF_{gate}=0" not in proof:
            problems.append(f"closeout skip of {gate} names no importer diff proof")
    return problems


def _close7_be_problems(names: set[str], entries: tuple[tuple[str, str | None], ...]) -> list[str]:
    """Compare a failing set with an exception set, entry by entry, by name.

    Every entry must match exactly one failing name, and every failing name
    must match one entry. A count never stands in for a name.

    Args:
        names: The normalized failing names.
        entries: The (file, title) entries of the exception.

    Returns:
        One problem per unmatched entry or unmatched name.
    """
    problems: list[str] = []
    triples = tuple((file, title, "") for file, title in entries)
    for file, title in entries:
        hits = [n for n in names if _be_allowed(n, ((file, title, ""),))]
        if len(hits) != 1:
            problems.append(f"the exception entry {file} :: {title} matches {len(hits)} failing names")
    for name in sorted(names):
        if not _be_allowed(name, triples):
            problems.append(f"the failing name is outside the exception: {name}")
    return problems


def _close7_fail_names(text: str) -> set[str]:
    """Read the normalized failing names of a vitest log.

    Args:
        text: The log text.

    Returns:
        The names in the one `file :: title` form.
    """
    return {_normalize_failure_name(name) for name in _fail_line_names(text)}


def _close7_head_epoch(test: unittest.TestCase, cand: Path) -> int:
    """Read the commit time of the candidate HEAD.

    Args:
        test: The calling test case.
        cand: The Phase 7 candidate tree.

    Returns:
        The committer time in seconds.
    """
    code, output = _tree_git(cand, ["show", "-s", "--format=%ct", "HEAD"])
    if code != 0 or not re.fullmatch(r"[0-9]+", output.strip()):
        test.fail("the candidate HEAD time could not be read")
    return int(output.strip())


def _close7_load(test: unittest.TestCase) -> dict[str, Any]:
    """Load the Phase 7 closeout record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed closeout record.
    """
    path = _track_dir() / "evidence" / "phase7" / CLOSE7_RECORD_NAME
    text = _read_text(path)
    if text is None:
        test.fail(f"Phase 7 closeout record is missing: {path}")
        raise AssertionError("unreachable")
    assert text is not None
    try:
        record = json.loads(text)
    except ValueError:
        test.fail("Phase 7 closeout record does not parse")
        raise AssertionError("unreachable")
    if not isinstance(record, dict):
        test.fail("Phase 7 closeout record is not a map")
        raise AssertionError("unreachable")
    if record.get("schema_version") != CLOSE7_SCHEMA:
        test.fail("Phase 7 closeout record holds a wrong schema version")
    if record.get("phase_base_sha") != _phase_base():
        test.fail("Phase 7 closeout record names another phase base")
    return record


def _close7_gate_log(
    test: unittest.TestCase,
    gate: Any,
    gate_id: str,
    tree_dir: str,
    allowed_exits: tuple[int, ...] = (0,),
) -> str:
    """Load and check one closeout gate log against its record entry.

    The record id, the log path, and the `GATE=` label bind by exact name.
    The raw `EXIT=` line must occur once and equal the recorded exit, and the
    log must be newer than the last candidate commit.

    Args:
        test: The calling test case.
        gate: The record gate map (`id`, `log`, `exit`, `start_epoch`).
        gate_id: The exact gate id that the closeout step expects.
        tree_dir: The expected `TREE_DIR=` value.
        allowed_exits: The accepted exit codes.

    Returns:
        The log text.
    """
    if not isinstance(gate, dict):
        test.fail(f"closeout gate {gate_id} is not a map in the record")
        raise AssertionError("unreachable")
    if gate.get("id") != gate_id:
        test.fail(f"closeout gate id differs from {gate_id}: {gate.get('id')}")
    if gate.get("exit") not in allowed_exits:
        test.fail(f"closeout gate {gate_id} has an unaccepted exit")
    want_log = f"{CLOSE7_LOGS_REL}/{gate_id}.log"
    if gate.get("log") != want_log:
        test.fail(f"closeout gate {gate_id} names another log than {want_log}")
    text = _read_text(REPO_ROOT / want_log)
    if text is None:
        test.fail(f"closeout gate {gate_id} log is missing: {want_log}")
        raise AssertionError("unreachable")
    assert text is not None
    if _close7_label_values(text, "GATE=") != [gate_id]:
        test.fail(f"closeout gate {gate_id} log names another gate")
    if _close7_label_values(text, "TREE_DIR=") != [tree_dir]:
        test.fail(f"closeout gate {gate_id} log names another tree")
    start = _close7_one_int(text, "START_EPOCH=")
    if start is None:
        test.fail(f"closeout gate {gate_id} log holds no single START_EPOCH line")
    raw_exit = _close7_one_int(text, "EXIT=")
    if raw_exit is None:
        test.fail(f"closeout gate {gate_id} log holds no single EXIT line")
    if raw_exit != gate.get("exit"):
        test.fail(f"closeout gate {gate_id} record exit differs from its log")
    if isinstance(gate.get("start_epoch"), int) and gate.get("start_epoch") != start:
        test.fail(f"closeout gate {gate_id} record start differs from its log")
    cand = _require_dir(test, "P7_CAND_DIR", "the Phase 7 candidate")
    assert start is not None
    if start < _close7_head_epoch(test, cand):
        test.fail(f"closeout gate {gate_id} log is older than the last candidate commit")
    return text


def _close7_alias_owners(lock_text: str, key: str) -> set[tuple[str, str]]:
    """Read the (importer, version) pairs of one dependency key from a lockfile.

    Args:
        lock_text: The lockfile text.
        key: The dependency key, such as typescript or typescript5.

    Returns:
        One pair per importer that declares the key.
    """
    pairs: set[tuple[str, str]] = set()
    inside = False
    importer = ""
    waiting: str | None = None
    for line in lock_text.splitlines():
        if line == "importers:":
            inside = True
            continue
        if inside and line and not line.startswith(" "):
            break
        if not inside:
            continue
        match = re.fullmatch(r"  ([^ :][^:]*):", line)
        if match:
            importer = match.group(1).strip("'")
            waiting = None
            continue
        if line == f"      {key}:":
            waiting = importer
            continue
        if waiting is not None:
            version = re.fullmatch(r"        version: (\S+)", line)
            if version:
                pairs.add((waiting, version.group(1)))
                waiting = None
    return pairs


class P7PhaseTests(unittest.TestCase):
    """Check the Phase 7 closeout record against its logs (7c.6, steps 1 to 9).

    Every check reads the frozen closeout record and its recorded logs. The
    live run of this module is never read, so the step 9 check is not circular.
    """

    def test_closeout_helper_guards(self) -> None:
        """The parsers admit the real forms and reject the known false passes."""
        cls = f"{CLOSE7_MODULE}.P7PhaseTests"
        script = (
            "# python3 -m unittest " + cls + "\n"
            f"cd /x && A=1 python3 -m unittest -v {cls} {CLOSE7_MODULE}.P7ScopeTests\n"
        )
        self.assertEqual(
            _close7_unittest_words(script), ["-v", cls, f"{CLOSE7_MODULE}.P7ScopeTests"]
        )
        echoed = f"echo python3 -m unittest {cls}\npython3 -m unittest {CLOSE7_MODULE}.P7ScopeTests\n"
        self.assertEqual(_close7_unittest_words(echoed), [f"{CLOSE7_MODULE}.P7ScopeTests"])
        later = f"python3 -m unittest {CLOSE7_MODULE}.P7ScopeTests; true {cls}\n"
        self.assertEqual(_close7_unittest_words(later), [f"{CLOSE7_MODULE}.P7ScopeTests"])
        for text in (
            f"echo \"python3 -m unittest {cls}\"\n",
            f"# python3 -m unittest {cls}\n",
            f"printf '%s\\n' python3 -m unittest {cls} && false\n",
        ):
            with self.assertRaises(ValueError):
                _close7_unittest_words(text)
        two = f"python3 -m unittest {cls}\npython3 -m unittest {cls}\n"
        with self.assertRaises(ValueError):
            _close7_unittest_words(two)
        self.assertEqual(
            _close7_command_problems(f"python3 -m unittest -v {cls}\n", [cls]), []
        )
        self.assertTrue(_close7_command_problems("python3 -m unittest -v other\n", [cls]))
        self.assertTrue(_close7_command_problems(f"echo {cls}\n", [cls]))
        # not_run: only N2, N3, N5, N7, each with an importer diff proof
        self.assertEqual(_close7_not_run_problems([], {}), [])
        self.assertEqual(
            _close7_not_run_problems(["N2 skipped"], {"N2": "IMPORTER_DIFF_N2=0"}), []
        )
        self.assertTrue(_close7_not_run_problems(["N1 skipped"], {"N1": "IMPORTER_DIFF_N1=0"}))
        self.assertTrue(_close7_not_run_problems(["step 3 consumers"], {}))
        self.assertTrue(_close7_not_run_problems(["N2 skipped"], {"N2": "skipped"}))
        self.assertTrue(_close7_not_run_problems(["N2 skipped"], {}))
        self.assertTrue(_close7_not_run_problems("none", {}))
        # exception sets bind by name, entry by entry
        entries, _ids = CLOSE7_BE["BE-P7-2"]
        want = {"primary-page-images.test.ts :: drift guard finds every fixture string in the brief and the image list"}
        self.assertEqual(_close7_be_problems(want, entries), [])
        self.assertTrue(_close7_be_problems(set(), entries))
        self.assertTrue(_close7_be_problems(want | {"other.test.ts :: x"}, entries))
        self.assertTrue(_close7_be_problems({"other.test.ts :: x"}, entries))
        self.assertEqual(len(CLOSE7_BE["BE-P7-1"][0]), 10)
        self.assertEqual(len(CLOSE7_BE["BE-P7-3"][0]), 6)
        # a labeled exit must occur once and be an integer (A3)
        self.assertEqual(_close7_one_int("EXIT=0\n", "EXIT="), 0)
        self.assertIsNone(_close7_one_int("EXIT=0\nEXIT=1\n", "EXIT="))
        self.assertIsNone(_close7_one_int("EXIT=x0\n", "EXIT="))
        self.assertIsNone(_close7_one_int("STEP_EXIT_1=0\n", "EXIT="))
        # unittest result lines bind by class and test name
        log = (
            f"test_a ({CLOSE7_MODULE}.P7PhaseTests.test_a)\ndoc a ... ok\n"
            f"test_b ({CLOSE7_MODULE}.P7PhaseTests.test_b) ... FAIL\n"
            "\n----------------------------------------------------------------------\n"
            "Ran 2 tests in 0.1s\n\nFAILED (failures=1)\n"
        )
        self.assertEqual(
            _close7_result_lines(log, CLOSE7_MODULE),
            {"P7PhaseTests.test_a": "ok", "P7PhaseTests.test_b": "FAIL"},
        )
        self.assertEqual(_close7_unittest_total(log), 2)
        self.assertFalse(_close7_final_ok(log))
        self.assertTrue(_close7_final_ok("Ran 1 tests in 0.1s\n\nOK\n"))
        self.assertTrue(_close7_failed_once("Ran 2 tests in 0.1s\n\nFAILED (failures=1)\n"))
        self.assertFalse(_close7_failed_once("Ran 2 tests in 0.1s\n\nFAILED (failures=2)\n"))
        self.assertFalse(_close7_failed_once("Ran 2 tests in 0.1s\n\nFAILED (failures=1, errors=1)\n"))
        self.assertFalse(_close7_failed_once("Ran 2 tests in 0.1s\n\nFAILED (errors=1)\n"))
        self.assertFalse(_close7_failed_once("Ran 2 tests in 0.1s\n\nOK\n"))
        self.assertIsNone(_close7_unittest_total("Ran 1 tests in 0.1s\nRan 2 tests in 0.1s\n"))
        names = _module_test_names()
        self.assertIn("P7PhaseTests.test_closeout_step9_phase7_module", names)
        self.assertEqual(len(names), len(set(names)))
        self.assertIn("P7PhaseTests", _module_test_classes())

    def test_closeout_record_parses(self) -> None:
        """The record names the live candidate and the frozen earlier trees."""
        closeout = _close7_load(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        code, head = _tree_git(cand, ["rev-parse", "HEAD"])
        if code != 0:
            self.fail("the candidate HEAD could not be read")
        record_cand = closeout.get("candidate")
        if not isinstance(record_cand, dict):
            self.fail("closeout record holds no candidate map")
        assert isinstance(record_cand, dict)
        if record_cand.get("dir") != str(cand):
            self.fail("closeout candidate names another tree")
        if record_cand.get("head") != head.strip():
            self.fail("closeout candidate head differs from the live tree")
        code, status = _tree_git(cand, ["status", "--porcelain"])
        if code != 0 or status.strip() or record_cand.get("clean") is not True:
            self.fail("the candidate is not clean")
        for key, env, want in (
            ("phase5_candidate", "P7_P5_CAND_DIR", CLOSE7_P5_HEAD),
            ("phase6_candidate", "P7_P6_CAND_DIR", _p6_last_commit(self)),
        ):
            tree = _require_dir(self, env, f"the frozen {key}")
            entry = closeout.get(key)
            if not isinstance(entry, dict):
                self.fail(f"closeout record holds no {key} map")
            assert isinstance(entry, dict)
            code, live = _tree_git(tree, ["rev-parse", "HEAD"])
            if code != 0 or live.strip() != want or entry.get("head") != want:
                self.fail(f"closeout {key} moved from its frozen head")
            code, status = _tree_git(tree, ["status", "--porcelain"])
            if code != 0 or status.strip() or entry.get("clean") is not True:
                self.fail(f"closeout {key} is not clean")
        for problem in _close7_not_run_problems(closeout.get("not_run"), closeout.get("step6_skips")):
            self.fail(problem)

    def test_closeout_step1_apps(self) -> None:
        """Step 1: tests, builds, and types of the five apps, with the BE sets by name."""
        closeout = _close7_load(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        ctrl = str(_ctrl_dir())
        cand_dir = str(cand)
        code, _out = _tree_git(
            _ctrl_dir(), ["diff", "--quiet", _phase_base(), "HEAD", "--", *CONTROL_INPUT_PATHS]
        )
        if code != 0:
            self.fail("the control input diff is not empty, so no control log stays valid")
        if closeout.get("step1_control_input_diff_exit") != code:
            self.fail("closeout control input diff exit differs from the live diff")
        if closeout.get("step1_control_logs_valid") is not True:
            self.fail("closeout control logs are not marked valid")
        apps = closeout.get("step1_apps")
        if not isinstance(apps, dict) or set(apps) != {a[0] for a in CLOSE7_APPS}:
            self.fail("closeout step 1 holds another app set than the five apps")
        assert isinstance(apps, dict)
        for app, task, has_build, be_id in CLOSE7_APPS:
            entry = apps.get(app)
            if not isinstance(entry, dict):
                self.fail(f"closeout step 1 holds no {app} entry")
            assert isinstance(entry, dict)
            exits = (1,) if be_id else (0,)
            text = _close7_gate_log(
                self, entry.get("tests_gate"), f"P7-closeout-{task}-tests-candidate", cand_dir, exits
            )
            names = _close7_fail_names(text)
            recorded = entry.get("tests_failing")
            if not isinstance(recorded, list):
                self.fail(f"closeout step 1 {app} holds no failing list")
            assert isinstance(recorded, list)
            if names != {_normalize_failure_name(str(n)) for n in recorded}:
                self.fail(f"closeout step 1 {app} failing set differs from its log")
            counts = _vitest_counts(text)
            if counts is None:
                self.fail(f"closeout step 1 {app} log holds no vitest count lines")
            assert counts is not None
            recorded_counts = entry.get("tests_counts")
            if not isinstance(recorded_counts, dict):
                self.fail(f"closeout step 1 {app} holds no counts map")
            assert isinstance(recorded_counts, dict)
            for key in ("files_passed", "files_failed", "tests_passed", "tests_failed"):
                if counts.get(key) != recorded_counts.get(key):
                    self.fail(f"closeout step 1 {app} count {key} differs from its log")
            titled = {n for n in names if not n.endswith(" ::")}
            files = {_failure_name_parts(n)[0] for n in names}
            if counts.get("tests_failed") != len(titled) or counts.get("files_failed") != len(files):
                self.fail(f"closeout step 1 {app} failed counts differ from its names")
            if counts.get("tests_passed", 0) < 1:
                self.fail(f"closeout step 1 {app} passes no test")
            control_names: set[str] = set()
            if be_id:
                entries, identifiers = CLOSE7_BE[be_id]
                for problem in _close7_be_problems(names, entries):
                    self.fail(f"closeout step 1 {app} ({be_id}): {problem}")
                for identifier in identifiers:
                    if identifier not in text:
                        self.fail(f"closeout step 1 {app} log shows no {be_id} identifier: {identifier}")
                if entry.get("exception_rule") != be_id:
                    self.fail(f"closeout step 1 {app} names another exception than {be_id}")
            else:
                if names:
                    self.fail(f"closeout step 1 {app} fails a test with no exception")
                if entry.get("exception_rule") != "none":
                    self.fail(f"closeout step 1 {app} names an exception but passes plain")
            control_log = f"{CLOSE7_LOGS_REL}/{task}-tests-control.log"
            if entry.get("control_log") != control_log:
                self.fail(f"closeout step 1 {app} names another control log than {control_log}")
            ctext = _read_text(REPO_ROOT / control_log)
            if ctext is None:
                self.fail(f"closeout step 1 {app} control log is missing")
            assert ctext is not None
            if _close7_label_values(ctext, "TREE_DIR=") != [ctrl]:
                self.fail(f"closeout step 1 {app} control log names another tree")
            control_names = _close7_fail_names(ctext)
            if _close7_one_int(ctext, "EXIT=") != (1 if be_id else 0):
                self.fail(f"closeout step 1 {app} control exit differs from its exception state")
            crecorded = entry.get("control_failing")
            if not isinstance(crecorded, list) or control_names != {
                _normalize_failure_name(str(n)) for n in crecorded
            }:
                self.fail(f"closeout step 1 {app} control failing differs from its log")
            if not names <= control_names:
                self.fail(f"closeout step 1 {app} candidate fails a test that the control passes")
            types_text = _close7_gate_log(
                self, entry.get("types_gate"), f"P7-closeout-{task}-types-candidate", cand_dir
            )
            if _close7_one_int(types_text, "DIAGNOSTICS=") != 0:
                self.fail(f"closeout step 1 {app} diagnostics are not 0")
            if _close7_label_values(types_text, "TSC_VERSION=") != [CLOSE7_TSC]:
                self.fail(f"closeout step 1 {app} types run another compiler")
            seg_exits = re.findall(r"(?m)^SEG_\d+_EXIT=(\d+)$", types_text)
            if not seg_exits or any(value != "0" for value in seg_exits):
                self.fail(f"closeout step 1 {app} types segment exit is not 0")
            if entry.get("types_exit") != 0 or entry.get("diagnostics") != 0:
                self.fail(f"closeout step 1 {app} record types differ from its log")
            if app == "primary-advantage":
                if _close7_one_int(types_text, "GENERATED_TYPES_PRESENT=") != 0:
                    self.fail("closeout step 1 primary types ran with a generated file")
                if _close7_one_int(types_text, "TS2307_COUNT=") != 0:
                    self.fail("closeout step 1 primary types show a TS2307")
            if has_build:
                build_text = _close7_gate_log(
                    self, entry.get("build_gate"), f"P7-closeout-{task}-build-candidate", cand_dir
                )
                if _close7_one_int(build_text, "BUILD_EXIT=") != 0:
                    self.fail(f"closeout step 1 {app} build exit is not 0")
                if _close7_label_values(build_text, "BUILD_TSC_PKG_VERSION=") != [CLOSE7_BUILD_TSC[app]]:
                    self.fail(f"closeout step 1 {app} build names another compiler")
                for label, want in (("COLD_STATE=", 1), ("TRACKED_DRIFT=", 0), ("BUILD_TS_API_REQUESTS=", 0)):
                    if _close7_one_int(build_text, label) != want:
                        self.fail(f"closeout step 1 {app} build {label}is not {want}")
            elif "build_gate" in entry:
                self.fail(f"closeout step 1 {app} records a local build gate")

    def test_closeout_step1_primary_cloud(self) -> None:
        """Step 1: the Primary build is the Cloud Build 6b1874be on the source d03c52304."""
        closeout = _close7_load(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        cloud = closeout.get("step1_primary_cloud")
        if not isinstance(cloud, dict):
            self.fail("closeout record holds no Primary cloud build entry")
        assert isinstance(cloud, dict)
        if cloud.get("kind") != "cloud-build" or cloud.get("status") != "SUCCESS":
            self.fail("the closeout Primary entry is not a successful cloud build")
        build_id = cloud.get("build_id")
        if not isinstance(build_id, str) or not CLOUD_BUILD_ID_RE.fullmatch(build_id):
            self.fail("the closeout Primary entry holds no build id")
        assert isinstance(build_id, str)
        if not build_id.startswith(CLOSE7_CLOUD_BUILD_PREFIX):
            self.fail(f"the closeout Primary build is not {CLOSE7_CLOUD_BUILD_PREFIX}")
        if cloud.get("source_commit") != CLOSE7_CLOUD_SOURCE:
            self.fail("the closeout Primary build names another source commit")
        if cloud.get("log") != CLOUD_LOG_REL:
            self.fail(f"the closeout Primary build names another log than {CLOUD_LOG_REL}")
        record = _load_record(self)
        gates = [g for g in record.get("gates", []) if isinstance(g, dict) and g.get("id") == CLOSE7_CLOUD_GATE_ID]
        if len(gates) != 1:
            self.fail("the app record holds no single Primary cloud build gate")
        if gates[0].get("build_id") != build_id or gates[0].get("source_commit") != CLOSE7_CLOUD_SOURCE:
            self.fail("the closeout Primary build differs from the app record gate")
        text = _read_text(REPO_ROOT / CLOUD_LOG_REL)
        if text is None:
            self.fail("the Primary cloud build log is missing")
        assert text is not None
        for label, want in (("CB_BUILD_ID=", build_id), ("CB_SOURCE_COMMIT=", CLOSE7_CLOUD_SOURCE)):
            if _cloud_labeled_value(text, label) != want:
                self.fail(f"the Primary cloud build log {label}differs from the closeout entry")
        if _cloud_labeled_int(text, "CB_DONE=") != 1 or _cloud_labeled_int(text, "BUILD_EXIT=") != 0:
            self.fail("the Primary cloud build log does not end in a passing build")
        if cloud.get("fresh") is not True:
            self.fail("the closeout Primary build is not marked fresh")
        code, head = _tree_git(cand, ["rev-parse", "HEAD"])
        if code != 0:
            self.fail("the candidate HEAD could not be read")
        if head.strip() != CLOSE7_CLOUD_SOURCE:
            code, names = _tree_git(cand, ["diff", "--name-only", CLOSE7_CLOUD_SOURCE, "HEAD"])
            changed = [n for n in names.splitlines() if n.strip()]
            if code != 0 or any(not n.startswith(CLOUD_DIR_REL + "/") for n in changed):
                self.fail("a path outside p75 changed after the Cloud Build source commit")

    def test_closeout_step2_residual(self) -> None:
        """Step 2: the five residual type gates and the two jest gates pass again."""
        closeout = _close7_load(self)
        cand_dir = str(_require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate"))
        residual = closeout.get("step2_residual")
        if not isinstance(residual, dict):
            self.fail("closeout record holds no step2 residual map")
        assert isinstance(residual, dict)
        types = residual.get("types")
        jest = residual.get("jest")
        if not isinstance(types, dict) or set(types) != set(CLOSE7_RESIDUAL_TYPES):
            self.fail("closeout step 2 holds another residual type set")
        if not isinstance(jest, dict) or set(jest) != set(CLOSE7_RESIDUAL_JEST):
            self.fail("closeout step 2 holds another jest set")
        assert isinstance(types, dict) and isinstance(jest, dict)
        for ws in CLOSE7_RESIDUAL_TYPES:
            text = _close7_gate_log(self, types[ws], f"P7-closeout-P7.0-types-{ws}-candidate", cand_dir)
            if _close7_one_int(text, "TYPES_EXIT=") != 0 or _close7_one_int(text, "DIAGNOSTICS=") != 0:
                self.fail(f"closeout step 2 types of {ws} are not clean")
            if _close7_label_values(text, "TSC_VERSION=") != [CLOSE7_TSC]:
                self.fail(f"closeout step 2 types of {ws} run another compiler")
        for app in CLOSE7_RESIDUAL_JEST:
            text = _close7_gate_log(self, jest[app], f"P7-closeout-P7.0-jest-{app}-candidate", cand_dir)
            if _close7_one_int(text, "JEST_SHOWCONFIG_EXIT=") != 0:
                self.fail(f"closeout step 2 jest config of {app} fails")
            lines = _close7_one_int(text, "JEST_SHOWCONFIG_LINES=")
            if lines is None or lines < 1:
                self.fail(f"closeout step 2 jest config of {app} prints no line")

    def test_closeout_step3_consumers(self) -> None:
        """Step 3: the dist probe of each of the 8 consumer apps loads the parser."""
        closeout = _close7_load(self)
        cand_dir = str(_require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate"))
        step3 = closeout.get("step3_consumers")
        if not isinstance(step3, dict):
            self.fail("closeout record holds no step3 consumers map")
        assert isinstance(step3, dict)
        text = _close7_gate_log(self, step3.get("gate"), "P7-closeout-C3-consumers", cand_dir)
        blocks: dict[str, dict[str, str]] = {}
        current: str | None = None
        for line in text.splitlines():
            stripped = line.strip()
            if stripped.startswith("CONSUMER_APP="):
                current = stripped[len("CONSUMER_APP="):].strip()
                if current in blocks:
                    self.fail(f"closeout step 3 log names the consumer {current} twice")
                blocks[current] = {}
            elif current is not None:
                for label in ("DIST_CHECKER_IMPORT=", "DIST_LOAD_OK=", "CONSUMER_OXC_RESOLVED="):
                    if stripped.startswith(label):
                        blocks[current][label] = stripped[len(label):].strip()
        if set(blocks) != set(CLOSE7_CONSUMERS):
            self.fail("closeout step 3 log holds another consumer set than the 8 apps")
        for app, found in blocks.items():
            if found.get("DIST_CHECKER_IMPORT=") != "oxc-parser" or found.get("DIST_LOAD_OK=") != "1":
                self.fail(f"closeout step 3 probe of {app} does not load the parser")
            if not found.get("CONSUMER_OXC_RESOLVED=", "").startswith(cand_dir + "/"):
                self.fail(f"closeout step 3 probe of {app} resolves the parser outside the tree")
        recorded = step3.get("apps")
        if not isinstance(recorded, list) or {
            str(e.get("app")) for e in recorded if isinstance(e, dict)
        } != set(CLOSE7_CONSUMERS):
            self.fail("closeout step 3 record names another consumer set than its log")
        assert isinstance(recorded, list)
        for entry in recorded:
            if entry.get("dist_import") != "oxc-parser" or entry.get("dist_load") != 1:
                self.fail(f"closeout step 3 record of {entry.get('app')} differs from its log")
        if step3.get("named_builds") != "phase-9":
            self.fail("closeout step 3 does not name the other consumer builds as Phase 9 work")

    def test_closeout_step4_install_scan(self) -> None:
        """Step 4: the frozen replay exits 0 and the lock scan finds no new key."""
        closeout = _close7_load(self)
        cand_dir = str(_require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate"))
        install = closeout.get("step4_install")
        scan = closeout.get("step4_lock_scan")
        if not isinstance(install, dict) or not isinstance(scan, dict):
            self.fail("closeout record holds no step4 install or lock scan map")
        assert isinstance(install, dict) and isinstance(scan, dict)
        text = _close7_gate_log(self, install.get("gate"), "P7-closeout-frozen-install", cand_dir)
        if _close7_one_int(text, "FROZEN_EXIT=") != 0 or install.get("frozen_exit") != 0:
            self.fail("closeout frozen install replay does not exit 0")
        if _close7_label_values(text, "TSC_VERSION=") != [CLOSE7_TSC] or install.get("tsc_version") != CLOSE7_TSC:
            self.fail("closeout install proves no 7.0.2 compiler")
        scan_text = _close7_gate_log(self, scan.get("gate"), "P7-closeout-lock-scan", cand_dir)
        for label in CLOSE7_LOCK_LABELS:
            if _close7_one_int(scan_text, f"{label}=") != 0:
                self.fail(f"closeout lock scan {label} is not 0")
            if scan.get(label) != 0:
                self.fail(f"closeout record {label} differs from its log")
        if scan.get("result") != "no new key":
            self.fail("closeout lock scan result is not no new key")

    def test_closeout_step5_owners_pins(self) -> None:
        """Step 5: the compiler owner map is the Phase 6 map plus the two P7.0 aliases, and the pins hold."""
        closeout = _close7_load(self)
        cand = _require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate")
        p6 = _require_dir(self, "P7_P6_CAND_DIR", "the frozen Phase 6 candidate")
        cand_dir = str(cand)
        owners = closeout.get("step5_owner_map")
        if not isinstance(owners, dict):
            self.fail("closeout record holds no step5 owner map")
        assert isinstance(owners, dict)
        base = _p6_last_commit(self)
        code, lock6 = _tree_git(p6, ["show", f"{base}:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the Phase 6 lockfile could not be read")
        code, lock7 = _tree_git(cand, ["show", f"HEAD:{LOCKFILE_NAME}"])
        self.assertEqual(code, 0, "the Phase 7 lockfile could not be read")
        ts6 = _close7_alias_owners(lock6, "typescript")
        ts7 = _close7_alias_owners(lock7, "typescript")
        if ts6 != ts7:
            self.fail("the typescript owner map differs from Phase 6")
        a6 = _close7_alias_owners(lock6, "typescript5")
        a7 = _close7_alias_owners(lock7, "typescript5")
        added = sorted(owner for owner, _version in a7 - a6)
        if added != ["apps/advantage-games", "apps/reading-advantage"] or a6 - a7:
            self.fail("the typescript5 owners are not the Phase 6 owners plus the two P7.0 apps")
        if sorted(owner for owner, _version in a7) != list(CLOSE7_ALIAS_OWNERS_P7):
            self.fail("the typescript5 owner set is not the four owners of R12")
        for key, want in (
            ("typescript_owners_p6", len(ts6)),
            ("typescript_owners_p7", len(ts7)),
            ("typescript5_owners_p6", len(a6)),
            ("typescript5_owners_p7", len(a7)),
        ):
            if owners.get(key) != want:
                self.fail(f"closeout owner map {key} differs from the live lockfiles")
        if owners.get("typescript5_added") != added:
            self.fail("closeout owner map names other added aliases than the lockfiles")
        if owners.get("equals_p6_plus_p70") is not True:
            self.fail("closeout owner map names no equality proof")
        resolution = closeout.get("step5_resolution")
        if not isinstance(resolution, dict):
            self.fail("closeout record holds no step5 resolution map")
        assert isinstance(resolution, dict)
        text = _close7_gate_log(self, resolution.get("gate"), "P7-closeout-resolution-map", cand_dir)
        if _close7_one_int(text, "PIN_ROWS_HOLD=") != 1 or resolution.get("pin_rows_hold") != 1:
            self.fail("closeout resolution pin rows do not hold")
        rows = [line for line in text.splitlines() if line.startswith("RESOLVE ")]
        if len(rows) < 3 or resolution.get("rows") != rows:
            self.fail("closeout resolution rows differ from the log")

    def test_closeout_step6_narrow_gates(self) -> None:
        """Step 6: N1, N4, and N6 pass; N2, N3, N5, and N7 skip only with an importer diff proof."""
        closeout = _close7_load(self)
        cand_dir = str(_require_dir(self, "P7_CAND_DIR", "the Phase 7 candidate"))
        gates = closeout.get("step6_gates")
        skips = closeout.get("step6_skips")
        if not isinstance(gates, dict) or not isinstance(skips, dict):
            self.fail("closeout record holds no step6 gates or skips map")
        assert isinstance(gates, dict) and isinstance(skips, dict)
        for name, (steps, kind) in CLOSE7_NARROW_RUN.items():
            entry = gates.get(name)
            if not isinstance(entry, dict):
                self.fail(f"closeout step 6 holds no {name} entry")
            assert isinstance(entry, dict)
            text = _close7_gate_log(self, entry.get("gate"), f"P7-closeout-{name}", cand_dir)
            if _close7_one_int(text, "COMBINED_EXIT=") != 0:
                self.fail(f"closeout step 6 {name} combined exit is not 0")
            logged = sorted(int(n) for n in re.findall(r"(?m)^STEP_EXIT_(\d+)=", text))
            if logged != list(steps):
                self.fail(f"closeout step 6 {name} log holds other steps than {list(steps)}")
            for step in steps:
                if _close7_one_int(text, f"STEP_EXIT_{step}=") != 0:
                    self.fail(f"closeout step 6 {name} step {step} exit is not 0")
            if kind == "vitest":
                if _close7_fail_names(text):
                    self.fail(f"closeout step 6 {name} log names a failing test")
                counts = _vitest_counts(text)
                if counts is None or counts.get("tests_passed", 0) < 1 or counts.get("tests_failed", 0) != 0:
                    self.fail(f"closeout step 6 {name} log shows no clean passed count")
            else:
                if _close7_one_int(text, "LOADER_OK=") != 1:
                    self.fail(f"closeout step 6 {name} loader does not load")
                for app in CLOSE7_RESIDUAL_JEST:
                    if _close7_label_values(text, f"JEST_OPTIONS_EQUAL_{app}=") != ["true"]:
                        self.fail(f"closeout step 6 {name} jest options of {app} are not equal")
        for name in CLOSE7_NARROW_SKIPPABLE:
            if name in gates and name in skips:
                self.fail(f"closeout step 6 both runs and skips {name}")
            if name not in gates and name not in skips:
                self.fail(f"closeout step 6 neither runs nor skips {name}")
        scan = closeout.get("step4_lock_scan")
        scan_value = scan.get("gate", {}).get("log") if isinstance(scan, dict) else None
        scan_text = _read_text(REPO_ROOT / str(scan_value)) if scan_value else None
        if scan_text is None:
            self.fail("closeout lock-scan log is missing")
        assert scan_text is not None
        for name in skips:
            if _close7_one_int(scan_text, f"IMPORTER_DIFF_{name}=") != 0:
                self.fail(f"closeout lock-scan log holds no IMPORTER_DIFF_{name}=0 proof")
        for name in gates:
            if name in CLOSE7_NARROW_SKIPPABLE:
                self.fail(f"closeout step 6 runs the skippable gate {name} with no record rule")

    def test_closeout_step7_h2(self) -> None:
        """Step 7: H2 on the control tree fails only the BE-1 test by name."""
        closeout = _close7_load(self)
        ctrl = str(_ctrl_dir())
        step7 = closeout.get("step7_h2")
        if not isinstance(step7, dict):
            self.fail("closeout record holds no step7 H2 map")
        assert isinstance(step7, dict)
        text = _close7_gate_log(self, step7.get("gate"), "P7-closeout-H2-verdict", ctrl, (1,))
        names = _close7_fail_names(text)
        if names != {_normalize_failure_name(CLOSE7_H2_NAME)}:
            self.fail("closeout H2 failing set is not the BE-1 test")
        recorded = step7.get("failing_tests")
        if not isinstance(recorded, list) or {_normalize_failure_name(str(n)) for n in recorded} != names:
            self.fail("closeout H2 record failing set differs from its log")
        if CLOSE7_H2_IDENTIFIER not in text:
            self.fail("closeout H2 log shows no BE-1 identifier line")
        found = re.findall(r"(?m)^\s*Tests\s+(\d+) failed \| (\d+) passed", text)
        line = step7.get("tests_line")
        if len(found) != 1 or not isinstance(line, dict):
            self.fail("closeout H2 holds no single Tests failed and passed line")
        assert isinstance(line, dict)
        failed, passed = int(found[0][0]), int(found[0][1])
        if failed != 1 or passed < 1:
            self.fail("closeout H2 counts are not one failed and a passed set")
        if line.get("failed") != failed or line.get("passed") != passed:
            self.fail("closeout H2 record counts differ from its log")

    def test_closeout_step8_earlier_modules(self) -> None:
        """Step 8: the last Phase 5 and Phase 6 commands still pass, by exact count."""
        closeout = _close7_load(self)
        ctrl = str(_ctrl_dir())
        for key, gate_id, want_ran, script_rel, phase_class in (
            ("step8_phase5_command", "P7-closeout-phase5-module", CLOSE7_P5_RAN, CLOSE7_P5_CMD_REL, None),
            ("step8_phase6_command", "P7-closeout-phase6-module", CLOSE7_P6_RAN, CLOSE7_P6_CMD_REL, CLOSE7_P6_PHASE_CLASS),
        ):
            step = closeout.get(key)
            if not isinstance(step, dict):
                self.fail(f"closeout record holds no {key} map")
            assert isinstance(step, dict)
            text = _close7_gate_log(self, step.get("gate"), gate_id, ctrl)
            if _close7_unittest_total(text) != want_ran:
                self.fail(f"closeout {key} log runs another count than {want_ran}")
            ok_lines = len(re.findall(r"(?m)\.\.\. ok$", text))
            if ok_lines != want_ran:
                self.fail(f"closeout {key} log holds {ok_lines} ok lines")
            if not _close7_final_ok(text):
                self.fail(f"closeout {key} result is not OK")
            if step.get("ran") != want_ran or step.get("ok_lines") != want_ran or step.get("result_line") != "OK":
                self.fail(f"closeout {key} record differs from its log")
            if _close7_label_values(text, "CMD=") != [f"bash {REPO_ROOT / script_rel}"]:
                self.fail(f"closeout {key} log ran another command than {script_rel}")
            script = _read_text(REPO_ROOT / script_rel)
            if script is None:
                self.fail(f"closeout command script is missing: {script_rel}")
            assert script is not None
            if phase_class is not None:
                for problem in _close7_command_has(script, phase_class):
                    self.fail(problem)

    def test_closeout_step9_phase7_module(self) -> None:
        """Step 9: the first run fails only this test, and the live re-run passes all.

        The step 9 test reads a recorded log of its own module, so the first
        run cannot show this test as ok (7c.14). The first recorded log may show
        exactly one non-ok test: this one, with `FAILED (failures=1)` and
        `EXIT=1`. The re-run log (the final step 9 evidence) shows every test ok,
        `OK`, and `EXIT=0`. The live run that makes the re-run log cannot read it,
        so only that run, marked by the environment variable `P7_CLOSEOUT_RERUN=1`
        and the same value in its recorded `CMD=` line, may find it missing.
        """
        # Only the frozen closeout record and its recorded logs are read here.
        # The result of the live run is never read, so the check is not circular.
        closeout = _close7_load(self)
        ctrl = str(_ctrl_dir())
        step9 = closeout.get("step9_phase7_module")
        if not isinstance(step9, dict):
            self.fail("closeout record holds no step9 Phase 7 module map")
        assert isinstance(step9, dict)
        if step9.get("note") != CLOSE7_STEP9_NOTE:
            self.fail(f"closeout step 9 record does not state: {CLOSE7_STEP9_NOTE}")
        text = _close7_gate_log(self, step9.get("gate"), "P7-closeout-phase7-module", ctrl, (1,))
        script_cmd = f"bash {REPO_ROOT / CLOSE7_CMD_REL}"
        if _close7_label_values(text, "CMD=") != [script_cmd]:
            self.fail(f"closeout step 9 log ran another command than {CLOSE7_CMD_REL}")
        script = _read_text(REPO_ROOT / CLOSE7_CMD_REL)
        if script is None:
            self.fail(f"closeout command script is missing: {CLOSE7_CMD_REL}")
        assert script is not None
        classes = [f"{CLOSE7_MODULE}.{name}" for name in _module_test_classes()]
        for problem in _close7_command_problems(script, classes):
            self.fail(problem)
        module_names = _module_test_names()
        if CLOSE7_STEP9_SELF not in module_names:
            self.fail("this module holds no step 9 test")
        total = _close7_unittest_total(text)
        if total != len(module_names):
            self.fail(
                f"closeout step 9 log runs {total} tests, and this module holds {len(module_names)}"
            )
        results = _close7_result_lines(text, CLOSE7_MODULE)
        self._close7_names_problems(results, module_names, "first")
        not_ok = {name: status for name, status in results.items() if status != "ok"}
        if not_ok != {CLOSE7_STEP9_SELF: "FAIL"}:
            self.fail(
                "closeout step 9 first log shows a non-ok test other than the step 9 test, "
                f"or none: {sorted(not_ok)}"
            )
        if not _close7_failed_once(text):
            self.fail("closeout step 9 first log does not end in FAILED (failures=1)")
        ok_lines = len(re.findall(r"(?m)\.\.\. ok$", text))
        if (
            step9.get("ran") != total
            or step9.get("ok_lines") != ok_lines
            or ok_lines != total - 1
            or step9.get("failing") != [CLOSE7_STEP9_SELF]
            or step9.get("result_line") != "FAILED (failures=1)"
        ):
            self.fail("closeout step 9 record counts differ from its first log")
        first_start = _close7_one_int(text, "START_EPOCH=")
        final = step9.get("final")
        if not isinstance(final, dict) or step9.get("final_evidence") != CLOSE7_RERUN_ID:
            self.fail("closeout step 9 binds no final evidence")
        assert isinstance(final, dict)
        if (
            final.get("ran") != total
            or final.get("ok_lines") != total
            or final.get("result_line") != "OK"
            or not isinstance(final.get("gate"), dict)
            or final["gate"].get("exit") != 0
        ):
            self.fail("closeout step 9 final evidence record is not a passing run of all tests")
        rerun_rel = f"{CLOSE7_LOGS_REL}/{CLOSE7_RERUN_ID}.log"
        if not (REPO_ROOT / rerun_rel).exists():
            if os.environ.get(CLOSE7_RERUN_ENV) == "1":
                return
            self.fail(f"closeout step 9 re-run log is missing: {rerun_rel}")
        rerun = _close7_gate_log(self, final["gate"], CLOSE7_RERUN_ID, ctrl)
        if _close7_label_values(rerun, "CMD=") != [f"{CLOSE7_RERUN_ENV}=1 {script_cmd}"]:
            self.fail("closeout step 9 re-run log ran another command than the marked script")
        if _close7_unittest_total(rerun) != len(module_names):
            self.fail("closeout step 9 re-run log runs another count than this module holds")
        reresults = _close7_result_lines(rerun, CLOSE7_MODULE)
        self._close7_names_problems(reresults, module_names, "re-run")
        for name in module_names:
            if reresults[name] != "ok":
                self.fail(f"closeout step 9 re-run log shows {name} as {reresults[name]}")
        if not _close7_final_ok(rerun):
            self.fail("closeout step 9 re-run result is not OK")
        rerun_ok = len(re.findall(r"(?m)\.\.\. ok$", rerun))
        if final.get("ran") != len(module_names) or final.get("ok_lines") != rerun_ok or rerun_ok != len(module_names):
            self.fail("closeout step 9 final evidence record differs from the re-run log")
        rerun_start = _close7_one_int(rerun, "START_EPOCH=")
        if first_start is None or rerun_start is None or rerun_start <= first_start:
            self.fail("closeout step 9 re-run log does not follow the first log")

    def _close7_names_problems(
        self, results: dict[str, str], module_names: list[str], which: str
    ) -> None:
        """Fail when a log names no test, or one test, that this module has.

        Args:
            results: The result lines of the log by `Class.test` name.
            module_names: The test names of this module.
            which: The log name for the message.
        """
        missing = [n for n in module_names if n not in results]
        if missing:
            self.fail(f"closeout step 9 {which} log ran no {missing[0]}")
        extra = sorted(set(results) - set(module_names))
        if extra:
            self.fail(f"closeout step 9 {which} log ran a test this module lacks: {extra[0]}")


if __name__ == "__main__":
    unittest.main()
