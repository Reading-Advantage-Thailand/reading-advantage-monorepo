"""Review A probe: test the Phase 8 step-5 guard against a fake rerun log.

The probe copies the Phase 8 evidence folder to a scratch folder, replaces the
step-5 rerun log with a stub, and runs the closeout guard. It writes only
inside the scratch folder.

Usage: python3 review-a-probe-step5-rerun.py <scratch-root>
"""

import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TRACK = "measure/tracks/typescript7_native_migration_20260710"
EVIDENCE = ROOT / TRACK / "evidence" / "phase8"

STUBS = {
    "ok-only": "OK\n",
    "ok-and-54": (
        "Ran 54 tests in 11.047s\n\nOK\n"
    ),
    "ok-no-exit": "Ran 55 tests in 11.222s\n\nOK\n",
}


def run_guard(evidence_dir: Path) -> tuple[int, str]:
    """Run the Phase 8 closeout guard against a scratch evidence folder.

    Args:
        evidence_dir: The scratch evidence folder.

    Returns:
        The exit code and the last output lines.
    """
    env = dict(os.environ)
    env["P8_EVIDENCE_DIR"] = str(evidence_dir)
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    env["P8_PHASE_BASE"] = "533bee02285b0f95285621937c680039684b74cb"
    env["P8_CODE_BASE"] = "56524526fe78145e84ca7e2fbd9f69252273ccd5"
    env["P8_ROLE_DIR"] = "/home/daniebo/Desktop/rama-worktrees/ts7-phase5"
    env["P8_CTRL_DIR"] = "/home/daniebo/Desktop/rama-worktrees/ts7-control-p8"
    env["P8_CAND_DIR"] = "/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p8"
    env["P8_P5_CAND_DIR"] = "/home/daniebo/Desktop/rama-worktrees/ts7-candidate"
    env["P8_P6_CAND_DIR"] = "/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6"
    env["P8_P7_CAND_DIR"] = "/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7"
    env["P8_PROBE_DIR"] = "/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe"
    env["P8_GREEN_COMMITS"] = (
        "011ac5beb 5eb74a291 a93975ec2 78a04e475 1a0dd3b27 63e23d4b3 e0e21a3bf "
        "b66386c9d dd4d7c898 7b7d0856c 968a343ca efb351ed0 e242cb6c8"
    )
    module = "measure.tests.test_typescript7_native_migration_phase8_revalidation"
    command = [
        "python3", "-m", "unittest", "-v",
        f"{module}.P8PhaseTests.test_closeout_step5_phase8_module",
    ]
    proc = subprocess.run(command, cwd=str(ROOT), env=env, capture_output=True, text=True)
    tail = (proc.stdout + proc.stderr).splitlines()[-3:]
    return proc.returncode, " | ".join(tail)


def main() -> int:
    """Run each rerun-log stub.

    Returns:
        0 when the probe ran.
    """
    scratch = Path(sys.argv[1])
    if scratch.exists():
        shutil.rmtree(scratch)
    scratch.mkdir(parents=True)
    for label, stub in STUBS.items():
        work = scratch / f"stub-{label}"
        shutil.copytree(EVIDENCE, work)
        rerun = work / "raw-logs" / "P8-closeout-phase8-module-rerun.log"
        rerun.write_text(stub)
        code, tail = run_guard(work)
        print(f"{label} | exit {code} | {tail}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
