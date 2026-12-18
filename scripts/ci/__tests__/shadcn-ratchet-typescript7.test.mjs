/**
 * Tests for the shadcn ratchet under the TypeScript 7 root.
 *
 * Track: `typescript7_native_migration_20260710`, Phase 9 follow-up (real CI).
 *
 * Real CI on draft PR #11 exits 2 at the Shadcn lint ratchet step. The root
 * `typescript` is 7.0.2. The `@typescript-eslint/typescript-estree` code reads
 * `ts.Extension.Cjs` from `require('typescript')`, and the native build has no
 * such member. The parser load then fails before any count exists.
 *
 * The fix seam (Green): `scripts/ci/shadcn-ratchet.mjs` exports
 * `loadModule(name, root)`. The loader anchors resolution at
 * `packages/config/package.json` under `root`. That host copy resolves
 * `typescript` 5.9.3. No new workspace override and no new `typescript5`
 * alias owner appear.
 *
 * The measured-count case runs only when `SHADCN_LINT_DIR` names an installed
 * `@shadcn/lint` folder. The CI selector step runs before the plugin install
 * step. A skip in that step is a stated skip, not a pass. The ratchet step
 * itself runs after the install in CI.
 */
import { spawnSync, execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import * as ratchet from "../shadcn-ratchet.mjs";

/** The repository root, three folders above this test file. */
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** The gate script, relative to the repository root. */
const SCRIPT = join(REPO_ROOT, "scripts/ci/shadcn-ratchet.mjs");

/** The merge-branch commit that defines the exception set for this follow-up. */
const BASE_SHA = "f81a6f5cc5813eb71394cc20c05b01fcb63ecc68";

/** The five manifests that own a `typescript5` alias. The last is the typing-duel scene-test
 * exception (PM G7.1, 2026-12-10); drop it when Forge fixes the test. */
const TYPESCRIPT5_OWNERS = [
  "apps/advantage-games/package.json",
  "apps/marketing/package.json",
  "apps/reading-advantage/package.json",
  "packages/architecture-enforcement/package.json",
  "packages/game-cartridges-3d/package.json",
];

const scratch = [];

/**
 * Make a scratch directory that the test removes at the end.
 *
 * @returns {string} The absolute path of the directory.
 */
function makeScratch() {
  const dir = mkdtempSync(join(tmpdir(), "shadcn-ratchet-ts7-"));
  scratch.push(dir);
  return dir;
}

/**
 * Write a file and its parent folders.
 *
 * @param {string} path The absolute path.
 * @param {string} text The file text.
 * @returns {void}
 */
function write(path, text) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
}

/**
 * Read the proposed loader seam from the ratchet module.
 *
 * @returns {Function} The exported `loadModule(name, root)` function.
 */
function requireLoadModule() {
  expect(
    typeof ratchet.loadModule,
    "scripts/ci/shadcn-ratchet.mjs must export loadModule(name, root) (the Green loader seam)",
  ).toBe("function");
  return ratchet.loadModule;
}

/**
 * Unwrap a loaded module namespace or CommonJS export object.
 *
 * @param {Object} loaded The loaded module value.
 * @returns {Object} The module exports.
 */
function unwrap(loaded) {
  return loaded?.default ?? loaded;
}

/**
 * Read a file at the base commit from git.
 *
 * @param {string} path The repository path.
 * @returns {string} The file text at the base commit.
 */
function gitShow(path) {
  return execFileSync("git", ["show", `${BASE_SHA}:${path}`], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
}

/**
 * Extract the `overrides:` block lines from `pnpm-workspace.yaml` text.
 *
 * @param {string} text The file text.
 * @returns {string} The block text, or an empty string when no block exists.
 */
function overridesBlock(text) {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => /^overrides:\s*$/.test(line));
  if (start < 0) return "";
  const block = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\s+\S/.test(line)) block.push(line);
    else if (line.trim() !== "") break;
  }
  return block.join("\n");
}

/**
 * The override keys whose version other upgrade cards move. The Next 16.5.1
 * merge and the test runner 5.1.2 upgrade moved their pins, and the block
 * comparison went red on each of them.
 */
const OTHER_CARD_PINS = [
  "drizzle-orm",
  "next",
  "react",
  "react-dom",
  "vitest",
  "vite",
  "typescript",
];

/**
 * Exact approved override lines added by security_upgrade_20261217 (PR #31).
 * Unrelated or altered overrides still fail the baseline comparison.
 */
const SECURITY_UPGRADE_20261217_LINES = new Set([
  '"cross-spawn@>=7.0.0 <7.1.1": "^7.1.1"',
  '"ws@>=8.0.0 <8.23.0": "^8.23.0"',
  '"react-router@>=7.0.0 <7.18.3": "^7.18.3"',
  '"follow-redirects@<1.16.2": "^1.16.2"',
  '"engine.io@<6.6.13": "^6.6.13"',
  '"basic-ftp@>=6.0.0 <6.2.4": "^6.2.4"',
  '"sanitize-html@>=2.0.0 <2.18.0": "^2.18.0"',
  '"react-router-dom@>=6.30.0 <6.30.6": "^6.30.6"',
  '"csv-parse@>=7.0.0 <7.0.2": "^7.0.2"',
  '"fast-xml-parser@>=5.0.0 <5.12.1": "^5.12.1"',
  '"semver@>=7.0.0 <7.8.6": "^7.8.6"',
  '"semver@>=6.0.0 <6.3.2": "^6.3.2"',
  '"hono@>=4.0.0 <4.13.16": "^4.13.16"',
  '"@hono/node-server@>=1.19.0 <1.19.18": "^1.19.18"',
  '"@hono/node-server@>=2.0.0 <2.1.3": "^2.1.3"',
  '"qs@>=6.0.0 <6.16.1": "^6.16.1"',
  '"protobufjs@>=7.0.0 <7.6.6": "^7.6.6"',
  '"minimatch@>=11.0.0 <11.0.8": "^11.0.8"',
  '"glob@>=13.0.0 <13.0.7": "^13.0.7"',
  '"glob@>=14.0.0 <14.0.6": "^14.0.6"',
  '"terser@>=5.0.0 <5.51.3": "^5.51.3"',
  '"baseline-browser-mapping@>=2.0.0 <2.11.0": "^2.11.0"',
  '"fflate@>=0.6.0 <0.6.11": "^0.6.11"',
  '"fflate@>=0.7.0 <0.7.5": "^0.7.5"',
]);

/**
 * Drops the override lines that other upgrade cards move.
 *
 * The ratchet guards the exception set, not the version pins of the other
 * cards. A full block comparison held old numbers and failed on every upgrade
 * card. The exception-set lines stay in the comparison, and the root
 * TypeScript pin stays guarded by the installed-version precondition above.
 *
 * @param {string} block The block text.
 * @returns {string} The block text without the other cards' pin lines.
 */
function withoutOtherCardPins(block) {
  return block
    .split("\n")
    .filter(
      (line) =>
        !OTHER_CARD_PINS.some((pin) =>
          new RegExp(`^\\s*"?${pin}"?:\\s`).test(line),
        ) && !SECURITY_UPGRADE_20261217_LINES.has(line.trim()),
    )
    .join("\n");
}

/**
 * Find the trimmed `typescript5` declaration line in a manifest text.
 *
 * @param {string} text The manifest text.
 * @returns {string} The trimmed line, or an empty string when absent.
 */
function typescript5Line(text) {
  const line = text.split("\n").find((entry) => entry.includes('"typescript5"'));
  return line === undefined ? "" : line.trim();
}

afterEach(() => {
  while (scratch.length > 0) rmSync(scratch.pop(), { recursive: true, force: true });
});

describe("the loader seam under the TypeScript 7 root", () => {
  it("holds the precondition: the root typescript is 7.0.2", () => {
    const manifest = JSON.parse(
      readFileSync(join(REPO_ROOT, "node_modules/typescript/package.json"), "utf8"),
    );
    expect(manifest.version).toBe("7.0.2");
  });

  it("loads @typescript-eslint/parser through loadModule without throwing", async () => {
    const loadModule = requireLoadModule();
    const parser = unwrap(await loadModule("@typescript-eslint/parser", REPO_ROOT));
    expect(typeof parser.parseForESLint).toBe("function");
    expect(typeof parser.parse).toBe("function");
  });

  it("loads eslint and typescript 5.9.3 through the same loader", async () => {
    const loadModule = requireLoadModule();
    const eslintModule = unwrap(await loadModule("eslint", REPO_ROOT));
    expect(typeof eslintModule.ESLint).toBe("function");

    const typescript = unwrap(await loadModule("typescript", REPO_ROOT));
    expect(typescript.version).toBe("5.9.3");
  });
});

describe("the measured counts against the committed baseline", () => {
  it.skipIf(!process.env.SHADCN_LINT_DIR)(
    "reports 241 lint messages in 54 files and 36 local copies and exits 0",
    { timeout: 300000 },
    () => {
      const result = spawnSync(process.execPath, [SCRIPT], {
        cwd: REPO_ROOT,
        env: { ...process.env, SHADCN_LINT_DIR: process.env.SHADCN_LINT_DIR },
        encoding: "utf8",
        timeout: 280000,
        maxBuffer: 16 * 1024 * 1024,
      });
      const text = `${result.stdout ?? ""}${result.stderr ?? ""}`;
      expect(result.error).toBeUndefined();
      expect(result.status, text).toBe(0);
      expect(text).toContain(
        "shadcn-ratchet: measured 241 lint messages in 54 files and 36 local copies.",
      );
    },
  );
});

describe("the negative control", () => {
  it("exits 2 with a did-not-load message when the parser cannot load", () => {
    const fixture = makeScratch();
    const fixtureScript = join(fixture, "scripts/ci/shadcn-ratchet.mjs");
    mkdirSync(join(fixtureScript, ".."), { recursive: true });
    copyFileSync(SCRIPT, fixtureScript);

    write(
      join(fixture, "scripts/ci/shadcn-ratchet-baseline.json"),
      JSON.stringify({ lintWarnings: 0, copies: 0 }),
    );
    for (const scope of [
      "apps/primary-advantage/components/ui",
      "apps/reading-advantage/components/ui",
      "apps/science-advantage/components/ui",
    ]) {
      mkdirSync(join(fixture, scope), { recursive: true });
    }
    mkdirSync(join(fixture, "packages/ui/src/components"), { recursive: true });

    // The fixture host copy holds eslint only. No parser resolves from it.
    write(join(fixture, "packages/config/package.json"), "{}\n");
    const eslintTarget = [
      join(REPO_ROOT, "packages/config/node_modules/eslint"),
      join(REPO_ROOT, "node_modules/eslint"),
    ].find((path) => existsSync(path));
    expect(eslintTarget, "the test needs an installed eslint folder to link").toBeTruthy();
    mkdirSync(join(fixture, "packages/config/node_modules"), { recursive: true });
    symlinkSync(eslintTarget, join(fixture, "packages/config/node_modules/eslint"), "dir");

    // A minimal valid plugin folder, so the plugin load cannot mask the parser failure.
    const pluginDir = join(fixture, "plugin-host");
    write(join(pluginDir, "package.json"), JSON.stringify({ name: "plugin-host", private: true }));
    write(
      join(pluginDir, "node_modules/@shadcn/lint/package.json"),
      JSON.stringify({
        name: "@shadcn/lint",
        version: "0.2.5",
        type: "module",
        main: "index.js",
      }),
    );
    write(join(pluginDir, "node_modules/@shadcn/lint/index.js"), "export const plugin = { rules: {} };\n");

    const result = spawnSync(process.execPath, [fixtureScript], {
      cwd: fixture,
      env: { ...process.env, SHADCN_LINT_DIR: pluginDir },
      encoding: "utf8",
      timeout: 60000,
    });
    const text = `${result.stdout ?? ""}${result.stderr ?? ""}`;
    expect(result.error).toBeUndefined();
    expect(result.status, text).toBe(2);
    expect(text).toMatch(/did not load/);
  });
});

describe("the exception set at the base commit", () => {
  it("keeps the pnpm-workspace.yaml overrides block unchanged, except for the pins other cards move", () => {
    const current = withoutOtherCardPins(
      overridesBlock(readFileSync(join(REPO_ROOT, "pnpm-workspace.yaml"), "utf8")),
    );
    const base = withoutOtherCardPins(
      overridesBlock(gitShow("pnpm-workspace.yaml")),
    );

    expect(base.length).toBeGreaterThan(0);
    expect(current).toBe(base);
    expect(current).not.toContain("@typescript-eslint/typescript-estree>typescript");
  });

  it("keeps exactly the five typescript5 alias owners, with unchanged base lines", () => {
    const tracked = execFileSync("git", ["ls-files"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    })
      .split("\n")
      .filter((path) => path.endsWith("package.json"));
    const owners = tracked
      .filter((path) => typescript5Line(readFileSync(join(REPO_ROOT, path), "utf8")) !== "")
      .sort();

    expect(owners).toEqual([...TYPESCRIPT5_OWNERS].sort());
    for (const owner of TYPESCRIPT5_OWNERS) {
      const currentLine = typescript5Line(readFileSync(join(REPO_ROOT, owner), "utf8"));
      expect(currentLine.replace(/,$/, "")).toBe('"typescript5": "npm:typescript@5.9.3"');
      // The base four stay byte-identical to the base commit. The typing-duel scene-test
      // exception (PM G7.1, 2026-12-10) has no base line; drop it when Forge fixes the test.
      if (owner !== "packages/game-cartridges-3d/package.json") {
        expect(currentLine).toBe(typescript5Line(gitShow(owner)));
      }
    }
  });
});
