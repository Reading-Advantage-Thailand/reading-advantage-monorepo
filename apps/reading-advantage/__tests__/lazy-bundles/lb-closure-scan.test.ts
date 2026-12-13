/**
 * LB-1 to LB-3, closure scan. The scan reads every non-test `.ts` and `.tsx` file under `app` and `components`,
 * strips comments, and lists value edges (static imports and re-exports) and dynamic edges (`import("...")`).
 * Type-only edges are ignored by the helper. The test grows by task: S1 and S3 (Task 2.1), S2 (Task 2.2),
 * S4 (Task 2.5), S5 (Task 3.1).
 */
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { APP_ROOT, listEdges, type Edge } from "@/test-support/lazy-bundles/source-helpers";
import { existsSync } from "node:fs";

jest.setTimeout(120_000);

const PHASES_DIR = join(APP_ROOT, "components/lesson/phases");
const BARREL = join(PHASES_DIR, "index.ts");
const LAZY_PHASES = join(PHASES_DIR, "lazy-phases.tsx");
const PHASE10 = join(PHASES_DIR, "phase10-vocabulary-matching.tsx");
const XP_WIDGET = join(APP_ROOT, "components/dashboard/student-xp-velocity.tsx");
const XP_DASHBOARD_CONTENT = join(APP_ROOT, "components/dashboard/student-dashboard-content.tsx");
const XP_CHART = join(APP_ROOT, "components/dashboard/student-xp-velocity-chart.tsx");
const GAME_FILES = [
  "components/games/vocabulary/wizard-vs-zombie/WizardZombieGame.tsx",
  "components/games/vocabulary/rune-match/RuneMatchGame.tsx",
  "components/games/vocabulary/dragon-flight/DragonFlightGame.tsx",
  "components/games/game/GameContainer.tsx",
].map((f) => join(APP_ROOT, f));

/** The 14 phase files in phase order. The names come from `spec.md` FR-1 and the folder `components/lesson/phases/`. */
const PHASE_FILES = [
  "phase1-introduction",
  "phase2-vocabulary-preview",
  "phase3-first-reading",
  "phase4-vocabulary-collection",
  "phase5-deep-reading",
  "phase6-sentence-collection",
  "phase7-multiple-choice",
  "phase8-short-answer",
  "phase9-vocabulary-flashcards",
  "phase10-vocabulary-matching",
  "phase11-sentence-flashcards",
  "phase12-sentence-activities",
  "phase13-language-questions",
  "phase14-lesson-summary",
].map((f) => join(PHASES_DIR, `${f}.tsx`));

/**
 * Lists the non-test source files under the given folders.
 * @param roots Absolute folder paths.
 * @returns Absolute file paths. Test files, `__tests__` folders, `__mocks__` folders, and `.d.ts` files are left out.
 */
function collectSourceFiles(roots: string[]): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === "__tests__" || entry.name === "__test__" || entry.name === "__mocks__") continue;
        walk(full);
      } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.d\.ts$/.test(entry.name) && !/\.(test|spec)\.(ts|tsx)$/.test(entry.name)) {
        files.push(full);
      }
    }
  };
  roots.forEach(walk);
  return files;
}

/**
 * Lists every import of every file.
 * @param files Absolute file paths.
 * @returns The edges of all files.
 */
function scanEdges(files: string[]): Edge[] {
  return files.flatMap((f) => listEdges(f));
}

/** Short app-relative name of a file, for a readable failure text. */
const rel = (f: string | null): string => (f === null ? "null" : relative(APP_ROOT, f));

describe("closure scan fixture", () => {
  let dir = "";
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "lb-scan-"));
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src/target.ts"), "export const x = 1;\n");
    writeFileSync(join(dir, "src/static.ts"), 'import { x } from "./target";\nexport const y = x;\n');
    writeFileSync(join(dir, "src/reexport.ts"), 'export { x } from "./target";\n');
    writeFileSync(join(dir, "src/dynamic.ts"), 'export const load = () => import("./target");\n');
    writeFileSync(join(dir, "src/type-only.ts"), 'import type { x } from "./target";\nexport type T = typeof x;\n');
    writeFileSync(join(dir, "src/type-list.ts"), 'import { type x } from "./target";\nexport type T = typeof x;\n');
    writeFileSync(join(dir, "src/commented.ts"), '// import { x } from "./target";\n/* import("./target") */\nexport const z = 1;\n');
    writeFileSync(join(dir, "src/spec.test.ts"), 'import { x } from "./target";\n');
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("the scan sees a static edge, a re-export edge, and a dynamic edge, and skips a type-only edge, a type list, a comment, and a test file", () => {
    const files = collectSourceFiles([join(dir, "src")]);
    expect(files.map((f) => relative(dir, f)).sort()).toEqual([
      "src/commented.ts",
      "src/dynamic.ts",
      "src/reexport.ts",
      "src/static.ts",
      "src/target.ts",
      "src/type-list.ts",
      "src/type-only.ts",
    ]);
    const target = join(dir, "src/target.ts");
    const edges = scanEdges(files).filter((e) => e.to === target);
    expect(edges.map((e) => `${relative(dir, e.from)}:${e.kind}`).sort()).toEqual([
      "src/dynamic.ts:dynamic",
      "src/reexport.ts:value",
      "src/static.ts:value",
    ]);
  });
});

describe("closure scan of app and components", () => {
  let files: string[] = [];
  let edges: Edge[] = [];

  beforeAll(() => {
    files = collectSourceFiles([join(APP_ROOT, "app"), join(APP_ROOT, "components")]);
    edges = scanEdges(files);
  });

  it("control: the scan reads a non-empty set of files and edges", () => {
    expect(files.length).toBeGreaterThan(300);
    expect(edges.length).toBeGreaterThan(1000);
  });

  it("control (known edge): phases/index.ts has one value edge to each of the 14 phase files", () => {
    const fromBarrel = edges.filter((e) => e.from === BARREL && e.kind === "value");
    expect(fromBarrel.map((e) => e.to).sort()).toEqual([...PHASE_FILES].sort());
  });

  it("control (known edge): phase 10 has a value or dynamic edge to each game module", () => {
    const fromPhase10 = edges.filter((edge) => edge.from === PHASE10 && GAME_FILES.includes(edge.to ?? ""));
    expect(fromPhase10).toHaveLength(4);
    expect(fromPhase10.map((edge) => edge.to).sort()).toEqual([...GAME_FILES].sort());
  });

  it("S1: the only value edges to a phaseN- file come from phases/index.ts", () => {
    const toPhase = edges.filter((e) => e.kind === "value" && e.to !== null && PHASE_FILES.includes(e.to));
    expect(toPhase.length).toBe(14);
    expect([...new Set(toPhase.map((e) => rel(e.from)))]).toEqual([rel(BARREL)]);
  });

  it("S3: the only dynamic edges to the 14 phase files come from lazy-phases.tsx, one for each file", () => {
    const dynamicToPhase = edges.filter((e) => e.kind === "dynamic" && e.to !== null && PHASE_FILES.includes(e.to));
    expect(dynamicToPhase.map((e) => `${rel(e.from)} -> ${rel(e.to)}`).sort()).toEqual(
      PHASE_FILES.map((p) => `${rel(LAZY_PHASES)} -> ${rel(p)}`).sort(),
    );
  });

  it("S2: no value or dynamic edge reaches phases/index.ts or the phases folder", () => {
    const phaseFolder = join(APP_ROOT, "components/lesson/phases");
    const barrelEdges = edges.filter((edge) => edge.to === BARREL);
    const folderImports = edges.filter((edge) => edge.to === phaseFolder);
    expect(barrelEdges.map((edge) => rel(edge.from))).toEqual([]);
    expect(folderImports.map((edge) => rel(edge.from))).toEqual([]);
  });

  it("S4: only phase 10 has a dynamic edge to each game module, and no file has a value edge to a game", () => {
    const valueToGames = edges.filter((edge) => edge.kind === "value" && edge.to !== null && GAME_FILES.includes(edge.to));
    const dynamicToGames = edges.filter((edge) => edge.kind === "dynamic" && edge.to !== null && GAME_FILES.includes(edge.to));
    expect(valueToGames).toEqual([]);
    expect(dynamicToGames.map((edge) => `${rel(edge.from)} -> ${rel(edge.to)}`).sort()).toEqual(
      GAME_FILES.map((game) => `${rel(PHASE10)} -> ${rel(game)}`).sort(),
    );
  });

  it("S5: the XP chart module exists and only the widget imports it dynamically", () => {
    expect(existsSync(XP_CHART)).toBe(true);
    const chartEdges = edges.filter((edge) => edge.to === XP_CHART);
    expect(chartEdges.filter((edge) => edge.kind === "value")).toEqual([]);
    expect(chartEdges.filter((edge) => edge.kind === "dynamic").map((edge) => `${rel(edge.from)} -> ${rel(edge.to)}`)).toEqual([
      `${rel(XP_WIDGET)} -> ${rel(XP_CHART)}`,
    ]);
  });

  it("S5: the XP widget and dashboard content have no value edge to recharts", () => {
    expect(existsSync(XP_WIDGET)).toBe(true);
    expect(existsSync(XP_DASHBOARD_CONTENT)).toBe(true);
    const widgetEdges = edges.filter((edge) => edge.from === XP_WIDGET);
    const dashboardEdges = edges.filter((edge) => edge.from === XP_DASHBOARD_CONTENT);
    expect(widgetEdges.length).toBeGreaterThan(0);
    expect(dashboardEdges.length).toBeGreaterThan(0);
    expect([...widgetEdges, ...dashboardEdges].filter((edge) => edge.kind === "value" && edge.specifier === "recharts")).toEqual([]);
  });

  it("control (known edge): a dashboard chart module has a value edge to recharts", () => {
    const dashboardCharts = files.filter((file) => file.startsWith(join(APP_ROOT, "components/dashboard")));
    expect(dashboardCharts.length).toBeGreaterThan(0);
    expect(edges.filter((edge) => dashboardCharts.includes(edge.from) && edge.kind === "value" && edge.specifier === "recharts").length).toBeGreaterThan(0);
  });
});
