#!/usr/bin/env python3
"""Add the P6.4 entries to evidence/phase6/package-record.json from observed logs, reports, and git output only."""
import json
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND6 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6")
PROBE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json6")
TRACK = "measure/tracks/typescript7_native_migration_20260710"
E = ROLE / TRACK / "evidence/phase6"
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"
PATCH_NAME = "P6-4-react-oxc-parser.patch"
GUARD = "packages/activity-react/src/__tests__/package-boundaries.test.ts"
PARSER_TYPES = "node_modules/@oxc-project/types/types.d.ts"
MEMBER_MAP = {
    "ScriptTarget": "Program",
    "SyntaxKind": "Node",
    "canHaveModifiers": "ExportNamedDeclaration",
    "createSourceFile": "Program",
    "getJSDocCommentsAndTags": "Program",
    "getModifiers": "ExportDefaultDeclaration",
    "isClassDeclaration": "ClassDeclaration",
    "isFunctionDeclaration": "FunctionDeclaration",
    "isImportDeclaration": "ImportDeclaration",
    "isInterfaceDeclaration": "TSInterfaceDeclaration",
    "isStringLiteral": "StringLiteral",
    "isTypeAliasDeclaration": "TSTypeAliasDeclaration",
}


def git(directory, *args):
    return subprocess.run(["git", "-C", str(directory), *args], capture_output=True, text=True, check=True).stdout.strip()


def label(text, name):
    for line in text.splitlines():
        if line.startswith(name + "="):
            return line[len(name) + 1:].strip()
    raise SystemExit(f"label {name} missing")


def rel(name, ext="log"):
    return f"{TRACK}/evidence/phase6/raw-logs/{name}.{ext}"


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


def report_side(tag, tree):
    report = json.loads((PROBE / f"P6.4-tests-{tag}.json").read_text())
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
    text = (E / "raw-logs" / f"P6.4-tests-{tag}.log").read_text()
    return {"exit": int(label(text, "EXIT")), "failing": failing, "titles": titles, "skipped": skipped, "log": rel(f"P6.4-tests-{tag}")}


def types_side(tag):
    text = (E / "raw-logs" / f"P6.4-types-{tag}.log").read_text()
    return {"exit": int(label(text, "TYPES_EXIT")), "diagnostics": int(label(text, "DIAGNOSTICS")), "failing": [], "log": rel(f"P6.4-types-{tag}")}


record = json.loads((E / "package-record.json").read_text())
base = record["candidate"]["base_commit"]
record["candidate"]["task_commits"] = git(CAND6, "rev-list", "--reverse", f"{base}..HEAD").split()
fix_commit = record["candidate"]["task_commits"][4]
(E / "patches" / PATCH_NAME).write_text(subprocess.run(
    ["git", "-C", str(CAND6), "format-patch", "-1", fix_commit, "--stdout"], capture_output=True, text=True, check=True).stdout)

gate_ids = ["P6.4-install"]
for kind in ("prebuild", "types", "tests", "parity", "lint"):
    gate_ids += [f"P6.4-{kind}-control", f"P6.4-{kind}-candidate"]
gate_ids += ["P6.4-res"]
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P6.4-")] + [gate_entry(g) for g in gate_ids]

ctrl, cand = report_side("control", ROLE), report_side("candidate", CAND6)
parity_text = (E / "raw-logs/P6.4-parity-candidate.log").read_text()
tests_row = {
    "id": "activity-react-tests",
    "package": "activity-react",
    "kind": "tests",
    "status": "fixed",
    "control": ctrl,
    "candidate": {**cand, "diagnostics": None},
    "fix_class": "parser-swap",
    "task": "P6.4",
    "member_map": MEMBER_MAP,
    "parser_types": PARSER_TYPES,
    "parity": {
        "script": f"{TRACK}/evidence/phase6/scripts/parity-activity-react.js",
        "control_log": rel("P6.4-parity-control"),
        "candidate_log": rel("P6.4-parity-candidate"),
        "cases": int(label(parity_text, "PARITY_CASES")),
        "agree": int(label(parity_text, "PARITY_AGREE")),
        "real_tree_diffs": int(label(parity_text, "REAL_TREE_DIFFS")),
    },
    "lint": {
        "control_log": rel("P6.4-lint-control.eslint", "json"),
        "candidate_log": rel("P6.4-lint-candidate.eslint", "json"),
    },
    "notes": [
        "The JSDoc list has no node type in the oxc type file: it comes from ParseResult.comments (interface Comment in oxc-parser index.d.ts). The detector maps getJSDocCommentsAndTags to Program plus that comment list.",
        "The first test run (raw-logs/P6.4-attempt1-tests-*.log) failed on both trees: the cold-import test needs the dist of activity-react itself, which a prebuild filter with ^... does not build. The prebuild filter is @reading-advantage/activity-react... (the package plus its dependencies), so both trees pass.",
        "The candidate guard throws on a file with a syntax error; the old compiler recovered. Parity gives both sides the verdict syntax-error for that case.",
        "The lint report holds no finding on either tree.",
    ],
}
types_row = {
    "id": "activity-react-types",
    "package": "activity-react",
    "kind": "types",
    "status": "fixed",
    "control": types_side("control"),
    "candidate": types_side("candidate"),
    "fix_class": "parser-swap",
    "task": "P6.4",
    "notes": ["check-types runs tsc --noEmit -p tsconfig.test.json; the guard no longer calls the compiler API, so no diagnostic remains."],
}
record["rows"] = [r for r in record.get("rows", []) if r.get("id") not in ("activity-react-tests", "activity-react-types")] + [tests_row, types_row]
packages = [p for p in record.get("packages", []) if p.get("name") != "activity-react"]
packages.append({"name": "activity-react", "check_types": "present", "task": "P6.4",
                 "declared": {"oxc-parser": "0.148.0", "kind": "devDependencies"}})
record["packages"] = packages
(E / "package-record.json").write_text(json.dumps(record, indent=2) + "\n")
