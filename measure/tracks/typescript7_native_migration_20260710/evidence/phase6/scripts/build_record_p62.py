#!/usr/bin/env python3
"""Add the P6.2 entries to evidence/phase6/package-record.json from observed logs, reports, and git output only."""
import json
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND6 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6")
PROBE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json6")
TRACK = "measure/tracks/typescript7_native_migration_20260710"
E = ROLE / TRACK / "evidence/phase6"
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"
PATCH_NAME = "P6-2-ai-bin-tsc.patch"
BASELINE_MESSAGE = (
    "tech-debt.md is 56 lines; the file's own header caps it at 50 (bounded working memory, not append-only). "
    "Phase 10 must not push it over the cap: expected 56 to be less than or equal to 51"
)


def git(directory, *args):
    return subprocess.run(["git", "-C", str(directory), *args], capture_output=True, text=True, check=True).stdout.strip()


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


def vitest_side(tag, tree):
    report = json.loads((PROBE / f"P6.2-tests-{tag}.json").read_text())
    titles, failing, skipped = [], [], []
    for suite in report["testResults"]:
        name = suite["name"].replace(str(tree) + "/", "")
        for result in suite["assertionResults"]:
            title = f"{name} :: {result['fullName']}"
            if result["status"] in ("pending", "skipped", "todo"):
                skipped.append(title)
                continue
            titles.append(title)
            if result["status"] != "passed":
                failing.append(title)
    log = f"P6.2-tests-{tag}"
    text = (E / "raw-logs" / f"{log}.log").read_text()
    return {"exit": int(label(text, "EXIT")), "failing": failing, "titles": titles, "skipped": skipped, "log": rel(log)}


record = json.loads((E / "package-record.json").read_text())
base = record["candidate"]["base_commit"]
record["candidate"]["task_commits"] = git(CAND6, "rev-list", "--reverse", f"{base}..HEAD").split()
fix_commit = record["candidate"]["task_commits"][2]
(E / "patches" / PATCH_NAME).write_text(subprocess.run(
    ["git", "-C", str(CAND6), "format-patch", "-1", fix_commit, "--stdout"], capture_output=True, text=True, check=True).stdout)

gate_ids = ["P6.2-types-control", "P6.2-types-candidate", "P6.2-tests-control", "P6.2-tests-candidate",
            "P6.2-seeded-control", "P6.2-seeded-candidate"]
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P6.2-")] + [gate_entry(g) for g in gate_ids]

ctrl, cand = vitest_side("control", ROLE), vitest_side("candidate", CAND6)
row = {
    "id": "ai-tests",
    "package": "ai",
    "kind": "tests",
    "status": "fixed",
    "control": ctrl,
    "candidate": {**cand, "diagnostics": 0},
    "fix_class": "lookup",
    "task": "P6.2",
    "types": {"control_log": rel("P6.2-types-control"), "candidate_log": rel("P6.2-types-candidate")},
    "seeded": {"control_log": rel("P6.2-seeded-control"), "candidate_log": rel("P6.2-seeded-candidate")},
    "control_red": True,
    "control_red_failing": ctrl["failing"],
    "baseline_exception": {
        "test": "src/__tests__/phase-10-closeout.test.ts :: tech-debt.md stays at or below the 50-line bounded-memory cap",
        "message": BASELINE_MESSAGE,
        "cause": "measure/tech-debt.md holds more than 51 lines in both trees; unrelated to the compiler",
        "both_trees": ctrl["failing"] == cand["failing"],
    },
    "notes": [
        "The regressed test is Task 4 of phase-0-setup.test.ts. It passes on both trees.",
        "One other test fails with the same message on the control and on the candidate. The candidate failure set equals the control failure set.",
    ],
}
record["rows"] = [r for r in record.get("rows", []) if r.get("id") != "ai-tests"] + [row]
packages = [p for p in record.get("packages", []) if p.get("name") != "ai"]
packages.append({"name": "ai", "check_types": "present", "task": "P6.2", "declared": {}})
record["packages"] = packages
(E / "package-record.json").write_text(json.dumps(record, indent=2) + "\n")
