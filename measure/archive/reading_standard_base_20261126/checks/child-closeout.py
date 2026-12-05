#!/usr/bin/env python3
"""Checks that the two child QA plans record their exact defect tasks as done."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
LESSON = "reading_qa_lesson_page_20260918"
SEED = "reading_qa_lesson_seed_20260918"
LESSON_FR = {"1", "2", "3", "4", "5"}
SEED_FR = {"1", "2", "3", "5"}


def resolve_plan(track_id):
    """Resolves a child plan, preferring its archived copy when present."""
    archived = ROOT / "measure" / "archive" / track_id / "plan.md"
    if archived.is_file():
        return archived
    return ROOT / "measure" / "tracks" / track_id / "plan.md"


def fr_rows(path):
    """Maps each FR number to its task line and completion marker."""
    rows = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        match = re.match(r"^- \[([ xb])\] Task: (.+)$", line)
        if not match:
            continue
        mark, text = match.groups()
        for fr in re.findall(r"FR-(\d+)", text):
            rows[fr] = (mark, text, line)
    return rows


def audit(path, required, label):
    """Prints one result per required FR and returns the failure count."""
    rows = fr_rows(path)
    failed = 0
    for fr in sorted(required, key=int):
        row = rows.get(fr)
        if row is None:
            print(f"label={label} fr=FR-{fr} result=fail reason=task_missing")
            failed += 1
            continue
        mark, _text, line = row
        sha = re.search(r"\(([0-9a-f]{7})\)\s*$", line)
        if mark == "x" and sha:
            print(f"label={label} fr=FR-{fr} mark=x sha={sha.group(1)} result=pass")
        else:
            print(f"label={label} fr=FR-{fr} mark={mark} sha=None result=fail")
            failed += 1
    for fr, (mark, _text, line) in rows.items():
        if fr not in required and mark == "x":
            print(f"label={label} fr=FR-{fr} unrelated_x=1 result=fail")
            failed += 1
    return failed


def main():
    """Runs both child audits and exits with the total failure count."""
    failed = 0
    for track_id, required, label in (
        (LESSON, LESSON_FR, "lesson-child"),
        (SEED, SEED_FR, "seed-child"),
    ):
        path = resolve_plan(track_id)
        if not path.is_file():
            print(f"label={label} plan_missing=1 path={path}")
            failed += 1
            continue
        print(f"label={label} plan={path}")
        failed += audit(path, required, label)
    print(f"child_closeout_failed={failed}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
