#!/usr/bin/env python3
"""Add the P7.2 entries to evidence/phase7/app-record.json from observed logs and git output only (test-strategy.md 7c.4)."""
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
GUARDS = ["look-frame.test.tsx", "look-2d-sound.test.ts", "look-reduced-motion.test.ts", "look-brand-chrome.test.ts",
          "phase2-shared-package.test.ts", "phase2-program.test.ts", "phase1-boundary.test.ts"]
MAP = {
    "createSourceFile": "Program", "ScriptKind": "Program", "ScriptTarget": "sourceType", "forEachChild": "Node", "Node": "Node",
    "isStringLiteralLike": "Literal", "isStringLiteral": "StringLiteral", "isIdentifier": "IdentifierName",
    "isImportDeclaration": "ImportDeclaration", "isExportDeclaration": "ExportAllDeclaration",
    "isImportEqualsDeclaration": "TSImportEqualsDeclaration", "isExternalModuleReference": "TSExternalModuleReference",
    "isCallExpression": "CallExpression", "SyntaxKind": "ImportExpression", "StringLiteralLike": "Literal",
    "isPropertyAccessExpression": "MemberExpression", "isJsxOpeningElement": "JSXOpeningElement",
    "isJsxSelfClosingElement": "JSXOpeningElement", "isJsxAttribute": "JSXAttribute", "isJsxExpression": "JSXExpressionContainer",
    "isJsxText": "JSXText", "isTemplateHead": "TemplateElement", "isTemplateMiddle": "TemplateElement",
    "isVariableDeclaration": "VariableDeclarator", "isArrayLiteralExpression": "ArrayExpression",
}
RESOLVER_PROVIDERS = {
    "resolveModuleName": "unrs-resolver ResolverFactory.sync (devDependencies, version 1.12.2); probe log evidence/phase7/raw-logs/P7.2-resolve-candidate.log",
    "readConfigFile": "node:fs readFileSync with JSON.parse (a plain JSON tsconfig); probe log evidence/phase7/raw-logs/P7.2-resolve-candidate.log",
    "parseJsonConfigFileContent": "the tsconfig path handed to unrs-resolver, which follows extends and paths; probe log evidence/phase7/raw-logs/P7.2-resolve-candidate.log",
    "sys": "node:fs readFileSync and existsSync; probe log evidence/phase7/raw-logs/P7.2-resolve-candidate.log",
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


def vitest_sets(path):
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
                titles.add(key)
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
assert len(commits) == 3, commits
fix = commits[2]
(E / "patches" / "P7-2-storytime.patch").write_text(git(CAND7, "format-patch", "-1", fix, "--stdout"))
record["candidate"]["task_commits"] = commits

ids = ["P7.2-install"]
for step in ("prebuild", "tests", "build"):
    ids += [f"P7.2-{step}-control", f"P7.2-{step}-candidate"]
ids += ["P7.2-ctl-types", "P7.2-types-candidate", "P7.2-types-seeded-candidate", "P7.2-parity", "P7.2-resolve-control",
        "P7.2-resolve-candidate", "P7.2-res-control", "P7.2-res-candidate", "P7.2-lint"]
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P7.2-")] + [gate_entry(g) for g in ids]
gates = {g["id"]: g for g in record["gates"]}
log_of = lambda gate_id: gates[gate_id]["log"]

ctrl_titles, ctrl_failing = vitest_sets(PROBE / "json7/storytime-control.json")
cand_titles, cand_failing = vitest_sets(PROBE / "json7/storytime-candidate.json")
assert ctrl_failing == cand_failing and len(ctrl_failing) == 10, (len(ctrl_failing), len(cand_failing))
assert ctrl_titles == cand_titles
for stem in GUARDS:
    assert any(t.startswith(stem + " ::") and t not in cand_failing for t in cand_titles), stem

tests_row = {
    "id": "storytime-tests", "app": "storytime", "kind": "tests", "status": "fixed", "fix_class": "parser-swap", "task": "P7.2",
    "exceptions": ["BE-P7-1"],
    "control": {"exit": 1, "failing": sorted(ctrl_failing), "log": log_of("P7.2-tests-control"), "json": str(PROBE / "json7/storytime-control.json")},
    "candidate": {"exit": 1, "failing": sorted(cand_failing), "diagnostics": 0, "log": log_of("P7.2-tests-candidate"), "json": str(PROBE / "json7/storytime-candidate.json")},
    "parity": {"script": f"{EREL}/scripts/parity-storytime.js", "control_log": log_of("P7.2-parity"), "candidate_log": log_of("P7.2-parity")},
    "log": log_of("P7.2-tests-candidate"),
}
types_row = {
    "id": "storytime-types", "app": "storytime", "kind": "types", "status": "fixed", "fix_class": "config", "task": "P7.2",
    "exceptions": [],
    "control": {"exit": 0, "failing": [], "log": log_of("P7.2-ctl-types")},
    "candidate": {"exit": 0, "failing": [], "diagnostics": 0, "log": log_of("P7.2-types-candidate")},
    "log": log_of("P7.2-types-candidate"),
}
record["rows"] = [r for r in record["rows"] if r["app"] != "storytime"] + [tests_row, types_row]

assert "apps/storytime" not in tutorial_consumers(CAND7) and "apps/storytime" not in tutorial_consumers(ROLE)
types_dir = CAND7 / "node_modules/@oxc-project/types"
for member, target in MAP.items():
    found = subprocess.run(["rg", "-F", "-l", target, str(types_dir)], capture_output=True, text=True).returncode == 0
    assert found, (member, target)
entry = {
    "app": "storytime", "dir": "apps/storytime", "task": "P7.2", "reaches_tutorial": False,
    "classes": {stem: ("resolver-swap" if stem == "phase1-boundary.test.ts" else "parser-swap") for stem in GUARDS},
    "members": MAP,
    "resolver": {"package": "unrs-resolver", "version": "1.12.2", "decision": "G7.1 default: a resolver that the lock already holds"},
    "resolver_members": RESOLVER_PROVIDERS,
    "build": {"control": log_of("P7.2-build-control"), "candidate": log_of("P7.2-build-candidate")},
    "types": {"control": log_of("P7.2-ctl-types"), "candidate": log_of("P7.2-types-candidate"), "seeded": log_of("P7.2-types-seeded-candidate")},
    "tests": {"control": log_of("P7.2-tests-control"), "candidate": log_of("P7.2-tests-candidate"), "titles": len(cand_titles), "failing": len(cand_failing)},
    "declared": [
        {"dependency": "oxc-parser", "version": "0.148.0", "kind": "devDependencies"},
        {"dependency": "unrs-resolver", "version": "1.12.2", "kind": "devDependencies"},
    ],
    "hunks": [],
    "next_env_d_ts": "generated_untracked",
    "helper": "apps/storytime/__tests__/helpers/oxc-ast.ts (new file; the six parser guards import it)",
    "exceptions": ["BE-P7-1"],
}
record["apps"] = [a for a in record["apps"] if a["app"] != "storytime"] + [entry]
(E / "app-record.json").write_text(json.dumps(record, indent=2) + "\n")
print(json.dumps({"commits": commits, "gates": len(record["gates"]), "titles": len(cand_titles), "failing": len(cand_failing)}))
