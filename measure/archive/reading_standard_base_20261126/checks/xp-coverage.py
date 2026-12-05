#!/usr/bin/env python3
"""XP endpoint coverage check for Phase P3.

Derives the expected XP endpoint set from retained surface.tsv rows whose
controller is one of the nine game controllers, flashcard, question,
stories-question, or user controller. Rejects duplicate paths, missing and
extra endpoints, and rows without a named behavioral test in the
xp-authority test files.
"""
import csv
import re
import sys
from pathlib import Path

_ARCHIVE = Path("measure/archive/reading_standard_base_20261126")
TRACK = _ARCHIVE if _ARCHIVE.is_dir() else Path("measure/tracks/reading_standard_base_20261126")
SURFACE = TRACK / "surface.tsv"
XP_SURFACE = TRACK / "xp-surface.md"
TEST_DIR = Path("apps/reading-advantage/__tests__/xp-authority")

GAME_CONTROLLERS = [
    "magic-defense-controller.ts",
    "rpg-battle-controller.ts",
    "castle-defense-controller.ts",
    "dragon-flight-controller.ts",
    "wizard-zombie-controller.ts",
    "rune-match-controller.ts",
    "enchanted-library-controller.ts",
    "potion-rush-controller.ts",
    "dragon-rider-controller.ts",
]
EXTRA_CONTROLLERS = [
    "flashcard-controller.ts",
    "question-controller.ts",
    "stories-question-controller.ts",
    "user-controller.ts",
]
ALLOWED = set(GAME_CONTROLLERS + EXTRA_CONTROLLERS)

# Route files that record XP call one of these server entry points.
AWARD_ENTRY_RE = re.compile(
    r"recordGameCompletion|recordHostProofGameCompletion|"
    r"completeLegacyGame|awardXpOnce|recordFlashcardAward"
)

# Retained XP-mutation routes (Phase P3 remediation round 1). The review
# found the inventory counted controller files only; these two routes call
# the domain record functions directly and need named tests too.
ROUTE_FILES = [
    "apps/reading-advantage/app/api/v1/apk/complete/route.ts",
    "apps/reading-advantage/app/api/host-proof/games/completions/route.ts",
]


def read_surface_rows(surface_path):
    rows = []
    with open(surface_path, newline="") as f:
        lines = [
            ln
            for ln in f
            if not (ln.startswith("#") and not ln.startswith("# path"))
        ]
        reader = csv.DictReader(lines, delimiter="\t")
        for r in reader:
            rows.append(r)
    return rows


def decision_retained(decision):
    decision = (decision or "").strip()
    if decision == "keep":
        return True
    m = re.fullmatch(r"replace:([2-8])", decision)
    return m is not None


def expected_endpoints(surface_path=SURFACE):
    rows = read_surface_rows(str(surface_path))
    expected = []
    for r in rows:
        path = (r.get("# path") or r.get("path") or "").strip()
        dec = r.get("decision", "")
        if not path or "server/controllers/" not in path:
            continue
        fname = path.rsplit("/", 1)[-1]
        if fname in ALLOWED and decision_retained(dec):
            expected.append(path)
    return expected


def parse_xp_surface(xp_path=XP_SURFACE):
    text = Path(xp_path).read_text()
    rows = []
    for line in text.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        cells = [c.strip() for c in line.strip("|").split("|")]
        if len(cells) < 5:
            continue
        if cells[0].lower() == "path" or set(cells[0]) <= set("-: "):
            continue
        rows.append(
            {
                "path": cells[0],
                "controller": cells[1],
                "browser_field": cells[2],
                "test_file": cells[3],
                "test_name": cells[4],
            }
        )
    return rows


def expected_routes(surface_path=SURFACE):
    """Retained XP-mutation route.ts files from the surface list.

    A retained surface row ending in route.ts counts when its file calls one
    of the server award entry points. Both known routes stay in ROUTE_FILES
    so a silent deletion from the surface list cannot drop them.
    """
    rows = read_surface_rows(str(surface_path))
    found = []
    for r in rows:
        path = (r.get("# path") or r.get("path") or "").strip()
        if not path.endswith("/route.ts"):
            continue
        if not decision_retained(r.get("decision", "")):
            continue
        text = ""
        try:
            text = Path(path).read_text(errors="replace")
        except OSError:
            pass
        if AWARD_ENTRY_RE.search(text):
            found.append(path)
    for route in ROUTE_FILES:
        if route not in found:
            found.append(route)
    return found


def check(surface_path=SURFACE, xp_path=XP_SURFACE, test_dir=TEST_DIR):
    expected = expected_endpoints(surface_path)
    routes = expected_routes(surface_path)
    if not Path(xp_path).exists():
        print(f"xp_coverage_missing_surface=1 expected_endpoints={len(expected)} mapped=0")
        return 1
    mapped = parse_xp_surface(xp_path)
    if len(mapped) == 0:
        print(f"xp_coverage_empty_scope=1 expected_endpoints={len(expected)} mapped=0")
        return 1
    paths = [m["path"] for m in mapped]
    route_paths = [m["path"] for m in mapped if m["path"].endswith("/route.ts")]
    controller_paths = [p for p in paths if not p.endswith("/route.ts")]
    duplicates = len(paths) - len(set(paths))
    missing = [e for e in expected if e not in paths]
    missing_routes = [e for e in routes if e not in paths]
    extra = [p for p in controller_paths if p not in expected]
    extra_routes = [p for p in route_paths if p not in routes]
    no_test = [m for m in mapped if not m["test_file"] or not m["test_name"]]
    absent_test = []
    for m in mapped:
        if not m["test_file"] or not m["test_name"]:
            continue
        fp = Path(m["test_file"])
        if not fp.exists():
            alt = Path(test_dir) / Path(m["test_file"]).name
            fp = alt if alt.exists() else fp
        if not fp.exists():
            absent_test.append(m["path"] + "->" + m["test_file"])
            continue
        content = fp.read_text(errors="replace")
        if m["test_name"] not in content:
            absent_test.append(m["path"] + "->" + m["test_name"])
    print(
        f"expected_endpoints={len(expected)} mapped={len(mapped)} "
        f"duplicates={duplicates} missing={len(missing)} extra={len(extra)} "
        f"no_test={len(no_test)} absent_test={len(absent_test)}"
    )
    if missing:
        print("missing=" + ",".join(missing[:5]))
    if extra:
        print("extra=" + ",".join(extra[:5]))
    print(
        f"expected_endpoints={len(expected)} mapped={len(mapped)} "
        f"duplicates={duplicates} missing={len(missing)} extra={len(extra)} "
        f"missing_routes={len(missing_routes)} extra_routes={len(extra_routes)} "
        f"no_test={len(no_test)} absent_test={len(absent_test)}"
    )
    if missing:
        print("missing=" + ",".join(missing[:5]))
    if missing_routes:
        print("missing_routes=" + ",".join(missing_routes[:5]))
    if extra:
        print("extra=" + ",".join(extra[:5]))
    if extra_routes:
        print("extra_routes=" + ",".join(extra_routes[:5]))
    if absent_test:
        print("absent_test=" + ",".join(absent_test[:5]))
    failed = (
        duplicates > 0
        or len(missing) > 0
        or len(missing_routes) > 0
        or len(extra) > 0
        or len(extra_routes) > 0
        or len(no_test) > 0
        or len(absent_test) > 0
    )
    return 1 if failed else 0


def self_test():
    import tempfile
    import shutil

    cases = 0
    failed = 0

    def report(name, ok):
        nonlocal cases, failed
        cases += 1
        if not ok:
            failed += 1
            print(f"SELFTEST FAIL: {name}")
        else:
            print(f"SELFTEST PASS: {name}")

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        surf = tmp / "surface.tsv"
        surf.write_text(
            "# path\tdecision\treason\n"
            "apps/reading-advantage/server/controllers/rpg-battle-controller.ts\tkeep\tx\n"
            "apps/reading-advantage/server/controllers/user-controller.ts\tkeep\tx\n"
        )
        exp = expected_endpoints(surf)
        report("expected_count_is_2", len(exp) == 2)
        report(
            "retained_excludes_remove",
            decision_retained("keep")
            and decision_retained("replace:2")
            and not decision_retained("remove")
            and not decision_retained("replace:9"),
        )
        good_xp = tmp / "xp-surface.md"
        tdir = tmp / "t"
        tdir.mkdir()
        tfile = tdir / "rpg.test.ts"
        tfile.write_text("test('rpg awards server XP', () => {});")
        tfile2 = tdir / "user.test.ts"
        tfile2.write_text("test('activity log unknown target 400', () => {});")
        tfile3 = tdir / "routes.test.ts"
        tfile3.write_text(
            "test('the APK completion route enforces the 5-in-15 credit window', () => {});\n"
            "test('the host-proof completion route enforces the 5-in-15 credit window', () => {});\n"
        )
        good_xp.write_text(
            "| path | controller | browser field | test file | test name |\n"
            "| --- | --- | --- | --- | --- |\n"
            f"| apps/reading-advantage/server/controllers/rpg-battle-controller.ts | rpg-battle-controller.ts | score | {tfile} | rpg awards server XP |\n"
            f"| apps/reading-advantage/server/controllers/user-controller.ts | user-controller.ts | activityType | {tfile2} | activity log unknown target 400 |\n"
            f"| apps/reading-advantage/app/api/v1/apk/complete/route.ts | route.ts | game completion payload | {tfile3} | the APK completion route enforces the 5-in-15 credit window |\n"
            f"| apps/reading-advantage/app/api/host-proof/games/completions/route.ts | route.ts | host-proof completion payload | {tfile3} | the host-proof completion route enforces the 5-in-15 credit window |\n"
        )
        report("good_fixture_passes", check(surf, good_xp, tdir) == 0)
        noroute_xp = tmp / "noroute.md"
        noroute_xp.write_text(
            "| path | controller | browser field | test file | test name |\n"
            "| --- | --- | --- | --- | --- |\n"
            f"| apps/reading-advantage/server/controllers/rpg-battle-controller.ts | rpg-battle-controller.ts | score | {tfile} | rpg awards server XP |\n"
            f"| apps/reading-advantage/server/controllers/user-controller.ts | user-controller.ts | activityType | {tfile2} | activity log unknown target 400 |\n"
            f"| apps/reading-advantage/app/api/v1/apk/complete/route.ts | route.ts | game completion payload | {tfile3} | the APK completion route enforces the 5-in-15 credit window |\n"
        )
        report("unmapped_route_rejected", check(surf, noroute_xp, tdir) == 1)
        empty_surf = tmp / "empty.tsv"
        empty_surf.write_text("# path\tdecision\treason\n")
        empty_xp = tmp / "empty.md"
        empty_xp.write_text(
            "| path | controller | browser field | test file | test name |\n"
            "| --- | --- | --- | --- | --- |\n"
        )
        report("empty_scope_rejected", check(empty_surf, empty_xp, tdir) == 1)
        dup_xp = tmp / "dup.md"
        dup_xp.write_text(
            "| path | controller | browser field | test file | test name |\n"
            "| --- | --- | --- | --- | --- |\n"
            f"| apps/reading-advantage/server/controllers/rpg-battle-controller.ts | rpg-battle-controller.ts | score | {tfile} | rpg awards server XP |\n"
            f"| apps/reading-advantage/server/controllers/rpg-battle-controller.ts | rpg-battle-controller.ts | score | {tfile} | rpg awards server XP |\n"
        )
        report("duplicate_rejected", check(surf, dup_xp, tdir) == 1)
        miss_xp = tmp / "miss.md"
        miss_xp.write_text(
            "| path | controller | browser field | test file | test name |\n"
            "| --- | --- | --- | --- | --- |\n"
            f"| apps/reading-advantage/server/controllers/rpg-battle-controller.ts | rpg-battle-controller.ts | score | {tfile} | rpg awards server XP |\n"
        )
        report("missing_rejected", check(surf, miss_xp, tdir) == 1)
        extra_xp = tmp / "extra.md"
        extra_xp.write_text(
            "| path | controller | browser field | test file | test name |\n"
            "| --- | --- | --- | --- | --- |\n"
            f"| apps/reading-advantage/server/controllers/rpg-battle-controller.ts | rpg-battle-controller.ts | score | {tfile} | rpg awards server XP |\n"
            f"| apps/reading-advantage/server/controllers/user-controller.ts | user-controller.ts | activityType | {tfile2} | activity log unknown target 400 |\n"
            f"| apps/reading-advantage/server/controllers/admin-controller.ts | admin-controller.ts | none | {tfile2} | activity log unknown target 400 |\n"
        )
        report("extra_rejected", check(surf, extra_xp, tdir) == 1)
        noname_xp = tmp / "noname.md"
        noname_xp.write_text(
            "| path | controller | browser field | test file | test name |\n"
            "| --- | --- | --- | --- | --- |\n"
            f"| apps/reading-advantage/server/controllers/rpg-battle-controller.ts | rpg-battle-controller.ts | score |  |  |\n"
            f"| apps/reading-advantage/server/controllers/user-controller.ts | user-controller.ts | activityType | {tfile2} | activity log unknown target 400 |\n"
        )
        report("no_test_name_rejected", check(surf, noname_xp, tdir) == 1)
        badref_xp = tmp / "badref.md"
        badref_xp.write_text(
            "| path | controller | browser field | test file | test name |\n"
            "| --- | --- | --- | --- | --- |\n"
            f"| apps/reading-advantage/server/controllers/rpg-battle-controller.ts | rpg-battle-controller.ts | score | {tfile} | a test name absent from file |\n"
            f"| apps/reading-advantage/server/controllers/user-controller.ts | user-controller.ts | activityType | {tfile2} | activity log unknown target 400 |\n"
        )
        report("absent_test_name_rejected", check(surf, badref_xp, tdir) == 1)
        report("absent_surface_fails", check(surf, tmp / "does-not-exist.md", tdir) == 1)

    print(f"selftest_cases={cases} selftest_failed={failed}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        sys.exit(self_test())
    sys.exit(check())
