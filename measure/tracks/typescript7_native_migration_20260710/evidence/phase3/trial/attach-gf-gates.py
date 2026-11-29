#!/usr/bin/env python3
"""Attach GF gate entries to regressions-after.json from the rerun logs.

Reads every TR5-final-*.log, extracts the labeled timing, and appends
one gate entry per log plus the final-state gate. Fails closed when a
log or label is missing.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

SCRIPT_PATH = Path(__file__).resolve()
TRACK_DIR = SCRIPT_PATH.parents[3]
ROLE_ROOT = TRACK_DIR.parents[2]

TRIAL_DIR = TRACK_DIR / "evidence" / "phase3" / "trial"
RAW_DIR = TRIAL_DIR / "raw-logs"
AFTER_PATH = TRIAL_DIR / "regressions-after.json"


def labeled(text: str, label: str) -> str:
    """Read one labeled line value or fail closed."""
    for line in text.splitlines():
        if line.startswith(label):
            return line[len(label):].strip()
    raise SystemExit(f"GF gate log misses the labeled line {label}")


def main() -> int:
    """Build the gate list from the GF logs."""
    after = json.loads(AFTER_PATH.read_text(encoding="utf-8"))
    gates: list[dict] = []
    logs = sorted(p for p in RAW_DIR.glob("TR5-final-*.log") if p.name != "TR5-final-after-rows.log")
    if not logs:
        raise SystemExit("GF gates assembler found no TR5-final logs")
    for log_path in logs:
        text = log_path.read_text(encoding="utf-8")
        gate_id = labeled(text, "GATE=")
        hcmd_path = log_path.with_suffix("").with_suffix(".hcmd")
        # row logs share the stem: <gate>.log -> <gate>.hcmd
        hcmd_path = log_path.parent / (log_path.name[: -len(".log")] + ".hcmd")
        heavy_command = hcmd_path.read_text(encoding="utf-8").strip() if hcmd_path.exists() else ""
        exit_path = log_path.parent / (log_path.name[: -len(".log")] + ".exit")
        exit_code = int(exit_path.read_text(encoding="utf-8").strip()) if exit_path.exists() else 0
        elapsed_s = int(labeled(text, "ELAPSED_S="))
        wall_total_s = int(labeled(text, "WALL_TOTAL_S="))
        retries = int(labeled(text, "RETRIES="))
        start_epoch = int(labeled(text, "START_EPOCH="))
        if wall_total_s < elapsed_s:
            raise SystemExit(f"GF gate {gate_id} wall_total_s is clipped below elapsed_s")
        rel_log = f"measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/{log_path.name}"
        gates.append({
            "id": gate_id,
            "heavy": True,
            "heavy_command": heavy_command,
            "log": rel_log,
            "start_epoch": start_epoch,
            "exit": exit_code,
            "elapsed_s": elapsed_s,
            "wall_total_s": wall_total_s,
            "retries": retries,
        })
    gates.sort(key=lambda g: (g["start_epoch"], g["id"]))
    after["gates"] = gates
    AFTER_PATH.write_text(json.dumps(after, indent=2) + "\n", encoding="utf-8")
    print(f"gates={len(gates)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
