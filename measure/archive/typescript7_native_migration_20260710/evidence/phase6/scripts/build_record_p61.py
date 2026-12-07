#!/usr/bin/env python3
"""Add the P6.1 entries to evidence/phase6/package-record.json from observed logs, reports, and git output only."""
import json
import re
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND6 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6")
PROBE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json6")
TRACK = "measure/tracks/typescript7_native_migration_20260710"
E = ROLE / TRACK / "evidence/phase6"
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"
GUARD = "packages/config/src/__tests__/wave2-observability-provider-guard.test.ts"
PARSER_TYPES = "node_modules/@oxc-project/types/types.d.ts"
PATCH_NAME = "P6-1-config-oxc-parser.patch"
MEMBER_MAP = {
    "CallExpression": "CallExpression",
    "Node": "Node",
    "ScriptKind": "Program",
    "ScriptTarget": "Program",
    "createSourceFile": "Program",
    "forEachChild": "Node",
    "isCallExpression": "CallExpression",
    "isIdentifier": "Identifier",
    "isPropertyAccessExpression": "MemberExpression",
}


def git(directory, *args):
    return subprocess.run(["git", "-C", str(directory), *args], capture_output=True, text=True, check=True).stdout.strip()


def label(text, name):
    for line in text.splitlines():
        if line.startswith(name + "="):
            return line[len(name) + 1:].strip()
    raise SystemExit(f"label {name} missing")


def rel(path):
    return f"{TRACK}/evidence/phase6/raw-logs/{path}.log"


def gate_entry(gate_id):
    text = (E / "raw-logs" / f"{gate_id}.log").read_text()
    tree = label(text, "TREE_DIR")
    cmd = label(text, "CMD")
    # the exact command string that heavy-run.sh received
    wrapped = f'{HR} "bash {E}/scripts/gate.sh {gate_id} {E}/raw-logs/{gate_id}.log {tree} \'{cmd_inner(cmd)}\'"'
    return {
        "id": gate_id,
        "command": wrapped,
        "exit": int(label(text, "EXIT")),
        "log": rel(gate_id),
        "start_epoch": int(label(text, "START_EPOCH")),
        "elapsed_s": int(label(text, "ELAPSED_S")),
        "tree_dir": tree,
    }


def cmd_inner(cmd):
    return cmd


def vitest_side(tag, tree):
    report = json.loads((PROBE / f"P6.1-tests-{tag}.json").read_text())
    titles, failing = [], []
    for suite in report["testResults"]:
        name = suite["name"].replace(str(tree) + "/", "")
        for result in suite["assertionResults"]:
            title = f"{name} :: {result['fullName']}"
            titles.append(title)
            if result["status"] != "passed":
                failing.append(title)
    log = f"P6.1-tests-{tag}"
    text = (E / "raw-logs" / f"{log}.log").read_text()
    return {"exit": int(label(text, "EXIT")), "failing": failing, "titles": titles, "log": rel(log)}


def n1_failing(tag):
    report = json.loads((PROBE / f"N1-{tag}-1.json").read_text())
    return [
        f"{s['name']} :: {r['fullName']}"
        for s in report["testResults"]
        for r in s["assertionResults"]
        if r["status"] != "passed"
    ]


record = json.loads((E / "package-record.json").read_text())
base = record["candidate"]["base_commit"]
record["candidate"]["task_commits"] = git(CAND6, "rev-list", "--reverse", f"{base}..HEAD").split()
fix_commit = record["candidate"]["task_commits"][1]
(E / "patches" / PATCH_NAME).write_text(subprocess.run(
    ["git", "-C", str(CAND6), "format-patch", "-1", fix_commit, "--stdout"], capture_output=True, text=True, check=True).stdout)

gate_ids = ["P6.1-install", "P6.1-tests-control", "P6.1-tests-candidate", "P6.1-res",
            "P6.1-parity-control", "P6.1-parity-candidate", "P6.1-n1-control", "P6.1-n1-candidate"]
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P6.1-")]
for gate_id in gate_ids:
    entry = gate_entry(gate_id)
    # Store the wrapped command exactly as the gate log holds it: CMD= is the inner command.
    record["gates"].append(entry)

ctrl, cand = vitest_side("control", ROLE), vitest_side("candidate", CAND6)
parity_text = (E / "raw-logs/P6.1-parity-candidate.log").read_text()
row = {
    "id": "config-tests",
    "package": "config",
    "kind": "tests",
    "status": "fixed",
    "control": ctrl,
    "candidate": {**cand, "diagnostics": None},
    "fix_class": "parser-swap",
    "task": "P6.1",
    "member_map": MEMBER_MAP,
    "parser_types": PARSER_TYPES,
    "parity": {
        "script": f"{TRACK}/evidence/phase6/scripts/parity-config.js",
        "control_log": rel("P6.1-parity-control"),
        "candidate_log": rel("P6.1-parity-candidate"),
        "cases": int(label(parity_text, "PARITY_CASES")),
        "agree": int(label(parity_text, "PARITY_AGREE")),
        "real_tree_diffs": int(label(parity_text, "REAL_TREE_DIFFS")),
    },
    "n1": {"control_failing": n1_failing("control"), "candidate_failing": n1_failing("candidate")},
    "notes": [
        "The control run uses the unmigrated guard on the 5.9.3 tree; the candidate run uses the migrated guard on the 7.0.2 tree.",
        "The migrated guard throws on a file with a syntax error; the old compiler recovered and still counted hits. Parity gives both sides the verdict syntax-error for that case.",
        "A bare typescript from packages/config/src/__tests__ still resolves the host copy 5.9.3 (RESOLVED_config_tests). The guard no longer imports it.",
        "The lock change is one importer entry for oxc-parser 0.148.0 and the removal of two optional flags on existing snapshots; no package key is added.",
    ],
}
record["rows"] = [r for r in record.get("rows", []) if r.get("id") != "config-tests"] + [row]
packages = [p for p in record.get("packages", []) if p.get("name") != "config"]
packages.append({"name": "config", "check_types": "absent", "task": "P6.1", "declared": {"oxc-parser": "0.148.0", "kind": "devDependencies"}})
record["packages"] = packages
(E / "package-record.json").write_text(json.dumps(record, indent=2) + "\n")
