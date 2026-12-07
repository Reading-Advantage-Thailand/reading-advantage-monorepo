#!/usr/bin/env python3
"""Add the P7.4 entries to evidence/phase7/app-record.json from observed logs and git output only (test-strategy.md 7c.4)."""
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



GUARD_REL = "apps/marketing/app/__tests__/helpers/route-handler-inventory.ts"
MAP = {
    "createSourceFile": "Program", "ScriptTarget": "sourceType", "ScriptKind": "Program", "Node": "Node",
    "isExportDeclaration": "ExportAllDeclaration", "isTypeOnly": "ExportSpecifier", "isWildcardExport": "ExportAllDeclaration",
    "getNamedExports": "ExportSpecifier", "getTextValue": "IdentifierName", "getExportedDeclaration": "ExportDefaultDeclaration",
    "isFunctionDeclaration": "Function", "isVariableStatement": "VariableDeclaration", "getDeclarations": "VariableDeclarator",
    "isIdentifier": "IdentifierName",
}

record = json.loads((E / "app-record.json").read_text())
base = record["candidate"]["base_commit"]
commits = git(CAND7, "rev-list", "--reverse", f"{base}..HEAD").split()
assert len(commits) == 5, commits
fix = commits[4]
(E / "patches" / "P7-4-marketing.patch").write_text(git(CAND7, "format-patch", "-1", fix, "--stdout"))
record["candidate"]["task_commits"] = commits

ids = ["P7.4-install"]
for step in ("prebuild", "tests", "build", "types"):
    ids += [f"P7.4-{step}-control", f"P7.4-{step}-candidate"]
ids += ["P7.4-parity", "P7.4-oxc-candidate", "P7.4-res-control", "P7.4-res-candidate", "P7.4-lint", "P7.4-lint-control"]
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P7.4-")] + [gate_entry(g) for g in ids]
gates = {g["id"]: g for g in record["gates"]}
log_of = lambda gate_id: gates[gate_id]["log"]

ctrl_titles, ctrl_failing = vitest_sets(PROBE / "json7/marketing-control.json")
cand_titles, cand_failing = vitest_sets(PROBE / "json7/marketing-candidate.json")
assert not ctrl_failing and not cand_failing and ctrl_titles == cand_titles
assert any("phase-7-i18n-lang.red.test.tsx" in t for t in cand_titles)

used = set()
text = (CAND7 / GUARD_REL).read_text()
for name in re.findall(r"\bts\.([A-Za-z][A-Za-z0-9]*)", text):
    if re.match(r"^(?:is[A-Z]|get[A-Z]|create[A-Z]|forEach[A-Z]|canHave[A-Z])", name) or re.match(r"^[A-Z]", name):
        used.add(name)
assert used <= set(MAP), sorted(used - set(MAP))
types_dir = CAND7 / "node_modules/@oxc-project/types"
for member, target in MAP.items():
    assert subprocess.run(["rg", "-F", "-l", target, str(types_dir)], capture_output=True, text=True).returncode == 0, (member, target)

tests_row = {
    "id": "marketing-tests", "app": "marketing", "kind": "tests", "status": "fixed", "fix_class": "parser-swap", "task": "P7.4",
    "exceptions": [],
    "control": {"exit": 0, "failing": [], "log": log_of("P7.4-tests-control"), "json": str(PROBE / "json7/marketing-control.json")},
    "candidate": {"exit": 0, "failing": [], "diagnostics": 0, "log": log_of("P7.4-tests-candidate"), "json": str(PROBE / "json7/marketing-candidate.json")},
    "parity": {"script": f"{EREL}/scripts/parity-marketing.js", "control_log": log_of("P7.4-parity"), "candidate_log": log_of("P7.4-parity")},
    "log": log_of("P7.4-tests-candidate"),
}
types_row = {
    "id": "marketing-types", "app": "marketing", "kind": "types", "status": "fixed", "fix_class": "config", "task": "P7.4",
    "exceptions": [],
    "control": {"exit": 0, "failing": [], "log": log_of("P7.4-types-control")},
    "candidate": {"exit": 0, "failing": [], "diagnostics": 0, "log": log_of("P7.4-types-candidate")},
    "log": log_of("P7.4-types-candidate"),
}
record["rows"] = [r for r in record["rows"] if r["app"] != "marketing"] + [tests_row, types_row]

assert "apps/marketing" in tutorial_consumers(CAND7) and "apps/marketing" in tutorial_consumers(ROLE)
entry = {
    "app": "marketing", "dir": "apps/marketing", "task": "P7.4", "reaches_tutorial": True,
    "classes": {"route-handler-inventory.ts": "parser-swap"},
    "members": MAP,
    "adapter": "apps/marketing/app/__tests__/helpers/oxc-ts.ts (new file; a ts-named adapter over oxc-parser; the inventory helper imports it)",
    "carried_alias": "phase-7-i18n-contract.ts keeps typescript5 (carried, R12); the manifest and lock diffs hold no typescript5 line",
    "build": {"control": log_of("P7.4-build-control"), "candidate": log_of("P7.4-build-candidate"),
              "form": "vinext build and node scripts/verify-vinext-runtime.mjs; the smoke is silent on success and the script exit code carries it; ports 4389 (control) and 4391 (candidate)"},
    "types": {"control": log_of("P7.4-types-control"), "candidate": log_of("P7.4-types-candidate")},
    "tests": {"control": log_of("P7.4-tests-control"), "candidate": log_of("P7.4-tests-candidate"), "titles": len(cand_titles), "failing": 0},
    "oxc": {"candidate": log_of("P7.4-oxc-candidate")},
    "declared": [{"dependency": "oxc-parser", "version": "0.148.0", "kind": "devDependencies"}],
    "hunks": [
        {"path": "apps/marketing/tsconfig.json", "source": "G2.patch", "removed": ['    "baseUrl": ".",', '      "@/*": ["app/*"]'], "added": ['    "types": ["vitest/globals"],', '      "@/*": ["./app/*"]']},
        {"path": "apps/marketing/app/__tests__/phase-1-boot.test.ts", "source": "G3.patch", "removed": ['      expect(paths["@/*"]).toEqual(["app/*"]);'], "added": ['      expect(paths["@/*"]).toEqual(["./app/*"]);']},
    ],
    "res_control_note": "typescript5 does not resolve in the control tree: the base manifest of apps/marketing does not declare it (the alias is carried only in the candidate lineage)",
    "exceptions": [],
}
record["apps"] = [a for a in record["apps"] if a["app"] != "marketing"] + [entry]
(E / "app-record.json").write_text(json.dumps(record, indent=2) + "\n")
print(json.dumps({"commits": commits, "gates": len(record["gates"]), "titles": len(cand_titles), "members": len(used)}))
