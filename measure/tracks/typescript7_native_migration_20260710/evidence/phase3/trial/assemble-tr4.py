#!/usr/bin/env python3
"""Assemble the TR4 regression record from captured control and trial rows.

The script never invents a class. It recomputes every class with the Red
helpers from the committed test module, then adds a cause, a reference, and
a human-readable reason. The output is evidence/phase3/trial/regressions.json.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
TRACK_DIR = SCRIPT_DIR.parents[2]
ROLE_ROOT = TRACK_DIR.parents[2]
sys.path.insert(0, str(ROLE_ROOT))

from measure.tests.test_typescript7_native_migration_phase3_trial import (  # noqa: E402
    TRACK_DIR as TEST_TRACK_DIR,
    _tr4_baseline_failure_workspaces,
    _tr4_expected_class,
    _triple_set,
    _pair_set,
    verdict,
)

import unittest  # noqa: E402

EVIDENCE = TRACK_DIR / "evidence" / "phase3" / "trial"
RAW_DIR = EVIDENCE / "raw-logs"


def slug(value: str) -> str:
    """Make a stable file-name slug from a workspace path.

    Args:
        value: Workspace path.

    Returns:
        Lower-case file-name slug.
    """
    return re.sub(r"[^A-Za-z0-9]+", "-", value).strip("-")


def diagnostic_messages(log_path: Path) -> dict[tuple[str, int, str], str]:
    """Map diagnostic triples to their message text from a type-check log.

    Args:
        log_path: The 7.0.2 type-check log.

    Returns:
        Mapping of (file, line, code) to the message text.
    """
    text = log_path.read_text(encoding="utf-8", errors="replace")
    out: dict[tuple[str, int, str], str] = {}
    pattern = re.compile(r"^(\S+?)\((\d+),\d+\): error (TS\d+): (.*)$")
    for line in text.splitlines():
        match = pattern.match(line)
        if match is None:
            continue
        path = match.group(1)
        tail = re.search(r"((?:apps|packages|services)/\S+)$", path)
        if tail:
            path = tail.group(1)
        out[(path, int(match.group(2)), match.group(3))] = match.group(4)
    return out


def type_cause(
    workspace: str,
    new_triples: list[list[Any]],
    messages: dict[tuple[str, int, str], str],
) -> tuple[str, str]:
    """Pick a cause class for one type-check regression.

    Args:
        workspace: Workspace path.
        new_triples: Triples present under 7.0.2 but not under 5.9.3.
        messages: Diagnostic message text from the 7.0.2 log.

    Returns:
        The cause class and a short reason.
    """
    texts = [messages.get(tuple(triple), "") for triple in new_triples]
    codes = {str(triple[2]) for triple in new_triples}
    if any("baseUrl" in text for text in texts) or "TS5090" in codes:
        return "baseurl-removed", "tsconfig baseUrl was removed; non-relative paths now fail"
    if any("typescript/lib/version" in text or "typescript" in text.lower() for text in texts):
        return "js-api-consumer", "TypeScript JavaScript API members are absent under 7.0.2"
    if codes & {"TS2591", "TS2593", "TS2304", "TS2307", "TS2580", "TS2582"}:
        return "types-default", "the 7.0.2 default type set no longer supplies these names"
    if codes & {"TS5102", "TS5107"}:
        return "removed-option", "a removed compiler option is reported by 7.0.2"
    return "diagnostic-change", "7.0.2 reports diagnostics absent from the 5.9.3 control"


def test_cause(workspace: str, new_pairs: list[list[str]], logs: list[Path]) -> tuple[str, str]:
    """Pick a cause class for one test regression.

    Args:
        workspace: Workspace path.
        new_pairs: Failure pairs present under 7.0.2 but not under 5.9.3.
        logs: 7.0.2 logs that may hold the failure text.

    Returns:
        The cause class and a short reason.
    """
    text = "\n".join(p.read_text(encoding="utf-8", errors="replace") for p in logs if p.exists())
    names = " ".join(pair[1] for pair in new_pairs)
    if re.search(r"\bts\.[A-Z]|typescript|ScriptTarget|ScriptKind|createSourceFile|transpileModule", text + " " + names, re.I):
        return "js-api-consumer", "a test reads TypeScript JavaScript API members removed in 7.0.2"
    if re.search(r"build-graph|graph\.db|eslint|no-console", text + " " + names, re.I):
        return "other", "an external tool assertion fails on the trial install"
    return "diagnostic-change", "a test assertion fails under 7.0.2 but not under the 5.9.3 control"


def main() -> int:
    """Build regressions.json and print the class counts.

    Returns:
        Zero when the record is written.
    """
    probe = unittest.TestCase()
    typecheck = json.loads((EVIDENCE / "typecheck-ts7.json").read_text(encoding="utf-8"))
    tests = json.loads((EVIDENCE / "tests-ts7.json").read_text(encoding="utf-8"))
    trial_types = {r["workspace"]: r for r in typecheck["rows"]}
    control_types = {r["workspace"]: r for r in typecheck["control_rows"]}
    test_trial = {r["workspace"]: r for r in tests["rows"]}
    baseline = _tr4_baseline_failure_workspaces(probe)

    controls: dict[str, dict[str, Any]] = {}
    reruns: dict[str, dict[str, Any]] = {}
    gates: list[dict[str, Any]] = []
    for workspace in test_trial:
        stem = slug(workspace)
        control_path = RAW_DIR / f"TR4-A-tests-{stem}.json"
        rerun_path = RAW_DIR / f"TR4-flake-B-{stem}-1.json"
        if control_path.exists():
            controls[workspace] = json.loads(control_path.read_text(encoding="utf-8"))["row"]
        if rerun_path.exists():
            reruns[workspace] = json.loads(rerun_path.read_text(encoding="utf-8"))["row"]
        for gate_path in (RAW_DIR / f"TR4-A-tests-{stem}-meta.json", RAW_DIR / f"TR4-flake-B-{stem}-1-meta.json"):
            if gate_path.exists():
                gates.append(json.loads(gate_path.read_text(encoding="utf-8")))
    for gate_name in ("TR4-swap-B", "TR4-snapshot"):
        meta_path = RAW_DIR / f"{gate_name}-meta.json"
        if meta_path.exists():
            gates.append(json.loads(meta_path.read_text(encoding="utf-8")))
    gates.sort(key=lambda g: (g.get("start_epoch", 0), g.get("id", "")))

    control_record = {
        "schema_version": "phase3-tests-control.v1",
        "compiler": "5.9.3",
        "control_compiler": "5.9.3",
        "notes": [
            "Q3: one 5.9.3 control per workspace that fails under 7.0.2 in tests-ts7.json.",
            "Each control ran back to back with its 7.0.2 rerun under heavy-run.sh at p2.",
        ],
        "rows": [controls[workspace] for workspace in sorted(controls)],
    }
    (EVIDENCE / "tests-control.json").write_text(
        json.dumps(control_record, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(f"TEST_CONTROL_ROWS={len(control_record['rows'])}")

    rows: list[dict[str, Any]] = []
    messages_cache: dict[str, dict[tuple[str, int, str], str]] = {}
    for workspace, trial_row in trial_types.items():
        control_row = control_types.get(workspace)
        name, cause = _tr4_expected_class("types", control_row, trial_row)
        trial_set = _triple_set(trial_row)
        control_set = _triple_set(control_row)
        diff = [list(item) for item in sorted(trial_set - control_set)]
        if name == "regression":
            if workspace not in messages_cache:
                messages_cache[workspace] = diagnostic_messages(ROLE_ROOT / trial_row["log"])
            cause_class, reason = type_cause(workspace, diff, messages_cache[workspace])
        elif name == "invalid-measurement":
            cause_class, reason = "", cause or "invalid control for this workspace"
        elif name == "pre-existing":
            cause_class, reason = "", "failing triples match the 5.9.3 control exactly"
        else:
            cause_class, reason = "", "no new diagnostic triple under 7.0.2"
        baseline_ref = (
            f"compiler-baseline.json#ts59_workspace_baseline.failures:{workspace}"
            if workspace in baseline
            else "control-only"
        )
        rows.append(
            {
                "workspace": workspace,
                "kind": "types",
                "class": name,
                "cause_class": cause_class,
                "trial_compiler": trial_row.get("compiler", "7.0.2"),
                "control_ref": str(control_row.get("log", "")) if control_row else "",
                "trial_ref": trial_row.get("log", ""),
                "baseline_ref": baseline_ref,
                "diff": diff,
                "reason": reason,
            }
        )

    for workspace, trial_row in test_trial.items():
        control_row = controls.get(workspace)
        rerun_row = reruns.get(workspace)
        flake: str | None = None
        if rerun_row is not None and control_row is not None:
            new_rerun = _pair_set(rerun_row) - _pair_set(control_row)
            flake = "pass" if not new_rerun else "fail"
        name, cause = _tr4_expected_class("tests", control_row, trial_row, flake)
        trial_set = _pair_set(trial_row)
        control_set = _pair_set(control_row)
        diff = [list(item) for item in sorted(trial_set - control_set)]
        if name == "regression":
            logs = [ROLE_ROOT / trial_row["log"]]
            if rerun_row:
                logs.append(ROLE_ROOT / rerun_row["log"])
            cause_class, reason = test_cause(workspace, diff, logs)
        elif name == "flaky":
            cause_class, reason = "", "a new failing pair passed on the flake rerun"
        elif name == "invalid-measurement":
            cause_class, reason = "", cause or "no 5.9.3 control row under Q3"
        elif name == "pre-existing":
            cause_class, reason = "", "failing pairs match the 5.9.3 control exactly"
        else:
            cause_class, reason = "", "trial row passes with no new failing pair"
        row: dict[str, Any] = {
            "workspace": workspace,
            "kind": "tests",
            "class": name,
            "cause_class": cause_class,
            "trial_compiler": tests.get("compiler", "7.0.2"),
            "control_ref": str(control_row.get("log", "")) if control_row else "",
            "trial_ref": trial_row.get("log", ""),
            "baseline_ref": (
                f"compiler-baseline.json#ts59_workspace_baseline.failures:{workspace}"
                if workspace in baseline
                else "control-only"
            ),
            "diff": diff,
            "reason": reason,
        }
        if flake is not None:
            row["flake"] = flake
        if rerun_row is not None:
            row["rerun_log"] = rerun_row.get("log", "")
        rows.append(row)

    from collections import Counter

    counts = Counter(row["class"] for row in rows)
    summary: dict[str, Any] = {
        "rows": len(rows),
        "regression": counts.get("regression", 0),
        "pre-existing": counts.get("pre-existing", 0),
        "improved": counts.get("improved", 0),
        "unchanged-pass": counts.get("unchanged-pass", 0),
        "flaky": counts.get("flaky", 0),
        "invalid": [
            {
                "workspace": row["workspace"],
                "kind": row["kind"],
                "reason": row["reason"],
            }
            for row in rows
            if row["class"] == "invalid-measurement"
        ],
    }
    summary["verdict"] = verdict(rows)
    record = {
        "schema_version": "phase3-regressions.v1",
        "phase_base_sha": "7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e",
        "role_base_sha": "d2ad67d01177f0915fcdc178ece1723085688961",
        "trial_compiler": tests.get("compiler", "7.0.2"),
        "control_compiler": "5.9.3",
        "notes": [
            "The 5.9.3 type-check controls live in typecheck-ts7.json#control_rows (PM deviation 2026-11-28 16:32).",
            "tests-control.json holds one 5.9.3 row for each 7.0.2 test failure (Q3).",
            "A passing test workspace has no control row under Q3, so the recompute marks it invalid-measurement.",
            "Cause classes come from diagnostic text and failing test text, not from a bare count.",
        ],
        "rows": rows,
        "summary": summary,
        "gates": gates,
    }
    (EVIDENCE / "regressions.json").write_text(
        json.dumps(record, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(f"ROWS={len(rows)}")
    for key in ("regression", "pre-existing", "improved", "unchanged-pass", "flaky"):
        print(f"{key.upper()}={summary[key]}")
    print(f"INVALID={len(summary['invalid'])}")
    print(f"VERDICT={summary['verdict']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
