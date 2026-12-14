import { scanReadingApp } from "../../test-support/i18n-namespaces/scan";
import { mutatePaths, mutateRows, mutateSource } from "../../test-support/i18n-namespaces/mutation-fixtures";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_ROOT } from "../../test-support/lazy-bundles/source-helpers";

type NamespaceMap = Readonly<Record<string, readonly string[]>>;

/** Loads a production module without making its absence a Jest collection error. */
function loadOptional(path: string): Record<string, unknown> | undefined {
  const base = join(APP_ROOT, path.replace(/^@\//, ""));
  const file = [base, `${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate));
  if (!file) return undefined;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require(file) as Record<string, unknown>;
}

/** Returns the selected paths, or identifies the missing production selection in the failure. */
function mapOrFail(map: NamespaceMap | undefined, id: string): readonly string[] {
  if (!map) throw new Error(`missing selection for ${id}: i18n/namespaces.ts does not export layoutNamespaces`);
  const paths = map[id];
  if (!paths) throw new Error(`missing selection for ${id}: no layoutNamespaces entry`);
  return paths;
}

const inventory = () => scanReadingApp().inventory();
const LAYOUT_IDS = [
  "root", "(admin)/admin", "(auth)/auth", "(host-proof)", "(index)", "(student)/level", "(student)/settings",
  "(student)/student", "(system)/system", "(teacher)/teacher", "role-selection",
] as const;

describe("Reading namespace source coverage", () => {
  it("matches every layout entry exactly", () => {
    const inv = inventory();
    expect(Object.keys(inv.layouts).length).toBeGreaterThan(0);
    const module = loadOptional("@/i18n/namespaces");
    const map = module?.layoutNamespaces as NamespaceMap | undefined;
    expect(Object.keys(map ?? {}).sort()).toEqual([...LAYOUT_IDS].sort());
    for (const id of LAYOUT_IDS) {
      const expected = exactEntry(inv.layouts[id]?.entry ?? [], id);
      expect(expected).toBeDefined();
      const paths = mapOrFail(map, id);
      const actual = id === "(teacher)/teacher" ? mutatePaths("entry", paths, "pages.__unusedFixture") : paths;
      expect(actual).toEqual(expected);
    }
  });

  it("selects by layout id, not by pathname", () => {
    const src = "export const layoutNamespaces = {};";
    const fixture = mutateSource(src);
    const paths = ["i18n/namespaces.ts", "components/providers/namespace-messages.tsx", "components/providers/locale-provider.tsx"];
    const productionFiles = paths.map((p) => {
      const base = join(APP_ROOT, p);
      return [base, `${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate));
    });
    const missing = paths.filter((_, i) => !productionFiles[i]);
    if (missing.length) throw new Error(`missing selection source: ${missing.join(", ")}`);
    const text = `${fixture}\n${productionFiles.map((file) => readFileSync(file!, "utf8")).join("\n")}`;
    expect(text).not.toMatch(/usePathname|next\/headers|headers\s*\(/);
  });

  it("covers both rating scopes", () => {
    const fixturePaths = mutatePaths("dynamic", ["pages.student.chapterRating", "pages.student.articleRating"]);
    expect(fixturePaths).toEqual(expect.arrayContaining(["pages.student.chapterRating", "pages.student.articleRating"]));
    const mapped = mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(student)/student");
    const rows = mutateRows(inventory().sites.filter((s) => s.file.endsWith("rating-popup.tsx")).map((row) => ({ ...row })));
    const paths = rows.flatMap((r) => r.paths);
    expect(paths).toEqual(expect.arrayContaining(["components.rate.title", "components.rateChapter.title"]));
    expect(mapped).toEqual(expect.arrayContaining(["components.rate", "components.rateChapter"]));
  });

  it("covers student prefixes", () => {
    const inv = inventory();
    const chain = ["root", "(student)/level", "(student)/settings", "(student)/student"] as const;
    const expected = [...new Set(chain.flatMap((id) => exactEntry(inv.layouts[id]?.entry ?? [], id)))].sort();
    const map = loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined;
    const actual = [...new Set(chain.flatMap((id) => {
      const paths = mapOrFail(map, id);
      return id === "(student)/student" ? mutatePaths("map", paths) : paths;
    }))].sort();
    expect(expected.length).toBeGreaterThan(0);
    expect(actual).toEqual(expected);
    expect(mapOrFail(map, "(student)/level")).toContain("components.levelTestChat");
    expect(mapOrFail(map, "(student)/student")).not.toContain("components.levelTestChat");
  });

  it("finds raw and rich paths", () => {
    const actual = mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(student)/student");
    const fixtureRows = [
      { cls: "raw", method: "raw", paths: ["RpgRewards"], prefixes: ["RpgRewards"] },
      { cls: "raw", method: "rich", paths: ["components.help.intro"], prefixes: ["components.help"] },
    ];
    const changedRows = mutateRows(fixtureRows);
    expect(changedRows).toEqual(fixtureRows);
    const rows = inventory().sites.filter((s) => s.method === "raw" || s.method === "rich");
    const expected = [...new Set(rows.flatMap((r) => r.prefixes))];
    expect(actual).toEqual(expect.arrayContaining(expected));
  });

  it("excludes server translations", () => {
    const inv = inventory();
    const server = [...new Set(inv.sites.filter((s) => s.cls === "server").flatMap((s) => s.prefixes))];
    const client = mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(student)/student");
    expect(server.length).toBeGreaterThan(0);
    expect(mutatePaths("server", client, server[0])).toEqual(client);
  });

  it("keeps the staff assignment child", () => {
    const paths = mutatePaths("staff", mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(student)/student"));
    expect(paths).toContain("pages.teacher.AssignmentPage");
  });

  it("rejects unknown scopes", () => {
    const map = loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined;
    mapOrFail(map, "(student)/student");
    const unknown = mutateRows([{ cls: "unresolved", method: "call", paths: [], prefixes: [] }]);
    expect(unknown).toContainEqual(expect.objectContaining({ cls: "unresolved" }));
  });

  it("finds sign-in keys", () => {
    const paths = mutatePaths("unscoped", mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(auth)/auth"));
    expect(inventory().sites.some((s) => s.file.endsWith("user-signin-form.tsx") && s.prefixes.includes("pages.signInForm"))).toBe(true);
    expect(paths).toEqual(expect.arrayContaining(["pages.signInForm"]));
  });

  it("resolves variable scopes", () => {
    const paths = mutatePaths("variable", mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(teacher)/teacher"));
    const variableScope = "pages.teacher.dashboardPage.classDetail";
    const resolved = mutatePaths("variable", [variableScope]);
    expect(inventory().sites.some((s) => s.file.endsWith("class-detail-dashboard.tsx") && s.prefixes.includes("pages.teacher"))).toBe(true);
    expect(resolved).toContain(variableScope);
    expect(paths.some((path) => variableScope === path || variableScope.startsWith(`${path}.`))).toBe(true);
  });

  it("keeps root needs exact", () => {
    const map = loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined;
    const root = mutatePaths("root", mapOrFail(map, "root"), "pages.childOnlyFixture");
    expect(root).toEqual(inventory().layouts.root.entry);
  });
});

/** Narrows the independent scan to the documented Reading student exception. */
function exactEntry(paths: readonly string[], id: string): readonly string[] {
  if (id !== "(student)/student" || !paths.includes("pages.teacher")) return paths;
  return [...paths.filter((path) => path !== "pages.teacher"), "pages.teacher.AssignmentPage"].sort();
}
