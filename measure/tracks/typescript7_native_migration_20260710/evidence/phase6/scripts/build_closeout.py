#!/usr/bin/env python3
"""Write evidence/phase6/closeout.json from the closeout logs and reports only (test-strategy.md 7b.6, closeout).

Run from the repository root of the role worktree after the CLOSEOUT-* logs exist. Every value is read from a log,
a vitest JSON report, the package record, or git output. A value that cannot be read stops the script.
"""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[6]
sys.path.insert(0, str(REPO))
from measure.tests.test_typescript7_native_migration_phase5_tooling import N3_ALLOWED_CANDIDATE_FAILURES  # noqa: E402

TRACK = "measure/tracks/typescript7_native_migration_20260710"
E6 = REPO / TRACK / "evidence/phase6"
LOGS = E6 / "raw-logs"
JSON_DIR = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json6c")
ROLE = str(REPO)
CAND6 = "/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6"
CAND5 = "/home/daniebo/Desktop/rama-worktrees/ts7-candidate"
PHASE_BASE = "39af6fb5df2c5c3393b1c115202b894905aca449"
START_HEAD = "4817ac0a9792dbbed0796d7003a155e4362d5209"
CONTROL_PATHS = ["packages", "apps", "services", "tests", "package.json", "pnpm-workspace.yaml", "pnpm-lock.yaml", ".github", "turbo.json"]


def rel(name):
    return f"{TRACK}/evidence/phase6/raw-logs/{name}.log"


def read(name):
    return (LOGS / f"{name}.log").read_text(encoding="utf-8")


def label(text, name, cast=str):
    for line in text.splitlines():
        if line.startswith(name + "="):
            return cast(line[len(name) + 1:].strip())
    raise SystemExit(f"label {name} missing")


def gate(name):
    text = read(name)
    return {"log": rel(name), "exit": label(text, "EXIT", int), "start_epoch": label(text, "START_EPOCH", int),
            "elapsed_s": label(text, "ELAPSED_S", int), "tree_dir": label(text, "TREE_DIR")}


def counts(text):
    out = {}
    for line in text.splitlines():
        s = line.strip()
        key = "files" if s.startswith("Test Files") else "tests" if s.startswith("Tests") else None
        if key:
            out[f"{key}_passed"] = int((re.search(r"(\d+) passed", s) or [0, 0])[1])
            out[f"{key}_failed"] = int((re.search(r"(\d+) failed", s) or [0, 0])[1])
    return out


def failing(report_path, tree):
    report = json.loads(Path(report_path).read_text(encoding="utf-8"))
    names = []
    for suite in report["testResults"]:
        short = suite["name"].replace(tree + "/", "")
        for item in suite["assertionResults"]:
            if item["status"] not in ("passed", "pending", "skipped", "todo"):
                names.append(f"{short} :: {item['fullName']}")
    return names


record = json.loads((E6 / "package-record.json").read_text(encoding="utf-8"))
rows = {r["id"]: r for r in record["rows"]}
head = subprocess.run(["git", "-C", ROLE, "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
control_diff = subprocess.run(["git", "-C", ROLE, "diff", "--quiet", PHASE_BASE, "HEAD", "--", *CONTROL_PATHS], capture_output=True).returncode

out = {
    "schema_version": "p6-closeout-1",
    "phase_base_sha": PHASE_BASE,
    "head_at_start": START_HEAD,
    "head_now": head,
    "candidate": {"dir": CAND6, "head": subprocess.run(["git", "-C", CAND6, "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip(),
                  "clean": subprocess.run(["git", "-C", CAND6, "status", "--porcelain"], capture_output=True, text=True, check=True).stdout.strip() == ""},
    "phase5_candidate": {"dir": CAND5, "head": subprocess.run(["git", "-C", CAND5, "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip(),
                         "clean": subprocess.run(["git", "-C", CAND5, "status", "--porcelain"], capture_output=True, text=True, check=True).stdout.strip() == ""},
    "not_run": [],
    "baseline_exception_applications": [],
    "remediation": {
        "round": "P6-RA",
        "note": ("The remediation round amended the P6.4 candidate commit (activity-react JSDoc guard) and replayed P6.5 to P6.7 on it. "
                 "Reran on the new head: step 1 for activity-react (types and tests), step 3 (frozen replay and lock scan), step 4, step 5, "
                 "step 6, and step 7 (113-test command with P6PhaseTests). Not rerun: step 1 for config, ai, domain, activity-tutorial, and "
                 "architecture-enforcement, and step 2 (N1 N2 N3 N5 N7). Their logs come from the former head 209007ee2269c3ae4635b8908ace64c1c9da6e08, "
                 "whose tree differs from the new head in one file only (the activity-react guard); pnpm-lock.yaml is identical."),
        "former_head": "209007ee2269c3ae4635b8908ace64c1c9da6e08",
    },
}

# Step 1: the six packages on the candidate; the control logs stay valid when the input diff is quiet.
out["step1_control_input_diff_exit"] = control_diff
out["step1_control_logs_valid"] = control_diff == 0
step1 = {}
mapping = {
    "config": ("config-tests", None, "BE: none"),
    "ai": ("ai-tests", "ai", "BE-P6-2"),
    "domain": ("domain-tests", "domain", "none"),
    "activity-react": ("activity-react-tests", "activity-react", "none"),
    "activity-tutorial": ("activity-tutorial-tests", "activity-tutorial", "none"),
    "architecture-enforcement": ("architecture-enforcement-tests", "architecture-enforcement", "BE-P6-1, BE-P6-3"),
}
for pkg, (row_id, types_pkg, be) in mapping.items():
    tests_name = f"CLOSEOUT-C1-tests-{pkg}-candidate"
    text = read(tests_name)
    entry = {"tests_gate": gate(tests_name), "tests_counts": counts(text),
             "tests_failing": failing(JSON_DIR / f"C1-tests-{pkg}-candidate.json", CAND6),
             "control_failing_recorded": rows[row_id]["control"]["failing"],
             "control_log_recorded": rows[row_id]["control"]["log"],
             "exception_rule": be}
    entry["failing_subset_of_control"] = all(n in entry["control_failing_recorded"] for n in entry["tests_failing"])
    entry["failing_equals_control"] = sorted(entry["tests_failing"]) == sorted(entry["control_failing_recorded"])
    if types_pkg:
        t = read(f"CLOSEOUT-C1-types-{pkg}-candidate")
        entry["types_gate"] = gate(f"CLOSEOUT-C1-types-{pkg}-candidate")
        entry["types_exit"] = label(t, "TYPES_EXIT", int)
        entry["diagnostics"] = label(t, "DIAGNOSTICS", int)
    else:
        entry["types"] = "absent: the config package has no check-types script"
    if entry["tests_failing"]:
        out["baseline_exception_applications"].append({"step": 1, "package": pkg, "rule": be, "failing": entry["tests_failing"]})
    step1[pkg] = entry
out["step1_packages"] = step1

# Step 2: N1, N2, N3, N5, N7 on the candidate against the control.
step2 = {}
for n, steps in (("N1", [1]), ("N2", [1]), ("N3", [1, 2]), ("N5", [1]), ("N7", [])):
    item = {}
    for tag, tree in (("control", ROLE), ("candidate", CAND6)):
        name = f"CLOSEOUT-C2-{n}-{tag}"
        text = read(name)
        item[tag] = {"gate": gate(name), "combined_exit": label(text, "COMBINED_EXIT", int),
                     "step_exits": {str(k): label(text, f"STEP_EXIT_{k}", int) for k in range(1, 3) if f"STEP_EXIT_{k}=" in text},
                     "failing": [n2 for k in steps for n2 in failing(JSON_DIR / f"{n}-{tag}-{k}.json", tree)]}
        if n == "N7":
            item[tag]["dts_ok"] = label(text, "DTS_OK", int)
    c, d = item["control"]["failing"], item["candidate"]["failing"]
    extra = [x for x in d if x not in c]
    item["candidate_extra_failing"] = extra
    allowed = []
    for x in extra:
        file_part, name_part = x.split(" :: ", 1)
        allowed.append(f"{file_part}::{name_part}" in N3_ALLOWED_CANDIDATE_FAILURES)
    item["candidate_extra_all_in_n3_allowance"] = all(allowed) if extra else True
    item["rule"] = "N3 control set and the N3 allowance of the Phase 5 module" if n == "N3" else "candidate failures must be a subset of the control failures"
    if n != "N3":
        item["candidate_subset_of_control"] = not extra
    else:
        out["baseline_exception_applications"].append({"step": 2, "gate": "N3", "rule": "N3 control set", "control_failing": len(c), "candidate_failing": len(d), "extra_in_allowance": extra})
    step2[n] = item
out["step2_gates"] = step2
lock = read("CLOSEOUT-C3-lock-scan")
out["step2_skips"] = {
    "N4": "skipped: the lock importer of apps/marketing is equal in the Phase 5 candidate and the Phase 6 candidate (IMPORTER_DIFF_marketing=%d, %s)" % (label(lock, "IMPORTER_DIFF_marketing", int), rel("CLOSEOUT-C3-lock-scan")),
    "N6": "skipped: the lock importers of apps/reading-advantage and apps/advantage-games are equal (IMPORTER_DIFF_reading-advantage=%d, IMPORTER_DIFF_advantage-games=%d, %s)" % (
        label(lock, "IMPORTER_DIFF_reading-advantage", int), label(lock, "IMPORTER_DIFF_advantage-games", int), rel("CLOSEOUT-C3-lock-scan")),
}
for key, expected in (("IMPORTER_DIFF_marketing", 0), ("IMPORTER_DIFF_reading-advantage", 0), ("IMPORTER_DIFF_advantage-games", 0)):
    if label(lock, key, int) != expected:
        out["step2_skips"] = "N4 and N6 conditions not met: run them"
        out["not_run"].append("N4/N6 must run: an app importer differs")

# Step 3: the frozen replay and the lock scan.
inst = read("CLOSEOUT-C3-install")
out["step3_install"] = {"gate": gate("CLOSEOUT-C3-install"), "frozen_exit": label(inst, "FROZEN_EXIT", int), "tsc_version": label(inst, "TSC_VERSION")}
out["step3_lock_scan"] = {"gate": gate("CLOSEOUT-C3-lock-scan"), **{k: label(lock, k, int) for k in (
    "ADDED_PACKAGE_KEYS", "REMOVED_PACKAGE_KEYS", "ADDED_SNAPSHOT_KEYS", "REMOVED_SNAPSHOT_KEYS", "ADDED_WITH_INSTALL_SCRIPT", "ADDED_WITH_BINARY")},
    "result": "no new key" if label(lock, "ADDED_PACKAGE_KEYS", int) == 0 and label(lock, "ADDED_SNAPSHOT_KEYS", int) == 0 else "new keys: see the log"}

# Step 4: the owner map and the resolution of the Phase 5 pin rows.
res = read("CLOSEOUT-C4-resolution")
pk = next(p for p in record["packages"] if p.get("name") == "activity-tutorial")
only_p5 = label(lock, "OWNERS_ONLY_P5")
out["step4_owner_map"] = {"owners_p5": label(lock, "OWNERS_P5", int), "owners_p6": label(lock, "OWNERS_P6", int), "only_in_p5": only_p5,
                          "only_in_p6": label(lock, "OWNERS_ONLY_P6"), "declared_removal_in_record": pk.get("removed"),
                          "equals_p5_minus_declared_removal": only_p5 == "[('packages/activity-tutorial', '7.0.2')]" and pk.get("removed") == ["typescript"] and label(lock, "OWNERS_ONLY_P6") == "[]"}
out["step4_resolution"] = {"gate": gate("CLOSEOUT-C4-resolution"), "pin_rows_hold": label(res, "PIN_ROWS_HOLD", int),
                           "rows": [line for line in res.splitlines() if line.startswith("RESOLVE ")],
                           "note": "A compiler copy of the typescript-eslint host stays at packages/config (5.9.3); every other workspace resolves 7.0.2 (CHECK_TYPES_WORKSPACE lines in the log)."}

# Step 5: H2 under BE-1.
h2 = json.loads((E6 / "closeout-h2.json").read_text(encoding="utf-8"))
out["step5_h2"] = {"gate": gate("CLOSEOUT-H2"), "verdict": h2["verdict"], "exit": h2["exit"], "tests_line": h2["tests_line"], "failing_tests": h2["failing_tests"],
                   "be1_conditions": h2["be1_conditions"], "pin_test_status": h2["pin_test_status"], "record": f"{TRACK}/evidence/phase6/closeout-h2.json"}
out["baseline_exception_applications"].append({"step": 5, "gate": "H2", "rule": "BE-1", "failing": h2["failing_tests"]})

# Steps 6 and 7.
for step, name, key in ((6, "CLOSEOUT-C6-phase5-command", "step6_phase5_command"), (7, "CLOSEOUT-C7-phase6-module", "step7_phase6_module")):
    text = read(name)
    ran = int(re.search(r"^Ran (\d+) tests", text, re.M).group(1))
    ok = len(re.findall(r"\.\.\. ok$", text, re.M))
    out[key] = {"gate": gate(name), "ran": ran, "ok_lines": ok, "result_line": "OK" if re.search(r"^OK$", text, re.M) else "not OK"}

gates_exit = {}
out["summary"] = {
    "all_candidate_types_zero_diagnostics": all(v.get("diagnostics") == 0 for v in step1.values() if "diagnostics" in v),
    "failures_inside_recorded_exceptions": all(v["failing_subset_of_control"] for v in step1.values()) and all(
        v["candidate_extra_all_in_n3_allowance"] and v.get("candidate_subset_of_control", True) for v in step2.values()),
    "frozen_install_exit": out["step3_install"]["frozen_exit"],
    "new_lock_keys": out["step3_lock_scan"]["ADDED_PACKAGE_KEYS"] + out["step3_lock_scan"]["ADDED_SNAPSHOT_KEYS"],
    "pin_rows_hold": out["step4_resolution"]["pin_rows_hold"] == 1,
    "h2": out["step5_h2"]["verdict"],
    "phase5_module_ran": out["step6_phase5_command"]["ran"],
    "phase6_module_ran": out["step7_phase6_module"]["ran"],
    "not_run": out["not_run"],
}
(E6 / "closeout.json").write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
print(json.dumps(out["summary"], indent=1))
