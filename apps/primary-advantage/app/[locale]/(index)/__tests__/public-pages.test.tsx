// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { createTranslator } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import th from "../../../../messages/th.json";
import cn from "../../../../messages/cn.json";
import tw from "../../../../messages/tw.json";
import vi_ from "../../../../messages/vi.json";
import { withPublicFallback } from "@/i18n/public-fallback";

type Messages = Record<string, unknown>;
const MESSAGES: Record<string, Messages> = {
  en,
  th,
  cn,
  tw,
  vi: withPublicFallback(vi_ as Messages, en as Messages),
};

const state = vi.hoisted(() => ({ locale: "en", redirects: [] as unknown[] }));

vi.mock("next-intl/server", () => ({
  getLocale: async () => state.locale,
  getTranslations: async (arg: string | { locale?: string; namespace: string }) => {
    const namespace = typeof arg === "string" ? arg : arg.namespace;
    const locale = typeof arg === "string" ? state.locale : (arg.locale ?? state.locale);
    return createTranslator({ locale, messages: MESSAGES[locale], namespace } as never);
  },
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  permanentRedirect: (args: unknown) => {
    state.redirects.push(args);
    throw new Error("NEXT_REDIRECT");
  },
}));

import Home from "../page";
import AboutPage from "../about/page";
import ContactPage from "../contact/page";
import BooksPage from "../books/page";
import AuthorsPage from "../authors/page";

afterEach(cleanup);

const PAGES: { name: string; page: () => Promise<ReactElement>; title: (m: Messages) => string }[] = [
  { name: "home", page: Home, title: (m) => (m.PublicHome as { hero: { title: string } }).hero.title },
  { name: "about", page: AboutPage, title: (m) => (m.PublicAbout as { title: string }).title },
  { name: "contact", page: ContactPage, title: (m) => (m.PublicContact as { title: string }).title },
  { name: "books", page: BooksPage, title: (m) => (m.PublicBooks as { title: string }).title },
];

const BOOK_TEXTS_EN = [
  "Pre-A1 (A0). First stories and short informational texts about school, family, friends, and the world around them. Books: Primary Advantage Origins 2, Primary Advantage Origins 3.1, and Primary Advantage Origins 3.2.",
  "A1. Longer stories and texts, with new words in each lesson, for students who can read simple English. Books: Primary Advantage Quest 4.",
  "A2. Stories and informational texts for students who read with more confidence.",
];

const BOOK_TEXTS_TH = [
  "ระดับ Pre-A1 (A0) เรื่องอ่านชุดแรกและบทความให้ความรู้สั้น ๆ เกี่ยวกับโรงเรียน ครอบครัว เพื่อน และโลกรอบตัวเด็ก หนังสือ: Primary Advantage Origins 2, Primary Advantage Origins 3.1 และ Primary Advantage Origins 3.2",
  "ระดับ A1 เรื่องอ่านและบทความที่ยาวขึ้น มีคำศัพท์ใหม่ในทุกบทเรียน สำหรับนักเรียนที่อ่านภาษาอังกฤษง่าย ๆ ได้ หนังสือ: Primary Advantage Quest 4",
  "ระดับ A2 เรื่องอ่านและบทความให้ความรู้ สำหรับนักเรียนที่อ่านได้อย่างมั่นใจมากขึ้น",
];

describe("the public pages", () => {
  for (const locale of Object.keys(MESSAGES)) {
    it(`render every page in ${locale} with its title and no form`, async () => {
      state.locale = locale;
      for (const { page, title } of PAGES) {
        const { container, unmount } = render(await page());
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title(MESSAGES[locale]));
        expect(container.querySelector("form")).toBeNull();
        unmount();
      }
    });
  }

  it("links the free trial call to the contact links", async () => {
    state.locale = "en";
    render(await Home());
    expect(screen.getByRole("link", { name: en.PublicSite.trialCta })).toHaveAttribute("href", "#contact");
    expect(document.getElementById("contact")).not.toBeNull();
    expect(screen.getByRole("link", { name: /LINE Official Account/ })).toHaveAttribute("href", "https://line.me/ti/p/Pf7_EF98Pv");
  });

  it("links For schools to the Blended Learning panel of the About page", async () => {
    state.locale = "en";
    render(await Home());
    expect(screen.getByRole("link", { name: en.PublicHome.hero.forSchools })).toHaveAttribute("href", "/about#schools");
    cleanup();
    render(await AboutPage());
    expect(document.getElementById("schools")).toHaveTextContent(en.PublicAbout.schools.title);
  });

  it("gives phones the phone captures and wide screens the desktop capture of the shrine", async () => {
    state.locale = "en";
    const { container } = render(await Home());
    const images = [...container.querySelectorAll("img")].map((img) => img.getAttribute("src"));
    expect(images.filter((src) => src?.includes("-desktop"))).toEqual([]);
    const hero = screen.getByRole("img", { name: en.PublicHome.inside.hero.alt });
    expect(hero).toHaveAttribute("src", "/landing/heroes-phone.webp");
    const source = hero.parentElement?.querySelector("source");
    expect(source).toHaveAttribute("media", "(min-width: 768px)");
    expect(source).toHaveAttribute("srcset", "/landing/heroes-desktop.webp");
  });

  it("links families to the Tutor Advantage page of the www site in the visitor's language", async () => {
    state.locale = "cn";
    render(await AboutPage());
    expect(screen.getByRole("link", { name: (cn as Messages as { PublicAbout: { families: { link: string } } }).PublicAbout.families.link })).toHaveAttribute(
      "href",
      "https://www.reading-advantage.com/zh/products/tutor-advantage",
    );
  });

  it("shows the flat covers of each series in book order, and none for Adventure", async () => {
    state.locale = "en";
    render(await BooksPage());
    const covers = (name: string) => [...screen.getByRole("heading", { name }).parentElement!.querySelectorAll("img")].map((img) => img.getAttribute("alt"));
    const { covers: alt, series } = en.PublicBooks;
    expect(covers(series.origins.title)).toEqual([alt.origins2, alt.origins31, alt.origins32]);
    expect(covers(series.quest.title)).toEqual([alt.quest4]);
    expect(covers(series.adventure.title)).toEqual([]);
  });

  it.each(Object.keys(MESSAGES))("shows the series texts of Our books in %s", async (locale) => {
    state.locale = locale;
    const { container } = render(await BooksPage());
    const bodies = (["origins", "quest", "adventure"] as const).map(
      (series) => screen.getByRole("heading", { name: en.PublicBooks.series[series].title }).parentElement!.querySelector("p")!.textContent,
    );
    expect(bodies).toEqual(locale === "th" ? BOOK_TEXTS_TH : BOOK_TEXTS_EN);
    expect(container.textContent).not.toMatch(/in print|is next|in preparation|planned/i);
  });

  it.each(["en", "th"])("keeps each book name of Our books on one line in %s", async (locale) => {
    state.locale = locale;
    const { container } = render(await BooksPage());
    const kept = [...container.querySelectorAll("p span.whitespace-nowrap")].map((span) => span.textContent);
    expect(kept).toEqual(["Primary Advantage Origins 2", "Primary Advantage Origins 3.1", "Primary Advantage Origins 3.2", "Primary Advantage Quest 4"]);
  });

  it("gives the running text of Our books the weight of the Thai face", async () => {
    state.locale = "th";
    const { container } = render(await BooksPage());
    const paragraphs = [...container.querySelectorAll("p")];
    expect(paragraphs).toHaveLength(5);
    for (const paragraph of paragraphs) expect(paragraph.className).toContain("font-medium");
  });

  it("redirects the old Authors page to Our books for good", async () => {
    state.locale = "th";
    state.redirects = [];
    await expect(AuthorsPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(state.redirects).toEqual([{ href: "/books", locale: "th" }]);
  });

  it("gives each page a complete title, so the site name is not added twice", async () => {
    const { generateMetadata } = await import("../books/page");
    const meta = await generateMetadata({ params: Promise.resolve({ locale: "en" }) });
    expect(meta.title).toEqual({ absolute: en.PublicBooks.meta.title });
  });
});
