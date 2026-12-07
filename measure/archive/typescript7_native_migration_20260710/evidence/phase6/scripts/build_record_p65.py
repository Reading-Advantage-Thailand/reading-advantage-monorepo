#!/usr/bin/env python3
"""Add the P6.5 entries to evidence/phase6/package-record.json from observed logs, reports, and git output only."""
import json
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND6 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6")
PROBE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json6")
TRACK = "measure/tracks/typescript7_native_migration_20260710"
E = ROLE / TRACK / "evidence/phase6"
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"
PATCH_NAME = "P6-5-tutorial-oxc-parser.patch"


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
    text = (E / "raw-logs" / f"{prefix}-{tag}.log").read_text()
    return {"exit": int(label(text, "EXIT")), "failing": failing, "titles": titles, "skipped": skipped, "log": rel(f"{prefix}-{tag}")}


def types_side(tag):
    text = (E / "raw-logs" / f"P6.5-types-{tag}.log").read_text()
    return {"exit": int(label(text, "TYPES_EXIT")), "diagnostics": int(label(text, "DIAGNOSTICS")), "failing": [], "log": rel(f"P6.5-types-{tag}")}


def consumers():
    found = []
    for manifest_path in sorted(ROLE.glob("packages/*/package.json")) + sorted(ROLE.glob("apps/*/package.json")):
        data = json.loads(manifest_path.read_text())
        deps = {}
        for section in ("dependencies", "devDependencies"):
            deps.update(data.get(section) or {})
        if "@reading-advantage/domain" in deps or "@reading-advantage/activity-tutorial" in deps:
            found.append(str(manifest_path.relative_to(ROLE)))
    return found


record = json.loads((E / "package-record.json").read_text())
base = record["candidate"]["base_commit"]
record["candidate"]["task_commits"] = git(CAND6, "rev-list", "--reverse", f"{base}..HEAD").split()
fix_commit = record["candidate"]["task_commits"][5]
(E / "patches" / PATCH_NAME).write_text(subprocess.run(
    ["git", "-C", str(CAND6), "format-patch", "-1", fix_commit, "--stdout"], capture_output=True, text=True, check=True).stdout)

gate_ids = ["P6.5-install"]
for kind in ("prebuild", "types", "dist-probe", "tests", "parity", "exports", "domain-int", "lint"):
    gate_ids += [f"P6.5-{kind}-control", f"P6.5-{kind}-candidate"]
gate_ids += ["P6.5-res"]
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P6.5-")] + [gate_entry(g) for g in gate_ids]

ctrl, cand = report_side("P6.5-tests", "control", ROLE), report_side("P6.5-tests", "candidate", CAND6)
int_ctrl, int_cand = report_side("P6.5-domain-int", "control", ROLE), report_side("P6.5-domain-int", "candidate", CAND6)
parity_text = (E / "raw-logs/P6.5-parity-candidate.log").read_text()
tests_row = {
    "id": "activity-tutorial-tests",
    "package": "activity-tutorial",
    "kind": "tests",
    "status": "fixed",
    "control": ctrl,
    "candidate": {**cand, "diagnostics": None},
    "fix_class": "manifest",
    "task": "P6.5",
    "parity": {
        "script": f"{TRACK}/evidence/phase6/scripts/parity-activity-tutorial.js",
        "control_log": rel("P6.5-parity-control"),
        "candidate_log": rel("P6.5-parity-candidate"),
        "cases": int(label(parity_text, "PARITY_CASES")),
        "agree": int(label(parity_text, "PARITY_AGREE")),
    },
    "exports": {"control_log": rel("P6.5-exports-control"), "candidate_log": rel("P6.5-exports-candidate")},
    "lint": {"control_log": rel("P6.5-lint-control.eslint", "json"), "candidate_log": rel("P6.5-lint-candidate.eslint", "json")},
    "consumers": consumers(),
    "domain_integration": {"control": int_ctrl, "candidate": int_cand},
    "typescript_removal": {"proof_log": rel("P6.5-typescript-removal"), "removed": "typescript"},
    "notes": [
        "The checker parity runs the built dist/checker.js of each tree through runTutorialStep, so it compares the real code: the old compiler API on the control, oxc-parser on the candidate.",
        "The manifest drops the runtime typescript dependency: no source or dist file imports it (proof log). The lock loses that importer entry and gains oxc-parser.",
        "Each consumer in the list is an input of Phase 7: its next build must load oxc-parser through activity-tutorial or domain.",
        "The domain activity-drizzle-integration test passes on both trees after the tutorial prebuild, so no P6.3 row is held.",
    ],
}
types_row = {
    "id": "activity-tutorial-types",
    "package": "activity-tutorial",
    "kind": "types",
    "status": "fixed",
    "control": types_side("control"),
    "candidate": types_side("candidate"),
    "fix_class": "manifest",
    "task": "P6.5",
    "notes": ["check-types runs tsc --noEmit -p tsconfig.test.json; the Phase 5 oxc-parser checker leaves no diagnostic."],
}
record["rows"] = [r for r in record.get("rows", []) if r.get("id") not in ("activity-tutorial-tests", "activity-tutorial-types")] + [tests_row, types_row]
packages = [p for p in record.get("packages", []) if p.get("name") != "activity-tutorial"]
packages.append({"name": "activity-tutorial", "check_types": "present", "task": "P6.5",
                 "declared": {"oxc-parser": "0.148.0", "kind": "dependencies"}, "removed": ["typescript"]})
record["packages"] = packages
(E / "package-record.json").write_text(json.dumps(record, indent=2) + "\n")
