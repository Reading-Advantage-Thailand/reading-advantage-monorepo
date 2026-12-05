#!/usr/bin/env python3
"""Extract failure names from one gate log.

The gate kind comes from the log file name: test, check-types,
lint, or build. Each kind has its own anchored pattern. The
script prints one name per line and exits 0. An empty log prints
no names, which is a valid baseline. An unknown gate kind is a
setup failure and exits 2.

Jest keeps every failed case with its suite: each `FAIL <path>`
line is a suite-level name, and each `✕` or `›` case line becomes
`<suite> :: <case>` under the most recent suite. The generic
`Test suite failed to run` line and `Console` noise are not
names. A case with no suite above it keeps its bare name.
ESLint names carry the scoped rule and the location.
Next build names keep fatal lines after compilation.
"""
import re
import sys
from pathlib import Path

JEST_SUITE_RE = re.compile(r"^FAIL\s+(\S+)\s*$")
JEST_CASE_RE = re.compile(r"^\s*[✕●]\s+(.+?)\s*$")
JEST_GENERIC = {"Test suite failed to run", "Console"}
TSC_RE = re.compile(r"^(.+?\(\d+,\d+\)):\s*error\s*(TS\d+):")
ESLINT_FILE_RE = re.compile(r"^[^\s].*\.(ts|tsx|js|jsx|mjs|cjs)$")
ESLINT_ERROR_RE = re.compile(r"^\s*(\d+:\d+)\s+error\s+(.+?)\s+(\S+)\s*$")
BUILD_FAIL_RE = re.compile(r"(?i)^(.*(?:failed to compile|module not found.*))\s*$")
BUILD_FATAL_RE = re.compile(r"^>\s*Build error occurred\s*$")
BUILD_NEXT_ERROR_RE = re.compile(r"^Error\s+(.+?)\s*$")


def gate_kind(name):
    """Map the log file name to its parser kind."""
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


def extract(kind, text):
    """Return the ordered unique failure names for the kind."""
    names = []
    if kind == "test":
        suite = None
        for line in text.splitlines():
            suite_match = JEST_SUITE_RE.match(line)
            if suite_match:
                suite = suite_match.group(1)
                names.append(suite)
                continue
            match = JEST_CASE_RE.match(line)
            if match:
                name = match.group(1)
                if name in JEST_GENERIC or name.startswith("Console "):
                    continue
                names.append("%s :: %s" % (suite, name) if suite else name)
    elif kind == "check-types":
        for line in text.splitlines():
            match = TSC_RE.match(line)
            if match:
                names.append("%s %s" % (match.group(2), match.group(1)))
    elif kind == "lint":
        current = None
        for line in text.splitlines():
            if ESLINT_FILE_RE.match(line):
                current = line.strip()
                continue
            match = ESLINT_ERROR_RE.match(line)
            if match and current is not None:
                names.append("%s %s:%s" % (match.group(3), current, match.group(1)))
    elif kind == "build":
        for line in text.splitlines():
            fatal = BUILD_FATAL_RE.match(line)
            if fatal:
                names.append("Build error occurred")
                continue
            error = BUILD_NEXT_ERROR_RE.match(line)
            if error:
                names.append("Error %s" % error.group(1).strip()[:190])
                continue
            match = BUILD_FAIL_RE.match(line)
            if match:
                names.append(match.group(1).strip()[:200])
    seen = set()
    unique = []
    for name in names:
        if name not in seen:
            seen.add(name)
            unique.append(name)
    return unique


def self_test():
    """Prove each parser keeps identities. Returns (cases, failed)."""
    cases = [
        ("jest", "sample-test.log",
         "FAIL src/a.test.ts\n● Suite › case one\n✕ Suite › case one\nTests: 1 failed\n",
         ["src/a.test.ts", "src/a.test.ts :: Suite › case one"]),
        ("jest-two-suites", "sample-test.log",
         "FAIL src/a.test.ts\n  ● Test suite failed to run\nFAIL src/b.test.ts\n  ● Test suite failed to run\nTests: 2 failed\n",
         ["src/a.test.ts", "src/b.test.ts"]),
        ("jest-console-excluded", "sample-test.log",
         "FAIL src/a.test.ts\n  ● Console\n    console.warn\n      message\n  ● Test suite failed to run\n",
         ["src/a.test.ts"]),
        ("jest-setup-failure", "sample-test.log",
         "FAIL src/c.test.ts\n  ● Test suite failed to run\n\n    Cannot find module 'x' from 'src/c.test.ts'\n",
         ["src/c.test.ts"]),
        ("jest-no-suite-fallback", "sample-test.log",
         "● Suite › case one\nTests: 1 failed\n",
         ["Suite › case one"]),
        ("tsc", "baseline-check-types.log",
         "src/a.ts(3,5): error TS2322: Type bad.\nFound 1 error.\n",
         ["TS2322 src/a.ts(3,5)"]),
        ("eslint", "baseline-lint.log",
         "/repo/src/a.ts\n  3:5  error  Avoid foo  no-foo\n",
         ["no-foo /repo/src/a.ts:3:5"]),
        ("eslint-scoped", "sample-lint-scoped-error.log",
         "/repo/src/flags.ts\n  12:4  error  Unexpected any. Specify a different type  @typescript-eslint/no-explicit-any\n",
         ["@typescript-eslint/no-explicit-any /repo/src/flags.ts:12:4"]),
        ("build", "baseline-build.log",
         "Failed to compile\nModule not found: x\n",
         ["Failed to compile", "Module not found: x"]),
        ("build-fatal", "sample-build-fatal.log",
         "✓ Compiled successfully in 26.2s\n> Build error occurred\nError [SecurityFatalError]: Your version is bad.\n",
         ["Build error occurred", "Error [SecurityFatalError]: Your version is bad."]),
        ("empty", "baseline-test.log", "", []),
    ]
    failed = 0
    for label, filename, log, want in cases:
        got = extract(gate_kind(filename), log)
        ok = got == want
        print("selftest_gate_names_%s=%s" % (label, "pass" if ok else "FAIL"))
        if not ok:
            failed += 1
            print("selftest_gate_names_detail=%s got=%s want=%s" % (label, got, want))
    swapped_cases, swapped_failed = self_test_swapped()
    return len(cases) + swapped_cases, failed + swapped_failed


def self_test_swapped():
    """Prove a case swap between suites changes the name set.

    Reads the swapped fixtures and asserts each set holds a name
    the other lacks, so the subset comparison fails both ways.
    Returns (cases, failed).
    """
    fixture_dir = Path(__file__).resolve().parent / "fixtures" / "gates"
    names_a = extract("test", (fixture_dir / "test-swapped-a.log").read_text(encoding="utf-8"))
    names_b = extract("test", (fixture_dir / "test-swapped-b.log").read_text(encoding="utf-8"))
    only_a = sorted(set(names_a) - set(names_b))
    only_b = sorted(set(names_b) - set(names_a))
    ok = bool(only_a) and bool(only_b)
    print("selftest_gate_names_swapped-subset-fails=%s" % ("pass" if ok else "FAIL"))
    if not ok:
        print("selftest_gate_names_detail=swap a=%s b=%s" % (names_a, names_b))
        return 1, 1
    print("selftest_gate_names_only-a=%s" % only_a[0])
    print("selftest_gate_names_only-b=%s" % only_b[0])
    return 1, 0


def main(argv):
    if "--self-test" in argv[1:]:
        cases, failed = self_test()
        print("selftest_cases=%d selftest_failed=%d" % (cases, failed))
        return 1 if failed else 0
    if len(argv) < 2:
        print("gate_names_usage_error=1 expected=<gates/<gate>.log>")
        return 2
    path = Path(argv[1])
    kind = gate_kind(path.name)
    if kind is None:
        print("gate_names_setup_error=1 reason=unknown_gate file=%s" % path.name)
        return 2
    if not path.exists():
        print("gate_names_setup_error=1 reason=log_missing file=%s" % path.name)
        return 2
    for name in extract(kind, path.read_text(encoding="utf-8", errors="replace")):
        print(name)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
