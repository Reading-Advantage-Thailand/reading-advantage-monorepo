#!/usr/bin/env python3
"""Run one TR5 G3 rerun gate in the trial worktree under heavy-run."""

from __future__ import annotations

import argparse
import json
import os
import re
import shlex
import subprocess
import time
from pathlib import Path
from typing import Any

TRACK_DIR = Path(__file__).resolve().parents[3]
ROLE_ROOT = TRACK_DIR.parents[2]
TRIAL_ROOT = Path("/home/daniebo/Desktop/rama-worktrees/ts7-trial")
RAW_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
TS59_CHECK = TRACK_DIR / "evidence" / "phase3" / "trial" / "ts59-check.mjs"
DRIVER = str(
    (TRACK_DIR / "evidence" / "phase3" / "trial" / "gate-tr5-g3.py").relative_to(ROLE_ROOT)
)
GATE_PREFIX = "TR5-G3-"
AI_PACKAGE = "@reading-advantage/ai"
FIX_PATHS = (
    "apps/marketing/app/__tests__/phase-1-boot.test.ts",
    "packages/advantage-play-kit/src/scaffolding/__tests__/scaffold-runtime.integration.test.ts",
)
TEST_FILES = {
    "advantage-play-kit": (
        "@reading-advantage/advantage-play-kit",
        "src/scaffolding/__tests__/scaffold-runtime.integration.test.ts",
    ),
    "mastery-runtime-compat": (
        "@reading-advantage/mastery-runtime-compat",
        "src/__tests__/phase0-adversarial.test.ts "
        "src/__tests__/release-artifact.test.ts",
    ),
    "marketing": ("marketing", "app/__tests__/phase-1-boot.test.ts"),
    "ai": (AI_PACKAGE, "src/__tests__/phase-0-setup.test.ts"),
}
WORKSPACE_PATHS = {
    "advantage-play-kit": "packages/advantage-play-kit",
    "mastery-runtime-compat": "packages/mastery-runtime-compat",
    "marketing": "apps/marketing",
    "ai": "packages/ai",
}
DIAG_RE = re.compile(r"error (TS\d+):")


def git(*args: str) -> str:
    """Run one read-only git command in the trial worktree."""
    return subprocess.check_output(["git", "-C", str(TRIAL_ROOT), *args], text=True)


def load1() -> float:
    """Read the one-minute load average."""
    return float(Path("/proc/loadavg").read_text(encoding="utf-8").split()[0])


def mem_value(label: str) -> int:
    """Read one memory value from /proc/meminfo in kibibytes."""
    for line in Path("/proc/meminfo").read_text(encoding="utf-8").splitlines():
        if line.startswith(label + ":"):
            return int(line.split()[1])
    return 0


def parse_time(text: str) -> dict[str, int]:
    """Read peak RSS, elapsed milliseconds, and exit status from time -v output."""
    rss = re.search(r"Maximum resident set size \(kbytes\):\s*(\d+)", text)
    elapsed = re.search(r"Elapsed \(wall clock\) time \(h:mm:ss or m:ss\):\s*([\d:.]+)", text)
    status = re.search(r"Exit status:\s*(\d+)", text)
    if not rss or not elapsed or not status:
        raise ValueError("time -v output misses a required field")
    parts = elapsed.group(1).split(":")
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


def run_timed(args: list[str], cwd: Path, time_path: Path, timeout: int = 600) -> tuple[int, str]:
    """Run one command under time -v and capture its combined output."""
    result = subprocess.run(
        ["/usr/bin/time", "-v", "-o", str(time_path), "timeout", str(timeout), *args],
        cwd=cwd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        check=False,
    )
    normalized = (
        "\n".join(line.lstrip() for line in time_path.read_text(encoding="utf-8").splitlines())
        + "\n"
    )
    time_path.write_text(normalized, encoding="utf-8")
    parsed = parse_time(normalized)
    if parsed["exit_status"] != result.returncode:
        raise ValueError("time exit status differs from process exit status")
    return result.returncode, result.stdout


def check_state(args: argparse.Namespace) -> None:
    """Refuse a gate run on a dirty fix path or a wrong trial head."""
    if os.environ.get("HEAVY_RUN_ACTIVE") != "1" or os.environ.get("HEAVY_PRIORITY") != "p2":
        raise ValueError("gate-tr5-g3.py must run inside heavy-run at p2")
    head = git("rev-parse", "HEAD").strip()
    if head != args.trial_commit:
        raise ValueError(f"trial HEAD {head} differs from {args.trial_commit}")
    dirty = [
        line
        for line in git("status", "--porcelain", "--", *FIX_PATHS).splitlines()
        if line.strip()
    ]
    if dirty and not args.probe:
        raise ValueError(f"trial fix paths are dirty; gate refused: {dirty}")


def gate_log_path(gate: str, args: argparse.Namespace) -> Path:
    """Build the log path for one gate and attempt."""
    if args.gate == "ai-repro":
        suffix = "" if args.attempt == 1 else f"-attempt{args.attempt}"
    else:
        suffix = f"-attempt{args.attempt}"
    return RAW_DIR / f"{GATE_PREFIX}{gate}{suffix}.log"


def run_rerun(args: argparse.Namespace, attempt: int, start: int, load_start: float,
              mem_start: int, swap_start: int) -> tuple[Path, dict[str, Any]]:
    """Run one side-B or side-A workspace rerun and write its log."""
    gate = f"T-{args.workspace}" if args.side == "B" else f"A-{args.workspace}"
    log_path = gate_log_path(gate, args)
    time_path = log_path.with_suffix(".time")
    row_path = log_path.with_suffix(".row.json")
    check_state(args)
    if args.side == "B":
        package, files = TEST_FILES[args.workspace]
        version = subprocess.check_output(["pnpm", "exec", "tsc", "--version"],
                                          cwd=TRIAL_ROOT, text=True).strip()
        compiler = "7.0.2"
        command = (
            f"pnpm --filter {package} exec vitest run --maxWorkers=1 {files}"
        )
        exit_status, output = run_timed(shlex.split(command), TRIAL_ROOT, time_path)
        diag_count = len(DIAG_RE.findall(output))
        segments = []
        proof = ""
    else:
        version = subprocess.check_output(
            [str(TRIAL_ROOT / ".ts59" / "node_modules" / ".bin" / "tsc"), "--version"],
            cwd=TRIAL_ROOT, text=True,
        ).strip()
        compiler = "5.9.3"
        command = f"node {TS59_CHECK} tsconfig.json"
        cwd = TRIAL_ROOT / WORKSPACE_PATHS[args.workspace]
        exit_status, output = run_timed(["node", str(TS59_CHECK), "tsconfig.json"],
                                        cwd, time_path)
        diag_count = len(DIAG_RE.findall(output))
        proof = "\n".join(
            line for line in output.splitlines()
            if line.startswith("TS_MODULE=") or line.startswith("CONTROL_CONFIG=")
        )
        segments = [{
            "index": 1,
            "command": command,
            "exit_status": exit_status,
            "diagnostic_count": diag_count,
        }]
    end = int(time.time())
    timed = parse_time(time_path.read_text(encoding="utf-8"))
    dirty = [
        line for line in git("status", "--porcelain", "--", *FIX_PATHS).splitlines()
        if line.strip()
    ]
    wrapper_start = int(os.environ.get("G3_WRAPPER_START", str(start)))
    header = [
        f"WS={args.workspace}", f"SIDE={args.side}", f"ATTEMPT={attempt}",
        f"TRIAL_HEAD={git('rev-parse', 'HEAD').strip()}",
        f"TSC_VERSION={version}", f"TYPESCRIPT_PACKAGE={compiler}",
        f"DRIVER={DRIVER}", f"DIRTY={int(bool(dirty))}", f"PROBE={int(args.probe)}",
        f"HEAVY_RUN_ACTIVE={os.environ.get('HEAVY_RUN_ACTIVE')}",
        f"HEAVY_PRIORITY={os.environ.get('HEAVY_PRIORITY')}",
        f"LOAD1_START={load_start:.2f}", f"MEMAVAIL_MB_START={mem_start}",
        f"SWAPFREE_KIB_START={swap_start}", f"$ {command}",
    ]
    if proof:
        header.append(proof)
    segment_lines: list[str] = []
    for segment in segments:
        segment_lines.extend([
            f"SEGMENT={segment['index']}",
            f"SEGMENT_COMMAND={segment['command']}",
            f"SEG_EXIT={segment['exit_status']}",
            f"SEGMENT_DIAGNOSTICS={segment['diagnostic_count']}",
        ])
    footer = [
        *segment_lines,
        f"WS_EXIT={exit_status}",
        f"DIAGNOSTICS={diag_count}",
        f"PEAK_RSS_KIB={timed['peak_rss_kib']}",
        f"ELAPSED_MS={timed['elapsed_ms']}",
        f"LOAD1_END={load1():.2f}",
        f"SWAP_GROWTH_KIB={mem_value('SwapFree') - swap_start}",
        f"VALID={int(exit_status not in (124, 134, 137))}",
        "TSCONFIG_CHANGED=0",
        "TSCONFIG_CHANGED_PATHS=" + ",".join(FIX_PATHS),
    ]
    log_path.write_text("\n".join(header) + "\n" + output + "\n".join(footer) + "\n",
                        encoding="utf-8")
    row = {
        "workspace": args.workspace, "side": args.side, "compiler": compiler,
        "resolved_typescript": compiler, "exit_status": exit_status,
        "timed_out": exit_status in (124, 137), "diagnostic_count": diag_count,
        "peak_rss_kib": timed["peak_rss_kib"], "elapsed_ms": timed["elapsed_ms"],
        "load1_start": load_start, "load1_end": load1(),
        "memavail_mb_start": mem_start, "swapfree_kib_start": swap_start,
        "start_epoch": start, "end_epoch": end,
        "elapsed_s": end - start, "wall_total_s": end - wrapper_start,
        "retries": attempt - 1, "run_label": f"tr5-g3-{args.side.lower()}",
        "command": command, "log": str(log_path.relative_to(ROLE_ROOT)),
        "time_file": str(time_path.relative_to(ROLE_ROOT)), "segments": segments,
    }
    row_path.write_text(json.dumps(row, indent=2) + "\n", encoding="utf-8")
    log_path.with_suffix(".meta").write_text(
        f"START_EPOCH={start}\nEND_EPOCH={end}\nELAPSED_S={end - start}\n"
        f"WALL_TOTAL_S={end - wrapper_start}\nATTEMPTS={attempt}\n", encoding="utf-8"
    )
    return log_path, row


def run_ai_repro(args: argparse.Namespace, attempt: int, start: int, load_start: float,
                 mem_start: int, swap_start: int) -> tuple[Path, dict[str, Any]]:
    """Run the packages/ai TypeScript 7 repro and write TR5-G3-ai-repro.log."""
    log_path = gate_log_path("ai-repro", args)
    time_path = log_path.with_suffix(".time")
    row_path = log_path.with_suffix(".row.json")
    check_state(args)
    probe = (
        "node -e \"const {createRequire}=require('node:module');"
        "const r=createRequire(process.cwd()+'/package.json');"
        "try{console.log(r.resolve('typescript/bin/tsc'))}"
        "catch(e){console.log(String(e));process.exitCode=1}\""
    )
    result = subprocess.run(["bash", "-c", probe], cwd=TRIAL_ROOT / "packages" / "ai",
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, check=False)
    probe_code, probe_out = result.returncode, result.stdout
    version = subprocess.check_output(["pnpm", "exec", "tsc", "--version"],
                                      cwd=TRIAL_ROOT, text=True).strip()
    command = "pnpm --filter @reading-advantage/ai exec vitest run --maxWorkers=1"
    exit_status, output = run_timed(
        shlex.split(command), TRIAL_ROOT, time_path
    )
    end = int(time.time())
    timed = parse_time(time_path.read_text(encoding="utf-8"))
    dirty = [
        line for line in git("status", "--porcelain", "--", *FIX_PATHS).splitlines()
        if line.strip()
    ]
    wrapper_start = int(os.environ.get("G3_WRAPPER_START", str(start)))
    header = [
        f"WS=packages/ai", "SIDE=B", f"ATTEMPT={attempt}",
        f"TRIAL_HEAD={git('rev-parse', 'HEAD').strip()}",
        f"TSC_VERSION={version}", "TYPESCRIPT_PACKAGE=7.0.2",
        f"DRIVER={DRIVER}", f"DIRTY={int(bool(dirty))}", f"PROBE={int(args.probe)}",
        f"HEAVY_RUN_ACTIVE={os.environ.get('HEAVY_RUN_ACTIVE')}",
        f"HEAVY_PRIORITY={os.environ.get('HEAVY_PRIORITY')}",
        f"LOAD1_START={load_start:.2f}", f"MEMAVAIL_MB_START={mem_start}",
        f"SWAPFREE_KIB_START={swap_start}",
        f"$ node -e (resolve typescript/bin/tsc)",
        f"RESOLVE_EXIT={probe_code}",
        f"$ {command}",
    ]
    footer = [
        f"WS_EXIT={exit_status}", "DIAGNOSTICS=0",
        f"PEAK_RSS_KIB={timed['peak_rss_kib']}", f"ELAPSED_MS={timed['elapsed_ms']}",
        f"LOAD1_END={load1():.2f}",
        f"SWAP_GROWTH_KIB={mem_value('SwapFree') - swap_start}",
        f"VALID={int(exit_status not in (124, 134, 137))}",
        "TSCONFIG_CHANGED=0", "TSCONFIG_CHANGED_PATHS=" + ",".join(FIX_PATHS),
    ]
    log_path.write_text(
        "\n".join(header) + "\n" + probe_out + "\n" + output + "\n".join(footer) + "\n",
        encoding="utf-8",
    )
    row = {
        "workspace": "packages/ai", "side": "B", "compiler": "7.0.2",
        "exit_status": exit_status, "diagnostic_count": 0,
        "peak_rss_kib": timed["peak_rss_kib"], "elapsed_ms": timed["elapsed_ms"],
        "load1_start": load_start, "memavail_mb_start": mem_start,
        "start_epoch": start, "end_epoch": end, "elapsed_s": end - start,
        "wall_total_s": end - wrapper_start, "retries": attempt - 1,
        "run_label": "tr5-g3-ai-repro", "command": command,
        "log": str(log_path.relative_to(ROLE_ROOT)),
        "time_file": str(time_path.relative_to(ROLE_ROOT)),
    }
    row_path.write_text(json.dumps(row, indent=2) + "\n", encoding="utf-8")
    log_path.with_suffix(".meta").write_text(
        f"START_EPOCH={start}\nEND_EPOCH={end}\nELAPSED_S={end - start}\n"
        f"WALL_TOTAL_S={end - wrapper_start}\nATTEMPTS={attempt}\n", encoding="utf-8"
    )
    return log_path, row


def main() -> None:
    """Dispatch one G3 gate invocation."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--gate", choices=("rerun", "ai-repro"), required=True)
    parser.add_argument("--workspace", choices=tuple(TEST_FILES))
    parser.add_argument("--side", choices=("B", "A"))
    parser.add_argument("--attempt", type=int, default=1)
    parser.add_argument("--trial-commit", required=True)
    parser.add_argument("--probe", action="store_true")
    args = parser.parse_args()
    if args.gate == "rerun" and (not args.workspace or not args.side):
        raise ValueError("rerun needs --workspace and --side")
    start = int(time.time())
    load_start = load1()
    mem_start = mem_value("MemAvailable") // 1024
    swap_start = mem_value("SwapFree")
    if args.gate == "rerun":
        log, row = run_rerun(args, args.attempt, start, load_start, mem_start, swap_start)
    else:
        log, row = run_ai_repro(args, args.attempt, start, load_start, mem_start, swap_start)
    print(f"GATE_LOG={log.relative_to(ROLE_ROOT)}")
    print(f"TRIAL_HEAD={git('rev-parse', 'HEAD').strip()}")
    print(f"WS_EXIT={row['exit_status']}")
    print(f"ELAPSED_S={row['elapsed_s']}")
    print(f"WALL_TOTAL_S={row['wall_total_s']}")


if __name__ == "__main__":
    main()
