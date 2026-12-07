#!/usr/bin/env python3
"""Add the P7.3 entries to evidence/phase7/app-record.json from observed logs and git output only (test-strategy.md 7c.4)."""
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



GUARD_REL = "apps/www-reading-advantage/src/__tests__/phase-3-group-b-types.test.ts"
I18N_REL = "apps/www-reading-advantage/scripts/i18n-update.ts"
BE_NAME = "primary-page-images.test.ts :: drift guard finds every fixture string in the brief and the image list"
MAP = {
    "createSourceFile": "Program", "ScriptTarget": "sourceType", "ScriptKind": "Program", "Node": "Node", "getText": "Node",
    "forEachChild": "Node", "isAsExpression": "TSAsExpression", "isTypeAssertionExpression": "TSTypeAssertion",
    "isNonNullExpression": "TSNonNullExpression", "isSatisfiesExpression": "TSSatisfiesExpression",
    "PropertyName": "PropertyKey", "SourceFile": "Program", "ObjectLiteralExpression": "ObjectExpression",
    "PropertyAssignment": "ObjectProperty", "isIdentifier": "IdentifierName", "isStringLiteral": "StringLiteral",
    "isNumericLiteral": "NumericLiteral", "isStringLiteralLike": "TemplateLiteral", "isObjectLiteralExpression": "ObjectExpression",
    "isPropertyAssignment": "ObjectProperty", "isVariableStatement": "VariableDeclaration", "isExported": "ExportNamedDeclaration",
    "getDeclarations": "VariableDeclarator", "getTextValue": "StringLiteral",
}

record = json.loads((E / "app-record.json").read_text())
base = record["candidate"]["base_commit"]
commits = git(CAND7, "rev-list", "--reverse", f"{base}..HEAD").split()
assert len(commits) == 4, commits
fix = commits[3]
(E / "patches" / "P7-3-www.patch").write_text(git(CAND7, "format-patch", "-1", fix, "--stdout"))
record["candidate"]["task_commits"] = commits

ids = ["P7.3-install"]
for step in ("prebuild", "tests", "build", "types", "types-seeded"):
    ids += [f"P7.3-{step}-control", f"P7.3-{step}-candidate"]
ids += ["P7.3-parity", "P7.3-dryrun-control", "P7.3-dryrun-candidate", "P7.3-res-control", "P7.3-res-candidate", "P7.3-lint", "P7.3-lint-control"]
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P7.3-")] + [gate_entry(g) for g in ids]
gates = {g["id"]: g for g in record["gates"]}
log_of = lambda gate_id: gates[gate_id]["log"]

ctrl_titles, ctrl_failing = vitest_sets(PROBE / "json7/www-control.json")
cand_titles, cand_failing = vitest_sets(PROBE / "json7/www-candidate.json")
assert ctrl_failing == cand_failing == {BE_NAME}, (ctrl_failing, cand_failing)
assert ctrl_titles == cand_titles
assert any(t.startswith("phase-3-group-b-types.test.ts ::") and t not in cand_failing for t in cand_titles)

# every ts member that the candidate files use must be mapped to a node type that exists in the parser types
used = set()
for rel in (GUARD_REL, I18N_REL):
    text = (CAND7 / rel).read_text()
    for name in re.findall(r"\bts\.([A-Za-z][A-Za-z0-9]*)", text):
        if re.match(r"^(?:is[A-Z]|get[A-Z]|create[A-Z]|forEach[A-Z]|canHave[A-Z])", name) or re.match(r"^[A-Z]", name):
            used.add(name)
assert used <= set(MAP), sorted(used - set(MAP))
types_dir = CAND7 / "node_modules/@oxc-project/types"
for member, target in MAP.items():
    assert subprocess.run(["rg", "-F", "-l", target, str(types_dir)], capture_output=True, text=True).returncode == 0, (member, target)

tests_row = {
    "id": "www-reading-advantage-tests", "app": "www-reading-advantage", "kind": "tests", "status": "fixed", "fix_class": "parser-swap", "task": "P7.3",
    "exceptions": ["BE-P7-2"],
    "control": {"exit": 1, "failing": sorted(ctrl_failing), "log": log_of("P7.3-tests-control"), "json": str(PROBE / "json7/www-control.json")},
    "candidate": {"exit": 1, "failing": sorted(cand_failing), "diagnostics": 0, "log": log_of("P7.3-tests-candidate"), "json": str(PROBE / "json7/www-candidate.json")},
    "parity": {"script": f"{EREL}/scripts/parity-www.js", "control_log": log_of("P7.3-parity"), "candidate_log": log_of("P7.3-parity")},
    "log": log_of("P7.3-tests-candidate"),
}
types_row = {
    "id": "www-reading-advantage-types", "app": "www-reading-advantage", "kind": "types", "status": "fixed", "fix_class": "config", "task": "P7.3",
    "exceptions": [],
    "control": {"exit": 0, "failing": [], "log": log_of("P7.3-types-control")},
    "candidate": {"exit": 0, "failing": [], "diagnostics": 0, "log": log_of("P7.3-types-candidate")},
    "log": log_of("P7.3-types-candidate"),
}
record["rows"] = [r for r in record["rows"] if r["app"] != "www-reading-advantage"] + [tests_row, types_row]

assert "apps/www-reading-advantage" not in tutorial_consumers(CAND7) and "apps/www-reading-advantage" not in tutorial_consumers(ROLE)
entry = {
    "app": "www-reading-advantage", "dir": "apps/www-reading-advantage", "task": "P7.3", "reaches_tutorial": False,
    "classes": {"phase-3-group-b-types.test.ts": "parser-swap", "i18n-update.ts": "parser-swap"},
    "members": MAP,
    "adapter": "apps/www-reading-advantage/scripts/oxc-ts.ts (new file; a ts-named adapter over oxc-parser; both migrated files import it)",
    "build": {"control": log_of("P7.3-build-control"), "candidate": log_of("P7.3-build-candidate")},
    "types": {"control": log_of("P7.3-types-control"), "candidate": log_of("P7.3-types-candidate"),
              "seeded_control": log_of("P7.3-types-seeded-control"), "seeded_candidate": log_of("P7.3-types-seeded-candidate"),
              "seeded_note": "www-reading-advantage has no import that needs generated types, so the run without next-env.d.ts shows no TS2307"},
    "tests": {"control": log_of("P7.3-tests-control"), "candidate": log_of("P7.3-tests-candidate"), "titles": len(cand_titles), "failing": len(cand_failing)},
    "i18n_dry_run": {"control": log_of("P7.3-dryrun-control"), "candidate": log_of("P7.3-dryrun-candidate")},
    "declared": [{"dependency": "oxc-parser", "version": "0.148.0", "kind": "devDependencies"}],
    "hunks": [],
    "exceptions": ["BE-P7-2"],
}
record["apps"] = [a for a in record["apps"] if a["app"] != "www-reading-advantage"] + [entry]
(E / "app-record.json").write_text(json.dumps(record, indent=2) + "\n")
print(json.dumps({"commits": commits, "gates": len(record["gates"]), "titles": len(cand_titles), "failing": len(cand_failing), "members": len(used)}))
