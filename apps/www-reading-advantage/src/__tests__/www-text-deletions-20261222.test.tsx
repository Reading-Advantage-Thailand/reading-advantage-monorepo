import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ComponentProps } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "next-intl";
import enMessages from "@/locales/en";
import thMessages from "@/locales/th";
import zhMessages from "@/locales/zh";
import {
  en as enServices,
  th as thServices,
  zh as zhServices,
} from "@/locales/pages/services";
import {
  en as enBlended,
  th as thBlended,
  zh as zhBlended,
} from "@/locales/pages/blended-learning";
import {
  en as enPrimary,
  th as thPrimary,
  zh as zhPrimary,
} from "@/locales/pages/products/primary-advantage";
import {
  en as enHome,
  th as thHome,
  zh as zhHome,
} from "@/locales/pages/home";
import {
  en as enAbout,
  th as thAbout,
  zh as zhAbout,
} from "@/locales/pages/about";
import {
  en as enMastery,
  th as thMastery,
  zh as zhMastery,
} from "@/locales/pages/mastery-advantage";
import {
  en as enOverview,
  th as thOverview,
  zh as zhOverview,
} from "@/locales/pages/products/overview";
import {
  en as enTutor,
  th as thTutor,
  zh as zhTutor,
} from "@/locales/pages/products/tutor-advantage";
import {
  en as enB2b,
  th as thB2b,
  zh as zhB2b,
} from "@/locales/components/products/b2b-solutions";
import {
  en as enTutorComponent,
  th as thTutorComponent,
  zh as zhTutorComponent,
} from "@/locales/components/products/tutor-advantage";
import {
  en as enReading,
  th as thReading,
  zh as zhReading,
} from "@/locales/pages/products/reading-advantage";
import Services from "@/app/[locale]/(marketing)/services/page";
import BlendedLearning from "@/app/[locale]/(marketing)/services/blended-learning/page";
import ReadingAdvantage from "@/app/[locale]/(marketing)/products/reading-advantage/page";

/*
 * Text deletions of the change list 2026-12-22 (track www_change_list_20261027).
 * The rows pin the exact new text of the English, Thai, and Chinese locale files.
 * The render tests pin that no empty badge or status element stays on the screen.
 */

const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
/** The commit before release 1. CI reads it because each checkout uses fetch-depth 0. */
const BASE_REF = "4b06a108e";
const REPO_PATH = "apps/www-reading-advantage/";

const BOOK_TITLES = [
  "Primary Advantage Origins 2",
  "Primary Advantage Origins 3.1",
  "Primary Advantage Origins 3.2",
  "Primary Advantage Quest 4",
  "Reading Advantage Origins 2",
] as const;
const FIVE_TITLES = BOOK_TITLES.join(", ");
const ZH_FIVE_TITLES = BOOK_TITLES.join("、");
const FIVE_TITLES_EN =
  "Primary Advantage Origins 2, Primary Advantage Origins 3.1, Primary Advantage Origins 3.2, Primary Advantage Quest 4, and Reading Advantage Origins 2";
const FIVE_TITLES_TH =
  "Primary Advantage Origins 2, Primary Advantage Origins 3.1, Primary Advantage Origins 3.2, Primary Advantage Quest 4 และ Reading Advantage Origins 2";
const ZH_TITLES = "、Primary Advantage Origins 3.2、Primary Advantage Quest 4";

type Locale = "en" | "th" | "zh";

const MESSAGES: Record<Locale, unknown> = {
  en: enMessages,
  th: thMessages,
  zh: zhMessages,
};
const SERVICES_BY_LOCALE = { en: enServices, th: thServices, zh: zhServices };
const BLENDED_BY_LOCALE = { en: enBlended, th: thBlended, zh: zhBlended };
const LOCALE_LIST: readonly Locale[] = ["en", "th", "zh"];

const hoisted = vi.hoisted(() => ({
  state: { messages: {} as unknown },
}));

vi.mock("@/locales/server", () => ({
  getI18n: vi.fn(async () => (key: string) => key),
  getScopedI18n: vi.fn(async (scope: string) => (key: string) => {
    let value: unknown = hoisted.state.messages;
    for (const segment of `${scope}.${key}`.split(".")) {
      if (
        value === null ||
        typeof value !== "object" ||
        !(segment in (value as object))
      ) {
        return `${scope}.${key}`;
      }
      value = (value as Record<string, unknown>)[segment];
    }
    return typeof value === "string" ? value : `${scope}.${key}`;
  }),
}));

vi.mock("next/image", () => ({
  default: (props: ComponentProps<"img">) => <img {...props} />,
}));

const baseFileCache = new Map<string, string>();

/**
 * Reads one file of the base revision, which is the commit before release 1.
 * @param relativePath The path of the file, relative to the app root.
 * @returns The file text of the base revision.
 */
function baseFile(relativePath: string): string {
  const cached = baseFileCache.get(relativePath);
  if (cached !== undefined) return cached;
  const text = execFileSync(
    "git",
    ["show", `${BASE_REF}:${REPO_PATH}${relativePath}`],
    {
    cwd: APP_ROOT,
    encoding: "utf8",
  });
  baseFileCache.set(relativePath, text);
  return text;
}

/**
 * Wraps a value in double quotes, as the locale source files write it.
 * @param value The locale string.
 * @returns The quoted source form of the string.
 */
function quoted(value: string): string {
  return JSON.stringify(value);
}

/**
 * Checks that a value is the base text with one segment added, and nothing else.
 * @param value The current locale value.
 * @param base The text of the file at the base revision.
 * @param inserted The segment that the change adds.
 */
function expectInsertionOnly(
  value: string,
  base: string,
  inserted: string,
): void {
  expect(value.split(inserted), "the segment is inserted once").toHaveLength(
    2,
  );
  const restored = value.replace(inserted, "");
  expect(restored).not.toBe(value);
  expect(base, "the restored value is the base text").toContain(
    quoted(restored),
  );
}

/**
 * Checks that a value is unchanged from the base revision.
 * @param value The current locale value.
 * @param base The text of the file at the base revision.
 */
function expectUnchanged(value: string, base: string): void {
  expect(value.length).toBeGreaterThan(0);
  expect(base, "the value is the base text").toContain(quoted(value));
}

/**
 * Reads the base value of a string from its file text, around an ASCII marker.
 * @param base The text of the file at the base revision.
 * @param marker An ASCII part of the value.
 * @returns The whole quoted value that holds the marker.
 */
function baseValueAround(base: string, marker: string): string {
  const at = base.indexOf(marker);
  if (at < 0) throw new Error(`the base file holds no ${marker}`);
  const start = base.lastIndexOf('"', at);
  const end = base.indexOf('"', at);
  return base.slice(start + 1, end);
}

/**
 * Checks that the value is the base value with one leading label removed.
 * @param value The current locale value.
 * @param base The text of the file at the base revision.
 * @param marker An ASCII part of the base value.
 */
function expectLabelRemoved(
  value: string,
  base: string,
  marker: string,
): void {
  const old = baseValueAround(base, marker);
  expect(old.endsWith(value), "the value ends the base value").toBe(true);
  expect(old).not.toBe(value);
  const label = old.slice(0, old.length - value.length);
  expect(
    [...label].every((char) => (char.codePointAt(0) ?? 0) > 0x7f),
    "the removed label is not ASCII",
  ).toBe(true);
}

/**
 * Collects every string leaf of a locale tree.
 * @param value The locale value.
 * @returns Each string, in tree order.
 */
function stringLeaves(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringLeaves);
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(stringLeaves);
  }
  return [];
}

beforeEach(() => {
  hoisted.state.messages = enMessages;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

type TextRow = {
  readonly name: string;
  readonly value: string;
  readonly old?: string;
  readonly next: string;
};

describe("deleted sentences, English and Thai", () => {
  const rows: readonly TextRow[] = [
    {
      name: "primary cefr body en",
      value: enPrimary.cefr.body,
      old: "Primary Advantage Origins 3.2 and Primary Advantage Quest 4 reach schools in May 2027.",
      next: "Three series lead students from Pre-A1 to A2: Origins, Quest, and Adventure. Primary Advantage is CEFR-aligned.",
    },
    {
      name: "primary cefr body th",
      value: thPrimary.cefr.body,
      old: "Quest 4",
      next: "หนังสือสามชุด ได้แก่ Origins, Quest และ Adventure พานักเรียนจากระดับ Pre-A1 ถึง A2 Primary Advantage สอดคล้องกับ CEFR",
    },
    {
      name: "home placement description en",
      value: enHome.engine.pillars.placement.description,
      old: "Adaptive features for Primary Advantage are targeted for May 2027.",
      next: "Placement uses edge-calibrated assessment to find the level where a student is ready to learn.",
    },
    {
      name: "home placement description th",
      value: thHome.engine.pillars.placement.description,
      old: "2027",
      next: "การจัดตำแหน่งใช้การประเมินที่ปรับขอบเขตเพื่อหาระดับที่นักเรียนพร้อมเรียน",
    },
    {
      name: "about positioning description en",
      value: enAbout.sections.positioning.description,
      old: "Our focus through May 2027 is Tutor Advantage.",
      next: "We sell the same printed books through two channels. Tutor Advantage is for families: a local tutor teaches one class package, which covers one workbook. Blended Learning is for schools: workbooks, the app, and teacher training.",
    },
    {
      name: "about positioning description th",
      value: thAbout.sections.positioning.description,
      old: "2027",
      next: "เราขายหนังสือพิมพ์ชุดเดียวกันผ่านสองช่องทาง Tutor Advantage สำหรับครอบครัว: ติวเตอร์ท้องถิ่นสอนหนึ่งแพ็กเกจคลาส ซึ่งเท่ากับหนึ่งเล่ม Blended Learning สำหรับโรงเรียน: แบบฝึกหัด แอป และการอบรมครู",
    },
    {
      name: "mastery primary description en",
      value: enMastery.powersEveryProduct.cards.primary.description,
      old: "Adaptive features are targeted for May 2027.",
      next: "Entering through tagged content. Shadow mode runs in semester 2 2026.",
    },
    {
      name: "mastery primary description th",
      value: thMastery.powersEveryProduct.cards.primary.description,
      old: "2027",
      next: "กำลังเข้าสู่ผ่านเนื้อหาที่ติดแท็ก โหมดเงา (shadow mode) ทำงานในภาคเรียนที่ 2 ปี 2026",
    },
    {
      name: "services feature 0.1 en",
      value: enServices.services[0].features[1],
      old: "Printed now:",
      next: FIVE_TITLES,
    },
    {
      name: "services feature 0.1 th",
      value: thServices.services[0].features[1],
      old: ":",
      next: FIVE_TITLES,
    },
    {
      name: "blended feature 1 en",
      value: enBlended.features.items[1],
      old: "Printed now:",
      next: FIVE_TITLES,
    },
    {
      name: "blended feature 1 th",
      value: thBlended.features.items[1],
      old: ":",
      next: FIVE_TITLES,
    },
    {
      name: "home tutor books en",
      value: enHome.tutor.books,
      old: "On sale now:",
      next: "Primary Advantage Origins 2, Primary Advantage Origins 3.1, and Reading Advantage Origins 2.",
    },
    {
      name: "home tutor books th",
      value: thHome.tutor.books,
      old: ":",
      next: "Primary Advantage Origins 2, Primary Advantage Origins 3.1 และ Reading Advantage Origins 2",
    },
    {
      name: "overview tutor description en",
      value: enOverview.gradeBands.tutor.description,
      old: "On sale:",
      next: "A tutor-led class network. A local tutor teaches one workbook in each class package, from 3,000 baht.",
    },
    {
      name: "overview tutor description th",
      value: thOverview.gradeBands.tutor.description,
      next: "เครือข่ายคลาสที่สอนโดยติวเตอร์ ติวเตอร์ในพื้นที่สอนหนึ่งเวิร์กบุ๊กในแต่ละแพ็กเกจคลาส ราคาเริ่มต้น 3,000 บาท",
    },
  ];

  it.each(rows)("$name holds exactly the new text", ({ value, old, next }) => {
    if (old !== undefined) expect(value).not.toContain(old);
    expect(value).toBe(next);
  });
});

describe("book lists on the product cards", () => {
  const base = baseFile("src/locales/pages/products/overview.ts");
  const rows = [
    {
      name: "primary en",
      value: enOverview.gradeBands.primary.description,
      suffix:
        " Books: Primary Advantage Origins 2, Primary Advantage Origins 3.1, Primary Advantage Origins 3.2, and Primary Advantage Quest 4.",
    },
    {
      name: "primary th",
      value: thOverview.gradeBands.primary.description,
      suffix:
        " Primary Advantage Origins 2, Primary Advantage Origins 3.1, Primary Advantage Origins 3.2, Primary Advantage Quest 4",
    },
    {
      name: "primary zh",
      value: zhOverview.gradeBands.primary.description,
      suffix:
        " Primary Advantage Origins 2, Primary Advantage Origins 3.1, Primary Advantage Origins 3.2, Primary Advantage Quest 4",
    },
    {
      name: "reading en",
      value: enOverview.gradeBands.reading.description,
      suffix: " Books: Reading Advantage Origins 2.",
    },
    {
      name: "reading th",
      value: thOverview.gradeBands.reading.description,
      suffix: " Reading Advantage Origins 2",
    },
    {
      name: "reading zh",
      value: zhOverview.gradeBands.reading.description,
      suffix: " Reading Advantage Origins 2",
    },
  ] as const;

  it.each(rows)(
    "$name names its books after the present text",
    ({ value, suffix }) => {
      expect(value.endsWith(suffix)).toBe(true);
      const old = value.slice(0, value.length - suffix.length);
      expect(old.length).toBeGreaterThan(0);
      expect(base, "the present text is the base text").toContain(quoted(old));
    },
  );
});

describe("empty badge and status texts", () => {
  it("the services status texts are empty where the design removes them", () => {
    for (const locale of ["en", "th"] as const) {
      const services = SERVICES_BY_LOCALE[locale].services;
      for (const index of [0, 2, 3] as const) {
        expect(services[index].status, `${locale} ${index} status`).toBe("");
        expect(services[index].statusBadge, `${locale} ${index} badge`).toBe(
          "",
        );
      }
      expect(services[1].status, `${locale} card 1 status`).not.toBe("");
      expect(services[1].statusBadge, `${locale} card 1 badge`).not.toBe("");
    }
  });

  it("the blended hero badge and levels badge are empty in English and Thai", () => {
    expect(enBlended.hero.badge).toBe("");
    expect(thBlended.hero.badge).toBe("");
    expect(enBlended.levels.availabilityBadge).toBe("");
    expect(thBlended.levels.availabilityBadge).toBe("");
    expect(enBlended.levels.availabilityDate).toBe(FIVE_TITLES);
    expect(thBlended.levels.availabilityDate).toBe(FIVE_TITLES);
  });
});

describe("Chinese text", () => {
  it("the primary page shows the new English, because its zh block is the en block", () => {
    expect(zhPrimary.cefr.body).toBe(enPrimary.cefr.body);
  });

  it("keeps every Chinese text that has no English book list", () => {
    const baseHome = baseFile("src/locales/pages/home.ts");
    const baseAbout = baseFile("src/locales/pages/about.ts");
    const baseMastery = baseFile("src/locales/pages/mastery-advantage.ts");
    const baseServices = baseFile("src/locales/pages/services.ts");
    const baseBlended = baseFile("src/locales/pages/blended-learning.ts");

    expectUnchanged(zhHome.engine.pillars.placement.description, baseHome);
    expectUnchanged(zhAbout.sections.positioning.description, baseAbout);
    expectUnchanged(zhMastery.powersEveryProduct.cards.primary.description, baseMastery);
    for (const service of zhServices.services) {
      expectUnchanged(service.status, baseServices);
      expectUnchanged(service.statusBadge, baseServices);
    }
    expectUnchanged(zhBlended.hero.badge, baseBlended);
  });

  it("the Chinese levels badge is empty", () => {
    expect(zhBlended.levels.availabilityBadge).toBe("");
  });

  it.each([
    { name: "services feature 0.1", value: zhServices.services[0].features[1] },
    { name: "blended feature 1", value: zhBlended.features.items[1] },
  ])("$name holds the five titles and no printed label", ({ value }) => {
    expect(value).toBe(ZH_FIVE_TITLES);
    expect(value).not.toContain("已印刷");
  });

  it("adds only the two book titles to each Chinese book list", () => {
    expectInsertionOnly(
      zhBlended.levels.availabilityDate,
      baseFile("src/locales/pages/blended-learning.ts"),
      ZH_TITLES,
    );
  });

  it("removes the sale label from the Chinese home books line", () => {
    expectLabelRemoved(
      zhHome.tutor.books,
      baseFile("src/locales/pages/home.ts"),
      "Primary Advantage Origins 2、",
    );
  });

  it("removes the books sentence from the Chinese tutor card", () => {
    const value = zhOverview.gradeBands.tutor.description;
    const old = baseValueAround(
      baseFile("src/locales/pages/products/overview.ts"),
      "Primary Advantage Origins 2、",
    );
    expect(old.startsWith(value), "the value starts the base value").toBe(true);
    expect(old).not.toBe(value);
    const removed = old.slice(value.length);
    expect(removed).toContain("Primary Advantage Origins 2");
    expect(removed).toContain("Reading Advantage Origins 2");
  });
});

describe("Tutor Advantage texts", () => {
  const forbidden = [
    "Primary Advantage Origins 3.2",
    "Primary Advantage Quest 4",
  ] as const;
  const sources = {
    "overview tutor en": enOverview.gradeBands.tutor,
    "overview tutor th": thOverview.gradeBands.tutor,
    "overview tutor zh": zhOverview.gradeBands.tutor,
    "home tutor en": enHome.tutor,
    "home tutor th": thHome.tutor,
    "home tutor zh": zhHome.tutor,
    "tutor page en": enTutor,
    "tutor page th": thTutor,
    "tutor page zh": zhTutor,
    "tutor component en": enTutorComponent,
    "tutor component th": thTutorComponent,
    "tutor component zh": zhTutorComponent,
  } as const;

  it("name no book that belongs to another product", () => {
    const hits: string[] = [];
    for (const [name, tree] of Object.entries(sources)) {
      for (const text of stringLeaves(tree)) {
        for (const title of forbidden) {
          if (text.includes(title)) hits.push(`${name}: ${title}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });
});

describe("b2b solutions article count", () => {
  it("keeps only the article count in English and Thai", () => {
    expect(enB2b.products.readingAdvantage.features[2]).toBe(
      "Over 10,000 articles",
    );
    expect(thB2b.products.readingAdvantage.features[2]).toBe(
      "บทความกว่า 10,000 บทความ",
    );
  });

  it("removes only the second half of the Chinese line", () => {
    const value = zhB2b.products.readingAdvantage.features[2];
    const base = baseFile("src/locales/components/products/b2b-solutions.ts");
    const start = base.indexOf(quoted(value).slice(0, -1));
    expect(start, "the new text starts the base value").toBeGreaterThanOrEqual(
      0,
    );
    const rest = base.slice(start + 1);
    const oldValue = rest.slice(0, rest.indexOf('"'));
    expect(oldValue.startsWith(value)).toBe(true);
    const removed = oldValue.slice(value.length);
    expect(removed.length).toBeGreaterThan(0);
    expect(
      [...removed].every((char) => (char.codePointAt(0) ?? 0) > 0x7f),
    ).toBe(true);
  });
});

describe("teaching hours", () => {
  const rows = [
    { name: "en tutor role", value: enTutor.tutorRole.points[0] },
    { name: "en faq", value: enTutor.faq.items[0].answer },
    { name: "th tutor role", value: thTutor.tutorRole.points[0] },
    { name: "th faq", value: thTutor.faq.items[0].answer },
    { name: "zh tutor role", value: zhTutor.tutorRole.points[0] },
    { name: "zh faq", value: zhTutor.faq.items[0].answer },
  ] as const;

  it.each(rows)("$name says 22–23 hours and no 25", ({ value }) => {
    expect(value.split("22–23"), "one new number").toHaveLength(2);
    expect(value).not.toMatch(/(?<!\d)25(?!\d)/);
    const base = baseFile("src/locales/pages/products/tutor-advantage.ts");
    expect(base, "the rest of the value is the base text").toContain(
      quoted(value.replace("22–23", "25")),
    );
  });
});

describe("services page", () => {
  it.each(LOCALE_LIST)(
    "%s draws a badge and a status only when the text exists",
    async (locale) => {
      hoisted.state.messages = MESSAGES[locale];
      render(await Services());
      const page = SERVICES_BY_LOCALE[locale];
      page.services.forEach((service, index) => {
        const heading = screen.getByRole("heading", {
          level: 3,
          name: service.name,
        });
        const card = heading.closest("div.group");
        expect(card, `${locale} card ${index}`).not.toBeNull();
        const element = card as HTMLElement;
        const badge = element.querySelector("div.absolute.top-4");
        const calendar = element.querySelector(".lucide-calendar");
        if (service.statusBadge) {
          expect(badge, `${locale} card ${index} badge`).not.toBeNull();
          expect(badge).toHaveTextContent(service.statusBadge);
        } else {
          expect(badge, `${locale} card ${index} badge`).toBeNull();
        }
        if (service.status) {
          expect(calendar, `${locale} card ${index} status`).not.toBeNull();
          expect(calendar?.parentElement).toHaveTextContent(service.status);
        } else {
          expect(calendar, `${locale} card ${index} status`).toBeNull();
        }
      });
      expect(screen.queryByText(/pages\.services\./)).toBeNull();
    },
  );
});

describe("blended learning page", () => {
  it.each(LOCALE_LIST)(
    "%s draws the hero badge and the levels badge only when the text exists",
    async (locale) => {
      hoisted.state.messages = MESSAGES[locale];
      const { container } = render(await BlendedLearning());
      const page = BLENDED_BY_LOCALE[locale];
      const heroBadge = container.querySelector(".backdrop-blur-sm.mb-6");
      if (page.hero.badge) {
        expect(heroBadge, `${locale} hero badge`).not.toBeNull();
        expect(heroBadge).toHaveTextContent(page.hero.badge);
      } else {
        expect(heroBadge, `${locale} hero badge`).toBeNull();
      }
      const levelsBadge = container.querySelector("div.text-sm.text-sky-100");
      if (page.levels.availabilityBadge) {
        expect(levelsBadge, `${locale} levels badge`).not.toBeNull();
        expect(levelsBadge).toHaveTextContent(page.levels.availabilityBadge);
      } else {
        expect(levelsBadge, `${locale} levels badge`).toBeNull();
      }
      expect(
        screen.queryAllByText(page.levels.availabilityDate).length,
        `${locale} levels date`,
      ).toBeGreaterThan(0);
      expect(screen.queryByText(/pages\.blendedLearning\./)).toBeNull();
    },
  );
});

describe("next-intl empty message", () => {
  it("returns an empty string, not the key name", () => {
    const translate = createTranslator({
      locale: "en",
      messages: {
        pages: {
          services: {
            services: [{ status: "", statusBadge: "" }],
          },
        },
      },
    });
    expect(translate("pages.services.services.0.status")).toBe("");
    expect(translate("pages.services.services.0.statusBadge")).toBe("");
  });
});

const READING_BY_LOCALE = { en: enReading, th: thReading };
const PICTURE_LOCALES = ["en", "th"] as const;

describe("reading advantage page pictures", () => {
  it.each(PICTURE_LOCALES)(
    "%s draws the text column alone in its row, with no panel",
    async (locale) => {
      hoisted.state.messages = MESSAGES[locale];
      render(await ReadingAdvantage());
      const text = READING_BY_LOCALE[locale].adaptiveEngine;
      const heading = screen.getByRole("heading", {
        level: 2,
        name: text.heading,
      });
      expect(screen.getByText(text.eyebrow)).toBeInTheDocument();
      expect(screen.getByText(text.description)).toBeInTheDocument();
      const section = heading.closest("section") as HTMLElement;
      expect(section.querySelector("object, img")).toBeNull();
      const column = heading.parentElement as HTMLElement;
      expect(column.parentElement?.children).toHaveLength(1);
      expect(column.parentElement?.parentElement).toBe(section);
    },
  );

  it.each(PICTURE_LOCALES)(
    "%s draws the hero on the gradient, with no photo",
    async (locale) => {
      hoisted.state.messages = MESSAGES[locale];
      render(await ReadingAdvantage());
      const hero = screen
        .getByRole("heading", { level: 1 })
        .closest("section") as HTMLElement;
      expect(
        hero.querySelector('img[src*="hero-reading-advantage"]'),
      ).toBeNull();
      expect(hero.querySelectorAll("img")).toHaveLength(1);
      expect(
        hero.querySelector(".from-sky-400.to-sky-800.z-0"),
      ).not.toBeNull();
    },
  );
});

describe("removed files and keys", () => {
  it.each([
    "public/marketing/ra-marketing-reading-advantage.svg",
    "public/marketing/ra-marketing-reading-advantage-th.svg",
    "public/images/hero-reading-advantage.jpg",
    "src/components/marketing/marketing-svg-client.tsx",
  ])("%s is absent", (relativePath) => {
    expect(existsSync(resolve(APP_ROOT, relativePath))).toBe(false);
  });

  it("has no alternative text for the panel in any language", () => {
    for (const block of [enReading, thReading, zhReading]) {
      expect(block.adaptiveEngine).not.toHaveProperty("alt");
    }
  });
});

/**
 * Lists the SVG files that the page and component sources name.
 * @returns The file paths, relative to the app root.
 */
function svgFilesInUse(): string[] {
  const sourceRoot = resolve(APP_ROOT, "src");
  const found = new Set<string>();
  const entries = readdirSync(sourceRoot, {
    recursive: true,
    encoding: "utf8",
  });
  for (const entry of entries) {
    if (!/\.tsx?$/.test(entry)) continue;
    if (/\.test\.|__tests__/.test(entry)) continue;
    const source = readFileSync(resolve(sourceRoot, entry), "utf8");
    for (const [, baseName] of source.matchAll(/baseName="([^"]+)"/g)) {
      found.add(`public/marketing/${baseName}.svg`);
      const thai = `public/marketing/${baseName}-th.svg`;
      if (existsSync(resolve(APP_ROOT, thai))) found.add(thai);
    }
    for (const [, path] of source.matchAll(/["'`](\/[\w./-]+\.svg)["'`]/g)) {
      found.add(`public${path}`);
    }
  }
  return [...found].sort();
}

/**
 * Reads the visible words of an SVG file. Styles, gradients, and filters are
 * not visible words.
 * @param relativePath The file path, relative to the app root.
 * @returns The text of each title, description, and text element.
 */
function svgWords(relativePath: string): string[] {
  const document = new DOMParser().parseFromString(
    readFileSync(resolve(APP_ROOT, relativePath), "utf8"),
    "image/svg+xml",
  );
  return [...document.querySelectorAll("title, desc, text")].map(
    (element) => element.textContent?.trim() ?? "",
  );
}

describe("SVG files that a page uses", () => {
  it("show no percentage and no growth number", () => {
    const files = svgFilesInUse();
    expect(files).toContain(
      "public/marketing/ra-marketing-math-advantage-th.svg",
    );
    const hits = files.flatMap((file) =>
      svgWords(file)
        .filter((words) => /%|\d\s*×|×\s*\d|growth|เติบโต/i.test(words))
        .map((words) => `${file}: ${words}`),
    );
    expect(hits).toEqual([]);
  });
});

describe("reading advantage engine description", () => {
  it.each([
    {
      locale: "en",
      value: enReading.adaptiveEngine.description,
      next: "Mastery Advantage is the KST + FSRS engine that maps skills and schedules practice.",
    },
    {
      locale: "th",
      value: thReading.adaptiveEngine.description,
      next: "Mastery Advantage คือเครื่องยนต์ KST + FSRS ที่จัดทำแผนที่ทักษะและกำหนดเวลาฝึกฝน",
    },
    {
      locale: "zh",
      value: zhReading.adaptiveEngine.description,
      next: "Mastery Advantage 是映射技能并安排练习的 KST + FSRS 引擎。",
    },
  ])("$locale holds the first sentence only", ({ value, next }) => {
    expect(value).toBe(next);
  });
});
