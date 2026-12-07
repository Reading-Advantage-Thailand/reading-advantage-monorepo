#!/usr/bin/env python3
"""Write evidence/phase7/app-record.json for P7.0 from observed logs and git output only (test-strategy.md 7c.4)."""
import json
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND7 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7")
TRACK = "measure/tracks/typescript7_native_migration_20260710"
E = ROLE / TRACK / "evidence/phase7"
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"
PHASE_BASE = "6b1e1d158f5b9d328cef00b9ac2140f72bb70104"
STRATEGY = "99ee81a9b6ea11646e11243179c0ef648954f6ae"
RESIDUAL = ["apps/sales-advantage/tsconfig.json", "apps/science-advantage/tsconfig.json", "apps/workbooks/tsconfig.json",
            "apps/activity-vinext-fixture/tsconfig.json", "services/worker/tsconfig.json"]
JEST_APPS = ["apps/reading-advantage", "apps/advantage-games"]


def git(directory, *args):
    return subprocess.run(["git", "-C", str(directory), *args], capture_output=True, text=True, check=True).stdout


def label(text, name):
    for line in text.splitlines():
        if line.startswith(name + "="):
            return line[len(name) + 1:].strip()
    raise SystemExit(f"label {name} missing")


def gate_entry(gate_id):
    log = E / "raw-logs" / f"{gate_id}.log"
    text = log.read_text()
    tree = label(text, "TREE_DIR")
    return {
        "id": gate_id,
        "command": f'{HR} "bash {E}/scripts/gate.sh {gate_id} {log} {tree} \'{label(text, "CMD")}\'"',
        "exit": int(label(text, "EXIT")),
        "log": f"{TRACK}/evidence/phase7/raw-logs/{gate_id}.log",
        "start_epoch": int(label(text, "START_EPOCH")),
        "elapsed_s": int(label(text, "ELAPSED_S")),
        "tree_dir": tree,
    }


p6 = json.loads((ROLE / TRACK / "evidence/phase6/package-record.json").read_text())
base = p6["candidate"]["task_commits"][-1]
commits = git(CAND7, "rev-list", "--reverse", f"{base}..HEAD").split()
fix = commits[0]
(E / "patches" / "P7-0-residual.patch").write_text(git(CAND7, "format-patch", "-1", fix, "--stdout"))
gate_ids = ["P7.0-install", "P7.0-ctl", "P7.0-prebuild-control", "P7.0-prebuild-candidate"]
for short in ("sales-advantage", "science-advantage", "workbooks", "activity-vinext-fixture", "worker"):
    gate_ids += [f"P7.0-types-{short}-control", f"P7.0-types-{short}-candidate"]
gate_ids += ["P7.0-jest-reading-advantage", "P7.0-jest-advantage-games"]
record = {
    "schema_version": "p7-app-record-1",
    "phase_base_sha": PHASE_BASE,
    "strategy_commit": STRATEGY,
    "candidate": {"dir": str(CAND7), "branch": "ts7/candidate-p7", "base_commit": base, "task_commits": commits},
    "rows": [],
    "apps": [],
    "residual": {
        "hunks": RESIDUAL,
        "hunk_source": "evidence/phase3/trial/patches/G1.patch and G2.patch (the five workspaces without a named task)",
        "declarations": [{"app": app, "dependency": "typescript5", "version": "npm:typescript@5.9.3", "kind": "devDependencies"} for app in JEST_APPS],
        "lock": "two importer entries (typescript5) and no package key",
        "prebuild_note": "The type gates ran after P7.0-prebuild on each tree (the apps import workspace dist folders).",
        "negative_control": "With the former tsconfig of apps/workbooks and services/worker, the candidate check-types fails with TS5102 (baseUrl removed).",
    },
    "consumers": [],
    "exceptions": [],
    "owner_items": {},
    "gates": [gate_entry(g) for g in gate_ids],
}
(E / "app-record.json").write_text(json.dumps(record, indent=2) + "\n")
print(json.dumps({"commits": commits, "gates": len(record["gates"])}))
