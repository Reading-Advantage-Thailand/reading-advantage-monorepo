#!/usr/bin/env python3
"""Decide whether a captured gate finished or suffered a tool failure.

The check reads three files for one gate: <prefix>.log holds the
command output, <prefix>.exit holds the child exit code, and
<prefix>-wrapper.log holds the new heavy-run wrapper lines. The
wrapper log carries the `job ended exit <code>` line. The check
matches that line with the exit file, rejects infrastructure codes
2, 64, 65, 70, 75, 76, 77, 78, 124, and 201, rejects OOM-kill and
hang-kill lines, and verifies the structured summary marker for the
gate: a Jest run summary, clean or counted tsc diagnostics, an
ESLint error line or error count for a nonzero lint exit (a zero
lint exit needs a zero-error summary or no error line), or the
Next compile marker for a zero build exit and a fatal marker
(`Failed to compile`, `Build error occurred`, or an `Error`
line) for a nonzero build exit. Unrelated prose never counts.
It prints gate=<name> status=<FINISHED|TOOL-FAILURE> exit=<n>
marker=<0|1> reason=<name> and exits 0 on FINISHED, 1 on
TOOL-FAILURE, and 2 on a setup failure.
"""
import re
import sys
import tempfile
from pathlib import Path

INFRA_CODES = {2, 64, 65, 70, 75, 76, 77, 78, 124, 201}
WRAPPER_RE = re.compile(r"job ended exit (\d+)")
OOM_RE = re.compile(r"(?i)(out of memory|javascript heap|oom-kill|oom kill)")
HANG_RE = re.compile(r"(?i)(hang-kill|hang kill|deadline exceeded)")
LINT_ERROR_LINE_RE = re.compile(r"^\s*\d+:\d+\s+error\s+\S+", re.M)
LINT_SUMMARY_RE = re.compile(r"✖\s+(\d+)\s+problems?\s+\((\d+)\s+errors?,")
BUILD_FATAL_RE = re.compile(r"(?m)^(Failed to compile|> Build error occurred|Error\s+)")


def gate_kind(name):
    """Map the gate path name to its parser kind."""
    lowered = name.lower()
    if "check-types" in lowered:
        return "check-types"
    if "lint" in lowered:
        return "lint"
    if "build" in lowered:
        return "build"
    if "test" in lowered:
        return "test"
    return None


def has_marker(kind, log, exit_code):
    """Verify the structured summary marker for the gate kind."""
    if kind == "test":
        return re.search(r"^Tests:\s+\d+", log, re.M) is not None
    if kind == "check-types":
        if "Found 0 errors" in log:
            return True
        return exit_code == 0 and re.search(r"error TS\d+", log) is None
    if kind == "lint":
        if exit_code == 0:
            summary = LINT_SUMMARY_RE.search(log)
            if summary:
                return int(summary.group(2)) == 0
            return LINT_ERROR_LINE_RE.search(log) is None
        summary = LINT_SUMMARY_RE.search(log)
        if summary:
            return int(summary.group(2)) > 0
        return LINT_ERROR_LINE_RE.search(log) is not None
    if kind == "build":
        if exit_code == 0:
            return "Compiled successfully" in log
        return BUILD_FATAL_RE.search(log) is not None
    return False


def evaluate(name, log, exit_code, wrapper):
    """Return (status, marker_bool, reason) for the captured triple."""
    if exit_code in INFRA_CODES:
        return ("TOOL-FAILURE", False, "infrastructure_exit_%d" % exit_code)
    if OOM_RE.search(log) or OOM_RE.search(wrapper):
        return ("TOOL-FAILURE", False, "oom_kill")
    if HANG_RE.search(log) or HANG_RE.search(wrapper):
        return ("TOOL-FAILURE", False, "hang_kill")
    matches = WRAPPER_RE.findall(wrapper)
    if not matches or int(matches[-1]) != exit_code:
        return ("TOOL-FAILURE", False, "wrapper_exit_mismatch")
    marker = has_marker(gate_kind(name), log, exit_code)
    if not marker:
        return ("TOOL-FAILURE", False, "no_summary_marker")
    return ("FINISHED", True, "ok")


def read_triple(prefix):
    """Read the log, exit, and wrapper files, or report the gap."""
    log_path = Path(str(prefix) + ".log")
    exit_path = Path(str(prefix) + ".exit")
    wrapper_path = Path(str(prefix) + "-wrapper.log")
    for path in (log_path, exit_path, wrapper_path):
        if not path.exists():
            return None, "missing_file_%s" % path.name
    try:
        exit_code = int(exit_path.read_text(encoding="utf-8").strip().split()[0])
    except (ValueError, IndexError):
        return None, "exit_unparseable"
    log = log_path.read_text(encoding="utf-8", errors="replace")
    wrapper = wrapper_path.read_text(encoding="utf-8", errors="replace")
    return (log, exit_code, wrapper), None


def self_test():
    """Prove the check rejects bad gates. Returns (cases, failed)."""
    cases = []

    def triple(log, exit_code, wrapper, kind="test"):
        tmp = Path(tempfile.mkdtemp(prefix="gate-status-"))
        prefix = tmp / kind
        (tmp / (kind + ".log")).write_text(log, encoding="utf-8")
        (tmp / (kind + ".exit")).write_text(str(exit_code), encoding="utf-8")
        (tmp / (kind + "-wrapper.log")).write_text(wrapper, encoding="utf-8")
        return str(prefix)

    jest_ok = (
        "PASS src/a.test.ts\nTests:       5 passed, 5 total\n"
    )
    wrap_ok = "job started test\njob ended exit 1\n"
    lint_wrap = "job started lint\njob ended exit 1\n"
    build_wrap = "job started build\njob ended exit 1\n"
    cases.append(("finished failing suite", triple(jest_ok, 1, wrap_ok), 0, "FINISHED"))
    cases.append(("infra 124", triple(jest_ok, 124, "job ended exit 124\n"), 1, "TOOL-FAILURE"))
    cases.append(("infra 201", triple(jest_ok, 201, "job ended exit 201\n"), 1, "TOOL-FAILURE"))
    cases.append((
        "oom line",
        triple("FATAL ERROR: JavaScript heap out of memory\n", 1, "job ended exit 1\n"),
        1, "TOOL-FAILURE",
    ))
    cases.append((
        "hang line",
        triple("output\n", 1, "heavy-run: hang-kill after 3600s without output\njob ended exit 1\n"),
        1, "TOOL-FAILURE",
    ))
    cases.append((
        "wrapper mismatch",
        triple(jest_ok, 1, "job ended exit 0\n"),
        1, "TOOL-FAILURE",
    ))
    cases.append((
        "missing marker",
        triple("some output without a summary\n", 1, "job ended exit 1\n"),
        1, "TOOL-FAILURE",
    ))
    cases.append((
        "lint prose rejected",
        triple("We found a problem with the shared config.\n", 1, lint_wrap, "lint"),
        1, "TOOL-FAILURE",
    ))
    cases.append((
        "lint structured error finished",
        triple("/repo/a.ts\n  1:1  error  Bad  no-bad\n✖ 1 problem (1 error, 0 warnings)\n",
               1, lint_wrap, "lint"),
        0, "FINISHED",
    ))
    cases.append((
        "build fatal finished",
        triple("✓ Compiled successfully in 26.2s\n> Build error occurred\nError [Fatal]: bad.\n",
               1, build_wrap, "build"),
        0, "FINISHED",
    ))
    cases.append((
        "passed summary with exit 1 stays finished",
        triple("Test Suites: 5 passed, 5 total\nTests:       5 passed, 5 total\n",
               1, "job ended exit 1\n"),
        0, "FINISHED",
    ))
    cases.append((
        "lint diagnostic without summary finished",
        triple("/repo/a.ts\n  3:5  error  Bad  no-bad\n", 1, lint_wrap, "lint"),
        0, "FINISHED",
    ))
    failed = 0
    from subprocess import run as _run

    for label, prefix, want_code, want_status in cases:

        proc = _run(
            [sys.executable, __file__, prefix],
            capture_output=True, text=True,
        )
        line = proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else ""
        ok = proc.returncode == want_code and ("status=%s" % want_status) in line
        print("selftest_gate_status_%s=%s" % (label.replace(" ", "_"), "pass" if ok else "FAIL"))
        if not ok:
            failed += 1
            print("selftest_gate_status_detail=%s rc=%d line=%s" % (label, proc.returncode, line))
    return len([c for c in cases if c[1] is not None]), failed


def main(argv):
    if "--self-test" in argv[1:]:
        cases, failed = self_test_check_types_build()
        total_extra, failed_extra = self_test()
        total = cases + total_extra
        failed += failed_extra
        print("selftest_cases=%d selftest_failed=%d" % (total, failed))
        return 1 if failed else 0
    if len(argv) < 2:
        print("gate_status_usage_error=1 expected=<gates/<gate>> [--self-test]")
        return 2
    prefix = argv[1]
    name = Path(prefix).name
    if gate_kind(name) is None:
        print("gate=%s status=SETUP-FAILURE reason=unknown_gate" % name)
        return 2
    triple, error = read_triple(prefix)
    if error is not None:
        print("gate=%s status=SETUP-FAILURE reason=%s" % (name, error))
        return 2
    log, exit_code, wrapper = triple
    status, marker, reason = evaluate(name, log, exit_code, wrapper)
    print(
        "gate=%s status=%s exit=%d marker=%d reason=%s"
        % (name, status, exit_code, 1 if marker else 0, reason)
    )
    return 0 if status == "FINISHED" else 1


def self_test_check_types_build():
    """Cover the check-types clean run and the build marker."""
    from subprocess import run as _run
    import tempfile as _tf

    specs = [
        ("clean check-types", "check-types", "", 0, "job ended exit 0\n", 0, "FINISHED"),
        ("failed build", "build", "Failed to compile\n./x.ts\n", 1, "job ended exit 1\n", 0, "FINISHED"),
    ]
    failed = 0
    for label, kind, log, code, wrapper, want_code, want_status in specs:
        tmp = Path(_tf.mkdtemp(prefix="gate-status-"))
        prefix = str(tmp / kind)
        (tmp / (kind + ".log")).write_text(log, encoding="utf-8")
        (tmp / (kind + ".exit")).write_text(str(code), encoding="utf-8")
        (tmp / (kind + "-wrapper.log")).write_text(wrapper, encoding="utf-8")
        proc = _run([sys.executable, __file__, prefix], capture_output=True, text=True)
        line = proc.stdout.strip().splitlines()[-1] if proc.stdout.strip() else ""
        ok = proc.returncode == want_code and ("status=%s" % want_status) in line
        print("selftest_gate_status_%s=%s" % (label.replace(" ", "_"), "pass" if ok else "FAIL"))
        if not ok:
            failed += 1
    return len(specs), failed


if __name__ == "__main__":
    sys.exit(main(sys.argv))
