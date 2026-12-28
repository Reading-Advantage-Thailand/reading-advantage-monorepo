/**
 * FR-4 provider harness for Reading (Task 1.3: the original providers and the full controls).
 *
 * The harness resolves the real async layout chain for each localized route and locale, awaits the real
 * `LocaleProvider`, and renders the real `NextIntlClientProvider` in jsdom. The control is the full effective
 * catalogue. Only the server request API is adapted: `getMessages` calls the real request config of `i18n.ts`.
 * Catalogues, client hooks and the provider stay real. `next/font/*` keeps the `next/jest` mock.
 * With `I18N_CAPTURE_DIR` set, the run also writes `captured-reading.json` for `$T/measure.mjs`.
 * Without it, the run writes no file.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { fireEvent, render } from "@testing-library/react";
import { NextIntlClientProvider, useLocale, useMessages, useTimeZone, useTranslations } from "next-intl";
import { chainFaults, mergeAdapter, mutateDiagnostic, mutateTree } from "../../test-support/i18n-namespaces/mutation-fixtures";
import { scanReadingApp } from "../../test-support/i18n-namespaces/scan";

jest.mock("next-intl", () => jest.requireActual("next-intl"));
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams("error=session_error"),
}));
jest.mock("next-intl/server", () => ({
  getRequestConfig: (create: unknown) => create,
  getMessages: async ({ locale }: { locale: string }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const config = require("@/i18n.ts").default as (p: { requestLocale: Promise<string> }) => Promise<{ messages: unknown }>;
    return (await config({ requestLocale: Promise.resolve(locale) })).messages;
  },
}));
jest.mock("@reading-advantage/auth-client", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => ({ login: jest.fn(), isLoading: false }),
}));
jest.mock("@/components/providers/trpc-provider", () => ({ TRPCProvider: ({ children }: { children: ReactNode }) => children }));
jest.mock("@/lib/auth-guard", () => ({ requireUser: jest.fn() }));

import RootLayout from "@/app/[locale]/layout";
import AppLayout from "@/components/shared/app-layout";
import { requireUser } from "@/lib/auth-guard";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { mergeMessages } from "@/components/providers/namespace-messages";
import { UserSignInForm } from "@/components/user-signin-form";
import { LocaleSwitcher } from "@/components/switchers/locale-switcher";
import RatingPopup from "@/components/rating-popup";
import AssignDialog from "@/components/teacher/assign-dialog";
import { UserAccountNav } from "@/components/user-account-nav";
import SignInErrorHandler from "@/components/signin-error-handler";

const APP_ROOT = join(__dirname, "../..");
const LOCALE_DIR = join(APP_ROOT, "app/[locale]");
const LOCALES = ["en", "th", "cn", "tw", "vi"] as const;
type Locale = (typeof LOCALES)[number];
type Messages = Record<string, unknown>;

/** The layout ids of FR-1 for Reading. The harness rejects a layout that this list lacks. */
const LAYOUT_IDS = [
  "root", "(admin)/admin", "(auth)/auth", "(host-proof)", "(index)", "(student)/level", "(student)/settings",
  "(student)/student", "(system)/system", "(teacher)/teacher", "role-selection",
] as const;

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

/** The effective catalogue of a locale: the real request config result. */
async function effectiveMessages(locale: Locale): Promise<Messages> {
  return (await import(`@/locales/${locale}`)).default as Messages;
}

interface Boundary {
  layout: string;
  messages: Messages;
}

/**
 * Resolves the provider boundary of the original chain for one locale: the real root layout, the real
 * `LocaleProvider`, and the `messages` prop before client merging.
 * @param locale The route locale.
 * @returns The boundary list and the resolved provider element.
 */
async function originalChain(locale: Locale): Promise<{ boundaries: Boundary[]; provider: ReactElement<Record<string, unknown>> }> {
  const tree = await RootLayout({ children: null, params: Promise.resolve({ locale }) });
  const localeProvider = findElement(tree, LocaleProvider);
  if (!localeProvider) throw new Error(`root layout renders no LocaleProvider for ${locale}`);
  const provider = (await LocaleProvider(localeProvider.props as unknown as Parameters<typeof LocaleProvider>[0])) as ReactElement<Record<string, unknown>>;
  expect(provider.type).toBe(NextIntlClientProvider);
  return { boundaries: [{ layout: "root", messages: provider.props.messages as Messages }], provider };
}

/** Layout files below the root that name a provider. The original chain has none. */
function nestedProviderLayouts(routes: RouteCase[]): string[] {
  const layouts = [...new Set(routes.flatMap((r) => r.chain))].filter((id) => id !== "root");
  return layouts.filter((id) => {
    const dir = join(LOCALE_DIR, id);
    const file = ["tsx", "jsx", "ts", "js"].map((ext) => join(dir, `layout.${ext}`)).find((f) => existsSync(f));
    return file !== undefined && /NextIntlClientProvider|LocaleProvider/.test(readFileSync(file, "utf8"));
  });
}

interface ContextRead {
  messages: Messages;
  locale: string;
  timeZone: string | undefined;
}

/** Renders a resolved provider element with a probe child and reads the client context. */
function renderContext(provider: ReactElement<Record<string, unknown>>): ContextRead {
  let read: ContextRead | undefined;
  const Probe = () => {
    read = { messages: useMessages() as Messages, locale: useLocale(), timeZone: useTimeZone() };
    return null;
  };
  const { unmount } = render(cloneElement(provider, undefined, <Probe />));
  unmount();
  if (!read) throw new Error("the probe did not render");
  return read;
}

/** Renders an actual inventory consumer below its route layouts and returns text and translation errors. */
async function renderConsumer(locale: Locale, chain: string[], consumer: ReactNode): Promise<{ errors: string[]; text: string }> {
  let children = consumer;
  for (const id of chain.slice(1).reverse()) {
    children = await LocaleProvider({ locale, layout: id as (typeof LAYOUT_IDS)[number], children }) as ReactNode;
  }
  const root = await LocaleProvider({ locale, layout: "root", children }) as ReactElement<Record<string, unknown>>;
  const errors: string[] = [];
  return renderConsumerTree(
    cloneElement(root, { onError: (error: Error) => errors.push(`${error.name}: ${error.message}`) }),
    consumer,
    errors,
    true,
  );
}

/** Renders an actual inventory consumer below the full-catalogue control. */
function renderControlConsumer(locale: Locale, messages: Messages, consumer: ReactNode): { errors: string[]; text: string } {
  const errors: string[] = [];
  const provider = cloneElement(fullControlProvider(locale, messages), {
    onError: (error: Error) => errors.push(`${error.name}: ${error.message}`),
  });
  return renderConsumerTree(provider, consumer, errors);
}

/** Renders a provider element and captures visible text plus its error list. */
function renderConsumerTree(
  provider: ReactElement<Record<string, unknown>>,
  consumer: ReactNode,
  errors: string[] = [],
  keepTree = false,
): { errors: string[]; text: string } {
  const { container, unmount } = render(keepTree ? provider : cloneElement(provider, undefined, consumer));
  if (isValidElement(consumer) && consumer.type === LocaleSwitcher) {
    const trigger = container.querySelector("button");
    if (trigger) {
      fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: "mouse" });
      fireEvent.keyDown(trigger, { key: "ArrowDown" });
    }
  } else if (isValidElement(consumer) && consumer.type === UserAccountNav) {
    const trigger = container.querySelector("button");
    if (trigger) {
      fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: "mouse" });
      fireEvent.keyDown(trigger, { key: "ArrowDown" });
    }
  } else if (isValidElement(consumer) && consumer.type === RatingPopup) {
    const heading = container.querySelector("h1");
    if (heading) fireEvent.click(heading);
  }
  for (const selector of ["#onborda-language button", "#onborda-usermanu button"]) {
    const trigger = container.querySelector(selector);
    if (trigger) {
      fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: "mouse" });
      fireEvent.keyDown(trigger, { key: "ArrowDown" });
    }
  }
  const result = { errors, text: document.body.textContent ?? "" };
  unmount();
  return result;
}

const routes = discoverRoutes();

describe("Reading original providers", () => {
  it("lists every localized route entry with a layout chain of known layout ids", () => {
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.some((r) => r.kind === "page")).toBe(true);
    const used = new Set(routes.flatMap((r) => r.chain));
    for (const id of used) expect(LAYOUT_IDS as readonly string[]).toContain(id);
    expect([...used].sort()).toEqual([...LAYOUT_IDS].sort());
    expect(new Set(routes.map((r) => r.file)).size).toBe(routes.length);
  });

  it("puts a provider in each nested layout of the plan table", () => {
    const expected = [
      "(admin)/admin", "(auth)/auth", "(host-proof)", "(index)", "(student)/level", "(student)/settings",
      "(student)/student", "(system)/system", "(teacher)/teacher", "role-selection",
    ];
    expect(nestedProviderLayouts(routes)).toEqual(expected);
    for (const id of LAYOUT_IDS.filter((value) => value !== "root")) {
      const file = ["tsx", "jsx", "ts", "js"].map((ext) => join(LOCALE_DIR, id, `layout.${ext}`)).find((path) => existsSync(path));
      if (!file) throw new Error(`missing layout source for ${id}`);
      expect(readFileSync(file, "utf8")).toContain(`layout="${id}"`);
    }
    const rootSource = readFileSync(join(LOCALE_DIR, "layout.tsx"), "utf8");
    expect(rootSource).toContain('layout="root"');
  });

  it.each(LOCALES)("passes the full effective catalogue at the root boundary in %s", async (locale) => {
    const effective = await effectiveMessages(locale);
    const provider = fullControlProvider(locale, effective);
    expect(Object.keys(effective).length).toBeGreaterThan(0);
    expect(JSON.stringify(provider.props.messages)).toBe(JSON.stringify(effective));
    expect(provider.props.locale).toBe(locale);
    expect(provider.props.timeZone).toBe("Asia/Bangkok");
  });

  it.each(LOCALES)("passes only the root selection at the root boundary in %s", async (locale) => {
    const effective = await effectiveMessages(locale);
    const module = loadOptional("@/i18n/namespaces");
    const select = module?.selectMessages as ((messages: Messages, paths: readonly string[]) => Messages) | undefined;
    const map = module?.layoutNamespaces as Record<string, readonly string[]> | undefined;
    if (!select || !map) throw new Error("missing selection for root: selector and layout map exports are required");
    const { boundaries, provider } = await originalChain(locale);
    const expected = select(effective, map.root);
    expect(JSON.stringify(boundaries[0].messages)).toBe(JSON.stringify(expected));
    expect(JSON.stringify(provider.props.messages)).toBe(JSON.stringify(expected));
    expect(JSON.stringify(expected)).toBe(JSON.stringify({}));
  });

  it("renders shared and unscoped consumers like the full control", async () => {
    const authRoute = routes.find((route) => route.route === "auth/signin" && route.kind === "page");
    const sharedRoute = routes.find((route) => route.route === "student/dashboard" && route.kind === "page");
    if (!authRoute || !sharedRoute) throw new Error("missing sign-in or student dashboard route for consumer probes");
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      expect(await renderConsumer(locale, authRoute.chain, <UserSignInForm />)).toEqual(
        renderControlConsumer(locale, effective, <UserSignInForm />),
      );
      const localeMenu = await renderConsumer(locale, sharedRoute.chain, <LocaleSwitcher />);
      const controlLocaleMenu = renderControlConsumer(locale, effective, <LocaleSwitcher />);
      expect(localeMenu).toEqual(controlLocaleMenu);
      expect(localeMenu.text).toContain("English");
      expect(controlLocaleMenu.text).toContain("English");
      const originalFetch = globalThis.fetch;
      globalThis.fetch = jest.fn().mockResolvedValue({
        json: async () => ({ activityLogs: [] }),
      }) as unknown as typeof fetch;
      const targets = [
        { articleId: "fixture-article", article: { title: "Fixture", ra_level: 1, cefr_level: "A1" } },
        {
          storyId: "fixture-story",
          chapterId: "1",
          story: { chapter: { title: "Fixture" }, ra_Level: 1, cefr_level: "A1", type: "fiction", genre: "story", subgenre: "short" },
        },
      ];
      try {
        for (const target of targets) {
          const rating = <RatingPopup averageRating={4} userId="fixture-user" target={target as never} />;
          expect(await renderConsumer(locale, sharedRoute.chain, rating)).toEqual(renderControlConsumer(locale, effective, rating));
        }
      } finally {
        globalThis.fetch = originalFetch;
      }
    }
  });

  it("checks every client hook site against its route control", async () => {
    const inventory = scanReadingApp().inventory();
    const clientSites = inventory.sites.filter((site) => site.cls !== "server" && !site.unreachable);
    expect(clientSites.length).toBeGreaterThan(0);
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      for (const site of clientSites) {
        const routeNames = site.clientRoutes ?? [];
        const siteRoutes = routeNames.map((name) => {
          const match = name.match(/^(.*) \(([^)]+)\)$/);
          if (!match) throw new Error(`invalid inventory route "${name}" for client site ${site.id}`);
          const route = routes.find((candidate) =>
            candidate.route === match[1] &&
            candidate.kind === match[2] &&
            (site.clientLayouts?.length === 0 || candidate.chain.some((layout) => site.clientLayouts?.includes(layout))),
          );
          if (!route) throw new Error(`no route for client site ${site.id} (${name})`);
          return route;
        });
        if (siteRoutes.length === 0) {
          for (const layout of site.clientLayouts ?? []) {
            const route = routes.find((candidate) => candidate.chain.includes(layout));
            if (!route) throw new Error(`no route for client site ${site.id} (${layout})`);
            siteRoutes.push(route);
          }
        }
        const uniqueRoutes = [...new Map(siteRoutes.map((route) => [route.chain.join(" -> "), route])).values()];
        if (uniqueRoutes.length === 0) throw new Error(`client site ${site.id} has no route or layout`);
        for (const route of uniqueRoutes) await compareSite(site, locale, route, effective);
      }
    }
  });

  it("renders assignment and role navigation consumers against route controls", async () => {
    const readRoute = routes.find((route) => route.route === "student/read/[articleId]" && route.kind === "page");
    const studentRoute = routes.find((route) => route.route === "student/dashboard" && route.kind === "page");
    const authRoute = routes.find((route) => route.route === "auth/signin" && route.kind === "page");
    if (!readRoute || !studentRoute || !authRoute) throw new Error("missing student read, dashboard, or sign-in route");
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const assignment = <AssignDialog article={{} as never} articleId="fixture-article" userId="fixture-user" />;
      expect(await renderConsumer(locale, readRoute.chain, assignment)).toEqual(
        renderControlConsumer(locale, effective, assignment),
      );
      const exceptionalSignIn = <SignInErrorHandler />;
      const signInError = await renderConsumer(locale, authRoute.chain, exceptionalSignIn);
      expect(signInError.text.length).toBeGreaterThan(0);
      expect(signInError).toEqual(renderControlConsumer(locale, effective, exceptionalSignIn));
      for (const role of ["STUDENT", "TEACHER", "ADMIN"] as const) {
        const account = <UserAccountNav user={{ id: "fixture-user", name: "Fixture", role, email: "fixture@example.test", cefrLevel: "A1" }} />;
        expect(await renderConsumer(locale, studentRoute.chain, account)).toEqual(
          renderControlConsumer(locale, effective, account),
        );
        const roleRoute = role === "STUDENT" ? studentRoute : routes.find((route) =>
          route.route === (role === "TEACHER" ? "teacher/dashboard" : "admin/dashboard") && route.kind === "page");
        if (!roleRoute) throw new Error(`missing ${role.toLowerCase()} shell route`);
        (requireUser as jest.Mock).mockResolvedValue({
          id: "fixture-user",
          role,
          name: "Fixture",
          display_name: "Fixture",
          email: "fixture@example.test",
          xp: 0,
          level: 1,
          cefr_level: "A1",
          license_id: null,
        });
        const shell = await AppLayout({ mainNavConfig: [{ title: "home", href: "/" }], disableSidebar: true, disableLeaderboard: true, disableProgressBar: true });
        expect(await renderConsumer(locale, roleRoute.chain, shell)).toEqual(
          renderControlConsumer(locale, effective, shell),
        );
      }
    }
  });

  it("keeps sibling layout messages isolated across same-locale renders", async () => {
    const studentRoute = routes.find((route) => route.route === "student/dashboard" && route.kind === "page");
    const teacherRoute = routes.find((route) => route.route === "teacher/dashboard" && route.kind === "page");
    if (!studentRoute || !teacherRoute) throw new Error("missing student or teacher sibling route");
    const locale: Locale = "en";
    const effective = await effectiveMessages(locale);
    const student = await renderSplitRoute(locale, studentRoute.chain);
    const teacher = await renderSplitRoute(locale, teacherRoute.chain);
    const select = loadOptional("@/i18n/namespaces")?.selectMessages as
      ((messages: Messages, paths: readonly string[]) => Messages) | undefined;
    const inventory = scanReadingApp().inventory();
    if (!select) throw new Error("missing selectMessages for sibling control");
    const controlFor = (chain: string[]) =>
      select(effective, [...new Set(chain.flatMap((id) => exactEntry(inventory.layouts[id]?.entry ?? [], id)))]);
    expect(student.messages).toEqual(controlFor(studentRoute.chain));
    expect(teacher.messages).toEqual(controlFor(teacherRoute.chain));
  });

  it("excludes other teacher paths", async () => {
    const route = routes.find((candidate) => candidate.chain.includes("(student)/student") && candidate.kind === "page");
    if (!route) throw new Error("no student route reaches the Reading student layout");
    const effective = await effectiveMessages("en");
    const context = await renderSplitRoute("en", route.chain);
    const student = mutateTree("full", context.messages, effective);
    const teacher = student.pages as Messages | undefined;
    const teacherPaths = teacher?.teacher as Messages | undefined;
    expect(Object.keys(student).length).toBeGreaterThan(0);
    expect(student).toHaveProperty("pages.student");
    expect(teacherPaths).toHaveProperty("AssignmentPage");
    const siblings = Object.keys(teacherPaths ?? {}).filter((key) => key !== "AssignmentPage");
    if (siblings.length) throw new Error(`the original provider still sends extra pages.teacher groups: ${siblings.join(", ")}`);
    for (const forbidden of ["pages.admin", "pages.system", "pages.systemLicense"]) {
      expect(student).not.toHaveProperty(forbidden);
    }
  });

  it("reconstructs the locale", async () => {
    const module = loadOptional("@/i18n/namespaces");
    const select = module?.selectMessages as ((messages: Messages, paths: readonly string[]) => Messages) | undefined;
    const map = module?.layoutNamespaces as Record<string, readonly string[]> | undefined;
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      for (const id of LAYOUT_IDS) {
        if (!select || !map) throw new Error(`missing selection for ${id} in ${locale}: selector and layout map exports are required`);
        const paths = map[id] ?? [];
        const expectedSelected = partitionMessages(effective, paths)[0];
        const selected = select(effective, paths);
        expect(JSON.stringify(selected)).toBe(JSON.stringify(expectedSelected));
        const complement = partitionMessages(effective, paths)[1];
        const changed = mutateTree("partition", selected, complement);
        expect(JSON.stringify(rebuildInCatalogueOrder(effective, changed, complement))).toBe(JSON.stringify(effective));
      }
    }
  });

  it("matches the full catalogue", async () => {
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const control = renderContext(fullControlProvider(locale, effective));
      const context = { ...control, messages: mutateTree("control", control.messages) };
      if (
        Object.keys(context.messages).length === 0 ||
        JSON.stringify(context.messages) !== JSON.stringify(effective) ||
        context.locale !== control.locale ||
        context.timeZone !== control.timeZone
      ) {
        throw new Error(`locale ${locale}: full control differs from the effective catalogue`);
      }
    }
  });

  it("matches the exact route subset", async () => {
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const control = renderContext(fullControlProvider(locale, effective));
      const module = loadOptional("@/i18n/namespaces");
      const select = module?.selectMessages as ((messages: Messages, paths: readonly string[]) => Messages) | undefined;
      const inv = scanReadingApp().inventory();
      if (routes.length === 0) throw new Error("no Reading routes were discovered");
      for (const route of routes) {
        if (!select) throw new Error(`locale ${locale}, route ${route.route}: selectMessages is not exported`);
        const required = [...new Set(route.chain.flatMap((id) => exactEntry(inv.layouts[id]?.entry ?? [], id)))];
        const expected = select(effective, required);
        const original = await renderSplitRoute(locale, route.chain);
        const [context, changedZone] = chainFaults({ ...original, timeZone: original.timeZone ?? "" });
        if (!sameTreeKeys(context.messages, expected) || JSON.stringify(orderLikeCatalogue(effective, context.messages)) !== JSON.stringify(expected)) {
          throw new Error(`locale ${locale}, route ${route.route} (${route.chain.join(" -> ")}): ${firstDifference(context.messages, expected)}`);
        }
        if (
          context.locale !== control.locale ||
          context.timeZone !== control.timeZone ||
          changedZone.locale !== control.locale ||
          changedZone.timeZone !== control.timeZone
        ) {
          throw new Error(`locale ${locale}, route ${route.route}: provider locale or time zone differs from control`);
        }
      }
    }
  });

  it("rejects conflicting leaves", () => {
    const parent = { pages: { student: { title: "parent" } } };
    const addition = { pages: { student: { title: "child" } } };
    expect(() => mergeMessages(parent, addition)).toThrow("pages.student.title");
    expect(() => mergeAdapter()(parent, addition)).toThrow("pages.student.title");
  });

  it("retains parent siblings", () => {
    const parent = { pages: { student: { title: "parent" }, teacher: { title: "sibling" } } };
    const addition = { pages: { student: { description: "child" } } };
    const merged = mergeAdapter()(parent, addition);
    expect(merged).toEqual({
      pages: { student: { title: "parent", description: "child" }, teacher: { title: "sibling" } },
    });
    expect(mergeMessages(parent, addition)).toEqual(merged);
  });

  it("identifies the lesson route and prefix", () => {
    const route = "student/lesson/[articleId]";
    const prefix = "pages.student";
    const MissingPagesProbe = () => {
      const translate = useTranslations(`${prefix}.lessonPage`);
      return <span>{translate("audio unavailable")}</span>;
    };
    const missingPagesFixture = { components: { lesson: { title: "Lesson" } } };
    let diagnostic = "";
    try {
      render(
        <NextIntlClientProvider
          locale="cn"
          messages={missingPagesFixture}
          onError={(error) => {
            diagnostic = error.message;
          }}
        >
          <MissingPagesProbe />
        </NextIntlClientProvider>,
      );
    } catch (error) {
      diagnostic = error instanceof Error ? error.message : String(error);
    }
    const changed = mutateDiagnostic(diagnostic, prefix);
    expect(missingPagesFixture).not.toHaveProperty("pages");
    expect(changed).toContain(route);
    expect(changed).toContain(prefix);
  });

  it("matches the control on recorded locale gaps", async () => {
    const inv = scanReadingApp().inventory();
    const checked = new Set<string>();
    for (const locale of LOCALES) {
      const effective = await effectiveMessages(locale);
      const exactPaths = [...new Set(inv.sites.filter((site) => site.cls !== "server").flatMap((site) => site.paths))]
        .filter((path) => !hasMessagePath(effective, path));
      expect(exactPaths.length).toBeGreaterThan(0);
      for (const path of exactPaths) {
        const route = routes.find((candidate) => candidate.kind === "page" && routeNeedsPath(candidate.chain, path, inv.layouts));
        if (!route) continue;
        checked.add(`${locale}:${path}`);
        const split = await renderSplitRoute(locale, route.chain);
        const controlResult = renderGapProbe(locale, effective, path);
        const nestedGap = path.split(".").reduceRight<unknown>(
          (value, key) => ({ [key]: value }),
          `gap:${path}`,
        ) as Messages;
        const mutatedMessages = mutateTree("gap", split.messages, nestedGap);
        const splitResult = renderGapProbe(locale, mutatedMessages, path);
        expect(splitResult).toEqual(controlResult);
      }
    }
    expect(checked.size).toBeGreaterThan(0);
  });
});

/** Compares every catalogue path of one scanned client hook site with its route control. */
async function compareSite(
  site: { id: string; paths: string[] },
  locale: Locale,
  route: RouteCase,
  effective: Messages,
): Promise<void> {
  for (const path of site.paths) {
    const parts = path.split(".");
    const key = parts.pop();
    if (!key) throw new Error(`client hook site ${site.id} has an empty translation path`);
    const scope = parts.join(".");
    const message = parts.reduce<unknown>((value, part) =>
      value && typeof value === "object" ? (value as Messages)[part] : undefined, effective);
    const template = message && typeof message === "object"
      ? (message as Messages)[key]
      : undefined;
    const args: Record<string, string | number | Date> = {};
    for (const [, name, format] of String(template ?? "").matchAll(/\{\s*([A-Za-z_]\w*)\s*(?:,\s*(plural|selectordinal|number|date|time|select)\s*,)?/g)) {
      args[name] = format === "plural" || format === "selectordinal" || format === "number"
        ? 2
        : format === "date" || format === "time"
          ? new Date("2026-12-15T00:00:00.000Z")
          : format === "select"
            ? "other"
            : "fixture";
    }
    const Probe = () => {
      const translate = useTranslations(scope);
      return <span>{translate(key, args)}</span>;
    };
    const probe = <Probe />;
    const split = await renderConsumer(locale, route.chain, probe);
    const control = renderControlConsumer(locale, effective, probe);
    if (JSON.stringify(split) !== JSON.stringify(control)) {
      throw new Error(`locale ${locale}, route ${route.route} (${route.chain.join(" -> ")}), site ${site.id}, path ${path}: split differs from control`);
    }
  }
}

/** Builds the original full-catalogue control provider. */
function fullControlProvider(locale: Locale, messages: Messages): ReactElement<Record<string, unknown>> {
  return <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Bangkok">{null}</NextIntlClientProvider>;
}

/** Finds the first path where two message trees differ. */
function firstDifference(actual: Messages, expected: Messages, prefix = ""): string {
  const keys = [...new Set([...Object.keys(actual), ...Object.keys(expected)])];
  for (const key of keys) {
    const path = prefix ? `${prefix}.${key}` : key;
    const hasActual = Object.prototype.hasOwnProperty.call(actual, key);
    const hasExpected = Object.prototype.hasOwnProperty.call(expected, key);
    if (!hasActual || !hasExpected) return `${path} is ${hasActual ? "extra" : "missing"}`;
    const a = actual[key];
    const e = expected[key];
    if (a && e && typeof a === "object" && typeof e === "object" && !Array.isArray(a) && !Array.isArray(e)) {
      const nested = firstDifference(a as Messages, e as Messages, path);
      if (nested) return nested;
    } else if (JSON.stringify(a) !== JSON.stringify(e)) return `${path} has a different value`;
  }
  return "key order differs";
}

/** Checks whether a dotted path exists in a message catalogue. */
function hasMessagePath(messages: Messages, path: string): boolean {
  let current: unknown = messages;
  for (const segment of path.split(".")) {
    if (!current || typeof current !== "object" || !Object.prototype.hasOwnProperty.call(current, segment)) return false;
    current = (current as Messages)[segment];
  }
  return true;
}

/** Renders the recorded lesson gap and returns its next-intl errors and fallback text. */
function renderGapProbe(locale: Locale, messages: Messages, path: string): { errors: string[]; text: string } {
  const errors: string[] = [];
  const segments = path.split(".");
  const key = segments.pop() as string;
  const scope = segments.join(".");
  const Probe = () => {
    const translate = useTranslations(scope);
    return <span>{translate(key)}</span>;
  };
  const { container, unmount } = render(
    <NextIntlClientProvider
      locale={locale}
      messages={messages}
      timeZone="Asia/Bangkok"
      onError={(error) => errors.push(`${error.code}: ${error.message}`)}
    >
      <Probe />
    </NextIntlClientProvider>,
  );
  const text = container.textContent ?? "";
  unmount();
  return { errors, text };
}

/** Confirms the actual tree has exactly the expected paths and values, without relying on insertion order. */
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

/** Orders a selected tree by the effective catalogue, as FR-2 requires. */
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

/** Applies the documented staff-assignment exception to the independently scanned student entry. */
function exactEntry(paths: readonly string[], id: string): readonly string[] {
  if (id !== "(student)/student" || !paths.includes("pages.teacher")) return paths;
  return [...paths.filter((path) => path !== "pages.teacher"), "pages.teacher.AssignmentPage"].sort();
}

/** Reports whether a route chain supplies the required namespace for a scanned site path. */
function routeNeedsPath(chain: string[], path: string, layouts: Record<string, { entry?: readonly string[] }>): boolean {
  const required = chain.flatMap((id) => exactEntry(layouts[id]?.entry ?? [], id));
  return required.some((prefix) => path === prefix || path.startsWith(`${prefix}.`));
}

/** Renders the actual root and nested provider components for one route. */
async function renderSplitRoute(locale: Locale, chain: string[]): Promise<ContextRead> {
  let read: ContextRead | undefined;
  const Probe = () => {
    read = { messages: useMessages() as Messages, locale: useLocale(), timeZone: useTimeZone() };
    return null;
  };
  let children: ReactNode = <Probe />;
  for (const id of chain.slice(1).reverse()) {
    children = await LocaleProvider({ locale, layout: id as (typeof LAYOUT_IDS)[number], children });
  }
  const tree = await LocaleProvider({ locale, layout: "root", children });
  const { unmount } = render(tree as ReactElement);
  unmount();
  if (!read) throw new Error(`the route provider probe did not render for ${locale}`);
  return read;
}

/** Reads each transmitted messages prop from the real provider chain of one route. */
async function splitRouteBoundaries(locale: Locale, chain: string[]): Promise<Boundary[]> {
  const byLayout = new Map<string, Boundary>();
  let children: ReactNode = null;
  for (const id of chain.slice(1).reverse()) {
    const element = (await LocaleProvider({ locale, layout: id as (typeof LAYOUT_IDS)[number], children })) as ReactElement<Record<string, unknown>>;
    byLayout.set(id, { layout: id, messages: element.props.messages as Messages });
    children = element;
  }
  const root = (await LocaleProvider({ locale, layout: "root", children })) as ReactElement<Record<string, unknown>>;
  byLayout.set("root", { layout: "root", messages: root.props.messages as Messages });
  return chain.map((id) => {
    const boundary = byLayout.get(id);
    if (!boundary) throw new Error(`missing provider boundary for ${id} on ${locale}`);
    return boundary;
  });
}

/** Splits one catalogue into selected and complementary trees without consulting the selector. */
function partitionMessages(messages: Messages, paths: readonly string[], prefix = ""): [Messages, Messages] {
  const selected: Messages = {};
  const complement: Messages = {};
  for (const [key, value] of Object.entries(messages)) {
    const at = prefix ? `${prefix}.${key}` : key;
    const matches = paths.filter((path) => path === at || path.startsWith(`${at}.`));
    if (!matches.length) complement[key] = value;
    else if (paths.includes(at)) selected[key] = value;
    else if (value && typeof value === "object" && !Array.isArray(value)) {
      const [inSelected, inComplement] = partitionMessages(value as Messages, paths, at);
      if (Object.keys(inSelected).length) selected[key] = inSelected;
      if (Object.keys(inComplement).length) complement[key] = inComplement;
    } else selected[key] = value;
  }
  return [selected, complement];
}

/** Reassembles partitioned messages in the original catalogue key order. */
function rebuildInCatalogueOrder(source: Messages, selected: Messages, complement: Messages): Messages {
  const result: Messages = {};
  for (const [key, value] of Object.entries(source)) {
    const a = selected[key];
    const b = complement[key];
    if (a && typeof a === "object" && !Array.isArray(a) && b && typeof b === "object" && !Array.isArray(b)) {
      result[key] = rebuildInCatalogueOrder(value as Messages, a as Messages, b as Messages);
    } else if (Object.prototype.hasOwnProperty.call(selected, key)) result[key] = a;
    else if (Object.prototype.hasOwnProperty.call(complement, key)) result[key] = b;
  }
  return result;
}

/** Loads an optional production module without converting its absence into collection failure. */
function loadOptional(path: string): Record<string, unknown> | undefined {
  const appRoot = join(__dirname, "../..");
  const base = join(appRoot, path.replace(/^@\//, ""));
  const file = [base, `${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate));
  if (!file) return undefined;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require(file) as Record<string, unknown>;
}

const CAPTURE_DIR = process.env.I18N_CAPTURE_DIR;

if (CAPTURE_DIR) {
  it("writes the Reading provider capture", async () => {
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
    const rows: { locale: string; file: string; route: string; kind: string; layout: string; chain: string[]; boundaries: { layout: string; messages: number }[] }[] = [];
    for (const locale of LOCALES) {
      effective[locale] = intern(await effectiveMessages(locale));
      for (const r of routes) {
        const boundaries = await splitRouteBoundaries(locale, r.chain);
        rows.push({ locale, file: r.file, route: r.route, kind: r.kind, layout: r.chain[r.chain.length - 1], chain: r.chain, boundaries: boundaries.map((b) => ({ layout: b.layout, messages: intern(b.messages) })) });
      }
    }
    mkdirSync(CAPTURE_DIR, { recursive: true });
    const revision = execSync("git rev-parse HEAD", { cwd: APP_ROOT }).toString().trim();
    writeFileSync(join(CAPTURE_DIR, "captured-reading.json"), `${JSON.stringify({ app: "reading", revision, layouts: LAYOUT_IDS, locales: LOCALES, effective, objects, rows })}\n`);
    expect(rows.length).toBe(routes.length * LOCALES.length);
  }, 300_000);
}
