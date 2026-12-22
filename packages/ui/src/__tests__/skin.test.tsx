// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as client from "../client";
import * as root from "../index";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(TEST_DIR, "..");
const PACKAGE_ROOT = path.resolve(SRC_ROOT, "..");
const SKIN_DIR = path.join(SRC_ROOT, "skin");

const SKIN_SOURCES = [
  "chrome.tsx",
  "scene.tsx",
  "hud.tsx",
  "toolbar.tsx",
  "sprite.tsx",
  "item-icon.tsx",
  "live-gem.tsx",
  "places.ts",
  "rpg.css",
];

const ROOT_SKIN_EXPORTS = [
  "Panel",
  "Sign",
  "Banner",
  "Meter",
  "Hearts",
  "Coins",
  "Gem",
  "rpgButton",
  "RpgLink",
  "RpgButton",
  "Plaque",
  "Bubble",
  "Scene",
  "Sprite",
  "NAV_ART",
  "Toolbar",
  "Signpost",
  "PLACES",
  "ART",
  "itemArt",
  "slotArt",
];

const CLIENT_SKIN_EXPORTS = ["LiveGem", "announceXp", "ItemIcon", "StudentHud"];

const REACT_HOOK =
  /\buse(?:State|Effect|LayoutEffect|Ref|Memo|Callback|Reducer|Context|SyncExternalStore|Id|Transition|DeferredValue|ImperativeHandle|InsertionEffect|Optimistic|ActionState|FormStatus)\b/;

/**
 * Loads one copied skin module inside a test so a missing module fails that row only.
 * @param name The skin module name.
 * @returns The loaded module.
 */
async function loadSkin<T = any>(name: string): Promise<T> {
  const specifier = `../skin/${name}`;
  try {
    return (await import(specifier)) as T;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`skin module ${name} is missing or failed to load: ${reason}`);
  }
}

/**
 * Resolves a relative import from a source file.
 * @param fromFile The importing file.
 * @param specifier The relative import specifier.
 * @returns The resolved source file, or null.
 */
function resolveRelativeImport(fromFile: string, specifier: string): string | null {
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/**
 * Walks the relative import graph of one source file.
 * @param entry The entry file.
 * @returns The reached files and any unresolved relative imports.
 */
function collectReachedFiles(entry: string): { files: string[]; unresolved: string[] } {
  const seen = new Set<string>();
  const unresolved: string[] = [];
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const source = readFileSync(file, "utf8");
    const specifiers = [...source.matchAll(/(?:from\s*|import\s*)["']([^"']+)["']/g)].map((match) => match[1]);
    for (const specifier of specifiers) {
      if (!specifier.startsWith(".")) continue;
      const resolved = resolveRelativeImport(file, specifier);
      if (resolved) visit(resolved);
      else unresolved.push(`${path.relative(SRC_ROOT, file)} -> ${specifier}`);
    }
  };
  visit(entry);
  return { files: [...seen], unresolved };
}

/**
 * An anchor stub that stands in for the app Link component.
 * @param props The link props.
 * @returns The anchor.
 */
function LinkStub({ href, children, ...rest }: { href: string; children?: ReactNode } & Omit<ComponentProps<"a">, "href">) {
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}

const TABS = [
  { key: "home", href: "/x/home" },
  { key: "read", href: "/x/read", match: ["/x/lesson"] },
  { key: "games", href: "/x/games" },
  { key: "me", href: "/x/settings" },
];

const ITEMS = [
  { title: "home", href: "/x/home" },
  { title: "read", href: "/x/read" },
  { title: "games", href: "/x/games" },
];

const LABELS = {
  mainNavigation: "Main navigation",
  tabs: { home: "Home", read: "Read", games: "Games", me: "Me" },
  items: { home: "Home", read: "Read", games: "Games" },
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("skin chrome", () => {
  it("renders Panel with the cq-panel class", async () => {
    const { Panel } = await loadSkin("chrome");
    const { container, rerender } = render(<Panel pinned>Notice</Panel>);
    const section = container.querySelector("section");
    expect(section).toHaveClass("cq-panel", "cq-pin");
    expect(section).toHaveTextContent("Notice");
    rerender(<Panel dark>Notice</Panel>);
    expect(container.querySelector("section")).toHaveClass("cq-panel", "cq-panel--dark");
  });

  it("renders Sign, Banner and Meter with their cq classes", async () => {
    const { Sign, Banner, Meter } = await loadSkin("chrome");
    const { container } = render(
      <div>
        <Sign small active>
          Read
        </Sign>
        <Banner blue>Chapter</Banner>
        <Meter value={16} pending={4} max={42} label="Class damage" />
      </div>,
    );
    const sign = container.querySelector(".cq-sign");
    expect(sign).toHaveClass("cq-sign", "cq-sign--small", "cq-sign--active");
    expect(container.querySelector(".cq-banner-wrap")).not.toBeNull();
    expect(container.querySelector(".cq-banner")).toHaveClass("cq-banner", "cq-banner--blue");
    const bar = screen.getByRole("progressbar", { name: "Class damage" });
    expect(bar).toHaveClass("cq-meter");
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuenow", "16");
    expect(bar).toHaveAttribute("aria-valuemax", "42");
    expect(bar.style.getPropertyValue("--value")).toMatch(/^38\.09/);
  });

  it("renders Coins and Gem from props with the art paths", async () => {
    const { Coins, Gem } = await loadSkin("chrome");
    render(
      <>
        <Coins gp={42} label="42 GP" />
        <Gem xp={7} label="7 XP" />
      </>,
    );
    const coins = screen.getByLabelText("42 GP");
    expect(coins).toHaveTextContent("42");
    expect(coins.querySelector("img")).toHaveAttribute("src", "/rpg/kit/icons/coin.webp");
    const gem = screen.getByLabelText("7 XP");
    expect(gem).toHaveTextContent("7");
    expect(gem.querySelector("img")).toHaveAttribute("src", "/rpg/kit/icons/gem.webp");
  });

  it("renders RpgLink through the injected LinkComponent", async () => {
    const { RpgLink, rpgButton } = await loadSkin("chrome");
    render(
      <RpgLink LinkComponent={LinkStub} tone="gold" href="/x/games">
        Enter the arena
      </RpgLink>,
    );
    const link = screen.getByRole("link", { name: "Enter the arena" });
    expect(link).toHaveAttribute("href", "/x/games");
    expect(link).toHaveClass("min-h-12", "cq-btn", "cq-btn--gold");
    expect(rpgButton("iron", true)).toContain("cq-btn--iron");
  });

  it("sprite sizes the strip to its frames", async () => {
    const { Sprite } = await loadSkin("sprite");
    const { container } = render(<Sprite src="/rpg/kit/npc/blacksmith-idle-strip.png" size={132} frames={8} label="Bronn" />);
    const box = container.querySelector(".cq-sprite") as HTMLElement;
    expect(box.style.backgroundSize).toBe("1056px 132px");
    expect(screen.getByRole("img", { name: "Bronn" })).toBeInTheDocument();
  });
});

describe("skin toolbar and signpost", () => {
  it("toolbar marks the active tab from the pathname", async () => {
    const { Toolbar } = await loadSkin("toolbar");
    const view = render(<Toolbar tabs={TABS} items={ITEMS} pathname="/x/read" LinkComponent={LinkStub} labels={LABELS} />);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(nav).toHaveClass("cq-toolbar");
    const read = screen.getByRole("link", { name: "Read" });
    expect(read).toHaveAttribute("aria-current", "page");
    expect(read.querySelector("img")).toHaveAttribute("src", "/rpg/kit/icons/scroll.webp");
    for (const name of ["Home", "Games", "Me"]) {
      expect(screen.getByRole("link", { name })).not.toHaveAttribute("aria-current");
    }

    view.rerender(<Toolbar tabs={TABS} items={ITEMS} pathname="/x/read/12" LinkComponent={LinkStub} labels={LABELS} />);
    expect(screen.getByRole("link", { name: "Read" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");

    view.rerender(<Toolbar tabs={TABS} items={ITEMS} pathname="/x/lesson/5" LinkComponent={LinkStub} labels={LABELS} />);
    expect(screen.getByRole("link", { name: "Read" })).toHaveAttribute("aria-current", "page");

    view.rerender(<Toolbar tabs={TABS} items={ITEMS} pathname="/x/reading" LinkComponent={LinkStub} labels={LABELS} />);
    for (const link of screen.getAllByRole("link")) {
      expect(link).not.toHaveAttribute("aria-current");
    }
  });

  it("signpost marks the active item from the pathname", async () => {
    const { Signpost } = await loadSkin("toolbar");
    render(<Signpost tabs={TABS} items={ITEMS} pathname="/x/read/12" LinkComponent={LinkStub} labels={LABELS} />);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(nav).toHaveClass("cq-signpost");
    const read = screen.getByRole("link", { name: "Read" });
    expect(read).toHaveAttribute("aria-current", "page");
    expect(read.querySelector("img")).toHaveAttribute("src", "/rpg/kit/icons/scroll.webp");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });
});

describe("skin scene and hud", () => {
  it("scene renders the backdrop from the resolveBackdrop prop", async () => {
    const { Scene } = await loadSkin("scene");
    const { PLACES } = await loadSkin("places");
    const resolveBackdrop = vi.fn(() => ({
      kind: "base" as const,
      files: { phone: "/rpg/backdrops/injected-p.webp", desktop: "/rpg/backdrops/injected-d.webp" },
    }));
    const { container } = render(
      <Scene place="guild-hall" places={PLACES} resolveBackdrop={resolveBackdrop}>
        <p>Hello</p>
      </Scene>,
    );
    expect(resolveBackdrop).toHaveBeenCalledWith("guild-hall", "off");
    expect(container.querySelector("[data-place='guild-hall']")).toBeInTheDocument();
    expect(container.querySelector("source")).toHaveAttribute("srcset", "/rpg/backdrops/injected-d.webp");
    expect(container.querySelector(".cq-backdrop img")).toHaveAttribute("src", "/rpg/backdrops/injected-p.webp");
    expect(container.querySelector(".cq-backdrop img")).toHaveAttribute("alt", "");
    expect(container.querySelector(".cq-content")).toHaveTextContent("Hello");
    expect(container.innerHTML).not.toContain("/rpg/subjects/");
  });

  it("hud renders gp and xp chips from props without a database", async () => {
    const { StudentHud } = await loadSkin("hud");
    const view = render(<StudentHud gp={10} xp={5} gpLabel="10 GP" gemLabel={(xp) => `${xp} XP`} />);
    expect(view.container.querySelector("[data-student-hud]")).not.toBeNull();
    const coins = screen.getByLabelText("10 GP");
    expect(coins).toHaveTextContent("10");
    expect(coins.querySelector("img")).toHaveAttribute("src", "/rpg/kit/icons/coin.webp");
    const gem = screen.getByLabelText("5 XP");
    expect(gem).toHaveTextContent("5");
    expect(gem.querySelector("img")).toHaveAttribute("src", "/rpg/kit/icons/gem.webp");

    view.rerender(<StudentHud gp={null} xp={5} gpLabel="GP" gemLabel={(xp) => `${xp} XP`} />);
    expect(screen.queryByLabelText("GP")).toBeNull();
    expect(screen.getByLabelText("5 XP")).toHaveTextContent("5");
  });

  it("item icon shows the slot fallback before the forge view loads", async () => {
    const { ItemIcon } = await loadSkin("item-icon");
    const { container } = render(<ItemIcon itemId="x" slot="gem" />);
    const img = container.querySelector("img");
    expect(img).toHaveAttribute("src", "/rpg/kit/icons/slot-gem.webp");
    expect(img).toHaveAttribute("data-art", "slot");
    expect(img).toHaveAttribute("alt", "");
  });
});

describe("skin live gem", () => {
  it("live gem adds a dispatched award and shows the label from props", async () => {
    const { LiveGem, announceXp } = await loadSkin("live-gem");
    const addSpy = vi.spyOn(window, "addEventListener");
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const view = render(<LiveGem xp={300} label={(xp) => `${xp} XP`} />);
    expect(screen.getByLabelText("300 XP")).toHaveTextContent("300");
    const added = addSpy.mock.calls.filter(([type]) => type === "cq:xp-awarded");
    expect(added).toHaveLength(1);

    act(() => {
      window.dispatchEvent(new CustomEvent("cq:xp-awarded", { detail: 7 }));
    });
    expect(screen.getByLabelText("307 XP")).toHaveTextContent("307");

    act(() => {
      window.dispatchEvent(new CustomEvent("cq:xp-awarded", { detail: 5 }));
    });
    expect(screen.getByLabelText("312 XP")).toHaveTextContent("312");

    act(() => announceXp(3));
    expect(screen.getByLabelText("315 XP")).toHaveTextContent("315");

    view.unmount();
    const removed = removeSpy.mock.calls.filter(([type]) => type === "cq:xp-awarded");
    expect(removed.some(([, handler]) => handler === added[0][1])).toBe(true);
  });

  it("live gem starts again from a new server value", async () => {
    const { LiveGem } = await loadSkin("live-gem");
    const view = render(<LiveGem xp={100} label={(xp) => `${xp} XP`} />);
    act(() => {
      window.dispatchEvent(new CustomEvent("cq:xp-awarded", { detail: 5 }));
    });
    expect(screen.getByLabelText("105 XP")).toHaveTextContent("105");
    view.rerender(<LiveGem xp={105} label={(xp) => `${xp} XP`} />);
    expect(screen.getByLabelText("105 XP")).toHaveTextContent("105");
  });
});

describe("skin places and stylesheet", () => {
  it("places copy exports the art map the chrome needs", async () => {
    const places = await loadSkin("places");
    expect(places.ART.coin).toBe("/rpg/kit/icons/coin.webp");
    expect(places.ART.gem).toBe("/rpg/kit/icons/gem.webp");
    expect(places.itemArt("x")).toBe("/rpg/items/x.webp");
    expect(places.slotArt("gem")).toBe("/rpg/kit/icons/slot-gem.webp");
    expect(places.PLACES).toContain("guild-hall");
  });

  it("no copied skin file contains a Thai marker", () => {
    for (const name of SKIN_SOURCES) {
      const file = path.join(SKIN_DIR, name);
      expect(existsSync(file), `copied skin source ${name} is missing`).toBe(true);
    }
    const hits = SKIN_SOURCES.filter((name) => /\[TH:/.test(readFileSync(path.join(SKIN_DIR, name), "utf8")));
    expect(hits, "no copied skin file may contain a [TH: marker").toEqual([]);
  });

  it("copied skin files import no app alias, next-intl, database or play-kit module", () => {
    for (const name of SKIN_SOURCES) {
      const file = path.join(SKIN_DIR, name);
      expect(existsSync(file), `copied skin source ${name} is missing`).toBe(true);
    }
    const banned = ["@/", "next-intl", "@reading-advantage/db", "@reading-advantage/domain", "@reading-advantage/advantage-play-kit"];
    const offenders: string[] = [];
    for (const name of SKIN_SOURCES) {
      const source = readFileSync(path.join(SKIN_DIR, name), "utf8");
      const specifiers = [...source.matchAll(/(?:from\s*|import\s*|@import\s*)["']([^"']+)["']/g)].map((match) => match[1]);
      for (const specifier of specifiers) {
        if (banned.some((token) => specifier.includes(token))) offenders.push(`${name}: ${specifier}`);
      }
    }
    expect(offenders, "copied skin files must not import app-only modules").toEqual([]);
  });

  it("rpg.css ships its cq classes and only app-served urls", () => {
    const cssFile = path.join(SKIN_DIR, "rpg.css");
    expect(existsSync(cssFile), "copied skin stylesheet rpg.css is missing").toBe(true);
    const css = readFileSync(cssFile, "utf8");
    expect(css).toContain(".cq-panel");
    const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((match) => match[1].trim());
    expect(urls.length).toBeGreaterThan(0);
    const bad = urls.filter((url) => !url.startsWith("/rpg/") && !url.startsWith("data:"));
    expect(bad, "every rpg.css url must be /rpg/... or a data URI").toEqual([]);
  });
});

describe("skin package entries", () => {
  it("root entry exports the hook-free skin components and not the hook components", () => {
    for (const name of ROOT_SKIN_EXPORTS) {
      expect(root, `root entry must export ${name}`).toHaveProperty(name);
    }
    for (const name of CLIENT_SKIN_EXPORTS) {
      expect(root, `hook component ${name} must not be in the root entry`).not.toHaveProperty(name);
    }
  });

  it("client entry exports the hook skin components", () => {
    for (const name of CLIENT_SKIN_EXPORTS) {
      expect(client, `client entry must export ${name}`).toHaveProperty(name);
    }
  });

  it("no file that the root entry reaches imports a React hook", () => {
    const entry = path.join(SRC_ROOT, "index.ts");
    const reached = collectReachedFiles(entry);
    const reachedNames = reached.files.map((file) => path.relative(SRC_ROOT, file).split(path.sep).join("/"));
    for (const required of ["skin/chrome.tsx", "skin/scene.tsx", "skin/sprite.tsx", "skin/toolbar.tsx", "skin/places.ts"]) {
      expect(reachedNames, `root entry must reach ${required}`).toContain(required);
    }
    for (const clientOnly of ["skin/live-gem.tsx", "skin/item-icon.tsx", "skin/hud.tsx"]) {
      expect(reachedNames, `root entry must not reach ${clientOnly}`).not.toContain(clientOnly);
    }
    expect(reached.unresolved, "root entry must resolve every relative import").toEqual([]);
    const offenders = reached.files.flatMap((file) => {
      const source = readFileSync(file, "utf8");
      const match = source.match(REACT_HOOK);
      return match ? [`${path.relative(SRC_ROOT, file)}: ${match[0]}`] : [];
    });
    expect(offenders, "the root entry must not reach a file that imports or calls a React hook").toEqual([]);
  });

  it("package.json exports ./rpg.css to an existing workspace file", () => {
    const pkg = JSON.parse(readFileSync(path.join(PACKAGE_ROOT, "package.json"), "utf8")) as {
      exports?: Record<string, unknown>;
      files?: string[];
    };
    const entry = pkg.exports?.["./rpg.css"];
    const target =
      typeof entry === "string"
        ? entry
        : entry && typeof entry === "object"
          ? ((entry as Record<string, unknown>).import ??
            (entry as Record<string, unknown>).default ??
            (entry as Record<string, unknown>).style)
          : undefined;
    expect(typeof target, 'package.json exports["./rpg.css"] must name a target file').toBe("string");
    const normalized = String(target).replace(/^\.\//, "");
    expect(normalized).toMatch(/\.css$/);
    expect(existsSync(path.join(PACKAGE_ROOT, normalized)), `rpg.css export target ${normalized} must exist`).toBe(true);
    const files = Array.isArray(pkg.files) ? pkg.files : [];
    const inFiles = files.some((item) => {
      const clean = item.replace(/^\.\//, "").replace(/\/$/, "");
      return normalized === clean || normalized.startsWith(`${clean}/`);
    });
    const inWorkspaceSource = normalized.startsWith("src/");
    expect(inFiles || inWorkspaceSource, `rpg.css export target ${normalized} must be under "files" or src/`).toBe(true);
  });
});
