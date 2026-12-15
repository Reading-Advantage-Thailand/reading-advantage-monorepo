// @vitest-environment jsdom
/**
 * Contract for Green (Task 3.1): the scene takes the pack backdrop, and the boss art takes its fallback.
 * - components/rpg/scene.tsx: `Scene` gains the optional prop `pack?: PackId | "off"` (PackId from
 *   lib/rpg/subject-packs/schema). The `place` prop keeps its 13 values and `data-place` keeps the base place.
 *   The backdrop comes from `resolvePlaceBackdrop(place, pack ?? "off")` (lib/rpg/subject-packs/loader).
 * - A mapped place (kind "pack") renders, inside `.cq-backdrop`, two <picture> elements in this order:
 *   `picture.subject-backdrop--day`, then `picture.subject-backdrop--night`. The `.cq-backdrop` container takes
 *   the class `cq-backdrop--pack`. Each picture holds <source media="(min-width: 900px)" srcSet=<landscape file>>
 *   and <img src=<portrait file> alt="">. The night <img> takes loading="lazy"; the day <img> does not.
 * - No pack, pack "off", or a place the pack does not map (kind "base") renders today's markup: one <picture>,
 *   the base files, no `cq-backdrop--pack` class and no `subject-` class.
 * - lib/rpg/places.ts: `bossArt("ink-blot")` and `bossStrip("ink-blot", clip)` fall back to the shared
 *   `goblin-king` files. Every other art key keeps its own path.
 * - styles/subjects.css (new file): no @layer block; the rule
 *   `.cq-backdrop--pack img, .dark .cq-backdrop--pack img { filter: none }`; the day picture shows and the night
 *   picture hides by `display`: `.subject-backdrop--night` holds `display: none`; a `.dark` rule sets the day
 *   picture to `display: none` and the night picture to a `display` value that is not `none`. Every selector names
 *   `cq-backdrop--pack` or a `subject-` class and no other class except `dark`. Every rule that sets `filter` sits
 *   under `.cq-backdrop--pack`.
 * The test loads nothing through a variable specifier for Scene and places, because both modules exist today.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  declarationValue,
  findRuleBySelectors,
  parseCssRules,
  readSubjectsCss,
  scanFilterViolations,
  scanScopeViolations,
} from "@/__tests__/subject-skins/subjects-css";
import { bossArt, bossStrip, type Place } from "@/lib/rpg/places";
import { Scene } from "../scene";

afterEach(cleanup);

type PackProp = "math" | "zhongwen" | "off" | undefined;

/**
 * Renders a scene with an optional pack.
 * @param place The base place.
 * @param pack The pack prop.
 * @returns The container of the render.
 */
function renderScene(place: Place, pack: PackProp): HTMLElement {
  const props = pack === undefined ? {} : { pack };
  // The `pack` prop does not exist on Scene yet, so the call goes through a loose type until Green adds it.
  const SceneLoose = Scene as unknown as (p: { place: Place; pack?: PackProp; children: React.ReactNode }) => React.ReactElement;
  return render(
    <SceneLoose place={place} {...props}>
      <p>content</p>
    </SceneLoose>,
  ).container;
}

/**
 * Reads the day picture and the night picture of a pack scene, and fails an assertion when there are not two.
 * @param container The container of the render.
 * @returns The day picture and the night picture.
 */
function dayAndNight(container: HTMLElement): [Element, Element] {
  const pictures = [...container.querySelectorAll(".cq-backdrop picture")];
  expect(pictures, "a pack scene holds two pictures inside .cq-backdrop").toHaveLength(2);
  return [pictures[0], pictures[1]];
}

describe("Scene with a pack backdrop (FR-1, D-11, AC-17)", () => {
  it("renders two pictures inside .cq-backdrop, day then night, with the pack container class", () => {
    const container = renderScene("guild-hall", "zhongwen");
    const backdrop = container.querySelector(".cq-backdrop");
    expect(backdrop, "the scene holds a .cq-backdrop").not.toBeNull();
    expect(backdrop).toHaveClass("cq-backdrop--pack");
    const pictures = [...backdrop!.querySelectorAll("picture")];
    expect(pictures).toHaveLength(2);
    expect(pictures[0]).toHaveClass("subject-backdrop--day");
    expect(pictures[1]).toHaveClass("subject-backdrop--night");
    expect(pictures[0]).not.toHaveClass("subject-backdrop--night");
    expect(pictures[1]).not.toHaveClass("subject-backdrop--day");
  });

  it("gives each picture a landscape source and a portrait image with the four pack files (zhongwen guild-hall)", () => {
    const container = renderScene("guild-hall", "zhongwen");
    const [day, night] = dayAndNight(container);
    const daySource = day.querySelector("source");
    const nightSource = night.querySelector("source");
    expect(daySource).toHaveAttribute("media", "(min-width: 900px)");
    expect(nightSource).toHaveAttribute("media", "(min-width: 900px)");
    expect(daySource).toHaveAttribute("srcset", "/rpg/subjects/zhongwen/shophouse-lane-landscape-day.webp");
    expect(nightSource).toHaveAttribute("srcset", "/rpg/subjects/zhongwen/shophouse-lane-landscape-night.webp");
    expect(day.querySelector("img")).toHaveAttribute("src", "/rpg/subjects/zhongwen/shophouse-lane-portrait-day.webp");
    expect(night.querySelector("img")).toHaveAttribute("src", "/rpg/subjects/zhongwen/shophouse-lane-portrait-night.webp");
    expect(day.querySelectorAll("img")).toHaveLength(1);
    expect(night.querySelectorAll("img")).toHaveLength(1);
    expect(day.querySelector("img")).toHaveAttribute("alt", "");
    expect(night.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("gives the Math pack its own scene files for the same base place (math guild-hall)", () => {
    const container = renderScene("guild-hall", "math");
    const [day, night] = dayAndNight(container);
    expect(day.querySelector("source")).toHaveAttribute("srcset", "/rpg/subjects/math/market-square-landscape-day.webp");
    expect(night.querySelector("img")).toHaveAttribute("src", "/rpg/subjects/math/market-square-portrait-night.webp");
  });

  it("lets the night image load lazily and the day image load at once", () => {
    const container = renderScene("guild-hall", "zhongwen");
    const [day, night] = dayAndNight(container);
    expect(night.querySelector("img")).toHaveAttribute("loading", "lazy");
    expect(day.querySelector("img")).not.toHaveAttribute("loading", "lazy");
  });

  it("keeps data-place as the base place for a mapped place", () => {
    const container = renderScene("clearing", "zhongwen");
    expect(container.querySelector("[data-place]")).toHaveAttribute("data-place", "clearing");
    expect(container.querySelector(".cq-backdrop picture img")).toHaveAttribute("src", "/rpg/subjects/zhongwen/shophouse-lane-portrait-day.webp");
  });

  it("keeps the content inside .cq-content", () => {
    const container = renderScene("guild-hall", "zhongwen");
    expect(container.querySelector(".cq-content")).toHaveTextContent("content");
  });
});

describe("Scene without a pack keeps the base backdrop (FR-6)", () => {
  it.each<[string, PackProp]>([
    ["no pack prop", undefined],
    ["pack off", "off"],
  ])("renders one picture with the base files for %s", (_label, pack) => {
    const container = renderScene("guild-hall", pack);
    const pictures = container.querySelectorAll(".cq-backdrop picture");
    expect(pictures).toHaveLength(1);
    expect(container.querySelector(".cq-backdrop")).not.toHaveClass("cq-backdrop--pack");
    expect(container.querySelector("source")).toHaveAttribute("srcset", "/rpg/backdrops/guild-hall-d.webp");
    expect(container.querySelector(".cq-backdrop img")).toHaveAttribute("src", "/rpg/backdrops/guild-hall-p.webp");
    expect(container.innerHTML).not.toContain("subject-");
    expect(container.innerHTML).not.toContain("/rpg/subjects/");
  });

  it("gives no pack markup for a place that the pack does not map (math arena falls back to the shared arena)", () => {
    const container = renderScene("arena", "math");
    expect(container.querySelectorAll(".cq-backdrop picture")).toHaveLength(1);
    expect(container.querySelector(".cq-backdrop")).not.toHaveClass("cq-backdrop--pack");
    expect(container.querySelector(".cq-backdrop img")).toHaveAttribute("src", "/rpg/backdrops/arena-p.webp");
    expect(container.querySelector("[data-place]")).toHaveAttribute("data-place", "arena");
    expect(container.innerHTML).not.toContain("/rpg/subjects/");
  });

  it("control: the same place with the zhongwen pack renders the pack backdrop", () => {
    const container = renderScene("arena", "zhongwen");
    expect(container.querySelectorAll(".cq-backdrop picture")).toHaveLength(2);
    expect(container.querySelector(".cq-backdrop img")).toHaveAttribute("src", "/rpg/subjects/zhongwen/fresh-market-portrait-day.webp");
  });
});

describe("boss art fallback (D-19)", () => {
  it("sends the ink-blot front file to the shared goblin-king front file", () => {
    expect(bossArt("goblin-king")).toBe("/rpg/kit/boss/goblin-king-front.webp");
    expect(bossArt("ink-blot")).toBe("/rpg/kit/boss/goblin-king-front.webp");
  });

  it.each(["idle", "hit", "death"] as const)("sends the ink-blot %s strip to the shared goblin-king strip", (clip) => {
    expect(bossStrip("goblin-king", clip)).toBe(`/rpg/kit/boss/goblin-king-${clip}-strip.png`);
    expect(bossStrip("ink-blot", clip)).toBe(`/rpg/kit/boss/goblin-king-${clip}-strip.png`);
  });

  it("control: every other art key keeps its own path", () => {
    expect(bossArt("lich")).toBe("/rpg/kit/boss/lich-front.webp");
    expect(bossArt("dragon-fire")).toBe("/rpg/kit/boss/dragon-fire-front.webp");
    expect(bossStrip("iron-golem", "hit")).toBe("/rpg/kit/boss/iron-golem-hit-strip.png");
  });
});

describe("styles/subjects.css (D-11, D-14)", () => {
  const css = readSubjectsCss();

  it("exists and holds rules (a non-empty rule set)", () => {
    expect(css, "Red: apps/primary-advantage/styles/subjects.css must exist").not.toBeNull();
    expect(parseCssRules(css ?? "").length).toBeGreaterThan(0);
  });

  it("holds no @layer block, so its rules beat the layered rules of rpg.css", () => {
    expect(css).not.toBeNull();
    expect(css).not.toMatch(/@layer\b/);
  });

  it("holds the filter rule under both selectors with `filter: none`", () => {
    expect(css).not.toBeNull();
    const rule = findRuleBySelectors(css ?? "", [".cq-backdrop--pack img", ".dark .cq-backdrop--pack img"]);
    expect(rule, "a rule with the two selectors `.cq-backdrop--pack img` and `.dark .cq-backdrop--pack img`").toBeDefined();
    expect(declarationValue(rule!.body, "filter")).toBe("none");
  });

  it("hides the night picture by default and swaps the two pictures under .dark", () => {
    expect(css).not.toBeNull();
    const rules = parseCssRules(css ?? "");
    const night = rules.find((rule) => rule.selectors.some((s) => !s.includes(".dark") && s.includes(".subject-backdrop--night")));
    expect(night, "a non-dark rule for .subject-backdrop--night").toBeDefined();
    expect(declarationValue(night!.body, "display")).toBe("none");
    const darkDay = rules.find((rule) => rule.selectors.some((s) => s.includes(".dark") && s.includes(".subject-backdrop--day")));
    const darkNight = rules.find((rule) => rule.selectors.some((s) => s.includes(".dark") && s.includes(".subject-backdrop--night")));
    expect(declarationValue(darkDay?.body ?? "", "display")).toBe("none");
    const nightDisplay = declarationValue(darkNight?.body ?? "", "display");
    expect(nightDisplay).toBeDefined();
    expect(nightDisplay).not.toBe("none");
  });

  it("names the pack container class or a subject- class in every selector, and no other class but dark", () => {
    expect(css).not.toBeNull();
    expect(scanScopeViolations(css ?? "")).toEqual([]);
  });

  it("puts every filter rule under .cq-backdrop--pack", () => {
    expect(css).not.toBeNull();
    expect(scanFilterViolations(css ?? "")).toEqual([]);
  });
});

describe("CSS scanners (controls, A7)", () => {
  const good = ".cq-backdrop--pack img, .dark .cq-backdrop--pack img { filter: none }\n.subject-backdrop--night { display: none }\n";

  it("accepts a clean stylesheet", () => {
    expect(scanScopeViolations(good)).toEqual([]);
    expect(scanFilterViolations(good)).toEqual([]);
  });

  it("control: an injected bare selector is reported", () => {
    expect(scanScopeViolations(`${good}img { opacity: 1 }`)).toEqual(["img"]);
  });

  it("control: an injected foreign class is reported, also next to the dark class", () => {
    expect(scanScopeViolations(`${good}.dark .cq-panel { color: red }`)).toEqual([".dark .cq-panel"]);
    expect(scanScopeViolations(`${good}.dark { color: red }`)).toEqual([".dark"]);
  });

  it("control: an injected .cq-backdrop img filter rule is reported", () => {
    expect(scanFilterViolations(`${good}.cq-backdrop img { filter: none }`)).toEqual([".cq-backdrop img"]);
  });

  it("control: the rule finder does not match a different selector list", () => {
    expect(findRuleBySelectors(".cq-backdrop img { filter: none }", [".cq-backdrop--pack img", ".dark .cq-backdrop--pack img"])).toBeUndefined();
  });

  it("walks @media blocks and skips @font-face", () => {
    const css = `@font-face { font-family: X; src: url(a.woff2) }\n@media (min-width: 900px) { .subject-a { color: red } }`;
    expect(parseCssRules(css).map((rule) => rule.selectors)).toEqual([[".subject-a"]]);
  });
});
