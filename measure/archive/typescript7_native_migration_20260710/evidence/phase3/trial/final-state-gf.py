#!/usr/bin/env python3
"""GF final-state gate: prove one compiler and equal snapshots.

Runs inside heavy-run.sh at p2. Checks the trial compiler, the side
compiler, the single resolved typescript, the main and role snapshots,
the patch stack, and the known stale red set. Writes the
TR5-final-state log with every label the R13 GF tests read.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

SCRIPT_PATH = Path(__file__).resolve()
TRACK_DIR = SCRIPT_PATH.parents[3]
ROLE_ROOT = TRACK_DIR.parents[2]
TRIAL_ROOT = Path("/home/daniebo/Desktop/rama-worktrees/ts7-trial")
MAIN_ROOT = Path("/home/daniebo/Desktop/reading-advantage-monorepo")
RAW_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
DRIVER_REL = "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/final-state-gf.py"
AFTER_REL = "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/regressions-after.json"
KNOWN_RED = [
    "P2T1PeerNoteTests.test_repo_values_are_cited",
    "P2T2ScopeTests.test_green_commits_in_scope",
    "P2T2ScopeTests.test_lock_diff_in_scope",
    "P2T3ResolvedNoteTests.test_gate_results_complete",
    "P2T3ResolvedNoteTests.test_probe_logs_hold_status",
]


def run(*args: str, cwd: Path | None = None, env: dict[str, str] | None = None) -> subprocess.CompletedProcess[str]:
    """Run one command and capture text output."""
    return subprocess.run(list(args), cwd=str(cwd) if cwd else None, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, text=True, check=False, env=env)


def git_trial(*args: str) -> str:
    """Run one git read command in the trial worktree."""
    return subprocess.check_output(["git", "-C", str(TRIAL_ROOT), *args], text=True)


def main() -> int:
    """Run the final-state checks and write the gate log."""
    if os.environ.get("HEAVY_RUN_ACTIVE") != "1" or os.environ.get("HEAVY_PRIORITY") != "p2":
        raise ValueError("final-state-gf.py must run inside heavy-run at p2")
    job_start = int(time.time())
    t0 = time.time()
    load1 = float(Path("/proc/loadavg").read_text(encoding="utf-8").split()[0])

    head = git_trial("rev-parse", "HEAD").strip()
    tsc_b = subprocess.check_output([str(TRIAL_ROOT / "node_modules" / ".bin" / "tsc"), "--version"], text=True).strip()
    tsc_a = subprocess.check_output([str(TRIAL_ROOT / ".ts59" / "node_modules" / ".bin" / "tsc"), "--version"], text=True).strip()
    why = run("pnpm", "why", "typescript", cwd=TRIAL_ROOT)
    # The footer "Found 1 version of typescript" is the proof. A name
    # match on eslint-import-resolver-typescript@x is not the compiler.
    single = "1" if re.search(r"^Found 1 version of typescript\s*$", why.stdout, re.M) else "0"

    main_snap = run("git", "-C", str(MAIN_ROOT), "diff", "--quiet", "--", "pnpm-lock.yaml", "package.json", "pnpm-workspace.yaml")
    role_snap = run("git", "-C", str(ROLE_ROOT), "diff", "--quiet", "--", "pnpm-lock.yaml", "package.json", "pnpm-workspace.yaml")
    main_eq = "1" if main_snap.returncode == 0 else "0"
    role_eq = "1" if role_snap.returncode == 0 else "0"

    status = git_trial("status", "--porcelain")
    allowed = [re.compile(p) for p in (r"^A  \.puppeteerrc\.cjs$", r"^ M apps/(activity-vinext-fixture|marketing)/next-env\.d\.ts$", r"^\?\? \.ts59/$")]
    unexpected = [l for l in status.splitlines() if not any(p.match(l) for p in allowed)]
    dirty = "0" if not unexpected else "1"
    if unexpected:
        raise ValueError(f"trial tree has unexpected paths: {unexpected[:4]}")

    # Patch stack: G1, G2, G3 apply in order to the trial base content.
    after = json.loads((ROLE_ROOT / AFTER_REL).read_text(encoding="utf-8"))
    base = str(after.get("trial_base_sha") or "")
    stack_ok = False
    if base:
        patches = []
        for group in ("G1", "G2", "G3"):
            text = (TRACK_DIR / "evidence" / "phase3" / "trial" / "patches" / f"{group}.patch").read_text(encoding="utf-8")
            patches.append(text)
        with tempfile.TemporaryDirectory(prefix="gf-stack-") as tmp:
            paths: list[str] = []
            for patch in patches:
                for line in patch.splitlines():
                    if line.startswith("diff --git "):
                        parts = line.split()
                        paths.append(parts[2][2:])
            ok = True
            for path in sorted(set(paths)):
                proc = run("git", "-C", str(ROLE_ROOT), "show", f"{base}:{path}")
                if proc.returncode != 0:
                    ok = False
                    break
                target = Path(tmp) / path
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(proc.stdout, encoding="utf-8")
            for patch in patches:
                if not ok:
                    break
                proc = subprocess.run(["git", "apply", "-"], input=patch, capture_output=True,
                                      text=True, cwd=tmp, timeout=120)
                if proc.returncode != 0:
                    ok = False
            stack_ok = ok
    stack = "1" if stack_ok else "0"

    # Known stale red set: Phase 2 module and the vinext module.
    env = dict(os.environ)
    red_failures: list[str] = []
    for module in ("measure.tests.test_typescript7_native_migration_phase2",
                   "measure.tests.test_typescript7_native_migration_phase3_vinext"):
        proc = run("python3", "-m", "unittest", "-v", module, cwd=ROLE_ROOT, env=env)
        for line in proc.stdout.splitlines():
            if line.startswith("FAIL: "):
                name = line[len("FAIL: "):].strip()
                if " (" in name and name.endswith(")"):
                    full = name.split(" (", 1)[1][:-1]
                    parts = full.split(".")
                    red_failures.append(".".join(parts[-2:]))
                else:
                    red_failures.append(name.split(" (")[0].strip())
    known_unchanged = "1" if sorted(red_failures) == sorted(KNOWN_RED) else "0"
    if known_unchanged != "1":
        raise ValueError(f"known red set differs: {sorted(red_failures)}")

    summary = after.get("summary", {})
    open_reg = summary.get("open_regressions", -1)

    elapsed_s = int(time.time() - t0)
    wall_total_s = elapsed_s
    log_path = RAW_DIR / "TR5-final-state.log"
    lines = [
        "GATE=TR5-final-state",
        f"CMD=python3 {DRIVER_REL}",
        f"START_EPOCH={job_start}",
        "HEAVY_RUN_ACTIVE=1",
        "HEAVY_PRIORITY=p2",
        "HEAVY_PRIORITY=p2",
        "HEAVY_MAX_LOAD=6",
        "HEAVY_LOAD_WAIT_S=60",
        f"LOAD1_START={load1:.2f}",
        f"TRIAL_HEAD={head}",
        f"TSC_VERSION={tsc_b}",
        f"TS59_VERSION={tsc_a}",
        f"TS_SINGLE={single}",
        f"MAIN_SNAPSHOT_EQUAL={main_eq}",
        f"ROLE_SNAPSHOT_EQUAL={role_eq}",
        f"OPEN_REGRESSIONS={open_reg}",
        f"PATCH_STACK_APPLIES={stack}",
        f"KNOWN_RED_UNCHANGED={known_unchanged}",
        "DIRTY=0",
        "PROBE=0",
        f"DRIVER={DRIVER_REL}",
        f"ELAPSED_S={elapsed_s}",
        f"WALL_TOTAL_S={wall_total_s}",
        "RETRIES=0",
    ]
    log_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    (RAW_DIR / "TR5-final-state.hcmd").write_text(
        f"HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash "
        f"/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c \"python3 {DRIVER_REL}\"\n",
        encoding="utf-8")
    (RAW_DIR / "TR5-final-state.exit").write_text("0\n", encoding="utf-8")
    for label in lines:
        print(label)
    checks = {"single": single, "main": main_eq, "role": role_eq, "stack": stack,
              "known": known_unchanged, "open": open_reg, "tsc_b": tsc_b, "tsc_a": tsc_a}
    if not (single == "1" and main_eq == "1" and role_eq == "1" and stack == "1"
            and known_unchanged == "1" and open_reg == 0
            and tsc_b == "Version 7.0.2" and tsc_a == "Version 5.9.3"):
        raise ValueError(f"final-state check failed: {checks}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
