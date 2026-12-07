#!/usr/bin/env python3
"""Write evidence/phase5/h2-closeout.json from the fresh closeout H2 log (test-strategy.md 7a.13, BE-1).

Run from the repository root of the role worktree, after raw-logs/H2-closeout.log exists. The script recomputes
the failing set from the log and the JSON report and applies the six BE-1 conditions. It never copies the
control observation into the verdict. A condition that cannot be computed stops the script.
"""
import json
import os
import re
import subprocess
from pathlib import Path

REPO = Path(__file__).resolve().parents[6]
EVID = REPO / "measure/tracks/typescript7_native_migration_20260710/evidence/phase5"
LOG = EVID / "raw-logs/H2-closeout.log"
REPORT = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json/H2-closeout.json")
BASE = os.environ["P5_PHASE_BASE"]
TEST_FILE = "tests/security-upgrade-version-guard.test.ts"
FAILING_NAME = "live version guard fails while any locked version sits below the fixed version of a critical or high advisory"
PIN_NAME = "workspace contract keeps the ten override pins exact and allows only a same-line floor pin"
IDENT_1 = "version-guard failures (1):"
IDENT_2 = "advisory=GHSA-5p2g-fcmc-qvqq GHSA-w3rx-r6r6-pgpr missing_line=image-size 2."
GUARD_PATHS = [TEST_FILE, "pnpm-lock.yaml", "pnpm-workspace.yaml", ":(glob)**/package.json"]

text = LOG.read_text(encoding="utf-8")


def label(name: str) -> str:
    """Read a labeled value from the start of a log line, or stop."""
    match = re.search(rf"^{re.escape(name)}(.*)$", text, re.M)
    if not match:
        raise SystemExit(f"the log has no {name} line")
    return match.group(1).strip()


exit_code = int(label("EXIT="))
tests_match = re.search(r"^\s*Tests\s+(\d+) failed \| (\d+) passed \((\d+)\)$", text, re.M)
files_pass = re.search(r"^\s*Test Files\s+1 passed", text, re.M) is not None
failed = int(tests_match.group(1)) if tests_match else None
passed = int(tests_match.group(2)) if tests_match else None
total = int(tests_match.group(3)) if tests_match else None
report = json.loads(REPORT.read_text(encoding="utf-8"))
failing, passed_names = [], []
for file_result in report["testResults"]:
    short = os.path.relpath(file_result["name"], str(REPO))
    for item in file_result["assertionResults"]:
        (passed_names if item["status"] == "passed" else failing).append((short, item["fullName"]))
fail_lines = re.findall(r"^ FAIL  (\S+) > (.+)$", text, re.M)
fail_lines_names = [(f, n.replace(" > ", " ")) for f, n in fail_lines]
advisory_lines = [line for line in text.splitlines() if line.startswith("advisory=")]
failures_labels = re.findall(r"^Error: (version-guard failures \(\d+\):)$", text, re.M)


def diff_quiet(args: list[str]) -> int:
    """Run git diff --quiet and return its exit code."""
    return subprocess.run(["git", "-C", str(REPO), "diff", "--quiet", *args], capture_output=True).returncode


diff1 = diff_quiet([BASE, "HEAD", "--", *GUARD_PATHS])
diff2 = diff_quiet(["HEAD", "--", *GUARD_PATHS])
control = json.loads((EVID / "control-gates.json").read_text(encoding="utf-8"))["h2_version_guard"]
control_name = f"{TEST_FILE}::{FAILING_NAME}"
conditions = {
    "tests_line_shape": failed == 1 and passed is not None and passed >= 1 and total == (passed or 0) + (failed or 0),
    "one_failing_test_equals_be1": failing == [(TEST_FILE, FAILING_NAME)] and fail_lines_names == [(TEST_FILE, FAILING_NAME)],
    "identifier_lines_and_no_other_advisory": IDENT_1 in text and failures_labels == [IDENT_1] and advisory_lines == [IDENT_2],
    "pin_test_in_passed_set": (TEST_FILE, PIN_NAME) in passed_names,
    "same_inputs_diff_quiet": diff1 == 0 and diff2 == 0,
    "control_record_matches": control.get("control_red") is True and control.get("failing_tests") == [control_name]
    and IDENT_2 in str(control.get("cause")),
}
plain_pass = exit_code == 0 and files_pass
be1_pass = exit_code == 1 and all(conditions.values())
verdict = "H2 passed (plain)" if plain_pass else ("H2 passed under baseline exception BE-1" if be1_pass else "H2 failed")
head = subprocess.run(["git", "-C", str(REPO), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
record = {
    "schema_version": "p5-h2-closeout-1",
    "id": "H2",
    "run": "closeout",
    "head_sha": head,
    "phase_base_sha": BASE,
    "log": str(LOG.relative_to(REPO)),
    "report": "the JSON report is outside the repository: " + str(REPORT),
    "start_epoch": int(label("START_EPOCH=")),
    "elapsed_s": int(label("ELAPSED_S=")),
    "node_version": label("NODE_VERSION="),
    "heavy_run_active": label("HEAVY_RUN_ACTIVE="),
    "heavy_priority": label("HEAVY_PRIORITY="),
    "exit": exit_code,
    "tests_line": {"failed": failed, "passed": passed, "total": total},
    "failing_tests": [f"{f}::{n}" for f, n in failing],
    "pin_test_status": "passed" if (TEST_FILE, PIN_NAME) in passed_names else "not-passed",
    "advisory_lines": advisory_lines,
    "failure_count_lines": failures_labels,
    "git_diff_quiet_phase_base_to_head": diff1,
    "git_diff_quiet_head_to_worktree": diff2,
    "be1_conditions": conditions,
    "be1_applies": exit_code == 1,
    "verdict": verdict,
}
(EVID / "h2-closeout.json").write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"verdict": verdict, "conditions": conditions, "exit": exit_code, "tests_line": record["tests_line"]}))
