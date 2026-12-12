import { cleanup, render, within } from "@testing-library/react";
import { createTranslator } from "next-intl";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/locales/en";
import th from "@/locales/th";
import zh from "@/locales/zh";
import { Link } from "@/locales/navigation";
import { getScopedI18n } from "@/locales/server";
import { LocaleProvider } from "@/providers/locale-provider";
import ScienceAdvantage from "./page";

// Observe the page's props without replacing the locale router with a plain anchor.
vi.mock("@/locales/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/locales/navigation")>();
  return {
    ...actual,
    Link: vi.fn((props: ComponentProps<typeof actual.Link>) => (
      <actual.Link {...props} />
    )),
  };
});

const catalogs = { en, th, zh };
type Locale = keyof typeof catalogs;

async function renderScience(locale: Locale, omitWaitlist = false) {
  const science = { ...catalogs[locale].pages.products.scienceAdvantage };
  if (omitWaitlist) Reflect.deleteProperty(science, "waitlist");
  const messages = { pages: { products: { scienceAdvantage: science } } };
  vi.mocked(getScopedI18n).mockImplementationOnce(async (namespace) => {
    expect(namespace).toBe("pages.products.scienceAdvantage");
    return createTranslator({
      locale,
      messages,
      namespace: "pages.products.scienceAdvantage",
      onError(error) {
        throw error;
      },
    });
  });
  const page = await ScienceAdvantage({ params: Promise.resolve({ locale }) });
  return render(
    <LocaleProvider locale={locale} messages={messages}>
      {page}
    </LocaleProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.mocked(Link).mockClear();
});

describe.each(["en", "th", "zh"] as const)("Science demo (%s)", (locale) => {
  const copy = catalogs[locale].pages.products.scienceAdvantage;

  it("routes both named actions to the same localized Science contact URL", async () => {
    const view = await renderScience(locale);
    const hero = view.getByRole("heading", { level: 1 }).closest("section")!;
    const closing = view.getByTestId("overlapping-section");
    for (const [section, name] of [
      [hero, copy.hero.cta],
      [closing, copy.cta.buttons.requestDemo],
    ] as const) {
      expect(within(section).getByRole("link", { name })).toHaveAttribute(
        "href",
        `/${locale}/contact?program=science`,
      );
    }
    for (const link of view.container.querySelectorAll<HTMLAnchorElement>(
      "a[href]",
    )) {
      const url = new URL(link.href);
      if (/\/contact\/?$/.test(url.pathname)) {
        expect(url.searchParams.getAll("program")).toEqual(["science"]);
      }
    }
    const actions = vi
      .mocked(Link)
      .mock.calls.map(([props]) => props)
      .filter(({ href }) => href === "/contact?program=science");
    expect(actions).toHaveLength(2);
    for (const action of actions) {
      expect(action.onClick).toBeUndefined();
      expect(action.onNavigate).toBeUndefined();
    }
  });

  it("keeps anchors named and resolvable without waitlist controls", async () => {
    const { container } = await renderScience(locale);
    expect(
      container.querySelector("form, input, button[type=submit]"),
    ).toBeNull();
    const ids = Array.from(container.querySelectorAll("[id]"), (el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    const anchors = container.querySelectorAll<HTMLAnchorElement>("a");
    expect(anchors.length).toBeGreaterThanOrEqual(2);
    for (const anchor of anchors) {
      expect(anchor).toHaveAccessibleName(/\S/);
      const href = anchor.getAttribute("href")?.trim();
      expect(href).toBeTruthy();
      expect(anchor.protocol).not.toBe("javascript:");
      if (href?.startsWith("#")) {
        expect(href).not.toBe("#waitlist");
        expect(ids).toContain(decodeURIComponent(href.slice(1)));
      }
    }
  });

  it("keeps the legacy waitlist messages without reading them to render the CTA", async () => {
    expect(copy.waitlist).toMatchObject({
      heading: expect.stringMatching(/\S/),
      description: expect.stringMatching(/\S/),
      form: {
        placeholder: expect.stringMatching(/\S/),
        button: expect.stringMatching(/\S/),
      },
    });
    const view = await renderScience(locale, true);
    const closing = within(view.getByTestId("overlapping-section"));
    expect(
      closing.getByRole("heading", { name: copy.cta.heading }),
    ).toBeVisible();
    expect(closing.getByText(copy.cta.description)).toBeVisible();
    expect(
      closing.getByRole("link", { name: copy.cta.buttons.requestDemo }),
    ).toBeVisible();
  });
});
