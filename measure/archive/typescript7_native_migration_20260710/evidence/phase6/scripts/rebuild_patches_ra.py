#!/usr/bin/env python3
"""Remediation round P6-RA: regenerate the patch exports after the candidate history rewrite, from git output only.

The P6.4 candidate commit was amended (activity-react JSDoc guard) and P6.5 to P6.7 were replayed on it, so their commit ids changed.
This script rewrites patches/P6-4 to P6-7 from the commits in package-record.json, writes patches/P6-all.patch, and adds the
remediation entry to the record. The fix itself is patches/P6-ra-activity-react-jsdoc.patch (a diff on the former P6.7 head).
"""
import json
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND6 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6")
E = ROLE / "measure/tracks/typescript7_native_migration_20260710/evidence/phase6"
OLD_HEAD = "209007ee2269c3ae4635b8908ace64c1c9da6e08"


def git(*args):
    return subprocess.run(["git", "-C", str(CAND6), *args], capture_output=True, text=True, check=True).stdout


record = json.loads((E / "package-record.json").read_text())
base = record["candidate"]["base_commit"]
commits = git("rev-list", "--reverse", f"{base}..HEAD").split()
record["candidate"]["task_commits"] = commits
names = {4: "P6-4-react-oxc-parser.patch", 5: "P6-5-tutorial-oxc-parser.patch", 6: "P6-6-arch-cost-pins.patch", 7: "P6-7-watch-fold.patch"}
for index, name in names.items():
    (E / "patches" / name).write_text(git("format-patch", "-1", commits[index], "--stdout"))
(E / "patches" / "P6-all.patch").write_text(git("diff", base, commits[7]))
record["remediation"] = [{
    "round": "P6-RA",
    "findings": ["RA-F2", "ADV-F1", "ADV-F2", "ADV-F3", "RA-F1"],
    "former_candidate_head": OLD_HEAD,
    "candidate_head": git("rev-parse", "HEAD").strip(),
    "tree_difference_from_former_head": git("diff", "--stat", OLD_HEAD, "HEAD").strip().splitlines()[-1].strip(),
    "fix_patch": "measure/tracks/typescript7_native_migration_20260710/evidence/phase6/patches/P6-ra-activity-react-jsdoc.patch",
    "note": "The P6.4 commit holds the JSDoc attachment fix; P6.5 to P6.7 were replayed unchanged on it. The lock diff of every task is unchanged.",
}]
(E / "package-record.json").write_text(json.dumps(record, indent=2) + "\n")
