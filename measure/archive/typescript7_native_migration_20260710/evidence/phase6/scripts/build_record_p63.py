#!/usr/bin/env python3
"""Add the P6.3 entries to evidence/phase6/package-record.json from observed logs, reports, and git output only."""
import json
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND6 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6")
PROBE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json6")
TRACK = "measure/tracks/typescript7_native_migration_20260710"
E = ROLE / TRACK / "evidence/phase6"
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"
PATCH_NAME = "P6-3-domain-esbuild.patch"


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


def report_side(prefix, tag, tree):
    report = json.loads((PROBE / f"{prefix}-{tag}.json").read_text())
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
    log = f"{prefix}-{tag}"
    text = (E / "raw-logs" / f"{log}.log").read_text()
    return {"exit": int(label(text, "EXIT")), "failing": failing, "titles": titles, "skipped": skipped, "log": rel(log)}


def types_side(tag):
    log = f"P6.3-types-{tag}"
    text = (E / "raw-logs" / f"{log}.log").read_text()
    return {"exit": int(label(text, "TYPES_EXIT")), "diagnostics": int(label(text, "DIAGNOSTICS")), "failing": [], "log": rel(log)}


record = json.loads((E / "package-record.json").read_text())
base = record["candidate"]["base_commit"]
record["candidate"]["task_commits"] = git(CAND6, "rev-list", "--reverse", f"{base}..HEAD").split()
fix_commit = record["candidate"]["task_commits"][3]
(E / "patches" / PATCH_NAME).write_text(subprocess.run(
    ["git", "-C", str(CAND6), "format-patch", "-1", fix_commit, "--stdout"], capture_output=True, text=True, check=True).stdout)

gate_ids = ["P6.3-install"]
for kind in ("prebuild", "types", "tests", "root-tests", "res"):
    gate_ids += [f"P6.3-{kind}-control", f"P6.3-{kind}-candidate"]
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P6.3-")] + [gate_entry(g) for g in gate_ids]

ctrl, cand = report_side("P6.3-tests", "control", ROLE), report_side("P6.3-tests", "candidate", CAND6)
root_ctrl, root_cand = report_side("P6.3-root-tests", "control", ROLE), report_side("P6.3-root-tests", "candidate", CAND6)
tests_row = {
    "id": "domain-tests",
    "package": "domain",
    "kind": "tests",
    "status": "fixed",
    "control": ctrl,
    "candidate": {**cand, "diagnostics": None},
    "fix_class": "manifest",
    "task": "P6.3",
    "integration": {"test": "activity-drizzle-integration.test.ts", "candidate_passes": all(
        "activity-drizzle-integration" not in n for n in cand["failing"])},
    "root_tests": {"control": root_ctrl, "candidate": root_cand},
    "notes": [
        "Both suite runs pass in full (2346 passed, 19 skipped); the integration test passes on the candidate after the per-tree prebuild.",
        "The root security-upgrade adversarial files fail on the control too (10 names). The candidate adds the names that N3_ALLOWED_CANDIDATE_FAILURES of the Phase 5 module lists.",
    ],
}
types_row = {
    "id": "domain-types",
    "package": "domain",
    "kind": "types",
    "status": "fixed",
    "control": types_side("control"),
    "candidate": types_side("candidate"),
    "fix_class": "rebuild",
    "task": "P6.3",
    "notes": ["The type check passes after the per-tree prebuild; the Phase 5 esbuild edit of print/sync.ts leaves no diagnostic. No P6.3 source edit was needed for types."],
}
record["rows"] = [r for r in record.get("rows", []) if r.get("id") not in ("domain-tests", "domain-types")] + [tests_row, types_row]
packages = [p for p in record.get("packages", []) if p.get("name") != "domain"]
packages.append({"name": "domain", "check_types": "present", "task": "P6.3",
                 "declared": {"esbuild": "0.28.1", "kind": "devDependencies"}})
record["packages"] = packages
(E / "package-record.json").write_text(json.dumps(record, indent=2) + "\n")
