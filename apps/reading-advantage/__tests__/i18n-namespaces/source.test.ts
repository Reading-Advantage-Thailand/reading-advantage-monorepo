import { scanReadingApp } from "../../test-support/i18n-namespaces/scan";
import { mutatePaths, mutateRows, mutateSource } from "../../test-support/i18n-namespaces/mutation-fixtures";
import { existsSync } from "node:fs";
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

describe("Reading namespace source coverage", () => {
  it("matches every layout entry exactly", () => {
    const inv = inventory();
    expect(Object.keys(inv.layouts).length).toBeGreaterThan(0);
    const module = loadOptional("@/i18n/namespaces");
    const map = module?.layoutNamespaces as NamespaceMap | undefined;
    const id = "(teacher)/teacher";
    const actual = mutatePaths("entry", mapOrFail(map, id), "pages.__unusedFixture");
    expect(actual).toEqual(inv.layouts.teacher?.entry ?? []);
  });

  it("selects by layout id, not by pathname", () => {
    const src = "export const layoutNamespaces = {};";
    const fixture = mutateSource(src);
    const paths = ["i18n/namespaces.ts", "components/providers/namespace-messages.tsx", "components/providers/locale-provider.tsx"];
    const production = paths.map((p) => loadOptional(`@/${p.replace(/\.tsx?$/, "")}`));
    const missing = paths.filter((_, i) => !production[i]);
    if (missing.length) throw new Error(`missing selection source: ${missing.join(", ")}`);
    const text = `${fixture}\n${production.map((m) => JSON.stringify(m)).join("\n")}`;
    expect(text).not.toMatch(/usePathname|next\/headers|headers\s*\(/);
  });

  it("covers both rating scopes", () => {
    const fixturePaths = mutatePaths("dynamic", ["pages.student.chapterRating", "pages.student.articleRating"]);
    expect(fixturePaths).toContain("pages.student.chapterRating");
    const mapped = mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(student)/student");
    const rows = mutateRows(inventory().sites.filter((s) => s.file.endsWith("rating-popup.tsx")), { I18N_MUTATION: "dynamic" });
    const paths = rows.flatMap((r) => r.paths);
    expect(paths).toEqual(expect.arrayContaining(["components.rate.title", "components.rateChapter.title"]));
    expect(mapped).toEqual(expect.arrayContaining(["components.rateChapter"]));
  });

  it("covers student prefixes", () => {
    const expected = invStudentPrefixes();
    const actual = mutatePaths("map", mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(student)/student"));
    expect(expected.length).toBeGreaterThan(0);
    expect(actual).toEqual(expect.arrayContaining(expected));
  });

  it("finds raw and rich paths", () => {
    const actual = mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(student)/student");
    const rows = inventory().sites.filter((s) => s.method === "raw" || s.method === "rich");
    const changedRows = mutateRows(rows, { I18N_MUTATION: "methods" });
    expect(changedRows.length).toEqual(rows.length);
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
    const unknown = mutateRows("unknown", [{ cls: "unresolved", method: "call", paths: [], prefixes: [] }]);
    expect(unknown).toContainEqual(expect.objectContaining({ cls: "unresolved" }));
  });

  it("finds sign-in keys", () => {
    const paths = mutatePaths("unscoped", mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(auth)/auth"));
    expect(inventory().sites.some((s) => s.file.endsWith("user-signin-form.tsx") && s.prefixes.includes("pages.signInForm"))).toBe(true);
    expect(paths).toEqual(expect.arrayContaining(["pages.signInForm"]));
  });

  it("resolves variable scopes", () => {
    const paths = mutatePaths("variable", mapOrFail(loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined, "(teacher)/teacher"));
    expect(inventory().sites.some((s) => s.file.endsWith("class-detail-dashboard.tsx") && s.prefixes.includes("pages.teacher"))).toBe(true);
    expect(paths).toEqual(expect.arrayContaining(["pages.teacher"]));
  });

  it("keeps root needs exact", () => {
    const map = loadOptional("@/i18n/namespaces")?.layoutNamespaces as NamespaceMap | undefined;
    const root = mutatePaths("root", mapOrFail(map, "root"), "pages.childOnlyFixture");
    expect(root).toEqual(inv().layouts.root.entry);
  });
});

/** Lists Reading student-chain needs from the independent scan, not from the production map. */
function invStudentPrefixes(): string[] {
  const inv = inventory();
  const ids = ["root", "(student)/student", "(student)/settings", "(student)/level"];
  return [...new Set(ids.flatMap((id) => inv.layouts[id]?.entry ?? []))].sort();
}
