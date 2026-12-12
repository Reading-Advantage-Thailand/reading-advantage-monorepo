import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import ScienceAdvantage from "@/app/[locale]/(marketing)/products/science-advantage/page";

afterEach(() => {
  cleanup();
});

describe("ScienceAdvantage", () => {
  it("renders full-bleed image break", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    expect(screen.getByTestId("image-break")).toBeInTheDocument();
  });

  it("renders editorial 2-column layout", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    expect(screen.getByTestId("editorial-layout")).toBeInTheDocument();
  });

  it("renders overlapping section", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    expect(screen.getByTestId("overlapping-section")).toBeInTheDocument();
  });

  it("renders large value cards", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const cards = screen.getAllByTestId("value-card");
    expect(cards.length).toBeGreaterThanOrEqual(3);
  });

  it("1.1 hero demo link routes to the contact page with program=science", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const link = screen
      .getByText("pages.products.scienceAdvantage.hero.cta")
      .closest("a");
    expect(link).toHaveAttribute("href", "/contact?program=science");
  });

  it("1.2 CTA replacement link routes to the contact page with program=science", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const link = screen
      .getByText("pages.products.scienceAdvantage.cta.buttons.requestDemo")
      .closest("a");
    expect(link).toHaveAttribute("href", "/contact?program=science");
  });

  it("1.3 page holds no form element and no email input", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    expect(document.querySelector("form")).toBeNull();
    expect(document.querySelector("input[type=email]")).toBeNull();
  });

  it("1 closing link uses a solid background class and no gradient class (A-6)", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const link = screen
      .getByText("pages.products.scienceAdvantage.cta.buttons.requestDemo")
      .closest("a");
    expect(link).not.toBeNull();
    const own = (link!.getAttribute("class") ?? "").split(/\s+/);
    expect(
      own.includes("bg-rose-800") || own.includes("bg-white"),
    ).toBe(true);
    const scoped = `${link!.getAttribute("class") ?? ""} ${link!.parentElement?.getAttribute("class") ?? ""}`
      .split(/\s+/)
      .filter((token) => /^(hover:)?(bg-gradient-|from-|via-|to-)/.test(token));
    expect(scoped).toEqual([]);
  });

  it("2 closing link keeps the white label class on a non-gradient background (A-6)", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const link = screen
      .getByText("pages.products.scienceAdvantage.cta.buttons.requestDemo")
      .closest("a");
    expect(link).not.toBeNull();
    expect((link!.getAttribute("class") ?? "").split(/\s+/)).toContain(
      "text-white",
    );
    const scoped = `${link!.getAttribute("class") ?? ""} ${link!.parentElement?.getAttribute("class") ?? ""}`
      .split(/\s+/)
      .filter((token) => /^(hover:)?(bg-gradient-|from-|via-|to-)/.test(token));
    expect(scoped).toEqual([]);
  });

  it("3 edge: closing link hover state is also solid with no gradient class (A-6)", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const link = screen
      .getByText("pages.products.scienceAdvantage.cta.buttons.requestDemo")
      .closest("a");
    expect(link).not.toBeNull();
    const hoverGradients = (link!.getAttribute("class") ?? "")
      .split(/\s+/)
      .filter((token) =>
        /^(hover:bg-gradient-|hover:from-|hover:via-|hover:to-)/.test(token),
      );
    expect(hoverGradients).toEqual([]);
  });

  it("4 control: closing link href is still /contact?program=science (A-6)", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const link = screen
      .getByText("pages.products.scienceAdvantage.cta.buttons.requestDemo")
      .closest("a");
    expect(link).toHaveAttribute("href", "/contact?program=science");
  });
});
