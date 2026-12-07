#!/usr/bin/env python3
"""Run Phase 8 gate jobs, one heavy-run.sh invocation for each.

Usage: python3 run_gates.py <jobs.json>

The job list is a JSON array of objects with `gate`, `tree` (`ctl` or `cand`),
and `cmd`. Every job runs through heavy-run.sh in the foreground with the p2
settings of test-strategy.md 8c.7, and writes evidence/phase8/raw-logs/<gate>.log
through gate.sh. The jobs run in list order and never overlap.
"""

from __future__ import annotations

import json
import os
import shlex
import subprocess
import sys
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
EVID = ROLE / "measure/tracks/typescript7_native_migration_20260710/evidence/phase8"
SCRIPTS = EVID / "scripts"
RAW = EVID / "raw-logs"
TREES = {
    "ctl": Path("/home/daniebo/Desktop/rama-worktrees/ts7-control-p8"),
    "cand": Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p8"),
}
HEAVY = "/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh"


def label(text: str, name: str) -> str | None:
    """Return the first labeled value of a log."""
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith(name):
            return stripped[len(name):].strip()
    return None


def run(job: dict) -> tuple[bool, str]:
    """Run one gate job and return its success and summary."""
    gate = job["gate"]
    tree = job["tree"]
    workdir = TREES[tree]
    log = RAW / f"{gate}.log"
    inner = " ".join([
        "bash", shlex.quote(str(SCRIPTS / "gate.sh")), shlex.quote(gate),
        shlex.quote(str(log)), shlex.quote(str(workdir)), shlex.quote(job["cmd"]),
    ])
    env = dict(os.environ)
    env["HEAVY_MIN_AVAIL_MB"] = "1500"
    env["HEAVY_PRIORITY"] = "p2"
    proc = subprocess.run(["bash", HEAVY, "-c", inner], env=env,
                          capture_output=True, text=True)
    if proc.returncode != 0:
        return False, f"{gate} heavy-run exit {proc.returncode}: {proc.stderr.strip()[-300:]}"
    text = log.read_text(encoding="utf-8") if log.exists() else ""
    code = label(text, "EXIT=")
    elapsed = label(text, "ELAPSED_S=")
    return code is not None, f"{gate} EXIT={code} ELAPSED_S={elapsed}"


def main() -> int:
    """Run the job list and print one line for each gate."""
    jobs = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    failures = 0
    for job in jobs:
        ok, summary = run(job)
        print(summary, flush=True)
        if not ok:
            failures += 1
    print(f"JOBS={len(jobs)} FAILURES={failures}")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
