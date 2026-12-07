#!/usr/bin/env python3
"""Capture one TR3 trial test gate for a single workspace.

The caller runs this script inside heavy-run.sh, one workspace at a
time. The script waits for the PM load ceiling, runs the manifest test
command under `/usr/bin/time -v`, and writes the raw log, the time
file, and a per-gate result file under the track evidence folder. A
failing test never fails this harness. Only a harness defect exits
non-zero.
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


SCRIPT_DIR = Path(__file__).resolve().parent
TRACK_DIR = SCRIPT_DIR.parents[2]
ROLE_ROOT = TRACK_DIR.parents[2]
TRIAL_ROOT = Path("/home/daniebo/Desktop/rama-worktrees/ts7-trial")
RAW_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
TRIAL_RECORD = TRACK_DIR / "evidence" / "phase3" / "trial" / "trial-worktree.json"
MANIFEST_RE = re.compile(
    r"^(?:apps|packages|services)/[^/]+/package\.json$|^packages/integrations/[^/]+/package\.json$"
)
KEEP_RE = re.compile(
    r"FAIL|\u25cf|Test Files|Test Suites|Tests:|# (tests|pass|fail|skip)|not ok|"
    r"error TS\d+|warning TS\d+|No test files found|SHARD="
)
MAX_LOG_BYTES = 1024 * 1024
MAX_LOAD1 = 6.0
LOAD_WAIT_CAP_S = 60
WORKSPACE_TIMEOUT_S = 1500
EXPECTED_TSC = "Version 7.0.2"


sys.path.insert(0, str(ROLE_ROOT))
from measure.tests.test_typescript7_native_migration_phase3_trial import (  # noqa: E402
    _failure_line_count,
    _runner_from_script,
    parse_test_counts,
    parse_test_failures,
    parse_time_v,
    test_command,
)


def run_git(arguments: list[str], cwd: Path = ROLE_ROOT) -> str:
    """Run a git read command and return its output.

    Args:
        arguments: Git arguments after the repository path.
        cwd: Repository used for the command.

    Returns:
        Combined standard output and error text.
    """
    result = subprocess.run(
        ["git", "-C", str(cwd), *arguments],
        capture_output=True,
        text=True,
        check=True,
    )
    return result.stdout + result.stderr


def bounded_log(text: str) -> str:
    """Keep a log below 1 MiB without dropping summary or failure lines.

    Args:
        text: Full raw command output with header and footer.

    Returns:
        Original text, or a bounded head, tail, and matching-line extract.
    """
    if len(text.encode("utf-8")) <= MAX_LOG_BYTES:
        return text
    lines = text.splitlines()
    selected = set(range(min(400, len(lines))))
    selected.update(range(max(0, len(lines) - 400), len(lines)))
    selected.update(index for index, line in enumerate(lines) if KEEP_RE.search(line))
    kept = [lines[index] for index in sorted(selected)]
    prefix = f"TRUNCATED=1\nORIGINAL_LINES={len(lines)}\n"
    output = prefix + "\n".join(kept) + "\n"
    if len(output.encode("utf-8")) > MAX_LOG_BYTES:
        raise ValueError("failure lines alone exceed the 1 MiB log cap")
    return output


def proc_value(label: str) -> int:
    """Read an integer from a /proc/meminfo label.

    Args:
        label: Exact meminfo label.

    Returns:
        Labeled integer value.
    """
    for line in Path("/proc/meminfo").read_text(encoding="utf-8").splitlines():
        if line.startswith(label + ":"):
            return int(line.split()[1])
    raise ValueError(f"missing meminfo label: {label}")


def load1() -> float:
    """Read the current one-minute load average.

    Returns:
        One-minute load average.
    """
    return float(Path("/proc/loadavg").read_text(encoding="utf-8").split()[0])


def wait_for_load() -> tuple[float, int]:
    """Wait up to 60 seconds for load1 to reach the PM ceiling.

    Returns:
        Observed load average and seconds waited.
    """
    started = time.monotonic()
    while True:
        current = load1()
        if current <= MAX_LOAD1 or time.monotonic() - started >= LOAD_WAIT_CAP_S:
            return current, int(time.monotonic() - started)
        time.sleep(5)


def slug(value: str) -> str:
    """Make a stable file-name slug from a workspace path.

    Args:
        value: Workspace path.

    Returns:
        Lower-case file-name slug.
    """
    return re.sub(r"[^A-Za-z0-9]+", "-", value).strip("-")


def manifest_row(base_sha: str, workspace: str) -> dict[str, str]:
    """Read the package name and test script of one workspace.

    Args:
        base_sha: Trial base commit used for the manifest scan.
        workspace: Workspace path.

    Returns:
        Workspace, package name, and script text.
    """
    manifest = f"{workspace}/package.json"
    if not MANIFEST_RE.match(manifest):
        raise ValueError(f"workspace {workspace} is outside the manifest scan")
    data = json.loads(run_git(["show", f"{base_sha}:{manifest}"]))
    script = data.get("scripts", {}).get("test")
    if not isinstance(script, str) or not script.strip():
        raise ValueError(f"workspace {workspace} has no test script at {base_sha}")
    return {
        "workspace": workspace,
        "package_name": str(data.get("name", workspace)),
        "script": script.strip(),
    }


def git_test_files(workspace: str) -> int:
    """Count tracked test and spec files of one workspace.

    Args:
        workspace: Workspace path in the trial worktree.

    Returns:
        Number of tracked files with `.test.` or `.spec.` in the name.
    """
    files = run_git(["ls-files", workspace], TRIAL_ROOT).splitlines()
    return sum(1 for name in files if ".test." in name or ".spec." in name)


def timed_run(command: str, time_path: Path, out_path: Path, extra_env: dict[str, str] | None = None) -> None:
    """Run one shell command under time and timeout, capturing output.

    Args:
        command: Shell command text.
        time_path: File for `/usr/bin/time -v` output.
        out_path: File for combined standard output and error.
        extra_env: Extra environment entries for the test process.
    """
    env = {**os.environ, "CI": "1", "TURBO_CONCURRENCY": "1"}
    if extra_env:
        env.update(extra_env)
    with out_path.open("wb") as output:
        subprocess.run(
            ["/usr/bin/time", "-v", "-o", str(time_path), "timeout", str(WORKSPACE_TIMEOUT_S),
             "bash", "-c", command],
            cwd=TRIAL_ROOT,
            env=env,
            stdout=output,
            stderr=subprocess.STDOUT,
            check=False,
        )


def shard_run(command: str, shard: str, time_path: Path, out_path: Path) -> None:
    """Run one shard of a timed-out workspace under time and timeout.

    Args:
        command: Shard shell command text.
        shard: Shard label of the form `i/n`.
        time_path: File for `/usr/bin/time -v` output.
        out_path: File for combined standard output and error.
    """
    del shard
    timed_run(command, time_path, out_path)


def build_row(
    row_base: dict[str, str],
    runner: str,
    command: str,
    gate_id: str,
    test_files_git: int,
    observed_load: float,
    load_wait: int,
    memavail: int,
    swap_start: int,
    start_epoch: int,
    extra_env: dict[str, str] | None = None,
    tsc_version: str = EXPECTED_TSC,
) -> dict[str, Any]:
    """Run the workspace test command and build its evidence row.

    Args:
        row_base: Workspace, package name, and script.
        runner: Runner name from the script text.
        command: Exact trial test command.
        gate_id: Heavy gate id.
        test_files_git: Tracked test file count.
        observed_load: Load average before the run.
        load_wait: Seconds waited for the load ceiling.
        memavail: MemAvailable in MiB before the run.
        swap_start: SwapFree in KiB before the run.
        start_epoch: Epoch when the gate started.
        extra_env: Extra environment entries for the test process.
        tsc_version: Labeled TypeScript version printed into the log and row.

    Returns:
        Complete evidence row with validity and resource fields.
    """
    del start_epoch
    workspace = row_base["workspace"]
    stem = f"{gate_id}-{slug(workspace)}"
    log_rel = Path("measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs") / f"{stem}.log"
    time_rel = log_rel.with_suffix(".time")
    log_path = ROLE_ROOT / log_rel
    time_path = ROLE_ROOT / time_rel
    out_path = Path("/tmp/opencode") / f"{stem}.out"
    timed_run(command, time_path, out_path, extra_env)
    raw_text = out_path.read_text(encoding="utf-8", errors="replace")
    time_text = time_path.read_text(encoding="utf-8")
    normalized_time = "\n".join(line.lstrip() for line in time_text.splitlines()) + "\n"
    time_path.write_text(normalized_time, encoding="utf-8")
    parsed = parse_time_v(normalized_time)
    swap_end = proc_value("SwapFree")
    load_end = load1()
    exit_status = parsed["exit_status"]
    header = (
        f"WS={workspace}\nRUNNER={runner}\nTEST_FILES_GIT={test_files_git}\n"
        f"SCRIPT={row_base['script']}\nCMD={command}\n"
        f"EXTRA_ENV={';'.join(f'{k}={v}' for k, v in (extra_env or {}).items()) or 'none'}\n"
        f"TSC_VERSION={tsc_version}\n"
        f"LOAD1_START={observed_load:.2f}\nLOAD_WAIT_S={load_wait}\n"
        f"MEMAVAIL_MB_START={memavail}\nSWAPFREE_KIB_START={swap_start}\n"
    )
    footer = (
        f"WS_EXIT={exit_status}\n"
        f"PEAK_RSS_KIB={parsed['peak_rss_kib']}\nELAPSED_MS={parsed['elapsed_ms']}\n"
        f"LOAD1_START={observed_load:.2f}\nLOAD1_END={load_end:.2f}\n"
        f"SWAPFREE_KIB_END={swap_end}\n"
    )
    stored_text = bounded_log(header + raw_text + footer)
    reasons: list[str] = []
    counts: dict[str, Any] = {}
    failures: list[list[str]] = []
    shards: list[dict[str, Any]] = []
    if exit_status in (134, 137):
        reasons.append(f"exit-{exit_status}")
    try:
        counts = dict(parse_test_counts(stored_text, runner))
        failures = [list(pair) for pair in parse_test_failures(stored_text, runner)]
        if len(failures) != _failure_line_count(stored_text, runner):
            reasons.append("failure-lines-dropped")
    except ValueError:
        reasons.append("unparsed-summary")
        counts = {}
        failures = []
    no_test_files = test_files_git == 0
    if no_test_files:
        reasons.append("no-test-files")
    if exit_status == 0 and not no_test_files:
        total = counts.get("tests_total")
        if not isinstance(total, int) or total < 1:
            reasons.append("vacuous-pass")
    if exit_status == 124:
        shards = run_shards(row_base, runner, command, gate_id, stem)
        reasons.append("exit-124-sharded")
    row: dict[str, Any] = {
        **row_base,
        "runner": runner,
        "compiler": tsc_version.removeprefix("Version "),
        "command": command,
        "extra_env": extra_env or {},
        "exit_status": exit_status,
        "files_total": counts.get("files_total"),
        "files_failed": counts.get("files_failed"),
        "tests_total": counts.get("tests_total"),
        "tests_passed": counts.get("tests_passed"),
        "tests_failed": counts.get("tests_failed"),
        "tests_skipped": counts.get("tests_skipped"),
        "failures": failures,
        "shards": shards,
        "peak_rss_kib": parsed["peak_rss_kib"],
        "elapsed_ms": parsed["elapsed_ms"],
        "load1_start": round(observed_load, 2),
        "load_wait_s": load_wait,
        "valid": not reasons,
        "invalid_reason": ";".join(reasons),
        "no_test_files": no_test_files,
        "log": str(log_rel),
        "time_file": str(time_rel),
    }
    if reasons:
        row["unparsed_tail"] = stored_text.splitlines()[-20:]
    log_path.write_text(bounded_log(header + raw_text + footer), encoding="utf-8")
    print(f"WS={workspace}")
    print(f"RUNNER={runner}")
    print(f"TEST_FILES_GIT={test_files_git}")
    print(f"TSC_VERSION={tsc_version}")
    print(stored_text, end="" if stored_text.endswith("\n") else "\n")
    print(f"WS_EXIT={exit_status}")
    print(f"PEAK_RSS_KIB={parsed['peak_rss_kib']}")
    print(f"ELAPSED_MS={parsed['elapsed_ms']}")
    print(f"LOAD1_START={observed_load:.2f}")
    print(f"LOAD1_END={load_end:.2f}")
    print(f"SWAPFREE_KIB_END={swap_end}")
    print(f"VALID={int(not reasons)}")
    return row


def run_shards(
    row_base: dict[str, str],
    runner: str,
    command: str,
    gate_id: str,
    stem: str,
) -> list[dict[str, Any]]:
    """Rerun a timed-out workspace in shards and record each shard.

    Args:
        row_base: Workspace, package name, and script.
        runner: Runner name from the script text.
        command: Exact trial test command.
        gate_id: Heavy gate id.
        stem: File-name stem of the parent workspace run.

    Returns:
        Shard entries with labels, exit codes, and log paths.
    """
    workspace = row_base["workspace"]
    if runner == "node-test":
        return []
    total = 2
    shards: list[dict[str, Any]] = []
    for _round in (2, 4):
        total = _round
        shards = []
        complete = True
        for index in range(1, total + 1):
            label = f"{index}/{total}"
            shard_stem = f"{stem}-shard-{index}-of-{total}"
            shard_log_rel = Path(
                "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs"
            ) / f"{shard_stem}.log"
            shard_time_rel = shard_log_rel.with_suffix(".time")
            shard_log_path = ROLE_ROOT / shard_log_rel
            shard_time_path = ROLE_ROOT / shard_time_rel
            shard_out = Path("/tmp/opencode") / f"{shard_stem}.out"
            if runner == "vitest":
                shard_command = f"{command} --shard={label}"
            else:
                shard_command = f"{command} --shard={label}"
            header = f"WS={workspace}\nRUNNER={runner}\nSHARD={label}\nCMD={shard_command}\n"
            shard_run(shard_command, label, shard_time_path, shard_out)
            raw_text = shard_out.read_text(encoding="utf-8", errors="replace")
            shard_time_text = shard_time_path.read_text(encoding="utf-8")
            normalized = "\n".join(line.lstrip() for line in shard_time_text.splitlines()) + "\n"
            shard_time_path.write_text(normalized, encoding="utf-8")
            try:
                shard_parsed = parse_time_v(normalized)
            except ValueError:
                complete = False
                break
            shard_log_path.write_text(
                bounded_log(header + raw_text + f"SHARD={label}\nWS_EXIT={shard_parsed['exit_status']}\n"),
                encoding="utf-8",
            )
            print(f"SHARD={label}")
            print(f"WS_EXIT={shard_parsed['exit_status']}")
            shards.append(
                {
                    "shard": label,
                    "exit_status": shard_parsed["exit_status"],
                    "log": str(shard_log_rel),
                    "time_file": str(shard_time_rel),
                }
            )
            if shard_parsed["exit_status"] == 124:
                complete = False
                break
        if complete:
            return shards
    return shards


def main() -> int:
    """Run one workspace gate and save its result file.

    Returns:
        Zero when the harness completes. A test failure stays data.
    """
    parser = argparse.ArgumentParser()
    parser.add_argument("--workspace", required=True)
    parser.add_argument("--gate", required=True)
    parser.add_argument("--expect-tsc", default="", help="Bare TypeScript version expected in the run")
    parser.add_argument("--extra-env", action="append", default=[])
    args = parser.parse_args()
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    trial_record = json.loads(TRIAL_RECORD.read_text(encoding="utf-8"))
    base_sha = trial_record["worktree"]["base_sha"]
    compiler = trial_record["registry"]["chosen"]
    start_epoch = int(time.time())
    gate_load = load1()
    gate_memavail = proc_value("MemAvailable") // 1024
    gate_swap = proc_value("SwapFree")
    gate_disk = int(
        subprocess.check_output(["df", "--output=avail", "-m", "/home/daniebo"], text=True).splitlines()[-1]
    )
    print(f"GATE={args.gate}")
    print(f"CMD=capture-test-runs.py --workspace {args.workspace} --gate {args.gate}")
    print(f"START_EPOCH={start_epoch}")
    print(f"HEAVY_RUN_ACTIVE={os.environ.get('HEAVY_RUN_ACTIVE', '0')}")
    print(f"HEAVY_PRIORITY={os.environ.get('HEAVY_PRIORITY', '')}")
    print(f"LOAD1_START={gate_load:.2f}")
    print(f"MEMAVAIL_MB_START={gate_memavail}")
    print(f"SWAPFREE_KIB_START={gate_swap}")
    print(f"DISK_FREE_MB={gate_disk}")
    expected = args.expect_tsc or compiler
    resolved = subprocess.check_output(
        ["node", "-p", "require('typescript/package.json').version"], cwd=TRIAL_ROOT, text=True
    ).strip()
    version = f"Version {resolved}"
    if version != f"Version {expected}":
        raise ValueError(f"trial compiler {version!r} differs from Version {expected!r}")
    print(f"TSC_VERSION={version}")
    row_base = manifest_row(base_sha, args.workspace)
    runner = _runner_from_script(row_base["script"])
    command = test_command(row_base["package_name"], row_base["script"])
    extra_env: dict[str, str] = {}
    for item in args.extra_env:
        key, _, value = item.partition("=")
        if not key or not value:
            raise ValueError(f"extra env entry {item!r} is not KEY=VALUE")
        extra_env[key] = value
    test_files_git = git_test_files(args.workspace)
    observed_load, load_wait = wait_for_load()
    memavail = proc_value("MemAvailable") // 1024
    swap_start = proc_value("SwapFree")
    row = build_row(
        row_base, runner, command, args.gate, test_files_git,
        observed_load, load_wait, memavail, swap_start, start_epoch,
        extra_env, version,
    )
    swap_end = proc_value("SwapFree")
    elapsed = int(time.time()) - start_epoch
    result_path = RAW_DIR / f"{args.gate}.json"
    result_path.write_text(json.dumps({"gate": args.gate, "row": row}, indent=2) + "\n", encoding="utf-8")
    print(f"SWAPFREE_KIB_END={swap_end}")
    print(f"LOAD1_END={load1():.2f}")
    print("EXIT=0")
    print(f"ELAPSED_S={elapsed}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
