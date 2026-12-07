#!/usr/bin/env python3
"""Build the Phase 5 Task 1 records from real runs.

Run from the repository root of the control tree:

    python3 -I measure/tracks/typescript7_native_migration_20260710/evidence/phase5/scripts/build_record.py

The script reads source files, the probe tree, and the gate logs. It writes
`tool-decisions.json`, `control-gates.json`, and the compact test lists
`raw-logs/N<k>-control-tests.json`. It never invents a gate result. A gate log that is
missing or has no labeled line stops the script with a non-zero exit.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[6]
sys.path.insert(0, str(REPO))
from measure.tests import test_typescript7_native_migration_phase5_tooling as m  # noqa: E402

EVID_REL = m.EVIDENCE_REL
EVID = REPO / EVID_REL
LOGS = EVID / "raw-logs"
PROBE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5-probe")
JSON_DIR = PROBE / "json"
PHASE_BASE = os.environ["P5_PHASE_BASE"]
HR = "HEAVY_PRIORITY=p2 HEAVY_MIN_AVAIL_MB=1500 bash /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c"


def rel(path: Path) -> str:
    """Return a repository relative path string."""
    return str(path.relative_to(REPO))


def read(path: str) -> str:
    """Read a repository file."""
    return (REPO / path).read_text(encoding="utf-8")


def find_lines(path: str, pattern: str, limit: int = 3) -> list[int]:
    """Return the 1-based line numbers that match a regex, at most `limit` of them."""
    hits = [i for i, line in enumerate(read(path).splitlines(), 1) if re.search(pattern, line)]
    if not hits:
        raise SystemExit(f"no line in {path} matches {pattern}")
    return hits[:limit]


def instance_members(source: str, tool: str) -> list[str]:
    """List API members that code reaches through an instance, not through the `ts` object."""
    names = set(m.EXPECTED_MEMBERS[tool]) | set(m.NON_AST_MEMBERS)
    return sorted(n for n in names if re.search(rf"\b{re.escape(n)}\b", source))


def direct_members(files: list[str], tool: str) -> dict[str, list[str]]:
    """Return the member list of each direct consumer file."""
    out: dict[str, list[str]] = {}
    for path in files:
        source = read(path)
        out[path] = sorted(set(m.js_api_members(source)) | set(instance_members(source, tool)))
    return out


def run_probe() -> dict:
    """Run the Red module probe script in the probe directory."""
    proc = subprocess.run(["node", "-e", m.PROBE_NODE_SCRIPT], cwd=str(PROBE), capture_output=True, text=True, timeout=300)
    if proc.returncode != 0:
        raise SystemExit("probe failed: " + proc.stderr)
    return json.loads(proc.stdout)


def label(text: str, name: str) -> str:
    """Read a labeled value from a log, or stop."""
    value = m._labeled_line_value(text, name)
    if value is None:
        raise SystemExit(f"log has no {name} line")
    return value


def gate_entry(gate: str, tag: str, command: str, test_json_names: list[str]) -> dict:
    """Build one control gate entry from a gate log and its vitest JSON reports."""
    log_path = LOGS / f"{gate}.log"
    text = log_path.read_text(encoding="utf-8")
    start = int(label(text, "START_EPOCH="))
    exit_code = int(label(text, "EXIT="))
    elapsed = int(label(text, "ELAPSED_S="))
    load1 = float(label(text, "LOAD1_START="))
    failing: list[str] = []
    compact: list[dict] = []
    for name in test_json_names:
        data = json.loads((JSON_DIR / name).read_text(encoding="utf-8"))
        for file_result in data["testResults"]:
            short = os.path.relpath(file_result["name"], str(REPO))
            for item in file_result["assertionResults"]:
                compact.append({"file": short, "name": item["fullName"], "status": item["status"]})
                if item["status"] != "passed":
                    failing.append(f"{short}::{item['fullName']}")
    if compact:
        (LOGS / f"{gate}-control-tests.json").write_text(json.dumps(compact, indent=1) + "\n", encoding="utf-8")
    return {
        "id": gate,
        "command": f"{HR} \"bash {rel(EVID)}/scripts/gate.sh {gate} {rel(log_path)} <control tree> 'bash {rel(EVID)}/scripts/n-job.sh {gate}'\"",
        "exit": exit_code,
        "log": rel(log_path),
        "start_epoch": start,
        "elapsed_s": elapsed,
        "load_policy": {"max_load1": 6, "wait_cap_s": 60},
        "load1_start": load1,
        "noisy": load1 > 6,
        "control_red": exit_code != 0,
        "failing_tests": failing if exit_code != 0 else [],
        "test_list": rel(LOGS / f"{gate}-control-tests.json") if compact else None,
        "note": command,
    }


TASK1_HISTORY = [
    {
        "tool": "domain-print-sync",
        "field": "replacement.adaptation",
        "status": "history",
        "was": "esbuild CJS output assigns module.exports. The evaluator in sync.ts passes only exports and require, so Phase 6 adds a module argument (ESBUILD_TWO_ARG_EVALUATOR fails in the probe). esbuild is in the lockfile but not a direct dependency of packages/domain.",
        "note": "Task 1 text. Task 2 added the module argument to sync.ts on the candidate, so the row text now states the done edit."
    },
    {
        "tool": "tsup-dts",
        "field": "replacement.limit",
        "status": "history",
        "was": "proved on packages/game-contracts only; the other four --dts packages are covered by the Task 2 closeout job",
        "note": "Task 1 text. Task 2 proved all five --dts packages, so the row text now states the full proof."
    }
]
WATCH_DTS = [
    {
        "package": "packages/utils",
        "status": "deferred",
        "owner_phase": "phase-6",
        "reason": "tsup --watch no longer emits declarations, because tsup dts needs the TypeScript compiler API that TypeScript 7 does not have.",
        "interim": "pnpm run dev:dts (tsc -p tsconfig.build.json --emitDeclarationOnly --watch) runs beside pnpm run dev; probe raw-logs/K4-watch-dts.log"
    },
    {
        "package": "packages/ui",
        "status": "deferred",
        "owner_phase": "phase-6",
        "reason": "tsup --watch no longer emits declarations, because tsup dts needs the TypeScript compiler API that TypeScript 7 does not have.",
        "interim": "pnpm run dev:dts (tsc -p tsconfig.build.json --emitDeclarationOnly --watch) runs beside pnpm run dev; probe raw-logs/K4-watch-dts.log"
    }
]


def main() -> None:
    """Write the records."""
    facts = run_probe()
    modules = m._probe_modules(facts)
    kinds = m._probe_kinds(facts)
    providers = m._member_providers(modules)
    unstable = [e for e in facts["unstable"] if isinstance(e, dict)]
    registry_text = (LOGS / "H1-registry-versions.log").read_text(encoding="utf-8")
    chosen = m.latest_stable_7_0([v for v in label(registry_text, "TS7_VERSIONS=").split(",") if v])
    probe_text = (LOGS / "H1-probe.log").read_text(encoding="utf-8")
    if label(probe_text, "TS_CHOSEN=") != chosen or facts["version"] != chosen:
        raise SystemExit("probe version differs from the registry choice")
    probe_log = rel(LOGS / "H1-probe.log")
    probe = {
        "root_exports": modules["."],
        "unstable_files": len(unstable),
        "unstable_loaded": len([e for e in unstable if e["loaded"]]),
        "unstable_failed": len([e for e in unstable if e["failed"]]),
        "unstable_exports": {k: v for k, v in modules.items() if k != "."},
        "unstable_kinds": {k: v for k, v in kinds.items() if k != "."},
        "log": probe_log,
    }

    def split_members(members: set[str]) -> tuple[list[dict], list[str], list[str], dict[str, list[str]]]:
        """Return present entries, absent names, factory-only names, and the provider map."""
        present, absent, factory_only = [], [], []
        for name in sorted(members):
            keys = providers.get(name, [])
            good = [k for k in keys if kinds.get(k) != "factory"]
            if good:
                present.append({"member": name, "export_path": good[0], "kind": kinds[good[0]]})
            else:
                absent.append(name)
                if keys:
                    factory_only.append(name)
        return present, absent, factory_only, {name: providers.get(name, []) for name in sorted(members)}

    def row(tool: str, consumers: list[dict], **extra: object) -> dict:
        """Build one row. `extra` supplies the decision fields."""
        members = {name for c in consumers for name in c["members"]}
        present, absent, factory_only, member_providers = split_members(members)
        base = {
            "tool": tool,
            "consumers": consumers,
            "present_members": present,
            "absent_members": absent,
            "factory_only_members": factory_only,
            "member_providers": member_providers,
            "control_gate": m.GATE_FOR_TOOL[tool],
        }
        base.update(extra)
        return base

    gate_cmd = {
        "N1": "cd apps/science-advantage && corepack pnpm@11.8.0 exec vitest run --config vitest.unit.config.ts lib/observability/__tests__/eslint-no-console.test.ts lib/observability/__tests__/eslint-no-console.exclusions.test.ts lib/observability/__tests__/eslint-no-console.adversarial.test.ts --maxWorkers=1",
        "N2": "cd packages/architecture-enforcement && corepack pnpm@11.8.0 exec vitest run src/__tests__/analyzer-resolution.test.ts src/__tests__/inventory.test.ts src/__tests__/analyzer-hardening.test.ts src/__tests__/database-counterexamples.test.ts --maxWorkers=1",
        "N3": "cd packages/domain && corepack pnpm@11.8.0 exec vitest run src/primary-books/__tests__/sync-print-kit.test.ts --maxWorkers=1; then, at the tree root, CI=true corepack pnpm@11.8.0 exec vitest run tests/security-upgrade-adversarial.test.ts tests/security-upgrade-p2-adversarial.test.ts --maxWorkers=1",
        "N4": "cd apps/marketing && corepack pnpm@11.8.0 exec vitest run app/__tests__/phase-7-i18n-lang.red.test.tsx --maxWorkers=1",
        "N5": "cd packages/activity-tutorial && corepack pnpm@11.8.0 exec vitest run src/__tests__/protocol.test.ts --maxWorkers=1",
        "N6": "cd apps/reading-advantage && corepack pnpm@11.8.0 exec jest --showConfig; the same in apps/advantage-games; then corepack pnpm@11.8.0 exec tsx <temp file outside the repository>",
        "N7": "cd packages/game-contracts && corepack pnpm@11.8.0 run build, then test -f dist/index.d.ts",
    }

    rows: list[dict] = []

    # 1. typescript-eslint (indirect row).
    eslint_log = LOGS / "N1-eslint-type-aware.log"
    type_aware = m._eslint_type_aware_count()
    rg = subprocess.run(
        ["rg", "-l", m.TYPE_AWARE_PATTERN, "packages/config/eslint", "--glob", "*.js", "--glob", "*.mjs", "--glob", "*.cjs"],
        cwd=str(REPO), capture_output=True, text=True,
    )
    app_rg = subprocess.run(["rg", "-l", m.TYPE_AWARE_PATTERN, "apps", "packages", "services", "--glob", "eslint.config.*", "--glob", "!node_modules"], cwd=str(REPO), capture_output=True, text=True)
    if rg.returncode == 2 or app_rg.returncode == 2:
        raise SystemExit("rg failed in the type-aware scan")
    rg_count = len([x for x in (rg.stdout + app_rg.stdout).splitlines() if x.strip()])
    if rg_count != type_aware:
        raise SystemExit(f"type-aware count differs: python {type_aware}, rg {rg_count}")
    eslint_log.write_text(
        "CMD=python recompute of m._eslint_type_aware_count(), cross-checked by rg -l over packages/config/eslint and apps, packages, services eslint.config.*\n"
        f"PATTERN={m.TYPE_AWARE_PATTERN}\n"
        f"ESLINT_CONFIG_FILES={len(m._eslint_config_files())}\n"
        f"ESLINT_TYPE_AWARE_CONFIGS={type_aware}\n",
        encoding="utf-8",
    )
    est = "node_modules/@typescript-eslint/typescript-estree/dist/parseSettings/createParseSettings.js"
    est_line = find_lines(est, r'require\("typescript"\)', 1)[0]
    plugin_lines = {
        pkg: len(subprocess.run(["rg", "-l", r'require\("typescript"\)', f"node_modules/@typescript-eslint/{pkg}/dist"], cwd=str(REPO), capture_output=True, text=True).stdout.splitlines())
        for pkg in ("typescript-estree", "parser", "eslint-plugin", "type-utils")
    }
    science_test = "apps/science-advantage/lib/observability/__tests__/eslint-no-console.test.ts"
    row_eslint = row(
        "typescript-eslint",
        [
            {"file": "packages/config/eslint/index.js", "lines": [2, *find_lines("packages/config/eslint/index.js", r"tseslint\.(configs|parser)", 2)], "members": list(m.EXPECTED_MEMBERS["typescript-eslint"])},
            {"file": "apps/advantage-games/eslint.config.mjs", "lines": [1], "members": []},
            {"file": science_test, "lines": find_lines(science_test, r"require\.resolve\(.eslint/package\.json.\)", 1), "members": []},
        ],
        resolver_origin=f"{est}:{est_line} runs a bare require of typescript from the typescript-estree install",
        feature_needed="Parse path of typescript-estree: createSourceFile (text parse), SyntaxKind, ScriptKind, ScriptTarget, and sys. Four installed packages load typescript at runtime: typescript-estree, parser, eslint-plugin, and type-utils.",
        spec_feature_needed="type-aware lint / Program API (spec.md named-tool table)",
        current_code_feature="syntax-only parse: tseslint.configs.recommended with no project, no projectService, and no TypeChecked set",
        spec_alignment="current-code",
        eslint_type_aware_configs=type_aware,
        eslint_type_aware_log=rel(eslint_log),
        tool_source_proof={"estree_bare_require": f"{est}:{est_line}", "packages_requiring_typescript_files": plugin_lines, "installed_versions": "typescript-eslint 8.61.1 (state A)"},
        replacement={
            "name": "typescript-eslint newest release, then oxlint",
            "class": "lint-engine",
            "viable": False,
            "unmet": [
                "typescript-eslint 8.74.0 (newest, registry read 2026-12-02) declares typescript >=4.8.4 <6.1.0, so 7.0.2 is outside its range (TSE_PEER_ADMITS_7_0_2=false)",
                "createSourceFile is held only by ./unstable/ast/factory (a node factory, not a text parser) and sys has no provider, so no typescript-eslint release can parse through typescript 7.0.2",
                "oxlint is not in the lockfile and its install was not authorized, so no rule map was probed (not run)",
            ],
            "probe_log": rel(LOGS / "N1-peer-probe.log"),
            "covered_members": [],
            "not_needed": {},
        },
        decision="pin",
        pin={
            "version": "5.9.3",
            "mechanism": "override-selector",
            "scope": "@reading-advantage/config",
            "why_absent": ["createSourceFile", "sys"],
            "selectors": ["@reading-advantage/config>typescript: 5.9.3", "@reading-advantage/config>typescript-eslint: 8.61.0"],
            "reaches": [],
            "mechanism_note": "Task 2 observed (candidate, nodeLinker hoisted): selector overrides on the peer typescript of typescript-eslint, a packageExtensions dependency, and a selector on each @typescript-eslint package all had no effect, because a peer takes its version from the parent. A pin on the host package config moves the peer of its own typescript-eslint copy to 5.9.3, but the hoisted linker collapses two peer variants of one package version into one location and keeps the first. So the host also takes a different patch version (8.61.0) of typescript-eslint, and that copy sits in packages/config/node_modules with its own @typescript-eslint packages that resolve packages/config/node_modules/typescript 5.9.3. The root and the other apps keep typescript-eslint 8.61.1 on the root TypeScript 7.0.2.",
            "fallback_mechanism": None,
        },
        phase_gate="N1: " + gate_cmd["N1"],
    )
    rows.append(row_eslint)

    # 2. architecture-enforcement analyzer (direct row).
    an_files = [
        "packages/architecture-enforcement/src/analyzer.ts",
        "packages/architecture-enforcement/src/inventory.ts",
        "packages/architecture-enforcement/src/counterexample-fixtures.ts",
    ]
    an_members = direct_members(an_files, "architecture-enforcement-analyzer")
    an_cons = [{"file": f, "lines": find_lines(f, r'from "typescript"', 1), "members": an_members[f]} for f in an_files]
    bt = "packages/backend/src/jobs/__tests__/durable-job-architecture.red.test.ts"
    an_cons.append({"file": bt, "lines": find_lines(bt, r"architecture-enforcement/src/analyzer", 1), "members": []})
    resolve_calls = subprocess.run(["rg", "-n", r"\bresolveModuleName\b", *an_files], cwd=str(REPO), capture_output=True, text=True)
    if resolve_calls.returncode == 2:
        raise SystemExit("rg failed for resolveModuleName")
    rows.append(row(
        "architecture-enforcement-analyzer", an_cons,
        resolver_origin="packages/architecture-enforcement/src/analyzer.ts:3 imports typescript from the workspace install (hoisted root under nodeLinker hoisted)",
        feature_needed="Text parse (createSourceFile), AST guards, positions (getStart, getLineAndCharacterOfPosition), Diagnostic types, and config parse (parseConfigFileTextToJson, parseJsonConfigFileContent, sys)",
        resolve_module_name_called=bool(resolve_calls.stdout.strip()),
        replacement={
            "name": "typescript/unstable/* (class API: API, Program, Checker, Project)",
            "class": "ts7-api",
            "viable": False,
            "unmet": [
                "createSourceFile is factory-only: ./unstable/ast/factory builds nodes and does not parse source text",
                "parseConfigFileTextToJson, parseJsonConfigFileContent, and sys have no provider in the root or in any ./unstable/* key",
                "getStart, getLineAndCharacterOfPosition, and the Diagnostic type have no provider by name; the unstable API is class based and no analyzer port exists",
            ],
            "probe_log": probe_log,
            "covered_members": [],
            "not_needed": {},
        },
        decision="pin",
        pin={
            "version": "5.9.3",
            "mechanism": "alias-dependency",
            "scope": "@reading-advantage/architecture-enforcement",
            "why_absent": [],  # filled below
            "consumer_edit": "one-line import specifier edit in analyzer.ts, inventory.ts, and counterexample-fixtures.ts",
            "alias": "typescript5 (npm:typescript@5.9.3)",
            "task2_observed": "the alias hoists to node_modules/typescript5 (5.9.3); the root typescript and the root tsc bin stay on 7.0.2; the package has no node_modules/.bin/tsc",
        },
        phase_gate="N2: " + gate_cmd["N2"],
    ))

    # 3. domain print sync (direct row).
    ps_files = ["packages/domain/src/primary-books/print/sync.ts", "tests/security-upgrade-adversarial.test.ts", "tests/security-upgrade-p2-adversarial.test.ts"]
    ps_members = direct_members(ps_files, "domain-print-sync")
    ps_members = {f: [x for x in v if x in {"transpileModule", "ModuleKind", "ScriptTarget"}] for f, v in ps_members.items()}
    ps_cons = []
    for f in ps_files:
        pattern = r'from "typescript"|require\("typescript"\)|transpileModule'
        ps_cons.append({"file": f, "lines": find_lines(f, pattern, 2), "members": ps_members[f]})
    n3_probe = (LOGS / "N3-probe.log").read_text(encoding="utf-8")
    for needed in ("PRINT_CSS_EQUAL=true", "GUARD_RESULTS_EQUAL=true", "ESBUILD_NEEDS_MODULE_ARGUMENT=true"):
        if needed not in n3_probe:
            raise SystemExit(f"N3 probe lacks {needed}")
    rows.append(row(
        "domain-print-sync", ps_cons,
        resolver_origin="packages/domain/src/primary-books/print/sync.ts:5 imports typescript from the domain workspace install",
        feature_needed="An emitter: transpileModule with ModuleKind and ScriptTarget. It turns a TypeScript string into JavaScript. No type check. sync.ts runs the result with new Function and needs CommonJS output.",
        replacement={
            "name": "esbuild",
            "class": "transform",
            "viable": True,
            "unmet": [],
            "probe_log": rel(LOGS / "N3-probe.log"),
            "covered_members": ["transpileModule"],
            "not_needed": {},
            "adaptation": "esbuild CJS output assigns module.exports, so the evaluator in sync.ts passes a third argument named module and reads module.exports. Task 2 made this edit on the candidate (the control sync.ts is unchanged; ESBUILD_TWO_ARG_EVALUATOR fails in the probe without it). esbuild is in the lockfile but not a direct dependency of packages/domain.",
            "parity": "getPrintStyles output equal for 3 cases; four guard functions return equal results on the real lockfile and workspace file",
        },
        decision="no-pin",
        pin=None,
        phase_gate="N3: " + gate_cmd["N3"],
    ))

    # 4. marketing phase-7 i18n checker (direct row).
    mk = "apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts"
    mk_members = direct_members([mk], "marketing-phase-7-i18n-checker")[mk]
    rows.append(row(
        "marketing-phase-7-i18n-checker",
        [{"file": mk, "lines": find_lines(mk, r'from "typescript"|createProgram|getTypeChecker|createCompilerHost', 4), "members": mk_members}],
        resolver_origin="apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts:4 imports typescript from the marketing workspace install",
        feature_needed="Compiler host, program, and type checker: createCompilerHost, createProgram, getTypeChecker, getTypeAtLocation, getSymbolAtLocation, getAliasedSymbol, getPropertyOfType, getResolvedSignature, SymbolFlags, ModuleResolutionKind, JsxEmit",
        resolve_module_name_called=False,
        replacement={
            "name": "typescript/unstable/* (class API: API, Program, Checker, Project)",
            "class": "ts7-api",
            "viable": False,
            "unmet": [
                "createCompilerHost, createProgram, getTypeChecker, getTypeAtLocation, getSymbolAtLocation, getAliasedSymbol, getPropertyOfType, and getResolvedSignature have no provider by name in any key",
                "ModuleResolutionKind and JsxEmit have no provider; the unstable sync API is class based, is marked unstable, and no checker port exists",
                "an AST-only parser has no type information, so oxc-parser fails rule D5 for this row",
            ],
            "probe_log": probe_log,
            "covered_members": [],
            "not_needed": {},
        },
        decision="pin",
        pin={
            "version": "5.9.3",
            "mechanism": "alias-dependency",
            "scope": "marketing",
            "why_absent": [],  # filled below
            "consumer_edit": "one-line import specifier edit in phase-7-i18n-contract.ts",
            "alias": "typescript5 (npm:typescript@5.9.3)",
            "task2_observed": "the alias hoists to node_modules/typescript5 (5.9.3); the root typescript and the root tsc bin stay on 7.0.2; the package has no node_modules/.bin/tsc",
        },
        phase_gate="N4: " + gate_cmd["N4"],
    ))

    # 5. activity tutorial checker (parse-only row).
    ck = "packages/activity-tutorial/src/checker.ts"
    ck_members = [x for x in direct_members([ck], "activity-tutorial-checker")[ck] if x not in m.NON_AST_MEMBERS]
    oxc_files = [*sorted((REPO / "node_modules/oxc-parser").rglob("*.d.ts"))]
    oxc_text = "\n".join(p.read_text(encoding="utf-8") for p in oxc_files)
    member_map = {
        "ConciseBody": "ArrowFunctionExpression", "Diagnostic": "OxcError", "Expression": "Expression",
        "ObjectLiteralExpression": "ObjectExpression", "ParameterDeclaration": "FormalParameter", "PropertyName": "PropertyKey",
        "ScriptKind": "ParserOptions", "ScriptTarget": "ParserOptions", "SourceFile": "Program", "SyntaxKind": "Node",
        "createSourceFile": "Program", "isArrayLiteralExpression": "ArrayExpression", "isArrowFunction": "ArrowFunctionExpression",
        "isAsExpression": "TSAsExpression", "isBinaryExpression": "BinaryExpression", "isBlock": "BlockStatement",
        "isFunctionDeclaration": "FunctionDeclaration", "isFunctionExpression": "FunctionExpression", "isIdentifier": "IdentifierName",
        "isNoSubstitutionTemplateLiteral": "TemplateLiteral", "isNumericLiteral": "NumericLiteral", "isObjectLiteralExpression": "ObjectExpression",
        "isParenthesizedExpression": "ParenthesizedExpression", "isPropertyAssignment": "ObjectProperty", "isReturnStatement": "ReturnStatement",
        "isSatisfiesExpression": "TSSatisfiesExpression", "isShorthandPropertyAssignment": "ObjectProperty", "isStringLiteral": "StringLiteral",
        "isVariableStatement": "VariableDeclaration", "isArrowFunction ": "ArrowFunctionExpression",
    }
    member_map = {k.strip(): v for k, v in member_map.items()}
    for name in ck_members:
        target = member_map.get(name, "none")
        if target != "none" and not re.search(rf"\b{re.escape(target)}\b", oxc_text):
            target = "none"
        member_map[name] = target
    if any(member_map[name] == "none" for name in ck_members):
        raise SystemExit("a tutorial member maps to none: " + str([n for n in ck_members if member_map[n] == "none"]))
    n5_probe = (LOGS / "N5-probe.log").read_text(encoding="utf-8")
    for needed in ("SAMPLES_PARSED_CLEAN=2 of 2", "PARSE_ERROR_DETECTED=true"):
        if needed not in n5_probe:
            raise SystemExit(f"N5 probe lacks {needed}")
    ck_present, ck_absent, ck_factory, _ = split_members(set(ck_members))
    rows.append(row(
        "activity-tutorial-checker",
        [{"file": ck, "lines": find_lines(ck, r'from "typescript"|createSourceFile', 3), "members": [x for x in ck_members if x in direct_members([ck], "activity-tutorial-checker")[ck]]}],
        resolver_origin="packages/activity-tutorial/src/checker.ts:6 imports typescript from the activity-tutorial workspace install",
        feature_needed="Parse only: createSourceFile, SyntaxKind, ScriptKind, ScriptTarget, the node guards (isSatisfiesExpression, isShorthandPropertyAssignment and others), and the Diagnostic type. No NON_AST member.",
        diagnostic_usage="Diagnostic is a type annotation and the checker also reads file.parseDiagnostics at runtime (checker.ts lines 64 and 98). oxc-parser reports parse errors in result.errors (OxcError).",
        member_map=member_map,
        replacement={
            "name": "oxc-parser",
            "class": "ast-parser",
            "viable": True,
            "unmet": [],
            "probe_log": rel(LOGS / "N5-probe.log"),
            "covered_members": ck_absent,
            "not_needed": {},
            "note": "ScriptTarget maps to ParserOptions because oxc parses the latest syntax and has no target option; the checker passes ScriptTarget.Latest. Sample parse and error detection ran against oxc-parser 0.148.0 in state A.",
        },
        decision="no-pin",
        pin=None,
        phase_gate="N5: " + gate_cmd["N5"],
    ))

    # 6. ts-node (indirect row).
    n6_probe = (LOGS / "N6-probe.log").read_text(encoding="utf-8")
    for needed in ("SHOWCONFIG_EXIT_reading-advantage=0", "SHOWCONFIG_EXIT_advantage-games=0", "TSNODE_BLOCK_HITS_reading-advantage=0", "TSNODE_BLOCK_HITS_advantage-games=0"):
        if needed not in n6_probe:
            raise SystemExit(f"N6 probe lacks {needed}")
    n6_log = (LOGS / "N6.log").read_text(encoding="utf-8")
    if "LOADER_OK=1" not in n6_log:
        raise SystemExit("N6 loader check did not print LOADER_OK=1")
    tn_members = list(m.EXPECTED_MEMBERS["ts-node"])
    tn_absent_reason = "ts-node used this API inside its own loader. The scripts and jest configs never call it, and the replacement loaders need no TypeScript compiler API"
    rows.append(row(
        "ts-node",
        [
            {"file": "apps/reading-advantage/package.json", "lines": find_lines("apps/reading-advantage/package.json", r"ts-node", 3), "members": tn_members},
            {"file": "apps/primary-advantage/package.json", "lines": find_lines("apps/primary-advantage/package.json", r'"ts-node"', 1), "members": []},
            {"file": "apps/advantage-games/package.json", "lines": find_lines("apps/advantage-games/package.json", r'"ts-node"', 1), "members": []},
            {"file": "apps/reading-advantage/jest.config.ts", "lines": [1], "members": []},
            {"file": "apps/advantage-games/jest.config.ts", "lines": [1], "members": []},
        ],
        resolver_origin="node_modules/ts-node/dist/index.js resolves its compiler from the project directory; jest-config loads ts-node from the config root only after native loading fails",
        feature_needed="Language service and config API of ts-node: createLanguageService, createDocumentRegistry, transpileModule, readConfigFile, parseJsonConfigFileContent, findConfigFile, sys, resolveModuleName",
        replacement={
            "name": "tsx (scripts) and native Node TypeScript loading (jest configs)",
            "class": "loader",
            "viable": True,
            "unmet": [],
            "probe_log": rel(LOGS / "N6-probe.log"),
            "covered_members": [],
            "not_needed": {name: tn_absent_reason for name in tn_members},
            "evidence": {
                "scripts": "N6 control log holds LOADER_OK=1 from tsx on a temp file; backfill-schools.ts was not run because it writes to a database",
                "jest_configs": "jest-config 30.4.2 loads jest.config.ts natively when process.features.typescript is set. With ts-node blocked, jest --showConfig exits 0 in both apps (448 and 363 lines, the same line counts as the control run) and ts-node is never requested",
                "primary_advantage_declaration": "apps/primary-advantage/package.json:128 declares ts-node and no file uses it; Phase 6 or Phase 7 removes the declaration",
            },
            "caveat": "native loading needs Node 22.18 or newer. ci.yml pins node-version 22 (the major only)",
        },
        decision="no-pin",
        pin=None,
        phase_gate="N6: " + gate_cmd["N6"],
    ))

    # 7. tsup declaration emit (indirect row).
    n7_probe = (LOGS / "N7-probe.log").read_text(encoding="utf-8")
    for needed in ("DTS_EXPORT_SETS_EQUAL=true", "TSC_VERSION=Version " + chosen):
        if needed not in n7_probe:
            raise SystemExit(f"N7 probe lacks {needed}")
    tsup_members = list(m.EXPECTED_MEMBERS["tsup-dts"])
    tsup_reason = "tsup called this API for --dts. After the replacement, tsup runs with dts off and tsc --emitDeclarationOnly emits the declarations, so no package code calls it"
    tsup_cons = [
        {"file": "packages/utils/package.json", "lines": find_lines("packages/utils/package.json", r'"build": "tsup', 1), "members": tsup_members},
        {"file": "packages/ui/tsup.config.ts", "lines": find_lines("packages/ui/tsup.config.ts", r"dts: true", 1), "members": []},
        {"file": "packages/avatar-kit/package.json", "lines": find_lines("packages/avatar-kit/package.json", r'"build": "tsup', 1), "members": []},
        {"file": "packages/game-contracts/package.json", "lines": find_lines("packages/game-contracts/package.json", r'"build": "tsup', 1), "members": []},
        {"file": "packages/auth-client/package.json", "lines": find_lines("packages/auth-client/package.json", r'"build": "tsup', 1), "members": []},
    ]
    rows.append(row(
        "tsup-dts", tsup_cons,
        resolver_origin="node_modules/tsup/dist/rollup.js:6468 and node_modules/tsup/dist/index.js:1027 require typescript from the tsup install",
        feature_needed="Program-based declaration emit by tsup --dts: createProgram, createCompilerHost, getPreEmitDiagnostics, parseJsonConfigFileContent, sys",
        replacement={
            "name": "tsc --emitDeclarationOnly of the TypeScript 7 CLI",
            "class": "cli",
            "viable": True,
            "unmet": [],
            "probe_log": rel(LOGS / "N7-probe.log"),
            "covered_members": [],
            "not_needed": {name: tsup_reason for name in tsup_members},
            "evidence": "TypeScript 7.0.2 tsc emitted 27 declaration files for packages/game-contracts and the exported names equal the tsup output (257 each); Task 2 repeated the proof for the five --dts packages",
            "limit": "proved on all five --dts packages in Task 2: control and candidate builds exit 0 and every types target of each exports map has equal export names (raw-logs/K4-probe-tsup-dts.log)",
        },
        decision="no-pin",
        pin=None,
        phase_gate="N7: " + gate_cmd["N7"],
    ))

    # Fill pin.why_absent from the computed absent members that need a compiler API.
    for r in rows:
        if r["decision"] == "pin" and not r["pin"]["why_absent"]:
            why = sorted({x for x in r["absent_members"] if x in m.NON_AST_MEMBERS} | set(r["factory_only_members"]))
            r["pin"]["why_absent"] = why
        r["phase_gate_note"] = "The phase_gate command is what Phase 6 and Phase 7 rerun."
        # Each row also needs resolver_origin to carry a path (checked by the test).

    # Routed importers.
    importers = m._direct_typescript_importers() or []
    covered = {c["file"] for r in rows for c in r["consumers"]}
    owners = {
        "packages/config/": "phase-6", "packages/activity-react/": "phase-6", "packages/architecture-enforcement/": "phase-6",
        "apps/accounts/": "phase-7", "apps/storytime/": "phase-7", "apps/www-reading-advantage/src/": "phase-7", "apps/marketing/": "phase-7",
    }
    routed = []
    for path in importers:
        if path in covered:
            continue
        owner = next((v for k, v in owners.items() if path.startswith(k)), "unassigned")
        routed.append({"file": path, "owner": owner, "reason": "direct typescript importer with no decision row" if owner != "unassigned" else "direct typescript importer; no phase owns the file (PM may assign)"})

    workspace = read("pnpm-workspace.yaml")
    lock = read("pnpm-lock.yaml")
    root_pkg = json.loads(read("package.json"))
    root_pin = {
        "override": m.yaml_block(workspace, "overrides").get("typescript"),
        "manifest_spec": (root_pkg.get("devDependencies", {}) | root_pkg.get("dependencies", {}))["typescript"],
        "lock_versions": sorted(m.typescript_resolutions(lock)),
    }

    gates = [
        gate_entry("N1", "control", gate_cmd["N1"], ["N1-control-1.json"]),
        gate_entry("N2", "control", gate_cmd["N2"], ["N2-control-1.json"]),
        gate_entry("N3", "control", gate_cmd["N3"], ["N3-control-1.json", "N3-control-2.json"]),
        gate_entry("N4", "control", gate_cmd["N4"], ["N4-control-1.json"]),
        gate_entry("N5", "control", gate_cmd["N5"], ["N5-control-1.json"]),
        gate_entry("N6", "control", gate_cmd["N6"], []),
        gate_entry("N7", "control", gate_cmd["N7"], []),
    ]
    deviations = {
        "N1": "The strategy command has no --config flag. The default vitest config runs a Drizzle migration that needs Postgres on 127.0.0.1:5432, and loopback refused the connection in this role (first attempt: raw-logs/N1-attempt1-db.log, exit 1, no test file ran). The unit config is DB-free and names this contract test. Task 2 must use the same flag.",
        "N3": "Two commands ran in one heavy job (step 1 domain test, step 2 root tests). STEP_EXIT_1 and STEP_EXIT_2 are in the log. EXIT is the first non-zero step.",
        "N6": "Three commands ran in one heavy job (two jest --showConfig runs, then the tsx loader check). EXIT is the first non-zero step. The extra probe with ts-node blocked is raw-logs/N6-probe.log.",
    }
    for entry in gates:
        if entry["id"] in deviations:
            entry["deviation"] = deviations[entry["id"]]
    # H2: the live version guard on the control tree.
    h2_text = (LOGS / "H2-version-guard.log").read_text(encoding="utf-8")
    h2 = json.loads((JSON_DIR / "H2-control.json").read_text(encoding="utf-8"))
    h2_failed = [a["fullName"] for f in h2["testResults"] for a in f["assertionResults"] if a["status"] != "passed"]
    h2_pins = [a["status"] for f in h2["testResults"] for a in f["assertionResults"] if "override pins exact" in a["fullName"]]
    h2_entry = {
        "id": "H2",
        "log": rel(LOGS / "H2-version-guard.log"),
        "exit": int(label(h2_text, "EXIT=")),
        "control_red": int(label(h2_text, "EXIT=")) != 0,
        "failing_tests": [f"tests/security-upgrade-version-guard.test.ts::{n}" for n in h2_failed],
        "override_pin_test_status": h2_pins,
        "cause": "the live lockfile guard reports advisory=GHSA-5p2g-fcmc-qvqq GHSA-w3rx-r6r6-pgpr missing_line=image-size 2.; no typescript line is involved",
    }

    record = {
        "schema_version": "p5-tool-decisions-1",
        "phase_base_sha": PHASE_BASE,
        "ts7_chosen": chosen,
        "probe": probe,
        "rows": rows,
        "routed": routed,
        "root_pin": root_pin,
        "gates": gates,
        "task1_history": TASK1_HISTORY,
        "watch_dts": WATCH_DTS,
    }
    (EVID / "tool-decisions.json").write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
    (EVID / "control-gates.json").write_text(
        json.dumps({"schema_version": "p5-control-gates-1", "gates": gates, "h2_version_guard": h2_entry}, indent=2) + "\n",
        encoding="utf-8",
    )
    print("ROWS=" + str(len(rows)))
    print("ROUTED=" + str(len(routed)))
    for r in rows:
        print(r["tool"], r["decision"], r["pin"]["scope"] if r["pin"] else "-", "absent=" + str(len(r["absent_members"])), "factory_only=" + str(r["factory_only_members"]))


if __name__ == "__main__":
    main()
