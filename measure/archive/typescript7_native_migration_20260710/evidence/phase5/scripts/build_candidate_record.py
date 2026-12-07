#!/usr/bin/env python3
"""Build the Phase 5 Task 2 records from real runs.

Run from the repository root of the role worktree:

    P5_PHASE_BASE=<sha> P5_CAND_DIR=<candidate dir> python3 -I \
      measure/tracks/typescript7_native_migration_20260710/evidence/phase5/scripts/build_candidate_record.py

The script reads the candidate tree, the gate logs, and the probe logs. It writes
`candidate-record.json`, `candidate-gates.json`, `patches/P5-candidate.patch`, the compact test
lists `raw-logs/N<k>-candidate-tests.json`, and the resolution log `raw-logs/K2-resolution.log`.
It never invents a result. A value that the logs or the tree do not give stops the script, and a
gate that failed is written with its real exit code.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[6]
sys.path.insert(0, str(REPO))
from measure.tests import test_typescript7_native_migration_phase5_tooling as m  # noqa: E402

EVID_REL = m.EVIDENCE_REL
EVID = REPO / EVID_REL
LOGS = EVID / "raw-logs"
CAND = Path(os.environ["P5_CAND_DIR"]).resolve()
JSON_DIR = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe/json")
PHASE_BASE = os.environ["P5_PHASE_BASE"]
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"
GATE_SH = EVID / "scripts" / "gate.sh"
NJOB_SH = EVID / "scripts" / "n-job.sh"


def rel(path: Path) -> str:
    """Return a repository relative path string."""
    return str(path.relative_to(REPO))


def label(text: str, name: str) -> str:
    """Read a labeled value from a log, or stop."""
    value = m._labeled_line_value(text, name)
    if value is None:
        raise SystemExit(f"log has no {name} line")
    return value


def git(arguments: list[str]) -> str:
    """Run git in the candidate tree and return its output, or stop."""
    proc = subprocess.run(["git", "-C", str(CAND)] + arguments, capture_output=True, text=True, timeout=120)
    if proc.returncode != 0:
        raise SystemExit(f"git {' '.join(arguments)} failed: {proc.stderr}")
    return proc.stdout


def lock_entry_flags(lock_text: str, key: str) -> tuple[bool, bool]:
    """Read the install-script flag and the binary flag of one `packages:` entry.

    Args:
        lock_text: The lockfile text.
        key: The package key as the test helper reads it.

    Returns:
        A pair: requiresBuild and hasBin.
    """
    section = m.lock_section(lock_text, "packages")
    lines = section.splitlines()
    start = None
    for index, line in enumerate(lines):
        if line == f"  {key}:":
            start = index
            break
    if start is None:
        raise SystemExit(f"lock key not found: {key}")
    body: list[str] = []
    for line in lines[start + 1 :]:
        if re.match(r"^  \S", line):
            break
        body.append(line)
    text = "\n".join(body)
    return ("requiresBuild: true" in text, "hasBin: true" in text)


def main() -> None:
    """Write the records."""
    decisions = json.loads((EVID / "tool-decisions.json").read_text(encoding="utf-8"))
    chosen = decisions["ts7_chosen"]
    commit = git(["rev-parse", "HEAD"]).strip()
    branch = git(["rev-parse", "--abbrev-ref", "HEAD"]).strip()
    if git(["status", "--porcelain"]).strip():
        raise SystemExit("the candidate tree has uncommitted changes")

    # Patch: the one candidate commit.
    patch_dir = EVID / "patches"
    patch_dir.mkdir(parents=True, exist_ok=True)
    patch_text = git(["diff", "HEAD~1", "HEAD"])
    (patch_dir / "P5-candidate.patch").write_text(patch_text, encoding="utf-8")

    # Install log.
    install_log = LOGS / "K1-install.log"
    install_text = install_log.read_text(encoding="utf-8")
    first_exit = int(label(install_text, "FIRST_EXIT="))
    frozen_exit = int(label(install_text, "FROZEN_EXIT="))
    node_version = label(install_text, "NODE_VERSION=")

    # CLI logs.
    cli_candidate = LOGS / "K3-candidate-cli.log"
    cli_control = LOGS / "K3-control-cli.log"
    show_config_exit = int(label(cli_candidate.read_text(encoding="utf-8"), "SHOW_CONFIG_EXIT="))

    # Lock scan.
    base_lock = subprocess.run(
        ["git", "-C", str(REPO), "show", f"{PHASE_BASE}:pnpm-lock.yaml"], capture_output=True, text=True, timeout=120
    ).stdout
    cand_lock = (CAND / "pnpm-lock.yaml").read_text(encoding="utf-8")
    base_keys = m._lock_package_keys(base_lock)
    cand_keys = m._lock_package_keys(cand_lock)
    added = sorted(cand_keys - base_keys)
    removed = sorted(base_keys - cand_keys)
    flagged = []
    for key in added:
        install_script, binary = lock_entry_flags(cand_lock, key)
        flagged.append({"key": key, "install_script": install_script, "binary": binary})
    scan_log = LOGS / "K1-lock-scan.log"
    scan_lines = [
        "GATE=K1-lock-scan",
        f"REPLAY_EXIT={frozen_exit}",
        f"BASE_KEYS={len(base_keys)}",
        f"CANDIDATE_KEYS={len(cand_keys)}",
        f"ADDED_KEYS={len(added)}",
        f"REMOVED_KEYS={len(removed)}",
        f"ADDED_WITH_INSTALL_SCRIPT={len([f for f in flagged if f['install_script']])}",
        f"ADDED_WITH_BINARY={len([f for f in flagged if f['binary']])}",
    ]
    scan_lines += [f"ADDED {f['key']} install_script={f['install_script']} binary={f['binary']}" for f in flagged]
    scan_lines += [f"REMOVED {key}" for key in removed]
    scan_log.write_text("\n".join(scan_lines) + "\n", encoding="utf-8")

    # Resolution proofs, run with the helper of the test module (a node subprocess for each scope).
    required = m._resolution_required_scopes(decisions)
    resolution = []
    res_lines = ["GATE=K2-resolution", f"TREE_DIR={CAND}"]
    for tool, scope in required:
        row = m._row_by_tool(decisions, tool)
        pin = row["pin"]
        mechanism = pin["mechanism"]
        specifier = "typescript5" if mechanism == "alias-dependency" else "typescript"
        package_dir = m._scope_package_dir(CAND, scope)
        if package_dir is None:
            raise SystemExit(f"no package dir for scope {scope}")
        facts = m._node_resolve(package_dir, specifier)
        version = facts.get("version") if facts else None
        res_lines.append(
            f"RESOLVE tool={tool} scope={scope} dir={package_dir.relative_to(CAND).as_posix()} "
            f"specifier={specifier} version={version} entry={facts.get('entry') if facts else None}"
        )
        resolution.append(
            {
                "tool": tool,
                "scope": scope,
                "mechanism": mechanism,
                "package_dir": package_dir.relative_to(CAND).as_posix(),
                "specifier": specifier,
                "resolved_version": version,
                "probe_log": rel(LOGS / "K2-resolution.log"),
            }
        )
    # The check-types workspaces and the root, for the bin check and the resolution of `typescript`.
    dirs = {"."}
    for _tool, scope in required:
        pdir = m._scope_package_dir(CAND, scope)
        if pdir is not None:
            dirs.add(pdir.relative_to(CAND).as_posix())
    for directory in m._check_types_dirs(CAND):
        dirs.add(directory.relative_to(CAND).as_posix())
        facts = m._node_resolve(directory, "typescript")
        res_lines.append(
            f"CHECK_TYPES_WORKSPACE dir={directory.relative_to(CAND).as_posix()} typescript={facts.get('version') if facts else None}"
        )
    bin_check = []
    for relative in sorted(dirs):
        bin_path = CAND / relative / "node_modules" / ".bin" / "tsc"
        version = m._bin_tsc_version(bin_path)
        bin_check.append({"dir": relative, "resolved_version": version})
        res_lines.append(f"BIN_TSC dir={relative} version={version}")
    (LOGS / "K2-resolution.log").write_text("\n".join(res_lines) + "\n", encoding="utf-8")

    # Candidate gates.
    gate_commands = {
        "N1": "cd apps/science-advantage && corepack pnpm@11.8.0 exec vitest run --config vitest.unit.config.ts lib/observability/__tests__/eslint-no-console.test.ts lib/observability/__tests__/eslint-no-console.exclusions.test.ts lib/observability/__tests__/eslint-no-console.adversarial.test.ts --maxWorkers=1",
    }
    gates = []
    for gate_id in m.GATE_IDS:
        log_path = LOGS / f"K4-{gate_id}-candidate.log"
        text = log_path.read_text(encoding="utf-8")
        failing: list[str] = []
        compact: list[dict] = []
        for json_path in sorted(JSON_DIR.glob(f"{gate_id}-candidate-*.json")):
            data = json.loads(json_path.read_text(encoding="utf-8"))
            for file_result in data["testResults"]:
                short = os.path.relpath(file_result["name"], str(CAND))
                for item in file_result["assertionResults"]:
                    compact.append({"file": short, "name": item["fullName"], "status": item["status"]})
                    if item["status"] != "passed":
                        failing.append(f"{short}::{item['fullName']}")
        if compact:
            (LOGS / f"{gate_id}-candidate-tests.json").write_text(json.dumps(compact, indent=1) + "\n", encoding="utf-8")
        exit_code = int(label(text, "EXIT="))
        gates.append(
            {
                "id": gate_id,
                "command": f"{HR} \"bash {GATE_SH} {gate_id} {log_path} {CAND} 'P5_TREE_TAG=candidate bash {NJOB_SH} {gate_id} {CAND}'\"",
                "exit": exit_code,
                "log": rel(log_path),
                "start_epoch": int(label(text, "START_EPOCH=")),
                "elapsed_s": int(label(text, "ELAPSED_S=")),
                "load_policy": {"max_load1": 6, "wait_cap_s": 60},
                "load1_start": float(label(text, "LOAD1_START=")),
                "node_version": label(text, "NODE_VERSION="),
                "failing_tests": failing if exit_code != 0 else [],
                "test_list": rel(LOGS / f"{gate_id}-candidate-tests.json") if compact else None,
            }
        )

    # Replacement probes of the no-pin rows.
    replacements = []
    for row in decisions["rows"]:
        if row["decision"] != "no-pin":
            continue
        tool = row["tool"]
        log_path = LOGS / f"K4-probe-{tool}.log"
        text = log_path.read_text(encoding="utf-8")
        replacements.append(
            {
                "tool": tool,
                "replacement": row["replacement"]["name"],
                "exit": int(label(text, "EXIT=")),
                "probe_log": rel(log_path),
            }
        )

    note_names = " ".join(row["replacement"]["name"].lower() for row in decisions["rows"] if row["tool"] == "ts-node")
    record = {
        "schema_version": "p5-candidate-record-1",
        "phase_base_sha": PHASE_BASE,
        "ts7_chosen": chosen,
        "candidate": {"dir": str(CAND), "branch": branch, "commit": commit},
        "install": {"log": rel(install_log), "first_exit": first_exit, "frozen_exit": frozen_exit},
        "cli": {
            "candidate_log": rel(cli_candidate),
            "control_log": rel(cli_control),
            "show_config_exit": show_config_exit,
        },
        "lock_scan": {
            "replay_exit": frozen_exit,
            "added_keys": added,
            "removed_keys": removed,
            "flagged": flagged,
            "log": rel(scan_log),
        },
        "resolution": resolution,
        "bin_check": bin_check,
        "node_note": {
            "node_version": node_version,
            "native_jest_config_loading": "native" in note_names,
            "min_native": "22.18",
        },
        "gates_record": rel(EVID / "candidate-gates.json"),
    }
    patch_paths = set(re.findall(r"^\+\+\+ b/(.+)$", patch_text, re.M))
    edits = {
        "domain-print-sync": {
            "replacement": "esbuild transformSync (loader ts, format cjs, target es2022) and a module argument in the evaluator",
            "files": [
                "packages/domain/src/primary-books/print/sync.ts",
                "tests/security-upgrade-adversarial.test.ts",
                "tests/security-upgrade-p2-adversarial.test.ts",
            ],
        },
        "activity-tutorial-checker": {
            "replacement": "oxc-parser parseSync (lang ts, preserveParens) over ESTree nodes; parameter names follow the TypeScript parser (default value and rest marker keep the identifier)",
            "files": ["packages/activity-tutorial/src/checker.ts"],
        },
        "ts-node": {
            "replacement": "tsx for the two backfill scripts of apps/reading-advantage/package.json; native Node TypeScript loading of the jest configs; jest.config.ts keeps the control tsconfig options",
            "files": ["apps/reading-advantage/package.json", "apps/reading-advantage/jest.config.ts", "apps/advantage-games/jest.config.ts"],
        },
        "tsup-dts": {
            "replacement": "tsup without dts, then tsc -p tsconfig.build.json --emitDeclarationOnly (the pattern of packages/game-cartridges); packages/utils and packages/ui add dev:dts (tsc --emitDeclarationOnly --watch) beside dev",
            "files": [
                path
                for pkg in ("utils", "ui", "avatar-kit", "game-contracts", "auth-client")
                for path in (f"packages/{pkg}/package.json", f"packages/{pkg}/tsconfig.build.json")
            ]
            + ["packages/ui/tsup.config.ts", "packages/auth-client/tsup.config.ts"],
        },
    }
    for tool, item in edits.items():
        missing_files = [f for f in item["files"] if f not in patch_paths]
        if missing_files:
            raise SystemExit(f"{tool}: files not in the patch: {missing_files}")
    record["no_pin_edits"] = [{"tool": tool, **item} for tool, item in edits.items()]
    record["jest_transform"] = {
        "app": m.JEST_TRANSFORM_APP,
        "cause": "next/jest runs the root tsc --showConfig; TypeScript 7 prints only the options that the files set, the TypeScript 5.9.3 CLI also prints the derived options and plugins",
        "fix": "jest.config.ts runs tsc --showConfig of the typescript5 copy for that read only and passes the result as the jsConfig compilerOptions of the swc transform",
    }
    (EVID / "candidate-record.json").write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
    (EVID / "candidate-gates.json").write_text(
        json.dumps({"schema_version": "p5-candidate-gates-1", "gates": gates, "replacements": replacements}, indent=2) + "\n",
        encoding="utf-8",
    )
    print("records written; candidate commit", commit)


if __name__ == "__main__":
    main()
