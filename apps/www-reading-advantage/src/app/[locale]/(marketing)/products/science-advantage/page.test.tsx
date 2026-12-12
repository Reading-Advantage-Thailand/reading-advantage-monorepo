import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import ScienceAdvantage from "@/app/[locale]/(marketing)/products/science-advantage/page";

const DEMO_HREF = "/contact?request=demo&program=science";
const HERO_LABEL = "pages.products.scienceAdvantage.hero.cta";
const CLOSING_LABEL = "pages.products.scienceAdvantage.cta.buttons.requestDemo";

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

  it("1.1 hero demo link routes to the contact page with request=demo and program=science", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const link = screen.getByText(HERO_LABEL).closest("a");
    expect(link).toHaveAttribute("href", DEMO_HREF);
  });

  it("1.2 CTA replacement link routes to the contact page with request=demo and program=science", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const link = screen.getByText(CLOSING_LABEL).closest("a");
    expect(link).toHaveAttribute("href", DEMO_HREF);
  });

  it("1.4 control: each demo link keeps program=science as its only program value", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    for (const label of [HERO_LABEL, CLOSING_LABEL]) {
      const href = screen.getByText(label).closest("a")?.getAttribute("href");
      expect(href, `${label}: the anchor has an href`).toBeTruthy();
      const url = new URL(href!, "https://example.test");
      expect(url.pathname, `${label}: path`).toBe("/contact");
      expect(url.searchParams.getAll("program"), `${label}: program`).toEqual([
        "science",
      ]);
    }
  });

  it("1.6 each demo link carries request=demo and no key besides request and program", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    for (const label of [HERO_LABEL, CLOSING_LABEL]) {
      const href = screen.getByText(label).closest("a")?.getAttribute("href");
      expect(href, `${label}: the anchor has an href`).toBeTruthy();
      const url = new URL(href!, "https://example.test");
      expect(url.pathname, `${label}: path`).toBe("/contact");
      expect(
        [...new Set(url.searchParams.keys())].sort(),
        `${label}: the query keys`,
      ).toEqual(["program", "request"]);
      expect(url.searchParams.getAll("request"), `${label}: request`).toEqual([
        "demo",
      ]);
      expect(url.searchParams.getAll("program"), `${label}: program`).toEqual([
        "science",
      ]);
    }
  });

  it("1.5 the page holds exactly two contact anchors and both carry the demo href", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    const { container } = render(ui);
    const contactHrefs = Array.from(
      container.querySelectorAll("a[href]"),
      (a) => a.getAttribute("href"),
    ).filter((href) => href!.startsWith("/contact"));
    expect(contactHrefs).toEqual([DEMO_HREF, DEMO_HREF]);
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
    expect(own).toContain("bg-rose-800");
    expect(own).toContain("text-white");
    const otherBg = own.filter(
      (token) => token.startsWith("bg-") && token !== "bg-rose-800",
    );
    expect(otherBg).toEqual([]);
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
    const own = (link!.getAttribute("class") ?? "").split(/\s+/);
    expect(own).toContain("text-white");
    expect(own).toContain("bg-rose-800");
    const otherBg = own.filter(
      (token) => token.startsWith("bg-") && token !== "bg-rose-800",
    );
    expect(otherBg).toEqual([]);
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
    const own = (link!.getAttribute("class") ?? "").split(/\s+/);
    expect(own).toContain("hover:bg-rose-800");
    const otherHoverBg = own.filter(
      (token) =>
        token.startsWith("hover:bg-") && token !== "hover:bg-rose-800",
    );
    expect(otherHoverBg).toEqual([]);
    const hoverGradients = own.filter((token) =>
      /^(hover:bg-gradient-|hover:from-|hover:via-|hover:to-)/.test(token),
    );
    expect(hoverGradients).toEqual([]);
    const otherHoverText = own.filter(
      (token) =>
        token.startsWith("hover:text-") && token !== "hover:text-white",
    );
    expect(otherHoverText).toEqual([]);
  });

  it("4 closing link href is the demo intent URL (A-6)", async () => {
    const ui = await ScienceAdvantage({ params: Promise.resolve({ locale: "en" }) } as never);
    render(ui);
    const link = screen.getByText(CLOSING_LABEL).closest("a");
    expect(link).toHaveAttribute("href", DEMO_HREF);
  });
});
