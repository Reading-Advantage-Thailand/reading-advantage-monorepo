#!/usr/bin/env python3
"""Falsification contracts for the TypeScript 7 Native Migration Phase 5, Task 1.

Task 1 decides pin or no pin for seven named tools. This module holds the
guards of test-strategy.md section 7a.5 and section 7a.6. It reads the decision
record `evidence/phase5/tool-decisions.json` and the control gate record
`evidence/phase5/control-gates.json`.

Targeted Red command (test-strategy.md section 7a.7):

    cd /home/daniebo/Desktop/rama-worktrees/ts7-phase5 && \
    PYTHONDONTWRITEBYTECODE=1 P5_PHASE_BASE=<phase_base_sha> \
    P5_CTRL_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-phase5 \
    P5_PROBE_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe \
    P5_CAND_DIR=/home/daniebo/Desktop/rama-worktrees/ts7-candidate \
    P5_GREEN_COMMITS="<shas>" python3 -m unittest -v \
    measure.tests.test_typescript7_native_migration_phase5_tooling.P5HelperTests \
    measure.tests.test_typescript7_native_migration_phase5_tooling.P5ScopeTests \
    measure.tests.test_typescript7_native_migration_phase5_tooling.P5RootFreezeTests \
    measure.tests.test_typescript7_native_migration_phase5_tooling.P5DecisionTests

Expected base result: `FAILED (failures=N)` with no `errors=` part. The
`P5HelperTests` and `P5RootFreezeTests` cases pass. The `P5ScopeTests` and
`P5DecisionTests` cases fail because the two Phase 5 records do not exist.

## The decision record

The record holds eight top-level keys:

    {
      "schema_version": "p5-tool-decisions-1",
      "phase_base_sha": "<40 hex>",
      "ts7_chosen": "7.0.2",
      "probe": {
        "root_exports": ["version", "versionMajorMinor"],
        "unstable_files": 11,
        "unstable_loaded": 11,
        "unstable_failed": 0,
        "unstable_exports": {"./unstable/ast": ["..."]},
        "unstable_kinds": {"./unstable/ast": "module", "./unstable/ast/factory": "factory"},
        "log": "measure/tracks/.../evidence/phase5/raw-logs/H1-probe.log"
      },
      "rows": [ ... seven rows ... ],
      "routed": [ {"file": "...", "owner": "unassigned"} ],
      "root_pin": {"override": "5.9.3", "manifest_spec": "^5.8.3",
                   "lock_versions": ["5.9.3"]},
      "gates": [ ... seven control gates ... ]
    }

The probe block holds one entry per exports-map key of the probe package. The
keys are `.` for the root export and every `./unstable/*` key. The test reads
each key from the probe directory with `require.resolve` and loads it. The
`unstable_files` value is the count of the `./unstable/*` keys.

Each row holds:

    {
      "tool": "domain-print-sync",
      "consumers": [
        {"file": "packages/domain/src/primary-books/print/sync.ts",
         "lines": [5, 52],
         "members": ["transpileModule", "ModuleKind", "ScriptTarget"]}
      ],
      "resolver_origin": "packages/domain/src/primary-books/print/sync.ts imports typescript",
      "feature_needed": "An emitter: transpileModule with ModuleKind and ScriptTarget",
      "present_members": [{"member": "ScriptKind", "export_path": "./unstable/ast",
                           "kind": "module"}],
      "absent_members": ["transpileModule"],
      "factory_only_members": ["createSourceFile"],
      "member_providers": {"ScriptKind": ["./unstable/ast"],
                           "transpileModule": []},
      "replacement": {
        "name": "esbuild",
        "class": "transform",
        "viable": true,
        "unmet": [],
        "probe_log": "measure/tracks/.../evidence/phase5/raw-logs/N3-probe.log",
        "covered_members": ["transpileModule"],
        "not_needed": {}
      },
      "decision": "no-pin",
      "pin": null,
      "control_gate": "N3",
      "phase_gate": "pnpm --filter @reading-advantage/domain exec vitest run src/primary-books/__tests__/sync-print-kit.test.ts --maxWorkers=1"
    }

Five extra fields carry the tested rules. `replacement.covered_members` and
`replacement.not_needed` carry rule D2. `member_map` on a parse-only row holds
the node type of each member. The `typescript-eslint` row also holds
`spec_feature_needed`, `current_code_feature`, `spec_alignment`,
`eslint_type_aware_configs`, and `eslint_type_aware_log`.

Three fields make the parser and the factory difference explicit. A member that
only a factory key holds is a `factory_only` member. Such a member is not a
present member, because a factory builds AST nodes and does not parse source
text. The row lists every factory-only member in `factory_only_members`, names
the key that holds each member in `member_providers`, and states the effect: a
pin row names the member in `pin.why_absent`, and a no-pin row covers it in
`replacement.covered_members` or in `replacement.not_needed`.

## The control gate record

The record `evidence/phase5/control-gates.json` holds one entry per narrow
gate N1 to N7:

    {
      "id": "N1",
      "command": "cd $ROLE_WT/apps/science-advantage && corepack pnpm@11.8.0 exec vitest run ...",
      "exit": 0,
      "log": "measure/tracks/.../evidence/phase5/raw-logs/N1.log",
      "start_epoch": 1762300000,
      "elapsed_s": 42,
      "load_policy": {"max_load1": 6, "wait_cap_s": 60},
      "control_red": false,
      "failing_tests": []
    }

A gate log holds the labeled lines of section 5b.4 item 4 and item 5. The
lines `START_EPOCH=`, `EXIT=`, and `ELAPSED_S=` equal the record entry. The
lines `HEAVY_RUN_ACTIVE=1` and `HEAVY_PRIORITY=p2` prove the job ran under
`heavy-run.sh` at p2.

## The probe

The probe directory holds the chosen TypeScript 7 package. The test runs `node`
in that directory. It reads the exports map of the package, takes the `.` key
and every `./unstable/*` key, resolves each key with `require.resolve` from the
probe directory, and loads it. It records the loaded keys, the failed keys, and
the export names of each key. It never trusts the record value. The registry
version list comes from the labeled line `TS7_VERSIONS=<comma list>` in a log
under `evidence/phase5/`.

The probe log holds the labeled lines `TS_CHOSEN=`, `TSC_VERSION=`,
`TS_ROOT_EXPORTS=`, `UNSTABLE_FILES=`, `UNSTABLE_LOADED=`, and
`UNSTABLE_FAILED=`. The three count labels may also use the names
`EXPORT_MAP_UNSTABLE_KEYS=`, `EXPORT_MAP_UNSTABLE_LOADED=`, and
`EXPORT_MAP_UNSTABLE_FAILED=`. The value must match the recompute either way.

## Task 2: the candidate record and the candidate gate record

Task 2 proves the Task 1 decisions on the candidate tree `$P5_CAND_DIR`
(install state B). The class `P5CandidateTests` holds the guards. The targeted
Red command adds the class to the Task 1 command:

    ... python3 -m unittest -v \
    measure.tests.test_typescript7_native_migration_phase5_tooling.P5HelperTests \
    measure.tests.test_typescript7_native_migration_phase5_tooling.P5ScopeTests \
    measure.tests.test_typescript7_native_migration_phase5_tooling.P5RootFreezeTests \
    measure.tests.test_typescript7_native_migration_phase5_tooling.P5DecisionTests \
    measure.tests.test_typescript7_native_migration_phase5_tooling.P5CandidateTests

Expected Red result while the candidate tree and its records do not exist:
exit non-zero, `FAILED (failures=N)` with no `errors=` part. Every
`P5CandidateTests` case fails and names the missing tree or record. Every
earlier class passes.

The record `evidence/phase5/candidate-record.json` holds:

    {
      "schema_version": "p5-candidate-record-1",
      "phase_base_sha": "<40 hex>",
      "ts7_chosen": "7.0.2",
      "candidate": {"dir": "/abs/path", "branch": "ts7/candidate-p5",
                     "commit": "<40 hex>"},
      "install": {"log": "<rel log>", "first_exit": 0, "frozen_exit": 0},
      "cli": {"candidate_log": "<rel log>", "control_log": "<rel log>",
               "show_config_exit": 0},
      "lock_scan": {"replay_exit": 0, "added_keys": ["..."],
                     "removed_keys": ["..."],
                     "flagged": [{"key": "...", "install_script": false,
                                   "binary": false}],
                     "log": "<rel log>"},
      "resolution": [
        {"tool": "typescript-eslint", "scope": "typescript-eslint",
         "mechanism": "override-selector", "package_dir": "node_modules/typescript-eslint",
         "specifier": "typescript", "resolved_version": "5.9.3",
         "probe_log": "<rel log>"}
      ],
      "bin_check": [{"dir": ".", "resolved_version": "7.0.2"}],
      "node_note": {"node_version": "24.19.0",
                     "native_jest_config_loading": true,
                     "min_native": "22.18"},
      "gates_record": "measure/tracks/.../evidence/phase5/candidate-gates.json"
    }

The `resolution` list covers one entry per pin scope and one entry per package
in a pin `reaches` list. The test resolves the specifier from the package
directory with its own `node` subprocess and never trusts the record value.
The `bin_check` list covers the candidate root, every pin scope directory, and
every `check-types` workspace directory.

The record `evidence/phase5/candidate-gates.json` holds:

    {
      "gates": [
        {"id": "N1", "command": "... heavy-run.sh ... <candidate dir> ...",
         "exit": 0, "log": "<rel log>", "start_epoch": 1762300000,
         "elapsed_s": 42, "load_policy": {"max_load1": 6, "wait_cap_s": 60},
         "node_version": "24.19.0", "failing_tests": []}
      ],
      "replacements": [
        {"tool": "domain-print-sync", "replacement": "esbuild", "exit": 0,
         "probe_log": "<rel log>"}
      ]
    }

The `gates` list holds one entry per narrow gate N1 to N7, run on the
candidate tree. The compare rule of section 7a.7 applies: a candidate failure
set must be a subset of the control failure set, by test file and test name.
The `replacements` list holds one entry per `no-pin` row. Each replacement
probe log holds the labeled lines `TOOL=`, `REPLACEMENT=`, `TREE=candidate`,
and one success label per replacement class: `TRANSFORM_OK=1` and a non-empty
`MODULE_ARGUMENT=` for `transform`, `PARSE_OK=1` for `ast-parser`,
`LOADER_OK=1` for `loader`, `DTS_OK=1` for `cli`, `API_OK=1` for `ts7-api`,
and `LINT_OK=1` for `lint-engine`.

Every candidate gate log holds the labeled lines `HEAVY_RUN_ACTIVE=1`,
`HEAVY_PRIORITY=p2`, `START_EPOCH=`, `ELAPSED_S=`, `EXIT=`, and
`NODE_VERSION=`. The candidate CLI log holds `TSC_VERSION=Version <chosen>`,
`SHOW_CONFIG_EXIT=0`, and the candidate directory path. The control CLI log
holds `TSC_VERSION=Version 5.9.3` and the control directory path. The install
log holds `FIRST_EXIT=0`, `FROZEN_EXIT=0`, and `NODE_VERSION=`.

The patch `evidence/phase5/patches/P5-candidate.patch` holds the one candidate
commit. Its paths are `pnpm-lock.yaml`, `pnpm-workspace.yaml`, a manifest of a
pin scope, or a consumer file of a pin row. `escape_added` finds no escape in
it.

The Node note records the Node version of the candidate runs. When the
`ts-node` row relies on native Node TypeScript loading for the jest configs,
the recorded version must be 22.18 or newer, and every candidate gate entry
must record a Node version of 22.18 or newer.

## Task 2 contract changes (orchestrator, 2026-12-02)

The orchestrator answered the three questions of the Green blocker of
`measure/runs/typescript7_native_migration_20260710/green-7e13595.log`. The
contract holds five rules. Every other guard stays as it was.

**D1, the typescript-eslint pin scope.** The 5.9.3 stack sits under
`@reading-advantage/config`. The candidate holds the selector overrides
`@reading-advantage/config>typescript: 5.9.3` and
`@reading-advantage/config>typescript-eslint: 8.61.0`. The hoisted linker
merges two peer variants of one package version, so the pinned copy needs its
own patch version. The `scope` of the `typescript-eslint` row is
`@reading-advantage/config`. The `selectors` list of the row names the two
overrides. The candidate holds every selector of the row and no other
override that names TypeScript. A blanket override such as `typescript: 5.9.3`
or `typescript@*: 5.9.3` fails.

**D2, the tsc bin shadowing.** The shadowing risk matters where a script runs
tsc. The root `node_modules/.bin/tsc` must be the chosen compiler. Every
workspace package whose scripts run tsc, directly or through another script of
the same package, must resolve a `tsc` of the chosen version. The package
resolves its own `node_modules/.bin/tsc` first and the root bin second. A
nested 5.9.3 bin in a scope directory whose scripts never run tsc, such as
`packages/config`, is allowed and must be recorded.

The `bin_check` list holds one entry per checked directory. The
`resolved_version` of an entry is the version of the `node_modules/.bin/tsc`
of that directory, or null when the directory holds no bin.

**D3, the no-pin replacements.** The no-pin replacements belong to Task 2.
The candidate patch may touch the consumer files of a `no-pin` row, the local
modules that such a consumer imports, the build scripts of the packages that
build declarations with `tsup --dts`, and the `tsconfig*.json` files of those
packages. The gates N3, N5, and N7 must pass on the candidate. They are not
expected regressions.

**D4, the root TypeScript assertions.** The tests that assert the root
`typescript: 5.9.3` override or pin stay red on the candidate until Phase 9.
The N3 comparison allows exactly these candidate-only failures:

    tests/security-upgrade-adversarial.test.ts::the real guard implementation runs on a synthetic bad fixture passes the real override block of the repository
    tests/security-upgrade-adversarial.test.ts::the real guard implementation runs on a synthetic bad fixture keeps the required pins of the source equal to the strategy pins
    tests/security-upgrade-adversarial.test.ts::every override holds an exact pin at or above its floor passes the real override block of the repository
    tests/security-upgrade-adversarial.test.ts::every override holds an exact pin at or above its floor holds one override for each required pin
    tests/security-upgrade-p2-adversarial.test.ts::the real guard code fails the false passes of the guard passes the real workspace file of the repository

Every other N3 failure must be in the control failure set. The
`ts.transpileModule` cases of the two files are not in the allowed set. The
N3 gate must not run `tests/security-upgrade-version-guard.test.ts`, which
stays red on the candidate until Phase 9.

**D5, the jest transform.** With TypeScript 7 at the root, `next/jest` loses
the tsconfig compiler options of the app. The test runs `jest --showConfig` in
`apps/reading-advantage` of the control tree and of the candidate tree. The
compiler options of the transform section of the candidate hold every option
of the control with the same value. A tree path is the only value that may
differ.

At the Red retry the D3 and the D5 tests fail on the candidate. The D1 and the
D2 tests pass, because the candidate holds the scoped selectors and because
no script of the scope directory runs tsc.

## Task 2 gap-closing round R3 (Mid Red, 2026-12-02)

The two reviews of 2026-12-02 found defects that the Task 2 guards missed.
Review A found F1 to F5. The adversarial run found D3 and D5. The class
`P5R3GapTests` holds the guards that close those gaps. The class
`P5R3GuardProofTests` holds the synthetic fixtures that prove each guard
rejects a broken input.

**R3-F1, the tutorial checker parity.** The candidate checker rejects the
default and rest parameters that the control accepts. The probe calls the
public `runTutorialStep` of a tree with a fixed corpus of six cases: `plain`,
`default` (`attempts: number = 1`), `rest` (`...attempts: number[]`),
`optional` (`attempts?: number`), `destructured` (`{ objectiveId }`), and
`invalid` (a parse error). The probe writes no file in the repository and it
opens no database. The control and the candidate must return the same result
for every case. The probe prints the labeled line `PARITY_RESULTS=<json>`.

**R3-F2, the loader of the backfill scripts.** The candidate manifest still
runs `ts-node` for the two backfill scripts. Three rules hold.

1. Every script that the phase base ran with `ts-node` uses the loader that the
   Task 1 `ts-node` row names. The row replacement names `tsx`.
2. The configured loader starts in the app folder on a module-load-only probe
   that holds TypeScript syntax and prints `LOADER_OK=1`. The probe opens no
   database and writes no file in the repository. The start must exit 0.
3. The N6 candidate gate log holds the labeled lines `LOADER_SOURCE=manifest`,
   `LOADER_COMMAND=<loader>`, and `LOADER_OK=1`. The loader of the gate must
   be the loader that the candidate manifest configures. A hardcoded substitute
   loader fails the guard.

**R3-F3, the declaration build and the watch contract.** The list of the
packages that build declarations with `tsup --dts` comes from the phase base
tree. The candidate must hold no `build:legacy-dts` script, because that
script fails on the chosen compiler. Every base package that emitted
declarations in watch mode must either still emit them on the candidate, or
the decision record must carry a `watch_dts` row for that package. The row
holds `package`, `status` (`deferred`), and `owner_phase`.

**R3-D5, the patch scope.** The approved path list comes from the immutable
phase base and the decision record. The edited candidate never decides which
paths are approved. A file that only the candidate adds, such as
`packages/activity-tutorial/src/phase5-adv-scratch.ts`, fails the guard.

**R3-D3, the gate summaries.** Every gate summary equals the failure set of
its raw report. The raw report of a gate is
`evidence/phase5/raw-logs/<gate>-candidate-tests.json` and
`evidence/phase5/raw-logs/<gate>-control-tests.json`. A failure that the raw
report holds and the summary omits fails the guard. A gate that records
failures and holds no raw report fails the guard. A nonzero exit needs a raw
report that exists and parses, a non-empty raw failure set, a non-empty
summary failure set, and equality between the two sets. A zero exit with a
non-empty raw failure set fails the guard.

**R3-F5, the exact jest transform.** The compiler options of the transform
section of `apps/reading-advantage` and of `apps/advantage-games` must equal
the options of the control. No option may be missing, added, or changed. A
tree path is the only value that may differ.

**R3-F4, the Task 1 history.** A decision row must not state a Task 1 claim
that Task 2 changed. The `domain-print-sync` row must not state that Phase 6
adds the module argument. The `tsup-dts` row must not limit the declaration
proof to `packages/game-contracts`. The decision record may carry a
`task1_history` list instead. Each entry holds `tool`, `field`, `status`
(`history`), and a non-empty `note`.
"""

from __future__ import annotations

import fnmatch
import json
import os
import posixpath
import re
import subprocess
import tempfile
import unittest
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
TRACK_ID = "typescript7_native_migration_20260710"
TEST_MODULE_REL = "measure/tests/test_typescript7_native_migration_phase5_tooling.py"
PLAN_REL = "measure/archive/typescript7_native_migration_20260710/plan.md"
STRATEGY_REL = "measure/archive/typescript7_native_migration_20260710/test-strategy.md"
EVIDENCE_REL = "measure/archive/typescript7_native_migration_20260710/evidence/phase5"
RUNS_REL = "measure/runs/typescript7_native_migration_20260710"
TECH_DEBT_REL = "measure/tech-debt.md"
ROOT_FREEZE_PATHS = (
    "package.json",
    "pnpm-workspace.yaml",
    "pnpm-lock.yaml",
    ".github/workflows/ci.yml",
    "turbo.json",
)
ACTIVATION_SHA = "db16b58208c2ff63ebb7983fe9cb077e1bc76f76"
IMPORTER_SCAN_ROOTS = ("apps", "packages", "services", "tests")
IMPORTER_PATTERN = r"from ['\"]typescript['\"]|require\(['\"]typescript['\"]\)"
TYPE_AWARE_PATTERN = r"projectService|\bproject\s*:|\w*TypeChecked\b"
DEPLOY_PATTERN = re.compile(r"git push|vinext deploy|gcloud|wrangler")

TOOL_IDS = (
    "typescript-eslint",
    "architecture-enforcement-analyzer",
    "domain-print-sync",
    "marketing-phase-7-i18n-checker",
    "activity-tutorial-checker",
    "ts-node",
    "tsup-dts",
)

GATE_FOR_TOOL = {
    "typescript-eslint": "N1",
    "architecture-enforcement-analyzer": "N2",
    "domain-print-sync": "N3",
    "marketing-phase-7-i18n-checker": "N4",
    "activity-tutorial-checker": "N5",
    "ts-node": "N6",
    "tsup-dts": "N7",
}
GATE_IDS = tuple(f"N{index}" for index in range(1, 8))

# The candidate-only N3 failures that the orchestrator allows on 2026-12-02.
# Every entry names one test case of the two security upgrade adversarial
# files that asserts the root TypeScript version or pin. The list is exact.
N3_ALLOWED_CANDIDATE_FAILURES = frozenset(
    {
        "tests/security-upgrade-adversarial.test.ts::the real guard implementation runs on a synthetic bad fixture passes the real override block of the repository",
        "tests/security-upgrade-adversarial.test.ts::the real guard implementation runs on a synthetic bad fixture keeps the required pins of the source equal to the strategy pins",
        "tests/security-upgrade-adversarial.test.ts::every override holds an exact pin at or above its floor passes the real override block of the repository",
        "tests/security-upgrade-adversarial.test.ts::every override holds an exact pin at or above its floor holds one override for each required pin",
        "tests/security-upgrade-p2-adversarial.test.ts::the real guard code fails the false passes of the guard passes the real workspace file of the repository",
    }
)
VERSION_GUARD_FILE = "tests/security-upgrade-version-guard.test.ts"
JEST_TRANSFORM_APP = "apps/reading-advantage"
JEST_SHOW_CONFIG_TIMEOUT_S = 300
TSC_TOKEN = re.compile(r"(?<![\w.-])tsc(?![\w.-])")
SCRIPT_REF = re.compile(
    r"\b(?:run|run-script)\s+([A-Za-z0-9:._-]+)|\b(?:pnpm|npm|yarn|bun)\s+([A-Za-z0-9:._-]+)"
)
LOCAL_IMPORT = re.compile(r"""from\s+["'](\.[^"']+)["']""")

DECISION_VALUES = ("no-pin", "pin")
REPLACEMENT_CLASSES = (
    "ast-parser",
    "transform",
    "cli",
    "loader",
    "lint-engine",
    "ts7-api",
)
PIN_MECHANISMS = (
    "override-selector",
    "package-extension",
    "alias-dependency",
    "tool-host-workspace",
)
ROUTED_OWNERS = ("phase-6", "phase-7", "unassigned")
FORBIDDEN_KEY_NAMES = ("sha256", "checksum", "digest", "hash", "md5")
BLANKET_SCOPES = ("root", "*", "all", "catalog", "overrides")
JOB_CAP_S = 1800

NON_AST_MEMBERS = (
    "createProgram",
    "createCompilerHost",
    "createWatchProgram",
    "createLanguageService",
    "createDocumentRegistry",
    "createModuleResolutionCache",
    "getTypeChecker",
    "getTypeAtLocation",
    "getSymbolAtLocation",
    "getResolvedSignature",
    "getAliasedSymbol",
    "getPropertyOfType",
    "getPreEmitDiagnostics",
    "resolveModuleName",
    "parseJsonConfigFileContent",
    "parseConfigFileTextToJson",
    "readConfigFile",
    "findConfigFile",
    "getParsedCommandLineOfConfigFile",
    "getDefaultLibFilePath",
    "sys",
    "transpileModule",
    "transpile",
)

EXPECTED_CONSUMERS: dict[str, tuple[tuple[str, str], ...]] = {
    "typescript-eslint": (
        ("packages/config/eslint/index.js", "typescript-eslint"),
        ("apps/advantage-games/eslint.config.mjs", "@reading-advantage/config/eslint"),
    ),
    "architecture-enforcement-analyzer": (
        ("packages/architecture-enforcement/src/analyzer.ts", "typescript"),
        ("packages/architecture-enforcement/src/inventory.ts", "typescript"),
        ("packages/architecture-enforcement/src/counterexample-fixtures.ts", "typescript"),
        (
            "packages/backend/src/jobs/__tests__/durable-job-architecture.red.test.ts",
            "architecture-enforcement/src/analyzer",
        ),
    ),
    "domain-print-sync": (
        ("packages/domain/src/primary-books/print/sync.ts", "typescript"),
        ("tests/security-upgrade-adversarial.test.ts", "typescript"),
        ("tests/security-upgrade-p2-adversarial.test.ts", "typescript"),
    ),
    "marketing-phase-7-i18n-checker": (
        ("apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts", "typescript"),
    ),
    "activity-tutorial-checker": (
        ("packages/activity-tutorial/src/checker.ts", "typescript"),
    ),
    "ts-node": (
        ("apps/reading-advantage/package.json", "ts-node"),
        ("apps/primary-advantage/package.json", "ts-node"),
        ("apps/reading-advantage/jest.config.ts", "jest"),
        ("apps/advantage-games/jest.config.ts", "jest"),
    ),
    "tsup-dts": (
        ("packages/utils/package.json", "tsup"),
        ("packages/ui/tsup.config.ts", "dts"),
        ("packages/avatar-kit/package.json", "tsup"),
        ("packages/game-contracts/package.json", "tsup"),
        ("packages/auth-client/package.json", "tsup"),
    ),
}

EXPECTED_MEMBERS: dict[str, tuple[str, ...]] = {
    "typescript-eslint": (
        "createSourceFile",
        "SyntaxKind",
        "ScriptKind",
        "ScriptTarget",
        "sys",
    ),
    "architecture-enforcement-analyzer": (
        "SyntaxKind",
        "NodeFlags",
        "getLineAndCharacterOfPosition",
        "getStart",
        "Diagnostic",
        "DiagnosticCategory",
        "parseConfigFileTextToJson",
        "parseJsonConfigFileContent",
        "sys",
    ),
    "domain-print-sync": ("transpileModule", "ModuleKind", "ScriptTarget"),
    "marketing-phase-7-i18n-checker": (
        "createCompilerHost",
        "createProgram",
        "getTypeChecker",
        "getTypeAtLocation",
        "getSymbolAtLocation",
        "getAliasedSymbol",
        "getPropertyOfType",
        "getResolvedSignature",
        "SymbolFlags",
        "ModuleResolutionKind",
        "JsxEmit",
    ),
    "activity-tutorial-checker": (
        "createSourceFile",
        "SyntaxKind",
        "ScriptKind",
        "ScriptTarget",
        "Diagnostic",
    ),
    "ts-node": (
        "createLanguageService",
        "createDocumentRegistry",
        "transpileModule",
        "readConfigFile",
        "parseJsonConfigFileContent",
        "findConfigFile",
        "sys",
        "resolveModuleName",
    ),
    "tsup-dts": (
        "createProgram",
        "createCompilerHost",
        "getPreEmitDiagnostics",
        "parseJsonConfigFileContent",
        "sys",
    ),
}

TOOL_TOKENS: dict[str, tuple[str, ...]] = {
    "typescript-eslint": (
        "typescript-eslint",
        "@reading-advantage/config/eslint",
        "@typescript-eslint/typescript-estree",
        "eslint",
    ),
    "architecture-enforcement-analyzer": (
        "typescript",
        "architecture-enforcement/src/analyzer",
    ),
    "domain-print-sync": ("typescript", "transpileModule"),
    "marketing-phase-7-i18n-checker": ("typescript",),
    "activity-tutorial-checker": ("typescript",),
    "ts-node": ("ts-node", "jest"),
    "tsup-dts": ("tsup", "dts"),
}

TS_COMMON_NAMES = (
    "Node",
    "NodeFlags",
    "SourceFile",
    "SyntaxKind",
    "ScriptKind",
    "ScriptTarget",
    "Diagnostic",
    "DiagnosticCategory",
    "createSourceFile",
    "forEachChild",
    "getStart",
    "getEnd",
    "getLineAndCharacterOfPosition",
    "getLineStartOfPosition",
    "isIdentifier",
    "isCallExpression",
    "isPropertyAccessExpression",
    "isStringLiteral",
    "isFunctionDeclaration",
    "isImportDeclaration",
    "isExportDeclaration",
    "isVariableStatement",
    "isBlock",
    "isArrowFunction",
    "isAsExpression",
    "isAwaitExpression",
    "isBinaryExpression",
    "isCallExpression",
    "isClassDeclaration",
    "isElementAccessExpression",
    "isNewExpression",
    "isNonNullExpression",
    "isParameter",
    "isReturnStatement",
    "isSatisfiesExpression",
    "isShorthandPropertyAssignment",
    "isTypeOfExpression",
    "isTypeNode",
)

PROBE_NODE_SCRIPT = r"""
const fs = require('fs');
const path = require('path');
const dir = process.cwd();
const pkgDir = path.join(dir, 'node_modules', 'typescript');
const out = {version: null, root: null, unstable: [], error: null};
let pkg = null;
try {
  pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
} catch (error) {
  out.error = String(error && error.message);
}
out.version = pkg && pkg.version ? pkg.version : null;
if (pkg) {
  const map = pkg.exports || {};
  const keys = Object.keys(map).filter(function (key) {
    return key === '.' || key.indexOf('./unstable/') === 0;
  }).sort(function (left, right) {
    if (left === '.') return -1;
    if (right === '.') return 1;
    return left < right ? -1 : 1;
  });
  keys.forEach(function (key) {
    const spec = key === '.' ? 'typescript' : 'typescript/' + key.slice(2);
    const entry = {
      key: key,
      spec: spec,
      resolved: null,
      loaded: false,
      failed: false,
      error: null,
      exports: []
    };
    let resolved = null;
    try {
      resolved = require.resolve(spec, {paths: [dir]});
      entry.resolved = resolved;
    } catch (error) {
      entry.failed = true;
      entry.error = String(error && error.message);
    }
    if (resolved) {
      try {
        const mod = require(resolved);
        entry.exports = Object.keys(mod).sort();
        entry.loaded = true;
      } catch (error) {
        entry.failed = true;
        entry.error = String(error && error.message);
      }
    }
    if (key === '.') {
      out.root = entry;
    } else {
      out.unstable.push(entry);
    }
  });
}
process.stdout.write(JSON.stringify(out));
"""


def track_dir_resolve(track_id: str) -> Path:
    """Find the folder of a track.

    Args:
        track_id: The track identifier.

    Returns:
        The archive folder when it exists, otherwise the active track folder.
    """
    archive = REPO_ROOT / "measure" / "archive" / track_id
    if archive.is_dir():
        return archive
    return REPO_ROOT / "measure" / "tracks" / track_id


def _evidence_dir() -> Path:
    """Return the Phase 5 evidence folder of the track."""
    return track_dir_resolve(TRACK_ID) / "evidence" / "phase5"


def _decisions_path() -> Path:
    """Return the path of the decision record."""
    return _evidence_dir() / "tool-decisions.json"


def _control_gates_path() -> Path:
    """Return the path of the control gate record."""
    return _evidence_dir() / "control-gates.json"


def _phase_base() -> str:
    """Return the phase base commit from the environment."""
    return os.environ.get("P5_PHASE_BASE", "").strip()


def _read_text(path: Path) -> str | None:
    """Read a text file.

    Args:
        path: The file path.

    Returns:
        The text, or None when the file is missing or unreadable.
    """
    try:
        return path.read_text(encoding="utf-8")
    except (FileNotFoundError, NotADirectoryError, UnicodeDecodeError, OSError):
        return None


def _run_git(arguments: list[str]) -> tuple[int, str]:
    """Run a read-only git command in the repository.

    Args:
        arguments: The git arguments.

    Returns:
        The exit code and the combined output.
    """
    try:
        proc = subprocess.run(
            ["git", "-C", str(REPO_ROOT)] + arguments,
            capture_output=True,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError):
        return 1, "git could not run"
    return proc.returncode, proc.stdout + proc.stderr


def _git_ls_files() -> list[str]:
    """List the tracked files of the repository.

    Returns:
        The tracked paths in repository order.
    """
    code, output = _run_git(["ls-files", "-z"])
    if code != 0:
        return []
    return [item for item in output.split("\0") if item]


def _labeled_line_value(text: str, label: str) -> str | None:
    """Read a labeled value from the start of a log line.

    Args:
        text: The log text.
        label: The label with its `=` sign.

    Returns:
        The value, or None when no line starts with the label.
    """
    for line in text.splitlines():
        if line.startswith(label):
            return line[len(label):].strip()
    return None


def _labeled_int(text: str, label: str) -> int | None:
    """Read a labeled integer from the start of a log line.

    Args:
        text: The log text.
        label: The label with its `=` sign.

    Returns:
        The integer, or None when the label or the integer is absent.
    """
    value = _labeled_line_value(text, label)
    if value is None or not re.fullmatch(r"[0-9]+", value):
        return None
    return int(value)


def _log_count(text: str, label: str, alternative: str) -> int | None:
    """Read a labeled count from a log line.

    The helper reads the first label that the log holds. A gate may use the
    strategy label or the alternative label of the same value.

    Args:
        text: The log text.
        label: The first label with its `=` sign.
        alternative: The second label with its `=` sign.

    Returns:
        The integer, or None when no label holds an integer.
    """
    for name in (label, alternative):
        value = _labeled_int(text, name)
        if value is not None:
            return value
    return None


def latest_stable_7_0(versions: list[str]) -> str:
    """Pick the newest stable 7.0.x from a registry version list.

    Args:
        versions: Every version string from the registry query.

    Returns:
        The maximum of the entries that match `^7\\.0\\.\\d+$`.

    Raises:
        ValueError: When no entry matches.
    """
    stable = [item for item in versions if re.fullmatch(r"7\.0\.\d+", item)]
    if not stable:
        raise ValueError("no stable 7.0.x version in list")
    return max(stable, key=lambda item: tuple(int(part) for part in item.split(".")))


def js_api_members(source: str) -> list[str]:
    """List TypeScript API members used in one source file.

    The helper reads the default, namespace, and named import forms. It also
    reads the `require` form, which the Phase 3 helper did not read.

    Args:
        source: The source text.

    Returns:
        The sorted member names used through `typescript`.
    """
    users: set[str] = set()
    for match in re.finditer(
        r"^import\s+([A-Za-z_$][\w$]*)\s*(?:,|\s+from)\s*[\"']typescript[\"']",
        source,
        re.M,
    ):
        users.add(match.group(1))
    for match in re.finditer(
        r"^import\s+\*\s*as\s+([A-Za-z_$][\w$]*)\s+from\s+[\"']typescript[\"']",
        source,
        re.M,
    ):
        users.add(match.group(1))
    for match in re.finditer(
        r"^const\s+([A-Za-z_$][\w$]*)\s*=\s*require\([\"']typescript[\"']\)", source, re.M
    ):
        users.add(match.group(1))
    named: set[str] = set()
    for match in re.finditer(r"^import\s*\{([^}]*)\}\s*from\s*[\"']typescript[\"']", source, re.M):
        for raw in match.group(1).split(","):
            item = raw.strip()
            if not item:
                continue
            if " as " in item:
                item = item.split(" as ")[0].strip()
            if re.fullmatch(r"[A-Za-z_$][\w$]*", item):
                named.add(item)
    members: set[str] = set(named)
    for user in users:
        for match in re.finditer(r"\b" + re.escape(user) + r"\.([A-Za-z_$][\w$]*)", source):
            members.add(match.group(1))
    return sorted(members)


def escape_added(diff: str) -> list[str]:
    """Find type-safety escapes on added diff lines.

    Args:
        diff: A unified diff.

    Returns:
        The added lines that add an escape.
    """
    patterns = (
        re.compile(r"^\+\s*(?://|#|<!--)?\s*@ts-ignore\b"),
        re.compile(r"^\+\s*(?://|#|<!--)?\s*@ts-nocheck\b"),
        re.compile(r"^\+\s*(?://|#|<!--)?\s*@ts-expect-error\b"),
        re.compile(r'^\+\s*"ignoreBuildErrors"\s*:\s*true'),
        re.compile(r'^\+\s*"skipLibCheck"\s*:\s*true'),
        re.compile(r'^\+\s*"strict"\s*:\s*false'),
    )
    hits: list[str] = []
    for line in diff.splitlines():
        if line.startswith("+") and not line.startswith("+++"):
            if any(pattern.search(line) for pattern in patterns):
                hits.append(line)
    return hits


def typescript_resolutions(lock_text: str) -> set[str]:
    """Read every resolved TypeScript version from a lockfile text.

    The helper reads the package key form `typescript@<version>:` and the
    importer form `typescript:` with a `version:` line.

    Args:
        lock_text: The lockfile text.

    Returns:
        The set of resolved version strings.
    """
    versions: set[str] = set()
    for match in re.finditer(r"^\s{2}typescript@([^\s:]+):", lock_text, re.M):
        versions.add(match.group(1))
    for match in re.finditer(
        r"^\s{6}typescript:\n\s{8}specifier: [^\n]+\n\s{8}version: ([^\n]+)$",
        lock_text,
        re.M,
    ):
        versions.add(match.group(1).strip())
    return versions


def lock_section(lock_text: str, name: str) -> str:
    """Read one top-level section of a lockfile text.

    Args:
        lock_text: The lockfile text.
        name: The section name.

    Returns:
        The text of the section. An empty string when the section is absent.
    """
    lines = lock_text.splitlines()
    collected: list[str] = []
    inside = False
    for line in lines:
        if re.fullmatch(rf"{re.escape(name)}:", line):
            inside = True
            continue
        if inside:
            if line and not line.startswith(" "):
                break
            collected.append(line)
    return "\n".join(collected)


def yaml_block(text: str, name: str) -> dict[str, str]:
    """Read a flat mapping block from a YAML text.

    Args:
        text: The YAML text.
        name: The block name.

    Returns:
        The key and value pairs of the block. An empty map when the block is absent.
    """
    lines = text.splitlines()
    pairs: dict[str, str] = {}
    inside = False
    for line in lines:
        if re.fullmatch(rf"{re.escape(name)}:", line):
            inside = True
            continue
        if inside:
            if not line.startswith(" ") and line.strip():
                break
            match = re.fullmatch(r"\s+([^\s:]+):\s*(.*)", line)
            if match:
                pairs[match.group(1)] = match.group(2).strip().strip("'\"")
    return pairs


def _members_allow_list() -> set[str]:
    """Return every member name a row may record."""
    names: set[str] = set(NON_AST_MEMBERS)
    names.update(TS_COMMON_NAMES)
    for members in EXPECTED_MEMBERS.values():
        names.update(members)
    return names


def _probe_modules(facts: dict[str, Any]) -> dict[str, list[str]]:
    """Return the export names of every probe module.

    The key of the root module is `.`. The other keys are the `./unstable/*`
    keys of the exports map of the package.

    Args:
        facts: The probe facts of the node subprocess.

    Returns:
        The export names keyed by the exports-map key.
    """
    modules: dict[str, list[str]] = {}
    root = facts.get("root")
    if isinstance(root, dict):
        modules["."] = [name for name in root.get("exports", []) if isinstance(name, str)]
    for entry in facts.get("unstable", []):
        if isinstance(entry, dict) and isinstance(entry.get("key"), str):
            modules[entry["key"]] = [
                name for name in entry.get("exports", []) if isinstance(name, str)
            ]
    return modules


def _probe_kind(key: str, resolved: str) -> str:
    """Classify a probe module as a factory or a module.

    A factory builds AST nodes. It does not parse source text. The rule uses
    the exports-map key and the resolved path.

    Args:
        key: The exports-map key of the module.
        resolved: The resolved path of the module.

    Returns:
        `factory` when the key or the path names a factory, else `module`.
    """
    text = f"{key} {resolved}".lower()
    return "factory" if "factory" in text else "module"


def _probe_kinds(facts: dict[str, Any]) -> dict[str, str]:
    """Return the kind of every probe module.

    Args:
        facts: The probe facts of the node subprocess.

    Returns:
        The kind keyed by the exports-map key.
    """
    kinds: dict[str, str] = {}
    root = facts.get("root")
    if isinstance(root, dict):
        kinds["."] = _probe_kind(".", str(root.get("resolved") or ""))
    for entry in facts.get("unstable", []):
        if isinstance(entry, dict) and isinstance(entry.get("key"), str):
            kinds[entry["key"]] = _probe_kind(
                entry["key"], str(entry.get("resolved") or "")
            )
    return kinds


def _member_providers(modules: dict[str, list[str]]) -> dict[str, list[str]]:
    """Return the module keys that hold each export name.

    Args:
        modules: The export names keyed by the exports-map key.

    Returns:
        The module keys keyed by the export name.
    """
    providers: dict[str, list[str]] = {}
    for key in sorted(modules):
        for name in modules[key]:
            providers.setdefault(name, []).append(key)
    return providers


def _load_decisions(test: unittest.TestCase) -> dict[str, Any]:
    """Load the decision record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record.
    """
    path = _decisions_path()
    text = _read_text(path)
    if text is None:
        test.fail(f"Phase 5 decision record is missing: {path}")
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"Phase 5 decision record does not parse: {exc}")
    assert isinstance(record, dict)
    return record


def _load_control_gates(test: unittest.TestCase) -> dict[str, Any]:
    """Load the control gate record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record.
    """
    path = _control_gates_path()
    text = _read_text(path)
    if text is None:
        test.fail(f"Phase 5 control gate record is missing: {path}")
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"Phase 5 control gate record does not parse: {exc}")
    assert isinstance(record, dict)
    return record


def _row_by_tool(record: dict[str, Any], tool: str) -> dict[str, Any]:
    """Return the row of one tool from the decision record.

    Args:
        record: The decision record.
        tool: The tool id.

    Returns:
        The row mapping.
    """
    for row in record.get("rows", []):
        if isinstance(row, dict) and row.get("tool") == tool:
            return row
    return {}


def _row_members(row: dict[str, Any]) -> set[str]:
    """Return the union of the member names of a row.

    Args:
        row: The decision row.

    Returns:
        The member names.
    """
    members: set[str] = set()
    for consumer in row.get("consumers", []):
        if isinstance(consumer, dict):
            for member in consumer.get("members", []):
                if isinstance(member, str):
                    members.add(member)
    return members


def _row_consumer_files(row: dict[str, Any]) -> list[str]:
    """Return the consumer file paths of a row.

    Args:
        row: The decision row.

    Returns:
        The consumer paths.
    """
    files: list[str] = []
    for consumer in row.get("consumers", []):
        if isinstance(consumer, dict) and isinstance(consumer.get("file"), str):
            files.append(consumer["file"])
    return files


def _row_strings(node: Any) -> list[str]:
    """Return every string value of a JSON node.

    Args:
        node: The JSON node.

    Returns:
        The string values.
    """
    values: list[str] = []
    if isinstance(node, dict):
        for value in node.values():
            values.extend(_row_strings(value))
    elif isinstance(node, list):
        for value in node:
            values.extend(_row_strings(value))
    elif isinstance(node, str):
        values.append(node)
    return values


def _row_is_direct(tool: str) -> bool:
    """Decide whether a row reads the TypeScript package directly.

    Args:
        tool: The tool id.

    Returns:
        True when an expected consumer file imports `typescript` directly.
    """
    for path, _token in EXPECTED_CONSUMERS[tool]:
        text = _read_text(REPO_ROOT / path)
        if text is None:
            continue
        if re.search(IMPORTER_PATTERN, text):
            return True
    return False


def _direct_typescript_importers() -> list[str] | None:
    """Recompute the direct TypeScript importers of the product code.

    Returns:
        The sorted repository paths, or None when the scan failed.
    """
    try:
        proc = subprocess.run(
            [
                "rg",
                "-l",
                "--glob",
                "!node_modules",
                "--glob",
                "!.next",
                "--glob",
                "!dist",
                "--glob",
                "!.turbo",
                "--glob",
                "!.git",
                IMPORTER_PATTERN,
                *IMPORTER_SCAN_ROOTS,
            ],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            timeout=300,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if proc.returncode == 2:
        return None
    if proc.returncode not in (0, 1):
        return None
    return sorted(item for item in proc.stdout.splitlines() if item.strip())


def _eslint_config_files() -> list[str]:
    """List the ESLint configuration files of the repository.

    Returns:
        The repository paths of every ESLint config.
    """
    files: list[str] = []
    for path in _git_ls_files():
        name = Path(path).name
        if name.startswith("eslint.config."):
            files.append(path)
        elif path.startswith("packages/config/eslint/") and name.endswith((".js", ".mjs", ".cjs")):
            files.append(path)
    return sorted(files)


def _eslint_type_aware_count() -> int:
    """Count the ESLint configs that enable a type-aware rule set.

    Returns:
        The number of configs that set `project`, `projectService`, or a
        `*TypeChecked` set.
    """
    count = 0
    for path in _eslint_config_files():
        text = _read_text(REPO_ROOT / path)
        if text is None:
            continue
        if re.search(TYPE_AWARE_PATTERN, text):
            count += 1
    return count


def _probe_facts(test: unittest.TestCase) -> dict[str, Any]:
    """Read the probe facts with a fresh node subprocess.

    Args:
        test: The calling test case.

    Returns:
        The probe facts of the installed TypeScript 7 package.
    """
    probe_dir = os.environ.get("P5_PROBE_DIR", "").strip()
    if not probe_dir:
        test.fail("P5_PROBE_DIR is unset; the probe tree is required")
    directory = Path(probe_dir)
    package_json = directory / "node_modules" / "typescript" / "package.json"
    if _read_text(package_json) is None:
        test.fail(f"probe tree has no TypeScript install: {package_json}")
    try:
        proc = subprocess.run(
            ["node", "-e", PROBE_NODE_SCRIPT],
            cwd=str(directory),
            capture_output=True,
            text=True,
            timeout=300,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        test.fail(f"node could not read the probe tree: {exc}")
    if proc.returncode != 0:
        test.fail(f"node probe failed in {directory}: {proc.stderr.strip()}")
    try:
        facts = json.loads(proc.stdout)
    except json.JSONDecodeError as exc:
        test.fail(f"node probe output does not parse: {exc}")
    assert isinstance(facts, dict)
    return facts


def _registry_versions(test: unittest.TestCase) -> list[str]:
    """Read the registry version list from the Phase 5 evidence.

    Args:
        test: The calling test case.

    Returns:
        The version strings of the labeled line `TS7_VERSIONS=`.
    """
    evidence = _evidence_dir()
    if not evidence.is_dir():
        test.fail(f"Phase 5 evidence folder is missing: {evidence}")
    found: list[str] = []
    for path in sorted(evidence.rglob("*")):
        if not path.is_file():
            continue
        text = _read_text(path)
        if text is None:
            continue
        value = _labeled_line_value(text, "TS7_VERSIONS=")
        if value:
            found.extend(item.strip() for item in value.split(",") if item.strip())
    if not found:
        test.fail("no log under evidence/phase5 holds the labeled line TS7_VERSIONS=")
    return found


def _evidence_log(test: unittest.TestCase, value: Any, what: str) -> tuple[Path, str]:
    """Read a Phase 5 evidence log named by the record.

    Args:
        test: The calling test case.
        value: The path value from the record.
        what: The field name for the message.

    Returns:
        The log path and its text.
    """
    if not isinstance(value, str) or not value:
        test.fail(f"record field {what} is not a log path")
    path = REPO_ROOT / value
    text = _read_text(path)
    if text is None:
        test.fail(f"Phase 5 log is missing or unreadable: {value}")
    return path, text


def _no_forbidden_keys(test: unittest.TestCase, node: Any, where: str) -> None:
    """Fail when a mapping key names a hash field.

    Args:
        test: The calling test case.
        node: The JSON node to scan.
        where: The location for the message.
    """
    if isinstance(node, dict):
        for key, value in node.items():
            if key in FORBIDDEN_KEY_NAMES:
                test.fail(f"Phase 5 record holds a hash key {key!r} at {where}")
            _no_forbidden_keys(test, value, f"{where}.{key}")
    elif isinstance(node, list):
        for index, value in enumerate(node):
            _no_forbidden_keys(test, value, f"{where}[{index}]")


def _green_path_is_allowed(path: str) -> bool:
    """Decide whether a Green commit path stays in the Phase 5 scope.

    Args:
        path: A repository relative path from a Green commit.

    Returns:
        True when a Green commit may touch the path.
    """
    if path == PLAN_REL:
        return True
    if path == TEST_MODULE_REL:
        return True
    if path == TECH_DEBT_REL:
        return True
    if path.startswith(EVIDENCE_REL + "/"):
        return True
    if path.startswith(RUNS_REL + "/"):
        return True
    return False


class P5HelperTests(unittest.TestCase):
    """Guards for the pure helpers that the Phase 5 tests reuse."""

    def test_latest_stable_picks_numeric_max(self) -> None:
        """The helper picks 7.0.10 over 7.0.2 by numeric order."""
        self.assertEqual(
            latest_stable_7_0(["7.0.2", "7.0.10", "7.0.1-rc", "7.1.0-beta"]),
            "7.0.10",
        )

    def test_latest_stable_rejects_prerelease(self) -> None:
        """A pre-release never wins over a stable patch."""
        self.assertEqual(latest_stable_7_0(["7.0.1-rc", "7.0.2"]), "7.0.2")

    def test_latest_stable_rejects_empty(self) -> None:
        """An empty stable list raises instead of passing by default."""
        with self.assertRaises(ValueError):
            latest_stable_7_0(["7.1.0-beta", "6.9.9"])

    def test_js_api_members_lists_import_forms(self) -> None:
        """Default, namespace, and named imports give their members."""
        source = (
            "import ts from \"typescript\";\n"
            "import * as tsc from \"typescript\";\n"
            "import { createProgram, ScriptKind as Kind } from \"typescript\";\n"
            "ts.createSourceFile();\n"
            "tsc.ScriptTarget.ESNext;\n"
        )
        members = js_api_members(source)
        for name in ("createProgram", "createSourceFile", "ScriptKind", "ScriptTarget"):
            self.assertIn(name, members)

    def test_js_api_members_reads_the_require_form(self) -> None:
        """The require form gives its members too."""
        source = "const ts = require(\"typescript\") as typeof import(\"typescript\");\n" "ts.transpileModule(code, {});\n"
        self.assertIn("transpileModule", js_api_members(source))

    def test_js_api_members_ignores_other_packages(self) -> None:
        """A member of another package never enters the list."""
        source = "import ts from \"typescript\";\n" "import x from \"other\";\n" "x.createProgram();\n"
        self.assertNotIn("createProgram", js_api_members(source))

    def test_escape_added_finds_anchored_escapes(self) -> None:
        """Added escape lines match and plain words do not."""
        diff = "+// @ts-ignore\n+const a = 1;\n+const never = 2;\n"
        self.assertEqual(len(escape_added(diff)), 1)

    def test_escape_added_ignores_context_lines(self) -> None:
        """A removed line never counts as an added escape."""
        diff = "-// @ts-ignore\n+const a = 1;\n"
        self.assertEqual(escape_added(diff), [])

    def test_typescript_resolutions_reads_the_key_form(self) -> None:
        """The package key form gives its version."""
        lock = "packages:\n\n  typescript@5.9.3:\n    resolution: {}\n"
        self.assertEqual(typescript_resolutions(lock), {"5.9.3"})

    def test_typescript_resolutions_reads_the_importer_form(self) -> None:
        """The importer form gives its version."""
        lock = (
            "importers:\n\n  .:\n    dependencies:\n"
            "      typescript:\n        specifier: 5.9.3\n        version: 5.9.3\n"
        )
        self.assertEqual(typescript_resolutions(lock), {"5.9.3"})

    def test_typescript_resolutions_finds_a_synthetic_seven(self) -> None:
        """A synthetic lock with a TypeScript 7 key gives the version 7."""
        lock = "packages:\n\n  typescript@7.0.2:\n    resolution: {}\n"
        self.assertIn("7.0.2", typescript_resolutions(lock))

    def test_non_ast_members_are_unique_identifiers(self) -> None:
        """The list of non-AST members holds unique identifier names."""
        self.assertEqual(len(NON_AST_MEMBERS), len(set(NON_AST_MEMBERS)))
        for name in NON_AST_MEMBERS:
            self.assertRegex(name, r"^[A-Za-z_$][\w$]*$")

    def test_expected_sets_cover_the_seven_tools(self) -> None:
        """Every tool id has a consumer set and a member set."""
        self.assertEqual(len(TOOL_IDS), 7)
        for tool in TOOL_IDS:
            self.assertTrue(EXPECTED_CONSUMERS[tool], tool)
            self.assertTrue(EXPECTED_MEMBERS[tool], tool)


class P5RootFreezeTests(unittest.TestCase):
    """Guards that hold the root files at the phase base."""

    def test_root_files_equal_phase_base(self) -> None:
        """The five root files equal the phase base at the commit and in the tree."""
        base = _phase_base()
        if not base:
            self.fail("P5_PHASE_BASE is unset or empty")
        code, output = _run_git(["cat-file", "-t", base])
        if code != 0 or output.strip() != "commit":
            self.fail(f"P5_PHASE_BASE does not resolve to a commit: {base}")
        self.assertNotEqual(base, ACTIVATION_SHA)
        code, _ = _run_git(["merge-base", "--is-ancestor", ACTIVATION_SHA, base])
        self.assertEqual(code, 0, "the phase base must descend from the activation commit")
        code, output = _run_git(["show", f"{base}:{STRATEGY_REL}"])
        self.assertEqual(code, 0, output)
        self.assertIn("## 7a. Phase 5", output)
        code, output = _run_git(["diff", "--quiet", base, "--", *ROOT_FREEZE_PATHS])
        self.assertEqual(code, 0, output)
        code, output = _run_git(["diff", "--quiet", base, "HEAD", "--", *ROOT_FREEZE_PATHS])
        self.assertEqual(code, 0, output)

    def test_root_pin_values(self) -> None:
        """The root override and the lock hold TypeScript 5.9.3."""
        workspace = _read_text(REPO_ROOT / "pnpm-workspace.yaml")
        self.assertIsNotNone(workspace)
        overrides = yaml_block(workspace, "overrides")
        self.assertEqual(overrides.get("typescript"), "5.9.3")
        lock = _read_text(REPO_ROOT / "pnpm-lock.yaml")
        self.assertIsNotNone(lock)
        packages = lock_section(lock, "packages")
        keys = re.findall(r"^\s{2}typescript@([^\s:]+):", packages, re.M)
        self.assertEqual(keys, ["5.9.3"])
        self.assertIn("5.9.3", typescript_resolutions(lock))

    def test_no_blanket_forms(self) -> None:
        """The overrides and the catalog hold no blanket TypeScript form."""
        workspace = _read_text(REPO_ROOT / "pnpm-workspace.yaml")
        self.assertIsNotNone(workspace)
        overrides = yaml_block(workspace, "overrides")
        for key, value in overrides.items():
            self.assertNotIn("typescript@", key)
            if value.startswith("npm:"):
                target = value.split("@")[0].replace("npm:", "").strip()
                self.assertNotEqual(target, "typescript")
        catalog = yaml_block(workspace, "catalog")
        self.assertNotIn("typescript", catalog)


class P5ScopeTests(unittest.TestCase):
    """Guards that hold the Green commits inside the Phase 5 scope."""

    def test_green_commits_scope(self) -> None:
        """Every Green commit touches only the Phase 5 paths."""
        commits = os.environ.get("P5_GREEN_COMMITS", "").strip()
        if not commits:
            self.fail("P5_GREEN_COMMITS is unset or empty")
        base = _phase_base()
        if not base:
            self.fail("P5_PHASE_BASE is unset or empty")
        for commit in commits.split():
            code, output = _run_git(["cat-file", "-t", commit])
            if code != 0 or output.strip() != "commit":
                self.fail(f"Green commit does not resolve: {commit}")
            code, output = _run_git(["show", "--name-only", "--format=", commit])
            if code != 0:
                self.fail(f"Green commit paths could not be read: {commit}")
            for line in output.splitlines():
                path = line.strip()
                if not path:
                    continue
                self.assertTrue(
                    _green_path_is_allowed(path),
                    f"Green commit {commit} touches an out-of-scope path: {path}",
                )


class P5DecisionTests(unittest.TestCase):
    """Guards for the Task 1 decision record and the control gates."""

    def _decisions(self) -> dict[str, Any]:
        """Return the decision record, or fail the test."""
        return _load_decisions(self)

    def _rows(self) -> list[dict[str, Any]]:
        """Return the seven decision rows in order."""
        record = self._decisions()
        rows = record.get("rows")
        if not isinstance(rows, list):
            self.fail("decision record field rows is not a list")
        return [row for row in rows if isinstance(row, dict)]

    def test_decision_record_parses(self) -> None:
        """The record holds its keys, its seven rows, and no hash field."""
        record = self._decisions()
        for key in (
            "schema_version",
            "phase_base_sha",
            "ts7_chosen",
            "probe",
            "rows",
            "routed",
            "root_pin",
            "gates",
        ):
            self.assertIn(key, record)
        _no_forbidden_keys(self, record, "record")
        base = _phase_base()
        self.assertTrue(base)
        self.assertEqual(record.get("phase_base_sha"), base)
        rows = self._rows()
        self.assertEqual(len(rows), 7)
        self.assertEqual([row.get("tool") for row in rows], list(TOOL_IDS))

    def test_row_typescript_escape_consumers(self) -> None:
        """The typescript-eslint row names its consumer files and lines."""
        self._check_consumers("typescript-eslint")

    def test_row_analyzer_consumers(self) -> None:
        """The analyzer row names its consumer files and lines."""
        self._check_consumers("architecture-enforcement-analyzer")

    def test_row_print_sync_consumers(self) -> None:
        """The print sync row names its consumer files and lines."""
        self._check_consumers("domain-print-sync")

    def test_row_marketing_consumers(self) -> None:
        """The marketing checker row names its consumer files and lines."""
        self._check_consumers("marketing-phase-7-i18n-checker")

    def test_row_activity_tutorial_consumers(self) -> None:
        """The tutorial checker row names its consumer files and lines."""
        self._check_consumers("activity-tutorial-checker")

    def test_row_ts_node_consumers(self) -> None:
        """The ts-node row names its consumer files and lines."""
        self._check_consumers("ts-node")

    def test_row_tsup_dts_consumers(self) -> None:
        """The tsup declaration row names its consumer files and lines."""
        self._check_consumers("tsup-dts")

    def _check_consumers(self, tool: str) -> None:
        """Check the consumer list of one row.

        Args:
            tool: The tool id.
        """
        row = _row_by_tool(self._decisions(), tool)
        self.assertTrue(row, f"the decision record has no row for {tool}")
        consumers = row.get("consumers")
        self.assertIsInstance(consumers, list)
        assert isinstance(consumers, list)
        self.assertTrue(consumers, f"the {tool} row has no consumer")
        expected = dict(EXPECTED_CONSUMERS[tool])
        tokens = TOOL_TOKENS[tool]
        recorded_files: list[str] = []
        for consumer in consumers:
            self.assertIsInstance(consumer, dict)
            assert isinstance(consumer, dict)
            path = consumer.get("file")
            self.assertIsInstance(path, str)
            assert isinstance(path, str)
            text = _read_text(REPO_ROOT / path)
            self.assertIsNotNone(text, f"the {tool} consumer file is missing: {path}")
            assert text is not None
            token = expected.get(path)
            if token is None:
                hit = [item for item in tokens if item in text]
                self.assertTrue(
                    hit,
                    f"the {tool} row names a consumer without a proof: {path}",
                )
            else:
                self.assertIn(token, text, f"the {tool} consumer file lost its proof: {path}")
            recorded_files.append(path)
            lines = consumer.get("lines")
            self.assertIsInstance(lines, list)
            assert isinstance(lines, list)
            self.assertTrue(lines, f"the {tool} consumer {path} has no line")
            source_lines = text.splitlines()
            for number in lines:
                self.assertIsInstance(number, int)
                assert isinstance(number, int)
                self.assertGreaterEqual(number, 1)
                self.assertLessEqual(number, len(source_lines))
                line_text = source_lines[number - 1]
                members = consumer.get("members")
                member_names = members if isinstance(members, list) else []
                hit = any(name in line_text for name in member_names if isinstance(name, str))
                if not hit:
                    hit = any(item in line_text for item in tokens)
                self.assertTrue(
                    hit,
                    f"the {tool} consumer {path} line {number} holds no import or call",
                )
        for path in expected:
            self.assertIn(path, recorded_files, f"the {tool} row lost the consumer {path}")

    def test_row_typescript_escape_members(self) -> None:
        """The typescript-eslint row names its member list."""
        self._check_members("typescript-eslint")

    def test_row_analyzer_members(self) -> None:
        """The analyzer row names its member list."""
        self._check_members("architecture-enforcement-analyzer")

    def test_row_print_sync_members(self) -> None:
        """The print sync row names its member list."""
        self._check_members("domain-print-sync")

    def test_row_marketing_members(self) -> None:
        """The marketing checker row names its member list."""
        self._check_members("marketing-phase-7-i18n-checker")

    def test_row_activity_tutorial_members(self) -> None:
        """The tutorial checker row names its member list."""
        self._check_members("activity-tutorial-checker")

    def test_row_ts_node_members(self) -> None:
        """The ts-node row names its member list."""
        self._check_members("ts-node")

    def test_row_tsup_dts_members(self) -> None:
        """The tsup declaration row names its member list."""
        self._check_members("tsup-dts")

    def _check_members(self, tool: str) -> None:
        """Check the member list of one row.

        Args:
            tool: The tool id.
        """
        row = _row_by_tool(self._decisions(), tool)
        self.assertTrue(row, f"the decision record has no row for {tool}")
        members = _row_members(row)
        self.assertTrue(members, f"the {tool} row has no member")
        for name in EXPECTED_MEMBERS[tool]:
            self.assertIn(name, members, f"the {tool} row lost the member {name}")
        if _row_is_direct(tool):
            source = ""
            for path in _row_consumer_files(row):
                text = _read_text(REPO_ROOT / path)
                if text is not None:
                    source += text
            self.assertTrue(source, f"the {tool} row has no readable consumer")
            for name in members:
                self.assertRegex(
                    source,
                    rf"\b{re.escape(name)}\b",
                    f"the {tool} row names a member the code never uses: {name}",
                )
        else:
            allowed = _members_allow_list()
            for name in members:
                self.assertIn(
                    name,
                    allowed,
                    f"the {tool} row names an unknown TypeScript member: {name}",
                )

    def test_eslint_not_type_aware(self) -> None:
        """The recorded type-aware count equals the recomputed count."""
        record = self._decisions()
        row = _row_by_tool(record, "typescript-eslint")
        self.assertTrue(row, "the decision record has no typescript-eslint row")
        count = _eslint_type_aware_count()
        self.assertEqual(row.get("eslint_type_aware_configs"), count)
        _path, log_text = _evidence_log(self, row.get("eslint_type_aware_log"), "eslint_type_aware_log")
        value = _labeled_line_value(log_text, "ESLINT_TYPE_AWARE_CONFIGS=")
        self.assertIsNotNone(value, "the eslint log has no ESLINT_TYPE_AWARE_CONFIGS line")
        assert value is not None
        self.assertEqual(value, str(count))
        spec = row.get("spec_feature_needed")
        self.assertIsInstance(spec, str)
        assert isinstance(spec, str)
        self.assertIn("type-aware", spec.lower())
        current = row.get("current_code_feature")
        self.assertIsInstance(current, str)
        assert isinstance(current, str)
        self.assertTrue(current.strip())
        if count == 0:
            self.assertEqual(row.get("spec_alignment"), "current-code")
            self.assertNotIn(
                "type-aware",
                current.lower(),
                "the row hides the syntax-only mismatch of the current code",
            )

    def test_member_map_parse_only(self) -> None:
        """A parse-only row maps every member to a real node type."""
        record = self._decisions()
        rows = self._rows()
        self.assertTrue(rows)
        for row in rows:
            tool = row.get("tool")
            members = _row_members(row)
            if any(name in NON_AST_MEMBERS for name in members):
                continue
            member_map = row.get("member_map")
            self.assertIsInstance(member_map, dict, f"the {tool} row has no member map")
            assert isinstance(member_map, dict)
            for name in members:
                self.assertIn(name, member_map, f"the {tool} row maps no node type for {name}")
                target = member_map[name]
                self.assertIsInstance(target, str)
                assert isinstance(target, str)
                if target == "none":
                    self.assertEqual(
                        row.get("decision"),
                        "pin",
                        f"the {tool} row maps a member to none without a pin",
                    )
                    continue
                self.assertTrue(
                    self._node_type_exists(target),
                    f"the {tool} row maps a node type the parser does not declare: {target}",
                )

    def _node_type_exists(self, node_type: str) -> bool:
        """Check that a node type exists in the parser type file of state A.

        Args:
            node_type: The parser node type name.

        Returns:
            True when a type file of the control install declares the name.
        """
        ctrl_dir = os.environ.get("P5_CTRL_DIR", "").strip()
        if not ctrl_dir:
            return False
        base = Path(ctrl_dir) / "node_modules"
        if not base.is_dir():
            return False
        for package in ("oxc-parser", "@oxc-parser", "oxc-parser-types"):
            folder = base / package
            if not folder.is_dir():
                continue
            for type_file in sorted(folder.rglob("*.d.ts")):
                text = _read_text(type_file)
                if text is None:
                    continue
                if re.search(rf"\b{re.escape(node_type)}\b", text):
                    return True
        return False

    def test_unlisted_importers_closed(self) -> None:
        """Every direct TypeScript importer belongs to a row or to `routed`."""
        record = self._decisions()
        importers = _direct_typescript_importers()
        self.assertIsNotNone(importers, "the importer scan failed")
        assert importers is not None
        self.assertTrue(importers, "the importer scan found no importer")
        covered: set[str] = set()
        for row in self._rows():
            covered.update(_row_consumer_files(row))
        routed = record.get("routed")
        self.assertIsInstance(routed, list)
        assert isinstance(routed, list)
        routed_files: list[str] = []
        for entry in routed:
            self.assertIsInstance(entry, dict)
            assert isinstance(entry, dict)
            path = entry.get("file")
            self.assertIsInstance(path, str)
            assert isinstance(path, str)
            self.assertIn(entry.get("owner"), ROUTED_OWNERS)
            routed_files.append(path)
        for path in importers:
            self.assertTrue(
                path in covered or path in routed_files,
                f"no decision row owns the TypeScript importer {path}",
            )
        for path in routed_files:
            self.assertIn(
                path,
                importers,
                f"the routed entry {path} is not a direct TypeScript importer",
            )

    def test_probe_recomputed(self) -> None:
        """The probe facts equal a fresh node read of the probe tree."""
        record = self._decisions()
        probe = record.get("probe")
        self.assertIsInstance(probe, dict)
        assert isinstance(probe, dict)
        facts = _probe_facts(self)
        modules = _probe_modules(facts)
        kinds = _probe_kinds(facts)
        root = facts.get("root")
        self.assertIsInstance(root, dict)
        assert isinstance(root, dict)
        self.assertTrue(root.get("loaded"), "the probe root export did not load")
        self.assertEqual(sorted(probe.get("root_exports", [])), sorted(modules["."]))
        unstable = [entry for entry in facts.get("unstable", []) if isinstance(entry, dict)]
        loaded = [entry for entry in unstable if entry.get("loaded")]
        failed = [entry for entry in unstable if entry.get("failed")]
        self.assertEqual(probe.get("unstable_files"), len(unstable))
        self.assertEqual(probe.get("unstable_loaded"), len(loaded))
        self.assertEqual(probe.get("unstable_failed"), len(failed))
        self.assertEqual(len(loaded) + len(failed), len(unstable))
        self.assertGreater(len(unstable), 0, "the package has no ./unstable/ export key")
        recorded_exports = probe.get("unstable_exports")
        self.assertIsInstance(recorded_exports, dict)
        assert isinstance(recorded_exports, dict)
        expected_keys = sorted(key for key in modules if key != ".")
        self.assertEqual(sorted(recorded_exports), expected_keys)
        for key in expected_keys:
            self.assertEqual(sorted(recorded_exports[key]), sorted(modules[key]))
        recorded_kinds = probe.get("unstable_kinds")
        self.assertIsInstance(recorded_kinds, dict)
        assert isinstance(recorded_kinds, dict)
        self.assertEqual(sorted(recorded_kinds), expected_keys)
        for key in expected_keys:
            self.assertEqual(recorded_kinds[key], kinds[key])
        versions = _registry_versions(self)
        chosen = latest_stable_7_0(versions)
        self.assertEqual(record.get("ts7_chosen"), chosen)
        self.assertEqual(facts["version"], chosen)
        _path, log_text = _evidence_log(self, probe.get("log"), "probe.log")
        chosen_label = _labeled_line_value(log_text, "TS_CHOSEN=")
        if chosen_label is None:
            chosen_label = _labeled_line_value(log_text, "PKG_VERSION=")
        self.assertEqual(chosen_label, chosen)
        self.assertEqual(_labeled_line_value(log_text, "TSC_VERSION="), f"Version {chosen}")
        self.assertEqual(_log_count(log_text, "UNSTABLE_FILES=", "EXPORT_MAP_UNSTABLE_KEYS="), len(unstable))
        self.assertEqual(_log_count(log_text, "UNSTABLE_LOADED=", "EXPORT_MAP_UNSTABLE_LOADED="), len(loaded))
        self.assertEqual(_log_count(log_text, "UNSTABLE_FAILED=", "EXPORT_MAP_UNSTABLE_FAILED="), len(failed))
        root_value = _labeled_line_value(log_text, "TS_ROOT_EXPORTS=")
        self.assertIsNotNone(root_value, "the probe log has no TS_ROOT_EXPORTS line")
        assert root_value is not None
        if re.fullmatch(r"[0-9]+", root_value):
            self.assertEqual(int(root_value), len(modules["."]))
        else:
            logged = {item.strip() for item in root_value.split(",") if item.strip()}
            self.assertEqual(logged, set(modules["."]))

    def test_absent_present_recomputed(self) -> None:
        """The absent and present members equal the probe exports."""
        record = self._decisions()
        facts = _probe_facts(self)
        modules = _probe_modules(facts)
        kinds = _probe_kinds(facts)
        providers = _member_providers(modules)
        for row in self._rows():
            tool = row.get("tool")
            members = _row_members(row)
            self.assertTrue(members, f"the {tool} row has no member")
            usable: dict[str, list[str]] = {}
            factory_only: list[str] = []
            for name in members:
                keys = providers.get(name, [])
                good = [key for key in keys if kinds.get(key) != "factory"]
                if good:
                    usable[name] = good
                elif keys:
                    factory_only.append(name)
            present = sorted(usable)
            absent = sorted(name for name in members if name not in usable)
            recorded_present = row.get("present_members")
            self.assertIsInstance(recorded_present, list)
            assert isinstance(recorded_present, list)
            recorded_names = sorted(
                entry.get("member")
                for entry in recorded_present
                if isinstance(entry, dict)
            )
            self.assertEqual(recorded_names, present, f"the {tool} row misstates its present members")
            for entry in recorded_present:
                assert isinstance(entry, dict)
                name = entry.get("member")
                export_path = entry.get("export_path")
                self.assertIsInstance(export_path, str)
                assert isinstance(export_path, str)
                self.assertIn(
                    export_path,
                    usable.get(name, []),
                    f"the {tool} row names a wrong export path for {name}",
                )
                self.assertEqual(
                    entry.get("kind"),
                    kinds.get(export_path),
                    f"the {tool} row names a wrong kind for {name}",
                )
            self.assertEqual(
                sorted(row.get("absent_members", [])),
                absent,
                f"the {tool} row misstates its absent members",
            )
            self.assertEqual(
                sorted(row.get("factory_only_members", [])),
                sorted(factory_only),
                f"the {tool} row misstates its factory-only members",
            )
            recorded_providers = row.get("member_providers")
            self.assertIsInstance(recorded_providers, dict)
            assert isinstance(recorded_providers, dict)
            for name in sorted(members):
                self.assertIn(name, recorded_providers, f"the {tool} row names no provider for {name}")
                self.assertEqual(
                    sorted(recorded_providers[name]),
                    sorted(providers.get(name, [])),
                    f"the {tool} row names a wrong provider for {name}",
                )

    def test_decision_rules(self) -> None:
        """The rules D1, D2, D4, and D5 hold for every row."""
        record = self._decisions()
        rows = self._rows()
        self.assertEqual(len(rows), 7)
        for row in rows:
            tool = row.get("tool")
            decision = row.get("decision")
            self.assertIn(decision, DECISION_VALUES, f"the {tool} row has an unknown decision")
            replacement = row.get("replacement")
            self.assertIsInstance(replacement, dict)
            assert isinstance(replacement, dict)
            self.assertIn(replacement.get("class"), REPLACEMENT_CLASSES)
            self.assertTrue(replacement.get("name"))
            self.assertIsInstance(replacement.get("viable"), bool)
            unmet = replacement.get("unmet")
            self.assertIsInstance(unmet, list)
            assert isinstance(unmet, list)
            absent = row.get("absent_members")
            self.assertIsInstance(absent, list)
            assert isinstance(absent, list)
            members = _row_members(row)
            self.assertTrue(members, f"the {tool} row has no member")
            resolver = row.get("resolver_origin")
            self.assertIsInstance(resolver, str)
            assert isinstance(resolver, str)
            self.assertGreaterEqual(len(resolver.strip()), 8)
            self.assertIn("/", resolver, f"the {tool} row names no resolver origin path")
            feature = row.get("feature_needed")
            self.assertIsInstance(feature, str)
            assert isinstance(feature, str)
            self.assertTrue(feature.strip(), f"the {tool} row names no needed feature")
            self.assertEqual(row.get("control_gate"), GATE_FOR_TOOL[tool])
            phase_gate = row.get("phase_gate")
            self.assertIsInstance(phase_gate, str)
            assert isinstance(phase_gate, str)
            self.assertIn(GATE_FOR_TOOL[tool], phase_gate)
            if replacement.get("class") == "ast-parser":
                for name in members:
                    self.assertNotIn(
                        name,
                        NON_AST_MEMBERS,
                        f"the {tool} row rejects AST-only for the member {name}",
                    )
            if decision == "pin":
                self.assertTrue(absent, f"the {tool} pin row has no absent member")
                self.assertFalse(replacement.get("viable"))
                self.assertTrue(unmet, f"the {tool} pin row names no unmet replacement")
                probe_log = replacement.get("probe_log")
                self.assertIsInstance(probe_log, str)
                assert isinstance(probe_log, str)
                self.assertTrue(probe_log.startswith(EVIDENCE_REL + "/"))
                _evidence_log(self, probe_log, f"{tool} replacement.probe_log")
                pin = row.get("pin")
                self.assertIsInstance(pin, dict)
                assert isinstance(pin, dict)
                self.assertEqual(pin.get("version"), "5.9.3")
                self.assertIn(pin.get("mechanism"), PIN_MECHANISMS)
                scope = pin.get("scope")
                self.assertIsInstance(scope, str)
                assert isinstance(scope, str)
                self.assertTrue(scope.strip())
                self.assertNotIn(",", scope)
                self.assertNotIn(" ", scope)
                why = pin.get("why_absent")
                self.assertIsInstance(why, list)
                assert isinstance(why, list)
                self.assertTrue(why, f"the {tool} pin row names no absent reason")
                for name in why:
                    self.assertIn(name, absent)
                for name in row.get("factory_only_members", []):
                    self.assertIn(
                        name,
                        why,
                        f"the {tool} pin row hides the factory-only member {name}",
                    )
            else:
                self.assertTrue(replacement.get("viable"))
                self.assertIsNone(row.get("pin"))
                probe_log = replacement.get("probe_log")
                self.assertIsInstance(probe_log, str)
                assert isinstance(probe_log, str)
                self.assertTrue(probe_log.startswith(EVIDENCE_REL + "/"))
                _evidence_log(self, probe_log, f"{tool} replacement.probe_log")
                covered = replacement.get("covered_members")
                self.assertIsInstance(covered, list)
                assert isinstance(covered, list)
                not_needed = replacement.get("not_needed")
                self.assertIsInstance(not_needed, dict)
                assert isinstance(not_needed, dict)
                for name in absent:
                    if name in covered:
                        continue
                    self.assertIn(
                        name,
                        not_needed,
                        f"the {tool} row does not cover the absent member {name}",
                    )
                    reason = not_needed[name]
                    self.assertIsInstance(reason, str)
                    assert isinstance(reason, str)
                    self.assertTrue(reason.strip())
                for name in row.get("factory_only_members", []):
                    self.assertTrue(
                        name in covered or name in not_needed,
                        f"the {tool} row does not cover the factory-only member {name}",
                    )
        for row in rows:
            for value in _row_strings(row):
                if "evidence/phase3" not in value:
                    continue
                self.assertFalse(
                    value.endswith(".log") or "/raw-logs/" in value,
                    f"a row cites Phase 3 evidence as proof: {value}",
                )

    def test_pin_scope_narrow(self) -> None:
        """No pin uses a blanket scope."""
        for row in self._rows():
            pin = row.get("pin")
            if not isinstance(pin, dict):
                continue
            scope = pin.get("scope")
            self.assertIsInstance(scope, str)
            assert isinstance(scope, str)
            self.assertNotIn(scope, BLANKET_SCOPES)
            self.assertNotIn("*", scope)

    def test_non_ast_list_real(self) -> None:
        """Every non-AST member name exists in the TypeScript declaration file."""
        self._decisions()
        ctrl_dir = os.environ.get("P5_CTRL_DIR", "").strip()
        self.assertTrue(ctrl_dir, "P5_CTRL_DIR is unset or empty")
        declaration = Path(ctrl_dir) / "node_modules" / "typescript" / "lib" / "typescript.d.ts"
        text = _read_text(declaration)
        if text is None:
            main = Path("/home/daniebo/Desktop/reading-advantage-monorepo")
            declaration = main / "node_modules" / "typescript" / "lib" / "typescript.d.ts"
            text = _read_text(declaration)
        self.assertIsNotNone(
            text,
            "the TypeScript 5.9.3 declaration file is missing; run the H0 install",
        )
        assert text is not None
        for name in NON_AST_MEMBERS:
            self.assertRegex(
                text,
                rf"\b{re.escape(name)}\b",
                f"the non-AST member list names an unknown member: {name}",
            )

    def test_control_gate_entries_valid(self) -> None:
        """Every control gate entry holds a valid heavy-run log."""
        record = _load_control_gates(self)
        gates = record.get("gates")
        if gates is None:
            gates = record if isinstance(record, list) else []
        self.assertIsInstance(gates, list)
        assert isinstance(gates, list)
        entries = [entry for entry in gates if isinstance(entry, dict)]
        self.assertEqual(len(entries), 7)
        self.assertEqual(sorted(entry.get("id") for entry in entries), list(GATE_IDS))
        for entry in entries:
            gate_id = entry.get("id")
            command = entry.get("command")
            self.assertIsInstance(command, str)
            assert isinstance(command, str)
            self.assertIn("heavy-run.sh", command)
            self.assertIn("HEAVY_PRIORITY=p2", command)
            self.assertIn("HEAVY_MIN_AVAIL_MB=1500", command)
            policy = entry.get("load_policy")
            self.assertIsInstance(policy, dict)
            assert isinstance(policy, dict)
            self.assertEqual(policy.get("max_load1"), 6)
            self.assertEqual(policy.get("wait_cap_s"), 60)
            start_epoch = entry.get("start_epoch")
            self.assertIsInstance(start_epoch, int)
            assert isinstance(start_epoch, int)
            self.assertGreater(start_epoch, 0)
            elapsed = entry.get("elapsed_s")
            self.assertIsInstance(elapsed, int)
            assert isinstance(elapsed, int)
            self.assertLess(elapsed, JOB_CAP_S)
            _path, log_text = _evidence_log(self, entry.get("log"), f"{gate_id} log")
            self.assertEqual(_labeled_line_value(log_text, "HEAVY_RUN_ACTIVE="), "1")
            self.assertEqual(_labeled_line_value(log_text, "HEAVY_PRIORITY="), "p2")
            self.assertEqual(_labeled_int(log_text, "START_EPOCH="), start_epoch)
            self.assertEqual(_labeled_int(log_text, "ELAPSED_S="), elapsed)
            exit_code = _labeled_int(log_text, "EXIT=")
            self.assertIsNotNone(exit_code, f"the {gate_id} log has no EXIT line")
            assert exit_code is not None
            self.assertEqual(entry.get("exit"), exit_code)
            control_red = entry.get("control_red")
            self.assertIsInstance(control_red, bool)
            assert isinstance(control_red, bool)
            failing = entry.get("failing_tests")
            self.assertIsInstance(failing, list)
            assert isinstance(failing, list)
            if control_red:
                self.assertTrue(failing, f"the {gate_id} control gate names no failing test")
            else:
                self.assertEqual(exit_code, 0, f"the {gate_id} control gate did not pass")

    def test_no_deploy_or_push_in_logs(self) -> None:
        """No Phase 5 log names a deploy or a push command."""
        evidence = _evidence_dir()
        if not evidence.is_dir():
            self.fail(f"Phase 5 evidence folder is missing: {evidence}")
        for path in sorted(evidence.rglob("*")):
            if not path.is_file():
                continue
            text = _read_text(path)
            if text is None:
                continue
            hits = [line for line in text.splitlines() if DEPLOY_PATTERN.search(line)]
            self.assertEqual(hits, [], f"the log {path} names a deploy or a push command")


CANDIDATE_RECORD_NAME = "candidate-record.json"
CANDIDATE_GATES_NAME = "candidate-gates.json"
CANDIDATE_PATCH_REL = "evidence/phase5/patches/P5-candidate.patch"
CANDIDATE_BRANCH = "ts7/candidate-p5"
RESOLVE_NODE_SCRIPT = r"""
const fs = require('fs');
const path = require('path');
const spec = process.argv[1];
const dir = process.argv[2];
function pkgAbove(start) {
  let d = start;
  for (let i = 0; i < 12; i += 1) {
    const cand = path.join(d, 'package.json');
    if (fs.existsSync(cand)) {
      try {
        const j = JSON.parse(fs.readFileSync(cand, 'utf8'));
        if (j && j.name) { return {path: cand, pkg: j}; }
      } catch (error) { /* keep walking */ }
    }
    const up = path.dirname(d);
    if (up === d) { break; }
    d = up;
  }
  return null;
}
try {
  const entry = require.resolve(spec, {paths: [dir]});
  const found = pkgAbove(path.dirname(entry));
  if (!found) {
    process.stdout.write(JSON.stringify({error: 'no package.json above ' + entry}));
    process.exit(3);
  }
  process.stdout.write(JSON.stringify({
    entry: entry,
    package_json: found.path,
    name: found.pkg.name,
    version: found.pkg.version,
    bin: found.pkg.bin || null
  }));
} catch (error) {
  process.stdout.write(JSON.stringify({error: String(error && error.message)}));
  process.exit(3);
}
"""

REPLACEMENT_OK_LABEL = {
    "transform": "TRANSFORM_OK=",
    "ast-parser": "PARSE_OK=",
    "loader": "LOADER_OK=",
    "cli": "DTS_OK=",
    "ts7-api": "API_OK=",
    "lint-engine": "LINT_OK=",
}
MIN_NATIVE_NODE = (22, 18)


def _candidate_dir(test: unittest.TestCase) -> Path:
    """Return the candidate tree, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The candidate directory.
    """
    value = os.environ.get("P5_CAND_DIR", "").strip()
    if not value:
        test.fail("P5_CAND_DIR is unset; the candidate tree is required")
    directory = Path(value)
    if not (directory / "pnpm-workspace.yaml").is_file():
        test.fail(f"the candidate tree is missing or not installed: {directory}")
    return directory


def _load_json_record(test: unittest.TestCase, path: Path, what: str) -> dict[str, Any]:
    """Load a JSON record, or fail the calling test.

    Args:
        test: The calling test case.
        path: The record path.
        what: The record name for the message.

    Returns:
        The parsed record.
    """
    text = _read_text(path)
    if text is None:
        test.fail(f"Phase 5 {what} is missing: {path}")
    try:
        record = json.loads(text)
    except json.JSONDecodeError as exc:
        test.fail(f"Phase 5 {what} does not parse: {exc}")
    assert isinstance(record, dict)
    return record


def _load_candidate_record(test: unittest.TestCase) -> dict[str, Any]:
    """Load the candidate record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record.
    """
    return _load_json_record(test, _evidence_dir() / CANDIDATE_RECORD_NAME, "candidate record")


def _load_candidate_gates(test: unittest.TestCase) -> dict[str, Any]:
    """Load the candidate gate record, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The parsed record.
    """
    return _load_json_record(test, _evidence_dir() / CANDIDATE_GATES_NAME, "candidate gate record")


def _cand_git(cand: Path, arguments: list[str]) -> tuple[int, str]:
    """Run a read-only git command in the candidate tree.

    Args:
        cand: The candidate directory.
        arguments: The git arguments.

    Returns:
        The exit code and the combined output.
    """
    try:
        proc = subprocess.run(
            ["git", "-C", str(cand)] + arguments,
            capture_output=True,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError):
        return 1, "git could not run"
    return proc.returncode, proc.stdout + proc.stderr


def _node_resolve(directory: Path, spec: str) -> dict[str, Any] | None:
    """Resolve a package specifier from a directory with a node subprocess.

    Args:
        directory: The directory to resolve from.
        spec: The package specifier.

    Returns:
        The probe facts, or None when the subprocess failed.
    """
    try:
        proc = subprocess.run(
            ["node", "-e", RESOLVE_NODE_SCRIPT, spec, str(directory)],
            capture_output=True,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    try:
        facts = json.loads(proc.stdout)
    except json.JSONDecodeError:
        return None
    if not isinstance(facts, dict):
        return None
    if proc.returncode != 0 or facts.get("error"):
        return None
    return facts


def _package_json_above(path: Path) -> dict[str, Any] | None:
    """Find the nearest named package.json above a path.

    Args:
        path: The file or directory to start from.

    Returns:
        The parsed package.json mapping, or None.
    """
    current = path if path.is_dir() else path.parent
    for _ in range(12):
        candidate = current / "package.json"
        text = _read_text(candidate)
        if text is not None:
            try:
                data = json.loads(text)
            except json.JSONDecodeError:
                data = None
            if isinstance(data, dict) and data.get("name"):
                return data
        if current.parent == current:
            break
        current = current.parent
    return None


def _bin_tsc_version(bin_path: Path) -> str | None:
    """Read the TypeScript version that a `tsc` bin link points at.

    Args:
        bin_path: The path of a `node_modules/.bin/tsc` link.

    Returns:
        The package version, or None when the link is missing or broken.
    """
    if not bin_path.is_symlink() and not bin_path.exists():
        return None
    try:
        target = bin_path.resolve(strict=True)
    except OSError:
        return None
    package = _package_json_above(target)
    if not isinstance(package, dict):
        return None
    version = package.get("version")
    return version if isinstance(version, str) else None


def _cand_manifests(cand: Path) -> list[tuple[Path, dict[str, Any]]]:
    """List the workspace manifests of the candidate tree.

    Args:
        cand: The candidate directory.

    Returns:
        Pairs of manifest directory and parsed manifest, root first.
    """
    found: list[tuple[Path, dict[str, Any]]] = []
    patterns = ("package.json", "apps/*/package.json", "packages/*/package.json", "services/*/package.json")
    for pattern in patterns:
        for path in sorted(cand.glob(pattern)):
            if "node_modules" in path.parts:
                continue
            text = _read_text(path)
            if text is None:
                continue
            try:
                data = json.loads(text)
            except json.JSONDecodeError:
                continue
            if isinstance(data, dict):
                found.append((path.parent, data))
    return found


def _scope_package_dir(cand: Path, scope: str) -> Path | None:
    """Find the directory of a pin scope in the candidate tree.

    The scope is a workspace package name or an installed package name.

    Args:
        cand: The candidate directory.
        scope: The pin scope name.

    Returns:
        The package directory, or None.
    """
    for directory, data in _cand_manifests(cand):
        if data.get("name") == scope:
            return directory
    installed = cand / "node_modules" / scope
    if installed.is_dir():
        return installed
    return None


def _check_types_dirs(cand: Path) -> list[Path]:
    """List the candidate workspaces that have a `check-types` script.

    Args:
        cand: The candidate directory.

    Returns:
        The workspace directories.
    """
    found: list[Path] = []
    for directory, data in _cand_manifests(cand):
        scripts = data.get("scripts")
        if isinstance(scripts, dict) and isinstance(scripts.get("check-types"), str):
            found.append(directory)
    return found


def _control_dir(test: unittest.TestCase) -> Path:
    """Return the control tree, or fail the calling test.

    Args:
        test: The calling test case.

    Returns:
        The control directory.
    """
    value = os.environ.get("P5_CTRL_DIR", "").strip()
    if not value:
        test.fail("P5_CTRL_DIR is unset; the control tree is required")
    directory = Path(value)
    if not (directory / "pnpm-workspace.yaml").is_file():
        test.fail(f"the control tree is missing: {directory}")
    return directory


def _scripts_run_tsc(scripts: dict[str, Any]) -> bool:
    """Decide whether the scripts of a package run tsc.

    The helper reads a script that names tsc and a script that calls another
    script of the same package that names tsc.

    Args:
        scripts: The scripts mapping of a package manifest.

    Returns:
        True when a script of the package runs tsc.
    """
    bodies = {name: body for name, body in scripts.items() if isinstance(body, str)}
    pending = list(bodies)
    seen: set[str] = set()
    while pending:
        name = pending.pop()
        if name in seen:
            continue
        seen.add(name)
        body = bodies.get(name, "")
        if TSC_TOKEN.search(body):
            return True
        for match in SCRIPT_REF.finditer(body):
            target = match.group(1) or match.group(2)
            if target and target in bodies and target not in seen:
                pending.append(target)
    return False


def _tsc_runner_dirs(cand: Path) -> list[Path]:
    """List the candidate packages whose scripts run tsc.

    Args:
        cand: The candidate directory.

    Returns:
        The package directories.
    """
    found: list[Path] = []
    for directory, data in _cand_manifests(cand):
        scripts = data.get("scripts")
        if isinstance(scripts, dict) and _scripts_run_tsc(scripts):
            found.append(directory)
    return found


def _resolved_tsc_version(cand: Path, directory: Path) -> str | None:
    """Read the version of the tsc that a package script resolves.

    The helper reads the bin of the package first and the bin of the root
    second, which is the order that a script uses.

    Args:
        cand: The candidate directory.
        directory: The package directory.

    Returns:
        The version string, or None when no bin resolves.
    """
    for base in (directory, cand):
        version = _bin_tsc_version(base / "node_modules" / ".bin" / "tsc")
        if version is not None:
            return version
    return None


def _tsup_dts_dirs(base: str) -> list[str]:
    """List the phase base packages that build declarations with tsup.

    The list comes from the immutable phase base tree. The edited candidate
    never decides which packages build declarations.

    Args:
        base: The phase base commit.

    Returns:
        The repository relative package directories.
    """
    found: list[str] = []
    for directory, data in _r3_base_manifests(base):
        config = _r3_base_file(
            base,
            "tsup.config.ts" if directory == "." else f"{directory}/tsup.config.ts",
        )
        if _r3_package_emits_dts(data, config):
            found.append(directory)
    return found


def _no_pin_patch_paths(
    base: str,
    decisions: dict[str, Any],
) -> tuple[set[str], list[str]]:
    """List the patch paths that the phase base and the decision record allow.

    The list never reads the edited candidate. The pin scope manifests, the
    consumer files, the local modules of the no-pin consumers, and the build
    files of the base tsup packages come from the base tree and the record.

    Args:
        base: The phase base commit.
        decisions: The decision record.

    Returns:
        The approved paths and the approved glob patterns.
    """
    read_text, files = _r3_git_reader(base)
    return _r3_allowed_patch_paths(
        read_text,
        files,
        decisions,
        _r3_base_scope_dirs(base),
        _tsup_dts_dirs(base),
    )


def _jest_transform_options(test: unittest.TestCase, tree: Path, app: str) -> dict[str, Any]:
    """Read the transform compiler options of a jest show-config run.

    The helper runs the jest binary of the tree in the app folder and reads
    the compiler options of the first transform entry.

    Args:
        test: The calling test case.
        tree: The tree that holds the install.
        app: The app folder that holds the jest config.

    Returns:
        The compiler options mapping.
    """
    app_dir = tree / app
    if not app_dir.is_dir():
        test.fail(f"the app folder is missing: {app_dir}")
    binary = tree / "node_modules" / ".bin" / "jest"
    if not binary.exists():
        test.fail(f"the tree has no jest binary: {binary}")
    environment = dict(os.environ)
    environment["CI"] = "1"
    try:
        proc = subprocess.run(
            [str(binary), "--showConfig"],
            cwd=str(app_dir),
            capture_output=True,
            text=True,
            timeout=JEST_SHOW_CONFIG_TIMEOUT_S,
            env=environment,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        test.fail(f"jest --showConfig could not run in {app_dir}: {exc}")
    if proc.returncode != 0:
        test.fail(f"jest --showConfig failed in {app_dir}: {proc.stderr.strip()}")
    try:
        data = json.loads(proc.stdout)
        transform = data["configs"][0]["transform"]
        options = transform[0][2]
        compiler = options["jsConfig"]["compilerOptions"]
    except (json.JSONDecodeError, KeyError, IndexError, TypeError) as exc:
        test.fail(f"the jest show-config output of {app_dir} has no transform options: {exc}")
    assert isinstance(compiler, dict)
    return compiler


def _tree_normalized(value: Any, tree: Path) -> str:
    """Return the JSON text of a value with the tree path replaced.

    Args:
        value: The value to render.
        tree: The tree whose path is replaced.

    Returns:
        The JSON text.
    """
    text = json.dumps(value, sort_keys=True)
    return text.replace(str(tree.resolve()), "<TREE>")


def _pin_rows(decisions: dict[str, Any]) -> list[dict[str, Any]]:
    """Return the decision rows that carry a pin.

    Args:
        decisions: The decision record.

    Returns:
        The pin rows.
    """
    rows = decisions.get("rows")
    if not isinstance(rows, list):
        return []
    return [row for row in rows if isinstance(row, dict) and row.get("decision") == "pin"]


def _resolution_required_scopes(decisions: dict[str, Any]) -> list[tuple[str, str]]:
    """List the scopes that need a resolution proof.

    The list holds each pin scope and each package of a pin `reaches` list.

    Args:
        decisions: The decision record.

    Returns:
        Pairs of tool id and scope name.
    """
    required: list[tuple[str, str]] = []
    for row in _pin_rows(decisions):
        tool = str(row.get("tool"))
        pin = row.get("pin")
        if not isinstance(pin, dict):
            continue
        scope = pin.get("scope")
        if isinstance(scope, str) and scope:
            required.append((tool, scope))
        reaches = pin.get("reaches")
        if isinstance(reaches, list):
            for name in reaches:
                if isinstance(name, str) and name:
                    required.append((tool, name))
    return required


def _version_tuple(value: Any) -> tuple[int, ...] | None:
    """Parse a dotted version string into an integer tuple.

    Args:
        value: The version value, with or without a leading `v`.

    Returns:
        The integer tuple, or None when the value does not parse.
    """
    if not isinstance(value, str):
        return None
    text = value.strip().lstrip("vV")
    if not re.fullmatch(r"[0-9]+(\.[0-9]+)*", text):
        return None
    return tuple(int(part) for part in text.split("."))


def _lock_package_keys(lock_text: str) -> set[str]:
    """Read the package keys of a lockfile text.

    Args:
        lock_text: The lockfile text.

    Returns:
        The keys of the `packages:` section.
    """
    section = lock_section(lock_text, "packages")
    return set(re.findall(r"^  (\S[^:]*):$", section, re.M))


class P5CandidateTests(unittest.TestCase):
    """Guards for the Task 2 candidate tree and its records."""

    def _decisions(self) -> dict[str, Any]:
        """Return the decision record, or fail the test."""
        return _load_decisions(self)

    def _record(self) -> dict[str, Any]:
        """Return the candidate record, or fail the test."""
        return _load_candidate_record(self)

    def _chosen(self) -> str:
        """Return the chosen TypeScript 7 version from the decision record."""
        chosen = self._decisions().get("ts7_chosen")
        self.assertIsInstance(chosen, str)
        assert isinstance(chosen, str)
        self.assertRegex(chosen, r"^7\.0\.\d+$")
        return chosen

    def test_candidate_record_parses(self) -> None:
        """The candidate record holds its keys and no hash field."""
        record = self._record()
        for key in (
            "schema_version",
            "phase_base_sha",
            "ts7_chosen",
            "candidate",
            "install",
            "cli",
            "lock_scan",
            "resolution",
            "bin_check",
            "node_note",
            "gates_record",
        ):
            self.assertIn(key, record)
        _no_forbidden_keys(self, record, "candidate record")
        base = _phase_base()
        self.assertTrue(base, "P5_PHASE_BASE is unset or empty")
        self.assertEqual(record.get("phase_base_sha"), base)
        self.assertEqual(record.get("ts7_chosen"), self._chosen())
        candidate = record.get("candidate")
        self.assertIsInstance(candidate, dict)
        assert isinstance(candidate, dict)
        self.assertEqual(candidate.get("branch"), CANDIDATE_BRANCH)
        self.assertRegex(str(candidate.get("commit") or ""), r"^[0-9a-f]{40}$")

    def test_candidate_worktree_and_commit(self) -> None:
        """The candidate tree is the recorded worktree at the recorded commit."""
        record = self._record()
        cand = _candidate_dir(self)
        candidate = record.get("candidate")
        self.assertIsInstance(candidate, dict)
        assert isinstance(candidate, dict)
        self.assertEqual(Path(str(candidate.get("dir"))).resolve(), cand.resolve())
        code, output = _cand_git(cand, ["rev-parse", "--abbrev-ref", "HEAD"])
        self.assertEqual(code, 0, output)
        self.assertEqual(output.strip(), CANDIDATE_BRANCH)
        code, output = _cand_git(cand, ["rev-parse", "HEAD"])
        self.assertEqual(code, 0, output)
        self.assertEqual(output.strip(), candidate.get("commit"))
        base = _phase_base()
        code, _ = _cand_git(cand, ["merge-base", "--is-ancestor", base, "HEAD"])
        self.assertEqual(code, 0, "the candidate must descend from the phase base")
        code, output = _run_git(["worktree", "list", "--porcelain"])
        self.assertEqual(code, 0, output)
        self.assertIn(str(cand.resolve()), output)

    def test_candidate_cli(self) -> None:
        """The candidate root tsc is the chosen 7.0.x and the control stays 5.9.3."""
        record = self._record()
        cand = _candidate_dir(self)
        chosen = self._chosen()
        cli = record.get("cli")
        self.assertIsInstance(cli, dict)
        assert isinstance(cli, dict)
        _path, candidate_log = _evidence_log(self, cli.get("candidate_log"), "cli.candidate_log")
        _path, control_log = _evidence_log(self, cli.get("control_log"), "cli.control_log")
        self.assertEqual(
            _labeled_line_value(candidate_log, "TSC_VERSION="),
            f"Version {chosen}",
            "the candidate CLI log does not prove the chosen compiler",
        )
        self.assertIn(str(cand.resolve()), candidate_log)
        self.assertEqual(_labeled_int(candidate_log, "SHOW_CONFIG_EXIT="), 0)
        self.assertEqual(_labeled_line_value(control_log, "TSC_VERSION="), "Version 5.9.3")
        self.assertIn(str(REPO_ROOT.resolve()), control_log)
        commit = str(record.get("candidate", {}).get("commit"))
        code, output = _cand_git(cand, ["log", "-1", "--format=%ct", commit])
        self.assertEqual(code, 0, output)
        commit_epoch = int(output.strip())
        start = _labeled_int(candidate_log, "START_EPOCH=")
        self.assertIsNotNone(start, "the candidate CLI log has no START_EPOCH line")
        assert start is not None
        self.assertGreaterEqual(start, commit_epoch, "the CLI proof is older than the candidate commit")
        installed = _read_text(cand / "node_modules" / "typescript" / "package.json")
        self.assertIsNotNone(installed, "the candidate root has no TypeScript install")
        assert installed is not None
        self.assertEqual(json.loads(installed).get("version"), chosen)
        bin_path = cand / "node_modules" / ".bin" / "tsc"
        self.assertTrue(bin_path.exists() or bin_path.is_symlink(), "the candidate root has no tsc bin")
        try:
            proc = subprocess.run(
                [str(bin_path), "--version"],
                capture_output=True,
                text=True,
                timeout=120,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            self.fail(f"the candidate tsc bin could not run: {exc}")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn(f"Version {chosen}", proc.stdout)

    def test_pinned_tools_resolve_593(self) -> None:
        """Every pin scope and reached package resolves TypeScript 5.9.3."""
        record = self._record()
        cand = _candidate_dir(self)
        decisions = self._decisions()
        required = _resolution_required_scopes(decisions)
        self.assertTrue(required, "the decision record has no pin scope")
        entries = record.get("resolution")
        self.assertIsInstance(entries, list)
        assert isinstance(entries, list)
        recorded: dict[tuple[str, str], dict[str, Any]] = {}
        for entry in entries:
            self.assertIsInstance(entry, dict)
            assert isinstance(entry, dict)
            key = (str(entry.get("tool")), str(entry.get("scope")))
            recorded[key] = entry
        for tool, scope in required:
            self.assertIn((tool, scope), recorded, f"no resolution proof for {tool} scope {scope}")
            entry = recorded[(tool, scope)]
            package_dir = _scope_package_dir(cand, scope)
            self.assertIsNotNone(package_dir, f"the candidate tree has no package for scope {scope}")
            assert package_dir is not None
            relative = package_dir.relative_to(cand).as_posix()
            self.assertEqual(
                str(entry.get("package_dir")),
                relative,
                f"the {tool} resolution entry names a wrong package directory",
            )
            mechanism = entry.get("mechanism")
            self.assertIn(mechanism, PIN_MECHANISMS)
            specifier = entry.get("specifier")
            self.assertIsInstance(specifier, str)
            assert isinstance(specifier, str)
            if mechanism == "alias-dependency":
                self.assertNotEqual(specifier, "typescript", "an alias must not use the bare name")
                self.assertTrue(specifier.strip())
            else:
                self.assertEqual(specifier, "typescript")
            self.assertEqual(entry.get("resolved_version"), "5.9.3")
            _evidence_log(self, entry.get("probe_log"), f"{tool} resolution probe_log")
            facts = _node_resolve(package_dir, specifier)
            self.assertIsNotNone(
                facts,
                f"node could not resolve {specifier} from {relative}",
            )
            assert facts is not None
            self.assertEqual(facts.get("name"), "typescript")
            self.assertEqual(
                facts.get("version"),
                "5.9.3",
                f"the {tool} scope {scope} resolves {facts.get('version')}, not the pin 5.9.3",
            )

    def test_no_tsc_bin_shadowing(self) -> None:
        """No tsc bin of a package that runs tsc shadows the root compiler."""
        record = self._record()
        cand = _candidate_dir(self)
        decisions = self._decisions()
        chosen = self._chosen()
        root_version = _bin_tsc_version(cand / "node_modules" / ".bin" / "tsc")
        self.assertEqual(root_version, chosen, "the root tsc bin is not the chosen compiler")
        runners = _tsc_runner_dirs(cand)
        self.assertTrue(runners, "the candidate tree has no package that runs tsc")
        runner_relatives: set[str] = set()
        for directory in runners:
            relative = directory.relative_to(cand).as_posix()
            runner_relatives.add(relative)
            version = _resolved_tsc_version(cand, directory)
            self.assertEqual(
                version,
                chosen,
                f"the tsc that {relative} resolves is {version}, not the chosen compiler",
            )
        dirs: set[str] = {"."}
        for _tool, scope in _resolution_required_scopes(decisions):
            package_dir = _scope_package_dir(cand, scope)
            self.assertIsNotNone(package_dir, f"the candidate tree has no package for scope {scope}")
            assert package_dir is not None
            dirs.add(package_dir.relative_to(cand).as_posix())
        workspaces = _check_types_dirs(cand)
        self.assertTrue(workspaces, "the candidate tree has no check-types workspace")
        for directory in workspaces:
            dirs.add(directory.relative_to(cand).as_posix())
        recorded = record.get("bin_check")
        self.assertIsInstance(recorded, list)
        assert isinstance(recorded, list)
        recorded_dirs = set()
        for entry in recorded:
            self.assertIsInstance(entry, dict)
            assert isinstance(entry, dict)
            relative = str(entry.get("dir"))
            recorded_dirs.add(relative)
            version = _bin_tsc_version(cand / relative / "node_modules" / ".bin" / "tsc")
            if version is None:
                self.assertIsNone(
                    entry.get("resolved_version"),
                    f"the recorded bin check of {relative} names a version without a bin",
                )
            else:
                self.assertEqual(
                    entry.get("resolved_version"),
                    version,
                    f"the recorded bin check of {relative} does not match the tree",
                )
            if version is not None and version != chosen:
                self.assertNotIn(
                    relative,
                    runner_relatives,
                    f"the tsc bin of {relative} shadows the root compiler with {version}",
                )
        for relative in sorted(dirs):
            self.assertIn(relative, recorded_dirs, f"the bin check skips {relative}")

    def test_candidate_typescript_instances(self) -> None:
        """The candidate holds the chosen 7.0.x and 5.9.3 for the pins only."""
        record = self._record()
        cand = _candidate_dir(self)
        chosen = self._chosen()
        lock_text = _read_text(cand / "pnpm-lock.yaml")
        self.assertIsNotNone(lock_text, "the candidate lockfile is missing")
        assert lock_text is not None
        versions = typescript_resolutions(lock_text)
        self.assertIn(chosen, versions, "the candidate lock has no chosen compiler key")
        self.assertIn("5.9.3", versions, "the candidate lock lost the decided pins")
        for version in versions:
            major = version.split(".")[0]
            self.assertIn(
                major,
                ("5", "7"),
                f"the candidate lock holds an unexpected compiler {version}",
            )
            if major == "7":
                self.assertEqual(version, chosen, "the candidate lock holds two 7.x compilers")
            if major == "5":
                self.assertEqual(version, "5.9.3", "a pin drifted from 5.9.3")
        installed = _read_text(cand / "node_modules" / "typescript" / "package.json")
        self.assertIsNotNone(installed)
        assert installed is not None
        self.assertEqual(json.loads(installed).get("version"), chosen)
        self.assertTrue(record.get("resolution"), "the record has no resolution proof")

    def test_check_types_workspaces_use_ts7(self) -> None:
        """Every check-types workspace resolves the chosen compiler."""
        cand = _candidate_dir(self)
        chosen = self._chosen()
        workspaces = _check_types_dirs(cand)
        self.assertTrue(workspaces, "the candidate tree has no check-types workspace")
        for directory in workspaces:
            facts = _node_resolve(directory, "typescript")
            relative = directory.relative_to(cand).as_posix()
            self.assertIsNotNone(facts, f"node could not resolve typescript from {relative}")
            assert facts is not None
            self.assertEqual(
                facts.get("version"),
                chosen,
                f"the check-types workspace {relative} resolves {facts.get('version')}",
            )
            bin_field = facts.get("bin")
            package_json = Path(str(facts.get("package_json")))
            target = None
            if isinstance(bin_field, dict):
                target = bin_field.get("tsc")
            elif isinstance(bin_field, str):
                target = bin_field
            self.assertIsInstance(target, str, f"the compiler of {relative} has no tsc bin")
            assert isinstance(target, str)
            self.assertTrue(
                (package_json.parent / target).is_file(),
                f"the tsc bin target of {relative} does not exist",
            )

    def test_unpinned_replacements_proven(self) -> None:
        """Every no-pin row has a passing replacement proof on the candidate."""
        record = self._record()
        self.assertTrue(record, "the candidate record is missing")
        gates = _load_candidate_gates(self)
        decisions = self._decisions()
        no_pin = [row for row in decisions.get("rows", []) if isinstance(row, dict) and row.get("decision") == "no-pin"]
        self.assertTrue(no_pin, "the decision record has no no-pin row")
        replacements = gates.get("replacements")
        self.assertIsInstance(replacements, list)
        assert isinstance(replacements, list)
        by_tool: dict[str, dict[str, Any]] = {}
        for entry in replacements:
            self.assertIsInstance(entry, dict)
            assert isinstance(entry, dict)
            by_tool[str(entry.get("tool"))] = entry
        for row in no_pin:
            tool = str(row.get("tool"))
            self.assertIn(tool, by_tool, f"no candidate replacement proof for {tool}")
            entry = by_tool[tool]
            replacement = row.get("replacement")
            assert isinstance(replacement, dict)
            self.assertEqual(entry.get("replacement"), replacement.get("name"))
            self.assertEqual(entry.get("exit"), 0, f"the {tool} replacement proof failed")
            _path, log_text = _evidence_log(self, entry.get("probe_log"), f"{tool} replacement probe_log")
            self.assertEqual(_labeled_line_value(log_text, "TOOL="), tool)
            self.assertEqual(_labeled_line_value(log_text, "TREE="), "candidate")
            self.assertIsNotNone(_labeled_line_value(log_text, "REPLACEMENT="))
            label = REPLACEMENT_OK_LABEL.get(str(replacement.get("class")))
            self.assertIsNotNone(label, f"the {tool} replacement class has no success label")
            assert label is not None
            self.assertEqual(
                _labeled_line_value(log_text, label),
                "1",
                f"the {tool} replacement log has no {label}1 line",
            )
            if replacement.get("class") == "transform":
                module_argument = _labeled_line_value(log_text, "MODULE_ARGUMENT=")
                self.assertTrue(
                    module_argument,
                    f"the {tool} transform proof names no module argument",
                )

    def test_candidate_gates_compare_control(self) -> None:
        """A candidate gate failure set is a subset of the control failure set."""
        _candidate_dir(self)
        gates = _load_candidate_gates(self)
        entries = gates.get("gates")
        self.assertIsInstance(entries, list)
        assert isinstance(entries, list)
        self.assertEqual(
            sorted(str(entry.get("id")) for entry in entries if isinstance(entry, dict)),
            list(GATE_IDS),
        )
        control = _load_control_gates(self)
        control_entries = control.get("gates")
        if control_entries is None:
            control_entries = control if isinstance(control, list) else []
        control_by_id = {
            str(entry.get("id")): entry for entry in control_entries if isinstance(entry, dict)
        }
        for entry in entries:
            assert isinstance(entry, dict)
            gate_id = str(entry.get("id"))
            self.assertIn(gate_id, control_by_id, f"the control record has no gate {gate_id}")
            control_entry = control_by_id[gate_id]
            control_failing = set(control_entry.get("failing_tests") or [])
            candidate_failing = entry.get("failing_tests")
            self.assertIsInstance(candidate_failing, list)
            assert isinstance(candidate_failing, list)
            extra = sorted(set(candidate_failing) - control_failing)
            if gate_id == "N3":
                extra = [name for name in extra if name not in N3_ALLOWED_CANDIDATE_FAILURES]
                self.assertNotIn(
                    VERSION_GUARD_FILE,
                    str(entry.get("command") or ""),
                    "the N3 gate runs the version guard, which stays red until Phase 9",
                )
            self.assertEqual(
                extra,
                [],
                f"the candidate gate {gate_id} adds failures the control does not have",
            )
            if not control_entry.get("control_red"):
                self.assertEqual(entry.get("exit"), 0, f"the candidate gate {gate_id} failed")
                self.assertEqual(candidate_failing, [])

    def test_candidate_jest_transform_keeps_control_options(self) -> None:
        """The candidate jest transform keeps the tsconfig options of the control."""
        cand = _candidate_dir(self)
        ctrl = _control_dir(self)
        control = _jest_transform_options(self, ctrl, JEST_TRANSFORM_APP)
        candidate = _jest_transform_options(self, cand, JEST_TRANSFORM_APP)
        missing = sorted(set(control) - set(candidate))
        self.assertEqual(
            missing,
            [],
            "the candidate jest transform drops the tsconfig compiler options of the control",
        )
        for name in sorted(set(control) & set(candidate)):
            self.assertEqual(
                _tree_normalized(control[name], ctrl),
                _tree_normalized(candidate[name], cand),
                f"the candidate jest transform changes the compiler option {name}",
            )

    def test_candidate_gate_entries_valid(self) -> None:
        """Every candidate gate entry holds a valid heavy-run log."""
        record = self._record()
        cand = _candidate_dir(self)
        gates = _load_candidate_gates(self)
        entries = gates.get("gates")
        self.assertIsInstance(entries, list)
        assert isinstance(entries, list)
        parsed = [entry for entry in entries if isinstance(entry, dict)]
        self.assertEqual(len(parsed), 7)
        for entry in parsed:
            gate_id = entry.get("id")
            command = entry.get("command")
            self.assertIsInstance(command, str)
            assert isinstance(command, str)
            self.assertIn("heavy-run.sh", command)
            self.assertIn("HEAVY_PRIORITY=p2", command)
            self.assertIn("HEAVY_MIN_AVAIL_MB=1500", command)
            self.assertIn(str(cand.resolve()), command, f"the {gate_id} command does not run on the candidate")
            policy = entry.get("load_policy")
            self.assertIsInstance(policy, dict)
            assert isinstance(policy, dict)
            self.assertEqual(policy.get("max_load1"), 6)
            self.assertEqual(policy.get("wait_cap_s"), 60)
            start_epoch = entry.get("start_epoch")
            self.assertIsInstance(start_epoch, int)
            assert isinstance(start_epoch, int)
            self.assertGreater(start_epoch, 0)
            elapsed = entry.get("elapsed_s")
            self.assertIsInstance(elapsed, int)
            assert isinstance(elapsed, int)
            self.assertLess(elapsed, JOB_CAP_S)
            _path, log_text = _evidence_log(self, entry.get("log"), f"{gate_id} candidate log")
            self.assertEqual(_labeled_line_value(log_text, "HEAVY_RUN_ACTIVE="), "1")
            self.assertEqual(_labeled_line_value(log_text, "HEAVY_PRIORITY="), "p2")
            self.assertEqual(_labeled_int(log_text, "START_EPOCH="), start_epoch)
            self.assertEqual(_labeled_int(log_text, "ELAPSED_S="), elapsed)
            self.assertEqual(_labeled_int(log_text, "EXIT="), entry.get("exit"))
            self.assertEqual(
                _labeled_line_value(log_text, "NODE_VERSION="),
                entry.get("node_version"),
                f"the {gate_id} log records no Node version",
            )
        self.assertTrue(record, "the candidate record is missing")

    def test_root_files_frozen_on_candidate(self) -> None:
        """The candidate keeps the CI file and turbo.json at the phase base."""
        self._record()
        cand = _candidate_dir(self)
        base = _phase_base()
        self.assertTrue(base, "P5_PHASE_BASE is unset or empty")
        for paths in ((".github/workflows/ci.yml",), ("turbo.json",)):
            code, output = _cand_git(cand, ["diff", "--quiet", base, "HEAD", "--", *paths])
            self.assertEqual(code, 0, f"the candidate changed {paths[0]}: {output}")
            code, output = _cand_git(cand, ["diff", "--quiet", base, "--", *paths])
            self.assertEqual(code, 0, f"the candidate tree edits {paths[0]}: {output}")
        workspace = _read_text(cand / "pnpm-workspace.yaml")
        self.assertIsNotNone(workspace)
        assert workspace is not None
        overrides = yaml_block(workspace, "overrides")
        self.assertEqual(
            overrides.get("typescript"),
            self._chosen(),
            "the candidate root override is not the chosen compiler",
        )

    def test_no_blanket_alias_on_candidate(self) -> None:
        """The candidate holds no blanket alias or blanket fallback to 5.9.3."""
        cand = _candidate_dir(self)
        chosen = self._chosen()
        workspace = _read_text(cand / "pnpm-workspace.yaml")
        self.assertIsNotNone(workspace)
        assert workspace is not None
        overrides = yaml_block(workspace, "overrides")
        self.assertEqual(overrides.get("typescript"), chosen)
        for key, value in overrides.items():
            if key == "typescript":
                continue
            if "typescript" in key or "typescript" in value:
                self.assertIn(
                    ">",
                    key,
                    f"the override {key} is a blanket TypeScript form",
                )
        catalog = yaml_block(workspace, "catalog")
        self.assertNotIn("typescript", catalog)
        base = _phase_base()
        self.assertTrue(base, "P5_PHASE_BASE is unset or empty")
        for directory, data in _cand_manifests(cand):
            relative = directory.relative_to(cand).as_posix()
            manifest_rel = "package.json" if relative == "." else f"{relative}/package.json"
            for section in ("dependencies", "devDependencies"):
                deps = data.get(section)
                if not isinstance(deps, dict):
                    continue
                spec = deps.get("typescript")
                if spec is None:
                    continue
                self.assertFalse(
                    str(spec).startswith("npm:"),
                    f"the manifest {manifest_rel} aliases typescript to another package",
                )
                code, base_text = _cand_git(cand, ["show", f"{base}:{manifest_rel}"])
                base_spec = None
                if code == 0:
                    try:
                        base_data = json.loads(base_text)
                    except json.JSONDecodeError:
                        base_data = {}
                    base_deps = base_data.get(section)
                    if isinstance(base_deps, dict):
                        base_spec = base_deps.get("typescript")
                self.assertEqual(
                    spec,
                    base_spec,
                    f"the manifest {manifest_rel} changed its typescript spec",
                )

    def test_typescript_eslint_pin_scope_narrow(self) -> None:
        """The typescript-eslint pin holds scoped overrides and no blanket form."""
        cand = _candidate_dir(self)
        chosen = self._chosen()
        row = _row_by_tool(self._decisions(), "typescript-eslint")
        self.assertTrue(row, "the decision record has no typescript-eslint row")
        pin = row.get("pin")
        self.assertIsInstance(pin, dict)
        assert isinstance(pin, dict)
        scope = pin.get("scope")
        self.assertIsInstance(scope, str)
        assert isinstance(scope, str)
        self.assertNotIn(scope, BLANKET_SCOPES)
        self.assertNotIn("*", scope)
        selectors = pin.get("selectors")
        self.assertIsInstance(selectors, list)
        assert isinstance(selectors, list)
        self.assertTrue(selectors, "the typescript-eslint pin names no selector")
        workspace = _read_text(cand / "pnpm-workspace.yaml")
        self.assertIsNotNone(workspace)
        assert workspace is not None
        overrides = {
            key.strip("'\""): value for key, value in yaml_block(workspace, "overrides").items()
        }
        self.assertEqual(
            overrides.get("typescript"),
            chosen,
            "the candidate root override is not the chosen compiler",
        )
        expected: dict[str, str] = {}
        for item in selectors:
            key, _, value = str(item).partition(":")
            key = key.strip()
            self.assertIn(">", key, f"the selector {key} names no parent package")
            self.assertEqual(
                key.split(">")[0],
                scope,
                f"the selector {key} does not belong to the pin scope {scope}",
            )
            expected[key] = value.strip()
        for key, value in expected.items():
            self.assertEqual(
                overrides.get(key),
                value,
                f"the candidate holds no scoped override {key}",
            )
        for key, value in overrides.items():
            if key == "typescript" or key in expected:
                continue
            if "typescript" in key or "typescript" in value:
                self.fail(f"the candidate holds a blanket TypeScript override: {key}: {value}")

    def test_candidate_patch_scope(self) -> None:
        """The candidate patch touches only the approved manifests and lock lines."""
        record = self._record()
        self.assertTrue(record, "the candidate record is missing")
        decisions = self._decisions()
        patch_path = track_dir_resolve(TRACK_ID) / CANDIDATE_PATCH_REL
        patch = _read_text(patch_path)
        self.assertIsNotNone(patch, f"the candidate patch is missing: {patch_path}")
        assert patch is not None
        self.assertTrue(patch.strip(), "the candidate patch is empty")
        paths = re.findall(r"^\+\+\+ b/(.+)$", patch, re.M)
        self.assertTrue(paths, "the candidate patch names no file")
        base = _phase_base()
        self.assertTrue(base, "P5_PHASE_BASE is unset or empty")
        allowed, patterns = _no_pin_patch_paths(base, decisions)
        for path in paths:
            self.assertTrue(
                _r3_path_is_allowed(path, allowed, patterns),
                f"the candidate patch touches an unapproved path: {path}",
            )
        self.assertIn("pnpm-workspace.yaml", paths, "the patch does not carry the pin change")
        self.assertIn("pnpm-lock.yaml", paths, "the patch does not carry the lock change")
        self.assertEqual(escape_added(patch), [], "the candidate patch adds a type-safety escape")

    def test_candidate_lock_scan_recomputed(self) -> None:
        """The recorded lock scan equals the diff of the two lockfiles."""
        record = self._record()
        cand = _candidate_dir(self)
        base = _phase_base()
        code, base_lock = _run_git(["show", f"{base}:pnpm-lock.yaml"])
        self.assertEqual(code, 0, base_lock)
        cand_lock = _read_text(cand / "pnpm-lock.yaml")
        self.assertIsNotNone(cand_lock)
        assert cand_lock is not None
        base_keys = _lock_package_keys(base_lock)
        cand_keys = _lock_package_keys(cand_lock)
        self.assertTrue(base_keys, "the base lockfile has no package keys")
        added = sorted(cand_keys - base_keys)
        removed = sorted(base_keys - cand_keys)
        scan = record.get("lock_scan")
        self.assertIsInstance(scan, dict)
        assert isinstance(scan, dict)
        self.assertEqual(scan.get("replay_exit"), 0, "the frozen replay install did not pass")
        self.assertEqual(sorted(scan.get("added_keys") or []), added)
        self.assertEqual(sorted(scan.get("removed_keys") or []), removed)
        flagged = scan.get("flagged")
        self.assertIsInstance(flagged, list)
        assert isinstance(flagged, list)
        flagged_keys = set()
        for entry in flagged:
            self.assertIsInstance(entry, dict)
            assert isinstance(entry, dict)
            flagged_keys.add(str(entry.get("key")))
            self.assertIsInstance(entry.get("install_script"), bool)
            self.assertIsInstance(entry.get("binary"), bool)
        for key in added:
            self.assertIn(key, flagged_keys, f"the lock scan does not flag the new key {key}")
        install = record.get("install")
        self.assertIsInstance(install, dict)
        assert isinstance(install, dict)
        self.assertEqual(install.get("first_exit"), 0)
        self.assertEqual(install.get("frozen_exit"), 0)
        _path, install_log = _evidence_log(self, install.get("log"), "install log")
        self.assertEqual(_labeled_int(install_log, "FIRST_EXIT="), 0)
        self.assertEqual(_labeled_int(install_log, "FROZEN_EXIT="), 0)
        self.assertIsNotNone(_labeled_line_value(install_log, "NODE_VERSION="))

    def test_node_version_note(self) -> None:
        """Native jest config loading never runs on a Node below 22.18."""
        record = self._record()
        decisions = self._decisions()
        note = record.get("node_note")
        self.assertIsInstance(note, dict)
        assert isinstance(note, dict)
        version = _version_tuple(note.get("node_version"))
        self.assertIsNotNone(version, "the node note records no parseable Node version")
        assert version is not None
        ts_node_row = _row_by_tool(decisions, "ts-node")
        self.assertTrue(ts_node_row, "the decision record has no ts-node row")
        replacement = ts_node_row.get("replacement")
        assert isinstance(replacement, dict)
        name = str(replacement.get("name") or "").lower()
        relies_native = "native" in name
        self.assertEqual(
            note.get("native_jest_config_loading"),
            relies_native,
            "the node note misstates the native jest config reliance",
        )
        self.assertEqual(note.get("min_native"), "22.18")
        if relies_native:
            self.assertGreaterEqual(
                version,
                MIN_NATIVE_NODE,
                "native jest config loading needs Node 22.18 or newer",
            )
        gates = _load_candidate_gates(self)
        entries = gates.get("gates")
        self.assertIsInstance(entries, list)
        assert isinstance(entries, list)
        self.assertTrue(entries, "the candidate gate record has no gate")
        for entry in entries:
            assert isinstance(entry, dict)
            gate_version = _version_tuple(entry.get("node_version"))
            self.assertIsNotNone(
                gate_version,
                f"the gate {entry.get('id')} records no parseable Node version",
            )
            assert gate_version is not None
            if relies_native:
                self.assertGreaterEqual(
                    gate_version,
                    MIN_NATIVE_NODE,
                    f"the gate {entry.get('id')} ran on a Node below 22.18",
                )


# ---------------------------------------------------------------------------
# Task 2 gap-closing round R3 (Mid Red, 2026-12-02).
#
# The two reviews of 2026-12-02 found defects that the Task 2 guards missed.
# Review A found F1 to F5. The adversarial run found D3 and D5. This block
# holds the guards that close those gaps and the synthetic fixtures that prove
# each guard rejects a broken input.
# ---------------------------------------------------------------------------

R3_PARITY_CASES = ("plain", "default", "rest", "optional", "destructured", "invalid")
R3_JEST_APPS = ("apps/reading-advantage", "apps/advantage-games")
R3_LOADER_TOKENS = ("ts-node", "swc-node", "tsx", "jiti")
R3_EXPECTED_LOADER = "tsx"
R3_RAW_REPORT_DIR = "raw-logs"
R3_NODE_TIMEOUT_S = 300
R3_LOADER_PROBE_SOURCE = 'const n: number = 1;\nconsole.log("LOADER_OK=" + n);\n'
R3_TASK1_CLAIMS = (
    ("domain-print-sync", "replacement.adaptation", "Phase 6 adds a module argument"),
    ("tsup-dts", "replacement.limit", "proved on packages/game-contracts only"),
)

R3_PARITY_PROBE = '''import { runTutorialStep } from "__TREE__/packages/activity-tutorial/src/index.ts";

const baseManifest = {
  schemaVersion: "activity-tutorial.v1",
  repositoryId: "repo-1",
  activityId: "activity-1",
  activityVersion: "1.0.0",
  graphVersion: "1.2.0",
  allowedFiles: ["src/game.ts"],
  allowedCommands: [],
  completionCriteria: { requiredStepIds: ["step.game"] },
  steps: [
    {
      stepId: "step.game",
      order: 1,
      objectiveId: "objective.game",
      instruction: { en: "Implement the game state transition." },
      checks: [
        {
          checkId: "result.behavior",
          kind: "typescript_function_contract",
          filePath: "src/game.ts",
          exportName: "evaluateAttempt",
          parameters: ["objectiveId", "attempts"],
          returnContracts: [
            { property: "objectiveId", kind: "parameter", parameter: "objectiveId" },
            { property: "attempts", kind: "parameter", parameter: "attempts" }
          ]
        }
      ],
      hints: [],
      reveals: [],
      resourceIds: ["diagram.game"],
      scaffoldLevel: 2
    }
  ]
};

const cases = {
  plain: {
    parameters: ["objectiveId", "attempts"],
    source: "export function evaluateAttempt(objectiveId: string, attempts: number) { return { objectiveId, attempts }; }"
  },
  default: {
    parameters: ["objectiveId", "attempts"],
    source: "export function evaluateAttempt(objectiveId: string, attempts: number = 1) { return { objectiveId, attempts }; }"
  },
  rest: {
    parameters: ["objectiveId", "attempts"],
    source: "export function evaluateAttempt(objectiveId: string, ...attempts: number[]) { return { objectiveId, attempts }; }"
  },
  optional: {
    parameters: ["objectiveId", "attempts"],
    source: "export function evaluateAttempt(objectiveId: string, attempts?: number) { return { objectiveId, attempts }; }"
  },
  destructured: {
    parameters: ["objectiveId"],
    source: "export function evaluateAttempt({ objectiveId }: { objectiveId: string }) { return { objectiveId }; }"
  },
  invalid: {
    parameters: ["objectiveId", "attempts"],
    source: "export function evaluateAttempt(objectiveId: string, attempts: number { return { objectiveId, attempts }; }"
  }
};

const results = {};
for (const [name, entry] of Object.entries(cases)) {
  const manifest = JSON.parse(JSON.stringify(baseManifest));
  manifest.steps[0].checks[0].parameters = entry.parameters;
  manifest.steps[0].checks[0].returnContracts = entry.parameters.map((parameter) => ({
    property: parameter,
    kind: "parameter",
    parameter
  }));
  const result = await runTutorialStep(manifest, "step.game", {
    readAllowedFile: async () => entry.source,
    runAllowedCommand: async () => "",
    now: () => "2026-07-10T00:00:00Z"
  });
  results[name] = result.passed;
}
console.log("PARITY_RESULTS=" + JSON.stringify(results));
'''

_BASE_FILE_CACHE: dict[str, set[str]] = {}
_BASE_MANIFEST_CACHE: dict[str, list[tuple[str, dict[str, Any]]]] = {}


def _r3_base_file(base: str, rel: str) -> str | None:
    """Read one file of the phase base tree.

    Args:
        base: The phase base commit.
        rel: The repository relative path.

    Returns:
        The file text, or None when the base holds no such file.
    """
    code, output = _run_git(["show", f"{base}:{rel}"])
    if code != 0:
        return None
    return output


def _r3_base_json(base: str, rel: str) -> dict[str, Any] | None:
    """Read one JSON file of the phase base tree.

    Args:
        base: The phase base commit.
        rel: The repository relative path.

    Returns:
        The parsed object, or None when the file is missing or not an object.
    """
    text = _r3_base_file(base, rel)
    if text is None:
        return None
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return None
    return data if isinstance(data, dict) else None


def _r3_base_files(base: str) -> set[str]:
    """List every file of the phase base tree.

    Args:
        base: The phase base commit.

    Returns:
        The repository relative paths.
    """
    if base in _BASE_FILE_CACHE:
        return _BASE_FILE_CACHE[base]
    code, output = _run_git(["ls-tree", "-r", "--name-only", base])
    files: set[str] = set()
    if code == 0:
        for line in output.splitlines():
            path = line.strip()
            if path:
                files.add(path)
    _BASE_FILE_CACHE[base] = files
    return files


def _r3_git_reader(base: str) -> tuple[Any, set[str]]:
    """Read the files of the phase base tree.

    Args:
        base: The phase base commit.

    Returns:
        A reader and the paths of the tree.
    """
    files = _r3_base_files(base)
    cache: dict[str, str | None] = {}

    def read_text(rel: str) -> str | None:
        """Return the text of one path of the base tree.

        Args:
            rel: The repository relative path.

        Returns:
            The file text, or None when the base holds no such file.
        """
        if rel not in cache:
            cache[rel] = _r3_base_file(base, rel)
        return cache[rel]

    return read_text, files


def _r3_base_manifests(base: str) -> list[tuple[str, dict[str, Any]]]:
    """List the workspace manifests of the phase base tree.

    Args:
        base: The phase base commit.

    Returns:
        Pairs of repository relative directory and parsed manifest.
    """
    if base in _BASE_MANIFEST_CACHE:
        return _BASE_MANIFEST_CACHE[base]
    found: list[tuple[str, dict[str, Any]]] = []
    for path in sorted(_r3_base_files(base)):
        if path == "package.json":
            directory = "."
        elif re.fullmatch(r"(?:apps|packages|services)/[^/]+/package\.json", path):
            directory = path[: -len("/package.json")]
        else:
            continue
        data = _r3_base_json(base, path)
        if data is not None:
            found.append((directory, data))
    _BASE_MANIFEST_CACHE[base] = found
    return found


def _r3_base_scope_dirs(base: str) -> dict[str, str]:
    """Map every workspace package name of the base to its directory.

    Args:
        base: The phase base commit.

    Returns:
        The mapping of package name to repository relative directory.
    """
    mapping: dict[str, str] = {}
    for directory, data in _r3_base_manifests(base):
        name = data.get("name")
        if isinstance(name, str) and name:
            mapping.setdefault(name, directory)
    return mapping


def _r3_package_emits_dts(manifest: dict[str, Any], config: str | None) -> bool:
    """Decide whether a package builds declarations with tsup.

    Args:
        manifest: The parsed package manifest.
        config: The text of the tsup config, or None when the package has none.

    Returns:
        True when the package emits declarations.
    """
    scripts = manifest.get("scripts")
    body = ""
    if isinstance(scripts, dict):
        body = " ".join(str(value) for value in scripts.values())
    config_dts = config is not None and re.search(r"\bdts\s*:\s*true", config) is not None
    return ("tsup" in body and "--dts" in body) or config_dts


def _r3_package_watch_emits_dts(manifest: dict[str, Any], config: str | None) -> bool:
    """Decide whether a package emits declarations in watch mode.

    Args:
        manifest: The parsed package manifest.
        config: The text of the tsup config, or None when the package has none.

    Returns:
        True when a watch script of the package emits declarations.
    """
    scripts = manifest.get("scripts")
    if not isinstance(scripts, dict):
        return False
    config_dts = config is not None and re.search(r"\bdts\s*:\s*true", config) is not None
    for body in scripts.values():
        if not isinstance(body, str):
            continue
        if "--watch" not in body:
            continue
        if "--dts" in body or config_dts:
            return True
    return False


def _r3_local_import_closure(
    read_text: Any,
    files: set[str],
    file: str,
) -> set[str]:
    """List the local modules that a source file imports.

    The helper reads the file through the reader, so the caller chooses the
    immutable tree. The reader never reads the edited candidate.

    Args:
        read_text: A reader that returns the text of a path or None.
        files: The paths of the same tree.

    Returns:
        The repository relative paths of the local modules.
    """
    source = read_text(file)
    if source is None:
        return set()
    found: set[str] = set()
    directory = posixpath.dirname(file)
    for match in LOCAL_IMPORT.finditer(source):
        target = match.group(1)
        candidates = []
        if target.endswith(".js"):
            stem = target[: -len(".js")]
            candidates.extend([stem + ".ts", stem + ".tsx"])
        candidates.extend(
            [
                target + ".ts",
                target + ".tsx",
                target + ".js",
                target + ".mjs",
                target + "/index.ts",
                target + "/index.tsx",
            ]
        )
        for suffix in candidates:
            relative = posixpath.normpath(posixpath.join(directory, suffix))
            if relative in files:
                found.add(relative)
                break
    return found


def _r3_path_is_allowed(path: str, exact: set[str], patterns: list[str]) -> bool:
    """Decide whether a patch path is approved.

    Args:
        path: The repository relative patch path.
        exact: The approved paths.
        patterns: The approved glob patterns.

    Returns:
        True when the path is approved.
    """
    if path in exact:
        return True
    return any(fnmatch.fnmatch(path, pattern) for pattern in patterns)


def _r3_allowed_patch_paths(
    read_text: Any,
    files: set[str],
    decisions: dict[str, Any],
    scope_dirs: dict[str, str],
    tsup_dirs: list[str],
) -> tuple[set[str], list[str]]:
    """List the patch paths that the phase base and the decision record allow.

    The list never reads the edited candidate. The pin scope manifests, the
    consumer files, the local modules of the no-pin consumers, and the build
    files of the base tsup packages come from the base tree and the record.

    Args:
        read_text: A reader that returns the text of a path or None.
        files: The paths of the same tree.
        decisions: The decision record.
        scope_dirs: The workspace package names of the tree and their directories.
        tsup_dirs: The base packages that build declarations with tsup.

    Returns:
        The approved paths and the approved glob patterns.
    """
    exact: set[str] = {"pnpm-lock.yaml", "pnpm-workspace.yaml"}
    patterns: list[str] = []
    rows = decisions.get("rows")
    if not isinstance(rows, list):
        return exact, patterns
    for row in rows:
        if not isinstance(row, dict):
            continue
        pin = row.get("pin")
        if isinstance(pin, dict) and isinstance(pin.get("scope"), str):
            directory = scope_dirs.get(pin["scope"])
            if directory:
                exact.add("package.json" if directory == "." else f"{directory}/package.json")
        for consumer in row.get("consumers", []):
            if isinstance(consumer, dict) and isinstance(consumer.get("file"), str):
                exact.add(consumer["file"])
        if row.get("decision") != "no-pin":
            continue
        for consumer in row.get("consumers", []):
            if not isinstance(consumer, dict):
                continue
            file = consumer.get("file")
            if not isinstance(file, str) or not file:
                continue
            exact.update(_r3_local_import_closure(read_text, files, file))
    for directory in tsup_dirs:
        exact.add(f"{directory}/package.json")
        exact.add(f"{directory}/tsup.config.ts")
        patterns.append(f"{directory}/tsconfig*.json")
    return exact, patterns


def _r3_loader_token(text: str) -> str | None:
    """Read the loader that a script body names.

    Args:
        text: The script body.

    Returns:
        The loader token, or None when the body names no loader.
    """
    for token in R3_LOADER_TOKENS:
        if re.search(r"(?<![\w.-])" + re.escape(token) + r"(?![\w.-])", text):
            return token
    return None


def _r3_configured_loader(decisions: dict[str, Any]) -> str | None:
    """Read the loader that the ts-node row routes the scripts to.

    Args:
        decisions: The decision record.

    Returns:
        The loader token, or None when the row names no loader.
    """
    row = _row_by_tool(decisions, "ts-node")
    replacement = row.get("replacement")
    if not isinstance(replacement, dict):
        return None
    name = replacement.get("name")
    if not isinstance(name, str):
        return None
    return _r3_loader_token(name)


def _r3_routed_ts_node_scripts(base: str, decisions: dict[str, Any]) -> list[tuple[str, str]]:
    """List the scripts that the phase base ran with ts-node.

    Args:
        base: The phase base commit.
        decisions: The decision record.

    Returns:
        Pairs of manifest path and script name.
    """
    routed: list[tuple[str, str]] = []
    row = _row_by_tool(decisions, "ts-node")
    for consumer in row.get("consumers", []):
        if not isinstance(consumer, dict):
            continue
        file = consumer.get("file")
        if not isinstance(file, str) or not file.endswith("package.json"):
            continue
        manifest = _r3_base_json(base, file)
        if manifest is None:
            continue
        scripts = manifest.get("scripts")
        if not isinstance(scripts, dict):
            continue
        for name, body in scripts.items():
            if isinstance(body, str) and _r3_loader_token(body) == "ts-node":
                routed.append((file, name))
    return routed


def _r3_candidate_manifest(cand: Path, rel: str) -> dict[str, Any] | None:
    """Read one manifest of the candidate tree.

    Args:
        cand: The candidate directory.
        rel: The repository relative path.

    Returns:
        The parsed manifest, or None when the file is missing.
    """
    text = _read_text(cand / rel)
    if text is None:
        return None
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return None
    return data if isinstance(data, dict) else None


def _r3_candidate_watch_dts_dirs(cand: Path) -> list[str]:
    """List the candidate packages that emit declarations in watch mode.

    Args:
        cand: The candidate directory.

    Returns:
        The repository relative package directories.
    """
    found: list[str] = []
    for directory, data in _cand_manifests(cand):
        config = _read_text(directory / "tsup.config.ts")
        if _r3_package_watch_emits_dts(data, config):
            found.append(directory.relative_to(cand).as_posix())
    return found


def _r3_watch_violations(
    base_dirs: list[str],
    candidate_dirs: list[str],
    decisions: dict[str, Any],
) -> list[str]:
    """List the packages that lose watch declarations without a record.

    Args:
        base_dirs: The base packages that emitted declarations in watch mode.
        candidate_dirs: The candidate packages that still emit them.
        decisions: The decision record.

    Returns:
        The violation messages.
    """
    history = decisions.get("watch_dts")
    rows = history if isinstance(history, list) else []
    by_package: dict[str, dict[str, Any]] = {}
    for entry in rows:
        if isinstance(entry, dict):
            by_package[str(entry.get("package"))] = entry
    violations: list[str] = []
    for directory in base_dirs:
        if directory in candidate_dirs:
            continue
        row = by_package.get(directory)
        if row is None:
            violations.append(f"the watch declarations of {directory} disappear with no record")
            continue
        if str(row.get("status")) != "deferred":
            violations.append(f"the watch row of {directory} is not deferred")
        if not str(row.get("owner_phase") or "").strip():
            violations.append(f"the watch row of {directory} names no owner phase")
    return violations


def _r3_legacy_dts_violations(cand: Path) -> list[str]:
    """List the candidate packages that keep the broken legacy declaration script.

    Args:
        cand: The candidate directory.

    Returns:
        The violation messages.
    """
    violations: list[str] = []
    for directory, data in _cand_manifests(cand):
        scripts = data.get("scripts")
        if not isinstance(scripts, dict):
            continue
        if "build:legacy-dts" in scripts:
            relative = directory.relative_to(cand).as_posix()
            violations.append(f"{relative} keeps the broken build:legacy-dts script")
    return violations


def _r3_parity_mismatches(control: dict[str, bool], candidate: dict[str, bool]) -> list[str]:
    """List the corpus cases where the control and the candidate differ.

    Args:
        control: The control results by case name.
        candidate: The candidate results by case name.

    Returns:
        The names of the cases that differ.
    """
    names = sorted(set(control) | set(candidate))
    return [name for name in names if control.get(name) != candidate.get(name)]


def _r3_parity_results(test: unittest.TestCase, tree: Path) -> dict[str, bool]:
    """Run the tutorial checker parity probe in one tree.

    The probe calls the public `runTutorialStep` of the tree with a fixed
    corpus. It writes no file in the repository and it opens no database.

    Args:
        test: The calling test case.
        tree: The tree to probe.

    Returns:
        The result of every corpus case.
    """
    script = R3_PARITY_PROBE.replace("__TREE__", str(tree.resolve()))
    with tempfile.TemporaryDirectory(prefix="p5-parity-") as folder:
        probe = Path(folder) / "parity-probe.mjs"
        probe.write_text(script, encoding="utf-8")
        try:
            proc = subprocess.run(
                ["node", "--import", "tsx", str(probe)],
                cwd=str(tree),
                capture_output=True,
                text=True,
                timeout=R3_NODE_TIMEOUT_S,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            test.fail(f"the parity probe could not run in {tree}: {exc}")
            raise
    if proc.returncode != 0:
        test.fail(f"the parity probe failed in {tree}: {proc.stderr.strip()[:400]}")
    line = _labeled_line_value(proc.stdout, "PARITY_RESULTS=")
    if line is None:
        test.fail(f"the parity probe of {tree} printed no PARITY_RESULTS line")
    try:
        data = json.loads(line)
    except json.JSONDecodeError as exc:
        test.fail(f"the parity probe of {tree} printed an unreadable result: {exc}")
        raise
    assert isinstance(data, dict)
    return {str(name): bool(value) for name, value in data.items()}


def _r3_loader_dry_start(app_dir: Path, loader: str, probe: Path) -> tuple[int, str]:
    """Start the loader in an app folder on a module-load-only probe.

    The probe holds TypeScript syntax and prints one success label. The probe
    never opens a database.

    Args:
        app_dir: The app folder that holds the script.
        loader: The loader token.
        probe: The probe file.

    Returns:
        The exit code and the combined output.
    """
    binary = app_dir.parent.parent / "node_modules" / ".bin" / loader
    if not binary.exists():
        binary = app_dir / "node_modules" / ".bin" / loader
    try:
        proc = subprocess.run(
            [str(binary), str(probe)],
            cwd=str(app_dir),
            capture_output=True,
            text=True,
            timeout=R3_NODE_TIMEOUT_S,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        return 127, str(exc)
    return proc.returncode, proc.stdout + proc.stderr


def _r3_n6_loader_violations(log_text: str, expected_loader: str) -> list[str]:
    """List the ways the N6 gate departs from the configured loader.

    Args:
        log_text: The text of the N6 candidate log.
        expected_loader: The loader that the candidate manifest configures.

    Returns:
        The violation messages.
    """
    violations: list[str] = []
    source = _labeled_line_value(log_text, "LOADER_SOURCE=")
    if source != "manifest":
        violations.append(f"the N6 loader source is {source} instead of manifest")
    command = _labeled_line_value(log_text, "LOADER_COMMAND=")
    if command != expected_loader:
        violations.append(f"the N6 loader command is {command} instead of {expected_loader}")
    if _labeled_line_value(log_text, "LOADER_OK=") != "1":
        violations.append("the N6 log holds no LOADER_OK=1 line")
    return violations


def _r3_raw_failure_set(path: Path) -> set[str] | None:
    """Read the failure set of a raw test report.

    Args:
        path: The raw report path.

    Returns:
        The failed test names, or None when the report is missing.
    """
    text = _read_text(path)
    if text is None:
        return None
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return None
    if not isinstance(data, list):
        return None
    names: set[str] = set()
    for entry in data:
        if not isinstance(entry, dict):
            continue
        if str(entry.get("status")) != "failed":
            continue
        names.add(f"{entry.get('file')}::{entry.get('name')}")
    return names


def _r3_gate_failure_violations(recorded: list[str], raw: set[str]) -> list[str]:
    """List the ways a gate summary differs from its raw report.

    Args:
        recorded: The failing test names of the gate summary.
        raw: The failed test names of the raw report.

    Returns:
        The violation messages.
    """
    violations: list[str] = []
    summary = set(recorded)
    for name in sorted(raw - summary):
        violations.append(f"the raw report holds a failure the summary omits: {name}")
    for name in sorted(summary - raw):
        violations.append(f"the summary holds a failure the raw report omits: {name}")
    return violations


def _r3_exit_raw_violations(
    gate_id: str,
    tree: str,
    exit_code: Any,
    recorded: list[str],
    raw: set[str] | None,
) -> list[str]:
    """List the ways a gate exit disagrees with its raw report and summary.

    A nonzero exit needs a raw report that exists and parses, a non-empty
    raw failure set, a non-empty summary failure set, and equality between
    the two sets. A zero exit needs an empty raw failure set when the raw
    report exists.

    Args:
        gate_id: The narrow gate id.
        tree: The tree label (`candidate` or `control`).
        exit_code: The gate exit status of the record entry.
        recorded: The failing test names of the gate summary.
        raw: The failed test names of the raw report, or None when the
            report is missing or unparsable.

    Returns:
        The violation messages.
    """
    violations: list[str] = []
    try:
        exit_number = int(exit_code)
    except (TypeError, ValueError):
        return [f"the {tree} gate {gate_id} holds a non-integer exit: {exit_code!r}"]
    if exit_number != 0:
        if raw is None:
            violations.append(
                f"the {tree} gate {gate_id} exits {exit_number} "
                "with no parsable raw report"
            )
            return violations
        if not raw:
            violations.append(
                f"the {tree} gate {gate_id} exits {exit_number} "
                "with an empty raw failure set"
            )
        if not recorded:
            violations.append(
                f"the {tree} gate {gate_id} exits {exit_number} "
                "with an empty failure summary"
            )
        violations.extend(_r3_gate_failure_violations(recorded, raw))
    else:
        if raw is None:
            return violations
        if raw:
            violations.append(
                f"the {tree} gate {gate_id} exits 0 "
                f"with a non-empty raw failure set: {sorted(raw)[0]}"
            )
        violations.extend(_r3_gate_failure_violations(recorded, raw))
    return violations


def _r3_jest_option_diff(
    control: dict[str, Any],
    candidate: dict[str, Any],
    control_tree: Path,
    candidate_tree: Path,
) -> list[str]:
    """List the ways the candidate transform options differ from the control.

    Args:
        control: The control compiler options.
        candidate: The candidate compiler options.
        control_tree: The control directory.
        candidate_tree: The candidate directory.

    Returns:
        The difference messages.
    """
    differences: list[str] = []
    for name in sorted(set(control) - set(candidate)):
        differences.append(f"the candidate drops the compiler option {name}")
    for name in sorted(set(candidate) - set(control)):
        differences.append(f"the candidate adds the compiler option {name}")
    for name in sorted(set(control) & set(candidate)):
        left = _tree_normalized(control[name], control_tree)
        right = _tree_normalized(candidate[name], candidate_tree)
        if left != right:
            differences.append(f"the candidate changes the compiler option {name}")
    return differences


def _r3_row_field_text(row: dict[str, Any], field: str) -> str:
    """Read a nested text field of a decision row.

    Args:
        row: The decision row.
        field: The dotted field path.

    Returns:
        The field text, or an empty string when the field is absent.
    """
    value: Any = row
    for part in field.split("."):
        if not isinstance(value, dict):
            return ""
        value = value.get(part)
    if isinstance(value, str):
        return value
    return ""


def _r3_task1_history_labels(decisions: dict[str, Any]) -> set[tuple[str, str]]:
    """List the Task 1 claims that the record labels as history.

    Args:
        decisions: The decision record.

    Returns:
        The pairs of tool id and field path.
    """
    history = decisions.get("task1_history")
    rows = history if isinstance(history, list) else []
    labels: set[tuple[str, str]] = set()
    for entry in rows:
        if not isinstance(entry, dict):
            continue
        if str(entry.get("status")) != "history":
            continue
        if not str(entry.get("note") or "").strip():
            continue
        labels.add((str(entry.get("tool")), str(entry.get("field"))))
    return labels


def _r3_stale_claim_violations(decisions: dict[str, Any]) -> list[str]:
    """List the decision rows that state a claim that Task 2 changed.

    Args:
        decisions: The decision record.

    Returns:
        The violation messages.
    """
    violations: list[str] = []
    labels = _r3_task1_history_labels(decisions)
    for tool, field, phrase in R3_TASK1_CLAIMS:
        row = _row_by_tool(decisions, tool)
        text = _r3_row_field_text(row, field)
        if phrase not in text:
            continue
        if (tool, field) in labels:
            continue
        violations.append(f"the {tool} row still states the Task 1 claim: {phrase}")
    return violations


def _r3_file_reader(root: Path) -> tuple[Any, set[str]]:
    """Read the files of a directory tree.

    Args:
        root: The tree root.

    Returns:
        A reader and the paths of the tree.
    """
    files = {
        path.relative_to(root).as_posix()
        for path in root.rglob("*")
        if path.is_file()
    }

    def read_text(rel: str) -> str | None:
        """Return the text of one path of the tree.

        Args:
            rel: The repository relative path.

        Returns:
            The file text, or None when the tree holds no such file.
        """
        path = root / rel
        if not path.is_file():
            return None
        return path.read_text(encoding="utf-8")

    return read_text, files


def _r3_base_watch_dts_dirs(base: str) -> list[str]:
    """List the base packages that emit declarations in watch mode.

    Args:
        base: The phase base commit.

    Returns:
        The repository relative package directories.
    """
    found: list[str] = []
    for directory, data in _r3_base_manifests(base):
        config = _r3_base_file(base, f"{directory}/tsup.config.ts" if directory != "." else "tsup.config.ts")
        if _r3_package_watch_emits_dts(data, config):
            found.append(directory)
    return found


class P5R3GapTests(unittest.TestCase):
    """Guards that close the gaps of the two reviews of 2026-12-02."""

    def _decisions(self) -> dict[str, Any]:
        """Return the decision record, or fail the test."""
        return _load_decisions(self)

    def _base(self) -> str:
        """Return the phase base commit, or fail the test."""
        base = _phase_base()
        self.assertTrue(base, "P5_PHASE_BASE is unset or empty")
        return base

    def test_activity_tutorial_checker_parity(self) -> None:
        """The candidate tutorial checker gives the control result on the corpus."""
        control_tree = _control_dir(self)
        candidate_tree = _candidate_dir(self)
        control = _r3_parity_results(self, control_tree)
        candidate = _r3_parity_results(self, candidate_tree)
        self.assertEqual(
            sorted(control),
            sorted(R3_PARITY_CASES),
            "the control parity probe returned another corpus",
        )
        self.assertEqual(
            sorted(candidate),
            sorted(R3_PARITY_CASES),
            "the candidate parity probe returned another corpus",
        )
        self.assertEqual(
            _r3_parity_mismatches(control, candidate),
            [],
            "the candidate tutorial checker changes the result of the parameter corpus",
        )

    def test_candidate_ts_node_scripts_use_the_configured_loader(self) -> None:
        """Every script that the base ran with ts-node uses the configured loader."""
        base = self._base()
        decisions = self._decisions()
        candidate_tree = _candidate_dir(self)
        loader = _r3_configured_loader(decisions)
        self.assertEqual(
            loader,
            R3_EXPECTED_LOADER,
            "the ts-node row names no tsx loader",
        )
        routed = _r3_routed_ts_node_scripts(base, decisions)
        self.assertTrue(routed, "the phase base holds no ts-node script")
        for file, name in routed:
            manifest = _r3_candidate_manifest(candidate_tree, file)
            self.assertIsNotNone(manifest, f"the candidate has no manifest {file}")
            assert manifest is not None
            scripts = manifest.get("scripts")
            self.assertIsInstance(scripts, dict, f"the candidate manifest {file} holds no scripts")
            assert isinstance(scripts, dict)
            body = scripts.get(name)
            self.assertIsInstance(body, str, f"the candidate has no script {file}:{name}")
            assert isinstance(body, str)
            self.assertNotIn(
                "ts-node",
                body,
                f"the candidate script {file}:{name} still runs ts-node",
            )
            self.assertEqual(
                _r3_loader_token(body),
                loader,
                f"the candidate script {file}:{name} runs another loader",
            )

    def test_candidate_loader_dry_start_exits_zero(self) -> None:
        """The configured loader starts in the app folder with no database write."""
        base = self._base()
        decisions = self._decisions()
        candidate_tree = _candidate_dir(self)
        routed = _r3_routed_ts_node_scripts(base, decisions)
        self.assertTrue(routed, "the phase base holds no ts-node script")
        with tempfile.TemporaryDirectory(prefix="p5-loader-") as folder:
            probe = Path(folder) / "loader-probe.ts"
            probe.write_text(R3_LOADER_PROBE_SOURCE, encoding="utf-8")
            for file, name in routed:
                manifest = _r3_candidate_manifest(candidate_tree, file)
                self.assertIsNotNone(manifest, f"the candidate has no manifest {file}")
                assert manifest is not None
                scripts = manifest.get("scripts")
                self.assertIsInstance(scripts, dict)
                assert isinstance(scripts, dict)
                body = scripts.get(name)
                self.assertIsInstance(body, str)
                assert isinstance(body, str)
                loader = _r3_loader_token(body)
                self.assertIsNotNone(loader, f"the script {file}:{name} names no loader")
                assert loader is not None
                app_dir = (candidate_tree / file).parent
                code, output = _r3_loader_dry_start(app_dir, loader, probe)
                self.assertEqual(
                    code,
                    0,
                    f"the {loader} dry start in {app_dir} exits {code}: {output.strip()[:300]}",
                )
                self.assertIn(
                    "LOADER_OK=1",
                    output,
                    f"the {loader} dry start in {app_dir} printed no success label",
                )

    def test_candidate_n6_gate_uses_the_configured_loader(self) -> None:
        """The N6 gate proves the loader that the candidate manifest configures."""
        decisions = self._decisions()
        gates = _load_candidate_gates(self)
        entries = gates.get("gates")
        self.assertIsInstance(entries, list)
        assert isinstance(entries, list)
        entry = None
        for item in entries:
            if isinstance(item, dict) and str(item.get("id")) == "N6":
                entry = item
                break
        self.assertIsNotNone(entry, "the candidate gate record has no N6 entry")
        assert entry is not None
        _path, log_text = _evidence_log(self, entry.get("log"), "N6 candidate log")
        loader = _r3_configured_loader(decisions)
        self.assertIsNotNone(loader, "the ts-node row names no loader")
        assert loader is not None
        self.assertEqual(
            _r3_n6_loader_violations(log_text, loader),
            [],
            "the N6 gate does not run the configured script command",
        )

    def test_candidate_has_no_legacy_dts_script(self) -> None:
        """The candidate keeps no build:legacy-dts script."""
        base = self._base()
        candidate_tree = _candidate_dir(self)
        base_dirs = _tsup_dts_dirs(base)
        self.assertEqual(
            len(base_dirs),
            5,
            f"the phase base holds {len(base_dirs)} tsup declaration packages",
        )
        self.assertEqual(
            _r3_legacy_dts_violations(candidate_tree),
            [],
            "the candidate keeps the broken legacy declaration scripts",
        )

    def test_candidate_watch_declaration_contract(self) -> None:
        """The candidate keeps watch declarations or records an owner phase."""
        base = self._base()
        decisions = self._decisions()
        candidate_tree = _candidate_dir(self)
        base_dirs = _r3_base_watch_dts_dirs(base)
        self.assertTrue(base_dirs, "the phase base holds no watch declaration package")
        candidate_dirs = _r3_candidate_watch_dts_dirs(candidate_tree)
        self.assertEqual(
            _r3_watch_violations(base_dirs, candidate_dirs, decisions),
            [],
            "the candidate drops watch declarations without a record",
        )

    def test_candidate_gate_failures_match_the_raw_reports(self) -> None:
        """Every gate summary equals the failure set of its raw report."""
        gates = _load_candidate_gates(self)
        control = _load_control_gates(self)
        raw_dir = _evidence_dir() / R3_RAW_REPORT_DIR
        violations: list[str] = []
        for record, tree in ((gates, "candidate"), (control, "control")):
            entries = record.get("gates")
            if entries is None:
                entries = record if isinstance(record, list) else []
            for entry in entries:
                if not isinstance(entry, dict):
                    continue
                gate_id = str(entry.get("id"))
                raw = _r3_raw_failure_set(raw_dir / f"{gate_id}-{tree}-tests.json")
                recorded = list(entry.get("failing_tests") or [])
                violations.extend(
                    _r3_exit_raw_violations(
                        gate_id, tree, entry.get("exit"), recorded, raw
                    )
                )
        self.assertEqual(
            violations,
            [],
            "the gate summaries do not match the raw test reports",
        )

    def test_candidate_jest_transform_matches_the_control_in_both_apps(self) -> None:
        """The candidate transform options equal the control options in both apps."""
        control_tree = _control_dir(self)
        candidate_tree = _candidate_dir(self)
        for app in R3_JEST_APPS:
            control = _jest_transform_options(self, control_tree, app)
            candidate = _jest_transform_options(self, candidate_tree, app)
            self.assertEqual(
                _r3_jest_option_diff(control, candidate, control_tree, candidate_tree),
                [],
                f"the candidate jest transform of {app} differs from the control",
            )

    def test_tool_decision_rows_are_updated_or_labeled_as_task1_history(self) -> None:
        """No decision row states a Task 1 claim that Task 2 changed."""
        decisions = self._decisions()
        self.assertEqual(
            _r3_stale_claim_violations(decisions),
            [],
            "a Task 1 row states a claim that Task 2 changed",
        )


class P5R3GuardProofTests(unittest.TestCase):
    """Synthetic fixtures that prove each new guard rejects a broken input."""

    def test_parity_guard_reports_a_changed_case(self) -> None:
        """The parity comparison names a case where the two trees differ."""
        control = {name: True for name in R3_PARITY_CASES}
        candidate = dict(control)
        candidate["default"] = False
        candidate["rest"] = False
        self.assertEqual(
            _r3_parity_mismatches(control, candidate),
            ["default", "rest"],
        )
        self.assertEqual(_r3_parity_mismatches(control, control), [])

    def test_loader_route_guard_rejects_a_ts_node_script(self) -> None:
        """A script that keeps ts-node fails the loader route guard."""
        decisions = {
            "rows": [
                {
                    "tool": "ts-node",
                    "decision": "no-pin",
                    "consumers": [{"file": "apps/reading-advantage/package.json"}],
                    "replacement": {"name": "tsx (scripts) and native Node loading"},
                }
            ]
        }
        self.assertEqual(_r3_configured_loader(decisions), "tsx")
        body = "DRY_RUN=true ts-node scripts/backfill-schools.ts"
        self.assertEqual(_r3_loader_token(body), "ts-node")
        self.assertNotEqual(_r3_loader_token(body), _r3_configured_loader(decisions))

    def test_n6_guard_rejects_a_substitute_loader(self) -> None:
        """An N6 log without the manifest loader source fails the guard."""
        good = "LOADER_SOURCE=manifest\nLOADER_COMMAND=tsx\nLOADER_OK=1\n"
        self.assertEqual(_r3_n6_loader_violations(good, "tsx"), [])
        substitute = "LOADER_SOURCE=substitute\nLOADER_COMMAND=tsx\nLOADER_OK=1\n"
        self.assertTrue(_r3_n6_loader_violations(substitute, "tsx"))
        wrong = "LOADER_SOURCE=manifest\nLOADER_COMMAND=ts-node\nLOADER_OK=1\n"
        self.assertTrue(_r3_n6_loader_violations(wrong, "tsx"))
        missing = "LOADER_OK=1\n"
        self.assertTrue(_r3_n6_loader_violations(missing, "tsx"))

    def test_legacy_dts_guard_rejects_a_legacy_script(self) -> None:
        """A manifest with a build:legacy-dts script fails the guard."""
        with tempfile.TemporaryDirectory(prefix="p5-legacy-") as folder:
            root = Path(folder)
            package = root / "packages" / "utils"
            package.mkdir(parents=True)
            (package / "package.json").write_text(
                json.dumps({"name": "utils", "scripts": {"build:legacy-dts": "tsup --dts"}}),
                encoding="utf-8",
            )
            violations = _r3_legacy_dts_violations(root)
            self.assertEqual(len(violations), 1)
            self.assertIn("build:legacy-dts", violations[0])

    def test_watch_guard_rejects_a_silent_drop(self) -> None:
        """A package that loses watch declarations without a record fails."""
        self.assertTrue(
            _r3_watch_violations(["packages/utils"], [], {"rows": []}),
        )
        recorded = {
            "watch_dts": [
                {"package": "packages/utils", "status": "deferred", "owner_phase": "phase-6"}
            ]
        }
        self.assertEqual(_r3_watch_violations(["packages/utils"], [], recorded), [])
        ownerless = {
            "watch_dts": [{"package": "packages/utils", "status": "deferred", "owner_phase": ""}]
        }
        self.assertTrue(_r3_watch_violations(["packages/utils"], [], ownerless))
        self.assertEqual(_r3_watch_violations(["packages/utils"], ["packages/utils"], {}), [])

    def test_patch_scope_rejects_a_scratch_file_of_the_candidate(self) -> None:
        """The base list rejects a local file that only the candidate adds."""
        with tempfile.TemporaryDirectory(prefix="p5-scope-") as folder:
            base_root = Path(folder) / "base"
            candidate_root = Path(folder) / "candidate"
            for root in (base_root, candidate_root):
                (root / "pkg" / "src").mkdir(parents=True)
                (root / "pkg" / "src" / "local.ts").write_text(
                    "export const local = 1;\n",
                    encoding="utf-8",
                )
            (base_root / "pkg" / "src" / "consumer.ts").write_text(
                'import { local } from "./local.js";\nexport const consumer = local;\n',
                encoding="utf-8",
            )
            (candidate_root / "pkg" / "src" / "consumer.ts").write_text(
                'import { local } from "./local.js";\n'
                'import { scratch } from "./scratch.js";\n'
                "export const consumer = local + scratch;\n",
                encoding="utf-8",
            )
            (candidate_root / "pkg" / "src" / "scratch.ts").write_text(
                "export const scratch = 1;\n",
                encoding="utf-8",
            )
            decisions = {
                "rows": [
                    {
                        "tool": "demo",
                        "decision": "no-pin",
                        "consumers": [{"file": "pkg/src/consumer.ts"}],
                    }
                ]
            }
            base_exact, _base_patterns = _r3_allowed_patch_paths(
                *_r3_file_reader(base_root),
                decisions,
                {},
                [],
            )
            candidate_exact, _candidate_patterns = _r3_allowed_patch_paths(
                *_r3_file_reader(candidate_root),
                decisions,
                {},
                [],
            )
            self.assertIn("pkg/src/local.ts", base_exact)
            self.assertNotIn("pkg/src/scratch.ts", base_exact)
            self.assertIn("pkg/src/scratch.ts", candidate_exact)
            self.assertFalse(_r3_path_is_allowed("pkg/src/scratch.ts", base_exact, []))
            self.assertTrue(_r3_path_is_allowed("pkg/src/local.ts", base_exact, []))

    def test_gate_failure_guard_rejects_a_missing_summary_entry(self) -> None:
        """A raw failure that the summary omits fails the guard."""
        raw = {"a.test.ts::one", "b.test.ts::two"}
        self.assertEqual(_r3_gate_failure_violations(sorted(raw), raw), [])
        violations = _r3_gate_failure_violations(["a.test.ts::one"], raw)
        self.assertEqual(len(violations), 1)
        self.assertIn("b.test.ts::two", violations[0])
        extra = _r3_gate_failure_violations(["a.test.ts::one", "c.test.ts::three"], raw)
        self.assertEqual(len(extra), 2)
        self.assertIn("b.test.ts::two", extra[0])
        self.assertIn("c.test.ts::three", extra[1])

    def test_exit_guard_rejects_a_missing_report(self) -> None:
        """A nonzero exit with no parsable raw report fails the guard."""
        violations = _r3_exit_raw_violations("N3", "candidate", 1, [], None)
        self.assertTrue(violations)
        self.assertIn("no parsable raw report", violations[0])
        passing = _r3_exit_raw_violations("N1", "candidate", 0, [], None)
        self.assertEqual(passing, [])

    def test_exit_guard_rejects_an_empty_summary(self) -> None:
        """A nonzero exit with an empty failure summary fails the guard."""
        raw = {"a.test.ts::one"}
        violations = _r3_exit_raw_violations("N3", "candidate", 1, [], raw)
        self.assertTrue([name for name in violations if "empty failure summary" in name])
        empty_raw = _r3_exit_raw_violations("N3", "candidate", 1, [], set())
        self.assertTrue([name for name in empty_raw if "empty raw failure set" in name])
        matching = _r3_exit_raw_violations("N3", "candidate", 1, ["a.test.ts::one"], raw)
        self.assertEqual(matching, [])

    def test_exit_guard_rejects_an_unparsable_report(self) -> None:
        """A nonzero exit with an unparsable raw report fails the guard."""
        with tempfile.TemporaryDirectory(prefix="p5-unparsable-") as folder:
            broken = Path(folder) / "N3-candidate-tests.json"
            broken.write_text("not json {\n", encoding="utf-8")
            self.assertIsNone(_r3_raw_failure_set(broken))
            violations = _r3_exit_raw_violations(
                "N3", "candidate", 1, [], _r3_raw_failure_set(broken)
            )
            self.assertTrue(violations)
            self.assertIn("no parsable raw report", violations[0])

    def test_exit_guard_rejects_zero_exit_with_failures(self) -> None:
        """A zero exit with a non-empty raw failure set fails the guard."""
        raw = {"a.test.ts::one"}
        violations = _r3_exit_raw_violations(
            "N1", "control", 0, ["a.test.ts::one"], raw
        )
        self.assertTrue(violations)
        self.assertIn("non-empty raw failure set", violations[0])
        clean = _r3_exit_raw_violations("N1", "control", 0, [], set())
        self.assertEqual(clean, [])

    def test_jest_option_guard_rejects_a_changed_option(self) -> None:
        """A dropped, added, or changed compiler option fails the guard."""
        control = {"strict": True, "target": "es2022"}
        candidate = {"strict": True, "target": "es2022"}
        tree = Path("/tmp/opencode/tree")
        self.assertEqual(_r3_jest_option_diff(control, candidate, tree, tree), [])
        dropped = _r3_jest_option_diff(control, {"strict": True}, tree, tree)
        self.assertEqual(len(dropped), 1)
        self.assertIn("target", dropped[0])
        added = _r3_jest_option_diff(control, {**control, "jsx": "preserve"}, tree, tree)
        self.assertEqual(len(added), 1)
        self.assertIn("jsx", added[0])
        changed = _r3_jest_option_diff(control, {**control, "strict": False}, tree, tree)
        self.assertEqual(len(changed), 1)
        self.assertIn("strict", changed[0])

    def test_task1_history_guard_rejects_a_stale_row(self) -> None:
        """A row with a stale claim and no history label fails the guard."""
        stale = {
            "rows": [
                {
                    "tool": "domain-print-sync",
                    "replacement": {
                        "adaptation": "so Phase 6 adds a module argument (ESBUILD_TWO_ARG_EVALUATOR fails)"
                    },
                }
            ]
        }
        self.assertEqual(len(_r3_stale_claim_violations(stale)), 1)
        updated = {
            "rows": [
                {
                    "tool": "domain-print-sync",
                    "replacement": {"adaptation": "the module argument is in the candidate"},
                }
            ]
        }
        self.assertEqual(_r3_stale_claim_violations(updated), [])
        labeled = {
            "rows": [
                {
                    "tool": "domain-print-sync",
                    "replacement": {
                        "adaptation": "so Phase 6 adds a module argument (ESBUILD_TWO_ARG_EVALUATOR fails)"
                    },
                }
            ],
            "task1_history": [
                {
                    "tool": "domain-print-sync",
                    "field": "replacement.adaptation",
                    "status": "history",
                    "note": "Task 2 added the module argument",
                }
            ],
        }
        self.assertEqual(_r3_stale_claim_violations(labeled), [])
        weak = {
            "rows": labeled["rows"],
            "task1_history": [
                {
                    "tool": "domain-print-sync",
                    "field": "replacement.adaptation",
                    "status": "history",
                    "note": "",
                }
            ],
        }
        self.assertEqual(len(_r3_stale_claim_violations(weak)), 1)


if __name__ == "__main__":
    unittest.main()
