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

  it("1.4 edge: every hash link points to an id that exists in the document", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const links = Array.from(document.querySelectorAll("a[href^='#']"));
    const dangling = links.filter((link) => {
      const target = link.getAttribute("href")!.slice(1);
      return target.length > 0 && document.getElementById(target) === null;
    });
    expect(dangling.map((link) => link.getAttribute("href"))).toEqual([]);
  });
});
