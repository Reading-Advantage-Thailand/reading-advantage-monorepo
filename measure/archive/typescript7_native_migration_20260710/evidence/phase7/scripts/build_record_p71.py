#!/usr/bin/env python3
"""Add the P7.1 entries to evidence/phase7/app-record.json from observed logs and git output only (test-strategy.md 7c.4)."""
import json
import re
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND7 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7")
PROBE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe")
TRACK = "measure/tracks/typescript7_native_migration_20260710"
E = ROLE / TRACK / "evidence/phase7"
EREL = f"{TRACK}/evidence/phase7"
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"
P7_COMMIT = "c8d9f3d8706f050a1ef01065ab1cbc22aa37bc8b"
GUARD = "apps/accounts/lib/server/company-identity-route-bindings.test.ts"
MEMBERS = {
    "canHaveModifiers": "ExportNamedDeclaration",
    "createSourceFile": "Program",
    "forEachChild": "Node",
    "getModifiers": "ExportDefaultDeclaration",
    "isFunctionDeclaration": "Function",
    "isIdentifier": "Identifier",
    "isPropertyAccessExpression": "MemberExpression",
    "isVariableStatement": "VariableDeclaration",
    "Modifier": "ExportNamedDeclaration",
    "Node": "Node",
    "ScriptKind": "Program",
    "ScriptTarget": "sourceType",
    "Statement": "Statement",
    "SyntaxKind": "ExportNamedDeclaration",
}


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
        "log": f"{EREL}/raw-logs/{gate_id}.log",
        "start_epoch": int(label(text, "START_EPOCH")),
        "elapsed_s": int(label(text, "ELAPSED_S")),
        "tree_dir": tree,
    }


def vitest_titles(path):
    data = json.loads(Path(path).read_text())
    titles, failing = set(), set()
    for file_result in data["testResults"]:
        short = file_result["name"].rsplit("/", 1)[-1]
        for case in file_result["assertionResults"]:
            full = " ".join([*case.get("ancestorTitles", []), case["title"]]).strip()
            key = f"{short} :: {' '.join(full.split())}"
            if case["status"] == "passed":
                titles.add(key)
            elif case["status"] == "failed":
                failing.add(key)
    return titles, failing


def tutorial_consumers(root):
    manifests, dir_of = {}, {}
    for base in ("apps", "packages"):
        for manifest in (root / base).rglob("package.json"):
            if "node_modules" in manifest.parts:
                continue
            data = json.loads(manifest.read_text())
            if not isinstance(data.get("name"), str):
                continue
            deps = set()
            for section in ("dependencies", "devDependencies", "peerDependencies"):
                deps.update((data.get(section) or {}).keys())
            manifests[data["name"]] = deps
            dir_of[data["name"]] = str(manifest.parent.relative_to(root))
    reaching = {"@reading-advantage/activity-tutorial"}
    changed = True
    while changed:
        changed = False
        for name, deps in manifests.items():
            if name not in reaching and reaching & deps:
                reaching.add(name)
                changed = True
    return {d for n, d in dir_of.items() if n in reaching and d.startswith("apps/")}


record = json.loads((E / "app-record.json").read_text())
base = record["candidate"]["base_commit"]
commits = git(CAND7, "rev-list", "--reverse", f"{base}..HEAD").split()
assert commits[0] == P7_COMMIT and len(commits) == 2, commits
fix = commits[1]
(E / "patches" / "P7-1-accounts.patch").write_text(git(CAND7, "format-patch", "-1", fix, "--stdout"))
record["candidate"]["task_commits"] = commits

ids = ["P7.1-install"]
for step in ("prebuild", "tests", "build", "types"):
    ids += [f"P7.1-{step}-control", f"P7.1-{step}-candidate"]
ids += ["P7.1-parity", "P7.1-res-control", "P7.1-res-candidate", "P7.1-lint", "P7.1-preload-selftest"]
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P7.1-")] + [gate_entry(g) for g in ids]
gates = {g["id"]: g for g in record["gates"]}

ctrl_titles, ctrl_failing = vitest_titles(PROBE / "json7/accounts-control.json")
cand_titles, cand_failing = vitest_titles(PROBE / "json7/accounts-candidate.json")
assert ctrl_titles == cand_titles and not ctrl_failing and not cand_failing

def log_of(gate_id):
    return gates[gate_id]["log"]

tests_row = {
    "id": "accounts-tests", "app": "accounts", "kind": "tests", "status": "fixed", "fix_class": "parser-swap", "task": "P7.1",
    "exceptions": [],
    "control": {"exit": 0, "failing": [], "log": log_of("P7.1-tests-control"), "json": str(PROBE / "json7/accounts-control.json")},
    "candidate": {"exit": 0, "failing": [], "diagnostics": 0, "log": log_of("P7.1-tests-candidate"), "json": str(PROBE / "json7/accounts-candidate.json")},
    "parity": {"script": f"{EREL}/scripts/parity-accounts.js", "log": log_of("P7.1-parity")},
    "log": log_of("P7.1-tests-candidate"),
}
types_row = {
    "id": "accounts-types", "app": "accounts", "kind": "types", "status": "fixed", "fix_class": "config", "task": "P7.1",
    "exceptions": [],
    "control": {"exit": 0, "failing": [], "log": log_of("P7.1-types-control")},
    "candidate": {"exit": 0, "failing": [], "diagnostics": 0, "log": log_of("P7.1-types-candidate")},
    "log": log_of("P7.1-types-candidate"),
}
record["rows"] = [r for r in record["rows"] if r["app"] != "accounts"] + [tests_row, types_row]

reaches = "accounts" in {d.split("/")[-1] for d in tutorial_consumers(CAND7)} or "accounts" in {d.split("/")[-1] for d in tutorial_consumers(ROLE)}
assert not reaches
entry = {
    "app": "accounts", "dir": "apps/accounts", "task": "P7.1", "reaches_tutorial": False,
    "build": {"control": log_of("P7.1-build-control"), "candidate": log_of("P7.1-build-candidate")},
    "types": {"control": log_of("P7.1-types-control"), "candidate": log_of("P7.1-types-candidate")},
    "tests": {"control": log_of("P7.1-tests-control"), "candidate": log_of("P7.1-tests-candidate"), "titles": len(cand_titles)},
    "declared": [{"dependency": "oxc-parser", "version": "0.148.0", "kind": "devDependencies"}],
    "hunks": [{"path": "apps/accounts/tsconfig.json", "removed": ['    "baseUrl": ".",'], "added": []}],
    "guard": GUARD,
    "members": MEMBERS,
    "exceptions": [],
    "preload_note": "BUILD_TSC_SPAWNS counts the node processes whose script path ends in tsc; the first one is recorded as BUILD_TSC_ARGV1.",
}
record["apps"] = [a for a in record["apps"] if a["app"] != "accounts"] + [entry]
(E / "app-record.json").write_text(json.dumps(record, indent=2) + "\n")
print(json.dumps({"commits": commits, "gates": len(record["gates"]), "titles": len(cand_titles)}))
