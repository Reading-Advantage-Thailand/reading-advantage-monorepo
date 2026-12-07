#!/usr/bin/env python3
"""Add the P6.7 entries and the cumulative patch to evidence/phase6 from observed logs and git output only."""
import json
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND6 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6")
TRACK = "measure/tracks/typescript7_native_migration_20260710"
E = ROLE / TRACK / "evidence/phase6"
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"


def git(directory, *args):
    return subprocess.run(["git", "-C", str(directory), *args], capture_output=True, text=True, check=True).stdout


def label(text, name):
    for line in text.splitlines():
        if line.startswith(name + "="):
            return line[len(name) + 1:].strip()
    raise SystemExit(f"label {name} missing")


def rel(name):
    return f"{TRACK}/evidence/phase6/raw-logs/{name}.log"


def gate_entry(gate_id):
    text = (E / "raw-logs" / f"{gate_id}.log").read_text()
    tree = label(text, "TREE_DIR")
    return {
        "id": gate_id,
        "command": f'{HR} "bash {E}/scripts/gate.sh {gate_id} {E}/raw-logs/{gate_id}.log {tree} \'{label(text, "CMD")}\'"',
        "exit": int(label(text, "EXIT")),
        "log": rel(gate_id),
        "start_epoch": int(label(text, "START_EPOCH")),
        "elapsed_s": int(label(text, "ELAPSED_S")),
        "tree_dir": tree,
    }


record = json.loads((E / "package-record.json").read_text())
base = record["candidate"]["base_commit"]
commits = git(CAND6, "rev-list", "--reverse", f"{base}..HEAD").split()
record["candidate"]["task_commits"] = commits
fix = commits[7]
(E / "patches" / "P6-7-watch-fold.patch").write_text(git(CAND6, "format-patch", "-1", fix, "--stdout"))
(E / "patches" / "P6-all.patch").write_text(git(CAND6, "diff", base, fix))

probe = (E / "raw-logs/P6.7-probe.log").read_text()
folded = label(probe, "WATCH_FOLD_OK") == "1"
status = "folded" if folded else "deferred"
record["owner_items"] = {"watch_dts": [
    {"package": f"packages/{pkg}", "status": status, "closed_by": "P6.7", "task": "P6.7",
     "dev_script": json.loads((CAND6 / "packages" / pkg / "package.json").read_text())["scripts"]["dev"],
     "dev_dts_removed": "dev:dts" not in json.loads((CAND6 / "packages" / pkg / "package.json").read_text())["scripts"],
     "probe_log": rel("P6.7-probe"), "build_log": rel("P6.7-build"),
     "declaration_after_change": int(label(probe, f"WATCH_DECL_{pkg}"))}
    for pkg in ("utils", "ui")
]}
gate_ids = ["P6.7-install", "P6.7-build", "P6.7-probe"]
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P6.7-")] + [gate_entry(g) for g in gate_ids]
packages = [p for p in record.get("packages", []) if p.get("task") != "P6.7"]
packages.append({"name": "utils-ui", "task": "P6.7", "declared": {}, "note": "scripts only; no dependency, no lock change (R10)."})
record["packages"] = packages
(E / "package-record.json").write_text(json.dumps(record, indent=2) + "\n")
