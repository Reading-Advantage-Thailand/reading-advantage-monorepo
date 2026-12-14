// @vitest-environment jsdom
/**
 * FR-4 provider harness for Primary (Task 1.3: the original providers and the full controls).
 *
 * The harness resolves the real async root layout and renders its provider in jsdom. It compares explicit
 * root selection with the full effective catalogue. The request config applies the `vi` public overlay.
 * Catalogues, fallback, client hooks and provider stay real. With `I18N_CAPTURE_DIR` set, the run writes
 * `captured-primary.json` for
 * `$T/measure.mjs`. Without it, the run writes no file. Tasks 3.1 and 3.3 add the split-provider titles.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NextIntlClientProvider, useLocale, useMessages, useTimeZone } from "next-intl";
import { APP_ROOT, PRIMARY_SCAN_CONFIG, groupPaths, scanPrimaryApp } from "../../test-support/i18n-namespaces/scan";
import { mutateProps, mutateTree } from "../../test-support/i18n-namespaces/mutation-fixtures";

const REQUEST_STATE = vi.hoisted(() => ({ locale: "en" }));

vi.mock("next-intl/server", () => ({
  getRequestConfig: (create: unknown) => create,
  getTranslations: vi.fn(),
  getMessages: async () => {
    const { default: config } = await import("@/i18n/request") as { default: RequestConfigFn };
    return (await config({ requestLocale: Promise.resolve(REQUEST_STATE.locale) })).messages;
  },
}));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "--font-test", className: "font-test" }) }));
vi.mock("next/font/google", () => {
  const font = () => ({ variable: "--font-test", className: "font-test" });
  return { Cabin_Sketch: font, Inter: font, Noto_Sans_Thai: font, Quicksand: font };
});
vi.mock("@/components/providers/session-provider", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/providers/theme-provider", () => ({ ThemeProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/providers/query-provider", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));
vi.mock("nuqs/adapters/next/app", () => ({ NuqsAdapter: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/hooks/use-layout", () => ({ LayoutProvider: ({ children }: { children: ReactNode }) => children }));

import requestConfig from "@/i18n/request";
import { PUBLIC_NAMESPACES } from "@/i18n/public-fallback";
import RootLayout from "@/app/[locale]/layout";

const LOCALE_DIR = join(APP_ROOT, "app/[locale]");
const LOCALES = ["en", "th", "cn", "tw", "vi"] as const;
type Locale = (typeof LOCALES)[number];
type Messages = Record<string, unknown>;
type RequestConfigFn = (params: { requestLocale: Promise<string | undefined> }) => Promise<{ locale: string; timeZone?: string; messages: Messages }>;

/** The layout ids of FR-1 for Primary. The harness rejects a layout that this list lacks. */
const LAYOUT_IDS = ["root", "(index)", "(student)/settings", "(student)/student", "[...not-found]", "admin", "auth", "system", "teacher"] as const;

const ENTRY_NAMES = new Set(["page", "layout", "template", "default", "loading", "error", "not-found", "global-error"]);
const SKIP_DIRS = new Set(["node_modules", "__tests__", "__test__", "__mocks__"]);

interface RouteCase {
  file: string;
  route: string;
  kind: string;
  /** The layouts from the root down to the owning layout. */
  chain: string[];
}

const toPosix = (p: string): string => p.split(sep).join("/");

/**
 * Lists the localized route entry files and the layout chain of each.
 * @returns One case for each entry file under `app/[locale]`, sorted by file.
 */
function discoverRoutes(): RouteCase[] {
  const files: string[] = [];
  const visit = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) visit(full);
      } else if (/\.[jt]sx?$/.test(e.name) && ENTRY_NAMES.has(e.name.replace(/\.[jt]sx?$/, ""))) files.push(full);
    }
  };
  visit(LOCALE_DIR);
  return files.sort().map((full) => {
    const rel = toPosix(relative(LOCALE_DIR, full));
    const segments = rel.split("/");
    const base = segments.pop() as string;
    const chain = ["root"];
    for (let i = 1; i <= segments.length; i++) {
      const dir = segments.slice(0, i).join("/");
      if (["tsx", "jsx", "ts", "js"].some((ext) => existsSync(join(LOCALE_DIR, dir, `layout.${ext}`)))) chain.push(dir);
    }
    return {
      file: `app/[locale]/${rel}`,
      route: segments.filter((s) => !/^\(.*\)$/.test(s)).join("/") || "/",
      kind: base.replace(/\.[jt]sx?$/, ""),
      chain,
    };
  });
}

/** Finds the first element of a component type in an element tree that is not rendered. */
function findElement(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>> | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, type);
      if (found) return found;
    }
    return undefined;
  }
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  if (node.type === type) return node as ReactElement<Record<string, unknown>>;
  return findElement(node.props.children, type);
}

/** The effective catalogue of a locale: the real request config result, with the `vi` overlay. */
async function effectiveMessages(locale: Locale): Promise<Messages> {
  return (await (requestConfig as unknown as RequestConfigFn)({ requestLocale: Promise.resolve(locale) })).messages;
}

/** The source catalogue of a locale before the overlay. */
async function sourceMessages(locale: Locale): Promise<Messages> {
  return (await import(`../../messages/${locale}.json`)).default as Messages;
}

interface Boundary {
  layout: string;
  messages: Messages;
}

/**
 * Resolves the provider boundary of the original chain for one locale: the real root layout and its root
 * provider. The provider has no `messages` prop, so the implicit prop comes from the real request result.
 * @param locale The route locale.
 * @returns The boundary list, the root provider element and whether its `messages` prop was implicit.
 */
async function originalChain(locale: Locale): Promise<{ boundaries: Boundary[]; provider: ReactElement<Record<string, unknown>>; implicit: boolean }> {
  REQUEST_STATE.locale = locale;
  const tree = await RootLayout({ children: null, params: Promise.resolve({ locale }) });
  const provider = findElement(tree, NextIntlClientProvider);
  if (!provider) throw new Error(`root layout renders no NextIntlClientProvider for ${locale}`);
  const implicit = provider.props.messages === undefined;
  const messages = implicit ? await effectiveMessages(locale) : (provider.props.messages as Messages);
  return { boundaries: [{ layout: "root", messages }], provider, implicit };
}

/** Layout files below the root that name a provider. */
function nestedProviderLayouts(routes: RouteCase[]): string[] {
  const layouts = [...new Set(routes.flatMap((r) => r.chain))].filter((id) => id !== "root");
  return layouts.filter((id) => {
    const file = ["tsx", "jsx", "ts", "js"].map((ext) => join(LOCALE_DIR, id, `layout.${ext}`)).find((f) => existsSync(f));
    return file !== undefined && /NextIntlClientProvider|LocaleProvider/.test(readFileSync(file, "utf8"));
  });
}

interface ContextRead {
  messages: Messages;
  locale: string;
  timeZone: string | undefined;
}

/** Renders the root provider with its resolved messages and a probe child, and reads the client context. */
function renderContext(provider: ReactElement<Record<string, unknown>>, locale: Locale, messages: Messages): ContextRead {
  let read: ContextRead | undefined;
  const Probe = () => {
    read = { messages: useMessages() as Messages, locale: useLocale(), timeZone: useTimeZone() };
    return null;
  };
  const { unmount } = render(cloneElement(provider, { locale, messages }, <Probe />));
  unmount();
  if (!read) throw new Error("the probe did not render");
  return read;
}

/** Reassembles two selections in the key order of their original catalogue. */
function mergeMessages(first: Messages, second: Messages, source: Messages): Messages {
  const out: Messages = {};
  for (const key of Object.keys(source)) {
    const left = first[key];
    const right = second[key];
    if (left !== undefined && right !== undefined && typeof left === "object" && left !== null && typeof right === "object" && right !== null) {
      out[key] = mergeMessages(left as Messages, right as Messages, source[key] as Messages);
    } else out[key] = left === undefined ? right : left;
  }
  return out;
}

/** Loads a production module without making its absence a Vitest collection error. */
function loadOptional(path: string): Record<string, unknown> | undefined {
  const base = join(APP_ROOT, path.replace(/^@\//, ""));
  const file = [base, `${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate));
  if (!file) return undefined;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require(file) as Record<string, unknown>;
}

/** Selects the root messages from the production contract when Green provides it. */
function selectRoot(messages: Messages): Messages {
  const module = loadOptional("@/i18n/namespaces");
  const map = module?.layoutNamespaces as Record<string, readonly string[]> | undefined;
  const select = module?.selectMessages as ((source: Messages, paths: readonly string[]) => Messages) | undefined;
  return select && map?.root ? select(messages, map.root) : messages;
}

const routes = discoverRoutes();

describe("Primary original providers", () => {
  it("lists every localized route entry with a layout chain of known layout ids", () => {
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.some((r) => r.kind === "page")).toBe(true);
    const used = new Set(routes.flatMap((r) => r.chain));
    for (const id of used) expect(LAYOUT_IDS as readonly string[]).toContain(id);
    expect([...used].sort()).toEqual([...LAYOUT_IDS].sort());
    expect(new Set(routes.map((r) => r.file)).size).toBe(routes.length);
  });

  it("puts a provider in each nested layout of the plan table", () => {
    expect(nestedProviderLayouts(routes).sort()).toEqual([
      "(index)", "(student)/settings", "(student)/student", "[...not-found]", "admin", "auth", "system", "teacher",
    ].sort());
  });

  it("applies the public overlay to vi only", async () => {
    const [en, vi_] = [await sourceMessages("en"), await sourceMessages("vi")];
    for (const ns of PUBLIC_NAMESPACES) {
      expect(en[ns]).toBeDefined();
      expect(vi_[ns]).toBeUndefined();
    }
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const source = await sourceMessages(locale);
      expect(Object.keys(effective).length).toBeGreaterThan(0);
      if (locale === "vi") for (const ns of PUBLIC_NAMESPACES) expect(effective[ns]).toEqual(en[ns]);
      else expect(JSON.stringify(effective)).toBe(JSON.stringify(source));
    }
  });

  it.each(LOCALES)("resolves explicit root messages from the real request result in %s", async (locale) => {
    const effective = await effectiveMessages(locale);
    const { boundaries, provider, implicit } = await originalChain(locale);
    expect(implicit).toBe(false);
    expect(boundaries).toHaveLength(1);
    expect(JSON.stringify(boundaries[0].messages)).toBe(JSON.stringify(selectRoot(effective)));
    expect(provider.props.timeZone).toBe("Asia/Bangkok");
  });

  it("requires explicit root messages", async () => {
    const { boundaries, provider } = await originalChain("en");
    const effective = await effectiveMessages("en");
    const namespaceMap = loadOptional("@/i18n/namespaces")?.layoutNamespaces as Record<string, readonly string[]> | undefined;
    const rootGroups = namespaceMap?.root ?? scanPrimaryApp().inventory().layouts.root.entry;
    const extraGroups = groupPaths(boundaries[0].messages, PRIMARY_SCAN_CONFIG.twoSegment).filter((group) => !rootGroups.includes(group));
    expect(extraGroups, `implicit full inheritance sends extra groups: ${extraGroups.join(", ")}`).toEqual([]);
    const props = mutateProps(provider.props);
    expect(props.messages).toBeDefined();
    expect(props.messages).toEqual(selectRoot(effective));
    const changed = mutateProps(provider.props);
    expect(changed).toEqual(provider.props);
  });

  it("reconstructs the locale", async () => {
    const namespaceModule = loadOptional("@/i18n/namespaces");
    const map = namespaceModule?.layoutNamespaces as Record<string, readonly string[]> | undefined;
    const select = namespaceModule?.selectMessages as ((messages: Messages, paths: readonly string[]) => Messages) | undefined;
    expect(typeof select).toBe("function");
    for (const locale of LOCALES) {
      const source = await sourceMessages(locale);
      const effective = await effectiveMessages(locale);
      for (const id of LAYOUT_IDS) {
        const paths = map?.[id];
        expect(paths).toBeDefined();
        const sourcePart = select ? select(source, paths ?? []) : undefined;
        const sourceRest = select ? select(source, groupPaths(source, PRIMARY_SCAN_CONFIG.twoSegment).filter((path) => !paths?.includes(path))) : undefined;
        const selectedPart = select ? mutateTree("partition", select(effective, paths ?? [])) : undefined;
        const effectiveRest = select ? select(effective, groupPaths(effective, PRIMARY_SCAN_CONFIG.twoSegment).filter((path) => !paths?.includes(path))) : undefined;
        expect(JSON.stringify(sourcePart && sourceRest ? mergeMessages(sourcePart, sourceRest, source) : undefined)).toBe(JSON.stringify(source));
        expect(JSON.stringify(selectedPart && effectiveRest ? mergeMessages(selectedPart, effectiveRest, effective) : undefined)).toBe(JSON.stringify(effective));
      }
      if (locale === "vi") expect(Object.keys(effective)).toEqual(expect.arrayContaining([...PUBLIC_NAMESPACES]));
      expect(Object.keys(source).length).toBeGreaterThan(0);
    }
  });

  it.each(LOCALES)("renders the root selection with a full-catalogue control in %s", async (locale) => {
    const effective = await effectiveMessages(locale);
    const { boundaries, provider } = await originalChain(locale);
    const context = renderContext(provider, locale, boundaries[0].messages);
    const fullControl = renderContext(provider, locale, effective);
    expect(Object.keys(context.messages).length).toBeGreaterThan(0);
    expect(JSON.stringify(context.messages)).toBe(JSON.stringify(selectRoot(effective)));
    expect(JSON.stringify(fullControl.messages)).toBe(JSON.stringify(effective));
    expect(context.locale).toBe(locale);
    expect(context.timeZone).toBe("Asia/Bangkok");
  });
});

const CAPTURE_DIR = process.env.I18N_CAPTURE_DIR;

if (CAPTURE_DIR) {
  it("writes the Primary provider capture", async () => {
    const objects: Messages[] = [];
    const byJson = new Map<string, number>();
    const intern = (value: Messages): number => {
      const json = JSON.stringify(value);
      let id = byJson.get(json);
      if (id === undefined) {
        id = objects.length;
        objects.push(value);
        byJson.set(json, id);
      }
      return id;
    };
    const effective: Record<string, number> = {};
    const source: Record<string, number> = {};
    const rows: { locale: string; file: string; route: string; kind: string; layout: string; chain: string[]; implicit: boolean; boundaries: { layout: string; messages: number }[] }[] = [];
    for (const locale of LOCALES) {
      effective[locale] = intern(await effectiveMessages(locale));
      source[locale] = intern(await sourceMessages(locale));
      const { boundaries, implicit } = await originalChain(locale);
      for (const r of routes) {
        rows.push({ locale, file: r.file, route: r.route, kind: r.kind, layout: r.chain[r.chain.length - 1], chain: r.chain, implicit, boundaries: boundaries.map((b) => ({ layout: b.layout, messages: intern(b.messages) })) });
      }
    }
    mkdirSync(CAPTURE_DIR, { recursive: true });
    const revision = execSync("git rev-parse HEAD", { cwd: APP_ROOT }).toString().trim();
    writeFileSync(join(CAPTURE_DIR, "captured-primary.json"), `${JSON.stringify({ app: "primary", revision, layouts: LAYOUT_IDS, locales: LOCALES, effective, source, objects, rows })}\n`);
    expect(rows.length).toBe(routes.length * LOCALES.length);
  }, 300_000);
}
