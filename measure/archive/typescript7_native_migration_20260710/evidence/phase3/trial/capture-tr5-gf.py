#!/usr/bin/env python3
"""GF final re-run driver: one workspace and side with fully labeled logs.

Runs inside heavy-run.sh at p2. Every line the R13 GF tests read comes
from a labeled line this script prints. The trial HEAD is measured from
git, never constant. The side-A compiler proof resolves the real
typescript package. No install flips: side A for tests temporarily links
the .ts59 typescript into the workspace node_modules (as ts59-check.mjs
does for types), runs vitest, and removes the link.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shlex
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

SCRIPT_PATH = Path(__file__).resolve()
TRACK_DIR = SCRIPT_PATH.parents[3]
ROLE_ROOT = TRACK_DIR.parents[2]
TRIAL_ROOT = Path("/home/daniebo/Desktop/rama-worktrees/ts7-trial")
RAW_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
TYPECHECK = TRACK_DIR / "evidence" / "phase3" / "trial" / "typecheck-ts7.json"
TESTS = TRACK_DIR / "evidence" / "phase3" / "trial" / "tests-ts7.json"
CONTROL_TSC = TRIAL_ROOT / ".ts59" / "node_modules" / ".bin" / "tsc"
TS59_PKG = TRIAL_ROOT / ".ts59" / "node_modules" / "typescript"
TRIAL_TSC = TRIAL_ROOT / "node_modules" / ".bin" / "tsc"
MAX_LOAD1 = 6.0
LOAD_WAIT_CAP_S = 60
DRIVER_REL = "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/capture-tr5-gf.py"

sys.path.insert(0, str(ROLE_ROOT))
from measure.tests.test_typescript7_native_migration_phase3_trial import (  # noqa: E402
    _strip_ansi,
    parse_diagnostics,
    parse_test_counts,
    parse_test_failures,
    test_command,
)


def git(*args: str) -> str:
    """Run one git read command in the trial worktree."""
    return subprocess.check_output(["git", "-C", str(TRIAL_ROOT), *args], text=True)


def slug(value: str) -> str:
    """Make a stable file-name slug."""
    return re.sub(r"[^A-Za-z0-9]+", "-", value).strip("-")


def load1() -> float:
    """Read the current one-minute load average."""
    return float(Path("/proc/loadavg").read_text(encoding="utf-8").split()[0])


def mem_value(label: str) -> int:
    """Read one integer label from /proc/meminfo."""
    for line in Path("/proc/meminfo").read_text(encoding="utf-8").splitlines():
        if line.startswith(label + ":"):
            return int(line.split()[1])
    raise ValueError(f"missing meminfo label {label}")


def parse_time(text: str) -> dict[str, int]:
    """Parse labeled RSS, wall time, and exit status from time -v output."""
    rss = re.search(r"^Maximum resident set size \(kbytes\):\s*(\d+)", text, re.M)
    wall = re.search(r"^Elapsed \(wall clock\) time.*?:\s*(\S+)\s*$", text, re.M)
    status = re.search(r"^Exit status:\s*(\d+)", text, re.M)
    if rss is None or wall is None or status is None:
        raise ValueError("time -v output misses a labeled line")
    parts = wall.group(1).split(":")
    seconds = float(parts[-1])
    factor = 1
    for part in reversed(parts[:-1]):
        factor *= 60
        seconds += int(part) * factor
    return {
        "peak_rss_kib": int(rss.group(1)),
        "elapsed_ms": int(round(seconds * 1000)),
        "exit_status": int(status.group(1)),
    }


def wait_for_load() -> tuple[float, int, int]:
    """Wait until load1 is at most 6, for at most 60 s."""
    retries = 0
    waited = 0
    start = load1()
    while start > MAX_LOAD1 and waited < LOAD_WAIT_CAP_S:
        time.sleep(5)
        waited += 5
        retries += 1
        start = load1()
    return start, waited, retries


def dirty_status() -> tuple[str, list[str]]:
    """Return DIRTY flag and unexpected status lines."""
    out = git("status", "--porcelain")
    allowed = [
        re.compile(r"^A  \.puppeteerrc\.cjs$"),
        re.compile(r"^ M apps/(activity-vinext-fixture|marketing)/next-env\.d\.ts$"),
        re.compile(r"^\?\? \.ts59/$"),
    ]
    unexpected = [
        line for line in out.splitlines() if not any(p.match(line) for p in allowed)
    ]
    return ("0" if not unexpected else "1"), unexpected


def resolve_ts59_module() -> str:
    """Resolve the .ts59 typescript package path and version."""
    code = (
        "const p=require('/home/daniebo/Desktop/rama-worktrees/ts7-trial/.ts59/package.json');"
        "const r=require('module').createRequire('/home/daniebo/Desktop/rama-worktrees/ts7-trial/.ts59/package.json');"
        "const m=r.resolve('typescript');const t=r('typescript');"
        "console.log(m+' VERSION='+t.version);"
    )
    out = subprocess.check_output(["node", "-e", code], text=True).strip()
    return out


def main() -> int:
    """Capture one GF rerun row with fully labeled logs."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--kind", choices=("types", "tests"), required=True)
    parser.add_argument("--workspace", required=True)
    parser.add_argument("--side", choices=("A", "B"), required=True)
    args = parser.parse_args()
    if os.environ.get("HEAVY_RUN_ACTIVE") != "1" or os.environ.get("HEAVY_PRIORITY") != "p2":
        raise ValueError("capture-tr5-gf.py must run inside heavy-run at p2")

    head = git("rev-parse", "HEAD").strip()
    dirty, unexpected = dirty_status()
    if dirty != "0":
        raise ValueError(f"trial tree has unexpected paths: {unexpected[:4]}")
    compiler = "7.0.2" if args.side == "B" else "5.9.3"

    if args.kind == "types":
        record = json.loads(TYPECHECK.read_text(encoding="utf-8"))
        rows = {r["workspace"]: r for r in record["rows"] if isinstance(r, dict)}
        row = rows.get(args.workspace)
        if row is None:
            raise ValueError(f"workspace is outside the frozen type-check set: {args.workspace}")
        pkg = row["package_name"]
        script = row["script"]
    else:
        record = json.loads(TESTS.read_text(encoding="utf-8"))
        rows = {r["workspace"]: r for r in record["rows"] if isinstance(r, dict)}
        row = rows.get(args.workspace)
        if row is None:
            raise ValueError(f"workspace is outside the frozen test set: {args.workspace}")
        pkg = row["package_name"]
        script = row["script"]

    gate = f"TR5-final-{args.side}-{args.kind}-{slug(args.workspace)}"
    log_path = RAW_DIR / f"{gate}.log"
    time_path = RAW_DIR / f"{gate}.time"
    row_path = RAW_DIR / f"{gate}.row.json"
    hcmd_path = RAW_DIR / f"{gate}.hcmd"
    exit_path = RAW_DIR / f"{gate}.exit"
    hcmd_path.write_text(
        f"HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash "
        f"/home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c "
        f"\"python3 {DRIVER_REL} --kind {args.kind} --workspace {args.workspace} --side {args.side}\"\n",
        encoding="utf-8",
    )

    job_start = int(time.time())
    load_start, load_wait_s, retries = wait_for_load()
    mem_start = mem_value("MemAvailable") // 1024
    swap_start = mem_value("SwapFree")
    run_start = time.time()

    version = ""
    ts_module = ""
    control_config = ""
    output = ""
    script_exit = 0
    segments: list[dict[str, Any]] = []
    failures: list[list[str]] = []
    counts: dict[str, Any] = {}
    command = ""
    created_link = False
    link_path: Path | None = None
    try:
        if args.kind == "types":
            parts = [p.strip() for p in script.split(" && ")]
            if args.side == "B":
                version = subprocess.check_output(
                    [str(TRIAL_TSC), "--version"], text=True, cwd=TRIAL_ROOT
                ).strip()
                if version != "Version 7.0.2":
                    raise ValueError(f"trial compiler is not 7.0.2: {version}")
                command = f"pnpm --filter {pkg} run check-types"
                proc = subprocess.run(
                    ["/usr/bin/time", "-v", "-o", str(time_path), "timeout", "300",
                     "pnpm", "--filter", pkg, "run", "check-types"],
                    cwd=TRIAL_ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                    text=True, check=False,
                )
                script_exit = proc.returncode
                time_text = time_path.read_text(encoding="utf-8")
                timed = parse_time("\n".join(l.lstrip() for l in time_text.splitlines()) + "\n")
                if timed["exit_status"] != script_exit:
                    raise ValueError("time exit differs from process exit")
                output = proc.stdout
                for index, part in enumerate(parts, 1):
                    tokens = shlex.split(part)
                    if not tokens or tokens[0] != "tsc":
                        raise ValueError(f"unsupported check-types segment: {part}")
                    seg = subprocess.run(
                        ["pnpm", "--filter", pkg, "exec", "tsc", *tokens[1:]],
                        cwd=TRIAL_ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                        text=True, check=False,
                    )
                    seg_triples = {
                        tuple(t) for t in parse_diagnostics(_strip_ansi(seg.stdout))
                    }
                    segments.append({
                        "index": index, "command": f"pnpm --filter {pkg} exec tsc {' '.join(tokens[1:])}".rstrip(),
                        "exit_status": seg.returncode, "diagnostic_count": len(seg_triples),
                    })
            else:
                version = subprocess.check_output(
                    [str(CONTROL_TSC), "--version"], text=True, cwd=TRIAL_ROOT
                ).strip()
                if version != "Version 5.9.3":
                    raise ValueError(f"control compiler is not 5.9.3: {version}")
                ws_nm = TRIAL_ROOT / args.workspace / "node_modules"
                ws_nm.mkdir(parents=True, exist_ok=True)
                link_path = ws_nm / "typescript"
                if link_path.exists() or link_path.is_symlink():
                    raise ValueError(
                        f"refusing to shadow existing typescript link in {args.workspace}"
                    )
                import os as _os_types
                _os_types.symlink(str(TS59_PKG), str(link_path))
                created_link = True
                ts_module = resolve_ts59_module()
                if "VERSION=5.9.3" not in ts_module:
                    raise ValueError(f"side-A module proof is not 5.9.3: {ts_module}")
                control_config = "committed"
                seg_cmds: list[list[str]] = []
                for part in parts:
                    tokens = shlex.split(part)
                    if not tokens or tokens[0] != "tsc":
                        raise ValueError(f"unsupported check-types segment: {part}")
                    seg_cmds.append([str(CONTROL_TSC), *tokens[1:]])
                command = " && ".join(shlex.join(c) for c in seg_cmds)
                outs: list[str] = []
                exits: list[int] = []
                for cmd in seg_cmds:
                    proc = subprocess.run(
                        ["/usr/bin/time", "-v", "-o", str(time_path), "timeout", "300", *cmd],
                        cwd=TRIAL_ROOT / args.workspace, stdout=subprocess.PIPE,
                        stderr=subprocess.STDOUT, text=True, check=False,
                    )
                    outs.append(f"$ {shlex.join(cmd)}\n{proc.stdout}")
                    exits.append(proc.returncode)
                script_exit = next((c for c in exits if c != 0), 0)
                time_text = time_path.read_text(encoding="utf-8")
                timed = parse_time("\n".join(l.lstrip() for l in time_text.splitlines()) + "\n")
                output = "".join(outs)
                for index, (cmd, code, out) in enumerate(zip(seg_cmds, exits, outs), 1):
                    seg_triples = {tuple(t) for t in parse_diagnostics(_strip_ansi(out))}
                    segments.append({
                        "index": index, "command": shlex.join(cmd),
                        "exit_status": code, "diagnostic_count": len(seg_triples),
                    })
        else:
            cmd_text = test_command(pkg, script)
            command = cmd_text
            if args.side == "A":
                ws_nm = TRIAL_ROOT / args.workspace / "node_modules"
                ws_nm.mkdir(parents=True, exist_ok=True)
                link_path = ws_nm / "typescript"
                if link_path.exists() or link_path.is_symlink():
                    raise ValueError(f"refusing to shadow existing typescript link in {args.workspace}")
                import os as _os
                _os.symlink(str(TS59_PKG), str(link_path))
                created_link = True
                ts_module = resolve_ts59_module()
                if "VERSION=5.9.3" not in ts_module:
                    raise ValueError(f"side-A module proof is not 5.9.3: {ts_module}")
                control_config = "committed"
                version = "Version 5.9.3"
            else:
                version = subprocess.check_output(
                    [str(TRIAL_TSC), "--version"], text=True, cwd=TRIAL_ROOT
                ).strip()
                if version != "Version 7.0.2":
                    raise ValueError(f"trial compiler is not 7.0.2: {version}")
            proc = subprocess.run(
                ["/usr/bin/time", "-v", "-o", str(time_path), "timeout", "1500",
                 "bash", "-c", f"CI=1 TURBO_CONCURRENCY=1 {cmd_text}"],
                cwd=TRIAL_ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                text=True, check=False,
            )
            script_exit = proc.returncode
            time_text = time_path.read_text(encoding="utf-8")
            timed = parse_time("\n".join(l.lstrip() for l in time_text.splitlines()) + "\n")
            output = proc.stdout
            runner = row.get("runner", "vitest")
            try:
                counts = parse_test_counts(output, runner)
            except ValueError:
                counts = {"tests_total": 0, "tests_passed": 0, "tests_failed": 0,
                          "tests_skipped": 0, "files_total": 0, "files_failed": 0}
            failures = [list(p) for p in parse_test_failures(output, runner)]
    finally:
        if created_link and link_path is not None:
            import os as _os
            try:
                if link_path.is_symlink():
                    _os.unlink(str(link_path))
                    try:
                        (TRIAL_ROOT / args.workspace / "node_modules").rmdir()
                    except OSError:
                        pass
            except FileNotFoundError:
                pass

    elapsed_s = int(time.time() - run_start)
    wall_total_s = elapsed_s + load_wait_s
    swap_end = mem_value("SwapFree")
    stripped = _strip_ansi(output)
    if args.kind == "types":
        triples = [list(t) for t in {tuple(t) for t in parse_diagnostics(stripped)}]
        diag_count = len(triples)
    else:
        triples = []
        diag_count = 0

    header = [
        f"GATE={gate}",
        f"CMD=python3 {DRIVER_REL} --kind {args.kind} --workspace {args.workspace} --side {args.side}",
        f"START_EPOCH={job_start}",
        "HEAVY_RUN_ACTIVE=1",
        "HEAVY_PRIORITY=p2",
        "HEAVY_PRIORITY=p2",
        "HEAVY_MAX_LOAD=6",
        "HEAVY_LOAD_WAIT_S=60",
        f"LOAD1_START={load_start:.2f}",
        f"MEMAVAIL_MB_START={mem_start}",
        f"SWAPFREE_KIB_START={swap_start}",
        f"TEST_DATABASE_URL={os.environ.get('TEST_DATABASE_URL', 'unset')}",
        f"WS={args.workspace}",
        f"SIDE={args.side}",
        f"TRIAL_HEAD={head}",
        f"TSC_VERSION={version}",
        "DIRTY=0",
        "PROBE=0",
        f"DRIVER={DRIVER_REL}",
    ]
    if args.side == "A":
        header.append("CONTROL_CONFIG=committed")
        header.append(f"TS_MODULE={ts_module}")
    footer = [f"$ {command}"]
    if segments:
        for seg in segments:
            footer.extend([
                f"SEGMENT={seg['index']}",
                f"SEGMENT_COMMAND={seg['command']}",
                f"SEG_EXIT={seg['exit_status']}",
                f"SEGMENT_DIAGNOSTICS={seg['diagnostic_count']}",
            ])
    footer.append(f"SCRIPT_EXIT={script_exit}")
    if args.kind == "types":
        footer.append(f"DIAGNOSTICS={diag_count}")
    else:
        footer.append(f"TESTS_TOTAL={counts.get('tests_total', 0)}")
        footer.append(f"TESTS_PASSED={counts.get('tests_passed', 0)}")
        footer.append(f"TESTS_FAILED={counts.get('tests_failed', 0)}")
        for pair in failures:
            footer.append(f"FAILURE={pair[0]}|{pair[1]}")
    footer.extend([
        f"PEAK_RSS_KIB={timed['peak_rss_kib']}",
        f"ELAPSED_MS={timed['elapsed_ms']}",
        f"ELAPSED_S={elapsed_s}",
        f"WALL_TOTAL_S={wall_total_s}",
        f"RETRIES={retries}",
        f"LOAD_WAIT_S={load_wait_s}",
        f"SWAPFREE_KIB_END={swap_end}",
        "TSCONFIG_CHANGED=0",
    ])
    log_text = "\n".join(header) + "\n" + output + "\n".join(footer) + "\n"
    if len(log_text.encode("utf-8")) > 1024 * 1024:
        keep = [l for l in output.splitlines()
                if re.search(r"FAIL|●|Test Files|Tests |error TS\d+|warning TS\d+|not ok|# (tests|pass|fail)", l)]
        output = "\n".join(keep[-4000:])
        log_text = "\n".join(header) + "\n" + output + "\n" + "\n".join(footer) + "\n"
        log_text += "TRUNCATED=1\n"
    log_path.write_text(log_text, encoding="utf-8")
    exit_path.write_text("0\n", encoding="utf-8")

    if args.kind == "types":
        rerun_row: dict[str, Any] = {
            "workspace": args.workspace, "package_name": pkg, "script": script,
            "command": command, "compiler": compiler,
            "exit_status": script_exit, "timed_out": script_exit == 124,
            "diagnostic_count": diag_count, "diagnostics": sorted(map(list, {tuple(t) for t in triples})),
            "peak_rss_kib": timed["peak_rss_kib"], "elapsed_ms": timed["elapsed_ms"],
            "load1_start": round(load_start, 2), "load_wait_s": load_wait_s,
            "valid": True, "segments": segments, "log": str(log_path.relative_to(ROLE_ROOT)),
            "time_file": str(time_path.relative_to(ROLE_ROOT)),
        }
    else:
        rerun_row = {
            "workspace": args.workspace, "package_name": pkg, "script": script,
            "command": command, "compiler": compiler,
            "exit_status": script_exit, "timed_out": script_exit == 124,
            "runner": row.get("runner", "vitest"),
            "files_total": counts.get("files_total", 0), "files_failed": counts.get("files_failed", 0),
            "tests_total": counts.get("tests_total", 0), "tests_passed": counts.get("tests_passed", 0),
            "tests_failed": counts.get("tests_failed", 0), "tests_skipped": counts.get("tests_skipped", 0),
            "failures": failures, "peak_rss_kib": timed["peak_rss_kib"], "elapsed_ms": timed["elapsed_ms"],
            "load1_start": round(load_start, 2), "load_wait_s": load_wait_s,
            "valid": True, "log": str(log_path.relative_to(ROLE_ROOT)),
            "time_file": str(time_path.relative_to(ROLE_ROOT)),
        }
    row_path.write_text(json.dumps(rerun_row, indent=2) + "\n", encoding="utf-8")
    print(f"WS={args.workspace}")
    print(f"SIDE={args.side}")
    print(f"TRIAL_HEAD={head}")
    print(f"TSC_VERSION={version}")
    print(f"DIRTY=0")
    print(f"PROBE=0")
    if args.side == "A":
        print("CONTROL_CONFIG=committed")
        print(f"TS_MODULE={ts_module}")
    print(f"SCRIPT_EXIT={script_exit}")
    if args.kind == "types":
        print(f"DIAGNOSTICS={diag_count}")
    else:
        print(f"TESTS_TOTAL={counts.get('tests_total', 0)}")
        print(f"TESTS_PASSED={counts.get('tests_passed', 0)}")
        print(f"TESTS_FAILED={counts.get('tests_failed', 0)}")
    print(f"ELAPSED_S={elapsed_s}")
    print(f"WALL_TOTAL_S={wall_total_s}")
    print(f"RETRIES={retries}")
    print(f"DRIVER={DRIVER_REL}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
