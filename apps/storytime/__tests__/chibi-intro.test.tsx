// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Layout from "../app/[locale]/st/layout";
import Loading from "../app/[locale]/st/loading";
import messages from "../messages/en.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: keyof typeof messages.ChibiIntro) => messages.ChibiIntro[key],
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("shows the Sprouts intro once and then shows the family loading loop", async () => {
  const layout = await Layout({ children: <Loading /> });
  const first = render(layout);
  expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("Chibi Sprouts");
  expect(screen.queryByRole("status")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Skip" }));
  expect(localStorage.getItem("chibi-sprouts-intro-seen-v1")).toBe("1");
  first.unmount();
  render(layout);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("status").querySelector("img")?.getAttribute("src")).toBe("/chibi-intro/loop-poster.jpg");
});
