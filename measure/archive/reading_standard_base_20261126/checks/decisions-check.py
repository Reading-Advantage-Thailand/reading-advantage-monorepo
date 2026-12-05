#!/usr/bin/env python3
"""Check decisions.md against the fixed D1 to D16 reference.

The check reads ## D<n> sections from the target file and compares
each answer as text with checks/decisions-reference.md. It fails on
a missing id, a duplicate id, an extra id, or a changed answer.
It prints labeled counts and exits 1 on a content failure.
A missing target file is an assertion, not a crash: it exits 1
with decisions_target_missing=1. A bad reference file is a setup
failure and exits 2.
"""
import re
import sys
from pathlib import Path

DECISIONS_TOTAL = 16
HEADING_RE = re.compile(r"^##\s+D(\d+)\s*$")


def normalize(body):
    """Strip trailing space per line and blank lines at both ends."""
    return "\n".join(line.rstrip() for line in body.splitlines()).strip()


def read_sections(path):
    """Return (sections, duplicates) for each ## D<n> section."""
    sections = {}
    duplicates = []
    current = None
    buf = []
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        match = HEADING_RE.match(line)
        if match:
            if current is not None:
                body = normalize("\n".join(buf))
                if current in sections:
                    duplicates.append(current)
                else:
                    sections[current] = body
            current = int(match.group(1))
            buf = []
        elif current is not None:
            buf.append(line)
    if current is not None:
        body = normalize("\n".join(buf))
        if current in sections:
            duplicates.append(current)
        else:
            sections[current] = body
    return sections, duplicates


def fmt(ids):
    """Format an id list as D-names, or 0 when empty."""
    return ",".join("D%d" % i for i in sorted(ids)) if ids else "0"


def main(argv):
    script_dir = Path(__file__).resolve().parent
    target = Path(argv[1]) if len(argv) > 1 else None
    reference = Path(argv[2]) if len(argv) > 2 else script_dir / "decisions-reference.md"
    if target is None:
        print("decisions_usage_error=1 expected=<target> [reference]")
        return 2
    if not target.exists():
        print(
            "decisions_target_missing=1 decisions_total=%d "
            "decisions_checked=0 decisions_failed=1 target=%s"
            % (DECISIONS_TOTAL, target)
        )
        return 1
    if not reference.exists():
        print(
            "decisions_reference_missing=1 decisions_total=%d "
            "decisions_failed=1" % DECISIONS_TOTAL
        )
        return 2
    ref_sections, ref_dupes = read_sections(reference)
    if set(ref_sections) != set(range(1, DECISIONS_TOTAL + 1)) or ref_dupes:
        print(
            "decisions_reference_bad=1 decisions_total=%d "
            "decisions_failed=1" % DECISIONS_TOTAL
        )
        return 2
    tgt_sections, tgt_dupes = read_sections(target)
    expected = set(range(1, DECISIONS_TOTAL + 1))
    missing = sorted(expected - set(tgt_sections))
    extra = sorted(set(tgt_sections) - expected)
    changed = sorted(
        i for i in expected if i in tgt_sections and tgt_sections[i] != ref_sections[i]
    )
    failed = len(missing) + len(extra) + len(changed) + len(tgt_dupes)
    checked = DECISIONS_TOTAL - len(missing)
    print(
        "decisions_total=%d decisions_checked=%d decisions_failed=%d "
        "missing=%s extra=%s changed=%s duplicates=%s"
        % (DECISIONS_TOTAL, checked, failed, fmt(missing), fmt(extra), fmt(changed), fmt(tgt_dupes) if tgt_dupes else "0")
    )
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
