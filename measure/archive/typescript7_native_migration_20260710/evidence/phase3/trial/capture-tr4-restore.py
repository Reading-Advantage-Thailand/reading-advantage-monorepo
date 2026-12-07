#!/usr/bin/env python3
"""Capture a TR4 restore or isolation-snapshot gate.

The caller runs one gate at a time inside heavy-run.sh. The restore gate
verifies that the trial root resolves TypeScript 7.0.2. The snapshot gate
repeats the 5b.5 isolation check against the TR1 after snapshots.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import time
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
TRACK_DIR = SCRIPT_DIR.parents[2]
ROLE_ROOT = TRACK_DIR.parents[2]
TRIAL_ROOT = Path("/home/daniebo/Desktop/rama-worktrees/ts7-trial")
MAIN_ROOT = Path("/home/daniebo/Desktop/reading-advantage-monorepo")
RAW_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
TRIAL_RECORD = TRACK_DIR / "evidence" / "phase3" / "trial" / "trial-worktree.json"
PIN_PATHS = ("pnpm-lock.yaml", "package.json", "pnpm-workspace.yaml")
EXPECTED_TSC = "7.0.2"


def git_text(directory: Path) -> tuple[str, int]:
    """Read the pinned-file diff text and quiet exit of one repository.

    Args:
        directory: Repository folder.

    Returns:
        The diff text and the exit code of `git diff --quiet`.
    """
    diff = subprocess.run(
        ["git", "-C", str(directory), "diff", "--", *PIN_PATHS],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    quiet = subprocess.run(
        ["git", "-C", str(directory), "diff", "--quiet", "--", *PIN_PATHS],
        capture_output=True,
        text=True,
        check=False,
    ).returncode
    return diff, quiet


def main() -> int:
    """Run the selected restore gate and save its log and metadata.

    Returns:
        Zero when the gate passes.
    """
    parser = argparse.ArgumentParser()
    parser.add_argument("--gate", choices=("TR4-swap-B", "TR4-snapshot"), required=True)
    args = parser.parse_args()
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    start_epoch = int(time.time())
    lines: list[str] = [f"GATE={args.gate}", f"START_EPOCH={start_epoch}"]
    exit_code = 0
    if args.gate == "TR4-swap-B":
        resolved = subprocess.check_output(
            ["node", "-p", "require('typescript/package.json').version"],
            cwd=TRIAL_ROOT,
            text=True,
        ).strip()
        lines.append(f"TSC_VERSION=Version {resolved}")
        if resolved != EXPECTED_TSC:
            exit_code = 1
    else:
        record = json.loads(TRIAL_RECORD.read_text(encoding="utf-8"))
        snapshots = record["snapshots"]
        for name, directory, label in (
            ("main", MAIN_ROOT, "MAIN_DIFF_QUIET"),
            ("role", ROLE_ROOT, "ROLE_DIFF_QUIET"),
        ):
            diff, quiet = git_text(directory)
            current = RAW_DIR / f"snapshot.{name}_tr4.log"
            current.write_text(
                f"GATE=TR4-snapshot\nSNAPSHOT_DIR={name}\n{diff}{label}={quiet}\n",
                encoding="utf-8",
            )
            reference_rel = snapshots[f"{name}_after_log"]
            reference_lines = (ROLE_ROOT / reference_rel).read_text(encoding="utf-8").splitlines()
            label_index = next(i for i, line in enumerate(reference_lines) if line.startswith(f"{label}="))
            ref_body = [
                line for line in reference_lines[2:label_index] if not line.startswith("---")
            ]
            ref_diff = "\n".join(ref_body) + ("\n" if ref_body else "")
            equal = 1 if ref_diff == diff and reference_lines[label_index] == f"{label}={quiet}" else 0
            lines.append(f"{name.upper()}_SNAPSHOT_EQUAL={equal}")
            if equal != 1:
                exit_code = 1
    lines.append(f"EXIT={exit_code}")
    elapsed = int(time.time()) - start_epoch
    lines.append(f"ELAPSED_S={elapsed}")
    text = "\n".join(lines) + "\n"
    log_rel = Path("measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs") / f"{args.gate}.log"
    (ROLE_ROOT / log_rel).write_text(text, encoding="utf-8")
    print(text, end="")
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
