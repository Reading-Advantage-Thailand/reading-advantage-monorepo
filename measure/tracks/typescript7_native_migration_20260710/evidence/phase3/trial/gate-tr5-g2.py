#!/usr/bin/env python3
"""Run one TR5 G2 build, runtime probe, or test gate in the trial worktree."""

from __future__ import annotations

import argparse
import json
import os
import re
import shlex
import socket
import subprocess
import time
from pathlib import Path
from typing import Any

TRACK_DIR = Path(__file__).resolve().parents[3]
ROLE_ROOT = TRACK_DIR.parents[2]
TRIAL_ROOT = Path("/home/daniebo/Desktop/rama-worktrees/ts7-trial")
RAW_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
TESTS = TRACK_DIR / "evidence" / "phase3" / "trial" / "tests-ts7.json"
DRIVER = str((TRACK_DIR / "evidence" / "phase3" / "trial" / "gate-tr5-g2.py").relative_to(ROLE_ROOT))
MARKER = "Verify the shared package renders under Vinext."
G2_PATHS = (
    "apps/accounts/tsconfig.json",
    "apps/activity-vinext-fixture/tsconfig.json",
    "apps/marketing/tsconfig.json",
    "apps/workbooks/tsconfig.json",
    "packages/sales-knowledge/tsconfig.json",
    "services/worker/tsconfig.json",
)


def git(*args: str) -> str:
    """Run one git read command in the trial worktree."""
    return subprocess.check_output(["git", "-C", str(TRIAL_ROOT), *args], text=True)


def free_port() -> int:
    """Reserve and release a local TCP port."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def run(cmd: str, cwd: Path, timeout: int = 1500) -> tuple[int, str]:
    """Run one shell command and return its exit code and combined output."""
    result = subprocess.run(
        ["bash", "-c", cmd],
        cwd=cwd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        timeout=timeout,
        check=False,
    )
    return result.returncode, result.stdout


def header(args: argparse.Namespace) -> list[str]:
    """Build the common labeled header lines for one gate log."""
    dirty = git("status", "--porcelain", "--", *G2_PATHS).strip()
    return [
        f"WS={args.workspace}",
        f"TRIAL_HEAD={git('rev-parse', 'HEAD').strip()}",
        f"DIRTY={int(bool(dirty))}",
        "PROBE=0",
        f"START_EPOCH={int(time.time())}",
        f"DRIVER={DRIVER}",
        f"HEAVY_RUN_ACTIVE={os.environ.get('HEAVY_RUN_ACTIVE')}",
        f"HEAVY_PRIORITY={os.environ.get('HEAVY_PRIORITY')}",
    ]


def http_status(port: int, path: str) -> int:
    """Read the HTTP status of one local path."""
    result = subprocess.run(
        ["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}", f"http://127.0.0.1:{port}{path}"],
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        text=True,
        check=False,
        timeout=30,
    )
    try:
        return int(result.stdout.strip())
    except ValueError:
        return 0


def probe_server(port: int, workspace: str, need_marker: bool) -> tuple[int, int, bool]:
    """Start a compiled server and probe the root and the protected route."""
    cwd = TRIAL_ROOT / workspace
    cmd = f"node {TRIAL_ROOT}/node_modules/vinext/dist/cli.js start"
    env_prefix = f"PORT={port} HOSTNAME=127.0.0.1 NODE_ENV=production "
    if workspace == "apps/marketing":
        env_prefix += "DATABASE_URL=postgresql://runtime_probe:unused@127.0.0.1:59999/marketing "
    proc = subprocess.Popen(
        ["bash", "-c", env_prefix + cmd],
        cwd=cwd,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
    )
    root = 0
    try:
        for _ in range(80):
            if proc.poll() is not None:
                break
            root = http_status(port, "/")
            if root:
                break
            time.sleep(0.25)
        protected = http_status(port, "/api/campaigns") if workspace == "apps/marketing" else 0
        marker = False
        if need_marker:
            body = subprocess.run(
                ["curl", "-s", f"http://127.0.0.1:{port}/"],
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                text=True,
                check=False,
                timeout=30,
            ).stdout
            marker = MARKER in body
        return root, protected, marker
    finally:
        try:
            os.killpg(proc.pid, 15)
        except ProcessLookupError:
            pass
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            os.killpg(proc.pid, 9)


def build_gate(args: argparse.Namespace) -> tuple[int, list[str]]:
    """Run one vinext build gate and its new-file check."""
    lines = header(args)
    port = free_port()
    t0 = int(time.time())
    if args.workspace == "apps/marketing":
        command = (
            f"rm -rf apps/marketing/dist && "
            f"MARKETING_RUNTIME_SMOKE_PORT={port} pnpm --filter marketing build"
        )
    else:
        pre = ""
        for dep in ("packages/activity-react", "packages/activity-runtime"):
            if not (TRIAL_ROOT / dep / "dist").is_dir():
                pre += f"pnpm --filter {dep.split('/')[-1]} build && "
        command = f"rm -rf apps/activity-vinext-fixture/dist && {pre}pnpm --filter activity-vinext-fixture build"
    lines.append(f"$ {command}")
    rc, output = run(command, TRIAL_ROOT)
    label = "BUILD_BEFORE" if args.phase == "pre" else "BUILD_AFTER"
    lines.append(f"{label}={rc}")
    _, count = run(
        f"find {args.workspace}/dist -type f -newermt '@{t0}' | wc -l", TRIAL_ROOT, timeout=60
    )
    lines.append(f"NEWFILES={count.strip() if rc == 0 else 0}")
    if args.workspace == "apps/marketing" and rc == 0:
        root, protected, _ = probe_server(port, "apps/marketing", False)
        lines.append(f"HTTP_ROOT={root}")
        lines.append(f"HTTP_CAMPAIGNS={protected}")
    lines.append(f"WS_EXIT={rc}")
    return 0, lines + [output]


def probe_gate(args: argparse.Namespace) -> tuple[int, list[str]]:
    """Run the fixture runtime probe gate."""
    lines = header(args)
    port = free_port()
    status, _, marker = probe_server(port, "apps/activity-vinext-fixture", True)
    lines.append(f"HTTP_STATUS={status}")
    lines.append(f"MARKER_FOUND={int(marker)}")
    return 0, lines


def test_gate(args: argparse.Namespace) -> tuple[int, list[str]]:
    """Run one workspace test gate with the TR3 command."""
    lines = header(args)
    record = json.loads(TESTS.read_text(encoding="utf-8"))
    row = next(r for r in record["rows"] if r.get("workspace") == args.workspace)
    script = row["script"].strip()
    if script in ("vitest run", "vitest run --maxWorkers=1"):
        command = f"pnpm --filter {row['package_name']} exec vitest run --maxWorkers=1"
    elif script == "jest" or script.startswith("jest "):
        command = f"pnpm --filter {row['package_name']} exec jest --maxWorkers=1"
    else:
        match = re.match(r"^node --test (\S+)$", script)
        if match is None:
            raise ValueError(f"unknown test script form: {script}")
        command = f"pnpm --filter {row['package_name']} exec node --test {match.group(1)}"
    lines.append(f"$ CI=1 timeout 1500 {command}")
    rc, output = run(f"CI=1 timeout 1500 {command}", TRIAL_ROOT)
    lines.append(f"TEST_EXIT={rc}")
    return 0, lines + [output]


def main() -> int:
    """Dispatch one requested gate kind."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--kind", choices=("build", "probe", "test"), required=True)
    parser.add_argument("--workspace", required=True)
    parser.add_argument("--phase", choices=("pre", "post"), default="post")
    parser.add_argument("--gate-id", required=True)
    args = parser.parse_args()
    if os.environ.get("HEAVY_RUN_ACTIVE") != "1" or os.environ.get("HEAVY_PRIORITY") != "p2":
        raise ValueError("gate-tr5-g2.py must run inside heavy-run at p2")
    if args.kind == "build":
        exit_code, lines = build_gate(args)
    elif args.kind == "probe":
        exit_code, lines = probe_gate(args)
    else:
        exit_code, lines = test_gate(args)
    lines.append(f"END_EPOCH={int(time.time())}")
    log = RAW_DIR / f"{args.gate_id}.log"
    log.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"GATE={args.gate_id}")
    print(f"WS={args.workspace}")
    print(f"TRIAL_HEAD={git('rev-parse', 'HEAD').strip()}")
    print(f"EXIT={exit_code}")
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
