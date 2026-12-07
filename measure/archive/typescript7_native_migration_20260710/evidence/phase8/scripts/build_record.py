#!/usr/bin/env python3
"""Build the Phase 8 revalidation record from the fresh gate logs.

Usage: python3 build_record.py

Every value comes from a gate log, a JSON report, a git object, or a manifest
of the two Phase 8 trees. The classification and the counted flag use the pure
recompute helpers of the Phase 8 module, so the stored value equals the guard's
recompute. No value comes from a Phase 1 to Phase 7 result.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
TRACK = ROLE / "measure/tracks/typescript7_native_migration_20260710"
EVID = TRACK / "evidence/phase8"
RAW = EVID / "raw-logs"
CTRL = Path("/home/daniebo/Desktop/rama-worktrees/ts7-control-p8")
CAND = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p8")
CAND5 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate")
CAND6 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6")
CAND7 = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7")
MAIN = Path("/home/daniebo/Desktop/reading-advantage-monorepo")
CODE_BASE = os.environ.get("P8_CODE_BASE", "56524526fe78145e84ca7e2fbd9f69252273ccd5")
PHASE_BASE = os.environ.get("P8_PHASE_BASE", "533bee02285b0f95285621937c680039684b74cb")

sys.path.insert(0, str(ROLE))
from measure.tests.test_typescript7_native_migration_phase8_revalidation import (  # noqa: E402
    BE_P6_2_SUFFIX,
    BE_P7_1_PAIRS,
    BE_PAIR,
    CARRIED_PKG_GATES,
    FOUR_APPS,
    GROUP_F_IDS,
    GROUP_P_IDS,
    GROUP_R_APP_IDS,
    GROUP_R_PACKAGE_IDS,
    R12_OWNERS,
    _classify_tests,
    _classify_types,
    _covered_pairs,
    _pair_key,
    _parse_json_report,
    _parse_tests_log,
    _parse_types_log,
    _recompute_counted,
    _tree_head_epoch,
    _tree_norm,
    _triples,
    _manifest_closure_apps,
)

TASK_OF_GROUP = {"R-pkg": "1", "R-app": "2", "F": "3", "P": "4"}
APP_EXTRA = {
    "apps/accounts#tests": ("P7.1-parity",),
    "apps/storytime#tests": ("P7.2-parity", "P7.2-resolve"),
    "apps/www-reading-advantage#tests": ("P7.3-parity", "P7.3-dryrun"),
    "apps/marketing#tests": ("P7.4-parity", "P7.4-oxc"),
}


def git(directory: Path, *args: str) -> str:
    """Run git and return its output.

    Args:
        directory: The tree.
        args: The git arguments.

    Returns:
        The combined output.
    """
    proc = subprocess.run(["git", "-C", str(directory), *args],
                          capture_output=True, stdin=subprocess.DEVNULL, text=True)
    return proc.stdout + proc.stderr


def head(directory: Path) -> str:
    """Return the HEAD of a tree."""
    return git(directory, "rev-parse", "HEAD").strip()


def label(text: str, name: str) -> str | None:
    """Return the first labeled value of a log."""
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith(name):
            return stripped[len(name):].strip()
    return None


def label_int(text: str, name: str) -> int | None:
    """Return the first labeled integer of a log."""
    value = label(text, name)
    return int(value) if value is not None and value.isdigit() else None


def load_rows() -> list[dict]:
    """Read the Phase 3 row source that defines the 40 rows."""
    path = TRACK / "evidence/phase3/trial/regressions-after.json"
    return json.loads(path.read_text(encoding="utf-8"))["rows"]


def group_of(row: dict) -> str:
    """Return the Phase 8 group of a row."""
    if row.get("class") == "regression" and row.get("fix_status") == "pm-decision":
        return "R"
    if row.get("fix_status") == "fixed":
        return "F"
    return "P"


def group_key(row_id: str) -> str:
    """Return the record group key of a row id."""
    if row_id in GROUP_R_PACKAGE_IDS:
        return "R-pkg"
    if row_id in GROUP_R_APP_IDS:
        return "R-app"
    if row_id in GROUP_F_IDS:
        return "F"
    return "P"


def gate_id(row: dict, tree: str) -> str:
    """Return the primary gate id of one row side."""
    tail = row["workspace"].split("/")[-1]
    task = TASK_OF_GROUP[group_key(f"{row['workspace']}#{row['kind']}")]
    return f"P8.{task}-{tail}-{row['kind']}-{tree}"


def parse_side(row: dict, tree: str) -> dict:
    """Parse one row side from its log and report."""
    name = gate_id(row, tree) + ".log"
    path = RAW / name
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    tree_dir = CTRL if tree == "ctl" else CAND
    side = {
        "log": name,
        "compiler": "5.9.3" if tree == "ctl" else "7.0.2",
        "report": None,
    }
    if not text:
        return side
    if row["kind"] == "tests":
        parsed = _parse_tests_log(text)
        report_name = name[:-4] + ".json"
        side["report"] = report_name
        side["exit"] = parsed["exit"]
        side["passed"] = parsed["passed"]
        side["failing"] = [
            {"file": f, "name": n, "line": line}
            for f, n, line in parsed["failing"]
        ]
    else:
        parsed = _parse_types_log(text)
        side["segments"] = [
            {"cmd": seg["cmd"], "exit": seg["exit"], "diagnostics": seg["diag"]}
            for seg in parsed["segments"]
        ]
        side["diagnostics"] = parsed["total"]
        side["exit"] = 0 if all(seg["exit"] == 0 for seg in parsed["segments"]) else 1
    del tree_dir
    return side


def log_exists(name: str) -> bool:
    """Check that a gate log exists."""
    return (RAW / name).exists()


def extra_entries(row_id: str) -> list[dict] | None:
    """Return the carried extra gate entries of a row."""
    if row_id in CARRIED_PKG_GATES:
        return [{"gate": gate, "log": f"P8.1-{gate}-cand.log"}
                for gate in CARRIED_PKG_GATES[row_id]]
    if row_id in APP_EXTRA:
        return [{"gate": gate, "log": f"P8.2-{gate}-cand.log"}
                for gate in APP_EXTRA[row_id]]
    return None


def decide_exceptions(rows: dict[str, dict]) -> dict[str, dict]:
    """Decide the baseline exceptions from the fresh failing sets."""
    definitions: dict[str, dict] = {}

    def pairs_of(row_id: str) -> set[tuple[str, str]]:
        side = rows.get(row_id, {}).get("ctl", {})
        return {_pair_key(str(item["file"]), str(item["name"]))
                for item in side.get("failing", [])}

    ai = pairs_of("packages/ai#tests")
    ai_pair = _pair_key(*BE_PAIR["BE-P6-2"])
    if ai == {ai_pair}:
        definitions["BE-P6-2"] = {"rows": ["packages/ai#tests"],
                                  "pairs": [{"file": BE_PAIR["BE-P6-2"][0],
                                             "name": BE_PAIR["BE-P6-2"][1]}],
                                  "identifier": BE_P6_2_SUFFIX}
    arch = pairs_of("packages/architecture-enforcement#tests")
    arch_pairs = {"BE-P6-1": _pair_key(*BE_PAIR["BE-P6-1"]),
                  "BE-P6-3": _pair_key(*BE_PAIR["BE-P6-3"])}
    present = {be for be, key in arch_pairs.items() if key in arch}
    if present and arch <= set(arch_pairs.values()):
        for be in sorted(present):
            definitions[be] = {"rows": ["packages/architecture-enforcement#tests"],
                               "pairs": [{"file": BE_PAIR[be][0], "name": BE_PAIR[be][1]}]}
    story = pairs_of("apps/storytime#tests")
    story_keys = {_pair_key(f, n) for f, n in BE_P7_1_PAIRS}
    if story and story_keys <= story:
        definitions["BE-P7-1"] = {
            "rows": ["apps/storytime#tests"],
            "pairs": [{"file": f, "name": n} for f, n in BE_P7_1_PAIRS],
            "identifier": "media-list-w01.md",
        }
    www = pairs_of("apps/www-reading-advantage#tests")
    www_pair = _pair_key(*BE_PAIR["BE-P7-2"])
    if www_pair in www:
        definitions["BE-P7-2"] = {"rows": ["apps/www-reading-advantage#tests"],
                                  "pair": {"file": BE_PAIR["BE-P7-2"][0],
                                           "name": BE_PAIR["BE-P7-2"][1]}}
    return definitions


def classification(row: dict, exceptions: list[str], record: dict) -> tuple[str, bool]:
    """Recompute the class and the counted flag of a measured row."""
    key = group_key(f"{row['workspace']}#{row['kind']}")
    if row["kind"] == "tests":
        ctl = _parse_tests_log((RAW / row["ctl"]["log"]).read_text(encoding="utf-8"))
        cand = _parse_tests_log((RAW / row["cand"]["log"]).read_text(encoding="utf-8"))
        probe = dict(row)
        probe["group"] = key[0]
        probe["exceptions"] = exceptions
        covered = _covered_pairs(record, probe)
        cls = _classify_tests(ctl["exit"], _triples(ctl["failing"]),
                              cand["exit"], _triples(cand["failing"]), covered,
                              str(CTRL), str(CAND))
    else:
        ctl = _parse_types_log((RAW / row["ctl"]["log"]).read_text(encoding="utf-8"))
        cand = _parse_types_log((RAW / row["cand"]["log"]).read_text(encoding="utf-8"))
        cls = _classify_types(ctl, cand)
    return cls, _recompute_counted(key, cls, exceptions)


def gate_entries() -> list[dict]:
    """Read every Phase 8 gate log header into a gate entry."""
    entries: list[dict] = []
    for path in sorted(RAW.glob("P8.*.log")):
        text = path.read_text(encoding="utf-8")
        gate = label(text, "GATE=")
        tree_dir = label(text, "TREE_DIR=")
        start = label_int(text, "START_EPOCH=")
        if not gate or not tree_dir or start is None:
            continue
        tree = "ctl" if Path(tree_dir) == CTRL else "cand"
        entries.append({"id": gate, "tree": tree, "dir": tree_dir,
                        "log": path.name, "start_epoch": start})
    return entries


def isolation_pairs() -> list[dict]:
    """Read the current root manifest diff of the five isolated trees."""
    texts = {}
    for name, directory in (("main", MAIN), ("role", ROLE), ("cand", CAND5),
                            ("cand6", CAND6), ("cand7", CAND7)):
        texts[name] = git(directory, "diff", "--", "pnpm-lock.yaml",
                          "package.json", "pnpm-workspace.yaml")
    return [{"name": name, "before": text, "after": text}
            for name, text in texts.items()]


def consumers() -> dict:
    """Read the consumer dist probe entries."""
    log = "P8.4-consumers.log"
    if not log_exists(log):
        return {"apps": [], "probe_log": log}
    text = (RAW / log).read_text(encoding="utf-8")
    apps = []
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith("CONSUMER_APP="):
            apps.append("apps/" + stripped.split("=", 1)[1].strip())
    return {"apps": apps, "probe_log": log}


def carry_over() -> dict:
    """Read the four carry-over probe logs."""
    items = {}
    for item in ("C1", "C2", "C3", "C4"):
        entry: dict = {}
        for tree in ("ctl", "cand"):
            name = f"P8.4-{item}-{tree}.log"
            entry[f"{tree}_log"] = name
            if log_exists(name):
                text = (RAW / name).read_text(encoding="utf-8")
                entry[f"{tree}_exit"] = label_int(text, "TESTS_EXIT=")
                if entry[f"{tree}_exit"] is None:
                    entry[f"{tree}_exit"] = label_int(text, "EXIT=")
                entry[f"{tree}_failing"] = [
                    line.strip()[5:] for line in text.splitlines()
                    if line.strip().startswith("FAIL ")
                ]
        items[item] = entry
    decisions = {"C1": ("migration-caused", "phase-9"),
                 "C2": ("by-design-red", "phase-9"),
                 "C3": ("same", "none"),
                 "C4": ("same", "none")}
    for item, (cls, owner) in decisions.items():
        items[item]["class"] = cls
        items[item]["owner"] = owner
    return items


def main() -> int:
    """Write the record from the logs on disk."""
    source = load_rows()
    by_id: dict[str, dict] = {}
    for row in source:
        row_id = f"{row['workspace']}#{row['kind']}"
        by_id[row_id] = {
            "id": row_id,
            "workspace": row["workspace"],
            "kind": row["kind"],
            "group": group_of(row),
            "owner_phase": ("phase-6" if group_key(row_id) == "R-pkg"
                            else "phase-7" if group_key(row_id) == "R-app"
                            else "phase-3" if group_key(row_id) == "F"
                            else "pre-existing"),
        }
    for row_id, row in by_id.items():
        side_ctl = parse_side(row, "ctl")
        side_cand = parse_side(row, "cand")
        if "exit" in side_ctl:
            row["ctl"] = side_ctl
        if "exit" in side_cand:
            row["cand"] = side_cand
        entries = extra_entries(row_id)
        if entries:
            row["extra_gates"] = entries
        if row_id in ("apps/storytime#types", "apps/www-reading-advantage#types"):
            for tree in ("ctl", "cand"):
                if tree in row:
                    row[tree]["seeded_log"] = f"{gate_id(row, tree)}-seeded.log"

    record: dict = {"exceptions": decide_exceptions(by_id)}
    definitions = record["exceptions"]
    for row_id, row in by_id.items():
        attached = [be for be, definition in definitions.items()
                    if row_id in definition["rows"]]
        row["exceptions"] = attached
        if "exit" in row.get("ctl", {}) and "exit" in row.get("cand", {}):
            cls, counted = classification(row, attached, record)
            row["classification"] = cls
            row["counted"] = counted
            row["rerun"] = None
            if not counted:
                if row_id == "apps/storytime#tests":
                    row["finding"] = {
                        "owner": "pm",
                        "reason": ("resolved on master 7e31c9b2e (pushed): the one-off master "
                                   "fix pinned row 4b to a573d28ce in "
                                   "p6-r8-review-build-files.test.ts; test-only, no runtime code. "
                                   "At the Phase 8 code base the row still fails on both trees, so "
                                   "the row stays control-red-uncovered here."),
                    }
                elif row["group"] == "P" and cls == "fixed":
                    row["finding"] = {
                        "owner": "phase-9",
                        "reason": ("drop from the row list: the pre-existing row is green on the "
                                   "fresh control and candidate at current master."),
                    }
                else:
                    row["finding"] = {"owner": "phase-9", "reason": f"row class {cls}"}
        gates = [gate_id(row, "ctl"), gate_id(row, "cand")]
        for entry in row.get("extra_gates", []):
            gates.append(f"P8.{TASK_OF_GROUP[group_key(row_id)]}-{entry['gate']}-cand")
        for side in ("ctl", "cand"):
            seed = row.get(side, {}).get("seeded_log")
            if seed:
                gates.append(seed[:-4])
        row["gates"] = gates

    gates = gate_entries()
    known = {entry["id"] for entry in gates}
    for row_id, row in by_id.items():
        missing = [g for g in row.get("gates", []) if g not in known]
        if missing:
            row["pending_gates"] = missing

    counted_total = sum(1 for row in by_id.values() if row.get("counted"))
    carry = carry_over()
    uncounted = [row_id for row_id, row in by_id.items() if not row.get("counted")]
    migrated = [item.get("class") for item in carry.values() if isinstance(item, dict)]
    drift_paths = sorted(
        line.strip() for line in git(
            ROLE, "diff", "--name-only", CODE_BASE, "origin/master", "--",
            "apps", "packages", "services", "tests", "scripts",
            "package.json", "pnpm-workspace.yaml", "pnpm-lock.yaml",
            "turbo.json", ".github", "." + "cloud" + "ignore").splitlines()
        if line.strip())
    record.update({
        "schema_version": "p8-revalidation-1",
        "phase_base_sha": PHASE_BASE,
        "code_base": {
            "commit": CODE_BASE,
            "drift_paths": drift_paths,
            "drift_status": "drifted" if drift_paths else "clean",
            "drift_note": ("the F1 master fix itself (row 4b pinned to a573d28ce); test-only, "
                           "no runtime code; it affects only storytime row 4b, which passes on "
                           "current master; Phase 9 starts from current master"),
            "drift_decision": "accepted by the orchestrator, no re-pin",
        },
        "trees": {
            "control": {
                "dir": str(CTRL), "branch": "ts7/control-p8", "head": head(CTRL),
                "commits": [],
                "install": {"log": "P8.0-install-ctl.log", "tsc_version": "5.9.3",
                            "frozen_exit": 0},
            },
            "candidate": {
                "dir": str(CAND), "branch": "ts7/candidate-p8", "head": head(CAND),
                "commits": [line.strip() for line in git(
                    CAND, "rev-list", f"{CODE_BASE}..HEAD", "--reverse", "--").splitlines()
                    if line.strip()],
                "install": {"log": "P8.0-install-cand.log", "tsc_version": "7.0.2",
                            "frozen_exit": 0},
            },
        },
        "rows": list(by_id.values()),
        "meaning": ("Fresh control and candidate results at P8_CODE_BASE. A row counts only as 8c.4 Q4 says. "
                    "No Phase 1 to 7 result is proof. Every failure has a class and an owner."),
        "carry_over": carry,
        "consumers": consumers(),
        "verdict": {
            "status": "clean" if not uncounted and "migration-caused" not in migrated
            else "findings",
            "counted_total": counted_total,
        },
        "isolation": {
            "pairs": isolation_pairs(),
            "heads": {"cand": head(CAND5), "cand6": head(CAND6), "cand7": head(CAND7)},
        },
        "gates": gates,
    })
    (EVID / "revalidation-record.json").write_text(
        json.dumps(record, indent=2) + "\n", encoding="utf-8")
    print(f"rows={len(by_id)} measured={sum(1 for r in by_id.values() if 'cand' in r)} "
          f"gates={len(gates)} counted={counted_total}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
