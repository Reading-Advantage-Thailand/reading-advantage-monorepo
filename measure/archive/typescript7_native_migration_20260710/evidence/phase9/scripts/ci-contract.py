#!/usr/bin/env python3
"""CI resolution-step contract check for Phase 9 (test-strategy.md 9c.8)."""
import re
import sys
from pathlib import Path

RESOLUTION = "scripts/ci/typescript-resolution.mjs"
RESOLUTION_NAME = "TypeScript resolution gate"
PERMITTED_RUNS = (
    "node scripts/ci/typescript-resolution.mjs --mode gate",
    "node scripts/ci/typescript-resolution.mjs --mode gate --workspace ${{ matrix.id }}",
)
TSC_COMMAND_RE = re.compile(r"(^|\s)tsc\s+(--\S+)?\s")
PUSH_COMMAND_RE = re.compile(r"(^|\s)(git|docker)\s+push(\s|$)")
PUSH_NAME_RE = re.compile(r"push", re.I)
SECRET_MARK = "secrets."
BLOCK_END_RE = re.compile(r"^(?:  [A-Za-z0-9_-]+:\s*|      - (?:name|uses):\s*)")


def block_problems(text):
    """List the exact-diff problems of the resolution step blocks."""
    problems = []
    lines = text.splitlines()
    index = 0
    while index < len(lines):
        if lines[index].strip() != "- name: " + RESOLUTION_NAME:
            index += 1
            continue
        block = []
        cursor = index + 1
        while cursor < len(lines):
            if BLOCK_END_RE.match(lines[cursor]):
                break
            block.append(lines[cursor])
            cursor += 1
        runs = [entry.strip() for entry in block
                if re.match(r"^\s*run:\s*", entry)]
        if len(runs) != 1:
            problems.append(
                "the resolution step holds another run line count: "
                f"{len(runs)}")
        for entry in runs:
            if entry not in ("run: " + PERMITTED_RUNS[0],
                             "run: " + PERMITTED_RUNS[1]):
                problems.append(
                    f"the CI diff holds another added command: {entry}")
        for entry in block:
            if re.match(r"^\s*if\s*:", entry):
                problems.append(
                    "the resolution step holds an extra field: "
                    f"{entry.strip()}")
            if re.match(r"^\s*env\s*:", entry):
                problems.append(
                    "the resolution step holds an extra field: "
                    f"{entry.strip()}")
            if SECRET_MARK in entry:
                problems.append(
                    "the resolution step holds a secret reference: "
                    f"{entry.strip()}")
        index = cursor
    return problems


def steps(text):
    jobs = {}
    job = ""
    for number, line in enumerate(text.splitlines(), start=1):
        match = re.match(r"^  ([A-Za-z0-9_-]+):\s*$", line)
        if match:
            job = match.group(1)
            jobs.setdefault(job, [])
            continue
        match = re.match(r"^      - name:\s*(.+?)\s*$", line)
        if match:
            if job:
                jobs.setdefault(job, []).append((number, match.group(1), "", False))
            continue
        match = re.match(r"^        run:\s*(.+?)\s*$", line)
        if match and job:
            found = jobs.setdefault(job, [])
            if found:
                number_, name, _, _ = found[-1]
                value = match.group(1)
                found[-1] = (number_, name, value, value in ("|", ">", "|-", ">-", "|+", ">+"))
    return jobs


def main() -> int:
    path = Path(sys.argv[1]) / ".github/workflows/ci.yml"
    raw = path.read_text(encoding="utf-8")
    jobs = steps(raw)
    failures = []
    failures.extend(block_problems(raw))
    resolution_steps = 0
    for name in ("packages", "affected"):
        if name not in jobs:
            failures.append(f"{name} job is missing")
            continue
        found = jobs[name]
        installs = [s for s in found if "--frozen-lockfile" in s[2]]
        gates = [s for s in found if RESOLUTION in s[2]]
        if not installs:
            failures.append(f"{name} holds no install step")
        if len(gates) != 1:
            failures.append(f"{name} holds {len(gates)} resolution steps")
            continue
        gate = gates[0]
        resolution_steps += 1
        if installs and installs[0][0] >= gate[0]:
            failures.append(f"{name} resolution step sits before the install")
        if gate[3]:
            failures.append(f"{name} resolution step is a multi-line block")
        for token in ("&", "|", "$(", "`", ";"):
            if token in gate[2]:
                failures.append(f"{name} resolution step holds {token}")
        if gate[2] not in PERMITTED_RUNS:
            failures.append(f"{name} resolution step holds another command")
        for _number, step_name, run, _multi in found:
            if RESOLUTION in run:
                continue
            if TSC_COMMAND_RE.search(run + " "):
                failures.append(f"{name} holds a second compiler command: {run}")
            if SECRET_MARK in run:
                failures.append(f"{name} holds a secret reference: {run}")
            if PUSH_COMMAND_RE.search(run + " "):
                failures.append(f"{name} holds a push command: {run}")
            if PUSH_NAME_RE.search(step_name):
                failures.append(f"{name} holds a push step: {step_name}")
    packages = jobs.get("packages", [])
    type_gates = [s for s in packages if s[2].strip() == "pnpm turbo run check-types"]
    if len(type_gates) != 1:
        failures.append(f"packages holds {len(type_gates)} type gates")
    print(f"CI_STEPS={resolution_steps}")
    print(f"CI_TYPE_GATES={len(type_gates)}")
    for failure in failures:
        print(f"CI_CONTRACT_FAILURE={failure}")
    return 0 if not failures else 1


if __name__ == "__main__":
    raise SystemExit(main())
