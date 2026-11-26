#!/usr/bin/env python3
"""Compare a final gate name set against its baseline by subset.

The check exits 0 only when every name in the final file also
occurs in the baseline file. A disappeared failure is a pass.
A new failure blocks the phase. With --exit <code>, a nonzero
exit also requires at least one name: a nonzero run with an
empty failure list exits 1 with empty_failure_list=1, so it
cannot pass as an empty subset against a clean baseline. An
empty final set passes only with exit 0. It prints
baseline_names=<n> final_names=<n> new_names=<n>
missing_names=<n> and exits 1 on a new name.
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
    """Prove subset accepts losses and rejects additions."""
    from subprocess import run as _run

    cases = [
        ("new name rejected", ["a", "b", "d"], ["a", "b", "c"], 1, []),
        ("missing name accepted", ["a"], ["a", "b"], 0, []),
        ("empty final accepted", [], ["a", "b"], 0, []),
        ("non-subset rejected", ["a", "z"], ["a", "b"], 1, []),
        ("nonzero exit with empty final rejected", [], ["a", "b"], 1, ["--exit", "1"]),
        ("nonzero exit with subset names accepted", ["a"], ["a", "b"], 0, ["--exit", "1"]),
    ]
    failed = 0
    for label, final, baseline, want_code, extra in cases:
        tmp = Path(tempfile.mkdtemp(prefix="subset-"))
        final_path = tmp / "final.txt"
        baseline_path = tmp / "baseline.txt"
        final_path.write_text("\n".join(final) + ("\n" if final else ""), encoding="utf-8")
        baseline_path.write_text("\n".join(baseline) + ("\n" if baseline else ""), encoding="utf-8")
        proc = _run(
            [sys.executable, __file__, str(final_path), str(baseline_path)] + extra,
            capture_output=True, text=True,
        )
        ok = proc.returncode == want_code
        print("selftest_subset_%s=%s" % (label.replace(" ", "_"), "pass" if ok else "FAIL"))
        if not ok:
            failed += 1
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
                print("subset_usage_error=1 expected=<final> <baseline> [--exit <code>]")
                return 2
            skip_next = True
            continue
        rest.append(arg)
    if len(rest) < 2:
        print("subset_usage_error=1 expected=<final> <baseline> [--exit <code>]")
        return 2
    final_path, baseline_path = Path(rest[0]), Path(rest[1])
    for path in (final_path, baseline_path):
        if not path.exists():
            print("subset_setup_error=1 reason=file_missing file=%s" % path)
            return 2
    final_names = read_names(final_path)
    baseline_names = read_names(baseline_path)
    new_names, missing_names = compare(final_names, baseline_names)
    extra = " exit_code=%d" % exit_code if exit_code is not None else ""
    print(
        "baseline_names=%d final_names=%d new_names=%d missing_names=%d%s"
        % (len(set(baseline_names)), len(set(final_names)), len(new_names), len(missing_names), extra)
    )
    if exit_code is not None and exit_code != 0 and not final_names:
        print("empty_failure_list=1 exit_code=%d" % exit_code)
        return 1
    for name in new_names:
        print("new_name=%s" % name)
    return 1 if new_names else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
