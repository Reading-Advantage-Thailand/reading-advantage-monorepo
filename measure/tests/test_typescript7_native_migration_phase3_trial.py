#!/usr/bin/env python3
"""Falsification contracts for the Phase 3 TypeScript 7 trial, round A.

Round A covers the trial helpers, the scope rule, and TR1 (create the trial
worktree with the latest stable 7.0.x). The classes are `P3TrialHelperTests`
(green guards: pure helpers with synthetic cases), `P3TrialScopeTests` (red
while `P3_GREEN_COMMITS` is unset), and `P3TrialWorktreeTests` (red: the
`trial-worktree.json` record does not exist yet).

The pure helpers stay for the later rounds. TR2 to TR8 reuse
`latest_stable_7_0`, `parse_time_v`, `parse_diagnostics`, `classify`,
`verdict`, `test_command`, `lock_peer_consumers`, and `escape_added`
(test-strategy.md section 5b.7). The target version is `7.0.2`, the only
stable 7.0.x on the registry at strategy time. Green re-verifies it on the
trial day. No test hardcodes it as the required value. Each version test
recomputes the choice from the registry list.

Targeted Red command (test-strategy.md section 5b.8, TR1):

    PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v \\
        measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialHelperTests \\
        measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialScopeTests \\
        measure.tests.test_typescript7_native_migration_phase3_trial.P3TrialWorktreeTests

Expected base result: `FAILED (failures=N)` with no `errors=` part, where N
is the labeled count of red tests. A missing evidence file makes a test
fail with `self.fail(...)`. It never raises. No count is written into
`spec.md` or `plan.md`.

## The TR1 record

Green writes `evidence/phase3/trial/trial-worktree.json` under the track
folder. Raw logs live in `evidence/phase3/trial/raw-logs/`. The record holds
these top-level keys: `registry`, `worktree`, `state_a`, `state_b`,
`snapshots`, `install_commit`, `lock_key_changes`, `disk_free_mb`, and
`gates`. No key may be named `sha256`, `checksum`, `digest`, `hash`, or
`md5` (AGENTS.md hashing policy). A git commit id (`base_sha`) is repository
identity and is allowed.

- `registry`: `versions_7_0_stable` (a non-empty list), `chosen`, the log
  path, and the labeled line `TS_CHOSEN=<chosen>` in that log.
- `worktree`: `path` (`/home/daniebo/Desktop/rama-worktrees/ts7-trial`),
  `branch` (`ts7/trial-p3`), `base_sha`, and the saved `porcelain` text of
  `git worktree list --porcelain`, which lists both the path and the branch.
- `state_a`: the 5.9.3 control install. Its log holds the labeled line
  `TSC_VERSION=Version 5.9.3`.
- `state_b`: the chosen 7.0.x install. Its log holds the labeled line
  `TSC_VERSION=Version <chosen>`. `ts_resolved` holds exactly one version,
  equal to the chosen. The `why_log` holds the labeled line `TS_SINGLE=1`.
- `snapshots`: the log paths `main_before_log`, `main_after_log`,
  `role_before_log`, and `role_after_log`, plus `after_epoch`. Each log
  holds the text of `git -C <dir> diff -- pnpm-lock.yaml package.json
  pnpm-workspace.yaml` and the labeled quiet lines `MAIN_DIFF_QUIET=` or
  `ROLE_DIFF_QUIET=`. The before and after texts are equal per directory.
  `after_epoch` is not less than the end epoch of `TR1-swap-B`.
- `install_commit`: `sha`, `paths` (exactly `pnpm-lock.yaml` and
  `pnpm-workspace.yaml`), `ws_yaml_lines_changed` (exactly 1),
  `override_before` (`5.9.3`), and `override_after` (the chosen).
- `lock_key_changes`: `added` and `removed` package-key lists, the
  `lock_scan_log` with the labeled lines `LOCK_KEYS_ADDED=` and
  `LOCK_KEYS_REMOVED=`, the `explained_drift` list, and
  `requires_build_added`. `typescript@5.9.3` is removed.
  `typescript@<chosen>` is added. Each other added key matches
  `^@typescript/typescript-.*@<chosen>$` or has an `explained_drift` entry
  with a reason.
- `disk_free_mb`: `before` (6000 or more) and `after`.
- `gates`: one entry per gate id with `id`, `heavy`, `heavy_command`,
  `log`, `start_epoch`, `exit`, and `elapsed_s`. Each heavy entry names
  `HEAVY_PRIORITY=p2` and `HEAVY_MIN_AVAIL_MB=1500` in its command. Its log
  holds lines that start with `HEAVY_RUN_ACTIVE=1` and `HEAVY_PRIORITY=p2`.
  Each `exit` is 0. Each `ELAPSED_S` is below 1800. No two job intervals
  overlap.

## The scope rule

A Green commit on `ts7/phase3` may touch only: the `evidence/phase3/`
folder of this track, the `plan.md` of this track, one flat file
`measure/runs/<track>/green-p3t-*.log`, and `measure/tech-debt.md` under
the Phase 2 append-only rule (no removed line; every added line starts with
`| 2026-` and holds the track id). It may not touch `pnpm-workspace.yaml`,
`pnpm-lock.yaml`, a `package.json`, a `tsconfig*.json`, a file under
`apps/`, `packages/`, or `services/`, `compiler-baseline.json`, a
`phase1-*.json` file, `surface-inventory.json`,
`capture-phase1-baseline.py`, or an existing test module. The orchestrator
passes every Green commit in `P3_GREEN_COMMITS`. The scope tests fail when
the variable is unset or empty.
"""

from __future__ import annotations

import json
import os
import posixpath
import re
import statistics
import subprocess
import unittest
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[2]

from measure.tests.test_typescript7_native_migration_phase2 import (  # noqa: E402
    track_dir_resolve,
)


TRACK_ID = "typescript7_native_migration_20260710"
TRACK_DIR = track_dir_resolve(TRACK_ID)
TRIAL_EVIDENCE_PATH = TRACK_DIR / "evidence" / "phase3" / "trial" / "trial-worktree.json"
RAW_LOGS_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"

TRIAL_PATH = "/home/daniebo/Desktop/rama-worktrees/ts7-trial"
TRIAL_BRANCH = "ts7/trial-p3"
MAIN_ROOT = Path("/home/daniebo/Desktop/reading-advantage-monorepo")
ROLE_WT = REPO_ROOT

EXPECTED_RECORD_KEYS = (
    "registry",
    "worktree",
    "state_a",
    "state_b",
    "snapshots",
    "install_commit",
    "lock_key_changes",
    "disk_free_mb",
    "gates",
)
FORBIDDEN_KEY_NAMES = ("sha256", "checksum", "digest", "hash", "md5")
STABLE_70_PATTERN = re.compile(r"^7\.0\.\d+$")
TRIAL_COMPILER_PATTERN = re.compile(r"^7\.0\.\d+$")
INSTALL_COMMIT_PATHS = ("pnpm-lock.yaml", "pnpm-workspace.yaml")
DISK_FLOOR_MB = 6000
JOB_CAP_S = 1800
MAX_LOAD1 = 1.5
SWAP_GROWTH_CEILING_KIB = 1048576
DEPLOY_PATTERN = re.compile(r"git push|vinext deploy|gcloud|wrangler")


def latest_stable_7_0(versions: list[str]) -> str:
    """Pick the newest stable 7.0.x from a registry version list.

    Args:
        versions: Every version string from the registry query.

    Returns:
        The maximum of the entries that match `^7\\.0\\.\\d+$`.

    Raises:
        ValueError: When no entry matches.
    """
    stable = [v for v in versions if STABLE_70_PATTERN.match(v)]
    if not stable:
        raise ValueError("no stable 7.0.x version in list")
    return max(stable, key=lambda v: tuple(int(p) for p in v.split(".")))


def parse_time_v(text: str) -> dict[str, int]:
    """Read peak RSS, wall time, and exit status from `time -v` output.

    Args:
        text: The full text of the `.time` file.

    Returns:
        Peak RSS in KiB, wall time in ms, and the exit status.

    Raises:
        ValueError: When a labeled line is absent.
    """
    rss = re.search(r"^Maximum resident set size \(kbytes\):\s*(\d+)", text, re.M)
    wall = re.search(r"^Elapsed \(wall clock\) time.*?:\s*(\S+)\s*$", text, re.M)
    status = re.search(r"^Exit status:\s*(\d+)", text, re.M)
    if rss is None or wall is None or status is None:
        raise ValueError("time -v output misses a labeled line")
    parts = wall.group(1).split(":")
    seconds = float(parts[-1])
    factor = 1
    for part in reversed(parts[:-1]):
        factor *= 60
        seconds += int(part) * factor
    return {
        "peak_rss_kib": int(rss.group(1)),
        "elapsed_ms": int(round(seconds * 1000)),
        "exit_status": int(status.group(1)),
    }


def _strip_repo_root(path: str) -> str:
    """Keep the workspace-relative tail of a diagnostic file path.

    Args:
        path: The file path from a diagnostic line.

    Returns:
        The path from `apps/`, `packages/`, or `services/` onward.
    """
    match = re.search(r"(?:^|/)((?:apps|packages|services)/\S+)$", path)
    return match.group(1) if match else path


def parse_diagnostics(text: str) -> list[list[Any]]:
    """Parse TypeScript diagnostic lines into file, line, and code triples.

    Args:
        text: A type-check log.

    Returns:
        One `[file, line, code]` triple per diagnostic line.
    """
    triples: list[list[Any]] = []
    for line in text.splitlines():
        match = re.match(r"^(\S+?)\((\d+),\d+\): error (TS\d+):", line)
        if match is None:
            match = re.match(r"^(\S+?):(\d+):\d+ - error (TS\d+):", line)
        if match is not None:
            triples.append([_strip_repo_root(match.group(1)), int(match.group(2)), match.group(3)])
    return triples


def _triple_set(row: dict[str, Any] | None) -> set[tuple[Any, ...]]:
    """Return the diagnostic triple set of a type-check row.

    Args:
        row: A type-check row, or None.

    Returns:
        The set of `[file, line, code]` triples as tuples.
    """
    if not row:
        return set()
    return {tuple(t) for t in row.get("diagnostics", [])}


def _pair_set(row: dict[str, Any] | None) -> set[tuple[Any, ...]]:
    """Return the failure pair set of a test row.

    Args:
        row: A test run row, or None.

    Returns:
        The set of `[file, test name]` pairs as tuples.
    """
    if not row:
        return set()
    return {tuple(p) for p in row.get("failures", [])}


def _row_is_invalid(row: dict[str, Any] | None) -> tuple[bool, str]:
    """Decide whether a control or trial row is an invalid measurement.

    Args:
        row: A type-check or test row, or None.

    Returns:
        Whether the row is invalid, with the reason.
    """
    if not row:
        return True, "missing-row"
    exit_status = row.get("exit_status", 0)
    if exit_status in (124, 134, 137):
        return True, f"exit-{exit_status}"
    if exit_status != 0 and not row.get("diagnostics") and not row.get("failures") and not row.get("unparsed_tail"):
        return True, "unparsed-failure"
    return False, ""


def classify(
    kind: str,
    control_row: dict[str, Any] | None,
    trial_row: dict[str, Any] | None,
    flake: str | None = None,
    parity: bool = False,
) -> tuple[str, str]:
    """Classify one workspace and kind against the control row.

    Args:
        kind: `types` or `tests`.
        control_row: The 5.9.3 control row, or None.
        trial_row: The 7.0.x trial row, or None.
        flake: The flake rerun result (`pass`, `fail`, or None).
        parity: Whether the `--listFilesOnly` outputs match.

    Returns:
        The class and the cause or reason.
    """
    control_invalid, control_reason = _row_is_invalid(control_row)
    if control_invalid:
        return "invalid-measurement", control_reason
    trial_invalid, trial_reason = _row_is_invalid(trial_row)
    assert trial_row is not None and control_row is not None
    trial_exit = trial_row.get("exit_status", 0)
    if trial_exit in (134, 137):
        if trial_row.get("mem_repeat_exit") in (134, 137):
            return "regression", "memory"
        return "invalid-measurement", trial_reason or f"exit-{trial_exit}"
    if trial_invalid:
        return "invalid-measurement", trial_reason
    if kind == "tests":
        control_pairs = _pair_set(control_row)
        trial_pairs = _pair_set(trial_row)
        if not trial_pairs and trial_exit == 0:
            return "unchanged-pass", ""
        new_pairs = trial_pairs - control_pairs
        if new_pairs:
            if flake == "pass":
                return "flaky", ""
            return "regression", "other"
        if trial_pairs == control_pairs and trial_pairs:
            return "pre-existing", ""
        return "unchanged-pass", ""
    control_triples = _triple_set(control_row)
    trial_triples = _triple_set(trial_row)
    if not trial_triples and trial_exit == 0 and not control_triples and control_row.get("exit_status", 0) == 0:
        return "unchanged-pass", ""
    if trial_triples - control_triples or (trial_exit != 0 and control_row.get("exit_status", 0) == 0):
        return "regression", "other"
    if trial_triples < control_triples or (trial_exit == 0 and (control_triples or control_row.get("exit_status", 0) != 0)):
        if parity:
            return "improved", ""
        return "invalid-measurement", "diagnostics-missing"
    return "pre-existing", ""


def verdict(rows: list[dict[str, Any]]) -> str:
    """Compute the trial verdict from classified rows.

    Args:
        rows: Classified regression rows.

    Returns:
        `regressions-found`, `incomplete`, or `no-regression`.

    Raises:
        ValueError: When a row names a compiler outside `^7\\.0\\.\\d+$`.
    """
    for row in rows:
        compiler = str(row.get("trial_compiler", ""))
        if not TRIAL_COMPILER_PATTERN.match(compiler):
            raise ValueError(f"beta compiler in stable verdict: {compiler}")
    classes = [row.get("class") for row in rows]
    if "regression" in classes:
        return "regressions-found"
    for row in rows:
        if row.get("class") == "invalid-measurement" and row.get("workspace") != "apps/reading-advantage":
            return "incomplete"
    return "no-regression"


def test_command(package_name: str, script: str) -> str:
    """Build the trial test command for one workspace.

    Args:
        package_name: The workspace folder name.
        script: The manifest `test` script text.

    Returns:
        The `pnpm --filter` command with `--maxWorkers=1`.

    Raises:
        ValueError: When the script form is unknown.
    """
    text = script.strip()
    if text in ("vitest run", "vitest run --maxWorkers=1"):
        return f"pnpm --filter {package_name} exec vitest run --maxWorkers=1"
    if text == "jest" or text.startswith("jest "):
        return f"pnpm --filter {package_name} exec jest --maxWorkers=1"
    node_match = re.match(r"^node --test (\S+)$", text)
    if node_match:
        return f"pnpm --filter {package_name} exec node --test {node_match.group(1)}"
    raise ValueError(f"unknown test script form: {script}")


def lock_package_name(key: str) -> str:
    """Strip a pnpm package key to its exact name.

    Args:
        key: A package key such as `tsup@8.3.0` or
            `@trpc/client@11.18.0(typescript@5.9.3)`.

    Returns:
        The exact name, with the scope kept for scoped packages.
    """
    base = key.strip().strip("'\"").split("(", 1)[0]
    head, separator, _tail = base.rpartition("@")
    return head if separator and head else base


def lock_peer_consumers(lock_text: str) -> list[str]:
    """List the exact package names with a `typescript` peer dependency.

    Only the `packages:` section declares peers. Importer paths and snapshot
    keys also hold `peerDependencies` blocks, but they are not package names.

    Args:
        lock_text: The full text of `pnpm-lock.yaml`.

    Returns:
        The sorted exact package names whose package block declares the peer.
    """
    consumers: set[str] = set()
    section: str | None = None
    package_key: str | None = None
    subkey: str | None = None
    for line in lock_text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        indent = len(line) - len(line.lstrip())
        if indent == 0 and stripped.endswith(":"):
            section = stripped[:-1]
            package_key = None
            subkey = None
            continue
        if section != "packages":
            continue
        if indent == 2 and stripped.endswith(":"):
            package_key = stripped[:-1]
            subkey = None
            continue
        if package_key is None:
            continue
        if indent == 4 and stripped.endswith(":"):
            subkey = stripped[:-1].strip().strip("'\"")
            continue
        if (
            subkey == "peerDependencies"
            and indent == 6
            and stripped.startswith("typescript:")
        ):
            if stripped[len("typescript:"):].strip():
                consumers.add(lock_package_name(package_key))
    return sorted(consumers)


def escape_added(diff: str) -> list[str]:
    """Find type-safety escapes on added diff lines.

    Args:
        diff: A unified diff.

    Returns:
        The added lines that add an escape. Anchored patterns only.
    """
    patterns = (
        re.compile(r"^\+\s*(?://|#|<!--)?\s*@ts-ignore\b"),
        re.compile(r"^\+\s*(?://|#|<!--)?\s*@ts-nocheck\b"),
        re.compile(r"^\+\s*(?://|#|<!--)?\s*@ts-expect-error\b"),
        re.compile(r'^\+\s*"ignoreBuildErrors"\s*:\s*true'),
        re.compile(r'^\+\s*"skipLibCheck"\s*:\s*true'),
        re.compile(r'^\+\s*"strict"\s*:\s*false'),
    )
    hits: list[str] = []
    for line in diff.splitlines():
        if line.startswith("+") and not line.startswith("+++"):
            if any(p.search(line) for p in patterns):
                hits.append(line)
    return hits


TR5_NODE_TYPES_ENTRIES = ("node", "vitest/globals")
TR5_BASE_MISSING_ATTRS = object()


def diag_bucket(code: str, message: str) -> str:
    """Map one diagnostic to its TR5 cause bucket.

    Args:
        code: The TypeScript diagnostic code, such as `TS2591`.
        message: The diagnostic message text.

    Returns:
        One of `node`, `vitest-globals`, `js-api`, `baseurl`,
        `asset-module`, `follow-on`, or `other`.
    """
    if code in ("TS5102", "TS5090"):
        return "baseurl"
    if code == "TS2307" and re.search(
        r"\.(png|jpg|jpeg|gif|svg|webp|avif|css|scss|less|woff2?|ttf|eot|mp3|wav|ogg)\b",
        message,
    ):
        return "asset-module"
    if code == "TS2591":
        return "node"
    if code == "TS2503" and "NodeJS" in message:
        return "node"
    if code == "TS2339" and "ImportMeta" in message and re.search(
        r"\b(dirname|filename)\b", message
    ):
        return "node"
    if code == "TS2304" and re.search(
        r"\b(process|global|Buffer|__dirname|__filename|setImmediate|require|module|exports)\b",
        message,
    ):
        return "node"
    if code in ("TS2593", "TS2582"):
        return "vitest-globals"
    if code == "TS2304" and re.search(
        r"\b(describe|it|test|expect|vi|beforeEach|afterEach|beforeAll|afterAll)\b",
        message,
    ):
        return "vitest-globals"
    if code in ("TS2339", "TS2694") and "typescript/lib/version" in message:
        return "js-api"
    if code in ("TS7006", "TS7031", "TS2345", "TS2488"):
        return "follow-on"
    return "other"


def _flatten_json_paths(node: Any, prefix: str = "") -> dict[str, Any]:
    """Flatten a parsed JSON tree into dotted leaf paths.

    Args:
        node: The parsed JSON node.
        prefix: The dotted path of the node.

    Returns:
        Leaf path to value pairs. List items use numeric parts.
    """
    items: dict[str, Any] = {}
    if isinstance(node, dict):
        for key, value in node.items():
            path = f"{prefix}.{key}" if prefix else str(key)
            items.update(_flatten_json_paths(value, path))
    elif isinstance(node, list):
        for index, value in enumerate(node):
            items.update(_flatten_json_paths(value, f"{prefix}.{index}"))
    else:
        items[prefix] = node
    return items


def config_scope_violations(before: Any, after: Any, group: str) -> list[str]:
    """List tsconfig changes that the TR5 group does not allow.

    Args:
        before: The parsed tsconfig at the trial base.
        after: The parsed tsconfig after the group patch.
        group: One of `G1`, `G2`, or `G3`.

    Returns:
        Changed dotted paths outside the group scope. G1 allows only
        a non-empty closed-set `compilerOptions.types` list without `*`,
        only by adding entries: an empty list, a removed list, and the
        removal of an existing entry are violations. G2 allows only the
        `baseUrl` removal, `paths` value changes, and closed-set `types`
        additions for masked rows. G3 allows only `baseUrl` and `paths`
        changes. Every group forbids `include`, `exclude`, `files`,
        `references`, `extends`, escape keys, and any other
        `compilerOptions` key.
    """
    if group not in ("G1", "G2", "G3"):
        return ["group"]
    flat_before = _flatten_json_paths(before)
    flat_after = _flatten_json_paths(after)
    violations: list[str] = []
    escape_keys = (
        "strict",
        "noImplicitAny",
        "strictNullChecks",
        "skipLibCheck",
        "skipDefaultLibCheck",
        "noCheck",
        "ignoreDeprecations",
        "checkJs",
        "noEmit",
    )
    for path in sorted(set(flat_before) | set(flat_after)):
        old = flat_before.get(path, TR5_BASE_MISSING_ATTRS)
        new = flat_after.get(path, TR5_BASE_MISSING_ATTRS)
        if old == new:
            continue
        top = path.split(".")[0]
        if top in ("include", "exclude", "files", "references", "extends"):
            violations.append(path)
            continue
        if top != "compilerOptions":
            violations.append(path)
            continue
        rest = path.split(".")[1:]
        if not rest:
            violations.append(path)
            continue
        key = rest[0]
        if key in escape_keys:
            violations.append(path)
            continue
        if group == "G1":
            if key != "types":
                violations.append(path)
                continue
            flag = _g1_types_violation(before, after)
            if flag is not None and flag not in violations:
                violations.append(flag)
        elif group == "G2":
            if key == "baseUrl":
                continue
            if key == "paths":
                continue
            if key == "types":
                types_after = after.get("compilerOptions", {}).get("types")
                if (
                    isinstance(types_after, list)
                    and types_after
                    and all(e in TR5_NODE_TYPES_ENTRIES for e in types_after)
                ):
                    continue
            violations.append(path)
        else:
            if key in ("baseUrl", "paths"):
                continue
            violations.append(path)
    if group == "G1":
        flag = _g1_types_violation(before, after)
        if flag is not None and flag not in violations:
            violations.append(flag)
    return sorted(violations)


def _g1_types_violation(before: Any, after: Any) -> str | None:
    """Decide whether a G1 `types` change adds a valid narrow list.

    Args:
        before: The parsed tsconfig at the trial base.
        after: The parsed tsconfig after the group patch.

    Returns:
        The violated path, or None when the change only adds a non-empty
        closed-set `types` list. An empty list, a removed list, a non-list,
        an off-list entry, and the removal of an existing entry all violate.
    """
    before_opts = before.get("compilerOptions", {})
    after_opts = after.get("compilerOptions", {})
    if before_opts == after_opts:
        return None
    if not isinstance(before_opts, dict) or not isinstance(after_opts, dict):
        return "compilerOptions.types"
    before_types = before_opts.get("types", TR5_BASE_MISSING_ATTRS)
    after_types = after_opts.get("types", TR5_BASE_MISSING_ATTRS)
    if before_types == after_types:
        return None
    if (
        not isinstance(after_types, list)
        or not after_types
        or any(
            not isinstance(entry, str)
            or entry.strip() != entry
            or "*" in entry
            or entry not in TR5_NODE_TYPES_ENTRIES
            for entry in after_types
        )
    ):
        return "compilerOptions.types"
    if isinstance(before_types, list) and any(
        entry not in after_types for entry in before_types
    ):
        return "compilerOptions.types"
    return None


def check_segments(script: str) -> list[list[str]]:
    """Split a `tsc` check script into its segment argument lists.

    Args:
        script: The manifest `check-types` script text.

    Returns:
        One argument list per `&&` segment.

    Raises:
        ValueError: When any segment does not start with `tsc`.
    """
    parts = [part.strip() for part in script.split(" && ")]
    segments: list[list[str]] = []
    for part in parts:
        tokens = part.split()
        if not tokens or tokens[0] != "tsc":
            raise ValueError(f"unknown check-types segment form: {script!r}")
        segments.append(tokens[1:])
    if not segments:
        raise ValueError(f"unknown check-types segment form: {script!r}")
    return segments


def patch_paths(patch: str) -> list[str]:
    """List the repository paths of a unified patch.

    Args:
        patch: The patch text, as `git format-patch` writes it.

    Returns:
        The `b/` side path of each `diff --git` line, in order.
    """
    paths: list[str] = []
    for line in patch.splitlines():
        match = re.match(r"^diff --git a/(\S+) b/(\S+)$", line)
        if match is not None:
            paths.append(match.group(2))
    return paths


def apply_patch_to_base(patch: str, base_sha: str) -> dict[str, list[str]]:
    """Apply a patch to trial-base file content in a temp folder.

    Args:
        patch: The patch text.
        base_sha: The trial base commit. Every patch path must exist there.

    Returns:
        Each patch path with its before and after text.

    Raises:
        ValueError: When the patch holds no path, a path misses the base,
            or the patch does not apply. It never reads `$WT`.
    """
    import tempfile

    paths = patch_paths(patch)
    if not paths:
        raise ValueError("patch holds no diff --git path")
    tmp = tempfile.mkdtemp(prefix="tr5-fix-")
    before: dict[str, str] = {}
    for path in paths:
        proc = subprocess.run(
            ["git", "-C", str(ROLE_WT), "show", f"{base_sha}:{path}"],
            capture_output=True,
            text=True,
            timeout=60,
        )
        if proc.returncode != 0:
            raise ValueError(f"patch path is not at base: {path}")
        target = Path(tmp) / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(proc.stdout, encoding="utf-8")
        before[path] = proc.stdout
    proc = subprocess.run(
        ["git", "apply", "-"],
        input=patch,
        capture_output=True,
        text=True,
        timeout=60,
        cwd=tmp,
    )
    if proc.returncode != 0:
        raise ValueError(f"patch does not apply to the base content: {proc.stderr.strip()}")
    result: dict[str, list[str]] = {}
    for path in paths:
        after = (Path(tmp) / path).read_text(encoding="utf-8")
        result[path] = [before[path], after]
    return result


def js_api_members(source: str) -> list[str]:
    """List TypeScript API members used in one source file.

    Args:
        source: The source text.

    Returns:
        The sorted member names used through the default, namespace,
        or named import of `typescript`. A named `X as Y` import counts
        as `X`. Anchored patterns only.
    """
    users: set[str] = set()
    for match in re.finditer(
        r"^import\s+([A-Za-z_$][\w$]*)\s*(?:,|\s+from)\s*[\"']typescript[\"']",
        source,
        re.M,
    ):
        users.add(match.group(1))
    for match in re.finditer(
        r"^import\s+\*\s*as\s+([A-Za-z_$][\w$]*)\s+from\s+[\"']typescript[\"']",
        source,
        re.M,
    ):
        users.add(match.group(1))
    named: set[str] = set()
    for match in re.finditer(
        r"^import\s*\{([^}]*)\}\s*from\s+[\"']typescript[\"']", source, re.M
    ):
        for raw in match.group(1).split(","):
            item = raw.strip()
            if not item:
                continue
            if " as " in item:
                item = item.split(" as ")[0].strip()
            if re.fullmatch(r"[A-Za-z_$][\w$]*", item):
                named.add(item)
    members: set[str] = set(named)
    for user in users:
        for match in re.finditer(
            r"\b" + re.escape(user) + r"\.([A-Za-z_$][\w$]*)", source
        ):
            members.add(match.group(1))
    return sorted(members)


def _trial_path_is_allowed(path: str) -> bool:
    """Decide whether a Green commit path stays in the trial scope.

    Args:
        path: A repository-relative path from a Green commit.

    Returns:
        True when a Green commit may touch the path.
    """
    if path == "measure/archive/typescript7_native_migration_20260710/plan.md":
        return True
    if path.startswith("measure/archive/typescript7_native_migration_20260710/evidence/phase3/"):
        return True
    if re.fullmatch(
        r"measure/runs/typescript7_native_migration_20260710/green-p3t-[^/]*\.log", path
    ):
        return True
    if path == "measure/tech-debt.md":
        return True
    return False


def _trial_tech_debt_diff_ok(diff: str) -> bool:
    """Check the Phase 2 append-only rule for a tech-debt diff.

    Args:
        diff: The unified diff of `measure/tech-debt.md`.

    Returns:
        True when no line is removed and every added line starts with
        `| 2026-` and holds the track id.
    """
    for line in diff.splitlines():
        if line.startswith("---") or line.startswith("+++"):
            continue
        if line.startswith("-"):
            return False
        if line.startswith("+"):
            body = line[1:]
            if not body.startswith("| 2026-"):
                return False
            if TRACK_ID not in body:
                return False
    return True


def _denied_trial_path(path: str) -> bool:
    """Decide whether a path is explicitly denied to Green commits.

    Args:
        path: A repository-relative path from a Green commit.

    Returns:
        True when the path must not change in Phase 3.
    """
    if path in ("pnpm-workspace.yaml", "pnpm-lock.yaml"):
        return True
    if path == "package.json" or path.endswith("/package.json"):
        return True
    if re.search(r"tsconfig[^/]*\.json$", path):
        return True
    if path.startswith("apps/") or path.startswith("packages/") or path.startswith("services/"):
        return True
    if path.endswith("compiler-baseline.json"):
        return True
    if re.search(r"phase1-[^/]*\.json$", path):
        return True
    if path.endswith("surface-inventory.json"):
        return True
    if path.endswith("capture-phase1-baseline.py"):
        return True
    if path.startswith("measure/tests/") and path.endswith(".py"):
        return True
    return False


def _run_git(arguments: list[str], workdir: Path = ROLE_WT) -> tuple[int, str]:
    """Run a read-only git command.

    Args:
        arguments: The git arguments.
        workdir: The repository folder.

    Returns:
        The exit code and the combined output.
    """
    proc = subprocess.run(
        ["git", "-C", str(workdir)] + arguments,
        capture_output=True,
        text=True,
        timeout=60,
    )
    return proc.returncode, (proc.stdout + proc.stderr)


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


def _labeled_line_value(text: str, label: str) -> str | None:
    """Read a labeled value from the start of log lines.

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


def _load_record(test: unittest.TestCase) -> dict[str, Any]:
    """Load the TR1 record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record.
    """
    text = _read_text(TRIAL_EVIDENCE_PATH)
    if text is None:
        test.fail(f"TR1 record is missing: {TRIAL_EVIDENCE_PATH}")
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR1 record does not parse: {exc}")
    assert isinstance(record, dict)
    return record


def _record_log(test: unittest.TestCase, value: Any, what: str) -> Path:
    """Resolve a log path from the record, or fail the calling test.

    Args:
        test: The calling test case.
        value: The log path value from the record.
        what: The field name for the message.

    Returns:
        The path under the repository root.
    """
    if not isinstance(value, str) or not value:
        test.fail(f"TR1 record field {what} is not a log path")
    path = REPO_ROOT / value
    if _read_text(path) is None:
        test.fail(f"TR1 log is missing or unreadable: {value}")
    return path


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
                test.fail(f"TR1 record holds a hash key {key!r} at {where}")
            _no_forbidden_keys(test, value, f"{where}.{key}")
    elif isinstance(node, list):
        for index, value in enumerate(node):
            _no_forbidden_keys(test, value, f"{where}[{index}]")


class P3TrialHelperTests(unittest.TestCase):
    """Guards for the pure helpers that TR1 to TR8 reuse."""

    def test_latest_stable_picks_numeric_max(self) -> None:
        """The helper picks 7.0.10 over 7.0.2 by numeric order."""
        self.assertEqual(
            latest_stable_7_0(["7.0.2", "7.0.10", "7.0.1-rc", "7.1.0-beta"]),
            "7.0.10",
        )

    def test_latest_stable_rejects_empty(self) -> None:
        """An empty stable list raises instead of passing by default."""
        with self.assertRaises(ValueError):
            latest_stable_7_0(["7.0.1-rc", "7.1.0-beta"])

    def test_latest_stable_rejects_prerelease_pick(self) -> None:
        """A pre-release never wins over a stable patch."""
        self.assertEqual(latest_stable_7_0(["7.0.1-rc", "7.0.2"]), "7.0.2")

    def test_parse_time_v_reads_labels(self) -> None:
        """The helper reads RSS, wall time, and exit status by label."""
        sample = (
            "Maximum resident set size (kbytes): 123456\n"
            "Elapsed (wall clock) time (h:mm:ss or m:ss): 0:01.50\n"
            "Exit status: 0\n"
        )
        parsed = parse_time_v(sample)
        self.assertEqual(parsed["peak_rss_kib"], 123456)
        self.assertEqual(parsed["elapsed_ms"], 1500)
        self.assertEqual(parsed["exit_status"], 0)

    def test_parse_time_v_rejects_unlabeled(self) -> None:
        """Output without the labels raises instead of guessing."""
        with self.assertRaises(ValueError):
            parse_time_v("123456\n0:01.50\n0\n")

    def test_parse_diagnostics_reads_both_forms(self) -> None:
        """The helper reads tsc and tsgo diagnostic line forms."""
        text = (
            "/home/daniebo/Desktop/rama-worktrees/ts7-trial/packages/types/src/a.ts(12,3): error TS2304: nope\n"
            "packages/domain/src/b.ts:34:5 - error TS2591: nope\n"
            "some banner line without a diagnostic\n"
        )
        self.assertEqual(
            parse_diagnostics(text),
            [
                ["packages/types/src/a.ts", 12, "TS2304"],
                ["packages/domain/src/b.ts", 34, "TS2591"],
            ],
        )

    def test_parse_diagnostics_skips_banner(self) -> None:
        """Lines without a diagnostic code give no triple."""
        self.assertEqual(parse_diagnostics("Found 0 errors.\n"), [])

    def test_classify_regression_on_new_triple(self) -> None:
        """A trial triple outside the control set is a regression."""
        control = {"exit_status": 0, "diagnostics": [["packages/types/src/a.ts", 1, "TS2304"]]}
        trial = {
            "exit_status": 1,
            "diagnostics": [
                ["packages/types/src/a.ts", 1, "TS2304"],
                ["packages/types/src/a.ts", 2, "TS2580"],
            ],
        }
        name, _ = classify("types", control, trial)
        self.assertEqual(name, "regression")

    def test_classify_swapped_code_is_regression(self) -> None:
        """The same count with another code is a regression, not equal."""
        control = {"exit_status": 1, "diagnostics": [["packages/types/src/a.ts", 1, "TS2304"]]}
        trial = {"exit_status": 1, "diagnostics": [["packages/types/src/a.ts", 1, "TS2580"]]}
        name, _ = classify("types", control, trial)
        self.assertEqual(name, "regression")

    def test_classify_subset_needs_parity(self) -> None:
        """A smaller trial set is improved only with equal file lists."""
        control = {
            "exit_status": 1,
            "diagnostics": [
                ["packages/types/src/a.ts", 1, "TS2304"],
                ["packages/types/src/a.ts", 2, "TS2580"],
            ],
        }
        trial = {"exit_status": 0, "diagnostics": []}
        name, _ = classify("types", control, trial, parity=True)
        self.assertEqual(name, "improved")
        name, _ = classify("types", control, trial, parity=False)
        self.assertEqual(name, "invalid-measurement")

    def test_classify_invalid_control_stays_invalid(self) -> None:
        """An out-of-memory control row never becomes a regression."""
        control = {"exit_status": 134, "diagnostics": []}
        trial = {"exit_status": 1, "diagnostics": [["packages/types/src/a.ts", 1, "TS2304"]]}
        name, _ = classify("types", control, trial)
        self.assertEqual(name, "invalid-measurement")

    def test_classify_test_flake_rule(self) -> None:
        """A rerun pass makes a new test failure flaky, not a regression."""
        control = {"exit_status": 0, "failures": []}
        trial = {"exit_status": 1, "failures": [["suite.test.ts", "shows a thing"]]}
        name, _ = classify("tests", control, trial, flake="pass")
        self.assertEqual(name, "flaky")
        name, _ = classify("tests", control, trial, flake="fail")
        self.assertEqual(name, "regression")

    def test_verdict_counts_classes(self) -> None:
        """The verdict follows the classified rows."""
        rows = [
            {"workspace": "packages/types", "class": "unchanged-pass", "trial_compiler": "7.0.2"},
            {"workspace": "packages/domain", "class": "pre-existing", "trial_compiler": "7.0.2"},
        ]
        self.assertEqual(verdict(rows), "no-regression")
        rows.append(
            {"workspace": "apps/reading-advantage", "class": "invalid-measurement", "trial_compiler": "7.0.2"}
        )
        self.assertEqual(verdict(rows), "no-regression")
        rows.append(
            {"workspace": "packages/types", "class": "invalid-measurement", "trial_compiler": "7.0.2"}
        )
        self.assertEqual(verdict(rows), "incomplete")
        rows.append(
            {"workspace": "packages/domain", "class": "regression", "trial_compiler": "7.0.2"}
        )
        self.assertEqual(verdict(rows), "regressions-found")

    def test_verdict_rejects_beta_compiler(self) -> None:
        """A beta compiler row raises instead of deciding the verdict."""
        with self.assertRaises(ValueError):
            verdict([{"workspace": "packages/types", "class": "unchanged-pass", "trial_compiler": "7.1.0-beta"}])

    def test_command_builds_vitest_jest_and_node(self) -> None:
        """The builder maps each known script form to a pinned command."""
        self.assertEqual(
            test_command("my-pkg", "vitest run"),
            "pnpm --filter my-pkg exec vitest run --maxWorkers=1",
        )
        self.assertEqual(
            test_command("my-pkg", "jest"),
            "pnpm --filter my-pkg exec jest --maxWorkers=1",
        )
        self.assertEqual(
            test_command("my-pkg", "node --test run.test.js"),
            "pnpm --filter my-pkg exec node --test run.test.js",
        )
        with self.assertRaises(ValueError):
            test_command("my-pkg", "playwright test")

    def test_lock_peer_consumers_lists_typescript_peers(self) -> None:
        """The scanner names each package block with a typescript peer."""
        lock_text = (
            "importers:\n"
            "\n"
            "  apps/demo:\n"
            "    dependencies:\n"
            "      tsup:\n"
            "        specifier: 8.3.0\n"
            "\n"
            "packages:\n"
            "\n"
            "  tsup@8.3.0:\n"
            "    peerDependencies:\n"
            "      typescript: 5.9.3\n"
            "\n"
            "  vite@8.1.6:\n"
            "    peerDependencies:\n"
            "      fsevents: ~2.3.2\n"
            "\n"
            "  ts-node@10.9.2:\n"
            "    peerDependencies:\n"
            "      typescript: '>=2.7'\n"
        )
        self.assertEqual(lock_peer_consumers(lock_text), ["ts-node", "tsup"])

    def test_lock_peer_consumers_sections(self) -> None:
        """Only packages-section peer blocks count as peer consumers."""
        lock_text = (
            "importers:\n"
            "\n"
            "  apps/demo:\n"
            "    peerDependencies:\n"
            "      typescript: 5.9.3\n"
            "\n"
            "packages:\n"
            "\n"
            "  real-peer@1.0.0:\n"
            "    peerDependencies:\n"
            "      typescript: '>=4'\n"
            "\n"
            "snapshots:\n"
            "\n"
            "  snap@1.0.0:\n"
            "    peerDependencies:\n"
            "      typescript: 5.9.3\n"
        )
        self.assertEqual(lock_peer_consumers(lock_text), ["real-peer"])

    def test_lock_peer_consumers_scoped_and_non_ts(self) -> None:
        """Scoped keys keep the scope; only the typescript peer is counted."""
        lock_text = (
            "packages:\n"
            "\n"
            "  '@scope/parser@2.0.0(typescript@5.9.3)':\n"
            "    peerDependencies:\n"
            "      typescript: 5.9.3\n"
            "      fsevents: ~2.3.2\n"
            "\n"
            "  plain-tool@3.1.0:\n"
            "    peerDependencies:\n"
            "      fsevents: ~2.3.2\n"
            "\n"
            "  '@scope/false-peer@1.0.0':\n"
            "    peerDependenciesMeta:\n"
            "      typescript:\n"
            "        optional: true\n"
        )
        self.assertEqual(lock_peer_consumers(lock_text), ["@scope/parser"])
        self.assertEqual(lock_package_name("@trpc/client@1.0.0(typescript@5.9.3)"), "@trpc/client")

    def test_peer_exactness_rule(self) -> None:
        """The peer exactness rule rejects stray names and missing exact names."""
        rows = [{"consumer": "@scope/parser"}]
        names = ["@scope/parser", "tsup"]
        self.assertEqual(_peer_exactness_problems(rows, ["tsup"], names), [])
        self.assertTrue(_peer_exactness_problems(rows, ["tsup", "apps/demo"], names))
        self.assertTrue(_peer_exactness_problems(rows, [], names))
        self.assertTrue(_peer_exactness_problems(rows, ["tsup"], []))

    def test_ja1_contract_rule(self) -> None:
        """The JA-1 rule gates indirect pairs, actions, and exact candidates."""
        ja1_rows = [
            {
                "workspace": "ws-a", "kind": "tests",
                "consumers": [{
                    "file": "direct.ts", "candidate": "none-yet",
                    "api_members": ["createProgram"],
                }],
            },
            {
                "workspace": "ws-b", "kind": "tests", "candidate": "none-yet",
                "indirect_via": "../a/analyzer.ts", "consumers": [],
            },
        ]
        entries = [
            {
                "workspace": "ws-a", "kind": "tests", "file": "direct.ts",
                "candidate": "none-yet", "owner": "TR7 / Phase 5",
            },
            {
                "workspace": "ws-b", "kind": "tests",
                "indirect_via": "../a/analyzer.ts", "candidate": "none-yet",
                "owner": "TR7 / Phase 5",
                "action": "Probe a supported replacement in Phase 5",
            },
        ]
        self.assertEqual(_ja1_contract_problems(entries, ja1_rows), [])
        broken_candidate = [dict(entries[0], candidate="oxc-parser"), entries[1]]
        self.assertTrue(_ja1_contract_problems(broken_candidate, ja1_rows))
        self.assertTrue(_ja1_contract_problems([entries[0]], ja1_rows))
        no_action = [entries[0], {"k": v for k, v in entries[1].items() if k != "action"}]
        self.assertTrue(_ja1_contract_problems(no_action, ja1_rows))
        self.assertTrue(_ja1_contract_problems(entries, []))
        self.assertTrue(_ja1_contract_problems("not-a-list", ja1_rows))

    def test_escape_added_finds_anchored_escapes(self) -> None:
        """Added escape lines match; plain words and context do not."""
        diff = (
            "--- a/x.ts\n"
            "+++ b/x.ts\n"
            "@@ -1 +1 @@\n"
            " const ok = 1;\n"
            "+// @ts-ignore: undo this\n"
            "+  \"ignoreBuildErrors\": true,\n"
            "+  \"strict\": false,\n"
            "+// the word never appears in a comment\n"
        )
        hits = escape_added(diff)
        self.assertEqual(len(hits), 3)
        self.assertEqual(escape_added(" const never = 1;\n"), [])

    def test_diag_bucket_maps_node_lines(self) -> None:
        """Node globals and the NodeJS namespace map to the node bucket."""
        self.assertEqual(
            diag_bucket(
                "TS2591",
                "Cannot find name 'process'. Do you need to install type definitions for node?",
            ),
            "node",
        )
        self.assertEqual(diag_bucket("TS2503", "Cannot find namespace 'NodeJS'."), "node")
        self.assertEqual(
            diag_bucket("TS2304", "Cannot find name '__dirname'."), "node"
        )

    def test_diag_bucket_maps_test_and_api_lines(self) -> None:
        """Test globals, the JS API, option, asset, and follow-on lines map."""
        self.assertEqual(
            diag_bucket(
                "TS2593",
                "Cannot find name 'describe'. Do you need to install type definitions for a test runner?",
            ),
            "vitest-globals",
        )
        self.assertEqual(
            diag_bucket("TS2304", "Cannot find name 'expect'."), "vitest-globals"
        )
        self.assertEqual(
            diag_bucket(
                "TS2339",
                "Property 'version' does not exist on type 'typeof import(\"typescript/lib/version\")'.",
            ),
            "js-api",
        )
        self.assertEqual(
            diag_bucket("TS5102", "Option 'baseUrl' is deprecated."), "baseurl"
        )
        self.assertEqual(
            diag_bucket(
                "TS2307", "Cannot find module './logo.png' or its type declarations."
            ),
            "asset-module",
        )
        self.assertEqual(
            diag_bucket("TS7006", "Parameter 'name' implicitly has an 'any' type."),
            "follow-on",
        )
        self.assertEqual(
            diag_bucket("TS2451", "Cannot redeclare block-scoped variable 'x'."),
            "other",
        )

    def test_config_scope_g1_allows_only_narrow_types(self) -> None:
        """G1 allows a closed-set types list and forbids every other change."""
        before = {"compilerOptions": {"strict": True}}
        after = {"compilerOptions": {"strict": True, "types": ["node"]}}
        self.assertEqual(config_scope_violations(before, after, "G1"), [])
        self.assertNotEqual(
            config_scope_violations(
                before,
                {"compilerOptions": {"strict": True, "types": ["node", "jest"]}},
                "G1",
            ),
            [],
        )
        self.assertNotEqual(
            config_scope_violations(before, dict(after, exclude=["src"]), "G1"),
            [],
        )
        self.assertNotEqual(
            config_scope_violations(
                {"compilerOptions": {}},
                {"compilerOptions": {"noImplicitAny": False}},
                "G1",
            ),
            [],
        )
        self.assertNotEqual(
            config_scope_violations(
                {"compilerOptions": {}},
                {"compilerOptions": {"types": ["*"]}},
                "G1",
            ),
            [],
        )

    def test_check_segments_splits_tsc_calls(self) -> None:
        """Each `&&` part that starts with tsc gives one argument list."""
        self.assertEqual(
            check_segments("tsc --noEmit && tsc -p tsconfig.test.json"),
            [["--noEmit"], ["-p", "tsconfig.test.json"]],
        )
        self.assertEqual(check_segments("tsc --noEmit"), [["--noEmit"]])
        with self.assertRaises(ValueError):
            check_segments("pnpm build && tsc --noEmit")
        with self.assertRaises(ValueError):
            check_segments("playwright test")

    def test_patch_paths_lists_diff_paths(self) -> None:
        """Each `diff --git` line gives its `b/` side path in order."""
        patch = (
            "From abc Mon Sep 17 00:00:00 2001\n"
            "Subject: fix\n"
            "diff --git a/x/tsconfig.json b/x/tsconfig.json\n"
            "--- a/x/tsconfig.json\n"
            "+++ b/x/tsconfig.json\n"
            "@@ -1 +1 @@\n"
            "-{}\n"
            "+{\"types\": [\"node\"]}\n"
        )
        self.assertEqual(patch_paths(patch), ["x/tsconfig.json"])
        self.assertEqual(patch_paths("no diff here\n"), [])

    def test_apply_patch_to_base_applies_in_temp(self) -> None:
        """A patch built from base content applies without touching the tree."""
        code, out = _run_git(["rev-parse", "HEAD"])
        self.assertEqual(code, 0)
        base_sha = out.strip()
        code, out = _run_git(["show", f"{base_sha}:pnpm-workspace.yaml"])
        self.assertEqual(code, 0)
        first, second = out.splitlines()[:2]
        patch = (
            "diff --git a/pnpm-workspace.yaml b/pnpm-workspace.yaml\n"
            "--- a/pnpm-workspace.yaml\n"
            "+++ b/pnpm-workspace.yaml\n"
            "@@ -1,2 +1,3 @@\n"
            f" {first}\n"
            "+# tr5-guard-probe\n"
            f" {second}\n"
        )
        result = apply_patch_to_base(patch, base_sha)
        self.assertIn("pnpm-workspace.yaml", result)
        before, after = result["pnpm-workspace.yaml"]
        self.assertEqual(before, out)
        self.assertIn("# tr5-guard-probe", after)
        with self.assertRaises(ValueError):
            apply_patch_to_base("no diff here\n", base_sha)
        with self.assertRaises(ValueError):
            apply_patch_to_base(
                "diff --git a/no-such-file.txt b/no-such-file.txt\n"
                "--- a/no-such-file.txt\n"
                "+++ b/no-such-file.txt\n"
                "@@ -0,0 +1 @@\n"
                "+x\n",
                base_sha,
            )

    def test_js_api_members_lists_used_members(self) -> None:
        """Default, namespace, and named typescript imports give members."""
        source = (
            "import ts from \"typescript\";\n"
            "import * as tns from \"typescript\";\n"
            "import { createProgram as cp, transpileModule } from \"typescript\";\n"
            "const p = ts.createProgram([]);\n"
            "const c = ts.getTypeChecker();\n"
            "const n = tns.version;\n"
        )
        self.assertEqual(
            js_api_members(source),
            ["createProgram", "getTypeChecker", "transpileModule", "version"],
        )
        self.assertEqual(js_api_members("const x = 1;\n"), [])

    def test_g1_expected_paths_exclude_mixed_tsconfig(self) -> None:
        """The G1 path set holds no mixed file; the whole row stays G4."""
        paths = _g1_expected_fix_paths(self)
        self.assertNotIn(f"{G1_MIXED_WORKSPACE}/tsconfig.json", paths)
        self.assertEqual(len(paths), len(set(paths)))
        for path in paths:
            self.assertTrue(path.endswith(".json"))
            self.assertNotIn("test-fixtures", path)
            self.assertNotIn("package.json", path)
        record = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        rows = record.get("rows")
        if not isinstance(rows, list):
            self.fail("TR4 regressions.json holds no rows")
            return
        whole = [
            row
            for row in rows
            if isinstance(row, dict)
            and row.get("workspace") == G1_MIXED_WORKSPACE
            and row.get("kind") == "types"
            and row.get("class") == "regression"
            and row.get("cause_class") == "js-api-consumer"
        ]
        self.assertEqual(len(whole), 1)

    def test_diag_bucket_maps_importmeta_dirname_to_node(self) -> None:
        """Real `ImportMeta` node-prop lines map to the node bucket."""
        self.assertEqual(
            diag_bucket(
                "TS2339",
                "Property 'dirname' does not exist on type 'ImportMeta'.",
            ),
            "node",
        )
        self.assertEqual(
            diag_bucket(
                "TS2339",
                "Property 'filename' does not exist on type 'ImportMeta'.",
            ),
            "node",
        )
        self.assertEqual(
            diag_bucket(
                "TS2339",
                "Property 'version' does not exist on type 'typeof import(\"typescript/lib/version\")'.",
            ),
            "js-api",
        )

    def test_config_scope_g1_rejects_empty_and_narrowed_types(self) -> None:
        """An empty list, a removed list, and a narrowed list all violate."""
        self.assertNotEqual(
            config_scope_violations(
                {"compilerOptions": {}}, {"compilerOptions": {"types": []}}, "G1"
            ),
            [],
        )
        self.assertNotEqual(
            config_scope_violations(
                {"compilerOptions": {"types": ["node", "react", "jest"]}},
                {"compilerOptions": {"types": ["node"]}},
                "G1",
            ),
            [],
        )
        self.assertNotEqual(
            config_scope_violations(
                {"compilerOptions": {"types": ["node"]}}, {"compilerOptions": {}}, "G1"
            ),
            [],
        )
        self.assertEqual(
            config_scope_violations(
                {"compilerOptions": {}}, {"compilerOptions": {"types": ["node"]}}, "G1"
            ),
            [],
        )

    def test_rerun_log_content_checker_rejects_mutated_a_log(self) -> None:
        """A failing A log from the wrong commit fails the content check."""
        trial_commit = "62b3654b18503cc47c0544647e340fed38dc1869"
        row: dict[str, Any] = {
            "exit_status": 0,
            "diagnostic_count": 0,
            "diagnostics": [],
        }
        mutated = (
            "TRIAL_HEAD=b345d890fe8dea7309685202824639cc4c8623c8\n"
            "TSC_VERSION=Version 5.9.3\n"
            "SCRIPT_EXIT=1\n"
            "DIAGNOSTICS=1\n"
            "packages/db/src/accounting/doctor.ts(3,15): error TS2591: "
            "Cannot find name 'process'.\n"
        )
        self.assertTrue(check_rerun_log_content(mutated, row, trial_commit, "5.9.3"))
        honest = (
            "TRIAL_HEAD=62b3654b18503cc47c0544647e340fed38dc1869\n"
            "TSC_VERSION=Version 5.9.3\n"
            "SCRIPT_EXIT=0\n"
            "DIAGNOSTICS=0\n"
        )
        self.assertEqual(
            check_rerun_log_content(honest, row, trial_commit, "5.9.3"), []
        )

    def test_diag_bucket_maps_baseurl_lines(self) -> None:
        """Real `baseUrl` removal lines map to the baseurl bucket."""
        self.assertEqual(
            diag_bucket(
                "TS5102",
                "Option 'baseUrl' has been removed. "
                "Please remove it from your configuration.",
            ),
            "baseurl",
        )
        self.assertEqual(
            diag_bucket(
                "TS5090",
                "Non-relative paths are not allowed. "
                "Did you forget a leading './'?",
            ),
            "baseurl",
        )

    def test_config_scope_g2_allows_baseurl_removal(self) -> None:
        """A G2 edit removes `baseUrl` and relativizes `paths` only."""
        before = {
            "compilerOptions": {
                "baseUrl": ".",
                "paths": {"@/*": ["app/*"]},
            }
        }
        after = {
            "compilerOptions": {
                "paths": {"@/*": ["./app/*"]},
            }
        }
        self.assertEqual(config_scope_violations(before, after, "G2"), [])
        renamed = {
            "compilerOptions": {
                "paths": {"@lib/*": ["./app/*"]},
            }
        }
        self.assertEqual(
            config_scope_violations(before, renamed, "G2"),
            [],
        )
        widened = {
            "compilerOptions": {
                "paths": {"@/*": ["./app/*"]},
                "noImplicitAny": False,
            }
        }
        self.assertNotEqual(
            config_scope_violations(before, widened, "G2"),
            [],
        )

    def test_check_segments_splits_accounts_script(self) -> None:
        """The accounts check script splits into two `tsc` segments."""
        self.assertEqual(
            check_segments("tsc --noEmit && tsc --noEmit -p tsconfig.test.json"),
            [["--noEmit"], ["--noEmit", "-p", "tsconfig.test.json"]],
        )

    def test_driver_head_rule_rejects_constant_head(self) -> None:
        """A driver with a hard-coded head fails; a git reader passes."""
        measured = "head = git('rev-parse', 'HEAD').strip()\nprint(f'TRIAL_HEAD={head}')\n"
        self.assertTrue(driver_prints_measured_head(measured))
        constant = (
            "commit = '182f16a2f3aa8071c8c3dfe291a5b4554020b57f'\n"
            "print(f'TRIAL_HEAD={commit}')\n"
        )
        self.assertFalse(driver_prints_measured_head(constant))

    def test_rerun_log_content_checker_rejects_mutated_b_log(self) -> None:
        """A B log from the wrong commit or with a dropped segment fails."""
        trial_commit = "62b3654b18503cc47c0544647e340fed38dc1869"
        row: dict[str, Any] = {
            "exit_status": 0,
            "diagnostic_count": 0,
            "diagnostics": [],
            "segments": [
                {"index": 1, "exit_status": 0, "diagnostic_count": 0},
                {"index": 2, "exit_status": 0, "diagnostic_count": 0},
            ],
        }
        mutated = (
            "TRIAL_HEAD=b345d890fe8dea7309685202824639cc4c8623c8\n"
            "TSC_VERSION=Version 7.0.2\n"
            "SCRIPT_EXIT=0\n"
            "DIAGNOSTICS=0\n"
            "SEGMENT=1\n"
            "SEG_EXIT=0\n"
        )
        self.assertTrue(check_rerun_log_content(mutated, row, trial_commit, "7.0.2"))
        honest = (
            "TRIAL_HEAD=62b3654b18503cc47c0544647e340fed38dc1869\n"
            "TSC_VERSION=Version 7.0.2\n"
            "SCRIPT_EXIT=0\n"
            "DIAGNOSTICS=0\n"
            "SEGMENT=1\n"
            "SEG_EXIT=0\n"
            "SEGMENT=2\n"
            "SEG_EXIT=0\n"
        )
        self.assertEqual(
            check_rerun_log_content(honest, row, trial_commit, "7.0.2"), []
        )

    def test_late_regressions_checker_cases(self) -> None:
        """A listed late triple passes; an unlisted or node triple fails."""
        listed_entry: dict[str, Any] = {
            "workspace": "apps/accounts",
            "group": "G2",
        }
        listed: dict[str, Any] = {
            "exit_status": 1,
            "diagnostic_count": 1,
            "diagnostics": [
                [
                    "lib/server/company-identity-route-bindings.test.ts",
                    93,
                    "TS2339",
                ]
            ],
            "segments": [
                {"index": 1, "exit_status": 0, "diagnostic_count": 0},
                {"index": 2, "exit_status": 1, "diagnostic_count": 1},
            ],
        }
        log_line = (
            "lib/server/company-identity-route-bindings.test.ts(93,25): "
            "error TS2339: Property 'createSourceFile' does not exist on "
            "type 'typeof import(\"typescript/lib/version\")'."
        )
        late_ok = [
            {
                "workspace": "apps/accounts",
                "group": "G2",
                "status": "pm-decision",
                "class": "pm-decision",
                "bucket": "js-api",
                "decision_ref": "JA-1",
                "triples": [listed["diagnostics"][0]],
            }
        ]
        self.assertEqual(
            _g2_rerun_problems_recomputed(listed, log_line, None, late_ok, listed_entry), []
        )
        self.assertTrue(
            _g2_rerun_problems_recomputed(listed, log_line, None, [], listed_entry)
        )
        node_row: dict[str, Any] = {
            "exit_status": 1,
            "diagnostic_count": 1,
            "diagnostics": [["src/x.ts", 1, "TS2591"]],
            "segments": [{"index": 1, "exit_status": 1, "diagnostic_count": 1}],
        }
        node_entry: dict[str, Any] = {
            "workspace": "apps/accounts",
            "group": "G2",
        }
        node_log = "src/x.ts(1,1): error TS2591: Cannot find name 'process'."
        node_late = [
            {
                "workspace": "apps/accounts",
                "group": "G2",
                "status": "pm-decision",
                "class": "pm-decision",
                "bucket": "node",
                "decision_ref": "JA-1",
                "triples": [node_row["diagnostics"][0]],
            }
        ]
        self.assertTrue(
            _g2_rerun_problems_recomputed(node_row, node_log, None, node_late, node_entry)
        )

    def test_late_vitest_globals_needs_follow_up_reference(self) -> None:
        """A listed vitest-globals triple passes only with the reference."""
        triple = ["app/__tests__/phase-w3-ai-adapter.test.ts", 135, "TS2593"]
        message = (
            "Cannot find name 'beforeEach'. Do you need to install type "
            "definitions for a test runner? Try `npm i --save-dev @types/jest`."
        )
        log_line = f"{triple[0]}({triple[1]},3): error TS2593: {message}"
        row: dict[str, Any] = {
            "exit_status": 1,
            "diagnostic_count": 1,
            "diagnostics": [triple],
            "segments": [{"index": 1, "exit_status": 1, "diagnostic_count": 1}],
        }
        entry: dict[str, Any] = {
            "workspace": "apps/marketing",
            "group": "G2",
            "cross_group": "types-default",
        }
        late_ok = [
            {
                "workspace": "apps/marketing",
                "group": "G2",
                "status": "pm-decision",
                "class": "pm-decision",
                "bucket": "vitest-globals",
                "decision_ref": G2_TEST_TYPES_FOLLOW_UP_REF,
                "triples": [triple],
            }
        ]
        self.assertTrue(_g2_entry_late_ok(self, entry, tuple(triple), message, late_ok))
        late_bare = [
            {
                "workspace": "apps/marketing",
                "group": "G2",
                "status": "pm-decision",
                "class": "pm-decision",
                "bucket": "vitest-globals",
                "decision_ref": "JA-1",
                "triples": [triple],
            }
        ]
        case = unittest.TestCase()
        case.maxDiff = None
        problems: list[str] = []
        original_fail = case.fail

        def record_fail(msg: str = "") -> None:
            problems.append(msg)

        case.fail = record_fail  # type: ignore[method-assign]
        try:
            ok = _g2_entry_late_ok(case, entry, tuple(triple), message, late_bare)
        finally:
            case.fail = original_fail  # type: ignore[method-assign]
        self.assertFalse(ok)
        self.assertTrue(problems)
        self.assertIn(G2_TEST_TYPES_FOLLOW_UP_REF, problems[0])
        gate_problems = _g2_rerun_problems_recomputed(
            row, log_line, None, late_bare, entry
        )
        self.assertEqual(len(gate_problems), 1)
        self.assertIn(G2_TEST_TYPES_FOLLOW_UP_REF, gate_problems[0])

    def test_g2_routed_pair_guard_cases(self) -> None:
        """A listed pair passes; an unlisted pair fails."""
        routed = [
            {
                "workspace": "apps/marketing",
                "group": "G2",
                "file": "app/__tests__/phase-1-boot.test.ts",
                "test": "Phase 1: boot",
                "reason": "asserts app/*; tsconfig now declares ./app/*; "
                + G2_ROUTED_G3_REASON,
                "expected_g3_change": G2_ROUTED_G3_CHANGE,
            }
        ]
        pair = ("app/__tests__/phase-1-boot.test.ts", "Phase 1: boot")
        self.assertTrue(_g2_routed_pair_ok(self, "apps/marketing", pair, routed))
        self.assertFalse(
            _g2_routed_pair_ok(
                self, "apps/marketing", ("other/file.test.ts", "Other test"), routed
            )
        )

    def test_g2_full_record_positive_control(self) -> None:
        """A contract-exact record passes every G2 check function."""
        accounts_triples = [
            ["lib/server/company-identity-route-bindings.test.ts", 93, "TS2339"],
            ["lib/server/company-identity-route-bindings.test.ts", 101, "TS2694"],
            ["lib/server/company-identity-route-bindings.test.ts", 95, "TS7006"],
        ]
        marketing_triples = [
            ["app/__tests__/phase-w3-ai-adapter.test.ts", 135, "TS2593"],
            ["app/__tests__/phase-w3-campaigns-auth.test.ts", 111, "TS2593"],
        ]
        js_api_message = (
            "Property 'createSourceFile' does not exist on type "
            "'typeof import(\"typescript/lib/version\")'."
        )
        follow_message = "Parameter 'statement' implicitly has an 'any' type."
        veil_message = (
            "Cannot find name 'beforeEach'. Do you need to install type "
            "definitions for a test runner? Try `npm i --save-dev @types/jest`."
        )
        accounts_lines = (
            f"{accounts_triples[0][0]}(93,25): error TS2339: {js_api_message}\n"
            f"{accounts_triples[1][0]}(101,27): error TS2694: "
            "Namespace '\"typescript/lib/version\"' has no exported member 'Node'.\n"
            f"{accounts_triples[2][0]}(95,44): error TS7006: {follow_message}\n"
        )
        marketing_lines = "".join(
            f"{path}({line},3): error TS2593: {veil_message}\n"
            for path, line, _ in marketing_triples
        )
        header_b = (
            "WS={ws}\nSIDE=B\nTRIAL_HEAD={head}\nTSC_VERSION=Version 7.0.2\n"
            "DRIVER=x\nSCRIPT_EXIT=1\nDIAGNOSTICS={n}\n"
        )
        header_a = (
            "WS={ws}\nSIDE=A\nTRIAL_HEAD={head}\nTSC_VERSION=Version 5.9.3\n"
            "TS_MODULE=/ts59/typescript/package.json VERSION=5.9.3\n"
            "DRIVER=x\nSCRIPT_EXIT=0\nDIAGNOSTICS=0\n"
        )
        head = "10b452e90a2c7a08e7677c92e6228ee1a91801b9"
        entries = [
            {
                "workspace": "apps/accounts",
                "group": "G2",
                "status": "fixed",
                "cross_group": "",
                "unmasked": accounts_triples,
            },
            {
                "workspace": "apps/marketing",
                "group": "G2",
                "status": "fixed",
                "cross_group": "types-default",
                "unmasked": marketing_triples,
            },
        ]
        for clean in (
            "apps/activity-vinext-fixture",
            "apps/workbooks",
            "packages/sales-knowledge",
            "services/worker",
        ):
            entries.append(
                {
                    "workspace": clean,
                    "group": "G2",
                    "status": "fixed",
                    "cross_group": "",
                    "unmasked": [],
                }
            )
        late = [
            {
                "workspace": "apps/accounts",
                "group": "G2",
                "status": "pm-decision",
                "class": "pm-decision",
                "bucket": "js-api",
                "decision_ref": "JA-1",
                "triples": accounts_triples,
            },
            {
                "workspace": "apps/marketing",
                "group": "G2",
                "status": "pm-decision",
                "class": "pm-decision",
                "bucket": "vitest-globals",
                "decision_ref": G2_TEST_TYPES_FOLLOW_UP_REF,
                "triples": marketing_triples,
            },
        ]
        logs = {
            "apps/accounts": (
                header_b.format(ws="apps/accounts", head=head, n=3)
                + accounts_lines
                + "SEGMENT=1\nSEG_EXIT=0\nSEGMENT=2\nSEG_EXIT=1\n"
            ),
            "apps/marketing": (
                header_b.format(ws="apps/marketing", head=head, n=2)
                + marketing_lines
                + "SEGMENT=1\nSEG_EXIT=1\n"
            ),
        }
        messages = {
            "apps/accounts": dict(
                zip(
                    [tuple(t) for t in accounts_triples],
                    [js_api_message, "has no exported member 'Node'.", follow_message],
                    strict=True,
                )
            ),
            "apps/marketing": {
                tuple(t): veil_message for t in marketing_triples
            },
        }
        self.assertEqual(
            _g2_late_triples(self, entries[0], late),
            {tuple(t) for t in accounts_triples},
        )
        self.assertEqual(
            _g2_late_triples(self, entries[1], late),
            {tuple(t) for t in marketing_triples},
        )
        for workspace in ("apps/accounts", "apps/marketing"):
            entry = next(e for e in entries if e["workspace"] == workspace)
            row_set = {
                tuple(t)
                for t in (
                    accounts_triples if workspace == "apps/accounts" else marketing_triples
                )
            }
            row: dict[str, Any] = {
                "exit_status": 1,
                "diagnostic_count": len(row_set),
                "diagnostics": sorted(row_set),
                "segments": (
                    [
                        {"index": 1, "exit_status": 0, "diagnostic_count": 0},
                        {"index": 2, "exit_status": 1, "diagnostic_count": 3},
                    ]
                    if workspace == "apps/accounts"
                    else [{"index": 1, "exit_status": 1, "diagnostic_count": 2}]
                ),
            }
            log_text = logs[workspace]
            for triple in sorted(row_set):
                self.assertTrue(
                    _g2_entry_late_ok(self, entry, triple, messages[workspace][triple], late)
                )
            self.assertEqual(
                _g2_rerun_problems_recomputed(
                    row,
                    log_text,
                    [s["exit_status"] for s in row["segments"]],
                    [i for i in late if i["workspace"] == workspace],
                    entry,
                ),
                [],
            )
            self.assertEqual(
                _g2_compiler_proof(
                    header_a.format(ws=workspace, head=head)
                ),
                G2_PROOF_VERSION_593,
            )
        for clean in (
            "apps/activity-vinext-fixture",
            "apps/workbooks",
            "packages/sales-knowledge",
            "services/worker",
        ):
            entry = next(e for e in entries if e["workspace"] == clean)
            clean_row: dict[str, Any] = {
                "exit_status": 0,
                "diagnostic_count": 0,
                "diagnostics": [],
                "segments": [{"index": 1, "exit_status": 0, "diagnostic_count": 0}],
            }
            self.assertEqual(
                _g2_rerun_problems_recomputed(clean_row, "DIAGNOSTICS=0\n", [0], [], entry),
                [],
            )
        boot_pair = (
            "app/__tests__/phase-1-boot.test.ts",
            "Phase 1: Vinext Scaffold + Monorepo Integration boot smoke > "
            "Scaffold invariants (Phase 1 tasks 1-2) > "
            "tsconfig.json declares the Vinext plugin and @/* → app/* alias",
        )
        routed = [
            {
                "workspace": "apps/marketing",
                "group": "G2",
                "file": boot_pair[0],
                "test": boot_pair[1],
                "reason": "asserts app/*; tsconfig now declares ./app/*; "
                + G2_ROUTED_G3_REASON,
                "expected_g3_change": G2_ROUTED_G3_CHANGE,
            }
        ]
        self.assertTrue(_g2_routed_pair_ok(self, "apps/marketing", boot_pair, routed))
        self.assertTrue(_g2_control_config_ok("CONTROL_CONFIG=committed\n"))
        self.assertFalse(_g2_control_config_ok("TSC_VERSION=Version 5.9.3\n"))
        alias_code = "TS2307"
        alias_message = "Cannot find module '@/lib/server/x' or its type declarations."
        alias_triple = ("apps/other/app/x.ts", 1, alias_code)
        alias_late = [
            {
                "workspace": "apps/other",
                "group": "G2",
                "status": "pm-decision",
                "class": "pm-decision",
                "bucket": "other",
                "decision_ref": "JA-1",
                "triples": [list(alias_triple)],
            }
        ]
        alias_case = unittest.TestCase()
        alias_holder: list[str] = []
        alias_orig = alias_case.fail
        alias_case.fail = alias_holder.append  # type: ignore[method-assign]
        try:
            alias_ok = _g2_entry_late_ok(
                alias_case,
                {"workspace": "apps/other", "group": "G2", "cross_group": ""},
                alias_triple,
                alias_message,
                alias_late,
            )
        finally:
            alias_case.fail = alias_orig  # type: ignore[method-assign]
        self.assertFalse(alias_ok)
        self.assertTrue(alias_holder)
        self.assertIn("consumer files", alias_holder[0])
        other_triple = (
            "lib/server/company-identity-route-bindings.test.ts",
            7,
            "TS9999",
        )
        other_message = "Some odd diagnostic text."
        other_late = [
            {
                "workspace": "apps/accounts",
                "group": "G2",
                "status": "pm-decision",
                "class": "pm-decision",
                "bucket": "other",
                "decision_ref": "JA-1",
                "triples": [list(other_triple)],
            }
        ]
        self.assertTrue(
            _g2_entry_late_ok(
                self,
                {"workspace": "apps/accounts", "group": "G2", "cross_group": ""},
                other_triple,
                other_message,
                other_late,
            )
        )
        gate_log_without_labels = (
            "TRIAL_HEAD=abc\nbuilt 200 modules in 401 ms\n"
            "SCRIPT_EXIT=0\nDIAGNOSTICS=0\n"
        )
        self.assertEqual(_labeled_line_value(gate_log_without_labels, "HTTP_ROOT="), None)
        self.assertNotEqual(_labeled_line_value(gate_log_without_labels, "HTTP_ROOT="), "200")
        verify_log = (
            "TRIAL_HEAD=abc\nBUILD_AFTER=0\nHTTP_ROOT=200\nHTTP_CAMPAIGNS=401\n"
        )
        self.assertEqual(_labeled_line_value(verify_log, "HTTP_ROOT="), "200")
        self.assertEqual(_labeled_line_value(verify_log, "HTTP_CAMPAIGNS="), "401")
        self.assertEqual(
            _labeled_line_value("TRIAL_HEAD=abc\nHTTP_STATUS=200\n", "HTTP_STATUS="),
            "200",
        )
        gated = (
            "TRIAL_HEAD=abc\nDIRTY=0\nPROBE=0\nSCRIPT_EXIT=0\nDIAGNOSTICS=0\n"
        )
        self.assertEqual(_labeled_line_value(gated, "DIRTY="), "0")
        self.assertEqual(_labeled_line_value(gated, "PROBE="), "0")
        self.assertNotEqual(_labeled_line_value(gated, "DIRTY="), "1")

    def test_g2_consumer_files_import_typescript(self) -> None:
        """Each known consumer file exists and imports typescript."""
        for workspace, rel in (
            (
                "apps/accounts",
                "lib/server/company-identity-route-bindings.test.ts",
            ),
            (
                "apps/marketing",
                "app/__tests__/helpers/route-handler-inventory.ts",
            ),
            (
                "apps/marketing",
                "app/__tests__/helpers/phase-7-i18n-contract.ts",
            ),
        ):
            self.assertTrue(
                _g2_file_imports_typescript(workspace, rel), rel
            )
        self.assertFalse(
            _g2_file_imports_typescript("apps/other", "app/x.ts")
        )

    def test_g2_full_record_negative_variants(self) -> None:
        """One broken rule per variant fails the G2 late gate."""
        triple = ["app/__tests__/phase-w3-ai-adapter.test.ts", 135, "TS2593"]
        message = (
            "Cannot find name 'beforeEach'. Do you need to install type "
            "definitions for a test runner? Try `npm i --save-dev @types/jest`."
        )
        entry: dict[str, Any] = {
            "workspace": "apps/marketing",
            "group": "G2",
            "cross_group": "types-default",
        }
        good = [
            {
                "workspace": "apps/marketing",
                "group": "G2",
                "status": "pm-decision",
                "class": "pm-decision",
                "bucket": "vitest-globals",
                "decision_ref": G2_TEST_TYPES_FOLLOW_UP_REF,
                "triples": [triple],
            }
        ]
        case = unittest.TestCase()

        def fails(entry_in: dict[str, Any], late_in: list[Any]) -> str:
            holder: list[str] = []
            original = case.fail
            case.fail = holder.append  # type: ignore[method-assign]
            try:
                ok = _g2_entry_late_ok(case, entry_in, tuple(triple), message, late_in)
            finally:
                case.fail = original  # type: ignore[method-assign]
            self.assertFalse(ok)
            self.assertTrue(holder)
            return holder[0]

        self.assertIn(
            G2_TEST_TYPES_FOLLOW_UP_REF,
            fails(entry, [dict(item, decision_ref="JA-1") for item in good]),
        )
        dropped = dict(entry, cross_group="")
        self.assertIn("cross_group", fails(dropped, good))
        node_message = "Cannot find name 'process'."
        node_triple = ("src/x.ts", 1, "TS2591")
        self.assertIn(
            "never late",
            fails(entry, good + []),
        ) if False else None
        holder2: list[str] = []
        original2 = case.fail
        case.fail = holder2.append  # type: ignore[method-assign]
        try:
            ok2 = _g2_entry_late_ok(case, entry, node_triple, node_message, good)
        finally:
            case.fail = original2  # type: ignore[method-assign]
        self.assertFalse(ok2)
        self.assertIn("never late", holder2[0])
        bad_log = (
            "TS_MODULE=/ts-trial/node_modules/typescript/package.json VERSION=7.0.2\n"
        )
        self.assertEqual(_g2_compiler_proof(bad_log), "7.0.2")
        self.assertNotEqual(_g2_compiler_proof(bad_log), G2_PROOF_VERSION_593)
        self.assertIsNone(_g2_compiler_proof("TSC_VERSION=Version 5.9.3\n"))


class P3TrialScopeTests(unittest.TestCase):
    """Scope rule for Green commits on `ts7/phase3`."""

    def test_scope_helper_accepts_allowed_paths(self) -> None:
        """Evidence, plan, the flat Green log, and tech debt pass."""
        self.assertTrue(
            _trial_path_is_allowed(
                "measure/archive/typescript7_native_migration_20260710/evidence/phase3/trial/trial-worktree.json"
            )
        )
        self.assertTrue(
            _trial_path_is_allowed("measure/archive/typescript7_native_migration_20260710/plan.md")
        )
        self.assertTrue(
            _trial_path_is_allowed(
                "measure/runs/typescript7_native_migration_20260710/green-p3t-tr1-abc1234.log"
            )
        )
        self.assertTrue(_trial_path_is_allowed("measure/tech-debt.md"))

    def test_scope_helper_rejects_product_paths(self) -> None:
        """Manifests, configs, code folders, and baselines fail."""
        for path in (
            "pnpm-lock.yaml",
            "pnpm-workspace.yaml",
            "apps/marketing/package.json",
            "packages/types/tsconfig.json",
            "apps/reading-advantage/src/x.ts",
            "measure/archive/typescript7_native_migration_20260710/compiler-baseline.json",
            "measure/archive/typescript7_native_migration_20260710/phase1-workspace-baseline.json",
            "measure/archive/typescript7_native_migration_20260710/surface-inventory.json",
            "measure/archive/typescript7_native_migration_20260710/capture-phase1-baseline.py",
            "measure/tests/test_typescript7_native_migration_phase2.py",
        ):
            self.assertFalse(_trial_path_is_allowed(path), path)
            self.assertTrue(_denied_trial_path(path), path)

    def test_tech_debt_diff_rule(self) -> None:
        """An append-only row with the track id passes; edits fail."""
        good = "+| 2026-11-28 | row holds typescript7_native_migration_20260710 |\n"
        self.assertTrue(_trial_tech_debt_diff_ok(good))
        removed = "-| 2026-11-28 | old row |\n"
        self.assertFalse(_trial_tech_debt_diff_ok(removed))
        missing_id = "+| 2026-11-28 | row without the id |\n"
        self.assertFalse(_trial_tech_debt_diff_ok(missing_id))
        bad_prefix = "+a row without the date pipe\n"
        self.assertFalse(_trial_tech_debt_diff_ok(bad_prefix))

    def test_summary_invalid_key_counts_invalid_measurement_rows(self) -> None:
        """The invalid summary key counts invalid-measurement rows."""
        rows = [
            {"class": "regression"},
            {"class": "invalid-measurement"},
            {"class": "invalid-measurement"},
        ]
        self.assertEqual(_tr4_summary_want(rows, "invalid"), 2)
        self.assertEqual(_tr4_summary_want(rows, "regression"), 1)
        old = sum(1 for r in rows if r.get("class") == "invalid")
        self.assertEqual(old, 0)

    def test_green_commits_in_scope(self) -> None:
        """Every Green commit touches only the allowed trial paths."""
        commits = os.environ.get("P3_GREEN_COMMITS", "").split()
        if not commits:
            self.fail("P3_GREEN_COMMITS is unset or empty")
        for sha in commits:
            code, output = _run_git(["show", "--name-only", "--format=", sha])
            if code != 0:
                self.fail(f"Green commit does not resolve: {sha}")
            for path in output.splitlines():
                if not path.strip():
                    continue
                if not _trial_path_is_allowed(path.strip()):
                    self.fail(f"Green commit {sha} touches out-of-scope path: {path.strip()}")
                if path.strip() == "measure/tech-debt.md":
                    diff_code, diff = _run_git(["show", "--format=", "--", "measure/tech-debt.md", sha])
                    if diff_code != 0 or not _trial_tech_debt_diff_ok(diff):
                        self.fail(f"Green commit {sha} breaks the tech-debt append rule")

    def test_denied_paths_untouched(self) -> None:
        """No Green commit touches an explicitly denied path."""
        commits = os.environ.get("P3_GREEN_COMMITS", "").split()
        if not commits:
            self.fail("P3_GREEN_COMMITS is unset or empty")
        for sha in commits:
            code, output = _run_git(["show", "--name-only", "--format=", sha])
            if code != 0:
                self.fail(f"Green commit does not resolve: {sha}")
            for path in output.splitlines():
                if path.strip() and _denied_trial_path(path.strip()):
                    self.fail(f"Green commit {sha} touches denied path: {path.strip()}")


class P3TrialWorktreeTests(unittest.TestCase):
    """TR1 record: the trial worktree with the latest stable 7.0.x."""

    def test_record_parses(self) -> None:
        """The record exists, holds the TR1 keys, and adds no hash key."""
        record = _load_record(self)
        for key in EXPECTED_RECORD_KEYS:
            if key not in record:
                self.fail(f"TR1 record misses key: {key}")
        _no_forbidden_keys(self, record, "trial-worktree.json")

    def test_registry_choice_is_latest_stable(self) -> None:
        """The chosen version is the numeric maximum of the stable list."""
        record = _load_record(self)
        registry = record.get("registry")
        if not isinstance(registry, dict):
            self.fail("TR1 record registry block is not a mapping")
        versions = registry.get("versions_7_0_stable")
        if not isinstance(versions, list) or not versions:
            self.fail("TR1 registry versions_7_0_stable list is empty")
        try:
            expected = latest_stable_7_0([str(v) for v in versions])
        except ValueError:
            self.fail("TR1 registry list holds no stable 7.0.x version")
            return
        if registry.get("chosen") != expected:
            self.fail(
                f"TR1 chosen {registry.get('chosen')!r} is not the latest stable {expected!r}"
            )
        log_path = _record_log(self, registry.get("log"), "registry.log")
        text = _read_text(log_path)
        assert text is not None
        chosen_line = _labeled_line_value(text, "TS_CHOSEN=")
        if chosen_line != expected:
            self.fail(f"TR1 log TS_CHOSEN={chosen_line!r} differs from {expected!r}")

    def test_tsc_versions_match_logs(self) -> None:
        """State A reports 5.9.3 and state B reports the chosen 7.0.x."""
        record = _load_record(self)
        chosen = record.get("registry", {}).get("chosen")
        if not isinstance(chosen, str) or not TRIAL_COMPILER_PATTERN.match(chosen):
            self.fail("TR1 record has no valid chosen 7.0.x version")
            return
        for state, label, want in (
            ("state_a", "state A", "Version 5.9.3"),
            ("state_b", "state B", f"Version {chosen}"),
        ):
            block = record.get(state)
            if not isinstance(block, dict):
                self.fail(f"TR1 record {label} block is not a mapping")
                return
            log_path = _record_log(self, block.get("log"), f"{state}.log")
            text = _read_text(log_path)
            assert text is not None
            version = _labeled_line_value(text, "TSC_VERSION=")
            if version != want:
                self.fail(f"TR1 {label} log TSC_VERSION={version!r} differs from {want!r}")

    def test_single_typescript_after_swap(self) -> None:
        """Exactly one TypeScript version resolves after the swap."""
        record = _load_record(self)
        chosen = record.get("registry", {}).get("chosen")
        state_b = record.get("state_b")
        if not isinstance(state_b, dict):
            self.fail("TR1 record state_b block is not a mapping")
            return
        resolved = state_b.get("ts_resolved")
        if not isinstance(resolved, list) or len(resolved) != 1:
            count = len(resolved) if isinstance(resolved, list) else 0
            self.fail(f"TR1 ts_resolved count is {count}, want exactly 1")
            return
        if resolved[0] != chosen:
            self.fail(f"TR1 ts_resolved {resolved[0]!r} differs from chosen {chosen!r}")
        why_path = _record_log(self, state_b.get("why_log"), "state_b.why_log")
        text = _read_text(why_path)
        assert text is not None
        if _labeled_line_value(text, "TS_SINGLE=") != "1":
            self.fail("TR1 why log misses the labeled line TS_SINGLE=1")

    def test_worktree_placement(self) -> None:
        """The trial lives outside the main checkout on its own branch."""
        record = _load_record(self)
        worktree = record.get("worktree")
        if not isinstance(worktree, dict):
            self.fail("TR1 record worktree block is not a mapping")
            return
        if worktree.get("path") != TRIAL_PATH:
            self.fail(f"TR1 worktree path {worktree.get('path')!r} differs from {TRIAL_PATH!r}")
        if worktree.get("branch") != TRIAL_BRANCH:
            self.fail(f"TR1 worktree branch {worktree.get('branch')!r} differs from {TRIAL_BRANCH!r}")
        if TRIAL_PATH.startswith(str(MAIN_ROOT)):
            self.fail("TR1 worktree path must not sit under the main checkout")
        porcelain = worktree.get("porcelain")
        if not isinstance(porcelain, str) or TRIAL_PATH not in porcelain or TRIAL_BRANCH not in porcelain:
            self.fail("TR1 saved porcelain text lists neither the path nor the branch")

    def test_base_follows_strategy(self) -> None:
        """The trial base descends from the phase base with vinext 1.2.0."""
        phase_base = os.environ.get("P3_PHASE_BASE", "")
        if not phase_base:
            self.fail("P3_PHASE_BASE is unset or empty")
            return
        record = _load_record(self)
        base_sha = record.get("worktree", {}).get("base_sha")
        if not isinstance(base_sha, str) or not base_sha:
            self.fail("TR1 record worktree.base_sha is missing")
            return
        code, _ = _run_git(["merge-base", "--is-ancestor", phase_base, base_sha])
        if code != 0:
            self.fail(f"TR1 base {base_sha} does not descend from P3_PHASE_BASE")
        code, ws_yaml = _run_git(["show", f"{base_sha}:pnpm-workspace.yaml"])
        if code != 0 or "typescript: 5.9.3" not in ws_yaml:
            self.fail("TR1 base pnpm-workspace.yaml misses the pin typescript: 5.9.3")
        code, marketing = _run_git(["show", f"{base_sha}:apps/marketing/package.json"])
        if code != 0 or '"vinext": "1.2.0"' not in marketing:
            self.fail('TR1 base apps/marketing/package.json misses "vinext": "1.2.0"')

    def test_main_snapshots_unchanged(self) -> None:
        """The isolation snapshots match before and after the installs."""
        record = _load_record(self)
        snapshots = record.get("snapshots")
        if not isinstance(snapshots, dict):
            self.fail("TR1 record snapshots block is not a mapping")
            return
        for directory in ("main", "role"):
            before_path = _record_log(self, snapshots.get(f"{directory}_before_log"), f"snapshots.{directory}_before_log")
            after_path = _record_log(self, snapshots.get(f"{directory}_after_log"), f"snapshots.{directory}_after_log")
            before = _read_text(before_path)
            after = _read_text(after_path)
            assert before is not None and after is not None
            if before != after:
                self.fail(f"TR1 {directory} snapshot differs before and after the installs")
        after_epoch = snapshots.get("after_epoch")
        if not isinstance(after_epoch, int):
            self.fail("TR1 snapshots.after_epoch is not an integer")
            return
        swap_end = None
        gates = record.get("gates")
        if isinstance(gates, list):
            for gate in gates:
                if isinstance(gate, dict) and gate.get("id") == "TR1-swap-B":
                    start = gate.get("start_epoch")
                    elapsed = gate.get("elapsed_s")
                    if isinstance(start, int) and isinstance(elapsed, (int, float)):
                        swap_end = start + int(elapsed)
        if swap_end is not None and after_epoch < swap_end:
            self.fail("TR1 after_epoch predates the end of TR1-swap-B")

    def test_install_commit_only_pins(self) -> None:
        """The install commit touches the two pin files with one line."""
        record = _load_record(self)
        commit = record.get("install_commit")
        if not isinstance(commit, dict):
            self.fail("TR1 record install_commit block is not a mapping")
            return
        if sorted(commit.get("paths", [])) != sorted(INSTALL_COMMIT_PATHS):
            self.fail(f"TR1 install commit paths {commit.get('paths')!r} differ from the two pin files")
        if commit.get("ws_yaml_lines_changed") != 1:
            self.fail("TR1 ws_yaml_lines_changed is not the labeled integer 1")
        if commit.get("override_before") != "5.9.3":
            self.fail("TR1 override_before is not 5.9.3")
        chosen = record.get("registry", {}).get("chosen")
        if commit.get("override_after") != chosen:
            self.fail("TR1 override_after differs from the chosen version")

    def test_lock_keys_explained(self) -> None:
        """The lock diff swaps the compiler and explains every other key."""
        record = _load_record(self)
        chosen = record.get("registry", {}).get("chosen")
        if not isinstance(chosen, str) or not TRIAL_COMPILER_PATTERN.match(chosen):
            self.fail("TR1 record has no valid chosen 7.0.x version")
            return
        changes = record.get("lock_key_changes")
        if not isinstance(changes, dict):
            self.fail("TR1 record lock_key_changes block is not a mapping")
            return
        added = changes.get("added")
        removed = changes.get("removed")
        if not isinstance(added, list) or not isinstance(removed, list):
            self.fail("TR1 lock_key_changes added and removed lists are missing")
            return
        if "typescript@5.9.3" not in removed:
            self.fail("TR1 lock Key typescript@5.9.3 is not in the removed list")
        if f"typescript@{chosen}" not in added:
            self.fail(f"TR1 lock key typescript@{chosen} is not in the added list")
        drift = changes.get("explained_drift", [])
        drift_names = {entry.get("key") for entry in drift if isinstance(entry, dict)}
        for key in added:
            if key in (f"typescript@{chosen}",):
                continue
            if re.match(rf"^@typescript/typescript-.*@{re.escape(chosen)}$", str(key)):
                continue
            if key not in drift_names:
                self.fail(f"TR1 added lock key {key!r} has no explained_drift entry")
            entry = next(e for e in drift if isinstance(e, dict) and e.get("key") == key)
            if not entry.get("reason"):
                self.fail(f"TR1 explained_drift entry {key!r} holds no reason")
        scan_path = _record_log(self, changes.get("lock_scan_log"), "lock_key_changes.lock_scan_log")
        text = _read_text(scan_path)
        assert text is not None
        for label, values in (("LOCK_KEYS_ADDED=", added), ("LOCK_KEYS_REMOVED=", removed)):
            line = _labeled_line_value(text, label)
            if line is None:
                self.fail(f"TR1 lock scan log misses the labeled line {label}")
                return
            logged = sorted(v.strip() for v in line.split(",") if v.strip())
            if logged != sorted(str(v) for v in values):
                self.fail(f"TR1 {label}log lines differ from the record lists")
        build_added = changes.get("requires_build_added")
        if not isinstance(build_added, int):
            self.fail("TR1 requires_build_added is not a labeled integer")
        elif build_added != 0:
            allowed = set(changes.get("allow_builds", []))
            scan_hits = set(changes.get("requires_build_packages", []))
            if not scan_hits or not scan_hits.issubset(allowed):
                self.fail("TR1 requires_build_added packages are not all in allowBuilds")

    def test_gate_entries_valid(self) -> None:
        """Heavy gates ran at p2, exited 0, and never overlapped."""
        record = _load_record(self)
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR1 record gates list is empty")
            return
        intervals: list[tuple[int, int, str]] = []
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR1 gate entry is not a mapping")
                return
            gate_id = gate.get("id", "?")
            for key in ("heavy", "heavy_command", "log", "start_epoch", "exit", "elapsed_s"):
                if key not in gate:
                    self.fail(f"TR1 gate {gate_id} misses key: {key}")
                    return
            if gate.get("heavy"):
                command = gate.get("heavy_command", "")
                if "HEAVY_PRIORITY=p2" not in command or "HEAVY_MIN_AVAIL_MB=1500" not in command:
                    self.fail(f"TR1 heavy gate {gate_id} misses the p2 priority labels")
                    return
                log_path = _record_log(self, gate.get("log"), f"gates.{gate_id}.log")
                text = _read_text(log_path)
                assert text is not None
                if not any(l.startswith("HEAVY_RUN_ACTIVE=1") for l in text.splitlines()):
                    self.fail(f"TR1 heavy gate {gate_id} log misses HEAVY_RUN_ACTIVE=1")
                    return
                if not any(l.startswith("HEAVY_PRIORITY=p2") for l in text.splitlines()):
                    self.fail(f"TR1 heavy gate {gate_id} log misses HEAVY_PRIORITY=p2")
                    return
            if gate.get("exit") != 0:
                self.fail(f"TR1 gate {gate_id} exit is not 0")
                return
            elapsed = gate.get("elapsed_s")
            if not isinstance(elapsed, (int, float)) or elapsed >= JOB_CAP_S:
                self.fail(f"TR1 gate {gate_id} elapsed time hits the job cap")
                return
            start = gate.get("start_epoch")
            if not isinstance(start, int):
                self.fail(f"TR1 gate {gate_id} start_epoch is not an integer")
                return
            intervals.append((start, start + int(elapsed), str(gate_id)))
        intervals.sort()
        for (first_start, first_end, first_id), (second_start, _, second_id) in zip(intervals, intervals[1:]):
            if second_start < first_end:
                self.fail(f"TR1 gate jobs overlap: {first_id} and {second_id}")

    def test_disk_floor(self) -> None:
        """Free disk meets the floor before the install and is saved after."""
        record = _load_record(self)
        disk = record.get("disk_free_mb")
        if not isinstance(disk, dict):
            self.fail("TR1 record disk_free_mb block is not a mapping")
            return
        before = disk.get("before")
        after = disk.get("after")
        if not isinstance(before, int) or before < DISK_FLOOR_MB:
            self.fail(f"TR1 disk_free_mb.before {before!r} is below the floor {DISK_FLOOR_MB}")
        if not isinstance(after, int):
            self.fail("TR1 disk_free_mb.after is not a saved integer")

    def test_no_deploy_or_push_in_logs(self) -> None:
        """No gate log holds a deploy or push command."""
        record = _load_record(self)
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR1 record gates list is empty")
            return
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR1 gate entry is not a mapping")
                return
            log_value = gate.get("log")
            path = REPO_ROOT / log_value if isinstance(log_value, str) else None
            text = _read_text(path) if path is not None else None
            if text is None:
                self.fail(f"TR1 gate {gate.get('id', '?')} log is missing or unreadable")
                return
            for line in text.splitlines():
                if DEPLOY_PATTERN.search(line):
                    self.fail(f"TR1 gate {gate.get('id', '?')} log holds a deploy or push line")
                    return


# Round B (TR2) contracts live here. They extend the file without changing
# the TR1 assertions above. TR4 reuses this class through subclassing.
TYPECHECK_EVIDENCE_REL = "evidence/phase3/trial/typecheck-ts7.json"
TYPECHECK_TOP_KEYS = (
    "run_list",
    "batches",
    "rows",
    "repeats",
    "checker_variants",
    "gates",
)
TYPECHECK_ROW_KEYS = (
    "workspace",
    "package_name",
    "script",
    "command",
    "compiler",
    "exit_status",
    "diagnostic_count",
    "diagnostics",
    "peak_rss_kib",
    "peak_rss_mib",
    "elapsed_ms",
    "valid",
    "log",
    "time_file",
    "baseline_elapsed_ms",
)
REPEAT_WORKSPACES = ("packages/types", "packages/domain", "apps/primary-advantage")
READING_WORKSPACE = "apps/reading-advantage"
READING_BASELINE_NOTE = "no valid 5.9.3 baseline"
PHASE1_BASELINE_REL = "phase1-workspace-baseline.json"
PHASE1_FILES = (
    "compiler-baseline.json",
    "phase1-workspace-baseline.json",
    "phase1-pre-existing-failures.json",
    "surface-inventory.json",
)
DIAG_CODE_PATTERN = re.compile(r"^TS\d+$")
MANIFEST_PATTERN = re.compile(
    r"^(?:apps|packages|services)/[^/]+/package\.json$|^packages/integrations/[^/]+/package\.json$"
)


def _median_int(values: list[int]) -> int:
    """Return the median of an odd-length integer list.

    Args:
        values: The elapsed values in ms.

    Returns:
        The middle value of the sorted list.
    """
    ordered = sorted(values)
    return ordered[len(ordered) // 2]


def _load_typecheck_record(test: unittest.TestCase, evidence_rel: str) -> dict[str, Any]:
    """Load the type-check evidence file, or fail the calling test.

    Args:
        test: The calling test case.
        evidence_rel: The track-relative evidence path.

    Returns:
        The parsed record.
    """
    path = TRACK_DIR / evidence_rel
    text = _read_text(path)
    if text is None:
        test.fail(f"TR2 record is missing: {path}")
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR2 record does not parse: {exc}")
    assert isinstance(record, dict)
    return record


def _trial_base_sha(test: unittest.TestCase) -> str:
    """Read the trial base SHA from the TR1 record.

    Args:
        test: The calling test case.

    Returns:
        The base SHA string.
    """
    record = _load_record(test)
    base_sha = record.get("worktree", {}).get("base_sha")
    if not isinstance(base_sha, str) or not base_sha:
        test.fail("TR1 record worktree.base_sha is missing")
    return base_sha


def _live_run_list(test: unittest.TestCase, base_sha: str) -> tuple[list[str], dict[str, str]]:
    """Recompute the check-types run list at the trial base.

    Args:
        test: The calling test case.
        base_sha: The trial base commit.

    Returns:
        The ordered run list and the workspace-to-script map.
    """
    code, output = _run_git(["ls-tree", "-r", "--name-only", base_sha])
    if code != 0:
        test.fail("TR2 live scan lists no manifests at the trial base")
    scripts: dict[str, str] = {}
    for path in output.splitlines():
        if not MANIFEST_PATTERN.match(path.strip()):
            continue
        manifest = path.strip()
        workspace = manifest[: -len("/package.json")]
        show_code, show_text = _run_git(["show", f"{base_sha}:{manifest}"])
        if show_code != 0:
            test.fail(f"TR2 live scan cannot read {manifest} at the trial base")
        try:
            data = json.loads(show_text)
        except json.JSONDecodeError as exc:
            test.fail(f"TR2 live scan cannot parse {manifest}: {exc}")
        script = data.get("scripts", {}).get("check-types")
        if isinstance(script, str) and script.strip():
            scripts[workspace] = script.strip()
    if not scripts:
        test.fail("TR2 live scan finds no check-types workspace at the trial base")
    ordered = sorted(scripts)
    plain = [w for w in ordered if "pnpm build" not in scripts[w]]
    built = [w for w in ordered if "pnpm build" in scripts[w]]
    return plain + built, scripts


def _phase1_elapsed_map(test: unittest.TestCase) -> dict[str, Any]:
    """Read the Phase 1 workspace-to-elapsed map.

    Args:
        test: The calling test case.

    Returns:
        The workspace-to-elapsed map in ms.
    """
    path = TRACK_DIR / PHASE1_BASELINE_REL
    text = _read_text(path)
    if text is None:
        test.fail(f"TR2 Phase 1 baseline is missing: {path}")
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR2 Phase 1 baseline does not parse: {exc}")
    rows = data.get("workspaces", [])
    if not isinstance(rows, list) or not rows:
        test.fail("TR2 Phase 1 baseline holds no workspace rows")
    result: dict[str, Any] = {}
    for row in rows:
        if isinstance(row, dict) and row.get("workspace"):
            result[str(row["workspace"])] = row.get("elapsed_ms")
    if not result:
        test.fail("TR2 Phase 1 baseline names no workspace")
    return result


def _row_log_and_time(
    test: unittest.TestCase, row: dict[str, Any], evidence: str
) -> tuple[str, str]:
    """Read the row log and time files, or fail the calling test.

    Args:
        test: The calling test case.
        row: The type-check row.
        evidence: The evidence file name for messages.

    Returns:
        The log text and the time-file text.
    """
    workspace = row.get("workspace", "?")
    log_value = row.get("log")
    time_value = row.get("time_file")
    log_path = REPO_ROOT / log_value if isinstance(log_value, str) else None
    time_path = REPO_ROOT / time_value if isinstance(time_value, str) else None
    log_text = _read_text(log_path) if log_path is not None else None
    time_text = _read_text(time_path) if time_path is not None else None
    if log_text is None:
        test.fail(f"TR2 {evidence} row {workspace} log is missing or unreadable")
    if time_text is None:
        test.fail(f"TR2 {evidence} row {workspace} time file is missing or unreadable")
    assert log_text is not None and time_text is not None
    return log_text, time_text


class P3TrialTypecheckTests(unittest.TestCase):
    """TR2 record: type checks with memory and time on the trial install."""

    EVIDENCE_REL = TYPECHECK_EVIDENCE_REL
    COMPILER_RE = TRIAL_COMPILER_PATTERN

    def test_run_set_equals_live_scan(self) -> None:
        """Row workspaces equal the live scan; the 31 Phase 1 names persist."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR2 rows list is empty")
            return
        assert isinstance(rows, list)
        row_names = [r.get("workspace") for r in rows if isinstance(r, dict)]
        base_sha = _trial_base_sha(self)
        run_list, _ = _live_run_list(self, base_sha)
        if sorted(row_names) != sorted(run_list):
            self.fail("TR2 row workspaces differ from the live scan at the trial base")
        listed = record.get("run_list")
        if not isinstance(listed, list) or [str(w) for w in listed] != row_names:
            self.fail("TR2 run_list differs from the row order")
        phase1 = _phase1_elapsed_map(self)
        for name in phase1:
            if name not in row_names:
                self.fail(f"TR2 rows miss the Phase 1 workspace: {name}")
        found: str | None = None
        gates = record.get("gates")
        if isinstance(gates, list):
            for gate in gates:
                if not isinstance(gate, dict):
                    continue
                text = _read_text(REPO_ROOT / gate["log"]) if isinstance(gate.get("log"), str) else None
                if text is None:
                    continue
                value = _labeled_line_value(text, "WORKSPACES=")
                if value is not None:
                    found = value
                    break
        if found is None:
            self.fail("TR2 gate logs hold no labeled line WORKSPACES=")
        try:
            count = int(found.strip())
        except ValueError:
            self.fail(f"TR2 WORKSPACES={found!r} is not a labeled integer")
            return
        if count != len(rows):
            self.fail(f"TR2 WORKSPACES={count} differs from the row count {len(rows)}")

    def test_rows_complete(self) -> None:
        """Each row holds the 5b.6 keys with real memory, time, and triples."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR2 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR2 row is not a mapping")
                return
            workspace = row.get("workspace", "?")
            for key in TYPECHECK_ROW_KEYS:
                if key not in row:
                    self.fail(f"TR2 row {workspace} misses key: {key}")
                    return
            rss = row.get("peak_rss_kib")
            elapsed = row.get("elapsed_ms")
            if not isinstance(rss, int) or rss <= 0:
                self.fail(f"TR2 row {workspace} peak_rss_kib is not a positive integer")
                return
            if not isinstance(elapsed, int) or elapsed <= 0:
                self.fail(f"TR2 row {workspace} elapsed_ms is not a positive integer")
                return
            mib = row.get("peak_rss_mib")
            if not isinstance(mib, (int, float)) or mib <= 0:
                self.fail(f"TR2 row {workspace} peak_rss_mib is not positive")
                return
            if abs(float(mib) * 1024 - rss) > 60:
                self.fail(f"TR2 row {workspace} peak_rss_mib differs from peak_rss_kib")
                return
            triples = row.get("diagnostics")
            if not isinstance(triples, list):
                self.fail(f"TR2 row {workspace} diagnostics list is missing")
                return
            if row.get("diagnostic_count") != len(triples):
                self.fail(f"TR2 row {workspace} diagnostic_count differs from the triples")
                return
            for triple in triples:
                if (
                    not isinstance(triple, list)
                    or len(triple) != 3
                    or not isinstance(triple[0], str)
                    or not triple[0]
                    or not isinstance(triple[1], int)
                    or not isinstance(triple[2], str)
                    or not DIAG_CODE_PATTERN.match(triple[2])
                ):
                    self.fail(f"TR2 row {workspace} holds a bad triple: {triple!r}")
                    return

    def test_rows_match_raw_logs(self) -> None:
        """Exit, triples, RSS, and time match the log and time file labels."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR2 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR2 row is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            log_text, time_text = _row_log_and_time(self, row, "typecheck")
            try:
                parsed = parse_time_v(time_text)
            except ValueError:
                self.fail(f"TR2 row {workspace} time file misses a labeled line")
                return
            if row.get("exit_status") != parsed["exit_status"]:
                self.fail(f"TR2 row {workspace} exit differs from the time file")
                return
            if row.get("peak_rss_kib") != parsed["peak_rss_kib"]:
                self.fail(f"TR2 row {workspace} RSS differs from the time file")
                return
            if row.get("elapsed_ms") != parsed["elapsed_ms"]:
                self.fail(f"TR2 row {workspace} time differs from the time file")
                return
            for label, want in (
                ("WS_EXIT=", parsed["exit_status"]),
                ("PEAK_RSS_KIB=", parsed["peak_rss_kib"]),
                ("ELAPSED_MS=", parsed["elapsed_ms"]),
            ):
                value = _labeled_line_value(log_text, label)
                if value is None:
                    self.fail(f"TR2 row {workspace} log misses the labeled line {label}")
                    return
                try:
                    seen = int(value.strip())
                except ValueError:
                    self.fail(f"TR2 row {workspace} log {label}{value!r} is not an integer")
                    return
                if seen != want:
                    self.fail(f"TR2 row {workspace} log {label}{seen} differs from {want}")
                    return
            count_line = _labeled_line_value(log_text, "DIAGNOSTICS=")
            if count_line is None:
                self.fail(f"TR2 row {workspace} log misses the labeled line DIAGNOSTICS=")
                return
            try:
                count = int(count_line.strip())
            except ValueError:
                self.fail(f"TR2 row {workspace} DIAGNOSTICS={count_line!r} is not an integer")
                return
            triples = parse_diagnostics(log_text)
            if count != len(triples):
                self.fail(f"TR2 row {workspace} DIAGNOSTICS={count} differs from the log triples")
                return
            stored = row.get("diagnostics")
            if not isinstance(stored, list) or [list(t) for t in stored] != triples:
                self.fail(f"TR2 row {workspace} triples differ from the raw log")
                return
            if row.get("diagnostic_count") != len(triples):
                self.fail(f"TR2 row {workspace} count differs from the raw log triples")
                return

    def test_compiler_label_per_row(self) -> None:
        """Each log TSC_VERSION line matches the row compiler version."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR2 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR2 row is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            compiler = row.get("compiler")
            if not isinstance(compiler, str) or not self.COMPILER_RE.match(compiler):
                self.fail(f"TR2 row {workspace} compiler {compiler!r} is outside the class")
                return
            log_value = row.get("log")
            path = REPO_ROOT / log_value if isinstance(log_value, str) else None
            text = _read_text(path) if path is not None else None
            if text is None:
                self.fail(f"TR2 row {workspace} log is missing or unreadable")
                return
            if _labeled_line_value(text, "TSC_VERSION=") != f"Version {compiler}":
                self.fail(f"TR2 row {workspace} log TSC_VERSION differs from Version {compiler}")
                return

    def test_fail_closed_rules(self) -> None:
        """Failed runs keep evidence; bad exits stay invalid with repeats."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR2 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR2 row is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            valid = row.get("valid")
            if not isinstance(valid, bool):
                self.fail(f"TR2 row {workspace} valid flag is not boolean")
                return
            attempts = row.get("attempts")
            if not isinstance(attempts, int) or attempts < 1:
                self.fail(f"TR2 row {workspace} attempts is not a positive integer")
                return
            exit_status = row.get("exit_status")
            triples = row.get("diagnostics")
            count = len(triples) if isinstance(triples, list) else 0
            if exit_status in (124, 134, 137):
                if valid:
                    self.fail(f"TR2 row {workspace} exit {exit_status} must stay invalid")
                    return
                reason = row.get("invalid_reason")
                if not isinstance(reason, str) or not reason:
                    self.fail(f"TR2 row {workspace} invalid row holds no reason")
                    return
                if attempts != 3 and row.get("final") is not True:
                    self.fail(f"TR2 row {workspace} invalid row has no 3 attempts or final flag")
                    return
                continue
            if exit_status != 0 and count == 0 and not row.get("unparsed_tail"):
                self.fail(f"TR2 row {workspace} failure keeps no unparsed_tail")
                return
            if exit_status != 0 and count == 0 and valid:
                self.fail(f"TR2 row {workspace} failure without diagnostics must stay invalid")
                return

    def test_run_order_rule(self) -> None:
        """Run list matches row order; build workspaces close; batches split."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        rows = record.get("rows")
        run_list = record.get("run_list")
        batches = record.get("batches")
        if not isinstance(rows, list) or not rows:
            self.fail("TR2 rows list is empty")
            return
        assert isinstance(rows, list)
        row_names = [str(r.get("workspace")) for r in rows if isinstance(r, dict)]
        if not isinstance(run_list, list) or [str(w) for w in run_list] != row_names:
            self.fail("TR2 run_list differs from the row order")
            return
        scripts = {str(r.get("workspace")): str(r.get("script", "")) for r in rows if isinstance(r, dict)}
        plain = [w for w in row_names if "pnpm build" not in scripts.get(w, "")]
        built = [w for w in row_names if "pnpm build" in scripts.get(w, "")]
        if row_names != plain + built:
            self.fail("TR2 pnpm build workspaces are not last in path order")
            return
        if plain != sorted(plain) or built != sorted(built):
            self.fail("TR2 run order is not sorted in path order")
            return
        if not isinstance(batches, list) or not batches:
            self.fail("TR2 batches list is empty")
            return
        flat: list[str] = []
        for batch in batches:
            if not isinstance(batch, list) or not batch:
                self.fail("TR2 batch entry is not a non-empty list")
                return
            flat.extend(str(w) for w in batch)
        if flat != row_names:
            self.fail("TR2 batches do not partition the run list in order")
            return
        if len(set(flat)) != len(flat):
            self.fail("TR2 batches hold a duplicate workspace")

    def test_no_tsconfig_edits(self) -> None:
        """Every job log ends with TSCONFIG_CHANGED=0."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR2 gates list is empty")
            return
        assert isinstance(gates, list)
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR2 gate entry is not a mapping")
                return
            gate_id = str(gate.get("id", "?"))
            log_value = gate.get("log")
            path = REPO_ROOT / log_value if isinstance(log_value, str) else None
            text = _read_text(path) if path is not None else None
            if text is None:
                self.fail(f"TR2 gate {gate_id} log is missing or unreadable")
                return
            if not any(line.startswith("TSCONFIG_CHANGED=0") for line in text.splitlines()):
                self.fail(f"TR2 gate {gate_id} log misses TSCONFIG_CHANGED=0")
                return

    def test_repeat_runs_and_summary(self) -> None:
        """Three named workspaces hold 3 valid runs with a true summary."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        repeats = record.get("repeats")
        if not isinstance(repeats, dict) or not repeats:
            self.fail("TR2 repeats block is empty")
            return
        for workspace in REPEAT_WORKSPACES:
            entry = repeats.get(workspace)
            if not isinstance(entry, dict):
                self.fail(f"TR2 repeats miss the workspace: {workspace}")
                return
            runs = entry.get("runs")
            if not isinstance(runs, list) or len(runs) != 3:
                self.fail(f"TR2 repeats for {workspace} do not hold 3 runs")
                return
            values: list[int] = []
            for run in runs:
                if not isinstance(run, dict):
                    self.fail(f"TR2 repeat run for {workspace} is not a mapping")
                    return
                elapsed = run.get("elapsed_ms")
                if not isinstance(elapsed, int) or elapsed <= 0:
                    self.fail(f"TR2 repeat run for {workspace} elapsed_ms is not positive")
                    return
                time_value = run.get("time_file")
                time_path = REPO_ROOT / time_value if isinstance(time_value, str) else None
                time_text = _read_text(time_path) if time_path is not None else None
                if time_text is None:
                    self.fail(f"TR2 repeat run for {workspace} time file is missing")
                    return
                try:
                    parsed = parse_time_v(time_text)
                except ValueError:
                    self.fail(f"TR2 repeat run for {workspace} time file misses a label")
                    return
                if parsed["elapsed_ms"] != elapsed:
                    self.fail(f"TR2 repeat run for {workspace} time differs from the file")
                    return
                values.append(elapsed)
            summary = entry.get("summary")
            if not isinstance(summary, dict):
                self.fail(f"TR2 repeats for {workspace} hold no summary")
                return
            if summary.get("median_ms") != _median_int(values):
                self.fail(f"TR2 repeats for {workspace} median differs from the runs")
                return
            if summary.get("min_ms") != min(values) or summary.get("max_ms") != max(values):
                self.fail(f"TR2 repeats for {workspace} range differs from the runs")

    def test_checker_variants(self) -> None:
        """The 3 slowest valid rows hold a checkers-1 or not-available row."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        rows = record.get("rows")
        variants = record.get("checker_variants")
        if not isinstance(rows, list) or not rows:
            self.fail("TR2 rows list is empty")
            return
        assert isinstance(rows, list)
        if not isinstance(variants, list) or len(variants) != 3:
            self.fail("TR2 checker_variants list does not hold 3 rows")
            return
        assert isinstance(variants, list)
        valid_rows = [r for r in rows if isinstance(r, dict) and r.get("valid") is True]
        if len(valid_rows) < 3:
            self.fail("TR2 rows hold fewer than 3 valid rows")
            return
        valid_rows.sort(key=lambda r: int(r.get("elapsed_ms", 0)), reverse=True)
        want = [str(r.get("workspace")) for r in valid_rows[:3]]
        seen = [str(v.get("workspace")) for v in variants if isinstance(v, dict)]
        if sorted(seen) != sorted(want):
            self.fail("TR2 checker variants do not cover the 3 slowest valid rows")
            return
        for variant in variants:
            if not isinstance(variant, dict):
                self.fail("TR2 checker variant is not a mapping")
                return
            workspace = str(variant.get("workspace", "?"))
            kind = variant.get("variant")
            if kind not in ("checkers-1", "not-available"):
                self.fail(f"TR2 checker variant for {workspace} names no known variant")
                return
            log_value = variant.get("log")
            path = REPO_ROOT / log_value if isinstance(log_value, str) else None
            text = _read_text(path) if path is not None else None
            if text is None:
                self.fail(f"TR2 checker variant for {workspace} log is missing")
                return
            if kind == "checkers-1":
                if not any(line.startswith("VARIANT=checkers-1") for line in text.splitlines()):
                    self.fail(f"TR2 checker variant for {workspace} log misses VARIANT=checkers-1")
                    return
            else:
                reason = variant.get("reason")
                if not isinstance(reason, str) or len(reason) < 10:
                    self.fail(f"TR2 checker variant for {workspace} holds no reason")
                    return

    def test_baseline_columns(self) -> None:
        """Phase 1 values anchor the 31 rows; reading stays without baseline."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR2 rows list is empty")
            return
        assert isinstance(rows, list)
        phase1 = _phase1_elapsed_map(self)
        by_name = {str(r.get("workspace")): r for r in rows if isinstance(r, dict)}
        for name, elapsed in phase1.items():
            row = by_name.get(name)
            if row is None:
                self.fail(f"TR2 rows miss the Phase 1 workspace: {name}")
                return
            if row.get("baseline_elapsed_ms") != elapsed:
                self.fail(f"TR2 row {name} baseline_elapsed_ms differs from Phase 1")
                return
        for row in rows:
            if not isinstance(row, dict):
                continue
            name = str(row.get("workspace", "?"))
            if name not in phase1 and row.get("baseline_elapsed_ms") is not None:
                self.fail(f"TR2 row {name} is new but baseline_elapsed_ms is not null")
                return
        reading = by_name.get(READING_WORKSPACE)
        if reading is None:
            self.fail(f"TR2 rows miss the workspace: {READING_WORKSPACE}")
            return
        if reading.get("baseline_valid") is not False:
            self.fail("TR2 reading row baseline_valid is not false")
            return
        if reading.get("baseline_note") != READING_BASELINE_NOTE:
            self.fail("TR2 reading row baseline_note misses the no-baseline text")
            return
        base_sha = _trial_base_sha(self)
        for rel in PHASE1_FILES:
            code, output = _run_git(["diff", "--name-only", base_sha, "--", f"measure/archive/{TRACK_ID}/{rel}"])
            if code != 0:
                self.fail(f"TR2 baseline diff check stops for {rel}")
                return
            if output.strip():
                self.fail(f"TR2 Phase 1 file differs against the trial base: {rel}")
                return

    def test_gate_entries_valid(self) -> None:
        """Heavy gates ran at p2, exited 0, and never overlapped."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR2 gates list is empty")
            return
        intervals: list[tuple[int, int, str]] = []
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR2 gate entry is not a mapping")
                return
            gate_id = str(gate.get("id", "?"))
            for key in ("heavy", "heavy_command", "log", "start_epoch", "exit", "elapsed_s"):
                if key not in gate:
                    self.fail(f"TR2 gate {gate_id} misses key: {key}")
                    return
            if gate.get("heavy"):
                command = gate.get("heavy_command", "")
                if "HEAVY_PRIORITY=p2" not in command or "HEAVY_MIN_AVAIL_MB=1500" not in command:
                    self.fail(f"TR2 heavy gate {gate_id} misses the p2 priority labels")
                    return
                log_value = gate.get("log")
                path = REPO_ROOT / log_value if isinstance(log_value, str) else None
                text = _read_text(path) if path is not None else None
                if text is None:
                    self.fail(f"TR2 heavy gate {gate_id} log is missing or unreadable")
                    return
                if not any(line.startswith("HEAVY_RUN_ACTIVE=1") for line in text.splitlines()):
                    self.fail(f"TR2 heavy gate {gate_id} log misses HEAVY_RUN_ACTIVE=1")
                    return
                if not any(line.startswith("HEAVY_PRIORITY=p2") for line in text.splitlines()):
                    self.fail(f"TR2 heavy gate {gate_id} log misses HEAVY_PRIORITY=p2")
                    return
            if gate.get("exit") != 0:
                self.fail(f"TR2 gate {gate_id} exit is not 0")
                return
            elapsed = gate.get("elapsed_s")
            if not isinstance(elapsed, (int, float)) or elapsed >= JOB_CAP_S:
                self.fail(f"TR2 gate {gate_id} elapsed time hits the job cap")
                return
            start = gate.get("start_epoch")
            if not isinstance(start, int):
                self.fail(f"TR2 gate {gate_id} start_epoch is not an integer")
                return
            intervals.append((start, start + int(elapsed), gate_id))
        intervals.sort()
        for ( _first_start, first_end, first_id), (second_start, _second_end, second_id) in zip(
            intervals, intervals[1:]
        ):
            if second_start < first_end:
                self.fail(f"TR2 gate jobs overlap: {first_id} and {second_id}")

    def test_no_deploy_or_push_in_logs(self) -> None:
        """No gate log holds a deploy or push command."""
        record = _load_typecheck_record(self, self.EVIDENCE_REL)
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR2 gates list is empty")
            return
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR2 gate entry is not a mapping")
                return
            log_value = gate.get("log")
            path = REPO_ROOT / log_value if isinstance(log_value, str) else None
            text = _read_text(path) if path is not None else None
            if text is None:
                self.fail(f"TR2 gate {gate.get('id', '?')} log is missing or unreadable")
                return
            for line in text.splitlines():
                if DEPLOY_PATTERN.search(line):
                    self.fail(f"TR2 gate {gate.get('id', '?')} log holds a deploy or push line")
                    return


# Round B (TR3) contracts live here. They extend the file without changing the
# TR1 and TR2 assertions above. TR4 reuses the test class for the control rows
# through subclassing. The PM deviation of 2026-11-28 16:32 replaces the load
# ceiling of 1.5 in test-strategy.md section 5b.4 item 8. The new ceiling is 6
# on the 12-core host, with a 60 s wait cap per workspace. Section 5b.0 row 3
# and orchestrator decision Q3 keep the partial control: TR3 holds only the
# 7.0.2 rows. TR4 runs control tests for the workspaces that fail under B.
TEST_RUN_EVIDENCE_REL = "evidence/phase3/trial/tests-ts7.json"
TEST_RUN_TOP_KEYS = ("rows", "gates", "load_policy")
TEST_RUN_ROW_KEYS = (
    "workspace",
    "runner",
    "script",
    "command",
    "exit_status",
    "files_total",
    "files_failed",
    "tests_total",
    "tests_passed",
    "tests_failed",
    "tests_skipped",
    "failures",
    "shards",
    "peak_rss_kib",
    "elapsed_ms",
    "valid",
    "invalid_reason",
    "no_test_files",
    "log",
    "time_file",
)
TR3_MAX_LOAD1 = 6
TR3_LOAD_WAIT_CAP_S = 60
NO_MATCHING_PHASE1 = "no matching entry"
PHASE1_PRE_EXISTING_REL = "phase1-pre-existing-failures.json"
ANSI_ESCAPE_RE = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")
KNOWN_RUNNERS = ("vitest", "jest", "node-test")
SUITE_FAILED_TO_RUN = "suite failed to run"


def _strip_ansi(text: str) -> str:
    """Remove ANSI color escapes from a test log.

    Args:
        text: The raw log text.

    Returns:
        The log text without color escapes.
    """
    return ANSI_ESCAPE_RE.sub("", text)


def _load_test_run_record(test: unittest.TestCase) -> dict[str, Any]:
    """Load the TR3 evidence record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record.
    """
    path = TRACK_DIR / TEST_RUN_EVIDENCE_REL
    text = _read_text(path)
    if text is None:
        test.fail(f"TR3 record is missing: {path}")
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR3 record does not parse: {exc}")
    assert isinstance(record, dict)
    return record


def _live_test_scan(test: unittest.TestCase, base_sha: str) -> tuple[list[str], dict[str, str]]:
    """Recompute the test-script workspaces at the trial base.

    Args:
        test: The calling test case.
        base_sha: The trial base commit.

    Returns:
        The sorted workspace list and the workspace-to-script map.
    """
    code, output = _run_git(["ls-tree", "-r", "--name-only", base_sha])
    if code != 0:
        test.fail("TR3 live scan lists no manifests at the trial base")
    scripts: dict[str, str] = {}
    for path in output.splitlines():
        manifest = path.strip()
        if not MANIFEST_PATTERN.match(manifest):
            continue
        show_code, show_text = _run_git(["show", f"{base_sha}:{manifest}"])
        if show_code != 0:
            test.fail(f"TR3 live scan cannot read {manifest} at the trial base")
        try:
            data = json.loads(show_text)
        except json.JSONDecodeError as exc:
            test.fail(f"TR3 live scan cannot parse {manifest}: {exc}")
        script = data.get("scripts", {}).get("test")
        if isinstance(script, str) and script.strip():
            scripts[manifest[: -len("/package.json")]] = script.strip()
    if not scripts:
        test.fail("TR3 live scan finds no test workspace at the trial base")
    return sorted(scripts), scripts


def _runner_from_script(script: str) -> str:
    """Name the runner that a manifest test script uses.

    Args:
        script: The manifest `test` script text.

    Returns:
        `vitest`, `jest`, or `node-test`.

    Raises:
        ValueError: When no known runner appears in the script.
    """
    text = script.strip()
    if re.search(r"\bvitest\b", text):
        return "vitest"
    if re.search(r"\bjest\b", text):
        return "jest"
    if "node --test" in text:
        return "node-test"
    raise ValueError(f"unknown runner in test script: {script}")


def _row_package(row: dict[str, Any]) -> str:
    """Return the pnpm filter value of a test row.

    Args:
        row: The test run row.

    Returns:
        The saved package name, or the last workspace path segment.
    """
    package_name = row.get("package_name")
    if isinstance(package_name, str) and package_name.strip():
        return package_name.strip()
    workspace = str(row.get("workspace", ""))
    return workspace.rsplit("/", 1)[-1]


def _summary_tokens(text: str) -> dict[str, int]:
    """Read labeled summary tokens such as `2 failed`.

    Args:
        text: The summary line body.

    Returns:
        A label-to-integer map.
    """
    tokens: dict[str, int] = {}
    for value, label in re.findall(r"(\d+)\s+(passed|failed|skipped|todo|total)\b", text):
        tokens[label] = int(value)
    return tokens


def _vitest_summary(text: str, label: str) -> dict[str, int]:
    """Read one Vitest summary line by label.

    Args:
        text: The stripped log text.
        label: `Test Files` or `Tests`.

    Returns:
        The total, passed, failed, and skipped counts.

    Raises:
        ValueError: When the labeled summary line is absent.
    """
    match = re.search(rf"^\s*{re.escape(label)}\s+(.*?)\s*\((\d+)\)\s*$", text, re.M)
    if match is None:
        raise ValueError(f"Vitest summary misses the labeled line {label}")
    tokens = _summary_tokens(match.group(1))
    return {
        "total": int(match.group(2)),
        "passed": tokens.get("passed", 0),
        "failed": tokens.get("failed", 0),
        "skipped": tokens.get("skipped", 0) + tokens.get("todo", 0),
    }


def _jest_summary(text: str, label: str) -> dict[str, int]:
    """Read one Jest summary line by label.

    Args:
        text: The stripped log text.
        label: `Test Suites` or `Tests`.

    Returns:
        The total, passed, failed, and skipped counts.

    Raises:
        ValueError: When the labeled summary line is absent.
    """
    match = re.search(rf"^\s*{re.escape(label)}\s*:\s*(.*?)\s*$", text, re.M)
    if match is None:
        raise ValueError(f"Jest summary misses the labeled line {label}:")
    tokens = _summary_tokens(match.group(1))
    if "total" not in tokens:
        raise ValueError(f"Jest summary {label} has no labeled total")
    return {
        "total": tokens["total"],
        "passed": tokens.get("passed", 0),
        "failed": tokens.get("failed", 0),
        "skipped": tokens.get("skipped", 0) + tokens.get("todo", 0),
    }


def _tap_count(text: str, labels: tuple[str, ...]) -> int:
    """Read one labeled TAP count of `node --test`.

    Args:
        text: The stripped log text.
        labels: The accepted TAP labels.

    Returns:
        The integer after the label.

    Raises:
        ValueError: When no labeled TAP line is present.
    """
    for label in labels:
        match = re.search(rf"^#\s*{label}\s+(\d+)\s*$", text, re.M)
        if match is not None:
            return int(match.group(1))
    raise ValueError("node --test output misses a labeled TAP count")


def parse_test_counts(text: str, runner: str) -> dict[str, int | None]:
    """Recompute test counts from labeled summary lines.

    Args:
        text: The stripped log text.
        runner: `vitest`, `jest`, or `node-test`.

    Returns:
        File and test counts. File counts are None for `node-test`.

    Raises:
        ValueError: When a labeled summary is absent or the runner is unknown.
    """
    text = _strip_ansi(text)
    if runner == "vitest":
        files = _vitest_summary(text, "Test Files")
        tests = _vitest_summary(text, "Tests")
    elif runner == "jest":
        files = _jest_summary(text, "Test Suites")
        tests = _jest_summary(text, "Tests")
    elif runner == "node-test":
        return {
            "files_total": None,
            "files_failed": None,
            "tests_total": _tap_count(text, ("tests",)),
            "tests_passed": _tap_count(text, ("pass",)),
            "tests_failed": _tap_count(text, ("fail",)),
            "tests_skipped": _tap_count(text, ("skip", "skipped")),
        }
    else:
        raise ValueError(f"unknown runner: {runner}")
    return {
        "files_total": files["total"],
        "files_failed": files["failed"],
        "tests_total": tests["total"],
        "tests_passed": tests["passed"],
        "tests_failed": tests["failed"],
        "tests_skipped": tests["skipped"],
    }


def parse_test_failures(text: str, runner: str) -> list[list[str]]:
    """Recompute the file-and-name failure pairs from a test log.

    Args:
        text: The stripped log text.
        runner: `vitest`, `jest`, or `node-test`.

    Returns:
        One `[file, test name]` pair per failure line. A title-less Vitest
        FAIL line yields the fixed suite-failure name.
    """
    text = _strip_ansi(text)
    pairs: list[list[str]] = []
    current_file: str | None = None
    for line in text.splitlines():
        stripped = line.strip()
        fail_match = re.search(r"\bFAIL\b\s+(\S+\.(?:test|spec)\.[cm]?[jt]sx?)", stripped)
        if fail_match is not None:
            current_file = fail_match.group(1)
            title = stripped.split(fail_match.group(1), 1)[1].strip()
            if title.startswith(">"):
                title = title.lstrip("> ").strip()
                if title:
                    pairs.append([current_file, title])
            elif runner == "vitest":
                pairs.append([current_file, SUITE_FAILED_TO_RUN])
            continue
        bullet = re.match(r"^[●]\s*(.+)$", stripped)
        if bullet is not None and current_file is not None:
            pairs.append([current_file, bullet.group(1).strip()])
            continue
        if runner == "node-test" and current_file is None:
            not_ok = re.match(r"^not ok\s+\d+\s*-\s*(.+)$", stripped)
            if not_ok is not None:
                pairs.append(["node-test", not_ok.group(1).strip()])
    return pairs


def _failure_line_count(text: str, runner: str) -> int:
    """Count the failure lines that the parser must turn into pairs.

    Args:
        text: The stripped log text.
        runner: `vitest`, `jest`, or `node-test`.

    Returns:
        The number of failure lines for the runner.
    """
    text = _strip_ansi(text)
    if runner == "vitest":
        return len(re.findall(r"^\s*FAIL\b", text, re.M))
    if runner == "jest":
        return len(re.findall(r"^\s*●\s+", text, re.M))
    if runner == "node-test":
        return len(re.findall(r"^not ok\s+\d+\s*-", text, re.M))
    return 0


def _phase1_test_entries(test: unittest.TestCase) -> list[dict[str, Any]]:
    """Read the Phase 1 entries that name a test surface.

    Args:
        test: The calling test case.

    Returns:
        The entries whose `type` is `test`.
    """
    path = TRACK_DIR / PHASE1_PRE_EXISTING_REL
    text = _read_text(path)
    if text is None:
        test.fail(f"TR3 Phase 1 failure file is missing: {path}")
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR3 Phase 1 failure file does not parse: {exc}")
    entries = data.get("pre_existing_failures", [])
    if not isinstance(entries, list):
        test.fail("TR3 Phase 1 failure file holds no pre_existing_failures list")
    return [e for e in entries if isinstance(e, dict) and e.get("type") == "test"]


def _phase1_test_match(workspace: str, entries: list[dict[str, Any]]) -> tuple[str | None, int]:
    """Find a Phase 1 test surface that names a workspace.

    Args:
        workspace: The trial workspace path.
        entries: The Phase 1 entries of type `test`.

    Returns:
        The matching surface text, or None, with the number of matches.
    """
    tail = workspace.rsplit("/", 1)[-1]
    matches: list[str] = []
    for entry in entries:
        surface = str(entry.get("surface", ""))
        text = f"{surface} {entry.get('description', '')}"
        if workspace in text or tail in text:
            matches.append(surface)
    return (matches[0] if len(matches) == 1 else None), len(matches)


def _gate_log_text(test: unittest.TestCase, gate: dict[str, Any], what: str) -> str:
    """Read a gate log, or fail the calling test.

    Args:
        test: The calling test case.
        gate: The gate entry.
        what: The gate label for messages.

    Returns:
        The log text.
    """
    value = gate.get("log")
    path = REPO_ROOT / value if isinstance(value, str) else None
    text = _read_text(path) if path is not None else None
    if text is None:
        test.fail(f"TR3 gate {what} log is missing or unreadable")
    assert text is not None
    return text


class P3TrialTestRunParserTests(unittest.TestCase):
    """Green guards for the TR3 log parsers before any evidence exists."""

    def test_parse_vitest_counts_reads_labeled_summary(self) -> None:
        """Vitest counts come from the two labeled summary lines."""
        sample = (
            " Test Files  1 failed | 4 passed (5)\n"
            "      Tests  2 failed | 8 passed (10)\n"
        )
        parsed = parse_test_counts(sample, "vitest")
        self.assertEqual(parsed["files_total"], 5)
        self.assertEqual(parsed["files_failed"], 1)
        self.assertEqual(parsed["tests_total"], 10)
        self.assertEqual(parsed["tests_passed"], 8)
        self.assertEqual(parsed["tests_failed"], 2)
        self.assertEqual(parsed["tests_skipped"], 0)

    def test_parse_jest_counts_reads_labeled_summary(self) -> None:
        """Jest counts come from the Test Suites and Tests lines."""
        sample = (
            "Test Suites: 1 failed, 2 passed, 3 total\n"
            "Tests:       2 failed, 10 passed, 12 total\n"
        )
        parsed = parse_test_counts(sample, "jest")
        self.assertEqual(parsed["files_total"], 3)
        self.assertEqual(parsed["files_failed"], 1)
        self.assertEqual(parsed["tests_total"], 12)
        self.assertEqual(parsed["tests_passed"], 10)
        self.assertEqual(parsed["tests_failed"], 2)

    def test_parse_node_counts_reads_tap_labels(self) -> None:
        """The TAP labels give counts and leave file counts unset."""
        sample = "# tests 5\n# pass 4\n# fail 1\n# skip 0\n"
        parsed = parse_test_counts(sample, "node-test")
        self.assertEqual(parsed["tests_total"], 5)
        self.assertEqual(parsed["tests_passed"], 4)
        self.assertEqual(parsed["tests_failed"], 1)
        self.assertIsNone(parsed["files_total"])

    def test_parse_counts_rejects_missing_label(self) -> None:
        """A log without a labeled summary raises instead of guessing."""
        with self.assertRaises(ValueError):
            parse_test_counts("some test output\n", "vitest")

    def test_parse_failures_keeps_file_and_name_pairs(self) -> None:
        """Vitest FAIL lines and Jest bullet lines yield one pair each."""
        vitest = (
            " FAIL  tests/a.test.ts > group > first test\n"
            " FAIL  tests/b.test.ts > second test\n"
        )
        self.assertEqual(
            parse_test_failures(vitest, "vitest"),
            [
                ["tests/a.test.ts", "group > first test"],
                ["tests/b.test.ts", "second test"],
            ],
        )
        jest = (
            "FAIL tests/c.test.ts\n"
            "  ● group › only test\n"
            "FAIL tests/d.test.ts\n"
            "  ● another test\n"
        )
        self.assertEqual(
            parse_test_failures(jest, "jest"),
            [["tests/c.test.ts", "group › only test"], ["tests/d.test.ts", "another test"]],
        )

    def test_parse_failures_keeps_collection_failure(self) -> None:
        """A title-less Vitest FAIL line yields one suite-failure pair."""
        sample = (
            " FAIL  components/__tests__/component-deduplication-behavior.test.tsx [ components/__tests__/component-deduplication-behavior.test.tsx ]\n"
            " FAIL  tests/a.test.ts > group > named test\n"
        )
        parsed = parse_test_failures(sample, "vitest")
        self.assertEqual(
            parsed,
            [
                [
                    "components/__tests__/component-deduplication-behavior.test.tsx",
                    "suite failed to run",
                ],
                ["tests/a.test.ts", "group > named test"],
            ],
        )
        self.assertEqual(len(parsed), _failure_line_count(sample, "vitest"))

    def test_runner_from_script_maps_three_forms(self) -> None:
        """The runner follows the script text; a new form raises."""
        self.assertEqual(_runner_from_script("vitest run"), "vitest")
        self.assertEqual(_runner_from_script("jest"), "jest")
        self.assertEqual(_runner_from_script("node --test x.test.js"), "node-test")
        with self.assertRaises(ValueError):
            _runner_from_script("playwright test")


class P3TrialTestRunTests(unittest.TestCase):
    """TR3 record: tests run on the trial install under state B."""

    def test_record_parses(self) -> None:
        """The record exists, holds the TR3 keys, and adds no hash key."""
        record = _load_test_run_record(self)
        for key in TEST_RUN_TOP_KEYS:
            if key not in record:
                self.fail(f"TR3 record misses key: {key}")
        _no_forbidden_keys(self, record, "tests-ts7.json")

    def test_run_set_equals_live_scan(self) -> None:
        """Row workspaces and runners equal the live test-script scan."""
        record = _load_test_run_record(self)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR3 rows list is empty")
            return
        assert isinstance(rows, list)
        row_names = [r.get("workspace") for r in rows if isinstance(r, dict)]
        base_sha = _trial_base_sha(self)
        live, scripts = _live_test_scan(self, base_sha)
        if sorted(row_names) != sorted(live):
            self.fail("TR3 row workspaces differ from the live test-script scan")
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR3 row is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            try:
                want = _runner_from_script(scripts.get(workspace, ""))
            except ValueError:
                self.fail(f"TR3 live scan names no runner for {workspace}")
                return
            if row.get("runner") != want:
                self.fail(f"TR3 row {workspace} runner {row.get('runner')!r} differs from {want!r}")

    def test_command_matches_rule(self) -> None:
        """Each command follows the builder; Vitest and Jest pin one worker."""
        record = _load_test_run_record(self)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR3 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR3 row is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            runner = row.get("runner")
            if runner not in KNOWN_RUNNERS:
                self.fail(f"TR3 row {workspace} names an unknown runner")
                return
            script = row.get("script")
            if not isinstance(script, str) or not script.strip():
                self.fail(f"TR3 row {workspace} holds no script text")
                return
            try:
                want = test_command(_row_package(row), script)
            except ValueError:
                self.fail(f"TR3 row {workspace} script has an unknown form")
                return
            if row.get("command") != want:
                self.fail(f"TR3 row {workspace} command differs from the built command")
            if runner in ("vitest", "jest") and "--maxWorkers=1" not in str(row.get("command", "")):
                self.fail(f"TR3 row {workspace} command drops --maxWorkers=1")

    def test_counts_match_logs(self) -> None:
        """Counts, exit status, memory, and time match the raw log labels."""
        record = _load_test_run_record(self)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR3 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR3 row is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            log_text, time_text = _row_log_and_time(self, row, "tests")
            runner = row.get("runner")
            if runner not in KNOWN_RUNNERS:
                self.fail(f"TR3 row {workspace} names an unknown runner")
                return
            try:
                parsed = parse_test_counts(log_text, runner)
            except ValueError as exc:
                self.fail(f"TR3 row {workspace} log misses a labeled count: {exc}")
                return
            for key, value in parsed.items():
                if row.get(key) != value:
                    self.fail(f"TR3 row {workspace} {key} differs from the raw log")
                    return
            try:
                timed = parse_time_v(time_text)
            except ValueError:
                self.fail(f"TR3 row {workspace} time file misses a labeled line")
                return
            for key in ("exit_status", "peak_rss_kib", "elapsed_ms"):
                if row.get(key) != timed[key]:
                    self.fail(f"TR3 row {workspace} {key} differs from the time file")
                    return
            log_exit = _labeled_line_value(log_text, "WS_EXIT=")
            if log_exit is None or not log_exit.strip().lstrip("-").isdigit():
                self.fail(f"TR3 row {workspace} log misses a labeled WS_EXIT=")
                return
            if int(log_exit.strip()) != timed["exit_status"]:
                self.fail(f"TR3 row {workspace} log WS_EXIT differs from the time file")

    def test_failures_by_file_and_name(self) -> None:
        """Failure pairs equal the failure lines; no line is dropped."""
        record = _load_test_run_record(self)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR3 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR3 row is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            runner = row.get("runner")
            if runner not in KNOWN_RUNNERS:
                self.fail(f"TR3 row {workspace} names an unknown runner")
                return
            log_text, _ = _row_log_and_time(self, row, "tests")
            pairs = parse_test_failures(log_text, runner)
            stored = row.get("failures")
            if not isinstance(stored, list):
                self.fail(f"TR3 row {workspace} failures list is missing")
                return
            normal = [list(pair) for pair in stored]
            if normal != pairs:
                self.fail(f"TR3 row {workspace} failure pairs differ from the raw log")
                return
            if len(pairs) != _failure_line_count(log_text, runner):
                self.fail(f"TR3 row {workspace} drops a failure line")
                return
            for pair in pairs:
                if len(pair) != 2 or not all(isinstance(item, str) and item for item in pair):
                    self.fail(f"TR3 row {workspace} holds a malformed failure pair: {pair!r}")
                    return

    def test_no_vacuous_pass(self) -> None:
        """An exit-zero row holds tests, unless the no-test-files rule holds."""
        record = _load_test_run_record(self)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR3 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR3 row is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            no_files = row.get("no_test_files")
            if not isinstance(no_files, bool):
                self.fail(f"TR3 row {workspace} no_test_files is not boolean")
                return
            log_text, _ = _row_log_and_time(self, row, "tests")
            if no_files:
                if _labeled_line_value(log_text, "TEST_FILES_GIT=") != "0":
                    self.fail(f"TR3 row {workspace} no_test_files misses TEST_FILES_GIT=0")
                    return
                continue
            if row.get("exit_status") != 0:
                continue
            total = row.get("tests_total")
            if not isinstance(total, int) or total < 1:
                self.fail(f"TR3 row {workspace} reports no tests with exit 0")
                return

    def test_timeouts_are_sharded(self) -> None:
        """A timed-out row keeps a shard list that covers every shard."""
        record = _load_test_run_record(self)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR3 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR3 row is not a mapping")
                return
            if row.get("exit_status") != 124:
                continue
            workspace = str(row.get("workspace", "?"))
            shards = row.get("shards")
            if not isinstance(shards, list) or not shards:
                self.fail(f"TR3 timed-out row {workspace} holds no shards")
                return
            names: list[str] = []
            for shard in shards:
                if not isinstance(shard, dict) or not isinstance(shard.get("shard"), str):
                    self.fail(f"TR3 row {workspace} holds a malformed shard")
                    return
                names.append(shard["shard"])
                if not isinstance(shard.get("exit_status"), int):
                    self.fail(f"TR3 shard {shard['shard']} holds no exit status")
                    return
                log_text = _gate_log_text(self, shard, f"{workspace} shard {shard['shard']}")
                if not re.search(rf"^SHARD={re.escape(shard['shard'])}\s*$", log_text, re.M):
                    self.fail(f"TR3 shard {shard['shard']} log misses its labeled SHARD line")
                    return
            parts = [name.split("/") for name in names]
            if any(len(part) != 2 or not all(p.isdigit() for p in part) for part in parts):
                self.fail(f"TR3 row {workspace} shard labels are not i/n form")
                return
            counts = {int(part[1]) for part in parts}
            if len(counts) != 1:
                self.fail(f"TR3 row {workspace} shards name different totals")
                return
            total = counts.pop()
            if total < 2:
                self.fail(f"TR3 row {workspace} timeout has no shard split")
                return
            want = {f"{i}/{total}" for i in range(1, total + 1)}
            if set(names) != want:
                self.fail(f"TR3 row {workspace} shards do not cover 1/n to n/n")

    def test_failures_compared_with_phase1_file(self) -> None:
        """Each failing row cites a Phase 1 test surface or the no-match text."""
        record = _load_test_run_record(self)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR3 rows list is empty")
            return
        assert isinstance(rows, list)
        entries = _phase1_test_entries(self)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR3 row is not a mapping")
                return
            failures = row.get("failures")
            if not isinstance(failures, list) or not failures:
                continue
            workspace = str(row.get("workspace", "?"))
            surface, matches = _phase1_test_match(workspace, entries)
            if matches > 1:
                self.fail(f"TR3 row {workspace} matches several Phase 1 test surfaces")
                return
            want = surface if surface is not None else NO_MATCHING_PHASE1
            if row.get("phase1_ref") != want:
                self.fail(f"TR3 row {workspace} phase1_ref {row.get('phase1_ref')!r} differs from {want!r}")
                return

    def test_no_playwright_rows(self) -> None:
        """No row command or script starts a Playwright run."""
        record = _load_test_run_record(self)
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR3 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR3 row is not a mapping")
                return
            for key in ("command", "script"):
                value = str(row.get(key, ""))
                if "playwright" in value.lower():
                    self.fail(f"TR3 row {row.get('workspace', '?')} {key} names playwright")

    def test_load_deviation_recorded(self) -> None:
        """The PM load ceiling and wait cap replace the old 1.5 target."""
        record = _load_test_run_record(self)
        policy = record.get("load_policy")
        if not isinstance(policy, dict):
            self.fail("TR3 record holds no load_policy block")
            return
        if policy.get("max_load1") != TR3_MAX_LOAD1:
            self.fail("TR3 load_policy max_load1 is not the PM ceiling")
        if policy.get("wait_cap_s") != TR3_LOAD_WAIT_CAP_S:
            self.fail("TR3 load_policy wait_cap_s is not the PM cap")
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR3 rows list is empty")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR3 row is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            load1 = row.get("load1_start")
            if not isinstance(load1, (int, float)) or isinstance(load1, bool) or load1 > TR3_MAX_LOAD1:
                self.fail(f"TR3 row {workspace} load1_start exceeds the PM ceiling")
                return
            wait = row.get("load_wait_s")
            if not isinstance(wait, (int, float)) or isinstance(wait, bool) or not 0 <= wait <= TR3_LOAD_WAIT_CAP_S:
                self.fail(f"TR3 row {workspace} load_wait_s exceeds the PM cap")
                return
            log_text, _ = _row_log_and_time(self, row, "tests")
            logged = _labeled_line_value(log_text, "LOAD1_START=")
            if logged is None:
                self.fail(f"TR3 row {workspace} log misses the labeled LOAD1_START=")
                return
            try:
                seen = float(logged.strip())
            except ValueError:
                self.fail(f"TR3 row {workspace} LOAD1_START is not a labeled number")
                return
            if abs(seen - float(load1)) > 0.01:
                self.fail(f"TR3 row {workspace} LOAD1_START differs from the record")

    def test_gate_entries_valid(self) -> None:
        """Heavy gates ran at p2, exited 0, and never overlapped."""
        record = _load_test_run_record(self)
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR3 gates list is empty")
            return
        intervals: list[tuple[int, int, str]] = []
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR3 gate entry is not a mapping")
                return
            gate_id = str(gate.get("id", "?"))
            for key in ("heavy", "heavy_command", "log", "start_epoch", "exit", "elapsed_s"):
                if key not in gate:
                    self.fail(f"TR3 gate {gate_id} misses key: {key}")
                    return
            if gate.get("heavy"):
                command = gate.get("heavy_command", "")
                if "HEAVY_PRIORITY=p2" not in command or "HEAVY_MIN_AVAIL_MB=1500" not in command:
                    self.fail(f"TR3 heavy gate {gate_id} misses the p2 priority labels")
                    return
                text = _gate_log_text(self, gate, gate_id)
                if not any(line.startswith("HEAVY_RUN_ACTIVE=1") for line in text.splitlines()):
                    self.fail(f"TR3 heavy gate {gate_id} log misses HEAVY_RUN_ACTIVE=1")
                    return
                if not any(line.startswith("HEAVY_PRIORITY=p2") for line in text.splitlines()):
                    self.fail(f"TR3 heavy gate {gate_id} log misses HEAVY_PRIORITY=p2")
                    return
            if gate.get("exit") != 0:
                self.fail(f"TR3 gate {gate_id} exit is not 0")
                return
            elapsed = gate.get("elapsed_s")
            if not isinstance(elapsed, (int, float)) or elapsed >= JOB_CAP_S:
                self.fail(f"TR3 gate {gate_id} elapsed time hits the job cap")
                return
            start = gate.get("start_epoch")
            if not isinstance(start, int):
                self.fail(f"TR3 gate {gate_id} start_epoch is not an integer")
                return
            intervals.append((start, start + int(elapsed), gate_id))
        intervals.sort()
        for (first_start, first_end, first_id), (second_start, _second_end, second_id) in zip(
            intervals, intervals[1:]
        ):
            if second_start < first_end:
                self.fail(f"TR3 gate jobs overlap: {first_id} and {second_id}")

    def test_no_deploy_or_push_in_logs(self) -> None:
        """No gate log holds a deploy or push command."""
        record = _load_test_run_record(self)
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR3 gates list is empty")
            return
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR3 gate entry is not a mapping")
                return
            text = _gate_log_text(self, gate, str(gate.get("id", "?")))
            for line in text.splitlines():
                if DEPLOY_PATTERN.search(line):
                    self.fail(f"TR3 gate {gate.get('id', '?')} log holds a deploy or push line")
                    return


# ---------------------------------------------------------------------------
# Round B, TR4: list the regressions (test-strategy.md section 5b.8, TR4).
#
# The PM deviation of 2026-11-28 16:32 moved the 5.9.3 type-check control from
# TR4 into TR2: each control row already runs immediately before its 7.0.2 row
# and `typecheck-ts7.json` holds them in `control_rows`. No separate
# `typecheck-control.json` exists. The TR4 tests read the type-check controls
# from that key and say so. The test controls stay in TR4: `tests-control.json`
# holds one 5.9.3 row for each workspace that fails under 7.0.2 (orchestrator
# decision Q3), back to back with its 7.0.2 rerun. `regressions.json`
# classifies every failing workspace from both B files.
#
# A `pre-existing` row cites the Phase 1 `compiler-baseline.json` failure entry
# or the value `control-only` with a failing control row. A `regression` row
# cites new `[file, line, code]` triples (types) or new `[file, test name]`
# pairs (tests), never a bare count. `apps/reading-advantage` stays
# `invalid-measurement` for type checks: its control has no valid 5.9.3 row.
# ---------------------------------------------------------------------------

TR4_MAX_LOAD1 = 6
TR4_LOAD_WAIT_CAP_S = 60
TESTS_CONTROL_REL = "evidence/phase3/trial/tests-control.json"
REGRESSIONS_REL = "evidence/phase3/trial/regressions.json"
CAUSE_CLASSES = (
    "types-default",
    "baseurl-removed",
    "removed-option",
    "diagnostic-change",
    "js-api-consumer",
    "peer-range",
    "emit-change",
    "memory",
    "other",
    "asset-declarations",
)
REGRESSION_ROW_CLASSES = (
    "regression",
    "pre-existing",
    "unchanged-pass",
    "improved",
    "flaky",
    "invalid-measurement",
)
REGRESSION_SUMMARY_KEYS = (
    "regression",
    "pre-existing",
    "improved",
    "unchanged-pass",
    "flaky",
    "invalid",
)
REGRESSION_ROW_KEYS = (
    "workspace",
    "kind",
    "class",
    "trial_compiler",
    "control_ref",
    "trial_ref",
    "baseline_ref",
    "diff",
    "reason",
)


def _load_tr4_json(test: unittest.TestCase, rel: str, what: str) -> dict[str, Any]:
    """Load a TR4 evidence record, or fail the calling test.

    Args:
        test: The calling test case.
        rel: The track-relative evidence path.
        what: The short file name for messages.

    Returns:
        The parsed record.
    """
    path = TRACK_DIR / rel
    text = _read_text(path)
    if text is None:
        test.fail(f"TR4 record is missing: {path}")
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR4 record does not parse ({what}): {exc}")
    assert isinstance(data, dict)
    return data


def _tr4_typecheck_maps(
    test: unittest.TestCase,
) -> tuple[dict[str, dict[str, Any]], dict[str, dict[str, Any]]]:
    """Read the 7.0.2 rows and the 5.9.3 control rows of the type checks.

    Args:
        test: The calling test case.

    Returns:
        The trial map and the control map, each keyed by workspace.
    """
    record = _load_typecheck_record(test, TYPECHECK_EVIDENCE_REL)
    rows = record.get("rows")
    controls = record.get("control_rows")
    if not isinstance(rows, list) or not rows:
        test.fail("TR4 type-check rows list is empty")
    if not isinstance(controls, list) or not controls:
        test.fail("TR4 type-check control rows are missing from typecheck-ts7.json")
    assert isinstance(rows, list) and isinstance(controls, list)
    trial = {r["workspace"]: r for r in rows if isinstance(r, dict) and r.get("workspace")}
    control = {
        r["workspace"]: r for r in controls if isinstance(r, dict) and r.get("workspace")
    }
    if not trial or not control:
        test.fail("TR4 type-check maps name no workspace")
    _no_forbidden_keys(test, record, "typecheck-ts7.json")
    return trial, control


def _tr4_test_maps(test: unittest.TestCase) -> dict[str, dict[str, Any]]:
    """Read the 7.0.2 test rows, keyed by workspace.

    Args:
        test: The calling test case.

    Returns:
        The trial test map.
    """
    record = _load_test_run_record(test)
    rows = record.get("rows")
    if not isinstance(rows, list) or not rows:
        test.fail("TR4 test rows list is empty")
    assert isinstance(rows, list)
    trial = {r["workspace"]: r for r in rows if isinstance(r, dict) and r.get("workspace")}
    if not trial:
        test.fail("TR4 test map names no workspace")
    return trial


def _tr4_failing_test_workspaces(trial: dict[str, dict[str, Any]]) -> set[str]:
    """Return the workspaces whose 7.0.2 test row fails.

    Args:
        trial: The trial test map.

    Returns:
        The workspaces with a non-zero exit or a failed test.
    """
    return {
        workspace
        for workspace, row in trial.items()
        if row.get("exit_status") != 0 or (row.get("tests_failed") or 0) > 0
    }


def _tr4_baseline_failure_workspaces(test: unittest.TestCase) -> set[str]:
    """Read the Phase 1 baseline workspaces that already fail type checks.

    Args:
        test: The calling test case.

    Returns:
        The workspace names of the baseline `failures` list.
    """
    path = TRACK_DIR / "compiler-baseline.json"
    text = _read_text(path)
    if text is None:
        test.fail(f"TR4 baseline file is missing: {path}")
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR4 baseline file does not parse: {exc}")
    assert isinstance(data, dict)
    failures = data.get("ts59_workspace_baseline", {}).get("failures", [])
    if not isinstance(failures, list) or not failures:
        test.fail("TR4 baseline holds no failures list")
    return {str(f.get("workspace")) for f in failures if isinstance(f, dict)}


def _tr4_expected_class(
    kind: str,
    control_row: dict[str, Any] | None,
    trial_row: dict[str, Any] | None,
    flake: str | None = None,
    parity: bool = False,
) -> tuple[str, str]:
    """Classify one workspace and kind with the TR4 validity rule.

    Args:
        kind: `types` or `tests`.
        control_row: The 5.9.3 control row, or None.
        trial_row: The 7.0.2 trial row, or None.
        flake: The flake rerun result (`pass`, `fail`, or None).
        parity: Whether the `--listFilesOnly` outputs match.

    Returns:
        The class and the cause or reason. A row with `valid: false`
        (for example the reading-advantage control with no valid 5.9.3
        baseline) is `invalid-measurement` before `classify` runs.
    """
    if not isinstance(control_row, dict) or not control_row:
        return "invalid-measurement", "missing-row"
    if control_row.get("valid") is False:
        return "invalid-measurement", str(control_row.get("invalid_reason") or "invalid")
    if not isinstance(trial_row, dict) or not trial_row:
        return "invalid-measurement", "missing-row"
    if trial_row.get("valid") is False:
        return "invalid-measurement", str(trial_row.get("invalid_reason") or "invalid")
    return classify(kind, control_row, trial_row, flake, parity)


def _tr4_summary_want(rows: list[dict[str, Any]], key: str) -> int:
    """Count the rows behind one summary key.

    Args:
        rows: The classified regression rows.
        key: One of `REGRESSION_SUMMARY_KEYS`.

    Returns:
        The row count. The `invalid` key counts rows of class
        `invalid-measurement`, which is the only invalid class.
    """
    want_class = "invalid-measurement" if key == "invalid" else key
    return sum(1 for r in rows if isinstance(r, dict) and r.get("class") == want_class)


def _tr4_control_fails(row: dict[str, Any]) -> bool:
    """Decide whether a control row itself fails.

    Args:
        row: The 5.9.3 control row.

    Returns:
        True when the control exits non-zero or reports diagnostics.
    """
    if row.get("exit_status") != 0:
        return True
    if row.get("diagnostics"):
        return True
    return bool(row.get("failures"))


class P3TrialRegressionTests(unittest.TestCase):
    """TR4 record: every failing workspace is classified, none is open."""

    def test_control_rows_exist(self) -> None:
        """5.9.3 controls cover the run list; test controls cover B failures."""
        trial, control = _tr4_typecheck_maps(self)
        base_sha = _trial_base_sha(self)
        run_list, _ = _live_run_list(self, base_sha)
        if sorted(control) != sorted(run_list):
            self.fail("TR4 type-check control rows differ from the run list")
        for workspace in run_list:
            row = control[workspace]
            if row.get("compiler") != "5.9.3":
                self.fail(f"TR4 control row {workspace} names no 5.9.3 compiler")
            text = _read_text(REPO_ROOT / str(row.get("log")))
            if text is None:
                self.fail(f"TR4 control row {workspace} log is missing")
            if _labeled_line_value(text, "TSC_VERSION=") != "Version 5.9.3":
                self.fail(f"TR4 control row {workspace} log names no 5.9.3 label")
        test_trial = _tr4_test_maps(self)
        want = _tr4_failing_test_workspaces(test_trial)
        if not want:
            self.fail("TR4 B test run names no failing workspace")
            return
        controls = _load_tr4_json(self, TESTS_CONTROL_REL, "tests-control.json")
        rows = controls.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR4 tests-control.json holds no rows")
            return
        assert isinstance(rows, list)
        got = {r.get("workspace") for r in rows if isinstance(r, dict)}
        if got != want:
            self.fail("TR4 tests-control.json rows differ from the B failing set")
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR4 tests-control.json holds a row that is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            if row.get("compiler") != "5.9.3":
                self.fail(f"TR4 test control row {workspace} names no 5.9.3 compiler")
                return
            text = _read_text(REPO_ROOT / str(row.get("log")))
            if text is None:
                self.fail(f"TR4 test control row {workspace} log is missing")
                return
            if _labeled_line_value(text, "TSC_VERSION=") != "Version 5.9.3":
                self.fail(f"TR4 test control row {workspace} log names no 5.9.3 label")
                return
            load1 = row.get("load1_start")
            if (
                not isinstance(load1, (int, float))
                or isinstance(load1, bool)
                or load1 > TR4_MAX_LOAD1
            ):
                self.fail(f"TR4 test control row {workspace} load1_start is over the ceiling")
                return
            wait = row.get("load_wait_s")
            if (
                not isinstance(wait, (int, float))
                or isinstance(wait, bool)
                or not 0 <= wait <= TR4_LOAD_WAIT_CAP_S
            ):
                self.fail(f"TR4 test control row {workspace} load_wait_s is over the cap")
                return
            logged = _labeled_line_value(text, "LOAD1_START=")
            if logged is None:
                self.fail(f"TR4 test control row {workspace} log misses LOAD1_START=")
                return
            try:
                seen = float(logged.strip())
            except ValueError:
                self.fail(f"TR4 test control row {workspace} LOAD1_START is not a number")
                return
            if abs(seen - float(load1)) > 0.01:
                self.fail(f"TR4 test control row {workspace} LOAD1_START differs from the row")

    def test_every_row_classified(self) -> None:
        """One row per workspace and kind, each with a class and no opening."""
        trial_types, _ = _tr4_typecheck_maps(self)
        test_trial = _tr4_test_maps(self)
        record = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR4 regressions.json holds no rows")
            return
        assert isinstance(rows, list)
        want = {(w, "types") for w in trial_types} | {(w, "tests") for w in test_trial}
        got = set()
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR4 regressions.json holds a row that is not a mapping")
                return
            for key in REGRESSION_ROW_KEYS:
                if key not in row:
                    self.fail(f"TR4 row misses key: {key}")
                    return
            kind = row.get("kind")
            if kind not in ("types", "tests"):
                self.fail(f"TR4 row names an unknown kind: {kind!r}")
                return
            workspace = str(row.get("workspace", "?"))
            got.add((workspace, kind))
            if row.get("class") not in REGRESSION_ROW_CLASSES:
                self.fail(f"TR4 row {workspace}/{kind} names an unknown class")
                return
            compiler = str(row.get("trial_compiler", ""))
            if not TRIAL_COMPILER_PATTERN.match(compiler):
                self.fail(f"TR4 row {workspace}/{kind} names no stable 7.0.x compiler")
                return
        if got != want:
            self.fail("TR4 regressions.json rows differ from the B workspace set")
        summary = record.get("summary")
        if not isinstance(summary, dict):
            self.fail("TR4 regressions.json holds no summary")
            return
        if summary.get("rows") != len(rows):
            self.fail("TR4 summary rows differ from the row list")
            return
        _no_forbidden_keys(self, record, "regressions.json")

    def test_classes_recomputed(self) -> None:
        """The stored class equals the classifier output on the row pair."""
        trial_types, control_types = _tr4_typecheck_maps(self)
        test_trial = _tr4_test_maps(self)
        controls = _load_tr4_json(self, TESTS_CONTROL_REL, "tests-control.json")
        control_tests = {
            r["workspace"]: r
            for r in controls.get("rows", [])
            if isinstance(r, dict) and r.get("workspace")
        }
        record = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR4 regressions.json holds no rows")
            return
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR4 regressions.json holds a row that is not a mapping")
                return
            workspace = str(row.get("workspace", "?"))
            kind = row.get("kind")
            if kind == "types":
                control_row: dict[str, Any] | None = control_types.get(workspace)
                trial_row: dict[str, Any] | None = trial_types.get(workspace)
            elif kind == "tests":
                control_row = control_tests.get(workspace)
                trial_row = test_trial.get(workspace)
            else:
                self.fail(f"TR4 row {workspace} names an unknown kind")
                return
            want, cause = _tr4_expected_class(
                str(kind),
                control_row,
                trial_row,
                row.get("flake"),
                bool(row.get("parity", False)),
            )
            if row.get("class") != want:
                self.fail(f"TR4 row {workspace}/{kind} class differs from the recompute")
                return
            if cause == "memory" and row.get("cause_class") != "memory":
                self.fail(f"TR4 row {workspace}/{kind} misses the memory cause")
                return

    def test_regression_rows_have_cause(self) -> None:
        """Each regression row cites a cause class and new triples or pairs."""
        trial_types, control_types = _tr4_typecheck_maps(self)
        test_trial = _tr4_test_maps(self)
        controls = _load_tr4_json(self, TESTS_CONTROL_REL, "tests-control.json")
        control_tests = {
            r["workspace"]: r
            for r in controls.get("rows", [])
            if isinstance(r, dict) and r.get("workspace")
        }
        record = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR4 regressions.json holds no rows")
            return
        assert isinstance(rows, list)
        found = False
        for row in rows:
            if not isinstance(row, dict) or row.get("class") != "regression":
                continue
            found = True
            workspace = str(row.get("workspace", "?"))
            kind = row.get("kind")
            if row.get("cause_class") not in CAUSE_CLASSES:
                self.fail(f"TR4 regression {workspace}/{kind} names an unknown cause")
                return
            diff = row.get("diff")
            if not isinstance(diff, list) or not diff:
                self.fail(f"TR4 regression {workspace}/{kind} holds no diff")
                return
            reason = row.get("reason")
            if not isinstance(reason, str) or not reason.strip():
                self.fail(f"TR4 regression {workspace}/{kind} holds no reason")
                return
            if kind == "types":
                trial_set = _triple_set(trial_types.get(workspace))
                control_set = _triple_set(control_types.get(workspace))
                for entry in diff:
                    if not isinstance(entry, list) or len(entry) != 3:
                        self.fail(f"TR4 regression {workspace} diff holds no triple")
                        return
                    if tuple(entry) not in trial_set - control_set:
                        self.fail(f"TR4 regression {workspace} diff cites no new triple")
                        return
            elif kind == "tests":
                trial_set = _pair_set(test_trial.get(workspace))
                control_set = _pair_set(control_tests.get(workspace))
                for entry in diff:
                    if not isinstance(entry, list) or len(entry) != 2:
                        self.fail(f"TR4 regression {workspace} diff holds no pair")
                        return
                    if tuple(entry) not in trial_set - control_set:
                        self.fail(f"TR4 regression {workspace} diff cites no new pair")
                        return
            else:
                self.fail(f"TR4 regression {workspace} names an unknown kind")
                return
        if not found:
            self.fail("TR4 regressions.json names no regression row to check")

    def test_pre_existing_cites_reference(self) -> None:
        """Each pre-existing row proves equal sets and cites its reference."""
        trial_types, control_types = _tr4_typecheck_maps(self)
        test_trial = _tr4_test_maps(self)
        controls = _load_tr4_json(self, TESTS_CONTROL_REL, "tests-control.json")
        control_tests = {
            r["workspace"]: r
            for r in controls.get("rows", [])
            if isinstance(r, dict) and r.get("workspace")
        }
        baseline_workspaces = _tr4_baseline_failure_workspaces(self)
        record = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR4 regressions.json holds no rows")
            return
        assert isinstance(rows, list)
        found = False
        for row in rows:
            if not isinstance(row, dict) or row.get("class") != "pre-existing":
                continue
            found = True
            workspace = str(row.get("workspace", "?"))
            kind = row.get("kind")
            if kind == "types":
                if _triple_set(trial_types.get(workspace)) != _triple_set(
                    control_types.get(workspace)
                ):
                    self.fail(f"TR4 pre-existing {workspace} triples differ from control")
                    return
                control_row = control_types.get(workspace, {})
            elif kind == "tests":
                if _pair_set(test_trial.get(workspace)) != _pair_set(
                    control_tests.get(workspace)
                ):
                    self.fail(f"TR4 pre-existing {workspace} pairs differ from control")
                    return
                control_row = control_tests.get(workspace, {})
            else:
                self.fail(f"TR4 pre-existing {workspace} names an unknown kind")
                return
            baseline_ref = row.get("baseline_ref")
            if workspace in baseline_workspaces:
                if not isinstance(baseline_ref, str) or workspace not in baseline_ref:
                    self.fail(f"TR4 pre-existing {workspace} cites no baseline entry")
                    return
            else:
                if baseline_ref != "control-only":
                    self.fail(f"TR4 pre-existing {workspace} needs the control-only value")
                    return
                if not _tr4_control_fails(control_row):
                    self.fail(f"TR4 pre-existing {workspace} control shows no failure")
                    return
        if not found:
            self.fail("TR4 regressions.json names no pre-existing row to check")

    def test_flake_rule(self) -> None:
        """Regression test rows fail the rerun; flaky rows pass it."""
        record = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR4 regressions.json holds no rows")
            return
        assert isinstance(rows, list)
        found = False
        for row in rows:
            if not isinstance(row, dict) or row.get("kind") != "tests":
                continue
            if row.get("class") not in ("regression", "flaky"):
                continue
            found = True
            workspace = str(row.get("workspace", "?"))
            want = "fail" if row.get("class") == "regression" else "pass"
            if row.get("flake") != want:
                self.fail(f"TR4 test row {workspace} flake is not {want}")
                return
            rerun = row.get("rerun_log")
            if not isinstance(rerun, str) or not rerun:
                self.fail(f"TR4 test row {workspace} names no rerun log")
                return
            text = _read_text(REPO_ROOT / rerun)
            if text is None or not text.strip():
                self.fail(f"TR4 test row {workspace} rerun log is missing or empty")
                return
        if not found:
            self.fail("TR4 regressions.json names no test row with a flake result")

    def test_invalid_rows_listed(self) -> None:
        """Each invalid-measurement row appears in the summary with a reason."""
        record = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        rows = record.get("rows")
        summary = record.get("summary")
        if not isinstance(rows, list) or not rows:
            self.fail("TR4 regressions.json holds no rows")
            return
        if not isinstance(summary, dict):
            self.fail("TR4 regressions.json holds no summary")
            return
        assert isinstance(rows, list)
        invalid = summary.get("invalid")
        if not isinstance(invalid, list) or not invalid:
            self.fail("TR4 summary holds no invalid list")
            return
        listed = {
            (str(e.get("workspace")), str(e.get("kind")))
            for e in invalid
            if isinstance(e, dict)
        }
        for row in rows:
            if not isinstance(row, dict) or row.get("class") != "invalid-measurement":
                continue
            key = (str(row.get("workspace")), str(row.get("kind")))
            if key not in listed:
                self.fail(f"TR4 invalid row {key[0]}/{key[1]} misses the summary list")
                return
        for entry in invalid:
            if not isinstance(entry, dict):
                self.fail("TR4 summary invalid list holds a row that is not a mapping")
                return
            if not str(entry.get("reason", "")).strip():
                self.fail("TR4 summary invalid entry holds no reason")
                return

    def test_summary_recomputed(self) -> None:
        """Summary integers equal the recount and the verdict follows."""
        record = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        rows = record.get("rows")
        summary = record.get("summary")
        if not isinstance(rows, list) or not rows:
            self.fail("TR4 regressions.json holds no rows")
            return
        if not isinstance(summary, dict):
            self.fail("TR4 regressions.json holds no summary")
            return
        assert isinstance(rows, list)
        for key in REGRESSION_SUMMARY_KEYS:
            want = _tr4_summary_want(rows, key)
            if key == "invalid":
                have = summary.get("invalid")
                have_count = len(have) if isinstance(have, list) else -1
            else:
                have_count = summary.get(key)
            if have_count != want:
                self.fail(f"TR4 summary {key} differs from the recount")
                return
        try:
            want_verdict = verdict(rows)
        except ValueError:
            self.fail("TR4 verdict raises on a non-7.0.x trial compiler")
            return
        if summary.get("verdict") != want_verdict:
            self.fail("TR4 summary verdict differs from the recompute")

    def test_state_restored(self) -> None:
        """The 7.0.2 restore ran and the isolation snapshots match again."""
        trial_types, _ = _tr4_typecheck_maps(self)
        compilers = {r.get("compiler") for r in trial_types.values()}
        if len(compilers) != 1:
            self.fail("TR4 trial rows name more than one compiler")
            return
        compiler = compilers.pop()
        record = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR4 regressions.json holds no gates")
            return
        by_id = {g.get("id"): g for g in gates if isinstance(g, dict)}
        swap = by_id.get("TR4-swap-B")
        if not isinstance(swap, dict) or swap.get("exit") != 0:
            self.fail("TR4 gates hold no passing TR4-swap-B entry")
            return
        text = _read_text(REPO_ROOT / str(swap.get("log")))
        if text is None:
            self.fail("TR4 TR4-swap-B log is missing")
            return
        if _labeled_line_value(text, "TSC_VERSION=") != f"Version {compiler}":
            self.fail("TR4 TR4-swap-B log names no 7.0.x restore label")
            return
        snapshot = by_id.get("TR4-snapshot")
        if not isinstance(snapshot, dict) or snapshot.get("exit") != 0:
            self.fail("TR4 gates hold no passing TR4-snapshot entry")
            return
        snap_text = _read_text(REPO_ROOT / str(snapshot.get("log")))
        if snap_text is None:
            self.fail("TR4 TR4-snapshot log is missing")
            return
        if _labeled_line_value(snap_text, "MAIN_SNAPSHOT_EQUAL=") != "1":
            self.fail("TR4 snapshot misses the main equality label")
            return
        if _labeled_line_value(snap_text, "ROLE_SNAPSHOT_EQUAL=") != "1":
            self.fail("TR4 snapshot misses the role equality label")

    def test_reading_advantage_invalid_measurement(self) -> None:
        """Reading keeps no valid 5.9.3 type-check baseline, so it is listed."""
        record = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR4 regressions.json holds no rows")
            return
        assert isinstance(rows, list)
        matches = [
            r
            for r in rows
            if isinstance(r, dict)
            and r.get("workspace") == "apps/reading-advantage"
            and r.get("kind") == "types"
        ]
        if len(matches) != 1:
            self.fail("TR4 regressions.json holds no single reading types row")
            return
        if matches[0].get("class") != "invalid-measurement":
            self.fail("TR4 reading types row is not invalid-measurement")


FIXES_REL = "evidence/phase3/trial/fixes.json"
PATCH_G1_REL = "evidence/phase3/trial/patches/G1.patch"
G1_GROUP_ID = "G1"
G1_CAUSE_CLASS = "types-default"
G1_COMMIT_MARK = "chore(trial): fix G1 types-default"
G1_TRACK_MARK = "track_id: typescript7_native_migration_20260710"
G1_MIXED_WORKSPACE = "packages/architecture-enforcement"
TR5_MAX_LOAD1 = 6
TR5_LOAD_WAIT_CAP_S = 60
TR5_INSTALL_FORM_TOKENS = (
    "--config.manage-package-manager-versions=false",
    "--no-frozen-lockfile",
)
TR5_FIX_STATUSES = ("fixed", "pm-decision")


def _tr5_base_sha(test: unittest.TestCase) -> str:
    """Validate the TR5 base capture of test-strategy.md section 5c.3.

    Args:
        test: The calling test case.

    Returns:
        The `P3_TR5_BASE` value.
    """
    value = os.environ.get("P3_TR5_BASE", "")
    if not value:
        test.fail("P3_TR5_BASE is unset or empty")
        return ""
    assert value
    if value.startswith("8cd7c2169") or value.startswith("7f86c5203"):
        test.fail("P3_TR5_BASE repeats the 5c role base or the phase base")
    code, _ = _run_git(["merge-base", "--is-ancestor", "8cd7c2169", value])
    if code != 0:
        test.fail("P3_TR5_BASE does not descend from the 5c strategy role base")
    code, out = _run_git(
        [
            "show",
            f"{value}:measure/archive/typescript7_native_migration_20260710/test-strategy.md",
        ]
    )
    if code != 0 or "## 5c. TR5 addendum" not in out:
        test.fail("P3_TR5_BASE tree holds no 5c TR5 addendum section")
    return value


def _load_fixes(test: unittest.TestCase) -> dict[str, Any]:
    """Load the TR5 fixes record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed `fixes.json` record.
    """
    path = TRACK_DIR / FIXES_REL
    text = _read_text(path)
    if text is None:
        test.fail(f"TR5 fixes.json is missing: {FIXES_REL}")
    assert text is not None
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR5 fixes.json does not parse: {exc}")
    assert isinstance(record, dict)
    return record


def _g1_row_workspaces(test: unittest.TestCase) -> list[str]:
    """Recompute the G1 type-check workspaces from the frozen TR4 record.

    Args:
        test: The calling test case.

    Returns:
        The sorted regression workspaces with cause `types-default`.
    """
    record = _load_tr4_json(test, REGRESSIONS_REL, "regressions.json")
    rows = record.get("rows")
    if not isinstance(rows, list) or not rows:
        test.fail("TR4 regressions.json holds no rows")
        return []
    assert isinstance(rows, list)
    workspaces = sorted(
        str(row.get("workspace"))
        for row in rows
        if isinstance(row, dict)
        and row.get("class") == "regression"
        and row.get("kind") == "types"
        and row.get("cause_class") == G1_CAUSE_CLASS
    )
    if not workspaces:
        test.fail("TR4 regressions.json names no types-default regression row")
    return workspaces


def _bucket_b_log_lines(text: str) -> list[tuple[str, int, str, str]]:
    """Parse diagnostic lines with their messages from a type-check log.

    Args:
        text: The log text.

    Returns:
        One `(file, line, code, message)` tuple per diagnostic line.
    """
    out: list[tuple[str, int, str, str]] = []
    for line in text.splitlines():
        match = re.match(r"^(\S+?)\((\d+),\d+\): error (TS\d+):\s*(.*)$", line)
        if match is None:
            match = re.match(r"^(\S+?):(\d+):\d+ - error (TS\d+):\s*(.*)$", line)
        if match is not None:
            out.append(
                (
                    _strip_repo_root(match.group(1)),
                    int(match.group(2)),
                    match.group(3),
                    match.group(4),
                )
            )
    return out


def _trial_base_from_typecheck(test: unittest.TestCase) -> str:
    """Read the trial base commit from the frozen TR2 record.

    Args:
        test: The calling test case.

    Returns:
        The `trial_base_sha` value.
    """
    record = _load_typecheck_record(test, TYPECHECK_EVIDENCE_REL)
    base_sha = record.get("trial_base_sha")
    if not isinstance(base_sha, str) or not base_sha:
        test.fail("TR2 typecheck record holds no trial_base_sha")
        return ""
    assert isinstance(base_sha, str)
    return base_sha


def _g1_expected_fix_paths(test: unittest.TestCase) -> list[str]:
    """Recompute the G1 tsconfig paths from rows, scripts, and the base.

    Args:
        test: The calling test case.

    Returns:
        The sorted tsconfig paths the G1 patch may touch: one per
        types-default row, plus the segment config when a second `tsc`
        call needs it, plus `packages/db/tsconfig.build.json`, which has
        no `extends` and is not reached through `packages/db/tsconfig.json`
        (amended 2026-11-28, Review B finding F3). The mixed architecture
        row stays whole in G4 (Q3 reversed 2026-11-28) and contributes no
        G1 path.
    """
    base_sha = _trial_base_from_typecheck(test)
    record = _load_typecheck_record(test, TYPECHECK_EVIDENCE_REL)
    rows = record.get("rows")
    assert isinstance(rows, list)
    scripts = {
        str(row.get("workspace")): str(row.get("script", ""))
        for row in rows
        if isinstance(row, dict) and row.get("workspace")
    }
    expected: set[str] = set()
    for workspace in _g1_row_workspaces(test):
        path = f"{workspace}/tsconfig.json"
        code, _ = _run_git(["cat-file", "-t", f"{base_sha}:{path}"])
        if code != 0:
            test.fail(f"G1 workspace {workspace} has no tsconfig.json at base")
            return []
        expected.add(path)
        for args in check_segments(scripts.get(workspace, "tsc --noEmit"))[1:]:
            if "-p" in args:
                extra = f"{workspace}/{args[args.index('-p') + 1]}"
                code, _ = _run_git(["cat-file", "-t", f"{base_sha}:{extra}"])
                if code != 0:
                    test.fail(f"G1 segment config {extra} misses the base")
                    return []
                expected.add(extra)
    if not expected:
        test.fail("G1 expected fix path set is empty")
    db_build = "packages/db/tsconfig.build.json"
    code, out = _run_git(["cat-file", "-t", f"{base_sha}:{db_build}"])
    if code != 0:
        test.fail(f"G1 build config {db_build} misses the base")
        return []
    code, out = _run_git(["show", f"{base_sha}:{db_build}"])
    if code != 0:
        test.fail(f"G1 build config {db_build} is unreadable at base")
        return []
    try:
        build_config = json.loads(out)
    except json.JSONDecodeError:
        test.fail(f"G1 build config {db_build} does not parse at base")
        return []
    if "extends" in build_config:
        test.fail(f"G1 build config {db_build} gained extends; the F3 premise changed")
        return []
    expected.add(db_build)
    return sorted(expected)


G2_GROUP_ID = "G2"
G2_CAUSE_CLASS = "baseurl-removed"
G2_COMMIT_MARK = "chore(trial): fix G2 baseurl-removed"
PATCH_G2_REL = "evidence/phase3/trial/patches/G2.patch"
G2_GROUP_ROWS = 6
G2_VINEXT_WORKSPACES = ("apps/marketing", "apps/activity-vinext-fixture")
G2_LATE_BUCKETS = ("js-api", "follow-on")
G2_LATE_DECISION_REFS = ("JA-1", "pm-decisions/js-api-consumer.md")
G2_TEST_TYPES_FOLLOW_UP_REF = "G1-FU-marketing-test-types"
G2_JS_API_CONSUMER_FILES = (
    "apps/accounts/lib/server/company-identity-route-bindings.test.ts",
    "lib/server/company-identity-route-bindings.test.ts",
    "apps/marketing/app/__tests__/helpers/route-handler-inventory.ts",
    "app/__tests__/helpers/route-handler-inventory.ts",
    "apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts",
    "app/__tests__/helpers/phase-7-i18n-contract.ts",
)
# An `import`, `from`-import, dynamic `import()`, or `require()` of the
# `typescript` package, read outside `//` line comments. Review-a evidence
# shows the JA-1 late triples sit in files that import `typescript`.
G2_TYPESCRIPT_IMPORT_RE = re.compile(
    r"(?:import\s+[^;\n]*?['\"]typescript['\"]"
    r"|import\s*\(\s*['\"]typescript['\"]\s*\)"
    r"|require\s*\(\s*['\"]typescript['\"]\s*\)"
    r"|from\s+['\"]typescript['\"])"
)


def _g2_file_imports_typescript(workspace: str, triple_path: str) -> bool:
    """Decide whether a triple file imports the TypeScript JS API.

    Decision JA-1 covers only the TypeScript-API consumer files, so an
    `other`-bucket triple passes as a JA-1 late regression only when its
    file imports `typescript`. The check reads the file from this
    checkout and matches an import, from-import, dynamic import, or
    require of the `typescript` package outside `//` line comments.

    Args:
        workspace: The workspace that owns the triple.
        triple_path: The triple file path, workspace-relative or rooted.

    Returns:
        True when the file exists and imports `typescript`.
    """
    if triple_path.startswith(workspace + "/"):
        candidates = [REPO_ROOT / triple_path]
    else:
        candidates = [REPO_ROOT / workspace / triple_path, REPO_ROOT / triple_path]
    for path in candidates:
        try:
            text = path.read_text(encoding="utf-8")
        except (FileNotFoundError, NotADirectoryError, UnicodeDecodeError, OSError):
            continue
        for line in text.splitlines():
            code = line.split("//", 1)[0]
            if G2_TYPESCRIPT_IMPORT_RE.search(code) is not None:
                return True
        return False
    return False
G2_ROUTED_G3_REASON = "relative paths after baseUrl removal"
G2_ROUTED_G3_CHANGE = (
    "update the test-file assertion to the relative paths value "
    "(G3 test-file literal edit)"
)
G2_G1_SIDE_PROOF_FINDING = (
    "TR5-G1 side-A logs hold TSC_VERSION=Version 5.9.3 only; they carry no "
    "`TS_MODULE=<path> VERSION=5.9.3` compiler-proof line. The G2 compiler-proof rule "
    "applies to G2 side-A logs from this round on. The G1 logs stay as they are."
)
G2_COMPILER_PROOF_PREFIX = "TS_MODULE="
G2_PROOF_VERSION_PATTERN = re.compile(r"VERSION=(\d+\.\d+\.\d+)")
G2_PROOF_VERSION_593 = "5.9.3"

G3_GROUP_ID = "G3"
G3_CAUSE_CLASS = "diagnostic-change"
G3_COMMIT_MARK = "chore(trial): fix G3 diagnostic-change"
PATCH_G3_REL = "evidence/phase3/trial/patches/G3.patch"
G3_GROUP_ROWS = 3
G3_SCAFFOLD_TEST = (
    "packages/advantage-play-kit/src/scaffolding/__tests__/"
    "scaffold-runtime.integration.test.ts"
)
G3_BOOT_TEST = "apps/marketing/app/__tests__/phase-1-boot.test.ts"
G3_BOOT_WORKSPACE = "apps/marketing"
G3_AI_WORKSPACE = "packages/ai"
G3_AI_REPRO_REL = "evidence/phase3/trial/raw-logs/TR5-G3-ai-repro.log"
G3_BOOT_OLD_LITERAL = '["app/*"]'
G3_BOOT_NEW_LITERAL = '["./app/*"]'
G3_DENIED_PATH_RE = re.compile(
    r"(^|/)(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.puppeteerrc\.cjs)$"
    r"|test-fixtures/architecture-enforcement/"
    r"|measure/tracks/.*/fixtures/"
    r"|apps/[^/]+/app/"
    r"|(^|/)proxy\.ts$"
    r"|packages/api/"
    r"|packages/ai/src/"
)
G3_RERUN_GATE_IDS = ("TR5-G3-T-", "TR5-G3-A-", "TR5-G3-ai-repro")
VITEST_FILES_RE = re.compile(r"^Test Files\s+(\d+)\s+passed")
VITEST_TESTS_RE = re.compile(r"^Tests\s+(\d+)\s+passed")
VITEST_FAILED_RE = re.compile(r"(\d+)\s+failed")


def _g3_workspace_rel(workspace: str, path: str) -> str:
    """Strip the workspace prefix from a record path.

    Args:
        workspace: The owning workspace, such as `apps/marketing`.
        path: A file path that may start with the workspace prefix.

    Returns:
        The path without the `workspace/` prefix, or the path unchanged.
    """
    prefix = workspace.strip() + "/"
    if path.startswith(prefix):
        return path[len(prefix):]
    return path


def _g3_parse_wrap(text: str) -> dict[str, int] | None:
    """Read the labeled wrapper source values.

    Args:
        text: The wrapper source record text.

    Returns:
        The integer `WRAPPER_START`, `WRAPPER_ELAPSED`, and `ATTEMPTS`
        values, or None when a label is missing or not an integer.
    """
    try:
        start = _labeled_line_value(text, "WRAPPER_START=")
        elapsed = _labeled_line_value(text, "WRAPPER_ELAPSED=")
        attempts = _labeled_line_value(text, "ATTEMPTS=")
        if start is None or elapsed is None or attempts is None:
            return None
        return {
            "start": int(start),
            "elapsed": int(elapsed),
            "attempts": int(attempts),
        }
    except (ValueError, TypeError):
        return None


def _g3_wrapper_problems(gate: dict[str, Any], wrap_text: str) -> list[str]:
    """List wrapper source disagreements of one G3 rerun gate.

    Args:
        gate: The `fixes.json` gate entry.
        wrap_text: The committed wrapper source record text.

    Returns:
        One message per defect: an unlabeled source record, or a
        `wrapper_start_epoch`, `wall_total_s`, or `retries` value that
        differs from the source (`retries` is source attempts minus one).
    """
    problems: list[str] = []
    wrap = _g3_parse_wrap(wrap_text)
    if wrap is None:
        return ["wrapper source record holds no labeled wrapper lines"]
    if gate.get("wrapper_start_epoch") != wrap["start"]:
        problems.append("gate wrapper_start_epoch differs from the wrapper source")
    if gate.get("wall_total_s") != wrap["elapsed"]:
        problems.append("gate wall_total_s differs from the wrapper source")
    if gate.get("retries") != wrap["attempts"] - 1:
        problems.append("gate retries differ from the wrapper source attempts")
    return problems


def _g3_boot_closure_problems(
    marker: dict[str, Any],
    log_text: str,
    row: dict[str, Any],
    trial_commit: str,
    workspace: str,
) -> list[str]:
    """List defects of one routed boot closure claim.

    Args:
        marker: The `routed_to_g3` entry that the fix closes.
        log_text: The boot rerun gate log text.
        row: The boot `rerun_b` record row.
        trial_commit: The G3 group trial commit.
        workspace: The owning workspace.

    Returns:
        One message per defect: a marker that is not closed by the G3
        trial commit, a log without the boot command or without a
        positive labeled test count, a row whose test counts differ from
        the log recount, a non-zero exit, or a log that still fails the
        routed pair (compared by workspace-relative path).
    """
    problems: list[str] = []
    if marker.get("status") != "closed":
        problems.append("routed marker is not closed")
    if marker.get("closed_by_commit") != trial_commit:
        problems.append("routed marker names no G3 trial commit")
    command = row.get("command")
    if not isinstance(command, str) or not command or command not in log_text:
        problems.append("rerun log holds no boot test command")
    files_passed: int | None = None
    tests_passed: int | None = None
    tests_failed = 0
    for line in log_text.splitlines():
        stripped = line.strip()
        files_match = VITEST_FILES_RE.match(stripped)
        if files_match is not None:
            files_passed = int(files_match.group(1))
        tests_match = VITEST_TESTS_RE.match(stripped)
        if tests_match is not None:
            tests_passed = int(tests_match.group(1))
        failed_match = VITEST_FAILED_RE.search(stripped)
        if failed_match is not None and (
            tests_match is not None or stripped.startswith("Test Files")
        ):
            tests_failed = max(tests_failed, int(failed_match.group(1)))
    if files_passed is None or tests_passed is None:
        problems.append("rerun log holds no labeled test output")
    else:
        if files_passed < 1 or tests_passed < 1:
            problems.append("rerun log shows no passing test")
        if tests_failed:
            problems.append("rerun log shows failing tests")
        if (
            row.get("tests_total") != tests_passed + tests_failed
            or row.get("tests_passed") != tests_passed
            or row.get("tests_failed") != tests_failed
        ):
            problems.append("rerun row test counts differ from the log recount")
    exit_label = _labeled_line_value(log_text, "WS_EXIT=")
    if exit_label is None:
        exit_label = _labeled_line_value(log_text, "SCRIPT_EXIT=")
    try:
        exit_seen: int | None = int(exit_label) if exit_label is not None else None
    except ValueError:
        exit_seen = None
    if exit_seen != 0 or exit_seen != row.get("exit_status"):
        problems.append("rerun exit is not clean")
    pair = (
        _g3_workspace_rel(workspace, str(marker.get("file", ""))),
        str(marker.get("test", "")),
    )
    after_pairs = {
        (_g3_workspace_rel(workspace, str(f)), str(n))
        for f, n in parse_test_failures(log_text, "vitest")
    }
    if pair in after_pairs:
        problems.append("rerun log still fails the routed boot pair")
    return problems


def _g3_control_test_rerun_ok(entry: dict[str, Any]) -> bool:
    """Decide whether the entry records a real control test rerun.

    Args:
        entry: The G3 `fixes.json` entry.

    Returns:
        True when `control_test_rerun` names the entry `rerun_b`
        command and a log with labeled Vitest output and a clean exit.
    """
    control = entry.get("control_test_rerun")
    if not isinstance(control, dict):
        return False
    rerun_b = entry.get("rerun_b")
    if not isinstance(rerun_b, dict):
        return False
    if control.get("command") != rerun_b.get("command"):
        return False
    log_rel = control.get("log")
    if not isinstance(log_rel, str) or not log_rel:
        return False
    log_text = _read_text(REPO_ROOT / log_rel)
    if log_text is None:
        return False
    files_ok = any(
        VITEST_FILES_RE.match(line.strip()) is not None
        for line in log_text.splitlines()
    )
    tests_ok = any(
        VITEST_TESTS_RE.match(line.strip()) is not None
        for line in log_text.splitlines()
    )
    if not files_ok or not tests_ok:
        return False
    exit_label = _labeled_line_value(log_text, "WS_EXIT=")
    if exit_label is None:
        exit_label = _labeled_line_value(log_text, "SCRIPT_EXIT=")
    try:
        return exit_label is not None and int(exit_label) == 0
    except ValueError:
        return False


def _g3_side_a_problems(entry: dict[str, Any], log_text: str) -> list[str]:
    """List type-check shape defects of one G3 side-A row.

    Args:
        entry: The G3 `fixes.json` entry.
        log_text: The side-A gate log text.

    Returns:
        One message per defect: a `ts59-check.mjs` measurement recorded
        as a `vitest` test row, or a `dual_green: true` claim without a
        real matching control test rerun. A test dual-green without such
        a rerun must be `not-checked` with a reason.
    """
    problems: list[str] = []
    rerun_a = entry.get("rerun_a")
    if not isinstance(rerun_a, dict):
        return ["entry holds no rerun_a row"]
    if "ts59-check.mjs" in log_text:
        if rerun_a.get("runner") == "vitest":
            problems.append("side-A measurement is a type check, not a test row")
        if "ts59-check" not in str(rerun_a.get("command", "")):
            problems.append("side-A row command names no ts59-check run")
    dual = entry.get("dual_green")
    if dual is True:
        if not _g3_control_test_rerun_ok(entry):
            problems.append("test dual-green needs a real matching control test rerun")
    elif dual is False or dual == "not-checked":
        reason = entry.get("dual_green_reason")
        if not isinstance(reason, str) or not reason.strip():
            problems.append("entry holds no dual-green reason")
    else:
        problems.append("entry dual_green is not a known value")
    return problems
G3_TEST_WEAKEN_ADDED_RE = re.compile(
    r"\.(skip|todo|only)\s*\(|\bxit\s*\(|\bxdescribe\s*\("
)


def _g3_row_workspaces(test: unittest.TestCase) -> list[str]:
    """Recompute the G3 test workspaces from the frozen TR4 record.

    Args:
        test: The calling test case.

    Returns:
        The sorted regression workspaces with cause `diagnostic-change`.
    """
    record = _load_tr4_json(test, REGRESSIONS_REL, "regressions.json")
    rows = record.get("rows")
    if not isinstance(rows, list) or not rows:
        test.fail("TR4 regressions.json holds no rows")
        return []
    assert isinstance(rows, list)
    workspaces = sorted(
        str(row.get("workspace"))
        for row in rows
        if isinstance(row, dict)
        and row.get("class") == "regression"
        and row.get("kind") == "tests"
        and row.get("cause_class") == G3_CAUSE_CLASS
    )
    if not workspaces:
        test.fail("TR4 regressions.json names no diagnostic-change regression row")
    return workspaces


def _g3_expected_fix_paths(test: unittest.TestCase) -> list[str]:
    """Recompute the G3 fix paths from the rows and the base tree.

    Args:
        test: The calling test case.

    Returns:
        The scaffold generated-tsconfig literal file, every
        `packages/ai/tsconfig*.json` file at base, and the routed
        marketing boot test file.
    """
    base_sha = _trial_base_from_typecheck(test)
    expected: set[str] = {G3_SCAFFOLD_TEST, G3_BOOT_TEST}
    code, out = _run_git(
        ["ls-tree", "-r", "--name-only", base_sha, "--", "packages/ai"]
    )
    if code != 0:
        test.fail("G3 scan of packages/ai at base failed")
        return []
    for line in out.splitlines():
        name = line.strip()
        if re.match(r"^packages/ai/tsconfig[^/]*\.json$", name):
            expected.add(name)
    for path in sorted(expected):
        code, _ = _run_git(["cat-file", "-t", f"{base_sha}:{path}"])
        if code != 0:
            test.fail(f"G3 fix path is not at base: {path}")
            return []
    if not expected:
        test.fail("G3 expected fix path set is empty")
    return sorted(expected)


def _g3_group_record(test: unittest.TestCase, record: dict[str, Any]) -> dict[str, Any]:
    """Return the single G3 group of the fixes record.

    Args:
        test: The calling test case.
        record: The parsed `fixes.json` record.

    Returns:
        The G3 group mapping.
    """
    groups = _as_list(test, record.get("groups"), "fixes.json groups")
    group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G3"]
    if len(group) != 1:
        test.fail("TR5 fixes.json holds no single G3 group")
        return {}
    assert isinstance(group[0], dict)
    if group[0].get("cause_class") != G3_CAUSE_CLASS:
        test.fail("TR5 G3 group names another cause class")
        return {}
    return group[0]


def _g3_boot_assertion_ok(text: str) -> bool:
    """Decide whether a boot test file asserts the relative paths value.

    Args:
        text: The boot test file text.

    Returns:
        True when the file asserts the exact relative value
        `["./app/*"]` for the `@/*` paths entry.
    """
    return '["./app/*"]' in text


def _g3_test_hunk_problems(
    added: list[str], removed: list[str], allowed: tuple[tuple[str, str], ...] = ()
) -> list[str]:
    """List test-weakening edits in a test-file patch hunk.

    Args:
        added: The added lines of the hunk (without the `+` marker).
        removed: The removed lines of the hunk (without the `-` marker).
        allowed: Exact `(old_literal, new_literal)` replacements of a
            routed entry. A removed `expect(` line passes only when an
            added line equals that line with the old literal replaced by
            the new literal.

    Returns:
        One message per weakening edit: a focused skip/todo/only/xit/
        marker in an added line, or a removed `expect(` line without a
        matching routed replacement in the same hunk.
    """
    problems: list[str] = []
    for line in added:
        if G3_TEST_WEAKEN_ADDED_RE.search(line) is not None:
            problems.append(f"test-file hunk adds a weakening marker: {line.strip()}")
    for line in removed:
        if not line.strip().startswith("expect("):
            continue
        excused = any(
            old in line and line.replace(old, new) in added
            for old, new in allowed
        )
        if not excused:
            problems.append("test-file hunk removes an expect( assertion line)")
    return problems


def _g3_ai_patch_problems(paths: list[str]) -> list[str]:
    """List forbidden source paths in a G3 patch.

    Args:
        paths: The repository paths of the patch.

    Returns:
        One message per path under `packages/ai/src/`. A source edit
        there is not a TR5 fix; it becomes a `pm-decision` entry that
        decision Q7 defers to Phase 5.
    """
    return [
        f"G3 patch touches a deferred source path: {path}"
        for path in paths
        if path == "packages/ai/src" or path.startswith("packages/ai/src/")
    ]


def _g3_decision_problems(entry: dict[str, Any], decision_text: str) -> list[str]:
    """List defects of a G3 `pm-decision` entry for the ai row.

    Args:
        entry: The G3 `fixes.json` entry for `packages/ai`.
        decision_text: The decision file text the entry cites.

    Returns:
        One message per defect: a missing decision file reference, a
        missing Options or Default section, or a default that does not
        defer the source edit to Phase 5 (decision Q7).
    """
    problems: list[str] = []
    if not isinstance(entry.get("decision_file"), str) or not entry.get("decision_file"):
        problems.append("G3 ai entry names no decision file")
    if "Options" not in decision_text or "Default" not in decision_text:
        problems.append("G3 decision file holds no Options and Default sections")
    if "Phase 5" not in decision_text:
        problems.append("G3 decision default does not defer the source edit to Phase 5")
    return problems


def _g3_order_problems(
    start: Any, g1_epoch: Any, g2_epoch: Any, depends_on: Any
) -> list[str]:
    """List knock-on order defects of a G3 rerun.

    Args:
        start: The rerun gate `start_epoch`.
        g1_epoch: The G1 group `trial_commit_epoch`.
        g2_epoch: The G2 group `trial_commit_epoch`.
        depends_on: The entry `depends_on` list.

    Returns:
        One message per defect: a rerun that starts before the G1 or G2
        trial commit, or a knock-on entry that does not depend on both.
    """
    problems: list[str] = []
    if not isinstance(start, int):
        problems.append("G3 rerun start_epoch is not an integer")
        return problems
    for name, epoch in (("G1", g1_epoch), ("G2", g2_epoch)):
        if not isinstance(epoch, int):
            problems.append(f"G3 {name} trial_commit_epoch is not an integer")
        elif start < epoch:
            problems.append(f"G3 rerun starts before the {name} trial commit")
    if not isinstance(depends_on, list) or "G1" not in depends_on or "G2" not in depends_on:
        problems.append("G3 knock-on entry depends_on names no G1 and G2 groups")
    return problems


def _g3_patch_hunks(patch: str) -> dict[str, tuple[list[str], list[str]]]:
    """Split a patch into added and removed lines per path.

    Args:
        patch: The patch text, as `git format-patch` writes it.

    Returns:
        Each diff path with its `(added, removed)` line lists, without
        the `+`/`-` markers and without the `+++`/`---` headers.
    """
    hunks: dict[str, tuple[list[str], list[str]]] = {}
    current: str | None = None
    for line in patch.splitlines():
        match = re.match(r"^diff --git a/(\S+) b/(\S+)$", line)
        if match is not None:
            current = match.group(2)
            hunks[current] = ([], [])
            continue
        if current is None:
            continue
        if line.startswith("+++") or line.startswith("---"):
            continue
        if line.startswith("+"):
            hunks[current][0].append(line[1:])
        elif line.startswith("-"):
            hunks[current][1].append(line[1:])
    return hunks


def _g2_late_triples(
    test: unittest.TestCase, entry: dict[str, Any], late: list[Any]
) -> set[tuple[Any, ...]]:
    """Collect the late_regressions triples that belong to one G2 entry.

    Args:
        test: The calling test case.
        entry: The G2 `fixes.json` entry.
        late: The `late_regressions` list of the record.

    Returns:
        The triple set claimed by every matching late entry: same
        workspace, same group, status in `TR5_FIX_STATUSES`. A
        `pm-decision` row must cite a known decision reference (JA-1,
        the G4 decision file, or the G1 test-types follow-up). Which
        reference each triple needs is decided per triple by
        `_g2_entry_late_ok`, not here.
    """
    workspace = str(entry.get("workspace", "?"))
    claimed: set[tuple[Any, ...]] = set()
    for item in late:
        if not isinstance(item, dict):
            test.fail(f"TR5 late_regressions item for {workspace} is not a mapping")
            return set()
        if item.get("workspace") != workspace or item.get("group") != "G2":
            continue
        if item.get("status") not in TR5_FIX_STATUSES:
            test.fail(f"TR5 late_regressions entry for {workspace} is still open")
            return set()
        if item.get("status") == "pm-decision":
            text = json.dumps(item)
            known = G2_LATE_DECISION_REFS + (G2_TEST_TYPES_FOLLOW_UP_REF,)
            if not any(ref in text for ref in known):
                test.fail(
                    f"TR5 late_regressions entry for {workspace} "
                    "names no decision reference (JA-1 or "
                    f"{G2_TEST_TYPES_FOLLOW_UP_REF})"
                )
                return set()
        triples = item.get("triples", [])
        if not isinstance(triples, list) or not triples:
            test.fail(f"TR5 late_regressions entry for {workspace} holds no triples")
            return set()
        for triple in triples:
            if not isinstance(triple, list) or len(triple) != 3:
                test.fail(f"TR5 late_regressions triple for {workspace} is not a triple")
                return set()
            claimed.add(tuple(triple))
    return claimed


def _g2_routed_pair_ok(
    test: unittest.TestCase,
    workspace: str,
    pair: tuple[Any, ...],
    routed: list[Any],
) -> bool:
    """Check whether a new failing pair is routed to G3 in fixes.json.

    A new pair passes only when `fixes.json` lists it in a
    `routed_to_g3` entry with the workspace, the file, the test name,
    the reason (relative paths after baseUrl removal), and the
    expected G3 change (the test-file assertion update). Any unlisted
    new failure still fails.

    Args:
        test: The calling test case.
        workspace: The workspace name from the gate log.
        pair: The `(file, test name)` failing pair.
        routed: The `routed_to_g3` list of the record.

    Returns:
        True when the pair is routed to G3.
    """
    name = pair[1] if len(pair) > 1 else ""
    for item in routed:
        if not isinstance(item, dict):
            test.fail(f"TR5 routed_to_g3 item for {workspace} is not a mapping")
            return False
        if item.get("workspace") != workspace or item.get("group") != "G2":
            continue
        if item.get("file") != pair[0]:
            continue
        if item.get("test") not in (name, pair[1] if len(pair) > 1 else ""):
            continue
        reason = str(item.get("reason", ""))
        change = str(item.get("expected_g3_change", ""))
        if G2_ROUTED_G3_REASON not in reason:
            test.fail(
                f"TR5 routed_to_g3 pair for {workspace} names no "
                f"{G2_ROUTED_G3_REASON} reason"
            )
            return False
        if G2_ROUTED_G3_CHANGE not in change:
            test.fail(
                f"TR5 routed_to_g3 pair for {workspace} names no "
                "G3 test-file assertion update"
            )
            return False
        return True
    return False


def _g2_message_map(log_text: str) -> dict[tuple[Any, ...], str]:
    """Map each parsed diagnostic triple of a rerun log to its message.

    Args:
        log_text: The rerun log text.

    Returns:
        One message per `(file, line, code)` triple.
    """
    return {
        (path, line, code): message
        for path, line, code, message in _bucket_b_log_lines(log_text)
    }


def _g2_entry_bucket_ok(
    test: unittest.TestCase,
    workspace: str,
    triple: tuple[Any, ...],
    message: str,
) -> bool:
    """Check the bucket rule for one unmasked diagnostic triple.

    Late triples bucket to `js-api`, `follow-on`, or `other`,
    never to `node` or `baseurl` (a node or baseurl line inside a G2
    patch is a fix defect, not a late regression). A `vitest-globals`
    line is a late triple only with `cross_group: types-default` on
    the entry and a `late_regressions` row that cites the recorded
    G1 follow-up reference; the plain late path rejects it here and
    `_g2_entry_late_ok` applies the cross-group rule.

    Args:
        test: The calling test case.
        workspace: The workspace name for the message.
        triple: The `(file, line, code)` triple.
        message: The diagnostic message text.

    Returns:
        True when the triple passes the bucket rule.
    """
    bucket = diag_bucket(str(triple[2]), message)
    if bucket == "other":
        if not _g2_file_imports_typescript(
            workspace, str(triple[0]) if len(triple) > 0 else ""
        ):
            test.fail(
                f"TR5 G2 other-bucket triple for {workspace} is outside "
                "the TypeScript-API consumer files (its file imports no typescript)"
            )
            return False
        return True
    if bucket not in G2_LATE_BUCKETS and bucket != "vitest-globals":
        test.fail(
            f"TR5 G2 late triple for {workspace} buckets "
            f"as {bucket}, not a late bucket"
        )
        return False
    return True


def _g2_compiler_proof(log_text: str) -> str | None:
    """Read the 5.9.3 compiler-proof line of a side-A rerun log.

    The driver prints `TS_MODULE=<resolved typescript package path>
    VERSION=<version>` from the same process or command that type-checks,
    so the label proves which compiler produced the row.

    Args:
        log_text: The rerun log text.

    Returns:
        The version string after `VERSION=`, or None when the log has
        no proof line.
    """
    for line in log_text.splitlines():
        if not line.startswith(G2_COMPILER_PROOF_PREFIX):
            continue
        match = G2_PROOF_VERSION_PATTERN.search(line[len(G2_COMPILER_PROOF_PREFIX):])
        if match is not None:
            return match.group(1)
    return None


G2_CONTROL_CONFIG_LABEL = "CONTROL_CONFIG=committed"


def _g2_control_config_ok(log_text: str) -> bool:
    """Decide whether a side-A log checks the committed tsconfig program.

    The driver must print `CONTROL_CONFIG=committed`, which means it
    checked the committed tsconfig files without injected `baseUrl` or
    `typescript` path mappings. A log without the line uses an
    adjusted program, not the committed one.

    Args:
        log_text: The rerun log text.

    Returns:
        True when the committed-config line is present.
    """
    return any(
        line.strip() == G2_CONTROL_CONFIG_LABEL for line in log_text.splitlines()
    )


def _g2_entry_late_ok(
    test: unittest.TestCase,
    entry: dict[str, Any],
    triple: tuple[Any, ...],
    message: str,
    late: list[Any],
) -> bool:
    """Check one unmasked triple against the entry and the late record.

    This is the single gate for every G2 late triple. The rule per
    bucket: a `vitest-globals` triple passes only when the entry
    carries `cross_group: types-default` and a `late_regressions` row
    for the workspace cites `G2_TEST_TYPES_FOLLOW_UP_REF` (never JA-1
    alone). A `node` or `baseurl` triple never passes. A `js-api` or
    `follow-on` triple passes only when it sits in a recorded late row
    that cites JA-1 (or the G4 decision file). An `other` triple passes
    only when its file imports `typescript` and it sits in a recorded
    late row that cites JA-1; a `TS2307` alias failure under JA-1 fails.

    Args:
        test: The calling test case.
        entry: The G2 `fixes.json` entry.
        triple: The `(file, line, code)` triple.
        message: The diagnostic message text.
        late: The `late_regressions` list of the record.

    Returns:
        True when the triple passes the late rule.
    """
    workspace = str(entry.get("workspace", "?"))
    bucket = diag_bucket(str(triple[2]), message)
    triple_path = str(triple[0]) if len(triple) > 0 else ""
    if bucket == "other" and not _g2_file_imports_typescript(
        workspace, triple_path
    ):
        test.fail(
            f"TR5 G2 other-bucket triple for {workspace} is outside "
            "the TypeScript-API consumer files (its file imports no typescript)"
        )
        return False
    if bucket in ("node", "baseurl"):
        test.fail(
            f"TR5 G2 late triple for {workspace} buckets "
            f"as {bucket}; node and baseurl lines are never late"
        )
        return False
    claimed = _g2_late_triples(test, entry, late)
    if triple not in claimed:
        test.fail(f"TR5 G2 triple {triple} for {workspace} has no late_regressions row")
        return False
    if bucket == "vitest-globals":
        if entry.get("cross_group") != "types-default":
            test.fail(
                f"TR5 G2 vitest-globals triple for {workspace} "
                "needs cross_group types-default"
            )
            return False
        for item in late:
            if not isinstance(item, dict):
                continue
            if item.get("workspace") != workspace or item.get("group") != "G2":
                continue
            if triple in {tuple(t) for t in item.get("triples", [])}:
                if G2_TEST_TYPES_FOLLOW_UP_REF in json.dumps(item):
                    return True
        test.fail(
            f"TR5 G2 vitest-globals triple for {workspace} "
            f"names no {G2_TEST_TYPES_FOLLOW_UP_REF} late row"
        )
        return False
    for item in late:
        if not isinstance(item, dict):
            continue
        if item.get("workspace") != workspace or item.get("group") != "G2":
            continue
        if triple in {tuple(t) for t in item.get("triples", [])}:
            text = json.dumps(item)
            if any(ref in text for ref in G2_LATE_DECISION_REFS):
                return True
    test.fail(
        f"TR5 G2 late triple for {workspace} "
        "names no JA-1 decision reference"
    )
    return False


def _g2_last_fail(case: unittest.TestCase) -> str:
    """Read the failure message recorded by a quiet late-gate probe.

    Args:
        case: The probe case that ran the gate.

    Returns:
        The recorded message, or an empty string when none was stored.
    """
    return str(getattr(case, "_g2_probe_fail", ""))


def _g2_entry_late_ok_quiet(
    case: unittest.TestCase,
    entry: dict[str, Any],
    triple: tuple[Any, ...],
    message: str,
    late: list[Any],
) -> bool:
    """Run `_g2_entry_late_ok` and store its failure instead of raising.

    Args:
        case: The probe case that stores the message.
        entry: The G2 `fixes.json` entry.
        triple: The `(file, line, code)` triple.
        message: The diagnostic message text.
        late: The `late_regressions` list of the record.

    Returns:
        True when the triple passes the late gate.
    """
    case._g2_probe_fail = ""  # noqa: SLF001
    original = case.fail

    def record(message_text: str = "") -> None:
        case._g2_probe_fail = message_text  # noqa: SLF001

    case.fail = record  # type: ignore[method-assign]
    try:
        return bool(_g2_entry_late_ok(case, entry, triple, message, late))
    finally:
        case.fail = original  # type: ignore[method-assign]


def _g2_rerun_problems_recomputed(
    row: dict[str, Any],
    log_text: str,
    segments_want: list[int] | None,
    late: list[Any],
    entry: dict[str, Any] | None = None,
) -> list[str]:
    """List clean-rerun disagreements after the late-regressions default.

    Every late triple is checked through the single gate
    `_g2_entry_late_ok`: `vitest-globals` passes only with
    `cross_group: types-default` and a `G2_TEST_TYPES_FOLLOW_UP_REF`
    row; `node` and `baseurl` never pass; `js-api` and `follow-on`
    need a recorded late row with a JA-1 reference, and `other` needs
    the same row plus a `typescript` import in its file. A row with
    no late triple keeps the clean rule: exit 0, empty diagnostics,
    and zero segment exits. `entry` is the `fixes.json` entry for the
    late gate; without it no late triple can pass.

    Args:
        row: The rerun row.
        log_text: The rerun log text.
        segments_want: The expected `SEG_EXIT=` values, or None to skip
            the segment check.
        late: The late entry maps that cover this workspace.
        entry: The G2 `fixes.json` entry for the late gate.

    Returns:
        One message per violated rule.
    """
    case = unittest.TestCase()
    case.maxDiff = None
    problems: list[str] = []
    triples = {tuple(t) for t in {tuple(t) for t in parse_diagnostics(log_text)}}
    if sorted(triples) != sorted(map(tuple, row.get("diagnostics", []))):
        problems.append("rerun log diagnostics differ from the row")
        return problems
    if row.get("diagnostic_count") != len(triples):
        problems.append("rerun row count differs from the recount")
        return problems
    messages = _g2_message_map(log_text)
    if entry is None:
        if triples:
            problems.append("rerun row holds late triples with no fixes entry")
            return problems
    else:
        for triple in sorted(triples):
            if not _g2_entry_late_ok_quiet(
                case, entry, triple, messages.get(triple, ""), late
            ):
                problems.append(
                    f"rerun triple {triple} fails the late gate: "
                    f"{_g2_last_fail(case)}"
                )
                return problems
    exit_val = row.get("exit_status")
    if not triples:
        if exit_val != 0:
            problems.append("rerun log exit differs from the clean row exit")
        return problems
    for segment in row.get("segments", []):
        if not isinstance(segment, dict):
            problems.append("rerun row holds a segment that is not a mapping")
            return problems
    if segments_want is not None:
        seg_exits = [
            int(match.group(1))
            for match in re.finditer(r"^SEG_EXIT=(\d+)\s*$", log_text, re.M)
        ]
        if seg_exits != segments_want:
            problems.append("rerun log SEG_EXIT= lines differ from the segments")
    return problems


def driver_prints_measured_head(text: str) -> bool:
    """Decide whether a driver script measures `TRIAL_HEAD=` from git.

    Args:
        text: The driver script text.

    Returns:
        True when the text reads the head through `rev-parse` and prints
        no 40-hex literal on a `TRIAL_HEAD` line. A constant head label is
        an assertion, not an observation (Review A N1, Review B F5).
    """
    if "rev-parse" not in text or "HEAD" not in text:
        return False
    for line in text.splitlines():
        if "TRIAL_HEAD" in line and re.search(r"[0-9a-f]{40}", line):
            return False
    return True


def _g2_row_workspaces(test: unittest.TestCase) -> list[str]:
    """Recompute the G2 type-check workspaces from the frozen TR4 record.

    Args:
        test: The calling test case.

    Returns:
        The sorted regression workspaces with cause `baseurl-removed`.
    """
    record = _load_tr4_json(test, REGRESSIONS_REL, "regressions.json")
    rows = record.get("rows")
    if not isinstance(rows, list) or not rows:
        test.fail("TR4 regressions.json holds no rows")
        return []
    assert isinstance(rows, list)
    workspaces = sorted(
        str(row.get("workspace"))
        for row in rows
        if isinstance(row, dict)
        and row.get("class") == "regression"
        and row.get("kind") == "types"
        and row.get("cause_class") == G2_CAUSE_CLASS
    )
    if not workspaces:
        test.fail("TR4 regressions.json names no baseurl-removed regression row")
    return workspaces


def _g2_expected_fix_paths(test: unittest.TestCase) -> list[str]:
    """Recompute the G2 tsconfig paths from the rows and the base.

    Args:
        test: The calling test case.

    Returns:
        One `<workspace>/tsconfig.json` path per baseurl-removed row. The
        `apps/accounts` test config extends the main tsconfig, so it needs
        no edit of its own. Fixture configs are test data and stay out.
    """
    base_sha = _trial_base_from_typecheck(test)
    expected: set[str] = set()
    for workspace in _g2_row_workspaces(test):
        path = f"{workspace}/tsconfig.json"
        code, _ = _run_git(["cat-file", "-t", f"{base_sha}:{path}"])
        if code != 0:
            test.fail(f"G2 workspace {workspace} has no tsconfig.json at base")
            return []
        expected.add(path)
    if not expected:
        test.fail("G2 expected fix path set is empty")
    return sorted(expected)


def _g2_baseurl_fixture_paths(test: unittest.TestCase) -> list[str]:
    """Recompute the fixture tsconfig files that hold `baseUrl` at base.

    Args:
        test: The calling test case.

    Returns:
        The tracked test-data tsconfig files with `baseUrl`. A G2 patch
        must touch none of them (test-strategy.md section 5c.7).
    """
    base_sha = _trial_base_from_typecheck(test)
    code, out = _run_git(
        [
            "grep",
            "-l",
            "baseUrl",
            base_sha,
            "--",
            "test-fixtures/architecture-enforcement",
            "measure/tracks",
        ]
    )
    if code not in (0, 1):
        test.fail("G2 fixture baseUrl scan of the base tree failed")
        return []
    paths = sorted(
        line.split(":", 1)[1] if ":" in line else line
        for line in out.splitlines()
        if line.strip()
    )
    paths = [path for path in paths if path.endswith("tsconfig.json")]
    if not paths:
        test.fail("G2 recount names no fixture tsconfig with baseUrl at base")
    return paths


def _as_list(test: unittest.TestCase, value: Any, what: str) -> list[Any]:
    """Require a list from the TR5 record, or fail the calling test.

    Args:
        test: The calling test case.
        value: The record value.
        what: The field name for the message.

    Returns:
        The value as a list.
    """
    if not isinstance(value, list):
        test.fail(f"TR5 {what} is not a list")
    assert isinstance(value, list)
    return value


def _g1_read_gate_log(    test: unittest.TestCase, gates: list[dict[str, Any]], log_rel: str, what: str
) -> tuple[dict[str, Any], str]:
    """Find the gate for a log path and read the log text.

    Args:
        test: The calling test case.
        gates: The fixes record gate entries.
        log_rel: The repository-relative log path.
        what: The entry name for the message.

    Returns:
        The gate entry and the log text.
    """
    match = [g for g in gates if isinstance(g, dict) and g.get("log") == log_rel]
    if len(match) != 1:
        test.fail(f"TR5 {what} log has no single gate entry")
        return {}, ""
    text = _read_text(REPO_ROOT / log_rel)
    if text is None:
        test.fail(f"TR5 {what} log is missing: {log_rel}")
        return {}, ""
    assert text is not None
    return match[0], text


def check_rerun_log_content(
    log_text: str, row: dict[str, Any], trial_commit: str, compiler: str
) -> list[str]:
    """List disagreements between a rerun log and its record row.

    Args:
        log_text: The rerun log text.
        row: The fixes record rerun row (`rerun_b`, `rerun_a`,
            `build_rerun_b`, or `build_rerun_a`).
        trial_commit: The G1 trial commit the rerun must show.
        compiler: The compiler label the rerun must show (`7.0.2` or `5.9.3`).

    Returns:
        One message per violated content rule: the `TRIAL_HEAD=` line must
        equal the trial commit; `TSC_VERSION=` must name the compiler;
        `SCRIPT_EXIT=` (or `WS_EXIT=`) must read 0 and equal the row exit;
        the recomputed diagnostics must equal the row and be empty; each
        `SEG_EXIT=` line must equal its segment exit, and every segment
        exit must be 0 (segment-less rows compare each `SEG_EXIT=` line
        with the row exit).
    """
    problems: list[str] = []
    if _labeled_line_value(log_text, "TRIAL_HEAD=") != trial_commit:
        problems.append("rerun log TRIAL_HEAD differs from the trial commit")
    if _labeled_line_value(log_text, "TSC_VERSION=") != f"Version {compiler}":
        problems.append(f"rerun log names no {compiler} label")
    exit_label = _labeled_line_value(log_text, "SCRIPT_EXIT=")
    if exit_label is None:
        exit_label = _labeled_line_value(log_text, "WS_EXIT=")
    try:
        exit_seen = int(exit_label) if exit_label is not None else None
    except ValueError:
        exit_seen = None
    if exit_seen != 0 or exit_seen != row.get("exit_status"):
        problems.append("rerun log exit differs from the clean row exit")
    triples = [list(t) for t in {tuple(t) for t in parse_diagnostics(log_text)}]
    if sorted(map(tuple, triples)) != sorted(
        map(tuple, row.get("diagnostics", []))
    ):
        problems.append("rerun log diagnostics differ from the row")
    if row.get("diagnostic_count") != len(triples):
        problems.append("rerun row count differs from the recount")
    if triples:
        problems.append("rerun log keeps diagnostic lines")
    segments = row.get("segments", [])
    if not isinstance(segments, list):
        problems.append("rerun row segments is not a list")
        return problems
    seg_exits: list[int] = []
    for line in log_text.splitlines():
        match = re.match(r"^SEG_EXIT=(\d+)\s*$", line)
        if match is not None:
            seg_exits.append(int(match.group(1)))
    seg_starts = len(re.findall(r"^SEGMENT=", log_text, re.M))
    if segments:
        if seg_starts != len(segments):
            problems.append("rerun log SEGMENT= count differs from the segments")
        want = [s.get("exit_status") for s in segments]
        if seg_exits != want:
            problems.append("rerun log SEG_EXIT= lines differ from the segments")
        if any(not isinstance(s, dict) or s.get("exit_status") != 0 for s in segments):
            problems.append("rerun row holds a segment with a non-zero exit")
    elif seg_exits and any(e != row.get("exit_status") for e in seg_exits):
        problems.append("rerun log SEG_EXIT= lines differ from the row exit")
    return problems


class P3TrialFixG1Tests(unittest.TestCase):
    """TR5 round R1: explicit narrow `types` lists for the G1 rows."""

    GROUP = G1_GROUP_ID
    CAUSE = G1_CAUSE_CLASS

    def test_entry_per_regression(self) -> None:
        """Each G1 row has a fixed entry; the architecture row stays G4."""
        workspaces = _g1_row_workspaces(self)
        if len(workspaces) != 13:
            self.fail(f"TR5 G1 GROUP_ROWS={len(workspaces)} differs from the recount 13")
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G1"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G1 group")
            return
        if group[0].get("cause_class") != G1_CAUSE_CLASS:
            self.fail("TR5 G1 group names another cause class")
            return
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        mine = [
            e
            for e in entries
            if isinstance(e, dict) and e.get("group") == "G1"
        ]
        for workspace in workspaces:
            match = [e for e in mine if e.get("workspace") == workspace]
            if len(match) != 1:
                self.fail(f"TR5 G1 entry for {workspace} is missing or doubled")
                return
            if match[0].get("status") not in TR5_FIX_STATUSES:
                self.fail(f"TR5 G1 entry for {workspace} is still open")
                return
        mixed = [e for e in mine if e.get("workspace") == G1_MIXED_WORKSPACE]
        if mixed:
            self.fail("TR5 G1 holds an entry for the G4 architecture row")
            return
        for entry in mine:
            if entry.get("status") == "open":
                self.fail(f"TR5 G1 entry for {entry.get('workspace')} is open")
                return

    def test_patch_applies_to_base(self) -> None:
        """The G1 patch is non-empty and applies to the trial base."""
        base_sha = _trial_base_from_typecheck(self)
        text = _read_text(TRACK_DIR / PATCH_G1_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G1_REL} is missing or empty")
            return
        assert text is not None
        try:
            result = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G1 patch does not apply to the base: {exc}")
            return
        if not result:
            self.fail("TR5 G1 patch result is empty")
            return
        record = _load_fixes(self)
        gates = _as_list(self, record.get("gates"), "fixes.json gates")
        gate = [g for g in gates if isinstance(g, dict) and g.get("id") == "TR5-G1-patch"]
        if len(gate) != 1 or gate[0].get("exit") != 0:
            self.fail("TR5 gates hold no passing TR5-G1-patch entry")
            return
        log_text = _read_text(REPO_ROOT / str(gate[0].get("log")))
        if log_text is None:
            self.fail("TR5 TR5-G1-patch log is missing")
            return
        if _labeled_line_value(log_text, "PATCH_APPLIES=") != "1":
            self.fail("TR5 TR5-G1-patch log misses PATCH_APPLIES=1")

    def test_fix_scope(self) -> None:
        """Every G1 patch path is a group tsconfig and no denied path."""
        expected = _g1_expected_fix_paths(self)
        text = _read_text(TRACK_DIR / PATCH_G1_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G1_REL} is missing or empty")
            return
        assert text is not None
        paths = patch_paths(text)
        if not paths:
            self.fail("TR5 G1 patch holds no diff path")
            return
        denied = re.compile(
            r"(^|/)(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.puppeteerrc\.cjs)$"
            r"|test-fixtures/architecture-enforcement/"
            r"|measure/tracks/.*/fixtures/"
            r"|apps/[^/]+/app/"
            r"|(^|/)proxy\.ts$"
            r"|packages/api/"
        )
        for path in paths:
            if path not in expected:
                self.fail(f"TR5 G1 patch path {path} is outside the group fix paths")
                return
            if denied.search(path):
                self.fail(f"TR5 G1 patch path {path} is a denied path")
                return

    def test_semantic_scope(self) -> None:
        """Each patched tsconfig changes only the G1 types list."""
        base_sha = _trial_base_from_typecheck(self)
        text = _read_text(TRACK_DIR / PATCH_G1_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G1_REL} is missing or empty")
            return
        assert text is not None
        try:
            result = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G1 patch does not apply to the base: {exc}")
            return
        for path, (before_text, after_text) in result.items():
            if not path.endswith(".json"):
                self.fail(f"TR5 G1 patch path {path} is not a tsconfig file")
                return
            try:
                before = json.loads(before_text)
                after = json.loads(after_text)
            except json.JSONDecodeError as exc:
                self.fail(f"TR5 G1 tsconfig {path} does not parse: {exc}")
                return
            violations = config_scope_violations(before, after, "G1")
            if violations:
                self.fail(f"TR5 G1 tsconfig {path} changes out of scope: {violations[0]}")
                return

    def test_no_escapes(self) -> None:
        """The G1 patch adds no type-safety escape."""
        text = _read_text(TRACK_DIR / PATCH_G1_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G1_REL} is missing or empty")
            return
        assert text is not None
        hits = escape_added(text)
        if hits:
            self.fail(f"TR5 G1 patch adds an escape: {hits[0].strip()}")
            return
        base_sha = _trial_base_from_typecheck(self)
        try:
            result = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G1 patch does not apply to the base: {exc}")
            return
        for path, (before_text, after_text) in result.items():
            violations = config_scope_violations(
                json.loads(before_text), json.loads(after_text), "G1"
            )
            if violations:
                self.fail(f"TR5 G1 tsconfig {path} changes out of scope: {violations[0]}")
                return

    def test_rerun_on_patched_tree(self) -> None:
        """Each rerun log shows the group trial commit on TypeScript 7.0.2."""
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G1"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G1 group")
            return
        trial_commit = group[0].get("trial_commit")
        epoch = group[0].get("trial_commit_epoch")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G1 group names no trial commit")
            return
        if not isinstance(epoch, int):
            self.fail("TR5 G1 group trial_commit_epoch is not an integer")
            return
        gates = _as_list(self, record.get("gates"), "fixes.json gates")
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G1":
                continue
            rerun = entry.get("rerun_b")
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G1 entry for {entry.get('workspace')} holds no rerun_b row")
                return
            log_rel = rerun.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G1 entry for {entry.get('workspace')} names no rerun log")
                return
            gate, log_text = _g1_read_gate_log(
                self, gates, log_rel, f"G1 {entry.get('workspace')}"
            )
            found = True
            if _labeled_line_value(log_text, "TRIAL_HEAD=") != trial_commit:
                self.fail(f"TR5 G1 rerun for {entry.get('workspace')} ran before the group commit")
                return
            if _labeled_line_value(log_text, "TSC_VERSION=") != "Version 7.0.2":
                self.fail(f"TR5 G1 rerun for {entry.get('workspace')} names no 7.0.2 label")
                return
            start = gate.get("start_epoch")
            if not isinstance(start, int) or start < epoch:
                self.fail(f"TR5 G1 rerun for {entry.get('workspace')} predates the group commit")
                return
        if not found:
            self.fail("TR5 fixes.json holds no G1 entry with a rerun row")

    def test_fix_results_recomputed(self) -> None:
        """Each rerun row matches its log and classifies clean."""
        record = _load_fixes(self)
        typecheck = _load_typecheck_record(self, TYPECHECK_EVIDENCE_REL)
        controls = {
            str(row.get("workspace")): row
            for row in typecheck.get("control_rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        trials = {
            str(row.get("workspace")): row
            for row in typecheck.get("rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G1":
                continue
            workspace = str(entry.get("workspace", "?"))
            rerun = entry.get("rerun_b")
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G1 entry for {workspace} holds no rerun_b row")
                return
            found = True
            log_rel = rerun.get("log")
            time_rel = rerun.get("time_file")
            if not isinstance(log_rel, str) or not isinstance(time_rel, str):
                self.fail(f"TR5 G1 rerun for {workspace} names no log or time file")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            time_text = _read_text(REPO_ROOT / time_rel)
            if log_text is None or time_text is None:
                self.fail(f"TR5 G1 rerun files for {workspace} are missing")
                return
            try:
                timed = parse_time_v(time_text)
            except ValueError:
                self.fail(f"TR5 G1 time file for {workspace} misses a labeled line")
                return
            if rerun.get("peak_rss_kib") != timed["peak_rss_kib"]:
                self.fail(f"TR5 G1 rerun for {workspace} peak RSS differs from the time file")
                return
            if rerun.get("elapsed_ms") != timed["elapsed_ms"]:
                self.fail(f"TR5 G1 rerun for {workspace} wall time differs from the time file")
                return
            exit_label = _labeled_line_value(log_text, "SCRIPT_EXIT=")
            if exit_label is None:
                exit_label = _labeled_line_value(log_text, "WS_EXIT=")
            if exit_label is None or int(exit_label) != rerun.get("exit_status"):
                self.fail(f"TR5 G1 rerun for {workspace} exit differs from its log")
                return
            triples = [list(t) for t in {tuple(t) for t in parse_diagnostics(log_text)}]
            if sorted(map(tuple, triples)) != sorted(
                map(tuple, rerun.get("diagnostics", []))
            ):
                self.fail(f"TR5 G1 rerun for {workspace} diagnostics differ from its log")
                return
            if rerun.get("diagnostic_count") != len(triples):
                self.fail(f"TR5 G1 rerun for {workspace} count differs from the recount")
                return
            name, _ = classify("types", controls.get(workspace), rerun)
            if name not in ("unchanged-pass", "pre-existing", "improved"):
                self.fail(f"TR5 G1 rerun for {workspace} still classifies as {name}")
                return
            before_set = {tuple(t) for t in trials.get(workspace, {}).get("diagnostics", [])}
            residual = entry.get("residual", [])
            if not isinstance(residual, list):
                self.fail(f"TR5 G1 entry for {workspace} residual is not a list")
                return
            for triple in residual:
                if tuple(triple) not in before_set:
                    self.fail(f"TR5 G1 residual for {workspace} adds a new triple")
                    return
            segments = rerun.get("segments", [])
            if segments:
                if not isinstance(segments, list):
                    self.fail(f"TR5 G1 rerun for {workspace} segments is not a list")
                    return
                for segment in segments:
                    if not isinstance(segment, dict) or not isinstance(
                        segment.get("exit_status"), int
                    ):
                        self.fail(f"TR5 G1 rerun for {workspace} holds a segment with no exit")
                        return
        if not found:
            self.fail("TR5 fixes.json holds no G1 entry with a rerun row")

    def test_rerun_logs_content_recomputed(self) -> None:
        """Each rerun log shows the trial commit, a clean exit, and no diagnostics."""
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G1"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G1 group")
            return
        trial_commit = group[0].get("trial_commit")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G1 group names no trial commit")
            return
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G1":
                continue
            workspace = str(entry.get("workspace", "?"))
            found = True
            pairs = [("rerun_b", "7.0.2")]
            if entry.get("dual_green") is True:
                pairs.append(("rerun_a", "5.9.3"))
            for side, compiler in pairs:
                rerun = entry.get(side)
                if not isinstance(rerun, dict):
                    self.fail(f"TR5 G1 entry for {workspace} holds no {side} row")
                    return
                log_rel = rerun.get("log")
                if not isinstance(log_rel, str) or not log_rel:
                    self.fail(f"TR5 G1 entry for {workspace} names no {side} log")
                    return
                log_text = _read_text(REPO_ROOT / log_rel)
                if log_text is None:
                    self.fail(f"TR5 G1 {side} log for {workspace} is missing")
                    return
                problems = check_rerun_log_content(
                    log_text, rerun, trial_commit, compiler
                )
                if problems:
                    self.fail(f"TR5 G1 {side} log for {workspace}: {problems[0]}")
                    return
        if not found:
            self.fail("TR5 fixes.json holds no G1 entry with a rerun row")

    def test_db_build_config_reran(self) -> None:
        """The db build config has a fix entry and clean reruns on both compilers."""
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G1"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G1 group")
            return
        trial_commit = group[0].get("trial_commit")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G1 group names no trial commit")
            return
        if "packages/db/tsconfig.build.json" not in _g1_expected_fix_paths(self):
            self.fail("TR5 G1 expected paths miss packages/db/tsconfig.build.json")
            return
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        match = [
            e
            for e in entries
            if isinstance(e, dict)
            and e.get("group") == "G1"
            and e.get("workspace") == "packages/db"
        ]
        if len(match) != 1:
            self.fail("TR5 fixes.json holds no single G1 db entry")
            return
        entry = match[0]
        fix_paths = entry.get("fix_paths")
        if not isinstance(fix_paths, list) or "packages/db/tsconfig.build.json" not in fix_paths:
            self.fail("TR5 G1 db entry fix_paths miss tsconfig.build.json")
            return
        assert isinstance(entry, dict)
        for side, compiler in (("build_rerun_b", "7.0.2"), ("build_rerun_a", "5.9.3")):
            rerun = entry.get(side)
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G1 db entry holds no {side} row")
                return
            command = rerun.get("command")
            if not isinstance(command, str) or "tsconfig.build.json" not in command:
                self.fail(f"TR5 G1 db {side} command names no build config")
                return
            log_rel = rerun.get("log")
            time_rel = rerun.get("time_file")
            if not isinstance(log_rel, str) or not isinstance(time_rel, str):
                self.fail(f"TR5 G1 db {side} names no log or time file")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            time_text = _read_text(REPO_ROOT / time_rel)
            if log_text is None or time_text is None:
                self.fail(f"TR5 G1 db {side} files are missing")
                return
            problems = check_rerun_log_content(
                log_text, rerun, trial_commit, compiler
            )
            if problems:
                self.fail(f"TR5 G1 db {side} log: {problems[0]}")
                return
            try:
                timed = parse_time_v(time_text)
            except ValueError:
                self.fail(f"TR5 G1 db {side} time file misses a labeled line")
                return
            if rerun.get("peak_rss_kib") != timed["peak_rss_kib"]:
                self.fail(f"TR5 G1 db {side} peak RSS differs from the time file")
                return
            if rerun.get("elapsed_ms") != timed["elapsed_ms"]:
                self.fail(f"TR5 G1 db {side} wall time differs from the time file")
                return

    def test_dual_green_recorded(self) -> None:
        """Each dual-green claim cites a 5.9.3 side log or a reason."""
        record = _load_fixes(self)
        typecheck = _load_typecheck_record(self, TYPECHECK_EVIDENCE_REL)
        controls = {
            str(row.get("workspace")): row
            for row in typecheck.get("control_rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G1":
                continue
            workspace = str(entry.get("workspace", "?"))
            found = True
            dual = entry.get("dual_green")
            if dual is True:
                rerun_a = entry.get("rerun_a")
                if not isinstance(rerun_a, dict):
                    self.fail(f"TR5 G1 entry for {workspace} claims dual green with no A row")
                    return
                log_rel = rerun_a.get("log")
                if not isinstance(log_rel, str) or not log_rel:
                    self.fail(f"TR5 G1 entry for {workspace} names no A log")
                    return
                log_text = _read_text(REPO_ROOT / log_rel)
                if log_text is None:
                    self.fail(f"TR5 G1 A log for {workspace} is missing")
                    return
                if _labeled_line_value(log_text, "TSC_VERSION=") != "Version 5.9.3":
                    self.fail(f"TR5 G1 A log for {workspace} names no 5.9.3 label")
                    return
                name, _ = classify("types", controls.get(workspace), rerun_a)
                if name not in ("unchanged-pass", "pre-existing"):
                    self.fail(f"TR5 G1 A row for {workspace} classifies as {name}")
                    return
            elif dual is False or dual == "not-checked":
                reason = entry.get("dual_green_reason")
                if not isinstance(reason, str) or not reason.strip():
                    self.fail(f"TR5 G1 entry for {workspace} holds no dual-green reason")
                    return
            else:
                self.fail(f"TR5 G1 entry for {workspace} dual_green is not a known value")
                return
        if not found:
            self.fail("TR5 fixes.json holds no G1 entry to check dual green")

    def test_commit_hygiene(self) -> None:
        """The G1 trial commit uses the trial form and matches the patch."""
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G1"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G1 group")
            return
        text = _read_text(TRACK_DIR / PATCH_G1_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G1_REL} is missing or empty")
            return
        assert text is not None
        if G1_COMMIT_MARK not in text or G1_TRACK_MARK not in text:
            self.fail("TR5 G1 patch misses the trial commit subject line")
            return
        if sorted(group[0].get("trial_commit_paths", [])) != sorted(patch_paths(text)):
            self.fail("TR5 G1 trial_commit_paths differ from the patch paths")
            return
        for path in patch_paths(text):
            if path == ".puppeteerrc.cjs" or path.endswith("/.puppeteerrc.cjs"):
                self.fail("TR5 G1 patch stages the trial-only puppeteer config")
                return

    def test_gate_entries_valid(self) -> None:
        """Each G1 gate ran under heavy-run at p2 and holds its labels."""
        record = _load_fixes(self)
        policy = record.get("load_policy")
        if (
            not isinstance(policy, dict)
            or policy.get("max_load1") != TR5_MAX_LOAD1
            or policy.get("wait_cap_s") != TR5_LOAD_WAIT_CAP_S
        ):
            self.fail("TR5 fixes.json load_policy differs from the PM ceiling and cap")
            return
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR5 fixes.json holds no gates")
            return
        assert isinstance(gates, list)
        intervals: list[tuple[int, int]] = []
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR5 gate entry is not a mapping")
                return
            for key in ("id", "heavy", "log", "start_epoch", "exit", "elapsed_s"):
                if key not in gate:
                    self.fail(f"TR5 gate misses key: {key}")
                    return
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail("TR5 gate names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is missing: {log_rel}")
                return
            if gate.get("heavy"):
                command = gate.get("heavy_command", "")
                if "HEAVY_PRIORITY=p2" not in str(command):
                    self.fail(f"TR5 gate {gate.get('id')} names no p2 priority")
                    return
                if "HEAVY_MIN_AVAIL_MB=1500" not in str(command):
                    self.fail(f"TR5 gate {gate.get('id')} names no memory floor")
                    return
                if not re.search(r"^HEAVY_RUN_ACTIVE=1\s*$", log_text, re.M):
                    self.fail(f"TR5 gate {gate.get('id')} log misses the heavy-run mark")
                    return
                if not re.search(r"^HEAVY_PRIORITY=p2\s*$", log_text, re.M):
                    self.fail(f"TR5 gate {gate.get('id')} log misses the p2 mark")
                    return
            if gate.get("exit") != 0:
                self.fail(f"TR5 gate {gate.get('id')} exit is not 0")
                return
            elapsed = gate.get("elapsed_s")
            if (
                not isinstance(elapsed, (int, float))
                or isinstance(elapsed, bool)
                or not 0 <= elapsed < 1800
            ):
                self.fail(f"TR5 gate {gate.get('id')} elapsed time is outside the cap")
                return
            start = gate.get("start_epoch")
            if not isinstance(start, int):
                self.fail(f"TR5 gate {gate.get('id')} start_epoch is not an integer")
                return
            end = start + int(elapsed)
            for other_start, other_end in intervals:
                if start < other_end and other_start < end:
                    self.fail(f"TR5 gate {gate.get('id')} overlaps another gate interval")
                    return
            intervals.append((start, end))
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G1":
                continue
            for side in ("rerun_b", "rerun_a"):
                rerun = entry.get(side)
                if not isinstance(rerun, dict):
                    continue
                load1 = rerun.get("load1_start")
                if (
                    isinstance(load1, (int, float))
                    and not isinstance(load1, bool)
                    and load1 > TR5_MAX_LOAD1
                    and rerun.get("noisy") is not True
                ):
                    self.fail(f"TR5 G1 rerun for {entry.get('workspace')} hides a noisy row")
                    return

    def test_no_deploy_or_push_in_logs(self) -> None:
        """No G1 gate log holds a deploy or push command."""
        record = _load_fixes(self)
        gates = _as_list(self, record.get("gates"), "fixes.json gates")
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR5 gate entry is not a mapping")
                return
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail("TR5 gate names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is unreadable: {log_rel}")
                return
            if DEPLOY_PATTERN.search(log_text):
                self.fail(f"TR5 gate {gate.get('id')} log holds a deploy or push line")
                return

    def test_install_command_form(self) -> None:
        """A TR5 log with pnpm install uses the trial repair form only."""
        record = _load_fixes(self)
        gates = _as_list(self, record.get("gates"), "fixes.json gates")
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR5 gate entry is not a mapping")
                return
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail("TR5 gate names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is unreadable: {log_rel}")
                return
            gate_id = str(gate.get("id", "?"))
            for line in log_text.splitlines():
                if "pnpm install" not in line:
                    continue
                if gate_id.startswith("TR5-G1-B") or gate_id.startswith(
                    "TR5-G1-A"
                ) or gate_id.startswith("TR5-G1-T"):
                    self.fail(f"TR5 fix gate {gate_id} runs an install")
                    return
                for token in TR5_INSTALL_FORM_TOKENS:
                    if token not in line:
                        self.fail(f"TR5 log {gate_id} install line misses the trial form")
                        return

    def test_green_commits_after_tr5_base(self) -> None:
        """Green commits on TR5 evidence paths descend from P3_TR5_BASE."""
        tr5_base = _tr5_base_sha(self)
        commits = os.environ.get("P3_GREEN_COMMITS", "").split()
        if not commits:
            self.fail("P3_GREEN_COMMITS is unset or empty")
            return
        for sha in commits:
            code, out = _run_git(["show", "--name-only", "--format=", sha])
            if code != 0:
                self.fail(f"TR5 Green commit does not resolve: {sha}")
                return
            touched = [
                line
                for line in out.splitlines()
                if line.startswith("evidence/phase3/trial/fixes.json")
                or line.startswith("evidence/phase3/trial/patches/")
                or line.startswith("evidence/phase3/trial/regressions-after.json")
                or line.startswith("evidence/phase3/pm-decisions/")
            ]
            for path in touched:
                code, _ = _run_git(["merge-base", "--is-ancestor", tr5_base, sha])
                if code != 0:
                    self.fail(f"TR5 Green commit {sha} predates P3_TR5_BASE")
                    return

    def test_types_entries_are_evidenced(self) -> None:
        """Each added types entry cites a B log line in its bucket."""
        record = _load_fixes(self)
        base_sha = _trial_base_from_typecheck(self)
        text = _read_text(TRACK_DIR / PATCH_G1_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G1_REL} is missing or empty")
            return
        assert text is not None
        try:
            patched = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G1 patch does not apply to the base: {exc}")
            return
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G1":
                continue
            workspace = str(entry.get("workspace", "?"))
            log_rel = entry.get("evidence_log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G1 entry for {workspace} names no evidence log")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 G1 evidence log for {workspace} is missing")
                return
            root_cause = entry.get("root_cause")
            if not isinstance(root_cause, str) or not root_cause.strip():
                self.fail(f"TR5 G1 entry for {workspace} holds no root cause line")
                return
            code_match = re.search(r"TS\d+", root_cause)
            if code_match is None:
                self.fail(f"TR5 G1 root cause for {workspace} names no diagnostic code")
                return
            if root_cause not in log_text:
                self.fail(f"TR5 G1 root cause for {workspace} is not in the cited log")
                return
            fix_paths = entry.get("fix_paths")
            if not isinstance(fix_paths, list) or not fix_paths:
                self.fail(f"TR5 G1 entry for {workspace} holds no fix paths")
                return
            added: set[str] = set()
            for path in fix_paths:
                if path not in patched:
                    self.fail(f"TR5 G1 fix path {path} is not in the patch")
                    return
                before_text, after_text = patched[str(path)]
                before_types = json.loads(before_text).get("compilerOptions", {}).get("types", [])
                after_types = json.loads(after_text).get("compilerOptions", {}).get("types", [])
                if not isinstance(after_types, list) or not after_types:
                    self.fail(f"TR5 G1 tsconfig {path} adds no types list")
                    return
                for item in after_types:
                    if item not in TR5_NODE_TYPES_ENTRIES:
                        self.fail(f"TR5 G1 tsconfig {path} adds an unevidenced entry: {item!r}")
                        return
                added.update(t for t in after_types if t not in before_types)
            if not added:
                self.fail(f"TR5 G1 entry for {workspace} adds no new types entry")
                return
            for item in added:
                want = "node" if item == "node" else "vitest-globals"
                cited: tuple[str, str] | None = None
                cause_line = re.search(r"error (TS\d+):\s*(.*)$", root_cause)
                if cause_line is not None:
                    cited = (cause_line.group(1), cause_line.group(2))
                if cited is None or diag_bucket(cited[0], cited[1]) != want:
                    hits = [
                        (code, message)
                        for _, _, code, message in _bucket_b_log_lines(log_text)
                        if code == code_match.group(0)
                        and diag_bucket(code, message) == want
                    ]
                    if not hits:
                        self.fail(
                            f"TR5 G1 entry {item!r} for {workspace} has no {want} line in its log"
                        )
                        return

    def test_residual_buckets_clean(self) -> None:
        """After-fix logs hold no node lines in any G1 workspace."""
        record = _load_fixes(self)
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G1":
                continue
            workspace = str(entry.get("workspace", "?"))
            rerun = entry.get("rerun_b")
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G1 entry for {workspace} holds no rerun_b row")
                return
            found = True
            log_rel = rerun.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G1 rerun log for {workspace} is missing")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 G1 rerun log for {workspace} is missing")
                return
            for _, _, code, message in _bucket_b_log_lines(log_text):
                if diag_bucket(code, message) in ("node", "vitest-globals"):
                    self.fail(f"TR5 G1 rerun for {workspace} keeps a {code} line")
                    return
        if not found:
            self.fail("TR5 fixes.json holds no G1 entry with a rerun row")

    def test_second_segment_ran(self) -> None:
        """The codecamp rerun ran both tsc segments of its check script."""
        record = _load_fixes(self)
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        match = [
            e
            for e in entries
            if isinstance(e, dict)
            and e.get("group") == "G1"
            and e.get("workspace") == "packages/codecamp-knowledge"
        ]
        if len(match) != 1:
            self.fail("TR5 fixes.json holds no single G1 codecamp entry")
            return
        rerun = match[0].get("rerun_b")
        if not isinstance(rerun, dict):
            self.fail("TR5 G1 codecamp entry holds no rerun_b row")
            return
        segments = rerun.get("segments")
        if not isinstance(segments, list) or len(segments) != 2:
            self.fail("TR5 G1 codecamp rerun holds no two segment results")
            return
        for segment in segments:
            if not isinstance(segment, dict) or not isinstance(
                segment.get("exit_status"), int
            ):
                self.fail("TR5 G1 codecamp segment holds no exit status")
                return
        log_rel = rerun.get("log")
        if not isinstance(log_rel, str) or not log_rel:
            self.fail("TR5 G1 codecamp rerun log is missing")
            return
        log_text = _read_text(REPO_ROOT / log_rel)
        if log_text is None:
            self.fail("TR5 G1 codecamp rerun log is missing")
            return
        if len(re.findall(r"^SEGMENT=", log_text, re.M)) < 2:
            self.fail("TR5 G1 codecamp log holds no two SEGMENT= lines")
            return
        if len(re.findall(r"^SEG_EXIT=", log_text, re.M)) < 2:
            self.fail("TR5 G1 codecamp log holds no two SEG_EXIT= lines")
            return

    def test_undeclared_types_flagged(self) -> None:
        """Workspaces without @types/node carry a Phase 5 follow-up."""
        base_sha = _trial_base_from_typecheck(self)
        workspaces = _g1_row_workspaces(self)
        missing: list[str] = []
        for workspace in workspaces:
            code, out = _run_git(["show", f"{base_sha}:{workspace}/package.json"])
            if code != 0:
                self.fail(f"TR5 manifest for {workspace} misses the base")
                return
            try:
                manifest = json.loads(out)
            except json.JSONDecodeError:
                self.fail(f"TR5 manifest for {workspace} does not parse")
                return
            declared = manifest.get("dependencies", {})
            declared.update(manifest.get("devDependencies", {}))
            if "@types/node" not in declared:
                missing.append(workspace)
        if not missing:
            self.fail("TR5 recompute names no G1 workspace without @types/node")
            return
        record = _load_fixes(self)
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        by_workspace = {
            str(e.get("workspace")): e
            for e in entries
            if isinstance(e, dict) and e.get("group") == "G1"
        }
        for workspace in missing:
            entry = by_workspace.get(workspace)
            if not isinstance(entry, dict):
                self.fail(f"TR5 G1 entry for {workspace} is missing")
                return
            follow_up = entry.get("follow_up")
            if not isinstance(follow_up, str) or not follow_up.strip():
                self.fail(f"TR5 G1 entry for {workspace} holds no follow-up text")
                return
        text = _read_text(TRACK_DIR / PATCH_G1_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G1_REL} is missing or empty")
            return
        assert text is not None
        for path in patch_paths(text):
            if path.endswith("/package.json") or path in (
                "package.json",
                "pnpm-lock.yaml",
                "pnpm-workspace.yaml",
            ):
                self.fail(f"TR5 G1 patch edits a manifest or lockfile: {path}")
                return

    def test_dependents_same_workspace(self) -> None:
        """Each tsconfig that extends a patched file lives in its workspace."""
        base_sha = _trial_base_from_typecheck(self)
        code, out = _run_git(
            ["grep", "-n", '"extends"', base_sha, "--", "*tsconfig*.json"]
        )
        if code not in (0, 1):
            self.fail("TR5 extends scan of the base tree failed")
            return
        extenders: dict[str, str] = {}
        for line in out.splitlines():
            parts = line.split(":", 3)
            if len(parts) != 4:
                continue
            _, path, _, body = parts
            target = re.search(r'"extends"\s*:\s*"([^"]+)"', body)
            if target is None:
                continue
            resolved = os.path.normpath(
                os.path.join(os.path.dirname(path), target.group(1))
            )
            if not resolved.endswith(".json"):
                resolved += ".json"
            extenders[path] = resolved
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G1"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G1 group")
            return
        patched = group[0].get("trial_commit_paths", [])
        if not isinstance(patched, list):
            self.fail("TR5 G1 trial_commit_paths is not a list")
            return
        for path, resolved in extenders.items():
            if resolved in patched and os.path.dirname(path) != os.path.dirname(resolved):
                self.fail(f"TR5 tsconfig {path} extends across workspaces into {resolved}")
                return


class P3TrialFixG2Tests(unittest.TestCase):
    """TR5 round R4: remove `baseUrl` and keep `paths` for the G2 rows."""

    GROUP = G2_GROUP_ID
    CAUSE = G2_CAUSE_CLASS

    def test_entry_per_regression(self) -> None:
        """Each G2 row has a fixed or decided entry; none stays open."""
        workspaces = _g2_row_workspaces(self)
        if len(workspaces) != G2_GROUP_ROWS:
            self.fail(
                f"TR5 G2 GROUP_ROWS={len(workspaces)} differs from the recount "
                f"{G2_GROUP_ROWS}"
            )
            return
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G2"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G2 group")
            return
        if group[0].get("cause_class") != G2_CAUSE_CLASS:
            self.fail("TR5 G2 group names another cause class")
            return
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        mine = [
            e
            for e in entries
            if isinstance(e, dict) and e.get("group") == "G2"
        ]
        for workspace in workspaces:
            match = [e for e in mine if e.get("workspace") == workspace]
            if len(match) != 1:
                self.fail(f"TR5 G2 entry for {workspace} is missing or doubled")
                return
            if match[0].get("status") not in TR5_FIX_STATUSES:
                self.fail(f"TR5 G2 entry for {workspace} is still open")
                return
        for entry in mine:
            if entry.get("status") == "open":
                self.fail(f"TR5 G2 entry for {entry.get('workspace')} is open")
                return

    def test_patch_applies_to_base(self) -> None:
        """The G2 patch is non-empty and applies to the trial base."""
        base_sha = _trial_base_from_typecheck(self)
        text = _read_text(TRACK_DIR / PATCH_G2_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G2_REL} is missing or empty")
            return
        assert text is not None
        try:
            result = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G2 patch does not apply to the base: {exc}")
            return
        if not result:
            self.fail("TR5 G2 patch result is empty")
            return
        record = _load_fixes(self)
        gates = _as_list(self, record.get("gates"), "fixes.json gates")
        gate = [g for g in gates if isinstance(g, dict) and g.get("id") == "TR5-G2-patch"]
        if len(gate) != 1 or gate[0].get("exit") != 0:
            self.fail("TR5 gates hold no passing TR5-G2-patch entry")
            return
        log_text = _read_text(REPO_ROOT / str(gate[0].get("log")))
        if log_text is None:
            self.fail("TR5 TR5-G2-patch log is missing")
            return
        if _labeled_line_value(log_text, "PATCH_APPLIES=") != "1":
            self.fail("TR5 TR5-G2-patch log misses PATCH_APPLIES=1")

    def test_fix_scope(self) -> None:
        """Every G2 patch path is a group tsconfig and no denied path."""
        expected = _g2_expected_fix_paths(self)
        text = _read_text(TRACK_DIR / PATCH_G2_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G2_REL} is missing or empty")
            return
        assert text is not None
        paths = patch_paths(text)
        if not paths:
            self.fail("TR5 G2 patch holds no diff path")
            return
        denied = re.compile(
            r"(^|/)(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.puppeteerrc\.cjs)$"
            r"|test-fixtures/architecture-enforcement/"
            r"|measure/tracks/.*/fixtures/"
            r"|apps/[^/]+/app/"
            r"|(^|/)proxy\.ts$"
            r"|packages/api/"
        )
        for path in paths:
            if path not in expected:
                self.fail(f"TR5 G2 patch path {path} is outside the group fix paths")
                return
            if denied.search(path):
                self.fail(f"TR5 G2 patch path {path} is a denied path")
                return

    def test_semantic_scope(self) -> None:
        """Each patched tsconfig changes only baseUrl, paths, or types."""
        base_sha = _trial_base_from_typecheck(self)
        text = _read_text(TRACK_DIR / PATCH_G2_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G2_REL} is missing or empty")
            return
        assert text is not None
        try:
            result = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G2 patch does not apply to the base: {exc}")
            return
        for path, (before_text, after_text) in result.items():
            if not path.endswith(".json"):
                self.fail(f"TR5 G2 patch path {path} is not a tsconfig file")
                return
            try:
                before = json.loads(before_text)
                after = json.loads(after_text)
            except json.JSONDecodeError as exc:
                self.fail(f"TR5 G2 tsconfig {path} does not parse: {exc}")
                return
            violations = config_scope_violations(before, after, "G2")
            if violations:
                self.fail(f"TR5 G2 tsconfig {path} changes out of scope: {violations[0]}")
                return

    def test_no_escapes(self) -> None:
        """The G2 patch adds no type-safety escape."""
        text = _read_text(TRACK_DIR / PATCH_G2_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G2_REL} is missing or empty")
            return
        assert text is not None
        hits = escape_added(text)
        if hits:
            self.fail(f"TR5 G2 patch adds an escape: {hits[0].strip()}")
            return
        base_sha = _trial_base_from_typecheck(self)
        try:
            result = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G2 patch does not apply to the base: {exc}")
            return
        for path, (before_text, after_text) in result.items():
            violations = config_scope_violations(
                json.loads(before_text), json.loads(after_text), "G2"
            )
            if violations:
                self.fail(f"TR5 G2 tsconfig {path} changes out of scope: {violations[0]}")
                return

    def test_rerun_on_patched_tree(self) -> None:
        """Each rerun log shows the group trial commit on TypeScript 7.0.2."""
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G2"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G2 group")
            return
        trial_commit = group[0].get("trial_commit")
        epoch = group[0].get("trial_commit_epoch")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G2 group names no trial commit")
            return
        if not isinstance(epoch, int):
            self.fail("TR5 G2 group trial_commit_epoch is not an integer")
            return
        gates = _as_list(self, record.get("gates"), "fixes.json gates")
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G2":
                continue
            rerun = entry.get("rerun_b")
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G2 entry for {entry.get('workspace')} holds no rerun_b row")
                return
            log_rel = rerun.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G2 entry for {entry.get('workspace')} names no rerun log")
                return
            gate, log_text = _g1_read_gate_log(
                self, gates, log_rel, f"G2 {entry.get('workspace')}"
            )
            found = True
            if _labeled_line_value(log_text, "TRIAL_HEAD=") != trial_commit:
                self.fail(f"TR5 G2 rerun for {entry.get('workspace')} ran before the group commit")
                return
            if _labeled_line_value(log_text, "TSC_VERSION=") != "Version 7.0.2":
                self.fail(f"TR5 G2 rerun for {entry.get('workspace')} names no 7.0.2 label")
                return
            start = gate.get("start_epoch")
            if not isinstance(start, int) or start < epoch:
                self.fail(f"TR5 G2 rerun for {entry.get('workspace')} predates the group commit")
                return
        if not found:
            self.fail("TR5 fixes.json holds no G2 entry with a rerun row")

    def test_fix_results_recomputed(self) -> None:
        """Each rerun row matches its log and classifies clean."""
        record = _load_fixes(self)
        typecheck = _load_typecheck_record(self, TYPECHECK_EVIDENCE_REL)
        controls = {
            str(row.get("workspace")): row
            for row in typecheck.get("control_rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        trials = {
            str(row.get("workspace")): row
            for row in typecheck.get("rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G2":
                continue
            workspace = str(entry.get("workspace", "?"))
            rerun = entry.get("rerun_b")
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G2 entry for {workspace} holds no rerun_b row")
                return
            found = True
            log_rel = rerun.get("log")
            time_rel = rerun.get("time_file")
            if not isinstance(log_rel, str) or not isinstance(time_rel, str):
                self.fail(f"TR5 G2 rerun for {workspace} names no log or time file")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            time_text = _read_text(REPO_ROOT / time_rel)
            if log_text is None or time_text is None:
                self.fail(f"TR5 G2 rerun files for {workspace} are missing")
                return
            try:
                timed = parse_time_v(time_text)
            except ValueError:
                self.fail(f"TR5 G2 time file for {workspace} misses a labeled line")
                return
            if rerun.get("peak_rss_kib") != timed["peak_rss_kib"]:
                self.fail(f"TR5 G2 rerun for {workspace} peak RSS differs from the time file")
                return
            if rerun.get("elapsed_ms") != timed["elapsed_ms"]:
                self.fail(f"TR5 G2 rerun for {workspace} wall time differs from the time file")
                return
            exit_label = _labeled_line_value(log_text, "SCRIPT_EXIT=")
            if exit_label is None:
                exit_label = _labeled_line_value(log_text, "WS_EXIT=")
            if exit_label is None or int(exit_label) != rerun.get("exit_status"):
                self.fail(f"TR5 G2 rerun for {workspace} exit differs from its log")
                return
            late = _as_list(self, record.get("late_regressions", []), "late_regressions")
            late_mine = _g2_late_triples(self, entry, late)
            messages = _g2_message_map(log_text)
            triples = [list(t) for t in {tuple(t) for t in parse_diagnostics(log_text)}]
            if sorted(map(tuple, triples)) != sorted(
                map(tuple, rerun.get("diagnostics", []))
            ):
                self.fail(f"TR5 G2 rerun for {workspace} diagnostics differ from its log")
                return
            if rerun.get("diagnostic_count") != len(triples):
                self.fail(f"TR5 G2 rerun for {workspace} count differs from the recount")
                return
            triples_set = {tuple(t) for t in triples}
            if late_mine:
                if triples_set != late_mine:
                    self.fail(
                        f"TR5 G2 rerun for {workspace} triples differ "
                        "from the late_regressions set"
                    )
                    return
                for triple in triples_set:
                    if not _g2_entry_late_ok(
                        self, entry, triple, messages.get(triple, ""), late
                    ):
                        return
                name, _ = classify("types", controls.get(workspace), rerun)
                if name == "regression":
                    residual = entry.get("residual", [])
                    if not isinstance(residual, list):
                        self.fail(f"TR5 G2 entry for {workspace} residual is not a list")
                        return
                    before_set = {tuple(t) for t in trials.get(workspace, {}).get("diagnostics", [])}
                    for triple in residual:
                        if tuple(triple) not in before_set:
                            self.fail(f"TR5 G2 residual for {workspace} adds a new triple")
                            return
                elif name not in ("unchanged-pass", "pre-existing", "improved"):
                    self.fail(f"TR5 G2 rerun for {workspace} still classifies as {name}")
                    return
            else:
                if triples:
                    self.fail(f"TR5 G2 rerun for {workspace} keeps diagnostic lines")
                    return
                name, _ = classify("types", controls.get(workspace), rerun)
                if name not in ("unchanged-pass", "pre-existing", "improved"):
                    self.fail(f"TR5 G2 rerun for {workspace} still classifies as {name}")
                    return
                before_set = {tuple(t) for t in trials.get(workspace, {}).get("diagnostics", [])}
                residual = entry.get("residual", [])
                if not isinstance(residual, list):
                    self.fail(f"TR5 G2 entry for {workspace} residual is not a list")
                    return
                for triple in residual:
                    if tuple(triple) not in before_set:
                        self.fail(f"TR5 G2 residual for {workspace} adds a new triple")
                        return
            segments = rerun.get("segments", [])
            if segments:
                if not isinstance(segments, list):
                    self.fail(f"TR5 G2 rerun for {workspace} segments is not a list")
                    return
                seg_exits = [
                    int(m.group(1))
                    for m in re.finditer(r"^SEG_EXIT=(\d+)\s*$", log_text, re.M)
                ]
                want = [s.get("exit_status") for s in segments]
                if seg_exits != want:
                    self.fail(f"TR5 G2 rerun for {workspace} SEG_EXIT= lines differ")
                    return
                if late_mine:
                    seg_diag = [s.get("diagnostic_count", 0) for s in segments]
                    if [d for d in seg_diag if d]:
                        if len(seg_diag) < 2 or seg_diag[0] != 0:
                            self.fail(
                                f"TR5 G2 rerun for {workspace} late diagnostics "
                                "are not confined to the unmasked segment"
                            )
                            return
                elif any(not isinstance(s, dict) or s.get("exit_status") != 0 for s in segments):
                    self.fail(f"TR5 G2 rerun for {workspace} holds a failing segment")
                    return
        if not found:
            self.fail("TR5 fixes.json holds no G2 entry with a rerun row")

    def test_rerun_logs_content_recomputed(self) -> None:
        """Each rerun log is measured, late triples excepted by record."""
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G2"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G2 group")
            return
        trial_commit = group[0].get("trial_commit")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G2 group names no trial commit")
            return
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        late = _as_list(self, record.get("late_regressions", []), "late_regressions")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G2":
                continue
            workspace = str(entry.get("workspace", "?"))
            found = True
            pairs = [("rerun_b", "7.0.2")]
            if entry.get("dual_green") is True:
                pairs.append(("rerun_a", "5.9.3"))
            for side, compiler in pairs:
                rerun = entry.get(side)
                if not isinstance(rerun, dict):
                    self.fail(f"TR5 G2 entry for {workspace} holds no {side} row")
                    return
                log_rel = rerun.get("log")
                if not isinstance(log_rel, str) or not log_rel:
                    self.fail(f"TR5 G2 entry for {workspace} names no {side} log")
                    return
                log_text = _read_text(REPO_ROOT / log_rel)
                if log_text is None:
                    self.fail(f"TR5 G2 {side} log for {workspace} is missing")
                    return
                problems = check_rerun_log_content(
                    log_text, rerun, trial_commit, compiler
                )
                if side == "rerun_a":
                    proof = _g2_compiler_proof(log_text)
                    if proof != G2_PROOF_VERSION_593:
                        self.fail(
                            f"TR5 G2 {side} log for {workspace} holds no 5.9.3 "
                            "compiler-proof line (TS_MODULE=<path> VERSION=5.9.3)"
                        )
                        return
                    if not _g2_control_config_ok(log_text):
                        self.fail(
                            f"TR5 G2 {side} log for {workspace} holds no "
                            "committed-config line (CONTROL_CONFIG=committed)"
                        )
                        return
                late_mine = _g2_late_triples(self, entry, late)
                if problems and late_mine and side == "rerun_b":
                    problems = _g2_rerun_problems_recomputed(
                        rerun,
                        log_text,
                        [s.get("exit_status", 0) for s in rerun.get("segments", [])]
                        or None,
                        [i for i in late if isinstance(i, dict) and i.get("workspace") == workspace and i.get("group") == "G2"],
                        entry,
                    )
                    for triple in {tuple(t) for t in rerun.get("diagnostics", [])}:
                        message = _g2_message_map(log_text).get(triple, "")
                        if not _g2_entry_late_ok(self, entry, triple, message, late):
                            return
                if problems:
                    self.fail(f"TR5 G2 {side} log for {workspace}: {problems[0]}")
                    return
        if not found:
            self.fail("TR5 fixes.json holds no G2 entry with a rerun row")

    def test_dual_green_recorded(self) -> None:
        """Each dual-green claim cites a clean 5.9.3 row per `&&` segment."""
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G2"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G2 group")
            return
        trial_commit = group[0].get("trial_commit")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G2 group names no trial commit")
            return
        typecheck = _load_typecheck_record(self, TYPECHECK_EVIDENCE_REL)
        controls = {
            str(row.get("workspace")): row
            for row in typecheck.get("control_rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G2":
                continue
            workspace = str(entry.get("workspace", "?"))
            found = True
            dual = entry.get("dual_green")
            if dual is True:
                rerun_a = entry.get("rerun_a")
                if not isinstance(rerun_a, dict):
                    self.fail(f"TR5 G2 entry for {workspace} claims dual green with no A row")
                    return
                log_rel = rerun_a.get("log")
                if not isinstance(log_rel, str) or not log_rel:
                    self.fail(f"TR5 G2 entry for {workspace} names no A log")
                    return
                log_text = _read_text(REPO_ROOT / log_rel)
                if log_text is None:
                    self.fail(f"TR5 G2 A log for {workspace} is missing")
                    return
                proof = _g2_compiler_proof(log_text)
                if proof != G2_PROOF_VERSION_593:
                    self.fail(
                        f"TR5 G2 A log for {workspace} holds no 5.9.3 "
                        "compiler-proof line (TS_MODULE=<path> VERSION=5.9.3)"
                    )
                    return
                if not _g2_control_config_ok(log_text):
                    self.fail(
                        f"TR5 G2 A log for {workspace} holds no "
                        "committed-config line (CONTROL_CONFIG=committed)"
                    )
                    return
                problems = check_rerun_log_content(
                    log_text, rerun_a, trial_commit, "5.9.3"
                )
                if problems:
                    self.fail(f"TR5 G2 A log for {workspace}: {problems[0]}")
                    return
                name, _ = classify("types", controls.get(workspace), rerun_a)
                if name not in ("unchanged-pass", "pre-existing"):
                    self.fail(f"TR5 G2 A row for {workspace} classifies as {name}")
                    return
            elif dual is False or dual == "not-checked":
                reason = entry.get("dual_green_reason")
                if not isinstance(reason, str) or not reason.strip():
                    self.fail(f"TR5 G2 entry for {workspace} holds no dual-green reason")
                    return
            else:
                self.fail(f"TR5 G2 entry for {workspace} dual_green is not a known value")
                return
        if not found:
            self.fail("TR5 fixes.json holds no G2 entry to check dual green")

    def test_commit_hygiene(self) -> None:
        """The G2 trial commit uses the trial form and matches the patch."""
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G2"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G2 group")
            return
        text = _read_text(TRACK_DIR / PATCH_G2_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G2_REL} is missing or empty")
            return
        assert text is not None
        if G2_COMMIT_MARK not in text or G1_TRACK_MARK not in text:
            self.fail("TR5 G2 patch misses the trial commit subject line")
            return
        if sorted(group[0].get("trial_commit_paths", [])) != sorted(patch_paths(text)):
            self.fail("TR5 G2 trial_commit_paths differ from the patch paths")
            return
        for path in patch_paths(text):
            if path == ".puppeteerrc.cjs" or path.endswith("/.puppeteerrc.cjs"):
                self.fail("TR5 G2 patch stages the trial-only puppeteer config")
                return

    def test_gate_entries_valid(self) -> None:
        """Each G2 gate ran under heavy-run at p2 and holds its labels."""
        record = _load_fixes(self)
        policy = record.get("load_policy")
        if (
            not isinstance(policy, dict)
            or policy.get("max_load1") != TR5_MAX_LOAD1
            or policy.get("wait_cap_s") != TR5_LOAD_WAIT_CAP_S
        ):
            self.fail("TR5 fixes.json load_policy differs from the PM ceiling and cap")
            return
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        group = [g for g in groups if isinstance(g, dict) and g.get("id") == "G2"]
        if len(group) != 1:
            self.fail("TR5 fixes.json holds no single G2 group")
            return
        trial_commit = group[0].get("trial_commit")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G2 group names no trial commit")
            return
        gates = [
            g
            for g in _as_list(self, record.get("gates"), "fixes.json gates")
            if isinstance(g, dict) and str(g.get("id", "")).startswith("TR5-G2-")
        ]
        if not gates:
            self.fail("TR5 fixes.json holds no TR5-G2- gate entry")
            return
        intervals: list[tuple[int, int]] = []
        for gate in gates:
            assert isinstance(gate, dict)
            for key in ("id", "heavy", "log", "start_epoch", "exit", "elapsed_s"):
                if key not in gate:
                    self.fail(f"TR5 gate misses key: {key}")
                    return
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail("TR5 gate names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is missing: {log_rel}")
                return
            if gate.get("heavy"):
                command = gate.get("heavy_command", "")
                if "HEAVY_PRIORITY=p2" not in str(command):
                    self.fail(f"TR5 gate {gate.get('id')} names no p2 priority")
                    return
                if "HEAVY_MIN_AVAIL_MB=1500" not in str(command):
                    self.fail(f"TR5 gate {gate.get('id')} names no memory floor")
                    return
                if not re.search(r"^HEAVY_RUN_ACTIVE=1\s*$", log_text, re.M):
                    self.fail(f"TR5 gate {gate.get('id')} log misses the heavy-run mark")
                    return
                if not re.search(r"^HEAVY_PRIORITY=p2\s*$", log_text, re.M):
                    self.fail(f"TR5 gate {gate.get('id')} log misses the p2 mark")
                    return
            gate_id = str(gate.get("id", "?"))
            if gate_id in ("TR5-G2-patch", "TR5-G2-commit"):
                continue
            if gate_id.startswith("TR5-G2-pre-build-"):
                # Before-edit baselines run at the base commit by design;
                # they must not name the G2 trial commit.
                continue
            if gate_id.startswith(
                (
                    "TR5-G2-build-",
                    "TR5-G2-B-",
                    "TR5-G2-A-",
                    "TR5-G2-probe-",
                    "TR5-G2-T-",
                )
            ):
                if _labeled_line_value(log_text, "TRIAL_HEAD=") != trial_commit:
                    self.fail(f"TR5 gate {gate_id} log names no G2 trial commit")
                    return
                if _labeled_line_value(log_text, "DIRTY=") != "0":
                    self.fail(f"TR5 gate {gate_id} log misses DIRTY=0")
                    return
                if _labeled_line_value(log_text, "PROBE=") != "0":
                    self.fail(f"TR5 gate {gate_id} log misses PROBE=0")
                    return
            if gate.get("exit") != 0:
                self.fail(f"TR5 gate {gate.get('id')} exit is not 0")
                return
            elapsed = gate.get("elapsed_s")
            if (
                not isinstance(elapsed, (int, float))
                or isinstance(elapsed, bool)
                or not 0 <= elapsed < 1800
            ):
                self.fail(f"TR5 gate {gate.get('id')} elapsed time is outside the cap")
                return
            start = gate.get("start_epoch")
            if not isinstance(start, int):
                self.fail(f"TR5 gate {gate.get('id')} start_epoch is not an integer")
                return
            end = start + int(elapsed)
            for other_start, other_end in intervals:
                if start < other_end and other_start < end:
                    self.fail(f"TR5 gate {gate.get('id')} overlaps another gate interval")
                    return
            intervals.append((start, end))
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G2":
                continue
            for side in ("rerun_b", "rerun_a"):
                rerun = entry.get(side)
                if not isinstance(rerun, dict):
                    continue
                load1 = rerun.get("load1_start")
                if (
                    isinstance(load1, (int, float))
                    and not isinstance(load1, bool)
                    and load1 > TR5_MAX_LOAD1
                    and rerun.get("noisy") is not True
                ):
                    self.fail(f"TR5 G2 rerun for {entry.get('workspace')} hides a noisy row")
                    return

    def test_no_deploy_or_push_in_logs(self) -> None:
        """No G2 gate log holds a deploy or push command."""
        record = _load_fixes(self)
        gates = [
            g
            for g in _as_list(self, record.get("gates"), "fixes.json gates")
            if isinstance(g, dict) and str(g.get("id", "")).startswith("TR5-G2-")
        ]
        if not gates:
            self.fail("TR5 fixes.json holds no TR5-G2- gate entry")
            return
        for gate in gates:
            assert isinstance(gate, dict)
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail("TR5 gate names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is unreadable: {log_rel}")
                return
            if DEPLOY_PATTERN.search(log_text):
                self.fail(f"TR5 gate {gate.get('id')} log holds a deploy or push line")
                return

    def test_install_command_form(self) -> None:
        """A TR5 G2 fix gate runs no install; others use the trial form."""
        record = _load_fixes(self)
        gates = [
            g
            for g in _as_list(self, record.get("gates"), "fixes.json gates")
            if isinstance(g, dict) and str(g.get("id", "")).startswith("TR5-G2-")
        ]
        if not gates:
            self.fail("TR5 fixes.json holds no TR5-G2- gate entry")
            return
        for gate in gates:
            assert isinstance(gate, dict)
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail("TR5 gate names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is unreadable: {log_rel}")
                return
            gate_id = str(gate.get("id", "?"))
            for line in log_text.splitlines():
                if "pnpm install" not in line:
                    continue
                if gate_id.startswith("TR5-G2-B") or gate_id.startswith(
                    "TR5-G2-A"
                ) or gate_id.startswith("TR5-G2-T"):
                    self.fail(f"TR5 fix gate {gate_id} runs an install")
                    return
                for token in TR5_INSTALL_FORM_TOKENS:
                    if token not in line:
                        self.fail(f"TR5 log {gate_id} install line misses the trial form")
                        return

    def test_green_commits_after_tr5_base(self) -> None:
        """Green commits on TR5 evidence paths descend from P3_TR5_BASE."""
        tr5_base = _tr5_base_sha(self)
        commits = os.environ.get("P3_GREEN_COMMITS", "").split()
        if not commits:
            self.fail("P3_GREEN_COMMITS is unset or empty")
            return
        for sha in commits:
            code, out = _run_git(["show", "--name-only", "--format=", sha])
            if code != 0:
                self.fail(f"TR5 Green commit does not resolve: {sha}")
                return
            touched = [
                line
                for line in out.splitlines()
                if line.startswith("evidence/phase3/trial/fixes.json")
                or line.startswith("evidence/phase3/trial/patches/")
                or line.startswith("evidence/phase3/trial/regressions-after.json")
                or line.startswith("evidence/phase3/pm-decisions/")
            ]
            for path in touched:
                code, _ = _run_git(["merge-base", "--is-ancestor", tr5_base, sha])
                if code != 0:
                    self.fail(f"TR5 Green commit {sha} predates P3_TR5_BASE")
                    return

    def test_baseurl_gone_paths_relative(self) -> None:
        """Patched tsconfigs drop `baseUrl` and keep relative `paths`."""
        base_sha = _trial_base_from_typecheck(self)
        text = _read_text(TRACK_DIR / PATCH_G2_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G2_REL} is missing or empty")
            return
        assert text is not None
        try:
            result = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G2 patch does not apply to the base: {exc}")
            return
        if not result:
            self.fail("TR5 G2 patch result is empty")
            return
        for path, (before_text, after_text) in result.items():
            try:
                before = json.loads(before_text)
                after = json.loads(after_text)
            except json.JSONDecodeError as exc:
                self.fail(f"TR5 G2 tsconfig {path} does not parse: {exc}")
                return
            before_opts = before.get("compilerOptions", {})
            after_opts = after.get("compilerOptions", {})
            if "baseUrl" not in before_opts:
                self.fail(f"TR5 G2 tsconfig {path} has no baseUrl at base")
                return
            if "baseUrl" in after_opts:
                self.fail(f"TR5 G2 tsconfig {path} keeps baseUrl after the patch")
                return
            before_paths = before_opts.get("paths", {})
            after_paths = after_opts.get("paths", {})
            if set(before_paths) != set(after_paths):
                self.fail(f"TR5 G2 tsconfig {path} changes its paths key set")
                return
            for key, values in after_paths.items():
                if not isinstance(values, list) or not values:
                    self.fail(f"TR5 G2 tsconfig {path} paths entry {key} is empty")
                    return
                for value in values:
                    if not isinstance(value, str) or not value.startswith(
                        ("./", "../", "/")
                    ):
                        self.fail(
                            f"TR5 G2 tsconfig {path} paths entry {key} "
                            f"stays non-relative: {value!r}"
                        )
                        return

    def test_fixture_configs_untouched(self) -> None:
        """No patch path touches a fixture tsconfig that holds `baseUrl`."""
        fixtures = _g2_baseurl_fixture_paths(self)
        text = _read_text(TRACK_DIR / PATCH_G2_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G2_REL} is missing or empty")
            return
        assert text is not None
        paths = patch_paths(text)
        for path in paths:
            if "test-fixtures/" in path or "/fixtures/" in path:
                self.fail(f"TR5 G2 patch touches test-data config {path}")
                return
            if path in fixtures:
                self.fail(f"TR5 G2 patch touches fixture config {path}")
                return

    def test_unmasked_rows_classified(self) -> None:
        """New after-fix diagnostics are cross-group or late regressions."""
        record = _load_fixes(self)
        typecheck = _load_typecheck_record(self, TYPECHECK_EVIDENCE_REL)
        trials = {
            str(row.get("workspace")): row
            for row in typecheck.get("rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        late = _as_list(self, record.get("late_regressions", []), "late_regressions")
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G2":
                continue
            workspace = str(entry.get("workspace", "?"))
            found = True
            rerun = entry.get("rerun_b")
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G2 entry for {workspace} holds no rerun_b row")
                return
            log_rel = rerun.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G2 rerun log for {workspace} is missing")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 G2 rerun log for {workspace} is missing")
                return
            messages = {
                (path, line, code): message
                for path, line, code, message in _bucket_b_log_lines(log_text)
            }
            after_set = {tuple(t) for t in {tuple(t) for t in parse_diagnostics(log_text)}}
            before_set = {
                tuple(t) for t in trials.get(workspace, {}).get("diagnostics", [])
            }
            new_set = after_set - before_set
            unmasked = entry.get("unmasked", [])
            if not isinstance(unmasked, list):
                self.fail(f"TR5 G2 entry for {workspace} unmasked is not a list")
                return
            if sorted(map(tuple, unmasked)) != sorted(new_set):
                self.fail(
                    f"TR5 G2 unmasked list for {workspace} differs from "
                    "the after-minus-before recount"
                )
                return
            for triple in unmasked:
                key = tuple(triple)
                if key not in messages:
                    self.fail(f"TR5 G2 unmasked triple for {workspace} misses its log line")
                    return
                if not _g2_entry_late_ok(self, entry, key, messages[key], late):
                    return
        if not found:
            self.fail("TR5 fixes.json holds no G2 entry with an unmasked list")

    def test_second_segment_ran(self) -> None:
        """The accounts reruns ran both `tsc` segments on each compiler."""
        record = _load_fixes(self)
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        match = [
            e
            for e in entries
            if isinstance(e, dict)
            and e.get("group") == "G2"
            and e.get("workspace") == "apps/accounts"
        ]
        if len(match) != 1:
            self.fail("TR5 fixes.json holds no single G2 accounts entry")
            return
        for side in ("rerun_b", "rerun_a"):
            rerun = match[0].get(side)
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G2 accounts entry holds no {side} row")
                return
            segments = rerun.get("segments")
            if not isinstance(segments, list) or len(segments) != 2:
                self.fail(f"TR5 G2 accounts {side} holds no two segment results")
                return
            for segment in segments:
                if not isinstance(segment, dict) or not isinstance(
                    segment.get("exit_status"), int
                ):
                    self.fail(f"TR5 G2 accounts {side} holds a segment with no exit")
                    return
            log_rel = rerun.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G2 accounts {side} rerun log is missing")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 G2 accounts {side} rerun log is missing")
                return
            if len(re.findall(r"^SEGMENT=", log_text, re.M)) < 2:
                self.fail(f"TR5 G2 accounts {side} log holds no two SEGMENT= lines")
                return
            if len(re.findall(r"^SEG_EXIT=", log_text, re.M)) < 2:
                self.fail(f"TR5 G2 accounts {side} log holds no two SEG_EXIT= lines")
                return

    def test_vinext_builds_before_and_after(self) -> None:
        """Both vinext apps build before and after the edit with gates."""
        record = _load_fixes(self)
        gates = _as_list(self, record.get("gates"), "fixes.json gates")
        by_id = {
            str(g.get("id")): g
            for g in gates
            if isinstance(g, dict) and g.get("id")
        }
        pre = [g for gid, g in by_id.items() if gid.startswith("TR5-G2-pre-build-")]
        build = [g for gid, g in by_id.items() if gid.startswith("TR5-G2-build-")]
        if not pre or not build:
            self.fail("TR5 gates hold no G2 vinext before and after build entries")
            return
        seen: set[str] = set()
        for gate in pre + build:
            assert isinstance(gate, dict)
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 gate {gate.get('id')} names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is missing: {log_rel}")
                return
            workspace = _labeled_line_value(log_text, "WS=")
            if workspace not in G2_VINEXT_WORKSPACES:
                self.fail(
                    f"TR5 gate {gate.get('id')} log names no vinext workspace in WS="
                )
                return
            seen.add(f"{gate.get('id', '').split('-build-')[0]}:{workspace}")
            if str(gate.get("id", "")).startswith("TR5-G2-pre-build-"):
                if _labeled_line_value(log_text, "BUILD_BEFORE=") is None:
                    self.fail(f"TR5 gate {gate.get('id')} log misses BUILD_BEFORE=")
                    return
            else:
                if _labeled_line_value(log_text, "BUILD_AFTER=") != "0":
                    self.fail(f"TR5 gate {gate.get('id')} log misses BUILD_AFTER=0")
                    return
        for workspace in G2_VINEXT_WORKSPACES:
            if not any(entry.endswith(f":{workspace}") for entry in seen):
                self.fail(f"TR5 gates hold no G2 build pair for {workspace}")
                return
        marketing = [
            g
            for g in build
            if _labeled_line_value(_read_text(REPO_ROOT / str(g.get("log"))) or "", "WS=")
            == "apps/marketing"
        ]
        if not marketing:
            self.fail("TR5 gates hold no G2 after-build gate for apps/marketing")
            return
        assert isinstance(marketing[0], dict)
        marketing_log = _read_text(REPO_ROOT / str(marketing[0].get("log")))
        if marketing_log is None:
            self.fail("TR5 G2 marketing build log is missing")
            return
        if _labeled_line_value(marketing_log, "HTTP_ROOT=") != "200":
            self.fail("TR5 G2 marketing build log misses HTTP_ROOT=200")
            return
        if _labeled_line_value(marketing_log, "HTTP_CAMPAIGNS=") != "401":
            self.fail("TR5 G2 marketing build log misses HTTP_CAMPAIGNS=401")
            return
        probe = by_id.get("TR5-G2-probe-fixture")
        if not isinstance(probe, dict):
            self.fail("TR5 gates hold no TR5-G2-probe-fixture entry")
            return
        probe_log = _read_text(REPO_ROOT / str(probe.get("log")))
        if probe_log is None:
            self.fail("TR5 G2 fixture probe log is missing")
            return
        if _labeled_line_value(probe_log, "HTTP_STATUS=") != "200":
            self.fail("TR5 G2 fixture probe log misses HTTP_STATUS=200")

    def test_no_new_test_failures(self) -> None:
        """After-fix test failures are a subset of the TR3 failures."""
        record = _load_fixes(self)
        trial = _load_test_run_record(self)
        before_rows = {
            str(row.get("workspace")): row
            for row in trial.get("rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        workspaces = [
            workspace
            for workspace in _g2_row_workspaces(self)
            if workspace in before_rows
        ]
        if not workspaces:
            self.fail("TR5 G2 recount names no workspace with a TR3 test row")
            return
        gates = _as_list(self, record.get("gates"), "fixes.json gates")
        test_gates = [
            g
            for g in gates
            if isinstance(g, dict) and str(g.get("id", "")).startswith("TR5-G2-T-")
        ]
        if not test_gates:
            self.fail("TR5 fixes.json holds no TR5-G2-T- test gate")
            return
        covered: set[str] = set()
        for gate in test_gates:
            assert isinstance(gate, dict)
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 gate {gate.get('id')} names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is missing: {log_rel}")
                return
            workspace = _labeled_line_value(log_text, "WS=")
            if workspace not in before_rows:
                self.fail(f"TR5 gate {gate.get('id')} log names no TR3 workspace in WS=")
                return
            covered.add(str(workspace))
            runner = str(before_rows[workspace].get("runner", "vitest"))
            after_pairs = {tuple(p) for p in parse_test_failures(log_text, runner)}
            before_pairs = {
                tuple(p) for p in before_rows[workspace].get("failures", [])
            }
            new_pairs = after_pairs - before_pairs
            routed = _as_list(self, record.get("routed_to_g3", []), "routed_to_g3")
            for pair in sorted(new_pairs):
                if not _g2_routed_pair_ok(self, workspace, pair, routed):
                    self.fail(
                        f"TR5 G2 test rerun for {workspace} adds a new failing pair: "
                        f"{sorted(new_pairs)[0]}"
                    )
                    return
        for workspace in workspaces:
            if workspace not in covered:
                self.fail(f"TR5 gates hold no G2 test rerun for {workspace}")
                return

    def test_gate_driver_scripts_committed(self) -> None:
        """A committed trial driver claims the G2 gates and reads HEAD."""
        code, out = _run_git(
            [
                "ls-files",
                f"measure/archive/{TRACK_ID}/evidence/phase3/trial",
            ]
        )
        if code != 0:
            self.fail("TR5 driver scan of the committed trial folder failed")
            return
        names = [
            line.strip()
            for line in out.splitlines()
            if line.strip().endswith(".py")
        ]
        if not names:
            self.fail("TR5 evidence/phase3/trial/ holds no committed driver script")
            return
        claiming: list[str] = []
        for name in names:
            text = _read_text(REPO_ROOT / name)
            if text is None:
                self.fail(f"TR5 committed driver {name} is unreadable")
                return
            if "TR5-G2-" in text or "--group" in text:
                claiming.append(name)
                if not driver_prints_measured_head(text):
                    self.fail(
                        f"TR5 driver {name} prints TRIAL_HEAD without "
                        "reading git rev-parse HEAD"
                    )
                    return
        if not claiming:
            self.fail(
                "TR5 no committed driver under evidence/phase3/trial/ claims G2 "
                "gates (TR5-G2- or a --group flag); capture-tr5.py hard-codes "
                "TR5-G1- gate ids"
            )
            return

    def test_rerun_logs_name_committed_driver(self) -> None:
        """Each G2 rerun log names the committed driver that produced it."""
        record = _load_fixes(self)
        gates = [
            g
            for g in _as_list(self, record.get("gates"), "fixes.json gates")
            if isinstance(g, dict)
            and (
                str(g.get("id", "")).startswith("TR5-G2-B-")
                or str(g.get("id", "")).startswith("TR5-G2-A-")
            )
        ]
        if not gates:
            self.fail("TR5 fixes.json holds no TR5-G2-B- or TR5-G2-A- gate")
            return
        code, out = _run_git(
            ["ls-files", f"measure/archive/{TRACK_ID}/evidence/phase3/trial"]
        )
        if code != 0:
            self.fail("TR5 driver scan of the committed trial folder failed")
            return
        tracked = {line.strip() for line in out.splitlines() if line.strip()}
        for gate in gates:
            assert isinstance(gate, dict)
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 gate {gate.get('id')} names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is missing: {log_rel}")
                return
            driver = _labeled_line_value(log_text, "DRIVER=")
            if driver is None or driver not in tracked:
                self.fail(
                    f"TR5 gate {gate.get('id')} log names no committed "
                    "trial driver in DRIVER="
                )
                return
            text = _read_text(REPO_ROOT / driver)
            if text is None or not driver_prints_measured_head(text):
                self.fail(
                    f"TR5 gate {gate.get('id')} driver {driver} is uncommitted "
                    "or prints a constant head"
                )
                return


class P3TrialFixG3Tests(unittest.TestCase):
    """TR5 round R7: `diagnostic-change` test rows and the routed boot pair."""

    GROUP = G3_GROUP_ID
    CAUSE = G3_CAUSE_CLASS

    def test_entry_per_regression(self) -> None:
        """Each G3 row has a fixed or decided entry; none stays open."""
        workspaces = _g3_row_workspaces(self)
        if len(workspaces) != G3_GROUP_ROWS:
            self.fail(
                f"TR5 G3 GROUP_ROWS={len(workspaces)} differs from the recount "
                f"{G3_GROUP_ROWS}"
            )
            return
        record = _load_fixes(self)
        _g3_group_record(self, record)
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        mine = [
            e
            for e in entries
            if isinstance(e, dict) and e.get("group") == "G3"
            and str(e.get("workspace", "")) in workspaces
        ]
        for workspace in workspaces:
            match = [e for e in mine if e.get("workspace") == workspace]
            if len(match) != 1:
                self.fail(f"TR5 G3 entry for {workspace} is missing or doubled")
                return
            if match[0].get("status") not in TR5_FIX_STATUSES:
                self.fail(f"TR5 G3 entry for {workspace} is still open")
                return
        ai = [e for e in mine if e.get("workspace") == G3_AI_WORKSPACE]
        if len(ai) != 1 or ai[0].get("status") != "pm-decision":
            self.fail("TR5 G3 ai entry is not a pm-decision row (decision Q7)")
            return
        for entry in mine:
            if entry.get("status") == "open":
                self.fail(f"TR5 G3 entry for {entry.get('workspace')} is open")
                return

    def test_patch_applies_to_base(self) -> None:
        """The G3 patch is non-empty and applies to the trial base."""
        base_sha = _trial_base_from_typecheck(self)
        text = _read_text(TRACK_DIR / PATCH_G3_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G3_REL} is missing or empty")
            return
        assert text is not None
        try:
            result = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G3 patch does not apply to the base: {exc}")
            return
        if not result:
            self.fail("TR5 G3 patch result is empty")
            return
        record = _load_fixes(self)
        gates = _as_list(self, record.get("gates"), "fixes.json gates")
        gate = [g for g in gates if isinstance(g, dict) and g.get("id") == "TR5-G3-patch"]
        if len(gate) != 1 or gate[0].get("exit") != 0:
            self.fail("TR5 gates hold no passing TR5-G3-patch entry")
            return
        log_text = _read_text(REPO_ROOT / str(gate[0].get("log")))
        if log_text is None:
            self.fail("TR5 TR5-G3-patch log is missing")
            return
        if _labeled_line_value(log_text, "PATCH_APPLIES=") != "1":
            self.fail("TR5 TR5-G3-patch log misses PATCH_APPLIES=1")

    def test_fix_scope(self) -> None:
        """Every G3 patch path is an allowed fix path and no denied path."""
        expected = _g3_expected_fix_paths(self)
        text = _read_text(TRACK_DIR / PATCH_G3_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G3_REL} is missing or empty")
            return
        assert text is not None
        paths = patch_paths(text)
        if not paths:
            self.fail("TR5 G3 patch holds no diff path")
            return
        denied = G3_DENIED_PATH_RE
        for path in paths:
            if path not in expected:
                self.fail(f"TR5 G3 patch path {path} is outside the group fix paths")
                return
            if path != G3_BOOT_TEST and denied.search(path):
                self.fail(f"TR5 G3 patch path {path} is a denied path")
                return

    def test_semantic_scope(self) -> None:
        """Each patched tsconfig changes only baseUrl or paths (G3)."""
        base_sha = _trial_base_from_typecheck(self)
        text = _read_text(TRACK_DIR / PATCH_G3_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G3_REL} is missing or empty")
            return
        assert text is not None
        try:
            result = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G3 patch does not apply to the base: {exc}")
            return
        for path, (before_text, after_text) in result.items():
            if not path.endswith(".json"):
                continue
            try:
                before = json.loads(before_text)
                after = json.loads(after_text)
            except json.JSONDecodeError as exc:
                self.fail(f"TR5 G3 tsconfig {path} does not parse: {exc}")
                return
            violations = config_scope_violations(before, after, "G3")
            if violations:
                self.fail(
                    f"TR5 G3 tsconfig {path} changes outside the G3 scope: "
                    f"{violations[0]}"
                )
                return

    def test_no_escapes(self) -> None:
        """The G3 patch adds no escape and keeps the semantic scope."""
        text = _read_text(TRACK_DIR / PATCH_G3_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G3_REL} is missing or empty")
            return
        assert text is not None
        if escape_added(text):
            self.fail(f"TR5 G3 patch adds an escape: {escape_added(text)[0]}")
            return
        base_sha = _trial_base_from_typecheck(self)
        try:
            result = apply_patch_to_base(text, base_sha)
        except ValueError as exc:
            self.fail(f"TR5 G3 patch does not apply to the base: {exc}")
            return
        for path, (before_text, after_text) in result.items():
            if not path.endswith(".json"):
                continue
            before = json.loads(before_text)
            after = json.loads(after_text)
            violations = config_scope_violations(before, after, "G3")
            if violations:
                self.fail(f"TR5 G3 tsconfig {path} changes outside the G3 scope")
                return

    def test_rerun_on_patched_tree(self) -> None:
        """Each G3 rerun log shows the group trial commit at or after it."""
        record = _load_fixes(self)
        group = _g3_group_record(self, record)
        trial_commit = group.get("trial_commit")
        epoch = group.get("trial_commit_epoch")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G3 group names no trial commit")
            return
        if not isinstance(epoch, int):
            self.fail("TR5 G3 group trial_commit_epoch is not an integer")
            return
        gates = _as_list(self, record.get("gates"), "fixes.json gates")
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G3":
                continue
            workspace = str(entry.get("workspace", "?"))
            rerun = entry.get("rerun_b")
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G3 entry for {workspace} holds no rerun_b row")
                return
            log_rel = rerun.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G3 entry for {workspace} names no rerun log")
                return
            gate, log_text = _g1_read_gate_log(
                self, gates, log_rel, f"G3 {workspace}"
            )
            found = True
            if _labeled_line_value(log_text, "TRIAL_HEAD=") != trial_commit:
                self.fail(f"TR5 G3 rerun for {workspace} ran before the group commit")
                return
            seen = _labeled_line_value(log_text, "TSC_VERSION=")
            if seen is not None and seen != "Version 7.0.2":
                self.fail(f"TR5 G3 rerun for {workspace} names no 7.0.2 label")
                return
            start = gate.get("start_epoch")
            if not isinstance(start, int) or start < epoch:
                self.fail(f"TR5 G3 rerun for {workspace} predates the group commit")
                return
        if not found:
            self.fail("TR5 fixes.json holds no G3 entry with a rerun row")

    def test_fix_results_recomputed(self) -> None:
        """Each G3 rerun row matches its log and removes the regression pairs."""
        record = _load_fixes(self)
        trial = _load_test_run_record(self)
        before_rows = {
            str(row.get("workspace")): row
            for row in trial.get("rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        regressions = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        diff_map: dict[str, set[tuple[str, str]]] = {}
        for row in regressions.get("rows", []):
            if (
                isinstance(row, dict)
                and row.get("cause_class") == G3_CAUSE_CLASS
                and row.get("kind") == "tests"
            ):
                diff_map[str(row.get("workspace"))] = {
                    (str(p[0]), str(p[1])) for p in row.get("diff", [])
                }
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G3":
                continue
            workspace = str(entry.get("workspace", "?"))
            if workspace not in diff_map:
                continue
            rerun = entry.get("rerun_b")
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G3 entry for {workspace} holds no rerun_b row")
                return
            found = True
            log_rel = rerun.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G3 rerun for {workspace} names no log")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 G3 rerun log for {workspace} is missing")
                return
            runner = str(before_rows.get(workspace, {}).get("runner", "vitest"))
            after_pairs = {tuple(p) for p in parse_test_failures(log_text, runner)}
            if sorted(after_pairs) != sorted(
                {(str(p[0]), str(p[1])) for p in rerun.get("failures", [])}
            ):
                self.fail(f"TR5 G3 rerun for {workspace} failures differ from its log")
                return
            exit_label = _labeled_line_value(log_text, "SCRIPT_EXIT=")
            if exit_label is None:
                exit_label = _labeled_line_value(log_text, "WS_EXIT=")
            if exit_label is None or int(exit_label) != rerun.get("exit_status"):
                self.fail(f"TR5 G3 rerun for {workspace} exit differs from its log")
                return
            if entry.get("status") == "fixed":
                for pair in after_pairs:
                    if pair in diff_map[workspace]:
                        self.fail(
                            f"TR5 G3 rerun for {workspace} keeps a regression pair"
                        )
                        return
                for pair in after_pairs:
                    before_pairs = {
                        (str(p[0]), str(p[1]))
                        for p in before_rows.get(workspace, {}).get("failures", [])
                    }
                    if pair not in before_pairs:
                        self.fail(
                            f"TR5 G3 rerun for {workspace} adds a new failing pair"
                        )
                        return
            else:
                residual = {
                    (str(p[0]), str(p[1])) for p in entry.get("residual", [])
                }
                if residual != after_pairs:
                    self.fail(f"TR5 G3 residual for {workspace} differs from the rerun")
                    return
        if not found:
            self.fail("TR5 fixes.json holds no G3 entry with a rerun row")

    def test_dual_green_recorded(self) -> None:
        """Each G3 side-A claim cites a committed-config 5.9.3 log."""
        record = _load_fixes(self)
        group = _g3_group_record(self, record)
        trial_commit = group.get("trial_commit")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G3 group names no trial commit")
            return
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G3":
                continue
            workspace = str(entry.get("workspace", "?"))
            found = True
            dual = entry.get("dual_green")
            if dual is True:
                rerun_a = entry.get("rerun_a")
                if not isinstance(rerun_a, dict):
                    self.fail(f"TR5 G3 entry for {workspace} claims dual green with no A row")
                    return
                log_rel = rerun_a.get("log")
                if not isinstance(log_rel, str) or not log_rel:
                    self.fail(f"TR5 G3 entry for {workspace} names no A log")
                    return
                log_text = _read_text(REPO_ROOT / log_rel)
                if log_text is None:
                    self.fail(f"TR5 G3 A log for {workspace} is missing")
                    return
                if _g2_compiler_proof(log_text) != G2_PROOF_VERSION_593:
                    self.fail(
                        f"TR5 G3 A log for {workspace} holds no 5.9.3 "
                        "compiler-proof line (TS_MODULE=<path> VERSION=5.9.3)"
                    )
                    return
                if not _g2_control_config_ok(log_text):
                    self.fail(
                        f"TR5 G3 A log for {workspace} holds no "
                        "committed-config line (CONTROL_CONFIG=committed)"
                    )
                    return
                problems = check_rerun_log_content(
                    log_text, rerun_a, trial_commit, "5.9.3"
                )
                if problems:
                    self.fail(f"TR5 G3 A log for {workspace}: {problems[0]}")
                    return
            elif dual is False or dual == "not-checked":
                reason = entry.get("dual_green_reason")
                if not isinstance(reason, str) or not reason.strip():
                    self.fail(f"TR5 G3 entry for {workspace} holds no dual-green reason")
                    return
            else:
                self.fail(f"TR5 G3 entry for {workspace} dual_green is not a known value")
                return
        if not found:
            self.fail("TR5 fixes.json holds no G3 entry to check dual green")

    def test_pm_decision_complete(self) -> None:
        """The ai row is a Q7 decision that defers the source edit to Phase 5."""
        record = _load_fixes(self)
        _g3_group_record(self, record)
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        ai = [
            e
            for e in entries
            if isinstance(e, dict)
            and e.get("group") == "G3"
            and e.get("workspace") == G3_AI_WORKSPACE
        ]
        if len(ai) != 1:
            self.fail("TR5 fixes.json holds no single G3 ai entry")
            return
        assert isinstance(ai[0], dict)
        if ai[0].get("status") != "pm-decision":
            self.fail("TR5 G3 ai entry is not a pm-decision row (decision Q7)")
            return
        decision_rel = ai[0].get("decision_file")
        if not isinstance(decision_rel, str) or not decision_rel:
            self.fail("TR5 G3 ai entry names no decision file")
            return
        decision_text = _read_text(REPO_ROOT / decision_rel)
        if decision_text is None:
            self.fail(f"TR5 G3 decision file is missing: {decision_rel}")
            return
        problems = _g3_decision_problems(ai[0], decision_text)
        if problems:
            self.fail(f"TR5 G3 ai decision: {problems[0]}")
            return

    def test_commit_hygiene(self) -> None:
        """The G3 trial commit uses the trial form and matches the patch."""
        record = _load_fixes(self)
        group = _g3_group_record(self, record)
        text = _read_text(TRACK_DIR / PATCH_G3_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G3_REL} is missing or empty")
            return
        assert text is not None
        if G3_COMMIT_MARK not in text or G1_TRACK_MARK not in text:
            self.fail("TR5 G3 patch misses the trial commit subject line")
            return
        if sorted(group.get("trial_commit_paths", [])) != sorted(patch_paths(text)):
            self.fail("TR5 G3 trial_commit_paths differ from the patch paths")
            return
        for path in patch_paths(text):
            if path == ".puppeteerrc.cjs" or path.endswith("/.puppeteerrc.cjs"):
                self.fail("TR5 G3 patch stages the trial-only puppeteer config")
                return

    def test_gate_entries_valid(self) -> None:
        """Each G3 gate ran under heavy-run at p2 and holds its labels."""
        record = _load_fixes(self)
        policy = record.get("load_policy")
        if (
            not isinstance(policy, dict)
            or policy.get("max_load1") != TR5_MAX_LOAD1
            or policy.get("wait_cap_s") != TR5_LOAD_WAIT_CAP_S
        ):
            self.fail("TR5 fixes.json load_policy differs from the PM ceiling and cap")
            return
        group = _g3_group_record(self, record)
        trial_commit = group.get("trial_commit")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G3 group names no trial commit")
            return
        gates = [
            g
            for g in _as_list(self, record.get("gates"), "fixes.json gates")
            if isinstance(g, dict) and str(g.get("id", "")).startswith("TR5-G3-")
        ]
        if not gates:
            self.fail("TR5 fixes.json holds no TR5-G3- gate entry")
            return
        intervals: list[tuple[int, int]] = []
        for gate in gates:
            assert isinstance(gate, dict)
            for key in ("id", "heavy", "log", "start_epoch", "exit", "elapsed_s"):
                if key not in gate:
                    self.fail(f"TR5 gate misses key: {key}")
                    return
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail("TR5 gate names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is missing: {log_rel}")
                return
            if gate.get("heavy"):
                command = gate.get("heavy_command", "")
                if "HEAVY_PRIORITY=p2" not in str(command):
                    self.fail(f"TR5 gate {gate.get('id')} names no p2 priority")
                    return
                if "HEAVY_MIN_AVAIL_MB=1500" not in str(command):
                    self.fail(f"TR5 gate {gate.get('id')} names no memory floor")
                    return
                if not re.search(r"^HEAVY_RUN_ACTIVE=1\s*$", log_text, re.M):
                    self.fail(f"TR5 gate {gate.get('id')} log misses the heavy-run mark")
                    return
                if not re.search(r"^HEAVY_PRIORITY=p2\s*$", log_text, re.M):
                    self.fail(f"TR5 gate {gate.get('id')} log misses the p2 mark")
                    return
            gate_id = str(gate.get("id", "?"))
            if gate_id in ("TR5-G3-patch", "TR5-G3-commit"):
                continue
            if gate_id.startswith(
                (
                    "TR5-G3-B-",
                    "TR5-G3-A-",
                    "TR5-G3-T-",
                    "TR5-G3-ai-repro",
                    "TR5-G3-probe-",
                )
            ):
                if _labeled_line_value(log_text, "TRIAL_HEAD=") != trial_commit:
                    self.fail(f"TR5 gate {gate_id} log names no G3 trial commit")
                    return
                if _labeled_line_value(log_text, "DIRTY=") != "0":
                    self.fail(f"TR5 gate {gate_id} log misses DIRTY=0")
                    return
                if _labeled_line_value(log_text, "PROBE=") != "0":
                    self.fail(f"TR5 gate {gate_id} log misses PROBE=0")
                    return
            if gate.get("exit") != 0:
                self.fail(f"TR5 gate {gate.get('id')} exit is not 0")
                return
            elapsed = gate.get("elapsed_s")
            if (
                not isinstance(elapsed, (int, float))
                or isinstance(elapsed, bool)
                or not 0 <= elapsed < 1800
            ):
                self.fail(f"TR5 gate {gate.get('id')} elapsed time is outside the cap")
                return
            wall_total = gate.get("wall_total_s")
            if (
                not isinstance(wall_total, (int, float))
                or isinstance(wall_total, bool)
                or wall_total < elapsed
            ):
                self.fail(f"TR5 gate {gate.get('id')} wall_total_s is not the wrapper total")
                return
            retries = gate.get("retries")
            if not isinstance(retries, int) or isinstance(retries, bool) or retries < 0:
                self.fail(f"TR5 gate {gate.get('id')} retries is not a retry count")
                return
            start = gate.get("start_epoch")
            if not isinstance(start, int):
                self.fail(f"TR5 gate {gate.get('id')} start_epoch is not an integer")
                return
            end = start + int(elapsed)
            for other_start, other_end in intervals:
                if start < other_end and other_start < end:
                    self.fail(f"TR5 gate {gate.get('id')} overlaps another gate interval")
                    return
            intervals.append((start, end))
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G3":
                continue
            for side in ("rerun_b", "rerun_a"):
                rerun = entry.get(side)
                if not isinstance(rerun, dict):
                    continue
                load1 = rerun.get("load1_start")
                if (
                    isinstance(load1, (int, float))
                    and not isinstance(load1, bool)
                    and load1 > TR5_MAX_LOAD1
                    and rerun.get("noisy") is not True
                ):
                    self.fail(f"TR5 G3 rerun for {entry.get('workspace')} hides a noisy row")
                    return

    def test_no_deploy_or_push_in_logs(self) -> None:
        """No G3 gate log holds a deploy or push command."""
        record = _load_fixes(self)
        gates = [
            g
            for g in _as_list(self, record.get("gates"), "fixes.json gates")
            if isinstance(g, dict) and str(g.get("id", "")).startswith("TR5-G3-")
        ]
        if not gates:
            self.fail("TR5 fixes.json holds no TR5-G3- gate entry")
            return
        for gate in gates:
            assert isinstance(gate, dict)
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail("TR5 gate names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is unreadable: {log_rel}")
                return
            if DEPLOY_PATTERN.search(log_text):
                self.fail(f"TR5 gate {gate.get('id')} log holds a deploy or push line")
                return

    def test_install_command_form(self) -> None:
        """A TR5 G3 fix gate runs no install; others use the trial form."""
        record = _load_fixes(self)
        gates = [
            g
            for g in _as_list(self, record.get("gates"), "fixes.json gates")
            if isinstance(g, dict) and str(g.get("id", "")).startswith("TR5-G3-")
        ]
        if not gates:
            self.fail("TR5 fixes.json holds no TR5-G3- gate entry")
            return
        for gate in gates:
            assert isinstance(gate, dict)
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail("TR5 gate names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is unreadable: {log_rel}")
                return
            gate_id = str(gate.get("id", "?"))
            for line in log_text.splitlines():
                if "pnpm install" not in line:
                    continue
                if gate_id.startswith("TR5-G3-B") or gate_id.startswith(
                    "TR5-G3-A"
                ) or gate_id.startswith("TR5-G3-T"):
                    self.fail(f"TR5 fix gate {gate_id} runs an install")
                    return
                for token in TR5_INSTALL_FORM_TOKENS:
                    if token not in line:
                        self.fail(f"TR5 log {gate_id} install line misses the trial form")
                        return

    def test_green_commits_after_tr5_base(self) -> None:
        """Green commits on TR5 evidence paths descend from P3_TR5_BASE."""
        tr5_base = _tr5_base_sha(self)
        commits = os.environ.get("P3_GREEN_COMMITS", "").split()
        if not commits:
            self.fail("P3_GREEN_COMMITS is unset or empty")
            return
        for sha in commits:
            code, out = _run_git(["show", "--name-only", "--format=", sha])
            if code != 0:
                self.fail(f"TR5 Green commit does not resolve: {sha}")
                return
            touched = [
                line
                for line in out.splitlines()
                if line.startswith("evidence/phase3/trial/fixes.json")
                or line.startswith("evidence/phase3/trial/patches/")
                or line.startswith("evidence/phase3/trial/regressions-after.json")
                or line.startswith("evidence/phase3/pm-decisions/")
            ]
            for path in touched:
                code, _ = _run_git(["merge-base", "--is-ancestor", tr5_base, sha])
                if code != 0:
                    self.fail(f"TR5 Green commit {sha} predates P3_TR5_BASE")
                    return

    def test_root_cause_cited(self) -> None:
        """Each G3 entry cites a root-cause line that exists in its log."""
        record = _load_fixes(self)
        _g3_group_record(self, record)
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        mine = [
            e
            for e in entries
            if isinstance(e, dict) and e.get("group") == "G3"
        ]
        if not mine:
            self.fail("TR5 fixes.json holds no G3 entry")
            return
        for entry in mine:
            assert isinstance(entry, dict)
            workspace = str(entry.get("workspace", "?"))
            cause = entry.get("root_cause")
            if not isinstance(cause, str) or not cause.strip():
                self.fail(f"TR5 G3 entry for {workspace} names no root cause")
                return
            if not re.search(r"TS\d+|FAIL|Cannot find|error", cause):
                self.fail(f"TR5 G3 root cause for {workspace} names no diagnostic code")
                return
            log_rel = entry.get("evidence_log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G3 entry for {workspace} names no evidence log")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 G3 evidence log for {workspace} is missing")
                return
            if cause not in log_text:
                self.fail(f"TR5 G3 root cause for {workspace} is not in its log")
                return
            if workspace == G3_AI_WORKSPACE:
                if not log_rel.endswith("TR5-G3-ai-repro.log"):
                    self.fail("TR5 G3 ai entry cites no TR5-G3-ai-repro log")
                    return

    def test_knock_on_rerun_order(self) -> None:
        """G3 reruns start after the G1 and G2 trial commits."""
        record = _load_fixes(self)
        groups = _as_list(self, record.get("groups"), "fixes.json groups")
        epochs: dict[str, Any] = {}
        for gid in ("G1", "G2"):
            match = [g for g in groups if isinstance(g, dict) and g.get("id") == gid]
            if len(match) != 1:
                self.fail(f"TR5 fixes.json holds no single {gid} group")
                return
            epochs[gid] = match[0].get("trial_commit_epoch")
        gates = {str(g.get("id")): g for g in _as_list(self, record.get("gates"), "fixes.json gates") if isinstance(g, dict)}
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G3":
                continue
            workspace = str(entry.get("workspace", "?"))
            rerun = entry.get("rerun_b")
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G3 entry for {workspace} holds no rerun_b row")
                return
            found = True
            log_rel = rerun.get("log")
            gate = gates.get(next((gid for gid, g in gates.items() if isinstance(g, dict) and g.get("log") == log_rel), ""))
            start = gate.get("start_epoch") if isinstance(gate, dict) else None
            problems = _g3_order_problems(start, epochs["G1"], epochs["G2"], entry.get("depends_on"))
            if problems:
                self.fail(f"TR5 G3 rerun for {workspace}: {problems[0]}")
                return
        if not found:
            self.fail("TR5 fixes.json holds no G3 entry to check the order")

    def test_rerun_pairs_monotone(self) -> None:
        """G3 rerun failing pairs are a subset of the TR3 failing pairs."""
        record = _load_fixes(self)
        trial = _load_test_run_record(self)
        before_rows = {
            str(row.get("workspace")): row
            for row in trial.get("rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        found = False
        for entry in entries:
            if not isinstance(entry, dict) or entry.get("group") != "G3":
                continue
            workspace = str(entry.get("workspace", "?"))
            if entry.get("status") != "fixed":
                continue
            rerun = entry.get("rerun_b")
            if not isinstance(rerun, dict):
                self.fail(f"TR5 G3 entry for {workspace} holds no rerun_b row")
                return
            found = True
            log_rel = rerun.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G3 rerun for {workspace} names no log")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 G3 rerun log for {workspace} is missing")
                return
            runner = str(before_rows.get(workspace, {}).get("runner", "vitest"))
            after_pairs = {tuple(p) for p in parse_test_failures(log_text, runner)}
            before_pairs = {
                tuple(p) for p in before_rows.get(workspace, {}).get("failures", [])
            }
            for pair in sorted(after_pairs):
                if pair not in before_pairs:
                    self.fail(f"TR5 G3 rerun for {workspace} adds a new failing pair")
                    return
        if not found:
            self.fail("TR5 fixes.json holds no fixed G3 entry to check pairs")

    def test_test_file_edit_is_config_only(self) -> None:
        """Test-file hunks change config literals without weakening tests."""
        text = _read_text(TRACK_DIR / PATCH_G3_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G3_REL} is missing or empty")
            return
        assert text is not None
        record = _load_fixes(self)
        routed = _as_list(self, record.get("routed_to_g3", []), "routed_to_g3")
        boot_routed = any(
            isinstance(r, dict)
            and r.get("workspace") == G3_BOOT_WORKSPACE
            and r.get("file") == G3_BOOT_TEST
            for r in routed
        )
        allowed = (
            ((G3_BOOT_OLD_LITERAL, G3_BOOT_NEW_LITERAL),) if boot_routed else ()
        )
        hunks = _g3_patch_hunks(text)
        touched = [p for p in hunks if p.endswith(".test.ts") or p.endswith(".test.tsx")]
        if not touched:
            self.fail("TR5 G3 patch holds no test-file hunk")
            return
        for path in touched:
            added, removed = hunks[path]
            pairs = allowed if path == G3_BOOT_TEST else ()
            problems = _g3_test_hunk_problems(added, removed, pairs)
            if problems:
                self.fail(f"TR5 G3 test-file hunk for {path}: {problems[0]}")
                return

    def test_ai_edit_is_config_or_decision(self) -> None:
        """No G3 patch path edits `packages/ai/src/` source files."""
        text = _read_text(TRACK_DIR / PATCH_G3_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G3_REL} is missing or empty")
            return
        assert text is not None
        problems = _g3_ai_patch_problems(patch_paths(text))
        if problems:
            self.fail(problems[0])
            return

    def test_routed_boot_pair_closed(self) -> None:
        """The routed boot pair is closed by the relative-paths assertion."""
        record = _load_fixes(self)
        group = _g3_group_record(self, record)
        trial_commit = group.get("trial_commit")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G3 group names no trial commit")
            return
        routed = _as_list(self, record.get("routed_to_g3", []), "routed_to_g3")
        boot = [
            r
            for r in routed
            if isinstance(r, dict)
            and r.get("workspace") == G3_BOOT_WORKSPACE
            and r.get("file") == G3_BOOT_TEST
        ]
        if not boot:
            self.fail("TR5 fixes.json routed_to_g3 holds no marketing boot entry")
            return
        assert isinstance(boot[0], dict)
        if G2_ROUTED_G3_REASON not in str(boot[0].get("reason", "")):
            self.fail("TR5 routed boot entry names no baseUrl-removal reason")
            return
        if G2_ROUTED_G3_CHANGE not in str(boot[0].get("expected_g3_change", "")):
            self.fail("TR5 routed boot entry names no G3 test-file change")
            return
        text = _read_text(TRACK_DIR / PATCH_G3_REL)
        if text is None or not text.strip():
            self.fail(f"TR5 {PATCH_G3_REL} is missing or empty")
            return
        assert text is not None
        hunks = _g3_patch_hunks(text)
        if G3_BOOT_TEST not in hunks:
            self.fail("TR5 G3 patch holds no marketing boot test-file hunk")
            return
        added, _ = hunks[G3_BOOT_TEST]
        if not any('["./app/*"]' in line for line in added):
            self.fail('TR5 G3 boot hunk adds no ["./app/*"] relative-paths assertion')
            return
        if any('"' + "app/*" + '"' in line and '"./app/*"' not in line for line in added):
            self.fail("TR5 G3 boot hunk keeps a non-relative app/* value")
            return
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        boot_entries = [
            e
            for e in entries
            if isinstance(e, dict)
            and e.get("group") == "G3"
            and e.get("workspace") == G3_BOOT_WORKSPACE
            and G3_BOOT_TEST in [str(p) for p in e.get("fix_paths", [])]
        ]
        if not boot_entries:
            self.fail("TR5 fixes.json holds no G3 boot entry that fixes the boot file")
            return
        assert isinstance(boot_entries[0], dict)
        if boot_entries[0].get("status") != "fixed":
            self.fail("TR5 G3 boot entry is not fixed")
            return
        rerun = boot_entries[0].get("rerun_b")
        if not isinstance(rerun, dict):
            self.fail("TR5 G3 boot entry holds no rerun_b row")
            return
        log_rel = rerun.get("log")
        if not isinstance(log_rel, str) or not log_rel:
            self.fail("TR5 G3 boot entry names no rerun log")
            return
        log_text = _read_text(REPO_ROOT / log_rel)
        if log_text is None:
            self.fail("TR5 G3 boot rerun log is missing")
            return
        if _labeled_line_value(log_text, "TRIAL_HEAD=") != trial_commit:
            self.fail("TR5 G3 boot rerun ran before the G3 trial commit")
            return
        if _labeled_line_value(log_text, "DIRTY=") != "0":
            self.fail("TR5 G3 boot rerun log misses DIRTY=0")
            return
        if _labeled_line_value(log_text, "PROBE=") != "0":
            self.fail("TR5 G3 boot rerun log misses PROBE=0")
            return
        pair = (G3_BOOT_TEST, str(boot[0].get("test", "")))
        runner = "vitest"
        after_pairs = {tuple(p) for p in parse_test_failures(log_text, runner)}
        if pair in after_pairs:
            self.fail("TR5 G3 boot rerun still fails the routed boot pair")
            return
        boot_ok = (
            _labeled_line_value(log_text, "TEST_FILES_PASSED=")
            or _labeled_line_value(log_text, "Test Files=")
        )
        if boot_ok is None and "1 failed" in log_text:
            self.fail("TR5 G3 boot rerun log shows a failing test file")
            return

    def test_wrapper_records_match_sources(self) -> None:
        """Each G3 rerun gate equals its committed wrapper source record."""
        record = _load_fixes(self)
        _g3_group_record(self, record)
        gates = [
            g
            for g in _as_list(self, record.get("gates"), "fixes.json gates")
            if isinstance(g, dict)
            and (
                str(g.get("id", "")).startswith("TR5-G3-T-")
                or str(g.get("id", "")).startswith("TR5-G3-A-")
                or str(g.get("id", "")) == "TR5-G3-ai-repro"
            )
        ]
        if len(gates) != 8:
            self.fail("TR5 fixes.json holds no eight G3 rerun gates")
            return
        for gate in gates:
            assert isinstance(gate, dict)
            gate_id = str(gate.get("id", "?"))
            wrapper_rel = gate.get("wrapper")
            if not isinstance(wrapper_rel, str) or not wrapper_rel:
                self.fail(f"TR5 gate {gate_id} names no wrapper source record")
                return
            wrap_text = _read_text(REPO_ROOT / wrapper_rel)
            if wrap_text is None:
                self.fail(f"TR5 wrapper source record is missing: {wrapper_rel}")
                return
            problems = _g3_wrapper_problems(gate, wrap_text)
            if problems:
                self.fail(f"TR5 gate {gate_id}: {problems[0]}")
                return

    def test_entry_class_matches_control(self) -> None:
        """Each G3 entry class equals the classify result on the new B row."""
        record = _load_fixes(self)
        _g3_group_record(self, record)
        workspaces = _g3_row_workspaces(self)
        controls = _load_tr4_json(self, TESTS_CONTROL_REL, "tests-control.json")
        control_rows = {
            str(row.get("workspace")): row
            for row in controls.get("rows", [])
            if isinstance(row, dict) and row.get("workspace")
        }
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        for workspace in workspaces:
            match = [
                e
                for e in entries
                if isinstance(e, dict)
                and e.get("group") == "G3"
                and e.get("workspace") == workspace
            ]
            if len(match) != 1:
                self.fail(f"TR5 fixes.json holds no single G3 entry for {workspace}")
                return
            assert isinstance(match[0], dict)
            rerun_b = match[0].get("rerun_b")
            if not isinstance(rerun_b, dict):
                self.fail(f"TR5 G3 entry for {workspace} holds no rerun_b row")
                return
            control = control_rows.get(workspace)
            if control is None:
                self.fail(f"TR4 tests-control.json holds no row for {workspace}")
                return
            name, _ = classify("tests", control, rerun_b)
            if match[0].get("class") != name:
                self.fail(
                    f"TR5 G3 entry for {workspace} class "
                    f"{match[0].get('class')} differs from the recount {name}"
                )
                return

    def test_side_a_rows_are_type_checks(self) -> None:
        """Each ts59-check side-A row is a type check, not a test row."""
        record = _load_fixes(self)
        _g3_group_record(self, record)
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        mine = [
            e for e in entries if isinstance(e, dict) and e.get("group") == "G3"
        ]
        if not mine:
            self.fail("TR5 fixes.json holds no G3 entry to check the A row")
            return
        for entry in mine:
            assert isinstance(entry, dict)
            workspace = str(entry.get("workspace", "?"))
            rerun_a = entry.get("rerun_a")
            if not isinstance(rerun_a, dict):
                self.fail(f"TR5 G3 entry for {workspace} holds no rerun_a row")
                return
            log_rel = rerun_a.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 G3 entry for {workspace} names no A log")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 G3 A log for {workspace} is missing")
                return
            problems = _g3_side_a_problems(entry, log_text)
            if problems:
                self.fail(f"TR5 G3 A row for {workspace}: {problems[0]}")
                return

    def test_routed_boot_closure_evidence(self) -> None:
        """The routed boot closure cites the commit, command, and counts."""
        record = _load_fixes(self)
        group = _g3_group_record(self, record)
        trial_commit = group.get("trial_commit")
        if not isinstance(trial_commit, str) or not trial_commit:
            self.fail("TR5 G3 group names no trial commit")
            return
        routed = _as_list(self, record.get("routed_to_g3", []), "routed_to_g3")
        markers = [
            r
            for r in routed
            if isinstance(r, dict)
            and r.get("workspace") == G3_BOOT_WORKSPACE
            and r.get("group") == "G3"
            and _g3_workspace_rel(G3_BOOT_WORKSPACE, str(r.get("file", "")))
            == _g3_workspace_rel(G3_BOOT_WORKSPACE, G3_BOOT_TEST)
        ]
        if len(markers) != 1:
            self.fail("TR5 routed_to_g3 holds no single G3 boot marker")
            return
        assert isinstance(markers[0], dict)
        entries = _as_list(self, record.get("entries"), "fixes.json entries")
        boot_entries = [
            e
            for e in entries
            if isinstance(e, dict)
            and e.get("group") == "G3"
            and e.get("workspace") == G3_BOOT_WORKSPACE
            and any(
                _g3_workspace_rel(G3_BOOT_WORKSPACE, str(p))
                == _g3_workspace_rel(G3_BOOT_WORKSPACE, G3_BOOT_TEST)
                for p in e.get("fix_paths", [])
            )
        ]
        if len(boot_entries) != 1:
            self.fail("TR5 fixes.json holds no single G3 boot entry")
            return
        assert isinstance(boot_entries[0], dict)
        if boot_entries[0].get("status") != "fixed":
            self.fail("TR5 G3 boot entry is not fixed")
            return
        rerun_b = boot_entries[0].get("rerun_b")
        if not isinstance(rerun_b, dict):
            self.fail("TR5 G3 boot entry holds no rerun_b row")
            return
        log_rel = rerun_b.get("log")
        if not isinstance(log_rel, str) or not log_rel:
            self.fail("TR5 G3 boot entry names no rerun log")
            return
        log_text = _read_text(REPO_ROOT / log_rel)
        if log_text is None:
            self.fail("TR5 G3 boot rerun log is missing")
            return
        problems = _g3_boot_closure_problems(
            markers[0], log_text, rerun_b, trial_commit, G3_BOOT_WORKSPACE
        )
        if problems:
            self.fail(f"TR5 G3 boot closure: {problems[0]}")
            return

    def test_boot_closure_negative_fixtures(self) -> None:
        """A missing output, a failing exit, and a reopened marker all fail."""
        head = "f08a0339ad25c80ceaf014afa93c82dfae9f1884"
        command = "pnpm --filter marketing exec vitest run phase-1-boot"
        marker: dict[str, Any] = {
            "workspace": G3_BOOT_WORKSPACE,
            "group": "G3",
            "file": "app/__tests__/phase-1-boot.test.ts",
            "test": "boot smoke",
            "status": "closed",
            "closed_by_commit": head,
        }
        good_log = (
            f"TRIAL_HEAD={head}\n$ {command}\n"
            " Test Files  1 passed (1)\n Tests  14 passed (14)\n"
            "WS_EXIT=0\n"
        )
        good_row: dict[str, Any] = {
            "command": command,
            "exit_status": 0,
            "tests_total": 14,
            "tests_passed": 14,
            "tests_failed": 0,
        }
        self.assertEqual(
            _g3_boot_closure_problems(
                marker, good_log, good_row, head, G3_BOOT_WORKSPACE
            ),
            [],
        )
        no_output = (
            f"TRIAL_HEAD={head}\n$ {command}\nbuilt 200 modules\nWS_EXIT=0\n"
        )
        missing = _g3_boot_closure_problems(
            marker, no_output, good_row, head, G3_BOOT_WORKSPACE
        )
        self.assertTrue(missing)
        self.assertIn("labeled test output", missing[0])
        failing_log = (
            f"TRIAL_HEAD={head}\n$ {command}\n"
            " Test Files  1 failed (1)\n Tests  1 failed (1)\n"
            "WS_EXIT=1\n"
        )
        failing_row: dict[str, Any] = dict(
            good_row, exit_status=1, tests_total=1, tests_passed=0, tests_failed=1
        )
        failed = _g3_boot_closure_problems(
            marker, failing_log, failing_row, head, G3_BOOT_WORKSPACE
        )
        self.assertTrue(failed)
        self.assertTrue(any("exit" in m or "failing" in m for m in failed))
        reopened: dict[str, Any] = dict(marker, status="open")
        opened = _g3_boot_closure_problems(
            reopened, good_log, good_row, head, G3_BOOT_WORKSPACE
        )
        self.assertTrue(opened)
        self.assertIn("not closed", opened[0])
        wrong_commit: dict[str, Any] = dict(marker, closed_by_commit="0" * 40)
        moved = _g3_boot_closure_problems(
            wrong_commit, good_log, good_row, head, G3_BOOT_WORKSPACE
        )
        self.assertTrue(moved)
        self.assertIn("trial commit", moved[0])

    def test_boot_closure_positive_fixture(self) -> None:
        """A complete boot record passes every closure check."""
        head = "f08a0339ad25c80ceaf014afa93c82dfae9f1884"
        command = "pnpm --filter marketing exec vitest run phase-1-boot"
        marker: dict[str, Any] = {
            "workspace": G3_BOOT_WORKSPACE,
            "group": "G3",
            "file": "apps/marketing/app/__tests__/phase-1-boot.test.ts",
            "test": "boot smoke",
            "status": "closed",
            "closed_by_commit": head,
        }
        log_text = (
            f"WS={G3_BOOT_WORKSPACE}\nTRIAL_HEAD={head}\nDIRTY=0\nPROBE=0\n"
            f"$ {command}\n"
            " Test Files  1 passed (1)\n Tests  14 passed (14)\n"
            "WS_EXIT=0\n"
        )
        row: dict[str, Any] = {
            "command": command,
            "exit_status": 0,
            "tests_total": 14,
            "tests_passed": 14,
            "tests_failed": 0,
            "failures": [],
        }
        self.assertEqual(
            _g3_boot_closure_problems(
                marker, log_text, row, head, G3_BOOT_WORKSPACE
            ),
            [],
        )
        self.assertEqual(
            _g3_workspace_rel(G3_BOOT_WORKSPACE, str(marker["file"])),
            "app/__tests__/phase-1-boot.test.ts",
        )

    def test_positive_control(self) -> None:
        """An in-memory contract-exact record passes every G3 rule."""
        head = "10b452e90a2c7a08e7677c92e6228ee1a91801b9"
        gated = (
            f"TRIAL_HEAD={head}\nDIRTY=0\nPROBE=0\nSCRIPT_EXIT=0\nDIAGNOSTICS=0\n"
        )
        self.assertEqual(_labeled_line_value(gated, "TRIAL_HEAD="), head)
        self.assertEqual(_labeled_line_value(gated, "DIRTY="), "0")
        self.assertEqual(_labeled_line_value(gated, "PROBE="), "0")
        self.assertTrue(
            _g2_control_config_ok("CONTROL_CONFIG=committed\n")
        )
        self.assertFalse(_g2_control_config_ok("TSC_VERSION=Version 5.9.3\n"))
        self.assertEqual(
            _g2_compiler_proof(
                "TS_MODULE=/ts59/typescript/package.json VERSION=5.9.3\n"
            ),
            G2_PROOF_VERSION_593,
        )
        self.assertTrue(_g3_boot_assertion_ok('expect(paths["@/*"]).toEqual(["./app/*"])'))
        self.assertFalse(_g3_boot_assertion_ok('expect(paths["@/*"]).toEqual(["app/*"])'))
        self.assertEqual(
            _g3_test_hunk_problems(
                ['  baseUrl: undefined,', '  paths: { "@/*": ["./app/*"] },'],
                ['  paths: { "@/*": ["app/*"] },'],
            ),
            [],
        )
        self.assertEqual(
            _g3_test_hunk_problems(
                ['      expect(paths["@/*"]).toEqual(["./app/*"]);'],
                ['      expect(paths["@/*"]).toEqual(["app/*"]);'],
                ((G3_BOOT_OLD_LITERAL, G3_BOOT_NEW_LITERAL),),
            ),
            [],
        )
        self.assertTrue(
            G3_DENIED_PATH_RE.search("apps/marketing/app/other.ts") is not None
        )
        self.assertNotEqual(G3_BOOT_TEST, "apps/marketing/app/other.ts")
        self.assertEqual(
            _g3_ai_patch_problems([G3_SCAFFOLD_TEST, "packages/ai/tsconfig.json"]),
            [],
        )
        self.assertEqual(
            _g3_decision_problems(
                {"decision_file": "evidence/phase3/pm-decisions/js-api-consumer.md"},
                "Options\nA B C\nDefault: defer the packages/ai source edit to Phase 5.",
            ),
            [],
        )
        self.assertEqual(
            _g3_order_problems(100, 90, 95, ["G1", "G2"]),
            [],
        )
        good_patch = (
            "diff --git a/packages/ai/tsconfig.json b/packages/ai/tsconfig.json\n"
            "--- a/packages/ai/tsconfig.json\n+++ b/packages/ai/tsconfig.json\n"
            "@@ -1,3 +1,3 @@\n"
            " {\n"
            '-  "baseUrl": ".",\n'
            '+  "paths": {},\n'
            " }\n"
        )
        self.assertEqual(
            config_scope_violations(
                {"compilerOptions": {"baseUrl": "."}},
                {"compilerOptions": {"paths": {}}},
                "G3",
            ),
            [],
        )
        self.assertEqual(escape_added(good_patch), [])
        self.assertEqual(
            patch_paths(good_patch), ["packages/ai/tsconfig.json"]
        )
        gate = {"wrapper_start_epoch": 100, "wall_total_s": 200, "retries": 2}
        wrap = (
            "WRAPPER_START=100\nWRAPPER_END=300\n"
            "WRAPPER_ELAPSED=200\nATTEMPTS=3\nEXIT=0\n"
        )
        self.assertEqual(_g3_wrapper_problems(gate, wrap), [])
        clean: dict[str, Any] = {"exit_status": 0, "failures": []}
        self.assertEqual(classify("tests", clean, clean)[0], "unchanged-pass")
        red_row: dict[str, Any] = {
            "exit_status": 1,
            "failures": [["f.test.ts", "t"]],
        }
        self.assertEqual(classify("tests", clean, red_row)[0], "regression")
        ts59_log = "$ node ts59-check.mjs tsconfig.json\n"
        side_entry: dict[str, Any] = {
            "rerun_a": {
                "runner": "tsc",
                "command": "node ts59-check.mjs tsconfig.json",
            },
            "dual_green": "not-checked",
            "dual_green_reason": "type-check only",
        }
        self.assertEqual(_g3_side_a_problems(side_entry, ts59_log), [])
        verify_log = "TRIAL_HEAD=abc\nBUILD_AFTER=0\nHTTP_ROOT=200\nHTTP_CAMPAIGNS=401\n"
        self.assertEqual(_labeled_line_value(verify_log, "HTTP_ROOT="), "200")
        self.assertEqual(_labeled_line_value(verify_log, "HTTP_CAMPAIGNS="), "401")

    def test_negative_variants(self) -> None:
        """One broken variant per G3 rule fails exactly that rule."""
        self.assertFalse(_g3_boot_assertion_ok('toEqual(["app/*"])'))
        weaken = _g3_test_hunk_problems(["  it.skip('x', () => {});"], [])
        self.assertTrue(weaken)
        self.assertIn("weakening", weaken[0])
        removed = _g3_test_hunk_problems([], ["expect(x).toBe(1);"])
        self.assertTrue(removed)
        self.assertIn("expect(", removed[0])
        no_match = _g3_test_hunk_problems(
            ["      x = 1;"],
            ['      expect(paths["@/*"]).toEqual(["app/*"]);'],
            ((G3_BOOT_OLD_LITERAL, G3_BOOT_NEW_LITERAL),),
        )
        self.assertTrue(no_match)
        self.assertIn("expect(", no_match[0])
        wrong_value = _g3_test_hunk_problems(
            ['      expect(paths["@/*"]).toEqual(["./src/*"]);'],
            ['      expect(paths["@/*"]).toEqual(["app/*"]);'],
            ((G3_BOOT_OLD_LITERAL, G3_BOOT_NEW_LITERAL),),
        )
        self.assertTrue(wrong_value)
        self.assertIn("expect(", wrong_value[0])
        self.assertTrue(
            G3_DENIED_PATH_RE.search("apps/marketing/app/other.ts") is not None
        )
        self.assertTrue(_g3_ai_patch_problems(["packages/ai/src/build.ts"]))
        decided = _g3_decision_problems(
            {"decision_file": ""},
            "Options\nDefault: fix the source now.",
        )
        self.assertTrue(decided)
        self.assertTrue(_g3_order_problems(80, 90, 95, ["G1", "G2"]))
        self.assertTrue(_g3_order_problems(100, 90, 95, ["G2"]))
        gate = {"wrapper_start_epoch": 100, "wall_total_s": 200, "retries": 2}
        wrap = (
            "WRAPPER_START=100\nWRAPPER_END=300\n"
            "WRAPPER_ELAPSED=200\nATTEMPTS=3\nEXIT=0\n"
        )
        self.assertTrue(
            _g3_wrapper_problems(
                {"wrapper_start_epoch": 1, "wall_total_s": 200, "retries": 2},
                wrap,
            )
        )
        self.assertTrue(_g3_wrapper_problems(gate, "no labels\n"))
        self.assertTrue(
            _g3_wrapper_problems(
                {"wrapper_start_epoch": 100, "wall_total_s": 9, "retries": 2},
                wrap,
            )
        )
        clean: dict[str, Any] = {"exit_status": 0, "failures": []}
        red_row: dict[str, Any] = {
            "exit_status": 1,
            "failures": [["f.test.ts", "t"]],
        }
        self.assertNotEqual("unchanged-pass", classify("tests", clean, red_row)[0])
        ts59_log = "$ node ts59-check.mjs tsconfig.json\n"
        vitest_entry: dict[str, Any] = {
            "rerun_a": {
                "runner": "vitest",
                "command": "node ts59-check.mjs tsconfig.json",
            },
            "dual_green": True,
        }
        self.assertTrue(_g3_side_a_problems(vitest_entry, ts59_log))
        self.assertFalse(_g2_control_config_ok("CONTROL_CONFIG=patched\n"))
        self.assertNotEqual(
            _g2_compiler_proof("TS_MODULE=/x/package.json VERSION=7.0.2\n"),
            G2_PROOF_VERSION_593,
        )
        self.assertIsNone(_g2_compiler_proof("TSC_VERSION=Version 5.9.3\n"))
        self.assertEqual(_labeled_line_value("built 200 modules\n", "HTTP_ROOT="), None)

    def test_gate_driver_scripts_committed(self) -> None:
        """A committed trial driver claims the G3 gates and reads HEAD."""
        code, out = _run_git(
            [
                "ls-files",
                f"measure/archive/{TRACK_ID}/evidence/phase3/trial",
            ]
        )
        if code != 0:
            self.fail("TR5 driver scan of the committed trial folder failed")
            return
        names = [
            line.strip()
            for line in out.splitlines()
            if line.strip().endswith(".py")
        ]
        if not names:
            self.fail("TR5 evidence/phase3/trial/ holds no committed driver script")
            return
        claiming: list[str] = []
        for name in names:
            text = _read_text(REPO_ROOT / name)
            if text is None:
                self.fail(f"TR5 committed driver {name} is unreadable")
                return
            if "TR5-G3-" in text:
                claiming.append(name)
                if not driver_prints_measured_head(text):
                    self.fail(
                        f"TR5 driver {name} prints TRIAL_HEAD without "
                        "reading git rev-parse HEAD"
                    )
                    return
        if not claiming:
            self.fail(
                "TR5 no committed driver under evidence/phase3/trial/ claims G3 "
                "gates (a TR5-G3- gate id); capture-tr5.py hard-codes "
                "TR5-G1- gate ids"
            )
            return

    def test_rerun_logs_name_committed_driver(self) -> None:
        """Each G3 rerun log names the committed driver that produced it."""
        record = _load_fixes(self)
        gates = [
            g
            for g in _as_list(self, record.get("gates"), "fixes.json gates")
            if isinstance(g, dict)
            and (
                str(g.get("id", "")).startswith("TR5-G3-B-")
                or str(g.get("id", "")).startswith("TR5-G3-A-")
                or str(g.get("id", "")).startswith("TR5-G3-T-")
            )
        ]
        if not gates:
            self.fail("TR5 fixes.json holds no TR5-G3-B-, TR5-G3-A-, or TR5-G3-T- gate")
            return
        code, out = _run_git(
            ["ls-files", f"measure/archive/{TRACK_ID}/evidence/phase3/trial"]
        )
        if code != 0:
            self.fail("TR5 driver scan of the committed trial folder failed")
            return
        tracked = {line.strip() for line in out.splitlines() if line.strip()}
        for gate in gates:
            assert isinstance(gate, dict)
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                self.fail(f"TR5 gate {gate.get('id')} names no log path")
                return
            log_text = _read_text(REPO_ROOT / log_rel)
            if log_text is None:
                self.fail(f"TR5 gate log is missing: {log_rel}")
                return
            driver = _labeled_line_value(log_text, "DRIVER=")
            if driver is None or driver not in tracked:
                self.fail(
                    f"TR5 gate {gate.get('id')} log names no committed "
                    "trial driver in DRIVER="
                )
                return
            text = _read_text(REPO_ROOT / driver)
            if text is None or not driver_prints_measured_head(text):
                self.fail(
                    f"TR5 gate {gate.get('id')} driver {driver} is uncommitted "
                    "or prints a constant head"
                )
                return


G4_GROUP_ID = "G4"
G4_CAUSE_CLASS = "js-api-consumer"
G4_DECISION_REL = "evidence/phase3/trial/pm-decisions/js-api-consumer.md"
G4_DECISION_ALT_REL = "evidence/phase3/pm-decisions/js-api-consumer.md"
G4_DECISION_SHORT = "pm-decisions/js-api-consumer.md"
G4_DECISION_REF = "JA-1"
G4_CANDIDATES = (
    "oxc-parser",
    "@babel/parser",
    "acorn",
    "typescript/unstable",
    "oxlint",
    "none-yet",
)
G4_AST_ONLY_CANDIDATES = ("oxc-parser", "@babel/parser", "acorn")
G4_OWNER_MARKS = ("TR7", "Phase 5")
G4_OPTION_RE = re.compile(r"(?m)^\s*[-*]\s*\*\*([A-D])[\.\)]")
G4_DEFAULT_RE = re.compile(r"(?m)^.*Default\s*:\s*(?:option\s+)?A\b", re.IGNORECASE)
G4_WRONG_DEFAULT_RE = re.compile(r"Default\s*:\s*(?:option\s+)?[B-D]\b", re.IGNORECASE)
G4_ROWS_FENCE_RE = re.compile(r"```pm-decision-rows\s*\n(.*?)```", re.DOTALL)
G4_REJECT_MARKS = ("reject", "contradict", "does not", "not chosen", "declin", "daniel rejects")
G4_HOST_MEMBERS = (
    "createProgram",
    "getTypeChecker",
    "getTypeAtLocation",
    "getSymbolAtLocation",
    "getResolvedSignature",
    "createCompilerHost",
    "getPreEmitDiagnostics",
    "resolveModuleName",
    "readConfigFile",
    "parseJsonConfigFileContent",
    "parseConfigFileTextToJson",
    "transpileModule",
    "transpileDeclaration",
)
G4_BUILTIN_ROOTS = (
    "console", "Set", "Map", "WeakMap", "WeakSet", "Array", "Object", "JSON",
    "Promise", "String", "Number", "BigInt", "Boolean", "Math", "Date",
    "RegExp", "Error", "Reflect", "Symbol", "Proxy", "process", "path", "fs",
    "os", "util", "assert", "Buffer", "require", "module", "exports",
    "__dirname", "__filename", "global", "globalThis", "URL", "URLSearchParams",
    "TextEncoder", "TextDecoder", "Blob", "FormData", "Headers", "Request",
    "Response", "fetch", "crypto", "performance", "Intl", "FinalizationRegistry",
    "WeakRef",
)
G4_CALL_MEMBER_RE = re.compile(r"\.([A-Za-z_$][\w$]*)\s*\(")
G4_TS_IMPORT_LINE_RE = G2_TYPESCRIPT_IMPORT_RE
G4_UNSTABLE_PREFIX = "./unstable/"
G4_TS_VERSION_WANT = "5.9."
G4_TRIAL_TS_VERSION_WANT = "7.0.2"
_G4_TEXT_CACHE: dict[tuple[str, str], str | None] = {}
_G4_VOCAB_CACHE: set[str] | None = None
_G4_UNSTABLE_CACHE: set[str] | None = None


def _g4_base_text_cached(base_sha: str, path: str) -> str | None:
    """Read a tracked file at base with a per-run cache.

    Args:
        base_sha: The base commit.
        path: The repository-relative path.

    Returns:
        The file text, or None when the base has no such file.
    """
    key = (base_sha, path)
    if key not in _G4_TEXT_CACHE:
        _G4_TEXT_CACHE[key] = _g4_base_text(base_sha, path)
    return _G4_TEXT_CACHE[key]


def _g4_text_imports_typescript(source: str) -> bool:
    """Decide whether source text imports the TypeScript API.

    Args:
        source: The file text.

    Returns:
        True when a non-comment line imports, from-imports, dynamically
        imports, or requires the `typescript` package.
    """
    for line in source.splitlines():
        code = line.split("//", 1)[0]
        if G4_TS_IMPORT_LINE_RE.search(code) is not None:
            return True
    return False


def _g4_ts_vocab() -> set[str]:
    """Build the TypeScript 5.9 API member vocabulary (recomputed).

    Args:
        None.

    Returns:
        Declared top-level and interface-method names from the
        worktree-installed TypeScript declarations.

    Raises:
        ValueError: When the installed TypeScript is not 5.9.x or its
            declarations are unreadable.
    """
    global _G4_VOCAB_CACHE
    if _G4_VOCAB_CACHE is not None:
        return _G4_VOCAB_CACHE
    pkg_path = REPO_ROOT / "node_modules" / "typescript" / "package.json"
    dts_path = REPO_ROOT / "node_modules" / "typescript" / "lib" / "typescript.d.ts"
    try:
        installed = json.loads(pkg_path.read_text(encoding="utf-8")).get("version", "")
    except (FileNotFoundError, NotADirectoryError, json.JSONDecodeError, UnicodeDecodeError, OSError):
        raise ValueError(f"TR5 installed TypeScript package is unreadable: {pkg_path}")
    if not isinstance(installed, str) or not installed.startswith(G4_TS_VERSION_WANT):
        raise ValueError(f"TR5 installed TypeScript is {installed}, want {G4_TS_VERSION_WANT}x")
    try:
        text = dts_path.read_text(encoding="utf-8")
    except (FileNotFoundError, NotADirectoryError, UnicodeDecodeError, OSError):
        raise ValueError(f"TR5 TypeScript declarations are unreadable: {dts_path}")
    vocab: set[str] = set()
    top = re.compile(
        r"^    (?:declare\s+)?(?:export\s+)?(?:async\s+function|function|const|class|abstract\s+class"
        r"|interface|enum|namespace|type|var|let)\s+([A-Za-z_$][\w$]*)"
    )
    method = re.compile(r"^        (?:readonly\s+|static\s+|abstract\s+)*(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*[\?\(<]")
    for line in text.splitlines():
        match = top.match(line)
        if match is not None:
            vocab.add(match.group(1))
            continue
        match = method.match(line)
        if match is not None:
            vocab.add(match.group(1))
    if not vocab:
        raise ValueError(f"TR5 TypeScript vocabulary is empty: {dts_path}")
    _G4_VOCAB_CACHE = vocab
    return vocab


def _g4_type_props(
    type_text: str, type_members: dict[str, dict[str, bool]]
) -> set[str]:
    """List the ts-rooted members named by a type annotation.

    Args:
        type_text: The annotation text, possibly a union.
        type_members: The local type member map.

    Returns:
        The member names the annotation resolves to.
    """
    props: set[str] = set()
    for part in _g4_split_top(type_text, "|"):
        match = re.match(r"\s*([A-Za-z_$][\w$]*)", part)
        if match is not None and part.strip() == match.group(1):
            props.update(type_members.get(match.group(1), {}).keys())
    return props


def _g4_source_members(source: str, vocab: set[str]) -> list[str]:
    """List the TypeScript API members used in one source file.

    A name counts only when it is TypeScript-API-derived:

    1. `ts.<member>` accesses, where `ts` is the local name of the
       default or namespace import from `typescript`.
    2. Named imports from `typescript` or `typescript/*`, used bare or
       as annotation roots.
    3. Methods called on a value that flows from a TypeScript API
       call in the same file, tracked by simple local assignment:
       `const checker = program.getTypeChecker()` counts
       `checker.getSymbolAtLocation` when `program` came from
       `ts.createProgram`. Function parameters and locals annotated
       with a `ts.` type count as derived. So does `v.P` when `v`
       carries a local type or a local call return whose `P` member
       has a `ts.` type (for example `context.checker` from
       `ProgramContext`), and the result of a call on a derived
       receiver. `for...of` bindings, destructured bindings, and
       plain reassignments of derived values count too.

    Never counted: members of values that are not derived, and any
    call whose receiver root is a built-in (`console`, `Set`, `Map`,
    `Reflect`, node builtins, and similar), even when the name also
    exists in the TypeScript declarations. Property reads without a
    call are not members.

    Args:
        source: The file text.
        vocab: The recomputed 5.9 API vocabulary.

    Returns:
        The sorted derived member names.
    """
    line_stripped = "\n".join(line.split("//", 1)[0] for line in source.splitlines())
    aliases = _g4_ts_aliases(line_stripped)
    named = _g4_ts_named(line_stripped)
    members: set[str] = set(js_api_members(line_stripped))
    members.update(named)
    code = _g4_code_text(source)
    type_members = _g4_local_type_members(code, named)
    func_returns = _g4_func_return_types(code)
    (module_derived, module_types, module_bound), scoped = _g4_scoped_vars(
        code, aliases, named, type_members, func_returns
    )
    for receiver, member, pos in _g4_call_sites(code):
        if member not in vocab:
            continue
        segments = receiver.split(".")
        root = segments[0] if segments else ""
        if not root or root in G4_BUILTIN_ROOTS:
            continue
        if root in aliases or root in named:
            members.add(member)
            continue
        chain: list[tuple[set[str], dict[str, str], set[str]]] = [
            (module_derived, module_types, module_bound)
        ]
        for start, end, scope_derived, scope_types, scope_bound in scoped:
            if start <= pos < end:
                chain.append((scope_derived, scope_types, scope_bound))
        is_derived = root in aliases or root in named
        owner_types: dict[str, str] = {}
        if not is_derived:
            for scope_derived, scope_types, scope_bound in reversed(chain):
                if root in scope_bound:
                    is_derived = root in scope_derived
                    owner_types = scope_types
                    break
            else:
                is_derived = root == "ts"
        if is_derived:
            members.add(member)
            continue
        if len(segments) == 2 and segments[1] in _g4_type_props(
            owner_types.get(segments[0], ""), type_members
        ):
            members.add(member)
    return sorted(members)


def _g4_code_text(source: str) -> str:
    """Blank strings and comments while keeping line breaks.

    Args:
        source: The file text.

    Returns:
        The same-length text with string literals, template literals,
        line comments, and block comments replaced by spaces. Newlines
        are kept so positions still match the original file. Regex
        literals use a previous-token heuristic; a misread regex may
        hide or reveal a line, which the member diff guards against.
    """
    out = list(source)
    n = len(source)
    i = 0

    def blank(start: int, end: int) -> None:
        for index in range(start, min(end, n)):
            if out[index] not in ("\n", "\r"):
                out[index] = " "

    def prev_sig(pos: int) -> str:
        pos -= 1
        while pos >= 0 and source[pos] in " \t\n\r":
            pos -= 1
        return source[pos] if pos >= 0 else ";"

    while i < n:
        char = source[i]
        if char == "/" and i + 1 < n and source[i + 1] == "/":
            end = source.find("\n", i)
            end = n if end < 0 else end
            blank(i, end)
            i = end
            continue
        if char == "/" and i + 1 < n and source[i + 1] == "*":
            end = source.find("*/", i + 2)
            end = n if end < 0 else end + 2
            blank(i, end)
            i = end
            continue
        if char in ("'", '"'):
            j = i + 1
            while j < n:
                if source[j] == "\\":
                    j += 2
                    continue
                if source[j] == char:
                    break
                if source[j] == "\n":
                    break
                j += 1
            blank(i, min(j + 1, n))
            i = min(j + 1, n)
            continue
        if char == "`":
            j = i + 1
            while j < n:
                if source[j] == "\\":
                    j += 2
                    continue
                if source[j] == "`":
                    break
                j += 1
            blank(i, min(j + 1, n))
            i = min(j + 1, n)
            continue
        if char == "/":
            prev = prev_sig(i)
            if prev in "=(:,[!&|?{};" or prev in ",;":
                j = i + 1
                in_class = False
                closed = False
                while j < n:
                    inner = source[j]
                    if inner == "\\":
                        j += 2
                        continue
                    if inner == "[":
                        in_class = True
                    elif inner == "]":
                        in_class = False
                    elif inner == "/" and not in_class:
                        closed = True
                        break
                    elif inner == "\n":
                        break
                    j += 1
                if closed:
                    k = j + 1
                    while k < n and source[k] in "gimsuyd":
                        k += 1
                    blank(i, k)
                    i = k
                    continue
        i += 1
    return "".join(out)


def _g4_ts_aliases(source: str) -> set[str]:
    """List the local names of the `typescript` default import.

    Args:
        source: The file text.

    Returns:
        The default and namespace import aliases.
    """
    aliases: set[str] = set()
    for match in re.finditer(
        r"^import\s+([A-Za-z_$][\w$]*)\s*(?:,|\s+from)\s*[\"']typescript[\"']",
        source,
        re.M,
    ):
        aliases.add(match.group(1))
    for match in re.finditer(
        r"^import\s+\*\s*as\s+([A-Za-z_$][\w$]*)\s+from\s+[\"']typescript[\"']",
        source,
        re.M,
    ):
        aliases.add(match.group(1))
    return aliases


def _g4_ts_named(source: str) -> set[str]:
    """List the names imported from `typescript` or `typescript/*`.

    Args:
        source: The file text.

    Returns:
        The local names of the named imports, including `import type`.
    """
    named: set[str] = set()
    for match in re.finditer(
        r"^import\s+(?:type\s*)?\{([^}]*)\}\s*from\s*[\"']typescript(?:\/[^\"']*)?[\"']",
        source,
        re.M,
    ):
        for raw in match.group(1).split(","):
            item = raw.strip()
            if not item:
                continue
            if " as " in item:
                item = item.split(" as ")[-1].strip()
            if re.fullmatch(r"[A-Za-z_$][\w$]*", item):
                named.add(item)
    return named


def _g4_split_top(text: str, sep: str) -> list[str]:
    """Split text on a separator ignoring nested brackets.

    Args:
        text: The text to split.
        sep: The one-character separator.

    Returns:
        The top-level parts.
    """
    parts: list[str] = []
    depth = 0
    current: list[str] = []
    in_str: str | None = None
    index = 0
    while index < len(text):
        char = text[index]
        if in_str is not None:
            current.append(char)
            if char == "\\" and index + 1 < len(text):
                current.append(text[index + 1])
                index += 1
            elif char == in_str:
                in_str = None
        elif char in ("'", '"'):
            in_str = char
            current.append(char)
        elif char in "([{":
            depth += 1
            current.append(char)
        elif char in ")]}":
            depth = max(0, depth - 1)
            current.append(char)
        elif char == "<":
            depth += 1
            current.append(char)
        elif char == ">":
            depth = max(0, depth - 1)
            current.append(char)
        elif char == sep and depth == 0:
            parts.append("".join(current))
            current = []
        else:
            current.append(char)
        index += 1
    parts.append("".join(current))
    return parts


def _g4_type_is_ts_rooted(type_text: str, named: set[str]) -> bool:
    """Decide whether a type annotation is rooted in the TypeScript API.

    Args:
        type_text: The annotation text.
        named: The names imported from `typescript`.

    Returns:
        True when any top-level union constituent starts with `ts.`
        or a named import. Container roots such as `Map` or `Set`
        do not count even when their arguments mention `ts.`.
    """
    for part in _g4_split_top(type_text, "|"):
        match = re.match(r"\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)", part)
        if match is not None and (match.group(1) == "ts" or match.group(1) in named):
            return True
    return False


def _g4_local_type_members(source: str, named: set[str]) -> dict[str, dict[str, bool]]:
    """Map local type and interface names to their ts-rooted members.

    Args:
        source: The file text.
        named: The names imported from `typescript`.

    Returns:
        Each local `type X = {...}` or `interface X` mapped to the
        member names whose declared type is ts-rooted.
    """
    out: dict[str, dict[str, bool]] = {}
    for match in re.finditer(
        r"(?:^|\n)\s*(?:export\s+)?(?:type\s+([A-Za-z_$][\w$]*)\s*=[^;{]*\{"
        r"|interface\s+([A-Za-z_$][\w$]*)\s*(?:extends\s+[^{]*)?\{)",
        source,
    ):
        name = match.group(1) or match.group(2)
        start = match.end() - 1
        depth = 0
        index = start
        while index < len(source):
            if source[index] == "{":
                depth += 1
            elif source[index] == "}":
                depth -= 1
                if depth == 0:
                    break
            index += 1
        body = source[start + 1 : index]
        props: dict[str, bool] = {}
        for member in re.finditer(
            r"^\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)\s*\??:\s*([^;]+?)\s*(?:;|$)",
            body,
            re.M,
        ):
            if _g4_type_is_ts_rooted(member.group(2), named):
                props[member.group(1)] = True
        if props:
            out[name] = props
    return out


def _g4_match_paren(text: str, open_index: int) -> int:
    """Find the closing paren that matches an opening paren.

    Args:
        text: The text to scan.
        open_index: The index of the opening `(`.

    Returns:
        The index of the matching `)`, or -1 when unbalanced.
    """
    depth = 0
    in_str: str | None = None
    index = open_index
    while index < len(text):
        char = text[index]
        if in_str is not None:
            if char == "\\":
                index += 1
            elif char == in_str:
                in_str = None
        elif char in ("'", '"'):
            in_str = char
        elif char == "`":
            return -1
        elif char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
            if depth == 0:
                return index
        index += 1
    return -1


def _g4_func_return_types(source: str) -> dict[str, str]:
    """Map local function names to their declared return types.

    Args:
        source: The file text.

    Returns:
        Each `function F(...)` and `const F = (...)` name mapped to
        its return annotation text, or an empty mapping.
    """
    out: dict[str, str] = {}
    for match in re.finditer(r"function\s+([A-Za-z_$][\w$]*)\s*\(", source):
        close = _g4_match_paren(source, match.end() - 1)
        if close < 0:
            continue
        tail = source[close + 1 : close + 41]
        ret = re.match(r"\s*:\s*([^=;{]+?)\s*(?:=>|\{|$)", tail)
        if ret is not None and ret.group(1).strip():
            out[match.group(1)] = ret.group(1).strip()
    for match in re.finditer(
        r"(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(", source
    ):
        close = _g4_match_paren(source, match.end() - 1)
        if close < 0:
            continue
        tail = source[close + 1 : close + 41]
        ret = re.match(r"\s*:\s*([^=;{]+?)\s*(?:=>|\{|$)", tail)
        if ret is not None and ret.group(1).strip():
            out[match.group(1)] = ret.group(1).strip()
    return out


def _g4_scope_ranges(source: str) -> list[tuple[int, int, str]]:
    """Find block-body function ranges in a source file.

    Args:
        source: The file text.

    Returns:
        One `(body start, body end, parameter text)` tuple per
        function declaration, assigned arrow function, and method
        with a brace body. Object-literal property arrows without a
        block body are not scopes.
    """
    ranges: list[tuple[int, int, str]] = []

    def add_at(paren_index: int, kind: str) -> None:
        _ = kind
        close = _g4_match_paren(source, paren_index)
        if close < 0:
            return
        params = source[paren_index + 1 : close]
        index = close + 1
        while index < len(source) and source[index] in " \t\n\r":
            index += 1
        if source.startswith("=>", index):
            index += 2
            while index < len(source) and source[index] in " \t\n\r":
                index += 1
        elif source.startswith(":", index):
            index += 1
            depth = 0
            in_str: str | None = None
            while index < len(source):
                char = source[index]
                if in_str is not None:
                    if char == "\\":
                        index += 1
                    elif char == in_str:
                        in_str = None
                elif char in ("'", '"', "`"):
                    in_str = char
                elif char in "([":
                    depth += 1
                elif char in ")]":
                    if depth == 0:
                        index = -1
                        break
                    depth -= 1
                elif char == "{":
                    if depth != 0:
                        depth += 1
                    else:
                        close = index
                        deep = 0
                        while close < len(source):
                            other = source[close]
                            if other == "{":
                                deep += 1
                            elif other == "}":
                                deep -= 1
                                if deep == 0:
                                    break
                            close += 1
                        after = close + 1
                        while after < len(source) and source[after] in " \t\n\r":
                            after += 1
                        tail = source[after : after + 2]
                        if tail.startswith("=>") or (
                            after < len(source) and source[after] in "{;,)|&"
                        ):
                            index = close + 1
                            continue
                        break
                elif char == ";" and depth == 0:
                    index = -1
                    break
                elif depth == 0 and source.startswith("=>", index):
                    index += 2
                    while index < len(source) and source[index] in " \t\n\r":
                        index += 1
                    break
                index += 1
            if index < 0 or index >= len(source):
                return
        if index >= len(source) or source[index] != "{":
            return
        depth = 0
        in_str2: str | None = None
        pos = index
        while pos < len(source):
            char = source[pos]
            if in_str2 is not None:
                if char == "\\":
                    pos += 1
                elif char == in_str2:
                    in_str2 = None
            elif char in ("'", '"'):
                in_str2 = char
            elif char == "`":
                break
            elif char == "{":
                depth += 1
            elif char == "}":
                depth -= 1
                if depth == 0:
                    ranges.append((index + 1, pos, params))
                    return
            pos += 1

    for match in re.finditer(r"function\s+[A-Za-z_$][\w$]*\s*\(", source):
        add_at(match.end() - 1, "function")
    for match in re.finditer(
        r"(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*(?:async\s*)?\(", source
    ):
        add_at(match.end() - 1, "arrow")
    for match in re.finditer(
        r"(?:^|\n)\s*(?:(?:public|private|protected|static|async|get|set|override|abstract|\*)\s+)*([A-Za-z_$][\w$]*)\s*\(",
        source,
    ):
        if match.group(1) in ("if", "for", "while", "switch", "catch", "with"):
            continue
        prefix = source[: match.start(1)].rstrip()
        if prefix.endswith("function"):
            continue
        add_at(match.end() - 1, "method")
    ranges.sort()
    return ranges


def _g4_blank_ranges(source: str, ranges: list[tuple[int, int, str]]) -> str:
    """Blank out ranges while keeping line breaks.

    Args:
        source: The file text.
        ranges: The `(start, end, params)` ranges to blank.

    Returns:
        The file text with each range replaced by spaces.
    """
    chars = list(source)
    for start, end, _params in ranges:
        for index in range(start, min(end, len(chars))):
            if chars[index] not in ("\n", "\r"):
                chars[index] = " "
    return "".join(chars)


def _g4_harvest_params(param_text: str) -> list[tuple[str, str]]:
    """Split one parameter list into names and annotations.

    Args:
        param_text: The text between the parentheses.

    Returns:
        One `(name, annotation)` pair per parameter. Destructured
        parameters are skipped.
    """
    out: list[tuple[str, str]] = []
    for part in _g4_split_top(param_text, ","):
        chunk = part.strip()
        if not chunk or chunk.startswith("{") or chunk.startswith("["):
            continue
        if "..." in chunk.split(":")[0]:
            chunk = chunk.replace("...", "")
        name_match = re.match(r"([A-Za-z_$][\w$]*)", chunk)
        if name_match is None:
            continue
        name = name_match.group(1)
        annotation = ""
        rest = chunk[name_match.end() :].strip()
        if rest.startswith(":"):
            annotation = _g4_split_top(rest[1:], "=")[0].strip()
        out.append((name, annotation))
    return out


def _g4_signature_params(source: str) -> list[tuple[str, str]]:
    """List function parameter names with their annotation text.

    Args:
        source: The file text.

    Returns:
        One `(name, annotation)` pair per parameter. Destructured
        parameters are skipped. Annotations are empty when unannotated.
    """
    out: list[tuple[str, str]] = []
    for match in re.finditer(r"function\s+[A-Za-z_$][\w$]*\s*\(", source):
        close = _g4_match_paren(source, match.end() - 1)
        if close >= 0:
            out.extend(_g4_harvest_params(source[match.end() : close]))
    for match in re.finditer(r"(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*(?:async\s*)?\(", source):
        close = _g4_match_paren(source, match.end() - 1)
        if close >= 0:
            out.extend(_g4_harvest_params(source[match.end() : close]))
    for match in re.finditer(r"(?:async\s+)?([A-Za-z_$][\w$]*)\s*\(([^()]*)\)\s*(?::[^{\n]*)?\{", source):
        prefix = source[: match.start()].rstrip()
        if prefix.endswith("function"):
            continue
        out.extend(_g4_harvest_params(match.group(2)))
    for match in re.finditer(r"(?:^|[^\w$])(?:async\s+)?([A-Za-z_$][\w$]*)\s*=>", source):
        out.append((match.group(1), ""))
    for match in re.finditer(r"\(\s*([A-Za-z_$][\w$]*)\s*\)\s*=>", source):
        if match.group(1) not in [name for name, _ in out]:
            out.append((match.group(1), ""))
    return out


def _g4_expr_root(expr: str) -> str | None:
    """Find the leftmost identifier of an expression head.

    Args:
        expr: The expression head text.

    Returns:
        The root identifier, or None for literals, parenthesized
        expressions, and operator-led heads.
    """
    head = expr.strip()
    for prefix in ("new ", "await "):
        if head.startswith(prefix):
            head = head[len(prefix) :].strip()
    if head.startswith(("typeof ", "void ", "delete ")):
        return None
    while head.startswith(("!", "-", "+", "~")):
        head = head[1:].strip()
    if not head or head[0] in "\"'([{0123456789":
        return None
    match = re.match(r"([A-Za-z_$][\w$]*)", head)
    if match is None:
        return None
    return match.group(1)


def _g4_tracked_vars(
    code: str,
    aliases: set[str],
    named: set[str],
    type_members: dict[str, dict[str, bool]],
    func_returns: dict[str, str],
    params: list[tuple[str, str]] | None = None,
) -> tuple[set[str], dict[str, str]]:
    """Track the variables and paths that hold TypeScript values.

    Args:
        code: The comment- and string-blanked text of one scope.
        aliases: The `typescript` import aliases.
        named: The names imported from `typescript`.
        type_members: The local type member map.
        func_returns: The local function return types.
        params: The in-scope parameter names and annotations. When
            None, parameters are harvested from the whole text, which
            keeps the legacy whole-file behavior.

    Returns:
        The derived variable names, the variable-to-type map for
        locals whose declared or returned type names a local type,
        and every name bound in the scope (parameters, declarations,
        destructured names, loop variables, and assignment targets).
    """
    derived: set[str] = set()
    var_types: dict[str, str] = {}
    bound: set[str] = set()

    def roots(expr: str) -> bool:
        root = _g4_expr_root(expr)
        return root is not None and (
            root in aliases or root in named or root in derived
        )

    def note(name: str, annotation: str, init: str | None) -> bool:
        changed = False
        bound.add(name)
        if annotation and _g4_type_is_ts_rooted(annotation, named):
            if name not in derived:
                derived.add(name)
                changed = True
        elif annotation:
            if var_types.get(name) != annotation:
                var_types[name] = annotation
                changed = True
        if init is not None:
            head = init.strip()
            masked = head.replace("?.", "\x00")
            if re.search(r"==|!=|=>|<=|>=|\?\?|(?<![=<>!?:])\?(?![.?=:])", masked):
                return changed
            cast = re.search(r"\s+(?:as|satisfies)\s+(.+)$", head)
            if cast is not None and _g4_type_is_ts_rooted(cast.group(1), named):
                if name not in derived:
                    derived.add(name)
                    changed = True
                return changed
            if roots(head):
                if name not in derived:
                    derived.add(name)
                    changed = True
            else:
                call = re.match(r"([A-Za-z_$][\w$]*)\s*\(", head)
                if call is not None and call.group(1) in func_returns:
                    ret = func_returns[call.group(1)]
                    if _g4_type_is_ts_rooted(ret, named):
                        if name not in derived:
                            derived.add(name)
                            changed = True
                    elif var_types.get(name) != ret:
                        var_types[name] = ret
                        changed = True
        return changed

    if params is None:
        params = _g4_signature_params(code)
    for _ in range(6):
        changed_round = False
        for name, annotation in params:
            if not re.fullmatch(r"[A-Za-z_$][\w$]*", name):
                continue
            if name in G4_BUILTIN_ROOTS:
                continue
            if note(name, annotation, None):
                changed_round = True
        for match in re.finditer(
            r"(?:^|[;{}])\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*([^=;]+?))?\s*=\s*(?![=>])([^\n;]+)",
            code,
            re.MULTILINE,
        ):
            if note(match.group(1), (match.group(2) or "").strip(), match.group(3).strip()):
                changed_round = True
        for match in re.finditer(
            r"(?:^|[;{}])\s*(?:const|let|var)\s*\{([^}]*)\}\s*=\s*(?![=>])([^\n;]+)",
            code,
            re.MULTILINE,
        ):
            init = match.group(2).strip()
            if not roots(init):
                continue
            for raw in match.group(1).split(","):
                item = raw.strip()
                if not item:
                    continue
                if ":" in item:
                    item = item.split(":")[-1].strip()
                item = item.split("=")[0].strip()
                if re.fullmatch(r"[A-Za-z_$][\w$]*", item):
                    bound.add(item)
                    if item not in derived:
                        derived.add(item)
                        changed_round = True
        for match in re.finditer(
            r"for\s*\(\s*(?:const|let|var)?\s*([A-Za-z_$][\w$]*)\s+of\s+([^\n;]+?)\)",
            code,
        ):
            bound.add(match.group(1))
            if roots(match.group(2).strip()) and match.group(1) not in derived:
                derived.add(match.group(1))
                changed_round = True
        for match in re.finditer(
            r"(?:^|[;{}])\s*([A-Za-z_$][\w$]*)\s*=(?![=>])([^\n;]+)",
            code,
            re.MULTILINE,
        ):
            if match.group(1) in ("const", "let", "var", "if", "for", "while", "return"):
                continue
            if note(match.group(1), "", match.group(2).strip()):
                changed_round = True
        if not changed_round:
            break
    return derived, var_types, bound


def _g4_scoped_vars(
    code: str,
    aliases: set[str],
    named: set[str],
    type_members: dict[str, dict[str, bool]],
    func_returns: dict[str, str],
) -> tuple[
    tuple[set[str], dict[str, str], set[str]],
    list[tuple[int, int, set[str], dict[str, str], set[str]]],
]:
    """Track TypeScript values separately for each function scope.

    Args:
        code: The comment- and string-blanked file text.
        aliases: The `typescript` import aliases.
        named: The names imported from `typescript`.
        type_members: The local type member map.
        func_returns: The local function return types.

    Returns:
        The module-scope `(derived, var_types, bound)` triple plus one
        `(body start, body end, derived, var_types, bound)` tuple per
        function scope. Nested function bodies are blanked out of
        their enclosing scope so sibling declarations cannot leak
        into each other. A call site resolves each name through the
        innermost enclosing scope that binds it.
    """
    ranges = _g4_scope_ranges(code)
    scoped: list[tuple[int, int, set[str], dict[str, str], set[str]]] = []
    for start, end, params_text in ranges:
        nested = [
            (other_start - start, other_end - start, "")
            for (other_start, other_end, _other_params) in ranges
            if (other_start, other_end) != (start, end)
            and start <= other_start
            and other_end <= end
        ]
        body = _g4_blank_ranges(code[start:end], nested)
        params = _g4_harvest_params(params_text)
        derived, var_types, bound = _g4_tracked_vars(
            body, aliases, named, type_members, func_returns, params
        )
        scoped.append((start, end, derived, var_types, bound))
    module_code = _g4_blank_ranges(
        code, [(start, end, "") for (start, end, _params) in ranges]
    )
    module_triple = _g4_tracked_vars(
        module_code, aliases, named, type_members, func_returns, []
    )
    scoped.sort(key=lambda item: item[1] - item[0])
    return module_triple, scoped


def _g4_receiver_path(code: str, dot_pos: int) -> str | None:
    """Read the receiver path that ends at a dotted call.

    Args:
        code: The file text with line comments removed.
        dot_pos: The index of the `.` before the called member.

    Returns:
        The dotted receiver path, or None when the text to the left
        is not a receiver.
    """
    index = dot_pos - 1
    while index >= 0 and code[index] in " \t":
        index -= 1
    segments: list[str] = []
    while index >= 0:
        if code[index] == ")":
            depth = 0
            in_str: str | None = None
            while index >= 0:
                char = code[index]
                if in_str is not None:
                    if char == in_str and code[index - 1 : index] != "\\":
                        in_str = None
                elif char in ("'", '"'):
                    in_str = char
                elif char == ")":
                    depth += 1
                elif char == "(":
                    depth -= 1
                    if depth == 0:
                        break
                index -= 1
            if index < 0:
                return None
            index -= 1
            while index >= 0 and code[index] in " \t":
                index -= 1
            continue
        if code[index] == "]":
            depth = 0
            while index >= 0:
                char = code[index]
                if char == "]":
                    depth += 1
                elif char == "[":
                    depth -= 1
                    if depth == 0:
                        break
                index -= 1
            if index < 0:
                return None
            index -= 1
            while index >= 0 and code[index] in " \t":
                index -= 1
            continue
        match = None
        end = index + 1
        while index >= 0 and (code[index].isalnum() or code[index] in "_$"):
            index -= 1
        if end - (index + 1) > 0:
            segments.append(code[index + 1 : end])
        else:
            return None if not segments else ".".join(reversed(segments))
        while index >= 0 and code[index] in " \t":
            index -= 1
        if index >= 0 and code[index] == "!":
            index -= 1
            while index >= 0 and code[index] in " \t":
                index -= 1
        if index >= 1 and code[index] == "." and code[index - 1] == "?":
            index -= 2
            while index >= 0 and code[index] in " \t":
                index -= 1
            continue
        if index >= 0 and code[index] == ".":
            index -= 1
            while index >= 0 and code[index] in " \t":
                index -= 1
            continue
        break
    if not segments:
        return None
    return ".".join(reversed(segments))


def _g4_call_sites(code: str) -> list[tuple[str, str, int]]:
    """List the dotted call sites of code text.

    Args:
        code: The comment- and string-blanked file text.

    Returns:
        One `(receiver path, member, dot position)` tuple per dotted
        call.
    """
    out: list[tuple[str, str, int]] = []
    for match in G4_CALL_MEMBER_RE.finditer(code):
        receiver = _g4_receiver_path(code, match.start())
        if receiver is not None:
            out.append((receiver, match.group(1), match.start()))
    return out


def _g4_trial_ts_dir(test: unittest.TestCase) -> Any:
    """Resolve the trial TypeScript install from the TR1 record.

    Args:
        test: The calling test case.

    Returns:
        The trial `node_modules/typescript` directory path.
    """
    trial_record = _load_tr4_json(test, "evidence/phase3/trial/trial-worktree.json", "trial-worktree.json")
    worktree = trial_record.get("worktree", {})
    path = worktree.get("path", "") if isinstance(worktree, dict) else ""
    if not isinstance(path, str) or not path:
        test.fail("TR1 trial-worktree.json names no worktree path")
        return None
    assert isinstance(path, str)
    return Path(path) / "node_modules" / "typescript"


def _g4_unstable_members(trial_ts_dir: Any) -> set[str]:
    """Collect the member names exported under `typescript/unstable/*`.

    Args:
        trial_ts_dir: The trial TypeScript install directory.

    Returns:
        The union of declared and re-exported names in the `.d.ts`
        files behind every exported `./unstable/*` subpath.

    Raises:
        ValueError: When the trial install is not 7.0.2 or its
            declarations are unreadable.
    """
    global _G4_UNSTABLE_CACHE
    if _G4_UNSTABLE_CACHE is not None:
        return _G4_UNSTABLE_CACHE
    trial_ts = Path(str(trial_ts_dir))
    try:
        installed = json.loads((trial_ts / "package.json").read_text(encoding="utf-8"))
    except (FileNotFoundError, NotADirectoryError, json.JSONDecodeError, UnicodeDecodeError, OSError):
        raise ValueError(f"TR5 trial TypeScript package is unreadable under {trial_ts}")
    if installed.get("version") != G4_TRIAL_TS_VERSION_WANT:
        raise ValueError(
            f"TR5 trial TypeScript is {installed.get('version')}, want {G4_TRIAL_TS_VERSION_WANT}"
        )
    exports_map = installed.get("exports", {})
    if not isinstance(exports_map, dict):
        raise ValueError("TR5 trial TypeScript exports map is not a mapping")
    dts_files: list[str] = []
    for key, value in exports_map.items():
        if not isinstance(key, str) or not key.startswith(G4_UNSTABLE_PREFIX):
            continue
        target = value.get("types", value) if isinstance(value, dict) else value
        if not isinstance(target, str):
            continue
        if target.endswith(".js"):
            target = target[:-3] + ".d.ts"
        dts_files.append(str(trial_ts / target.lstrip("./")))
    if not dts_files:
        raise ValueError("TR5 trial TypeScript exports no unstable subpath")
    names: set[str] = set()
    seen: set[str] = set()
    declare = re.compile(
        r"export\s+declare\s+(?:async\s+function|function|const|class|abstract\s+class"
        r"|interface|enum|namespace|type|let|var)\s+([A-Za-z_$][\w$]*)"
    )
    braces = re.compile(r"export\s+(?:type\s*)?\{([^}]*)\}")
    star = re.compile(r"export\s+\*\s+from\s+['\"](\.[^'\"]+)['\"]")

    def parse_dts(path: str, depth: int) -> None:
        if depth > 3 or path in seen:
            return
        seen.add(path)
        try:
            with open(path, encoding="utf-8") as handle:
                text = handle.read()
        except OSError:
            return
        for match in declare.finditer(text):
            names.add(match.group(1))
        for match in braces.finditer(text):
            for raw in match.group(1).split(","):
                item = raw.strip()
                if not item or item.startswith("*"):
                    continue
                if " as " in item:
                    item = item.split(" as ")[-1].strip()
                if re.fullmatch(r"[A-Za-z_$][\w$]*", item):
                    names.add(item)
        for match in star.finditer(text):
            rel = match.group(1)
            if rel.endswith(".ts"):
                rel = rel[:-3] + ".d.ts"
            elif not rel.endswith(".d.ts"):
                rel += ".d.ts"
            parse_dts(os.path.join(os.path.dirname(path), rel), depth + 1)

    for dts in dts_files:
        parse_dts(dts, 0)
    if not names:
        raise ValueError("TR5 trial TypeScript unstable export set is empty")
    _G4_UNSTABLE_CACHE = names
    return names


def _g4_named_files(test: unittest.TestCase, row: dict[str, Any]) -> list[str]:
    """List the existing repo-relative files named by one row.

    Args:
        test: The calling test case.
        row: The TR4 regression row.

    Returns:
        The sorted named files that exist at the TR5 base.
    """
    try:
        base_sha = _tr5_base_sha(test)
    except AssertionError:
        raise
    workspace = str(row.get("workspace", ""))
    items = row.get("diff", [])
    assert isinstance(items, list)
    named: set[str] = set()
    for item in items:
        if not isinstance(item, list) or not item:
            continue
        rel = str(item[0])
        for candidate in (workspace + "/" + rel, rel):
            code, _ = _run_git(["cat-file", "-e", f"{base_sha}:{candidate}"])
            if code == 0:
                named.add(candidate)
                break
    return sorted(named)


def _g4_import_closure(base_sha: str, seeds: list[str]) -> set[str]:
    """Follow relative imports from seed files at base.

    Args:
        base_sha: The base commit.
        seeds: The repo-relative seed files.

    Returns:
        The seed files plus every transitively reachable file through
        relative `from`, `require`, or dynamic `import` edges that
        resolve to a tracked base file.
    """
    rel = re.compile(
        r"from\s+['\"](\.[^'\"]+)['\"]"
        r"|require\s*\(\s*['\"](\.[^'\"]+)['\"]\s*\)"
        r"|import\s*\(\s*['\"](\.[^'\"]+)['\"]\s*\)"
    )
    seen: set[str] = set()
    stack = list(seeds)
    guard = 0
    while stack and guard < 10000:
        guard += 1
        current = stack.pop()
        if current in seen:
            continue
        seen.add(current)
        text = _g4_base_text_cached(base_sha, current)
        if text is None:
            continue
        parent = posixpath.dirname(current)
        for match in rel.finditer(text):
            spec = match.group(1) or match.group(2) or match.group(3)
            assert isinstance(spec, str)
            raw = posixpath.normpath(posixpath.join(parent, spec))
            candidates = [raw + ext for ext in (".ts", ".tsx", ".mts", ".cts")]
            candidates += [raw + "/index.ts", raw + "/index.tsx"]
            if raw.endswith(".js"):
                candidates.append(raw[:-3] + ".ts")
            for candidate in candidates:
                if candidate not in seen and _g4_base_text_cached(base_sha, candidate) is not None:
                    stack.append(candidate)
                    break
    return seen


def _g4_expected_consumers(
    test: unittest.TestCase, base_sha: str, row: dict[str, Any]
) -> list[str]:
    """Recompute the exact consumer files for one row.

    Args:
        test: The calling test case.
        base_sha: The base commit.
        row: The TR4 regression row (or late triple holder).

    Returns:
        The sorted seed files and their relative-import closure that
        import the TypeScript API at base.
    """
    named = _g4_named_files(test, row)
    reachable = _g4_import_closure(base_sha, named)
    consumers = [
        path
        for path in reachable
        if (text := _g4_base_text_cached(base_sha, path)) is not None
        and _g4_text_imports_typescript(text)
    ]
    return sorted(consumers)


def _g4_expected_rows(test: unittest.TestCase) -> list[tuple[str, str]]:
    """Recompute the G4 rows from the frozen TR4 record.

    Args:
        test: The calling test case.

    Returns:
        The sorted `(workspace, kind)` pairs with cause `js-api-consumer`.
    """
    record = _load_tr4_json(test, REGRESSIONS_REL, "regressions.json")
    rows = record.get("rows")
    if not isinstance(rows, list) or not rows:
        test.fail("TR4 regressions.json holds no rows")
        return []
    assert isinstance(rows, list)
    pairs = sorted(
        {
            (str(row.get("workspace")), str(row.get("kind")))
            for row in rows
            if isinstance(row, dict)
            and row.get("class") == "regression"
            and row.get("cause_class") == G4_CAUSE_CLASS
        }
    )
    if not pairs:
        test.fail("TR4 regressions.json names no js-api-consumer regression row")
    return pairs


def _g4_expected_items(test: unittest.TestCase) -> dict[tuple[str, str], set[tuple[Any, ...]]]:
    """Map each G4 row to its frozen diff item set.

    Args:
        test: The calling test case.

    Returns:
        `(workspace, kind)` to the set of diff items as tuples. A types
        row holds `[file, line, code]` triples. A tests row holds
        `[file, name]` pairs.
    """
    record = _load_tr4_json(test, REGRESSIONS_REL, "regressions.json")
    rows = record.get("rows")
    assert isinstance(rows, list)
    out: dict[tuple[str, str], set[tuple[Any, ...]]] = {}
    for row in rows:
        if (
            not isinstance(row, dict)
            or row.get("class") != "regression"
            or row.get("cause_class") != G4_CAUSE_CLASS
        ):
            continue
        key = (str(row.get("workspace")), str(row.get("kind")))
        diff = row.get("diff", [])
        if not isinstance(diff, list) or not diff:
            test.fail(f"TR4 js-api-consumer row for {key} holds no diff items")
            return {}
        out[key] = {tuple(item) for item in diff}
    if not out:
        test.fail("TR4 regressions.json holds no js-api-consumer diff set")
    return out


def _g4_late_sets(test: unittest.TestCase) -> dict[str, set[tuple[Any, ...]]]:
    """Recompute the JA-1 late triple sets from the TR5 record.

    Args:
        test: The calling test case.

    Returns:
        Workspace to its late triple set. Only `pm-decision` rows that
        cite JA-1 count. The G2 accounts and marketing sets carry the
        js-api-consumer triples that the G2 reruns unmasked.
    """
    record = _load_fixes(test)
    late = record.get("late_regressions", [])
    if not isinstance(late, list) or not late:
        test.fail("TR5 fixes.json holds no late_regressions sets")
        return {}
    assert isinstance(late, list)
    out: dict[str, set[tuple[Any, ...]]] = {}
    for item in late:
        if not isinstance(item, dict):
            test.fail("TR5 late_regressions holds a row that is not a mapping")
            return {}
        if item.get("group") != "G2" or item.get("status") != "pm-decision":
            continue
        if G4_DECISION_REF not in json.dumps(item):
            continue
        triples = item.get("triples", [])
        if not isinstance(triples, list) or not triples:
            test.fail(f"TR5 late_regressions entry for {item.get('workspace')} holds no triples")
            return {}
        out[str(item.get("workspace"))] = {tuple(triple) for triple in triples}
    if not out:
        test.fail("TR5 fixes.json holds no JA-1 late_regressions set")
    return out


def _g4_base_text(base_sha: str, path: str) -> str | None:
    """Read a tracked file at the TR5 base, or None when missing.

    Args:
        base_sha: The base commit.
        path: The repository-relative path.

    Returns:
        The file text, or None when the base has no such file.
    """
    code, out = _run_git(["show", f"{base_sha}:{path}"])
    if code != 0:
        return None
    return out


def _g4_base_manifest_deps(base_sha: str, workspace: str) -> list[str]:
    """List the declared dependency names of a workspace at base.

    Args:
        base_sha: The base commit.
        workspace: The workspace folder.

    Returns:
        The dependency, devDependency, and peerDependency names.
    """
    text = _g4_base_text(base_sha, f"{workspace}/package.json")
    if text is None:
        return []
    try:
        manifest = json.loads(text)
    except json.JSONDecodeError:
        return []
    names: list[str] = []
    for section in ("dependencies", "devDependencies", "peerDependencies"):
        section_map = manifest.get(section, {})
        if isinstance(section_map, dict):
            names.extend(str(name) for name in section_map)
    return names


def _g4_lock_count(base_sha: str, candidate: str) -> int:
    """Count a candidate string in the base lockfile with `rg -c -F`.

    Args:
        base_sha: The base commit.
        candidate: The fixed-string candidate name.

    Returns:
        The match count. `rg` exit 1 means zero matches.

    Raises:
        ValueError: When `rg` exits 2, which is a failed detector.
    """
    show = subprocess.run(
        ["git", "-C", str(ROLE_WT), "show", f"{base_sha}:pnpm-lock.yaml"],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if show.returncode != 0:
        raise ValueError("TR5 base lockfile is unreadable")
    proc = subprocess.run(
        ["rg", "-c", "-F", "--", candidate],
        input=show.stdout,
        capture_output=True,
        text=True,
        timeout=60,
    )
    if proc.returncode == 1:
        return 0
    if proc.returncode == 2:
        raise ValueError(f"TR5 rg detector failed for candidate {candidate}")
    try:
        return int(proc.stdout.strip().splitlines()[0])
    except (IndexError, ValueError):
        raise ValueError(f"TR5 rg count for candidate {candidate} is not an integer")


def _g4_entries(record: dict[str, Any]) -> list[dict[str, Any]]:
    """Collect the group-G4 entries of the TR5 record.

    Args:
        record: The parsed `fixes.json` record.

    Returns:
        The entries with `group` equal to `G4`.
    """
    entries = record.get("entries", [])
    assert isinstance(entries, list)
    return [
        entry
        for entry in entries
        if isinstance(entry, dict) and entry.get("group") == G4_GROUP_ID
    ]


def _g4_read_decision() -> str | None:
    """Read the G4 decision file from its strategy path or the fallback.

    The strategy names the file under the trial folder. The G3 ai
    decision sits beside it under `evidence/phase3/pm-decisions/`. Both
    paths stay inside this track, so either one counts.

    Returns:
        The decision text, or None when neither path exists.
    """
    for rel in (G4_DECISION_REL, G4_DECISION_ALT_REL):
        text = _read_text(TRACK_DIR / rel)
        if text is not None:
            return text
    return None


def _g4_entry_problems(
    entry: dict[str, Any],
    expected_pairs: list[tuple[str, str]],
    extra_pairs: list[tuple[str, str]] = [],
) -> list[str]:
    """List shape defects of one G4 entry.

    Args:
        entry: The `fixes.json` G4 entry.
        expected_pairs: The recomputed js-api-consumer rows.
        extra_pairs: The late `(workspace, "types")` keys, which have
            no regression row but carry a JA-1 late triple set.

    Returns:
        One message per defect: an unknown row, a non-decision status,
        a missing JA-1 reference, a missing decision file, a missing
        `consumers` list, a missing candidate, a missing owner, an
        empty cover set, or a `none-yet` candidate without a reason.
    """
    problems: list[str] = []
    key = (str(entry.get("workspace", "?")), str(entry.get("kind", "?")))
    if key not in expected_pairs and key not in extra_pairs:
        problems.append(f"G4 entry for {key} names no js-api-consumer row")
    if entry.get("status") != "pm-decision":
        problems.append(f"G4 entry for {key} is not a pm-decision row")
    if G4_DECISION_REF not in json.dumps(entry):
        problems.append(f"G4 entry for {key} cites no {G4_DECISION_REF} reference")
    decision_file = entry.get("decision_file", "")
    if not isinstance(decision_file, str) or not decision_file.endswith(G4_DECISION_SHORT):
        problems.append(f"G4 entry for {key} names no {G4_DECISION_SHORT} file")
    consumers = entry.get("consumers", None)
    if not isinstance(consumers, list):
        problems.append(f"G4 entry for {key} names no consumers list")
    elif not consumers and not entry.get("indirect_via", ""):
        problems.append(f"G4 entry for {key} names no consumer and no indirect_via")
    candidate = entry.get("candidate", "")
    if not candidate:
        problems.append(f"G4 entry for {key} names no candidate replacement")
    if candidate == "none-yet":
        reason = entry.get("reason", "")
        if not isinstance(reason, str) or not reason.strip():
            problems.append(f"G4 entry for {key} names none-yet with no reason")
    owner = entry.get("owner", "")
    if not isinstance(owner, str) or not all(mark in owner for mark in G4_OWNER_MARKS):
        problems.append(f"G4 entry for {key} names no TR7 / Phase 5 owner")
    covers = entry.get("covers", [])
    if not isinstance(covers, list) or not covers:
        problems.append(f"G4 entry for {key} covers no triple set")
    return problems


def _g4_normalize_consumers(entry: dict[str, Any]) -> list[dict[str, Any]]:
    """Collect the consumer mappings of one G4 entry.

    Args:
        entry: The `fixes.json` G4 entry or decision row.

    Returns:
        The `consumers` list items that are mappings. When the entry
        still uses the legacy singular `consumer` shape, that consumer
        maps to one item with the entry-level members, so the content
        rules judge the delivered records too.
    """
    consumers = entry.get("consumers", None)
    if isinstance(consumers, list):
        return [item for item in consumers if isinstance(item, dict)]
    legacy = entry.get("consumer", None)
    if isinstance(legacy, dict) and legacy.get("file"):
        return [
            {
                "file": legacy.get("file"),
                "api_members": entry.get("api_members", []),
                "indirect_via": legacy.get("indirect_via", ""),
            }
        ]
    return []


def _g4_effective_candidate(consumer: dict[str, Any], entry: dict[str, Any]) -> Any:
    """Read the candidate that governs one consumer.

    Args:
        consumer: The consumer mapping, with an optional override.
        entry: The entry holding the default candidate.

    Returns:
        The consumer override, or the entry candidate.
    """
    override = consumer.get("candidate", "")
    if isinstance(override, str) and override:
        return override
    return entry.get("candidate", "")


def _g4_consumer_problems(
    consumer: dict[str, Any],
    entry: dict[str, Any],
    base_sha: str,
    vocab: set[str],
    unstable: set[str] | None,
    lock_counts: dict[str, int],
    key: tuple[str, str],
) -> list[str]:
    """List defects of one G4 consumer.

    Args:
        consumer: The consumer mapping with `file` and `api_members`.
        entry: The entry holding the default candidate and reason.
        base_sha: The base commit.
        vocab: The recomputed 5.9 API vocabulary.
        unstable: The recomputed 7.0.2 unstable export set, or None
            when no consumer needs it.
        lock_counts: The recomputed lockfile counts per candidate.
        key: The `(workspace, kind)` entry key.

    Returns:
        One message per defect: a missing or unreadable file, a file
        with no TypeScript import, members that differ from the base
        source, a bogus candidate, a lock-flag lie, an AST-only parser
        on a compiler-host consumer, an unstable candidate for an
        unexported member, or a `none-yet` without a reason.
    """
    problems: list[str] = []
    recorded_file = consumer.get("file", "")
    if not isinstance(recorded_file, str) or not recorded_file:
        return [f"G4 entry for {key} names a consumer with no file"]
    source_text = _g4_base_text_cached(base_sha, recorded_file)
    if source_text is None:
        return [f"G4 consumer {recorded_file} is missing at the TR5 base"]
    if not _g4_text_imports_typescript(source_text):
        return [f"G4 consumer {recorded_file} has no TypeScript import"]
    recorded = consumer.get("api_members", None)
    if not isinstance(recorded, list):
        problems.append(f"G4 consumer {recorded_file} records no api_members list")
    elif sorted(str(member) for member in recorded) != _g4_source_members(source_text, vocab):
        problems.append(f"G4 consumer {recorded_file} api_members differ from the base source")
    candidate = _g4_effective_candidate(consumer, entry)
    if candidate not in G4_CANDIDATES:
        return problems + [f"G4 consumer {recorded_file} candidate is outside the closed set"]
    assert isinstance(candidate, str)
    members = _g4_source_members(source_text, vocab)
    if candidate in G4_AST_ONLY_CANDIDATES and any(
        member in G4_HOST_MEMBERS for member in members
    ):
        bad = sorted(member for member in members if member in G4_HOST_MEMBERS)
        problems.append(
            f"G4 consumer {recorded_file} names an AST-only parser "
            f"for a compiler-host consumer ({bad[0]})"
        )
    if candidate == "typescript/unstable":
        if unstable is None:
            problems.append(f"G4 consumer {recorded_file} unstable exports are unverified")
        else:
            missing = sorted(member for member in members if member not in unstable)
            if missing:
                problems.append(
                    f"G4 consumer {recorded_file} uses {missing[0]}, "
                    "which 7.0.2 exports nowhere under unstable/*"
                )
    if candidate == "none-yet":
        reason = consumer.get("reason", "") or entry.get("reason", "")
        if not isinstance(reason, str) or not reason.strip():
            problems.append(f"G4 consumer {recorded_file} names none-yet with no reason")
    return problems


def _g4_covers_problems(
    covers: Any, allowed: set[tuple[Any, ...]], key: tuple[str, str]
) -> list[str]:
    """List cover-set defects of one G4 entry.

    Args:
        covers: The recorded cover items.
        allowed: The row diff items plus the late triple set.
        key: The `(workspace, kind)` entry key.

    Returns:
        One message per cover item outside the allowed set. A triple
        from another cause class fails here.
    """
    problems: list[str] = []
    if not isinstance(covers, list):
        return [f"G4 entry for {key} covers no list"]
    for item in covers:
        if tuple(item) not in allowed:
            problems.append(f"G4 entry for {key} covers an unknown triple {tuple(item)}")
    return problems


def _g4_coverage_problems(
    by_key: dict[tuple[str, str], set[tuple[Any, ...]]],
    expected_map: dict[tuple[str, str], set[tuple[Any, ...]]],
) -> list[str]:
    """List union-coverage defects across the G4 entries.

    Args:
        by_key: The recorded cover union per entry key.
        expected_map: The recomputed item set per row.

    Returns:
        One message per row whose recorded union differs from the
        recomputed set, and one per entry key with no row.
    """
    problems: list[str] = []
    for key, expected in expected_map.items():
        recorded = by_key.get(key, set())
        if recorded != expected:
            missing = sorted(expected - recorded)
            extra = sorted(recorded - expected)
            problems.append(
                f"G4 cover union for {key} differs from its row: "
                f"missing={missing[:3]} extra={extra[:3]}"
            )
    for key in by_key:
        if key not in expected_map:
            problems.append(f"G4 entry for {key} covers a row that does not exist")
    return problems


def _g4_consumer_set_problems(
    recorded_files: list[str],
    expected_files: list[str],
    key: tuple[str, str],
) -> list[str]:
    """List consumer-set defects of one G4 entry.

    Args:
        recorded_files: The recorded consumer files.
        expected_files: The recomputed closure files that import the
            TypeScript API at base.
        key: The `(workspace, kind)` entry key.

    Returns:
        One message per omission of a recomputed consumer and one per
        recorded file outside the recomputed set. The recorded set must
        equal the recomputed set exactly: no subset and no unrelated
        files.
    """
    problems: list[str] = []
    for path in expected_files:
        if path not in recorded_files:
            problems.append(f"G4 entry for {key} omits consumer {path}")
    for path in recorded_files:
        if path not in expected_files:
            problems.append(f"G4 entry for {key} names unrelated consumer {path}")
    return problems


def _g4_workspace_imports_ts(base_sha: str, workspace: str) -> bool:
    """Decide whether a workspace imports the TypeScript API at base.

    Args:
        base_sha: The base commit.
        workspace: The workspace folder.

    Returns:
        True when any tracked file under the folder imports `typescript`.
    """
    code, out = _run_git(
        [
            "grep",
            "-l",
            "-E",
            "-e",
            "import[^;]*['\"]typescript['\"]",
            "-e",
            "from ['\"]typescript['\"]",
            "-e",
            "require\\(['\"]typescript['\"]\\)",
            "-e",
            "import\\(['\"]typescript['\"]\\)",
            base_sha,
            "--",
            workspace,
        ]
    )
    if code == 1:
        return False
    if code != 0:
        raise ValueError(f"TR5 base typescript-import scan failed for {workspace}")
    return bool([line for line in out.splitlines() if line.strip()])


def _g4_names_importer(
    indirect: str, workspace: str, base_sha: str, manifest_deps: list[str]
) -> bool:
    """Decide whether an indirect value names an importing package or file.

    Args:
        indirect: The recorded `indirect_via` value.
        workspace: The row workspace that records it.
        base_sha: The base commit.
        manifest_deps: The declared dependency names of the row workspace.

    Returns:
        True when the value resolves to a base file that imports the
        TypeScript API, names a declared workspace dependency whose
        workspace imports the API at base, or names an installed
        package whose files import the API.
    """
    candidates = [indirect, posixpath.normpath(posixpath.join(workspace, indirect))]
    for candidate in candidates:
        code, _ = _run_git(["cat-file", "-e", f"{base_sha}:{candidate}"])
        if code != 0:
            continue
        text = _g4_base_text_cached(base_sha, candidate)
        if text is not None and _g4_text_imports_typescript(text):
            return True
    if indirect in manifest_deps:
        for root in ("packages", "apps"):
            code, out = _run_git(["ls-tree", "-r", "--name-only", base_sha, root])
            if code != 0:
                continue
            for line in out.splitlines():
                if not line.strip().endswith("package.json"):
                    continue
                manifest_text = _g4_base_text_cached(base_sha, line.strip())
                if manifest_text is None:
                    continue
                try:
                    manifest = json.loads(manifest_text)
                except json.JSONDecodeError:
                    continue
                if not isinstance(manifest, dict) or manifest.get("name") != indirect:
                    continue
                dep_dir = posixpath.dirname(line.strip())
                try:
                    if _g4_workspace_imports_ts(base_sha, dep_dir):
                        return True
                except ValueError:
                    continue
    package_dir = REPO_ROOT / "node_modules" / indirect
    if package_dir.is_dir():
        try:
            proc = subprocess.run(
                ["rg", "-l", "-F", "--no-ignore",
                 "--glob", "*.js", "--glob", "*.cjs",
                 "--glob", "*.mjs", "--glob", "*.d.ts",
                 "-e", "from \"typescript\"", "-e", "from 'typescript'",
                 "-e", "require(\"typescript\")", "-e", "require('typescript')",
                 "--", str(package_dir)],
                capture_output=True,
                text=True,
                timeout=120,
            )
        except OSError:
            return False
        if proc.returncode == 0 and proc.stdout.strip():
            return True
        if proc.returncode not in (0, 1):
            raise ValueError(f"TR5 rg detector failed for indirect package {indirect}")
    return False


def _g4_indirect_problems(
    entry: dict[str, Any],
    workspace: str,
    base_sha: str,
    log_texts: list[str],
    manifest_deps: list[str],
    key: tuple[str, str],
) -> list[str]:
    """List indirect-routing defects of a consumer-free G4 entry.

    Args:
        entry: The G4 entry with an empty consumers list.
        workspace: The row workspace that records the entry.
        base_sha: The base commit.
        log_texts: The row raw-log texts.
        manifest_deps: The declared dependency names of the row workspace.
        key: The `(workspace, kind)` entry key.

    Returns:
        One message when the entry names no `indirect_via`, when the
        value is neither a raw-log line nor a declared dependency, or
        when it names no importing package or file.
    """
    indirect = entry.get("indirect_via", "")
    if not isinstance(indirect, str) or not indirect:
        return [f"G4 entry for {key} names no consumer and no indirect_via"]
    if indirect not in manifest_deps and not any(
        indirect in log_text for log_text in log_texts
    ):
        return [
            f"G4 entry for {key} indirect_via is neither a raw-log line "
            "nor a declared dependency"
        ]
    try:
        names_importer = _g4_names_importer(indirect, workspace, base_sha, manifest_deps)
    except ValueError as exc:
        return [str(exc)]
    if not names_importer:
        return [f"G4 entry for {key} indirect_via names no importing package or file"]
    return []


def _g4_cover_code_problems(
    covers: Any, allowed_codes: set[str] | None, key: tuple[str, str]
) -> list[str]:
    """List cover-code defects of one G4 entry.

    Args:
        covers: The recorded cover items.
        allowed_codes: The diagnostic codes of the row diff or late
            set, or None for pair rows without codes.
        key: The `(workspace, kind)` entry key.

    Returns:
        One message per cover triple whose code is malformed or
        outside the row set. An unrelated code such as TS9999 fails.
    """
    problems: list[str] = []
    if allowed_codes is None:
        return problems
    if not isinstance(covers, list):
        return [f"G4 entry for {key} covers no list"]
    for item in covers:
        if not isinstance(item, list) or len(item) != 3:
            problems.append(f"G4 entry for {key} covers a malformed triple {item}")
            continue
        code = str(item[2])
        if not re.fullmatch(r"TS\d+", code) or code not in allowed_codes:
            problems.append(f"G4 entry for {key} covers an unrelated triple code {code}")
    return problems


def _g4_row_fixes_problems(
    row: dict[str, Any], entry: dict[str, Any], key: tuple[str, str]
) -> list[str]:
    """List decision-row defects against one fixes.json G4 entry.

    Args:
        row: The decision `pm-decision-rows` fence row.
        entry: The `fixes.json` G4 entry.
        key: The `(workspace, kind)` entry key.

    Returns:
        One message per difference in consumers, members, candidate,
        reason, owner, or triple set between the row and the entry.
    """
    problems: list[str] = []
    row_consumers = _g4_normalize_consumers(row)
    entry_consumers = _g4_normalize_consumers(entry)

    def shape(items: list[dict[str, Any]]) -> set[tuple[str, tuple[str, ...], str, str]]:
        out: set[tuple[str, tuple[str, ...], str, str]] = set()
        for item in items:
            members = item.get("api_members", [])
            members_key = tuple(sorted(str(m) for m in members)) if isinstance(members, list) else ()
            out.add(
                (
                    str(item.get("file", "?")),
                    members_key,
                    str(item.get("candidate", "") or ""),
                    str(item.get("reason", "") or ""),
                )
            )
        return out

    if shape(row_consumers) != shape(entry_consumers):
        problems.append(f"G4 decision row for {key} differs from fixes.json consumers")
    if str(row.get("candidate", "")) != str(entry.get("candidate", "")):
        problems.append(f"G4 decision row for {key} differs from fixes.json candidate")
    if str(row.get("owner", "")) != str(entry.get("owner", "")):
        problems.append(f"G4 decision row for {key} differs from fixes.json owner")
    if str(row.get("reason", "") or "") != str(entry.get("reason", "") or ""):
        problems.append(f"G4 decision row for {key} differs from fixes.json reason")
    if str(row.get("indirect_via", "") or "") != str(entry.get("indirect_via", "") or ""):
        problems.append(f"G4 decision row for {key} differs from fixes.json indirect_via")
    row_covers = row.get("covers", [])
    entry_covers = entry.get("covers", [])
    if not isinstance(row_covers, list) or not isinstance(entry_covers, list):
        problems.append(f"G4 decision row for {key} covers no list")
    elif {tuple(item) for item in row_covers} != {tuple(item) for item in entry_covers}:
        problems.append(f"G4 decision row for {key} differs from fixes.json triple set")
    return problems


def _g4_lock_flag_problems(
    candidate: Any,
    in_lockfile: Any,
    lock_count: int | None,
    key: tuple[str, str],
) -> list[str]:
    """List lockfile-flag defects of one G4 candidate.

    Args:
        candidate: The recorded candidate replacement.
        in_lockfile: The recorded lockfile flag.
        lock_count: The recomputed `rg -c -F` count at base.
        key: The `(workspace, kind)` entry key.

    Returns:
        One message when the candidate is outside the closed set or
        the recorded flag differs from the recomputed count.
    """
    problems: list[str] = []
    if candidate not in G4_CANDIDATES:
        return [f"G4 entry for {key} candidate is outside the closed set"]
    if lock_count is None:
        return [f"G4 entry for {key} lockfile count is missing"]
    if not isinstance(in_lockfile, bool) or in_lockfile != (lock_count > 0):
        problems.append(f"G4 entry for {key} in_lockfile differs from the lockfile count")
    return problems


def _g4_decision_problems(
    decision_text: str,
    entry_keys: list[tuple[str, str]],
    empty_ok_keys: list[tuple[str, str]],
) -> list[str]:
    """List completeness defects of the G4 decision file.

    Args:
        decision_text: The decision file text.
        entry_keys: The `(workspace, kind)` keys of the G4 entries.
        empty_ok_keys: The keys whose recomputed consumer set is
            empty. Only those rows may list empty `consumers`, and
            only with a non-empty `indirect_via`.

    Returns:
        One message per defect: a missing Question, Options, or Default
        section, fewer than three labeled options, a missing or
        unparsable `pm-decision-rows` fence, a fence whose rows miss an
        entry key, or a row without a consumers list, candidate, owner,
        or triple set.
    """
    problems: list[str] = []
    for section in ("Question", "Options", "Default"):
        if section not in decision_text:
            problems.append(f"G4 decision file holds no {section} section")
    option_ids = set(G4_OPTION_RE.findall(decision_text))
    if len(option_ids) < 3:
        problems.append("G4 decision file holds fewer than three labeled options")
    match = G4_ROWS_FENCE_RE.search(decision_text)
    if match is None:
        problems.append("G4 decision file holds no pm-decision-rows fence")
        return problems
    try:
        rows = json.loads(match.group(1))
    except json.JSONDecodeError as exc:
        return [f"G4 pm-decision-rows fence does not parse: {exc}"]
    if not isinstance(rows, list) or not rows:
        return ["G4 pm-decision-rows fence holds no rows"]
    row_keys = [
        (str(row.get("workspace", "?")), str(row.get("kind", "?")))
        for row in rows
        if isinstance(row, dict)
    ]
    for key in entry_keys:
        if key not in row_keys:
            problems.append(f"G4 decision rows miss the entry for {key}")
    for key in row_keys:
        if key not in entry_keys:
            problems.append(f"G4 decision rows hold an entry for no row {key}")
    for row in rows:
        if not isinstance(row, dict):
            problems.append("G4 decision rows hold a row that is not a mapping")
            continue
        row_key = (str(row.get("workspace", "?")), str(row.get("kind", "?")))
        consumers = row.get("consumers", None)
        if not isinstance(consumers, list):
            problems.append(f"G4 decision row for {row_key} names no consumers list")
            continue
        if not consumers:
            if row_key not in empty_ok_keys:
                problems.append(
                    f"G4 decision row for {row_key} names empty consumers for a direct row"
                )
            elif not isinstance(row.get("indirect_via", ""), str) or not row.get("indirect_via", ""):
                problems.append(
                    f"G4 decision row for {row_key} names empty consumers with no indirect_via"
                )
        else:
            for consumer in consumers:
                if not isinstance(consumer, dict) or not consumer.get("file"):
                    problems.append(f"G4 decision row for {row_key} names a consumer with no file")
                    continue
                members = consumer.get("api_members", None)
                if not isinstance(members, list):
                    problems.append(
                        f"G4 decision row for {row_key} records no api_members list "
                        f"for {consumer.get('file')}"
                    )
        if not row.get("candidate"):
            problems.append(f"G4 decision row for {row_key} names no candidate")
        if row.get("candidate") == "none-yet":
            reason = row.get("reason", "")
            if not isinstance(reason, str) or not reason.strip():
                problems.append(f"G4 decision row for {row_key} names none-yet with no reason")
        owner = row.get("owner", "")
        if not isinstance(owner, str) or not all(mark in owner for mark in G4_OWNER_MARKS):
            problems.append(f"G4 decision row for {row_key} names no TR7 / Phase 5 owner")
        covers = row.get("covers", [])
        if not isinstance(covers, list) or not covers:
            problems.append(f"G4 decision row for {row_key} covers no triple set")
    return problems


def _g4_default_problems(decision_text: str) -> list[str]:
    """List default defects of the G4 decision file.

    Args:
        decision_text: The decision file text.

    Returns:
        One message per defect: no `Default:` line for option A, a
        default for another option, a `tsrs` proposal, or an option B
        block that does not reject the second compiler.
    """
    problems: list[str] = []
    if G4_DEFAULT_RE.search(decision_text) is None:
        problems.append("G4 decision Default line names no option A")
    if G4_WRONG_DEFAULT_RE.search(decision_text) is not None:
        problems.append("G4 decision defaults to an option other than A")
    if "tsrs" in decision_text.lower():
        problems.append("G4 decision offers a tsrs path")
    headers = [(match.group(1), match.start()) for match in G4_OPTION_RE.finditer(decision_text)]
    blocks: dict[str, str] = {}
    for index, (option_id, start) in enumerate(headers):
        end = headers[index + 1][1] if index + 1 < len(headers) else len(decision_text)
        blocks[option_id] = decision_text[start:end].lower()
    if "B" not in blocks:
        problems.append("G4 decision holds no option B")
    elif not any(mark in blocks["B"] for mark in G4_REJECT_MARKS):
        problems.append("G4 decision option B does not reject the second compiler")
    return problems


def _g4_late_problems(
    by_key: dict[tuple[str, str], dict[str, Any]],
    late_map: dict[str, set[tuple[Any, ...]]],
) -> list[str]:
    """List late-set coverage defects of the G4 entries.

    Args:
        by_key: The G4 entries per `(workspace, kind)` key.
        late_map: The recomputed JA-1 late triple set per workspace.

    Returns:
        One message per late workspace without a types entry, without
        a decision status, or whose recorded covers differ from the
        recomputed late triple set.
    """
    problems: list[str] = []
    for workspace, triples in late_map.items():
        key = (workspace, "types")
        entry = by_key.get(key)
        if entry is None:
            problems.append(f"G4 holds no entry for the late set of {workspace}")
            continue
        if entry.get("status") != "pm-decision":
            problems.append(f"G4 late entry for {workspace} is not a pm-decision row")
        covers = entry.get("covers", [])
        recorded = {tuple(item) for item in covers} if isinstance(covers, list) else set()
        if recorded != triples:
            problems.append(f"G4 late entry for {workspace} covers no exact late triple set")
    return problems


def _g4_codechange_problems(entries: list[dict[str, Any]]) -> list[str]:
    """List code-change defects of the G4 round.

    Args:
        entries: The G4 entries of the TR5 record.

    Returns:
        One message per entry with a fix path. The G4 round records a
        decision and changes no code: no patch, no manifest, no
        tsconfig, and no source edit.
    """
    problems: list[str] = []
    if not entries:
        return ["TR5 fixes.json holds no group-G4 entries"]
    for entry in entries:
        key = (str(entry.get("workspace", "?")), str(entry.get("kind", "?")))
        fix_paths = entry.get("fix_paths", [])
        if fix_paths:
            problems.append(f"G4 entry for {key} lists a fix path")
    return problems


class P3TrialFixG4Tests(unittest.TestCase):
    """TR5 round R10: the `js-api-consumer` decision (JA-1, option A)."""

    GROUP = G4_GROUP_ID
    CAUSE = G4_CAUSE_CLASS

    def _g4_round_context(self) -> Any:
        """Load the G4 round records and recomputed base data.

        Args:
            None.

        Returns:
            The expected pairs, fixes record, G4 entries, late sets,
            base sha, and 5.9 vocabulary, or fails the calling test.
        """
        expected = _g4_expected_rows(self)
        record = _load_fixes(self)
        entries = _g4_entries(record)
        if not entries:
            self.fail("TR5 fixes.json holds no group-G4 entries")
            return None
        late_map = _g4_late_sets(self)
        base_sha = _tr5_base_sha(self)
        try:
            vocab = _g4_ts_vocab()
        except ValueError as exc:
            self.fail(str(exc))
            return None
        assert isinstance(vocab, set)
        return expected, record, entries, late_map, base_sha, vocab

    def _g4_consumer_map(
        self, base_sha: str, rows_by_key: dict[tuple[str, str], dict[str, Any]], late_map: dict[str, set[tuple[Any, ...]]]
    ) -> dict[tuple[str, str], list[str]]:
        """Recompute the exact consumer files per G4 key.

        Args:
            base_sha: The base commit.
            rows_by_key: The TR4 regression rows per key.
            late_map: The recomputed late triple sets.

        Returns:
            The closure consumer files per `(workspace, kind)` key.
        """
        out: dict[tuple[str, str], list[str]] = {}
        for key, row in rows_by_key.items():
            out[key] = _g4_expected_consumers(self, base_sha, row)
        for workspace, triples in late_map.items():
            out[(workspace, "types")] = _g4_expected_consumers(
                self, base_sha, {"workspace": workspace, "diff": [list(t) for t in triples]}
            )
        return out

    def test_rows_equal_class(self) -> None:
        """Each js-api-consumer row has one pm-decision G4 entry."""
        context = self._g4_round_context()
        assert context is not None
        expected, record, entries, late_map, base_sha, _vocab = context
        extra = [(workspace, "types") for workspace in late_map]
        for entry in entries:
            assert isinstance(entry, dict)
            for problem in _g4_entry_problems(entry, expected, extra):
                self.fail(problem)
                return
        by_key: dict[tuple[str, str], set[tuple[Any, ...]]] = {}
        for entry in entries:
            key = (str(entry.get("workspace")), str(entry.get("kind")))
            if key in by_key:
                self.fail(f"TR5 G4 entry for {key} is doubled")
                return
            covers = entry.get("covers", [])
            assert isinstance(covers, list)
            by_key[key] = {tuple(item) for item in covers}
        expected_map = _g4_expected_items(self)
        for workspace, triples in late_map.items():
            key = (workspace, "types")
            if key in expected_map:
                continue
            expected_map[key] = triples
        for problem in _g4_coverage_problems(by_key, expected_map):
            self.fail(problem)

    def test_late_sets_covered(self) -> None:
        """The G2 JA-1 late sets have exact-cover G4 entries."""
        context = self._g4_round_context()
        assert context is not None
        _expected, _record, entries, late_map, _base, _vocab = context
        by_key = {
            (str(entry.get("workspace")), str(entry.get("kind"))): entry
            for entry in entries
            if isinstance(entry, dict)
        }
        for problem in _g4_late_problems(by_key, late_map):
            self.fail(problem)

    def test_decision_file_complete(self) -> None:
        """The decision file mirrors every G4 entry exactly."""
        context = self._g4_round_context()
        assert context is not None
        expected, record, entries, late_map, base_sha, _vocab = context
        del record
        decision_text = _g4_read_decision()
        if decision_text is None:
            self.fail(f"TR5 {G4_DECISION_REL} is missing")
            return
        entry_keys = [
            (str(entry.get("workspace")), str(entry.get("kind")))
            for entry in entries
            if isinstance(entry, dict)
        ]
        rows = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json").get("rows", [])
        assert isinstance(rows, list)
        rows_by_key = {
            (str(row.get("workspace")), str(row.get("kind"))): row
            for row in rows
            if isinstance(row, dict)
            and row.get("class") == "regression"
            and row.get("cause_class") == G4_CAUSE_CLASS
        }
        consumer_map = self._g4_consumer_map(base_sha, rows_by_key, late_map)
        empty_ok = sorted(key for key, files in consumer_map.items() if not files)
        for problem in _g4_decision_problems(decision_text, entry_keys, empty_ok):
            self.fail(problem)
            return
        match = G4_ROWS_FENCE_RE.search(decision_text)
        assert match is not None
        rows = json.loads(match.group(1))
        assert isinstance(rows, list)
        by_key = {
            (str(entry.get("workspace")), str(entry.get("kind"))): entry
            for entry in entries
            if isinstance(entry, dict)
        }
        for row in rows:
            assert isinstance(row, dict)
            key = (str(row.get("workspace")), str(row.get("kind")))
            entry = by_key.get(key)
            if entry is None:
                self.fail(f"G4 decision row for {key} matches no fixes.json entry")
                return
            for problem in _g4_row_fixes_problems(row, entry, key):
                self.fail(problem)
                return

    def test_consumers_recomputed(self) -> None:
        """Each entry lists exactly the recomputed consumer files."""
        context = self._g4_round_context()
        assert context is not None
        expected, record, entries, late_map, base_sha, _vocab = context
        del record
        rows = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json").get("rows", [])
        assert isinstance(rows, list)
        rows_by_key = {
            (str(row.get("workspace")), str(row.get("kind"))): row
            for row in rows
            if isinstance(row, dict)
            and row.get("class") == "regression"
            and row.get("cause_class") == G4_CAUSE_CLASS
        }
        consumer_map = self._g4_consumer_map(base_sha, rows_by_key, late_map)
        for entry in entries:
            assert isinstance(entry, dict)
            key = (str(entry.get("workspace")), str(entry.get("kind")))
            if key not in consumer_map:
                self.fail(f"TR5 regressions.json holds no row for {key}")
                return
            recorded = [
                str(item.get("file", "?"))
                for item in _g4_normalize_consumers(entry)
            ]
            for problem in _g4_consumer_set_problems(recorded, consumer_map[key], key):
                self.fail(problem)
                return
            if not consumer_map[key]:
                row = rows_by_key.get(key)
                log_texts = self._g4_row_logs(row) if row is not None else []
                manifest_deps = _g4_base_manifest_deps(base_sha, key[0])
                for problem in _g4_indirect_problems(
                    entry, key[0], base_sha, log_texts, manifest_deps, key
                ):
                    self.fail(problem)
                    return
            for consumer in _g4_normalize_consumers(entry):
                recorded_file = str(consumer.get("file", "?"))
                if _g4_base_text_cached(base_sha, recorded_file) is None:
                    self.fail(f"G4 consumer {recorded_file} is missing at the TR5 base")
                    return

    def test_consumer_members_recomputed(self) -> None:
        """Each consumer lists exactly its recomputed API members."""
        context = self._g4_round_context()
        assert context is not None
        _expected, _record, entries, _late, base_sha, vocab = context
        for entry in entries:
            assert isinstance(entry, dict)
            key = (str(entry.get("workspace")), str(entry.get("kind")))
            for consumer in _g4_normalize_consumers(entry):
                assert isinstance(consumer, dict)
                recorded_file = str(consumer.get("file", "?"))
                source_text = _g4_base_text_cached(base_sha, recorded_file)
                if source_text is None:
                    continue
                recorded = consumer.get("api_members", None)
                if not isinstance(recorded, list):
                    self.fail(f"G4 consumer {recorded_file} records no api_members list")
                    return
                want = _g4_source_members(source_text, vocab)
                if sorted(str(member) for member in recorded) != want:
                    missing = sorted(set(want) - {str(m) for m in recorded})
                    extra = sorted({str(m) for m in recorded} - set(want))
                    self.fail(
                        f"G4 consumer {recorded_file} api_members differ from the base "
                        f"source: missing={missing[:4]} extra={extra[:4]}"
                    )
                    return

    def test_consumer_candidates_plausible(self) -> None:
        """No AST-only parser governs a compiler-host consumer."""
        context = self._g4_round_context()
        assert context is not None
        _expected, _record, entries, _late, base_sha, vocab = context
        for entry in entries:
            assert isinstance(entry, dict)
            key = (str(entry.get("workspace")), str(entry.get("kind")))
            for consumer in _g4_normalize_consumers(entry):
                assert isinstance(consumer, dict)
                recorded_file = str(consumer.get("file", "?"))
                source_text = _g4_base_text_cached(base_sha, recorded_file)
                if source_text is None:
                    continue
                candidate = _g4_effective_candidate(consumer, entry)
                if candidate not in G4_CANDIDATES:
                    self.fail(
                        f"G4 consumer {recorded_file} candidate is outside the closed set"
                    )
                    return
                if candidate not in G4_AST_ONLY_CANDIDATES:
                    continue
                members = _g4_source_members(source_text, vocab)
                bad = sorted(member for member in members if member in G4_HOST_MEMBERS)
                if bad:
                    self.fail(
                        f"G4 consumer {recorded_file} names an AST-only parser for a "
                        f"compiler-host consumer ({bad[0]})"
                    )
                    return

    def test_unstable_members_exported(self) -> None:
        """Unstable candidates use only members 7.0.2 exports there."""
        context = self._g4_round_context()
        assert context is not None
        _expected, _record, entries, _late, base_sha, vocab = context
        unstable: set[str] | None = None
        for entry in entries:
            assert isinstance(entry, dict)
            key = (str(entry.get("workspace")), str(entry.get("kind")))
            for consumer in _g4_normalize_consumers(entry):
                assert isinstance(consumer, dict)
                if _g4_effective_candidate(consumer, entry) != "typescript/unstable":
                    continue
                if unstable is None:
                    try:
                        unstable = _g4_unstable_members(_g4_trial_ts_dir(self))
                    except ValueError as exc:
                        self.fail(str(exc))
                        return
                assert unstable is not None
                recorded_file = str(consumer.get("file", "?"))
                source_text = _g4_base_text_cached(base_sha, recorded_file)
                if source_text is None:
                    continue
                missing = sorted(
                    member
                    for member in _g4_source_members(source_text, vocab)
                    if member not in unstable
                )
                if missing:
                    self.fail(
                        f"G4 consumer {recorded_file} uses {missing[0]}, which 7.0.2 "
                        "exports nowhere under unstable/*"
                    )
                    return

    def test_none_yet_has_reason(self) -> None:
        """Every none-yet candidate carries a non-empty reason."""
        context = self._g4_round_context()
        assert context is not None
        _expected, _record, entries, _late, _base, _vocab = context
        for entry in entries:
            assert isinstance(entry, dict)
            key = (str(entry.get("workspace")), str(entry.get("kind")))
            for consumer in _g4_normalize_consumers(entry):
                assert isinstance(consumer, dict)
                if _g4_effective_candidate(consumer, entry) != "none-yet":
                    continue
                reason = consumer.get("reason", "") or entry.get("reason", "")
                if not isinstance(reason, str) or not reason.strip():
                    self.fail(
                        f"G4 consumer {consumer.get('file', '?')} names none-yet with no reason"
                    )
                    return

    def test_cover_codes_valid(self) -> None:
        """Every covered triple code belongs to its own row."""
        context = self._g4_round_context()
        assert context is not None
        expected, record, entries, late_map, _base, _vocab = context
        del record
        rows = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json").get("rows", [])
        assert isinstance(rows, list)
        codes: dict[tuple[str, str], set[str]] = {}
        for row in rows:
            if (
                not isinstance(row, dict)
                or row.get("class") != "regression"
                or row.get("cause_class") != G4_CAUSE_CLASS
                or row.get("kind") != "types"
            ):
                continue
            key = (str(row.get("workspace")), "types")
            diff = row.get("diff", [])
            assert isinstance(diff, list)
            codes[key] = {str(item[2]) for item in diff if isinstance(item, list) and len(item) == 3}
        for workspace, triples in late_map.items():
            codes[(workspace, "types")] = {str(t[2]) for t in triples}
        for entry in entries:
            assert isinstance(entry, dict)
            key = (str(entry.get("workspace")), str(entry.get("kind")))
            if key not in expected:
                continue
            for problem in _g4_cover_code_problems(
                entry.get("covers", []), codes.get(key), key
            ):
                self.fail(problem)
                return

    def test_candidates_in_closed_set(self) -> None:
        """Each candidate is closed-set and its lockfile flag is true."""
        context = self._g4_round_context()
        assert context is not None
        _expected, _record, entries, _late, base_sha, _vocab = context
        counts: dict[str, int] = {}
        for entry in entries:
            assert isinstance(entry, dict)
            key = (str(entry.get("workspace")), str(entry.get("kind")))
            candidate = entry.get("candidate", "")
            ckey = candidate if isinstance(candidate, str) else ""
            if ckey not in counts:
                try:
                    counts[ckey] = _g4_lock_count(base_sha, ckey)
                except ValueError as exc:
                    self.fail(str(exc))
                    return
            for problem in _g4_lock_flag_problems(
                candidate, entry.get("in_lockfile", None), counts[ckey], key
            ):
                self.fail(problem)
                return
            for consumer in _g4_normalize_consumers(entry):
                assert isinstance(consumer, dict)
                override = consumer.get("candidate", "")
                if not (isinstance(override, str) and override):
                    continue
                if override not in counts:
                    try:
                        counts[override] = _g4_lock_count(base_sha, override)
                    except ValueError as exc:
                        self.fail(str(exc))
                        return
                for problem in _g4_lock_flag_problems(
                    override, consumer.get("in_lockfile", None), counts[override], key
                ):
                    self.fail(problem)
                    return

    def test_default_is_not_second_compiler(self) -> None:
        """The decision defaults to option A with no second compiler."""
        decision_text = _g4_read_decision()
        if decision_text is None:
            self.fail(f"TR5 {G4_DECISION_REL} is missing")
            return
        for problem in _g4_default_problems(decision_text):
            self.fail(problem)

    def test_no_code_change(self) -> None:
        """The G4 round lists no fix path and ships no patch."""
        record = _load_fixes(self)
        entries = _g4_entries(record)
        for problem in _g4_codechange_problems(entries):
            self.fail(problem)
            return
        code, _ = _run_git(
            [
                "cat-file",
                "-e",
                f"HEAD:measure/archive/{TRACK_ID}/evidence/phase3/trial/patches/G4.patch",
            ]
        )
        if code == 0:
            self.fail("TR5 G4 ships a patch; the round is decision-only")

    def test_green_commits_after_tr5_base(self) -> None:
        """Green commits on TR5 evidence paths descend from P3_TR5_BASE."""
        tr5_base = _tr5_base_sha(self)
        commits = os.environ.get("P3_GREEN_COMMITS", "").split()
        if not commits:
            self.fail("P3_GREEN_COMMITS is unset or empty")
            return
        for sha in commits:
            code, out = _run_git(["show", "--name-only", "--format=", sha])
            if code != 0:
                self.fail(f"TR5 Green commit does not resolve: {sha}")
                return
            touched = [
                line
                for line in out.splitlines()
                if line.startswith("evidence/phase3/trial/fixes.json")
                or line.startswith("evidence/phase3/trial/patches/")
                or line.startswith("evidence/phase3/trial/regressions-after.json")
                or line.startswith("evidence/phase3/pm-decisions/")
            ]
            for path in touched:
                code, _ = _run_git(["merge-base", "--is-ancestor", tr5_base, sha])
                if code != 0:
                    self.fail(f"TR5 Green commit {sha} predates P3_TR5_BASE")
                    return

    def test_positive_control_exact_consumers(self) -> None:
        """An exact-contract multi-consumer record passes every G4 rule."""
        base_sha = _tr5_base_sha(self)
        try:
            vocab = _g4_ts_vocab()
        except ValueError as exc:
            self.fail(str(exc))
            return
        try:
            unstable = _g4_unstable_members(_g4_trial_ts_dir(self))
        except ValueError as exc:
            self.fail(str(exc))
            return
        synthetic = (
            'import * as ts from "typescript";\n'
            'const tree = ts.createSourceFile("a", "", 1, true);\n'
            "const program = ts.createProgram([], {});\n"
            "const checker = program.getTypeChecker();\n"
            "checker.getSymbolAtLocation(node);\n"
        )
        self.assertEqual(
            _g4_source_members(
                synthetic,
                {
                    "createSourceFile",
                    "createProgram",
                    "getSymbolAtLocation",
                    "getTypeChecker",
                },
            ),
            [
                "createProgram",
                "createSourceFile",
                "getSymbolAtLocation",
                "getTypeChecker",
            ],
        )
        builtin_mixed = (
            'import * as ts from "typescript";\n'
            'console.log("x");\n'
            'new Set().has("a");\n'
            'const tree = ts.createSourceFile("a", "", 1, true);\n'
        )
        self.assertEqual(
            _g4_source_members(builtin_mixed, vocab),
            ["createSourceFile"],
        )
        self.assertEqual(
            _g4_source_members('import { x } from "vitest";\n', vocab), []
        )
        accounts_file = "apps/accounts/lib/server/company-identity-route-bindings.test.ts"
        source = _g4_base_text_cached(base_sha, accounts_file)
        self.assertIsNotNone(source)
        assert source is not None
        members = _g4_source_members(source, vocab)
        self.assertTrue(members)
        self.assertFalse(any(member in G4_HOST_MEMBERS for member in members))
        helper_file = "apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts"
        helper_source = _g4_base_text_cached(base_sha, helper_file)
        self.assertIsNotNone(helper_source)
        assert helper_source is not None
        helper_members = _g4_source_members(helper_source, vocab)
        for want_member in (
            "getTypeChecker",
            "getSymbolAtLocation",
            "getResolvedSignature",
            "getTypeAtLocation",
        ):
            self.assertIn(want_member, helper_members)
        for builtin_member in ("log", "error", "has"):
            self.assertNotIn(builtin_member, helper_members)
        entry: dict[str, Any] = {
            "workspace": "demo/direct",
            "kind": "types",
            "group": "G4",
            "status": "pm-decision",
            "decision_ref": "JA-1",
            "decision_file": "evidence/phase3/trial/pm-decisions/js-api-consumer.md",
            "consumers": [
                {"file": accounts_file, "api_members": members},
                {
                    "file": accounts_file,
                    "api_members": members,
                    "candidate": "oxc-parser",
                },
            ],
            "candidate": "oxc-parser",
            "in_lockfile": True,
            "owner": "TR7 / Phase 5",
            "covers": [["a.ts", 1, "TS2339"]],
        }
        self.assertIn("isIdentifier", unstable)
        self.assertIn("SyntaxKind", unstable)
        self.assertEqual(
            _g4_consumer_problems(
                {
                    "file": accounts_file,
                    "api_members": members,
                    "candidate": "oxc-parser",
                },
                entry,
                base_sha,
                vocab,
                unstable,
                {},
                ("demo/direct", "types"),
            ),
            [],
        )
        via_entry: dict[str, Any] = {
            "workspace": "demo/indirect",
            "kind": "tests",
            "group": "G4",
            "status": "pm-decision",
            "decision_ref": "JA-1",
            "decision_file": "pm-decisions/js-api-consumer.md",
            "consumers": [],
            "indirect_via": "@typescript-eslint/typescript-estree",
            "candidate": "none-yet",
            "in_lockfile": False,
            "reason": "the API surface is reached through some-lib; migrate in Phase 5",
            "owner": "TR7 / Phase 5",
            "covers": [["b.test.ts", "t"]],
        }
        self.assertEqual(
            _g4_entry_problems(entry, [("demo/direct", "types")], []), []
        )
        self.assertEqual(
            _g4_entry_problems(via_entry, [("demo/indirect", "tests")], []), []
        )
        self.assertEqual(
            _g4_consumer_set_problems([accounts_file], [accounts_file], ("demo/direct", "types")),
            [],
        )
        problems = _g4_consumer_problems(
            {"file": accounts_file, "api_members": members},
            entry,
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertEqual(problems, [])
        override_problems = _g4_consumer_problems(
            {
                "file": accounts_file,
                "api_members": members,
                "candidate": "oxc-parser",
            },
            entry,
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertEqual(override_problems, [])
        self.assertEqual(
            _g4_indirect_problems(
                via_entry,
                "demo/indirect",
                base_sha,
                ["at load (node_modules/@typescript-eslint/typescript-estree/dist/index.js:1:1)"],
                [],
                ("demo/indirect", "tests"),
            ),
            [],
        )
        self.assertEqual(
            _g4_cover_code_problems([["a.ts", 1, "TS2339"]], {"TS2339"}, ("demo/direct", "types")),
            [],
        )
        row: dict[str, Any] = {
            "workspace": "demo/direct",
            "kind": "types",
            "consumers": [
                {"file": accounts_file, "api_members": members},
                {
                    "file": accounts_file,
                    "api_members": members,
                    "candidate": "oxc-parser",
                },
            ],
            "candidate": "oxc-parser",
            "owner": "TR7 / Phase 5",
            "covers": [["a.ts", 1, "TS2339"]],
        }
        self.assertEqual(_g4_row_fixes_problems(row, entry, ("demo/direct", "types")), [])
        indirect_row: dict[str, Any] = {
            "workspace": "demo/indirect",
            "kind": "tests",
            "consumers": [],
            "indirect_via": "@typescript-eslint/typescript-estree",
            "candidate": "none-yet",
            "reason": "the API surface is reached through some-lib; migrate in Phase 5",
            "owner": "TR7 / Phase 5",
            "covers": [["b.test.ts", "t"]],
        }
        self.assertEqual(
            _g4_row_fixes_problems(indirect_row, via_entry, ("demo/indirect", "tests")), []
        )
        decision_text = (
            "# G4 decision (JA-1)\n\n"
            "## Question\n\nHow do the js-api-consumer rows reach green under TypeScript 7?\n\n"
            "## Options\n\n"
            "- **A.** Route every row to TR7 and Phase 5 with no code change now.\n"
            "- **B.** Keep a private typescript alias. This is rejected: Daniel rejects "
            "a second compiler and TR5 adds no second install.\n"
            "- **C.** Replace parse-only consumers with oxc-parser in Phase 5.\n"
            "- **D.** Probe the typescript/unstable API in Phase 5 where types are needed.\n\n"
            "## Default\n\nDefault: option A. TR5 makes no code change.\n\n"
            "```pm-decision-rows\n"
            + json.dumps([row, indirect_row])
            + "\n```\n"
        )
        self.assertEqual(
            _g4_decision_problems(
                decision_text,
                [("demo/direct", "types"), ("demo/indirect", "tests")],
                [("demo/indirect", "tests")],
            ),
            [],
        )
        self.assertEqual(_g4_default_problems(decision_text), [])
        self.assertEqual(
            _g4_coverage_problems(
                {("demo/direct", "types"): {("a.ts", 1, "TS2339")}},
                {("demo/direct", "types"): {("a.ts", 1, "TS2339")}},
            ),
            [],
        )
        try:
            lock_count = _g4_lock_count(base_sha, "oxc-parser")
        except ValueError as exc:
            self.fail(str(exc))
            return
        self.assertTrue(lock_count > 0)
        self.assertEqual(
            _g4_lock_flag_problems("oxc-parser", True, lock_count, ("demo/direct", "types")), []
        )

    def test_negative_variants_exact_consumers(self) -> None:
        """One broken variant per exact-consumer rule fails that rule."""
        base_sha = _tr5_base_sha(self)
        try:
            vocab = _g4_ts_vocab()
        except ValueError as exc:
            self.fail(str(exc))
            return
        try:
            unstable = _g4_unstable_members(_g4_trial_ts_dir(self))
        except ValueError as exc:
            self.fail(str(exc))
            return
        accounts_file = "apps/accounts/lib/server/company-identity-route-bindings.test.ts"
        boundary_file = "apps/storytime/__tests__/phase1-boundary.test.ts"
        sync_file = "packages/domain/src/primary-books/print/sync.ts"
        helper_file = "apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts"
        sources = {
            accounts_file: _g4_base_text_cached(base_sha, accounts_file),
            boundary_file: _g4_base_text_cached(base_sha, boundary_file),
            sync_file: _g4_base_text_cached(base_sha, sync_file),
            helper_file: _g4_base_text_cached(base_sha, helper_file),
        }
        for label, text in sources.items():
            if text is None:
                self.fail(f"TR5 base is missing the negative-variant file {label}")
                return
        assert all(text is not None for text in sources.values())
        members_of = {
            path: _g4_source_members(text, vocab)  # type: ignore[arg-type]
            for path, text in sources.items()
        }
        self.assertIn("resolveModuleName", members_of[boundary_file])
        self.assertIn("transpileModule", members_of[sync_file])
        self.assertIn("createProgram", members_of[helper_file])
        entry: dict[str, Any] = {
            "workspace": "demo/direct",
            "kind": "types",
            "group": "G4",
            "status": "pm-decision",
            "decision_ref": "JA-1",
            "decision_file": "pm-decisions/js-api-consumer.md",
            "consumers": [
                {"file": accounts_file, "api_members": members_of[accounts_file]}
            ],
            "candidate": "oxc-parser",
            "in_lockfile": True,
            "owner": "TR7 / Phase 5",
            "covers": [["a.ts", 1, "TS2339"]],
        }
        no_list = dict(entry, consumers="demo/a.ts")
        self.assertTrue(_g4_entry_problems(no_list, [("demo/direct", "types")], []))
        no_reason = dict(entry, candidate="none-yet")
        self.assertTrue(_g4_entry_problems(no_reason, [("demo/direct", "types")], []))
        subset = _g4_consumer_set_problems(
            [], ["demo/a.ts", "demo/b.ts"], ("demo/direct", "types")
        )
        self.assertTrue(subset)
        stranger = _g4_consumer_set_problems(
            ["demo/a.ts", "demo/elsewhere.ts"], ["demo/a.ts"], ("demo/direct", "types")
        )
        self.assertTrue(stranger)
        ghost = _g4_consumer_problems(
            {"file": "demo/nonexistent.ts", "api_members": []},
            entry,
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertTrue(ghost)
        bogus = _g4_consumer_problems(
            {
                "file": accounts_file,
                "api_members": members_of[accounts_file],
                "candidate": "esbuild",
            },
            entry,
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertTrue(bogus)
        self.assertIn("closed set", bogus[0])
        empty_members = _g4_consumer_problems(
            {"file": accounts_file, "api_members": []},
            entry,
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertTrue(empty_members)
        self.assertIn("api_members", empty_members[0])
        log_extra = _g4_consumer_problems(
            {
                "file": accounts_file,
                "api_members": members_of[accounts_file] + ["log"],
            },
            entry,
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertTrue(log_extra)
        self.assertIn("api_members", log_extra[0])
        has_extra = _g4_consumer_problems(
            {
                "file": accounts_file,
                "api_members": members_of[accounts_file] + ["has"],
            },
            entry,
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertTrue(has_extra)
        self.assertIn("api_members", has_extra[0])
        resolver = _g4_consumer_problems(
            {"file": boundary_file, "api_members": members_of[boundary_file]},
            dict(entry, candidate="oxc-parser"),
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertTrue(resolver)
        self.assertIn("AST-only", resolver[0])
        transpiler = _g4_consumer_problems(
            {"file": sync_file, "api_members": members_of[sync_file]},
            dict(entry, candidate="oxc-parser"),
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertTrue(transpiler)
        self.assertIn("AST-only", transpiler[0])
        host_program = _g4_consumer_problems(
            {"file": helper_file, "api_members": members_of[helper_file]},
            dict(entry, candidate="@babel/parser"),
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertTrue(host_program)
        self.assertIn("AST-only", host_program[0])
        unstable_miss = _g4_consumer_problems(
            {"file": helper_file, "api_members": members_of[helper_file]},
            dict(entry, candidate="typescript/unstable"),
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertTrue(unstable_miss)
        self.assertIn("unstable", unstable_miss[0])
        no_reason_consumer = _g4_consumer_problems(
            {"file": sync_file, "api_members": members_of[sync_file]},
            dict(entry, candidate="none-yet"),
            base_sha,
            vocab,
            unstable,
            {},
            ("demo/direct", "types"),
        )
        self.assertTrue(no_reason_consumer)
        self.assertIn("reason", no_reason_consumer[0])
        bad_route = _g4_indirect_problems(
            {"consumers": [], "indirect_via": "no-such-lib"},
            "demo/x",
            "0" * 40,
            ["other log"],
            ["dep-a"],
            ("demo/x", "tests"),
        )
        self.assertTrue(bad_route)
        no_route = _g4_indirect_problems(
            {"consumers": []}, "demo/x", "0" * 40, ["some log"], ["dep-a"], ("demo/x", "tests")
        )
        self.assertTrue(no_route)
        empty_no_indirect = _g4_entry_problems(
            dict(entry, consumers=[], indirect_via=""),
            [("demo/direct", "types")],
            [],
        )
        self.assertTrue(empty_no_indirect)
        empty_where_direct = _g4_consumer_set_problems(
            [], ["demo/a.ts"], ("demo/direct", "types")
        )
        self.assertTrue(empty_where_direct)
        empty_direct_row = _g4_decision_problems(
            "## Question\nQ\n## Options\n- **A.** x\n- **B.** y\n- **C.** z\n"
            "## Default\nDefault: option A\n"
            "```pm-decision-rows\n"
            + json.dumps(
                [
                    {
                        "workspace": "demo/direct",
                        "kind": "types",
                        "consumers": [],
                        "candidate": "oxc-parser",
                        "owner": "TR7 / Phase 5",
                        "covers": [["a.ts", 1, "TS2339"]],
                    }
                ]
            )
            + "\n```\n",
            [("demo/direct", "types")],
            [],
        )
        self.assertTrue(empty_direct_row)
        empty_no_route_row = _g4_decision_problems(
            "## Question\nQ\n## Options\n- **A.** x\n- **B.** y\n- **C.** z\n"
            "## Default\nDefault: option A\n"
            "```pm-decision-rows\n"
            + json.dumps(
                [
                    {
                        "workspace": "demo/indirect",
                        "kind": "tests",
                        "consumers": [],
                        "candidate": "none-yet",
                        "reason": "reached through some-lib",
                        "owner": "TR7 / Phase 5",
                        "covers": [["b.test.ts", "t"]],
                    }
                ]
            )
            + "\n```\n",
            [("demo/indirect", "tests")],
            [("demo/indirect", "tests")],
        )
        self.assertTrue(empty_no_route_row)
        bad_code = _g4_cover_code_problems(
            [["a.ts", 1, "TS9999"]], {"TS2339"}, ("demo/direct", "types")
        )
        self.assertTrue(bad_code)
        self.assertIn("TS9999", bad_code[0])
        malformed = _g4_cover_code_problems(
            [["a.ts", 1]], {"TS2339"}, ("demo/direct", "types")
        )
        self.assertTrue(malformed)
        lock_lie = _g4_lock_flag_problems("oxlint", True, 0, ("demo/direct", "types"))
        self.assertTrue(lock_lie)
        self.assertIn("in_lockfile", lock_lie[0])
        outside = _g4_lock_flag_problems("esbuild", False, 0, ("demo/direct", "types"))
        self.assertTrue(outside)
        self.assertIn("closed set", outside[0])
        row = {
            "workspace": "demo/direct",
            "kind": "types",
            "consumers": [{"file": "demo/a.ts", "api_members": ["isIdentifier"]}],
            "candidate": "oxc-parser",
            "owner": "TR7 / Phase 5",
            "covers": [["a.ts", 1, "TS2339"]],
        }
        fixed = dict(
            entry,
            consumers=[{"file": "demo/a.ts", "api_members": ["createSourceFile"]}],
        )
        self.assertTrue(_g4_row_fixes_problems(row, fixed, ("demo/direct", "types")))
        moved = dict(row, candidate="typescript/unstable")
        self.assertTrue(_g4_row_fixes_problems(moved, entry, ("demo/direct", "types")))
        renamed = dict(row, owner="TR7")
        self.assertTrue(_g4_row_fixes_problems(renamed, entry, ("demo/direct", "types")))
        rescoped = dict(row, covers=[["a.ts", 1, "TS9999"]])
        self.assertTrue(_g4_row_fixes_problems(rescoped, entry, ("demo/direct", "types")))

    def _g4_row_record(self, key: tuple[str, str]) -> dict[str, Any] | None:
        """Find the TR4 row for one G4 entry key.

        Args:
            key: The `(workspace, kind)` entry key.

        Returns:
            The TR4 row, or None when the row does not exist.
        """
        rows = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json").get("rows", [])
        assert isinstance(rows, list)
        for row in rows:
            if (
                isinstance(row, dict)
                and str(row.get("workspace")) == key[0]
                and str(row.get("kind")) == key[1]
            ):
                return row
        return None

    def _g4_row_logs(self, row: dict[str, Any]) -> list[str]:
        """Read the raw-log texts of one TR4 row.

        Args:
            row: The TR4 row with `control_ref` and `trial_ref` paths.

        Returns:
            The readable log texts, track-relative. Unreadable refs are
            skipped; the consumer rule then relies on manifest deps.
        """
        texts: list[str] = []
        for ref_key in ("control_ref", "trial_ref"):
            ref = row.get(ref_key, "")
            if not isinstance(ref, str) or not ref:
                continue
            text = _read_text(REPO_ROOT / ref)
            if text is not None:
                texts.append(text)
        return texts


# ---------------------------------------------------------------------------
# GF, the final re-run (test-strategy.md 5c.11, rounds R13 to R15).
#
# Green writes `evidence/phase3/trial/regressions-after.json` and the final
# logs under `raw-logs/TR5-final-*`.  One row covers each of the TR4
# `regression` rows plus each `late_regressions` row of fixes.json.  A row
# keeps the TR4 keys and adds `before_class`, `fix_group`, `fix_status`,
# `decision_file`, `rerun_b`, `rerun_a`, `residual`, and (for types rows)
# `residual_buckets`.  Each rerun row holds `log` (a raw-log file name),
# `exit_status`, `diagnostics`, `diagnostic_count`, `failures`,
# `tests_total`, `tests_passed`, and `tests_failed`.
#
# The record holds `trial_head`, `labels_5b8`, `labels_invalid`,
# `known_red_set`, `rows`, `late_regressions`, `summary`, and `gates`.
# Every final log uses labeled lines only: `TRIAL_HEAD=`, `TSC_VERSION=`,
# `DIRTY=0`, `PROBE=0`, `SCRIPT_EXIT=`, `DIAGNOSTICS=`, `TESTS_TOTAL=`,
# `TESTS_PASSED=`, `TESTS_FAILED=`, and `FAILURE=<file>|<name>`.  A side-A
# log also carries `CONTROL_CONFIG=committed` and
# `TS_MODULE=<path> VERSION=5.9.3`; this closes the G1 proof gap named by
# Review B.  Gate logs carry `ELAPSED_S=`, `WALL_TOTAL_S=`, and `RETRIES=`
# with unclipped values, plus the PM load labels.  A committed driver is
# named in `DRIVER=` and reads `TRIAL_HEAD` from git.
# ---------------------------------------------------------------------------

AFTER_REL = "evidence/phase3/trial/regressions-after.json"
GF_INSTALL_COMMIT = "b345d890fe8dea7309685202824639cc4c8623c8"
GF_INSTALL_PATCH_REL = "evidence/phase3/trial/patches/install.patch"
GF_UNCHANGED_PASS_LABEL = "5b.8-pass"
GF_BEFORE_REGRESSION = "regression"
GF_BEFORE_LATE = "late-regression"
GF_FIX_STATUSES = ("fixed", "pm-decision")
GF_STACK_GROUPS = ("G1", "G2", "G3")
GF_KNOWN_RED_NAMES = frozenset(
    (
        "P2T1PeerNoteTests.test_repo_values_are_cited",
        "P2T2ScopeTests.test_green_commits_in_scope",
        "P2T2ScopeTests.test_lock_diff_in_scope",
        "P2T3ResolvedNoteTests.test_gate_results_complete",
        "P2T3ResolvedNoteTests.test_probe_logs_hold_status",
    )
)


def gf_classify(
    kind: str,
    control_row: dict[str, Any] | None,
    trial_row: dict[str, Any] | None,
    flake: str | None = None,
    parity: bool = False,
) -> tuple[str, str]:
    """Classify a final-re-run row with the 5b.8 passing-test rule.

    A test row that passes with no control row is `unchanged-pass`, not
    `invalid-measurement`.  TR4 stays frozen; only the GF recomputation
    applies this rule (question 26).  Every other row uses `classify`.

    Args:
        kind: `types` or `tests`.
        control_row: The 5.9.3 control rerun row, or None.
        trial_row: The 7.0.2 trial rerun row, or None.
        flake: The flake rerun result, or None.
        parity: Whether the `--listFilesOnly` outputs match.

    Returns:
        The class and the reason.
    """
    if (
        kind == "tests"
        and not control_row
        and trial_row is not None
        and trial_row.get("exit_status", 0) == 0
        and not _pair_set(trial_row)
    ):
        return "unchanged-pass", GF_UNCHANGED_PASS_LABEL
    return classify(kind, control_row, trial_row, flake, parity)


def _gf_after(test: unittest.TestCase) -> dict[str, Any] | None:
    """Load the GF record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record, or None after a test failure.
    """
    path = TRACK_DIR / AFTER_REL
    text = _read_text(path)
    if text is None:
        test.fail(f"TR5 GF record is missing: {AFTER_REL}")
        return None
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR5 GF record does not parse: {exc}")
        return None
    if not isinstance(data, dict):
        test.fail("TR5 GF record is not an object")
        return None
    _no_forbidden_keys(test, data, "regressions-after.json")
    return data


def _gf_tr4_regressions(test: unittest.TestCase) -> list[dict[str, Any]]:
    """Recompute the TR4 regression rows from the frozen record.

    Args:
        test: The calling test case.

    Returns:
        The rows whose class is `regression`, or an empty list after a
        failure.
    """
    record = _load_tr4_json(test, REGRESSIONS_REL, "regressions.json")
    rows = record.get("rows")
    if not isinstance(rows, list) or not rows:
        test.fail("TR4 regressions.json holds no rows")
        return []
    out = [
        row
        for row in rows
        if isinstance(row, dict) and row.get("class") == GF_BEFORE_REGRESSION
    ]
    if not out:
        test.fail("TR4 regressions.json holds no regression row")
    keys = [(str(r.get("workspace")), str(r.get("kind"))) for r in out]
    if len(keys) != len(set(keys)):
        test.fail("TR4 regressions.json holds a doubled regression key")
    return out


def _gf_late_rows(test: unittest.TestCase) -> list[dict[str, Any]]:
    """Recompute the GF late rows from the TR5 fixes record.

    Args:
        test: The calling test case.

    Returns:
        The `late_regressions` rows, or an empty list after a failure.
    """
    record = _load_fixes(test)
    late = record.get("late_regressions")
    if not isinstance(late, list) or not late:
        test.fail("TR5 fixes.json holds no late_regressions rows")
        return []
    out = [row for row in late if isinstance(row, dict)]
    if len(out) != len(late):
        test.fail("TR5 fixes.json holds a non-object late row")
    return out


def _gf_expected_map(test: unittest.TestCase) -> dict[tuple[str, str], dict[str, Any]]:
    """Build the expected row key set from the TR4 and TR5 records.

    Args:
        test: The calling test case.

    Returns:
        Each `(workspace, kind)` key with its kind, before class, and the
        original diagnostic or failure set.
    """
    expected: dict[tuple[str, str], dict[str, Any]] = {}
    for row in _gf_tr4_regressions(test):
        key = (str(row.get("workspace")), str(row.get("kind")))
        expected[key] = {
            "kind": str(row.get("kind")),
            "before": GF_BEFORE_REGRESSION,
            "diff": row.get("diff", []),
            "late": False,
        }
    for row in _gf_late_rows(test):
        key = (str(row.get("workspace")), str(row.get("kind") or "types"))
        if key not in expected:
            expected[key] = {
                "kind": str(row.get("kind") or "types"),
                "before": GF_BEFORE_LATE,
                "diff": row.get("triples", []),
                "late": True,
            }
    return expected


def _gf_entry_map(test: unittest.TestCase) -> dict[tuple[str, str], dict[str, Any]]:
    """Index the TR5 fixes entries by `(workspace, kind)`.

    Args:
        test: The calling test case.

    Returns:
        The entry map, empty after a failure.
    """
    record = _load_fixes(test)
    entries = record.get("entries")
    if not isinstance(entries, list) or not entries:
        test.fail("TR5 fixes.json holds no entries")
        return {}
    out: dict[tuple[str, str], dict[str, Any]] = {}
    for entry in entries:
        if not isinstance(entry, dict):
            test.fail("TR5 fixes.json holds a non-object entry")
            return {}
        key = (str(entry.get("workspace")), str(entry.get("kind")))
        if key in out:
            test.fail(f"TR5 fixes.json holds a doubled entry for {key}")
            return {}
        out[key] = entry
    return out


def _gf_final_head(test: unittest.TestCase, after: dict[str, Any]) -> str:
    """Validate the recorded final trial head against the group commits.

    Args:
        test: The calling test case.
        after: The GF record.

    Returns:
        The full final head sha, or an empty string after a failure.
    """
    head = after.get("trial_head")
    if not isinstance(head, str) or not head:
        test.fail("TR5 GF record names no trial_head")
        return ""
    code, out = _run_git(["rev-parse", "--verify", head])
    if code != 0:
        test.fail(f"TR5 GF trial_head does not resolve: {head}")
        return ""
    full = out.strip().splitlines()[0]
    fixes = _load_fixes(test)
    groups = fixes.get("groups")
    if not isinstance(groups, list) or not groups:
        test.fail("TR5 fixes.json holds no groups")
        return ""
    seen = 0
    for group in groups:
        if not isinstance(group, dict):
            continue
        trial_commit = group.get("trial_commit")
        if not isinstance(trial_commit, str) or not trial_commit:
            continue
        seen += 1
        code, _ = _run_git(["merge-base", "--is-ancestor", trial_commit, full])
        if code != 0:
            test.fail(
                f"TR5 final trial_head is missing group {group.get('id')} "
                f"trial commit {trial_commit}"
            )
            return ""
    if seen == 0:
        test.fail("TR5 final trial_head has no group trial commit to contain")
        return ""
    return full


def _gf_log(test: unittest.TestCase, value: Any, what: str) -> str | None:
    """Read a final re-run log by its raw-log file name.

    Args:
        test: The calling test case.
        value: The recorded log value.
        what: The row name for messages.

    Returns:
        The log text, or None after a failure.
    """
    if not isinstance(value, str) or not value:
        test.fail(f"TR5 {what} names no log")
        return None
    path = RAW_LOGS_DIR / Path(value).name
    text = _read_text(path)
    if text is None:
        test.fail(f"TR5 final log is missing: {path}")
        return None
    return text


def _gf_rerun_problems(
    log_text: str,
    row: dict[str, Any],
    compiler: str,
    head: str,
    kind: str,
    side: str,
) -> list[str]:
    """Check one final re-run log against its embedded rerun row.

    Args:
        log_text: The final log text.
        row: The embedded `rerun_b` or `rerun_a` row.
        compiler: `7.0.2` or `5.9.3`.
        head: The validated final trial head.
        kind: `types` or `tests`.
        side: `b` or `a`.

    Returns:
        One message per violated labeled-content rule.
    """
    problems: list[str] = []
    if _labeled_line_value(log_text, "TRIAL_HEAD=") != head:
        problems.append("final log TRIAL_HEAD does not match the recorded head")
    if _labeled_line_value(log_text, "TSC_VERSION=") != f"Version {compiler}":
        problems.append(f"final log has no Version {compiler} label")
    if _labeled_line_value(log_text, "DIRTY=") != "0":
        problems.append("final log has no DIRTY=0 label")
    if _labeled_line_value(log_text, "PROBE=") != "0":
        problems.append("final log has no PROBE=0 label")
    if side == "a":
        if not _g2_control_config_ok(log_text):
            problems.append("side-A log has no CONTROL_CONFIG=committed label")
        if _g2_compiler_proof(log_text) != "5.9.3":
            problems.append("side-A log has no TS_MODULE ... VERSION=5.9.3 proof")
    exit_label = _labeled_line_value(log_text, "SCRIPT_EXIT=")
    if exit_label is None:
        exit_label = _labeled_line_value(log_text, "WS_EXIT=")
    try:
        exit_seen = int(exit_label) if exit_label is not None else None
    except ValueError:
        exit_seen = None
    if exit_seen != row.get("exit_status"):
        problems.append("final log exit differs from the embedded rerun row")
    if kind == "types":
        triples = [list(t) for t in {tuple(t) for t in parse_diagnostics(log_text)}]
        if sorted(map(tuple, triples)) != sorted(
            map(tuple, row.get("diagnostics", []))
        ):
            problems.append("final log diagnostics differ from the embedded row")
        count_label = _labeled_line_value(log_text, "DIAGNOSTICS=")
        try:
            count_seen = int(count_label) if count_label is not None else None
        except ValueError:
            count_seen = None
        if count_seen != len(triples):
            problems.append("final log DIAGNOSTICS differs from the recount")
        if row.get("diagnostic_count") != len(triples):
            problems.append("embedded diagnostic_count differs from the recount")
    else:
        for label, key in (
            ("TESTS_TOTAL=", "tests_total"),
            ("TESTS_PASSED=", "tests_passed"),
            ("TESTS_FAILED=", "tests_failed"),
        ):
            value = _labeled_line_value(log_text, label)
            try:
                seen = int(value) if value is not None else None
            except ValueError:
                seen = None
            if seen != row.get(key):
                problems.append(f"final log {label[:-1]} differs from the embedded row")
        failures = [
            line[len("FAILURE=") :].split("|", 1)
            for line in log_text.splitlines()
            if line.startswith("FAILURE=")
        ]
        want = [list(pair) for pair in row.get("failures", [])]
        if sorted(map(tuple, failures)) != sorted(map(tuple, want)):
            problems.append("final log FAILURE lines differ from the embedded pairs")
        fail_label = _labeled_line_value(log_text, "TESTS_FAILED=")
        try:
            fail_seen = int(fail_label) if fail_label is not None else None
        except ValueError:
            fail_seen = None
        if fail_seen != len(failures):
            problems.append("final log TESTS_FAILED differs from the pair count")
    return problems


def _gf_row_shape_problems(row: dict[str, Any], want: dict[str, Any]) -> list[str]:
    """Check the added keys of one GF row against the recomputed fact.

    Args:
        row: The GF row.
        want: The expected key, kind, before class, and late flag.

    Returns:
        One message per violated shape rule.
    """
    problems: list[str] = []
    required = (
        "workspace",
        "kind",
        "class",
        "cause_class",
        "trial_compiler",
        "before_class",
        "fix_group",
        "fix_status",
        "rerun_b",
        "rerun_a",
        "residual",
    )
    for key in required:
        if key not in row:
            problems.append(f"GF row {want['key']} has no {key} key")
    if (str(row.get("workspace")), str(row.get("kind"))) != want["key"]:
        problems.append(f"GF row key differs from {want['key']}")
    if row.get("trial_compiler") != "7.0.2":
        problems.append("GF row names no 7.0.2 trial compiler")
    before_want = GF_BEFORE_LATE if want["late"] else GF_BEFORE_REGRESSION
    if row.get("before_class") != before_want:
        problems.append("GF row before_class differs from the recomputed value")
    if row.get("fix_group") not in ("G1", "G2", "G3", "G4"):
        problems.append("GF row fix_group is outside G1 to G4")
    if row.get("fix_status") not in GF_FIX_STATUSES:
        problems.append("GF row fix_status is not fixed or pm-decision")
    if row.get("fix_status") == "pm-decision" and not row.get("decision_file"):
        problems.append("GF pm-decision row cites no decision_file")
    return problems


def _gf_summary_problems(
    summary: dict[str, Any],
    rows: list[dict[str, Any]],
    late_count: int,
    labels_5b8_count: int,
) -> list[str]:
    """Recompute every GF summary integer and the verdict.

    Args:
        summary: The `summary` object of the GF record.
        rows: The classified GF rows.
        late_count: The number of recomputed late rows.
        labels_5b8_count: The number of 5b.8 relabeled names.

    Returns:
        One message per summary field that differs from the recount.
    """
    want: dict[str, Any] = {
        "fixed": sum(1 for r in rows if r.get("fix_status") == "fixed"),
        "pm-decision": sum(
            1 for r in rows if r.get("fix_status") == "pm-decision"
        ),
        "open": sum(1 for r in rows if r.get("fix_status") not in GF_FIX_STATUSES),
        "late": late_count,
        "open_regressions": sum(
            1
            for r in rows
            if r.get("class") == GF_BEFORE_REGRESSION
            and r.get("fix_status") not in GF_FIX_STATUSES
        ),
        "pm_decision_regressions": sum(
            1
            for r in rows
            if r.get("class") == GF_BEFORE_REGRESSION
            and r.get("fix_status") == "pm-decision"
        ),
        "unchanged_pass_5b8": labels_5b8_count,
        "verdict_after": verdict(rows),
    }
    return [
        f"GF summary {key} differs from the recount"
        for key, value in want.items()
        if summary.get(key) != value
    ]


def _gf_stack_applies(patches: list[str], base_sha: str) -> bool:
    """Apply GF patches in order to base content in a temp folder.

    Args:
        patches: The patch texts, in stack order.
        base_sha: The commit that holds every patch path.

    Returns:
        True when every patch path exists at base and every patch applies.
    """
    import tempfile

    paths: list[str] = []
    for patch in patches:
        paths.extend(patch_paths(patch))
    if not paths:
        return False
    tmp = tempfile.mkdtemp(prefix="tr5-gf-stack-")
    for path in sorted(set(paths)):
        proc = subprocess.run(
            ["git", "-C", str(ROLE_WT), "show", f"{base_sha}:{path}"],
            capture_output=True,
            text=True,
            timeout=60,
        )
        if proc.returncode != 0:
            return False
        target = Path(tmp) / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(proc.stdout, encoding="utf-8")
    for patch in patches:
        proc = subprocess.run(
            ["git", "apply", "-"],
            input=patch,
            capture_output=True,
            text=True,
            timeout=60,
            cwd=tmp,
        )
        if proc.returncode != 0:
            return False
    return True


class P3TrialFixFinalTests(unittest.TestCase):
    """TR5 round R13: the final re-run over the whole trial (GF, 5c.11)."""

    def _gf_context(
        self,
    ) -> tuple[
        dict[str, Any],
        dict[tuple[str, str], dict[str, Any]],
        dict[tuple[str, str], dict[str, Any]],
        str,
    ] | None:
        """Load the GF record and the recomputed expected facts.

        Returns:
            The record, expected row map, fixes entry map, and validated
            trial head, or None after a failure.
        """
        after = _gf_after(self)
        if after is None:
            return None
        expected = _gf_expected_map(self)
        if not expected:
            self.fail("TR5 GF expected row map is empty")
            return None
        entries = _gf_entry_map(self)
        if not entries:
            return None
        head = _gf_final_head(self, after)
        if not head:
            return None
        return after, expected, entries, head

    def test_after_rows_cover_regressions(self) -> None:
        """After rows equal the TR4 regressions plus the late rows."""
        context = self._gf_context()
        assert context is not None
        after, expected, _entries, head = context
        del head
        rows = after.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR5 GF record holds no rows")
            return
        seen: dict[tuple[str, str], dict[str, Any]] = {}
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR5 GF record holds a non-object row")
                return
            key = (str(row.get("workspace")), str(row.get("kind")))
            if key in seen:
                self.fail(f"TR5 GF row {key} is doubled")
                return
            seen[key] = row
        want_keys = set(expected)
        if set(seen) != want_keys:
            missing = sorted(want_keys - set(seen))
            extra = sorted(set(seen) - want_keys)
            self.fail(f"TR5 GF row keys differ: missing={missing[:4]} extra={extra[:4]}")
            return
        rows_log = _gf_log(self, after.get("after_rows_log"), "TR5 AFTER_ROWS")
        if rows_log is None:
            return
        label = _labeled_line_value(rows_log, "AFTER_ROWS=")
        if label != str(len(rows)):
            self.fail("TR5 GF log holds no AFTER_ROWS label for the recount")

    def test_after_classes_recomputed(self) -> None:
        """Every stored class follows from the rerun rows and 5b.8."""
        context = self._gf_context()
        assert context is not None
        after, expected, _entries, head = context
        rows = after.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR5 GF record holds no rows")
            return
        by_key = {
            (str(r.get("workspace")), str(r.get("kind"))): r
            for r in rows
            if isinstance(r, dict)
        }
        labels = after.get("labels_5b8")
        if not isinstance(labels, list) or not labels:
            self.fail("TR5 GF record lists no 5b.8 unchanged-pass names")
            return
        listed = {str(name) for name in labels}
        want_5b8 = {
            str(row.get("workspace"))
            for row in _load_tr4_json(self, REGRESSIONS_REL, "regressions.json").get(
                "rows", []
            )
            if isinstance(row, dict)
            and row.get("class") == "invalid-measurement"
            and row.get("kind") == "tests"
            and "missing-row" in str(row.get("reason", ""))
        }
        if listed != want_5b8:
            self.fail("TR5 GF 5b.8 name list differs from the recomputed set")
            return
        for key, row in by_key.items():
            kind = expected[key]["kind"]
            rerun_a = row.get("rerun_a")
            rerun_b = row.get("rerun_b")
            if not isinstance(rerun_a, dict) or not isinstance(rerun_b, dict):
                self.fail(f"TR5 GF row {key} holds no rerun rows")
                return
            got_class, _reason = gf_classify(kind, rerun_a, rerun_b)
            if got_class != row.get("class"):
                self.fail(
                    f"TR5 GF row {key} class {row.get('class')} differs from "
                    f"the recomputed {got_class}"
                )
                return
            for side, row_key, compiler in (
                ("a", "rerun_a", "5.9.3"),
                ("b", "rerun_b", "7.0.2"),
            ):
                source = row[row_key]
                log = _gf_log(self, source.get("log"), f"GF {key} {side}")
                if log is None:
                    return
                for problem in _gf_rerun_problems(
                    log, source, compiler, head, kind, side
                ):
                    self.fail(f"TR5 GF {key} {side}: {problem}")
                    return

    def test_no_open_regression(self) -> None:
        """No regression row stays open; residuals match the after logs."""
        context = self._gf_context()
        assert context is not None
        after, expected, entries, _head = context
        rows = after.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR5 GF record holds no rows")
            return
        open_label = after.get("open_regressions")
        if open_label != 0:
            self.fail("TR5 GF record does not report OPEN_REGRESSIONS=0")
            return
        for row in rows:
            if not isinstance(row, dict):
                continue
            if row.get("class") != GF_BEFORE_REGRESSION:
                continue
            key = (str(row.get("workspace")), str(row.get("kind")))
            entry = entries.get(key)
            if entry is None:
                self.fail(f"TR5 GF regression row {key} has no fixes entry")
                return
            if entry.get("status") != "pm-decision":
                self.fail(f"TR5 GF regression row {key} is not a pm-decision")
                return
            rerun_b = row.get("rerun_b")
            if not isinstance(rerun_b, dict):
                self.fail(f"TR5 GF regression row {key} holds no side-B row")
                return
            want = row.get("residual")
            kind = expected.get(key, {}).get("kind")
            if kind == "types":
                got = [list(t) for t in {tuple(t) for t in rerun_b.get("diagnostics", [])}]
            else:
                got = [list(p) for p in rerun_b.get("failures", [])]
            if sorted(map(tuple, want or [])) != sorted(map(tuple, got)):
                self.fail(f"TR5 GF regression row {key} residual differs from side B")
                return
            if kind == "types":
                log = _gf_log(self, rerun_b.get("log"), f"GF {key} residual")
                if log is None:
                    return
                buckets: dict[str, int] = {}
                for file_name, _line, code, message in _bucket_b_log_lines(log):
                    bucket = diag_bucket(code, message)
                    buckets[bucket] = buckets.get(bucket, 0) + 1
                if row.get("residual_buckets") != buckets:
                    self.fail(
                        f"TR5 GF regression row {key} residual_buckets differ "
                        "from the recomputed buckets"
                    )
                    return

    def test_summary_recomputed(self) -> None:
        """The GF summary integers and verdict follow from the rows."""
        context = self._gf_context()
        assert context is not None
        after, expected, _entries, _head = context
        rows = after.get("rows")
        summary = after.get("summary")
        if not isinstance(rows, list) or not rows:
            self.fail("TR5 GF record holds no rows")
            return
        if not isinstance(summary, dict):
            self.fail("TR5 GF record holds no summary object")
            return
        for row in rows:
            if not isinstance(row, dict):
                continue
            got_class, _reason = gf_classify(
                str(row.get("kind")), row.get("rerun_a"), row.get("rerun_b")
            )
            if got_class != row.get("class"):
                self.fail("TR5 GF row class differs from the recomputation")
                return
        labels = after.get("labels_5b8")
        label_count = len(labels) if isinstance(labels, list) else 0
        late_count = sum(1 for r in rows if expected.get(
            (str(r.get("workspace")), str(r.get("kind"))), {}
        ).get("late"))
        for problem in _gf_summary_problems(summary, rows, late_count, label_count):
            self.fail(problem)
            return

    def test_reading_advantage_stays_invalid(self) -> None:
        """Reading Advantage stays invalid-measurement at GF."""
        after = _gf_after(self)
        if after is None:
            return
        labels = after.get("labels_invalid")
        if not isinstance(labels, list) or not labels:
            self.fail("TR5 GF record lists no invalid-measurement label")
            return
        has_reading = any(
            isinstance(item, dict) and str(item.get("workspace")) == "apps/reading-advantage"
            for item in labels
        )
        if not has_reading:
            self.fail("TR5 GF record drops the reading-advantage invalid label")
            return
        for row in after.get("rows", []):
            if (
                isinstance(row, dict)
                and str(row.get("workspace")) == "apps/reading-advantage"
                and row.get("class") == "unchanged-pass"
            ):
                self.fail("TR5 GF marks reading-advantage unchanged-pass")
                return

    def test_dual_green_recorded(self) -> None:
        """Fixed rows are dual-green with a committed-config side-A log."""
        context = self._gf_context()
        assert context is not None
        after, expected, entries, head = context
        rows = after.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR5 GF record holds no rows")
            return
        fixed = 0
        for row in rows:
            if not isinstance(row, dict) or row.get("fix_status") != "fixed":
                continue
            fixed += 1
            key = (str(row.get("workspace")), str(row.get("kind")))
            entry = entries.get(key)
            if entry is None or entry.get("dual_green") is not True:
                self.fail(f"TR5 fixed row {key} has no dual_green=true entry")
                return
            if row.get("dual_green") is not True:
                self.fail(f"TR5 fixed row {key} has no dual_green=true record")
                return
            for side, compiler in (("a", "5.9.3"), ("b", "7.0.2")):
                source = row.get(f"rerun_{side}")
                if not isinstance(source, dict):
                    self.fail(f"TR5 fixed row {key} holds no rerun_{side}")
                    return
                log = _gf_log(self, source.get("log"), f"GF {key} {side}")
                if log is None:
                    return
                if _labeled_line_value(log, "TSC_VERSION=") != f"Version {compiler}":
                    self.fail(f"TR5 fixed row {key} {side} names the wrong compiler")
                    return
                if side == "a":
                    if not _g2_control_config_ok(log):
                        self.fail(
                            f"TR5 fixed row {key} side A has no committed config"
                        )
                        return
                    if _g2_compiler_proof(log) != "5.9.3":
                        self.fail(
                            f"TR5 fixed row {key} side A has no TS_MODULE proof"
                        )
                        return
        if fixed == 0:
            self.fail("TR5 GF record holds no fixed row")
            return
        # The G1 side-A proof gap is closed by the final re-run, not by the
        # old G1 logs.  Every G1 fixed row must carry both side-A labels.
        g1_fixed = [
            row
            for row in rows
            if isinstance(row, dict)
            and row.get("fix_status") == "fixed"
            and str(row.get("fix_group")) == "G1"
        ]
        if not g1_fixed:
            self.fail("TR5 GF record holds no G1 fixed row")
            return
        del expected, head

    def test_pm_decision_rows_cited(self) -> None:
        """Each remaining regression row carries its decision reference."""
        context = self._gf_context()
        assert context is not None
        after, _expected, entries, _head = context
        rows = after.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR5 GF record holds no rows")
            return
        pm_rows = [
            row
            for row in rows
            if isinstance(row, dict)
            and row.get("class") == GF_BEFORE_REGRESSION
        ]
        if not pm_rows:
            self.fail("TR5 GF record holds no remaining regression row")
            return
        for row in pm_rows:
            key = (str(row.get("workspace")), str(row.get("kind")))
            entry = entries.get(key)
            if entry is None:
                self.fail(f"TR5 GF regression row {key} has no fixes entry")
                return
            ref = str(row.get("decision_ref") or entry.get("decision_ref") or "")
            if ref not in ("JA-1", "Q7"):
                self.fail(f"TR5 GF regression row {key} cites no JA-1 or Q7")
                return
            path = str(row.get("decision_file") or entry.get("decision_file") or "")
            if not path or not path.endswith(".md"):
                self.fail(f"TR5 GF regression row {key} cites no decision file")
                return
            if TRACK_ID not in path and not path.startswith("pm-decisions/"):
                self.fail(f"TR5 GF regression row {key} decision file is out of track")

    def test_late_regressions_listed(self) -> None:
        """Every TR5 late regression appears as a GF row with a residual."""
        context = self._gf_context()
        assert context is not None
        _after, expected, _entries, _head = context
        late = _gf_late_rows(self)
        by_key = {
            (str(r.get("workspace")), str(r.get("kind") or "types")): r
            for r in late
        }
        after = _gf_after(self)
        assert after is not None
        rows = {
            (str(r.get("workspace")), str(r.get("kind"))): r
            for r in after.get("rows", [])
            if isinstance(r, dict)
        }
        for key, source in by_key.items():
            row = rows.get(key)
            if row is None:
                self.fail(f"TR5 GF record drops late row {key}")
                return
            if row.get("before_class") != GF_BEFORE_LATE:
                self.fail(f"TR5 GF late row {key} has no late before_class")
                return
            ref = str(row.get("decision_ref") or source.get("decision_ref") or "")
            if ref not in ("JA-1", "Q7"):
                self.fail(f"TR5 GF late row {key} cites no decision reference")
                return
            want = {tuple(t) for t in source.get("triples", [])}
            got = {tuple(t) for t in row.get("residual", [])}
            if want != got:
                self.fail(f"TR5 GF late row {key} residual differs from fixes.json")
                return
            if not expected[key]["late"]:
                self.fail(f"TR5 GF late row {key} is not recomputed as late")

    def test_labels_5b8_unchanged_pass(self) -> None:
        """The 27 missing-row workspaces become unchanged-pass at GF."""
        after = _gf_after(self)
        if after is None:
            return
        labels = after.get("labels_5b8")
        if not isinstance(labels, list) or not labels:
            self.fail("TR5 GF record holds no 5b.8 label list")
            return
        for name in labels:
            if not isinstance(name, str) or not name.strip():
                self.fail("TR5 GF 5b.8 label list holds a blank name")
                return
        tr4 = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        rows = tr4.get("rows")
        if not isinstance(rows, list):
            self.fail("TR4 record holds no rows")
            return
        missing = {
            str(row.get("workspace"))
            for row in rows
            if isinstance(row, dict)
            and row.get("class") == "invalid-measurement"
            and row.get("kind") == "tests"
            and "missing-row" in str(row.get("reason", ""))
        }
        if not missing or set(labels) != missing:
            self.fail("TR5 GF 5b.8 names differ from the TR4 missing-row set")
            return
        for row in tr4.get("rows", []):
            if (
                isinstance(row, dict)
                and str(row.get("workspace")) in missing
                and row.get("class") != "invalid-measurement"
            ):
                self.fail("TR4 frozen record was relabeled at GF")
                return

    def test_tr4_frozen(self) -> None:
        """The TR4 regression record is unchanged since P3_TR5_BASE."""
        base = _tr5_base_sha(self)
        rel = f"measure/archive/{TRACK_ID}/{REGRESSIONS_REL}"
        code, _out = _run_git(["diff", "--quiet", base, "--", rel])
        if code != 0:
            self.fail("TR4 regressions.json changed after P3_TR5_BASE")
            return
        code, _out = _run_git(
            ["diff", "--quiet", base, "--", f"measure/archive/{TRACK_ID}/evidence/phase3/trial/tests-ts7.json"]
        )
        if code != 0:
            self.fail("TR4 tests-ts7.json changed after P3_TR5_BASE")

    def test_patch_stack_applies(self) -> None:
        """G1, G2, and G3 apply in order and each applies alone."""
        after = _gf_after(self)
        if after is None:
            return
        base = str(after.get("trial_base_sha") or "")
        code, _out = _run_git(["rev-parse", "--verify", base]) if base else (1, "")
        if code != 0:
            self.fail("TR5 GF record names no resolving trial_base_sha")
            return
        patches: list[str] = []
        for group in GF_STACK_GROUPS:
            rel = f"evidence/phase3/trial/patches/{group}.patch"
            text = _read_text(TRACK_DIR / rel)
            if text is None or not text.strip():
                self.fail(f"TR5 GF patch is missing or empty: {rel}")
                return
            patches.append(text)
        if not _gf_stack_applies(patches, base):
            self.fail("TR5 GF patch stack does not apply in order to trial base")
            return
        for group, patch in zip(GF_STACK_GROUPS, patches):
            try:
                applied = apply_patch_to_base(patch, base)
            except ValueError as exc:
                self.fail(f"TR5 GF patch {group} does not apply alone: {exc}")
                return
            if not applied:
                self.fail(f"TR5 GF patch {group} applies to no path")
                return

    def test_patch_stack_complete_for_tr8(self) -> None:
        """TR8 has a patch for each trial commit and the install commit."""
        after = _gf_after(self)
        if after is None:
            return
        fixes = _load_fixes(self)
        groups = fixes.get("groups")
        if not isinstance(groups, list):
            self.fail("TR5 fixes.json holds no groups")
            return
        recorded = {
            str(g.get("id")): str(g.get("patch", ""))
            for g in groups
            if isinstance(g, dict)
        }
        for group in GF_STACK_GROUPS:
            rel = recorded.get(group) or f"evidence/phase3/trial/patches/{group}.patch"
            text = _read_text(TRACK_DIR / rel)
            if text is None or not patch_paths(text):
                self.fail(f"TR5 TR8 patch {group} is missing or empty")
                return
        install_text = _read_text(TRACK_DIR / GF_INSTALL_PATCH_REL)
        if install_text is None or not patch_paths(install_text):
            self.fail("TR5 TR8 install patch is missing or empty")
            return
        code, parent = _run_git(["rev-parse", "--verify", f"{GF_INSTALL_COMMIT}^"])
        if code != 0:
            self.fail("TR5 install commit parent does not resolve")
            return
        try:
            applied = apply_patch_to_base(install_text, parent.strip().splitlines()[0])
        except ValueError as exc:
            self.fail(f"TR5 install patch does not apply to its parent: {exc}")
            return
        paths = set(applied)
        if paths != {"pnpm-lock.yaml", "pnpm-workspace.yaml"}:
            self.fail("TR5 install patch paths differ from the install commit")
            return
        if str(after.get("trial_install_commit") or "") != GF_INSTALL_COMMIT:
            self.fail("TR5 GF record names the wrong install commit")
            return

    def test_state_restored(self) -> None:
        """The final log proves one compiler and equal snapshots."""
        after = _gf_after(self)
        if after is None:
            return
        gates = after.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR5 GF record holds no gates")
            return
        state = [g for g in gates if isinstance(g, dict) and str(g.get("id", "")).startswith("TR5-final-state")]
        if len(state) != 1:
            self.fail("TR5 GF record holds no single final-state gate")
            return
        log = _gf_log(self, state[0].get("log"), "TR5 final state")
        if log is None:
            return
        for label, want in (
            ("TSC_VERSION=", "Version 7.0.2"),
            ("TS59_VERSION=", "Version 5.9.3"),
            ("TS_SINGLE=", "1"),
            ("MAIN_SNAPSHOT_EQUAL=", "1"),
            ("ROLE_SNAPSHOT_EQUAL=", "1"),
            ("OPEN_REGRESSIONS=", "0"),
            ("PATCH_STACK_APPLIES=", "1"),
            ("KNOWN_RED_UNCHANGED=", "1"),
            ("DIRTY=", "0"),
            ("PROBE=", "0"),
        ):
            if _labeled_line_value(log, label) != want:
                self.fail(f"TR5 final state log lacks {label}{want}")
                return
        head = self._gf_context()
        if head is None:
            return
        if _labeled_line_value(log, "TRIAL_HEAD=") != head[3]:
            self.fail("TR5 final state log TRIAL_HEAD differs from the record")
            return
        driver = _labeled_line_value(log, "DRIVER=")
        if driver is None:
            self.fail("TR5 final state log names no committed driver")
            return

    def test_rerun_logs_labeled(self) -> None:
        """Every final rerun log uses only labeled, git-derived values."""
        context = self._gf_context()
        assert context is not None
        after, expected, _entries, head = context
        rows = after.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR5 GF record holds no rows")
            return
        for row in rows:
            if not isinstance(row, dict):
                continue
            key = (str(row.get("workspace")), str(row.get("kind")))
            kind = expected.get(key, {}).get("kind", str(row.get("kind")))
            for side, compiler in (("a", "5.9.3"), ("b", "7.0.2")):
                source = row.get(f"rerun_{side}")
                if not isinstance(source, dict):
                    self.fail(f"TR5 GF row {key} holds no rerun_{side}")
                    return
                log = _gf_log(self, source.get("log"), f"GF {key} {side}")
                if log is None:
                    return
                for problem in _gf_rerun_problems(
                    log, source, compiler, head, kind, side
                ):
                    self.fail(f"TR5 GF {key} {side}: {problem}")
                    return
                if _labeled_line_value(log, "DRIVER=") is None:
                    self.fail(f"TR5 GF {key} {side} names no DRIVER")
                    return

    def test_gate_entries_valid(self) -> None:
        """GF gate timing is measured, unclipped, and labeled."""
        after = _gf_after(self)
        if after is None:
            return
        gates = after.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR5 GF record holds no gates")
            return
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR5 GF record holds a non-object gate")
                return
            for key in ("elapsed_s", "wall_total_s", "retries", "start_epoch"):
                value = gate.get(key)
                if not isinstance(value, int) or isinstance(value, bool) or value < 0:
                    self.fail(f"TR5 GF gate {gate.get('id')} has no integer {key}")
                    return
            if gate["wall_total_s"] < gate["elapsed_s"]:
                self.fail("TR5 GF gate wall_total_s is clipped below elapsed_s")
                return
            log = _gf_log(self, gate.get("log"), f"GF gate {gate.get('id')}")
            if log is None:
                return
            for label, key in (
                ("ELAPSED_S=", "elapsed_s"),
                ("WALL_TOTAL_S=", "wall_total_s"),
                ("RETRIES=", "retries"),
            ):
                value = _labeled_line_value(log, label)
                try:
                    seen = int(value) if value is not None else None
                except ValueError:
                    seen = None
                if seen != gate[key]:
                    self.fail(f"TR5 GF gate log {label[:-1]} differs from the record")
                    return
            for label in ("HEAVY_PRIORITY=p2", "HEAVY_MAX_LOAD=6", "HEAVY_LOAD_WAIT_S=60"):
                if not any(line.strip() == label for line in log.splitlines()):
                    self.fail(f"TR5 GF gate log lacks {label}")
                    return

    def test_known_red_set_unchanged(self) -> None:
        """The known stale failing names stay unchanged at GF."""
        after = _gf_after(self)
        if after is None:
            return
        names = after.get("known_red_set")
        if not isinstance(names, list) or not names:
            self.fail("TR5 GF record holds no known_red_set")
            return
        if {str(name) for name in names} != set(GF_KNOWN_RED_NAMES):
            self.fail("TR5 GF known_red_set differs from the 5b.10 set")
            return
        state = [
            g
            for g in after.get("gates", [])
            if isinstance(g, dict) and str(g.get("id", "")).startswith("TR5-final-state")
        ]
        if len(state) != 1:
            self.fail("TR5 GF record holds no single final-state gate")
            return
        log = _gf_log(self, state[0].get("log"), "TR5 known red")
        if log is None:
            return
        if _labeled_line_value(log, "KNOWN_RED_UNCHANGED=") != "1":
            self.fail("TR5 final state log lacks KNOWN_RED_UNCHANGED=1")

    def test_green_commits_after_tr5_base(self) -> None:
        """Every listed Green commit descends from P3_TR5_BASE."""
        base = _tr5_base_sha(self)
        commits = os.environ.get("P3_GREEN_COMMITS", "").split()
        if not commits:
            self.fail("P3_GREEN_COMMITS is unset or empty")
            return
        for sha in commits:
            code, out = _run_git(["show", "--name-only", "--format=", sha])
            if code != 0:
                self.fail(f"TR5 Green commit does not resolve: {sha}")
                return
            touched = [
                line
                for line in out.splitlines()
                if line.startswith("evidence/phase3/trial/fixes.json")
                or line.startswith("evidence/phase3/trial/patches/")
                or line.startswith("evidence/phase3/trial/regressions-after.json")
                or line.startswith("evidence/phase3/pm-decisions/")
            ]
            if not touched:
                continue
            code, _out = _run_git(["merge-base", "--is-ancestor", base, sha])
            if code != 0:
                self.fail(f"TR5 Green commit {sha} predates P3_TR5_BASE")
                return

    def test_positive_control(self) -> None:
        """An exact contract-exact GF fixture passes every shared rule."""
        head = "f08a0339ad25c80ceaf014afa93c82dfae9f1884"
        clean_log = (
            "TRIAL_HEAD=" + head + "\n"
            "TSC_VERSION=Version 7.0.2\n"
            "DIRTY=0\nPROBE=0\n"
            "SCRIPT_EXIT=0\nDIAGNOSTICS=0\n"
            "DRIVER=measure/tracks/x/evidence/phase3/trial/gate.py\n"
        )
        a_log = (
            "TRIAL_HEAD=" + head + "\n"
            "TSC_VERSION=Version 5.9.3\n"
            "DIRTY=0\nPROBE=0\n"
            "CONTROL_CONFIG=committed\n"
            "TS_MODULE=/wt/.ts59/node_modules/typescript/lib/typescript.js VERSION=5.9.3\n"
            "SCRIPT_EXIT=0\nDIAGNOSTICS=0\n"
            "DRIVER=measure/tracks/x/evidence/phase3/trial/gate.py\n"
        )
        clean = {
            "exit_status": 0,
            "diagnostics": [],
            "diagnostic_count": 0,
            "failures": [],
            "tests_total": 3,
            "tests_passed": 3,
            "tests_failed": 0,
        }
        self.assertEqual(
            gf_classify("tests", None, clean),
            ("unchanged-pass", GF_UNCHANGED_PASS_LABEL),
        )
        self.assertEqual(gf_classify("tests", clean, clean), ("unchanged-pass", ""))
        self.assertEqual(
            gf_classify("types", clean, clean), ("unchanged-pass", "")
        )
        self.assertEqual(_gf_rerun_problems(clean_log, clean, "7.0.2", head, "types", "b"), [])
        self.assertEqual(_gf_rerun_problems(a_log, clean, "5.9.3", head, "types", "a"), [])
        want = {
            "key": ("demo/ws", "types"),
            "kind": "types",
            "before": GF_BEFORE_REGRESSION,
            "diff": [],
            "late": False,
        }
        row = {
            "workspace": "demo/ws",
            "kind": "types",
            "class": "unchanged-pass",
            "cause_class": "types-default",
            "trial_compiler": "7.0.2",
            "before_class": GF_BEFORE_REGRESSION,
            "fix_group": "G1",
            "fix_status": "fixed",
            "rerun_a": clean,
            "rerun_b": clean,
            "residual": [],
        }
        self.assertEqual(_gf_row_shape_problems(row, want), [])
        rows = [row]
        summary = {
            "fixed": 1,
            "pm-decision": 0,
            "open": 0,
            "late": 0,
            "open_regressions": 0,
            "pm_decision_regressions": 0,
            "unchanged_pass_5b8": 1,
            "verdict_after": verdict(rows),
        }
        self.assertEqual(_gf_summary_problems(summary, rows, 0, 1), [])
        failing = dict(clean, exit_status=1, diagnostics=[["a.ts", 1, "TS2591"]], diagnostic_count=1)
        bad_log = clean_log.replace("DIAGNOSTICS=0", "DIAGNOSTICS=1")
        self.assertEqual(
            gf_classify("types", clean, failing)[0], "regression"
        )
        self.assertTrue(_gf_rerun_problems(bad_log, failing, "7.0.2", head, "types", "b"))

    def test_negative_variants(self) -> None:
        """One broken variant per shared rule fails that rule."""
        head = "f08a0339ad25c80ceaf014afa93c82dfae9f1884"
        clean = {
            "exit_status": 0,
            "diagnostics": [],
            "diagnostic_count": 0,
            "failures": [],
            "tests_total": 3,
            "tests_passed": 3,
            "tests_failed": 0,
        }
        clean_log = (
            f"TRIAL_HEAD={head}\nTSC_VERSION=Version 7.0.2\nDIRTY=0\nPROBE=0\n"
            "SCRIPT_EXIT=0\nDIAGNOSTICS=0\n"
        )
        # 5b.8 applies only to a passing test row with no control row.
        failed_test = dict(clean, exit_status=1, failures=[["a.test.ts", "x"]])
        self.assertEqual(
            gf_classify("tests", None, failed_test)[0], "invalid-measurement"
        )
        # A bare count without a label is never accepted.
        self.assertTrue(_gf_rerun_problems("DIAGNOSTICS=0\n1\n", clean, "7.0.2", head, "types", "b"))
        # A side-A log without the committed config and TS_MODULE proof fails.
        a_missing = (
            f"TRIAL_HEAD={head}\nTSC_VERSION=Version 5.9.3\nDIRTY=0\nPROBE=0\n"
            "SCRIPT_EXIT=0\nDIAGNOSTICS=0\n"
        )
        a_problems = _gf_rerun_problems(a_missing, clean, "5.9.3", head, "types", "a")
        self.assertTrue(any("CONTROL_CONFIG" in p for p in a_problems))
        self.assertTrue(any("TS_MODULE" in p for p in a_problems))
        # A wrong trial head, a stale DIRTY label, and a relabeled compiler fail.
        self.assertTrue(_gf_rerun_problems(clean_log.replace(head, "0" * 40), clean, "7.0.2", head, "types", "b"))
        self.assertTrue(_gf_rerun_problems(clean_log.replace("DIRTY=0", "DIRTY=1"), clean, "7.0.2", head, "types", "b"))
        self.assertTrue(_gf_rerun_problems(clean_log.replace("7.0.2", "5.9.3"), clean, "7.0.2", head, "types", "b"))
        # A residual row with a missing decision file or unknown status fails.
        want = {"key": ("demo/ws", "tests"), "kind": "tests", "before": GF_BEFORE_REGRESSION, "diff": [], "late": False}
        bad_row = {
            "workspace": "demo/ws",
            "kind": "tests",
            "class": "regression",
            "cause_class": "js-api-consumer",
            "trial_compiler": "7.0.2",
            "before_class": GF_BEFORE_REGRESSION,
            "fix_group": "G4",
            "fix_status": "pm-decision",
            "rerun_a": clean,
            "rerun_b": clean,
            "residual": [],
        }
        self.assertTrue(_gf_row_shape_problems(bad_row, want))
        bad_status = dict(bad_row, fix_status="open")
        self.assertTrue(_gf_row_shape_problems(bad_status, want))
        # An edited summary count fails the recount.
        rows = [dict(bad_row, decision_file="pm-decisions/js-api-consumer.md")]
        summary = {
            "fixed": 0,
            "pm-decision": 1,
            "open": 0,
            "late": 0,
            "open_regressions": 0,
            "pm_decision_regressions": 1,
            "unchanged_pass_5b8": 0,
            "verdict_after": verdict(rows),
        }
        self.assertEqual(_gf_summary_problems(summary, rows, 0, 0), [])
        self.assertTrue(_gf_summary_problems(dict(summary, fixed=1), rows, 0, 0))


# Round TR6 (7.1 beta extra data point) contracts live here. They extend the
# file without changing the TR1 to TR5 assertions above. Green writes
# `evidence/phase3/trial/beta-extra.json` and one driver per heavy gate under
# `evidence/phase3/trial/`. The beta never decides a gate: every row carries
# the label `extra data point` and `gate_use` false.
BETA_EXTRA_REL = "evidence/phase3/trial/beta-extra.json"
BETA_WORKSPACES = REPEAT_WORKSPACES
BETA_LABEL = "extra data point"
BETA_GATE_IDS = (
    "TR6-registry",
    "TR6-install-beta",
    "TR6-pair-packages-types",
    "TR6-pair-packages-domain",
    "TR6-pair-apps-primary-advantage",
    "TR6-restore",
)
BETA_VERSION_PATTERN = re.compile(r"^7\.1\.0-beta(\.\d+)?$")
BETA_STABLE_PATTERN = re.compile(r"^7\.0\.\d+$")
BETA_TOP_KEYS = ("registry", "worktree", "rows", "gates", "summary", "state_restored")
BETA_ROW_KEYS = (
    "workspace",
    "label",
    "gate_use",
    "compiler",
    "script",
    "beta_log",
    "beta_exit",
    "beta_diagnostics",
    "stable",
)
BETA_STABLE_KEYS = ("compiler", "log", "exit", "diagnostics")


def _beta_record(test: unittest.TestCase) -> dict[str, Any]:
    """Load the TR6 beta record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record.
    """
    path = TRACK_DIR / BETA_EXTRA_REL
    text = _read_text(path)
    if text is None:
        test.fail(f"TR6 beta record is missing: {BETA_EXTRA_REL}")
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR6 beta record does not parse: {exc}")
    assert isinstance(data, dict)
    return data


def _beta_log(test: unittest.TestCase, value: Any, what: str) -> str:
    """Read a TR6 gate log, or fail the calling test.

    Args:
        test: The calling test case.
        value: The log path value from the record.
        what: The field name for the message.

    Returns:
        The log text.
    """
    if not isinstance(value, str) or not value:
        test.fail(f"TR6 field {what} is not a log path")
    text = _read_text(REPO_ROOT / value)
    if text is None:
        test.fail(f"TR6 log is missing or unreadable: {value}")
    assert text is not None
    return text


def _beta_beta_tag(record: dict[str, Any]) -> str:
    """Return the registry beta tag, or "" when the block is broken.

    Args:
        record: The parsed beta record.

    Returns:
        The beta tag, or "" when it is missing or malformed.
    """
    registry = record.get("registry")
    if not isinstance(registry, dict):
        return ""
    tag = registry.get("beta_tag")
    if not isinstance(tag, str) or not BETA_VERSION_PATTERN.match(tag):
        return ""
    return tag


def _beta_row_shape_problems(
    row: Any, beta: str, stable: str
) -> list[str]:
    """Check one beta row without reading files.

    Args:
        row: The candidate row mapping.
        beta: The registry beta tag.
        stable: The paired stable compiler.

    Returns:
        The list of broken rules; empty when the row is exact.
    """
    if not isinstance(row, dict):
        return ["row is not a mapping"]
    problems: list[str] = []
    for key in BETA_ROW_KEYS:
        if key not in row:
            problems.append(f"row misses key: {key}")
    if row.get("workspace") not in BETA_WORKSPACES:
        problems.append(f"row workspace is not a beta workspace: {row.get('workspace')}")
    if row.get("label") != BETA_LABEL:
        problems.append("row label is not the extra data point label")
    if row.get("gate_use") is not False:
        problems.append("row gate_use is not false")
    if row.get("compiler") != beta:
        problems.append("row compiler differs from the registry beta tag")
    if row.get("script") != "tsc --noEmit":
        if row.get("status") != "not-available":
            problems.append("non-tsc row lacks the not-available status")
        return problems
    if not isinstance(row.get("beta_exit"), int):
        problems.append("row beta_exit is not an integer")
    if not isinstance(row.get("beta_diagnostics"), int):
        problems.append("row beta_diagnostics is not an integer")
    inner = row.get("stable")
    if not isinstance(inner, dict):
        problems.append("row stable block is not a mapping")
        return problems
    for key in BETA_STABLE_KEYS:
        if key not in inner:
            problems.append(f"row stable misses key: {key}")
    if inner.get("compiler") != stable:
        problems.append("row stable compiler differs from the paired stable")
    return problems


def _beta_pair_log_problems(
    text: str, row: dict[str, Any], beta: str, stable: str, head: str
) -> list[str]:
    """Check one pair log without reading other files.

    Args:
        text: The pair log text.
        row: The beta row the log must match.
        beta: The registry beta tag.
        stable: The paired stable compiler.
        head: The measured trial head.

    Returns:
        The list of broken rules; empty when the log is exact.
    """
    problems: list[str] = []
    for label, want in (
        ("TRIAL_HEAD=", head),
        ("DIRTY=", "0"),
        ("PROBE=", "0"),
        ("TSC_VERSION=", f"Version {beta}"),
        ("STABLE_TSC_VERSION=", f"Version {stable}"),
    ):
        got = _labeled_line_value(text, label)
        if got != want:
            problems.append(f"pair log label {label}is not {want!r}")
    inner = row.get("stable")
    assert isinstance(inner, dict)
    for label, want in (
        ("EXIT_B=", row.get("beta_exit")),
        ("DIAG_B=", row.get("beta_diagnostics")),
        ("EXIT_A=", inner.get("exit")),
        ("DIAG_A=", inner.get("diagnostics")),
    ):
        got = _labeled_line_value(text, label)
        if got != str(want):
            problems.append(f"pair log label {label}differs from the row")
    return problems


def _beta_gate_entry_problems(gate: Any) -> list[str]:
    """Check one TR6 gate entry without reading files.

    Args:
        gate: The candidate gate mapping.

    Returns:
        The list of broken rules; empty when the entry is exact.
    """
    if not isinstance(gate, dict):
        return ["gate entry is not a mapping"]
    problems: list[str] = []
    for key in ("heavy", "heavy_command", "log", "start_epoch", "exit",
                "elapsed_s", "wall_total_s", "retries"):
        if key not in gate:
            problems.append(f"gate misses key: {key}")
    gate_id = gate.get("id", "?")
    if gate.get("heavy"):
        command = gate.get("heavy_command", "")
        if "HEAVY_PRIORITY=p2" not in command or "HEAVY_MIN_AVAIL_MB=1500" not in command:
            problems.append(f"heavy gate {gate_id} misses the p2 priority labels")
        if "driver" not in gate:
            problems.append(f"heavy gate {gate_id} names no committed driver")
        if gate.get("exit") != 0:
            problems.append(f"gate {gate_id} exit is not 0")
    elapsed = gate.get("elapsed_s")
    if not isinstance(elapsed, (int, float)) or elapsed >= JOB_CAP_S:
        problems.append(f"gate {gate_id} elapsed time hits the job cap")
    wall = gate.get("wall_total_s")
    if not isinstance(wall, (int, float)):
        problems.append(f"gate {gate_id} wall_total_s is not a number")
    elif isinstance(elapsed, (int, float)) and wall < elapsed:
        problems.append(f"gate {gate_id} wall_total_s is clipped below elapsed_s")
    retries = gate.get("retries")
    if not isinstance(retries, int) or retries < 0:
        problems.append(f"gate {gate_id} retries is not a non-negative integer")
    start = gate.get("start_epoch")
    if not isinstance(start, int):
        problems.append(f"gate {gate_id} start_epoch is not an integer")
    return problems


def _beta_gate_log_problems(
    text: str, gate: dict[str, Any], beta: str, head: str
) -> list[str]:
    """Check one TR6 gate log without reading other files.

    Args:
        text: The gate log text.
        gate: The gate entry the log must match.
        beta: The registry beta tag.
        head: The measured trial head.

    Returns:
        The list of broken rules; empty when the log is exact.
    """
    gate_id = gate.get("id", "?")
    problems: list[str] = []
    if gate.get("id") == "TR6-registry":
        if _labeled_line_value(text, "TS_BETA_TAG=") != beta:
            problems.append("registry log TS_BETA_TAG differs from the beta tag")
        return problems
    if gate.get("heavy"):
        if not any(line.startswith("HEAVY_RUN_ACTIVE=1") for line in text.splitlines()):
            problems.append(f"gate {gate_id} log misses HEAVY_RUN_ACTIVE=1")
        if not any(line.startswith("HEAVY_PRIORITY=p2") for line in text.splitlines()):
            problems.append(f"gate {gate_id} log misses HEAVY_PRIORITY=p2")
    for label, want in (("TRIAL_HEAD=", head), ("DIRTY=", "0"), ("PROBE=", "0")):
        if _labeled_line_value(text, label) != want:
            problems.append(f"gate {gate_id} log label {label}is not {want!r}")
    return problems


def _beta_install_problems(text: str, command: str) -> list[str]:
    """Check the side-install isolation without reading other files.

    Args:
        text: The install gate log text.
        command: The install gate heavy command.

    Returns:
        The list of broken rules; empty when the install is isolated.
    """
    problems: list[str] = []
    for fragment in ("npm install --prefix", ".ts71-beta", "--no-package-lock",
                     "--ignore-scripts"):
        if fragment not in command:
            problems.append(f"install command misses {fragment!r}")
    if "pnpm" in command:
        problems.append("install command uses pnpm instead of the side directory")
    for label, want in (("TRIAL_HEAD=", None), ("DIRTY=", "0"), ("PROBE=", "0"),
                        ("LOCK_CHANGED=", "0")):
        got = _labeled_line_value(text, label)
        if want is None:
            if got is None or not re.fullmatch(r"[0-9a-f]{40}", got):
                problems.append("install log TRIAL_HEAD is not a measured head")
        elif got != want:
            problems.append(f"install log label {label}is not {want!r}")
    if "pnpm-lock.yaml" not in text or "pnpm-workspace.yaml" not in text:
        problems.append("install log names no lockfile isolation proof")
    return problems


def _beta_state_problems(
    state: Any, text: str, stable: str
) -> list[str]:
    """Check the restored trial state without reading other files.

    Args:
        state: The state_restored block.
        text: The restore gate log text.
        stable: The paired stable compiler.

    Returns:
        The list of broken rules; empty when the trial is restored.
    """
    problems: list[str] = []
    if not isinstance(state, dict):
        return ["state_restored is not a mapping"]
    if state.get("tsc_version") != stable:
        problems.append("restored tsc_version differs from the stable compiler")
    if _labeled_line_value(text, "TSC_VERSION=") != f"Version {stable}":
        problems.append("restore log TSC_VERSION is not the stable version")
    if _labeled_line_value(text, "TS_SINGLE=") != "1":
        problems.append("restore log TS_SINGLE is not 1")
    return problems


class P3TrialBetaTests(unittest.TestCase):
    """TR6 record: the 7.1 beta as one extra data point (5b.8, TR6)."""

    def _beta_context(self) -> tuple[dict[str, Any], str, str, str] | None:
        """Load the beta record and the recomputed shared facts.

        Returns:
            The record, beta tag, stable compiler, and trial head, or None
            after a failure.
        """
        record = _beta_record(self)
        for key in BETA_TOP_KEYS:
            if key not in record:
                self.fail(f"TR6 beta record misses key: {key}")
                return None
        _no_forbidden_keys(self, record, BETA_EXTRA_REL)
        beta = _beta_beta_tag(record)
        if not beta:
            self.fail("TR6 registry beta_tag is not a 7.1.0-beta version")
            return None
        registry = record["registry"]
        assert isinstance(registry, dict)
        tags_text = _beta_log(self, registry.get("dist_tags_log"), "registry.dist_tags_log")
        if _labeled_line_value(tags_text, "TS_BETA_TAG=") != beta:
            self.fail("TR6 dist-tags log TS_BETA_TAG differs from the beta tag")
            return None
        rows = record.get("rows")
        if not isinstance(rows, list) or not rows:
            self.fail("TR6 beta rows list is empty")
            return None
        assert isinstance(rows, list)
        stables = {
            str(row["stable"]["compiler"])
            for row in rows
            if isinstance(row, dict) and isinstance(row.get("stable"), dict)
        }
        if len(stables) != 1:
            self.fail("TR6 rows name no single paired stable compiler")
            return None
        stable = next(iter(stables))
        if not BETA_STABLE_PATTERN.match(stable):
            self.fail(f"TR6 paired stable {stable} is not a 7.0.x version")
            return None
        worktree = record.get("worktree")
        if not isinstance(worktree, dict):
            self.fail("TR6 worktree block is not a mapping")
            return None
        head = worktree.get("trial_head")
        if not isinstance(head, str) or not re.fullmatch(r"[0-9a-f]{40}", head):
            self.fail("TR6 worktree trial_head is not a commit id")
            return None
        return record, beta, stable, head

    def test_positive_control(self) -> None:
        """An exact-contract record passes every TR6 rule."""
        beta = "7.1.0-beta"
        stable = "7.0.2"
        head = "a" * 40
        row: dict[str, Any] = {
            "workspace": "packages/types",
            "label": BETA_LABEL,
            "gate_use": False,
            "compiler": beta,
            "script": "tsc --noEmit",
            "beta_log": "evidence/phase3/trial/raw-logs/TR6-pair-packages-types.log",
            "beta_exit": 1,
            "beta_diagnostics": 3,
            "stable": {
                "compiler": stable,
                "log": "evidence/phase3/trial/raw-logs/TR6-pair-packages-types.log",
                "exit": 0,
                "diagnostics": 0,
            },
        }
        self.assertEqual(_beta_row_shape_problems(row, beta, stable), [])
        text = (
            f"TRIAL_HEAD={head}\nDIRTY=0\nPROBE=0\n"
            f"TSC_VERSION=Version {beta}\nSTABLE_TSC_VERSION=Version {stable}\n"
            "EXIT_B=1\nDIAG_B=3\nEXIT_A=0\nDIAG_A=0\n"
        )
        self.assertEqual(_beta_pair_log_problems(text, row, beta, stable, head), [])
        gate: dict[str, Any] = {
            "id": "TR6-pair-packages-types",
            "heavy": True,
            "heavy_command": "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 tsc",
            "driver": "evidence/phase3/trial/gate-tr6-pair.py",
            "log": "evidence/phase3/trial/raw-logs/TR6-pair-packages-types.log",
            "start_epoch": 1700000000,
            "exit": 0,
            "elapsed_s": 12,
            "wall_total_s": 12,
            "retries": 0,
        }
        self.assertEqual(_beta_gate_entry_problems(gate), [])
        gate_text = (
            f"HEAVY_RUN_ACTIVE=1\nHEAVY_PRIORITY=p2\nTRIAL_HEAD={head}\nDIRTY=0\nPROBE=0\n"
        )
        self.assertEqual(_beta_gate_log_problems(gate_text, gate, beta, head), [])
        install_text = (
            f"TRIAL_HEAD={head}\nDIRTY=0\nPROBE=0\nLOCK_CHANGED=0\n"
            "pnpm-lock.yaml unchanged\npnpm-workspace.yaml unchanged\n"
        )
        install_command = (
            "npm install --prefix /wt/.ts71-beta --no-package-lock --ignore-scripts"
        )
        self.assertEqual(_beta_install_problems(install_text, install_command), [])
        state = {"tsc_version": stable}
        state_text = f"TSC_VERSION=Version {stable}\nTS_SINGLE=1\n"
        self.assertEqual(_beta_state_problems(state, state_text, stable), [])
        stable_rows = [
            {"workspace": ws, "class": "regression", "trial_compiler": stable}
            for ws in BETA_WORKSPACES
        ]
        self.assertEqual(verdict(stable_rows), "regressions-found")

    def test_negative_variants(self) -> None:
        """Each broken variant fails exactly one TR6 rule."""
        beta = "7.1.0-beta"
        stable = "7.0.2"
        head = "a" * 40
        good_row: dict[str, Any] = {
            "workspace": "packages/domain",
            "label": BETA_LABEL,
            "gate_use": False,
            "compiler": beta,
            "script": "tsc --noEmit",
            "beta_log": "x.log",
            "beta_exit": 0,
            "beta_diagnostics": 0,
            "stable": {"compiler": stable, "log": "x.log", "exit": 0, "diagnostics": 0},
        }
        self.assertTrue(_beta_row_shape_problems("row", beta, stable))
        self.assertTrue(
            _beta_row_shape_problems({**good_row, "label": "gate"}, beta, stable)
        )
        self.assertTrue(
            _beta_row_shape_problems({**good_row, "gate_use": True}, beta, stable)
        )
        self.assertTrue(
            _beta_row_shape_problems({**good_row, "compiler": stable}, beta, stable)
        )
        self.assertTrue(
            _beta_row_shape_problems(
                {**good_row, "script": "vinext build"}, beta, stable
            )
        )
        other_ok = {**good_row, "script": "vinext build", "status": "not-available"}
        self.assertEqual(_beta_row_shape_problems(other_ok, beta, stable), [])
        good_text = (
            f"TRIAL_HEAD={head}\nDIRTY=0\nPROBE=0\n"
            f"TSC_VERSION=Version {beta}\nSTABLE_TSC_VERSION=Version {stable}\n"
            "EXIT_B=0\nDIAG_B=0\nEXIT_A=0\nDIAG_A=0\n"
        )
        self.assertEqual(_beta_pair_log_problems(good_text, good_row, beta, stable, head), [])
        self.assertTrue(
            _beta_pair_log_problems(
                good_text.replace("DIRTY=0", "DIRTY=1"), good_row, beta, stable, head
            )
        )
        self.assertTrue(
            _beta_pair_log_problems(
                good_text.replace(f"Version {beta}", f"Version {stable}"),
                good_row, beta, stable, head,
            )
        )
        good_gate: dict[str, Any] = {
            "id": "TR6-pair-packages-domain",
            "heavy": True,
            "heavy_command": "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 tsc",
            "driver": "evidence/phase3/trial/gate-tr6-pair.py",
            "log": "x.log",
            "start_epoch": 1700000000,
            "exit": 0,
            "elapsed_s": 12,
            "wall_total_s": 15,
            "retries": 1,
        }
        self.assertEqual(_beta_gate_entry_problems(good_gate), [])
        clipped = {**good_gate, "wall_total_s": 5}
        self.assertTrue(_beta_gate_entry_problems(clipped))
        no_driver = {k: v for k, v in good_gate.items() if k != "driver"}
        self.assertTrue(_beta_gate_entry_problems(no_driver))
        gate_text = f"HEAVY_RUN_ACTIVE=1\nHEAVY_PRIORITY=p2\nTRIAL_HEAD={head}\nDIRTY=0\nPROBE=0\n"
        self.assertEqual(
            _beta_gate_log_problems(gate_text, good_gate, beta, head), []
        )
        self.assertTrue(
            _beta_gate_log_problems(
                gate_text.replace("PROBE=0", "PROBE=1"), good_gate, beta, head
            )
        )
        install_text = (
            f"TRIAL_HEAD={head}\nDIRTY=0\nPROBE=0\nLOCK_CHANGED=0\n"
            "pnpm-lock.yaml unchanged\npnpm-workspace.yaml unchanged\n"
        )
        install_command = (
            "npm install --prefix /wt/.ts71-beta --no-package-lock --ignore-scripts"
        )
        self.assertEqual(_beta_install_problems(install_text, install_command), [])
        self.assertTrue(_beta_install_problems(install_text, "pnpm add typescript@beta"))
        state = {"tsc_version": stable}
        state_text = f"TSC_VERSION=Version {stable}\nTS_SINGLE=1\n"
        self.assertEqual(_beta_state_problems(state, state_text, stable), [])
        self.assertTrue(
            _beta_state_problems(
                state, state_text.replace("TS_SINGLE=1", "TS_SINGLE=0"), stable
            )
        )
        with self.assertRaises(ValueError):
            verdict(
                [
                    {"workspace": "packages/types", "class": "regression",
                     "trial_compiler": beta}
                ]
            )

    def test_beta_rows_exact_set(self) -> None:
        """Beta rows cover exactly the three workspaces as extra data."""
        context = self._beta_context()
        assert context is not None
        record, beta, stable, _head = context
        rows = record["rows"]
        assert isinstance(rows, list)
        seen: dict[str, dict[str, Any]] = {}
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR6 beta rows hold a non-object row")
                return
            workspace = str(row.get("workspace"))
            if workspace in seen:
                self.fail(f"TR6 beta row {workspace} is doubled")
                return
            seen[workspace] = row
        if set(seen) != set(BETA_WORKSPACES):
            self.fail(
                f"TR6 beta rows differ from the three workspaces: {sorted(seen)}"
            )
            return
        for workspace, row in seen.items():
            for problem in _beta_row_shape_problems(row, beta, stable):
                self.fail(f"TR6 beta row {workspace}: {problem}")
                return

    def test_beta_log_version(self) -> None:
        """Each beta log shows the registry beta compiler version."""
        context = self._beta_context()
        assert context is not None
        record, beta, _stable, _head = context
        rows = record["rows"]
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict) or row.get("script") != "tsc --noEmit":
                continue
            text = _beta_log(self, row.get("beta_log"), f"{row.get('workspace')}.beta_log")
            if _labeled_line_value(text, "TSC_VERSION=") != f"Version {beta}":
                self.fail(
                    f"TR6 beta log for {row.get('workspace')} "
                    f"misses TSC_VERSION=Version {beta}"
                )
                return

    def test_paired_stable_rerun(self) -> None:
        """Each beta row has a stable row from the same job and tree."""
        context = self._beta_context()
        assert context is not None
        record, beta, stable, head = context
        rows = record["rows"]
        assert isinstance(rows, list)
        for row in rows:
            if not isinstance(row, dict):
                self.fail("TR6 beta rows hold a non-object row")
                return
            if row.get("script") != "tsc --noEmit":
                if row.get("status") != "not-available":
                    self.fail(
                        f"TR6 beta row {row.get('workspace')} "
                        "needs the not-available status"
                    )
                return
            inner = row.get("stable")
            if not isinstance(inner, dict):
                self.fail(f"TR6 beta row {row.get('workspace')} holds no stable pair")
                return
            text = _beta_log(self, row.get("beta_log"), f"{row.get('workspace')}.beta_log")
            for problem in _beta_pair_log_problems(text, row, beta, stable, head):
                self.fail(f"TR6 pair {row.get('workspace')}: {problem}")
                return

    def test_verdict_ignores_beta(self) -> None:
        """The stable verdict equals the regressions verdict; beta raises."""
        context = self._beta_context()
        assert context is not None
        record, beta, stable, _head = context
        frozen = _load_tr4_json(self, REGRESSIONS_REL, "regressions.json")
        frozen_rows = frozen.get("rows")
        if not isinstance(frozen_rows, list) or not frozen_rows:
            self.fail("TR4 regressions.json holds no rows")
            return
        frozen_class = {
            (str(r.get("workspace")), str(r.get("kind"))): str(r.get("class"))
            for r in frozen_rows
            if isinstance(r, dict)
        }
        stable_rows = []
        for workspace in BETA_WORKSPACES:
            key = (workspace, "types")
            if key not in frozen_class:
                self.fail(f"TR4 regressions.json names no types row for {workspace}")
                return
            stable_rows.append(
                {"workspace": workspace, "class": frozen_class[key],
                 "trial_compiler": stable}
            )
        summary = record.get("summary")
        if not isinstance(summary, dict):
            self.fail("TR6 summary block is not a mapping")
            return
        try:
            got = verdict(stable_rows)
        except ValueError:
            self.fail("TR6 stable rows raise the beta verdict")
            return
        frozen_summary = frozen.get("summary")
        if not isinstance(frozen_summary, dict):
            self.fail("TR4 regressions.json holds no summary")
            return
        if got != frozen_summary.get("verdict"):
            self.fail("TR6 stable verdict differs from the regressions verdict")
            return
        if summary.get("verdict_stable") != got:
            self.fail("TR6 summary verdict_stable differs from the recomputed verdict")
            return
        try:
            verdict(
                stable_rows
                + [{"workspace": BETA_WORKSPACES[0], "class": "regression",
                    "trial_compiler": beta}]
            )
        except ValueError:
            return
        self.fail("TR6 beta trial_compiler does not raise the verdict")

    def test_side_install_isolated(self) -> None:
        """The beta comes from a side directory; the lockfiles do not move."""
        context = self._beta_context()
        assert context is not None
        record, beta, _stable, _head = context
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR6 gates list is empty")
            return
        assert isinstance(gates, list)
        install = next(
            (g for g in gates if isinstance(g, dict) and g.get("id") == "TR6-install-beta"),
            None,
        )
        if install is None:
            self.fail("TR6 gates name no TR6-install-beta gate")
            return
        assert isinstance(install, dict)
        text = _beta_log(self, install.get("log"), "TR6-install-beta.log")
        for problem in _beta_install_problems(text, str(install.get("heavy_command", ""))):
            self.fail(f"TR6 install: {problem}")
            return
        _ = beta

    def test_state_restored(self) -> None:
        """The trial returns to 7.0.2 with a single TypeScript after the beta."""
        context = self._beta_context()
        assert context is not None
        record, _beta, stable, _head = context
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR6 gates list is empty")
            return
        assert isinstance(gates, list)
        restore = next(
            (g for g in gates if isinstance(g, dict) and g.get("id") == "TR6-restore"),
            None,
        )
        if restore is None:
            self.fail("TR6 gates name no TR6-restore gate")
            return
        assert isinstance(restore, dict)
        state = record.get("state_restored")
        text = _beta_log(self, restore.get("log"), "TR6-restore.log")
        for problem in _beta_state_problems(state, text, stable):
            self.fail(f"TR6 restore: {problem}")
            return

    def test_gate_entries_valid(self) -> None:
        """TR6 gates are labeled, timed without clipping, and use drivers."""
        context = self._beta_context()
        assert context is not None
        record, beta, _stable, head = context
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR6 gates list is empty")
            return
        assert isinstance(gates, list)
        seen: list[str] = []
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR6 gate entry is not a mapping")
                return
            seen.append(str(gate.get("id")))
        if seen != list(BETA_GATE_IDS):
            self.fail(f"TR6 gate ids differ from the contract: {seen}")
            return
        intervals: list[tuple[int, int, str]] = []
        for gate in gates:
            assert isinstance(gate, dict)
            gate_id = str(gate.get("id"))
            for problem in _beta_gate_entry_problems(gate):
                self.fail(f"TR6 gate {gate_id}: {problem}")
                return
            text = _beta_log(self, gate.get("log"), f"gates.{gate_id}.log")
            for problem in _beta_gate_log_problems(text, gate, beta, head):
                self.fail(f"TR6 gate {gate_id}: {problem}")
                return
            if gate.get("heavy"):
                driver_value = gate.get("driver")
                if not isinstance(driver_value, str) or not driver_value.startswith(
                    "evidence/phase3/trial/"
                ):
                    self.fail(f"TR6 gate {gate_id} driver is outside the trial folder")
                    return
                driver_text = _read_text(TRACK_DIR / driver_value)
                if driver_text is None:
                    self.fail(f"TR6 gate {gate_id} driver is not committed")
                    return
                if not driver_prints_measured_head(driver_text):
                    self.fail(f"TR6 gate {gate_id} driver prints no measured head")
                    return
                start = gate.get("start_epoch")
                elapsed = gate.get("elapsed_s")
                assert isinstance(start, int) and isinstance(elapsed, (int, float))
                intervals.append((start, start + int(elapsed), gate_id))
        intervals.sort()
        for (first_start, first_end, first_id), (second_start, _, second_id) in zip(
            intervals, intervals[1:]
        ):
            if second_start < first_end:
                self.fail(f"TR6 gate jobs overlap: {first_id} and {second_id}")

    def test_no_deploy_or_push_in_logs(self) -> None:
        """No TR6 gate log holds a deploy or push command."""
        context = self._beta_context()
        assert context is not None
        record = context[0]
        gates = record.get("gates")
        if not isinstance(gates, list) or not gates:
            self.fail("TR6 gates list is empty")
            return
        assert isinstance(gates, list)
        for gate in gates:
            if not isinstance(gate, dict):
                self.fail("TR6 gate entry is not a mapping")
                return
            text = _beta_log(self, gate.get("log"), f"gates.{gate.get('id', '?')}.log")
            for line in text.splitlines():
                if DEPLOY_PATTERN.search(line):
                    self.fail(
                        f"TR6 gate {gate.get('id', '?')} log holds a deploy or push line"
                    )
                    return


# ---------------------------------------------------------------------------
# TR7: the one-compiler plan and the report to the PM (test-strategy.md 5b.8).
# ---------------------------------------------------------------------------
# The report is `evidence/phase3/ts7-trial-report.md` under the track folder.
# It is Markdown with four fenced JSON blocks: memory-time-table,
# regression-summary, consumer-table, and decision-request. Its last `##`
# heading is `Decision request to Daniel`.
#
# Rule design (TR5 lessons): each check has one shared pure rule; a synthetic
# positive control and one negative variant per rule pass at base; every
# number is recomputed from the source records, never written into a test.

REPORT_REL = "evidence/phase3/ts7-trial-report.md"
REPORT_BLOCK_TAGS = (
    "memory-time-table",
    "regression-summary",
    "consumer-table",
    "decision-request",
)
REPORT_STATES = ("works", "breaks", "partial", "not-run")
REPORT_BASIS = ("run", "static")
API_PROBE_LOG_REL = "evidence/phase3/trial/raw-logs/TR7-api-probe.log"
JA1_DECISION_REL = "evidence/phase3/trial/pm-decisions/js-api-consumer.md"
JA1_FENCE = "pm-decision-rows"
G4_LOWER_BOUND_WORKSPACE = "packages/activity-react"
G4_LOWER_BOUND_MEMBERS = ("getLineAndCharacterOfPosition", "getStart")
OPEN_ITEM_IDS = (
    "TR5-GF-1",
    "TR5-GF-2",
    "TR5-GF-3",
    "TR5-GF-4",
    "TR5-GF-5",
    "TR5-G4-RA3-F1",
)
TSRS_PATTERN = re.compile(r"\btsrs\b", re.IGNORECASE)
ACTION_MIN_CHARS = 20
MIB_TOLERANCE = 0.01
SECONDS_TOLERANCE = 0.001
RATIO_SLOW = 1.05
RATIO_FAST = 0.95
DECISION_LAST_HEADING = "Decision request to Daniel"


def _collect_forbidden(node: Any, where: str, problems: list[str]) -> None:
    """Append a problem for each hash-named key in a JSON node.

    Args:
        node: The JSON node to scan.
        where: The location label for messages.
        problems: The collector to append to.
    """
    if isinstance(node, dict):
        for key, value in node.items():
            if key in FORBIDDEN_KEY_NAMES:
                problems.append(f"{where} holds a hash key {key!r}")
            _collect_forbidden(value, f"{where}.{key}", problems)
    elif isinstance(node, list):
        for index, value in enumerate(node):
            _collect_forbidden(value, f"{where}[{index}]", problems)


def _report_fence(text: str, tag: str) -> str | None:
    """Return the body of one named fenced JSON block.

    Args:
        text: The full report text.
        tag: The fence info string.

    Returns:
        The fence body, or None when the fence is absent.
    """
    pattern = re.compile(
        r"^```" + re.escape(tag) + r"[ \t]*\n(.*?)^```[ \t]*$", re.M | re.S
    )
    match = pattern.search(text)
    return match.group(1) if match else None


def _report_blocks_problems(text: str) -> list[str]:
    """Check the four report blocks without reading other files.

    Args:
        text: The full report text.

    Returns:
        The list of broken rules; empty when every block parses cleanly.
    """
    problems: list[str] = []
    for tag in REPORT_BLOCK_TAGS:
        body = _report_fence(text, tag)
        if body is None:
            problems.append(f"report misses the {tag} block")
            continue
        try:
            node = json.loads(body)
        except json.JSONDecodeError as exc:
            problems.append(f"report block {tag} does not parse: {exc}")
            continue
        _collect_forbidden(node, f"block {tag}", problems)
    return problems


def _report_context(test: unittest.TestCase) -> tuple[str, dict[str, Any]]:
    """Load the TR7 report and its four blocks, or fail the caller.

    Args:
        test: The calling test case.

    Returns:
        The report text and the parsed block mapping.
    """
    path = TRACK_DIR / REPORT_REL
    text = _read_text(path)
    if text is None:
        test.fail(f"TR7 report is missing: {REPORT_REL}")
    assert text is not None
    blocks: dict[str, Any] = {}
    for tag in REPORT_BLOCK_TAGS:
        body = _report_fence(text, tag)
        if body is None:
            test.fail(f"TR7 report misses the {tag} block")
            continue
        try:
            blocks[tag] = json.loads(body)
        except json.JSONDecodeError as exc:
            test.fail(f"TR7 report block {tag} does not parse: {exc}")
    return text, blocks


def _source_json(test: unittest.TestCase, rel: str) -> dict[str, Any]:
    """Load a source record, or fail the caller.

    Args:
        test: The calling test case.
        rel: The track-relative record path.

    Returns:
        The parsed record.
    """
    text = _read_text(TRACK_DIR / rel)
    if text is None:
        test.fail(f"TR7 source record is missing: {rel}")
    assert text is not None
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR7 source record does not parse ({rel}): {exc}")
    assert isinstance(data, dict)
    return data


def _near(left: Any, right: Any, tolerance: float) -> bool:
    """Compare two numbers within a tolerance.

    Args:
        left: The first number.
        right: The second number.
        tolerance: The largest allowed absolute difference.

    Returns:
        True when both values are numbers and close enough.
    """
    if not isinstance(left, (int, float)) or not isinstance(right, (int, float)):
        return False
    return abs(float(left) - float(right)) <= tolerance


def _typecheck_index(tc: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    """Index the trial and control type-check rows by workspace.

    Args:
        tc: The parsed typecheck-ts7.json record.

    Returns:
        The trial index and the control index.
    """
    trial = {
        str(r["workspace"]): r
        for r in tc.get("rows", [])
        if isinstance(r, dict) and "workspace" in r
    }
    control = {
        str(r["workspace"]): r
        for r in tc.get("control_rows", [])
        if isinstance(r, dict) and "workspace" in r
    }
    return trial, control


def _phase1_elapsed_index(p1: dict[str, Any]) -> dict[str, int]:
    """Index the Phase 1 workspace elapsed times in milliseconds.

    Args:
        p1: The parsed phase1-workspace-baseline.json record.

    Returns:
        The workspace-to-elapsed mapping.
    """
    return {
        str(w["workspace"]): int(w["elapsed_ms"])
        for w in p1.get("workspaces", [])
        if isinstance(w, dict) and "workspace" in w and "elapsed_ms" in w
    }


def _beta_tag(beta: dict[str, Any]) -> str:
    """Return the registry beta tag of the extra data point.

    Args:
        beta: The parsed beta-extra.json record.

    Returns:
        The beta tag, or "" when it is absent.
    """
    registry = beta.get("registry")
    tag = registry.get("beta_tag") if isinstance(registry, dict) else None
    return tag if isinstance(tag, str) else ""


def _beta_workspaces(beta: dict[str, Any]) -> set[str]:
    """Return the workspaces measured with the beta compiler.

    Args:
        beta: The parsed beta-extra.json record.

    Returns:
        The set of beta workspace names.
    """
    rows = beta.get("rows", [])
    return {
        str(r["workspace"])
        for r in rows
        if isinstance(r, dict) and "workspace" in r
    }


def _table_problems(
    block: Any, tc: dict[str, Any], p1: dict[str, Any], beta: dict[str, Any]
) -> list[str]:
    """Check the memory and time table against the source records.

    Args:
        block: The candidate memory-time-table block.
        tc: The parsed typecheck-ts7.json record.
        p1: The parsed phase1-workspace-baseline.json record.
        beta: The parsed beta-extra.json record.

    Returns:
        The list of broken rules; empty when every cell is source-equal.
    """
    if not isinstance(block, dict):
        return ["memory-time-table is not a mapping"]
    problems: list[str] = []
    if block.get("compiler_stable") != tc.get("compiler"):
        problems.append("compiler_stable differs from the chosen compiler")
    if block.get("compiler_control") != tc.get("control_compiler"):
        problems.append("compiler_control differs from the control compiler")
    trial, control = _typecheck_index(tc)
    p1_elapsed = _phase1_elapsed_index(p1)
    rows = block.get("rows")
    if not isinstance(rows, list):
        return problems + ["memory-time-table holds no rows list"]
    indexed: dict[str, Any] = {}
    for row in rows:
        if not isinstance(row, dict) or "workspace" not in row:
            problems.append("memory-time-table holds a row without a workspace")
            continue
        workspace = str(row["workspace"])
        if workspace in indexed:
            problems.append(f"memory-time-table doubles the row {workspace}")
            continue
        indexed[workspace] = row
    if set(indexed) != set(trial) or set(indexed) != set(control):
        problems.append("memory-time-table rows differ from the type-check workspaces")
    shape = (
        "exit_5_9_3",
        "exit_7_0_x",
        "diagnostics_5_9_3",
        "diagnostics_7_0_x",
        "peak_rss_mib_5_9_3",
        "peak_rss_mib_7_0_x",
        "elapsed_s_5_9_3",
        "elapsed_s_7_0_x",
        "baseline_elapsed_s",
    )
    for workspace, row in indexed.items():
        if workspace not in trial or workspace not in control:
            continue
        later = trial[workspace]
        earlier = control[workspace]
        for key in shape:
            if key not in row:
                problems.append(f"memory-time-table row {workspace} misses {key}")
        for key, want in (
            ("exit_5_9_3", earlier.get("exit_status")),
            ("exit_7_0_x", later.get("exit_status")),
            ("diagnostics_5_9_3", earlier.get("diagnostic_count")),
            ("diagnostics_7_0_x", later.get("diagnostic_count")),
        ):
            if row.get(key) != want:
                problems.append(
                    f"memory-time-table {workspace} {key} differs from the source"
                )
        for key, want in (
            ("peak_rss_mib_5_9_3", earlier.get("peak_rss_mib")),
            ("peak_rss_mib_7_0_x", later.get("peak_rss_mib")),
        ):
            if not _near(row.get(key), want, MIB_TOLERANCE):
                problems.append(
                    f"memory-time-table {workspace} {key} differs from the source"
                )
        for key, source in (
            ("elapsed_s_5_9_3", earlier.get("elapsed_ms")),
            ("elapsed_s_7_0_x", later.get("elapsed_ms")),
        ):
            if not isinstance(source, (int, float)):
                problems.append(f"memory-time-table {workspace} {key} has no source")
                continue
            if not _near(row.get(key), round(source / 1000, 3), SECONDS_TOLERANCE):
                problems.append(
                    f"memory-time-table {workspace} {key} differs from the source"
                )
        want_baseline = None
        if later.get("baseline_valid") is True and workspace in p1_elapsed:
            want_baseline = round(p1_elapsed[workspace] / 1000, 3)
        got_baseline = row.get("baseline_elapsed_s")
        if want_baseline is None:
            if got_baseline is not None:
                problems.append(
                    f"memory-time-table {workspace} names an unbaselineable time"
                )
        elif not _near(got_baseline, want_baseline, SECONDS_TOLERANCE):
            problems.append(
                f"memory-time-table {workspace} baseline_elapsed_s differs from Phase 1"
            )
    beta_rows = block.get("beta_rows")
    if not isinstance(beta_rows, list):
        problems.append("memory-time-table holds no beta_rows list")
    else:
        seen_beta: set[str] = set()
        expected_beta = _beta_workspaces(beta)
        tag = _beta_tag(beta)
        beta_index = {
            str(r["workspace"]): r
            for r in beta.get("rows", [])
            if isinstance(r, dict) and "workspace" in r
        }
        for row in beta_rows:
            if not isinstance(row, dict):
                problems.append("memory-time-table holds a non-mapping beta row")
                continue
            workspace = str(row.get("workspace"))
            if workspace in seen_beta:
                problems.append(f"memory-time-table doubles beta row {workspace}")
                continue
            seen_beta.add(workspace)
            if workspace not in expected_beta:
                problems.append(f"memory-time-table beta row {workspace} is not a beta workspace")
                continue
            source = beta_index[workspace]
            if row.get("label") != "extra data point":
                problems.append(f"memory-time-table beta row {workspace} lacks the label")
            if row.get("gate_use") is not False:
                problems.append(f"memory-time-table beta row {workspace} uses a gate")
            if row.get("compiler") != tag:
                problems.append(f"memory-time-table beta row {workspace} compiler differs")
            for key, source_key in (("exit", "beta_exit"), ("diagnostics", "beta_diagnostics")):
                if row.get(key) != source.get(source_key):
                    problems.append(
                        f"memory-time-table beta row {workspace} {key} differs from the source"
                    )
        if seen_beta != expected_beta:
            problems.append("memory-time-table beta rows differ from the beta workspaces")
    return problems


def _claim_expectation(tc: dict[str, Any]) -> dict[str, Any]:
    """Recompute the speed, memory, and slow-workspace claims.

    Args:
        tc: The parsed typecheck-ts7.json record.

    Returns:
        The expected claim values from valid, non-noisy pairs.
    """
    trial, control = _typecheck_index(tc)
    time_ratios: list[float] = []
    memory_ratios: list[float] = []
    slower: set[str] = set()
    for workspace, later in trial.items():
        earlier = control.get(workspace)
        if earlier is None:
            continue
        if later.get("valid") is not True or earlier.get("valid") is not True:
            continue
        if later.get("noisy") or earlier.get("noisy"):
            continue
        t7 = later.get("elapsed_ms")
        t5 = earlier.get("elapsed_ms")
        m7 = later.get("peak_rss_kib")
        m5 = earlier.get("peak_rss_kib")
        if not all(
            isinstance(value, (int, float)) and value > 0
            for value in (t7, t5, m7, m5)
        ):
            continue
        speed = float(t7) / float(t5)
        memory = float(m7) / float(m5)
        time_ratios.append(speed)
        memory_ratios.append(memory)
        if speed > RATIO_SLOW:
            slower.add(workspace)
    if not time_ratios or not memory_ratios:
        speed_claim = memory_claim = "similar"
    else:
        speed_median = statistics.median(time_ratios)
        memory_median = statistics.median(memory_ratios)
        speed_claim = (
            "faster" if speed_median < RATIO_FAST
            else "slower" if speed_median > RATIO_SLOW
            else "similar"
        )
        memory_claim = (
            "lower" if memory_median < RATIO_FAST
            else "higher" if memory_median > RATIO_SLOW
            else "similar"
        )
    return {
        "speed_claim": speed_claim,
        "memory_claim": memory_claim,
        "slower_workspaces": sorted(slower),
    }


def _claims_problems(block: Any, tc: dict[str, Any]) -> list[str]:
    """Check the report claims against the recomputed values.

    Args:
        block: The candidate memory-time-table block.
        tc: The parsed typecheck-ts7.json record.

    Returns:
        The list of broken rules; empty when the claims match.
    """
    if not isinstance(block, dict):
        return ["memory-time-table is not a mapping"]
    want = _claim_expectation(tc)
    problems: list[str] = []
    for key in ("speed_claim", "memory_claim"):
        if block.get(key) != want[key]:
            problems.append(f"{key} differs from the recomputed value")
    got_slow = block.get("slower_workspaces")
    if not isinstance(got_slow, list) or sorted(got_slow) != want["slower_workspaces"]:
        problems.append("slower_workspaces differs from the recomputed list")
    return problems


def _regression_problems(
    block: Any,
    frozen: dict[str, Any],
    after: dict[str, Any],
    text: str,
) -> list[str]:
    """Check the regression summary against the frozen and final records.

    Args:
        block: The candidate regression-summary block.
        frozen: The parsed regressions.json record.
        after: The parsed regressions-after.json record.
        text: The full report text.

    Returns:
        The list of broken rules; empty when the summary matches.
    """
    if not isinstance(block, dict):
        return ["regression-summary is not a mapping"]
    problems: list[str] = []
    frozen_summary = frozen.get("summary")
    after_summary = after.get("summary")
    if not isinstance(frozen_summary, dict) or not isinstance(after_summary, dict):
        return ["a regression summary block is not a mapping"]
    expected = {
        "before_count": frozen_summary.get("regression"),
        "verdict_before": frozen_summary.get("verdict"),
        "fixed": after_summary.get("fixed"),
        "pm_decision": after_summary.get("pm-decision"),
        "open": after_summary.get("open"),
        "late": after_summary.get("late"),
        "verdict_after": after_summary.get("verdict_after"),
    }
    for key, want in expected.items():
        if block.get(key) != want:
            problems.append(f"regression-summary {key} differs from the source")
    want_rows = sorted(
        (
            str(r.get("workspace")),
            str(r.get("kind")),
            str(r.get("fix_status")),
        )
        for r in after.get("rows", [])
        if isinstance(r, dict) and r.get("fix_status") in ("fixed", "pm-decision")
    )
    got_rows_value = block.get("rows")
    if not isinstance(got_rows_value, list):
        problems.append("regression-summary holds no rows list")
    else:
        got_rows = []
        for row in got_rows_value:
            if not isinstance(row, dict):
                problems.append("regression-summary holds a non-mapping row")
                continue
            got_rows.append(
                (str(row.get("workspace")), str(row.get("kind")), str(row.get("fix_status")))
            )
        if sorted(got_rows) != want_rows:
            problems.append("regression-summary rows differ from regressions-after.json")
    counts = (
        after_summary.get("fixed"),
        after_summary.get("pm-decision"),
        after_summary.get("open"),
    )
    if all(isinstance(value, int) for value in counts):
        if sum(counts) != frozen_summary.get("regression"):
            problems.append("regression dispositions do not sum to the frozen count")
    no_regressions = "no regressions" in text.lower()
    if no_regressions != (frozen_summary.get("regression") == 0):
        problems.append("the no-regressions phrase disagrees with the frozen count")
    return problems


def _consumer_row_problems(row: Any) -> list[str]:
    """Check one consumer row shape without reading files.

    Args:
        row: The candidate row mapping.

    Returns:
        The list of broken rules; empty when the row is exact.
    """
    if not isinstance(row, dict):
        return ["consumer row is not a mapping"]
    problems: list[str] = []
    for key in (
        "consumer",
        "ts7_state",
        "basis",
        "action",
        "removes_second_install",
    ):
        if key not in row:
            problems.append(f"consumer row misses key: {key}")
    if not isinstance(row.get("consumer"), str) or not row["consumer"].strip():
        problems.append("consumer row has no consumer name")
    if row.get("ts7_state") not in REPORT_STATES:
        problems.append("consumer row ts7_state is not an allowed state")
    if row.get("basis") not in REPORT_BASIS:
        problems.append("consumer row basis is not run or static")
    action = row.get("action")
    if not isinstance(action, str) or len(action) < ACTION_MIN_CHARS:
        problems.append("consumer row action is shorter than the contract")
    if not isinstance(row.get("removes_second_install"), bool):
        problems.append("consumer row removes_second_install is not a boolean")
    if row.get("basis") == "static":
        probe = row.get("probe_log")
        if not isinstance(probe, str) or not probe.strip():
            problems.append("static consumer row names no probe log")
    return problems


def _consumer_coverage_problems(rows: Any, matrix_names: list[str]) -> list[str]:
    """Check that every ownership-matrix consumer has one row.

    Args:
        rows: The candidate consumer rows.
        matrix_names: The exact consumers from surface-inventory.json.

    Returns:
        The list of broken rules; empty when coverage is exact.
    """
    if not isinstance(rows, list):
        return ["consumer-table holds no rows list"]
    names: list[str] = []
    for row in rows:
        if isinstance(row, dict) and isinstance(row.get("consumer"), str):
            names.append(row["consumer"])
        else:
            return ["consumer-table holds a row without a consumer name"]
    if len(names) != len(set(names)):
        return ["consumer-table doubles a consumer name"]
    missing = [name for name in matrix_names if name not in names]
    extra = [name for name in names if name not in matrix_names]
    problems: list[str] = []
    if missing:
        problems.append(f"consumer-table misses matrix consumers: {sorted(missing)}")
    if extra:
        problems.append(f"consumer-table names non-matrix consumers: {sorted(extra)}")
    return problems


def _peer_coverage_problems(rows: Any, other: Any, peer_names: list[str]) -> list[str]:
    """Check the second, independent peer-consumer pass.

    Args:
        rows: The candidate consumer rows.
        other: The other_peer_consumers list.
        peer_names: The names from lock_peer_consumers at the base lockfile.

    Returns:
        The list of broken rules; empty when every peer name is covered.
    """
    covered: set[str] = set()
    if isinstance(rows, list):
        for row in rows:
            if isinstance(row, dict) and isinstance(row.get("consumer"), str):
                covered.add(row["consumer"])
    if isinstance(other, list):
        for name in other:
            if isinstance(name, str):
                covered.add(name)
    missing = [name for name in peer_names if name not in covered]
    return [f"peer consumer pass misses: {missing}"] if missing else []


def _peer_exactness_problems(rows: Any, other: Any, peer_names: list[str]) -> list[str]:
    """Check that the peer pass holds only exact packages-section names.

    Args:
        rows: The candidate consumer rows.
        other: The other_peer_consumers list.
        peer_names: Exact names from lock_peer_consumers at the phase base.

    Returns:
        The list of broken rules; empty when every name is an exact peer.
    """
    if not peer_names:
        return ["base lockfile holds no TypeScript peer names"]
    if not isinstance(other, list):
        return ["consumer-table holds no other_peer_consumers list"]
    exact = set(peer_names)
    problems: list[str] = []
    covered: set[str] = set()
    if isinstance(rows, list):
        for row in rows:
            if isinstance(row, dict) and isinstance(row.get("consumer"), str):
                covered.add(row["consumer"])
    for name in other:
        if not isinstance(name, str) or name not in exact:
            problems.append(f"peer pass names a non-peer entry: {name!r}")
            continue
        covered.add(name)
    missing = sorted(exact - covered)
    if missing:
        problems.append(f"peer pass misses exact names: {missing}")
    return problems


def _eslint_row_problems(rows: Any) -> list[str]:
    """Check the typescript-eslint row names the Oxlint path.

    Args:
        rows: The candidate consumer rows.

    Returns:
        The list of broken rules; empty when the row is exact.
    """
    if not isinstance(rows, list):
        return ["consumer-table holds no rows list"]
    row = next(
        (
            r for r in rows
            if isinstance(r, dict) and r.get("consumer") == "typescript-eslint"
        ),
        None,
    )
    if row is None:
        return ["consumer-table misses the typescript-eslint row"]
    action = row.get("action")
    text = action.lower() if isinstance(action, str) else ""
    problems: list[str] = []
    for token in ("oxlint", "tsgolint", "typescript-go"):
        if token not in text:
            problems.append(f"typescript-eslint action misses {token}")
    if row.get("removes_second_install") is not True:
        problems.append("typescript-eslint row does not remove the second install")
    return problems


def _api_state_problems(rows: Any, probe_keys: set[str]) -> list[str]:
    """Gate the works state on the API probe.

    Args:
        rows: The candidate consumer rows.
        probe_keys: The exported names from the TS_API_KEYS probe line.

    Returns:
        The list of broken rules; empty when no row overclaims.
    """
    if not isinstance(rows, list):
        return ["consumer-table holds no rows list"]
    problems: list[str] = []
    if "createProgram" in probe_keys:
        return problems
    for name in ("typescript-eslint", "ts-node", "tsup"):
        for row in rows:
            if (
                isinstance(row, dict)
                and row.get("consumer") == name
                and row.get("ts7_state") == "works"
            ):
                problems.append(f"{name} is works without createProgram in the probe")
    return problems


def _probe_row_problems(rows: Any, probe_texts: dict[str, str]) -> list[str]:
    """Check that each static row cites a probe log with labeled hits.

    Args:
        rows: The candidate consumer rows.
        probe_texts: The mapping of probe-log paths to their text.

    Returns:
        The list of broken rules; empty when every static row cites a probe.
    """
    if not isinstance(rows, list):
        return ["consumer-table holds no rows list"]
    problems: list[str] = []
    for row in rows:
        if not isinstance(row, dict) or row.get("basis") != "static":
            continue
        path = row.get("probe_log")
        text = probe_texts.get(path) if isinstance(path, str) else None
        if text is None:
            problems.append(f"static consumer row names an unreadable probe log: {path}")
            continue
        if (
            _labeled_line_value(text, "PROBE_HITS=") is None
            and _labeled_line_value(text, "TS_API_KEYS=") is None
        ):
            problems.append(f"probe log {path} holds no labeled hits")
    return problems


def _tsrs_problems(text: str, decision: Any) -> list[str]:
    """Keep tsrs out of actions and decision text.

    Args:
        text: The full report text.
        decision: The candidate decision-request block.

    Returns:
        The list of broken rules; empty when tsrs is absent.
    """
    problems: list[str] = []
    _ = text
    if isinstance(decision, dict):
        options = decision.get("options")
        if isinstance(options, list):
            for option in options:
                if isinstance(option, str) and TSRS_PATTERN.search(option):
                    problems.append("a decision option names tsrs")
        recommendation = decision.get("recommendation")
        if isinstance(recommendation, str) and TSRS_PATTERN.search(recommendation):
            problems.append("the recommendation names tsrs")
    return problems


def _report_label_problems(text: str, matrix_len: int, peer_len: int) -> list[str]:
    """Check the two labeled counts in the report text.

    Args:
        text: The full report text.
        matrix_len: The recomputed ownership-matrix length.
        peer_len: The recomputed peer-consumer scan length.

    Returns:
        The list of broken rules; empty when both labels are exact.
    """
    problems: list[str] = []
    for label, want in (("MATRIX_ROWS=", matrix_len), ("PEER_CONSUMERS=", peer_len)):
        got = _labeled_line_value(text, label)
        if got != str(want):
            problems.append(f"report label {label}is not {want}")
    return problems


def _ja1_fence_rows() -> list[dict[str, Any]]:
    """Load the JA-1 decision rows from the committed decision file.

    Returns:
        The JA-1 rows, or an empty list when the fence is absent.
    """
    text = _read_text(TRACK_DIR / JA1_DECISION_REL)
    if text is None:
        return []
    body = _report_fence(text, JA1_FENCE)
    if body is None:
        return []
    try:
        data = json.loads(body)
    except json.JSONDecodeError:
        return []
    return [r for r in data if isinstance(r, dict)] if isinstance(data, list) else []


def _ja1_problems(entries: Any, ja1_rows: list[dict[str, Any]]) -> list[str]:
    """Check that every JA-1 consumer is reconciled in the report.

    Args:
        entries: The candidate ja1_consumers list.
        ja1_rows: The recomputed JA-1 decision rows.

    Returns:
        The list of broken rules; empty when every consumer appears.
    """
    if not isinstance(entries, list):
        return ["consumer-table holds no ja1_consumers list"]
    want: set[tuple[str, str, str]] = set()
    for row in ja1_rows:
        workspace = str(row.get("workspace"))
        kind = str(row.get("kind"))
        for consumer in row.get("consumers", []):
            if isinstance(consumer, dict) and "file" in consumer:
                want.add((workspace, kind, str(consumer["file"])))
    got: set[tuple[str, str, str]] = set()
    for entry in entries:
        if not isinstance(entry, dict):
            return ["consumer-table holds a non-mapping ja1 consumer"]
        got.add(
            (str(entry.get("workspace")), str(entry.get("kind")), str(entry.get("file")))
        )
    problems: list[str] = []
    missing = sorted(want - got)
    if missing:
        problems.append(f"JA-1 consumers not reconciled: {missing}")
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        if str(entry.get("workspace")) != G4_LOWER_BOUND_WORKSPACE:
            continue
        if entry.get("lower_bound") is not True:
            problems.append("activity-react member list is not marked a lower bound")
        members = entry.get("api_members")
        if not isinstance(members, list):
            problems.append("activity-react member list is not a list")
            continue
        for member in G4_LOWER_BOUND_MEMBERS:
            if member not in members:
                problems.append(f"activity-react member list misses {member}")
    return problems


def _ja1_contract_problems(entries: Any, ja1_rows: list[dict[str, Any]]) -> list[str]:
    """Check JA-1 pair coverage, indirect evidence, and exact candidates.

    Args:
        entries: The candidate ja1_consumers list.
        ja1_rows: The recomputed JA-1 decision rows.

    Returns:
        The list of broken rules; empty when the plan is complete.
    """
    if not ja1_rows:
        return ["JA-1 fence holds no decision rows"]
    if not isinstance(entries, list):
        return ["consumer-table holds no ja1_consumers list"]
    problems: list[str] = []
    indexed: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for entry in entries:
        if not isinstance(entry, dict):
            problems.append("consumer-table holds a non-mapping ja1 consumer")
            continue
        pair = (str(entry.get("workspace")), str(entry.get("kind")))
        indexed.setdefault(pair, []).append(entry)
    source_candidates: dict[tuple[str, str, str], str] = {}
    for row in ja1_rows:
        workspace = str(row.get("workspace"))
        kind = str(row.get("kind"))
        pair_entries = indexed.get((workspace, kind), [])
        if not pair_entries:
            problems.append(f"JA-1 pair not reconciled: {workspace} / {kind}")
            continue
        indirect = row.get("indirect_via")
        if isinstance(indirect, str) and indirect:
            match = [
                entry for entry in pair_entries
                if entry.get("indirect_via") == indirect
            ]
            if not match:
                problems.append(
                    f"JA-1 indirect evidence missing: {workspace} / {kind}: {indirect}"
                )
                continue
            candidate = row.get("candidate")
            for entry in match:
                if candidate is not None and entry.get("candidate") != candidate:
                    problems.append(
                        f"JA-1 indirect candidate wrong: {workspace} / {kind}: "
                        f"{entry.get('candidate')!r} != {candidate!r}"
                    )
                gate = next(
                    (
                        entry[key] for key in ("action", "phase5_gate", "gate")
                        if isinstance(entry.get(key), str) and entry[key].strip()
                    ),
                    None,
                )
                if gate is None:
                    problems.append(
                        f"JA-1 indirect row has no Phase 5 action: {workspace} / {kind}"
                    )
        for consumer in row.get("consumers", []):
            if (
                isinstance(consumer, dict)
                and "file" in consumer
                and "candidate" in consumer
            ):
                source_candidates[(workspace, kind, str(consumer["file"]))] = str(
                    consumer["candidate"]
                )
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        key = (
            str(entry.get("workspace")),
            str(entry.get("kind")),
            str(entry.get("file")),
        )
        if key not in source_candidates:
            continue
        want = source_candidates[key]
        if entry.get("candidate") != want:
            problems.append(
                f"JA-1 type-aware candidate wrong: {key}: "
                f"{entry.get('candidate')!r} != {want!r}"
            )
    return problems


def _open_item_problems(decision: Any) -> list[str]:
    """Check that the open TR5 late findings name an owner.

    Args:
        decision: The candidate decision-request block.

    Returns:
        The list of broken rules; empty when every finding is listed.
    """
    if not isinstance(decision, dict):
        return ["decision-request is not a mapping"]
    items = decision.get("open_items")
    if not isinstance(items, list):
        return ["decision-request holds no open_items list"]
    indexed: dict[str, Any] = {}
    for item in items:
        if not isinstance(item, dict) or "id" not in item:
            return ["decision-request holds an open item without an id"]
        indexed[str(item["id"])] = item
    problems: list[str] = []
    for item_id in OPEN_ITEM_IDS:
        if item_id not in indexed:
            problems.append(f"decision-request misses open item {item_id}")
            continue
        item = indexed[item_id]
        for key in ("owner", "note"):
            value = item.get(key)
            if not isinstance(value, str) or not value.strip():
                problems.append(f"open item {item_id} has no {key}")
    return problems


def _decision_heading_problems(text: str) -> list[str]:
    """Check that the decision request is the last heading.

    Args:
        text: The full report text.

    Returns:
        The list of broken rules; empty when the last heading is exact.
    """
    headings = [
        line[3:].strip()
        for line in text.splitlines()
        if line.startswith("## ")
    ]
    if not headings or headings[-1] != DECISION_LAST_HEADING:
        return [f"the last report heading is not {DECISION_LAST_HEADING!r}"]
    return []


def _decision_problems(decision: Any, text: str, tag: str) -> list[str]:
    """Check the options, recommendation, and beta exclusion.

    Args:
        decision: The candidate decision-request block.
        text: The full report text.
        tag: The beta tag that may not enter a decision.

    Returns:
        The list of broken rules; empty when the decision is exact.
    """
    problems = _decision_heading_problems(text)
    if not isinstance(decision, dict):
        return problems + ["decision-request is not a mapping"]
    options = decision.get("options")
    if not isinstance(options, list) or len(options) < 2:
        problems.append("decision-request holds fewer than two options")
    recommendation = decision.get("recommendation")
    if not isinstance(recommendation, str) or not recommendation.strip():
        problems.append("decision-request has no recommendation")
    if isinstance(recommendation, str):
        if not any(
            line.startswith("Recommendation:") and line[len("Recommendation:"):].strip() == recommendation
            for line in text.splitlines()
        ):
            problems.append("the report has no matching Recommendation line")
    if isinstance(options, list):
        for option in options:
            if isinstance(option, str) and tag and tag in option:
                problems.append("a decision option uses the beta compiler")
    if isinstance(recommendation, str) and tag and tag in recommendation:
        problems.append("the recommendation uses the beta compiler")
    return problems


def _beta_decision_problems(decision: Any, tag: str) -> list[str]:
    """Keep the extra beta data point out of the decision block.

    Args:
        decision: The candidate decision-request block.
        tag: The beta tag.

    Returns:
        The list of broken rules; empty when the beta decides nothing.
    """
    if not isinstance(decision, dict) or not tag:
        return []
    problems: list[str] = []
    for key in ("options", "recommendation"):
        value = decision.get(key)
        rendered = json.dumps(value) if isinstance(value, (list, str)) else ""
        if tag in rendered:
            problems.append(f"the beta tag appears in decision {key}")
    if decision.get("beta_decides") is True:
        problems.append("the beta is recorded as deciding a gate")
    return problems


class P3TrialReportTests(unittest.TestCase):
    """TR7 contract: the one-compiler plan and the PM report (5b.8, TR7)."""

    def _context(self) -> tuple[str, dict[str, Any]]:
        """Load the report and its four blocks.

        Returns:
            The report text and the parsed blocks.
        """
        return _report_context(self)

    def _probe_texts(self, block: Any) -> dict[str, str]:
        """Read each static consumer probe log named in the block.

        Args:
            block: The candidate consumer-table block.

        Returns:
            The mapping of log paths to their text.
        """
        result: dict[str, str] = {}
        if not isinstance(block, dict):
            return result
        rows = block.get("rows", [])
        if not isinstance(rows, list):
            return result
        for row in rows:
            if not isinstance(row, dict) or row.get("basis") != "static":
                continue
            path = row.get("probe_log")
            if not isinstance(path, str) or not path:
                continue
            text = _read_text(REPO_ROOT / path)
            if text is not None:
                result[path] = text
        return result

    def _peer_names(self) -> list[str]:
        """Recompute peer consumers from the lockfile at the phase base.

        Returns:
            The sorted peer-consumer names.
        """
        base = os.environ.get("P3_PHASE_BASE", "")
        if not base:
            self.fail("P3_PHASE_BASE is unset; the base lockfile is unavailable")
        code, output = _run_git(["show", f"{base}:pnpm-lock.yaml"])
        if code != 0:
            self.fail(f"the base lockfile does not resolve: {base}")
        return lock_peer_consumers(output)

    def _positive_objects(self) -> dict[str, Any]:
        """Build a synthetic exact-contract set of report objects.

        Returns:
            The objects used by the positive control and negative variants.
        """
        tc = {
            "compiler": "7.0.2",
            "control_compiler": "5.9.3",
            "rows": [{
                "workspace": "ws-a", "exit_status": 0, "diagnostic_count": 0,
                "peak_rss_kib": 1000, "peak_rss_mib": 1.0, "elapsed_ms": 1000,
                "valid": True, "noisy": False, "baseline_valid": False,
            }],
            "control_rows": [{
                "workspace": "ws-a", "exit_status": 0, "diagnostic_count": 0,
                "peak_rss_kib": 2000, "peak_rss_mib": 2.0, "elapsed_ms": 2000,
                "valid": True, "noisy": False, "baseline_valid": False,
            }],
        }
        p1 = {"workspaces": []}
        beta = {
            "registry": {"beta_tag": "7.1.0-beta"},
            "rows": [{
                "workspace": "packages/types", "label": "extra data point",
                "gate_use": False, "compiler": "7.1.0-beta",
                "beta_exit": 0, "beta_diagnostics": 0,
            }],
        }
        table = {
            "compiler_stable": "7.0.2",
            "compiler_control": "5.9.3",
            "rows": [{
                "workspace": "ws-a", "exit_5_9_3": 0, "exit_7_0_x": 0,
                "diagnostics_5_9_3": 0, "diagnostics_7_0_x": 0,
                "peak_rss_mib_5_9_3": 2.0, "peak_rss_mib_7_0_x": 1.0,
                "elapsed_s_5_9_3": 2.0, "elapsed_s_7_0_x": 1.0,
                "baseline_elapsed_s": None,
            }],
            "beta_rows": [{
                "workspace": "packages/types", "label": "extra data point",
                "gate_use": False, "compiler": "7.1.0-beta",
                "exit": 0, "diagnostics": 0,
            }],
            "speed_claim": "faster",
            "memory_claim": "lower",
            "slower_workspaces": [],
        }
        good_action = (
            "Use Oxlint type-aware linting through tsgolint on typescript-go "
            "and remove the TypeScript 5 API install"
        )
        rows = [
            {
                "consumer": "typescript-eslint", "ts7_state": "breaks",
                "basis": "static", "action": good_action,
                "removes_second_install": True, "probe_log": "x.log",
            },
            {
                "consumer": "ts-node", "ts7_state": "breaks",
                "basis": "static",
                "action": "Replace the require hook with a native loader in Phase 5",
                "removes_second_install": True, "probe_log": "x.log",
            },
        ]
        matrix_names = ["typescript-eslint", "ts-node"]
        peer_names = ["typescript-eslint", "ts-node", "other-peer"]
        other = ["other-peer"]
        decision = {
            "options": [
                "Roll out in Phase 5",
                "Stay on 5.9.3",
                "Roll out after the open pm-decision items",
            ],
            "recommendation": "Roll out in Phase 5",
            "open_items": [
                {"id": item_id, "owner": "Phase 5 / PM", "note": "late finding"}
                for item_id in OPEN_ITEM_IDS
            ],
        }
        text = (
            "MATRIX_ROWS=2\nPEER_CONSUMERS=3\n"
            "```memory-time-table\n{}\n```\n"
            "```regression-summary\n{}\n```\n"
            "```consumer-table\n{}\n```\n"
            "```decision-request\n{}\n```\n"
            "## Decision request to Daniel\n"
            "Recommendation: Roll out in Phase 5\n"
        )
        frozen = {"summary": {"regression": 1, "verdict": "regressions-found"}}
        after = {
            "summary": {
                "fixed": 1, "pm-decision": 0, "open": 0, "late": 0,
                "verdict_after": "regressions-found",
            },
            "rows": [{"workspace": "ws-a", "kind": "types", "fix_status": "fixed"}],
        }
        ja1_rows = [{
            "workspace": "packages/activity-react", "kind": "tests",
            "consumers": [{"file": "a.ts", "api_members": ["Node"]}],
        }]
        ja1_entries = [{
            "workspace": "packages/activity-react", "kind": "tests", "file": "a.ts",
            "lower_bound": True,
            "api_members": ["Node", *G4_LOWER_BOUND_MEMBERS],
        }]
        return {
            "tc": tc, "p1": p1, "beta": beta, "table": table, "rows": rows,
            "matrix_names": matrix_names, "peer_names": peer_names,
            "other": other, "decision": decision, "text": text,
            "frozen": frozen, "after": after, "ja1_rows": ja1_rows,
            "ja1_entries": ja1_entries,
            "probe_texts": {"x.log": "PROBE_HITS=2\nTS_API_KEYS=version\n"},
        }

    def test_positive_control(self) -> None:
        """An exact-contract report passes every TR7 rule."""
        s = self._positive_objects()
        self.assertEqual(_report_blocks_problems(s["text"]), [])
        self.assertEqual(
            _table_problems(s["table"], s["tc"], s["p1"], s["beta"]), []
        )
        self.assertEqual(_claims_problems(s["table"], s["tc"]), [])
        self.assertEqual(
            _regression_problems(
                {"before_count": 1, "verdict_before": "regressions-found",
                 "fixed": 1, "pm_decision": 0, "open": 0, "late": 0,
                 "verdict_after": "regressions-found",
                 "rows": s["after"]["rows"]},
                s["frozen"], s["after"], s["text"],
            ),
            [],
        )
        self.assertEqual(_consumer_row_problems(s["rows"][0]), [])
        self.assertEqual(
            _consumer_coverage_problems(s["rows"], s["matrix_names"]), []
        )
        self.assertEqual(
            _peer_coverage_problems(s["rows"], s["other"], s["peer_names"]), []
        )
        self.assertEqual(_eslint_row_problems(s["rows"]), [])
        self.assertEqual(_api_state_problems(s["rows"], {"version"}), [])
        self.assertEqual(_probe_row_problems(s["rows"], s["probe_texts"]), [])
        self.assertEqual(_tsrs_problems(s["text"], s["decision"]), [])
        self.assertEqual(
            _report_label_problems(s["text"], len(s["matrix_names"]), len(s["peer_names"])),
            [],
        )
        self.assertEqual(_ja1_problems(s["ja1_entries"], s["ja1_rows"]), [])
        self.assertEqual(_open_item_problems(s["decision"]), [])
        self.assertEqual(
            _decision_problems(s["decision"], s["text"], _beta_tag(s["beta"])), []
        )
        self.assertEqual(
            _beta_decision_problems(s["decision"], _beta_tag(s["beta"])), []
        )

    def test_negative_variants(self) -> None:
        """Each broken variant fails exactly one TR7 rule."""
        s = self._positive_objects()
        self.assertTrue(
            _consumer_coverage_problems(s["rows"][1:], s["matrix_names"])
        )
        self.assertTrue(
            _consumer_row_problems({**s["rows"][0], "action": "short"})
        )
        bad_table = {
            **s["table"],
            "rows": [{
                **s["table"]["rows"][0], "elapsed_s_7_0_x": 9.0,
            }],
        }
        self.assertTrue(
            _table_problems(bad_table, s["tc"], s["p1"], s["beta"])
        )
        beta_decision = {
            **s["decision"],
            "options": ["7.1.0-beta rollout", "Stay on 5.9.3"],
        }
        self.assertTrue(
            _decision_problems(beta_decision, s["text"], _beta_tag(s["beta"]))
        )
        self.assertTrue(_decision_heading_problems("## Other heading\n"))

    def test_blocks_parse(self) -> None:
        """The four fenced blocks parse and hold no hash keys."""
        text, _blocks = self._context()
        problems = _report_blocks_problems(text)
        for problem in problems:
            self.fail(f"TR7 report: {problem}")

    def test_table_matches_evidence(self) -> None:
        """Every table cell comes from the type-check and Phase 1 records."""
        _text, blocks = self._context()
        tc = _source_json(self, TYPECHECK_EVIDENCE_REL)
        p1 = _source_json(self, PHASE1_BASELINE_REL)
        beta = _source_json(self, BETA_EXTRA_REL)
        problems = _table_problems(
            blocks.get("memory-time-table"), tc, p1, beta
        )
        for problem in problems:
            self.fail(f"TR7 memory-time-table: {problem}")

    def test_claims_recomputed(self) -> None:
        """The speed, memory, and slow claims match recomputed ratios."""
        _text, blocks = self._context()
        tc = _source_json(self, TYPECHECK_EVIDENCE_REL)
        problems = _claims_problems(blocks.get("memory-time-table"), tc)
        for problem in problems:
            self.fail(f"TR7 claims: {problem}")

    def test_regression_summary_matches(self) -> None:
        """The summary matches the frozen and final regression records."""
        text, blocks = self._context()
        frozen = _source_json(self, REGRESSIONS_REL)
        after = _source_json(self, AFTER_REL)
        problems = _regression_problems(
            blocks.get("regression-summary"), frozen, after, text
        )
        for problem in problems:
            self.fail(f"TR7 regression-summary: {problem}")

    def test_consumer_rows_cover_matrix(self) -> None:
        """One exact row per ownership-matrix consumer, with a real action."""
        text, blocks = self._context()
        inventory = _source_json(self, "surface-inventory.json")
        matrix = inventory.get("ownership_matrix")
        if not isinstance(matrix, list):
            self.fail("TR7 source surface-inventory.json has no ownership_matrix")
            return
        names = [
            str(row["consumer"])
            for row in matrix
            if isinstance(row, dict) and "consumer" in row
        ]
        block = blocks.get("consumer-table")
        rows = block.get("rows") if isinstance(block, dict) else None
        problems = _consumer_coverage_problems(rows, names)
        if isinstance(rows, list):
            for row in rows:
                problems += [
                    f"{row.get('consumer')}: {p}"
                    for p in _consumer_row_problems(row)
                ]
            problems += _probe_row_problems(rows, self._probe_texts(block))
        problems += _report_label_problems(
            text, len(names), len(self._peer_names())
        )
        for problem in problems:
            self.fail(f"TR7 consumer-table: {problem}")

    def test_peer_pass_covers_lock_consumers(self) -> None:
        """The second peer pass covers every base-lockfile peer consumer."""
        _text, blocks = self._context()
        block = blocks.get("consumer-table")
        rows = block.get("rows") if isinstance(block, dict) else None
        other = block.get("other_peer_consumers") if isinstance(block, dict) else None
        problems = _peer_coverage_problems(rows, other, self._peer_names())
        for problem in problems:
            self.fail(f"TR7 peer pass: {problem}")

    def test_peer_consumers_exact_from_packages(self) -> None:
        """The peer pass uses exact packages-section names, not importer keys."""
        text, blocks = self._context()
        names = self._peer_names()
        block = blocks.get("consumer-table")
        rows = block.get("rows") if isinstance(block, dict) else None
        other = block.get("other_peer_consumers") if isinstance(block, dict) else None
        problems = _peer_exactness_problems(rows, other, names)
        got = _labeled_line_value(text, "PEER_CONSUMERS=")
        if got != str(len(names)):
            problems.append(f"report label PEER_CONSUMERS= is {got!r}, not {len(names)}")
        for problem in problems:
            self.fail(f"TR7 exact peer pass: {problem}")

    def test_typescript_eslint_row(self) -> None:
        """The typescript-eslint row names Oxlint, tsgolint, and typescript-go."""
        _text, blocks = self._context()
        block = blocks.get("consumer-table")
        rows = block.get("rows") if isinstance(block, dict) else None
        problems = _eslint_row_problems(rows)
        for problem in problems:
            self.fail(f"TR7 eslint row: {problem}")

    def test_api_probe_gates_state(self) -> None:
        """No JS-API consumer is works when createProgram is absent."""
        _text, blocks = self._context()
        log = _read_text(TRACK_DIR / API_PROBE_LOG_REL)
        if log is None:
            self.fail(f"TR7 API probe log is missing: {API_PROBE_LOG_REL}")
            return
        keys_text = _labeled_line_value(log, "TS_API_KEYS=") or ""
        keys = {key.strip() for key in keys_text.split(",") if key.strip()}
        block = blocks.get("consumer-table")
        rows = block.get("rows") if isinstance(block, dict) else None
        problems = _api_state_problems(rows, keys)
        for problem in problems:
            self.fail(f"TR7 API probe: {problem}")

    def test_no_tsrs_item(self) -> None:
        """Neither an action nor a decision option names tsrs."""
        text, blocks = self._context()
        problems = _tsrs_problems(text, blocks.get("decision-request"))
        for problem in problems:
            self.fail(f"TR7 tsrs: {problem}")

    def test_decision_request_last(self) -> None:
        """The report ends with a two-option decision and a recommendation."""
        text, blocks = self._context()
        beta = _source_json(self, BETA_EXTRA_REL)
        problems = _decision_problems(
            blocks.get("decision-request"), text, _beta_tag(beta)
        )
        for problem in problems:
            self.fail(f"TR7 decision request: {problem}")

    def test_ja1_rows_reconciled(self) -> None:
        """Every JA-1 decision consumer appears in the consumer table."""
        _text, blocks = self._context()
        block = blocks.get("consumer-table")
        entries = block.get("ja1_consumers") if isinstance(block, dict) else None
        problems = _ja1_problems(entries, _ja1_fence_rows())
        for problem in problems:
            self.fail(f"TR7 JA-1 reconciliation: {problem}")

    def test_ja1_indirect_rows_and_actions(self) -> None:
        """Every JA-1 pair is reconciled, with indirect evidence and exact actions."""
        _text, blocks = self._context()
        block = blocks.get("consumer-table")
        entries = block.get("ja1_consumers") if isinstance(block, dict) else None
        problems = _ja1_contract_problems(entries, _ja1_fence_rows())
        for problem in problems:
            self.fail(f"TR7 JA-1 plan: {problem}")

    def test_beta_only_as_extra_row(self) -> None:
        """The beta appears only as a labeled extra row and decides nothing."""
        _text, blocks = self._context()
        beta = _source_json(self, BETA_EXTRA_REL)
        problems = _beta_decision_problems(
            blocks.get("decision-request"), _beta_tag(beta)
        )
        table = blocks.get("memory-time-table")
        if isinstance(table, dict):
            for row in table.get("rows", []):
                if isinstance(row, dict) and "beta" in str(row).lower():
                    problems.append("a stable table row mentions the beta")
        for problem in problems:
            self.fail(f"TR7 beta extra: {problem}")

    def test_open_items_with_owners(self) -> None:
        """The TR5 late findings are listed with an owner and a note."""
        _text, blocks = self._context()
        problems = _open_item_problems(blocks.get("decision-request"))
        for problem in problems:
            self.fail(f"TR7 open items: {problem}")


# ---------------------------------------------------------------------------
# TR8: remove the trial worktree and branch (test-strategy.md 5b.8, TR8).
#
# Green writes `evidence/phase3/trial/trial-cleanup.json` under the track
# folder.  TR8 runs only after the TR7 report is committed.  Every step is
# light: save `before` (`git worktree list --porcelain`, `git branch -a`,
# the trial `git status --porcelain --ignored`, the unmerged commits of
# `git log BASE..HEAD` in the trial, and the patch file list), check that
# every commit above the base has a patch in
# `evidence/phase3/trial/patches/`, run `git worktree remove`, then
# `git worktree prune`, delete the branch with `git branch -D` after the
# patch check, and save `after` with a repeat of the isolation snapshot.
# Do not push.
#
# The record holds these top-level keys: `before`, `after`,
# `archived_patches`, `force_used`, `force_entries`, `snapshot`, and
# `gates`.  No key may be named `sha256`, `checksum`, `digest`, `hash`, or
# `md5` (AGENTS.md hashing policy).  A git commit id is repository identity
# and is allowed.
#
# - `before`: `worktree_list` (the porcelain text, which lists the trial
#   path and the trial branch), `branch_list` (the `git branch -a` text),
#   and `unmerged_commits` (the non-empty frozen list of full 40-hex SHAs
#   above the trial base, in `git log` order).
# - `after`: `worktree_list`, `branch_list`, and `path_exists` (false).
#   Both texts hold neither the trial path nor the trial branch; the
#   branch text covers remotes too, so no remote trial branch remains.
# - `archived_patches`: one entry per unmerged commit with `commit` (the
#   full SHA), `patch` (a `.patch` file under
#   `evidence/phase3/trial/patches/`), and `commit_paths` (the frozen
#   `git show --name-only` list of that commit).  The G1 patch combines
#   two trial commits, so two entries name `G1.patch`.  Coverage is
#   proved by content: every frozen path sits inside the `diff --git`
#   paths of its patch, and the `install, G1, G2, G3` stack applies to
#   the trial base in order through the reused `_gf_stack_applies`
#   helper.  No hash of a patch is recorded.
# - `force_used` with `force_entries`: `--force` is allowed only for
#   generated entries (`node_modules`, `dist`, `.next`, `.vinext`,
#   `.turbo`, `coverage`, `.ts59`, `.ts71-beta`, `*.tsbuildinfo`).
# - `snapshot`: the frozen `main_before`, `main_after`, `role_before`,
#   and `role_after` texts of
#   `git diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml`, plus
#   `snapshot_log` with the labeled lines `MAIN_SNAPSHOT_EQUAL=` and
#   `ROLE_SNAPSHOT_EQUAL=`.  Both pairs are equal at the end.
# - `gates`: one light entry per TR8 step with `id`, `log`, and `exit`.
#   Each `exit` is 0 and each log exists and is not empty.
# ---------------------------------------------------------------------------

CLEANUP_REL = "evidence/phase3/trial/trial-cleanup.json"
CLEANUP_RECORD_KEYS = (
    "before",
    "after",
    "archived_patches",
    "force_used",
    "force_entries",
    "snapshot",
    "gates",
)
CLEANUP_BEFORE_KEYS = ("worktree_list", "branch_list", "unmerged_commits")
CLEANUP_AFTER_KEYS = ("worktree_list", "branch_list", "path_exists")
CLEANUP_SNAPSHOT_KEYS = (
    "main_before",
    "main_after",
    "role_before",
    "role_after",
    "snapshot_log",
)
CLEANUP_ENTRY_KEYS = ("commit", "patch", "commit_paths")
CLEANUP_COMMIT_PATTERN = re.compile(r"^[0-9a-f]{40}$")
CLEANUP_PATCH_DIR = "evidence/phase3/trial/patches/"
CLEANUP_STACK_ORDER = ("install", "G1", "G2", "G3")
CLEANUP_FORCE_ALLOW = (
    "node_modules",
    "dist",
    ".next",
    ".vinext",
    ".turbo",
    "coverage",
    ".ts59",
    ".ts71-beta",
)


def _load_cleanup(test: unittest.TestCase) -> dict[str, Any]:
    """Load the TR8 record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record with every top-level key present and no
        forbidden hash key.
    """
    path = TRACK_DIR / CLEANUP_REL
    text = _read_text(path)
    if text is None:
        test.fail(f"TR8 cleanup record is missing: {CLEANUP_REL}")
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"TR8 cleanup record does not parse: {exc}")
    if not isinstance(record, dict):
        test.fail("TR8 cleanup record holds no object")
    for key in CLEANUP_RECORD_KEYS:
        if key not in record:
            test.fail(f"TR8 cleanup record has no {key} key")
    for key in record:
        if key.lower() in FORBIDDEN_KEY_NAMES:
            test.fail(f"TR8 cleanup record holds a forbidden key: {key}")
    if not isinstance(record.get("before"), dict):
        test.fail("TR8 cleanup record holds no before object")
    if not isinstance(record.get("after"), dict):
        test.fail("TR8 cleanup record holds no after object")
    if not isinstance(record.get("archived_patches"), list):
        test.fail("TR8 cleanup record holds no archived_patches list")
    if not isinstance(record.get("snapshot"), dict):
        test.fail("TR8 cleanup record holds no snapshot object")
    if not isinstance(record.get("gates"), list):
        test.fail("TR8 cleanup record holds no gates list")
    return record


def _cleanup_before_problems(before: dict[str, Any]) -> list[str]:
    """Check the frozen before state of the trial removal.

    Args:
        before: The `before` object of the cleanup record.

    Returns:
        One message per violated before-state rule.
    """
    problems: list[str] = []
    for key in CLEANUP_BEFORE_KEYS:
        if key not in before:
            problems.append(f"TR8 before state has no {key} key")
    worktree_list = before.get("worktree_list")
    if not isinstance(worktree_list, str) or not worktree_list.strip():
        problems.append("TR8 before worktree list is missing or empty")
    else:
        if TRIAL_PATH not in worktree_list:
            problems.append("TR8 before worktree list names no trial path")
        if TRIAL_BRANCH not in worktree_list:
            problems.append("TR8 before worktree list names no trial branch")
    branch_list = before.get("branch_list")
    if not isinstance(branch_list, str) or not branch_list.strip():
        problems.append("TR8 before branch list is missing or empty")
    elif TRIAL_BRANCH not in branch_list:
        problems.append("TR8 before branch list names no trial branch")
    unmerged = before.get("unmerged_commits")
    if not isinstance(unmerged, list) or not unmerged:
        problems.append("TR8 before state lists no unmerged commit")
    return problems


def _cleanup_after_problems(after: dict[str, Any]) -> list[str]:
    """Check the frozen after state of the trial removal.

    Args:
        after: The `after` object of the cleanup record.

    Returns:
        One message per violated after-state rule.
    """
    problems: list[str] = []
    for key in CLEANUP_AFTER_KEYS:
        if key not in after:
            problems.append(f"TR8 after state has no {key} key")
    for key in ("worktree_list", "branch_list"):
        text = after.get(key)
        if not isinstance(text, str) or not text.strip():
            problems.append(f"TR8 after {key} is missing or empty")
            continue
        if TRIAL_PATH in text:
            problems.append(f"TR8 after {key} still lists the trial path")
        if TRIAL_BRANCH in text:
            problems.append(f"TR8 after {key} still lists the trial branch")
    if after.get("path_exists") is not False:
        problems.append("TR8 after state does not prove the trial path is gone")
    return problems


def _cleanup_mapping_problems(
    unmerged: Any, archived: Any
) -> list[str]:
    """Check that every unmerged commit maps to an archived patch.

    Args:
        unmerged: The frozen `unmerged_commits` list.
        archived: The `archived_patches` list.

    Returns:
        One message per violated coverage rule.
    """
    problems: list[str] = []
    if not isinstance(unmerged, list) or not unmerged:
        problems.append("TR8 archived patches cover no unmerged commit")
        return problems
    if not isinstance(archived, list) or not archived:
        problems.append("TR8 cleanup record holds no archived patch entry")
        return problems
    for sha in unmerged:
        if not isinstance(sha, str) or not CLEANUP_COMMIT_PATTERN.match(sha):
            problems.append("TR8 unmerged commit is not a full commit id")
    seen: dict[str, int] = {}
    for entry in archived:
        if not isinstance(entry, dict):
            problems.append("TR8 archived patches hold a non-object entry")
            continue
        for key in CLEANUP_ENTRY_KEYS:
            if key not in entry:
                problems.append(f"TR8 archived entry has no {key} key")
        for key in entry:
            if key.lower() in FORBIDDEN_KEY_NAMES:
                problems.append(f"TR8 archived entry holds a forbidden key: {key}")
        commit = entry.get("commit")
        if isinstance(commit, str):
            seen[commit] = seen.get(commit, 0) + 1
        patch = entry.get("patch")
        if not isinstance(patch, str) or not patch:
            problems.append("TR8 archived entry names no patch file")
        elif not patch.startswith(CLEANUP_PATCH_DIR) or not patch.endswith(".patch"):
            problems.append(f"TR8 archived patch is outside the patches folder: {patch}")
        paths = entry.get("commit_paths")
        if not isinstance(paths, list) or not paths:
            problems.append("TR8 archived entry lists no commit paths")
        elif any(not isinstance(item, str) or not item for item in paths):
            problems.append("TR8 archived entry holds an empty commit path")
    for sha in unmerged:
        if isinstance(sha, str) and sha not in seen:
            problems.append(f"TR8 unmerged commit has no archived patch: {sha[:12]}")
    for sha, count in seen.items():
        if count > 1:
            problems.append(f"TR8 archived entry doubles commit: {sha[:12]}")
        if sha not in unmerged:
            problems.append(f"TR8 archived entry names an unknown commit: {sha[:12]}")
    return problems


def _cleanup_patch_files_problems(
    test: unittest.TestCase, archived: list[Any]
) -> list[str]:
    """Check that each archived patch exists and covers its commit.

    Args:
        test: The calling test case, used only for failure-neutral reads.
        archived: The `archived_patches` list.

    Returns:
        One message per violated patch-content rule.
    """
    del test
    problems: list[str] = []
    for entry in archived:
        if not isinstance(entry, dict):
            continue
        patch = entry.get("patch")
        if not isinstance(patch, str) or not patch:
            continue
        text = _read_text(TRACK_DIR / patch)
        if text is None or not text.strip():
            problems.append(f"TR8 archived patch is missing or empty: {patch}")
            continue
        covered = set(patch_paths(text))
        if not covered:
            problems.append(f"TR8 archived patch holds no diff path: {patch}")
            continue
        for item in entry.get("commit_paths", []):
            if isinstance(item, str) and item and item not in covered:
                problems.append(
                    f"TR8 archived patch misses a commit path: {patch} {item}"
                )
    return problems


def _cleanup_stack_problems(test: unittest.TestCase) -> list[str]:
    """Check that the archived patch stack reproduces the trial tree.

    Args:
        test: The calling test case.

    Returns:
        One message when the stack does not apply to the trial base.
    """
    base = _trial_base_sha(test)
    code, _out = _run_git(["rev-parse", "--verify", base])
    if code != 0:
        return ["TR8 stack check names no resolving trial base"]
    patches: list[str] = []
    for group in CLEANUP_STACK_ORDER:
        rel = f"{CLEANUP_PATCH_DIR}{group}.patch"
        text = _read_text(TRACK_DIR / rel)
        if text is None or not text.strip():
            return [f"TR8 stack patch is missing or empty: {rel}"]
        patches.append(text)
    if not _gf_stack_applies(patches, base):
        return ["TR8 patch stack does not apply in order to the trial base"]
    return []


def _cleanup_force_problems(force_used: Any, force_entries: Any) -> list[str]:
    """Check that `--force` lists generated entries only.

    Args:
        force_used: The `force_used` flag of the cleanup record.
        force_entries: The `force_entries` list of the cleanup record.

    Returns:
        One message per violated force rule.
    """
    problems: list[str] = []
    if not isinstance(force_used, bool):
        problems.append("TR8 force_used is not a flag")
        return problems
    if not isinstance(force_entries, list):
        problems.append("TR8 force_entries is not a list")
        return problems
    if not force_used and force_entries:
        problems.append("TR8 lists force entries but force_used is false")
    for entry in force_entries:
        if not isinstance(entry, str) or not entry:
            problems.append("TR8 force entry is empty")
            continue
        parts = entry.split("/")
        if any(part in CLEANUP_FORCE_ALLOW for part in parts):
            continue
        if entry.endswith(".tsbuildinfo"):
            continue
        problems.append(f"TR8 force entry is not generated: {entry}")
    return problems


def _cleanup_snapshot_problems(
    test: unittest.TestCase, snapshot: dict[str, Any]
) -> list[str]:
    """Check that the end snapshot equals the baseline for scoped files.

    Args:
        test: The calling test case, used only for failure-neutral reads.
        snapshot: The `snapshot` object of the cleanup record.

    Returns:
        One message per violated snapshot rule.
    """
    del test
    problems: list[str] = []
    for key in CLEANUP_SNAPSHOT_KEYS:
        if key not in snapshot:
            problems.append(f"TR8 snapshot has no {key} key")
    for first, second, name in (
        ("main_before", "main_after", "main"),
        ("role_before", "role_after", "role"),
    ):
        before_text = snapshot.get(first)
        after_text = snapshot.get(second)
        if not isinstance(before_text, str) or not isinstance(after_text, str):
            problems.append(f"TR8 {name} snapshot text is missing")
            continue
        if before_text != after_text:
            problems.append(f"TR8 {name} snapshot differs at the end")
    log_rel = snapshot.get("snapshot_log")
    if not isinstance(log_rel, str) or not log_rel:
        problems.append("TR8 snapshot names no snapshot log")
        return problems
    log_text = _read_text(TRACK_DIR / log_rel)
    if log_text is None:
        problems.append(f"TR8 snapshot log is missing: {log_rel}")
        return problems
    for label, first, second in (
        ("MAIN_SNAPSHOT_EQUAL=", "main_before", "main_after"),
        ("ROLE_SNAPSHOT_EQUAL=", "role_before", "role_after"),
    ):
        seen = _labeled_line_value(log_text, label)
        before_text = snapshot.get(first)
        after_text = snapshot.get(second)
        want = (
            "1"
            if isinstance(before_text, str)
            and isinstance(after_text, str)
            and before_text == after_text
            else "0"
        )
        if seen != want:
            problems.append(f"TR8 snapshot log label differs from the recount: {label}")
    return problems


def _cleanup_gate_problems(
    test: unittest.TestCase, gates: list[Any]
) -> list[str]:
    """Check the light gate entries of the cleanup record.

    Args:
        test: The calling test case, used only for failure-neutral reads.
        gates: The `gates` list of the cleanup record.

    Returns:
        One message per violated gate rule.
    """
    del test
    problems: list[str] = []
    if not gates:
        problems.append("TR8 cleanup record holds no gate entry")
        return problems
    for gate in gates:
        if not isinstance(gate, dict):
            problems.append("TR8 gate entry is not an object")
            continue
        gate_id = gate.get("id")
        if not isinstance(gate_id, str) or not gate_id:
            problems.append("TR8 gate entry has no id")
            continue
        if gate.get("exit") != 0:
            problems.append(f"TR8 gate entry has a non-zero exit: {gate_id}")
        log_rel = gate.get("log")
        if not isinstance(log_rel, str) or not log_rel:
            problems.append(f"TR8 gate entry names no log: {gate_id}")
            continue
        log_text = _read_text(TRACK_DIR / log_rel)
        if log_text is None or not log_text.strip():
            problems.append(f"TR8 gate log is missing or empty: {gate_id}")
    return problems


def _cleanup_deploy_problems(
    test: unittest.TestCase, record: dict[str, Any]
) -> list[str]:
    """Scan the cleanup texts and gate logs for deploy or push lines.

    Args:
        test: The calling test case, used only for failure-neutral reads.
        record: The cleanup record.

    Returns:
        One message per matched deploy line or unreadable log.
    """
    del test
    problems: list[str] = []
    texts: list[tuple[str, str]] = []
    before = record.get("before")
    after = record.get("after")
    if isinstance(before, dict):
        for key in ("worktree_list", "branch_list"):
            value = before.get(key)
            if isinstance(value, str):
                texts.append((f"before.{key}", value))
    if isinstance(after, dict):
        for key in ("worktree_list", "branch_list"):
            value = after.get(key)
            if isinstance(value, str):
                texts.append((f"after.{key}", value))
    gates = record.get("gates")
    if isinstance(gates, list):
        for gate in gates:
            if not isinstance(gate, dict):
                continue
            gate_id = str(gate.get("id", "gate"))
            log_rel = gate.get("log")
            if not isinstance(log_rel, str) or not log_rel:
                continue
            log_text = _read_text(TRACK_DIR / log_rel)
            if log_text is None:
                problems.append(f"TR8 deploy scan cannot read log: {gate_id}")
                continue
            texts.append((gate_id, log_text))
    for name, text in texts:
        if DEPLOY_PATTERN.search(text):
            problems.append(f"TR8 text names a deploy or push command: {name}")
    return problems


class P3TrialCleanupTests(unittest.TestCase):
    """TR8 contract: remove the trial worktree and branch (5b.8, TR8)."""

    def _context(self) -> dict[str, Any]:
        """Load the cleanup record with its top-level shape checked.

        Returns:
            The parsed cleanup record.
        """
        return _load_cleanup(self)

    def _positive_objects(self) -> dict[str, Any]:
        """Build a synthetic exact-contract set of cleanup objects.

        Returns:
            The objects used by the positive control and negative variants.
        """
        unmerged = ["a" * 40, "b" * 40, "c" * 40, "d" * 40, "e" * 40]
        archived = [
            {
                "commit": "a" * 40,
                "patch": f"{CLEANUP_PATCH_DIR}install.patch",
                "commit_paths": ["pnpm-lock.yaml", "pnpm-workspace.yaml"],
            },
            {
                "commit": "b" * 40,
                "patch": f"{CLEANUP_PATCH_DIR}G1.patch",
                "commit_paths": ["packages/db/tsconfig.json"],
            },
            {
                "commit": "c" * 40,
                "patch": f"{CLEANUP_PATCH_DIR}G1.patch",
                "commit_paths": ["packages/db/tsconfig.build.json"],
            },
            {
                "commit": "d" * 40,
                "patch": f"{CLEANUP_PATCH_DIR}G2.patch",
                "commit_paths": ["apps/accounts/tsconfig.json"],
            },
            {
                "commit": "e" * 40,
                "patch": f"{CLEANUP_PATCH_DIR}G3.patch",
                "commit_paths": ["apps/marketing/app/phase-1-boot.test.ts"],
            },
        ]
        before = {
            "worktree_list": (
                "worktree /home/daniebo/Desktop/rama-worktrees/ts7-trial\n"
                "HEAD f08a0339ad25c80ceaf014afa93c82dfae9f1884\n"
                "branch refs/heads/ts7/trial-p3\n"
                "bare\n"
            ),
            "branch_list": (
                "  master\n"
                "* ts7/phase3\n"
                "  ts7/trial-p3\n"
                "  remotes/origin/master\n"
            ),
            "unmerged_commits": list(unmerged),
        }
        after = {
            "worktree_list": (
                "worktree /home/daniebo/Desktop/rama-worktrees/ts7-phase3\n"
                "HEAD d69dc8c0a401b7c246463ff130c11c6fac940be5\n"
                "branch refs/heads/ts7/phase3\n"
                "bare\n"
            ),
            "branch_list": "  master\n* ts7/phase3\n  remotes/origin/master\n",
            "path_exists": False,
        }
        snapshot = {
            "main_before": "",
            "main_after": "",
            "role_before": "",
            "role_after": "",
            "snapshot_log": "evidence/phase3/trial/raw-logs/TR4-snapshot.log",
        }
        gates = [
            {
                "id": "TR8-before",
                "log": f"{CLEANUP_PATCH_DIR}G1.patch",
                "exit": 0,
            }
        ]
        return {
            "unmerged": unmerged,
            "archived": archived,
            "before": before,
            "after": after,
            "snapshot": snapshot,
            "gates": gates,
        }

    def test_positive_control(self) -> None:
        """An exact-contract cleanup set passes every TR8 rule."""
        positive = self._positive_objects()
        self.assertEqual(_cleanup_before_problems(positive["before"]), [])
        self.assertEqual(_cleanup_after_problems(positive["after"]), [])
        self.assertEqual(
            _cleanup_mapping_problems(positive["unmerged"], positive["archived"]),
            [],
        )
        self.assertEqual(
            _cleanup_patch_files_problems(self, positive["archived"][:3]), []
        )
        self.assertEqual(_cleanup_stack_problems(self), [])
        self.assertEqual(
            _cleanup_force_problems(
                True,
                ["node_modules", "apps/marketing/.next", "x.tsbuildinfo", ".ts59"],
            ),
            [],
        )
        self.assertEqual(_cleanup_force_problems(False, []), [])
        snapshot = dict(positive["snapshot"])
        self.assertEqual(_cleanup_snapshot_problems(self, snapshot), [])
        self.assertEqual(_cleanup_gate_problems(self, positive["gates"]), [])
        record = {
            "before": positive["before"],
            "after": positive["after"],
            "gates": positive["gates"],
        }
        self.assertEqual(_cleanup_deploy_problems(self, record), [])

    def test_negative_variants(self) -> None:
        """Each broken variant fails exactly one TR8 rule."""
        positive = self._positive_objects()
        before = dict(positive["before"])
        before["worktree_list"] = "worktree /elsewhere\nHEAD abc\nbranch refs/heads/other\n"
        self.assertTrue(_cleanup_before_problems(before))
        self.assertTrue(
            _cleanup_before_problems({**positive["before"], "unmerged_commits": []})
        )
        after = dict(positive["after"])
        after["branch_list"] = "  master\n  ts7/trial-p3\n"
        self.assertTrue(_cleanup_after_problems(after))
        self.assertTrue(
            _cleanup_after_problems({**positive["after"], "path_exists": True})
        )
        self.assertTrue(_cleanup_mapping_problems([], positive["archived"]))
        self.assertTrue(
            _cleanup_mapping_problems(
                [*positive["unmerged"], "f" * 40], positive["archived"]
            )
        )
        doubled = dict(positive["archived"][0])
        self.assertTrue(
            _cleanup_mapping_problems(
                positive["unmerged"], [*positive["archived"], doubled]
            )
        )
        short = dict(positive["archived"][0], commit="abc123")
        self.assertTrue(
            _cleanup_mapping_problems(
                ["abc123", *positive["unmerged"][1:]],
                [short, *positive["archived"][1:]],
            )
        )
        outside = dict(positive["archived"][0], patch="evidence/other/x.patch")
        self.assertTrue(
            _cleanup_mapping_problems(
                positive["unmerged"], [outside, *positive["archived"][1:]]
            )
        )
        missing_patch = dict(
            positive["archived"][1],
            patch=f"{CLEANUP_PATCH_DIR}ZZZ.patch",
        )
        self.assertTrue(
            _cleanup_patch_files_problems(self, [missing_patch])
        )
        uncovered = dict(
            positive["archived"][1], commit_paths=["apps/nope/x.ts"]
        )
        self.assertTrue(_cleanup_patch_files_problems(self, [uncovered]))
        self.assertFalse(_gf_stack_applies([], _trial_base_sha(self)))
        self.assertTrue(_cleanup_force_problems(True, ["apps/marketing/app/page.tsx"]))
        self.assertTrue(_cleanup_force_problems("yes", []))
        self.assertTrue(_cleanup_force_problems(False, ["node_modules"]))
        drifted = dict(positive["snapshot"], main_after="diff text")
        self.assertTrue(_cleanup_snapshot_problems(self, drifted))
        bad_gate = dict(positive["gates"][0], exit=1)
        self.assertTrue(_cleanup_gate_problems(self, [bad_gate]))
        missing_log = dict(positive["gates"][0], log="evidence/phase3/trial/nope.log")
        self.assertTrue(_cleanup_gate_problems(self, [missing_log]))
        pushed = dict(
            positive["before"],
            branch_list=f"{positive['before']['branch_list']}\ngit push origin\n",
        )
        self.assertTrue(
            _cleanup_deploy_problems(
                self,
                {
                    "before": pushed,
                    "after": positive["after"],
                    "gates": positive["gates"],
                },
            )
        )

    def test_before_shows_trial(self) -> None:
        """The before state lists the trial path and branch."""
        record = self._context()
        before = record.get("before")
        if not isinstance(before, dict):
            self.fail("TR8 cleanup record holds no before object")
            return
        for problem in _cleanup_before_problems(before):
            self.fail(f"TR8 before state: {problem}")

    def test_after_shows_no_trial(self) -> None:
        """The after state holds neither the trial path nor the branch."""
        record = self._context()
        after = record.get("after")
        if not isinstance(after, dict):
            self.fail("TR8 cleanup record holds no after object")
            return
        for problem in _cleanup_after_problems(after):
            self.fail(f"TR8 after state: {problem}")

    def test_unmerged_commits_archived(self) -> None:
        """Every unmerged commit has patch coverage proved by content."""
        record = self._context()
        before = record.get("before")
        archived = record.get("archived_patches")
        if not isinstance(before, dict) or not isinstance(archived, list):
            self.fail("TR8 cleanup record holds no before list or patch list")
            return
        for problem in _cleanup_mapping_problems(
            before.get("unmerged_commits"), archived
        ):
            self.fail(f"TR8 patch coverage: {problem}")
        for problem in _cleanup_patch_files_problems(self, archived):
            self.fail(f"TR8 patch content: {problem}")
        for problem in _cleanup_stack_problems(self):
            self.fail(f"TR8 patch stack: {problem}")

    def test_force_is_justified(self) -> None:
        """A forced removal lists generated entries only."""
        record = self._context()
        for problem in _cleanup_force_problems(
            record.get("force_used"), record.get("force_entries")
        ):
            self.fail(f"TR8 force: {problem}")

    def test_main_snapshot_equal_at_end(self) -> None:
        """The end snapshot equals the baseline for the scoped files."""
        record = self._context()
        snapshot = record.get("snapshot")
        if not isinstance(snapshot, dict):
            self.fail("TR8 cleanup record holds no snapshot object")
            return
        for problem in _cleanup_snapshot_problems(self, snapshot):
            self.fail(f"TR8 snapshot: {problem}")

    def test_gate_entries_valid(self) -> None:
        """Every TR8 gate entry carries a log with exit 0."""
        record = self._context()
        gates = record.get("gates")
        if not isinstance(gates, list):
            self.fail("TR8 cleanup record holds no gates list")
            return
        for problem in _cleanup_gate_problems(self, gates):
            self.fail(f"TR8 gate: {problem}")

    def test_no_deploy_or_push_in_logs(self) -> None:
        """No cleanup text or gate log names a deploy or push command."""
        record = self._context()
        for problem in _cleanup_deploy_problems(self, record):
            self.fail(f"TR8 deploy scan: {problem}")

if __name__ == "__main__":
    unittest.main()
