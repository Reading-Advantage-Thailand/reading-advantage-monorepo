#!/usr/bin/env python3
"""Assemble evidence/phase3/trial/beta-extra.json from TR6 gate sidecars."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

TRACK_DIR = Path(__file__).resolve().parents[3]
RAW = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
REL = "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/"
DRIVER = "evidence/phase3/trial/gate-tr6.py"
HEAVY_RUN = "/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh"
WT = "/home/daniebo/Desktop/rama-worktrees/ts7-trial"
BETA = "7.1.0-beta"
STABLE = "7.0.2"
WORKSPACES = (
    ("packages/types", "packages-types"),
    ("packages/domain", "packages-domain"),
    ("apps/primary-advantage", "apps-primary-advantage"),
)


def meta(gate_id: str) -> dict[str, Any]:
    """Read one gate timing sidecar."""
    return json.loads((RAW / f"TR6-{gate_id}.meta.json").read_text(encoding="utf-8"))


def label(log_name: str, key: str) -> str:
    """Read one labeled value from a gate log."""
    for line in (RAW / log_name).read_text(encoding="utf-8").splitlines():
        if line.startswith(key):
            return line[len(key):].strip()
    raise ValueError(f"{log_name} misses {key}")


def gate_entry(gate_id: str, log_name: str, heavy: bool, command: str) -> dict[str, Any]:
    """Build one record gate entry from its sidecar."""
    m = meta(gate_id.removeprefix("TR6-"))
    entry: dict[str, Any] = {
        "id": gate_id,
        "heavy": heavy,
        "heavy_command": command,
        "log": REL + log_name,
        "start_epoch": m["start_epoch"],
        "exit": m["exit"],
        "elapsed_s": m["elapsed_s"],
        "wall_total_s": m["wall_total_s"],
        "retries": m["retries"],
    }
    if heavy:
        entry["driver"] = DRIVER
    return entry


def build() -> dict[str, Any]:
    """Build the complete beta extra-data-point record."""
    reg = meta("registry")
    rows = []
    for workspace, slug in WORKSPACES:
        log_name = f"TR6-pair-{slug}.log"
        m = meta(f"pair-{slug}")
        rows.append({
            "workspace": workspace,
            "label": "extra data point",
            "gate_use": False,
            "compiler": BETA,
            "script": "tsc --noEmit",
            "beta_log": REL + log_name,
            "beta_exit": m["exit_b"],
            "beta_diagnostics": m["diag_b"],
            "stable": {
                "compiler": STABLE,
                "log": REL + log_name,
                "exit": m["exit_a"],
                "diagnostics": m["diag_a"],
            },
        })
    gates = [
        gate_entry("TR6-registry", "TR6-registry.log", False, "npm view typescript dist-tags --json"),
        gate_entry(
            "TR6-install-beta", "TR6-install-beta.log", True,
            f'HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash {HEAVY_RUN} -c '
            f'"PUPPETEER_SKIP_DOWNLOAD=1 timeout 900 npm install --prefix {WT}/.ts71-beta '
            f'--no-package-lock --ignore-scripts typescript@{BETA}"',
        ),
    ]
    for workspace, slug in WORKSPACES:
        gates.append(gate_entry(
            f"TR6-pair-{slug}", f"TR6-pair-{slug}.log", True,
            f'HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash {HEAVY_RUN} -c '
            f'"python3 {TRACK_DIR}/evidence/phase3/trial/gate-tr6.py pair {workspace} {slug}"',
        ))
    gates.append(gate_entry(
        "TR6-restore", "TR6-restore.log", False,
        f"python3 {TRACK_DIR}/evidence/phase3/trial/gate-tr6.py restore --stable {STABLE}",
    ))
    restore = meta("restore")
    return {
        "registry": {
            "dist_tag": "beta",
            "beta_tag": reg["beta_tag"],
            "dist_tags_log": REL + "TR6-registry.log",
            "source": "npm view typescript dist-tags --json",
        },
        "worktree": {
            "path": WT,
            "branch": "ts7/trial-p3",
            "trial_head": label("TR6-registry.log", "TRIAL_HEAD="),
        },
        "rows": rows,
        "gates": gates,
        "summary": {
            "label": "extra data point",
            "verdict_stable": "regressions-found",
            "beta_decides_gate": False,
            "beta_workspaces": len(rows),
            "note": "The 7.1 beta is one extra data point. No gate decision uses it.",
        },
        "state_restored": {
            "tsc_version": restore["tsc_version"],
            "ts_single": restore["ts_single"],
            "log": REL + "TR6-restore.log",
        },
    }


def main() -> None:
    """Write the assembled record to disk."""
    out = TRACK_DIR / "evidence" / "phase3" / "trial" / "beta-extra.json"
    out.write_text(json.dumps(build(), indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(f"wrote {out}")


if __name__ == "__main__":
    main()
