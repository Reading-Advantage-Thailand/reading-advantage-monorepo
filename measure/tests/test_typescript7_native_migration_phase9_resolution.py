#!/usr/bin/env python3
"""Phase 9: resolution-gate adversarial guards (Red round p9r5).

Scope: finding F1 of the adversarial pass
``measure/runs/typescript7_native_migration_20260710/adversarial-testing-4957782.json``.
The delivered CI resolution gate
(``scripts/ci/typescript-resolution.mjs`` on the candidate) accepts four
input classes that the 9c.9 exact-isolation contract forbids:

- a fifth and a sixth ``typescript5`` alias owner,
- a nested 5.9.3 copy reached through a symlink,
- a ``check-types`` script that selects ``typescript5``,
- a second physical 7.0.2 copy below a workspace (N3, default: forbidden).

Review A round 3 (2026-12-07) adds the remediation finding guards F1,
F2, F4, F5, and F6 in ``P9ReviewA3GuardsTests`` below. The F1 selector
contract lists the five supported ``check-types`` command forms that
all 43 real candidate scripts use; any other selector, such as
``echo tsc`` or an explicit compiler path, fails. F2 checks the exact
CI diff, F4 requires the named control log behind an allowlist, F5
counts only valid distinct CI run results and rejects CI-completed
wordings, and F6 binds the closeout caller to the Green union. These
tests live in this module so the 56-test CI-module count bound by the
recorded closeout logs does not move.

Contract: each test copies the candidate gate file into a minimal scratch
fixture tree and runs it with ``node``. The scratch tree is removed after
the run. No install, build, or push runs. A test asserts a non-zero gate
exit. All four mutation tests fail against the delivered candidate HEAD
``3aa160765`` because the gate exits 0. Green fixes the gate script; the
same tests then pass without modification.

The file uses the Python standard library only. It adds no dependency and
no hash. ``P9_CAND_DIR`` names the candidate tree. ``P9_RESOLUTION_TEST``
is reserved for a future override and is unset in production runs.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from measure.tests import (
    test_typescript7_native_migration_phase9_ci as phase9_ci,
)

TRACK_ID = "typescript7_native_migration_20260710"
RESOLUTION_REL = "scripts/ci/typescript-resolution.mjs"
ALIAS_OWNERS = (
    "packages/architecture-enforcement",
    "apps/marketing",
    "apps/reading-advantage",
    "apps/advantage-games",
)
ROOT_PIN = "7.0.2"
CONTROL_PIN = "5.9.3"
ALIAS_PIN = "npm:typescript@5.9.3"


def _env(name: str) -> str:
    """Return a stripped environment value.

    Args:
        name: The variable name.

    Returns:
        The stripped value, or an empty string when unset.
    """
    return os.environ.get(name, "").strip()


def _candidate(test: unittest.TestCase) -> Path:
    """Return the candidate tree, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The candidate directory.
    """
    value = _env("P9_CAND_DIR")
    if not value:
        test.fail("P9_CAND_DIR is unset; the candidate tree is required")
    directory = Path(value)
    if not directory.is_dir():
        test.fail(f"the candidate tree is missing: {directory}")
    return directory


def _write_json(path: Path, payload: dict) -> None:
    """Write a JSON file, creating parent folders.

    Args:
        path: The file path.
        payload: The JSON payload.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def _write_package(path: Path, scripts: dict, dependencies: dict) -> None:
    """Write a minimal workspace manifest.

    Args:
        path: The manifest path.
        scripts: The script map.
        dependencies: The dependency map.
    """
    _write_json(path, {"name": path.parent.name, "private": True,
                       "scripts": scripts, "dependencies": dependencies})


def _clean_fixture(root: Path) -> None:
    """Create the minimal passing fixture tree.

    The tree holds one ``check-types`` app, the ``packages/config`` host
    at 5.9.3, and exactly the four named ``typescript5`` alias owners.
    Every check-types scope resolves 7.0.2 and the gate exits 0.

    Args:
        root: The fixture root.
    """
    _write_json(root / "package.json",
                {"private": True, "devDependencies": {"typescript": ROOT_PIN}})
    (root / "pnpm-workspace.yaml").write_text(
        "packages:\n"
        "  - 'apps/*'\n"
        "  - 'packages/*'\n"
        "overrides:\n"
        f"  typescript: {ROOT_PIN}\n"
        "  \"@reading-advantage/config>typescript\": 5.9.3\n"
        "  \"@reading-advantage/config>typescript-eslint\": 8.61.0\n",
        encoding="utf-8",
    )
    _write_package(root / "apps/a/package.json",
                   {"check-types": "tsc --noEmit"},
                   {"typescript": ROOT_PIN})
    _write_package(root / "packages/config/package.json",
                   {"test": "echo ok"},
                   {"typescript": CONTROL_PIN})
    _write_json(root / "packages/config/node_modules/typescript/package.json",
                {"name": "typescript", "version": CONTROL_PIN})
    _write_json(root / "node_modules/typescript/package.json",
                {"name": "typescript", "version": ROOT_PIN})
    for owner in ALIAS_OWNERS:
        _write_package(root / f"{owner}/package.json",
                       {"test": "echo ok"},
                       {"typescript": ROOT_PIN, "typescript5": ALIAS_PIN})
        _write_json(root / f"{owner}/node_modules/typescript5/package.json",
                    {"name": "typescript5", "version": CONTROL_PIN})


def _run_gate(test: unittest.TestCase, root: Path) -> int:
    """Copy the candidate gate into the fixture and run it.

    Args:
        test: The calling test case.
        root: The fixture root.

    Returns:
        The gate exit code.
    """
    candidate = _candidate(test)
    source = candidate / RESOLUTION_REL
    if not source.is_file():
        test.fail(f"the candidate gate is missing: {source}")
    target = root / RESOLUTION_REL
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)
    try:
        proc = subprocess.run(
            ["node", RESOLUTION_REL, "--mode", "gate"],
            cwd=str(root),
            capture_output=True,
            stdin=subprocess.DEVNULL,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        test.fail(f"the scratch gate could not run: {exc}")
    assert proc is not None
    return proc.returncode


class P9ResolutionGateTests(unittest.TestCase):
    """F1: the gate rejects the four forbidden input classes."""

    def _fixture(self) -> tempfile.TemporaryDirectory:
        """Create a clean scratch fixture.

        Returns:
            The temporary directory holding the fixture.
        """
        folder = tempfile.TemporaryDirectory(prefix="p9-res-gate-")
        _clean_fixture(Path(folder.name))
        return folder

    def test_fixture_control(self) -> None:
        """The clean fixture passes the candidate gate."""
        folder = self._fixture()
        try:
            code = _run_gate(self, Path(folder.name))
        finally:
            folder.cleanup()
        self.assertEqual(code, 0, "the clean fixture fails the resolution gate")

    def test_rejects_fifth_and_sixth_alias_owner(self) -> None:
        """A fifth and a sixth typescript5 owner fail the gate."""
        folder = self._fixture()
        try:
            root = Path(folder.name)
            for extra in ("apps/extra", "apps/extra2"):
                _write_package(root / f"{extra}/package.json",
                               {"test": "echo ok"},
                               {"typescript": ROOT_PIN, "typescript5": ALIAS_PIN})
                _write_json(root / f"{extra}/node_modules/typescript5/package.json",
                            {"name": "typescript5", "version": CONTROL_PIN})
            code = _run_gate(self, root)
        finally:
            folder.cleanup()
        self.assertNotEqual(
            code, 0, "the resolution gate accepts a fifth typescript5 owner")

    def test_rejects_symlinked_nested_593(self) -> None:
        """A nested 5.9.3 copy reached through a symlink fails the gate."""
        folder = self._fixture()
        try:
            root = Path(folder.name)
            real = root / "vendor/ts593node/typescript"
            _write_json(real / "package.json",
                        {"name": "typescript", "version": CONTROL_PIN})
            nest = root / "apps/a/node_modules/nest"
            nest.mkdir(parents=True, exist_ok=True)
            os.symlink(str(real), str(nest / "typescript"))
            code = _run_gate(self, root)
        finally:
            folder.cleanup()
        self.assertNotEqual(
            code, 0,
            "the resolution gate accepts a nested 5.9.3 copy through a symlink")

    def test_rejects_check_types_selecting_typescript5(self) -> None:
        """A check-types script that selects typescript5 fails the gate."""
        folder = self._fixture()
        try:
            root = Path(folder.name)
            _write_package(root / "apps/b/package.json",
                           {"check-types": "typescript5 --noEmit"},
                           {"typescript": ROOT_PIN})
            code = _run_gate(self, root)
        finally:
            folder.cleanup()
        self.assertNotEqual(
            code, 0,
            "the resolution gate accepts a check-types script selecting typescript5")

    def test_rejects_second_7202_copy(self) -> None:
        """A second physical 7.0.2 copy below a workspace fails the gate."""
        folder = self._fixture()
        try:
            root = Path(folder.name)
            _write_json(root / "apps/a/node_modules/typescript/package.json",
                        {"name": "typescript", "version": ROOT_PIN})
            code = _run_gate(self, root)
        finally:
            folder.cleanup()
        self.assertNotEqual(
            code, 0,
            "the resolution gate accepts a second physical 7.0.2 copy")


CHECK_TYPES_FORMS = (
    "tsc --noEmit",
    "NODE_OPTIONS=--max-old-space-size=6144 tsc --noEmit",
    "tsc --noEmit -p tsconfig.test.json",
    "tsc --noEmit && tsc --noEmit -p tsconfig.test.json",
    "tsc --noEmit && tsc -p tsconfig.test.json",
)

_MANIFEST_BASES = ("apps", "packages", "packages/integrations", "services")


def _candidate_check_types(candidate: Path) -> dict[str, str]:
    """Return every workspace check-types command of the candidate tree.

    Args:
        candidate: The candidate tree.

    Returns:
        The command of each workspace manifest holding check-types.
    """
    found: dict[str, str] = {}
    for base in _MANIFEST_BASES:
        directory = candidate / base
        if not directory.is_dir():
            continue
        for entry in sorted(directory.iterdir()):
            if not entry.is_dir():
                continue
            manifest = entry / "package.json"
            if not manifest.is_file():
                continue
            try:
                data = json.loads(manifest.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                continue
            scripts = data.get("scripts")
            if isinstance(scripts, dict) and "check-types" in scripts:
                found[f"{base}/{entry.name}"] = str(
                    scripts["check-types"])
    return found


class P9ReviewA3GuardsTests(unittest.TestCase):
    """Review A round 3 remediation guards: F1, F2, F4, F5, F6."""

    def test_check_types_forms_contract(self) -> None:
        """Every real check-types script uses one supported command form."""
        candidate = _candidate(self)
        found = _candidate_check_types(candidate)
        self.assertEqual(
            len(found),
            43,
            "the candidate holds another check-types workspace count",
        )
        for workspace, command in sorted(found.items()):
            self.assertIn(
                command,
                CHECK_TYPES_FORMS,
                f"a real check-types script uses another form: {workspace}",
            )

    def test_rejects_echo_tsc_selector(self) -> None:
        """A check-types script of `echo tsc` fails the gate."""
        folder = tempfile.TemporaryDirectory(prefix="p9-res-f1-")
        try:
            root = Path(folder.name)
            _clean_fixture(root)
            _write_package(root / "apps/a/package.json",
                           {"check-types": "echo tsc --noEmit"},
                           {"typescript": ROOT_PIN})
            code = _run_gate(self, root)
        finally:
            folder.cleanup()
        self.assertNotEqual(
            code, 0,
            "the resolution gate accepts an echo tsc selector")

    def test_rejects_explicit_config_tsc_path(self) -> None:
        """A check-types script with an explicit compiler path fails."""
        folder = tempfile.TemporaryDirectory(prefix="p9-res-f1-")
        try:
            root = Path(folder.name)
            _clean_fixture(root)
            _write_package(
                root / "apps/a/package.json",
                {"check-types":
                 "packages/config/node_modules/typescript/bin/tsc --noEmit"},
                {"typescript": ROOT_PIN})
            code = _run_gate(self, root)
        finally:
            folder.cleanup()
        self.assertNotEqual(
            code, 0,
            "the resolution gate accepts an explicit compiler path")

    def test_ci_exact_diff_only_two_steps(self) -> None:
        """The candidate CI diff adds only the two permitted steps."""
        candidate = _candidate(self)
        code_base = _env("P9_CODE_BASE")
        if not code_base:
            self.fail("P9_CODE_BASE is unset; the candidate code base is required")
        try:
            proc = subprocess.run(
                ["git", "-C", str(candidate), "diff",
                 f"{code_base}..HEAD", "--", ".github/workflows/ci.yml"],
                capture_output=True,
                stdin=subprocess.DEVNULL,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the candidate CI diff could not be read: {exc}")
        assert proc is not None
        self.assertEqual(proc.returncode, 0, "the candidate CI diff failed")
        self.assertEqual(
            phase9_ci._ci_diff_problems(proc.stdout),
            [],
            "the candidate CI diff holds more than the two steps",
        )
        text = (candidate / ".github/workflows/ci.yml").read_text(
            encoding="utf-8")
        self.assertEqual(
            phase9_ci._ci_step_block_problems(text),
            [],
            "the CI resolution step block holds an extra field",
        )

    def test_ci_contract_rejects_disabled_step(self) -> None:
        """A resolution step with `if: false` fails the CI contract."""
        candidate = _candidate(self)
        text = (candidate / ".github/workflows/ci.yml").read_text(
            encoding="utf-8")
        marker = "- name: TypeScript resolution gate"
        mutated = text.replace(
            marker, marker + "\n        if: false", 1)
        self.assertIn("if: false", mutated, "the mutation did not apply")
        self.assertTrue(
            phase9_ci._ci_step_block_problems(mutated),
            "the module guard accepts a disabled resolution step",
        )
        helper = (phase9_ci._evidence_dir() / "scripts" / "ci-contract.py")
        self.assertTrue(helper.is_file(), "the CI contract helper is missing")
        scratch = tempfile.TemporaryDirectory(prefix="p9-res-f2-")
        try:
            target = (Path(scratch.name) / ".github" / "workflows" /
                      "ci.yml")
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(mutated, encoding="utf-8")
            proc = subprocess.run(
                [sys.executable, str(helper), scratch.name],
                capture_output=True,
                stdin=subprocess.DEVNULL,
                text=True,
                timeout=120,
            )
        finally:
            scratch.cleanup()
        self.assertNotEqual(
            proc.returncode, 0,
            "ci-contract.py accepts a disabled resolution step",
        )
        proc = subprocess.run(
            [sys.executable, str(helper), str(candidate)],
            capture_output=True,
            stdin=subprocess.DEVNULL,
            text=True,
            timeout=120,
        )
        self.assertEqual(
            proc.returncode, 0,
            "ci-contract.py rejects the delivered CI file",
        )

    def test_control_log_required_when_allowlist_exists(self) -> None:
        """A named allowlist without its control log fails the recompute."""
        log_text = phase9_ci._read_text(
            phase9_ci._evidence_dir() / "raw-logs" /
            "science-advantage-test.log")
        self.assertIsNotNone(log_text, "the science test log is missing")
        assert log_text is not None
        scratch = tempfile.TemporaryDirectory(prefix="p9-res-f4-")
        previous = os.environ.get("P9_EVIDENCE_DIR")
        os.environ["P9_EVIDENCE_DIR"] = scratch.name
        try:
            with self.assertRaises(AssertionError):
                phase9_ci._recomputed_test_sets(
                    self, "science-advantage", log_text)
        finally:
            if previous is None:
                del os.environ["P9_EVIDENCE_DIR"]
            else:
                os.environ["P9_EVIDENCE_DIR"] = previous
            scratch.cleanup()

    def test_ci_run_evidence_content(self) -> None:
        """Only valid distinct CI run results count, and no claim stands."""
        record = phase9_ci._load_record(self)
        ci_row = record.get("ci")
        self.assertIsInstance(ci_row, dict, "the record holds no CI row")
        assert isinstance(ci_row, dict)
        observed = ci_row.get("observed_runs")
        self.assertEqual(
            observed,
            len(phase9_ci._valid_ci_runs()),
            "the record holds another CI run count",
        )
        for path in phase9_ci._ci_run_evidence():
            self.assertTrue(
                phase9_ci._ci_run_is_valid(path),
                f"a CI run evidence file holds no run result: {path.name}",
            )
        scratch = tempfile.TemporaryDirectory(prefix="p9-res-f5-")
        try:
            named = Path(scratch.name) / "CI_RUN-only.log"
            named.write_text("no run result here\n", encoding="utf-8")
            self.assertFalse(
                phase9_ci._ci_run_is_valid(named),
                "a filename-only file counts as a CI run result",
            )
        finally:
            scratch.cleanup()
        if observed == 0:
            for wording in (
                "CI completed successfully on three occasions",
                "three runs passed",
                "green on CI",
            ):
                with self.assertRaises(
                        AssertionError,
                        msg=f"the claim detector accepts: {wording}"):
                    phase9_ci._assert_no_ci_run_claim(
                        self, wording, "scratch")

    def test_closeout_caller_uses_green_union(self) -> None:
        """The closeout script supplies the exact Green union list."""
        script = (phase9_ci._evidence_dir() / "scripts" /
                  "closeout-phase9-module.sh")
        text = phase9_ci._read_text(script)
        self.assertIsNotNone(text, "the closeout caller script is missing")
        assert text is not None
        match = re.search(r'P9_GREEN_COMMITS="([^"]*)"', text)
        self.assertIsNotNone(
            match, "the closeout caller holds no Green list")
        assert match is not None
        listed: set[str] = set()
        for sha in match.group(1).split():
            code, out = phase9_ci._run_git(
                phase9_ci.REPO_ROOT, ["rev-parse", sha])
            self.assertEqual(code, 0, f"a caller commit is missing: {sha}")
            listed.add(out.strip().splitlines()[0].strip())
        required = phase9_ci._green_required_commits(self)
        self.assertEqual(
            listed,
            required,
            "the closeout caller list differs from the Green union",
        )


if __name__ == "__main__":
    unittest.main()
