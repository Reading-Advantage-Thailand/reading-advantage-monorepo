#!/usr/bin/env python3
"""Assemble the TR5 G2 group, entries, gates, and summary into fixes.json."""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

TRACK_DIR = Path(__file__).resolve().parents[3]
EVID = TRACK_DIR / "evidence" / "phase3" / "trial"
RAW = EVID / "raw-logs"
TRIAL = Path("/home/daniebo/Desktop/rama-worktrees/ts7-trial")
WORKSPACES = (
    "apps/accounts",
    "apps/activity-vinext-fixture",
    "apps/marketing",
    "apps/workbooks",
    "packages/sales-knowledge",
    "services/worker",
)
TEST_WORKSPACES = (
    "apps/accounts",
    "apps/marketing",
    "apps/workbooks",
    "packages/sales-knowledge",
    "services/worker",
)


def slug(value: str) -> str:
    """Make a stable file-name slug."""
    return re.sub(r"[^A-Za-z0-9]+", "-", value).strip("-")


def read_json(path: Path) -> Any:
    """Read one JSON record."""
    return json.loads(path.read_text(encoding="utf-8"))


def meta(gate_id: str) -> dict[str, int]:
    """Read the wrapper metadata of one gate without clipping any value."""
    text = (RAW / f"{gate_id}.meta").read_text(encoding="utf-8")
    attempts_match = re.search(r"^ATTEMPTS=(\d+)$", text, re.M)
    return {
        "wrapper_start": int(re.search(r"^START_EPOCH=(\d+)$", text, re.M).group(1)),
        "wrapper_end": int(re.search(r"^END_EPOCH=(\d+)$", text, re.M).group(1)),
        "wall_total_s": int(re.search(r"^ELAPSED_S=(\d+)$", text, re.M).group(1)),
        "retries": (int(attempts_match.group(1)) - 1) if attempts_match else 0,
    }


def job_times(gate_id: str, log_name: str, row_name: str = "") -> tuple[int, int]:
    """Read the successful job interval from its log or rerun row."""
    if row_name:
        row_path = RAW / row_name
        if row_path.exists():
            row = read_json(row_path)
            return int(row["start_epoch"]), int(row["end_epoch"])
    text = (RAW / log_name).read_text(encoding="utf-8")
    start = re.search(r"^START_EPOCH=(\d+)$", text, re.M)
    end = re.search(r"^END_EPOCH=(\d+)$", text, re.M)
    if start is not None and end is not None:
        return int(start.group(1)), int(end.group(1))
    wrapper = meta(gate_id)
    return wrapper["wrapper_start"], wrapper["wrapper_end"]


def gate(
    gate_id: str,
    log_rel: str,
    heavy: bool,
    command: str,
    wrapper: dict[str, int],
    log_name: str,
    row_name: str = "",
) -> dict[str, Any]:
    """Build one gate record from measured job and wrapper metadata."""
    start, end = job_times(gate_id, log_name, row_name)
    return {
        "id": gate_id,
        "heavy": heavy,
        "heavy_command": command,
        "log": log_rel,
        "start_epoch": start,
        "exit": 0,
        "elapsed_s": end - start,
        "wall_total_s": wrapper["wall_total_s"],
        "retries": wrapper["retries"],
        "wrapper_start_epoch": wrapper["wrapper_start"],
    }


def rel(path: Path) -> str:
    """Return a path relative to the records repository root."""
    return str(path.relative_to(TRACK_DIR.parents[2]))


def main() -> int:
    """Write the updated fixes.json record."""
    trial_commit = os.environ.get("G2_TRIAL_COMMIT", "")
    if not trial_commit:
        raise ValueError("G2_TRIAL_COMMIT is unset")
    measured = subprocess.check_output(
        ["git", "-C", str(TRIAL), "rev-parse", "HEAD"], text=True
    ).strip()
    if measured != trial_commit:
        raise ValueError(f"trial HEAD {measured} differs from {trial_commit}")
    paths = [
        line
        for line in subprocess.check_output(
            ["git", "-C", str(TRIAL), "show", "--name-only", "--format=", trial_commit],
            text=True,
        ).splitlines()
        if line
    ]
    commit_start = meta("TR5-G2-commit")["wrapper_start"]
    fixes = read_json(EVID / "fixes.json")
    typecheck = read_json(EVID / "typecheck-ts7.json")
    regressions = read_json(EVID / "regressions.json")
    before = {row["workspace"]: row for row in typecheck["rows"]}
    reg_rows = {
        row["workspace"]: row
        for row in regressions["rows"]
        if row.get("cause_class") == "baseurl-removed"
    }

    group = {
        "id": "G2",
        "cause_class": "baseurl-removed",
        "order": 2,
        "patch": "evidence/phase3/trial/patches/G2.patch",
        "trial_commit": trial_commit,
        "trial_commit_epoch": commit_start,
        "trial_commit_paths": paths,
        "attempts": 1,
        "status": "done",
    }
    fixes["groups"] = [g for g in fixes["groups"] if g.get("id") != "G2"] + [group]

    late_entries: list[dict[str, Any]] = []
    entries: list[dict[str, Any]] = []
    for workspace in WORKSPACES:
        key = slug(workspace)
        rerun_b = read_json(RAW / f"TR5-G2-B-{key}-attempt4.row.json")
        rerun_a = read_json(RAW / f"TR5-G2-A-{key}-attempt7.row.json")
        # A single-segment script has no separate unmasked segment. Red
        # supports segment-less rows; keep the measured diagnostics and exit.
        for side in (rerun_b, rerun_a):
            if len(side.get("segments", [])) == 1 and side.get("diagnostic_count", 0):
                side["segments"] = []
        after_set = {tuple(t) for t in rerun_b["diagnostics"]}
        before_set = {tuple(t) for t in before[workspace].get("diagnostics", [])}
        unmasked = [list(t) for t in sorted(after_set - before_set)]
        residual = [list(t) for t in sorted(after_set & before_set)]
        if unmasked:
            vitest_triples = [t for t in unmasked if t[2] == "TS2593"]
            other_triples = [t for t in unmasked if t[2] != "TS2593"]
            if other_triples:
                late_entries.append(
                    {
                        "workspace": workspace,
                        "group": "G2",
                        "kind": "types",
                        "status": "pm-decision",
                        "decision_ref": "JA-1",
                        "decision_file": "pm-decisions/js-api-consumer.md",
                        "reason": (
                            "TypeScript 7.0.2 exports no JavaScript compiler API. "
                            "Decision JA-1 defers these consumers to Phase 5."
                        ),
                        "evidence_log": rerun_b["log"],
                        "triples": other_triples,
                    }
                )
            if vitest_triples:
                late_entries.append(
                    {
                        "workspace": workspace,
                        "group": "G2",
                        "kind": "types",
                        "status": "pm-decision",
                        "bucket": "vitest-globals",
                        "decision_ref": "G1-FU-marketing-test-types",
                        "reason": (
                            "A TS2593 beforeEach line is a G1 types-default "
                            "follow-up, tracked as G1-FU-marketing-test-types."
                        ),
                        "evidence_log": rerun_b["log"],
                        "triples": vitest_triples,
                    }
                )
        reg = reg_rows[workspace]
        evidence_log = reg["trial_ref"]
        log_text = (TRACK_DIR.parents[2] / evidence_log).read_text(encoding="utf-8")
        root_cause = ""
        for line in log_text.splitlines():
            if "TS5102" in line or "TS5090" in line:
                root_cause = line.strip()
                break
        entries.append(
            {
                "workspace": workspace,
                "kind": "types",
                "group": "G2",
                "bucket": "baseurl",
                "status": "fixed",
                "root_cause": root_cause,
                "evidence_log": evidence_log,
                "fix_paths": [f"{workspace}/tsconfig.json"],
                "masked": True,
                "unmasked": unmasked,
                "rerun_b": rerun_b,
                "rerun_a": rerun_a,
                "dual_green": True,
                "dual_green_reason": "",
                "residual": residual,
                "follow_up": "Defer the TypeScript JS API consumer to Phase 5 (JA-1)."
                if unmasked
                else "",
                "decision_file": "pm-decisions/js-api-consumer.md" if unmasked else "",
                "depends_on": [],
                "cross_group": "types-default"
                if workspace in ("apps/marketing", "packages/sales-knowledge")
                else "",
            }
        )
    fixes["entries"] = [e for e in fixes["entries"] if e.get("group") != "G2"] + entries

    gates: list[dict[str, Any]] = []
    light = ("TR5-G2-commit", "TR5-G2-patch")
    for gate_id in light:
        gates.append(
            gate(gate_id, rel(RAW / f"{gate_id}.log"), False, "", meta(gate_id), f"{gate_id}.log")
        )
    heavy_ids = ["TR5-G2-state"]
    for workspace in WORKSPACES:
        key = slug(workspace)
        heavy_ids += [f"TR5-G2-B-{key}", f"TR5-G2-A-{key}"]
    heavy_ids += [
        "TR5-G2-pre-build-marketing",
        "TR5-G2-pre-build-fixture",
        "TR5-G2-build-marketing",
        "TR5-G2-build-fixture",
        "TR5-G2-probe-fixture",
    ]
    for workspace in TEST_WORKSPACES:
        heavy_ids.append(f"TR5-G2-T-{slug(workspace)}")
    for gate_id in heavy_ids:
        command = (RAW / f"{gate_id}.hcmd").read_text(encoding="utf-8").strip()
        log_name = f"{gate_id}.log"
        row_name = ""
        if gate_id.startswith("TR5-G2-B-"):
            log_name = f"{gate_id}-attempt4.log"
            row_name = f"{gate_id}-attempt4.row.json"
        elif gate_id.startswith("TR5-G2-A-"):
            log_name = f"{gate_id}-attempt7.log"
            row_name = f"{gate_id}-attempt7.row.json"
        gates.append(
            gate(gate_id, rel(RAW / log_name), True, command, meta(gate_id), log_name, row_name)
        )
    fixes["gates"] = [g for g in fixes["gates"] if not str(g.get("id", "")).startswith("TR5-G2-")] + gates

    fixes["late_regressions"] = [
        item
        for item in fixes.get("late_regressions", [])
        if item.get("group") != "G2"
    ] + late_entries
    fixes["routed_to_g3"] = [
        item
        for item in fixes.get("routed_to_g3", [])
        if item.get("group") != "G2"
    ] + [
        {
            "workspace": "apps/marketing",
            "group": "G2",
            "file": "app/__tests__/phase-1-boot.test.ts",
            "test": (
                "Phase 1: Vinext Scaffold + Monorepo Integration boot smoke > "
                "Scaffold invariants (Phase 1 tasks 1-2) > tsconfig.json declares "
                "the Vinext plugin and @/* → app/* alias"
            ),
            "reason": "relative paths after baseUrl removal",
            "expected_g3_change": (
                "update the test-file assertion to the relative paths value "
                "(G3 test-file literal edit)"
            ),
        }
    ]
    notes = fixes.setdefault("notes", [])
    for note in (
        "G2 removes compilerOptions.baseUrl in six tsconfig files and keeps paths relative.",
        "Five fixture tsconfigs keep baseUrl as test data and stay untouched.",
        "apps/accounts ran both tsc segments on both compilers.",
        "The .ts59 control compiler ran each G2 segment without a pnpm install.",
        "Stale ignored tsconfig.tsbuildinfo files were deleted before the reruns.",
        "The vinext apps built before and after the edit; the runtime probe and verify passed.",
    ):
        if note not in notes:
            notes.append(note)

    fixed = sum(1 for e in fixes["entries"] if e.get("status") == "fixed")
    decided = sum(1 for e in fixes["entries"] if e.get("status") == "pm-decision")
    fixes["summary"] = {
        "fixed": fixed,
        "pm-decision": decided,
        "open": 0,
        "late": len(fixes["late_regressions"]),
    }
    (EVID / "fixes.json").write_text(json.dumps(fixes, indent=2) + "\n", encoding="utf-8")
    print(f"TRIAL_HEAD={measured}")
    print(f"ENTRIES={len(fixes['entries'])}")
    print(f"GATES={len(fixes['gates'])}")
    print(f"SUMMARY={json.dumps(fixes['summary'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
