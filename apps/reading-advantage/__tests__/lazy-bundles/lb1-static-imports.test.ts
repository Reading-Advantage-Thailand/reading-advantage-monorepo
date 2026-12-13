/**
 * LB-1 and LB-2, static source tests. A regex over the source text of a named file. Each group grows by task:
 * `lazy-phases` (Task 2.1), `lesson-progress-bar` (Task 2.2), `phase10` (Task 2.5).
 * A static test proves the import graph of a source file. It does not prove the bytes.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { APP_ROOT, listEdges, matchImports, readSource, stripComments } from "@/test-support/lazy-bundles/source-helpers";

const PHASES_DIR = join(APP_ROOT, "components/lesson/phases");
const LAZY_PHASES = join(PHASES_DIR, "lazy-phases.tsx");
const LESSON_PROGRESS_BAR = join(APP_ROOT, "components/lesson/lesson-progress-bar.tsx");
const PHASE10 = join(PHASES_DIR, "phase10-vocabulary-matching.tsx");
const GAME_FILES = [
  "components/games/vocabulary/wizard-vs-zombie/WizardZombieGame.tsx",
  "components/games/vocabulary/rune-match/RuneMatchGame.tsx",
  "components/games/vocabulary/dragon-flight/DragonFlightGame.tsx",
  "components/games/game/GameContainer.tsx",
].map((file) => join(APP_ROOT, file));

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
];

describe("group lazy-phases", () => {
  it("control: the folder holds the 14 phase files that the lists of these tests name", () => {
    const found = readdirSync(PHASES_DIR).filter((f) => /^phase\d+-.*\.tsx$/.test(f)).map((f) => f.replace(/\.tsx$/, ""));
    expect(found.sort()).toEqual([...PHASE_FILES].sort());
  });

  it("lazy-phases.tsx exists", () => {
    expect(existsSync(LAZY_PHASES)).toBe(true);
  });

  it("lazy-phases.tsx has 14 dynamic( calls", () => {
    expect(existsSync(LAZY_PHASES)).toBe(true);
    const text = stripComments(readSource(LAZY_PHASES));
    expect(text.match(/\bdynamic\s*\(/g) ?? []).toHaveLength(14);
  });

  it("lazy-phases.tsx imports dynamic from next/dynamic by a value import", () => {
    expect(existsSync(LAZY_PHASES)).toBe(true);
    const imports = matchImports(readSource(LAZY_PHASES));
    expect(imports.length).toBeGreaterThan(0);
    expect(imports).toContainEqual({ specifier: "next/dynamic", kind: "value" });
  });

  it("lazy-phases.tsx has a dynamic import of each of the 14 phase files, one each", () => {
    expect(existsSync(LAZY_PHASES)).toBe(true);
    const edges = listEdges(LAZY_PHASES);
    expect(edges.length).toBeGreaterThan(0);
    const targets = edges.filter((e) => e.kind === "dynamic").map((e) => e.to);
    expect(targets.sort()).toEqual(PHASE_FILES.map((f) => join(PHASES_DIR, `${f}.tsx`)).sort());
  });

  it("lazy-phases.tsx has no static import of a phaseN- file", () => {
    expect(existsSync(LAZY_PHASES)).toBe(true);
    const edges = listEdges(LAZY_PHASES);
    expect(edges.length).toBeGreaterThan(0);
    const staticPhaseEdges = edges.filter((e) => e.kind === "value" && /\/phase\d+-[^/]*$/.test(e.specifier));
    expect(staticPhaseEdges).toEqual([]);
    const staticToPhaseFile = edges.filter((e) => e.kind === "value" && e.to !== null && /\/phase\d+-[^/]*$/.test(e.to));
    expect(staticToPhaseFile).toEqual([]);
  });

  it("lazy-phases.tsx has no static import of the phases barrel", () => {
    expect(existsSync(LAZY_PHASES)).toBe(true);
    const edges = listEdges(LAZY_PHASES);
    expect(edges.length).toBeGreaterThan(0);
    const barrel = join(PHASES_DIR, "index.ts");
    expect(edges.filter((e) => e.to === barrel)).toEqual([]);
  });
});

describe("group lesson-progress-bar", () => {
  it("lesson-progress-bar.tsx exists and has a non-empty import list", () => {
    expect(existsSync(LESSON_PROGRESS_BAR)).toBe(true);
    expect(listEdges(LESSON_PROGRESS_BAR).length).toBeGreaterThan(0);
  });

  it("lesson-progress-bar.tsx has no static import of the phases barrel", () => {
    const edges = listEdges(LESSON_PROGRESS_BAR);
    expect(edges.length).toBeGreaterThan(0);
    expect(edges.filter((e) => e.kind === "value" && e.to === join(PHASES_DIR, "index.ts"))).toEqual([]);
  });

  it("lesson-progress-bar.tsx has no static import of a phaseN- file", () => {
    const edges = listEdges(LESSON_PROGRESS_BAR);
    expect(edges.length).toBeGreaterThan(0);
    expect(edges.filter((e) => e.kind === "value" && /\/phase\d+-[^/]*$/.test(e.specifier))).toEqual([]);
  });

  it("lesson-progress-bar.tsx imports lazy-phases", () => {
    const imports = matchImports(readSource(LESSON_PROGRESS_BAR));
    expect(imports).toContainEqual({ specifier: "./phases/lazy-phases", kind: "value" });
  });
});

describe("group phase10", () => {
  it("phase10-vocabulary-matching.tsx exists and has a non-empty import list", () => {
    expect(existsSync(PHASE10)).toBe(true);
    expect(listEdges(PHASE10).length).toBeGreaterThan(0);
  });

  it("phase10-vocabulary-matching.tsx has no static import of the four game modules", () => {
    expect(existsSync(PHASE10)).toBe(true);
    const edges = listEdges(PHASE10);
    expect(edges.length).toBeGreaterThan(0);
    expect(edges.filter((edge) => edge.kind === "value" && GAME_FILES.includes(edge.to ?? ""))).toEqual([]);
  });
});
