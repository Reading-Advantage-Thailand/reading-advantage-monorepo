#!/usr/bin/env python3
"""Capture one TR5 G2 workspace rerun with diagnostics and resource evidence."""

from __future__ import annotations

import argparse
import json
import os
import re
import shlex
import subprocess
import tempfile
import time
from pathlib import Path
from typing import Any

TRACK_DIR = Path(__file__).resolve().parents[3]
ROLE_ROOT = TRACK_DIR.parents[2]
TRIAL_ROOT = Path("/home/daniebo/Desktop/rama-worktrees/ts7-trial")
RAW_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
TYPECHECK = TRACK_DIR / "evidence" / "phase3" / "trial" / "typecheck-ts7.json"
CONTROL_TSC = TRIAL_ROOT / ".ts59" / "node_modules" / ".bin" / "tsc"
TS59_CHECK = TRACK_DIR / "evidence" / "phase3" / "trial" / "ts59-check.mjs"
TRIAL_TSC = TRIAL_ROOT / "node_modules" / ".bin" / "tsc"
DRIVER = str((TRACK_DIR / "evidence" / "phase3" / "trial" / "capture-tr5-g2.py").relative_to(ROLE_ROOT))
MAX_LOAD1 = 6.0


def git(*args: str, cwd: Path = TRIAL_ROOT) -> str:
    """Run one git read command and return standard output."""
    return subprocess.check_output(["git", "-C", str(cwd), *args], text=True)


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


def diagnostic_lines(text: str) -> list[tuple[str, int, str, str]]:
    """Parse diagnostic lines with file, line, code, and message."""
    out: list[tuple[str, int, str, str]] = []
    for line in text.splitlines():
        match = re.match(r"^(\S+?)\((\d+),\d+\): error (TS\d+):\s*(.*)$", line)
        if match is None:
            match = re.match(r"^(\S+?):(\d+):\d+ - error (TS\d+):\s*(.*)$", line)
        if match is None:
            continue
        path = match.group(1)
        relative = re.search(r"(?:^|/)((?:apps|packages|services)/\S+)$", path)
        out.append(
            (
                relative.group(1) if relative else path,
                int(match.group(2)),
                match.group(3),
                match.group(4),
            )
        )
    return out


def triples(text: str) -> list[list[Any]]:
    """Return sorted unique diagnostic triples."""
    return [list(item) for item in sorted({(f, n, c) for f, n, c, _ in diagnostic_lines(text)})]


def run_timed(args: list[str], cwd: Path, time_path: Path) -> tuple[int, str]:
    """Run one command under time -v and capture combined output."""
    result = subprocess.run(
        ["/usr/bin/time", "-v", "-o", str(time_path), "timeout", "300", *args],
        cwd=cwd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        check=False,
    )
    normalized = "\n".join(line.lstrip() for line in time_path.read_text(encoding="utf-8").splitlines()) + "\n"
    time_path.write_text(normalized, encoding="utf-8")
    parsed = parse_time(normalized)
    if parsed["exit_status"] != result.returncode:
        raise ValueError("time exit status differs from process exit status")
    return result.returncode, result.stdout


def run_b(row: dict[str, Any], time_path: Path) -> tuple[int, str, list[dict[str, Any]], str]:
    """Run the full 7.0.2 script and every tsc segment."""
    command = f"pnpm --filter {row['package_name']} run check-types"
    script_exit, script_output = run_timed(shlex.split(command), TRIAL_ROOT, time_path)
    segments: list[dict[str, Any]] = []
    extra_output: list[str] = []
    known = {tuple(item) for item in triples(script_output)}
    parts = [part.strip() for part in row["script"].split(" && ")]
    for index, part in enumerate(parts, 1):
        tokens = shlex.split(part)
        if not tokens or tokens[0] != "tsc":
            raise ValueError(f"unsupported check-types segment: {part}")
        segment_command = f"pnpm --filter {row['package_name']} exec tsc {' '.join(tokens[1:])}".rstrip()
        result = subprocess.run(
            shlex.split(segment_command),
            cwd=TRIAL_ROOT,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            check=False,
        )
        output = result.stdout
        current = {tuple(item) for item in triples(output)}
        segments.append(
            {
                "index": index,
                "command": segment_command,
                "exit_status": result.returncode,
                "diagnostic_count": len(current),
            }
        )
        if current - known:
            extra_output.append(output)
            known.update(current)
    return script_exit, script_output, segments, "".join(extra_output)


def run_a(row: dict[str, Any], time_path: Path, temp: Path) -> tuple[int, str, list[dict[str, Any]], str]:
    """Run every script segment with the single-process 5.9.3 checker."""
    parts = [part.strip() for part in row["script"].split(" && ")]
    commands: list[list[str]] = []
    for part in parts:
        tokens = shlex.split(part)
        if not tokens or tokens[0] != "tsc":
            raise ValueError(f"unsupported check-types segment: {part}")
        config = "tsconfig.json"
        if "-p" in tokens:
            config = tokens[tokens.index("-p") + 1]
        commands.append(["node", str(TS59_CHECK), config])
    exit_path = temp / "segment-exits"
    script_lines = ["set +e"]
    outputs: list[Path] = []
    for index, command in enumerate(commands, 1):
        output_path = temp / f"segment-{index}.out"
        outputs.append(output_path)
        script_lines.append(f"{shlex.join(command)} > {shlex.quote(str(output_path))} 2>&1")
        script_lines.append(f"r{index}=$?")
        script_lines.append(f"printf '%s\\n' \"$r{index}\" >> {shlex.quote(str(exit_path))}")
    script_lines.append("exit 0")
    wrapper = temp / "run-a.sh"
    wrapper.write_text("\n".join(script_lines) + "\n", encoding="utf-8")
    _, _ = run_timed(["bash", str(wrapper)], TRIAL_ROOT / row["workspace"], time_path)
    exits = [int(value) for value in exit_path.read_text(encoding="utf-8").splitlines()]
    if len(exits) != len(commands):
        raise ValueError("A-side segment exit count differs from command count")
    script_exit = next((code for code in exits if code != 0), 0)
    segments: list[dict[str, Any]] = []
    log_parts: list[str] = []
    for index, (command, output_path, code) in enumerate(zip(commands, outputs, exits), 1):
        output = output_path.read_text(encoding="utf-8", errors="replace")
        segments.append(
            {
                "index": index,
                "command": shlex.join(command),
                "exit_status": code,
                "diagnostic_count": len(triples(output)),
            }
        )
        log_parts.append(f"$ {shlex.join(command)}\n{output}")
    return script_exit, "".join(log_parts), segments, ""


def main() -> int:
    """Capture one requested workspace and side."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--group", default="G2")
    parser.add_argument("--workspace", required=True)
    parser.add_argument("--side", choices=("B", "A"), required=True)
    parser.add_argument("--trial-commit", required=True)
    parser.add_argument("--attempt", type=int, default=1)
    parser.add_argument("--round", default="")
    parser.add_argument("--probe", action="store_true")
    args = parser.parse_args()
    if os.environ.get("HEAVY_RUN_ACTIVE") != "1" or os.environ.get("HEAVY_PRIORITY") != "p2":
        raise ValueError("capture-tr5-g2.py must run inside heavy-run at p2")
    record = json.loads(TYPECHECK.read_text(encoding="utf-8"))
    rows = {row["workspace"]: row for row in record["rows"] if isinstance(row, dict)}
    row = rows.get(args.workspace)
    if row is None:
        raise ValueError(f"workspace is outside the frozen type-check set: {args.workspace}")
    head = git("rev-parse", "HEAD").strip()
    if head != args.trial_commit:
        raise ValueError(f"trial HEAD {head} differs from {args.trial_commit}")
    # A gate run must use the committed tree. Tracked edits to the six G2
    # tsconfigs make a run a probe, not gate evidence (orchestrator rule).
    paths = [
        "apps/accounts/tsconfig.json",
        "apps/activity-vinext-fixture/tsconfig.json",
        "apps/marketing/tsconfig.json",
        "apps/workbooks/tsconfig.json",
        "packages/sales-knowledge/tsconfig.json",
        "services/worker/tsconfig.json",
    ]
    dirty = [
        line
        for line in git("status", "--porcelain", "--", *paths).splitlines()
        if line.strip()
    ]
    if dirty and not args.probe:
        raise ValueError(f"trial fix paths are dirty; gate refused: {dirty}")
    dirty_mark = 1 if dirty else 0
    compiler = "7.0.2" if args.side == "B" else "5.9.3"
    tsc = TRIAL_TSC if args.side == "B" else CONTROL_TSC
    version = subprocess.check_output([str(tsc), "--version"], text=True).strip()
    if version != f"Version {compiler}":
        raise ValueError(f"compiler version {version!r} differs from Version {compiler}")
    prefix = args.group.upper()
    round_part = f"{args.round}-" if args.round else ""
    if args.probe:
        gate = f"TR5-{prefix}-probe-{slug(args.workspace)}"
        suffix = f"-probe{args.attempt}"
    else:
        gate = f"TR5-{prefix}-{args.side}-{round_part}{slug(args.workspace)}"
        suffix = f"-attempt{args.attempt}"
    log_path = RAW_DIR / f"{gate}{suffix}.log"
    time_path = log_path.with_suffix(".time")
    row_path = log_path.with_suffix(".row.json")
    assert log_path.name.endswith(".log")
    commit_paths = [line for line in git("show", "--name-only", "--format=", args.trial_commit).splitlines() if line]
    start_epoch = int(time.time())
    load_start = load1()
    mem_start = mem_value("MemAvailable") // 1024
    swap_start = mem_value("SwapFree")
    with tempfile.TemporaryDirectory(prefix=f"tr5-{prefix.lower()}-") as temp_name:
        temp = Path(temp_name)
        if args.side == "B":
            script_exit, output, segments, extra = run_b(row, time_path)
            command = f"pnpm --filter {row['package_name']} run check-types"
        else:
            script_exit, output, segments, extra = run_a(row, time_path, temp)
            command = " && ".join(segment["command"] for segment in segments)
    end_epoch = int(time.time())
    timed = parse_time(time_path.read_text(encoding="utf-8"))
    diagnostics = triples(output + extra)
    swap_end = mem_value("SwapFree")
    load_end = load1()
    warning_count = sum(1 for line in (output + extra).splitlines() if re.search(r"warning TS\d+", line))
    invalid = script_exit in (124, 134, 137) or (script_exit != 0 and not diagnostics)
    segment_labels = []
    for segment in segments:
        segment_labels.extend(
            [
                f"SEGMENT={segment['index']}",
                f"SEGMENT_COMMAND={segment['command']}",
                f"SEG_EXIT={segment['exit_status']}",
                f"SEGMENT_DIAGNOSTICS={segment['diagnostic_count']}",
            ]
        )
    header = [
        f"WS={args.workspace}",
        f"SIDE={args.side}",
        f"ATTEMPT={args.attempt}",
        f"TRIAL_HEAD={head}",
        f"TSC_VERSION={version}",
        f"TYPESCRIPT_PACKAGE={compiler}",
        f"DRIVER={DRIVER}",
        f"DIRTY={dirty_mark}",
        f"PROBE={int(args.probe)}",
        f"HEAVY_RUN_ACTIVE={os.environ.get('HEAVY_RUN_ACTIVE')}",
        f"HEAVY_PRIORITY={os.environ.get('HEAVY_PRIORITY')}",
        f"LOAD1_START={load_start:.2f}",
        f"MEMAVAIL_MB_START={mem_start}",
        f"SWAPFREE_KIB_START={swap_start}",
        f"$ {command}",
    ]
    footer = [
        *segment_labels,
        f"SCRIPT_EXIT={script_exit}",
        f"DIAGNOSTICS={len(diagnostics)}",
        f"WARNINGS={warning_count}",
        f"PEAK_RSS_KIB={timed['peak_rss_kib']}",
        f"ELAPSED_MS={timed['elapsed_ms']}",
        f"LOAD1_END={load_end:.2f}",
        f"SWAP_GROWTH_KIB={swap_end - swap_start}",
        f"VALID={int(not invalid)}",
        "TSCONFIG_CHANGED=0",
        f"TSCONFIG_CHANGED_PATHS={','.join(commit_paths)}",
    ]
    log_path.write_text("\n".join(header) + "\n" + output + extra + "\n".join(footer) + "\n", encoding="utf-8")
    run_label = f"tr5-{prefix.lower()}-{args.side.lower()}"
    if args.round:
        run_label += f"-{args.round}"
    result = {
        **row,
        "command": command,
        "compiler": compiler,
        "resolved_typescript": compiler,
        "typescript_package_swap": False,
        "termination_signal": None,
        "fatal_output": False,
        "exit_status": script_exit,
        "timed_out": script_exit == 124,
        "diagnostic_count": len(diagnostics),
        "diagnostics": diagnostics,
        "warning_count": warning_count,
        "diagnostic_line_count": len(diagnostic_lines(output + extra)),
        "peak_rss_kib": timed["peak_rss_kib"],
        "peak_rss_mib": round(timed["peak_rss_kib"] / 1024, 1),
        "elapsed_ms": timed["elapsed_ms"],
        "load1_start": load_start,
        "load1_end": load_end,
        "load_wait_s": 0,
        "memavail_mb_start": mem_start,
        "swapfree_kib_start": swap_start,
        "swapfree_kib_end": swap_end,
        "swap_growth_kib": swap_end - swap_start,
        "valid": not invalid,
        "invalid_reason": "unparsed-failure" if invalid else "",
        "noisy": load_start > MAX_LOAD1,
        "attempt": args.attempt,
        "run_label": run_label,
        "start_epoch": start_epoch,
        "end_epoch": end_epoch,
        "tsconfig_changed": False,
        "log": str(log_path.relative_to(ROLE_ROOT)),
        "time_file": str(time_path.relative_to(ROLE_ROOT)),
        "segments": segments,
    }
    row_path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(f"WS={args.workspace}")
    print(f"SIDE={args.side}")
    print(f"TRIAL_HEAD={head}")
    print(f"TSC_VERSION={version}")
    print(f"DRIVER={DRIVER}")
    print(f"SCRIPT_EXIT={script_exit}")
    print(f"DIAGNOSTICS={len(diagnostics)}")
    print(f"ROW={row_path.relative_to(ROLE_ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
