import { cleanup, render, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Home from "../(home)/page";
import ContactPage from "./page";
import * as homeLabels from "@/locales/pages/home";

const translation = vi.hoisted(() => ({ purpose: "Purpose label" }));
vi.mock("@/locales/server", () => ({
  getScopedI18n: async (scope: string) => (key: string) => {
    if (scope === "pages.home" && key === "hero.cta") return translation.purpose;
    if (scope === "pages.products.scienceAdvantage" && key === "hero.title") return "Program label";
    return `${scope}.${key}`;
  },
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  translation.purpose = "Purpose label";
});

const bare = "mailto:support@reading-advantage.com";
const nextStep = "pages.contact.email.description";
const generic = "pages.contact.subtitle";
type Query = Record<string, string | string[]>;

function expectEmailActions(container: HTMLElement, href: string) {
  const links = Array.from(container.querySelectorAll("a[href^='mailto:']"));
  expect(links.map((a) => a.getAttribute("href"))).toEqual([href, href, href]);
}

function expectNoExternalQueryValue(container: HTMLElement, values: string[]) {
  const origin = "https://site.example";
  for (const anchor of container.querySelectorAll("a[href]")) {
    const url = new URL(anchor.getAttribute("href")!, origin);
    if (url.host && url.origin !== origin) {
      for (const value of url.searchParams.values()) {
        expect(values).not.toContain(value);
      }
    }
  }
}

it.each(["en", "th", "zh"] as const)("uses the %s home label for all three demo subjects", async (locale) => {
  const label = homeLabels[locale].hero.cta;
  translation.purpose = label;
  const { container, getByText } = render(await ContactPage({
    searchParams: Promise.resolve({ request: "demo" }),
  }));
  expect(getByText(label, { exact: true })).toBeVisible();
  expectEmailActions(container, `${bare}?subject=${encodeURIComponent(label)}`);
});

const cases: [string, Query, string[], boolean][] = [
  ["known pair", { request: "demo", program: "science" }, ["Purpose label", "Program label", nextStep], true],
  ["known request only", { request: "demo", program: "unlisted-program" }, ["Purpose label", nextStep], true],
  ["known program only", { request: "unlisted-request", program: "science" }, ["Program label", nextStep], false],
  ["unknown pair", { request: "unlisted-request", program: "unlisted-program" }, [generic], false],
  ["leading space", { request: " demo" }, [generic], false],
  ["trailing space", { request: "demo " }, [generic], false],
  ["literal percent text", { request: "de%6Do" }, [generic], false],
  ["mixed case and percent text", { request: "De%6Do" }, [generic], false],
  ["decoded request with tracking", Object.fromEntries(new URLSearchParams("utm_source=campaign-marker&request=%64emo")), ["Purpose label", nextStep], true],
  ["repeated program", { program: ["science", "unlisted-program"], request: "demo" }, ["Purpose label", nextStep], true],
  ["repeated request", { request: ["unlisted-request", "demo"], program: "science" }, ["Program label", nextStep], false],
];

it.each(cases)("renders the exact arrival for %s", async (_name, query, lines, subject) => {
  const { container, getByRole } = render(await ContactPage({ searchParams: Promise.resolve(query) }));
  const hero = getByRole("heading", { level: 1 }).closest("section")!;
  expect(within(hero).getAllByRole("paragraph").map((p) => p.textContent)).toEqual([
    "pages.contact.description", ...lines,
  ]);
  expectEmailActions(container, subject ? `${bare}?subject=Purpose%20label` : bare);
  const values = Object.values(query).flat();
  expectNoExternalQueryValue(container, values);
  const outputs = [
    container.textContent,
    ...Array.from(container.querySelectorAll("*")).flatMap((el) =>
      Array.from(el.attributes, (attr) => attr.value)),
  ];
  for (const raw of values) {
    expect(outputs.some((out) => out?.includes(raw)), `unexpected query value: ${raw}`).toBe(false);
  }
});

it("sends only the hero and impact demo links to the contact query", async () => {
  vi.stubGlobal("IntersectionObserver", class {
    observe() {}
    disconnect() {}
    unobserve() {}
  });
  const { container, getByRole } = render(await Home({ params: Promise.resolve({ locale: "en" }) }));
  const demoLinks = ["Purpose label", "pages.home.impact.cta"].map((name) =>
    getByRole("link", { name }));
  for (const link of demoLinks) expect(link).toHaveAttribute("href", "/contact?request=demo");
  expect(Array.from(container.querySelectorAll("a[href^='/contact?']"))).toEqual(demoLinks);
  expectNoExternalQueryValue(container, ["demo"]);
});
