import type { ComponentProps, ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ManagedService from "@/app/[locale]/(marketing)/services/managed-service/page";
import Services from "@/app/[locale]/(marketing)/services/page";
import * as managed from "@/locales/pages/managed-service";
import * as services from "@/locales/pages/services";

/*
 * Track www_change_list_20261027. The Managed Service stays on the site. Only
 * its status words go, and no element stays empty.
 */

type Locale = "en" | "th" | "zh";
const LOCALES: readonly Locale[] = ["en", "th", "zh"];

const hoisted = vi.hoisted(() => ({ locale: "en" }));

/**
 * Reads one page value of the current language.
 * @param scope The page scope.
 * @param key The dotted key.
 * @returns The value, or the full key when no value exists.
 */
function lookup(scope: string, key: string): string {
  const page = scope === "pages.services" ? services : managed;
  let value: unknown = page[hoisted.locale as Locale];
  for (const segment of key.split(".")) {
    value = (value as Record<string, unknown> | undefined)?.[segment];
  }
  return typeof value === "string" ? value : `${scope}.${key}`;
}

vi.mock("@/locales/server", () => ({
  getScopedI18n: vi.fn(async (scope: string) => (key: string) => lookup(scope, key)),
}));

vi.mock("@/locales/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({
    priority: _priority,
    fill: _fill,
    ...props
  }: ComponentProps<"img"> & { priority?: boolean; fill?: boolean }) => <img {...props} />,
}));

afterEach(cleanup);

/** The status words that the page and the card showed, by language. */
const GONE = {
  en: ["Planned Service", "IN PLANNING", "In planning", "ROADMAP", "Status", "Planned service:"],
  th: ["บริการที่วางแผนไว้", "อยู่ระหว่างการวางแผน", "แผนงาน", "สถานะ"],
  zh: ["规划中", "路线图", "状态", "是否推出取决于学校需求"],
} as const;

const DESCRIPTIONS = {
  en: {
    old: "Planned service: we provide the technology and the teacher for complete English department outsourcing.",
    gone: ["Planned service: "],
    now: "We provide the technology and the teacher for complete English department outsourcing.",
  },
  th: {
    old: "บริการที่วางแผนไว้: เรามอบทั้งเทคโนโลยีและครูสำหรับการจัดการแผนกวิชาภาษาอังกฤษแบบครบวงจร",
    gone: ["บริการที่วางแผนไว้: "],
    now: "เรามอบทั้งเทคโนโลยีและครูสำหรับการจัดการแผนกวิชาภาษาอังกฤษแบบครบวงจร",
  },
  zh: {
    old: "规划中的服务：我们同时提供技术和教师，实现完整的英语部门外包。是否推出取决于学校需求。",
    gone: ["规划中的服务：", "是否推出取决于学校需求。"],
    now: "我们同时提供技术和教师，实现完整的英语部门外包。",
  },
} as const;

const REGISTER = { en: "Register Interest", th: "ลงทะเบียนความสนใจ", zh: "登记兴趣" } as const;

/**
 * Lists the elements that hold no text, no picture and no icon.
 * @param root The element to read.
 * @returns The outer HTML of each empty element.
 */
function emptyElements(root: Element): string[] {
  return [...root.querySelectorAll("div, span, p, h1, h2, h3")]
    .filter((element) => element.getAttribute("aria-hidden") !== "true")
    .filter((element) => element.textContent?.trim() === "")
    .filter((element) => !element.querySelector("img, svg") && !element.matches(".absolute"))
    .map((element) => element.outerHTML);
}

describe.each(LOCALES)("%s Managed Service words", (locale) => {
  it("keeps the hero lines without the subtitle and the badge", () => {
    expect(Object.keys(managed[locale].hero)).toEqual([
      "title",
      "description",
      "primaryCta",
      "secondaryCta",
    ]);
    expect(managed[locale].hero.secondaryCta).toBe(REGISTER[locale]);
    expect(managed[locale].cta.title).toBe({
      en: "Talk with us about your school",
      th: "มาคุยกันเรื่องโรงเรียนของคุณ",
      zh: REGISTER.zh,
    }[locale]);
    expect(managed[locale].cta.button2).toBe({
      en: "Contact us",
      th: "ติดต่อเรา",
      zh: REGISTER.zh,
    }[locale]);
  });

  it("keeps only the roadmap description", () => {
    expect(Object.keys(managed[locale].roadmap)).toEqual(["description"]);
  });

  it("holds the card without status words", () => {
    const card = services[locale].services[1];
    const { old, gone, now } = DESCRIPTIONS[locale];
    let rest: string = old;
    for (const part of gone) rest = rest.replace(part, "");
    if (locale === "en") rest = rest.charAt(0).toUpperCase() + rest.slice(1);
    expect(card.status).toBe("");
    expect(card.statusBadge).toBe("");
    expect(card.description).toBe(now);
    expect(rest).toBe(now);
  });
});

describe.each(LOCALES)("%s Managed Service page", (locale) => {
  it("shows no status word and no empty element", async () => {
    hoisted.locale = locale;
    const { container } = render(await ManagedService({ params: Promise.resolve({ locale }) }));
    for (const words of GONE[locale]) expect(container.textContent).not.toContain(words);
    expect(container.textContent).not.toContain("pages.managedService");
    expect(emptyElements(container)).toEqual([]);

    const title = screen.getByRole("heading", { level: 1 });
    expect(title.parentElement?.children).toHaveLength(1);
    expect(title.closest("section")?.querySelector("h2")).toBeNull();

    const sentence = screen.getByText(managed[locale].roadmap.description);
    const section = sentence.closest("section") as HTMLElement;
    if (locale === "zh") expect(section.querySelector("h2")).toBeNull();
    else expect(section.querySelector("h2")?.textContent).toBe(managed[locale].cta.title);
    expect(sentence.parentElement?.children).toHaveLength(locale === "zh" ? 2 : 3);
    expect(sentence.previousElementSibling).toBeNull();
    expect(section.querySelectorAll("a")).toHaveLength(2);
  });
});

describe.each(LOCALES)("%s services page card", (locale) => {
  it("shows the card with no status box and no badge", async () => {
    hoisted.locale = locale;
    render(await Services());
    const name = screen.getByRole("heading", { level: 3, name: services[locale].services[1].name });
    expect(name.previousElementSibling).toBeNull();
    expect(name.nextElementSibling?.textContent).toBe(DESCRIPTIONS[locale].now);
    const card = name.closest(".group") as HTMLElement;
    for (const words of GONE[locale]) expect(card.textContent).not.toContain(words);
    expect(emptyElements(card)).toEqual([]);
    expect(card.querySelector("a")?.getAttribute("href")).toBe("/services/managed-service");
  });
});
