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
import { cloneElement, createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NextIntlClientProvider, useLocale, useMessages, useTimeZone, useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { APP_ROOT, PRIMARY_SCAN_CONFIG, groupPaths, scanPrimaryApp } from "../../test-support/i18n-namespaces/scan";
import { chainFaults, mutateConflictAddition, mutateDiagnostic, mutateGaps, mutateProps, mutateTree } from "../../test-support/i18n-namespaces/mutation-fixtures";

const REQUEST_STATE = vi.hoisted(() => ({ locale: "en" }));
const SERVER_PROBE = vi.hoisted(() => ({
  locale: "en",
  messages: {} as Record<string, unknown>,
  errors: [] as string[],
}));
const APP_LAYOUT_STATE = vi.hoisted(() => ({
  locale: "en",
  user: null as Record<string, unknown> | null,
}));
const GAME_HOST_STATE = vi.hoisted(() => ({
  game: {
    id: "fixture-game",
    icon: "fixture",
    manifest: {},
    load: async () => ({}),
  },
  rpg: {
    state: { credit: 0, inventory: [] },
    newlyUnlockedCosmetics: [{ id: "fixture-cosmetic" }],
    pendingCosmeticId: null,
    failureMessage: null,
    retry: async () => undefined,
    equip: async () => undefined,
    beginSession: () => undefined,
    refreshAfterSavedCompletion: async () => undefined,
  },
}));

vi.mock("next-intl/server", () => ({
  getRequestConfig: (create: unknown) => create,
  getLocale: async () => APP_LAYOUT_STATE.locale,
  getTranslations: vi.fn(async (arg?: string | { locale?: string; namespace?: string }) => {
    const { createTranslator } = await import("use-intl/core");
    const namespace = typeof arg === "string" ? arg : arg?.namespace;
    return createTranslator({
      locale: (typeof arg === "string" ? SERVER_PROBE.locale : arg?.locale) ?? SERVER_PROBE.locale,
      messages: SERVER_PROBE.messages as never,
      namespace: namespace as never,
      timeZone: "Asia/Bangkok",
      onError: (error) => SERVER_PROBE.errors.push(`${error.code}: ${error.message}`),
    });
  }),
  getMessages: async () => {
    const { default: config } = await import("@/i18n/request") as { default: RequestConfigFn };
    return (await config({ requestLocale: Promise.resolve(REQUEST_STATE.locale) })).messages;
  },
}));
vi.mock("@/lib/session", () => ({
  getCurrentUser: async () => APP_LAYOUT_STATE.user,
  currentUser: async () => APP_LAYOUT_STATE.user,
}));
vi.mock("@/lib/layout-guard", () => ({
  assertLayoutRole: async () => undefined,
}));
vi.mock("@/server/utils/school-admin-rows", () => ({
  withSchoolAdminRows: async (user: unknown) => user,
}));
vi.mock("@/lib/games/catalog", () => ({
  gameFor: () => GAME_HOST_STATE.game,
  practiceLocaleOf: (locale: string) => locale,
}));
vi.mock("@/lib/games/answer-audio", () => ({
  offersAnswerAudio: () => false,
  answerAudioControllerOf: () => ({}),
  fetchAnswerAudio: async () => null,
}));
vi.mock("@reading-advantage/game-cartridges-3d", () => ({
  hostStrings: {},
  missingItems: () => null,
}));
vi.mock("@reading-advantage/advantage-play-kit/react", () => ({
  useStudentChallengeRun: () => ({ launch: null, failureMessage: null, retry: vi.fn() }),
  useStudentRpg: () => GAME_HOST_STATE.rpg,
}));
vi.mock("@reading-advantage/advantage-play-kit-3d/react", () => ({
  StoryGameHost: ({ onPhase }: { onPhase: (phase: "results") => void }) => (
    <button type="button" onClick={() => onPhase("results")}>finish fixture game</button>
  ),
}));
vi.mock("@reading-advantage/advantage-play-kit/presentation", () => ({
  RpgRewardDisclosure: ({ labels }: { labels: unknown }) => <output>reward disclosure {JSON.stringify(labels)}</output>,
  RpgUnlockNotice: ({ labels }: { labels: unknown }) => <output>unlock notice {JSON.stringify(labels)}</output>,
}));
vi.mock("@/actions/article", () => ({
  getLessonSummaryData: async () => ({ data: { totalXp: 12, quizScores: { mcqScore: 2, saqScore: 1 } } }),
}));
vi.mock("@/components/avatar/portrait-canvas", () => ({
  AvatarPortrait: ({ alt }: { alt: string }) => <div role="img" aria-label={alt} />,
}));
vi.mock("@/components/student-login/code-sign-in", () => ({ CodeSignIn: () => <div>class code form</div> }));
vi.mock("@/components/student-login/password-sign-in", () => ({ PasswordSignIn: () => <div>password form</div> }));
vi.mock("@/components/school/school-detail", () => ({ SchoolDetail: () => null }));
vi.mock("@/components/school/create-school-card", () => ({ CreateSchoolCard: () => <div>create school card</div> }));
vi.mock("@/components/school/school-form", () => ({ SchoolForm: () => null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "--font-test", className: "font-test" }) }));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("next/font/google", () => {
  const font = () => ({ variable: "--font-test", className: "font-test" });
  return { Cabin_Sketch: font, Inter: font, Noto_Sans_Thai: font, Quicksand: font };
});
vi.mock("@/components/providers/session-provider", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) =>
    createElement("a", { href, ...props }, children),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/student/lesson/fixture",
}));
vi.mock("@/actions/flashcard", () => ({ getLessonOrderingWords: vi.fn(async () => []) }));
vi.mock("@/actions/practice", () => ({ getFlashcardDeckId: vi.fn(async () => ({ success: false, error: "No deck" })) }));
vi.mock("@/actions/user", () => ({ updateUserActivity: vi.fn(async () => undefined) }));
vi.mock("@reading-advantage/auth-client", () => ({
  useAuth: () => ({ user: null, refresh: vi.fn(), logout: vi.fn(async () => undefined) }),
}));
vi.mock("@/components/providers/theme-provider", () => ({ ThemeProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/providers/query-provider", () => ({ default: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));
vi.mock("nuqs/adapters/next/app", () => ({ NuqsAdapter: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/hooks/use-layout", () => ({ LayoutProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock("@/components/rpg/hud", () => ({ StudentHud: () => null }));

import requestConfig from "@/i18n/request";
import { PUBLIC_NAMESPACES } from "@/i18n/public-fallback";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { mergeMessages as productionMergeMessages } from "@/components/providers/namespace-messages";
import { PreviewBanner } from "@/components/student/preview-banner";
import { PreviewNotice } from "@/components/student/preview-notice";
import { StudentViewProvider } from "@/components/student/student-view-provider";
import { ChibiIntroGate } from "@/components/student/chibi-intro-gate";
import { HelpPanel } from "@/components/help/help-panel";
import { UserAccountNav } from "@/components/nav/user-account-nav";
import AppLayout from "@/components/shared/app-layout";
import { GameHost } from "@/components/games/game-host";
import { AvatarPicker } from "@/components/avatar/avatar-picker";
import { AvatarShop } from "@/components/avatar/avatar-shop";
import TaskLessonSummary from "@/components/lesson/task/task-lesson-summary";
import WordsOrderingPage from "@/components/practice/order-words-page";
import CEFREntry from "@/components/dashboard/user-level-indicator";
import { OrderWordGame } from "@/components/lesson/games/lesson-sentence-order-word";
import StudentError from "@/app/[locale]/(student)/error";
import NotFound from "@/app/[locale]/not-found";
import RootLayout from "@/app/[locale]/layout";
import StudentPageLayout from "@/app/[locale]/(student)/student/layout";
import { StudentSignIn } from "@/components/student-login/student-sign-in";
import SchoolProfileSettings from "@/components/school/school-profile-settings";

const LOCALE_DIR = join(APP_ROOT, "app/[locale]");
const LOCALES = ["en", "th", "cn", "tw", "vi"] as const;
type Locale = (typeof LOCALES)[number];

const PRIMARY_RECORDED_GAPS = {
  "en": ["SentencesPage.orderWordGame.backToMenu", "SentencesPage.orderWordGame.playAgain"],
  "th": ["SentencesPage.orderWordGame.backToMenu", "SentencesPage.orderWordGame.playAgain"],
  "cn": ["SentencesPage.orderWordGame.backToMenu", "SentencesPage.orderWordGame.playAgain"],
  "tw": ["SentencesPage.orderWordGame.backToMenu", "SentencesPage.orderWordGame.playAgain"],
  "vi": ["SentencesPage.orderWordGame.backToMenu", "SentencesPage.orderWordGame.playAgain"]
} as const;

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
  locale: string;
  timeZone: string | undefined;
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
  return { boundaries: [{ layout: "root", messages, locale, timeZone: provider.props.timeZone as string | undefined }], provider, implicit };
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
  renderedText?: string;
}

/** Captures one real messages boundary and its rendered provider context per route layout. */
async function splitRouteBoundaries(locale: Locale, chain: string[]): Promise<Boundary[]> {
  const contexts = new Map<string, ContextRead>();
  const additions = new Map<string, Messages>();
  const ContextProbe = ({ layout }: { layout: string }) => {
    contexts.set(layout, { messages: useMessages() as Messages, locale: useLocale(), timeZone: useTimeZone() });
    return null;
  };
  let children: ReactNode = <ContextProbe layout={chain[chain.length - 1]!} />;
  for (const layout of chain.slice(1).reverse()) {
    const element = await LocaleProvider({
      layout: layout as Exclude<(typeof LAYOUT_IDS)[number], "root">,
      children: <><ContextProbe layout={layout} />{children}</>,
    }) as ReactElement<Record<string, unknown>>;
    additions.set(layout, element.props.messages as Messages);
    children = element;
  }
  REQUEST_STATE.locale = locale;
  const rootTree = await RootLayout({
    children: <><ContextProbe layout="root" />{children}</>,
    params: Promise.resolve({ locale }),
  });
  const rootProvider = findElement(rootTree, NextIntlClientProvider);
  if (!rootProvider) throw new Error(`root layout renders no provider for ${locale}`);
  additions.set("root", rootProvider.props.messages as Messages);
  const { unmount } = render(cloneElement(rootProvider, { locale }, <><ContextProbe layout="root" />{children}</>));
  unmount();
  return chain.map((layout) => {
    const context = contexts.get(layout);
    const messages = additions.get(layout);
    if (!context || !messages) throw new Error(`missing captured provider boundary for ${locale} ${layout}`);
    return { layout, messages, locale: context.locale, timeZone: context.timeZone };
  });
}

/** Reads the contexts exposed by the deepest provider in a real layout chain. */
async function renderSplitRoute(
  locale: Locale,
  chain: string[],
  Consumer?: () => ReactNode,
  onError?: (error: string) => void,
): Promise<ContextRead> {
  REQUEST_STATE.locale = locale;
  let read: ContextRead | undefined;
  const Probe = () => {
    read = { messages: useMessages() as Messages, locale: useLocale(), timeZone: useTimeZone() };
    return Consumer ? <Consumer /> : null;
  };
  let children: ReactNode = <Probe />;
  for (const layout of chain.slice(1).reverse()) {
    children = await LocaleProvider({ layout: layout as Exclude<(typeof LAYOUT_IDS)[number], "root">, children });
  }
  REQUEST_STATE.locale = locale;
  const rootTree = await RootLayout({ children: null, params: Promise.resolve({ locale }) });
  const rootProvider = findElement(rootTree, NextIntlClientProvider);
  if (!rootProvider) throw new Error(`root layout renders no provider for ${locale}`);
  const { container, unmount } = render(cloneElement(rootProvider, {
    locale,
    onError: (error: { code: string; message: string }) => onError?.(`${error.code}: ${error.message}`),
  }, children));
  const renderedText = document.body.textContent ?? container.textContent ?? "";
  unmount();
  if (!read) throw new Error(`deepest provider did not render for ${locale}`);
  return { ...read, renderedText };
}

/** Renders the root provider with its resolved messages and a probe child, and reads the client context. */
function renderContext(provider: ReactElement<Record<string, unknown>>, locale: Locale, messages: Messages, Consumer?: () => ReactNode, onError?: (error: string) => void): ContextRead {
  let read: ContextRead | undefined;
  const Probe = () => {
    read = { messages: useMessages() as Messages, locale: useLocale(), timeZone: useTimeZone() };
    return null;
  };
  const { container, unmount } = render(cloneElement(provider, { locale, messages, onError: (error: { code: string; message: string }) => onError?.(`${error.code}: ${error.message}`) }, <><Probe />{Consumer ? <Consumer /> : null}</>));
  const renderedText = document.body.textContent ?? container.textContent ?? "";
  unmount();
  if (!read) throw new Error("the probe did not render");
  return { ...read, renderedText };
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

  it("rejects conflicting leaves", () => {
    const parent = { PublicSite: { title: "parent", description: "parent sibling" } };
    const addition = mutateConflictAddition(parent, { PublicSite: { title: "child", footer: "child sibling" } });
    expect(() => productionMergeMessages(parent, addition as Parameters<typeof productionMergeMessages>[1])).toThrow("PublicSite.title");
    expect(parent.PublicSite).toEqual({ title: "parent", description: "parent sibling" });
    expect(addition.PublicSite).toEqual(expect.objectContaining({ footer: "child sibling" }));
    const merged = productionMergeMessages(
      { PublicSite: { title: "parent", description: "parent sibling" } },
      { PublicSite: { footer: "child sibling" } },
    );
    expect(merged.PublicSite).toEqual({ title: "parent", description: "parent sibling", footer: "child sibling" });
  });

  it("matches the exact route subset", async () => {
    const inventory = scanPrimaryApp().inventory();
    expect(routes.length).toBeGreaterThan(0);
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const full = renderContext((await originalChain(locale)).provider, locale, effective);
      for (const route of routes) {
        const required = [...new Set(route.chain.flatMap((id) => inventory.layouts[id]?.entry ?? []))];
        const selector = loadOptional("@/i18n/namespaces")?.selectMessages as
          ((messages: Messages, paths: readonly string[]) => Messages) | undefined;
        if (!selector) throw new Error(`locale ${locale}, route ${route.route}: selector is unavailable`);
        const routeExpected = selector(effective, required);
        const actual = await renderSplitRoute(locale, route.chain);
        const [extraPath, changedZone] = chainFaults({ ...actual, timeZone: actual.timeZone ?? "" });
        expect(Object.keys(routeExpected).length, `locale ${locale}, route ${route.route} has an empty expected selection`).toBeGreaterThan(0);
        expect(sameTreeKeys(extraPath.messages, routeExpected), `locale ${locale}, route ${route.route} has an unexpected path`).toBe(true);
        expect(JSON.stringify(orderLikeCatalogue(effective, extraPath.messages)), `locale ${locale}, route ${route.route} differs in values`).toBe(JSON.stringify(orderLikeCatalogue(effective, routeExpected)));
        expect(actual.locale, `locale ${locale}, route ${route.route} differs from control`).toBe(full.locale);
        expect(actual.timeZone, `locale ${locale}, route ${route.route} differs from control`).toBe(full.timeZone);
        expect(changedZone.timeZone, `locale ${locale}, route ${route.route} time-zone mutation was not detected`).toBe(full.timeZone);
      }
    }
  }, 300_000);

  it("matches the full catalogue", async () => {
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      const control = renderContext(provider, locale, effective);
      expect(Object.keys(control.messages).length, `locale ${locale} full control is empty`).toBeGreaterThan(0);
      expect(JSON.stringify(mutateTree("control", control.messages))).toBe(JSON.stringify(effective));
      expect(control.locale).toBe(locale);
      expect(control.timeZone).toBe("Asia/Bangkok");
    }
  });

  it("keeps English public labels", async () => {
    const sourceVi = await sourceMessages("vi");
    const effectiveVi = await effectiveMessages("vi");
    expect(PUBLIC_NAMESPACES.length).toBeGreaterThan(0);
    for (const namespace of PUBLIC_NAMESPACES) {
      expect(sourceVi[namespace]).toBeUndefined();
      expect(effectiveVi[namespace]).toEqual((await sourceMessages("en"))[namespace]);
    }
    const changed = mutateTree("fallback", effectiveVi, Object.fromEntries(PUBLIC_NAMESPACES.map((name) => [name, effectiveVi[name]])));
    expect(changed).toEqual(effectiveVi);
  });

  it("renders inherited errors", async () => {
    const route = routes.find((candidate) => candidate.route === "student/home" && candidate.kind === "page");
    expect(route).toBeDefined();
    const actual = await renderSplitRoute("en", route!.chain);
    const expectedError = (await effectiveMessages("en")).Error;
    const merged = mutateTree("merge", actual.messages);
    expect(Object.keys(actual.messages).length).toBeGreaterThan(0);
    expect(actual.messages.Error).toBeDefined();
    expect(merged.Error).toEqual(expectedError);
  });

  it("resolves raw rewards", async () => {
    const route = routes.find((candidate) => candidate.route === "student/games/story" && candidate.kind === "page");
    expect(route).toBeDefined();
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const split = await renderSplitRoute(locale, route!.chain);
      const splitMessages = mutateTree("raw", split.messages);
      let splitRaw: unknown;
      let controlRaw: unknown;
      const SplitRawConsumer = () => {
        const tRoot = useTranslations();
        splitRaw = tRoot.raw("RpgRewards");
        return null;
      };
      const ControlRawConsumer = () => {
        const tRoot = useTranslations();
        controlRaw = tRoot.raw("RpgRewards");
        return null;
      };
      const { unmount: splitUnmount } = render(
        <NextIntlClientProvider locale={locale} messages={splitMessages} timeZone="Asia/Bangkok"><SplitRawConsumer /></NextIntlClientProvider>,
      );
      splitUnmount();
      renderContext((await originalChain(locale)).provider, locale, effective, ControlRawConsumer);
      expect(splitRaw, `locale ${locale}: raw consumer differs from full control`).toEqual(controlRaw);
      expect(split.messages.RpgRewards, `locale ${locale}: split raw game rewards are absent`).toBeDefined();
    }
  });

  it("renders scoped and dynamic consumers in the route chain", async () => {
    const route = routes.find((candidate) => candidate.route === "student/lesson/[id]" && candidate.kind === "page");
    expect(route).toBeDefined();
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const control = renderContext((await originalChain(locale)).provider, locale, effective);
      const split = await renderSplitRoute(locale, route!.chain);
      const splitReads: unknown[] = [];
      const controlReads: unknown[] = [];
      const Consumer = () => {
        const scoped = useTranslations("StudentGames");
        const dynamicScope = "LessonCloze";
        const dynamic = useTranslations(dynamicScope);
        splitReads.push(scoped.raw("challengePanel"), dynamic.raw("common.min"));
        return null;
      };
      await renderSplitRoute(locale, route!.chain, Consumer);
      const ControlConsumer = () => {
        const scoped = useTranslations("StudentGames");
        const dynamicScope = "LessonCloze";
        const dynamic = useTranslations(dynamicScope);
        controlReads.push(scoped.raw("challengePanel"), dynamic.raw("common.min"));
        return null;
      };
      const { unmount } = render(
        <NextIntlClientProvider locale={locale} messages={control.messages} timeZone={control.timeZone}>
          <ControlConsumer />
        </NextIntlClientProvider>,
      );
      unmount();
      expect(split.messages.StudentGames).toEqual(control.messages.StudentGames);
      expect(splitReads).toEqual(controlReads);
    }
  });

  it("checks every client hook site and finite branch against each route control", async () => {
    const inventory = scanPrimaryApp().inventory();
    const clientSites = inventory.sites.filter((site) =>
      site.cls !== "server" &&
      site.cls !== "unresolved" &&
      site.method !== "factory" &&
      !site.unreachable &&
      ((site.clientRoutes?.length ?? 0) > 0 ||
        (site.clientLayouts?.length ?? 0) > 0 ||
        routes.some((route) => route.file === site.file)),
    );
    const probeSites = clientSites.filter((site) => site.paths.length > 0);
    expect(clientSites.length).toBeGreaterThan(0);
    expect(probeSites.length, "every reachable client hook site needs finite probe paths").toBe(clientSites.length);

    const byRoute = new Map<string, { route: RouteCase; probes: { site: typeof probeSites[number]; path: string }[] }>();
    let branchCount = 0;
    for (const site of probeSites) {
      const directRoutes = routes.filter((candidate) => candidate.file === site.file);
      const names = site.clientRoutes ?? [];
      const resolvedRoutes = names.flatMap((name) => {
        const match = /^(.*) \(([^)]+)\)$/.exec(name);
        if (!match) throw new Error(`invalid inventory route ${name} for client site ${site.id}`);
        const route = routes.find((candidate) => candidate.route === match[1] && candidate.kind === match[2]);
        if (!route) throw new Error(`inventory route ${name} does not resolve for client site ${site.id}`);
        return [route];
      });
      const siteRoutes = resolvedRoutes.length > 0 ? resolvedRoutes : directRoutes;
      expect(siteRoutes.length, `client site ${site.id} has no inventory route`).toBeGreaterThan(0);
      for (const route of siteRoutes) {
        for (const path of site.paths) {
          branchCount += 1;
          const row = byRoute.get(route.file) ?? { route, probes: [] };
          row.probes.push({ site, path });
          byRoute.set(route.file, row);
        }
      }
    }
    expect(branchCount).toBeGreaterThan(0);

    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      for (const { route, probes } of byRoute.values()) {
        const splitErrors: string[] = [];
        const controlErrors: string[] = [];
        const splitValues: { site: string; path: string; text: string }[] = [];
        const controlValues: { site: string; path: string; text: string }[] = [];
        const makeConsumer = (target: typeof splitValues) => {
          const ProbeConsumer = () => (
            <>
              {probes.map(({ site, path }) => (
                <InventoryHookProbe
                  key={`${site.id}:${path}`}
                  site={site}
                  path={path}
                  messages={effective}
                  target={target}
                />
              ))}
            </>
          );
          ProbeConsumer.displayName = "InventoryProbeConsumer";
          return ProbeConsumer;
        };
        const split = await renderSplitRoute(locale, route.chain, makeConsumer(splitValues), (error) => splitErrors.push(error));
        renderContext(provider, locale, effective, makeConsumer(controlValues), (error) => controlErrors.push(error));
        expect(splitValues, `locale ${locale}, route ${route.route}: hook text differs from control`).toEqual(controlValues);
        expect(splitErrors, `locale ${locale}, route ${route.route}: hook errors differ from control`).toEqual(controlErrors);
        expect((split.renderedText ?? "").length, `locale ${locale}, route ${route.route}: probe output is empty`).toBeGreaterThan(0);
      }
    }
  }, 300_000);

  it("checks every inventory server getTranslations path against split and full controls", async () => {
    const inventory = scanPrimaryApp().inventory();
    const selector = loadOptional("@/i18n/namespaces")?.selectMessages as
      ((messages: Messages, paths: readonly string[]) => Messages) | undefined;
    if (!selector) throw new Error("selectMessages is unavailable for server probes");
    const serverSites = inventory.sites.filter((site) =>
      site.cls === "server" && site.factory === "get" && site.paths.length > 0 && !site.unreachable,
    );
    const probeSites = serverSites.filter((site) => site.paths.length > 0);
    expect(serverSites.length).toBeGreaterThan(0);
    expect(probeSites.length, "finite server paths must not be omitted").toBe(serverSites.length);

    let branchCount = 0;
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      for (const site of probeSites) {
      for (const path of site.paths) {
        branchCount += 1;
        const selected = selector(effective, site.prefixes);
        const split = await runServerProbe(locale, selected, site, path, effective);
        const control = await runServerProbe(locale, effective, site, path, effective);
        expect(split.text, `${locale} server ${site.id} ${path} differs from route control`).toBe(control.text);
        expect(split.errors, `${locale} server ${site.id} ${path} errors differ from route control`).toEqual(control.errors);
      }
      }
    }
    expect(branchCount).toBeGreaterThan(0);
  }, 300_000);

  it("renders shared, exceptional, preview, and sibling consumers against the full control", async () => {
    const sentence = {
      id: "fixture-sentence",
      articleId: "fixture-article",
      articleTitle: "Fixture",
      sentence: "A short sentence.",
      correctOrder: ["A", "short", "sentence."],
      words: [{ id: "word-1", text: "A" }, { id: "word-2", text: "short" }, { id: "word-3", text: "sentence." }],
      difficulty: "easy" as const,
    };
    const cases: { route: string; consumer: () => ReactNode }[] = [
      { route: "student/home", consumer: () => createElement(PreviewBanner, { exitHref: "/" }) },
      {
        route: "student/reports",
        consumer: () => createElement(PreviewNotice, { titleKey: "emptyTitle", lineKey: "emptyReports" }),
      },
      {
        route: "student/reports",
        consumer: () => createElement(CEFREntry, { currentLevel: "A1", audience: "teacher" }),
      },
      {
        route: "student/lesson/[id]",
        consumer: () => createElement(OrderWordGame, { source: "lesson", articleId: "fixture-article" }),
      },
      {
        route: "student/sentences",
        consumer: () => (
          <StudentViewProvider mode="preview">
            <OrderWordGame source="deck" deckId="fixture-deck" sentences={[sentence]} />
          </StudentViewProvider>
        ),
      },
      {
        route: "student/home",
        consumer: () => createElement(HelpPanel, {
          open: true,
          onOpenChange: () => undefined,
          pathname: "/",
          audience: "student",
          record: false,
        }),
      },
      {
        route: "student/home",
        consumer: () => createElement(StudentError, { error: new Error("fixture"), reset: () => undefined }),
      },
      { route: "/", consumer: () => createElement(NotFound, {}) },
    ];
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      for (const scenario of cases) {
        const route = routes.find((candidate) => candidate.route === scenario.route && candidate.kind === "page");
        expect(route, `missing real consumer route ${scenario.route}`).toBeDefined();
        const splitErrors: string[] = [];
        const controlErrors: string[] = [];
        const split = await renderSplitRoute(locale, route!.chain, scenario.consumer, (error) => splitErrors.push(error));
        const control = renderContext(provider, locale, effective, scenario.consumer, (error) => controlErrors.push(error));
        expect(split.renderedText, `${locale} ${scenario.route} rendered no consumer output`).not.toBe("");
        expect(split.renderedText, `${locale} ${scenario.route} split output differs`).toBe(control.renderedText);
        expect(splitErrors, `${locale} ${scenario.route} missing-message errors differ`).toEqual(controlErrors);
      }
    }
  }, 300_000);

  it("renders the teacher HelpPanel through the student route chain", async () => {
    const route = routes.find((candidate) => candidate.route === "student/home" && candidate.kind === "page");
    expect(route).toBeDefined();
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      const consumer = () => createElement(HelpPanel, {
        open: true,
        onOpenChange: () => undefined,
        pathname: "/unmatched-help-route",
        audience: "teacher",
        record: false,
      });
      const splitErrors: string[] = [];
      const controlErrors: string[] = [];
      const split = await renderSplitRoute(locale, route!.chain, consumer, (error) => splitErrors.push(error));
      const control = renderContext(provider, locale, effective, consumer, (error) => controlErrors.push(error));
      const label = String(readMessagePath(effective, "Help.allVideos"));
      expect(split.renderedText, `${locale} teacher HelpPanel renders no translated links`).toContain(label);
      expect(split.renderedText).toBe(control.renderedText);
      expect(splitErrors).toEqual(controlErrors);
    }
  });

  it("renders the student CEFREntry audience through the reports route chain", async () => {
    const route = routes.find((candidate) => candidate.route === "student/reports" && candidate.kind === "page");
    expect(route).toBeDefined();
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      const consumer = () => createElement(CEFREntry, { currentLevel: "A1", audience: "student" });
      const splitErrors: string[] = [];
      const controlErrors: string[] = [];
      const split = await renderSplitRoute(locale, route!.chain, consumer, (error) => splitErrors.push(error));
      const control = renderContext(provider, locale, effective, consumer, (error) => controlErrors.push(error));
      const title = String(readMessagePath(effective, "Reports.level.yourlevel"));
      const description = String(readMessagePath(effective, "Reports.level.description.A1"));
      expect(split.renderedText).toContain(title);
      expect(split.renderedText).toContain(description);
      expect(split.renderedText).toBe(control.renderedText);
      expect(splitErrors).toEqual(controlErrors);
    }
  });

  it("renders ChibiIntroGate through the student route chain", async () => {
    const route = routes.find((candidate) => candidate.route === "student/home" && candidate.kind === "page");
    expect(route).toBeDefined();
    for (const locale of LOCALES) {
      window.localStorage.clear();
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      const consumer = () => createElement(ChibiIntroGate, null, <span>student content</span>);
      const splitErrors: string[] = [];
      const controlErrors: string[] = [];
      const split = await renderSplitRoute(locale, route!.chain, consumer, (error) => splitErrors.push(error));
      const control = renderContext(provider, locale, effective, consumer, (error) => controlErrors.push(error));
      const label = String(readMessagePath(effective, "ChibiIntro.skip"));
      expect(split.renderedText).toContain(label);
      expect(split.renderedText).toContain("student content");
      expect(split.renderedText).toBe(control.renderedText);
      expect(splitErrors).toEqual(controlErrors);
    }
  });

  it("renders translated UserAccountNav role branches after opening its menu", async () => {
    const route = routes.find((candidate) => candidate.route === "student/home" && candidate.kind === "page");
    expect(route).toBeDefined();
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      for (const role of ["STUDENT", "TEACHER", "ADMIN", "SYSTEM"] as const) {
        const user = {
          id: `fixture-${role.toLowerCase()}`,
          username: `fixture-${role.toLowerCase()}`,
          name: `Fixture ${role}`,
          role,
          schoolId: "fixture-school",
          xp: 0,
          level: 1,
          cefrLevel: "B1",
        } as never;
        const consumer = () => createElement(UserAccountNav, { user });
        const splitErrors: string[] = [];
        const controlErrors: string[] = [];
        const split = render(await splitRouteTree(locale, route!.chain, consumer, (error) => splitErrors.push(error)));
        const splitTrigger = split.container.querySelector(`button[aria-label="${String(readMessagePath(effective, "AppShell.accountMenu"))}"]`);
        expect(splitTrigger, `${locale} ${role} account menu trigger is missing`).not.toBeNull();
        fireEvent.pointerDown(splitTrigger!, { button: 0, ctrlKey: false });
        const splitMenus = document.body.querySelectorAll('[role="menu"]');
        const splitText = splitMenus[splitMenus.length - 1]?.textContent ?? "";
        const expectedPath = role === "STUDENT"
          ? "MainNav.usernav.studentDashboard"
          : role === "TEACHER"
            ? "MainNav.usernav.teacherDashboard"
            : role === "ADMIN"
              ? "MainNav.usernav.adminDashboard"
              : "MainNav.usernav.systemDashboard";
        expect(splitText, `${locale} ${role} menu lacks its translated destination`).toContain(String(readMessagePath(effective, expectedPath)));

        const control = render(cloneElement(provider, {
          locale,
          messages: effective,
          onError: (error: { code: string; message: string }) => controlErrors.push(`${error.code}: ${error.message}`),
        }, consumer()));
        const controlTrigger = control.container.querySelector(`button[aria-label="${String(readMessagePath(effective, "AppShell.accountMenu"))}"]`);
        expect(controlTrigger).not.toBeNull();
        fireEvent.pointerDown(controlTrigger!, { button: 0, ctrlKey: false });
        const controlMenus = document.body.querySelectorAll('[role="menu"]');
        expect(controlMenus[controlMenus.length - 1]?.textContent ?? "").toBe(splitText);
        expect(splitErrors).toEqual(controlErrors);
        control.unmount();
        split.unmount();
      }
    }
  }, 30_000);

  it("renders both AppLayout navigation areas through their route chains", async () => {
    const routesByArea = [
      { area: "student" as const, route: "student/home", role: "STUDENT" as const },
      { area: "teacher" as const, route: "teacher/dashboard", role: "TEACHER" as const },
    ];
    for (const locale of LOCALES) {
      APP_LAYOUT_STATE.locale = locale;
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      for (const item of routesByArea) {
        const route = routes.find((candidate) => candidate.route === item.route && candidate.kind === "page");
        expect(route, `${item.route} route is missing`).toBeDefined();
        APP_LAYOUT_STATE.user = {
          id: `fixture-${item.role.toLowerCase()}`,
          username: `fixture-${item.role.toLowerCase()}`,
          name: `Fixture ${item.role}`,
          role: item.role,
          schoolId: "fixture-school",
          xp: 0,
          level: 1,
          cefrLevel: "B1",
        };
        const tree = await AppLayout({
          children: <span>fixture page</span>,
          area: item.area,
        });
        const consumer = () => tree;
        const splitErrors: string[] = [];
        const controlErrors: string[] = [];
        const split = await renderSplitRoute(locale, route!.chain, consumer, (error) => splitErrors.push(error));
        const control = renderContext(provider, locale, effective, consumer, (error) => controlErrors.push(error));
        expect(split.renderedText, `${locale} ${item.area} AppLayout has no translated home tab`).toContain(
          String(readMessagePath(effective, "AppShell.tabs.home")),
        );
        expect(split.renderedText).toContain("fixture page");
        expect(split.renderedText).toBe(control.renderedText);
        expect(splitErrors).toEqual(controlErrors);
      }
    }
    APP_LAYOUT_STATE.user = null;
  });

  it("renders both real GameHost reward configurations through the game route chain", async () => {
    const route = routes.find((candidate) =>
      candidate.route === "student/games/apk/[cartridgeId]" && candidate.kind === "page",
    );
    expect(route).toBeDefined();
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      const consumer = () => createElement(GameHost, {
        gameId: "fixture-game",
        locale,
        ownerKey: "fixture-owner",
        input: {} as never,
        save: false,
      });
      const splitErrors: string[] = [];
      const controlErrors: string[] = [];
      const split = render(await splitRouteTree(locale, route!.chain, consumer, (error) => splitErrors.push(error)));
      await waitFor(() => expect(split.container.textContent).toContain("reward disclosure"));
      const splitRaw = split.container.textContent ?? "";
      expect(splitRaw).toContain(JSON.stringify(readMessagePath(effective, "RpgRewards")));
      fireEvent.click(split.container.querySelector("button")!);
      await waitFor(() => expect(split.container.textContent).toContain("unlock notice"));

      const control = render(cloneElement(provider, {
        locale,
        messages: effective,
        onError: (error: { code: string; message: string }) => controlErrors.push(`${error.code}: ${error.message}`),
      }, consumer()));
      await waitFor(() => expect(control.container.textContent).toContain("reward disclosure"));
      fireEvent.click(control.container.querySelector("button")!);
      await waitFor(() => expect(control.container.textContent).toContain("unlock notice"));
      expect(split.container.textContent).toBe(control.container.textContent);
      expect(splitErrors).toEqual(controlErrors);
      control.unmount();
      split.unmount();
    }
  });

  it("renders avatar and task preview branches through their route chains", async () => {
    const cases = [
      {
        route: "student/avatar",
        expected: "StudentView.notSaved",
        create: () => createElement(AvatarPicker, {
          initial: {
            classId: "ranger",
            tints: { skin: "tan", hair: "auburn", eyes: "green", cloth: "moss" },
            catalogVersion: "1.0.0",
            updatedAt: "2026-10-05T00:00:00.000Z",
          } as never,
        }),
        interact: async () => undefined,
      },
      {
        route: "student/avatar/shop",
        expected: "StudentView.notSaved",
        create: () => createElement(AvatarShop, {
          items: Array.from({ length: 13 }, (_, index) => ({
            id: `hat-${index}`,
            slot: "head",
            tier: 1,
            levelRequired: 1,
            price: 50,
            twoHanded: false,
            dyes: [],
            owned: false,
            ownedDyes: [],
            unlocked: true,
          })) as never,
          gp: 150,
          profile: {
            classId: "knight",
            tints: { skin: "fair", hair: "brown", eyes: "blue", cloth: "sky" },
            catalogVersion: "1.0.0",
            updatedAt: "2026-10-05T00:00:00.000Z",
          } as never,
          loadout: {},
        }),
        interact: async (container: HTMLElement) => {
          const button = [...container.querySelectorAll("button")].find((item) => item.textContent?.includes("Hat 3"));
          if (!button) throw new Error("AvatarShop has no Hat 3 option");
          fireEvent.click(button);
        },
      },
      {
        route: "student/lesson/[id]",
        expected: "Lesson.Summary.previewNote",
        create: () => createElement(TaskLessonSummary, {
          article: { id: "fixture-article", sentencsAndWordsForFlashcard: [] } as never,
          timerSpent: 60,
        }),
        interact: async () => undefined,
      },
    ];
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      for (const scenario of cases) {
        const route = routes.find((candidate) => candidate.route === scenario.route && candidate.kind === "page");
        expect(route, `${scenario.route} route is missing`).toBeDefined();
        const expected = String(readMessagePath(effective, scenario.expected));
        const createPreviewConsumer = () => (
          <StudentViewProvider mode="preview">{scenario.create()}</StudentViewProvider>
        );
        const splitErrors: string[] = [];
        const controlErrors: string[] = [];
        const split = render(await splitRouteTree(locale, route!.chain, createPreviewConsumer, (error) => splitErrors.push(error)));
        await scenario.interact(split.container);
        await waitFor(() => expect(split.container.textContent).toContain(expected));
        const control = render(cloneElement(provider, {
          locale,
          messages: effective,
          onError: (error: { code: string; message: string }) => controlErrors.push(`${error.code}: ${error.message}`),
        }, createPreviewConsumer()));
        await scenario.interact(control.container);
        await waitFor(() => expect(control.container.textContent).toContain(expected));
        expect(split.container.textContent).toBe(control.container.textContent);
        expect(splitErrors).toEqual(controlErrors);
        control.unmount();
        split.unmount();
      }
    }
  });

  it("renders the staff StudentPageLayout preview with TeacherStudents through its route chain", async () => {
    APP_LAYOUT_STATE.user = {
      id: "fixture-teacher",
      username: "fixture-teacher",
      name: "Fixture Teacher",
      role: "TEACHER",
      schoolId: "fixture-school",
      xp: 0,
      level: 1,
      cefrLevel: "B1",
    };
    for (const locale of LOCALES) {
      REQUEST_STATE.locale = locale;
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      const renderStudentLayoutContent = async () => {
        const layoutTree = await StudentPageLayout({
          children: createElement(CEFREntry, { currentLevel: "A1", audience: "teacher" }),
        });
        const appElement = findElement(layoutTree, AppLayout);
        expect(appElement, "StudentPageLayout does not render AppLayout").toBeDefined();
        return AppLayout(appElement!.props as Parameters<typeof AppLayout>[0]);
      };
      const splitErrors: string[] = [];
      const controlErrors: string[] = [];
      const splitApp = await renderStudentLayoutContent();
      const splitLayout = await LocaleProvider({ layout: "(student)/student", children: splitApp });
      const split = render(cloneElement(provider, {
        locale,
        onError: (error: { code: string; message: string }) => splitErrors.push(`${error.code}: ${error.message}`),
      }, splitLayout));
      const splitText = split.container.textContent ?? "";
      expect(splitText).toContain(String(readMessagePath(effective, "StudentView.bannerTitle")));
      expect(splitText).toContain(String(readMessagePath(effective, "TeacherStudents.studentLevel")).replace("{level}", "A1"));
      split.unmount();
      const controlApp = await renderStudentLayoutContent();
      const control = renderContext(provider, locale, effective, () => controlApp, (error) => controlErrors.push(error));
      const banner = String(readMessagePath(effective, "StudentView.bannerTitle"));
      const template = String(readMessagePath(effective, "TeacherStudents.studentLevel"));
      expect(splitText).toContain(banner);
      expect(splitText).toContain(template.replace("{level}", "A1"));
      expect(splitText).toBe(control.renderedText);
      expect(splitErrors).toEqual(controlErrors);
    }
    APP_LAYOUT_STATE.user = null;
  });

  it("renders sign-in and school-profile consumer branches through their route chains", async () => {
    const cases = [
      {
        route: "auth/signin",
        consumer: () => createElement(StudentSignIn),
        expected: "StudentSignIn.switch.usePassword",
        transition: (container: HTMLElement) => {
          const button = container.querySelector("button");
          if (!button) throw new Error("StudentSignIn password switch is missing");
          fireEvent.click(button);
        },
        after: "StudentSignIn.switch.useCode",
      },
      {
        route: "settings/school-profile",
        consumer: () => createElement(SchoolProfileSettings, { initialSchool: null }),
        expected: "Settings.schoolProfile.title",
        transition: () => undefined,
        after: "Settings.schoolProfile.title",
      },
    ];
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const { provider } = await originalChain(locale);
      for (const scenario of cases) {
        const route = routes.find((candidate) => candidate.route === scenario.route && candidate.kind === "page");
        expect(route, `${scenario.route} route is missing`).toBeDefined();
        const splitErrors: string[] = [];
        const controlErrors: string[] = [];
        const split = render(await splitRouteTree(locale, route!.chain, scenario.consumer, (error) => splitErrors.push(error)));
        const control = render(cloneElement(provider, {
          locale,
          messages: effective,
          onError: (error: { code: string; message: string }) => controlErrors.push(`${error.code}: ${error.message}`),
        }, scenario.consumer()));
        expect(split.container.textContent).toContain(String(readMessagePath(effective, scenario.expected)));
        scenario.transition(split.container);
        scenario.transition(control.container);
        await waitFor(() => expect(split.container.textContent).toContain(String(readMessagePath(effective, scenario.after))));
        await waitFor(() => expect(control.container.textContent).toContain(String(readMessagePath(effective, scenario.after))));
        expect(split.container.textContent).toBe(control.container.textContent);
        expect(splitErrors).toEqual(controlErrors);
        control.unmount();
        split.unmount();
      }
    }
  });

  it("renders a real server getTranslations consumer with the full locale catalogue", async () => {
    const inventory = scanPrimaryApp().inventory();
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const output = await runServerConsumer(locale, effective);
      for (const path of [
        "SentencesPage.orderWordGame.title",
        "SentencesPage.orderWordGame.description",
        "SentencesPage.orderWordGame.noDeck.message",
      ]) {
        const expected = readMessagePath(effective, path);
        expect(typeof expected, `${locale} server catalogue lacks ${path}`).toBe("string");
        expect(output, `${locale} server consumer omits ${path}`).toContain(expected as string);
      }
      expect(SERVER_PROBE.errors, `${locale} server consumer reports translation errors`).toEqual([]);
    }
    expect(inventory.sites.some((site) => site.file.endsWith("order-words-page.tsx") && site.cls === "server")).toBe(true);
  }, 30_000);

  it("keeps the real consumer stable across a sibling route transition", async () => {
    const sourceRoute = routes.find((candidate) => candidate.route === "student/home" && candidate.kind === "page");
    const targetRoute = routes.find((candidate) => candidate.route === "student/sentences" && candidate.kind === "page");
    expect(sourceRoute).toBeDefined();
    expect(targetRoute).toBeDefined();
    expect(sourceRoute!.chain).toEqual(targetRoute!.chain);
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const consumer = () => createElement(PreviewBanner, { exitHref: "/" });
      const view = render(await splitRouteTree(locale, sourceRoute!.chain, consumer));
      const initial = view.container.textContent ?? "";
      view.rerender(await splitRouteTree(locale, targetRoute!.chain, consumer));
      const transitioned = view.container.textContent ?? "";
      view.unmount();
      const control = renderContext((await originalChain(locale)).provider, locale, effective, consumer);
      expect(initial, `${locale} sibling start has no consumer output`).not.toBe("");
      expect(transitioned, `${locale} sibling transition changed consumer output`).toBe(control.renderedText);
      expect(transitioned).toBe(initial);
    }
  });

  it("wires every layout id from the plan table", () => {
    for (const id of LAYOUT_IDS.slice(1)) {
      const layoutPath = join(LOCALE_DIR, id, "layout.tsx");
      expect(existsSync(layoutPath), `layout file missing for ${id}`).toBe(true);
      const source = readFileSync(layoutPath, "utf8");
      expect(source, `layout does not pass expected id ${id}`).toContain(`layout="${id}"`);
    }
  });

  it("identifies the route and game branch", () => {
    const route = "student/lesson/[id]";
    const branch = "SentenceFlashcards";
    const missingMessages = { Lesson: { lesson: "Lesson" } };
    let diagnostic = "";
    try {
      const MissingBranchProbe = () => {
        const translate = useTranslations("SentenceFlashcards");
        return <span>{translate("title")}</span>;
      };
      render(<NextIntlClientProvider locale="en" messages={missingMessages} onError={(error) => { diagnostic = `${error.code}: ${error.message}`; }}><MissingBranchProbe /></NextIntlClientProvider>);
    } catch (error) {
      diagnostic = error instanceof Error ? error.message : String(error);
    }
    const changed = mutateDiagnostic(diagnostic, branch);
    expect(missingMessages).not.toHaveProperty(branch);
    expect(changed).toContain(route);
    expect(changed).toContain(branch);
  });

  it("matches the control on recorded locale gaps", async () => {
    const recorded = PRIMARY_RECORDED_GAPS;
    const effectiveGaps = mutateGaps(recorded);
    expect(Object.keys(recorded)).toEqual([...LOCALES]);
    const routeNames = ["student/lesson/[id]", "student/sentences"];
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const control = renderContext((await originalChain(locale)).provider, locale, effective);
      expect(recorded[locale]).toEqual([
        "SentencesPage.orderWordGame.backToMenu",
        "SentencesPage.orderWordGame.playAgain",
      ]);
      expect(effectiveGaps[locale].length).toBeGreaterThan(0);
      for (const path of effectiveGaps[locale]) {
        expect(hasMessagePath(effective, path), `${locale}: recorded gap ${path} is present`).toBe(false);
      }
      for (const routeName of routeNames) {
        const route = routes.find((candidate) => candidate.route === routeName && candidate.kind === "page");
        expect(route, `missing route ${routeName}`).toBeDefined();
        const split = await renderSplitRoute(locale, route!.chain);
        for (const path of effectiveGaps[locale]) {
          const controlProbe = renderGapProbe(locale, control.messages, path);
          const splitProbe = renderGapProbe(locale, split.messages, path);
          expect(splitProbe, `${locale} ${routeName}: gap probe ${path} differs from full control`).toEqual(controlProbe);
        }
      }
    }
  });
});

/** Builds the real root and nested providers for a route consumer. */
async function splitRouteTree(
  locale: Locale,
  chain: string[],
  Consumer: () => ReactNode,
  onError?: (error: string) => void,
): Promise<ReactElement> {
  REQUEST_STATE.locale = locale;
  let children: ReactNode = <Consumer />;
  for (const layout of chain.slice(1).reverse()) {
    children = await LocaleProvider({ layout: layout as Exclude<(typeof LAYOUT_IDS)[number], "root">, children });
  }
  const rootTree = await RootLayout({ children: null, params: Promise.resolve({ locale }) });
  const rootProvider = findElement(rootTree, NextIntlClientProvider);
  if (!rootProvider) throw new Error(`root layout renders no provider for ${locale}`);
  return cloneElement(rootProvider, {
    locale,
    onError: (error: { code: string; message: string }) => onError?.(`${error.code}: ${error.message}`),
  }, children);
}

/** Resolves a dotted path from a message catalogue. */
function readMessagePath(messages: Messages, path: string): unknown {
  let value: unknown = messages;
  for (const key of path.split(".")) {
    if (!value || typeof value !== "object" || !Object.prototype.hasOwnProperty.call(value, key)) return undefined;
    value = (value as Messages)[key];
  }
  return value;
}

type InventoryProbeSite = {
  id: string;
  file: string;
  line: number;
  cls: string;
  factory: string;
  method: string;
  origin: string;
  paths: string[];
  prefixes: string[];
  clientRoutes?: string[];
  clientLayouts?: string[];
  unreachable: boolean;
};

type InventoryProbeValue = { site: string; path: string; text: string };

/** Renders one scanner-derived hook path and records its value for split/control comparison. */
function InventoryHookProbe({
  site,
  path,
  messages,
  target,
}: {
  site: InventoryProbeSite;
  path: string;
  messages: Messages;
  target: InventoryProbeValue[];
}) {
  const parts = path.split(".");
  const key = parts.pop()!;
  const scope = site.origin === "unscoped" ? "" : parts.join(".");
  const translate = useTranslations(site.origin === "unscoped" ? undefined : scope) as unknown as {
    (key: string, values?: Record<string, unknown>): ReactNode;
    raw(key: string): unknown;
    rich(key: string, values?: Record<string, unknown>): ReactNode;
    markup(key: string, values?: Record<string, unknown>): string;
    has(key: string): boolean;
  };
  const args = icuArguments(messages, path);
  const rawValue = site.method === "raw"
    ? translate.raw(key)
    : site.method === "has"
      ? translate.has(key)
      : site.method === "rich"
        ? translate.rich(key, args)
        : site.method === "markup"
          ? translate.markup(key, args)
          : translate(key, args);
  const text = reactNodeText(rawValue);
  target.push({ site: site.id, path, text });
  return <span>{text}</span>;
}

/** Builds valid sample values for every named ICU argument in a catalogue message. */
function icuArguments(messages: Messages, path: string): Record<string, unknown> {
  const template = readMessagePath(messages, path);
  const args: Record<string, unknown> = {};
  for (const [, name, format] of String(typeof template === "string" ? template : "").matchAll(
    /\{\s*([A-Za-z_]\w*)\s*(?:,\s*(plural|selectordinal|number|date|time|select)\s*,)?/g,
  )) {
    args[name] = format === "plural" || format === "selectordinal" || format === "number"
      ? 2
      : format === "date" || format === "time"
        ? new Date("2026-12-15T00:00:00.000Z")
        : format === "select"
          ? "other"
          : "fixture";
  }
  const tagNames = [...String(typeof template === "string" ? template : "").matchAll(/<([A-Za-z_]\w*)>/g)].map((match) => match[1]);
  for (const tag of tagNames) args[tag] = (chunks: ReactNode) => <span>{chunks}</span>;
  return args;
}

/** Converts translated rich nodes and raw values into stable text for the assertion. */
function reactNodeText(value: unknown): string {
  if (value === null || value === undefined || typeof value === "boolean") return String(value ?? "");
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(reactNodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(value)) return reactNodeText(value.props.children);
  return JSON.stringify(value);
}

/** Runs the scanner-derived server call through the mocked next-intl request API. */
async function runServerProbe(
  locale: Locale,
  messages: Messages,
  site: InventoryProbeSite,
  path: string,
  catalogue: Messages,
): Promise<{ text: string; errors: string[] }> {
  SERVER_PROBE.locale = locale;
  SERVER_PROBE.messages = messages;
  SERVER_PROBE.errors.length = 0;
  const parts = path.split(".");
  const key = parts.pop()!;
  const namespace = site.origin === "unscoped" ? undefined : parts.join(".");
  const t = await getTranslations(namespace as never) as unknown as {
    (key: string, values?: Record<string, unknown>): ReactNode;
    raw(key: string): unknown;
    rich(key: string, values?: Record<string, unknown>): ReactNode;
    markup(key: string, values?: Record<string, unknown>): string;
    has(key: string): boolean;
  };
  const args = icuArguments(catalogue, path);
  const value = site.method === "raw"
    ? t.raw(key)
    : site.method === "has"
      ? t.has(key)
      : site.method === "rich"
        ? t.rich(key, args)
        : site.method === "markup"
          ? t.markup(key, args)
          : t(key, args);
  return { text: reactNodeText(value), errors: [...SERVER_PROBE.errors] };
}

/** Runs the real ordering page with the full server catalogue and records its translations. */
async function runServerConsumer(locale: Locale, messages: Messages): Promise<string> {
  SERVER_PROBE.locale = locale;
  SERVER_PROBE.messages = messages;
  SERVER_PROBE.errors.length = 0;
  const element = await WordsOrderingPage();
  const { container, unmount } = render(element);
  const text = container.textContent ?? "";
  unmount();
  return text;
}

/** Checks whether a dotted path exists in a message tree. */
function hasMessagePath(messages: Messages, path: string): boolean {
  let value: unknown = messages;
  for (const key of path.split(".")) {
    if (!value || typeof value !== "object" || !Object.prototype.hasOwnProperty.call(value, key)) return false;
    value = (value as Messages)[key];
  }
  return true;
}

/** Orders a selected tree by its source catalogue without changing values. */
function orderLikeCatalogue(catalogue: Messages, selected: Messages): Messages {
  const ordered: Messages = {};
  for (const [key, sourceValue] of Object.entries(catalogue)) {
    if (!Object.prototype.hasOwnProperty.call(selected, key)) continue;
    const value = selected[key];
    if (sourceValue && value && typeof sourceValue === "object" && typeof value === "object" && !Array.isArray(sourceValue) && !Array.isArray(value)) {
      ordered[key] = orderLikeCatalogue(sourceValue as Messages, value as Messages);
    } else ordered[key] = value;
  }
  return ordered;
}

/** Compares exact paths and values without depending on insertion order. */
function sameTreeKeys(actual: Messages, expected: Messages): boolean {
  if (Object.keys(actual).length !== Object.keys(expected).length) return false;
  for (const [key, value] of Object.entries(actual)) {
    if (!Object.prototype.hasOwnProperty.call(expected, key)) return false;
    const other = expected[key];
    if (value && other && typeof value === "object" && typeof other === "object" && !Array.isArray(value) && !Array.isArray(other)) {
      if (!sameTreeKeys(value as Messages, other as Messages)) return false;
    } else if (JSON.stringify(value) !== JSON.stringify(other)) return false;
  }
  return true;
}

/** Exercises one recorded missing translation against a real next-intl provider. */
function renderGapProbe(locale: Locale, messages: Messages, path: string): { errors: string[]; text: string } {
  const segments = path.split(".");
  const namespace = segments.slice(0, -1).join(".");
  const key = segments[segments.length - 1]!;
  const errors: string[] = [];
  const Probe = () => {
    const translate = useTranslations(namespace);
    return <span>{translate(key)}</span>;
  };
  const { container, unmount } = render(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Bangkok" onError={(error) => errors.push(`${error.code}: ${error.message}`)}>
      <Probe />
    </NextIntlClientProvider>,
  );
  const text = container.textContent ?? "";
  unmount();
  return { errors, text };
}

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
      const { implicit } = await originalChain(locale);
      for (const r of routes) {
        const boundaries = await splitRouteBoundaries(locale, r.chain);
        rows.push({ locale, file: r.file, route: r.route, kind: r.kind, layout: r.chain[r.chain.length - 1], chain: r.chain, implicit, boundaries: boundaries.map((b) => ({ layout: b.layout, messages: intern(b.messages) })) });
      }
    }
    mkdirSync(CAPTURE_DIR, { recursive: true });
    const revision = execSync("git rev-parse HEAD", { cwd: APP_ROOT }).toString().trim();
    writeFileSync(join(CAPTURE_DIR, "captured-primary.json"), `${JSON.stringify({ app: "primary", revision, layouts: LAYOUT_IDS, locales: LOCALES, effective, source, objects, rows })}\n`);
    expect(rows.length).toBe(routes.length * LOCALES.length);
  }, 300_000);
}
