#!/usr/bin/env python3
"""Run one TR6 beta gate in the trial worktree and print labeled evidence.

The caller runs this script through heavy-run.sh at priority p2. Every
subcommand measures the trial head from git and writes labeled lines to
standard output. Raw compiler output and a timing sidecar go to the track
raw-logs folder. The beta is a side install and never edits the main install.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import time
from pathlib import Path
from typing import Any

TRACK_DIR = Path(__file__).resolve().parents[3]
TRIAL_ROOT = Path("/home/daniebo/Desktop/rama-worktrees/ts7-trial")
RAW_DIR = TRACK_DIR / "evidence" / "phase3" / "trial" / "raw-logs"
TAGS_JSON = RAW_DIR / "TR6-registry-dist-tags.json"
BETA_DIR = TRIAL_ROOT / ".ts71-beta"
SCOPE = (
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "packages/types",
    "packages/domain",
    "apps/primary-advantage",
)
MAX_LOAD1 = 6.0
LOAD_WAIT_CAP_S = 60
DIAG_RE = re.compile(r"error TS\d+|warning TS\d+")


def git(*args: str) -> str:
    """Run one git read command in the trial worktree and return its output."""
    result = subprocess.run(
        ["git", "-C", str(TRIAL_ROOT), *args],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        check=True,
    )
    return result.stdout.strip()


def head() -> str:
    """Return the measured trial head commit id."""
    return git("rev-parse", "HEAD")


def dirty() -> int:
    """Return 1 when the scoped trial paths hold edits, otherwise 0."""
    out = git("status", "--porcelain", "--", *SCOPE)
    return int(bool(out))


def load1() -> float:
    """Return the one-minute load average."""
    return float(Path("/proc/loadavg").read_text(encoding="utf-8").split()[0])


def wait_for_load() -> tuple[float, int]:
    """Wait up to the 60 s cap for load1 to reach the MAX_LOAD1 gate."""
    started = time.monotonic()
    while True:
        current = load1()
        if current <= MAX_LOAD1 or time.monotonic() - started >= LOAD_WAIT_CAP_S:
            return current, int(time.monotonic() - started)
        time.sleep(5)


def header(extra: list[str] | None = None) -> list[str]:
    """Build the labeled header lines shared by every TR6 gate log."""
    lines = [
        f"TRIAL_HEAD={head()}",
        f"DIRTY={dirty()}",
        "PROBE=0",
        f"HEAVY_RUN_ACTIVE={os.environ.get('HEAVY_RUN_ACTIVE', '')}",
        f"HEAVY_PRIORITY={os.environ.get('HEAVY_PRIORITY', '')}",
    ]
    if extra:
        lines.extend(extra)
    return lines


def emit(lines: list[str]) -> None:
    """Print labeled lines to standard output and flush them."""
    print("\n".join(lines), flush=True)


def write_meta(gate_id: str, meta: dict[str, Any]) -> None:
    """Write a timing sidecar for one gate."""
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    (RAW_DIR / f"TR6-{gate_id}.meta.json").write_text(
        json.dumps(meta, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )


def beta_tag() -> str:
    """Return the beta version saved by the registry gate."""
    data = json.loads(TAGS_JSON.read_text(encoding="utf-8"))
    return str(data["beta"])


def stable_version() -> str:
    """Return the trial main TypeScript version without its prefix."""
    out = subprocess.check_output(
        [str(TRIAL_ROOT / "node_modules" / ".bin" / "tsc"), "-v"],
        cwd=TRIAL_ROOT,
        text=True,
    ).strip()
    return out.removeprefix("Version ")


def run_timed(command: str, cwd: Path, log_name: str) -> tuple[int, int, float, str]:
    """Run one compiler command under /usr/bin/time -v and return its result."""
    timed = f"/usr/bin/time -v bash -c {json.dumps(command)}"
    start = time.monotonic()
    result = subprocess.run(
        ["bash", "-c", timed],
        cwd=cwd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        check=False,
        timeout=600,
    )
    elapsed = time.monotonic() - start
    text = result.stdout
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    (RAW_DIR / log_name).write_text(text, encoding="utf-8")
    diagnostics = len(DIAG_RE.findall(text))
    return result.returncode, diagnostics, elapsed, text


def sub_registry(args: argparse.Namespace) -> int:
    """Capture the npm dist tags and label the beta version."""
    started = time.monotonic()
    start_epoch = int(time.time())
    raw = subprocess.check_output(
        ["npm", "view", "typescript", "dist-tags", "--json"],
        cwd=TRIAL_ROOT,
        text=True,
        timeout=180,
    )
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    TAGS_JSON.write_text(raw, encoding="utf-8")
    (RAW_DIR / "TR6-registry.log").write_text(raw, encoding="utf-8")
    tag = beta_tag()
    elapsed = time.monotonic() - started
    emit(header([f"TS_BETA_TAG={tag}"]))
    write_meta("registry", {
        "id": "TR6-registry", "start_epoch": start_epoch, "elapsed_s": round(elapsed, 3),
        "wall_total_s": round(elapsed, 3), "retries": 0, "exit": 0, "beta_tag": tag,
    })
    return 0


def sub_install(args: argparse.Namespace) -> int:
    """Install the beta into the isolated side directory without touching locks."""
    started = time.monotonic()
    start_epoch = int(time.time())
    observed, waited = wait_for_load()
    command = (
        "PUPPETEER_SKIP_DOWNLOAD=1 timeout 900 npm install "
        f"--prefix {BETA_DIR} --no-package-lock --ignore-scripts "
        f"typescript@{args.beta}"
    )
    result = subprocess.run(
        ["bash", "-c", command],
        cwd=TRIAL_ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        check=False,
    )
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    (RAW_DIR / "TR6-install-beta.output.log").write_text(result.stdout, encoding="utf-8")
    lock_changed = int(bool(
        git("status", "--porcelain", "--", "pnpm-lock.yaml", "pnpm-workspace.yaml")
    ))
    elapsed = time.monotonic() - started
    version = subprocess.check_output(
        [str(BETA_DIR / "node_modules" / ".bin" / "tsc"), "-v"],
        cwd=TRIAL_ROOT,
        text=True,
    ).strip()
    emit(header([
        f"LOAD1={observed:.2f}", f"LOAD_WAIT_S={waited}",
        f"TSC_VERSION={version}", f"LOCK_CHANGED={lock_changed}",
        "pnpm-lock.yaml unchanged" if lock_changed == 0 else "pnpm-lock.yaml changed",
        "pnpm-workspace.yaml unchanged" if lock_changed == 0 else "pnpm-workspace.yaml changed",
    ]))
    write_meta("install-beta", {
        "id": "TR6-install-beta", "start_epoch": start_epoch,
        "elapsed_s": round(elapsed - waited, 3), "wall_total_s": round(elapsed, 3),
        "retries": 0, "exit": result.returncode, "beta_tag": args.beta,
        "installed_version": version.removeprefix("Version "),
        "observed_load": observed, "load_wait_s": waited,
    })
    return result.returncode


def sub_pair(args: argparse.Namespace) -> int:
    """Run the paired stable and beta type checks for one workspace."""
    started = time.monotonic()
    start_epoch = int(time.time())
    observed, waited = wait_for_load()
    workspace = args.workspace
    cwd = TRIAL_ROOT / workspace
    env_prefix = (
        "NODE_OPTIONS=--max-old-space-size=6144 "
        if workspace == "apps/primary-advantage" else ""
    )
    stable_cmd = f"{env_prefix}{TRIAL_ROOT}/node_modules/.bin/tsc --noEmit"
    beta_cmd = f"{env_prefix}{BETA_DIR}/node_modules/.bin/tsc --noEmit"
    exit_a, diag_a, _, _ = run_timed(
        stable_cmd, cwd, f"TR6-pair-{args.slug}-stable.log"
    )
    exit_b, diag_b, _, _ = run_timed(
        beta_cmd, cwd, f"TR6-pair-{args.slug}-beta.log"
    )
    beta_version = subprocess.check_output(
        [str(BETA_DIR / "node_modules" / ".bin" / "tsc"), "-v"],
        cwd=TRIAL_ROOT, text=True,
    ).strip()
    stable_raw = subprocess.check_output(
        [str(TRIAL_ROOT / "node_modules" / ".bin" / "tsc"), "-v"],
        cwd=TRIAL_ROOT, text=True,
    ).strip()
    elapsed = time.monotonic() - started
    emit(header([
        f"WS={workspace}", f"LOAD1={observed:.2f}", f"LOAD_WAIT_S={waited}",
        f"TSC_VERSION={beta_version}", f"STABLE_TSC_VERSION={stable_raw}",
        f"EXIT_A={exit_a}", f"DIAG_A={diag_a}",
        f"EXIT_B={exit_b}", f"DIAG_B={diag_b}",
    ]))
    write_meta(f"pair-{args.slug}", {
        "id": f"TR6-pair-{args.slug}", "start_epoch": start_epoch,
        "elapsed_s": round(elapsed - waited, 3), "wall_total_s": round(elapsed, 3),
        "retries": 0, "exit": 0, "exit_a": exit_a, "diag_a": diag_a,
        "exit_b": exit_b, "diag_b": diag_b, "observed_load": observed,
        "load_wait_s": waited, "workspace": workspace,
    })
    return 0


def sub_restore(args: argparse.Namespace) -> int:
    """Verify the trial returned to a single stable TypeScript install."""
    started = time.monotonic()
    start_epoch = int(time.time())
    observed, waited = wait_for_load()
    version = subprocess.check_output(
        [str(TRIAL_ROOT / "node_modules" / ".bin" / "tsc"), "-v"],
        cwd=TRIAL_ROOT, text=True,
    ).strip()
    resolved = subprocess.run(
        ["pnpm", "why", "typescript"],
        cwd=TRIAL_ROOT, text=True, stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT, check=False,
    ).stdout
    found_one = int(bool(re.search(r"^Found 1 version of typescript\s*$", resolved, re.M)))
    match = re.search(r"^typescript@(\d+\.\d+\.\d+)", resolved, re.M)
    resolved_version = match.group(1) if match else ""
    ts_single = int(found_one == 1 and resolved_version == args.stable)
    elapsed = time.monotonic() - started
    emit(header([
        f"LOAD1={observed:.2f}", f"LOAD_WAIT_S={waited}",
        f"TSC_VERSION={version}", f"TS_SINGLE={ts_single}",
        f"RESOLVED_TYPESCRIPT={resolved_version}",
    ]))
    write_meta("restore", {
        "id": "TR6-restore", "start_epoch": start_epoch,
        "elapsed_s": round(elapsed - waited, 3), "wall_total_s": round(elapsed, 3),
        "retries": 0, "exit": 0, "tsc_version": version.removeprefix("Version "),
        "ts_single": ts_single, "observed_load": observed, "load_wait_s": waited,
    })
    return 0 if ts_single == 1 else 1


def build_parser() -> argparse.ArgumentParser:
    """Build the subcommand parser for the four TR6 gates."""
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="gate", required=True)
    sub.add_parser("registry").set_defaults(func=sub_registry)
    install = sub.add_parser("install")
    install.add_argument("--beta", default="7.1.0-beta")
    install.set_defaults(func=sub_install)
    pair = sub.add_parser("pair")
    pair.add_argument("workspace")
    pair.add_argument("slug")
    pair.set_defaults(func=sub_pair)
    restore = sub.add_parser("restore")
    restore.add_argument("--stable", default="7.0.2")
    restore.set_defaults(func=sub_restore)
    return parser


def main() -> int:
    """Dispatch one TR6 gate and return its exit code."""
    args = build_parser().parse_args()
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())
