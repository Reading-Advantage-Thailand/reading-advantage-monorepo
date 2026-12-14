/**
 * Characterization of the Primary source scanner (FR-3). Synthetic fixtures cover each input class.
 * With `I18N_CAPTURE_DIR` set, the run also scans the whole app and writes `scan-primary.json`.
 * Without it, the run writes no file.
 */
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  APP_ROOT,
  PRIMARY_SCAN_CONFIG,
  assertNoUnresolved,
  groupPaths,
  missingPaths,
  normalizeSites,
  scanFixture,
  scanPrimaryApp,
} from "../../test-support/i18n-namespaces/scan";
import {
  PRIMARY_HOOKS,
  activeMutation,
  chainFaults,
  mergeAdapter,
  mutateDiagnostic,
  mutateGaps,
  mutatePaths,
  mutateProps,
  mutateRows,
  mutateSource,
  mutateTree,
} from "../../test-support/i18n-namespaces/mutation-fixtures";

const SCOPED = `"use client";
import { useScopedI18n } from "@/locales/client";
export function Scoped() {
  const t = useScopedI18n("pages.student.lessonPage");
  return <p>{t("title")}</p>;
}
`;
const UNSCOPED = `"use client";
import { useI18n } from "@/locales/client";
export function SignIn() {
  const t = useI18n();
  return <p>{t("pages.signInForm.title")}</p>;
}
`;
const UNSCOPED_INTL = `"use client";
import { useTranslations } from "next-intl";
export function Overall() {
  const t = useTranslations();
  return <p>{t("Overall.time")}</p>;
}
`;
const VARIABLE_CONST = `"use client";
import { useScopedI18n } from "@/locales/client";
export function ClassDetail() {
  const scope = "pages.teacher.dashboardPage.classDetail" as const;
  const t = useScopedI18n(scope);
  return <p>{t("heading")}</p>;
}
`;
const VARIABLE_COND = `"use client";
import { useScopedI18n } from "@/locales/client";
export function Rating({ kind }: { kind: "chapter" | "article" }) {
  const t = useScopedI18n(kind === "chapter" ? "pages.student.chapterRating" : "pages.student.articleRating");
  return <p>{t("title")}</p>;
}
`;
const DEPTH_SHORT = `"use client";
import { useScopedI18n, useI18n } from "@/locales/client";
export function Short() {
  const t = useScopedI18n("pages");
  const root = useI18n();
  return <p>{t("student.read.title")}{root.raw("pages")}</p>;
}
`;
const CONFIG = `"use client";
import { useTranslations } from "next-intl";
const deckConfig = { namespace: "LessonCloze", title: "a" };
const lessonConfig = { namespace: "Lesson.VocabularyFlashcards", title: "b" };
export function Cloze({ source }: { source: "deck" | "lesson" }) {
  const config = source === "deck" ? deckConfig : lessonConfig;
  const t = useTranslations(config.namespace);
  return <p>{t(config.title)}</p>;
}
`;
const PROP_ROW = `export function Row({ t, id }: { t: (key: string) => string; id: string }) {
  return <b>{t("list.row")}{id}</b>;
}
`;
const PROP_PARENT = `"use client";
import { useScopedI18n } from "@/locales/client";
import { Row } from "./row";
export function Parent() {
  const t = useScopedI18n("pages.student.list");
  return <Row t={t} id="1" />;
}
`;
const PROP_FUNCTION = `"use client";
import { useI18n } from "@/locales/client";
type Translator = (key: string) => string;
function format(t: Translator, n: number): string {
  return t("Overall.time") + n;
}
export function Timer() {
  const t = useI18n();
  return <p>{format(t, 1)}</p>;
}
`;
const PROP_OBJECT = `"use client";
import { useScopedI18n } from "@/locales/client";
const actions = {
  finish: ({ t }: { t: (key: string) => string }) => t("finished.title"),
};
export function Games() {
  const t = useScopedI18n("pages.student.games");
  return <button onClick={() => actions.finish({ t })}>go</button>;
}
`;
const RAW = `"use client";
import { useI18n, useScopedI18n } from "@/locales/client";
export function Host() {
  const tRoot = useI18n();
  const t = useScopedI18n("components.help");
  const rewards = tRoot.raw("RpgRewards");
  return <p>{t.rich("intro", { b: (c: unknown) => c })}{t.markup("m")}{t.has("x") ? 1 : 0}{String(rewards)}</p>;
}
`;
const SERVER = `import { getI18n, getScopedI18n } from "@/locales/server";
import { getTranslations } from "next-intl/server";
export async function generateMetadata() {
  const t = await getScopedI18n("pages.student.read");
  return { title: t("title") };
}
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Lesson.Page" });
  const i = await getI18n();
  return <p>{t("a")}{i("pages.x.y")}</p>;
}
`;
const UNRESOLVED = `"use client";
import { useScopedI18n } from "@/locales/client";
declare function computeScope(): string;
export function Unknown() {
  const t = useScopedI18n(computeScope());
  return <p>{t("a")}</p>;
}
`;
const ORPHAN = `export function Orphan({ t }: { t: (key: string) => string }) {
  return <p>{t("a")}</p>;
}
`;
const ROOT_LAYOUT = `import dynamic from "next/dynamic";
import type { Shape } from "@/lib/typed";
import { Shell } from "@/lib/shell";
import { A } from "@/lib/barrel";
const Lazy = dynamic(() => import("@/lib/lazy"));
export default function Root({ children }: { children: React.ReactNode }) {
  const shape: Shape | null = null;
  return <Shell>{shape}<A /><Lazy />{children}</Shell>;
}
`;
const STUDENT_LAYOUT = `import { StudentNav } from "@/lib/student-nav";
import { A } from "@/lib/barrel";
export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <StudentNav>{children}<A /></StudentNav>;
}
`;
const STUDENT_PAGE = `import { getScopedI18n } from "@/locales/server";
import { Panel } from "@/lib/panel";
export default async function Page({ role }: { role: string }) {
  const t = await getScopedI18n("pages.serverOnly");
  return <div>{t("title")}<Panel role={role} /></div>;
}
`;
const GRAPH_FILES: Record<string, string> = {
  "/fx/app/layout.tsx": ROOT_LAYOUT,
  "/fx/app/student/layout.tsx": STUDENT_LAYOUT,
  "/fx/app/student/page.tsx": STUDENT_PAGE,
  "/fx/lib/shell.tsx": `"use client";\nimport { useScopedI18n } from "@/locales/client";\nexport function Shell({ children }: { children: React.ReactNode }) { const t = useScopedI18n("pages.shell"); return <div>{t("h")}{children}</div>; }\n`,
  "/fx/lib/barrel.ts": `export { A } from "./a";\nexport { B } from "./b";\n`,
  "/fx/lib/a.tsx": `"use client";\nimport { useScopedI18n } from "@/locales/client";\nexport function A() { const t = useScopedI18n("pages.a"); return <p>{t("x")}</p>; }\n`,
  "/fx/lib/b.tsx": `"use client";\nimport { useScopedI18n } from "@/locales/client";\nexport function B() { const t = useScopedI18n("pages.b"); return <p>{t("x")}</p>; }\n`,
  "/fx/lib/typed.tsx": `"use client";\nimport { useScopedI18n } from "@/locales/client";\nexport type Shape = { id: string };\nexport function Typed() { const t = useScopedI18n("pages.typedOnly"); return <p>{t("x")}</p>; }\n`,
  "/fx/lib/lazy.tsx": `"use client";\nimport { useScopedI18n } from "@/locales/client";\nexport default function Lazy() { const t = useScopedI18n("pages.lazy"); return <p>{t("x")}</p>; }\n`,
  "/fx/lib/student-nav.tsx": `"use client";\nimport { useScopedI18n } from "@/locales/client";\nexport function StudentNav({ children }: { children: React.ReactNode }) { const t = useScopedI18n("pages.studentNav"); return <nav>{t("h")}{children}</nav>; }\n`,
  "/fx/lib/panel.tsx": `"use client";
import { useScopedI18n } from "@/locales/client";
import { TeacherPanel } from "./teacher-panel";
import { Child } from "./child";
export function Panel({ role }: { role: string }) {
  const t = useScopedI18n("pages.panel");
  return <div>{t("h")}{role === "teacher" && <TeacherPanel />}<Child audience="staff" /></div>;
}
`,
  "/fx/lib/teacher-panel.tsx": `"use client";\nimport { useScopedI18n } from "@/locales/client";\nexport function TeacherPanel() { const t = useScopedI18n("pages.teacher.panel"); return <p>{t("x")}</p>; }\n`,
  "/fx/lib/child.tsx": `"use client";
import { useScopedI18n } from "@/locales/client";
export function Child({ audience }: { audience: "staff" | "student" }) {
  const t = useScopedI18n("pages.child");
  return <p>{audience === "staff" ? t("forStaff") : t("forStudent")}</p>;
}
`,
};

interface Row { cls: string; method: string; factory: string; origin: string; paths: string[]; prefixes: string[]; whole: boolean; reason: string | null }
const row = (cls: string, method: string, factory: string, origin: string, paths: string[], prefixes: string[], whole = false, reason: string | null = null): Row => ({ cls, method, factory, origin, paths, prefixes, whole, reason });

/** The fixture set. The same names and sources run in both apps, so `inventory.mjs --check-parity` can compare them. */
const FIXTURES: { name: string; files: Record<string, string>; expected: Row[] }[] = [
  { name: "scoped", files: { "/fx/app/scoped.tsx": SCOPED }, expected: [row("scoped", "call", "hook", "scoped", ["pages.student.lessonPage.title"], ["pages.student"])] },
  {
    name: "unscoped",
    files: { "/fx/app/signin.tsx": UNSCOPED, "/fx/app/overall.tsx": UNSCOPED_INTL },
    expected: [
      row("unscoped", "call", "hook", "unscoped", ["pages.signInForm.title"], ["pages.signInForm"]),
      row("unscoped", "call", "hook", "unscoped", ["Overall.time"], ["Overall"]),
    ],
  },
  {
    name: "variable",
    files: { "/fx/app/class-detail.tsx": VARIABLE_CONST, "/fx/app/rating.tsx": VARIABLE_COND },
    expected: [
      row("variable", "call", "hook", "variable", ["pages.teacher.dashboardPage.classDetail.heading"], ["pages.teacher"]),
      row("variable", "call", "hook", "variable", ["pages.student.articleRating.title", "pages.student.chapterRating.title"], ["pages.student"]),
    ],
  },
  {
    name: "depth",
    files: { "/fx/app/short.tsx": DEPTH_SHORT },
    expected: [
      row("scoped", "call", "hook", "scoped", ["pages.student.read.title"], ["pages.student"]),
      row("raw", "raw", "hook", "unscoped", ["pages"], ["pages"], true),
    ],
  },
  {
    name: "config",
    files: { "/fx/app/cloze.tsx": CONFIG },
    expected: [row("variable", "call", "hook", "variable", ["Lesson.VocabularyFlashcards", "LessonCloze"], ["Lesson.VocabularyFlashcards", "LessonCloze"])],
  },
  {
    name: "prop",
    files: { "/fx/app/row.tsx": PROP_ROW, "/fx/app/parent.tsx": PROP_PARENT, "/fx/app/timer.tsx": PROP_FUNCTION, "/fx/app/games.tsx": PROP_OBJECT },
    expected: [
      row("prop", "call", "hook", "prop", ["pages.student.list.list.row"], ["pages.student"]),
      row("prop", "call", "hook", "prop", ["Overall.time"], ["Overall"]),
      row("prop", "call", "hook", "prop", ["pages.student.games.finished.title"], ["pages.student"]),
    ],
  },
  {
    name: "raw",
    files: { "/fx/app/host.tsx": RAW },
    expected: [
      row("raw", "raw", "hook", "unscoped", ["RpgRewards"], ["RpgRewards"]),
      row("raw", "rich", "hook", "scoped", ["components.help.intro"], ["components.help"]),
      row("raw", "markup", "hook", "scoped", ["components.help.m"], ["components.help"]),
      row("scoped", "has", "hook", "scoped", ["components.help.x"], ["components.help"]),
    ],
  },
  {
    name: "server",
    files: { "/fx/app/page.tsx": SERVER },
    expected: [
      row("server", "call", "get", "scoped", ["pages.student.read.title"], ["pages.student"]),
      row("server", "call", "get", "scoped", ["Lesson.Page.a"], ["Lesson.Page"]),
      row("server", "call", "get", "unscoped", ["pages.x.y"], ["pages.x"]),
    ],
  },
  {
    name: "unresolved",
    files: { "/fx/app/unknown.tsx": UNRESOLVED, "/fx/app/orphan.tsx": ORPHAN },
    expected: [
      row("unresolved", "call", "hook", "none", [], [], false, "scope `computeScope()` is not finite"),
      row("unresolved", "call", "hook", "none", [], [], false, "translator parameter has no resolvable caller"),
    ],
  },
];

const normalized = (files: Record<string, string>) => normalizeSites(scanFixture(files).sites());

describe("i18n scanner: FR-3 input classes", () => {
  for (const fx of FIXTURES) {
    it(`classifies the ${fx.name} fixture`, () => {
      const rows = normalized(fx.files);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows).toHaveLength(fx.expected.length);
      for (const e of fx.expected) expect(rows).toContainEqual(e);
    });
  }

  it("keeps type-only edges, unused re-exports and server calls out of the layout needs", () => {
    const inv = scanFixture(GRAPH_FILES).inventory();
    const root = inv.layouts.root;
    expect(root.needs.length).toBeGreaterThan(0);
    expect(root.needs).toEqual(expect.arrayContaining(["pages.a", "pages.shell"]));
    expect(root.needs).not.toContain("pages.b");
    expect(root.needs).not.toContain("pages.typedOnly");
  });

  it("follows dynamic imports to a client module", () => {
    const root = scanFixture(GRAPH_FILES).inventory().layouts.root;
    expect(root.needs).toContain("pages.lazy");
  });

  it("assigns a shared client to every layout that renders it and removes inherited groups from the child entry", () => {
    const inv = scanFixture(GRAPH_FILES).inventory();
    const a = inv.sites.find((s) => s.paths.includes("pages.a.x"));
    expect(a?.clientLayouts).toEqual(["root", "student"]);
    expect(inv.layouts.student.chain).toEqual(["root"]);
    expect(inv.layouts.student.needs).toContain("pages.a");
    expect(inv.layouts.student.entry).not.toContain("pages.a");
    expect(inv.layouts.student.entry).toEqual(expect.arrayContaining(["pages.studentNav", "pages.panel"]));
  });

  it("counts role-gated and prop-gated branches as required", () => {
    const student = scanFixture(GRAPH_FILES).inventory().layouts.student;
    expect(student.needs).toContain("pages.teacher");
    const child = scanFixture(GRAPH_FILES).sites().filter((s) => s.file === "lib/child.tsx");
    expect(child.flatMap((s) => s.paths).sort()).toEqual(["pages.child.forStaff", "pages.child.forStudent"]);
  });

  it("classifies server-only calls separately from the client needs", () => {
    const inv = scanFixture(GRAPH_FILES).inventory();
    const serverSite = inv.sites.find((s) => s.paths.includes("pages.serverOnly.title"));
    expect(serverSite?.cls).toBe("server");
    expect(serverSite?.clientLayouts).toEqual([]);
    expect(inv.layouts.student.needs).not.toContain("pages.serverOnly");
    expect(inv.layouts.student.serverOnly).toContain("pages.serverOnly");
  });

  it("throws on an unresolved site with the file, the expression and the prefix", () => {
    const sites = scanFixture({ "/fx/app/unknown.tsx": UNRESOLVED }).sites();
    expect(sites.some((s) => s.cls === "unresolved")).toBe(true);
    expect(() => assertNoUnresolved(sites)).toThrow(/app\/unknown\.tsx:\d+ t\("a"\) \(scope `computeScope\(\)` is not finite\)/);
  });

  it("passes a clean fixture through the unresolved check", () => {
    const sites = scanFixture({ "/fx/app/scoped.tsx": SCOPED }).sites();
    expect(sites.length).toBeGreaterThan(0);
    expect(() => assertNoUnresolved(sites)).not.toThrow();
  });

  it("lists the missing paths of a catalogue and the groups at the FR-1 depth", () => {
    const messages = { pages: { student: { a: 1 }, admin: {} }, Overall: { time: "t" } };
    expect(groupPaths(messages, ["pages"])).toEqual(["Overall", "pages.admin", "pages.student"]);
    expect(missingPaths(["pages.student.a", "pages.student.b", "lesson.x"], messages)).toEqual(["lesson.x", "pages.student.b"]);
  });
});


describe("mutation hooks", () => {
  const env = {};
  const rows = normalized(FIXTURES[0].files);

  it("preserves every input when I18N_MUTATION is unset", () => {
    const paths = ["pages.student", "components.menu"] as const;
    const tree = { pages: { student: { a: "1" } }, lesson: { b: "2" } };
    const context = { messages: tree, locale: "en", timeZone: "Asia/Bangkok" };
    expect(rows.length).toBeGreaterThan(0);
    expect(activeMutation(env)).toBeUndefined();
    expect(activeMutation({ I18N_MUTATION: "" })).toBeUndefined();
    expect(mutatePaths("entry", paths, undefined, env)).toBe(paths);
    expect(mutateTree("control", tree, tree, env)).toBe(tree);
    expect(mutateRows(rows, env)).toBe(rows);
    expect(mutateSource(SCOPED, env)).toBe(SCOPED);
    const props = { locale: "en", messages: { Error: {} } };
    expect(mutateProps(props, env)).toBe(props);
    const gaps = { vi: [] as string[] };
    expect(mutateGaps(gaps, undefined, env)).toBe(gaps);
    expect(mutateDiagnostic("route a, prefix pages.x", "pages.x", env)).toBe("route a, prefix pages.x");
    expect(chainFaults(context, env)).toEqual([context, context]);
    const merge = mergeAdapter(env);
    expect(merge({ a: { b: "1" } }, { a: { c: "2" } })).toEqual({ a: { b: "1", c: "2" } });
    expect(() => merge({ a: "1" }, { a: "2" })).toThrow(/conflicting leaf at a/);
  });

  it("rejects an unknown hook name and defines each name once", () => {
    expect(() => activeMutation({ I18N_MUTATION: "nope" })).toThrow(/unknown I18N_MUTATION "nope"/);
    expect(new Set(PRIMARY_HOOKS).size).toBe(PRIMARY_HOOKS.length);
  });

  it("changes a copy and leaves the input intact when a hook is active", () => {
    const tree = { pages: { student: { a: "1" } }, lesson: { b: "2" } };
    const before = JSON.stringify(tree);
    const control = mutateTree("control", tree, undefined, { I18N_MUTATION: "control" });
    expect(Object.keys(control)).toEqual(["lesson"]);
    expect(JSON.stringify(tree)).toBe(before);
    const paths = ["pages.student.a", "pages.admin"] as const;
    expect(mutateSource(SCOPED, { I18N_MUTATION: "pathname" })).toContain("usePathname");
    expect(mutatePaths("entry", paths, "pages.unused", { I18N_MUTATION: "entry" })).toEqual([...paths, "pages.unused"]);
    expect(paths).toEqual(["pages.student.a", "pages.admin"]);
    const [extra, zone] = chainFaults({ messages: tree, locale: "en", timeZone: "Asia/Bangkok" }, { I18N_MUTATION: "chain" });
    expect(extra.messages).toHaveProperty("__fixtureExtra");
    expect(zone.timeZone).toBe("UTC");
    expect(JSON.stringify(tree)).toBe(before);
    expect(mutateProps({ locale: "en", messages: { Error: {} } }, { I18N_MUTATION: "full" })).toEqual({ locale: "en" });
    expect(mutateGaps({ vi: [] }, "PublicSite", { I18N_MUTATION: "gap" })).toEqual({ vi: ["PublicSite"] });
    const silent = mergeAdapter({ I18N_MUTATION: "conflict" });
    expect(silent({ a: "1" }, { a: "2" })).toEqual({ a: "2" });
  });
});

const CAPTURE_DIR = process.env.I18N_CAPTURE_DIR;

if (CAPTURE_DIR) {
  it("writes the Primary capture", async () => {
    const project = scanPrimaryApp();
    const inventory = project.inventory();
    const client = inventory.sites.filter((s) => s.clientLayouts.length > 0);
    const exactPaths = [...new Set(client.filter((s) => s.exact).flatMap((s) => s.paths))].sort();
    const groupPrefixes = [...new Set(client.flatMap((s) => s.prefixes))].sort();
    const { usesEnglishPublicPages, withPublicFallback } = await import("@/i18n/public-fallback");
    const english = (await import("@/messages/en.json")).default as Record<string, unknown>;
    const catalogue: Record<string, string[]> = {};
    const gaps: Record<string, string[]> = {};
    const groupGaps: Record<string, string[]> = {};
    const sourceGaps: Record<string, string[]> = {};
    const sourceGroupGaps: Record<string, string[]> = {};
    for (const locale of ["en", "th", "cn", "tw", "vi"]) {
      const source = (await import(`@/messages/${locale}.json`)).default as Record<string, unknown>;
      const effective = usesEnglishPublicPages(locale) ? withPublicFallback(source, english) : source;
      catalogue[locale] = groupPaths(effective, PRIMARY_SCAN_CONFIG.twoSegment);
      gaps[locale] = missingPaths(exactPaths, effective);
      groupGaps[locale] = missingPaths(groupPrefixes, effective);
      sourceGaps[locale] = missingPaths(exactPaths, source);
      sourceGroupGaps[locale] = missingPaths(groupPrefixes, source);
    }
    const fixtures = FIXTURES.map((fx) => ({ name: fx.name, rows: normalized(fx.files) }));
    mkdirSync(CAPTURE_DIR, { recursive: true });
    writeFileSync(
      join(CAPTURE_DIR, "scan-primary.json"),
      `${JSON.stringify({ app: "primary", revision: execSync("git rev-parse HEAD", { cwd: APP_ROOT }).toString().trim(), twoSegment: PRIMARY_SCAN_CONFIG.twoSegment, fixtures, catalogue, gaps, groupGaps, sourceGaps, sourceGroupGaps, ...inventory }, null, 1)}\n`,
    );
    expect(inventory.sites.length).toBeGreaterThan(0);
  }, 900_000);
}
