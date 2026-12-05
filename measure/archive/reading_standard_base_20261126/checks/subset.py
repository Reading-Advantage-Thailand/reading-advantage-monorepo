#!/usr/bin/env python3
"""Compare a final gate name set against its baseline by subset.

The recorded exit code is REQUIRED for every final comparison:
invoke as `subset.py <final> <baseline> --exit <code>`. A call
without --exit exits 2 with a clear message. The check exits 0
only when every name in the final file also occurs in the
baseline file. A disappeared failure is a pass. A new failure
blocks the phase. A nonzero exit also requires at least one
name: a nonzero run with an empty failure list exits 1 with
empty_failure_list=1, so it cannot pass as an empty subset
against a clean baseline. An empty final set passes only with
exit 0. It prints baseline_names=<n> final_names=<n>
new_names=<n> missing_names=<n> exit_code=<n> and exits 1 on a
new name.
"""
import sys
import tempfile
from pathlib import Path


def read_names(path):
    """Return the ordered unique non-empty lines of the file."""
    seen = set()
    names = []
    for line in Path(path).read_text(encoding="utf-8", errors="replace").splitlines():
        name = line.strip()
        if name and name not in seen:
            seen.add(name)
            names.append(name)
    return names


def compare(final_names, baseline_names):
    """Return (new_names, missing_names) for the two sets."""
    baseline = set(baseline_names)
    final = set(final_names)
    return sorted(final - baseline), sorted(baseline - final)


def self_test():
    """Prove the exit rule and the subset rule. Returns (cases, failed)."""
    from subprocess import run as _run

    cases = [
        ("exit required", ["a"], ["a", "b"], None, 2, "exit_required"),
        ("zero exit subset accepted", ["a"], ["a", "b"], "0", 0, "new_names=0"),
        ("zero exit new name rejected", ["a", "d"], ["a", "b"], "0", 1, "new_name=d"),
        ("zero exit empty final accepted", [], ["a", "b"], "0", 0, "final_names=0"),
        ("nonzero exit with empty final rejected", [], ["a", "b"], "1", 1, "empty_failure_list=1"),
        ("nonzero exit with subset names accepted", ["a"], ["a", "b"], "1", 0, "new_names=0"),
        ("nonzero exit with new name rejected", ["a", "z"], ["a", "b"], "1", 1, "new_name=z"),
    ]
    failed = 0
    for label, final, baseline, code, want_code, want_text in cases:
        tmp = Path(tempfile.mkdtemp(prefix="subset-"))
        final_path = tmp / "final.txt"
        baseline_path = tmp / "baseline.txt"
        final_path.write_text("\n".join(final) + ("\n" if final else ""), encoding="utf-8")
        baseline_path.write_text("\n".join(baseline) + ("\n" if baseline else ""), encoding="utf-8")
        argv = [sys.executable, __file__, str(final_path), str(baseline_path)]
        if code is not None:
            argv += ["--exit", code]
        proc = _run(argv, capture_output=True, text=True)
        ok = proc.returncode == want_code and want_text in proc.stdout
        print("selftest_subset_%s=%s" % (label.replace(" ", "_"), "pass" if ok else "FAIL"))
        if not ok:
            failed += 1
            print("selftest_subset_detail=%s rc=%d out=%s" % (label, proc.returncode, proc.stdout.strip()))
    return len(cases), failed


def main(argv):
    if "--self-test" in argv[1:]:
        cases, failed = self_test()
        print("selftest_cases=%d selftest_failed=%d" % (cases, failed))
        return 1 if failed else 0
    args = argv[1:]
    exit_code = None
    rest = []
    skip_next = False
    for i, arg in enumerate(argv[1:]):
        if skip_next:
            skip_next = False
            continue
        if arg == "--exit":
            try:
                exit_code = int(argv[1:][i + 1])
            except (ValueError, IndexError):
                print("subset_usage_error=1 expected=<final> <baseline> --exit <code>")
                return 2
            skip_next = True
            continue
        rest.append(arg)
    if exit_code is None:
        print("subset_usage_error=1 detail=exit_required expected=<final> <baseline> --exit <code>")
        return 2
    if len(rest) < 2:
        print("subset_usage_error=1 expected=<final> <baseline> --exit <code>")
        return 2
    final_path, baseline_path = Path(rest[0]), Path(rest[1])
    for path in (final_path, baseline_path):
        if not path.exists():
            print("subset_setup_error=1 reason=file_missing file=%s" % path)
            return 2
    final_names = read_names(final_path)
    baseline_names = read_names(baseline_path)
    new_names, missing_names = compare(final_names, baseline_names)
    print(
        "baseline_names=%d final_names=%d new_names=%d missing_names=%d exit_code=%d"
        % (len(set(baseline_names)), len(set(final_names)), len(new_names), len(missing_names), exit_code)
    )
    if exit_code != 0 and not final_names:
        print("empty_failure_list=1 exit_code=%d" % exit_code)
        return 1
    for name in new_names:
        print("new_name=%s" % name)
    return 1 if new_names else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
