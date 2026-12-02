#!/usr/bin/env python3
"""Run TR4 test controls under 5.9.3 and paired 7.0.2 reruns.

The caller runs this script in the role worktree, outside the heavy lock.
For each workspace that fails under 7.0.2 in tests-ts7.json, the script
runs one control gate with the TypeScript 5.9.3 side install active, then
one rerun gate with the frozen 7.0.2 install restored. Each gate is one
heavy-run.sh call at p2. A gate whose result and log already exist is
skipped, so an interrupted run resumes without duplicate jobs.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import time
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
TRACK_DIR = SCRIPT_DIR.parents[2]
ROLE_ROOT = TRACK_DIR.parents[2]
TRIAL_ROOT = Path("/home/daniebo/Desktop/rama-worktrees/ts7-trial")
RAW_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
TESTS_RECORD = TRACK_DIR / "evidence" / "phase3" / "trial" / "tests-ts7.json"
HEAVY = "/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh"
CAPTURE = (
    "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/capture-test-runs.py"
)
CONTROL_TSC = "5.9.3"
TRIAL_TSC = "7.0.2"


def slug(value: str) -> str:
    """Make a stable file-name slug from a workspace path.

    Args:
        value: Workspace path.

    Returns:
        Lower-case file-name slug.
    """
    return re.sub(r"[^A-Za-z0-9]+", "-", value).strip("-")


def resolved_version() -> str:
    """Read the TypeScript version resolved at the trial root.

    Returns:
        The bare version string.
    """
    return subprocess.check_output(
        ["node", "-p", "require('typescript/package.json').version"],
        cwd=TRIAL_ROOT,
        text=True,
    ).strip()


def activate_control() -> None:
    """Point root TypeScript resolution at the 5.9.3 side install.

    Raises:
        ValueError: When the swap cannot be made.
    """
    import importlib.util

    spec = importlib.util.spec_from_file_location("capture_typechecks", SCRIPT_DIR / "capture-typechecks.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.activate_control_package()
    if resolved_version() != CONTROL_TSC:
        raise ValueError("control swap did not resolve 5.9.3")


def restore_trial() -> None:
    """Restore the frozen 7.0.2 TypeScript package at the trial root.

    Raises:
        ValueError: When the restore does not resolve 7.0.2.
    """
    import importlib.util

    spec = importlib.util.spec_from_file_location("capture_typechecks", SCRIPT_DIR / "capture-typechecks.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.restore_trial_package()
    if resolved_version() != TRIAL_TSC:
        raise ValueError("trial restore did not resolve 7.0.2")


def run_heavy(gate: str, workspace: str, expect: str) -> dict[str, Any]:
    """Run one capture gate through heavy-run.sh at p2.

    Args:
        gate: Heavy gate id and log stem.
        workspace: Workspace path under trial.
        expect: Expected bare TypeScript version.

    Returns:
        Gate metadata with epoch, exit code, and elapsed seconds.

    Raises:
        ValueError: When the gate log misses a labeled field.
    """
    log_rel = Path("measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs") / f"{gate}.log"
    result_path = RAW_DIR / f"{gate}.json"
    log_path = ROLE_ROOT / log_rel
    command = (
        f"cd {ROLE_ROOT} && python3 {CAPTURE} --workspace {workspace} "
        f"--gate {gate} --expect-tsc {expect}"
    )
    heavy_command = (
        f"HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 HEAVY_MAX_LOAD=6 "
        f"bash {HEAVY} -c \"{command}\""
    )
    labels: dict[str, str] = {}
    proc: subprocess.CompletedProcess[str] | None = None
    for attempt in range(1, 7):
        if attempt > 1:
            for path in (log_path, result_path):
                if path.exists():
                    path.unlink()
            time.sleep(30)
        start_epoch = int(time.time())
        with log_path.open("wb") as handle:
            proc = subprocess.run(
                ["bash", "-c", heavy_command],
                stdout=handle,
                stderr=subprocess.STDOUT,
                cwd=ROLE_ROOT,
                check=False,
            )
        text = log_path.read_text(encoding="utf-8", errors="replace")
        labels = {}
        for line in text.splitlines():
            if line.startswith(("START_EPOCH=", "TSC_VERSION=", "ELAPSED_S=", "EXIT=")):
                key, _, value = line.partition("=")
                labels[key] = value.strip()
        if labels.get("TSC_VERSION") == f"Version {expect}" and "ELAPSED_S" in labels:
            break
        print(f"GATE_RETRY={gate} attempt={attempt} reason=load-or-lock", flush=True)
    assert proc is not None
    if labels.get("TSC_VERSION") != f"Version {expect}" or "ELAPSED_S" not in labels:
        raise ValueError(f"gate {gate} log misses TSC_VERSION=Version {expect}")
    if not result_path.exists():
        raise ValueError(f"gate {gate} produced no result file")
    gate_row = {
        "id": gate,
        "heavy": True,
        "heavy_command": heavy_command,
        "log": str(log_rel),
        "start_epoch": int(labels.get("START_EPOCH", start_epoch)),
        "exit": proc.returncode,
        "elapsed_s": int(labels["ELAPSED_S"]),
    }
    result_path.parent.mkdir(parents=True, exist_ok=True)
    (RAW_DIR / f"{gate}-meta.json").write_text(
        json.dumps(gate_row, indent=2) + "\n", encoding="utf-8"
    )
    return gate_row


def gate_done(gate: str) -> bool:
    """Report whether a gate already has its result and metadata.

    Args:
        gate: Heavy gate id.

    Returns:
        True when the gate can be skipped.
    """
    return (RAW_DIR / f"{gate}.json").exists() and (RAW_DIR / f"{gate}-meta.json").exists()


def main() -> int:
    """Run all paired control and rerun gates, then write the gate list.

    Returns:
        Zero when every gate completes.
    """
    record = json.loads(TESTS_RECORD.read_text(encoding="utf-8"))
    workspaces = sorted(
        r["workspace"]
        for r in record["rows"]
        if r.get("exit_status") != 0 or (r.get("tests_failed") or 0) > 0
    )
    print(f"WORKSPACES={len(workspaces)}", flush=True)
    gates: list[dict[str, Any]] = []
    for workspace in workspaces:
        stem = slug(workspace)
        control_gate = f"TR4-A-tests-{stem}"
        rerun_gate = f"TR4-flake-B-{stem}-1"
        if not gate_done(control_gate):
            activate_control()
            try:
                gates.append(run_heavy(control_gate, workspace, CONTROL_TSC))
            finally:
                restore_trial()
        else:
            gates.append(json.loads((RAW_DIR / f"{control_gate}-meta.json").read_text()))
        print(f"CONTROL_DONE={control_gate}", flush=True)
        if not gate_done(rerun_gate):
            if resolved_version() != TRIAL_TSC:
                restore_trial()
            gates.append(run_heavy(rerun_gate, workspace, TRIAL_TSC))
        else:
            gates.append(json.loads((RAW_DIR / f"{rerun_gate}-meta.json").read_text()))
        print(f"RERUN_DONE={rerun_gate}", flush=True)
    if resolved_version() != TRIAL_TSC:
        raise ValueError("trial root is not on 7.0.2 after the control stage")
    manifest = RAW_DIR / "tr4-control-gates.json"
    manifest.write_text(json.dumps({"gates": gates}, indent=2) + "\n", encoding="utf-8")
    print(f"GATES={len(gates)}", flush=True)
    print(f"TRIAL_TSC_VERSION={resolved_version()}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
