import { cleanup, render, within } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/locales/en";
import th from "@/locales/th";
import zh from "@/locales/zh";
import { getScopedI18n } from "@/locales/server";
import { LocaleProvider } from "@/providers/locale-provider";
import ScienceAdvantage from "./page";

vi.unmock("@/locales/navigation");

const catalogs = { en, th, zh };

async function renderPage(locale: keyof typeof catalogs) {
  const messages = catalogs[locale];
  vi.mocked(getScopedI18n).mockResolvedValueOnce(
    createTranslator({ locale, messages, namespace: "pages.products.scienceAdvantage" }),
  );
  const page = await ScienceAdvantage({ params: Promise.resolve({ locale }) });
  return render(<LocaleProvider locale={locale} messages={messages}>{page}</LocaleProvider>);
}

afterEach(cleanup);

describe.each(["en", "th", "zh"] as const)("Science page links (%s)", (locale) => {
  it("lists every anchor destination and its decoded query in document order", async () => {
    const view = await renderPage(locale);
    const anchors = Array.from(view.container.querySelectorAll("a"));
    const href = `/${locale}/contact?request=demo&program=science`;
    expect(anchors.map((a) => a.getAttribute("href"))).toEqual([href, href]);
    for (const anchor of anchors) {
      expect([...new URL(anchor.href).searchParams]).toEqual([
        ["request", "demo"],
        ["program", "science"],
      ]);
    }
  });

  it("keeps both demo actions accessible for same-tab keyboard navigation", async () => {
    const view = await renderPage(locale);
    const copy = catalogs[locale].pages.products.scienceAdvantage;
    const hero = view.getByRole("heading", { level: 1 }).closest("section")!;
    const actions = [
      within(hero).getByRole("link", { name: copy.hero.cta }),
      within(view.getByTestId("overlapping-section")).getByRole("link", { name: copy.cta.buttons.requestDemo }),
    ];
    expect(Array.from(view.container.querySelectorAll("a"))).toEqual(actions);
    for (const link of actions) {
      expect(link).toBeVisible();
      expect(link).toHaveAccessibleName(/\S/);
      expect(link.closest("[inert]")).toBeNull();
      expect(link.tabIndex).toBe(0);
      expect(link).not.toHaveAttribute("download");
      expect(["", "_self"]).toContain((link.getAttribute("target") ?? "").toLowerCase());
    }
  });

  it("offers navigation without a form, email field, or submit control", async () => {
    const view = await renderPage(locale);
    expect(view.container.querySelector('form, input[type="email"], input[type="submit"], input[type="image"]')).toBeNull();
    const buttons = Array.from(view.container.querySelectorAll("button"));
    expect(buttons.filter((button) => button.type === "submit")).toEqual([]);
  });
});
