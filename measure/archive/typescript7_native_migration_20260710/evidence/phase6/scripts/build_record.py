#!/usr/bin/env python3
"""Build evidence/phase6/package-record.json for P6.0 from observed logs and git output only."""
import json
import re
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND6 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6")
TRACK = "measure/tracks/typescript7_native_migration_20260710"
E = ROLE / TRACK / "evidence/phase6"
PHASE_BASE = "39af6fb5df2c5c3393b1c115202b894905aca449"
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"


def git(directory, *args):
    return subprocess.run(["git", "-C", str(directory), *args], capture_output=True, text=True, check=True).stdout.strip()


def label(text, name):
    for line in text.splitlines():
        if line.startswith(name + "="):
            return line[len(name) + 1:].strip()
    raise SystemExit(f"label {name} missing")


p5 = json.loads((ROLE / TRACK / "evidence/phase5/candidate-record.json").read_text())
gates = []
for gate_id, job in (("P6.0-install", "p60-install.sh"), ("P6.0-ctl", "p60-ctl.sh")):
    log = E / "raw-logs" / f"{gate_id}.log"
    text = log.read_text()
    tree = label(text, "TREE_DIR")
    gates.append({
        "id": gate_id,
        "command": f'{HR} "bash {E}/scripts/gate.sh {gate_id} {log} {tree} \'bash {E}/scripts/{job} {tree}\'"',
        "exit": int(label(text, "EXIT")),
        "log": f"{TRACK}/evidence/phase6/raw-logs/{gate_id}.log",
        "start_epoch": int(label(text, "START_EPOCH")),
        "elapsed_s": int(label(text, "ELAPSED_S")),
        "tree_dir": tree,
        "tsc_version": label(text, "TSC_VERSION"),
    })
base = p5["candidate"]["commit"]
commits = git(CAND6, "rev-list", "--reverse", f"{base}..HEAD").split()
record = {
    "schema_version": "p6-package-record-1",
    "phase_base_sha": PHASE_BASE,
    "candidate": {
        "dir": str(CAND6),
        "branch": git(CAND6, "rev-parse", "--abbrev-ref", "HEAD"),
        "base_commit": base,
        "task_commits": commits,
    },
    "gates": gates,
}
(E / "package-record.json").write_text(json.dumps(record, indent=2) + "\n")
