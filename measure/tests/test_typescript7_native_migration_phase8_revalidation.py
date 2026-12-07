"""Phase 8: Fresh current-code revalidation (Red, round 2).

Scope: the one task under ``## Phase 8: Fresh current-code revalidation
(future, 1 working day)`` in ``plan.md``, split into six sub-tasks by
test-strategy.md section 8c. P8.0 builds a fresh control tree and a fresh
candidate tree at current master. P8.1 reruns the 10 package rows of group
R. P8.2 reruns the 8 app rows of group R. P8.3 reruns the 18 previously
fixed rows. P8.4 reruns the 4 pre-existing rows and writes the carry-over
register. P8.5 closes the record and computes the verdict.

Contract (test-strategy.md 8c.6 and 8c.7): Red writes this one new file.
The Phase 1, 2, 3, 5, 6, and 7 modules stay frozen. This file uses the
Python standard library only. It adds no dependency and no hash. It reuses
only the pure helper ``track_dir_resolve`` of the Phase 5 module. Every
guard loads its input (record, fresh log, JSON report, script, or tree)
through a shared helper that fails with the missing path, then recomputes
its claim from delivered source: git objects, manifests, lockfiles, logs,
reports, and the Phase 8 record. No test reads a markdown summary or a
Phase 3 value as proof of a result. No test method ends with an
unconditional ``self.fail``: a guard fails at base only because its input
is missing. A test never skips and never raises.

Record format (``evidence/phase8/revalidation-record.json``): ``schema_version``,
``phase_base_sha``, ``code_base`` (``commit``, ``drift_paths``),
``trees`` (``control`` and ``candidate`` with ``dir``, ``branch``,
``head``, ``commits``, and ``install`` with ``log``, ``tsc_version``,
``frozen_exit``), ``rows`` (40 entries with ``id``, ``workspace``,
``kind``, ``group``, ``owner_phase``, ``gates``, ``control`` and
``candidate`` maps with ``log``, ``report``, ``exit``, ``failing``,
``passed``, ``diagnostics``, ``compiler``, ``classification``,
``exceptions``, ``counted``, ``rerun``, ``finding``), ``exceptions``
(BE-P6-1 to BE-P7-2 with ``rows``, ``pairs``, ``identifier``, and proof
data), ``carry_over`` (C1 to C4), ``consumers`` (top-level ``apps`` list),
``verdict`` (``status``, ``counted_total``), ``isolation`` (``pairs``: five
entries with ``name``, ``before``, and ``after``, each the text of
``git diff -- pnpm-lock.yaml package.json pnpm-workspace.yaml``; ``heads``:
the frozen candidate heads ``cand``, ``cand6``, ``cand7``), and ``gates``
(Q2 entries with ``id``, ``tree``, ``dir``, ``log``, and ``start_epoch``). A
row holds its two sides under the keys ``ctl`` and ``cand``. Resolution logs
print ``TS_COPY_BELOW_WS=``, and for each of the four apps
``RESOLVED_typescript_<tag>=`` and ``RESOLVED_INSIDE_TREE_<tag>=`` with the
tag ``apps_<name>``; ``RESOLVED_typescript_packages_config=`` carries the
host copy; ``RESOLVED_typescript5_<tag>=`` carries the alias of each R12
owner (``unresolved(...)`` on the control).

Gate log format (``evidence/phase8/raw-logs/<gate-id>.log``): the header
lines ``GATE=``, ``CMD=``, ``START_EPOCH=``, ``HEAVY_RUN_ACTIVE=1``,
``HEAVY_PRIORITY=p2``, ``TREE_DIR=``, ``EXIT=``, ``ELAPSED_S=``, plus the
kind labels (``FROZEN_EXIT=``, ``TSC_VERSION=``, ``LOCK_UNCHANGED=``,
``PREBUILD_EXIT=``, ``DIST_CHECKER_IMPORT=``, ``DIST_STALE=``,
``RESOLVED_*=``, ``TESTS_EXIT=``, ``TESTS_PASSED=``, ``TESTS_FAILED=``,
``FAIL <file> :: <name> :: <line>``, the labeled ``Tests`` summary line,
``SEG_<i>_CMD=``, ``SEG_<i>_EXIT=``, ``SEG_<i>_DIAGNOSTICS=``,
``DIAGNOSTICS=``, ``COLD_REMOVED=``, ``COLD_STATE=``,
``GENERATED_TYPES_PRESENT=``, ``BUILD_TSC_ARGV1=``,
``BUILD_TSC_PKG_VERSION=``, ``TREE_CLEAN_BEFORE=``, ``TRACKED_DRIFT=``,
``NEXT_ENV_RESTORED=``, ``BUILD_ENV_NAMES=``, ``PARITY_CASE=``,
``PARITY_CASES=``, ``PARITY_AGREE=``, ``MUTANT_KILLED=``, ``REAL_FILES=``,
``REAL_DIFFS=``, ``RESOLVE_CASES=``, ``RESOLVE_AGREE=``,
``I18N_DRY_RUN_EQUAL=``, ``DIST_LOAD_OK=``, ``OXC_RESOLVED=``,
``ANALYZER_LOAD_OK=``, ``AI_TSC_VERSION=``, ``DTS_EXPORTS_EQUAL=``,
``PIN_IMPL_TREE_MATCH=``, ``DIST_STALE=``). Vitest JSON reports sit beside
their logs as ``<gate-id>.json``. Parity and resolve scripts live under
``evidence/phase8/scripts/``; a parity guard executes the committed script
with ``<control tree> <candidate tree>`` and counts the executed
``PARITY_CASE=`` lines. A ``P8_TRACK_DIR`` override exists for scratch
fixtures only: when set, the track folder resolves to its value, so every
path above (record, logs, scripts, patch files, originals, plan) reads
from the fixture. Production runs leave it unset.

Classes: ``P8CommonTests`` is green at base (helpers, frozen modules, the
role-tree root freeze, the unmoved frozen candidates, and the row-set
recompute of Q1). ``P8ScopeTests`` is red while ``P8_GREEN_COMMITS`` is
unset. The task classes ``P8TreeTests``, ``P8PackageRowTests``,
``P8AppRowTests``, ``P8FixedRowTests``, ``P8PreexistingTests``, and
``P8RecordTests`` fail at base because the Phase 8 record, the fresh logs,
or the trees are missing. ``P8PhaseTests`` holds the closeout checks, with
the self-referential rule of 7c.14 for step 5.

The deploy-word guard matches deploy and cloud commands. A ``gcloud`` word is
a cloud command when a gcloud command group or a gcloud ``--`` flag follows
it. The group list covers the groups of 8c.11 attack 16 (among them
``workflows``, ``composer``, ``source``, ``deploy``, ``scheduler``,
``tasks``, ``logging``, ``dataproc``, ``regions``, and
``service-account``). A file name in which ``gcloud`` is immediately
followed by ``ignore``, such as ``.gcloudignore`` or
``review.gcloudignore``, holds no command. A test name or an assertion line
that names one does not fail the guard. The other words stay plain
substrings: ``docker push``, ``git push``, ``vinext deploy``, and ``wrangler``.

Three guards read the state of current master. The storytime tests row may
hold one named control failure outside the ten BE-P7-1 pairs: the row 4b test
of ``apps/storytime/__tests__/p6-r8-review-build-files.test.ts``. The rule
allows it only on both trees with the same first message line and only when
the record carries a finding for it with a non-empty owner. The seeded run of
``apps/storytime#types`` must show TS2307 and exit non-zero. The seeded run of
``apps/www-reading-advantage#types`` may exit zero, and the row must record
it. A group P row with an empty control failing set is fixed at master, stays
uncounted, and needs a finding with a non-empty owner. The three scratch
variants stay for a row with a non-empty control set.

Red command (from the repository root)::

    PYTHONDONTWRITEBYTECODE=1 P8_PHASE_BASE=<phase_base_sha> \\
      P8_CODE_BASE=<code_base> P8_ROLE_DIR="$ROLE_WT" \\
      P8_CTRL_DIR="$CTRL8" P8_CAND_DIR="$CAND8" \\
      P8_P5_CAND_DIR="$CAND" P8_P6_CAND_DIR="$CAND6" \\
      P8_P7_CAND_DIR="$CAND7" P8_PROBE_DIR="$PROBE" \\
      P8_GREEN_COMMITS="<shas>" python3 -m unittest -v \\
      measure.tests.test_typescript7_native_migration_phase8_revalidation

Every guard parses labeled integers only. A version string alone is never
a match (A3). Every check has a non-zero minimum (A4). Gates compare by
file, name, and first message line, never by count (A7). The track folder
resolves with ``track_dir_resolve`` (A9). Detectors use ``rg -n`` and
``rg -l``; exit 2 fails (A14).
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import unittest
from collections.abc import Callable
from pathlib import Path

from measure.tests.test_typescript7_native_migration_phase5_tooling import (
    track_dir_resolve,
    typescript_resolutions,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
TRACK_ID = "typescript7_native_migration_20260710"
REGRESSIONS_REL = (
    "measure/archive/typescript7_native_migration_20260710"
    "/evidence/phase3/trial/regressions-after.json"
)
FROZEN_MODULES = (
    "measure/tests/test_typescript7_native_migration_phase1.py",
    "measure/tests/test_typescript7_native_migration_phase2.py",
    "measure/tests/test_typescript7_native_migration_phase3_trial.py",
    "measure/tests/test_typescript7_native_migration_phase3_vinext.py",
    "measure/tests/test_typescript7_native_migration_phase5_tooling.py",
    "measure/tests/test_typescript7_native_migration_phase6_packages.py",
    "measure/tests/test_typescript7_native_migration_phase7_apps.py",
)
SCHEMA_VERSION = "p8-revalidation-1"
NOT_STRATEGY_BASE = "197b68ecec9ea59d55c3caf3edefb580d9adee49"
P5_BASE = "db16b5820"
FORBIDDEN_KEY_NAMES = ("sha256", "checksum", "digest", "hash", "md5")
FORBIDDEN_DEPLOY_COMMANDS = (
    "docker push",
    "git push",
    "vinext deploy",
    "wrangler",
)
GCLOUD_COMMAND_GROUPS = (
    "access-approval",
    "access-context-manager",
    "active-directory",
    "ai",
    "ai-platform",
    "alloydb",
    "alpha",
    "api-gateway",
    "apigee",
    "app",
    "apphub",
    "artifact-registry",
    "artifacts",
    "asset",
    "assured-workloads",
    "auth",
    "backup-dr",
    "batch",
    "beta",
    "beyondcorp",
    "bigtable",
    "billing",
    "builds",
    "certificate-manager",
    "cloud-shell",
    "composer",
    "components",
    "compute",
    "config",
    "container",
    "data-catalog",
    "dataflow",
    "dataplex",
    "dataproc",
    "datastream",
    "deploy",
    "deployment-manager",
    "dialogflow",
    "discovery-engine",
    "dns",
    "emulator",
    "endpoints",
    "eventarc",
    "filestore",
    "firestore",
    "functions",
    "healthcare",
    "iam",
    "ids",
    "infra-manager",
    "kms",
    "logging",
    "memorystore",
    "metastore",
    "ml-engine",
    "monitoring",
    "netapp",
    "network-connectivity",
    "network-management",
    "network-security",
    "notebooks",
    "privateca",
    "projects",
    "pubsub",
    "recaptcha",
    "redis",
    "regions",
    "resource-manager",
    "run",
    "scheduler",
    "secrets",
    "service-account",
    "services",
    "source",
    "spanner",
    "sql",
    "storage",
    "tasks",
    "topic",
    "transfer",
    "workflows",
)
GCLOUD_COMMAND_PATTERN = re.compile(
    r"\bgcloud\s+(?:(?:" + "|".join(GCLOUD_COMMAND_GROUPS) + r")\b|--)"
)
P8_MODULE_ID = "measure.tests.test_typescript7_native_migration_phase8_revalidation"
P8_STEP5_SELF = "P8PhaseTests.test_closeout_step5_phase8_module"
P8_CLOSEOUT_RERUN_ENV = "P8_CLOSEOUT_RERUN"
ROOT_GUARD_FILES = (
    "package.json",
    ".github/workflows/ci.yml",
    "turbo.json",
    "pnpm-workspace.yaml",
    "pnpm-lock.yaml",
)
R12_OWNERS = (
    "packages/architecture-enforcement",
    "apps/marketing",
    "apps/reading-advantage",
    "apps/advantage-games",
)
FOUR_APPS = (
    "apps/accounts",
    "apps/storytime",
    "apps/www-reading-advantage",
    "apps/marketing",
)
GROUP_R_PACKAGE_IDS = (
    "packages/config#tests",
    "packages/ai#tests",
    "packages/domain#tests",
    "packages/domain#types",
    "packages/activity-react#tests",
    "packages/activity-react#types",
    "packages/activity-tutorial#tests",
    "packages/activity-tutorial#types",
    "packages/architecture-enforcement#tests",
    "packages/architecture-enforcement#types",
)
GROUP_R_APP_IDS = (
    "apps/accounts#tests",
    "apps/accounts#types",
    "apps/storytime#tests",
    "apps/storytime#types",
    "apps/www-reading-advantage#tests",
    "apps/www-reading-advantage#types",
    "apps/marketing#tests",
    "apps/marketing#types",
)
GROUP_F_IDS = (
    "packages/advantage-play-kit#tests",
    "packages/advantage-play-kit-3d#types",
    "packages/auth#types",
    "packages/auth-client#types",
    "packages/codecamp-knowledge#types",
    "packages/db#types",
    "packages/game-cartridges#types",
    "packages/game-contracts#types",
    "packages/integrations/github#types",
    "packages/mastery-runtime-compat#types",
    "packages/sales-knowledge#types",
    "packages/types#types",
    "packages/webhooks#types",
    "services/worker#types",
    "apps/activity-vinext-fixture#types",
    "apps/sales-advantage#types",
    "apps/science-advantage#types",
    "apps/workbooks#types",
)
GROUP_P_IDS = (
    "packages/backend#tests",
    "packages/codecamp-knowledge#tests",
    "packages/mastery-runtime-compat#tests",
    "apps/science-advantage#tests",
)
G2_GROUP_F_WS = (
    "apps/activity-vinext-fixture",
    "apps/workbooks",
    "packages/sales-knowledge",
    "services/worker",
)
BE_P7_1_FILE_A = "phase5-adversarial.test.ts"
BE_P7_1_FILE_B = "phase5-media-list.test.ts"
_ADV = "Phase 5 adversarial media list and week contract "
_LIST = "Phase 5 media list of the milestone week (task 5.1) "
BE_P7_1_PAIRS = (
    (BE_P7_1_FILE_A, _ADV + "holds no duplicated file row in the media list"),
    (BE_P7_1_FILE_A, _ADV + "kills a media list that duplicates a file row (mutant document)"),
    (BE_P7_1_FILE_A, "Phase 5 adversarial preconditions (A4) names the hand-off package, "
                     "the week file, and the media list document"),
    (BE_P7_1_FILE_B, _LIST + "counts every media file of the receiver output once"),
    (BE_P7_1_FILE_B, _LIST + "counts the audio, the picture, and the video files of the list"),
    (BE_P7_1_FILE_B, _LIST + "gives every media row its kind, its rule, its size, and its type"),
    (BE_P7_1_FILE_B, _LIST + "holds every media file that sits under 192 kbps"),
    (BE_P7_1_FILE_B, _LIST + "holds the media list document"),
    (BE_P7_1_FILE_B, _LIST + "names the six label items that hold no file"),
    (BE_P7_1_FILE_B, _LIST + "shows the bitrate deviation of the received phoneme bank"),
)
BE_P7_1_IDENTIFIER = "media-list-w01.md"
STORYTIME_ROW_4B_FILE = "apps/storytime/__tests__/p6-r8-review-build-files.test.ts"
STORYTIME_ROW_4B_TITLE = "4b the repo root .gcloudignore equals its text at"
BE_P7_2_FILE = "primary-page-images.test.ts"
BE_P7_2_TITLE = "drift guard finds every fixture string in the brief and the image list"
BE_P7_2_IDENTIFIER = "fixture strings that are not a cell of the brief"
BE_P6_1_FILE = "architecture-reconciliation-cli.test.ts"
BE_P6_1_TITLE = (
    "architecture reconciliation CLI exercises repository discovery "
    "and the production default boundaries"
)
BE_P6_1_IDENTIFIER = "to match /reading-advantage-monorepo$/"
BE_P6_2_FILE = "phase-10-closeout.test.ts"
BE_P6_2_TITLE = (
    "Phase 10 \u2014 Task 1: tech-debt.md marks F-101 + F-202 Resolved by this track "
    "tech-debt.md stays at or below the 50-line bounded-memory cap"
)
BE_P6_2_IDENTIFIER = "tech-debt.md is"
BE_P6_2_SUFFIX = "lines; the file's own header caps it at 50"
BE_P6_3_FILE = "architecture-v2-route-14d.test.ts"
BE_P6_3_TITLE = (
    "v2 four-file reconcile route (41e320d9d) "
    "preview_stages_current_delta_and_rebinds_four_files"
)
BE_P6_3_IDENTIFIER = "Architecture reconciliation preview found analyzer errors"
BE_PAIR = {
    "BE-P6-1": (BE_P6_1_FILE, BE_P6_1_TITLE),
    "BE-P6-2": (BE_P6_2_FILE, BE_P6_2_TITLE),
    "BE-P6-3": (BE_P6_3_FILE, BE_P6_3_TITLE),
    "BE-P7-2": (BE_P7_2_FILE, BE_P7_2_TITLE),
}
BE_IDENTIFIER = {
    "BE-P6-1": BE_P6_1_IDENTIFIER,
    "BE-P6-2": BE_P6_2_IDENTIFIER,
    "BE-P6-3": BE_P6_3_IDENTIFIER,
    "BE-P7-2": BE_P7_2_IDENTIFIER,
}
BE_PACKAGE_ROW = {
    "BE-P6-1": "packages/architecture-enforcement#tests",
    "BE-P6-2": "packages/ai#tests",
    "BE-P6-3": "packages/architecture-enforcement#tests",
}
CARRIED_PKG_GATES = {
    "packages/config#tests": ("P6.1-res", "P6.1-parity"),
    "packages/ai#tests": ("P6.2-seeded",),
    "packages/domain#tests": ("P6.3-root-tests",),
    "packages/activity-react#tests": ("P6.4-parity",),
    "packages/activity-tutorial#tests": ("P6.5-dist-probe", "P6.5-parity",
                                         "P6.5-domain-int", "P6.5-dts"),
    "packages/architecture-enforcement#tests": ("P6.6-pin", "P6.6-tsx-load",
                                                "P6.6-backend-consumer"),
}
ALLOWED_SCOPE_PREFIXES = (
    "measure/archive/typescript7_native_migration_20260710/evidence/phase8/",
    "measure/tests/test_typescript7_native_migration_phase8_revalidation.py",
    "measure/archive/typescript7_native_migration_20260710/plan.md",
    "measure/archive/typescript7_native_migration_20260710/followups.md",
    "measure/runs/typescript7_native_migration_20260710/",
    "measure/tech-debt.md",
)
PATCH_RELS = (
    "evidence/phase5/patches/P5-candidate.patch",
    "evidence/phase6/patches/P6-all.patch",
    "evidence/phase7/patches/P7-all.patch",
)
TASK_OF_GROUP = {"R-pkg": "1", "R-app": "2", "F": "3", "P": "4"}
EXIT_BLOCKED = (124, 134, 137)


def _env(name: str) -> str:
    """Return a stripped environment value.

    Args:
        name: The variable name.

    Returns:
        The stripped value, or an empty string when unset.
    """
    return os.environ.get(name, "").strip()


def _track_dir() -> Path:
    """Return the track folder, archive first, or the scratch fixture.

    Returns:
        The resolved track directory.
    """
    override = _env("P8_TRACK_DIR")
    if override:
        return Path(override)
    return track_dir_resolve(TRACK_ID)


def _evidence_dir() -> Path:
    """Return the Phase 8 evidence folder.

    Returns:
        The evidence directory, or the scratch override.
    """
    override = _env("P8_EVIDENCE_DIR")
    if override:
        return Path(override)
    return _track_dir() / "evidence" / "phase8"


def _read_text(path: Path) -> str | None:
    """Read a text file.

    Args:
        path: The file path.

    Returns:
        The text, or None when the file cannot be read.
    """
    try:
        return path.read_text(encoding="utf-8")
    except OSError:
        return None


def _deploy_command_hits(text: str) -> list[str]:
    """Return the deploy or cloud commands that the text holds.

    A ``gcloud`` word is a cloud command when a gcloud command group or a
    gcloud ``--`` flag follows it. A file name in which ``gcloud`` is
    immediately followed by ``ignore``, such as ``.gcloudignore`` or
    ``review.gcloudignore``, holds no command, so a test name, an assertion
    line, or a path that names one holds no command.

    Args:
        text: The text to scan.

    Returns:
        The matched command strings.
    """
    hits: list[str] = []
    for match in GCLOUD_COMMAND_PATTERN.finditer(text):
        hits.append(match.group(0))
    for command in FORBIDDEN_DEPLOY_COMMANDS:
        if command in text:
            hits.append(command)
    return hits


def _run_git(directory: Path, arguments: list[str]) -> tuple[int, str]:
    """Run git in a tree and return its exit code and output.

    Args:
        directory: The tree to run git in.
        arguments: The git arguments without the ``-C`` prefix.

    Returns:
        The exit code and the combined output.
    """
    try:
        proc = subprocess.run(
            ["git", "-C", str(directory), *arguments],
            capture_output=True,
            stdin=subprocess.DEVNULL,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        return 128, str(exc)
    return proc.returncode, (proc.stdout or "") + (proc.stderr or "")


def _run_rg(arguments: list[str], directory: Path) -> tuple[int, str]:
    """Run ripgrep and return its exit code and output.

    Args:
        arguments: The rg arguments.
        directory: The working directory.

    Returns:
        The exit code and the combined output.
    """
    try:
        proc = subprocess.run(
            ["rg", *arguments],
            capture_output=True,
            stdin=subprocess.DEVNULL,
            text=True,
            timeout=120,
            cwd=str(directory),
        )
    except (OSError, subprocess.SubprocessError) as exc:
        return 2, str(exc)
    return proc.returncode, (proc.stdout or "") + (proc.stderr or "")


def _labeled_line_value(text: str, label: str) -> str | None:
    """Read a labeled value from the start of a log line.

    Args:
        text: The log text.
        label: The label with its ``=`` sign.

    Returns:
        The value, or None when the label line is absent.
    """
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith(label):
            return stripped[len(label):].strip()
    return None


def _labeled_int(text: str, label: str) -> int | None:
    """Read a labeled integer from the start of a log line.

    Args:
        text: The log text.
        label: The label with its ``=`` sign.

    Returns:
        The integer, or None when the label or integer is absent.
    """
    value = _labeled_line_value(text, label)
    if value is None or not re.fullmatch(r"[0-9]+", value):
        return None
    return int(value)


def _version_of(label_value: str | None) -> str | None:
    """Extract a dotted version from a labeled TSC_VERSION value.

    Args:
        label_value: The raw label value such as ``Version 7.0.2``.

    Returns:
        The dotted version, or None when absent.
    """
    if not label_value:
        return None
    match = re.search(r"([0-9]+\.[0-9]+\.[0-9]+)", label_value)
    return match.group(1) if match else None


def _require_dir(test: unittest.TestCase, name: str, what: str) -> Path:
    """Return a directory from the environment, or fail the calling test.

    Args:
        test: The calling test case.
        name: The environment variable name.
        what: The tree description for the message.

    Returns:
        The directory value.
    """
    value = _env(name)
    if not value:
        test.fail(f"{name} is unset; {what} is required")
    directory = Path(value)
    if not directory.is_dir():
        test.fail(f"Phase 8 tree is missing: {directory}")
    return directory


def _record_path() -> Path:
    """Return the Phase 8 record path.

    Returns:
        The record file path.
    """
    return _evidence_dir() / "revalidation-record.json"


def _load_record(test: unittest.TestCase) -> dict:
    """Load the Phase 8 revalidation record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record object.
    """
    path = _record_path()
    text = _read_text(path)
    if text is None:
        test.fail("Phase 8 record is missing: evidence/phase8/revalidation-record.json")
    assert text is not None
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"Phase 8 record does not parse: {exc}")
    if not isinstance(record, dict):
        test.fail("Phase 8 record is not an object")
    assert isinstance(record, dict)
    return record


def _require_log(test: unittest.TestCase, name: str) -> tuple[Path, str]:
    """Load a Phase 8 gate log, or fail the calling test.

    Args:
        test: The calling test case.
        name: The log file name under ``raw-logs``.

    Returns:
        The log path and its text.
    """
    path = _evidence_dir() / "raw-logs" / name
    text = _read_text(path)
    if text is None or not text.strip():
        test.fail(f"Phase 8 gate log is missing: evidence/phase8/raw-logs/{name}")
    assert text is not None
    return path, text


def _require_script(test: unittest.TestCase, name: str) -> Path:
    """Return a Phase 8 script path, or fail the calling test.

    Args:
        test: The calling test case.
        name: The script file name under ``scripts``.

    Returns:
        The script path.
    """
    path = _evidence_dir() / "scripts" / name
    if not path.is_file():
        test.fail(f"Phase 8 script is missing: evidence/phase8/scripts/{name}")
    return path


def _require_report(test: unittest.TestCase, name: str) -> dict:
    """Load a Vitest JSON report, or fail the calling test.

    Args:
        test: The calling test case.
        name: The report file name under ``raw-logs``.

    Returns:
        The parsed report object.
    """
    path = _evidence_dir() / "raw-logs" / name
    text = _read_text(path)
    if text is None:
        test.fail(f"Phase 8 JSON report is missing: evidence/phase8/raw-logs/{name}")
    assert text is not None
    try:
        report = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"Phase 8 JSON report does not parse: {name}: {exc}")
    if not isinstance(report, dict):
        test.fail(f"Phase 8 JSON report is not an object: {name}")
    assert isinstance(report, dict)
    return report


def _require_env(test: unittest.TestCase, name: str) -> str:
    """Return a Phase 8 environment value, or fail the calling test.

    Args:
        test: The calling test case.
        name: The environment variable name.

    Returns:
        The stripped value.
    """
    value = _env(name)
    if not value:
        test.fail(f"{name} is unset; the Phase 8 input is required")
    return value


def _require_text(test: unittest.TestCase, path: Path, what: str) -> str:
    """Read a Phase 8 input file, or fail the calling test.

    Args:
        test: The calling test case.
        path: The file path.
        what: The input description for the message.

    Returns:
        The file text.
    """
    text = _read_text(path)
    if text is None:
        test.fail(f"{what} is missing: {path.name}")
    assert text is not None
    return text


def _require_patch_paths(test: unittest.TestCase, patch_rel: str) -> list[str]:
    """Read the path set of a patch file, or fail the calling test.

    Args:
        test: The calling test case.
        patch_rel: The track-relative patch path.

    Returns:
        The sorted ``diff --git`` paths of the patch.
    """
    path = _track_dir() / patch_rel
    _require_text(test, path, "Phase 8 patch file")
    paths = _patch_paths(patch_rel)
    if not paths:
        test.fail(f"Phase 8 patch file holds no diff: {path.name}")
    return paths


def _run_tool(
    test: unittest.TestCase, argv: list[str], cwd: Path, what: str, timeout: int = 300,
) -> tuple[int, str]:
    """Run a helper program, or fail the calling test when it cannot start.

    Args:
        test: The calling test case.
        argv: The program and its arguments.
        cwd: The working directory.
        what: The program description for the message.
        timeout: The time limit in seconds.

    Returns:
        The exit code and the combined output.
    """
    try:
        proc = subprocess.run(argv, capture_output=True, stdin=subprocess.DEVNULL,
                              text=True, timeout=timeout, cwd=str(cwd))
    except (OSError, subprocess.SubprocessError) as exc:
        test.fail(f"{what} could not run: {exc}")
    return proc.returncode, (proc.stdout or "") + (proc.stderr or "")


def _root_diff(directory: Path) -> tuple[int, str]:
    """Read the root manifest diff of a tree (8c.3 isolation).

    Args:
        directory: The tree directory.

    Returns:
        The exit code and the diff text of the three root files.
    """
    return _run_git(directory, ["diff", "--", "pnpm-lock.yaml", "package.json",
                                "pnpm-workspace.yaml"])


def _loads_jsonc(text: str):
    """Parse JSON that may hold comments and trailing commas.

    Args:
        text: The JSONC text.

    Returns:
        The parsed value.

    Raises:
        json.JSONDecodeError: When the cleaned text is not JSON.
    """
    out: list[str] = []
    index = 0
    length = len(text)
    in_string = False
    while index < length:
        char = text[index]
        if in_string:
            out.append(char)
            if char == "\\" and index + 1 < length:
                out.append(text[index + 1])
                index += 2
                continue
            if char == '"':
                in_string = False
            index += 1
            continue
        if char == '"':
            in_string = True
            out.append(char)
            index += 1
            continue
        two = text[index:index + 2]
        if two == "//":
            end = text.find("\n", index)
            index = length if end == -1 else end
            continue
        if two == "/*":
            end = text.find("*/", index + 2)
            index = length if end == -1 else end + 2
            continue
        out.append(char)
        index += 1
    return json.loads(re.sub(r",(\s*[}\]])", r"\1", "".join(out)))


def _types_name_resolves(root: Path, workspace_dir: Path, name: str) -> bool:
    """Check that a ``types`` entry resolves from a workspace folder.

    Args:
        root: The tree root, where the upward walk stops.
        workspace_dir: The workspace folder.
        name: The ``types`` list entry.

    Returns:
        True when a ``node_modules`` folder on the upward path holds the
        entry, its ``@types`` form, or its package head.
    """
    parts = name.split("/")
    head = "/".join(parts[:2]) if name.startswith("@") else parts[0]
    here = workspace_dir
    while True:
        modules = here / "node_modules"
        for candidate in (modules / "@types" / name, modules / "@types" / head,
                          modules / name, modules / head):
            if candidate.exists():
                return True
        if here == root or here.parent == here:
            return False
        here = here.parent


def _manifest_entries(test: unittest.TestCase, tree: Path) -> list[tuple[str, str, str]]:
    """List every dependency entry of the tracked manifests of a tree.

    Args:
        test: The calling test case.
        tree: The tree directory.

    Returns:
        The ``(manifest folder, dependency name, spec)`` triples.
    """
    code, out = _run_git(tree, ["ls-files", "--", "package.json", ":(glob)**/package.json"])
    if code != 0:
        test.fail(f"the tracked manifest list could not be read: {tree.name}")
    entries: list[tuple[str, str, str]] = []
    for rel in sorted({line.strip() for line in out.splitlines() if line.strip()}):
        text = _require_text(test, tree / rel, "a tracked manifest")
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            test.fail(f"a tracked manifest does not parse: {rel}")
        if not isinstance(data, dict):
            continue
        folder = str(Path(rel).parent)
        for section in ("dependencies", "devDependencies", "peerDependencies",
                        "optionalDependencies"):
            block = data.get(section, {})
            if isinstance(block, dict):
                for dep, spec in block.items():
                    entries.append((folder, str(dep), str(spec)))
    return entries


def _lock_typescript_pairs(lock_text: str) -> set[tuple[str, str, str]]:
    """Read the importer to TypeScript version pairs of a lockfile.

    Args:
        lock_text: The lockfile text.

    Returns:
        The ``(importer, entry name, version)`` triples for ``typescript``
        and ``typescript5`` entries.
    """
    pairs: set[tuple[str, str, str]] = set()
    importer: str | None = None
    in_importers = False
    lines = lock_text.splitlines()
    for index, line in enumerate(lines):
        if re.fullmatch(r"[A-Za-z]+:", line):
            in_importers = line == "importers:"
            importer = None
            continue
        if not in_importers:
            continue
        match = re.fullmatch(r"  (\S.*):", line)
        if match:
            importer = match.group(1).strip("'\"")
            continue
        match = re.fullmatch(r"      (typescript5?):", line)
        if match and importer is not None:
            for follow in lines[index + 1:index + 3]:
                version = re.fullmatch(r"        version: (.+)", follow)
                if version:
                    pairs.add((importer, match.group(1), version.group(1).strip()))
                    break
    return pairs


def _pair_key(file_name: str, name: str) -> tuple[str, str]:
    """Fold a failing test into a file base and a separator-free name.

    Args:
        file_name: The test file path.
        name: The test name with its ancestor titles.

    Returns:
        The file base name and the name with ``>`` and runs of space folded.
    """
    base = file_name.replace("\\", "/").rsplit("/", 1)[-1].strip()
    return base, re.sub(r"\s*>\s*|\s+", " ", name.strip())


def _label_value(text: str, label: str) -> str | None:
    """Read a labeled value; a trailing ``*`` matches a label prefix.

    Args:
        text: The log text.
        label: The label, or a prefix with a trailing ``*``.

    Returns:
        The value, or None when no line matches.
    """
    if not label.endswith("*"):
        return _labeled_line_value(text, label)
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith(label[:-1]) and "=" in stripped:
            return stripped.split("=", 1)[1].strip()
    return None


def _check_header(
    test: unittest.TestCase,
    text: str,
    tree_dir: Path,
    after_epoch: int,
    gate_id: str,
) -> dict[str, str]:
    """Check the Q2 header labels of a gate log.

    Args:
        test: The calling test case.
        text: The log text.
        tree_dir: The expected tree directory.
        after_epoch: The tree HEAD commit time; the start must be newer.
        gate_id: The expected gate id prefix.

    Returns:
        The parsed header values.
    """
    gate = _labeled_line_value(text, "GATE=")
    if gate is None or not gate.startswith(gate_id):
        test.fail(f"a gate log has a wrong GATE label: {gate}")
    tree = _labeled_line_value(text, "TREE_DIR=")
    if tree is None or Path(tree) != tree_dir:
        test.fail(f"a gate log has a wrong TREE_DIR label: {tree}")
    for label, want in (("HEAVY_RUN_ACTIVE=", "1"), ("HEAVY_PRIORITY=", "p2")):
        value = _labeled_line_value(text, label)
        if value != want:
            test.fail(f"a gate log has a wrong {label} label: {value}")
    start = _labeled_int(text, "START_EPOCH=")
    if start is None or start <= after_epoch:
        test.fail("a gate log START_EPOCH is not newer than its tree HEAD")
    exit_code = _labeled_int(text, "EXIT=")
    if exit_code is None:
        test.fail("a gate log has no EXIT label")
    elapsed = _labeled_int(text, "ELAPSED_S=")
    if elapsed is None:
        test.fail("a gate log has no ELAPSED_S label")
    cmd = _labeled_line_value(text, "CMD=")
    if not cmd:
        test.fail("a gate log has no CMD label")
    assert gate is not None and tree is not None and cmd is not None
    assert start is not None and exit_code is not None and elapsed is not None
    return {"gate": gate, "tree": tree, "cmd": cmd,
            "start": start, "exit": exit_code, "elapsed": elapsed}


def _tree_head_epoch(tree: Path) -> int:
    """Return the HEAD commit time of a tree, or -1.

    Args:
        tree: The tree directory.

    Returns:
        The commit time, or -1 when it cannot be read.
    """
    code, out = _run_git(tree, ["log", "-1", "--format=%ct"])
    if code != 0:
        return -1
    try:
        return int(out.strip())
    except ValueError:
        return -1


def _tree_head(tree: Path) -> str | None:
    """Return the HEAD commit of a tree, or None.

    Args:
        tree: The tree directory.

    Returns:
        The HEAD sha, or None when it cannot be read.
    """
    code, out = _run_git(tree, ["rev-parse", "HEAD"])
    if code != 0 or not out.strip():
        return None
    return out.strip()


def _workspace_override(text: str, key: str) -> str | None:
    """Read an override value from a pnpm-workspace.yaml text.

    Args:
        text: The workspace file text.
        key: The override key.

    Returns:
        The stripped value, or None when absent.
    """
    in_overrides = False
    base_indent: int | None = None
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        indent = len(line) - len(line.lstrip())
        if re.fullmatch(r"overrides\s*:", stripped):
            in_overrides = True
            base_indent = indent
            continue
        if in_overrides:
            if base_indent is not None and indent <= base_indent and stripped.endswith(":"):
                in_overrides = False
                continue
            match = re.fullmatch(re.escape(key) + r"\s*:\s*['\"]?([^'\"]+?)['\"]?\s*", stripped)
            if match:
                return match.group(1).strip()
    return None


def _strip_comments_and_strings(text: str) -> str:
    """Remove line comments, block comments, and string literals.

    Args:
        text: The source text.

    Returns:
        The text with comments and strings blanked to spaces.
    """
    out: list[str] = []
    index = 0
    length = len(text)
    while index < length:
        two = text[index:index + 2]
        char = text[index]
        if two == "//":
            end = text.find("\n", index)
            if end == -1:
                out.append(" " * (length - index))
                break
            out.append(" " * (end - index))
            index = end
        elif two == "/*":
            end = text.find("*/", index + 2)
            end = length if end == -1 else end + 2
            chunk = text[index:end]
            out.append(re.sub(r"[^\n]", " ", chunk))
            index = end
        elif char in ("'", '"', "`"):
            end = index + 1
            while end < length:
                if text[end] == "\\":
                    end += 2
                    continue
                if text[end] == char:
                    end += 1
                    break
                if char == "`" and text[end] == "\n":
                    end += 1
                    continue
                if char != "`" and text[end] == "\n":
                    break
                end += 1
            out.append(" " * (end - index))
            index = end
        else:
            out.append(char)
            index += 1
    return "".join(out)


def _config_probe_values(text: str) -> dict[str, str]:
    """Probe a Next config for the two build-escape keys.

    Args:
        text: The ``next.config.ts`` source text.

    Returns:
        The ``useTypeScriptCli`` and ``ignoreBuildErrors`` states, each
        one of ``absent``, ``true``, ``false``, or ``dynamic``.
    """
    code = _strip_comments_and_strings(text)
    result: dict[str, str] = {}
    for key in ("useTypeScriptCli", "ignoreBuildErrors"):
        pattern = re.compile(re.escape(key) + r"\s*:\s*(true|false|[A-Za-z_$][\w$]*)")
        match = pattern.search(code)
        if match is None:
            result[key] = "absent"
        elif match.group(1) in ("true", "false"):
            result[key] = match.group(1)
        else:
            result[key] = "dynamic"
    return result


def _script_calls_cold_state(text: str) -> bool:
    """Check that a gate script calls the cold-state prelude directly.

    Args:
        text: The shell script text.

    Returns:
        True when one command line calls ``cold-state.sh`` as a command.
    """
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        if stripped.startswith("echo ") or stripped.startswith("printf "):
            continue
        if stripped.startswith(("'", '"', "$", "`", "{", "if ", "for ", "while ")):
            continue
        tokens = stripped.split()
        if any("cold-state.sh" in token for token in tokens[:3]):
            if tokens[0] not in ("#", "echo"):
                return True
    return False


def _normalize_failure_name(raw: str) -> str:
    """Fold the two Vitest name forms into one ``file :: title`` form.

    Args:
        raw: The raw failure name.

    Returns:
        The normalized name.
    """
    text = raw.strip()
    if " :: " in text:
        return text
    if " > " in text:
        head, _, tail = text.partition(" > ")
        return f"{head.strip()} :: {tail.strip()}"
    return text


def _tree_norm(text: str, tree: Path) -> str:
    """Replace a tree folder with ``<tree>`` for message comparison.

    Args:
        text: The message text.
        tree: The tree directory.

    Returns:
        The normalized text.
    """
    return text.replace(str(tree), "<tree>")


def _parse_tests_log(text: str) -> dict:
    """Parse a tests gate log into exit, counts, and the failing set.

    Args:
        text: The log text.

    Returns:
        The parsed values with keys ``exit``, ``passed``, ``failed``,
        ``failing`` (a list of ``(file, name, line)``), and ``summary_ok``.
    """
    exit_code = _labeled_int(text, "TESTS_EXIT=")
    passed = _labeled_int(text, "TESTS_PASSED=")
    failed = _labeled_int(text, "TESTS_FAILED=")
    failing: list[tuple[str, str, str]] = []
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith("FAIL "):
            body = stripped[len("FAIL "):]
            parts = body.split(" :: ", 2)
            if len(parts) == 3:
                failing.append((parts[0].strip(), parts[1].strip(), parts[2].strip()))
    summary_ok: bool | None = None
    for line in text.splitlines():
        stripped = line.strip()
        match = re.fullmatch(r"Tests\s+([0-9]+) failed \| ([0-9]+) passed.*", stripped)
        if match:
            summary_ok = (
                failed is not None
                and passed is not None
                and int(match.group(1)) == failed
                and int(match.group(2)) == passed
                and len(failing) == failed
            )
            break
        match = re.fullmatch(r"Tests\s+([0-9]+) passed.*", stripped)
        if match:
            summary_ok = (
                failed == 0
                and passed is not None
                and passed >= 1
                and int(match.group(1)) == passed
                and not failing
            )
            break
    return {"exit": exit_code, "passed": passed, "failed": failed,
            "failing": failing, "summary_ok": summary_ok}


def _parse_json_report(report: dict, workspace: str | None = None) -> tuple[set[str], dict[str, list[str]]]:
    """Build the passed set and the failed map of a Vitest JSON report.

    Args:
        report: The parsed Vitest JSON report.
        workspace: The row workspace used to relativize file names.

    Returns:
        The passed name set and the failed name to message map.
    """
    passed: set[str] = set()
    failed: dict[str, list[str]] = {}
    results = report.get("testResults", [])
    if not isinstance(results, list):
        return passed, failed
    for file_result in results:
        if not isinstance(file_result, dict):
            continue
        file_name = str(file_result.get("name", ""))
        if workspace and f"{workspace}/" in file_name:
            file_name = file_name.split(f"{workspace}/", 1)[1]
        assertions = file_result.get("assertionResults", [])
        if not isinstance(assertions, list):
            continue
        for item in assertions:
            if not isinstance(item, dict):
                continue
            titles = [str(part) for part in item.get("ancestorTitles", []) if str(part)]
            titles.append(str(item.get("title", "")))
            name = _normalize_failure_name(f"{file_name} :: {' > '.join(titles)}")
            status = str(item.get("status", ""))
            if status == "passed":
                passed.add(name)
            elif status == "failed":
                messages = item.get("failureMessages", [])
                lines = [str(message).strip().splitlines()[0]
                         for message in messages if str(message).strip()]
                failed[name] = lines or [""]
    return passed, failed


def _parse_types_log(text: str) -> dict:
    """Parse a types gate log into per-segment exits and diagnostics.

    Args:
        text: The log text.

    Returns:
        The segments list, the total, and the TSC version value.
    """
    segments: list[dict] = []
    index = 0
    while True:
        cmd = _labeled_line_value(text, f"SEG_{index}_CMD=")
        if cmd is None:
            break
        segments.append({
            "cmd": cmd,
            "exit": _labeled_int(text, f"SEG_{index}_EXIT="),
            "diag": _labeled_int(text, f"SEG_{index}_DIAGNOSTICS="),
        })
        index += 1
    return {"segments": segments,
            "total": _labeled_int(text, "DIAGNOSTICS="),
            "tsc": _labeled_line_value(text, "TSC_VERSION=")}


def _regressions_rows() -> list[dict]:
    """Read the Phase 3 regression rows that feed the Phase 8 row set.

    Returns:
        The row list, or an empty list when the file cannot be read.
    """
    path = REPO_ROOT / REGRESSIONS_REL
    override = _env("P8_TRACK_DIR")
    if override:
        path = Path(override) / "evidence" / "phase3" / "trial" / "regressions-after.json"
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return []
    rows = data.get("rows", []) if isinstance(data, dict) else []
    return [row for row in rows if isinstance(row, dict)]


def _row_id(row: dict) -> str:
    """Return the row id of a regression row.

    Args:
        row: The regression row.

    Returns:
        The ``<workspace>#<kind>`` id.
    """
    return f"{row.get('workspace', '')}#{row.get('kind', '')}"


def _row_group(row: dict) -> str | None:
    """Return the Phase 8 group of a regression row.

    Args:
        row: The regression row.

    Returns:
        ``R``, ``F``, or ``P``, or None when the row is outside the set.
    """
    cls = row.get("class")
    fix = row.get("fix_status")
    if cls == "regression" and fix == "pm-decision":
        return "R"
    if fix == "fixed":
        return "F"
    if cls == "pre-existing":
        return "P"
    return None


def _expected_row_group(row_id: str) -> str | None:
    """Return the expected group of a Phase 8 row id.

    Args:
        row_id: The ``<workspace>#<kind>`` id.

    Returns:
        ``R-pkg``, ``R-app``, ``F``, or ``P``, or None when unknown.
    """
    if row_id in GROUP_R_PACKAGE_IDS:
        return "R-pkg"
    if row_id in GROUP_R_APP_IDS:
        return "R-app"
    if row_id in GROUP_F_IDS:
        return "F"
    if row_id in GROUP_P_IDS:
        return "P"
    return None


def _gate_id(task: str, workspace: str, kind: str, tree: str) -> str:
    """Return the gate id of a row gate on one tree.

    Args:
        task: The task number as a string.
        workspace: The row workspace.
        kind: The row kind.
        tree: ``ctl`` or ``cand``.

    Returns:
        The gate id.
    """
    tail = workspace.split("/")[-1]
    return f"P8.{task}-{tail}-{kind}-{tree}"


def _classify_tests(
    ctrl_exit: int | None,
    ctrl_failing: set[tuple[str, str, str]],
    cand_exit: int | None,
    cand_failing: set[tuple[str, str, str]],
    covered: set[tuple[str, str]] | None,
    ctrl_tree: str = "",
    cand_tree: str = "",
) -> str:
    """Classify a tests row from its two fresh failing sets (Q3).

    Args:
        ctrl_exit: The control exit code.
        ctrl_failing: The control failing set.
        cand_exit: The candidate exit code.
        cand_failing: The candidate failing set.
        covered: The exception-covered ``_pair_key`` set, or None.
        ctrl_tree: The control tree dir; replaced by ``<tree>``.
        cand_tree: The candidate tree dir; replaced by ``<tree>``.

    Returns:
        One of ``fixed``, ``baseline-equal``, ``baseline-subset``,
        ``regression``, ``control-red-uncovered``, or ``blocked``.
    """
    def norm(triples: set[tuple[str, str, str]], tree: str) -> set[tuple[str, str, str]]:
        if tree:
            return {(f, n, line.replace(tree, "<tree>")) for f, n, line in triples}
        return set(triples)
    ctrl_norm = norm(ctrl_failing, ctrl_tree)
    cand_norm = norm(cand_failing, cand_tree)
    if ctrl_exit is None or cand_exit is None:
        return "blocked"
    if ctrl_exit in EXIT_BLOCKED or cand_exit in EXIT_BLOCKED:
        return "blocked"
    if not ctrl_norm and not cand_norm:
        if ctrl_exit == 0 and cand_exit == 0:
            return "fixed"
        return "blocked"
    if cand_exit == 0 and not cand_norm:
        return "fixed"
    if not ctrl_norm and cand_norm:
        return "regression"
    extra = cand_norm - ctrl_norm
    if extra:
        return "regression"
    if cand_norm == ctrl_norm:
        if covered is not None and all(
            _pair_key(item[0], item[1]) in covered for item in ctrl_norm
        ):
            return "baseline-equal"
        if not ctrl_norm:
            return "blocked"
        return "control-red-uncovered"
    if cand_norm < ctrl_norm:
        return "baseline-subset"
    return "control-red-uncovered"


def _classify_types(
    ctrl: dict, cand: dict,
) -> str:
    """Classify a types row from its two parsed type logs (Q3).

    Args:
        ctrl: The parsed control types log.
        cand: The parsed candidate types log.

    Returns:
        One of ``fixed``, ``regression``, or ``blocked``.
    """
    if not ctrl["segments"] or not cand["segments"]:
        return "blocked"
    if any(seg["exit"] is None or seg["diag"] is None for seg in ctrl["segments"]):
        return "blocked"
    if any(seg["exit"] is None or seg["diag"] is None for seg in cand["segments"]):
        return "blocked"
    if len(ctrl["segments"]) != len(cand["segments"]):
        return "blocked"
    ctrl_bad = any(seg["exit"] != 0 or seg["diag"] != 0 for seg in ctrl["segments"])
    cand_bad = any(seg["exit"] != 0 or seg["diag"] != 0 for seg in cand["segments"])
    if not cand_bad and ctrl["total"] == 0 and cand["total"] == 0:
        return "fixed"
    if cand_bad and not ctrl_bad:
        return "regression"
    if cand_bad and ctrl_bad:
        return "control-red-uncovered"
    return "blocked"


def _recompute_counted(group: str, cls: str, exceptions: list) -> bool:
    """Recompute whether a row counts under Q4.

    Args:
        group: The expected group (``R-pkg``, ``R-app``, ``F``, or ``P``).
        cls: The recomputed classification.
        exceptions: The record exception ids of the row.

    Returns:
        True when the row counts.
    """
    if group in ("R-pkg", "R-app"):
        if cls == "fixed":
            return True
        return cls in ("baseline-equal", "baseline-subset") and len(exceptions) > 0
    if group == "F":
        return cls == "fixed"
    if group == "P":
        return cls == "baseline-equal"
    return False


def _record_rows_by_id(record: dict) -> dict[str, dict]:
    """Index the record rows by id.

    Args:
        record: The Phase 8 record.

    Returns:
        The id to row mapping.
    """
    rows = record.get("rows", [])
    if not isinstance(rows, list):
        return {}
    out: dict[str, dict] = {}
    for row in rows:
        if isinstance(row, dict) and isinstance(row.get("id"), str):
            out[row["id"]] = row
    return out


def _patch_paths(patch_rel: str) -> list[str]:
    """Read the ``diff --git`` path set of a cumulative patch.

    Args:
        patch_rel: The track-relative patch path.

    Returns:
        The sorted ``b/`` paths.
    """
    text = _read_text(_track_dir() / patch_rel)
    if text is None:
        return []
    paths: list[str] = []
    for line in text.splitlines():
        match = re.match(r"diff --git a/(.*) b/(.*)", line.strip())
        if match:
            paths.append(match.group(2))
    return sorted(paths)


def _commit_subjects(tree: Path, base: str) -> list[str] | None:
    """List the commit subjects above a base, or None.

    Args:
        tree: The tree directory.
        base: The base commit.

    Returns:
        The subject lines, or None when git fails.
    """
    code, out = _run_git(tree, ["log", "--format=%s", f"{base}..HEAD", "--"])
    if code != 0:
        return None
    return [line for line in out.splitlines() if line.strip()]


def _commit_paths(tree: Path, commit: str) -> list[str] | None:
    """List the paths of one commit, or None.

    Args:
        tree: The tree directory.
        commit: The commit sha.

    Returns:
        The sorted path list, or None when git fails.
    """
    code, out = _run_git(tree, ["diff-tree", "--no-commit-id", "--name-only", "-r", commit, "--"])
    if code != 0:
        return None
    return sorted(line for line in out.splitlines() if line.strip())


def _next_tsc_argv(tree: Path, tsc_version: str) -> Path:
    """Compute the expected Next TypeScript CLI path for a tree (R11).

    Args:
        tree: The tree directory.
        tsc_version: The dotted compiler version of the tree.

    Returns:
        The ``bin.tsc`` path of the root ``typescript`` package, or its
        ``lib/tsc.js`` when the package type is ``module`` and the bin has
        no extension. An unreadable package gives the major-version guess.
    """
    pkg_dir = tree / "node_modules" / "typescript"
    text = _read_text(pkg_dir / "package.json")
    try:
        data = json.loads(text) if text is not None else None
    except json.JSONDecodeError:
        data = None
    if isinstance(data, dict):
        bin_value = data.get("bin")
        bin_rel = bin_value.get("tsc", "") if isinstance(bin_value, dict) else str(bin_value or "")
        if bin_rel:
            if data.get("type") == "module" and "." not in Path(str(bin_rel)).name:
                return pkg_dir / "lib" / "tsc.js"
            return pkg_dir / str(bin_rel)
    if tsc_version.startswith("5."):
        return pkg_dir / "bin" / "tsc"
    return pkg_dir / "lib" / "tsc.js"


def _row_context(
    test: unittest.TestCase,
    record: dict,
    by_id: dict[str, dict],
    row_id: str,
    task: str,
    ctrl_dir: Path,
    cand_dir: Path,
) -> dict:
    """Load and parse the two fresh gate results of one row.

    Args:
        test: The calling test case.
        record: The Phase 8 record.
        by_id: The record rows by id.
        row_id: The row id.
        task: The task number as a string.
        ctrl_dir: The control tree directory.
        cand_dir: The candidate tree directory.

    Returns:
        The parsed control and candidate results with their logs.
    """
    row = by_id.get(row_id)
    if row is None:
        test.fail(f"a Phase 8 row is missing: {row_id}")
    assert row is not None
    workspace = str(row.get("workspace", ""))
    kind = str(row.get("kind", ""))
    sides: dict[str, dict] = {}
    for tree, tree_dir in (("ctl", ctrl_dir), ("cand", cand_dir)):
        side = row.get(tree, {})
        if not isinstance(side, dict):
            test.fail(f"a Phase 8 row side is missing: {row_id} {tree}")
        log_name = side.get("log")
        if not isinstance(log_name, str) or not log_name:
            test.fail(f"a Phase 8 row gate log is missing: {row_id} {tree}")
        _, text = _require_log(test, log_name)
        epoch = _tree_head_epoch(tree_dir)
        header = _check_header(test, text, tree_dir, epoch,
                               _gate_id(task, workspace, kind, tree))
        report_name = side.get("report")
        report: dict | None = None
        passed: set[str] = set()
        failed: dict[str, list[str]] = {}
        if kind == "tests":
            if not isinstance(report_name, str) or not report_name:
                test.fail(f"a Phase 8 row report is missing: {row_id} {tree}")
            assert isinstance(report_name, str)
            report = _require_report(test, report_name)
            passed, failed = _parse_json_report(report, workspace)
            log_keys = {_pair_key(f, n) for f, n, _ in _parse_tests_log(text)["failing"]}
            report_keys = {_pair_key(*name.split(" :: ", 1)) for name in failed
                           if " :: " in name}
            if log_keys != report_keys:
                test.fail(f"a failing set differs between the log and the report: "
                          f"{row_id} {tree}")
        sides[tree] = {"row": side, "text": text, "header": header,
                       "report": report, "passed": passed, "failed": failed}
    return {"row": row, "workspace": workspace, "kind": kind,
            "ctl": sides["ctl"], "cand": sides["cand"]}


def _manifest_closure_apps(tree: Path) -> list[str]:
    """Recompute the app closure of ``packages/activity-tutorial``.

    Args:
        tree: The tree whose manifests are read.

    Returns:
        The sorted app folders with a transitive workspace path to the
        activity-tutorial package.
    """
    manifest_of: dict[str, dict] = {}
    for manifest in sorted(tree.glob("apps/*/package.json")):
        text = _read_text(manifest)
        if text is None:
            continue
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            continue
        if isinstance(data, dict):
            manifest_of[manifest.parent.name] = data
    for manifest in sorted(tree.glob("packages/*/package.json")):
        text = _read_text(manifest)
        if text is None:
            continue
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            continue
        if isinstance(data, dict):
            manifest_of[f"packages/{manifest.parent.name}"] = data
    deps: dict[str, set[str]] = {}
    for name, data in manifest_of.items():
        owned: set[str] = set()
        for section in ("dependencies", "devDependencies", "peerDependencies"):
            entries = data.get(section, {})
            if isinstance(entries, dict):
                for key, spec in entries.items():
                    if isinstance(spec, str) and spec.startswith("workspace:"):
                        owned.add(key)
        deps[name] = owned

    def provides(pkg: str) -> set[str]:
        return {f"packages/{pkg}", f"@reading-advantage/{pkg}", pkg}

    reachable = {"packages/activity-tutorial"}
    changed = True
    while changed:
        changed = False
        for name, owned in deps.items():
            if name in reachable:
                continue
            for target in reachable:
                short = target.split("/")[-1]
                if owned & provides(short):
                    reachable.add(name)
                    changed = True
                    break
    apps = sorted(f"apps/{name}" for name in manifest_of
                  if name in reachable and not name.startswith("packages/"))
    return apps


class P8CommonTests(unittest.TestCase):
    """Shared guards that hold at the Red base."""

    def test_common_helpers(self) -> None:
        """Labeled parsers, the config probe, and the name folder."""
        self.assertEqual(_labeled_int("TSC_VERSION=Version 7.0.2\n", "TSC_VERSION="), None)
        self.assertEqual(_labeled_int("DIAGNOSTICS=0\n", "DIAGNOSTICS="), 0)
        self.assertEqual(_labeled_int("Tests  12 passed (30)\n", "Tests  "), None)
        live = "export default { experimental: { useTypeScriptCli: false } }"
        probed = _config_probe_values(live)
        self.assertEqual(probed["useTypeScriptCli"], "false")
        commented = "// useTypeScriptCli: false\nignoreBuildErrors: false"
        probed = _config_probe_values(commented)
        self.assertEqual(probed["useTypeScriptCli"], "absent")
        self.assertEqual(probed["ignoreBuildErrors"], "false")
        as_string = 'const key = "useTypeScriptCli: false"'
        self.assertEqual(_config_probe_values(as_string)["useTypeScriptCli"], "absent")
        self.assertTrue(_script_calls_cold_state("./cold-state.sh apps/x\n"))
        self.assertFalse(_script_calls_cold_state('echo "cold-state.sh"\n'))
        self.assertEqual(
            _normalize_failure_name("a.test.ts > some title"),
            "a.test.ts :: some title",
        )
        self.assertEqual(_labeled_line_value("COLD_REMOVED=2\n", "COLD_REMOVED="), "2")

    def test_earlier_modules_frozen(self) -> None:
        """The Phase 1, 2, 3, 5, 6, and 7 modules equal the phase base."""
        base = _require_env(self, "P8_PHASE_BASE")
        for module in FROZEN_MODULES:
            code, _ = _run_git(REPO_ROOT, ["diff", "--quiet", base, "HEAD", "--", module])
            self.assertEqual(code, 0, f"a frozen module differs from P8_PHASE_BASE: {module}")

    def test_role_root_frozen(self) -> None:
        """Only Measure paths differ between the phase base and HEAD."""
        base = _require_env(self, "P8_PHASE_BASE")
        code, out = _run_git(REPO_ROOT, ["diff", "--name-only", base + "..HEAD", "--"])
        self.assertEqual(code, 0, "the base to HEAD diff could not be read")
        for line in out.splitlines():
            path = line.strip()
            if path:
                self.assertTrue(
                    path.startswith("measure/"),
                    f"a non-Measure path differs from P8_PHASE_BASE: {path}",
                )

    def test_frozen_candidates_unmoved(self) -> None:
        """The frozen Phase 5, 6, and 7 candidates keep their commits."""
        for name in ("P8_P5_CAND_DIR", "P8_P6_CAND_DIR", "P8_P7_CAND_DIR"):
            value = _env(name)
            self.assertTrue(value, f"{name} is unset or empty")
        for name in ("P8_P5_CAND_DIR", "P8_P6_CAND_DIR", "P8_P7_CAND_DIR"):
            directory = Path(_env(name))
            if not directory.is_dir():
                continue
            code, out = _run_git(directory, ["rev-parse", "HEAD"])
            self.assertEqual(code, 0, f"the HEAD of {name} could not be read")
            self.assertTrue(out.strip(), f"the HEAD of {name} is empty")
            code, _ = _run_git(directory, ["status", "--porcelain", "--untracked-files=no"])
            self.assertEqual(code, 0, f"the status of {name} could not be read")

    def test_row_set_recompute(self) -> None:
        """The 40 row ids split into 18 R, 18 F, and 4 P rows."""
        rows = _regressions_rows()
        self.assertEqual(len(rows), 40, "Baseline relationship count is not 40 rows")
        groups: dict[str, list[str]] = {"R": [], "F": [], "P": []}
        for row in rows:
            group = _row_group(row)
            self.assertIsNotNone(group, f"a row is outside the R, F, and P set: {row}")
            if group is not None:
                groups[group].append(_row_id(row))
        self.assertEqual(len(groups["R"]), 18, "Baseline relationship count R is not 18")
        self.assertEqual(len(groups["F"]), 18, "Baseline relationship count F is not 18")
        self.assertEqual(len(groups["P"]), 4, "Baseline relationship count P is not 4")
        self.assertEqual(set(groups["R"]) & set(groups["F"]), set())
        self.assertEqual(set(groups["R"]) & set(groups["P"]), set())


class P8ScopeTests(unittest.TestCase):
    """The commit scope guard for the Phase 8 role."""

    def test_green_commits_scope(self) -> None:
        """Every Green commit touches only Phase 8 paths."""
        raw = _require_env(self, "P8_GREEN_COMMITS")
        for sha in raw.split():
            code, out = _run_git(REPO_ROOT, ["show", "--name-only", "--format=", sha])
            self.assertEqual(code, 0, f"a Green commit could not be read: {sha}")
            names = [line.strip() for line in out.splitlines() if line.strip()]
            self.assertTrue(names, f"a Green commit holds no file: {sha}")
            for name in names:
                self.assertTrue(
                    any(name == p or name.startswith(p) for p in ALLOWED_SCOPE_PREFIXES),
                    f"a Green commit touches an out-of-scope path: {name}",
                )

class P8TreeTests(unittest.TestCase):
    """P8.0 fresh trees and tree guards."""

    def test_capture_values(self) -> None:
        """The phase base and code base name the strategy pair."""
        record = _load_record(self)
        base = _require_env(self, "P8_PHASE_BASE")
        code_base = _require_env(self, "P8_CODE_BASE")
        self.assertNotEqual(base, NOT_STRATEGY_BASE, "P8_PHASE_BASE is the superseded role base")
        self.assertEqual(record.get("phase_base_sha"), base,
                         "the record names another phase base")
        code = record.get("code_base", {})
        self.assertIsInstance(code, dict, "the record has no code_base map")
        assert isinstance(code, dict)
        self.assertEqual(code.get("commit"), code_base,
                         "the record names another code base")
        strategy = "measure/tracks/" + TRACK_ID + "/test-strategy.md"
        code_exit, _ = _run_git(REPO_ROOT, ["merge-base", "--is-ancestor",
                                            NOT_STRATEGY_BASE, base])
        self.assertEqual(code_exit, 0, "P8_PHASE_BASE does not descend from the role base")
        code_exit, old_text = _run_git(REPO_ROOT, ["show", f"{NOT_STRATEGY_BASE}:{strategy}"])
        self.assertEqual(code_exit, 0, "the role base strategy could not be read")
        self.assertNotIn("## 8c.", old_text, "the role base already holds section 8c")
        code_exit, new_text = _run_git(REPO_ROOT, ["show", f"{base}:{strategy}"])
        self.assertEqual(code_exit, 0, "the phase base strategy could not be read")
        self.assertIn("## 8c. Phase 8", new_text, "the phase base holds no section 8c")
        code_exit, out = _run_git(REPO_ROOT, ["diff", "--name-only",
                                              f"{NOT_STRATEGY_BASE}..{base}", "--"])
        self.assertEqual(code_exit, 0, "the strategy diff could not be read")
        for line in out.splitlines():
            if line.strip():
                self.assertTrue(line.strip().startswith("measure/"),
                                f"the strategy diff leaves measure: {line.strip()}")
        code_exit, _ = _run_git(REPO_ROOT, ["merge-base", "--is-ancestor", P5_BASE, code_base])
        self.assertEqual(code_exit, 0, "P8_CODE_BASE does not descend from the Phase 5 base")
        code_exit, out = _run_git(
            REPO_ROOT,
            ["diff", "--name-only", f"{P5_BASE}..{code_base}", "--", ".", ":(exclude)measure"],
        )
        self.assertEqual(code_exit, 0, "the overlap diff could not be read")
        changed = {line.strip() for line in out.splitlines() if line.strip()}
        patch_paths: set[str] = set()
        for rel in PATCH_RELS:
            patch_paths.update(_require_patch_paths(self, rel))
        bad = sorted(path for path in changed
                     if path in patch_paths or path in ROOT_GUARD_FILES
                     or path.startswith(".github/"))
        self.assertEqual(bad, [], f"the master delta overlaps a patch or root path: {bad}")

    def test_ctrl8_tree(self) -> None:
        """The control tree is a clean worktree at the code base."""
        ctrl = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        record = _load_record(self)
        trees = record.get("trees", {})
        self.assertIsInstance(trees, dict, "the record has no trees map")
        control = trees.get("control", {}) if isinstance(trees, dict) else {}
        self.assertIsInstance(control, dict, "the record has no control tree")
        assert isinstance(control, dict)
        code_base = _require_env(self, "P8_CODE_BASE")
        code, out = _run_git(ctrl, ["rev-parse", "--abbrev-ref", "HEAD"])
        self.assertEqual(code, 0, "the control branch could not be read")
        self.assertEqual(out.strip(), "ts7/control-p8",
                         f"the control is on another branch: {out.strip()}")
        head = _tree_head(ctrl)
        self.assertEqual(head, code_base, "the control HEAD is not the code base")
        self.assertEqual(control.get("head"), head, "the record names another control head")
        self.assertEqual(control.get("branch"), "ts7/control-p8",
                         "the record names another control branch")
        code, _ = _run_git(ctrl, ["diff", "--quiet", code_base, "HEAD", "--",
                                  ".", ":(exclude)measure"])
        self.assertEqual(code, 0, "the control differs from the code base outside measure")
        code, out = _run_git(ctrl, ["status", "--porcelain", "--untracked-files=no", "--"])
        self.assertEqual(code, 0, "the control status could not be read")
        self.assertEqual(out.strip(), "", "the control tracked tree is not clean")

    def test_cand8_chain(self) -> None:
        """The candidate tree holds exactly the three patch commits."""
        cand = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        record = _load_record(self)
        code_base = _require_env(self, "P8_CODE_BASE")
        trees = record.get("trees", {})
        candidate = trees.get("candidate", {}) if isinstance(trees, dict) else {}
        self.assertIsInstance(candidate, dict, "the record has no candidate tree")
        assert isinstance(candidate, dict)
        code, out = _run_git(cand, ["rev-parse", "--abbrev-ref", "HEAD"])
        self.assertEqual(code, 0, "the candidate branch could not be read")
        self.assertEqual(out.strip(), "ts7/candidate-p8",
                         f"the candidate is on another branch: {out.strip()}")
        code, out = _run_git(cand, ["rev-list", "--count", f"{code_base}..HEAD", "--"])
        self.assertEqual(code, 0, "the candidate commit count could not be read")
        self.assertEqual(out.strip(), "3", "the candidate holds another commit count")
        code, out = _run_git(cand, ["rev-list", f"{code_base}..HEAD", "--reverse", "--"])
        self.assertEqual(code, 0, "the candidate commit list could not be read")
        commits = [line.strip() for line in out.splitlines() if line.strip()]
        self.assertEqual(len(commits), 3, "the candidate commit list is short")
        patch_rels = ("evidence/phase5/patches/P5-candidate.patch",
                      "evidence/phase6/patches/P6-all.patch",
                      "evidence/phase7/patches/P7-all.patch")
        recorded = candidate.get("commits", [])
        self.assertIsInstance(recorded, list, "the record has no candidate commits")
        assert isinstance(recorded, list)
        self.assertEqual(len(recorded), 3, "the record commit list is short")
        for commit, rel in zip(commits, patch_rels):
            expected = _patch_paths(rel)
            self.assertTrue(expected, f"a patch path set is empty: {rel}")
            actual = _commit_paths(cand, commit)
            self.assertIsNotNone(actual, f"a candidate commit could not be read: {commit}")
            assert actual is not None
            self.assertEqual(actual, expected,
                             f"a candidate commit path set differs from its patch: {rel}")
        cand7 = _require_env(self, "P8_P7_CAND_DIR")
        cand7_head = _tree_head(Path(cand7))
        self.assertIsNotNone(cand7_head, "the frozen candidate HEAD could not be read")
        assert cand7_head is not None
        cand_head = _tree_head(cand)
        self.assertIsNotNone(cand_head, "the candidate HEAD could not be read")
        assert cand_head is not None
        self.assertEqual(candidate.get("head"), cand_head,
                         "the record names another candidate head")
        for rel in patch_rels:
            for path in _patch_paths(rel):
                code, expected = _run_git(Path(cand7), ["show", f"{cand7_head}:{path}"])
                code2, actual = _run_git(cand, ["show", f"{cand_head}:{path}"])
                if code != 0 and code2 != 0:
                    continue
                self.assertEqual(code, 0, f"a frozen patch blob is missing: {path}")
                self.assertEqual(code2, 0, f"a candidate patch blob is missing: {path}")
                self.assertEqual(actual, expected,
                                 f"a patch blob differs from the frozen tree: {path}")
        all_paths = sorted({path for rel in patch_rels for path in _patch_paths(rel)})
        code, _ = _run_git(cand, ["diff", "--quiet", cand7_head, cand_head, "--", *all_paths])
        self.assertEqual(code, 0, "a patch path differs from the frozen Phase 7 candidate")
        code, _ = _run_git(cand, ["diff", "--quiet", code_base, cand_head, "--", ".",
                                  ":(exclude)measure", *[f":(exclude){p}" for p in all_paths]])
        self.assertEqual(code, 0, "a line sits outside the patch paths")

    def test_root_chain(self) -> None:
        """Every candidate commit keeps the root files unchanged."""
        cand = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        record = _load_record(self)
        code_base = _require_env(self, "P8_CODE_BASE")
        code, out = _run_git(cand, ["rev-list", f"{code_base}..HEAD", "--reverse", "--"])
        self.assertEqual(code, 0, "the candidate commit list could not be read")
        commits = [line.strip() for line in out.splitlines() if line.strip()]
        self.assertEqual(len(commits), 3, "the candidate commit list is short")
        recorded = record.get("trees", {}).get("candidate", {}).get("commits", [])
        self.assertEqual(recorded, commits, "the record commit list differs from the tree")
        for commit in commits:
            paths = _commit_paths(cand, commit)
            self.assertIsNotNone(paths, f"a candidate commit could not be read: {commit}")
            assert paths is not None
            for guarded in ("package.json", ".github/workflows/ci.yml", "turbo.json"):
                self.assertNotIn(guarded, paths, f"a root file changes in {commit}")
        first_paths = _commit_paths(cand, commits[0])
        assert first_paths is not None
        self.assertIn("pnpm-workspace.yaml", first_paths,
                      "the workspace pin is not in the first candidate commit")
        for commit in commits[1:]:
            paths = _commit_paths(cand, commit)
            assert paths is not None
            self.assertNotIn("pnpm-workspace.yaml", paths,
                             f"the workspace pin changes outside C8-5: {commit}")
        cand7 = Path(_env("P8_P7_CAND_DIR") or "__unset__")
        cand7_head = _tree_head(cand7) if cand7.is_dir() else None
        self.assertIsNotNone(cand7_head, "the frozen candidate HEAD could not be read")
        assert cand7_head is not None
        cand_head = _tree_head(cand)
        self.assertIsNotNone(cand_head, "the candidate HEAD could not be read")
        assert cand_head is not None
        for path in ("package.json", ".github/workflows/ci.yml", "turbo.json",
                     "pnpm-workspace.yaml", "pnpm-lock.yaml"):
            code, expected = _run_git(cand7, ["show", f"{cand7_head}:{path}"])
            self.assertEqual(code, 0, f"a frozen root blob is missing: {path}")
            code, actual = _run_git(cand, ["show", f"{cand_head}:{path}"])
            self.assertEqual(code, 0, f"a candidate root blob is missing: {path}")
            self.assertEqual(actual, expected, f"a root blob differs at HEAD: {path}")
            work = _require_text(self, cand / path, "a candidate root file")
            self.assertEqual(work, expected, f"a root worktree file differs: {path}")
        patch_paths: set[str] = set()
        for rel in PATCH_RELS:
            patch_paths.update(_require_patch_paths(self, rel))
        code, out = _run_git(
            cand, ["diff", "--name-only", f"{code_base}..HEAD", "--", ".",
                   ":(exclude)measure", *[f":(exclude){p}" for p in sorted(patch_paths)]])
        self.assertEqual(code, 0, "the outside-paths diff could not be read")
        extra = [line.strip() for line in out.splitlines() if line.strip()]
        self.assertEqual(extra, [], f"a line sits outside the patch paths: {extra}")

    def test_alias_closed_set(self) -> None:
        """A whole-tree scan closes the typescript5 importer set."""
        cand = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        _load_record(self)
        code, out = _run_rg(
            ["-l", "typescript5", "--glob", "!node_modules/**", "--glob", "!.next/**",
             "--glob", "!dist/**", "--glob", "!.turbo/**", "--glob", "!.git/**",
             "--glob", "!measure/**"],
            cand,
        )
        self.assertNotEqual(code, 2, "the rg detector failed")
        hits = [line.strip() for line in out.splitlines() if line.strip()]
        hits = [hit for hit in hits
                if hit.endswith((".ts", ".tsx", ".js", ".jsx", ".mts",
                                 ".cts", ".mjs", ".cjs"))]
        self.assertTrue(hits, "the importer scan found no file")
        owners = {folder for folder, dep, _ in _manifest_entries(self, cand)
                  if dep == "typescript5"}
        self.assertEqual(owners, set(R12_OWNERS),
                         f"the declaring set is not the four R12 owners: {sorted(owners)}")
        for hit in hits:
            folder = str((cand / hit).parent.relative_to(cand))
            self.assertTrue(
                any(folder == owner or folder.startswith(owner + "/") for owner in owners),
                f"an importer sits outside an owner folder: {hit}",
            )

    def test_ctrl8_real_5_9_3(self) -> None:
        """The control lock holds one 5.9.3 key and no alias."""
        ctrl = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        record = _load_record(self)
        install = record.get("trees", {}).get("control", {}).get("install", {})
        self.assertIsInstance(install, dict, "the record has no control install")
        assert isinstance(install, dict)
        _, install_text = _require_log(self, str(install.get("log", "")))
        self.assertEqual(_labeled_int(install_text, "FROZEN_EXIT="), 0,
                         "the control install is not frozen-clean")
        self.assertNotIn("ERR_PNPM_OUTDATED_LOCKFILE", install_text,
                         "the control install reports a stale lockfile")
        self.assertEqual(_version_of(_labeled_line_value(install_text, "TSC_VERSION=")),
                         "5.9.3", "the control install is not TypeScript 5.9.3")
        lock_text = _read_text(ctrl / "pnpm-lock.yaml")
        self.assertIsNotNone(lock_text, "the control lockfile is missing")
        assert lock_text is not None
        keys = re.findall(r"^\s{2,4}(typescript@[^\s:]*):", lock_text, re.MULTILINE)
        self.assertEqual(set(keys), {"typescript@5.9.3"},
                         f"the control lock holds another typescript key: {sorted(set(keys))}")
        for folder, dep, spec in _manifest_entries(self, ctrl):
            self.assertNotEqual(dep, "typescript5", f"the control holds a typescript5 entry: {folder}")
            self.assertFalse(spec.startswith("npm:typescript"),
                             f"the control holds a typescript alias: {folder} {dep}")
        ws_text = _read_text(ctrl / "pnpm-workspace.yaml")
        self.assertIsNotNone(ws_text, "the control workspace file is missing")
        assert ws_text is not None
        override = _workspace_override(ws_text, "typescript")
        self.assertEqual(override, "5.9.3",
                         "the control override is not TypeScript 5.9.3")
        _, res_text = _require_log(self, "P8.0-res-ctl.log")
        self.assertEqual(_version_of(_labeled_line_value(res_text, "TSC_VERSION=")),
                         "5.9.3", "the control resolution gate is not 5.9.3")

    def test_cand8_instances(self) -> None:
        """The candidate instance map equals the frozen map."""
        cand = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        cand7 = _require_dir(self, "P8_P7_CAND_DIR", "the frozen Phase 7 candidate tree")
        record = _load_record(self)
        install = record.get("trees", {}).get("candidate", {}).get("install", {})
        self.assertIsInstance(install, dict, "the record has no candidate install")
        assert isinstance(install, dict)
        _, install_text = _require_log(self, str(install.get("log", "")))
        self.assertEqual(_version_of(_labeled_line_value(install_text, "TSC_VERSION=")),
                         "7.0.2", "the candidate install is not TypeScript 7.0.2")
        lock_new = _require_text(self, cand / "pnpm-lock.yaml", "the candidate lockfile")
        lock_old = _require_text(self, cand7 / "pnpm-lock.yaml", "the frozen Phase 7 lockfile")
        pairs_new = _lock_typescript_pairs(lock_new)
        pairs_old = _lock_typescript_pairs(lock_old)
        self.assertTrue(pairs_new, "the candidate lock holds no typescript importer entry")
        self.assertEqual(pairs_new, pairs_old,
                         "the candidate instance map differs from the frozen map")
        self.assertEqual(typescript_resolutions(lock_new), typescript_resolutions(lock_old),
                         "the candidate version set differs from the frozen set")
        self.assertIn("7.0.2", typescript_resolutions(lock_new),
                      "the candidate lock holds no TypeScript 7.0.2")
        root_text = _require_text(self, cand / "node_modules" / "typescript" / "package.json",
                                  "the candidate root typescript copy")
        try:
            root_data = json.loads(root_text)
        except json.JSONDecodeError:
            self.fail("the candidate root typescript copy does not parse")
        self.assertEqual(root_data.get("version"), "7.0.2",
                         "the candidate root copy is not 7.0.2")
        _, res_text = _require_log(self, "P8.0-res-cand.log")
        self.assertEqual(_version_of(_labeled_line_value(res_text, "TSC_VERSION=")),
                         "7.0.2", "the candidate resolution gate is not 7.0.2")

    def test_installs_frozen(self) -> None:
        """Both install logs show a frozen lockfile install."""
        record = _load_record(self)
        for side in ("control", "candidate"):
            install = record.get("trees", {}).get(side, {}).get("install", {})
            self.assertIsInstance(install, dict, f"the record has no {side} install")
            assert isinstance(install, dict)
            log_name = install.get("log", "")
            self.assertTrue(log_name, f"the {side} install names no log")
            _, text = _require_log(self, str(log_name))
            self.assertEqual(_labeled_int(text, "FROZEN_EXIT="), 0,
                             f"the {side} install is not frozen-clean")
            self.assertNotIn("ERR_PNPM_OUTDATED_LOCKFILE", text,
                             f"the {side} install reports a stale lockfile")
            self.assertEqual(_labeled_int(text, "LOCK_UNCHANGED="), 1,
                             f"the {side} lock changed after the install")

    def test_no_escape_in_candidate(self) -> None:
        """The candidate diff adds no type escape."""
        cand = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        _load_record(self)
        code_base = _require_env(self, "P8_CODE_BASE")
        code, out = _run_git(cand, ["diff", f"{code_base}..HEAD", "--", ".",
                                    ":(exclude)measure"])
        self.assertEqual(code, 0, "the candidate diff could not be read")
        escapes = []
        for line in out.splitlines():
            if line.startswith("+") and not line.startswith("+++"):
                body = line[1:]
                if re.search(r"@ts-ignore|@ts-nocheck|ignoreBuildErrors\s*:\s*true|"
                             r"useTypeScriptCli\s*:\s*false|skipLibCheck\s*:\s*true|"
                             r'"types"\s*:\s*\[\s*"\*"\s*\]', body):
                    escapes.append(body.strip())
        self.assertEqual(escapes, [], f"the candidate adds escapes: {escapes}")

    def test_isolation_pairs(self) -> None:
        """The five before and after root diffs are equal and empty pairs."""
        record = _load_record(self)
        role = _require_dir(self, "P8_ROLE_DIR", "the Phase 8 role tree")
        pairs = record.get("isolation", {}).get("pairs", [])
        self.assertIsInstance(pairs, list, "the record has no isolation pairs")
        assert isinstance(pairs, list)
        self.assertEqual(len(pairs), 5, "the isolation pair count is not five")
        trees = {
            "main": Path(_env("P8_MAIN_DIR") or "/home/daniebo/Desktop/reading-advantage-monorepo"),
            "role": role,
            "cand": Path(_env("P8_P5_CAND_DIR") or "__unset__"),
            "cand6": Path(_env("P8_P6_CAND_DIR") or "__unset__"),
            "cand7": Path(_env("P8_P7_CAND_DIR") or "__unset__"),
        }
        seen: set[str] = set()
        for pair in pairs:
            self.assertIsInstance(pair, dict, "an isolation pair is not an object")
            assert isinstance(pair, dict)
            name = str(pair.get("name", ""))
            seen.add(name)
            directory = trees.get(name, Path("__unset__"))
            self.assertTrue(directory.is_dir(), f"an isolation tree is missing: {name}")
            before, after = pair.get("before"), pair.get("after")
            self.assertIsInstance(before, str, f"an isolation before snapshot is absent: {name}")
            self.assertIsInstance(after, str, f"an isolation after snapshot is absent: {name}")
            self.assertEqual(before, after, f"a root diff moved between snapshots: {name}")
            code, now = _root_diff(directory)
            self.assertEqual(code, 0, f"an isolation tree diff failed: {name}")
            self.assertEqual(now, after, f"a root diff changed after the snapshot: {name}")
            self.assertEqual(now, "", f"a root diff appears: {name}")
        self.assertEqual(seen, set(trees), f"the isolation names differ: {sorted(seen)}")

    def test_cold_state_prelude(self) -> None:
        """The prelude removes stale state and reports labeled counts."""
        import shutil
        import tempfile
        script = _require_script(self, "cold-state.sh")
        text = _read_text(script)
        self.assertIsNotNone(text, "the cold-state prelude is missing")
        assert text is not None
        self.assertIn("COLD_REMOVED=", text, "the prelude prints no removed count")
        self.assertIn("COLD_STATE=", text, "the prelude prints no state label")
        work = Path(tempfile.mkdtemp(prefix="p8-cold-"))
        try:
            app_dir = work / "apps" / "x"
            app_dir.mkdir(parents=True)
            (app_dir / ".next").mkdir()
            (app_dir / "tsconfig.tsbuildinfo").write_text("{}", encoding="utf-8")
            code, combined = _run_tool(self, ["bash", str(script), str(app_dir)], work,
                                       "the cold-state prelude", 120)
            self.assertEqual(code, 0, f"the prelude exits non-zero: {combined}")
            self.assertEqual(_labeled_int(combined, "COLD_REMOVED="), 2,
                             "the prelude count is not two")
            self.assertEqual(_labeled_line_value(combined, "COLD_STATE="), "1",
                             "the prelude state is not one")
            self.assertFalse((app_dir / ".next").exists(), "a .next folder survives")
            self.assertFalse((app_dir / "tsconfig.tsbuildinfo").exists(),
                             "a stale tsbuildinfo survives the prelude")
            (app_dir / ".next").mkdir()
            _, combined = _run_tool(self, ["bash", str(script), str(app_dir)], work,
                                    "the cold-state prelude", 120)
            self.assertEqual(_labeled_int(combined, "COLD_REMOVED="), 1,
                             "the single-entry prelude count is not one")
        finally:
            shutil.rmtree(work, ignore_errors=True)
        self.assertFalse((work / "apps").exists(), "the scratch folder was not removed")

    def test_probes_selftest(self) -> None:
        """The config probe and the R11 preload stub catch fixtures."""
        probed = _config_probe_values("experimental: { useTypeScriptCli: false }")
        self.assertEqual(probed["useTypeScriptCli"], "false")
        probed = _config_probe_values("// ignoreBuildErrors: false")
        self.assertEqual(probed["ignoreBuildErrors"], "absent")
        probed = _config_probe_values('x = "ignoreBuildErrors: true"')
        self.assertEqual(probed["ignoreBuildErrors"], "absent")
        for support in ("build-probe.js", "build-summary.js"):
            _require_script(self, support)
        script = _require_script(self, "preload-selftest.sh")
        code, combined = _run_tool(self, ["bash", str(script)], script.parent,
                                   "the preload selftest")
        self.assertEqual(code, 0, f"the preload selftest fails: {combined}")
        self.assertEqual(_labeled_int(combined, "SELFTEST_TSC_SPAWNS="), 1,
                         "the preload records no scratch tsc spawn")
        self.assertEqual(_labeled_line_value(combined, "SELFTEST_TSC_PKG_VERSION="), "9.9.9",
                         "the preload reads another scratch package version")

def _expected_counts_by_group() -> dict[str, int]:
    """Return the expected row count per group.

    Returns:
        The group to count mapping.
    """
    return {"R-pkg": 10, "R-app": 8, "F": 18, "P": 4}


def _check_row_kinds(
    test: unittest.TestCase,
    record: dict,
    by_id: dict[str, dict],
    expected: tuple[str, ...],
    task: str,
) -> None:
    """Check row ids, groups, and the recompute of Q1 for one task.

    Args:
        test: The calling test case.
        record: The Phase 8 record.
        by_id: The record rows by id.
        expected: The expected row ids.
        task: The task number as a string.
    """
    for row_id in expected:
        test.assertIn(row_id, by_id, f"a row is missing: {row_id}")
        row = by_id[row_id]
        group = _expected_row_group(row_id)
        test.assertIsNotNone(group, f"a row id is outside the plan: {row_id}")
        test.assertEqual(row.get("group"), group[0] if group else None,
                         f"a row group differs: {row_id}")
        for tree in ("ctl", "cand"):
            side = row.get(tree, {})
            test.assertIsInstance(side, dict, f"a row side is missing: {row_id} {tree}")
            log_name = side.get("log", "") if isinstance(side, dict) else ""
            test.assertTrue(log_name, f"a row gate log is missing: {row_id} {tree}")
    rows = record.get("rows", [])
    test.assertIsInstance(rows, list, "the record rows are not a list")
    assert isinstance(rows, list)
    test.assertEqual(len(rows), 40, "the record row count is not 40")
    source = {_row_id(row) for row in _regressions_rows()}
    test.assertEqual(set(by_id), source, "the record ids differ from the recompute")


def _assert_record_matches_logs(
    test: unittest.TestCase, row: dict, row_id: str, kind: str,
    ctl: dict, cand: dict,
) -> None:
    """Check the record row entry against the two fresh logs.

    Args:
        test: The calling test case.
        row: The record row.
        row_id: The row id.
        kind: The row kind.
        ctl: The parsed control log.
        cand: The parsed candidate log.
    """
    for tree, parsed in (("ctl", ctl), ("cand", cand)):
        side = row.get(tree, {})
        test.assertIsInstance(side, dict, f"a row side is missing: {row_id} {tree}")
        assert isinstance(side, dict)
        if kind == "tests":
            test.assertEqual(side.get("exit"), parsed["exit"],
                             f"a stored exit differs: {row_id} {tree}")
            test.assertEqual(side.get("passed"), parsed["passed"],
                             f"a stored pass count differs: {row_id} {tree}")
            stored = {(item.get("file"), item.get("name"), item.get("line"))
                      for item in side.get("failing", [])}
            test.assertEqual(stored, set(parsed["failing"]),
                             f"a stored failing set differs: {row_id} {tree}")
        else:
            segments = parsed["segments"]
            test.assertEqual(len(side.get("segments", [])), len(segments),
                             f"a stored segment count differs: {row_id} {tree}")
            for index, seg in enumerate(segments):
                stored_seg = side.get("segments", [])[index]
                test.assertEqual(stored_seg.get("exit"), seg["exit"],
                                 f"a stored segment exit differs: {row_id} {tree}")
                test.assertEqual(stored_seg.get("diagnostics"), seg["diag"],
                                 f"a stored segment count differs: {row_id} {tree}")
            test.assertEqual(side.get("diagnostics"), parsed["total"],
                             f"a stored diagnostic total differs: {row_id} {tree}")


class P8PackageRowTests(unittest.TestCase):
    """P8.1 group R, packages (rows 1 to 10)."""

    def test_pkg_row_set(self) -> None:
        """The 10 ids equal the recompute with a control and candidate log."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        _check_row_kinds(self, record, by_id, GROUP_R_PACKAGE_IDS, "1")

    def test_pkg_prebuild(self) -> None:
        """The prebuild uses the tree compiler on each tree (Q8)."""
        record = _load_record(self)
        for tree, want_compiler, want_import in (
            ("ctl", "5.9.3", "typescript"), ("cand", "7.0.2", "oxc-parser"),
        ):
            _, text = _require_log(self, f"P8.0-prebuild-{tree}.log")
            self.assertEqual(_labeled_int(text, "PREBUILD_EXIT="), 0,
                             f"the {tree} prebuild exits non-zero")
            self.assertEqual(_version_of(_labeled_line_value(
                text, "PREBUILD_TSC_VERSION=")), want_compiler,
                f"the {tree} prebuild uses another compiler")
            self.assertEqual(_labeled_line_value(text, "DIST_CHECKER_IMPORT="),
                             want_import, f"the {tree} checker import differs")
            stale = _labeled_int(text, "DIST_STALE=")
            self.assertIsNotNone(stale, f"the {tree} prebuild has no DIST_STALE label")
            assert stale is not None
            self.assertEqual(stale, 0, f"a {tree} dist is older than the job start")
            count = _labeled_int(text, "BUILD_PACKAGE_COUNT=")
            self.assertIsNotNone(count, f"the {tree} prebuild has no package count")
            assert count is not None
            self.assertGreaterEqual(count, 1, f"the {tree} prebuild built no package")

    def test_pkg_rows_recompute(self) -> None:
        """Each package class is recomputed from the two fresh logs."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        for row_id in GROUP_R_PACKAGE_IDS:
            ctx = _row_context(self, record, by_id, row_id, "1", ctrl_dir, cand_dir)
            row, kind = ctx["row"], ctx["kind"]
            exceptions = row.get("exceptions", [])
            self.assertIsInstance(exceptions, list, f"a row exceptions entry differs: {row_id}")
            assert isinstance(exceptions, list)
            if kind == "tests":
                ctl = _parse_tests_log(ctx["ctl"]["text"])
                cand = _parse_tests_log(ctx["cand"]["text"])
                self.assertTrue(ctl["summary_ok"], f"a control summary differs: {row_id}")
                self.assertTrue(cand["summary_ok"], f"a candidate summary differs: {row_id}")
                _assert_record_matches_logs(self, row, row_id, kind, ctl, cand)
                covered = _covered_pairs(record, row)
                cls = _classify_tests(ctl["exit"], _triples(ctl["failing"]),
                                      cand["exit"], _triples(cand["failing"]), covered,
                                      str(ctrl_dir), str(cand_dir))
            else:
                ctl = _parse_types_log(ctx["ctl"]["text"])
                cand = _parse_types_log(ctx["cand"]["text"])
                _assert_record_matches_logs(self, row, row_id, kind, ctl, cand)
                cls = _classify_types(ctl, cand)
            self.assertEqual(row.get("classification"), cls,
                             f"a stored class differs from the recompute: {row_id}")
            self.assertEqual(row.get("counted"),
                             _recompute_counted("R-pkg", cls, exceptions),
                             f"a counted flag differs: {row_id}")

    def test_pkg_exceptions(self) -> None:
        """BE-P6-1, BE-P6-2, and BE-P6-3 hold their pass rules."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        definitions = record.get("exceptions", {})
        self.assertIsInstance(definitions, dict, "the record has no exceptions map")
        assert isinstance(definitions, dict)
        listed: dict[str, list[str]] = {}
        for row_id in GROUP_R_PACKAGE_IDS:
            row = by_id.get(row_id, {})
            for be_id in row.get("exceptions", []):
                listed.setdefault(str(be_id), []).append(row_id)
        for be_id, rows in listed.items():
            self.assertIn(be_id, BE_PACKAGE_ROW, f"a package row names another exception: {be_id}")
            self.assertEqual(rows, [BE_PACKAGE_ROW[be_id]], f"{be_id} covers another row")
            definition = definitions.get(be_id, {})
            self.assertIsInstance(definition, dict, f"{be_id} is missing")
            self.assertEqual(definition.get("rows"), [BE_PACKAGE_ROW[be_id]],
                             f"{be_id} names another row")
        arch_id = BE_PACKAGE_ROW["BE-P6-1"]
        arch_ids = [be for be in ("BE-P6-1", "BE-P6-3") if be in listed]
        if arch_ids:
            ctx = _row_context(self, record, by_id, arch_id, "1", ctrl_dir, cand_dir)
            rules = {_pair_key(*BE_PAIR[be]): BE_IDENTIFIER[be] for be in arch_ids}
            _exception_rule(self, ctx, rules, "BE-P6-1/BE-P6-3", True, ctrl_dir, cand_dir)
        if "BE-P6-2" in listed:
            ctx = _row_context(self, record, by_id, BE_PACKAGE_ROW["BE-P6-2"], "1",
                               ctrl_dir, cand_dir)
            rules = {_pair_key(*BE_PAIR["BE-P6-2"]): BE_P6_2_IDENTIFIER}
            _exception_rule(self, ctx, rules, "BE-P6-2", True, ctrl_dir, cand_dir)
            ctl_failing = _parse_tests_log(ctx["ctl"]["text"])["failing"]
            self.assertEqual(len(ctl_failing), 1, "BE-P6-2 covers another failing test")
            for _, _, line in ctl_failing:
                self.assertRegex(line, r"tech-debt\.md is [0-9]+ lines;",
                                 "a BE-P6-2 line names no count")
                self.assertIn(BE_P6_2_SUFFIX, line, "a BE-P6-2 line names another cause")
            smoke = [name for name in ctx["cand"]["passed"]
                     if name.split(" :: ")[0].endswith("phase-0-setup.test.ts")]
            self.assertTrue(smoke, "the Task 4 build smoke test is absent from the passed set")

    def test_pkg_extra_gates(self) -> None:
        """Each carried package gate prints its labels."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        for row_id, expected in CARRIED_PKG_GATES.items():
            row = by_id.get(row_id)
            self.assertIsNotNone(row, f"a row is missing: {row_id}")
            assert row is not None
            entries = row.get("extra_gates", [])
            self.assertIsInstance(entries, list, f"the extra gate list differs: {row_id}")
            assert isinstance(entries, list)
            self.assertEqual(sorted(str(e.get("gate", "")) for e in entries if isinstance(e, dict)),
                             sorted(expected), f"a carried gate set differs: {row_id}")
            for extra in entries:
                gate = str(extra.get("gate", ""))
                log_name = str(extra.get("log", ""))
                self.assertTrue(log_name.startswith("P8."),
                                f"an extra gate log leaves Phase 8: {log_name}")
                _, text = _require_log(self, log_name)
                for label, want in EXTRA_GATE_LABELS[gate]:
                    value = _label_value(text, label)
                    self.assertIsNotNone(value, f"a carried label is missing: {gate} {label}")
                    if want is not None:
                        self.assertEqual(value, want, f"a carried label differs: {gate}")

    def test_pkg_parity_executed(self) -> None:
        """Executed parity lines, not script text, prove the parity run."""
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        _load_record(self)
        for name, original in (("parity-config.js", "phase6"),
                               ("parity-activity-react.js", "phase6"),
                               ("parity-activity-tutorial.js", "phase6")):
            script = _require_script(self, name)
            candidate = _track_dir() / "evidence" / original / "scripts" / name
            self.assertTrue(candidate.is_file(), f"a Phase 6 original is missing: {name}")
            self.assertEqual(_read_text(script), _read_text(candidate),
                             f"a copied script differs from its original: {name}")
            code, output = _run_tool(self, ["node", str(script), str(ctrl_dir), str(cand_dir)],
                                     ctrl_dir, f"a parity script: {name}")
            self.assertEqual(code, 0, f"a parity script exits non-zero: {name}")
            cases = [line for line in output.splitlines()
                     if line.strip().startswith("PARITY_CASE=")]
            total = _labeled_int(output, "PARITY_CASES=")
            agree = _labeled_int(output, "PARITY_AGREE=")
            self.assertIsNotNone(total, f"a parity total is missing: {name}")
            self.assertIsNotNone(agree, f"a parity agreement is missing: {name}")
            assert total is not None and agree is not None
            self.assertGreaterEqual(total, 8, f"a parity total is short: {name}")
            self.assertEqual(len(cases), total, f"executed cases differ from the total: {name}")
            self.assertEqual(agree, total, f"a parity agreement differs: {name}")

    def test_pkg_domain_integration(self) -> None:
        """The drizzle integration passes on both trees."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        for tree, tree_dir in (("ctl", ctrl_dir), ("cand", cand_dir)):
            row = by_id.get("packages/domain#tests", {})
            side = row.get(tree, {}) if isinstance(row, dict) else {}
            self.assertIsInstance(side, dict, "the domain row side is missing")
            assert isinstance(side, dict)
            report_name = side.get("report", "")
            self.assertTrue(report_name, "the domain row names no report")
            report = _require_report(self, str(report_name))
            passed, _ = _parse_json_report(report)
            hits = [name for name in passed if "activity-drizzle-integration" in name]
            self.assertTrue(hits, f"the drizzle integration is absent: {tree}")


def _covered_pairs(record: dict, row: dict) -> set[tuple[str, str]] | None:
    """Return the exception-covered pair keys of a row, or None.

    Args:
        record: The Phase 8 record.
        row: The record row.

    Returns:
        The covered ``_pair_key`` set, or None when the row has no
        exception. A group P row covers its own control failing set.
    """
    exceptions = row.get("exceptions", []) if isinstance(row, dict) else []
    covered: set[tuple[str, str]] = set()
    if not exceptions:
        if isinstance(row, dict) and row.get("group") == "P":
            control = row.get("ctl", {})
            failing = control.get("failing", []) if isinstance(control, dict) else []
            for item in failing if isinstance(failing, list) else []:
                if isinstance(item, dict) and item.get("file") and item.get("name"):
                    covered.add(_pair_key(str(item["file"]), str(item["name"])))
            return covered or None
        return None
    for exception_id in exceptions:
        if exception_id == "BE-P7-1":
            covered.update(_pair_key(f, n) for f, n in BE_P7_1_PAIRS)
        elif exception_id in BE_PAIR:
            covered.add(_pair_key(*BE_PAIR[exception_id]))
    return covered


def _is_row_4b_failure(workspace: str, file_name: str, name: str) -> bool:
    """Return True when the failure is the named storytime row 4b test.

    Args:
        workspace: The row workspace, for example ``apps/storytime``.
        file_name: The failing test file, workspace-relative or qualified.
        name: The failing test name.

    Returns:
        True for the named row 4b failure.
    """
    qualified = file_name
    if not qualified.startswith(workspace + "/"):
        qualified = workspace + "/" + qualified
    if qualified != STORYTIME_ROW_4B_FILE:
        return False
    return name.rsplit(" > ", 1)[-1].startswith(STORYTIME_ROW_4B_TITLE)


def _control_row_4b_keys(ctx: dict, workspace: str) -> set[tuple[str, str]]:
    """Return the named row 4b failure keys of the control log.

    Args:
        ctx: The row context.
        workspace: The row workspace.

    Returns:
        The control keys of the named row 4b failure.
    """
    keys: set[tuple[str, str]] = set()
    for file_name, name, _ in _parse_tests_log(ctx["ctl"]["text"])["failing"]:
        if _is_row_4b_failure(workspace, file_name, name):
            keys.add(_pair_key(file_name, name))
    return keys


def _exception_rule(
    test: unittest.TestCase, ctx: dict, rules: dict[tuple[str, str], str],
    label: str, require_ctl: bool, ctrl_dir: Path, cand_dir: Path,
    extra_match: Callable[[str, str], bool] | None = None,
) -> None:
    """Check the subset, identifier, and message rules of one exception row.

    Args:
        test: The calling test case.
        ctx: The row context.
        rules: The covered pair keys, each with its identifier text.
        label: The exception label for messages.
        require_ctl: True when the control failing set must not be empty.
        ctrl_dir: The control tree directory.
        cand_dir: The candidate tree directory.
        extra_match: A predicate for one named failure that the rule allows
            outside the covered pairs. It must hold on both trees with the same
            first message line.
    """
    ctl_raw = _parse_tests_log(ctx["ctl"]["text"])["failing"]
    cand_raw = _parse_tests_log(ctx["cand"]["text"])["failing"]
    ctl = {_pair_key(f, n): line for f, n, line in ctl_raw}
    cand = {_pair_key(f, n): line for f, n, line in cand_raw}
    if require_ctl:
        test.assertTrue(ctl, f"{label} covers an empty control set")
    covered = set(rules)
    if extra_match is not None:
        extra_ctl = {_pair_key(f, n): line for f, n, line in ctl_raw
                     if _pair_key(f, n) not in covered and extra_match(f, n)}
        extra_cand = {_pair_key(f, n): line for f, n, line in cand_raw
                      if _pair_key(f, n) not in covered and extra_match(f, n)}
        test.assertLessEqual(len(extra_ctl), 1,
                             f"{label} names more than one extra control failure")
        if extra_ctl:
            test.assertEqual(len(extra_cand), 1,
                             f"{label} extra failure is not on the candidate")
            test.assertEqual(set(extra_cand), set(extra_ctl),
                             f"{label} extra failure differs between trees")
            covered |= set(extra_ctl)
    test.assertTrue(set(ctl) <= covered, f"{label} covers another test")
    test.assertTrue(set(cand) <= set(ctl), f"{label} fails on the candidate only")
    for key, line in ctl.items():
        if key in rules:
            test.assertIn(rules[key], line, f"a {label} line names another cause")
    for key, line in cand.items():
        test.assertEqual(_tree_norm(line, cand_dir).strip(),
                         _tree_norm(ctl[key], ctrl_dir).strip(),
                         f"a {label} message differs between trees")


EXTRA_GATE_LABELS: dict[str, list[tuple[str, str | None]]] = {
    "P6.1-res": [("RESOLVED_*", None)],
    "P6.1-parity": [("PARITY_AGREE=", None)],
    "P6.2-seeded": [("AI_TSC_VERSION=", None)],
    "P6.3-root-tests": [("TESTS_EXIT=", None)],
    "P6.4-parity": [("PARITY_AGREE=", None)],
    "P6.5-dist-probe": [("DIST_LOAD_OK=", "1")],
    "P6.5-parity": [("PARITY_AGREE=", None)],
    "P6.5-domain-int": [("TESTS_EXIT=", None)],
    "P6.5-dts": [("DTS_EXPORTS_EQUAL=", "1")],
    "P6.6-pin": [("PIN_IMPL_TREE_MATCH=", "1")],
    "P6.6-tsx-load": [("ANALYZER_LOAD_OK=", "1")],
    "P6.6-backend-consumer": [("TESTS_EXIT=", None)],
}


def _triples(failing: list[tuple[str, str, str]]) -> set[tuple[str, str, str]]:
    """Return the failing list as a set.

    Args:
        failing: The ``(file, name, line)`` list.

    Returns:
        The set form.
    """
    return set(failing)


class P8AppRowTests(unittest.TestCase):
    """P8.2 group R, apps (rows 11 to 18)."""

    def test_app_row_set(self) -> None:
        """The 8 ids equal the recompute with two logs for each row."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        _check_row_kinds(self, record, by_id, GROUP_R_APP_IDS, "2")

    def test_app_rows_recompute(self) -> None:
        """Each app class is recomputed from the two fresh logs."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        allowed_exception_rows = {
            "apps/storytime#tests": {"BE-P7-1"},
            "apps/www-reading-advantage#tests": {"BE-P7-2"},
        }
        for row_id in GROUP_R_APP_IDS:
            ctx = _row_context(self, record, by_id, row_id, "2", ctrl_dir, cand_dir)
            row, kind = ctx["row"], ctx["kind"]
            exceptions = row.get("exceptions", [])
            self.assertIsInstance(exceptions, list, f"a row exceptions entry differs: {row_id}")
            assert isinstance(exceptions, list)
            if exceptions:
                self.assertEqual(set(exceptions),
                                 allowed_exception_rows.get(row_id, set()),
                                 f"an app row names another exception: {row_id}")
            if kind == "tests":
                ctl = _parse_tests_log(ctx["ctl"]["text"])
                cand = _parse_tests_log(ctx["cand"]["text"])
                self.assertTrue(ctl["summary_ok"], f"a control summary differs: {row_id}")
                self.assertTrue(cand["summary_ok"], f"a candidate summary differs: {row_id}")
                _assert_record_matches_logs(self, row, row_id, kind, ctl, cand)
                covered = _covered_pairs(record, row)
                cls = _classify_tests(ctl["exit"], _triples(ctl["failing"]),
                                      cand["exit"], _triples(cand["failing"]), covered,
                                      str(ctrl_dir), str(cand_dir))
            else:
                ctl = _parse_types_log(ctx["ctl"]["text"])
                cand = _parse_types_log(ctx["cand"]["text"])
                _assert_record_matches_logs(self, row, row_id, kind, ctl, cand)
                cls = _classify_types(ctl, cand)
            self.assertEqual(row.get("classification"), cls,
                             f"a stored class differs from the recompute: {row_id}")
            self.assertEqual(row.get("counted"),
                             _recompute_counted("R-app", cls, exceptions),
                             f"a counted flag differs: {row_id}")

    def test_app_builds(self) -> None:
        """The four app builds prove the tree compiler on both trees."""
        record = _load_record(self)
        compilers = {"ctl": "5.9.3", "cand": "7.0.2"}
        for app in FOUR_APPS:
            for tree, want_compiler in compilers.items():
                tree_dir = _require_dir(
                    self, "P8_CTRL_DIR" if tree == "ctl" else "P8_CAND_DIR",
                    "the Phase 8 tree")
                _, text = _require_log(self, f"P8.2-{app.split('/')[-1]}-build-{tree}.log")
                epoch = _tree_head_epoch(tree_dir)
                _check_header(test=self, text=text, tree_dir=tree_dir,
                              after_epoch=epoch,
                              gate_id=f"P8.2-{app.split('/')[-1]}-build-{tree}")
                self.assertEqual(_version_of(_labeled_line_value(
                    text, "BUILD_TSC_PKG_VERSION=")), want_compiler,
                    f"a build proves another compiler: {app} {tree}")
                if app != "apps/marketing":
                    argv = _labeled_line_value(text, "BUILD_TSC_ARGV1=")
                    self.assertIsNotNone(argv, f"a build names no compiler path: {app} {tree}")
                    assert argv is not None
                    expected = _next_tsc_argv(tree_dir, want_compiler)
                    self.assertEqual(Path(argv), expected,
                                     f"a build compiler path differs: {app} {tree}")
                    self.assertTrue(expected.exists(),
                                    f"a build compiler path is absent: {app} {tree}")
                self.assertEqual(_labeled_line_value(text, "TREE_CLEAN_BEFORE="), "1",
                                 f"a build starts on a dirty tree: {app} {tree}")
                self.assertEqual(_labeled_line_value(text, "TRACKED_DRIFT="), "0",
                                 f"a build drifts tracked files: {app} {tree}")
                self.assertEqual(_labeled_line_value(text, "NEXT_ENV_RESTORED="), "1",
                                 f"a build leaves next-env.d.ts dirty: {app} {tree}")
                names = _labeled_line_value(text, "BUILD_ENV_NAMES=")
                self.assertIsNotNone(names, f"a build names no env: {app} {tree}")
                if app == "apps/marketing":
                    self.assertEqual(_labeled_int(text, "BUILD_TSC_SPAWNS="), 0,
                                     "a marketing build spawns tsc")
                    self.assertEqual(_labeled_int(text, "PORT_FREE="), 1,
                                     "a marketing smoke port is busy")
                    self.assertEqual(_labeled_int(text, "PORT_LEFTOVER="), 0,
                                     "a marketing smoke server is left over")

    def test_app_config_probe(self) -> None:
        """The AST probe gives equal values on both trees."""
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        _load_record(self)
        for app in FOUR_APPS:
            ctrl_text = _read_text(ctrl_dir / app / "next.config.ts")
            cand_text = _read_text(cand_dir / app / "next.config.ts")
            self.assertIsNotNone(ctrl_text, f"a control config is missing: {app}")
            self.assertIsNotNone(cand_text, f"a candidate config is missing: {app}")
            assert ctrl_text is not None and cand_text is not None
            ctrl_values = _config_probe_values(ctrl_text)
            cand_values = _config_probe_values(cand_text)
            self.assertEqual(cand_values, ctrl_values,
                             f"a config probe differs between trees: {app}")
            self.assertNotEqual(cand_values["useTypeScriptCli"], "false",
                                f"a live escape key sits in a config: {app}")
            self.assertNotEqual(cand_values["ignoreBuildErrors"], "true",
                                f"a live ignore key sits in a config: {app}")
            self.assertNotEqual(cand_values["useTypeScriptCli"], "dynamic",
                                f"a config key is dynamic: {app}")
            if app == "apps/www-reading-advantage":
                self.assertEqual(cand_values["ignoreBuildErrors"], "false",
                                 "the www ignore key is not a live false")

    def test_app_types_order(self) -> None:
        """The type gates run after the build gates of the same tree."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        for row_id in ("apps/storytime#types", "apps/www-reading-advantage#types"):
            for tree, tree_dir in (("ctl", ctrl_dir), ("cand", cand_dir)):
                ctx = _row_context(self, record, by_id, row_id, "2", ctrl_dir, cand_dir)
                side = ctx["ctl"] if tree == "ctl" else ctx["cand"]
                text = side["text"]
                self.assertEqual(_labeled_line_value(text, "GENERATED_TYPES_PRESENT="), "1",
                                 f"a types gate runs before its build: {row_id} {tree}")
                app = row_id.split("#")[0].split("/")[-1]
                _, build_text = _require_log(self, f"P8.2-{app}-build-{tree}.log")
                build_start = _labeled_int(build_text, "START_EPOCH=")
                types_start = _labeled_int(text, "START_EPOCH=")
                self.assertIsNotNone(build_start, "a build log has no start epoch")
                self.assertIsNotNone(types_start, "a types log has no start epoch")
                assert build_start is not None and types_start is not None
                self.assertGreater(types_start, build_start,
                                   f"a types gate starts before its build: {row_id} {tree}")
                seed_name = side["row"].get("seeded_log", "")
                self.assertTrue(seed_name, f"a types gate names no seeded log: {row_id}")
                _, seed_text = _require_log(self, str(seed_name))
                if row_id == "apps/storytime#types":
                    self.assertIn("TS2307", seed_text, "a seeded run shows no TS2307")
                    self.assertNotEqual(_labeled_int(seed_text, "EXIT="), 0,
                                        "a seeded run exits zero")
                    continue
                # The www app imports no static asset module, so its seeded run
                # may exit zero. The run must stay recorded in the row.
                self.assertIsNotNone(_labeled_int(seed_text, "EXIT="),
                                    "a seeded run has no exit")
                row_gates = ctx["row"].get("gates", [])
                self.assertIsInstance(row_gates, list,
                                      f"a types row gates entry differs: {row_id}")
                assert isinstance(row_gates, list)
                seeded_ids = {str(gate) for gate in row_gates}
                self.assertTrue(
                    str(seed_name) in seeded_ids or str(seed_name)[:-4] in seeded_ids,
                    f"a seeded run is not recorded in the row: {row_id}")

    def test_app_cold_logs(self) -> None:
        """Each app gate log holds the cold-state labels."""
        _load_record(self)
        for app in FOUR_APPS:
            tail = app.split("/")[-1]
            for gate in (f"P8.2-{tail}-build-ctl", f"P8.2-{tail}-build-cand",
                         f"P8.2-{tail}-types-ctl", f"P8.2-{tail}-types-cand"):
                _, text = _require_log(self, f"{gate}.log")
                removed = _labeled_int(text, "COLD_REMOVED=")
                self.assertIsNotNone(removed, f"a gate log has no cold count: {gate}")
                self.assertEqual(_labeled_line_value(text, "COLD_STATE="), "1",
                                 f"a gate log cold state differs: {gate}")
            script = _require_script(self, f"{tail}-gate.sh")
            script_text = _read_text(script)
            self.assertIsNotNone(script_text, f"a gate script is missing: {tail}")
            assert script_text is not None
            self.assertTrue(_script_calls_cold_state(script_text),
                            f"a gate script hides its prelude call: {tail}")

    def test_app_exceptions(self) -> None:
        """BE-P7-1 holds the exact ten pairs; BE-P7-2 holds its one."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        self.assertEqual(len(BE_P7_1_PAIRS), 10, "Baseline BE-P7-1 pair count is not 10")
        definitions = record.get("exceptions", {})
        self.assertIsInstance(definitions, dict, "the record has no exceptions map")
        assert isinstance(definitions, dict)
        be1 = definitions.get("BE-P7-1", {})
        self.assertIsInstance(be1, dict, "BE-P7-1 is missing")
        assert isinstance(be1, dict)
        self.assertEqual(be1.get("rows"), ["apps/storytime#tests"], "BE-P7-1 covers another row")
        recorded = [_pair_key(str(p.get("file")), str(p.get("name"))) for p in be1.get("pairs", [])]
        self.assertEqual(sorted(recorded), sorted(_pair_key(f, n) for f, n in BE_P7_1_PAIRS),
                         "BE-P7-1 pairs differ")
        ctx = _row_context(self, record, by_id, "apps/storytime#tests",
                           "2", ctrl_dir, cand_dir)
        rules = {_pair_key(f, n): BE_P7_1_IDENTIFIER for f, n in BE_P7_1_PAIRS}
        _exception_rule(self, ctx, rules, "BE-P7-1", True, ctrl_dir, cand_dir,
                        extra_match=lambda file_name, name: _is_row_4b_failure(
                            "apps/storytime", file_name, name))
        if _control_row_4b_keys(ctx, "apps/storytime"):
            finding = ctx["row"].get("finding")
            self.assertIsInstance(finding, dict,
                                   "the row 4b failure has no finding: apps/storytime#tests")
            assert isinstance(finding, dict)
            self.assertTrue(str(finding.get("owner", "")).strip(),
                            "the row 4b finding has no owner: apps/storytime#tests")
            reason = str(finding.get("reason", ""))
            self.assertTrue(reason.strip(), "the row 4b finding has no reason")
            self.assertTrue("4b" in reason or "p6-r8-review-build-files" in reason,
                            "the row 4b finding names another failure")
        migrated = [path[len("apps/storytime/"):]
                    for path in _require_patch_paths(self, "evidence/phase7/patches/P7-2-storytime.patch")
                    if path.startswith("apps/storytime/") and re.search(r"\.test\.tsx?$", path)]
        self.assertEqual(len(migrated), 7, "the migrated Storytime file count is not seven")
        for proof_file in migrated:
            hits = [name for name in ctx["cand"]["passed"] if name.startswith(proof_file + " ::")]
            self.assertTrue(hits, f"a migrated file has no passed test: {proof_file}")
        be2 = definitions.get("BE-P7-2", {})
        self.assertIsInstance(be2, dict, "BE-P7-2 is missing")
        assert isinstance(be2, dict)
        self.assertEqual(be2.get("rows"), ["apps/www-reading-advantage#tests"],
                         "BE-P7-2 covers another row")
        pair = be2.get("pair", {})
        self.assertIsInstance(pair, dict, "the BE-P7-2 pair is missing")
        assert isinstance(pair, dict)
        self.assertEqual(_pair_key(str(pair.get("file", "")), str(pair.get("name", ""))),
                         _pair_key(*BE_PAIR["BE-P7-2"]), "the BE-P7-2 pair differs")
        ctx = _row_context(self, record, by_id, "apps/www-reading-advantage#tests",
                           "2", ctrl_dir, cand_dir)
        rules = {_pair_key(*BE_PAIR["BE-P7-2"]): BE_P7_2_IDENTIFIER}
        _exception_rule(self, ctx, rules, "BE-P7-2", False, ctrl_dir, cand_dir)
        group_b = [name for name in ctx["cand"]["passed"]
                   if "phase-3-group-b-types.test.ts" in name]
        self.assertTrue(group_b, "no group-B types test passes on the candidate")
        cand_failed = [name for _, name, _ in _parse_tests_log(ctx["cand"]["text"])["failing"]
                       if "phase-3-group-b-types" in name]
        self.assertEqual(cand_failed, [], "a group-B types test fails on the candidate")

    def test_app_parity_executed(self) -> None:
        """The executed app parity lines prove the run."""
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        _load_record(self)
        for name, original in (("parity-accounts.js", "phase7"),
                               ("parity-storytime.js", "phase7"),
                               ("parity-www.js", "phase7"),
                               ("parity-marketing.js", "phase7")):
            script = _require_script(self, name)
            candidate = _track_dir() / "evidence" / original / "scripts" / name
            self.assertTrue(candidate.is_file(), f"a Phase 7 original is missing: {name}")
            self.assertEqual(_read_text(script), _read_text(candidate),
                             f"a copied script differs from its original: {name}")
            code, output = _run_tool(self, ["node", str(script), str(ctrl_dir), str(cand_dir)],
                                     ctrl_dir, f"a parity script: {name}")
            self.assertEqual(code, 0, f"a parity script exits non-zero: {name}")
            cases = [line for line in output.splitlines()
                     if line.strip().startswith("PARITY_CASE=")]
            total = _labeled_int(output, "PARITY_CASES=")
            agree = _labeled_int(output, "PARITY_AGREE=")
            self.assertIsNotNone(total, f"a parity total is missing: {name}")
            self.assertIsNotNone(agree, f"a parity agreement is missing: {name}")
            assert total is not None and agree is not None
            self.assertGreaterEqual(total, 8, f"a parity total is short: {name}")
            self.assertEqual(len(cases), total, f"executed cases differ: {name}")
            self.assertEqual(agree, total, f"a parity agreement differs: {name}")
            self.assertGreaterEqual(_labeled_int(output, "REAL_FILES=") or -1, 1,
                                    f"a parity run reads no real file: {name}")
            self.assertEqual(_labeled_int(output, "REAL_DIFFS="), 0,
                             f"a parity run diffs a real file: {name}")
            self.assertGreaterEqual(_labeled_int(output, "MUTANT_KILLED=") or -1, 1,
                                    f"a parity mutant survives: {name}")

    def test_app_extra_gates(self) -> None:
        """The resolve, dry-run, and oxc gates print their labels."""
        _load_record(self)
        for tree in ("ctl", "cand"):
            _, text = _require_log(self, f"P8.2-P7.2-resolve-{tree}.log")
            cases = _labeled_int(text, "RESOLVE_CASES=")
            agree = _labeled_int(text, "RESOLVE_AGREE=")
            self.assertIsNotNone(cases, f"a resolve gate has no case count: {tree}")
            assert cases is not None
            self.assertGreaterEqual(cases, 1, f"a resolve gate ran no case: {tree}")
            self.assertEqual(cases, agree, f"the resolve counts differ: {tree}")
        _, text = _require_log(self, "P8.2-P7.3-dryrun-cand.log")
        self.assertEqual(_labeled_line_value(text, "I18N_DRY_RUN_EQUAL="), "1",
                         "the dry run differs")
        _, text = _require_log(self, "P8.2-P7.4-oxc-cand.log")
        self.assertEqual(_labeled_line_value(text, "DIST_LOAD_OK="), "1",
                         "the oxc dist probe differs")

    def test_app_res(self) -> None:
        """No typescript copy sits below the four app folders (Q7)."""
        _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        _load_record(self)
        for tree, want in (("ctl", "5.9.3"), ("cand", "7.0.2")):
            _, text = _require_log(self, f"P8.0-res-{tree}.log")
            self.assertEqual(_version_of(_labeled_line_value(text, "TSC_VERSION=")), want,
                             f"a resolution gate proves another compiler: {tree}")
            self.assertEqual(_labeled_int(text, "TS_COPY_BELOW_WS="), 0,
                             f"a typescript copy sits below a workspace: {tree}")
            for app in FOUR_APPS:
                tag = re.sub(r"[^0-9A-Za-z]", "_", app)
                self.assertEqual(_version_of(_labeled_line_value(
                    text, f"RESOLVED_typescript_{tag}=")), want,
                    f"an app resolves another compiler: {app} {tree}")
                self.assertEqual(_labeled_line_value(text, f"RESOLVED_INSIDE_TREE_{tag}="), "1",
                                 f"a resolution leaves the tree: {app} {tree}")
            self.assertEqual(_version_of(_labeled_line_value(
                text, "RESOLVED_typescript_packages_config=")), "5.9.3",
                f"the config host copy differs: {tree}")
            for owner in R12_OWNERS:
                tag = re.sub(r"[^0-9A-Za-z]", "_", owner)
                value = _labeled_line_value(text, f"RESOLVED_typescript5_{tag}=")
                if tree == "ctl":
                    self.assertTrue(value is not None and value.startswith("unresolved"),
                                    f"a control alias copy resolves: {owner}")
                else:
                    self.assertEqual(_version_of(value), "5.9.3",
                                     f"an alias copy differs: {owner}")

class P8FixedRowTests(unittest.TestCase):
    """P8.3 group F (rows 19 to 36)."""

    def test_f_row_set(self) -> None:
        """The 18 ids equal the recompute."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        _check_row_kinds(self, record, by_id, GROUP_F_IDS, "3")

    def test_f_dual_green(self) -> None:
        """Each fixed row is green on both trees."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        for row_id in GROUP_F_IDS:
            ctx = _row_context(self, record, by_id, row_id, "3", ctrl_dir, cand_dir)
            row, kind = ctx["row"], ctx["kind"]
            if kind == "tests":
                ctl = _parse_tests_log(ctx["ctl"]["text"])
                cand = _parse_tests_log(ctx["cand"]["text"])
                self.assertTrue(ctl["summary_ok"], f"a control summary differs: {row_id}")
                self.assertTrue(cand["summary_ok"], f"a candidate summary differs: {row_id}")
                _assert_record_matches_logs(self, row, row_id, kind, ctl, cand)
                cls = _classify_tests(ctl["exit"], _triples(ctl["failing"]),
                                      cand["exit"], _triples(cand["failing"]), set(),
                                      str(ctrl_dir), str(cand_dir))
            else:
                ctl = _parse_types_log(ctx["ctl"]["text"])
                cand = _parse_types_log(ctx["cand"]["text"])
                _assert_record_matches_logs(self, row, row_id, kind, ctl, cand)
                cls = _classify_types(ctl, cand)
            self.assertEqual(cls, "fixed", f"a fixed row is not green: {row_id}")
            self.assertEqual(row.get("classification"), "fixed",
                             f"a stored class differs: {row_id}")
            self.assertEqual(row.get("counted"), True, f"a fixed row does not count: {row_id}")
            self.assertEqual(row.get("exceptions", []), [],
                             f"a fixed row hides behind an exception: {row_id}")

    def test_f_commands_equal_manifest(self) -> None:
        """The logged segments equal the manifest script segments."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        for row_id in GROUP_F_IDS:
            if not row_id.endswith("#types"):
                continue
            ctx = _row_context(self, record, by_id, row_id, "3", ctrl_dir, cand_dir)
            workspace = ctx["workspace"]
            manifest_text = _read_text(cand_dir / workspace / "package.json")
            self.assertIsNotNone(manifest_text, f"a candidate manifest is missing: {workspace}")
            assert manifest_text is not None
            try:
                manifest = json.loads(manifest_text)
            except json.JSONDecodeError:
                self.fail(f"a candidate manifest does not parse: {workspace}")
            assert isinstance(manifest, dict)
            script = str(manifest.get("scripts", {}).get("check-types", ""))
            self.assertTrue(script, f"a check-types script is missing: {workspace}")
            expected = [part.strip() for part in script.split(" && ")]
            for tree in ("ctl", "cand"):
                parsed = _parse_types_log(ctx[tree]["text"])
                logged = [seg["cmd"] for seg in parsed["segments"]]
                self.assertEqual(logged, expected,
                                 f"a logged segment differs from the manifest: {row_id} {tree}")
                for seg in parsed["segments"]:
                    self.assertEqual(seg["exit"], 0,
                                     f"a fixed segment exits non-zero: {row_id} {tree}")
                    self.assertEqual(seg["diag"], 0,
                                     f"a fixed segment reports diagnostics: {row_id} {tree}")
                self.assertEqual(parsed["total"], 0,
                                 f"a fixed total differs: {row_id} {tree}")
                self.assertEqual(len(re.findall(r"error TS[0-9]+", ctx[tree]["text"])),
                                 parsed["total"],
                                 f"a diagnostic total differs from the log lines: {row_id} {tree}")

    def test_f_types_narrow(self) -> None:
        """Each group F types list is narrow, resolves, and holds no baseUrl."""
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        _load_record(self)
        seen = 0
        for row_id in GROUP_F_IDS:
            if not row_id.endswith("#types"):
                continue
            workspace = row_id.split("#")[0]
            tsconfig_text = _require_text(self, cand_dir / workspace / "tsconfig.json",
                                          "a candidate tsconfig")
            try:
                tsconfig = _loads_jsonc(tsconfig_text)
            except json.JSONDecodeError:
                self.fail(f"a candidate tsconfig does not parse: {workspace}")
            assert isinstance(tsconfig, dict)
            options = tsconfig.get("compilerOptions", {})
            self.assertIsInstance(options, dict, f"a tsconfig has no options: {workspace}")
            assert isinstance(options, dict)
            types = options.get("types", [])
            self.assertIsInstance(types, list, f"a types list differs: {workspace}")
            assert isinstance(types, list)
            for entry in types:
                seen += 1
                self.assertNotIn("*", str(entry), f"a types list is wide: {workspace}")
                self.assertTrue(
                    _types_name_resolves(cand_dir, cand_dir / workspace, str(entry)),
                    f"a types entry does not resolve: {workspace} {entry}")
            if workspace in G2_GROUP_F_WS:
                self.assertNotIn("baseUrl", options, f"a baseUrl stays: {workspace}")
        self.assertGreaterEqual(seen, 1, "no group F tsconfig holds a types entry")

class P8PreexistingTests(unittest.TestCase):
    """P8.4 group P and the carry-over register (rows 37 to 40)."""

    def test_p_row_set(self) -> None:
        """The 4 ids equal the recompute."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        _check_row_kinds(self, record, by_id, GROUP_P_IDS, "4")

    def test_p_exact_failure(self) -> None:
        """baseline-equal holds only on equal file, name, and message."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        for row_id in GROUP_P_IDS:
            ctx = _row_context(self, record, by_id, row_id, "4", ctrl_dir, cand_dir)
            ctl = _parse_tests_log(ctx["ctl"]["text"])
            cand = _parse_tests_log(ctx["cand"]["text"])
            self.assertTrue(ctl["summary_ok"], f"a control summary differs: {row_id}")
            self.assertTrue(cand["summary_ok"], f"a candidate summary differs: {row_id}")
            _assert_record_matches_logs(self, ctx["row"], row_id, "tests", ctl, cand)
            ctl_set = _triples(ctl["failing"])
            cand_set = _triples(cand["failing"])
            covered = {_pair_key(f, n) for f, n, _ in ctl_set}

            def classify(variant: set[tuple[str, str, str]], exit_code: int | None) -> str:
                return _classify_tests(ctl["exit"], ctl_set, exit_code, variant, covered,
                                       str(ctrl_dir), str(cand_dir))

            if not ctl_set:
                # A green control row at current master is fixed, uncounted, and owned.
                cls = classify(cand_set, cand["exit"])
                self.assertEqual(cls, "fixed", f"an empty control row is not fixed: {row_id}")
                self.assertFalse(ctx["row"].get("counted"),
                                 f"an empty control row counts: {row_id}")
                finding = ctx["row"].get("finding")
                self.assertIsInstance(finding, dict,
                                      f"an empty control row has no finding: {row_id}")
                assert isinstance(finding, dict)
                self.assertTrue(str(finding.get("owner", "")).strip(),
                                f"an empty control row finding has no owner: {row_id}")
            else:
                as_cand = {(f, n, line.replace(str(ctrl_dir), str(cand_dir))) for f, n, line in ctl_set}
                first = sorted(as_cand)[0]
                variants = [
                    as_cand - {first},
                    {(f, n, line + " (changed)") if (f, n, line) == first else (f, n, line)
                     for f, n, line in as_cand},
                    as_cand | {("extra.test.ts", "an extra title", "a first line")},
                ]
                for variant in variants:
                    self.assertNotEqual(classify(variant, 1), "baseline-equal",
                                        f"a scratch variant counts as equal: {row_id}")
                self.assertEqual(classify(as_cand, 1), "baseline-equal",
                                 f"the control pair does not equal itself: {row_id}")
                cls = classify(cand_set, cand["exit"])
            self.assertEqual(ctx["row"].get("classification"), cls,
                             f"a stored class differs from the recompute: {row_id}")
            self.assertEqual(ctx["row"].get("counted"), cls == "baseline-equal",
                             f"a counted flag differs: {row_id}")

    def test_p_no_exception(self) -> None:
        """No group P row hides behind an exception."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        for row_id in GROUP_P_IDS:
            self.assertIn(row_id, by_id, f"a pre-existing row is missing: {row_id}")
            self.assertEqual(by_id[row_id].get("exceptions", []), [],
                             f"a pre-existing row names an exception: {row_id}")

    def test_carry_items(self) -> None:
        """C1 to C4 each hold both exits, both lists, a class, and an owner."""
        record = _load_record(self)
        carry = record.get("carry_over", {})
        self.assertIsInstance(carry, dict, "the record has no carry-over register")
        assert isinstance(carry, dict)
        for item_id, want_class in (("C1", "migration-caused"), ("C2", "by-design-red"),
                                    ("C3", "same"), ("C4", "same")):
            item = carry.get(item_id, {})
            self.assertIsInstance(item, dict, f"a carry-over item is missing: {item_id}")
            assert isinstance(item, dict)
            self.assertEqual(item.get("class"), want_class, f"a carry class differs: {item_id}")
            for tree in ("ctl", "cand"):
                log_name = item.get(f"{tree}_log", "")
                self.assertTrue(log_name, f"a carry probe did not run: {item_id} {tree}")
                _, text = _require_log(self, str(log_name))
                exit_code = _labeled_int(text, "TESTS_EXIT=")
                self.assertIsNotNone(exit_code, f"a carry log has no exit: {item_id}")
                self.assertEqual(exit_code, item.get(f"{tree}_exit"),
                                 f"a carry exit differs: {item_id} {tree}")
            owner = item.get("owner", "")
            if want_class == "same":
                self.assertIn(owner, ("", "none"), f"a same item names an owner: {item_id}")
            else:
                self.assertIn(owner, ("phase-9", "orchestrator", "pm"),
                              f"a carry item has no owner: {item_id}")

    def test_consumers_top_level(self) -> None:
        """The consumers list sits at the top level with 8 apps."""
        record = _load_record(self)
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        self.assertIn("consumers", record, "the consumers list sits under another key")
        consumers = record.get("consumers", {})
        self.assertIsInstance(consumers, dict, "the consumers entry is not an object")
        assert isinstance(consumers, dict)
        apps = consumers.get("apps", [])
        self.assertIsInstance(apps, list, "the consumers apps entry is not a list")
        assert isinstance(apps, list)
        self.assertEqual(len(apps), 8, "the consumers app count is not eight")
        expected = _manifest_closure_apps(cand_dir)
        self.assertEqual(len(expected), 8, "the recomputed consumer count is not eight")
        self.assertEqual(sorted(apps), expected, "the consumers list differs from manifests")
        _, probe_text = _require_log(self, str(consumers.get("probe_log", "probe.log")))
        for app in apps:
            label = "DIST_LOAD_OK_" + re.sub(r"[^0-9A-Za-z]", "_", app)
            self.assertEqual(_labeled_line_value(probe_text, label + "="), "1",
                             f"a consumer dist probe differs: {app}")
            resolved = _labeled_line_value(
                probe_text, "OXC_RESOLVED_" + re.sub(r"[^0-9A-Za-z]", "_", app) + "=")
            self.assertIsNotNone(resolved, f"a consumer resolve is missing: {app}")
            assert resolved is not None
            self.assertIn(str(cand_dir), resolved, f"a consumer resolves outside: {app}")


class P8RecordTests(unittest.TestCase):
    """P8.5 record, classification, and verdict."""

    def test_record_complete(self) -> None:
        """Q1, Q3, Q4, and Q6 recompute from the logs."""
        record = _load_record(self)
        self.assertEqual(record.get("schema_version"), SCHEMA_VERSION,
                         "the record schema differs")
        by_id = _record_rows_by_id(record)
        self.assertEqual(len(by_id), 40, "the record row count is not 40")
        source = {_row_id(row) for row in _regressions_rows()}
        self.assertEqual(set(by_id), source, "the record ids differ from the recompute")
        counts = {"R-pkg": 0, "R-app": 0, "F": 0, "P": 0}
        for row_id in by_id:
            group = _expected_row_group(row_id)
            self.assertIsNotNone(group, f"a record id is outside the plan: {row_id}")
            assert group is not None
            counts[group] += 1
        self.assertEqual(counts, _expected_counts_by_group(), "the group counts differ")
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        task_of = {"R-pkg": "1", "R-app": "2", "F": "3", "P": "4"}
        counted_total = 0
        for row_id, row in by_id.items():
            group = _expected_row_group(row_id)
            assert group is not None
            ctx = _row_context(self, record, by_id, row_id, task_of[group],
                               ctrl_dir, cand_dir)
            kind = ctx["kind"]
            exceptions = row.get("exceptions", [])
            assert isinstance(exceptions, list)
            if kind == "tests":
                ctl = _parse_tests_log(ctx["ctl"]["text"])
                cand = _parse_tests_log(ctx["cand"]["text"])
                _assert_record_matches_logs(self, row, row_id, kind, ctl, cand)
                covered = _covered_pairs(record, row)
                cls = _classify_tests(ctl["exit"], _triples(ctl["failing"]),
                                      cand["exit"], _triples(cand["failing"]), covered,
                                      str(ctrl_dir), str(cand_dir))
            else:
                ctl = _parse_types_log(ctx["ctl"]["text"])
                cand = _parse_types_log(ctx["cand"]["text"])
                _assert_record_matches_logs(self, row, row_id, kind, ctl, cand)
                cls = _classify_types(ctl, cand)
            self.assertEqual(row.get("classification"), cls,
                             f"a stored class differs: {row_id}")
            counted = _recompute_counted(group, cls, exceptions)
            self.assertEqual(row.get("counted"), counted, f"a counted flag differs: {row_id}")
            counted_total += 1 if counted else 0
        self.assertEqual(record.get("verdict", {}).get("counted_total"), counted_total,
                         "the counted total differs from the recompute")
        carry = record.get("carry_over", {})
        migrated = [item.get("class") for item in carry.values()
                    if isinstance(item, dict)]
        uncounted = [row_id for row_id, row in by_id.items() if not row.get("counted")]
        if not uncounted and "migration-caused" not in migrated:
            want_status = "clean"
        else:
            want_status = "findings"
        self.assertEqual(record.get("verdict", {}).get("status"), want_status,
                         "the verdict status differs from the recompute")

    def test_no_historical_proof(self) -> None:
        """No row cites a log of Phases 1 to 7."""
        record = _load_record(self)
        for row in record.get("rows", []):
            self.assertIsInstance(row, dict, "a record row is not an object")
            assert isinstance(row, dict)
            for tree in ("ctl", "cand"):
                side = row.get(tree, {})
                self.assertIsInstance(side, dict, "a row side is not an object")
                assert isinstance(side, dict)
                for key in ("log", "report"):
                    value = side.get(key, "")
                    if value is None:
                        continue
                    value = str(value)
                    self.assertTrue(value.startswith("P8."),
                                    f"a gate entry leaves Phase 8: {value}")
                    for phase in ("phase3", "phase5", "phase6", "phase7"):
                        self.assertNotIn(phase, value, f"a historical log is cited: {value}")
        for entry in record.get("gates", []):
            self.assertIsInstance(entry, dict, "a gate entry is not an object")
            assert isinstance(entry, dict)
            self.assertTrue(str(entry.get("log", "")).startswith("P8."),
                            "a gate entry leaves Phase 8")
        logs = sorted((_evidence_dir() / "raw-logs").glob("*.log"))
        self.assertTrue(logs, "Phase 8 raw-logs holds no gate log")
        for name in logs:
            text = _read_text(name)
            self.assertIsNotNone(text, f"a gate log is missing: {name.name}")
            assert text is not None
            for phase in ("evidence/phase3/", "evidence/phase5/",
                          "evidence/phase6/", "evidence/phase7/"):
                self.assertNotIn(phase, text, f"a log cites history: {name.name}")

    def test_gate_entries_valid(self) -> None:
        """Each gate entry holds the Q2 fields with a fresh epoch."""
        record = _load_record(self)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        entries = record.get("gates", [])
        self.assertIsInstance(entries, list, "the record has no gate list")
        assert isinstance(entries, list)
        self.assertTrue(entries, "the gate list is empty")
        seen: set[str] = set()
        for entry in entries:
            self.assertIsInstance(entry, dict, "a gate entry is not an object")
            assert isinstance(entry, dict)
            gate_id = str(entry.get("id", ""))
            self.assertTrue(gate_id.startswith("P8."), f"a gate id leaves Phase 8: {gate_id}")
            seen.add(gate_id)
            tree = str(entry.get("tree", ""))
            tree_dir = {"ctl": ctrl_dir, "cand": cand_dir}.get(tree, Path("__unset__"))
            self.assertTrue(tree_dir.is_dir(), f"a gate entry names another tree: {gate_id}")
            self.assertEqual(entry.get("dir"), str(tree_dir),
                             f"a gate entry dir differs: {gate_id}")
            log_name = str(entry.get("log", ""))
            _, text = _require_log(self, log_name)
            epoch = _tree_head_epoch(tree_dir)
            header = _check_header(self, text, tree_dir, epoch, gate_id)
            self.assertEqual(entry.get("start_epoch"), header["start"],
                             f"a gate start differs: {gate_id}")
        for row in record.get("rows", []):
            assert isinstance(row, dict)
            for gate_id in row.get("gates", []):
                self.assertIn(gate_id, seen, f"a row gate has no entry: {gate_id}")

    def test_trees_unmoved_after_gates(self) -> None:
        """The five trees keep their recorded heads after the gates."""
        record = _load_record(self)
        _require_dir(self, "P8_ROLE_DIR", "the Phase 8 role tree")
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        wanted = {
            "control": ctrl_dir,
            "candidate": cand_dir,
            "cand": Path(_env("P8_P5_CAND_DIR") or "__unset__"),
            "cand6": Path(_env("P8_P6_CAND_DIR") or "__unset__"),
            "cand7": Path(_env("P8_P7_CAND_DIR") or "__unset__"),
        }
        recorded = {"control": record.get("trees", {}).get("control", {}).get("head"),
                    "candidate": record.get("trees", {}).get("candidate", {}).get("head")}
        heads = record.get("isolation", {}).get("heads", {})
        self.assertIsInstance(heads, dict, "the record has no frozen candidate heads")
        assert isinstance(heads, dict)
        recorded.update({k: heads.get(k) for k in ("cand", "cand6", "cand7")})
        for name, directory in wanted.items():
            self.assertTrue(directory.is_dir(), f"a tree is missing: {name}")
            head = _tree_head(directory)
            self.assertEqual(head, recorded.get(name), f"a tree moved after the gates: {name}")
            code, out = _run_git(directory, ["status", "--porcelain",
                                              "--untracked-files=no", "--"])
            self.assertEqual(code, 0, f"a tree status failed: {name}")
            self.assertEqual(out.strip(), "", f"a tree is not clean: {name}")

    def test_final_resolution(self) -> None:
        """Q7 holds in the two final resolution logs."""
        record = _load_record(self)
        ctrl_dir = _require_dir(self, "P8_CTRL_DIR", "the Phase 8 control tree")
        cand_dir = _require_dir(self, "P8_CAND_DIR", "the Phase 8 candidate tree")
        row_starts: dict[str, int] = {"ctl": 0, "cand": 0}
        for entry in record.get("gates", []):
            assert isinstance(entry, dict)
            if str(entry.get("id", "")).startswith("P8.5-"):
                continue
            tree = str(entry.get("tree", ""))
            start = entry.get("start_epoch", 0)
            if tree in row_starts and isinstance(start, int):
                row_starts[tree] = max(row_starts[tree], start)
        for tree, tree_dir, want in (("ctl", ctrl_dir, "5.9.3"),
                                     ("cand", cand_dir, "7.0.2")):
            _, text = _require_log(self, f"P8.5-res-{tree}.log")
            epoch = _tree_head_epoch(tree_dir)
            _check_header(self, text, tree_dir, epoch, f"P8.5-res-{tree}")
            self.assertGreater(_labeled_int(text, "START_EPOCH=") or 0,
                               row_starts[tree],
                               f"a final resolution starts before the last row gate: {tree}")
            self.assertEqual(_version_of(_labeled_line_value(text, "TSC_VERSION=")), want,
                             f"a final resolution proves another compiler: {tree}")

    def test_findings_owned(self) -> None:
        """Each uncounted row and migration-caused item has an owner."""
        record = _load_record(self)
        by_id = _record_rows_by_id(record)
        for row_id, row in by_id.items():
            if not row.get("counted"):
                finding = row.get("finding", {})
                self.assertIsInstance(finding, dict, f"a finding is missing: {row_id}")
                assert isinstance(finding, dict)
                self.assertIn(finding.get("owner"), ("phase-9", "orchestrator", "pm"),
                              f"a finding has no owner: {row_id}")
                self.assertTrue(finding.get("reason"), f"a finding has no reason: {row_id}")
        carry = record.get("carry_over", {})
        self.assertIsInstance(carry, dict, "the record has no carry-over register")
        assert isinstance(carry, dict)
        for item_id, item in carry.items():
            if isinstance(item, dict) and item.get("class") == "migration-caused":
                self.assertIn(item.get("owner"), ("phase-9", "orchestrator", "pm"),
                              f"a carry item has no owner: {item_id}")

    def test_drift_recorded(self) -> None:
        """code_base.drift_paths equals the recompute."""
        record = _load_record(self)
        code_base = _require_env(self, "P8_CODE_BASE")
        code, out = _run_git(
            REPO_ROOT,
            ["diff", "--name-only", code_base, "origin/master", "--",
             "apps", "packages", "services", "tests", "scripts",
             "package.json", "pnpm-workspace.yaml", "pnpm-lock.yaml",
             "turbo.json", ".github", ".gcloudignore"],
        )
        self.assertEqual(code, 0, "the drift recompute failed")
        recomputed = sorted(line.strip() for line in out.splitlines() if line.strip())
        stored = record.get("code_base", {}).get("drift_paths", [])
        self.assertIsInstance(stored, list, "the drift paths entry is not a list")
        assert isinstance(stored, list)
        self.assertEqual(sorted(stored), recomputed, "the drift paths differ from the recompute")

    def test_no_cloud_or_deploy(self) -> None:
        """No Phase 8 gate, script, or record holds a cloud or deploy command."""
        record = _load_record(self)
        haystacks: list[tuple[str, str]] = [("revalidation-record.json", json.dumps(record))]
        evidence_files = sorted((_evidence_dir() / "raw-logs").glob("*"))
        self.assertTrue(evidence_files, "Phase 8 raw-logs holds no evidence file")
        for name in evidence_files:
            text = _read_text(name)
            self.assertIsNotNone(text, f"an evidence file is missing: {name.name}")
            assert text is not None
            haystacks.append((name.name, text))
        scripts_dir = _evidence_dir() / "scripts"
        if scripts_dir.is_dir():
            for name in sorted(scripts_dir.glob("*")):
                text = _read_text(name)
                if text is not None:
                    haystacks.append((name.name, text))
        for name, haystack in haystacks:
            hits = _deploy_command_hits(haystack)
            self.assertEqual(hits, [],
                             f"a deploy command is recorded in {name}: {hits[:3]}")

    def test_hash_free(self) -> None:
        """No forbidden hash key exists in the record."""
        record = _load_record(self)
        text = json.dumps(record).lower()
        for key in FORBIDDEN_KEY_NAMES:
            self.assertNotIn(f'"{key}"', text, f"a hash key is recorded: {key}")

    def test_plan_claims(self) -> None:
        """The plan says revalidated only after the record exists."""
        record = _load_record(self)
        self.assertEqual(record.get("schema_version"), SCHEMA_VERSION,
                         "the record schema differs")
        plan_text = _read_text(REPO_ROOT / "measure" / "archive" / TRACK_ID / "plan.md")
        self.assertIsNotNone(plan_text, "the plan is missing")
        assert plan_text is not None
        section = plan_text.split("## Phase 8:")[1] if "## Phase 8:" in plan_text else ""
        section = section.split("## Phase 9:")[0]
        for claim in ("TypeScript 7 is live", "TypeScript 7 is the default",
                      "the default compiler is TypeScript 7"):
            self.assertNotIn(claim, section, f"the plan outruns the record: {claim}")


def _p8_module_test_names() -> list[str]:
    """List every test method of this module, by class and name.

    Returns:
        The sorted ``Class.test`` names defined in this module. The count
        equals the ``Ran`` total of a full-module run.
    """
    names: list[str] = []
    for obj in list(globals().values()):
        if (
            isinstance(obj, type)
            and issubclass(obj, unittest.TestCase)
            and obj is not unittest.TestCase
            and obj.__module__ == __name__
        ):
            for name in vars(obj):
                if name.startswith("test_") and callable(getattr(obj, name)):
                    names.append(f"{obj.__name__}.{name}")
    return sorted(names)


def _p8_result_lines(text: str) -> dict[str, str]:
    """Read the verbose unittest result line of every test of this module.

    Args:
        text: The unittest log text.

    Returns:
        A map from ``Class.test`` to its status (``ok``, ``FAIL``, ...).
    """
    lines = text.splitlines()
    head = re.compile(
        r"^(test\w*) \(" + re.escape(P8_MODULE_ID) + r"\.(\w+)\.(\w+)\)(?: \.\.\. (.+))?$"
    )
    tail = re.compile(r".* \.\.\. (ok|FAIL|ERROR|skipped.*|expected failure|unexpected success)$")
    out: dict[str, str] = {}
    for index, line in enumerate(lines):
        match = head.match(line)
        if match is None:
            continue
        key = f"{match.group(2)}.{match.group(3)}"
        status = match.group(4)
        if status is None:
            for follow in lines[index + 1:index + 8]:
                if head.match(follow):
                    break
                done = tail.match(follow)
                if done:
                    status = done.group(1)
                    break
        out[key] = status or "missing"
    return out


def _p8_unittest_total(text: str) -> int | None:
    """Read the ``Ran <n> tests`` total of a unittest log, which occurs once.

    Args:
        text: The unittest log text.

    Returns:
        The total, or None when the line is absent or repeated.
    """
    totals = re.findall(r"(?m)^Ran (\d+) tests? in ", text)
    if len(totals) != 1:
        return None
    return int(totals[0])


def _p8_final_ok(text: str) -> bool:
    """Check that the unittest log ends with one exact ``OK`` line.

    Args:
        text: The unittest log text.

    Returns:
        True when the result is a plain ``OK`` with no failure line.
    """
    if re.search(r"(?m)^FAILED \(", text):
        return False
    return len(re.findall(r"(?m)^OK$", text)) == 1


def _p8_failed_once(text: str) -> bool:
    """Check that the unittest log ends with ``FAILED (failures=1)``.

    Args:
        text: The unittest log text.

    Returns:
        True when the one result line is ``FAILED (failures=1)`` with no
        errors part and no ``OK`` line.
    """
    if re.search(r"(?m)^OK$", text):
        return False
    return re.findall(r"(?m)^FAILED \((.*)\)$", text) == ["failures=1"]


def _p8_first_start(evidence: Path) -> int | None:
    """Read the ``START_EPOCH=`` of the recorded step 5 first log.

    Args:
        evidence: The Phase 8 evidence folder.

    Returns:
        The first log start epoch, or None when the record or log is
        absent (as in the live rerun before the record exists).
    """
    try:
        closeout_text = (evidence / "closeout.json").read_text(encoding="utf-8")
        closeout = json.loads(closeout_text)
        step = closeout.get("step5_phase8_module", {})
        first_text = (evidence / "raw-logs" / str(step.get("first_log", ""))).read_text(
            encoding="utf-8"
        )
    except (OSError, ValueError, AttributeError):
        return None
    return _labeled_int(first_text, "START_EPOCH=")


class P8PhaseTests(unittest.TestCase):
    """Phase 8 closeout checks."""

    def test_closeout_step5_phase8_module(self) -> None:
        """Step 5: the first run fails only this test, and the rerun passes all.

        The step 5 test reads a recorded log of its own module, so the first
        run cannot show this test as ok. The first recorded log shows
        exactly one non-ok test: this one, with ``FAILED (failures=1)``
        and ``EXIT=1``. The rerun log shows every test ok, ``OK``, and
        ``EXIT=0``. The live run that makes the rerun log cannot read it,
        so only that run, marked by ``P8_CLOSEOUT_RERUN=1`` and the same
        value in its recorded ``CMD=`` line, may find it missing.
        """
        evidence = _evidence_dir()
        if _env(P8_CLOSEOUT_RERUN_ENV) == "1":
            rerun_path = evidence / "raw-logs" / "P8-closeout-phase8-module-rerun.log"
            rerun_text = _read_text(rerun_path)
            if rerun_text is None:
                return
            self._p8_rerun_problems(rerun_text, _p8_first_start(evidence))
            return
        closeout_text = _require_text(self, evidence / "closeout.json", "Phase 8 closeout")
        try:
            closeout = json.loads(closeout_text)
        except json.JSONDecodeError as exc:
            self.fail(f"Phase 8 closeout does not parse: {exc}")
        assert isinstance(closeout, dict)
        step = closeout.get("step5_phase8_module", {})
        self.assertIsInstance(step, dict, "the step 5 entry is missing")
        assert isinstance(step, dict)
        script_text = _require_text(self, evidence / "scripts" / str(step.get("script", "")),
                                    "the step 5 command script")
        chunks = re.split(r";|&&|\|\||\n", script_text)
        commands = [chunk.strip() for chunk in chunks if chunk.strip()]
        module_commands = [cmd for cmd in commands
                           if "python3" in cmd.split() and "-m" in cmd.split()
                           and "unittest" in cmd.split()]
        self.assertTrue(module_commands, "the step 5 script runs no module command")
        names: list[str] = []
        for cmd in module_commands:
            tokens = cmd.split()
            index = tokens.index("-m")
            names.extend(t for t in tokens[index + 2:] if t.startswith("measure.tests."))
        self.assertTrue(names, "the step 5 script names no test module")
        first_text = _require_text(self, evidence / "raw-logs" / str(step.get("first_log", "")),
                                   "the step 5 first log")
        module_names = _p8_module_test_names()
        self.assertIn(P8_STEP5_SELF, module_names, "this module holds no step 5 test")
        total = _p8_unittest_total(first_text)
        self.assertEqual(total, len(module_names),
                         "the first log total differs from this module count")
        results = _p8_result_lines(first_text)
        missing = [name for name in module_names if name not in results]
        self.assertEqual(missing, [], f"the first log ran no {missing[0]}" if missing else "")
        extra = sorted(set(results) - set(module_names))
        self.assertEqual(extra, [], f"the first log ran an unknown test: {extra[0]}" if extra else "")
        not_ok = {name: status for name, status in results.items() if status != "ok"}
        self.assertEqual(not_ok, {P8_STEP5_SELF: "FAIL"},
                         f"the first log non-ok set differs: {sorted(not_ok)}")
        for name, status in results.items():
            self.assertNotIn("skip", status.lower(), f"the first log skips {name}")
        self.assertNotRegex(first_text, r"(?m)^Ran \d+ tests.*skipped",
                            "the first log has a skipped part")
        self.assertTrue(_p8_failed_once(first_text),
                        "the first log does not end in FAILED (failures=1)")
        self.assertEqual(_labeled_int(first_text, "EXIT="), 1, "the first log exit differs")
        rerun_text = _require_text(self, evidence / "raw-logs" / str(step.get("rerun_log", "")),
                                   "the step 5 rerun log")
        self._p8_rerun_problems(rerun_text, _p8_first_start(evidence))

    def _p8_rerun_problems(self, rerun_text: str, first_start: int | None) -> None:
        """Fail when the step 5 rerun log is not a passing run of all tests.

        Args:
            rerun_text: The rerun log text.
            first_start: The ``START_EPOCH=`` of the first log, or None.
        """
        module_names = _p8_module_test_names()
        self.assertIn(P8_STEP5_SELF, module_names, "this module holds no step 5 test")
        total = _p8_unittest_total(rerun_text)
        self.assertEqual(total, len(module_names),
                         "the rerun log total differs from this module count")
        results = _p8_result_lines(rerun_text)
        missing = [name for name in module_names if name not in results]
        self.assertEqual(missing, [], f"the rerun log ran no {missing[0]}" if missing else "")
        extra = sorted(set(results) - set(module_names))
        self.assertEqual(extra, [], f"the rerun log ran an unknown test: {extra[0]}" if extra else "")
        for name in module_names:
            self.assertEqual(results[name], "ok", f"the rerun log shows {name} as {results[name]}")
            self.assertNotIn("skip", str(results[name]).lower(), f"the rerun log skips {name}")
        self.assertNotRegex(rerun_text, r"(?m)^Ran \d+ tests.*skipped",
                            "the rerun log has a skipped part")
        self.assertTrue(_p8_final_ok(rerun_text), "the rerun log result is not OK")
        self.assertEqual(_labeled_int(rerun_text, "EXIT="), 0, "the rerun log exit differs")
        cmd = _labeled_line_value(rerun_text, "CMD=")
        self.assertIsNotNone(cmd, "the rerun log has no CMD label")
        assert cmd is not None
        self.assertIn(f"{P8_CLOSEOUT_RERUN_ENV}=1", cmd,
                      "the rerun log CMD line names no marked rerun")
        rerun_start = _labeled_int(rerun_text, "START_EPOCH=")
        self.assertIsNotNone(rerun_start, "the rerun log has no START_EPOCH label")
        if first_start is not None:
            assert rerun_start is not None
            self.assertGreater(rerun_start, first_start,
                               "the rerun log does not follow the first log")

