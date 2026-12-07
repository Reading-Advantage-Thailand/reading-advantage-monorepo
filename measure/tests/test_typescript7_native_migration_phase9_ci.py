"""Phase 9: Switch to TypeScript 7 native CLI and CI (Red round).

Scope: the two tasks under ``## Phase 9: Switch to TypeScript 7 native CLI
and CI (future, 2 working days)`` in ``plan.md``, split into seven
sub-tasks by test-strategy.md section 9c. P9.0 cuts the candidate branch
and proves the three cumulative patches. P9.1 switches the root pin, the
workspace manifests, the CI file, the security guard, the root importer,
and the Primary parser declaration. P9.2 proves the three closing items
of 9c.10. P9.3 runs the 13 app gates, Primary last. P9.4 updates the
operator documents and runs generate and doctor. P9.5 runs the four
aggregate gates and the rollback. P9.6 prepares the final acceptance.

Contract (test-strategy.md 9c.6 and 9c.7): Red writes this one new file.
The Phase 1, 2, 3, 5, 6, 7, and 8 modules stay frozen. This file uses the
Python standard library only. It adds no dependency and no hash. It reuses
only the pure helpers ``track_dir_resolve`` and ``escape_added`` of the
Phase 5 module. Every guard loads its input through a shared helper that
names the missing input: the record, a gate log, a tree, an environment
value, or a document. A guard fails at base only because its input is
missing. Once the input exists, the outcome depends only on a recompute
from delivered source: git objects, manifests, the lockfile, the CI file,
the gate logs, the documents, and the Phase 9 record. No test reads a
markdown summary or a Phase 8 value as proof of a result. No test method
ends with an unconditional ``self.fail``. A test never skips and never
raises.

Record format (``evidence/phase9/switch-record.json``). The keys of 9c.4
are ``schema_version`` (``p9-switch-1``), ``phase_base_sha``, ``code_base``
(``commit``, ``drift_paths``), ``candidate`` (``dir``, ``branch``,
``base_commit``, ``task_commits``, ``evidence_commits``, ``install``,
``compiler``), ``root_switch``, ``exceptions``, ``ci``, ``apps``,
``aggregate``, ``docs``, ``rollback``, ``findings_closed``, ``gates``, and
``verdict``. Four more keys carry the facts of 9c.3, 9c.6, and 9c.16:
``root_switch`` holds ``root_manifest`` (``path``, ``before``, ``after``),
``workspace_override`` (``before``, ``after``), ``scoped_exceptions`` (two
entries), ``workspace_manifests`` (``count``, ``changed``, ``before``,
``after``), ``lock`` (``typescript_keys_before``,
``typescript_keys_after``, ``new_keys``), ``resolution``, ``ci``,
``escapes`` (an empty list), and ``already_set_paths``. ``candidate``
holds ``task_commits`` (the three patch commits in order, then the switch
commit) and ``evidence_commits``. ``ci`` holds ``observed_runs``,
``owner``, ``reason``, ``steps``, and ``type_gates``. ``apps`` holds 13
rows in the order of 9c.5. Each row holds ``id``, ``dir``, ``order``,
``check_types``, ``tests``, ``build``, ``gates``, ``result``,
``baseline``, and ``finding``. Each kind row holds ``result``
(``pass``, ``baseline-equal``, ``blocked``, or ``not-applicable``) and,
for ``not-applicable``, a ``reason``. ``aggregate`` holds ``lint``,
``types``, ``test``, and ``build``. Each row holds ``control``,
``candidate``, and ``tasks`` (the workspace list). ``docs`` holds
``tech_stack``, ``operator_notes``, ``generated_commit``, and
``rollback_command``. ``rollback`` holds ``commit``, ``log``, and
``command``. ``findings_closed`` holds one row for each of ``F2``,
``C1``, ``C2``, ``F4``, and ``F5``. Each row holds ``closure``, ``gate``,
and ``residual``. ``exceptions`` holds exactly five rows. Each row holds
``id``, ``owner``, ``kind`` (``host`` or ``alias``), ``pin``, ``scope``,
``consumer``, ``proof``, and ``root_effect`` (``none``). ``gates`` holds
one row per gate with its ``id``, ``log``, ``tree_dir``, and ``exit``.
``isolation`` holds ``pairs``. Each pair holds ``name``, ``before``, and
``after``. The pair names are ``main``, ``role``, ``cand``, ``cand6``,
``cand7``, ``ctrl8``, and ``cand8``. ``reviews`` holds three rows with
``id`` and ``findings``. A finding holds ``severity``, ``status``, and
``reason``. ``cleanup`` holds ``trees``. Each tree holds ``dir``,
``branch``, and ``removal``. ``verdict`` holds ``status`` (``clean`` or
``findings``). No key is named ``sha256``, ``checksum``, ``digest``,
``hash``, or ``md5``. A git commit id is allowed.

Gate log format (``evidence/phase9/raw-logs/<gate-id>.log``). The header
lines are ``GATE=``, ``CMD=``, ``START_EPOCH=``, ``HEAVY_RUN_ACTIVE=1``,
``HEAVY_PRIORITY=p2``, ``TREE_DIR=``, ``EXIT=``, and ``ELAPSED_S=``. The
kind labels of 9c.7 are ``FROZEN_EXIT=``, ``TSC_VERSION=``,
``LOCK_UNCHANGED=``, ``TS_CHECK_TYPES_WORKSPACES=``, ``TS_DEFAULT_MATCH=``,
``TS_SECOND_DEFAULT=``, ``TS_COPY_BELOW_WS=``, ``RESOLVED_*=``,
``CI_STEPS=``, ``CI_TYPE_GATES=``, ``TESTS_EXIT=``, ``TESTS_PASSED=``,
``DIAGNOSTICS=``, ``SEG_<i>_CMD=``, ``SEG_<i>_EXIT=``,
``GENERATED_TYPES_PRESENT=``, ``TS2307_COUNT=``, ``COLD_REMOVED=``,
``COLD_STATE=``, ``BUILD_TSC_PKG_VERSION=``, ``TRACKED_DRIFT=``,
``NEXT_ENV_RESTORED=``, ``BUILD_TSC_SPAWNS=``, ``CB_SOURCE_COMMIT=``,
``CB_BUILD_ID=``, ``CB_DONE=``, ``STANDALONE_OXC_PKG=``,
``STANDALONE_OXC_LOAD_OK=``, ``STANDALONE_SCRATCH_OXC_LOAD_OK=``,
``DOCTOR_EXIT=``, ``DOCTOR:``, ``ARCHITECTURE:``, ``ARCHITECTURE_EXIT=``,
``ANALYSIS_ERRORS=``, ``BE_P6_3=``, ``GENERATE_EXIT=``, ``LINT_EXIT=``,
``TYPES_EXIT=``, ``TEST_EXIT=``, ``BUILD_EXIT=``, ``TASKS=``,
``ROLLBACK_COMMIT=``, ``PIN_RESTORE_TS=``, ``PIN_RESTORE_ROOT=``,
``LOCK_REGENERATE_EXIT=``, ``FROZEN_EXIT=``, ``APP_GATE_EXIT=``,
``PHASE5_EXIT=``,
``PHASE6_EXIT=``, ``PHASE7_EXIT=``, ``PHASE6_FAILURES=``,
``PHASE6_FAILURE=``, ``PARITY_SPECIFIERS=``, and ``PARITY_AGREE=``. The
labeled ``Tests`` summary line holds the passed count. A failure line
reads ``FAIL <file> :: <name> :: <line>``. The closeout record
(``evidence/phase9/closeout.json``) holds one entry for each of the six
steps of 9c.8. The step 5 entry holds ``script``, ``first_log``,
``rerun_log``, and the note ``self-referential step 5: first run``.

Scratch overrides exist for fixtures only. ``P9_TRACK_DIR`` moves the
track folder, ``P9_EVIDENCE_DIR`` moves the Phase 9 evidence folder, and
``P9_ROLE_DIR`` moves the role tree that holds ``measure/tech-stack.md``.
Production runs leave the three unset.

Classes: ``P9CommonTests`` is green at base (helpers, frozen modules, the
role-tree product freeze, the unmoved frozen trees, and the app-set
recompute). ``P9ScopeTests`` is red while ``P9_GREEN_COMMITS`` is unset.
The task classes ``P9RootTests``, ``P9AppTests``, ``P9DocsTests``,
``P9AggregateTests``, and ``P9PhaseTests`` fail at base because the
Phase 9 record, the fresh logs, or the candidate tree are missing.
``P9PhaseTests.test_closeout_module`` carries the self-reference rule of
7c.14 for the closeout step 5.

Red command (from the repository root)::

    PYTHONDONTWRITEBYTECODE=1 P9_PHASE_BASE=<phase_base_sha> \\
      P9_CODE_BASE=<code_base> P9_ROLE_DIR="$ROLE_WT" \\
      P9_CAND_DIR="$CAND9" P9_P5_CAND_DIR="$CAND" \\
      P9_P6_CAND_DIR="$CAND6" P9_P7_CAND_DIR="$CAND7" \\
      P9_CTRL8_DIR="$CTRL8" P9_CAND8_DIR="$CAND8" P9_PROBE_DIR="$PROBE" \\
      P9_GREEN_COMMITS="<shas>" python3 -m unittest -v \\
      measure.tests.test_typescript7_native_migration_phase9_ci

Every guard parses labeled integers only. A version string alone is never
a match (A3). Every check has a non-zero minimum (A4). Sets compare by
name, never by count alone (A7). The track folder resolves with
``track_dir_resolve`` (A9). The resolution gate labels the workspace by
its repository path, so ``RESOLVED_typescript_apps/accounts=7.0.2`` is the
form. A guard accepts the bare app id as a second form.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import unittest
from pathlib import Path

from measure.tests.test_typescript7_native_migration_phase5_tooling import (
    escape_added,
    track_dir_resolve,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
TRACK_ID = "typescript7_native_migration_20260710"
STRATEGY_REL = (
    "measure/tracks/typescript7_native_migration_20260710/test-strategy.md"
)
FROZEN_MODULES = (
    "measure/tests/test_typescript7_native_migration_phase1.py",
    "measure/tests/test_typescript7_native_migration_phase2.py",
    "measure/tests/test_typescript7_native_migration_phase3_trial.py",
    "measure/tests/test_typescript7_native_migration_phase3_vinext.py",
    "measure/tests/test_typescript7_native_migration_phase5_tooling.py",
    "measure/tests/test_typescript7_native_migration_phase6_packages.py",
    "measure/tests/test_typescript7_native_migration_phase7_apps.py",
    "measure/tests/test_typescript7_native_migration_phase8_revalidation.py",
)
SCHEMA_VERSION = "p9-switch-1"
STRATEGY_ROLE_BASE = "df5f97cfa"
PHASE8_CODE_BASE = "56524526f"
ROOT_PIN = "7.0.2"
CONTROL_PIN = "5.9.3"
CONFIG_HOST = "packages/config"
CONFIG_HOST_SCOPE = "@reading-advantage/config"
ALIAS_NAME = "typescript5"
ALIAS_PIN = "npm:typescript@5.9.3"
ALIAS_OWNERS = (
    "packages/architecture-enforcement",
    "apps/marketing",
    "apps/reading-advantage",
    "apps/advantage-games",
)
SCOPED_KEYS = {
    "@reading-advantage/config>typescript": "5.9.3",
    "@reading-advantage/config>typescript-eslint": "8.61.0",
}
APP_ORDER = (
    "accounts",
    "storytime",
    "www-reading-advantage",
    "marketing",
    "advantage-games",
    "codecamp-advantage",
    "reading-advantage",
    "sales-advantage",
    "science-advantage",
    "workbooks",
    "accounting",
    "activity-vinext-fixture",
    "primary-advantage",
)
PRIMARY_APP = "primary-advantage"
MARKETING_APP = "marketing"
PARSER_PACKAGE = "oxc-parser"
PARSER_VERSION = "0.148.0"
PARITY_TREES = (
    "packages/knowledge-space-core",
    "packages/knowledge-space-practice",
    "packages/srs-engine",
    "packages/practice-core",
)
ROOT_MANIFEST = "package.json"
WORKSPACE_FILE = "pnpm-workspace.yaml"
LOCK_FILE = "pnpm-lock.yaml"
CI_FILE = ".github/workflows/ci.yml"
RESOLUTION_SCRIPT = "scripts/ci/typescript-resolution.mjs"
SECURITY_GUARD_FILE = "tests/security-upgrade-version-guard.test.ts"
IMPORTER_FILE = "packages/__tests__/mastery-engine-import-contract.test.ts"
IMPORTER_HELPER_FILE = "packages/__tests__/helpers/oxc-ast.ts"
PRIMARY_MANIFEST = "apps/primary-advantage/package.json"
PATCH_RELS = (
    "evidence/phase5/patches/P5-candidate.patch",
    "evidence/phase6/patches/P6-all.patch",
    "evidence/phase7/patches/P7-all.patch",
)
PATCH_SUBJECT_PREFIX = "chore(ts9): p9 candidate p"
PATCH_SUBJECTS = (
    "chore(ts9): p9 candidate p5 patch (track_id: typescript7_native_migration_20260710)",
    "chore(ts9): p9 candidate p6 patch (track_id: typescript7_native_migration_20260710)",
    "chore(ts9): p9 candidate p7 patch (track_id: typescript7_native_migration_20260710)",
)
DECLARED_SWITCH_PATHS = (
    ROOT_MANIFEST,
    WORKSPACE_FILE,
    LOCK_FILE,
    CI_FILE,
    RESOLUTION_SCRIPT,
    SECURITY_GUARD_FILE,
    IMPORTER_FILE,
    IMPORTER_HELPER_FILE,
    PRIMARY_MANIFEST,
)
SOURCE_PATH_PREFIXES = ("apps/", "packages/", "services/")
ALLOWED_SCOPE_PREFIXES = (
    "measure/tracks/typescript7_native_migration_20260710/evidence/phase9/",
    "measure/tests/test_typescript7_native_migration_phase9_ci.py",
    "measure/tests/test_typescript7_native_migration_phase9_resolution.py",
    "measure/tracks/typescript7_native_migration_20260710/plan.md",
    "measure/tracks/typescript7_native_migration_20260710/followups.md",
    "measure/runs/typescript7_native_migration_20260710/",
    "measure/tech-debt.md",
    "measure/tech-stack.md",
    "measure/doctor.sh",
    "measure/generated/",
)
FORBIDDEN_KEY_NAMES = ("sha256", "checksum", "digest", "hash", "md5")
FORBIDDEN_DEPLOY_COMMANDS = (
    "git push",
    "docker push",
    "gcloud run",
    "vinext deploy",
    "wrangler",
)
GCLOUD_COMMAND_PATTERN = re.compile(
    r"\bgcloud\s+(?:run|deploy|services|builds)\b"
)
CLOUD_REQUEST_MARKER = "P9_CLOUD_BUILD_REQUEST"
CLOUD_REQUEST_END_MARKER = "P9_CLOUD_BUILD_REQUEST_END"
DEPLOY_CLAIM_WORDS = (
    "deployed",
    "shipped",
    "released",
    "rolled out",
    "live in production",
)
SWITCH_WORDS = ("TypeScript 7", "TS7", "7.0.2")
CI_OBSERVED_CLAIM = "three CI runs observed"
ROLLBACK_LOG = "P9.5-rollback.log"
CANDIDATE_BRANCH = "ts7/phase9-20261205"
CLOSEOUT_SELF = "P9PhaseTests.test_closeout_module"
CLOSEOUT_RERUN_ENV = "P9_CLOSEOUT_RERUN"
APP_RESULT_VALUES = ("pass", "baseline-equal", "blocked")
KIND_RESULT_VALUES = ("pass", "baseline-equal", "blocked", "not-applicable")
FINDING_OWNERS = ("phase-9", "orchestrator", "pm")
CLOSEOUT_STEPS = (
    "step1_isolation_after",
    "step2_drift_record",
    "step3_resolution_gates",
    "step4_earlier_closeout_commands",
    "step5_phase9_module",
    "step6_final_record",
)
ISOLATION_TREES = (
    ("main", "P9_MAIN_DIR"),
    ("role", "P9_ROLE_DIR"),
    ("cand", "P9_P5_CAND_DIR"),
    ("cand6", "P9_P6_CAND_DIR"),
    ("cand7", "P9_P7_CAND_DIR"),
    ("ctrl8", "P9_CTRL8_DIR"),
    ("cand8", "P9_CAND8_DIR"),
)
FROZEN_TREE_NAMES = (
    "ts7-candidate",
    "ts7-candidate-p6",
    "ts7-candidate-p7",
    "ts7-control-p8",
    "ts7-candidate-p8",
    "ts7-candidate-p9",
)
IMPORT_FROM_PATTERN = re.compile(
    r"""^\s*(?:import|export)\b[^'"]*?\bfrom\s*['"]([^'"]+)['"]"""
)
CI_PUSH_COMMAND_RE = re.compile(r"(^|\s)(git|docker)\s+push(\s|$)")
CI_PUSH_NAME_RE = re.compile(r"push", re.I)
CI_SECRET_MARK = "secrets."
CI_TSC_COMMAND_RE = re.compile(r"(^|\s)tsc\s+(--\S+)?\s")
CI_RESOLUTION_NAME = "TypeScript resolution gate"
CI_RUN_PREFIX = "node " + RESOLUTION_SCRIPT
CI_RUN_CLAIM_RE = re.compile(
    r"(?i)(?:\b\d+\s+ci\s+runs?\b"
    r"|\b(?:one|two|three|four|five|several|multiple)\s+ci\s+runs?\b"
    r"|\bci\s+runs?\s+(?:observed|done|complete|completed|passed|passing|green|seen)\b"
    r"|\bci\s+completed(?:\s+\w+){0,3}\s+on\s+(?:\w+\s+)?occasions?\b"
    r"|\b(?:one|two|three|four|five|\d+)\s+runs?\s+passed\b"
    r"|\bgreen\s+on\s+ci\b"
    r"|\bobserved\s+(?:the\s+)?(?:\d+|one|two|three)\s+ci\b)"
)
CI_RUN_EVIDENCE_RE = re.compile(r"ci.run|CI_RUN")
SIDE_EFFECT_IMPORT_PATTERN = re.compile(
    r"""^\s*import\s*['"]([^'"]+)['"]"""
)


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
    override = _env("P9_TRACK_DIR")
    if override:
        return Path(override)
    return track_dir_resolve(TRACK_ID)


def _evidence_dir() -> Path:
    """Return the Phase 9 evidence folder.

    Returns:
        The evidence directory, or the scratch override.
    """
    override = _env("P9_EVIDENCE_DIR")
    if override:
        return Path(override)
    return _track_dir() / "evidence" / "phase9"


def _role_root() -> Path:
    """Return the role tree that holds the operator documents.

    Returns:
        The role tree, or the scratch override.
    """
    value = _env("P9_ROLE_DIR")
    if value:
        return Path(value)
    return REPO_ROOT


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
        The integer, or None when the label or the integer is absent.
    """
    value = _labeled_line_value(text, label)
    if value is None or not re.fullmatch(r"[0-9]+", value):
        return None
    return int(value)


def _labeled_values(text: str, label: str) -> list[str]:
    """Read every labeled value that starts a log line.

    Args:
        text: The log text.
        label: The label with its ``=`` sign.

    Returns:
        The values, in log order.
    """
    values: list[str] = []
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith(label):
            values.append(stripped[len(label):].strip())
    return values


def _version_of(label_value: str | None) -> str | None:
    """Extract a dotted version from a labeled version value.

    Args:
        label_value: The raw label value, such as ``Version 7.0.2``.

    Returns:
        The dotted version, or None when it is absent.
    """
    if not label_value:
        return None
    match = re.search(r"([0-9]+\.[0-9]+\.[0-9]+)", label_value)
    return match.group(1) if match else None


_CLOUD_STEP_RE = re.compile(r"^Step #\d+(?:: | - \"[^\"]*\": )")
_CLOUD_STAMP_RE = re.compile(
    r"^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}"
    r"(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?\s+"
)
_SHORT_SHA_RE = re.compile(r"[0-9a-f]{9,}")
_FIVE_NINE_RE = re.compile(r"5\.9\.[0-9]+")


def _p9_cloud_log_lines(text: str) -> list[str]:
    """Strip the Cloud Build step prefix from a saved build log.

    Only the prefix ``Step #<n>: `` or ``Step #<n> - "<id>": `` is
    removed, from the start of a line, after an optional leading
    timestamp. Every other line passes through unchanged (A3).

    Args:
        text: The raw saved log text.

    Returns:
        The code lines of the log.
    """
    out: list[str] = []
    for line in text.splitlines():
        work = line
        work = _CLOUD_STAMP_RE.sub("", work)
        work = _CLOUD_STEP_RE.sub("", work)
        out.append(work)
    return out


def _p9_cloud_labeled_value(text: str, label: str) -> str | None:
    """Read a labeled value from a Cloud Build log.

    Args:
        text: The raw saved log text.
        label: The label with its ``=`` sign.

    Returns:
        The value, or None when the label line is absent.
    """
    for line in _p9_cloud_log_lines(text):
        stripped = line.strip()
        if stripped.startswith(label):
            return stripped[len(label):].strip()
    return None


def _p9_cloud_labeled_int(text: str, label: str) -> int | None:
    """Read a labeled integer from a Cloud Build log.

    Args:
        text: The raw saved log text.
        label: The label with its ``=`` sign.

    Returns:
        The integer, or None when the label or the integer is absent.
    """
    value = _p9_cloud_labeled_value(text, label)
    if value is None or not re.fullmatch(r"[0-9]+", value):
        return None
    return int(value)


def _p9_source_commit_ok(
    logged: str | None, head: str, candidate: Path | None = None
) -> bool:
    """Check a Cloud Build source commit against the candidate HEAD.

    Args:
        logged: The logged ``CB_SOURCE_COMMIT`` value.
        head: The candidate HEAD commit id.
        candidate: The candidate tree for the ancestor check.

    Returns:
        True when the logged value holds at least 9 hex characters
        and the candidate HEAD starts with it, or when the logged
        value is an ancestor of the candidate HEAD and the diff
        between them touches only the resolution gate script.
    """
    if logged is None or not _SHORT_SHA_RE.fullmatch(logged):
        return False
    head = head.strip()
    if head.startswith(logged):
        return True
    if candidate is None:
        return False
    code, _ = _run_git(candidate, ["merge-base", "--is-ancestor", logged, head])
    if code != 0:
        return False
    code, out = _run_git(candidate, ["diff", "--name-only", f"{logged}..{head}"])
    if code != 0:
        return False
    paths = [line.strip() for line in out.splitlines() if line.strip()]
    return paths == [RESOLUTION_SCRIPT]


def _require_env(test: unittest.TestCase, name: str, what: str) -> str:
    """Return an environment value, or fail the calling test.

    Args:
        test: The calling test case.
        name: The environment variable name.
        what: The input description for the message.

    Returns:
        The stripped value.
    """
    value = _env(name)
    if not value:
        test.fail(f"{name} is unset; {what} is required")
    return value


def _require_dir(test: unittest.TestCase, name: str, what: str) -> Path:
    """Return a tree directory, or fail the calling test.

    Args:
        test: The calling test case.
        name: The environment variable name.
        what: The tree description for the message.

    Returns:
        The directory value.
    """
    value = _require_env(test, name, what)
    directory = Path(value)
    if not directory.is_dir():
        test.fail(f"the {what} is missing: {directory}")
    return directory


def _require_text(test: unittest.TestCase, path: Path, what: str) -> str:
    """Read an input file, or fail the calling test.

    Args:
        test: The calling test case.
        path: The file path.
        what: The input description for the message.

    Returns:
        The file text.
    """
    text = _read_text(path)
    if text is None:
        test.fail(f"{what} is missing: {path}")
    assert text is not None
    return text


def _require_log(test: unittest.TestCase, gate_id: str) -> tuple[Path, str]:
    """Load a Phase 9 gate log, or fail the calling test.

    Args:
        test: The calling test case.
        gate_id: The gate identifier, such as ``P9.1-res``.

    Returns:
        The log path and its text.
    """
    name = f"{gate_id}.log"
    path = _evidence_dir() / "raw-logs" / name
    text = _read_text(path)
    if text is None or not text.strip():
        test.fail(f"the Phase 9 gate log is missing: evidence/phase9/raw-logs/{name}")
    assert text is not None
    return path, text


def _require_evidence_dir(test: unittest.TestCase) -> Path:
    """Return the Phase 9 evidence folder, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The evidence directory.
    """
    evidence = _evidence_dir()
    if not evidence.is_dir():
        test.fail(
            "the Phase 9 evidence folder is missing: "
            "measure/tracks/typescript7_native_migration_20260710/evidence/phase9"
        )
    return evidence


def _load_record(test: unittest.TestCase) -> dict:
    """Load the Phase 9 record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record object.
    """
    path = _evidence_dir() / "switch-record.json"
    text = _read_text(path)
    if text is None:
        test.fail(
            "the Phase 9 record is missing: "
            "measure/tracks/typescript7_native_migration_20260710/"
            "evidence/phase9/switch-record.json"
        )
    assert text is not None
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"the Phase 9 record does not parse: {exc}")
    if not isinstance(record, dict):
        test.fail("the Phase 9 record is not an object")
    assert isinstance(record, dict)
    return record


def _load_closeout(test: unittest.TestCase) -> dict:
    """Load the Phase 9 closeout record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed closeout object.
    """
    path = _evidence_dir() / "closeout.json"
    text = _read_text(path)
    if text is None:
        test.fail(
            "the Phase 9 closeout record is missing: "
            "measure/tracks/typescript7_native_migration_20260710/"
            "evidence/phase9/closeout.json"
        )
    assert text is not None
    try:
        closeout = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"the Phase 9 closeout record does not parse: {exc}")
    if not isinstance(closeout, dict):
        test.fail("the Phase 9 closeout record is not an object")
    assert isinstance(closeout, dict)
    return closeout


def _overrides(text: str) -> dict[str, str]:
    """Read the override map of a workspace file.

    Args:
        text: The workspace file text.

    Returns:
        The override keys and their values.
    """
    result: dict[str, str] = {}
    inside = False
    for line in text.splitlines():
        if re.fullmatch(r"overrides:\s*", line):
            inside = True
            continue
        if not inside:
            continue
        if not line.strip():
            continue
        if not line.startswith((" ", "\t")):
            break
        stripped = line.strip()
        if stripped.startswith("#"):
            continue
        match = re.match(r'^(?:"([^"]+)"|([^:]+)):\s*(\S+)\s*$', stripped)
        if match:
            key = match.group(1) or match.group(2)
            result[key.strip()] = match.group(3).strip()
    return result


def _manifest_paths(tree: Path) -> list[str]:
    """Return the workspace manifest paths of a tree, sorted.

    Args:
        tree: The tree to scan.

    Returns:
        The relative manifest paths.
    """
    paths: list[str] = []
    for pattern in (
        "apps/*/package.json",
        "packages/*/package.json",
        "packages/integrations/*/package.json",
        "services/*/package.json",
    ):
        for path in sorted(tree.glob(pattern)):
            paths.append(str(path.relative_to(tree)))
    return sorted(paths)


def _manifest(tree: Path, relative: str) -> dict:
    """Read one workspace manifest.

    Args:
        tree: The tree that holds the manifest.
        relative: The manifest path relative to the tree.

    Returns:
        The parsed manifest, or an empty object when it cannot be read.
    """
    text = _read_text(tree / relative)
    if text is None:
        return {}
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return {}
    return data if isinstance(data, dict) else {}


def _typescript_spec(manifest: dict) -> str | None:
    """Read the declared TypeScript spec of a manifest.

    Args:
        manifest: The parsed manifest.

    Returns:
        The spec, or None when the manifest declares no TypeScript.
    """
    for section in ("dependencies", "devDependencies"):
        block = manifest.get(section)
        if isinstance(block, dict):
            value = block.get("typescript")
            if isinstance(value, str):
                return value
    return None


def _check_types_workspaces(tree: Path) -> list[str]:
    """Return the workspace paths that hold a check-types script.

    Args:
        tree: The tree to scan.

    Returns:
        The sorted workspace paths.
    """
    found: list[str] = []
    for relative in _manifest_paths(tree):
        manifest = _manifest(tree, relative)
        scripts = manifest.get("scripts")
        if isinstance(scripts, dict) and "check-types" in scripts:
            found.append(str(Path(relative).parent))
    return sorted(found)


def _script_workspaces(tree: Path, script: str) -> list[str]:
    """Return the workspaces that declare a script.

    Args:
        tree: The tree to scan.
        script: The script name.

    Returns:
        The sorted workspace paths.
    """
    found: list[str] = []
    for relative in _manifest_paths(tree):
        manifest = _manifest(tree, relative)
        scripts = manifest.get("scripts")
        if isinstance(scripts, dict) and script in scripts:
            found.append(str(Path(relative).parent))
    return sorted(found)


def _app_dirs(tree: Path) -> list[str]:
    """Return the app workspace paths of a tree, sorted.

    Args:
        tree: The tree to scan.

    Returns:
        The sorted app paths.
    """
    return sorted(
        str(path.parent.relative_to(tree))
        for path in tree.glob("apps/*/package.json")
    )


def _ci_steps(text: str) -> dict[str, list[tuple[int, str, str, bool]]]:
    """Read the steps of each CI job.

    Each step holds its line number, its name, its run command, and a flag
    that marks a multi-line run block.

    Args:
        text: The CI file text.

    Returns:
        The steps of each job, keyed by job name.
    """
    jobs: dict[str, list[tuple[int, str, str, bool]]] = {}
    job = ""
    for number, line in enumerate(text.splitlines(), start=1):
        job_match = re.match(r"^  ([A-Za-z0-9_-]+):\s*$", line)
        if job_match:
            job = job_match.group(1)
            jobs.setdefault(job, [])
            continue
        name_match = re.match(r"^      - name:\s*(.+?)\s*$", line)
        if name_match:
            if job:
                jobs.setdefault(job, []).append(
                    (number, name_match.group(1), "", False)
                )
            continue
        run_match = re.match(r"^        run:\s*(.+?)\s*$", line)
        if run_match and job:
            steps = jobs.setdefault(job, [])
            if steps:
                index = len(steps) - 1
                line_number, name, _command, _multi = steps[index]
                value = run_match.group(1)
                multi = value in ("|", ">", "|-", ">-", "|+", ">+")
                steps[index] = (line_number, name, value, multi)
    return jobs


def _failure_lines(text: str) -> list[str]:
    """Return the failure lines of a gate log.

    Args:
        text: The log text.

    Returns:
        The failure texts without the ``FAIL`` prefix.
    """
    failures: list[str] = []
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith("FAIL "):
            failures.append(stripped[5:].strip())
    return failures


def _failure_keys(text: str) -> set[str]:
    """Return the file and name key of every failure line.

    Args:
        text: The log text.

    Returns:
        The ``<file> :: <name>`` keys.
    """
    keys: set[str] = set()
    for failure in _failure_lines(text):
        parts = [part.strip() for part in failure.split(" :: ")]
        if len(parts) >= 2:
            keys.add(f"{parts[0]} :: {parts[1]}")
    return keys


def _passed_count(text: str) -> int:
    """Read the passed test count of a labeled summary line.

    Args:
        text: The log text.

    Returns:
        The passed count, or zero when the line is absent.
    """
    for line in text.splitlines():
        match = re.match(r"^Tests\s+(\d+)\s+passed", line.strip())
        if match:
            return int(match.group(1))
    return 0


def _patch_paths(text: str) -> list[str]:
    """Return the paths of a patch file.

    Args:
        text: The patch text.

    Returns:
        The sorted paths.
    """
    paths: set[str] = set()
    for match in re.finditer(r"^diff --git a/(\S+) b/(\S+)\s*$", text, re.M):
        paths.add(match.group(1))
    return sorted(paths)


def _commit_paths(tree: Path, commit: str) -> list[str] | None:
    """Return the paths of one commit.

    Args:
        tree: The tree that holds the commit.
        commit: The commit id.

    Returns:
        The sorted paths, or None when the commit cannot be read.
    """
    code, out = _run_git(tree, ["show", "--name-only", "--format=", commit])
    if code != 0:
        return None
    paths = {line.strip() for line in out.splitlines() if line.strip()}
    return sorted(paths)


def _commit_subject(tree: Path, commit: str) -> str | None:
    """Return the subject of one commit.

    Args:
        tree: The tree that holds the commit.
        commit: The commit id.

    Returns:
        The subject, or None when the commit cannot be read.
    """
    code, out = _run_git(tree, ["log", "-1", "--format=%s", commit])
    if code != 0:
        return None
    return out.strip()


def _commit_subjects(tree: Path, base: str) -> list[tuple[str, str]] | None:
    """Return the commits above a base with their subjects.

    Args:
        tree: The tree to read.
        base: The base commit id.

    Returns:
        The commit ids and subjects, or None when the range cannot be read.
    """
    code, out = _run_git(tree, ["log", "--format=%H%x1f%s", f"{base}..HEAD"])
    if code != 0:
        return None
    commits: list[tuple[str, str]] = []
    for line in out.splitlines():
        if not line.strip():
            continue
        parts = line.split("\x1f")
        if len(parts) == 2:
            commits.append((parts[0].strip(), parts[1].strip()))
    return commits


def _green_required_commits(test: unittest.TestCase) -> set[str]:
    """Return the required Green commit set of Phase 9.

    The rule is deterministic and stated: the required set is the union
    of the ``P9_GREEN_COMMITS`` lists recorded in the phase run logs
    ``measure/runs/<track>/green-*-p9*.log``. Each listed commit is a
    Green evidence commit of the phase history.

    Args:
        test: The calling test case.

    Returns:
        The required commit ids.
    """
    runs = REPO_ROOT / "measure" / "runs" / TRACK_ID
    if not runs.is_dir():
        test.fail(f"the phase runs folder is missing: {runs}")
    required: set[str] = set()
    for path in sorted(runs.glob("green-*-p9*.log")):
        text = _read_text(path)
        if text is None:
            continue
        for match in re.finditer(r'P9_GREEN_COMMITS="([^"]*)"', text):
            for sha in match.group(1).split():
                required.add(sha.strip())
    if not required:
        test.fail("no phase run log names a Green commit list")
    full: set[str] = set()
    for sha in sorted(required):
        code, out = _run_git(REPO_ROOT, ["rev-parse", sha])
        if code != 0 or not out.strip():
            test.fail(f"a required Green commit does not resolve: {sha}")
        full.add(out.strip().splitlines()[0].strip())
    return full


def _commit_subject_short(tree: Path, commit: str) -> str | None:
    """Return the subject of one commit id prefix.

    Args:
        tree: The tree that holds the commit.
        commit: The commit id or prefix.

    Returns:
        The subject, or None when the commit cannot be read.
    """
    code, out = _run_git(tree, ["log", "-1", "--format=%s", commit])
    if code != 0:
        return None
    return out.strip()


def _phase_history_commits(test: unittest.TestCase, base: str) -> set[str]:
    """Return the full commit ids of the phase history.

    Args:
        test: The calling test case.
        base: The phase base commit id.

    Returns:
        The commit ids of ``base..HEAD``.
    """
    code, out = _run_git(REPO_ROOT, ["log", "--format=%H", f"{base}..HEAD"])
    if code != 0:
        test.fail("the phase history could not be read")
    assert out is not None
    return {line.strip() for line in out.splitlines() if line.strip()}


def _head_commit_time(tree: Path) -> int | None:
    """Return the commit time of the HEAD of a tree.

    Args:
        tree: The tree to read.

    Returns:
        The commit time in seconds, or None when it cannot be read.
    """
    code, out = _run_git(tree, ["log", "-1", "--format=%ct", "HEAD"])
    if code != 0:
        return None
    value = out.strip()
    if not re.fullmatch(r"[0-9]+", value):
        return None
    return int(value)


def _lock_importer(lock_text: str, importer: str) -> str:
    """Read the importer block of a lockfile.

    Args:
        lock_text: The lockfile text.
        importer: The importer key, such as ``.`` or ``packages/config``.

    Returns:
        The importer block, or an empty string when it is absent.
    """
    lines = lock_text.splitlines()
    collected: list[str] = []
    inside = False
    for line in lines:
        if re.fullmatch(rf"  {re.escape(importer)}:", line):
            inside = True
            continue
        if inside:
            if line and not line.startswith("    "):
                break
            collected.append(line)
    return "\n".join(collected)


def _lock_specifier(block: str, package: str) -> str | None:
    """Read the specifier of a package in a lockfile importer block.

    Args:
        block: The importer block text.
        package: The package name.

    Returns:
        The specifier, or None when the package is absent.
    """
    match = re.search(
        rf"^\s{{6}}{re.escape(package)}:\n\s{{8}}specifier: ([^\n]+)$",
        block,
        re.M,
    )
    return match.group(1).strip() if match else None


def _lock_version(block: str, package: str) -> str | None:
    """Read the resolved version of a package in a lockfile importer block.

    Args:
        block: The importer block text.
        package: The package name.

    Returns:
        The version, or None when the package is absent.
    """
    match = re.search(
        rf"^\s{{6}}{re.escape(package)}:\n\s{{8}}specifier: [^\n]+\n"
        rf"\s{{8}}version: ([^\n]+)$",
        block,
        re.M,
    )
    return match.group(1).strip() if match else None


def _import_specifiers(tree: Path, relative: str) -> set[str]:
    """Read the module specifiers of one source tree.

    The scan reads the import and export declarations of every production
    source file. It skips the test, fixture, and example folders.

    Args:
        tree: The tree that holds the sources.
        relative: The source tree path relative to the tree.

    Returns:
        The module specifiers.
    """
    specifiers: set[str] = set()
    root = tree / relative
    if not root.is_dir():
        return specifiers
    files = sorted(root.rglob("*.ts")) + sorted(root.rglob("*.tsx"))
    for path in files:
        if set(path.parts) & {"__tests__", "test", "tests", "fixtures", "examples"}:
            continue
        if re.search(r"\.(?:test|spec)\.(?:ts|tsx)$", path.name):
            continue
        text = _read_text(path)
        if text is None:
            continue
        for line in text.splitlines():
            match = IMPORT_FROM_PATTERN.match(line) or SIDE_EFFECT_IMPORT_PATTERN.match(line)
            if match:
                specifiers.add(match.group(1))
    return specifiers


def _guard_pins(text: str) -> dict[str, str]:
    """Read the required override pins of a security guard file.

    The reader takes the ``REQUIRED_OVERRIDE_PINS`` record literal.

    Args:
        text: The guard file text.

    Returns:
        The pinned keys and their values.
    """
    pins: dict[str, str] = {}
    inside = False
    for line in text.splitlines():
        if not inside:
            if "REQUIRED_OVERRIDE_PINS" in line and "{" in line:
                inside = True
            continue
        match = re.match(
            r'^\s*(?:"([^"]+)"|([A-Za-z0-9@._/^>-]+))\s*:\s*"([^"]+)"\s*,?\s*$',
            line,
        )
        if match:
            pins[match.group(1) or match.group(2)] = match.group(3)
            continue
        if line.strip().startswith("}"):
            break
    return pins


def _deploy_hits(text: str) -> list[str]:
    """Return the push or deploy commands that the text holds.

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


def _strip_request_block(text: str) -> str:
    """Remove the Cloud Build request block from a text.

    Args:
        text: The text to clean.

    Returns:
        The text without the request block.
    """
    kept: list[str] = []
    inside = False
    for line in text.splitlines():
        if line.strip().startswith(CLOUD_REQUEST_MARKER):
            inside = True
            continue
        if inside and line.strip().startswith(CLOUD_REQUEST_END_MARKER):
            inside = False
            continue
        if not inside:
            kept.append(line)
    return "\n".join(kept)


def _extra_escape_hits(diff: str) -> list[str]:
    """Return the added lines that add a Phase 9 type escape.

    Args:
        diff: A unified diff.

    Returns:
        The added lines that add an escape.
    """
    patterns = (
        re.compile(r'^\+\s*"useTypeScriptCli"\s*:\s*false'),
        re.compile(r"^\+.*experimental\.useTypeScriptCli\s*[:=]\s*false"),
        re.compile(r'^\+\s*"types"\s*:\s*\[\s*"\*"'),
    )
    hits: list[str] = []
    for line in diff.splitlines():
        if line.startswith("+") and not line.startswith("+++"):
            if any(pattern.search(line) for pattern in patterns):
                hits.append(line)
    return hits


def _tree_diff_text(tree: Path) -> str:
    """Return the root file diff of a tree.

    Args:
        tree: The tree to read.

    Returns:
        The diff text of the lock, the root manifest, and the workspace file.
    """
    code, out = _run_git(
        tree, ["diff", "--", LOCK_FILE, ROOT_MANIFEST, WORKSPACE_FILE]
    )
    if code != 0:
        return ""
    return out


def _version_like_labels(text: str) -> list[tuple[str, str]]:
    """Return the version-like compiler labels of a gate log.

    A label counts when its value holds a dotted version. Counts such as
    ``BUILD_TSC_SPAWNS=2`` and markers such as ``none`` do not count.

    Args:
        text: The log text.

    Returns:
        The label and value pairs with a dotted version.
    """
    found: list[tuple[str, str]] = []
    for line in text.splitlines():
        stripped = line.strip()
        if not (
            stripped.startswith("RESOLVED_")
            or stripped.startswith("BUILD_TSC_")
            or stripped.startswith("BUILD_BUILDINFO_VERSION=")
            or stripped.startswith("TSC_VERSION=")
        ):
            continue
        _label, separator, value = stripped.partition("=")
        if not separator:
            continue
        value = value.strip()
        if re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+.*", value):
            found.append((stripped, value))
    return found


def _baseline_keys(test: unittest.TestCase, label: str) -> set[str] | None:
    """Return the allowlist keys of a baseline label, or None.

    Args:
        test: The calling test case.
        label: The ``TESTS_BASELINE=`` value of a gate log.

    Returns:
        The baseline keys, None when the gate ran without a baseline,
        or the test fails when the baseline file cannot be read.
    """
    if label.strip() == "none":
        return None
    path = Path(label.strip())
    if not path.is_file():
        test.fail(f"the test baseline is missing: {path}")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        test.fail(f"the test baseline does not parse: {path}: {exc}")
    if not isinstance(data, list):
        test.fail(f"the test baseline is not a list: {path}")
    assert isinstance(data, list)
    return {str(item).strip() for item in data if str(item).strip()}


def _control_test_log(app: str) -> Path | None:
    """Return the control test log of an app, or None when absent.

    Args:
        app: The app identifier.

    Returns:
        The control log path, or None when the file is absent.
    """
    path = _evidence_dir() / "raw-logs" / f"P9.3-{app}-test-ctl.log"
    return path if path.is_file() else None


def _recomputed_test_sets(test: unittest.TestCase, app: str,
                          text: str) -> tuple[set[str], set[str] | None]:
    """Recompute the candidate failing set and the baseline allowlist.

    The candidate set comes from the candidate log. The allowlist comes
    from the baseline file named by the log, and it must equal the
    failing set recomputed from the named control log. When the log
    names an allowlist the control log is required: an absent control
    log fails instead of passing with the allowlist alone.

    Args:
        test: The calling test case.
        app: The app identifier.
        text: The candidate log text.

    Returns:
        The candidate failing set and the allowlist (None without one).
    """
    candidate_failures = _failure_keys(text)
    baseline_label = _labeled_line_value(text, "TESTS_BASELINE=")
    if baseline_label is None:
        test.fail(f"the test gate of {app} holds no baseline label")
    assert baseline_label is not None
    allowlist = _baseline_keys(test, baseline_label)
    if allowlist is None:
        return candidate_failures, None
    control_path = _control_test_log(app)
    if control_path is None:
        test.fail(
            f"the {app} baseline names an allowlist but its control log is missing"
        )
    assert control_path is not None
    control_text = _read_text(control_path)
    if control_text is None:
        test.fail(f"the control test log cannot be read: {control_path}")
    assert control_text is not None
    control_failures = _failure_keys(control_text)
    test.assertEqual(
        sorted(allowlist),
        sorted(control_failures),
        f"the {app} baseline differs from the control recompute",
    )
    test.assertEqual(
        sorted(candidate_failures - allowlist),
        [],
        f"the test gate of {app} holds a failure outside the baseline",
    )
    return candidate_failures, allowlist


def _ci_run_evidence() -> list[Path]:
    """Return the CI run evidence files of Phase 9.

    A CI run leaves a gate log whose name holds ``ci-run`` or
    ``CI_RUN`` under ``evidence/phase9/raw-logs``. No role pushes, so
    the list is empty until the PM runs CI.

    Returns:
        The sorted evidence paths.
    """
    raw = _evidence_dir() / "raw-logs"
    if not raw.is_dir():
        return []
    return sorted(
        path for path in raw.iterdir()
        if path.is_file() and CI_RUN_EVIDENCE_RE.search(path.name))


CI_RUN_REQUIRED_LABELS = ("WORKFLOW=", "RUN_ID=", "CONCLUSION=")


def _ci_run_is_valid(path: Path) -> bool:
    """Check that a CI run evidence file carries a recognisable run result.

    A valid file holds one labeled line for each of the workflow name,
    the run id, and the conclusion. A filename alone, without content,
    is not a run result. The label set is provisional until the PM
    supplies the approved CI evidence format.

    Args:
        path: The evidence file path.

    Returns:
        True when the file carries all three labels with values.
    """
    text = _read_text(path)
    if text is None:
        return False
    for label in CI_RUN_REQUIRED_LABELS:
        value = _labeled_line_value(text, label)
        if value is None or not value.strip():
            return False
    return True


def _valid_ci_runs() -> list[tuple[str, str]]:
    """Return the distinct valid CI run results of Phase 9.

    Only files that carry a recognisable run result count, and each
    distinct workflow and run id pair counts once. An empty list holds
    until the PM supplies the approved evidence format.

    Returns:
        The sorted distinct workflow and run id pairs.
    """
    seen: set[tuple[str, str]] = set()
    for path in _ci_run_evidence():
        if not _ci_run_is_valid(path):
            continue
        text = _read_text(path)
        assert text is not None
        workflow = str(_labeled_line_value(text, "WORKFLOW=")).strip()
        run_id = str(_labeled_line_value(text, "RUN_ID=")).strip()
        seen.add((workflow, run_id))
    return sorted(seen)


CI_ALLOWED_ADDED_NAMES = ("- name: TypeScript resolution gate",)
CI_ALLOWED_ADDED_RUNS = (
    "run: node scripts/ci/typescript-resolution.mjs --mode gate",
    "run: node scripts/ci/typescript-resolution.mjs --mode gate --workspace ${{ matrix.id }}",
)


def _ci_step_block_problems(text: str) -> list[str]:
    """List the exact-diff problems of the CI resolution step blocks.

    Each ``TypeScript resolution gate`` step must hold exactly one
    ``run:`` line with a permitted command and no ``if:``, ``env:``,
    or secret field. Any other resolution-step run command fails.

    Args:
        text: The CI file text.

    Returns:
        The problem descriptions, empty when the blocks are exact.
    """
    problems: list[str] = []
    lines = text.splitlines()
    index = 0
    while index < len(lines):
        if lines[index].strip() != "- name: TypeScript resolution gate":
            index += 1
            continue
        block: list[str] = []
        cursor = index + 1
        while cursor < len(lines):
            stripped = lines[cursor]
            if re.match(r"^      - name:\s*", stripped):
                break
            if re.match(r"^  [A-Za-z0-9_-]+:\s*$", stripped):
                break
            block.append(stripped)
            cursor += 1
        runs = [entry.strip() for entry in block
                if re.match(r"^\s*run:\s*", entry)]
        if len(runs) != 1:
            problems.append(
                "the resolution step holds another run line count: "
                f"{len(runs)}"
            )
        for entry in runs:
            if entry not in CI_ALLOWED_ADDED_RUNS:
                problems.append(
                    f"the CI diff holds another added command: {entry}"
                )
        for entry in block:
            if re.match(r"^\s*if\s*:", entry):
                problems.append(
                    f"the resolution step holds an extra field: {entry.strip()}"
                )
            if re.match(r"^\s*env\s*:", entry):
                problems.append(
                    f"the resolution step holds an extra field: {entry.strip()}"
                )
            if CI_SECRET_MARK in entry:
                problems.append(
                    f"the resolution step holds a secret reference: {entry.strip()}"
                )
        index = cursor
    return problems


def _ci_diff_problems(diff: str) -> list[str]:
    """List the exact-diff problems of the candidate CI change.

    Only the two permitted resolution steps may be added, with no extra
    field and no deletion. Any other added step, field, or any removed
    line fails.

    Args:
        diff: The unified diff of the CI file.

    Returns:
        The problem descriptions, empty when the diff is exact.
    """
    problems: list[str] = []
    added_names: list[str] = []
    added_runs: list[str] = []
    for line in diff.splitlines():
        if line.startswith("+++"):
            continue
        if line.startswith("---"):
            continue
        if line.startswith("-"):
            problems.append(f"the CI diff deletes a line: {line[1:].strip()}")
            continue
        if not line.startswith("+"):
            continue
        body = line[1:].strip()
        if not body:
            continue
        name_match = re.match(r"^-\s*name:\s*(.+?)\s*$", body)
        if name_match:
            added_names.append(name_match.group(1))
            continue
        run_match = re.match(r"^run:\s*(.+?)\s*$", body)
        if run_match:
            added_runs.append(f"run: {run_match.group(1)}")
            continue
        problems.append(f"the CI diff adds another line: {body}")
    if sorted(added_names) != sorted(
            ["TypeScript resolution gate", "TypeScript resolution gate"]):
        problems.append(
            "the CI diff holds another added step set: "
            f"{sorted(added_names)}"
        )
    if sorted(added_runs) != sorted(CI_ALLOWED_ADDED_RUNS):
        problems.append(
            "the CI diff holds another added command set: "
            f"{sorted(added_runs)}"
        )
    for entry in added_names + added_runs:
        for token in ("if:", "env:", CI_SECRET_MARK):
            if token in entry:
                problems.append(
                    f"the CI diff holds an extra field: {entry}"
                )
    return problems


def _assert_no_ci_run_claim(test: unittest.TestCase, text: str,
                            where: str) -> None:
    """Fail when a document claims CI runs in any wording.

    Args:
        test: The calling test case.
        text: The document text.
        where: The document name for the message.
    """
    for line in text.splitlines():
        match = CI_RUN_CLAIM_RE.search(line)
        test.assertIsNone(
            match,
            f"a document claims CI runs without evidence: {where}: "
            f"{line.strip()}",
        )


def _resolved_typescript(text: str, key: str) -> str | None:
    """Read the resolved TypeScript version of a scope.

    The resolution gate labels a scope by its repository path. The reader
    also accepts the bare app id.

    Args:
        text: The log text.
        key: The scope key, such as ``apps/accounts``.

    Returns:
        The version, or None when the label is absent.
    """
    for candidate in (key, f"apps/{key}"):
        value = _labeled_line_value(text, f"RESOLVED_typescript_{candidate}=")
        if value is not None:
            return value
    return None


def _resolved_alias(text: str, owner: str) -> str | None:
    """Read the resolved alias version of one alias owner.

    Args:
        text: The log text.
        owner: The alias owner path.

    Returns:
        The version, or None when the label is absent.
    """
    return _labeled_line_value(text, f"RESOLVED_typescript5_{owner}=")


def _record_gates(record: dict) -> list[dict]:
    """Return the gate rows of the Phase 9 record.

    Args:
        record: The Phase 9 record.

    Returns:
        The gate rows, or an empty list when the record holds none.
    """
    gates = record.get("gates")
    if not isinstance(gates, list):
        return []
    return [row for row in gates if isinstance(row, dict)]


def _app_row(record: dict, app_id: str) -> dict:
    """Return one app row of the Phase 9 record.

    Args:
        record: The Phase 9 record.
        app_id: The app identifier.

    Returns:
        The app row, or an empty object when it is absent.
    """
    apps = record.get("apps")
    if not isinstance(apps, list):
        return {}
    for row in apps:
        if isinstance(row, dict) and row.get("id") == app_id:
            return row
    return {}


def _app_kind(row: dict, kind: str) -> dict:
    """Return one kind row of an app row.

    Args:
        row: The app row.
        kind: The kind name, such as ``check_types``.

    Returns:
        The kind row, or an empty object when it is absent.
    """
    value = row.get(kind)
    return value if isinstance(value, dict) else {}


def _named_finding(record: dict, finding_id: str) -> dict:
    """Return one closed finding of the Phase 9 record.

    Args:
        record: The Phase 9 record.
        finding_id: The finding identifier.

    Returns:
        The finding row, or an empty object when it is absent.
    """
    findings = record.get("findings_closed")
    if not isinstance(findings, list):
        return {}
    for row in findings:
        if isinstance(row, dict) and row.get("id") == finding_id:
            return row
    return {}


def _review_findings(record: dict) -> list[dict]:
    """Return the open findings of the review rows of the record.

    Args:
        record: The Phase 9 record.

    Returns:
        The open findings.
    """
    reviews = record.get("reviews")
    if not isinstance(reviews, list):
        return []
    open_findings: list[dict] = []
    for review in reviews:
        if not isinstance(review, dict):
            continue
        findings = review.get("findings")
        if not isinstance(findings, list):
            continue
        for finding in findings:
            if isinstance(finding, dict) and finding.get("status") == "open":
                open_findings.append(finding)
    return open_findings


def _app_row_owners(record: dict) -> list[str]:
    """Return the finding owners of the app rows of the record.

    Args:
        record: The Phase 9 record.

    Returns:
        The owner names.
    """
    owners: list[str] = []
    apps = record.get("apps")
    if not isinstance(apps, list):
        return owners
    for row in apps:
        if not isinstance(row, dict):
            continue
        finding = row.get("finding")
        if isinstance(finding, dict):
            owner = finding.get("owner")
            if isinstance(owner, str):
                owners.append(owner)
    return owners


def _module_test_names() -> list[str]:
    """List every test method of this module, by class and name.

    Returns:
        The sorted ``Class.test`` names defined in this module.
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


def _unittest_total(text: str) -> int | None:
    """Read the test count of a unittest log.

    Args:
        text: The log text.

    Returns:
        The count, or None when the line is absent.
    """
    match = re.search(r"^Ran (\d+) tests?", text, re.M)
    return int(match.group(1)) if match else None


def _result_lines(text: str) -> dict[str, str]:
    """Read the result of every test of a unittest log.

    A verbose unittest line reads ``name (module.Class.name) ... status``.

    Args:
        text: The log text.

    Returns:
        The status of each test, keyed by ``Class.name``.
    """
    results: dict[str, str] = {}
    for line in text.splitlines():
        match = re.match(r"^(\S+) \(([^)]+)\)\s*\.\.\.\s*(\S+)", line.strip())
        if match:
            parts = match.group(2).split(".")
            results[".".join(parts[-2:])] = match.group(3)
    return results


def _failed_once(text: str) -> bool:
    """Check that a unittest log ends in one failure and no error.

    Args:
        text: The log text.

    Returns:
        True when the log holds one failure and no error.
    """
    if "FAILED (failures=1)" not in text:
        return False
    return "errors=" not in text


def _final_ok(text: str) -> bool:
    """Check that a unittest log ends in the OK line.

    Args:
        text: The log text.

    Returns:
        True when the log holds the OK line.
    """
    return bool(re.search(r"(?m)^OK\s*$", text))


class P9CommonTests(unittest.TestCase):
    """Shared guards that hold at the Red base."""

    def test_common_helpers(self) -> None:
        """Labeled parsers, the override reader, and the CI step reader."""
        self.assertEqual(_labeled_int("TSC_VERSION=Version 7.0.2\n", "TSC_VERSION="), None)
        self.assertEqual(_labeled_int("DIAGNOSTICS=0\n", "DIAGNOSTICS="), 0)
        self.assertEqual(_labeled_int("Tests  12 passed (30)\n", "Tests  "), None)
        self.assertEqual(_version_of("Version 7.0.2"), "7.0.2")
        self.assertEqual(_version_of("Version 5.9.3"), "5.9.3")
        self.assertIsNone(_version_of("unknown"))
        overrides = _overrides(
            "overrides:\n  typescript: 7.0.2\n"
            '  "@reading-advantage/config>typescript": 5.9.3\n'
            "  next: 16.4.6\n"
        )
        self.assertEqual(overrides["typescript"], "7.0.2")
        self.assertEqual(
            overrides["@reading-advantage/config>typescript"], "5.9.3"
        )
        self.assertEqual(overrides["next"], "16.4.6")
        self.assertEqual(_overrides("catalog:\n  typescript: 5.9.3\n"), {})
        steps = _ci_steps(
            "jobs:\n"
            "  packages:\n"
            "    steps:\n"
            "      - name: Install\n"
            "        run: pnpm install --frozen-lockfile\n"
            "      - name: Type check\n"
            "        run: pnpm turbo run check-types\n"
        )
        self.assertEqual(len(steps["packages"]), 2)
        self.assertEqual(steps["packages"][0][1], "Install")
        self.assertEqual(steps["packages"][0][2], "pnpm install --frozen-lockfile")
        self.assertEqual(steps["packages"][1][2], "pnpm turbo run check-types")
        block = _lock_importer(
            "  .:\n"
            "    devDependencies:\n"
            "      typescript:\n"
            "        specifier: 7.0.2\n"
            "        version: 7.0.2\n"
            "  packages/config:\n",
            ".",
        )
        self.assertEqual(_lock_specifier(block, "typescript"), "7.0.2")
        self.assertEqual(_lock_version(block, "typescript"), "7.0.2")
        self.assertIsNone(_lock_specifier(block, "oxc-parser"))
        pins = _guard_pins(
            "const REQUIRED_OVERRIDE_PINS: Record<string, string> = {\n"
            '  typescript: "7.0.2",\n'
            '  "@reading-advantage/config>typescript": "5.9.3",\n'
            "};\n"
        )
        self.assertEqual(pins["typescript"], "7.0.2")
        self.assertEqual(pins["@reading-advantage/config>typescript"], "5.9.3")
        self.assertEqual(len(pins), 2)

    def test_earlier_modules_frozen(self) -> None:
        """The Phase 1, 2, 3, 5, 6, 7, and 8 modules equal the phase base."""
        base = _require_env(self, "P9_PHASE_BASE", "the Phase 9 phase base")
        for module in FROZEN_MODULES:
            code, _ = _run_git(REPO_ROOT, ["diff", "--quiet", base, "HEAD", "--", module])
            self.assertEqual(code, 0, f"a frozen module differs from P9_PHASE_BASE: {module}")

    def test_role_tree_product_frozen(self) -> None:
        """Only Measure paths differ between the phase base and HEAD."""
        base = _require_env(self, "P9_PHASE_BASE", "the Phase 9 phase base")
        code, out = _run_git(REPO_ROOT, ["diff", "--name-only", base + "..HEAD", "--"])
        self.assertEqual(code, 0, "the base to HEAD diff could not be read")
        for line in out.splitlines():
            path = line.strip()
            if path:
                self.assertTrue(
                    path.startswith("measure/"),
                    f"a non-Measure path differs from P9_PHASE_BASE: {path}",
                )

    def test_frozen_trees_unmoved(self) -> None:
        """The five frozen trees keep their commit and hold no tracked change."""
        names = (
            "P9_P5_CAND_DIR",
            "P9_P6_CAND_DIR",
            "P9_P7_CAND_DIR",
            "P9_CTRL8_DIR",
            "P9_CAND8_DIR",
        )
        for name in names:
            value = _env(name)
            self.assertTrue(value, f"{name} is unset or empty")
        for name in names:
            directory = Path(_env(name))
            if not directory.is_dir():
                continue
            code, out = _run_git(directory, ["rev-parse", "HEAD"])
            self.assertEqual(code, 0, f"the HEAD of {name} could not be read")
            self.assertTrue(out.strip(), f"the HEAD of {name} is empty")
            code, out = _run_git(
                directory, ["status", "--porcelain", "--untracked-files=no"]
            )
            self.assertEqual(code, 0, f"the status of {name} could not be read")
            self.assertEqual(
                out.strip(), "", f"the frozen tree {name} holds a tracked change"
            )

    def test_app_set_recompute(self) -> None:
        """The app workspaces of the role tree equal the 13 app ids of 9c.5."""
        tree = _role_root()
        apps = _app_dirs(tree)
        expected = sorted(f"apps/{app}" for app in APP_ORDER)
        self.assertEqual(len(apps), 13, "the app count differs from the 13 apps of 9c.5")
        self.assertEqual(apps, expected, "the app set differs from the 13 apps of 9c.5")


class P9ScopeTests(unittest.TestCase):
    """The commit scope guard for the Phase 9 role."""

    def test_green_commits_scope(self) -> None:
        """Every Green commit touches only Phase 9 paths.

        The supplied list must equal the required Green set exactly: the
        union of the ``P9_GREEN_COMMITS`` lists of the phase run logs
        ``measure/runs/<track>/green-*-p9*.log``. An omitted real Green
        commit fails. Every other phase-history commit is a Red test
        commit (subject starts with ``test(measure):``) or a run-log
        commit (subject holds the word ``log``).
        """
        raw = _require_env(self, "P9_GREEN_COMMITS", "the Green commit list")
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
        required = _green_required_commits(self)
        supplied_short = {sha.strip() for sha in raw.split() if sha.strip()}
        supplied: set[str] = set()
        for sha in sorted(supplied_short):
            code, out = _run_git(REPO_ROOT, ["rev-parse", sha])
            self.assertEqual(code, 0, f"a supplied Green commit is missing: {sha}")
            supplied.add(out.strip().splitlines()[0].strip())
        self.assertEqual(
            supplied,
            required,
            "the supplied Green list differs from the required Green set",
        )
        base = _require_env(self, "P9_PHASE_BASE", "the Phase 9 phase base")
        history = _phase_history_commits(self, base)
        for sha in sorted(required):
            code, _ = _run_git(REPO_ROOT, ["cat-file", "-e", sha])
            self.assertEqual(code, 0, f"a required Green commit is missing: {sha}")
            self.assertIn(
                sha,
                history,
                f"a required Green commit sits outside the phase history: {sha}",
            )
        for sha in sorted(history - required):
            subject = _commit_subject_short(REPO_ROOT, sha)
            self.assertIsNotNone(
                subject, f"a phase history commit could not be read: {sha}")
            assert subject is not None
            self.assertTrue(
                subject.startswith("test(measure):")
                or re.search(r"\blog\b", subject, re.I),
                f"a phase history commit is an unlisted Green commit: {sha}",
            )


class P9RootTests(unittest.TestCase):
    """P9.0, P9.1, and P9.2 guards for the root switch."""

    def _candidate(self) -> Path:
        """Return the candidate tree.

        Returns:
            The candidate tree path.
        """
        return _require_dir(self, "P9_CAND_DIR", "the Phase 9 candidate tree")

    def _patch_commits(self, candidate: Path, code_base: str) -> list[str]:
        """Return the three patch commits of the candidate.

        Args:
            candidate: The candidate tree.
            code_base: The base commit id.

        Returns:
            The patch commit ids in order.
        """
        commits = _commit_subjects(candidate, code_base)
        self.assertIsNotNone(commits, "the candidate commit range could not be read")
        assert commits is not None
        patch_commits = [
            sha
            for sha, subject in commits
            if subject.startswith(PATCH_SUBJECT_PREFIX)
        ]
        self.assertEqual(
            len(patch_commits),
            3,
            "the patch commit count differs from the three cumulative patches",
        )
        patch_commits.reverse()
        return patch_commits

    def test_capture_values(self) -> None:
        """The five checks of 9c.3 item 4 hold for the captured pair."""
        phase_base = _require_env(self, "P9_PHASE_BASE", "the Phase 9 phase base")
        code_base = _require_env(self, "P9_CODE_BASE", "the Phase 9 code base")
        self.assertNotEqual(
            phase_base,
            STRATEGY_ROLE_BASE,
            "the Phase 9 phase base equals the strategy role base",
        )
        code, _ = _run_git(
            REPO_ROOT, ["merge-base", "--is-ancestor", STRATEGY_ROLE_BASE, phase_base]
        )
        self.assertEqual(code, 0, "the strategy role base is not an ancestor of the phase base")
        code, out = _run_git(REPO_ROOT, ["show", f"{STRATEGY_ROLE_BASE}:{STRATEGY_REL}"])
        self.assertEqual(code, 0, "the strategy file of the role base could not be read")
        self.assertNotIn(
            "## 9c.",
            out,
            "the strategy file of the role base already holds a 9c heading",
        )
        code, out = _run_git(REPO_ROOT, ["show", f"{phase_base}:{STRATEGY_REL}"])
        self.assertEqual(code, 0, "the strategy file of the phase base could not be read")
        self.assertIn(
            "## 9c. Phase 9",
            out,
            "the strategy file of the phase base holds no 9c heading",
        )
        code, out = _run_git(
            REPO_ROOT, ["diff", "--name-only", f"{STRATEGY_ROLE_BASE}..{phase_base}"]
        )
        self.assertEqual(code, 0, "the role base to phase base diff could not be read")
        for line in out.splitlines():
            path = line.strip()
            if path:
                self.assertTrue(
                    path.startswith("measure/"),
                    f"a non-Measure path differs from the role base: {path}",
                )
        code, _ = _run_git(
            REPO_ROOT,
            ["merge-base", "--is-ancestor", PHASE8_CODE_BASE, code_base],
        )
        self.assertEqual(code, 0, "the Phase 8 code base is not an ancestor of the code base")
        code, out = _run_git(
            REPO_ROOT,
            [
                "diff",
                "--name-only",
                f"{PHASE8_CODE_BASE}..{code_base}",
                "--",
                "apps",
                "packages",
                "services",
                "tests",
                "scripts",
                ROOT_MANIFEST,
                WORKSPACE_FILE,
                LOCK_FILE,
                "turbo.json",
                ".github",
            ],
        )
        self.assertEqual(code, 0, "the Phase 8 to code base product diff could not be read")
        for line in out.splitlines():
            path = line.strip()
            if path:
                self.assertFalse(
                    path in (ROOT_MANIFEST, WORKSPACE_FILE, LOCK_FILE, "turbo.json")
                    or path.startswith(".github/")
                    or path.endswith("tsconfig.json"),
                    f"the master delta holds a root path: {path}",
                )
        record = _load_record(self)
        self.assertEqual(
            record.get("phase_base_sha"),
            phase_base,
            "the record holds another phase base",
        )
        code_base_row = record.get("code_base")
        self.assertIsInstance(code_base_row, dict, "the record holds no code base row")
        assert isinstance(code_base_row, dict)
        self.assertEqual(
            code_base_row.get("commit"),
            code_base,
            "the record holds another code base",
        )

    def test_cand9_chain(self) -> None:
        """The candidate holds three patch commits that apply to the code base."""
        record = _load_record(self)
        candidate = self._candidate()
        code_base = _require_env(self, "P9_CODE_BASE", "the Phase 9 code base")
        candidate_row = record.get("candidate")
        self.assertIsInstance(candidate_row, dict, "the record holds no candidate row")
        assert isinstance(candidate_row, dict)
        self.assertEqual(
            candidate_row.get("base_commit"),
            code_base,
            "the candidate base commit differs from the code base",
        )
        patch_commits = self._patch_commits(candidate, code_base)
        for index, subject in enumerate(PATCH_SUBJECTS):
            actual = _commit_subject(candidate, patch_commits[index])
            self.assertEqual(
                actual,
                subject,
                f"the patch commit {index + 1} holds another subject",
            )
        for index, relative in enumerate(PATCH_RELS):
            text = _require_text(
                self, _track_dir() / relative, f"the patch file {relative}"
            )
            file_paths = _patch_paths(text)
            self.assertTrue(file_paths, f"the patch file holds no path: {relative}")
            commit_paths = _commit_paths(candidate, patch_commits[index])
            self.assertIsNotNone(
                commit_paths, f"the patch commit could not be read: {patch_commits[index]}"
            )
            assert commit_paths is not None
            self.assertEqual(
                file_paths,
                commit_paths,
                f"the patch path set differs from the commit paths: {relative}",
            )
            self.assertTrue(
                self._patch_applies(candidate, patch_commits[index], relative),
                f"the patch does not apply on its parent commit: {relative}",
            )

    def _patch_applies(self, candidate: Path, commit: str, relative: str) -> bool:
        """Check that one patch file applies on the parent of a commit.

        Args:
            candidate: The candidate tree.
            commit: The patch commit id.
            relative: The patch file path relative to the track folder.

        Returns:
            True when the patch applies.
        """
        import tempfile

        patch = _track_dir() / relative
        if not patch.is_file():
            return False
        with tempfile.TemporaryDirectory(prefix="p9-index-") as folder:
            environment = dict(os.environ)
            environment["GIT_INDEX_FILE"] = str(Path(folder) / "index")
            read = subprocess.run(
                ["git", "-C", str(candidate), "read-tree", f"{commit}~1"],
                capture_output=True,
                stdin=subprocess.DEVNULL,
                text=True,
                env=environment,
                timeout=120,
            )
            if read.returncode != 0:
                return False
            apply = subprocess.run(
                ["git", "-C", str(candidate), "apply", "--cached", "--check", str(patch)],
                capture_output=True,
                stdin=subprocess.DEVNULL,
                text=True,
                env=environment,
                timeout=120,
            )
        return apply.returncode == 0

    def test_cand9_clean(self) -> None:
        """The candidate tree holds no tracked change and no edit outside a patch."""
        record = _load_record(self)
        candidate = self._candidate()
        code_base = _require_env(self, "P9_CODE_BASE", "the Phase 9 code base")
        code, out = _run_git(candidate, ["status", "--porcelain", "--untracked-files=no"])
        self.assertEqual(code, 0, "the candidate status could not be read")
        self.assertEqual(out.strip(), "", "the candidate tree holds a tracked change")
        patch_commits = self._patch_commits(candidate, code_base)
        allowed: set[str] = set()
        for relative in PATCH_RELS:
            text = _read_text(_track_dir() / relative)
            if text is not None:
                allowed.update(_patch_paths(text))
        code, out = _run_git(
            candidate,
            ["diff", "--name-only", f"{code_base}..{patch_commits[2]}"],
        )
        self.assertEqual(code, 0, "the patch diff could not be read")
        for line in out.splitlines():
            path = line.strip()
            if path:
                self.assertIn(
                    path,
                    allowed,
                    f"a tracked product edit sits outside a patch: {path}",
                )
        candidate_row = record.get("candidate")
        self.assertIsInstance(candidate_row, dict, "the record holds no candidate row")
        assert isinstance(candidate_row, dict)
        commits = candidate_row.get("task_commits")
        self.assertIsInstance(commits, list, "the record holds no task commit list")
        assert isinstance(commits, list)
        code, out = _run_git(candidate, ["log", "--format=%H", f"{code_base}..HEAD"])
        self.assertEqual(code, 0, "the candidate commit range could not be read")
        range_commits = {line.strip() for line in out.splitlines() if line.strip()}
        for sha in commits:
            if isinstance(sha, str):
                self.assertIn(
                    sha,
                    range_commits,
                    f"the record names a task commit outside the candidate: {sha}",
                )

    def test_install_frozen(self) -> None:
        """The candidate install log holds a frozen install at TypeScript 7.0.2."""
        _path, text = _require_log(self, "P9.0-install-cand")
        _load_record(self)
        self.assertEqual(_labeled_int(text, "FROZEN_EXIT="), 0, "the frozen install exit differs")
        self.assertEqual(
            _version_of(_labeled_line_value(text, "TSC_VERSION=")),
            ROOT_PIN,
            "the install log names another compiler version",
        )
        self.assertEqual(
            _labeled_int(text, "LOCK_UNCHANGED="),
            1,
            "the install log does not hold a frozen lock",
        )
        self.assertNotIn(
            "ERR_PNPM_OUTDATED_LOCKFILE",
            text,
            "the install log holds an outdated lockfile error",
        )

    def test_res_cand(self) -> None:
        """The candidate resolution gate holds no second default compiler."""
        _path, text = _require_log(self, "P9.1-res")
        _load_record(self)
        self.assertEqual(
            _labeled_int(text, "TS_SECOND_DEFAULT="),
            0,
            "the resolution gate holds a second default compiler",
        )

    def test_isolation_pairs(self) -> None:
        """The seven root file snapshots are equal pairs."""
        record = _load_record(self)
        isolation = record.get("isolation")
        self.assertIsInstance(isolation, dict, "the record holds no isolation row")
        assert isinstance(isolation, dict)
        pairs = isolation.get("pairs")
        self.assertIsInstance(pairs, list, "the record holds no isolation pair list")
        assert isinstance(pairs, list)
        names = [row.get("name") for row in pairs if isinstance(row, dict)]
        self.assertEqual(
            sorted(name for name in names if name),
            sorted(name for name, _ in ISOLATION_TREES),
            "the isolation pair names differ from the seven trees of 9c.3",
        )
        for row in pairs:
            if not isinstance(row, dict):
                continue
            self.assertEqual(
                row.get("before"),
                row.get("after"),
                f"the isolation pair differs: {row.get('name')}",
            )
        for name, variable in ISOLATION_TREES:
            value = _env(variable)
            if not value:
                continue
            directory = Path(value)
            if not directory.is_dir():
                continue
            row = next(
                (
                    item
                    for item in pairs
                    if isinstance(item, dict) and item.get("name") == name
                ),
                {},
            )
            self.assertEqual(
                _tree_diff_text(directory),
                row.get("after"),
                f"the root file diff of the {name} tree differs from the snapshot",
            )

    def test_root_pin(self) -> None:
        """Q1: the root pin is 7.0.2 and the two scoped keys are exact."""
        record = _load_record(self)
        candidate = self._candidate()
        workspace_text = _require_text(
            self, candidate / WORKSPACE_FILE, "the candidate workspace file"
        )
        overrides = _overrides(workspace_text)
        self.assertEqual(
            overrides.get("typescript"),
            ROOT_PIN,
            "the workspace override is not the root pin",
        )
        root_text = _require_text(
            self, candidate / ROOT_MANIFEST, "the candidate root manifest"
        )
        root = json.loads(root_text)
        root_dev = root.get("devDependencies")
        self.assertIsInstance(root_dev, dict, "the root manifest holds no dev dependencies")
        assert isinstance(root_dev, dict)
        self.assertEqual(
            root_dev.get("typescript"),
            ROOT_PIN,
            "the root dev dependency is not the root pin",
        )
        for key, value in SCOPED_KEYS.items():
            self.assertEqual(
                overrides.get(key),
                value,
                f"the scoped key {key} holds another value",
            )
        scoped = [key for key in overrides if key.startswith(f"{CONFIG_HOST_SCOPE}>")]
        self.assertEqual(
            len(scoped),
            len(SCOPED_KEYS),
            "the workspace file holds another scoped key",
        )
        switch = record.get("root_switch")
        self.assertIsInstance(switch, dict, "the record holds no root switch row")
        assert isinstance(switch, dict)
        exceptions = switch.get("scoped_exceptions")
        self.assertIsInstance(exceptions, list, "the record holds no scoped exception list")
        assert isinstance(exceptions, list)
        self.assertEqual(
            len(exceptions),
            len(SCOPED_KEYS),
            "the record holds another scoped exception count",
        )
        for row in exceptions:
            if not isinstance(row, dict):
                continue
            text = json.dumps(row)
            for key, value in SCOPED_KEYS.items():
                self.assertIn(key, text, f"a scoped exception names no {key}")
                self.assertIn(value, text, f"a scoped exception holds another {key} value")

    def test_no_blanket_forms(self) -> None:
        """No blanket TypeScript selector, catalog key, or alias named typescript."""
        record = _load_record(self)
        candidate = self._candidate()
        workspace_text = _require_text(
            self, candidate / WORKSPACE_FILE, "the candidate workspace file"
        )
        overrides = _overrides(workspace_text)
        for key, value in overrides.items():
            self.assertFalse(
                value.startswith("npm:"),
                f"the override key {key} holds a registry alias",
            )
            self.assertFalse(
                "typescript@" in value,
                f"the override key {key} holds a typescript selector",
            )
            self.assertNotEqual(
                value,
                "catalog:typescript",
                f"the override key {key} holds the catalog typescript key",
            )
        for relative in [ROOT_MANIFEST] + _manifest_paths(candidate):
            manifest = _manifest(candidate, relative)
            spec = _typescript_spec(manifest)
            if spec is None:
                continue
            self.assertNotEqual(
                spec,
                "catalog:typescript",
                f"the manifest {relative} holds the catalog typescript key",
            )
            self.assertFalse(
                "typescript@" in spec,
                f"the manifest {relative} holds a typescript selector",
            )
            self.assertFalse(
                spec.startswith("npm:"),
                f"the manifest {relative} holds a registry alias named typescript",
            )
            for section in ("dependencies", "devDependencies"):
                block = manifest.get(section)
                if not isinstance(block, dict):
                    continue
                alias = block.get("typescript")
                self.assertNotEqual(
                    alias,
                    ALIAS_PIN,
                    f"the manifest {relative} holds a blanket typescript alias",
                )
        self.assertIsInstance(record.get("root_switch"), dict, "the record holds no root switch row")

    def test_workspace_pins(self) -> None:
        """Q2: every check-types manifest declares 7.0.2 except the config host."""
        record = _load_record(self)
        candidate = self._candidate()
        check_types = _check_types_workspaces(candidate)
        self.assertGreaterEqual(
            len(check_types),
            43,
            "the check-types workspace count is below the 43 workspaces of 9c.1",
        )
        for workspace in check_types:
            manifest = _manifest(candidate, f"{workspace}/package.json")
            self.assertEqual(
                _typescript_spec(manifest),
                ROOT_PIN,
                f"the check-types manifest {workspace} holds another pin",
            )
        others = []
        for relative in _manifest_paths(candidate):
            workspace = str(Path(relative).parent)
            if workspace in check_types:
                continue
            if _typescript_spec(_manifest(candidate, relative)) is None:
                continue
            others.append(workspace)
        self.assertGreaterEqual(
            len(others),
            4,
            "the non-check-types TypeScript manifest count is below the four of 9c.1",
        )
        self.assertIn(
            CONFIG_HOST,
            others,
            "the config host declares no TypeScript dependency",
        )
        for workspace in others:
            expected = CONTROL_PIN if workspace == CONFIG_HOST else ROOT_PIN
            self.assertEqual(
                _typescript_spec(_manifest(candidate, f"{workspace}/package.json")),
                expected,
                f"the manifest {workspace} holds another pin",
            )
        switch = record.get("root_switch")
        self.assertIsInstance(switch, dict, "the record holds no root switch row")
        assert isinstance(switch, dict)
        manifests = switch.get("workspace_manifests")
        self.assertIsInstance(manifests, dict, "the record holds no workspace manifest row")
        assert isinstance(manifests, dict)
        self.assertEqual(
            manifests.get("count"),
            len(check_types) + len(others),
            "the record holds another workspace manifest count",
        )

    def test_resolution_gate(self) -> None:
        """Q3: the resolution gate holds one default compiler per scope."""
        _path, text = _require_log(self, "P9.1-res")
        candidate = self._candidate()
        record = _load_record(self)
        check_types = _check_types_workspaces(candidate)
        self.assertGreaterEqual(
            len(check_types), 43, "the check-types workspace count is below 43"
        )
        self.assertEqual(
            _labeled_int(text, "TS_CHECK_TYPES_WORKSPACES="),
            len(check_types),
            "the resolution gate holds another check-types count",
        )
        self.assertEqual(
            _labeled_int(text, "TS_DEFAULT_MATCH="),
            len(check_types),
            "the resolution gate holds another default match count",
        )
        self.assertEqual(
            _labeled_int(text, "TS_SECOND_DEFAULT="),
            0,
            "the resolution gate holds a second default compiler",
        )
        self.assertEqual(
            _labeled_int(text, "TS_COPY_BELOW_WS="),
            0,
            "the resolution gate holds a 5.x copy below a check-types workspace",
        )
        for workspace in check_types:
            self.assertEqual(
                _resolved_typescript(text, workspace),
                ROOT_PIN,
                f"the resolution gate holds another version for {workspace}",
            )
        self.assertEqual(
            _resolved_typescript(text, CONFIG_HOST),
            CONTROL_PIN,
            "the resolution gate holds another version for the config host",
        )
        for owner in ALIAS_OWNERS:
            self.assertEqual(
                _resolved_alias(text, owner),
                CONTROL_PIN,
                f"the resolution gate holds another alias version for {owner}",
            )
            self.assertEqual(
                _resolved_typescript(text, owner),
                ROOT_PIN,
                f"the resolution gate holds another version for {owner}",
            )
        self.assertIsInstance(record.get("root_switch"), dict, "the record holds no root switch row")

    def test_ci_contract(self) -> None:
        """Q4: the CI file holds the resolution step in both jobs."""
        _path, log = _require_log(self, "P9.1-ci-contract")
        candidate = self._candidate()
        record = _load_record(self)
        text = _require_text(self, candidate / CI_FILE, "the candidate CI file")
        jobs = _ci_steps(text)
        self.assertIn("packages", jobs, "the CI file holds no packages job")
        self.assertIn("affected", jobs, "the CI file holds no affected job")
        for name in ("packages", "affected"):
            steps = jobs[name]
            installs = [step for step in steps if "--frozen-lockfile" in step[2]]
            self.assertTrue(installs, f"the {name} job holds no install step")
            gates = [step for step in steps if RESOLUTION_SCRIPT in step[2]]
            self.assertEqual(
                len(gates),
                1,
                f"the {name} job holds another resolution step count",
            )
            gate = gates[0]
            self.assertLess(
                installs[0][0],
                gate[0],
                f"the {name} resolution step sits before the install step",
            )
            self.assertFalse(gate[3], f"the {name} resolution step is a multi-line block")
            for token in ("&", "|", "$(", "`", ";"):
                self.assertNotIn(
                    token,
                    gate[2],
                    f"the {name} resolution step is not one simple command",
                )
            self.assertTrue(
                gate[2].startswith("node " + RESOLUTION_SCRIPT),
                f"the {name} resolution step holds another command",
            )
        type_gates = [
            step
            for step in jobs["packages"]
            if step[2].strip() == "pnpm turbo run check-types"
        ]
        self.assertEqual(
            len(type_gates),
            1,
            "the packages job holds another check-types type gate",
        )
        packages_gates = [
            step for step in jobs["packages"] if RESOLUTION_SCRIPT in step[2]
        ]
        self.assertLess(
            packages_gates[0][0],
            type_gates[0][0],
            "the resolution step sits after the type gate",
        )
        for name in jobs:
            for step in jobs[name]:
                if RESOLUTION_SCRIPT in step[2]:
                    continue
                self.assertIsNone(
                    re.search(r"(^|\s)tsc\s+(--\S+)?\s", step[2] + " "),
                    f"the {name} job holds a second compiler command: {step[2]}",
                )
        for name in ("packages", "affected"):
            for _number, step_name, run, _multi in jobs[name]:
                if RESOLUTION_SCRIPT in run:
                    continue
                self.assertNotIn(
                    CI_SECRET_MARK,
                    run,
                    f"the {name} job holds a secret reference: {run}",
                )
                self.assertIsNone(
                    CI_PUSH_COMMAND_RE.search(run + " "),
                    f"the {name} job holds a push command: {run}",
                )
                self.assertIsNone(
                    CI_PUSH_NAME_RE.search(step_name),
                    f"the {name} job holds a push step: {step_name}",
                )
        code_base = _require_env(self, "P9_CODE_BASE", "the Phase 9 code base")
        code, diff = _run_git(
            candidate, ["diff", f"{code_base}..HEAD", "--", CI_FILE])
        self.assertEqual(code, 0, "the candidate CI diff could not be read")
        added_names = []
        added_runs = []
        for line in diff.splitlines():
            if not line.startswith("+") or line.startswith("+++"):
                continue
            body = line[1:].strip()
            name_match = re.match(r"^-\s*name:\s*(.+?)\s*$", body)
            if name_match:
                added_names.append(name_match.group(1))
            run_match = re.match(r"^run:\s*(.+?)\s*$", body)
            if run_match:
                added_runs.append(run_match.group(1))
        self.assertEqual(
            added_names,
            [CI_RESOLUTION_NAME, CI_RESOLUTION_NAME],
            "the CI diff holds another added step",
        )
        self.assertEqual(len(added_runs), 2, "the CI diff holds another run count")
        for run in added_runs:
            self.assertTrue(
                run.startswith(CI_RUN_PREFIX),
                f"the CI diff holds another added command: {run}",
            )
        self.assertEqual(
            _labeled_int(log, "CI_STEPS="),
            2,
            "the CI contract gate holds another step count",
        )
        self.assertEqual(
            _labeled_int(log, "CI_TYPE_GATES="),
            1,
            "the CI contract gate holds another type gate count",
        )
        self.assertEqual(
            _ci_step_block_problems(text),
            [],
            "the CI resolution step block holds an extra field",
        )
        self.assertEqual(
            _ci_diff_problems(diff),
            [],
            "the candidate CI diff holds more than the two steps",
        )
        ci_row = record.get("ci")
        self.assertIsInstance(ci_row, dict, "the record holds no CI row")
        assert isinstance(ci_row, dict)
        self.assertEqual(ci_row.get("steps"), 2, "the record holds another CI step count")
        self.assertEqual(ci_row.get("type_gates"), 1, "the record holds another type gate count")

    def test_no_escape(self) -> None:
        """Q9: the candidate diff holds no type escape."""
        record = _load_record(self)
        candidate = self._candidate()
        code_base = _require_env(self, "P9_CODE_BASE", "the Phase 9 code base")
        code, diff = _run_git(candidate, ["diff", f"{code_base}..HEAD"])
        self.assertEqual(code, 0, "the candidate diff could not be read")
        self.assertEqual(
            escape_added(diff),
            [],
            "the candidate diff adds a type escape",
        )
        self.assertEqual(
            _extra_escape_hits(diff),
            [],
            "the candidate diff adds a Phase 9 type escape",
        )
        switch = record.get("root_switch")
        self.assertIsInstance(switch, dict, "the record holds no root switch row")
        assert isinstance(switch, dict)
        self.assertEqual(switch.get("escapes"), [], "the record holds a type escape")

    def test_guard_updated(self) -> None:
        """The security guard pins 7.0.2 and holds the two scoped keys."""
        record = _load_record(self)
        candidate = self._candidate()
        text = _require_text(
            self, candidate / SECURITY_GUARD_FILE, "the candidate security guard"
        )
        pinned = _guard_pins(text)
        self.assertEqual(
            pinned.get("typescript"),
            ROOT_PIN,
            "the security guard pins another typescript version",
        )
        role_text = _require_text(
            self, REPO_ROOT / SECURITY_GUARD_FILE, "the role tree security guard"
        )
        role_pins = _guard_pins(role_text)
        self.assertTrue(role_pins, "the role tree security guard holds no pin")
        for key, value in role_pins.items():
            if key == "typescript":
                continue
            self.assertEqual(
                pinned.get(key),
                value,
                f"the security guard changed another floor: {key}",
            )
        for key, value in SCOPED_KEYS.items():
            self.assertEqual(
                pinned.get(key),
                value,
                f"the security guard holds another scoped value: {key}",
            )
        scoped = [key for key in pinned if key.startswith(f"{CONFIG_HOST_SCOPE}>")]
        self.assertEqual(
            sorted(scoped),
            sorted(SCOPED_KEYS),
            "the security guard holds another scoped key",
        )
        self.assertIsInstance(record.get("root_switch"), dict, "the record holds no root switch row")

    def test_importer_parser(self) -> None:
        """The root importer uses the supported parser, not a TypeScript copy."""
        record = _load_record(self)
        candidate = self._candidate()
        text = _require_text(
            self, candidate / IMPORTER_FILE, "the candidate root importer"
        )
        specifiers = re.findall(
            r"""^\s*import\s+(?:[^'"]*from\s+)?['"]([^'"]+)['"]""",
            text,
            re.M,
        )
        parser_specifiers = [
            value
            for value in specifiers
            if "typescript" in value or value == PARSER_PACKAGE
        ]
        self.assertTrue(parser_specifiers, "the root importer holds no parser import")
        for value in parser_specifiers:
            self.assertEqual(
                value,
                PARSER_PACKAGE,
                f"the root importer imports {value}",
            )
        root = json.loads(
            _require_text(self, candidate / ROOT_MANIFEST, "the candidate root manifest")
        )
        root_dev = root.get("devDependencies")
        self.assertIsInstance(root_dev, dict, "the root manifest holds no dev dependencies")
        assert isinstance(root_dev, dict)
        self.assertIn(PARSER_PACKAGE, root_dev, "the root manifest declares no parser")
        lock_text = _require_text(self, candidate / LOCK_FILE, "the candidate lockfile")
        block = _lock_importer(lock_text, ".")
        specifier = _lock_specifier(block, PARSER_PACKAGE)
        self.assertIsNotNone(specifier, "the lock root importer holds no parser")
        assert specifier is not None
        self.assertEqual(
            root_dev.get(PARSER_PACKAGE),
            specifier,
            "the root manifest parser differs from the lock importer",
        )
        self.assertIsInstance(record.get("root_switch"), dict, "the record holds no root switch row")

    def test_importer_parity(self) -> None:
        """The old helper and the new helper agree on the specifier set."""
        _path, text = _require_log(self, "P9.1-importer-parity")
        candidate = self._candidate()
        record = _load_record(self)
        role = _role_root()
        old_specifiers: set[str] = set()
        new_specifiers: set[str] = set()
        trees = 0
        for relative in PARITY_TREES:
            trees += 1
            old_specifiers |= _import_specifiers(role, relative)
            new_specifiers |= _import_specifiers(candidate, relative)
        self.assertGreaterEqual(trees, 4, "the parity tree count is below the four trees")
        self.assertTrue(old_specifiers, "the old helper holds no specifier")
        self.assertTrue(new_specifiers, "the new helper holds no specifier")
        self.assertEqual(
            old_specifiers,
            new_specifiers,
            "the root importer changed its specifier set",
        )
        self.assertEqual(
            _labeled_int(text, "PARITY_AGREE="),
            1,
            "the parity gate holds no agreement",
        )
        specifiers = _labeled_int(text, "PARITY_SPECIFIERS=")
        self.assertIsNotNone(specifiers, "the parity log holds no specifier count")
        assert specifiers is not None
        self.assertEqual(
            specifiers,
            len(old_specifiers),
            "the parity log holds another specifier count",
        )
        self.assertIsInstance(record.get("root_switch"), dict, "the record holds no root switch row")

    def test_primary_declared(self) -> None:
        """The Primary manifest declares the parser at 0.148.0 in dependencies."""
        record = _load_record(self)
        candidate = self._candidate()
        manifest = _manifest(candidate, PRIMARY_MANIFEST)
        dependencies = manifest.get("dependencies")
        self.assertIsInstance(dependencies, dict, "the Primary manifest holds no dependencies")
        assert isinstance(dependencies, dict)
        self.assertEqual(
            dependencies.get(PARSER_PACKAGE),
            PARSER_VERSION,
            "the Primary manifest holds another parser version",
        )
        dev_dependencies = manifest.get("devDependencies")
        self.assertNotIn(
            PARSER_PACKAGE,
            dev_dependencies if isinstance(dev_dependencies, dict) else {},
            "the Primary manifest holds the parser in dev dependencies",
        )
        lock_text = _require_text(self, candidate / LOCK_FILE, "the candidate lockfile")
        block = _lock_importer(lock_text, f"apps/{PRIMARY_APP}")
        specifier = _lock_specifier(block, PARSER_PACKAGE)
        self.assertEqual(
            specifier,
            PARSER_VERSION,
            "the Primary lock importer holds another parser specifier",
        )
        version = _lock_version(block, PARSER_PACKAGE)
        self.assertEqual(
            version,
            PARSER_VERSION,
            "the Primary lock importer holds another parser version",
        )
        self.assertIsInstance(record.get("root_switch"), dict, "the record holds no root switch row")

    def test_manifest_scope(self) -> None:
        """The switch commit touches only the declared path set."""
        record = _load_record(self)
        candidate = self._candidate()
        candidate_row = record.get("candidate")
        self.assertIsInstance(candidate_row, dict, "the record holds no candidate row")
        assert isinstance(candidate_row, dict)
        commits = candidate_row.get("task_commits")
        self.assertIsInstance(commits, list, "the record holds no task commit list")
        assert isinstance(commits, list)
        switch_commits = []
        for sha in commits:
            if not isinstance(sha, str):
                continue
            subject = _commit_subject(candidate, sha)
            if subject is None:
                continue
            if not subject.startswith(PATCH_SUBJECT_PREFIX):
                switch_commits.append(sha)
        self.assertEqual(
            len(switch_commits),
            1,
            "the candidate holds another switch commit count",
        )
        paths = _commit_paths(candidate, switch_commits[0])
        self.assertIsNotNone(paths, "the switch commit could not be read")
        assert paths is not None
        switch = record.get("root_switch")
        self.assertIsInstance(switch, dict, "the record holds no root switch row")
        assert isinstance(switch, dict)
        already_set = switch.get("already_set_paths")
        self.assertIsInstance(already_set, list, "the record holds no already-set path list")
        assert isinstance(already_set, list)
        allowed = set(DECLARED_SWITCH_PATHS) | {str(path) for path in already_set}
        for relative in _manifest_paths(candidate):
            allowed.add(relative)
        for path in paths:
            self.assertIn(
                path,
                allowed,
                f"the switch commit touches an undeclared path: {path}",
            )
            self.assertFalse(
                path.endswith("tsconfig.json"),
                f"the switch commit touches a tsconfig: {path}",
            )
            self.assertFalse(
                path == "turbo.json",
                "the switch commit touches turbo.json",
            )
            if path.startswith(SOURCE_PATH_PREFIXES) and path.endswith(
                (".ts", ".tsx")
            ):
                self.assertIn(
                    path,
                    (IMPORTER_FILE, IMPORTER_HELPER_FILE),
                    f"the switch commit touches an undeclared source file: {path}",
                )

    def test_escape_free_install(self) -> None:
        """The post-switch install log holds a frozen install at 7.0.2."""
        _path, text = _require_log(self, "P9.1-install")
        _load_record(self)
        self.assertEqual(
            _labeled_int(text, "FROZEN_EXIT="),
            0,
            "the post-switch install exit differs",
        )
        self.assertEqual(
            _version_of(_labeled_line_value(text, "TSC_VERSION=")),
            ROOT_PIN,
            "the post-switch install names another compiler version",
        )
        self.assertEqual(
            _labeled_int(text, "LOCK_UNCHANGED="),
            1,
            "the post-switch install does not hold a frozen lock",
        )

    def test_candidate_typescript_instances(self) -> None:
        """Exactly five TypeScript 5.9.3 copies sit in the candidate."""
        record = _load_record(self)
        candidate = self._candidate()
        owners: list[str] = []
        for relative in _manifest_paths(candidate):
            workspace = str(Path(relative).parent)
            manifest = _manifest(candidate, relative)
            for section in ("dependencies", "devDependencies"):
                block = manifest.get(section)
                if not isinstance(block, dict):
                    continue
                value = block.get(ALIAS_NAME)
                if isinstance(value, str):
                    self.assertEqual(
                        value,
                        ALIAS_PIN,
                        f"the alias owner {workspace} holds another alias pin",
                    )
                    owners.append(workspace)
        self.assertEqual(
            sorted(set(owners)),
            sorted(ALIAS_OWNERS),
            "the candidate holds another alias owner set",
        )
        self.assertEqual(
            _typescript_spec(_manifest(candidate, f"{CONFIG_HOST}/package.json")),
            CONTROL_PIN,
            "the config host holds another pin",
        )
        exceptions = record.get("exceptions")
        self.assertIsInstance(exceptions, list, "the record holds no exception list")
        assert isinstance(exceptions, list)
        self.assertEqual(
            len(exceptions),
            5,
            "the record holds another exception count",
        )
        hosts = 0
        aliases = 0
        for row in exceptions:
            if not isinstance(row, dict):
                continue
            self.assertTrue(
                str(row.get("owner", "")).strip(),
                "an exception holds no owner",
            )
            self.assertTrue(
                str(row.get("proof", "")).strip(),
                "an exception holds no proof",
            )
            self.assertEqual(
                row.get("root_effect"),
                "none",
                "an exception touches the root",
            )
            kind = row.get("kind")
            if kind == "host":
                hosts += 1
                self.assertEqual(
                    row.get("owner"),
                    CONFIG_HOST,
                    "the host exception names another owner",
                )
            elif kind == "alias":
                aliases += 1
                self.assertEqual(
                    row.get("pin"),
                    ALIAS_PIN,
                    "an alias exception holds another pin",
                )
        self.assertEqual(hosts, 1, "the record holds another host exception count")
        self.assertEqual(aliases, 4, "the record holds another alias exception count")

    def test_c1_closed(self) -> None:
        """The four importer TypeError failures left the candidate."""
        _path, control = _require_log(self, "P9.2-C1-ctl")
        _load_record(self)
        _path, candidate = _require_log(self, "P9.2-C1-cand")
        self.assertEqual(
            _failure_keys(control),
            _failure_keys(candidate),
            "the candidate importer failing set differs from the control set",
        )
        for failure in _failure_lines(candidate):
            self.assertNotIn(
                "TypeError",
                failure,
                f"the candidate importer holds a TypeError failure: {failure}",
            )
            self.assertNotIn(
                "Latest",
                failure,
                f"the candidate importer holds a Latest failure: {failure}",
            )
        self.assertGreaterEqual(
            _passed_count(candidate),
            1,
            "the candidate importer suite passes no test",
        )

    def test_c2_closed(self) -> None:
        """The override contract failure left the candidate."""
        _path, control = _require_log(self, "P9.2-C2-ctl")
        _load_record(self)
        _path, candidate = _require_log(self, "P9.2-C2-cand")
        self.assertEqual(
            _failure_keys(control),
            _failure_keys(candidate),
            "the candidate guard failing set differs from the control set",
        )
        for failure in _failure_lines(candidate):
            self.assertNotIn(
                "override contract",
                failure,
                f"the candidate guard holds an override contract failure: {failure}",
            )
        self.assertGreaterEqual(
            _passed_count(candidate),
            1,
            "the candidate guard suite passes no test",
        )

    def test_primary_declaration_proof(self) -> None:
        """The Cloud Build log proves the parser in the standalone output."""
        _path, text = _require_log(self, "P9.2-primary")
        _load_record(self)
        self.assertEqual(
            _labeled_int(text, "PRIMARY_OXC="),
            1,
            "the Primary declaration gate holds no parser declaration",
        )
        self.assertEqual(
            _labeled_int(text, "LOCK_IMPORTER="),
            1,
            "the Primary declaration gate holds no lock importer line",
        )
        _path, text = _require_log(self, "P9.3-primary-cloudbuild")
        self.assertEqual(
            _p9_cloud_labeled_int(text, "STANDALONE_OXC_PKG="),
            1,
            "the standalone output holds no parser package",
        )
        self.assertEqual(
            _p9_cloud_labeled_int(text, "STANDALONE_OXC_LOAD_OK="),
            1,
            "the standalone output holds no loadable parser",
        )
        self.assertEqual(
            _p9_cloud_labeled_int(text, "STANDALONE_SCRATCH_OXC_LOAD_OK="),
            0,
            "the scratch folder holds a loadable parser",
        )

    def test_no_new_history(self) -> None:
        """The C1 and C2 logs are fresh and sit under the Phase 9 raw logs."""
        _path, _text = _require_log(self, "P9.2-C1-ctl")
        _load_record(self)
        for name in ("P9.2-C1-ctl", "P9.2-C1-cand", "P9.2-C2-ctl", "P9.2-C2-cand"):
            path, text = _require_log(self, name)
            self.assertEqual(
                path.parent.name,
                "raw-logs",
                f"the gate log sits outside the raw log folder: {name}",
            )
            tree_dir = _labeled_line_value(text, "TREE_DIR=")
            self.assertIsNotNone(tree_dir, f"the gate log holds no tree directory: {name}")
            start = _labeled_int(text, "START_EPOCH=")
            self.assertIsNotNone(start, f"the gate log holds no start time: {name}")
            assert start is not None
            self.assertEqual(
                _labeled_int(text, "HEAVY_RUN_ACTIVE="),
                1,
                f"the gate log holds no heavy run marker: {name}",
            )
            self.assertEqual(
                _labeled_line_value(text, "HEAVY_PRIORITY="),
                "p2",
                f"the gate log holds another heavy priority: {name}",
            )
            if tree_dir is None:
                continue
            directory = Path(tree_dir)
            if not directory.is_dir():
                continue
            head_time = _head_commit_time(directory)
            if head_time is None:
                continue
            self.assertGreater(
                start,
                head_time,
                f"the gate log is older than the tree head: {name}",
            )


class P9AppTests(unittest.TestCase):
    """P9.3 guards for the 13 app gates."""

    def _record(self) -> dict:
        """Return the Phase 9 record.

        Returns:
            The parsed record.
        """
        return _load_record(self)

    def _types_gate(self, app: str) -> str:
        """Return the gate id of the type gate of an app.

        Args:
            app: The app identifier.

        Returns:
            The gate identifier.
        """
        if app == PRIMARY_APP:
            return "P9.3-primary-types"
        return f"{app}-types"

    def test_app_order(self) -> None:
        """Q5: the app ids and the order equal the recompute, Primary last."""
        record = self._record()
        candidate = _require_dir(self, "P9_CAND_DIR", "the Phase 9 candidate tree")
        apps = _app_dirs(candidate)
        expected = sorted(f"apps/{app}" for app in APP_ORDER)
        self.assertEqual(apps, expected, "the app set differs from the 13 apps of 9c.5")
        rows = record.get("apps")
        self.assertIsInstance(rows, list, "the record holds no app list")
        assert isinstance(rows, list)
        self.assertEqual(len(rows), 13, "the record app count differs from 13")
        ids = [row.get("id") for row in rows if isinstance(row, dict)]
        self.assertEqual(ids, list(APP_ORDER), "the record app order differs from 9c.5")
        self.assertEqual(ids[-1], PRIMARY_APP, "Primary is not the last app")
        self.assertEqual(len(set(ids)), 13, "the record holds a duplicate app id")
        for index, row in enumerate(rows):
            if not isinstance(row, dict):
                continue
            self.assertEqual(
                row.get("dir"),
                f"apps/{row.get('id')}",
                f"the app row {row.get('id')} holds another directory",
            )
            self.assertEqual(
                row.get("order"),
                index + 1,
                f"the app row {row.get('id')} holds another order",
            )
            self.assertIn(
                row.get("result"),
                APP_RESULT_VALUES,
                f"the app row {row.get('id')} holds another result",
            )
            for kind in ("check_types", "tests", "build"):
                kind_row = _app_kind(row, kind)
                self.assertTrue(kind_row, f"the app row {row.get('id')} holds no {kind} row")
                self.assertIn(
                    kind_row.get("result"),
                    KIND_RESULT_VALUES,
                    f"the {kind} row of {row.get('id')} holds another result",
                )
                if kind_row.get("result") == "not-applicable":
                    self.assertTrue(
                        str(kind_row.get("reason", "")).strip(),
                        f"the {kind} row of {row.get('id')} holds no reason",
                    )

    def test_app_type_pass(self) -> None:
        """Q6: every type gate holds zero diagnostics."""
        _path, _text = _require_log(self, "accounts-types")
        record = self._record()
        for app in APP_ORDER:
            row = _app_row(record, app)
            self.assertTrue(row, f"the record holds no app row: {app}")
            kind = _app_kind(row, "check_types")
            if kind.get("result") == "not-applicable":
                continue
            _path, text = _require_log(self, self._types_gate(app))
            self.assertEqual(
                _labeled_int(text, "DIAGNOSTICS="),
                0,
                f"the type gate of {app} holds diagnostics",
            )
            self.assertEqual(
                _labeled_int(text, "EXIT="),
                0,
                f"the type gate of {app} exits non-zero",
            )
            self.assertEqual(
                _version_of(_labeled_line_value(text, "TSC_VERSION=")),
                ROOT_PIN,
                f"the type gate of {app} names another compiler version",
            )

    def test_app_test_pass(self) -> None:
        """Q6: every test gate holds a labeled pass line and a zero exit.

        The candidate failing set is recomputed from the candidate log.
        The allowlist is the baseline file named by the log, and it must
        equal the failing set recomputed from the control log. A widened
        baseline or a new failure fails.
        """
        _path, _text = _require_log(self, "accounts-test")
        record = self._record()
        for app in APP_ORDER:
            row = _app_row(record, app)
            kind = _app_kind(row, "tests")
            if kind.get("result") == "not-applicable":
                continue
            _path, text = _require_log(self, f"{app}-test")
            candidate_failures, allowlist = _recomputed_test_sets(self, app, text)
            if allowlist is None:
                self.assertEqual(
                    sorted(candidate_failures),
                    [],
                    f"the test gate of {app} holds a failure without a baseline",
                )
            self.assertEqual(
                _labeled_int(text, "TESTS_EXIT="),
                0,
                f"the test gate of {app} exits non-zero",
            )
            self.assertGreaterEqual(
                _passed_count(text),
                1,
                f"the test gate of {app} holds no labeled pass line",
            )

    def test_app_build_proof(self) -> None:
        """Q7: every build gate holds the compiler labels and a cold state."""
        _path, _text = _require_log(self, "accounts-build")
        record = self._record()
        for app in APP_ORDER:
            row = _app_row(record, app)
            kind = _app_kind(row, "build")
            if kind.get("result") == "not-applicable":
                continue
            _path, text = _require_log(self, f"{app}-build")
            self.assertEqual(
                _labeled_int(text, "COLD_STATE="),
                1,
                f"the build gate of {app} holds a warm state",
            )
            self.assertEqual(
                _labeled_int(text, "TRACKED_DRIFT="),
                0,
                f"the build gate of {app} holds a tracked drift",
            )
            self.assertEqual(
                _labeled_int(text, "NEXT_ENV_RESTORED="),
                1,
                f"the build gate of {app} holds no restored next-env file",
            )
            self.assertEqual(
                _labeled_line_value(text, "BUILD_TSC_PKG_VERSION="),
                ROOT_PIN,
                f"the build gate of {app} names another compiler version",
            )
            self.assertEqual(
                _resolved_typescript(text, app),
                ROOT_PIN,
                f"the build gate of {app} holds another resolved version",
            )
            if app == MARKETING_APP:
                self.assertEqual(
                    _labeled_int(text, "BUILD_TSC_SPAWNS="),
                    0,
                    "the marketing build holds a compiler spawn",
                )
            self.assertEqual(
                _labeled_int(text, "BUILD_EXIT="),
                0,
                f"the build gate of {app} exits non-zero",
            )
            self.assertEqual(
                _labeled_int(text, "EXIT="),
                0,
                f"the build gate log of {app} exits non-zero",
            )
            self.assertIsNone(
                _FIVE_NINE_RE.search(text),
                f"the build gate of {app} holds a 5.9.x compiler value",
            )
            labels = _version_like_labels(text)
            self.assertTrue(
                labels, f"the build gate of {app} holds no compiler label")
            for label, value in labels:
                self.assertEqual(
                    _version_of(value),
                    ROOT_PIN,
                    f"the build gate of {app} holds another compiler value: {label}",
                )

    def test_primary_types_aside(self) -> None:
        """The Primary type gate holds the aside form labels."""
        _path, text = _require_log(self, "P9.3-primary-types")
        self._record()
        command = _labeled_line_value(text, "CMD=")
        self.assertIsNotNone(command, "the Primary type gate holds no command")
        assert command is not None
        self.assertIsNone(
            re.search(r"\bbuild\b", command),
            f"a local gate log runs a Primary build: {command}",
        )
        self.assertEqual(
            _labeled_int(text, "GENERATED_TYPES_PRESENT="),
            0,
            "the Primary type gate holds a generated type file",
        )
        self.assertEqual(
            _labeled_int(text, "TS2307_COUNT="),
            0,
            "the Primary type gate holds a TS2307 diagnostic",
        )
        self.assertEqual(
            _labeled_int(text, "DIAGNOSTICS="),
            0,
            "the Primary type gate holds diagnostics",
        )
        self.assertEqual(
            _version_of(_labeled_line_value(text, "TSC_VERSION=")),
            ROOT_PIN,
            "the Primary type gate names another compiler version",
        )

    def test_primary_cloud_log(self) -> None:
        """The Cloud Build log holds the candidate commit and the compiler labels."""
        _path, text = _require_log(self, "P9.3-primary-cloudbuild")
        candidate = _require_dir(self, "P9_CAND_DIR", "the Phase 9 candidate tree")
        record = self._record()
        code, head = _run_git(candidate, ["rev-parse", "HEAD"])
        self.assertEqual(code, 0, "the candidate HEAD could not be read")
        source = _p9_cloud_labeled_value(text, "CB_SOURCE_COMMIT=")
        self.assertTrue(
            _p9_source_commit_ok(source, head.strip(), candidate),
            "the Cloud Build log names another source commit",
        )
        self.assertEqual(
            _p9_cloud_labeled_int(text, "CB_DONE="),
            1,
            "the Cloud Build log holds no finished build",
        )
        self.assertEqual(
            _version_of(_p9_cloud_labeled_value(text, "TSC_VERSION=")),
            ROOT_PIN,
            "the Cloud Build log names another compiler version",
        )
        self.assertIsNone(
            _FIVE_NINE_RE.search(text),
            "the Cloud Build log holds a 5.9.x compiler value",
        )
        pkg_version = _p9_cloud_labeled_value(text, "BUILD_TSC_PKG_VERSION=")
        spawns = _p9_cloud_labeled_int(text, "BUILD_TSC_SPAWNS=")
        buildinfo = _p9_cloud_labeled_value(text, "BUILD_BUILDINFO_VERSION=")
        if pkg_version != ROOT_PIN:
            self.assertEqual(
                spawns,
                0,
                "the Cloud Build log names another build compiler version",
            )
            self.assertEqual(
                buildinfo,
                ROOT_PIN,
                "the Cloud Build log names another build info version",
            )
            self.assertIn(
                "Finished TypeScript",
                text,
                "the Cloud Build never finishes type checking",
            )
        self.assertEqual(
            _p9_cloud_labeled_value(text, f"RESOLVED_{PARSER_PACKAGE}_{PRIMARY_APP}="),
            PARSER_VERSION,
            "the Cloud Build log holds another parser version",
        )
        build_id = _p9_cloud_labeled_value(text, "CB_BUILD_ID=")
        self.assertTrue(build_id, "the Cloud Build log holds no build id")
        self.assertEqual(_deploy_hits(text), [], "the Cloud Build log holds a deploy command")

    def test_no_cloud_before_pm(self) -> None:
        """No gate log, script, or record holds a cloud or push command."""
        record = self._record()
        evidence = _require_evidence_dir(self)
        self.assertEqual(
            _deploy_hits(_strip_request_block(json.dumps(record, indent=2))),
            [],
            "the Phase 9 record holds a cloud or push command",
        )
        for folder in ("scripts", "raw-logs"):
            directory = evidence / folder
            if not directory.is_dir():
                continue
            for path in sorted(directory.rglob("*")):
                if not path.is_file():
                    continue
                text = _read_text(path)
                if text is None:
                    continue
                self.assertEqual(
                    _deploy_hits(_strip_request_block(text)),
                    [],
                    f"a Phase 9 {folder} file holds a cloud or push command: {path.name}",
                )


class P9DocsTests(unittest.TestCase):
    """P9.4 guards for the operator documents and the generated facts."""

    def _tech_stack_text(self) -> str:
        """Return the tech-stack document text.

        Returns:
            The document text.
        """
        return _require_text(
            self, _role_root() / "measure" / "tech-stack.md", "the tech-stack document"
        )

    def _operator_notes_text(self) -> str:
        """Return the operator notes text.

        Returns:
            The document text.
        """
        return _require_text(
            self, _evidence_dir() / "operator-notes.md", "the operator notes"
        )

    def test_tech_stack(self) -> None:
        """The tech-stack document names the compiler, the exceptions, and the rollback."""
        _load_record(self)
        text = self._tech_stack_text()
        self.assertIn("TypeScript 7.0.2", text, "the tech-stack document names no compiler")
        self.assertIn("native CLI", text, "the tech-stack document names no native CLI")
        self.assertIn(CONFIG_HOST, text, "the tech-stack document names no config host")
        for owner in ALIAS_OWNERS:
            self.assertIn(
                owner,
                text,
                f"the tech-stack document names no alias owner: {owner}",
            )
        commands = re.findall(r"git revert[^\n]*", text)
        self.assertEqual(
            len(commands),
            1,
            "the tech-stack document holds another rollback command count",
        )
        self.assertIn("--frozen-lockfile", commands[0], "the rollback command installs nothing")

    def test_operator_notes(self) -> None:
        """The operator notes name the facts, the gate, and the rollback path."""
        _load_record(self)
        text = self._operator_notes_text()
        self.assertIn("TypeScript 7.0.2", text, "the operator notes name no compiler")
        self.assertIn(RESOLUTION_SCRIPT, text, "the operator notes name no CI gate")
        self.assertIn(ROOT_MANIFEST, text, "the operator notes name no root manifest")
        self.assertIn(WORKSPACE_FILE, text, "the operator notes name no workspace file")
        self.assertIn(
            f"evidence/phase9/raw-logs/{ROLLBACK_LOG}",
            text,
            "the operator notes name no rollback evidence path",
        )
        for owner in ALIAS_OWNERS:
            self.assertIn(
                owner,
                text,
                f"the operator notes name no alias owner: {owner}",
            )

    def test_docs_claims(self) -> None:
        """No document claims three CI runs or a deployed switch."""
        record = _load_record(self)
        texts = {
            "measure/tech-stack.md": self._tech_stack_text(),
            "evidence/phase9/operator-notes.md": self._operator_notes_text(),
        }
        for name, text in texts.items():
            self.assertNotIn(
                CI_OBSERVED_CLAIM,
                text,
                f"a document claims three CI runs: {name}",
            )
            _assert_no_ci_run_claim(self, text, name)
            for line in text.splitlines():
                lowered = line.lower()
                if not any(word in lowered for word in SWITCH_WORDS):
                    continue
                for word in DEPLOY_CLAIM_WORDS:
                    self.assertNotIn(
                        word,
                        lowered,
                        f"a document claims a deployed switch: {name}: {line.strip()}",
                    )
        ci_row = record.get("ci")
        self.assertIsInstance(ci_row, dict, "the record holds no CI row")
        assert isinstance(ci_row, dict)
        observed = ci_row.get("observed_runs")
        self.assertIsInstance(observed, int, "the record holds no CI run count")
        assert isinstance(observed, int)
        if observed == 0:
            self.assertEqual(
                ci_row.get("owner"),
                "pm",
                "the record holds no owner for the missing CI runs",
            )
            self.assertTrue(
                str(ci_row.get("reason", "")).strip(),
                "the record holds no reason for the missing CI runs",
            )

    def test_generate_clean(self) -> None:
        """The generate gate exits zero and leaves no stale generated file."""
        _path, text = _require_log(self, "P9.4-generate")
        record = _load_record(self)
        self.assertEqual(
            _labeled_int(text, "GENERATE_EXIT="),
            0,
            "the generate gate exits non-zero",
        )
        role = _role_root()
        code, out = _run_git(role, ["status", "--porcelain", "--", "measure/generated"])
        self.assertEqual(code, 0, "the generated folder status could not be read")
        if out.strip():
            docs = record.get("docs")
            self.assertIsInstance(docs, dict, "the record holds no docs row")
            assert isinstance(docs, dict)
            commit = docs.get("generated_commit")
            self.assertTrue(
                isinstance(commit, str) and commit.strip(),
                "the generated folder holds an uncommitted change",
            )
            paths = _commit_paths(role, commit.strip())
            self.assertIsNotNone(paths, "the generated commit could not be read")
            assert paths is not None
            self.assertTrue(
                any(path.startswith("measure/generated/") for path in paths),
                "the generated commit touches no generated file",
            )

    def test_doctor_green(self) -> None:
        """The doctor gate exits zero and holds no known drift line."""
        _path, text = _require_log(self, "P9.4-doctor")
        _load_record(self)
        self.assertEqual(
            _labeled_int(text, "DOCTOR_EXIT="),
            0,
            "the doctor gate exits non-zero",
        )
        self.assertIsNotNone(
            _labeled_line_value(text, "DOCTOR:"),
            "the doctor log holds no doctor line",
        )
        self.assertNotIn(
            "known drift",
            text,
            "the doctor log holds a known drift line",
        )

    def test_architecture_pin(self) -> None:
        """The architecture check holds a verdict and no analysis error."""
        _path, text = _require_log(self, "P9.4-doctor")
        _load_record(self)
        verdict = _labeled_line_value(text, "ARCHITECTURE:")
        self.assertIsNotNone(verdict, "the doctor log holds no architecture verdict")
        exit_code = _labeled_int(text, "ARCHITECTURE_EXIT=")
        self.assertIsNotNone(exit_code, "the doctor log holds no architecture exit")
        assert exit_code is not None
        self.assertEqual(
            _labeled_int(text, "ANALYSIS_ERRORS="),
            0,
            "the architecture check holds an analysis error",
        )
        self.assertEqual(
            _labeled_line_value(text, "BE_P6_3="),
            "PASS",
            "the BE-P6-3 route test does not pass plain",
        )
        if exit_code == 1:
            self.assertTrue(
                "boundary" in str(verdict).lower(),
                "the architecture exit of one holds no boundary verdict",
            )


class P9AggregateTests(unittest.TestCase):
    """P9.5 guards for the aggregate gates and the rollback."""

    def _aggregate_row(self, record: dict, kind: str) -> dict:
        """Return one aggregate row of the record.

        Args:
            record: The Phase 9 record.
            kind: The aggregate kind name.

        Returns:
            The aggregate row, or an empty object when it is absent.
        """
        aggregate = record.get("aggregate")
        if not isinstance(aggregate, dict):
            return {}
        value = aggregate.get(kind)
        return value if isinstance(value, dict) else {}

    def test_aggregate_sets(self) -> None:
        """The recomputed task set of each aggregate equals the recorded set."""
        record = _load_record(self)
        candidate = _require_dir(self, "P9_CAND_DIR", "the Phase 9 candidate tree")
        turbo_text = _require_text(
            self, candidate / "turbo.json", "the candidate turbo file"
        )
        turbo = json.loads(turbo_text)
        tasks = turbo.get("tasks")
        self.assertIsInstance(tasks, dict, "the turbo file holds no task map")
        assert isinstance(tasks, dict)
        for kind, task in (
            ("lint", "lint"),
            ("types", "check-types"),
            ("test", "test"),
            ("build", "build"),
        ):
            self.assertIn(task, tasks, f"the turbo file holds no {task} task")
            expected = _script_workspaces(candidate, task)
            self.assertTrue(expected, f"no workspace declares the {task} script")
            row = self._aggregate_row(record, kind)
            self.assertTrue(row, f"the record holds no {kind} aggregate row")
            recorded = row.get("tasks")
            self.assertIsInstance(recorded, list, f"the {kind} row holds no task list")
            assert isinstance(recorded, list)
            self.assertEqual(
                sorted(recorded),
                expected,
                f"the {kind} aggregate set differs from the recomputed set",
            )

    def test_aggregate_compare(self) -> None:
        """Q8: the candidate failing set is a subset of the control set."""
        _path, control = _require_log(self, "P9.5-lint-ctl")
        _path, candidate = _require_log(self, "P9.5-lint-cand")
        record = _load_record(self)
        for kind, log_prefix in (
            ("lint", "P9.5-lint"),
            ("types", "P9.5-types"),
            ("test", "P9.5-test"),
            ("build", "P9.5-build"),
        ):
            row = self._aggregate_row(record, kind)
            self.assertTrue(row, f"the record holds no {kind} aggregate row")
            _path, control = _require_log(self, f"{log_prefix}-ctl")
            _path, candidate = _require_log(self, f"{log_prefix}-cand")
            control_failures = _failure_keys(control)
            candidate_failures = _failure_keys(candidate)
            if kind == "test":
                self.assertGreaterEqual(
                    len(control_failures),
                    1,
                    "the control test gate holds no known-red baseline failure",
                )
            extra = sorted(candidate_failures - control_failures)
            self.assertEqual(
                extra,
                [],
                f"the {kind} candidate holds a failure outside the control set",
            )

    def test_aggregate_labels(self) -> None:
        """Each aggregate log holds its version, its task count, and its exit.

        A candidate log names TypeScript 7.0.2 and holds no 5.9.x value.
        A control log names TypeScript 5.9.3. A non-zero exit fails unless
        the test failing set of the candidate is covered by the non-empty
        control failing set.
        """
        _path, _text = _require_log(self, "P9.5-lint-ctl")
        _load_record(self)
        for kind, log_prefix, exit_label in (
            ("lint", "P9.5-lint", "LINT_EXIT="),
            ("types", "P9.5-types", "TYPES_EXIT="),
            ("test", "P9.5-test", "TEST_EXIT="),
            ("build", "P9.5-build", "BUILD_EXIT="),
        ):
            for suffix in ("ctl", "cand"):
                name = f"{log_prefix}-{suffix}"
                _path, text = _require_log(self, name)
                expected = CONTROL_PIN if suffix == "ctl" else ROOT_PIN
                self.assertEqual(
                    _version_of(_labeled_line_value(text, "TSC_VERSION=")),
                    expected,
                    f"the {kind} log names another compiler version: {name}",
                )
                if suffix == "cand":
                    self.assertIsNone(
                        _FIVE_NINE_RE.search(text),
                        f"the {kind} log holds a 5.9.x compiler value: {name}",
                    )
                tasks = _labeled_int(text, "TASKS=")
                self.assertIsNotNone(tasks, f"the {kind} log holds no task count: {name}")
                assert tasks is not None
                self.assertGreater(tasks, 0, f"the {kind} log holds no task: {name}")
                exit_code = _labeled_int(text, exit_label)
                self.assertIsNotNone(
                    exit_code,
                    f"the {kind} log holds no exit label: {name}",
                )
                assert exit_code is not None
                if kind == "types":
                    self.assertEqual(
                        _labeled_int(text, "DIAGNOSTICS="),
                        0,
                        f"the {kind} log holds diagnostics: {name}",
                    )
                if exit_code != 0:
                    _path, control_text = _require_log(self, f"{log_prefix}-ctl")
                    _path, candidate_text = _require_log(self, f"{log_prefix}-cand")
                    control_failures = _failure_keys(control_text)
                    candidate_failures = _failure_keys(candidate_text)
                    self.assertTrue(
                        control_failures,
                        f"the {kind} control holds no named failure: {name}",
                    )
                    self.assertEqual(
                        sorted(candidate_failures - control_failures),
                        [],
                        f"the {kind} candidate holds a failure outside the control set",
                    )

    def test_no_primary_build(self) -> None:
        """No local build log builds Primary Advantage."""
        _path, _text = _require_log(self, "P9.5-build-ctl")
        record = _load_record(self)
        for name in ("P9.5-build-ctl", "P9.5-build-cand"):
            _path, text = _require_log(self, name)
            command = _labeled_line_value(text, "CMD=")
            self.assertIsNotNone(command, f"the build log holds no command: {name}")
            assert command is not None
            self.assertIn(
                "!primary-advantage",
                command,
                f"the build log names no Primary exclusion: {name}",
            )
        logs = _evidence_dir() / "raw-logs"
        if logs.is_dir():
            for path in sorted(logs.rglob("*.log")):
                text = _read_text(path)
                if text is None:
                    continue
                command = _labeled_line_value(text, "CMD=")
                if command is None:
                    continue
                if "primary-advantage" not in command:
                    continue
                self.assertNotIn(
                    "build",
                    command,
                    f"a local gate log runs a Primary build: {path.name}",
                )
        row = _app_row(record, PRIMARY_APP)
        build = _app_kind(row, "build")
        self.assertEqual(
            build.get("result"),
            "not-applicable",
            "the Primary app holds a local build entry",
        )
        self.assertTrue(
            str(build.get("reason", "")).strip(),
            "the Primary app holds no build reason",
        )

    def test_rollback(self) -> None:
        """Q12: the rollback restores the phase base pin, regenerates the lock, and gates one app."""
        _path, text = _require_log(self, "P9.5-rollback")
        record = _load_record(self)
        phase_base = _require_env(self, "P9_PHASE_BASE", "the Phase 9 phase base")
        code, workspace_text = _run_git(
            REPO_ROOT, ["show", f"{phase_base}:{WORKSPACE_FILE}"]
        )
        self.assertEqual(code, 0, "the phase base workspace file could not be read")
        pin = _overrides(workspace_text).get("typescript")
        self.assertEqual(
            pin, CONTROL_PIN, "the phase base override is not the control pin"
        )
        code, root_text = _run_git(
            REPO_ROOT, ["show", f"{phase_base}:{ROOT_MANIFEST}"]
        )
        self.assertEqual(code, 0, "the phase base root manifest could not be read")
        root_manifest = json.loads(root_text)
        root_dev = root_manifest.get("devDependencies")
        self.assertIsInstance(
            root_dev, dict, "the phase base root manifest holds no dev dependencies"
        )
        assert isinstance(root_dev, dict)
        root_spec = root_dev.get("typescript")
        self.assertTrue(
            root_spec, "the phase base root manifest holds no TypeScript spec"
        )
        commit = _labeled_line_value(text, "ROLLBACK_COMMIT=")
        self.assertTrue(commit, "the rollback log holds no rollback commit")
        self.assertEqual(
            _labeled_int(text, "LOCK_REGENERATE_EXIT="),
            0,
            "the rollback log holds no lockfile regeneration",
        )
        self.assertEqual(
            _labeled_int(text, "FROZEN_EXIT="),
            0,
            "the rollback log holds no frozen install",
        )
        self.assertEqual(
            _version_of(_labeled_line_value(text, "TSC_VERSION=")),
            CONTROL_PIN,
            "the rollback log names another compiler version",
        )
        self.assertEqual(
            _labeled_line_value(text, "RESOLVED_typescript="),
            CONTROL_PIN,
            "the rollback log resolves another compiler version",
        )
        self.assertEqual(
            _labeled_int(text, "APP_GATE_EXIT="),
            0,
            "the rollback log holds no app gate",
        )
        expected = (
            ("ROLLBACK_COMMIT=", commit),
            ("PIN_RESTORE_TS=", pin),
            ("PIN_RESTORE_ROOT=", root_spec),
            ("LOCK_REGENERATE_EXIT=", "0"),
            ("FROZEN_EXIT=", "0"),
            ("TSC_VERSION=", f"Version {CONTROL_PIN}"),
            ("RESOLVED_typescript=", CONTROL_PIN),
            ("APP_GATE_EXIT=", "0"),
        )
        lines = text.splitlines()
        positions: list[int] = []
        for label, wanted in expected:
            index = next(
                (
                    number
                    for number, line in enumerate(lines)
                    if line.strip().startswith(label)
                ),
                None,
            )
            self.assertIsNotNone(index, f"the rollback log holds no {label} line")
            assert index is not None
            value = lines[index].strip()[len(label):].strip()
            if label == "TSC_VERSION=":
                value = _version_of(value) or ""
                wanted = _version_of(str(wanted)) or ""
            self.assertEqual(value, wanted, f"the rollback log holds another {label} value")
            positions.append(index)
        self.assertEqual(
            positions,
            sorted(positions),
            "the rollback log holds the pin restore and the lockfile steps out of order",
        )
        rollback = record.get("rollback")
        self.assertIsInstance(rollback, dict, "the record holds no rollback row")
        assert isinstance(rollback, dict)
        self.assertEqual(
            rollback.get("commit"),
            commit,
            "the record holds another rollback commit",
        )
        command = str(rollback.get("command", ""))
        for token in ("git revert", CONTROL_PIN, "--frozen-lockfile"):
            self.assertIn(
                token,
                command,
                f"the record rollback command holds no {token}",
            )

    def test_closeout_earlier_commands(self) -> None:
        """The earlier closeout commands hold their recorded exits."""
        _path, text = _require_log(self, "P9.5-closeout-earlier")
        _load_record(self)
        self.assertEqual(
            _labeled_int(text, "PHASE5_EXIT="),
            0,
            "the Phase 5 closeout command exits non-zero",
        )
        self.assertEqual(
            _labeled_int(text, "PHASE7_EXIT="),
            0,
            "the Phase 7 closeout command exits non-zero",
        )
        self.assertEqual(
            _labeled_int(text, "PHASE6_EXIT="),
            1,
            "the Phase 6 closeout command exits with another code",
        )
        failures = _labeled_int(text, "PHASE6_FAILURES=")
        self.assertEqual(
            failures,
            2,
            "the Phase 6 closeout command holds another failure count",
        )
        names = _labeled_values(text, "PHASE6_FAILURE=")
        self.assertEqual(
            len(names),
            2,
            "the Phase 6 closeout command holds another failure name count",
        )


class P9PhaseTests(unittest.TestCase):
    """P9.6 guards for the final acceptance."""

    def test_closeout_steps(self) -> None:
        """Each step of 9c.8 holds a log, an exit, and a label."""
        closeout = _load_closeout(self)
        for step in CLOSEOUT_STEPS:
            row = closeout.get(step)
            self.assertIsInstance(row, dict, f"the closeout holds no step: {step}")
            assert isinstance(row, dict)
            self.assertTrue(
                str(row.get("log", "")).strip(),
                f"the closeout step holds no log: {step}",
            )
            self.assertIsInstance(
                row.get("exit"),
                int,
                f"the closeout step holds no exit: {step}",
            )
            self.assertTrue(
                str(row.get("label", "")).strip(),
                f"the closeout step holds no label: {step}",
            )

    def test_closeout_module(self) -> None:
        """The first run fails only this test, and the rerun passes all tests.

        The step 5 test reads a recorded log of its own module, so the first
        run cannot show this test as ok. The first recorded log shows
        exactly one non-ok test: this one, with ``FAILED (failures=1)`` and
        ``EXIT=1``. The rerun log shows every test ok, ``OK``, and
        ``EXIT=0``. The live run that makes the rerun log cannot read it,
        so only that run, marked by ``P9_CLOSEOUT_RERUN=1`` and the same
        value in its recorded ``CMD=`` line, may find it missing.
        """
        evidence = _evidence_dir()
        if _env(CLOSEOUT_RERUN_ENV) == "1":
            rerun_path = evidence / "raw-logs" / "P9-closeout-phase9-module-rerun.log"
            rerun_text = _read_text(rerun_path)
            if rerun_text is None:
                return
            self._rerun_problems(rerun_text, None)
            return
        closeout = _load_closeout(self)
        step = closeout.get("step5_phase9_module", {})
        self.assertIsInstance(step, dict, "the step 5 entry is missing")
        assert isinstance(step, dict)
        script_text = _require_text(
            self,
            evidence / "scripts" / str(step.get("script", "")),
            "the step 5 command script",
        )
        chunks = re.split(r";|&&|\|\||\n", script_text)
        module_commands = [
            chunk.strip()
            for chunk in chunks
            if "python3" in chunk.split() and "unittest" in chunk.split()
        ]
        self.assertTrue(module_commands, "the step 5 script runs no module command")
        first_text = _require_text(
            self,
            evidence / "raw-logs" / str(step.get("first_log", "")),
            "the step 5 first log",
        )
        module_names = _module_test_names()
        self.assertIn(CLOSEOUT_SELF, module_names, "this module holds no step 5 test")
        total = _unittest_total(first_text)
        self.assertEqual(
            total,
            len(module_names),
            "the first log total differs from this module count",
        )
        results = _result_lines(first_text)
        missing = [name for name in module_names if name not in results]
        self.assertEqual(missing, [], f"the first log ran no {missing[0]}" if missing else "")
        extra = sorted(set(results) - set(module_names))
        self.assertEqual(extra, [], f"the first log ran an unknown test: {extra[0]}" if extra else "")
        not_ok = {name: status for name, status in results.items() if status != "ok"}
        self.assertEqual(
            not_ok,
            {CLOSEOUT_SELF: "FAIL"},
            f"the first log non-ok set differs: {sorted(not_ok)}",
        )
        for name, status in results.items():
            self.assertNotIn("skip", status.lower(), f"the first log skips {name}")
        self.assertNotRegex(
            first_text,
            r"(?m)^Ran \d+ tests.*skipped",
            "the first log has a skipped part",
        )
        self.assertTrue(
            _failed_once(first_text),
            "the first log does not end in FAILED (failures=1)",
        )
        self.assertEqual(_labeled_int(first_text, "EXIT="), 1, "the first log exit differs")
        rerun_text = _require_text(
            self,
            evidence / "raw-logs" / str(step.get("rerun_log", "")),
            "the step 5 rerun log",
        )
        self._rerun_problems(rerun_text, _labeled_int(first_text, "START_EPOCH="))

    def _rerun_problems(self, rerun_text: str, first_start: int | None) -> None:
        """Fail when the step 5 rerun log is not a passing run of all tests.

        Args:
            rerun_text: The rerun log text.
            first_start: The ``START_EPOCH=`` of the first log, or None.
        """
        module_names = _module_test_names()
        self.assertIn(CLOSEOUT_SELF, module_names, "this module holds no step 5 test")
        total = _unittest_total(rerun_text)
        self.assertEqual(
            total,
            len(module_names),
            "the rerun log total differs from this module count",
        )
        results = _result_lines(rerun_text)
        missing = [name for name in module_names if name not in results]
        self.assertEqual(missing, [], f"the rerun log ran no {missing[0]}" if missing else "")
        extra = sorted(set(results) - set(module_names))
        self.assertEqual(extra, [], f"the rerun log ran an unknown test: {extra[0]}" if extra else "")
        for name in module_names:
            self.assertEqual(
                results[name],
                "ok",
                f"the rerun log shows {name} as {results[name]}",
            )
            self.assertNotIn(
                "skip",
                str(results[name]).lower(),
                f"the rerun log skips {name}",
            )
        self.assertNotRegex(
            rerun_text,
            r"(?m)^Ran \d+ tests.*skipped",
            "the rerun log has a skipped part",
        )
        self.assertTrue(_final_ok(rerun_text), "the rerun log result is not OK")
        self.assertEqual(_labeled_int(rerun_text, "EXIT="), 0, "the rerun log exit differs")
        command = _labeled_line_value(rerun_text, "CMD=")
        self.assertIsNotNone(command, "the rerun log has no CMD label")
        assert command is not None
        self.assertIn(
            f"{CLOSEOUT_RERUN_ENV}=1",
            command,
            "the rerun log CMD line names no marked rerun",
        )
        rerun_start = _labeled_int(rerun_text, "START_EPOCH=")
        self.assertIsNotNone(rerun_start, "the rerun log has no START_EPOCH label")
        if first_start is not None and rerun_start is not None:
            self.assertGreater(
                rerun_start,
                first_start,
                "the rerun log is older than the first log",
            )

    def test_final_record(self) -> None:
        """The record holds every closed set and every finding owner.

        The recorded app sets are recomputed: each candidate failing set
        comes from its candidate log and each allowlist from its control
        log, and a named allowlist without its control log fails. The
        recorded CI run count equals the distinct valid CI run result
        count, and the recorded resolution counts equal the resolution
        log. A document claim of CI runs in any wording fails without
        evidence.
        """
        record = _load_record(self)
        self.assertEqual(
            record.get("schema_version"),
            SCHEMA_VERSION,
            "the record holds another schema version",
        )
        for key in (
            "phase_base_sha",
            "code_base",
            "candidate",
            "root_switch",
            "exceptions",
            "ci",
            "apps",
            "aggregate",
            "docs",
            "rollback",
            "findings_closed",
            "gates",
            "verdict",
        ):
            self.assertIn(key, record, f"the record holds no {key} row")
        exceptions = record.get("exceptions")
        assert isinstance(exceptions, list)
        for row in exceptions:
            if not isinstance(row, dict):
                continue
            self.assertTrue(
                str(row.get("owner", "")).strip(),
                "an exception holds no owner",
            )
            self.assertTrue(
                str(row.get("proof", "")).strip(),
                "an exception holds no proof",
            )
        for owner in _app_row_owners(record):
            self.assertIn(owner, FINDING_OWNERS, f"a finding holds another owner: {owner}")
        apps = record.get("apps")
        self.assertIsInstance(apps, list, "the record holds no app list")
        assert isinstance(apps, list)
        for row in apps:
            if not isinstance(row, dict):
                continue
            app_id = str(row.get("id", ""))
            kind = _app_kind(row, "tests")
            if kind.get("result") == "not-applicable":
                continue
            _path, text = _require_log(self, f"{app_id}-test")
            candidate_failures, allowlist = _recomputed_test_sets(
                self, app_id, text)
            baseline = row.get("baseline")
            if isinstance(baseline, str) and baseline.strip().lower() != "none":
                self.assertIsNotNone(
                    allowlist, f"the app row {app_id} names a baseline with no file")
                self.assertEqual(
                    kind.get("result"),
                    "baseline-equal",
                    f"the app row {app_id} holds another result",
                )
            else:
                self.assertEqual(
                    sorted(candidate_failures),
                    [],
                    f"the app row {app_id} holds a failure without a baseline",
                )
        ci_row = record.get("ci")
        self.assertIsInstance(ci_row, dict, "the record holds no CI row")
        assert isinstance(ci_row, dict)
        for path in _ci_run_evidence():
            self.assertTrue(
                _ci_run_is_valid(path),
                f"a CI run evidence file holds no run result: {path.name}",
            )
        self.assertEqual(
            ci_row.get("observed_runs"),
            len(_valid_ci_runs()),
            "the record holds another CI run count",
        )
        _path, res_text = _require_log(self, "P9.1-res")
        resolution = record.get("root_switch", {}).get("resolution", {})
        self.assertIsInstance(resolution, dict, "the record holds no resolution row")
        assert isinstance(resolution, dict)
        for label, key in (
            ("TS_CHECK_TYPES_WORKSPACES=", "ts_check_types_workspaces"),
            ("TS_DEFAULT_MATCH=", "ts_default_match"),
            ("TS_SECOND_DEFAULT=", "ts_second_default"),
            ("TS_COPY_BELOW_WS=", "ts_copy_below_ws"),
        ):
            self.assertEqual(
                resolution.get(key),
                _labeled_int(res_text, label),
                f"the record holds another resolution value: {key}",
            )
        role = _role_root()
        tech_text = _read_text(role / "measure" / "tech-stack.md")
        notes_text = _read_text(_evidence_dir() / "operator-notes.md")
        for relative, doc_text in (
            ("measure/tech-stack.md", tech_text),
            ("evidence/phase9/operator-notes.md", notes_text),
        ):
            if doc_text is not None:
                _assert_no_ci_run_claim(self, doc_text, relative)
        expected = "findings" if self._open_findings(record) else "clean"
        verdict = record.get("verdict")
        self.assertIsInstance(verdict, dict, "the record holds no verdict row")
        assert isinstance(verdict, dict)
        self.assertEqual(
            verdict.get("status"),
            expected,
            "the verdict status differs from the recompute",
        )

    def _open_findings(self, record: dict) -> list[str]:
        """Return the names of the open items of the record.

        Args:
            record: The Phase 9 record.

        Returns:
            The open item names.
        """
        open_items: list[str] = []
        apps = record.get("apps")
        if isinstance(apps, list):
            for row in apps:
                if not isinstance(row, dict):
                    continue
                if isinstance(row.get("finding"), dict):
                    open_items.append(str(row.get("id")))
        for finding in _review_findings(record):
            open_items.append(str(finding.get("id", "review")))
        return open_items

    def test_findings_closed(self) -> None:
        """Q13: every closed finding names its closure, its gate, and its residual."""
        record = _load_record(self)
        for finding_id in ("F2", "C1", "C2", "F4", "F5"):
            row = _named_finding(record, finding_id)
            self.assertTrue(row, f"the record holds no closed finding: {finding_id}")
            for key in ("closure", "gate", "residual"):
                self.assertIn(key, row, f"the finding {finding_id} holds no {key}")
                self.assertTrue(
                    str(row.get(key, "")).strip(),
                    f"the finding {finding_id} holds an empty {key}",
                )
        c1 = _named_finding(record, "C1")
        c2 = _named_finding(record, "C2")
        self.assertIn(
            "equal", str(c1.get("closure", "")).lower(), "the C1 closure holds no equality"
        )
        self.assertIn(
            "equal", str(c2.get("closure", "")).lower(), "the C2 closure holds no equality"
        )

    def test_hash_free(self) -> None:
        """No Phase 9 evidence file names a hash field."""
        evidence = _require_evidence_dir(self)
        for path in sorted(evidence.rglob("*.json")):
            text = _read_text(path)
            if text is None:
                continue
            for name in FORBIDDEN_KEY_NAMES:
                self.assertNotIn(
                    f'"{name}"',
                    text,
                    f"a Phase 9 evidence file holds a hash field: {path.name}",
                )

    def test_no_open_high(self) -> None:
        """No review holds an open Critical or High finding."""
        record = _load_record(self)
        reviews = record.get("reviews")
        self.assertIsInstance(reviews, list, "the record holds no review list")
        assert isinstance(reviews, list)
        ids = [str(row.get("id", "")) for row in reviews if isinstance(row, dict)]
        self.assertGreaterEqual(len(ids), 3, "the record holds fewer than three reviews")
        lowered = [value.lower() for value in ids]
        self.assertTrue(
            any(value.startswith("a") for value in lowered),
            "the record holds no review A",
        )
        self.assertTrue(
            any(value.startswith("b") for value in lowered),
            "the record holds no review B",
        )
        self.assertTrue(
            any("adversarial" in value for value in lowered),
            "the record holds no adversarial pass",
        )
        for finding in _review_findings(record):
            self.assertNotIn(
                str(finding.get("severity", "")).lower(),
                ("critical", "high"),
                "a review holds an open Critical or High finding",
            )

    def test_merge_not_done(self) -> None:
        """The candidate branch is not merged and not pushed."""
        record = _load_record(self)
        candidate = _require_dir(self, "P9_CAND_DIR", "the Phase 9 candidate tree")
        code, out = _run_git(candidate, ["rev-parse", "--abbrev-ref", "HEAD"])
        self.assertEqual(code, 0, "the candidate branch could not be read")
        branch = out.strip()
        self.assertNotIn(
            branch,
            ("master", "main"),
            "the candidate branch is the default branch",
        )
        candidate_row = record.get("candidate")
        self.assertIsInstance(candidate_row, dict, "the record holds no candidate row")
        assert isinstance(candidate_row, dict)
        self.assertEqual(
            candidate_row.get("branch"),
            branch,
            "the record holds another candidate branch",
        )
        code, out = _run_git(candidate, ["log", "--format=%H", f"origin/master..{branch}"])
        self.assertEqual(code, 0, "the candidate branch range could not be read")
        commits = [line.strip() for line in out.splitlines() if line.strip()]
        self.assertTrue(commits, "the candidate branch holds no commit above master")
        task_commits = candidate_row.get("task_commits")
        self.assertIsInstance(task_commits, list, "the record holds no task commit list")
        assert isinstance(task_commits, list)
        for commit in task_commits:
            if isinstance(commit, str):
                self.assertIn(
                    commit,
                    commits,
                    f"the record names a commit outside the branch: {commit}",
                )

    def test_cleanup_plan(self) -> None:
        """The record names every frozen tree and the removal point."""
        record = _load_record(self)
        cleanup = record.get("cleanup")
        self.assertIsInstance(cleanup, dict, "the record holds no cleanup row")
        assert isinstance(cleanup, dict)
        trees = cleanup.get("trees")
        self.assertIsInstance(trees, list, "the record holds no cleanup tree list")
        assert isinstance(trees, list)
        rows = [row for row in trees if isinstance(row, dict)]
        self.assertGreaterEqual(len(rows), 6, "the cleanup plan holds fewer than six trees")
        for row in rows:
            self.assertTrue(
                str(row.get("branch", "")).strip(),
                f"the cleanup tree {row.get('dir')} holds no branch",
            )
            self.assertTrue(
                str(row.get("removal", "")).strip(),
                f"the cleanup tree {row.get('dir')} holds no removal point",
            )
        dirs = [str(row.get("dir", "")) for row in rows]
        for name in FROZEN_TREE_NAMES:
            self.assertTrue(
                any(name in value for value in dirs),
                f"the cleanup plan names no {name} tree",
            )


if __name__ == "__main__":
    unittest.main()
