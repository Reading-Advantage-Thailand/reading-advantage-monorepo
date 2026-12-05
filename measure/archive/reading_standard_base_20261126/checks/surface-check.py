#!/usr/bin/env python3
"""Check surface.tsv against the real app file set.

The check enumerates every page.tsx and route.ts under
apps/reading-advantage/app and every *-controller.ts under
apps/reading-advantage/server/controllers at run time. It compares
that set with the first column of surface.tsv. It fails on a missing
path, a duplicate path, an extra row, or a decision outside
keep, remove, or replace:N with N from 2 to 8. It prints labeled
counts and exits 1 on a content failure. An absent surface.tsv is
an assertion (surface_missing=1), not a crash.
"""
import re
import sys
from pathlib import Path

DECISION_RE = re.compile(r"^(keep|remove|replace:[2-8])$")
APP_DIR = Path("apps/reading-advantage/app")
CONTROLLER_DIR = Path("apps/reading-advantage/server/controllers")


def repo_root():
    """Resolve the worktree root from this script location."""
    root = Path(__file__).resolve().parents[4]
    if not (root / "apps" / "reading-advantage").is_dir():
        print("surface_setup_error=1 reason=app_dir_not_found root=%s" % root)
        sys.exit(2)
    return root


def enumerate_files(root):
    """Return the sorted set of page, route, and controller paths."""
    app = root / APP_DIR
    controllers = root / CONTROLLER_DIR
    pages = sorted(p.relative_to(root).as_posix() for p in app.rglob("page.tsx"))
    routes = sorted(p.relative_to(root).as_posix() for p in routes_files(app))
    ctrls = sorted(p.relative_to(root).as_posix() for p in controllers.glob("*-controller.ts"))
    return pages, routes, ctrls


def routes_files(app):
    """Yield route.ts files only, so page.tsx never leaks into routes."""
    return [p for p in app.rglob("route.ts") if p.is_file()]


def parse_rows(path):
    """Return (rows, bad_lines). Skip blanks and # comments."""
    rows = []
    bad_lines = 0
    for lineno, raw in enumerate(Path(path).read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        fields = raw.rstrip("\n").split("\t")
        if len(fields) != 3 or not fields[0].strip() or not fields[2].strip():
            bad_lines += 1
            continue
        rows.append((fields[0].strip(), fields[1].strip(), lineno))
    return rows, bad_lines


def main(argv):
    root = repo_root()
    track_dir = Path(__file__).resolve().parents[1]
    surface = Path(argv[1]) if len(argv) > 1 else track_dir / "surface.tsv"
    pages, routes, ctrls = enumerate_files(root)
    expected = set(pages) | set(routes) | set(ctrls)
    base_counts = (
        "page_files=%d route_files=%d controller_files=%d"
        % (len(pages), len(routes), len(ctrls))
    )
    if not expected:
        print("surface_scope_empty=1 surface_rows=0 %s" % base_counts)
        return 1
    if not Path(surface).exists():
        print(
            "surface_missing=1 surface_rows=0 duplicates=0 missing=%d "
            "unknown=0 extra=0 %s" % (len(expected), base_counts)
        )
        return 1
    rows, bad_lines = parse_rows(surface)
    seen = {}
    duplicates = 0
    unknown = 0
    for path, decision, _ in rows:
        if path in seen:
            duplicates += 1
        else:
            seen[path] = decision
        if not DECISION_RE.match(decision):
            unknown += 1
    listed = set(seen)
    missing_paths = sorted(expected - listed)
    extra_paths = sorted(listed - expected)
    print(
        "surface_rows=%d %s duplicates=%d missing=%d unknown=%d extra=%d bad_lines=%d"
        % (len(rows), base_counts, duplicates, len(missing_paths), unknown, len(extra_paths), bad_lines)
    )
    for path in missing_paths:
        print("missing_path=%s" % path)
    for path in extra_paths:
        print("extra_path=%s" % path)
    failed = bool(duplicates or missing_paths or unknown or extra_paths or bad_lines)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
