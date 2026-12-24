import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_ROOT, scanPrimaryApp } from "../../test-support/i18n-namespaces/scan";
import { mutatePaths, mutateRows, mutateSource } from "../../test-support/i18n-namespaces/mutation-fixtures";

type NamespaceMap = Readonly<Record<string, readonly string[]>>;

const LAYOUT_IDS = [
  "root", "(index)", "(student)/settings", "(student)/student", "[...not-found]", "admin", "auth", "system", "teacher",
] as const;

/** Loads a production module without turning an absent Green module into a collection error. */
function loadOptional(path: string): Record<string, unknown> | undefined {
  const base = join(APP_ROOT, path.replace(/^@\//, ""));
  const file = [base, `${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate));
  if (!file) return undefined;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require(file) as Record<string, unknown>;
}

/** Returns a map entry or describes the absent production selection. */
function mapOrFail(map: NamespaceMap | undefined, id: string): readonly string[] {
  if (!map) throw new Error(`missing selection for ${id}: i18n/namespaces.ts does not export layoutNamespaces`);
  const paths = map[id];
  if (!paths) throw new Error(`missing selection for ${id}: no layoutNamespaces entry`);
  return paths;
}

const inventory = () => scanPrimaryApp().inventory();
const selection = () => loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined;

describe("Primary namespace source coverage", () => {
  it("matches every layout entry exactly", () => {
    const inv = inventory();
    expect(Object.keys(inv.layouts).length).toBeGreaterThan(0);
    const map = selection();
    expect(Object.keys(map ?? {}).sort()).toEqual([...LAYOUT_IDS].sort());
    for (const id of LAYOUT_IDS) {
      const expected = [...(inv.layouts[id]?.entry ?? [])].sort();
      expect(inv.layouts[id]).toBeDefined();
      const paths = mapOrFail(map, id);
      const actual = id === "teacher" ? mutatePaths("entry", paths, "PublicSite") : paths;
      expect(actual).toEqual(expected);
    }
  }, 60_000);

  it("selects by layout id, not by pathname", () => {
    const fixture = mutateSource("export const layoutNamespaces = {};");
    const paths = ["i18n/namespaces.ts", "components/providers/namespace-messages.tsx", "components/providers/locale-provider.tsx"];
    const files = paths.map((path) => {
      const base = join(APP_ROOT, path);
      return [base, `${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate));
    });
    const missing = paths.filter((_, index) => !files[index]);
    if (missing.length) throw new Error(`missing selection source: ${missing.join(", ")}`);
    const text = `${fixture}\n${files.map((file) => readFileSync(file!, "utf8")).join("\n")}`;
    expect(text).not.toMatch(/usePathname|next\/headers|headers\s*\(/);
  });

  it("keeps both report audiences", () => {
    const inv = inventory();
    const rows = mutateRows(inv.sites.filter((site) => site.file.endsWith("report-panels.tsx") || site.file.endsWith("user-level-indicator.tsx")).map((site) => ({ ...site })));
    const expected = rows.flatMap((row) => row.prefixes);
    expect(expected).toContain("TeacherStudents");
    const paths = mutatePaths("audience", mapOrFail(selection(), "(student)/student"));
    expect(paths).toEqual(expect.arrayContaining(expected));
  });

  it("covers both cloze scopes", () => {
    const inv = inventory();
    const rows = mutateRows(inv.sites.filter((site) => site.file.endsWith("lesson-sentence-cloze-test.tsx") || site.file.endsWith("lesson-flashcard-game.tsx")).map((site) => ({ ...site })));
    const expected = rows.flatMap((row) => row.prefixes);
    expect(expected).toEqual(expect.arrayContaining(["LessonCloze", "SentencesPage.clozeTestGame", "SentenceFlashcards", "Lesson.VocabularyFlashcards"]));
    const mapped = mutatePaths("dynamic", [
      ...mapOrFail(selection(), "(student)/student"),
      ...mapOrFail(selection(), "(student)/settings"),
    ]);
    expect(mapped).toEqual(expect.arrayContaining(expected));
  });

  it("excludes admin groups", () => {
    const inv = inventory();
    const map = selection();
    const student = mutatePaths("map", mapOrFail(map, "(student)/student"));
    const expectedStudent = inv.layouts["(student)/student"]?.entry ?? [];
    expect(expectedStudent.length).toBeGreaterThan(0);
    expect(student.length).toBeGreaterThan(0);
    expect(student).toEqual(expect.arrayContaining(expectedStudent));
    expect(student).toContain("TeacherStudents");
    const forbidden = student.filter((path) =>
      /^(?:Teacher(?!Students)|teacher$|Admin|System|Public)/.test(path),
    );
    expect(forbidden).toEqual([]);
  });

  it("excludes server translations", () => {
    const inv = inventory();
    const server = [...new Set(inv.sites.filter((site) => site.cls === "server").flatMap((site) => site.prefixes))];
    const client = new Set(inv.sites.filter((site) => site.cls !== "server").flatMap((site) => site.prefixes));
    const serverOnly = server.filter((prefix) => !client.has(prefix));
    expect(serverOnly.length).toBeGreaterThan(0);
    const map = selection();
    expect(map).toBeDefined();
    for (const id of LAYOUT_IDS) {
      const paths = mutatePaths("server", mapOrFail(map, id), serverOnly[0]);
      for (const prefix of serverOnly) expect(paths, `${id} contains server-only prefix ${prefix}`).not.toContain(prefix);
    }
  });

  it("rejects unknown scopes", () => {
    const map = selection();
    mapOrFail(map, "(student)/student");
    const unresolved = mutateRows(inventory().sites.filter((site) => site.cls === "unresolved"));
    // FR-1 requires useMessages() in the client wrapper. The scanner cannot infer its caller scope.
    const allowed = unresolved.filter((site) =>
      site.file === "components/providers/namespace-messages.tsx" &&
      site.method === "factory" &&
      site.expr === "useMessages()",
    );
    expect(allowed).toHaveLength(1);
    expect(unresolved.filter((site) => !allowed.includes(site))).toEqual([]);
  }, 60_000);

  it("finds the unscoped game translator", () => {
    const inv = inventory();
    const rows = inv.sites.filter((site) => site.file.endsWith("game-host.tsx") && site.method === "raw");
    expect(rows.some((row) => row.prefixes.includes("RpgRewards"))).toBe(true);
    const paths = mutatePaths("unscoped", mapOrFail(selection(), "(student)/student"));
    expect(paths).toContain("RpgRewards");
  }, 60_000);
});

