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

const DEMO_HREF = "/contact?request=demo&program=science";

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

  it("routes both named actions to the exact localized Science demo URL", async () => {
    const view = await renderScience(locale);
    const hero = view.getByRole("heading", { level: 1 }).closest("section")!;
    const closing = view.getByTestId("overlapping-section");
    const found: HTMLElement[] = [];
    for (const [section, name] of [
      [hero, copy.hero.cta],
      [closing, copy.cta.buttons.requestDemo],
    ] as const) {
      const link = within(section).getByRole("link", { name });
      expect(link).toHaveAttribute(
        "href",
        `/${locale}/contact?request=demo&program=science`,
      );
      found.push(link);
    }
    expect(found[0]).not.toBe(found[1]);
  });

  it("control: every contact anchor keeps program=science as its only program value", async () => {
    const view = await renderScience(locale);
    const contactAnchors = Array.from(
      view.container.querySelectorAll<HTMLAnchorElement>("a[href]"),
    ).filter((link) => /\/contact\/?$/.test(new URL(link.href).pathname));
    expect(contactAnchors).toHaveLength(2);
    for (const link of contactAnchors) {
      expect(new URL(link.href).searchParams.getAll("program")).toEqual([
        "science",
      ]);
    }
  });

  it("gives every contact anchor request=demo and no key besides request and program", async () => {
    const view = await renderScience(locale);
    const contactAnchors = Array.from(
      view.container.querySelectorAll<HTMLAnchorElement>("a[href]"),
    ).filter((link) => /\/contact\/?$/.test(new URL(link.href).pathname));
    expect(contactAnchors).toHaveLength(2);
    for (const link of contactAnchors) {
      const { searchParams } = new URL(link.href);
      expect(searchParams.getAll("request")).toEqual(["demo"]);
      expect([...new Set(searchParams.keys())].sort()).toEqual([
        "program",
        "request",
      ]);
    }
  });

  it("passes the exact demo href to exactly two Link calls", async () => {
    await renderScience(locale);
    const contactCalls = vi
      .mocked(Link)
      .mock.calls.map(([props]) => props)
      .filter(({ href }) => String(href).startsWith("/contact"));
    expect(contactCalls.map(({ href }) => href)).toEqual([
      DEMO_HREF,
      DEMO_HREF,
    ]);
    for (const action of contactCalls) {
      expect(action.onClick).toBeUndefined();
      expect(action.onNavigate).toBeUndefined();
    }
  });

  it("shows the hero link and the closing link, each in its own section", async () => {
    const view = await renderScience(locale);
    const hero = view.getByRole("heading", { level: 1 }).closest("section")!;
    const closing = view.getByTestId("overlapping-section");
    for (const [section, name] of [
      [hero, copy.hero.cta],
      [closing, copy.cta.buttons.requestDemo],
    ] as const) {
      const link = within(section).getByRole("link", { name });
      expect(link, `${name}: the link is visible`).toBeVisible();
      expect(
        link.ownerDocument.defaultView?.getComputedStyle(link).fontSize,
        `${name}: the link has a non-zero font size`,
      ).not.toBe("0px");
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
