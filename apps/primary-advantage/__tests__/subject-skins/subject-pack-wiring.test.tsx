// @vitest-environment jsdom
/**
 * Task 3.8: the ten scene sites ask the loader for their backdrop, and the flag gates them.
 * Contract for Green, read by this test (source scans; the render proofs sit in flag-off-identity and
 * lesson-pack-tree):
 * - Each of the ten `<Scene>` sites of the integration table passes `pack={...}`. The value is an identifier
 *   that the same file assigns with `subjectSkinPackFromEnv(process.env)`, or that call itself.
 *   The eight files: home, assignments, vocabulary (one site each), lesson/[id] (two), reedy (two), games catalogue
 *   (one), games story (one), and components/lesson/task/task-vocabulary-game.tsx (one).
 * - The seven page files import `subjectSkinPackFromEnv` from `@/lib/rpg/subject-pack-flag`. The task file is a
 *   client component: its `Scene` takes `pack={pack}` from its optional prop `pack?:` and the file does not import
 *   the flag module.
 * - Pages pass the pack id and hold no pack logic: no page imports `lib/rpg/subject-packs/` or calls the loader.
 *   `components/rpg/scene.tsx` imports `resolvePlaceBackdrop` from the loader.
 * - Only server files import the flag module: no `"use client"` file names it, and the flag module has no
 *   `NEXT_PUBLIC_` prefix.
 * - `styles/subjects.css` is imported by pack components (a file under `components/subjects/` or
 *   `components/rpg/scene.tsx`) and not by `styles/globals.css`, an app file or a lib file.
 */
import "@testing-library/jest-dom/vitest";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const APP_ROOT = path.resolve(__dirname, "../..");

/** The eight files that hold the ten scene sites, with the site count of each (spec integration table). */
const SCENE_FILES = [
  { file: "app/[locale]/(student)/student/home/page.tsx", sites: 1, page: true },
  { file: "app/[locale]/(student)/student/assignments/page.tsx", sites: 1, page: true },
  { file: "app/[locale]/(student)/student/vocabulary/page.tsx", sites: 1, page: true },
  { file: "app/[locale]/(student)/student/lesson/[id]/page.tsx", sites: 2, page: true },
  { file: "app/[locale]/(student)/student/reedy/page.tsx", sites: 2, page: true },
  { file: "app/[locale]/(student)/student/games/(catalog)/page.tsx", sites: 1, page: true },
  { file: "app/[locale]/(student)/student/games/story/page.tsx", sites: 1, page: true },
  { file: "components/lesson/task/task-vocabulary-game.tsx", sites: 1, page: false },
] as const;

/**
 * Reads a source file of the app without its block comments.
 * @param relative The path under the app root.
 * @returns The source text.
 */
function readSource(relative: string): string {
  const full = path.join(APP_ROOT, relative);
  expect(fs.existsSync(full), `${relative} exists`).toBe(true);
  return fs.readFileSync(full, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
}

/**
 * Finds the opening `<Scene ...>` tags of a source text, with brace depth, so `>` inside `{...}` does not end a tag.
 * @param source The source text.
 * @returns The text of each opening tag.
 */
function sceneTags(source: string): string[] {
  const tags: string[] = [];
  const open = /<Scene(?=[\s>/])/g;
  for (let match = open.exec(source); match; match = open.exec(source)) {
    let depth = 0;
    let end = match.index;
    for (; end < source.length; end += 1) {
      const char = source[end];
      if (char === "{") depth += 1;
      else if (char === "}") depth -= 1;
      else if (char === ">" && depth === 0) break;
    }
    tags.push(source.slice(match.index, end + 1));
  }
  return tags;
}

/**
 * Reads the expression of the `pack={...}` attribute of a tag.
 * @param tag The opening tag text.
 * @returns The expression text, or null when the tag has no such attribute.
 */
function packExpression(tag: string): string | null {
  const start = tag.indexOf("pack={");
  if (start === -1) return null;
  let depth = 0;
  for (let i = start + "pack=".length; i < tag.length; i += 1) {
    if (tag[i] === "{") depth += 1;
    else if (tag[i] === "}") {
      depth -= 1;
      if (depth === 0) return tag.slice(start + "pack={".length, i).trim();
    }
  }
  return null;
}

/**
 * Lists the scene tags of a source text that do not pass a pack from the flag read of the file.
 * @param source The source text.
 * @returns The offending tags.
 */
function unwiredTags(source: string): string[] {
  return sceneTags(source).filter((tag) => {
    const expression = packExpression(tag);
    if (expression === null) return true;
    if (expression.includes("subjectSkinPackFromEnv(")) return false;
    const assigned = new RegExp(`\\b${expression.replace(/[^\w$]/g, "")}\\b\\s*=\\s*subjectSkinPackFromEnv\\(`).test(source);
    return !/^[A-Za-z_$][\w$]*$/.test(expression) || !assigned;
  });
}

/**
 * Lists the source files of a folder tree, skipping test folders, build output and dependencies.
 * @param folder The folder, relative to the app root.
 * @returns The `.ts` and `.tsx` files, relative to the app root.
 */
function walk(folder: string): string[] {
  const out: string[] = [];
  const full = path.join(APP_ROOT, folder);
  if (!fs.existsSync(full)) return out;
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const relative = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      if (["node_modules", ".next", "__tests__", "__mocks__"].includes(entry.name)) continue;
      out.push(...walk(relative));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) {
      out.push(relative);
    }
  }
  return out;
}

const SOURCE_ROOTS = ["app", "components", "lib", "server", "hooks", "contexts", "actions"];

/**
 * Tells whether a source text starts as a client component.
 * @param source The source text.
 * @returns True when the first statement is the `"use client"` directive.
 */
function isClientFile(source: string): boolean {
  return /^\s*(?:\/\/[^\n]*\n\s*)*["']use client["']/.test(source);
}

describe("the ten scene sites pass the pack (FR-6, D-15)", () => {
  it("lists ten sites in eight files", () => {
    expect(SCENE_FILES).toHaveLength(8);
    expect(SCENE_FILES.reduce((sum, entry) => sum + entry.sites, 0)).toBe(10);
  });

  it.each(SCENE_FILES)("$file holds $sites scene site(s), each with a pack from the flag read", ({ file, sites, page }) => {
    const source = readSource(file);
    const tags = sceneTags(source);
    expect(tags).toHaveLength(sites);
    // A page reads the flag itself. The client game takes the pack as a prop and passes it on as `pack={pack}`.
    if (page) expect(unwiredTags(source)).toEqual([]);
    else expect(tags.map(packExpression)).toEqual(["pack"]);
  });

  it("the games and the vocabulary game keep their base place values (no place changed)", () => {
    const place = (file: string) => sceneTags(readSource(file)).map((tag) => /place=\{?"([a-z-]+)"/.exec(tag)?.[1]);
    expect(place("app/[locale]/(student)/student/home/page.tsx")).toEqual(["guild-hall"]);
    expect(place("app/[locale]/(student)/student/lesson/[id]/page.tsx")).toEqual(["clearing", "clearing"]);
    expect(place("app/[locale]/(student)/student/games/(catalog)/page.tsx")).toEqual(["arena"]);
    expect(place("components/lesson/task/task-vocabulary-game.tsx")).toEqual(["arena"]);
  });

  it("control: the scanner reports a scene tag without a pack and one with a foreign value", () => {
    const bare = '<Scene place="clearing">x</Scene>';
    expect(sceneTags(bare)).toHaveLength(1);
    expect(unwiredTags(bare)).toHaveLength(1);
    expect(unwiredTags('const p = 1;\n<Scene place="arena" pack={p}>x</Scene>')).toHaveLength(1);
    expect(unwiredTags('const pack = subjectSkinPackFromEnv(process.env);\n<Scene place="arena" pack={pack}>x</Scene>')).toEqual([]);
    expect(unwiredTags('<Scene place={a > b ? "x" : "y"} pack={subjectSkinPackFromEnv(process.env)}>x</Scene>')).toEqual([]);
  });
});

describe("the flag reads and the page logic (D-1, strategy 5.9)", () => {
  const PAGES = SCENE_FILES.filter((entry) => entry.page);

  it.each(PAGES)("$file imports the flag module and holds no pack logic", ({ file }) => {
    const source = readSource(file);
    expect(source).toMatch(/import\s*\{[^}]*\bsubjectSkinPackFromEnv\b[^}]*\}\s*from\s*["']@\/lib\/rpg\/subject-pack-flag["']/);
    expect(source).not.toMatch(/subject-packs\//);
    expect(source).not.toContain("resolvePlaceBackdrop");
    // The flag is read in the page function, never at module load.
    expect(source).not.toMatch(/^(?:export\s+)?const\s+\w+\s*=\s*subjectSkinPackFromEnv\(/m);
  });

  it("the vocabulary game is a client component that takes the pack as an optional prop and imports no flag", () => {
    const source = readSource("components/lesson/task/task-vocabulary-game.tsx");
    expect(isClientFile(fs.readFileSync(path.join(APP_ROOT, "components/lesson/task/task-vocabulary-game.tsx"), "utf8"))).toBe(true);
    expect(source).toMatch(/\bpack\?\s*:/);
    expect(source).not.toContain("subject-pack-flag");
  });

  it("the scene resolves the backdrop through the loader", () => {
    const source = readSource("components/rpg/scene.tsx");
    expect(source).toContain("resolvePlaceBackdrop");
    expect(source).toMatch(/from\s*["'][^"']*subject-packs\/loader["']/);
    expect(source).toMatch(/\bpack\?\s*:/);
  });

  it("only server files import the flag module, and the seven pages are among them", () => {
    const files = SOURCE_ROOTS.flatMap(walk).filter((file) => file !== path.join("lib", "rpg", "subject-pack-flag.ts"));
    expect(files.length).toBeGreaterThan(100);
    const importers = files.filter((file) => /subject-pack-flag["']/.test(fs.readFileSync(path.join(APP_ROOT, file), "utf8")));
    for (const entry of PAGES) expect(importers).toContain(entry.file);
    const clientImporters = importers.filter((file) => isClientFile(fs.readFileSync(path.join(APP_ROOT, file), "utf8")));
    expect(clientImporters).toEqual([]);
  });

  it("control: the client scan reports a client file that names the flag module", () => {
    expect(isClientFile('"use client";\nimport { subjectSkinPackFromEnv } from "@/lib/rpg/subject-pack-flag";')).toBe(true);
    expect(isClientFile('import { subjectSkinPackFromEnv } from "@/lib/rpg/subject-pack-flag";')).toBe(false);
    expect(isClientFile('// note\n"use client";\nconst a = 1;')).toBe(true);
  });

  it("the flag module has no NEXT_PUBLIC_ prefix", () => {
    const source = fs.readFileSync(path.join(APP_ROOT, "lib/rpg/subject-pack-flag.ts"), "utf8");
    expect(source).toContain("SUBJECT_SKIN_PACK");
    expect(source).not.toContain("NEXT_PUBLIC_");
  });
});

describe("the pack stylesheet import (D-14)", () => {
  /**
   * Finds the files that import `subjects.css`.
   * @returns The importing files, relative to the app root.
   */
  function cssImporters(): string[] {
    const files = SOURCE_ROOTS.flatMap(walk);
    return files.filter((file) => /import\s+(?:[^;]*?from\s+)?["'][^"']*subjects\.css["']/.test(fs.readFileSync(path.join(APP_ROOT, file), "utf8")));
  }

  it("is imported by pack components only", () => {
    const importers = cssImporters();
    expect(importers.length, "Red: a pack component must import styles/subjects.css").toBeGreaterThan(0);
    for (const file of importers) {
      const allowed = file.startsWith(`components${path.sep}subjects${path.sep}`) || file === path.join("components", "rpg", "scene.tsx");
      expect(allowed, `${file} may import the pack stylesheet`).toBe(true);
    }
  });

  it("is not imported by styles/globals.css, and not by an app or lib file", () => {
    const globals = fs.readFileSync(path.join(APP_ROOT, "styles/globals.css"), "utf8");
    expect(globals.length).toBeGreaterThan(0);
    expect(globals).not.toContain("subjects.css");
    const outside = cssImporters().filter((file) => file.startsWith("app") || file.startsWith("lib") || file.startsWith("styles"));
    expect(outside).toEqual([]);
  });
});
