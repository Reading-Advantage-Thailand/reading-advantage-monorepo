#!/usr/bin/env python3
"""Write evidence/phase5/phase2-baseline.json from raw-logs/P2-baseline-post-H0.log (test-strategy.md 7a.13, P2B).

Run from the repository root of the role worktree. The script parses labeled lines only. It stops when a
labeled line is missing. It never copies an observation from the strategy text.
"""
import json
import re
import subprocess
from pathlib import Path

REPO = Path(__file__).resolve().parents[6]
EVID = REPO / "measure/tracks/typescript7_native_migration_20260710/evidence/phase5"
LOG = EVID / "raw-logs/P2-baseline-post-H0.log"
KNOWN_RED = [
    "P2T1PeerNoteTests.test_repo_values_are_cited",
    "P2T2ScopeTests.test_green_commits_in_scope",
    "P2T2ScopeTests.test_lock_diff_in_scope",
    "P2T3ResolvedNoteTests.test_gate_results_complete",
    "P2T3ResolvedNoteTests.test_probe_logs_hold_status",
]
COMMAND = (
    "cd /home/daniebo/Desktop/rama-worktrees/ts7-phase5 && \\\n"
    "  { PYTHONDONTWRITEBYTECODE=1 timeout 300 python3 -m unittest -v \\\n"
    "      measure.tests.test_typescript7_native_migration_phase2 2>&1; echo \"EXIT=$?\"; } \\\n"
    "  > measure/tracks/typescript7_native_migration_20260710/evidence/phase5/raw-logs/P2-baseline-post-H0.log"
)
text = LOG.read_text(encoding="utf-8")
exit_match = re.search(r"^EXIT=(\d+)$", text, re.M)
ran_match = re.search(r"^Ran (\d+) tests? in ", text, re.M)
failed_match = re.search(r"^FAILED \(failures=(\d+)\)$", text, re.M)
if not (exit_match and ran_match and failed_match):
    raise SystemExit("a labeled line is missing in the log")
failing = []
for line in text.splitlines():
    match = re.match(r"^FAIL: (\w+) \(measure\.tests\.test_typescript7_native_migration_phase2\.(\w+)\.\1\)$", line)
    if match:
        failing.append(f"{match.group(2)}.{match.group(1)}")
failures = int(failed_match.group(1))
if len(failing) != failures:
    raise SystemExit(f"FAIL lines ({len(failing)}) differ from failures ({failures})")
head = subprocess.run(["git", "-C", str(REPO), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
record = {
    "schema_version": "p5-phase2-baseline-1",
    "command": COMMAND,
    "head_sha": head,
    "log": str(LOG.relative_to(REPO)),
    "exit": int(exit_match.group(1)),
    "ran": int(ran_match.group(1)),
    "failures": failures,
    "failing_tests": failing,
    "known_red_set": KNOWN_RED,
    "extra_failures": sorted(set(failing) - set(KNOWN_RED)),
    "missing_known": sorted(set(KNOWN_RED) - set(failing)),
}
(EVID / "phase2-baseline.json").write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
print(json.dumps({k: record[k] for k in ("head_sha", "exit", "ran", "failures", "extra_failures", "missing_known")}))
