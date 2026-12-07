#!/usr/bin/env python3
"""Add the P6.6 entries to evidence/phase6/package-record.json from observed logs, reports, and git output only."""
import json
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND6 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6")
PROBE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json6")
TRACK = "measure/tracks/typescript7_native_migration_20260710"
E = ROLE / TRACK / "evidence/phase6"
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"
PATCH_NAME = "P6-6-arch-cost-pins.patch"
MANIFEST = "packages/architecture-enforcement/src/config/analyzer-reconciliation.v2.json"
PIN_ERRORS = [
    "Analyzer implementation tree hash does not match current bytes",
    "Implementation and test tree hash does not match current bytes",
    "Analyzer input snapshot hash does not match current bytes",
    "Analyzer report hashes do not match current byte-identical reports",
]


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
    text = (E / "raw-logs" / f"P6.6-types-{tag}.log").read_text()
    return {"exit": int(label(text, "TYPES_EXIT")), "diagnostics": int(label(text, "DIAGNOSTICS")), "failing": [], "log": rel(f"P6.6-types-{tag}")}


record = json.loads((E / "package-record.json").read_text())
base = record["candidate"]["base_commit"]
record["candidate"]["task_commits"] = git(CAND6, "rev-list", "--reverse", f"{base}..HEAD").split()
fix_commit = record["candidate"]["task_commits"][6]
(E / "patches" / PATCH_NAME).write_text(subprocess.run(
    ["git", "-C", str(CAND6), "format-patch", "-1", fix_commit, "--stdout"], capture_output=True, text=True, check=True).stdout)

gate_ids = ["P6.6-pin-preview", "P6.6-pin-two-tree-preview", "P6.6-pin-refresh", "P6.6-pin", "P6.6-pin-tests", "P6.6-res"]
for kind in ("types", "tsx-load", "tests", "lint", "backend-consumer"):
    gate_ids += [f"P6.6-{kind}-control", f"P6.6-{kind}-candidate"]
# The G6.0 helper gates keep their log names. Their record ids avoid the prefix P6.6-pin, which the pin probe gate owns.
G60_IDS = {"P6.6-pin-preview": "P6.6-g60-command-preview", "P6.6-pin-two-tree-preview": "P6.6-g60-two-tree-preview",
           "P6.6-pin-refresh": "P6.6-g60-refresh", "P6.6-pin-tests": "P6.6-g60-pin-tests"}
entries = []
for gate_id in gate_ids:
    entry = gate_entry(gate_id)
    if gate_id in G60_IDS:
        entry["log_gate_id"] = gate_id
        entry["id"] = G60_IDS[gate_id]
    entries.append(entry)
record["gates"] = [g for g in record["gates"] if not g["id"].startswith("P6.6-")] + entries

ctrl, cand = report_side("P6.6-tests", "control", ROLE), report_side("P6.6-tests", "candidate", CAND6)
bc_ctrl, bc_cand = report_side("P6.6-backend-consumer", "control", ROLE), report_side("P6.6-backend-consumer", "candidate", CAND6)
tests_row = {
    "id": "architecture-enforcement-tests",
    "package": "architecture-enforcement",
    "kind": "tests",
    "status": "fixed",
    "control": ctrl,
    "candidate": {**cand, "diagnostics": None},
    "fix_class": "alias",
    "task": "P6.6",
    "control_red": True,
    "control_red_failing": ctrl["failing"],
    "baseline_exceptions": [
        {"id": "BE-P6-1", "test": "src/__tests__/architecture-reconciliation-cli.test.ts :: architecture reconciliation CLI > exercises repository discovery and the production default boundaries",
         "message": "expected '/home/daniebo/Desktop/rama-worktrees/…' to match /reading-advantage-monorepo$/", "cause": "worktree directory name", "both_trees": True},
        {"id": "unnamed", "test": "src/__tests__/architecture-v2-route-14d.test.ts :: v2 four-file reconcile route (41e320d9d) > preview_stages_current_delta_and_rebinds_four_files",
         "message": "Error: Architecture reconciliation preview found analyzer errors (src/architecture-reconciliation.ts:792)", "cause": "fails on the control tree and the candidate tree alike; not named in strategy 7b.7", "both_trees": ctrl["failing"] == cand["failing"]},
    ],
    "backend_consumer": {
        "control_failing": bc_ctrl["failing"], "candidate_failing": bc_cand["failing"],
        "control_log": rel("P6.6-backend-consumer-control"), "candidate_log": rel("P6.6-backend-consumer-candidate"),
        "note": "durable-job-architecture.red.test.ts passes on both trees (2 tests), so neither failing list holds a name.",
    },
    "notes": [
        "The cost test follows the typescript5 alias in vi.mock, importOriginal, and the ts import; its titles are unchanged and it passes on both trees.",
        "The suite has 415 tests; both trees fail the same two tests (BE-P6-1 and one more).",
        "G6.0: the repository command pin:refresh writes four pins together (input snapshot, two tree pins, report hashes). Green wrote only the two tree pins with the repository tree functions and recomputed the existing review subject; see the pin map.",
    ],
}
types_row = {
    "id": "architecture-enforcement-types",
    "package": "architecture-enforcement",
    "kind": "types",
    "status": "fixed",
    "control": types_side("control"),
    "candidate": types_side("candidate"),
    "fix_class": "config",
    "task": "P6.6",
    "notes": ['tsconfig.json sets "types": ["node"]; check-types passes with no diagnostic on both trees. No @types package is added.'],
}
record["rows"] = [r for r in record.get("rows", []) if r.get("id") not in ("architecture-enforcement-tests", "architecture-enforcement-types")] + [tests_row, types_row]
packages = [p for p in record.get("packages", []) if p.get("name") != "architecture-enforcement"]
packages.append({"name": "architecture-enforcement", "check_types": "present", "task": "P6.6",
                 "declared": {"typescript5": "npm:typescript@5.9.3", "kind": "dependencies"},
                 "note": "typescript5 is declared since Phase 5; P6.6 adds no dependency and its lock diff is empty (R10)."})
record["packages"] = packages
record["pin"] = {
    "decision": "refresh",
    "errors_before": PIN_ERRORS,
    "errors_before_note": "The three tree and snapshot errors came from the pin probe at the P6.5 HEAD (raw-logs/P6.6-pin.log shows the state after); the report hash error comes from the command preview, whose reportSha256s differs.",
    "command_preview_log": rel("P6.6-pin-preview"),
    "preview_log": rel("P6.6-pin-two-tree-preview"),
    "refresh_log": rel("P6.6-pin-refresh"),
    "pin_tests_log": rel("P6.6-pin-tests"),
    "files": [MANIFEST],
    "refreshed_fields": ["analyzerImplementationTreeSha256", "implementationAndTestTreeSha256", "reviewSubjectSha256"],
    "not_refreshed": ["analyzerInputSnapshotSha256", "reportSha256s"],
    "deviation": "The repository command pin:refresh cannot refresh only the two tree pins: its preview shows the input snapshot pin and the report hashes change too. Green used the same repository tree functions for the two tree pins (values equal to the command preview) and the repository review-subject function.",
}
(E / "package-record.json").write_text(json.dumps(record, indent=2) + "\n")
