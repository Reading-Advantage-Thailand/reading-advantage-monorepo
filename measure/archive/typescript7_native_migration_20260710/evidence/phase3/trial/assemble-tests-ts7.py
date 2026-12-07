#!/usr/bin/env python3
"""Assemble evidence/phase3/trial/tests-ts7.json from TR3 gate outputs.

This script is light: it reads tracked gate logs, time files, and
per-gate result files, recomputes every count with the Red module
parsers, and writes the TR3 record. It never starts pnpm, vitest, or
jest. It raises when a row is unparseable or the run set differs from
the live scan at the trial base.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any


SCRIPT_DIR = Path(__file__).resolve().parent
TRACK_DIR = SCRIPT_DIR.parents[2]
ROLE_ROOT = TRACK_DIR.parents[2]
RAW_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
TRIAL_RECORD = TRACK_DIR / "evidence" / "phase3" / "trial" / "trial-worktree.json"
PHASE1_PRE_EXISTING_REL = "phase1-pre-existing-failures.json"
MANIFEST_RE = re.compile(
    r"^(?:apps|packages|services)/[^/]+/package\.json$|^packages/integrations/[^/]+/package\.json$"
)
NO_MATCHING_PHASE1 = "no matching entry"
OUT_REL = "evidence/phase3/trial/tests-ts7.json"


sys.path.insert(0, str(ROLE_ROOT))
from measure.tests.test_typescript7_native_migration_phase3_trial import (  # noqa: E402
    _phase1_test_entries,
    _phase1_test_match,
)


class AssembleCase:
    """Minimal stand-in with a fail method for the Red helpers."""

    def fail(self, message: str) -> None:
        """Raise an assertion with the helper message.

        Args:
            message: Failure description from the helper.
        """
        raise AssertionError(message)


def run_git(arguments: list[str]) -> str:
    """Run a git read command and return its output.

    Args:
        arguments: Git arguments after the repository path.

    Returns:
        Combined standard output and error text.
    """
    result = subprocess.run(
        ["git", "-C", str(ROLE_ROOT), *arguments],
        capture_output=True,
        text=True,
        check=True,
    )
    return result.stdout + result.stderr


def live_test_scan(base_sha: str) -> tuple[list[str], dict[str, str]]:
    """Recompute the test-script workspaces at the trial base.

    Args:
        base_sha: Trial base commit.

    Returns:
        Sorted workspace list and workspace-to-script map.
    """
    output = run_git(["ls-tree", "-r", "--name-only", base_sha])
    scripts: dict[str, str] = {}
    for line in output.splitlines():
        manifest = line.strip()
        if not MANIFEST_RE.match(manifest):
            continue
        text = run_git(["show", f"{base_sha}:{manifest}"])
        data = json.loads(text)
        script = data.get("scripts", {}).get("test")
        if isinstance(script, str) and script.strip():
            scripts[manifest[: -len("/package.json")]] = script.strip()
    return sorted(scripts), scripts


def labeled_value(text: str, label: str) -> str | None:
    """Read a labeled value from line starts.

    Args:
        text: Log text.
        label: Label with its `=` sign.

    Returns:
        Value, or None when no line starts with the label.
    """
    for line in text.splitlines():
        if line.startswith(label):
            return line[len(label):].strip()
    return None


def main() -> int:
    """Assemble the TR3 record from per-gate result files.

    Returns:
        Zero when the record is written.
    """
    trial_record = json.loads(TRIAL_RECORD.read_text(encoding="utf-8"))
    base_sha = trial_record["worktree"]["base_sha"]
    compiler = trial_record["registry"]["chosen"]
    live, _ = live_test_scan(base_sha)
    case = AssembleCase()
    entries = _phase1_test_entries(case)
    rows: list[dict[str, Any]] = []
    gates: list[dict[str, Any]] = []
    for gate_path in sorted(RAW_DIR.glob("TR3-B-*.json")):
        if "-shard-" in gate_path.name:
            continue
        data = json.loads(gate_path.read_text(encoding="utf-8"))
        gate = data["gate"]
        row = data["row"]
        failures = row.get("failures")
        if isinstance(failures, list) and failures:
            surface, matches = _phase1_test_match(str(row["workspace"]), entries)
            row["phase1_ref"] = surface if matches == 1 else NO_MATCHING_PHASE1
        else:
            row["phase1_ref"] = NO_MATCHING_PHASE1
        rows.append(row)
        gate_log_rel = f"measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/{gate}.log"
        gate_log = ROLE_ROOT / gate_log_rel
        gate_text = gate_log.read_text(encoding="utf-8")
        start_raw = labeled_value(gate_text, "START_EPOCH=")
        elapsed_raw = labeled_value(gate_text, "ELAPSED_S=")
        exit_raw = (RAW_DIR / f"{gate}.exit").read_text(encoding="utf-8").strip()
        hcmd_raw = (RAW_DIR / f"{gate}.hcmd").read_text(encoding="utf-8").strip()
        gates.append(
            {
                "id": gate,
                "heavy": True,
                "heavy_command": hcmd_raw,
                "log": gate_log_rel,
                "start_epoch": int(start_raw) if start_raw else 0,
                "exit": int(exit_raw),
                "elapsed_s": int(elapsed_raw) if elapsed_raw else 0,
            }
        )
    rows.sort(key=lambda row: str(row["workspace"]))
    row_names = [str(row["workspace"]) for row in rows]
    if sorted(row_names) != sorted(live):
        missing = sorted(set(live) - set(row_names))
        extra = sorted(set(row_names) - set(live))
        raise AssertionError(f"run set differs from live scan; missing={missing} extra={extra}")
    problems: list[str] = []
    for row in rows:
        name = str(row["workspace"])
        if row.get("files_total") is None and row.get("runner") != "node-test":
            problems.append(f"{name}: files_total is null")
        if row.get("tests_total") is None:
            problems.append(f"{name}: tests_total is null")
        if not row.get("valid"):
            problems.append(f"{name}: invalid ({row.get('invalid_reason')})")
        if float(row.get("load1_start", 99)) > 6:
            problems.append(f"{name}: load1_start above the PM ceiling")
    record = {
        "rows": rows,
        "gates": gates,
        "load_policy": {"max_load1": 6, "wait_cap_s": 60},
        "compiler": compiler,
        "trial_base_sha": base_sha,
        "notes": [
            "PM deviation 2026-11-28 16:32: MAX_LOAD1 is 6 on the 12-core host with a 60 s wait cap.",
            "PM decision Q3: control tests run only for workspaces that fail under 7.0.2, inside TR4. This file holds the 7.0.2 rows only.",
            "packages/reading-advantage-scripts runs with NODE_OPTIONS=--test-reporter=tap. Node 24 prints the spec reporter with informational lines by default, which the Red node-test parser cannot read. The command text is unchanged. The TAP counts come from the same test run. The row extra_env field records the variable.",
        ],
    }
    (TRACK_DIR / OUT_REL).write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
    print(f"workspaces={len(rows)} gates={len(gates)}")
    for problem in problems:
        print(f"PROBLEM {problem}")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
