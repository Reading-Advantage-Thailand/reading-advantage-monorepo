import type { ComponentProps } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BlendedLearning from "@/app/[locale]/(marketing)/services/blended-learning/page";
import { computedForElement } from "@/__tests__/fixtures/real-css";
import {
  en as enBlendedLearning,
  th as thBlendedLearning,
} from "@/locales/pages/blended-learning";

const { levelLookups } = vi.hoisted(() => ({ levelLookups: [] as string[] }));

vi.mock("@/locales/server", () => ({
  getScopedI18n: vi.fn(async (scope: string) => (key: string) => {
    if (key.startsWith("levels.levels.")) {
      levelLookups.push(`${scope}.${key}`);
    }
    return `${scope}.${key}`;
  }),
}));

vi.mock("next/image", () => ({
  default: (props: ComponentProps<"img">) => <img {...props} />,
}));

afterEach(() => {
  cleanup();
  levelLookups.length = 0;
});

/**
 * Collects the level texts that the page rendered.
 * @param container The rendered container.
 * @returns The level texts in render order.
 */
function renderedLevelTexts(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("div"))
    .filter((element) => element.children.length === 0)
    .map((element) => element.textContent ?? "")
    .filter((text) => /^pages\.blendedLearning\.levels\.levels\.\d+$/.test(text));
}

describe("Blended Learning overview layout", () => {
  it("uses the specified asymmetric desktop split", async () => {
    const rendered = render(await BlendedLearning());
    const grid = rendered.container.querySelector("#overview .grid");
    const columns = grid ? Array.from(grid.children) : [];

    expect(
      grid instanceof HTMLElement
        ? computedForElement(grid, ["grid-template-columns"])[
            "grid-template-columns"
          ]
        : "",
    ).toBe("repeat(12, minmax(0, 1fr))");
    expect(
      columns[0] instanceof HTMLElement
        ? computedForElement(columns[0], ["grid-column"])["grid-column"]
        : "",
    ).toBe("span 7 / span 7");
    expect(
      columns[1] instanceof HTMLElement
        ? computedForElement(columns[1], ["grid-column"])["grid-column"]
        : "",
    ).toBe("span 5 / span 5");
  });
});

describe("Blended Learning levels", () => {
  it("reads only the levels that the locale content holds", async () => {
    levelLookups.length = 0;
    const rendered = render(await BlendedLearning());

    const localeLevelCount = enBlendedLearning.levels.levels.length;
    expect(localeLevelCount, "en locale levels: 3").toBe(3);
    expect(
      thBlendedLearning.levels.levels.length,
      "th locale levels: 3",
    ).toBe(3);

    const levelTexts = renderedLevelTexts(rendered.container);
    expect(levelTexts, "rendered levels: 3").toHaveLength(localeLevelCount);
    expect(levelTexts).toEqual([
      "pages.blendedLearning.levels.levels.0",
      "pages.blendedLearning.levels.levels.1",
      "pages.blendedLearning.levels.levels.2",
    ]);

    expect(levelLookups, "level lookups: indexes 0 to 2").toEqual([
      "pages.blendedLearning.levels.levels.0",
      "pages.blendedLearning.levels.levels.1",
      "pages.blendedLearning.levels.levels.2",
    ]);
  });
});
