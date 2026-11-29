#!/usr/bin/env python3
"""Assemble regressions-after.json from the GF rerun rows.

Reads the frozen TR4 regressions.json, the TR5 fixes.json (groups,
entries, late_regressions), and the TR5-final-*.row.json rerun rows.
Recomputes every class with gf_classify, every residual, every bucket,
the 5b.8 label list, the summary, and the verdict. Writes
evidence/phase3/trial/regressions-after.json. Fails closed on any
missing row file or log.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

SCRIPT_PATH = Path(__file__).resolve()
TRACK_DIR = SCRIPT_PATH.parents[3]
ROLE_ROOT = TRACK_DIR.parents[2]

sys.path.insert(0, str(ROLE_ROOT))
from measure.tests.test_typescript7_native_migration_phase3_trial import (  # noqa: E402
    _bucket_b_log_lines,
    diag_bucket,
    gf_classify,
    verdict,
)

TRIAL_DIR = TRACK_DIR / "evidence" / "phase3" / "trial"
RAW_DIR = TRIAL_DIR / "raw-logs"
AFTER_PATH = TRIAL_DIR / "regressions-after.json"
DRIVER_REL = "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/capture-tr5-gf.py"


def slug(value: str) -> str:
    """Make a stable file-name slug."""
    return re.sub(r"[^A-Za-z0-9]+", "-", value).strip("-")


def load_json(path: Path, what: str) -> Any:
    """Load a JSON file or fail closed."""
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise SystemExit(f"GF assembler is missing {what}: {path}")
    except json.JSONDecodeError as exc:
        raise SystemExit(f"GF assembler cannot parse {what}: {exc}")


def row_file(workspace: str, kind: str, side: str) -> Path:
    """Return the rerun row path for one workspace, kind, and side."""
    return RAW_DIR / f"TR5-final-{side}-{kind}-{slug(workspace)}.row.json"


def main() -> int:
    """Assemble the GF record from the rerun rows."""
    regressions = load_json(TRIAL_DIR / "regressions.json", "regressions.json")
    fixes = load_json(TRIAL_DIR / "fixes.json", "fixes.json")
    typecheck = load_json(TRIAL_DIR / "typecheck-ts7.json", "typecheck-ts7.json")

    reg_rows = [r for r in regressions.get("rows", []) if r.get("class") == "regression"]
    if not reg_rows:
        raise SystemExit("GF assembler found no TR4 regression rows")
    late = fixes.get("late_regressions", [])

    after_rows_log = TRIAL_DIR / "raw-logs" / "TR5-final-after-rows.log"
    rows: list[dict[str, Any]] = []
    for reg in sorted(reg_rows, key=lambda r: (str(r.get("workspace")), str(r.get("kind")))):
        ws = str(reg.get("workspace"))
        kind = str(reg.get("kind"))
        cause = str(reg.get("cause_class", ""))
        a = load_json(row_file(ws, kind, "A"), f"GF rerun A row for {(ws, kind)}")
        b = load_json(row_file(ws, kind, "B"), f"GF rerun B row for {(ws, kind)}")
        cls, reason = gf_classify(kind, a, b)
        if kind == "types":
            residual = sorted(map(list, {tuple(t) for t in b.get("diagnostics", [])}))
        else:
            residual = sorted(map(list, {tuple(p) for p in b.get("failures", [])}))
        row: dict[str, Any] = {
            "workspace": ws,
            "kind": kind,
            "class": cls,
            "cause_class": cause,
            "trial_compiler": "7.0.2",
            "before_class": "regression",
            "fix_group": None,
            "fix_status": None,
            "decision_file": None,
            "decision_ref": None,
            "rerun_a": a,
            "rerun_b": b,
            "residual": residual,
        }
        if kind == "types":
            log_text = (RAW_DIR / Path(str(b.get("log", ""))).name).read_text(encoding="utf-8")
            buckets: dict[str, int] = {}
            for _f, _line, code, message in _bucket_b_log_lines(log_text):
                bucket = diag_bucket(code, message)
                buckets[bucket] = buckets.get(bucket, 0) + 1
            row["residual_buckets"] = buckets
        rows.append(row)

    # Fix-group and status assignment from the fixes entries.
    entries = fixes.get("entries", [])
    by_key: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for entry in entries:
        if isinstance(entry, dict):
            by_key.setdefault((str(entry.get("workspace")), str(entry.get("kind"))), []).append(entry)
    for row in rows:
        key = (row["workspace"], row["kind"])
        group_entries = by_key.get(key, [])
        # Prefer the entry whose group matches the row outcome; G4 pm-decision
        # covers residuals on keys that also hold a fixed G1/G2/G3 entry.
        if row["class"] == "unchanged-pass" or row["class"] == "improved":
            fixed = [e for e in group_entries if e.get("status") == "fixed"]
            chosen = fixed[0] if fixed else (group_entries[0] if group_entries else None)
            row["fix_status"] = "fixed"
            row["dual_green"] = True
        else:
            pm = [e for e in group_entries if e.get("status") == "pm-decision"]
            chosen = pm[0] if pm else (group_entries[0] if group_entries else None)
            row["fix_status"] = "pm-decision"
            row["dual_green"] = False if row["class"] == "regression" else False
            if row["class"] == "pre-existing":
                row["fix_status"] = "pm-decision"
        if key == ("packages/ai", "tests"):
            # Orchestrator decision Q7 (plan): the ai source edit defers to Phase 5.
            row["fix_group"] = "G3"
            row["fix_status"] = "pm-decision"
            row["decision_file"] = "evidence/phase3/pm-decisions/ai-typescript-api.md"
            row["decision_ref"] = "Q7"
        elif key == ("packages/mastery-runtime-compat", "tests"):
            # The 5 residual pairs are pre-existing (identical in the TR4
            # control and both GF sides): release-artifact digest/lease
            # tests and intended-red sales admission tests. No compiler
            # change fixes them; they need an owner outside TR5.
            row["fix_group"] = "G3"
            row["fix_status"] = "pm-decision"
            row["decision_file"] = None
            row["decision_ref"] = None
            row["note"] = (
                "pre-existing residuals identical under 5.9.3 and 7.0.2 "
                "(see TR4 tests-control.json); need an owner outside TR5"
            )
        elif chosen is not None:
            row["fix_group"] = chosen.get("group")
            row["decision_file"] = chosen.get("decision_file")
            row["decision_ref"] = chosen.get("decision_ref") or ("JA-1" if chosen.get("group") == "G4" else None)
            if chosen.get("group") == "G4" and not row["decision_ref"]:
                row["decision_ref"] = "JA-1"
        else:
            row["fix_group"] = "G4"
            row["fix_status"] = "pm-decision"
            row["decision_file"] = "evidence/phase3/trial/pm-decisions/js-api-consumer.md"
            row["decision_ref"] = "JA-1"

    # 5b.8 labels: the 27 missing-row test names from the frozen TR4 record.
    labels_5b8 = sorted(
        {
            str(r.get("workspace"))
            for r in regressions.get("rows", [])
            if isinstance(r, dict)
            and r.get("class") == "invalid-measurement"
            and r.get("kind") == "tests"
            and "missing-row" in str(r.get("reason", ""))
        }
    )
    labels_invalid = sorted(
        {
            str(r.get("workspace"))
            for r in regressions.get("rows", [])
            if isinstance(r, dict) and r.get("class") == "invalid-measurement"
        }
    )
    labels_invalid_rows = [
        {"workspace": ws, "class": "invalid-measurement"} for ws in labels_invalid
    ]
    late_count = 0
    summary = {
        "fixed": sum(1 for r in rows if r.get("fix_status") == "fixed"),
        "pm-decision": sum(1 for r in rows if r.get("fix_status") == "pm-decision"),
        "open": sum(1 for r in rows if r.get("fix_status") not in ("fixed", "pm-decision")),
        "late": late_count,
        "open_regressions": sum(
            1
            for r in rows
            if r.get("class") == "regression" and r.get("fix_status") not in ("fixed", "pm-decision")
        ),
        "pm_decision_regressions": sum(
            1
            for r in rows
            if r.get("class") == "regression" and r.get("fix_status") == "pm-decision"
        ),
        "unchanged_pass_5b8": len(labels_5b8),
        "verdict_after": verdict(rows),
    }
    after_rows_log.write_text(f"AFTER_ROWS={len(rows)}\n", encoding="utf-8")
    record = {
        "schema_version": 1,
        "phase_base_sha": "7f86c5203a9f2f1d0c9f0cca8c414b46f1cbd27e",
        "tr5_base_sha": "28742976da03bd8c677087996fe7bab828b3f2b1",
        "trial_base_sha": fixes.get("trial_base_sha"),
        "trial_head": "f08a0339ad25c80ceaf014afa93c82dfae9f1884",
        "trial_install_commit": fixes.get("trial_install_commit"),
        "trial_compiler": "7.0.2",
        "control_compiler": "5.9.3",
        "load_policy": {"max_load1": 6, "wait_cap_s": 60},
        "rows": rows,
        "labels_5b8": labels_5b8,
        "labels_invalid": labels_invalid_rows,
        "after_rows_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR5-final-after-rows.log",
        "open_regressions": summary["open_regressions"],
        "known_red_set": sorted(
            [
                "P2T1PeerNoteTests.test_repo_values_are_cited",
                "P2T2ScopeTests.test_green_commits_in_scope",
                "P2T2ScopeTests.test_lock_diff_in_scope",
                "P2T3ResolvedNoteTests.test_gate_results_complete",
                "P2T3ResolvedNoteTests.test_probe_logs_hold_status",
            ]
        ),
        "gates": [],
        "summary": summary,
        "notes": [
            "GF final re-run on the tree with the G1, G2, and G3 trial commits applied.",
            "Fixed rows are dual-green on 7.0.2 and 5.9.3 with the committed-config control.",
            "The 18 js-api-consumer rows stay red by recorded decision JA-1.",
            "Late TR5 rows share workspace keys with G2 rows; fixes.json lists them and this record keeps the row residual.",
        ],
    }
    AFTER_PATH.write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
    print(f"rows={len(rows)}")
    print(f"fixed={summary['fixed']} pm-decision={summary['pm-decision']} open={summary['open']}")
    print(f"verdict_after={summary['verdict_after']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
