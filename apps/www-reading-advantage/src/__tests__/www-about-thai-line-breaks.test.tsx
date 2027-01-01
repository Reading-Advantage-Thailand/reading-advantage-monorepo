import type { ComponentProps } from "react";
import { cleanup, render } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import enMessages from "@/locales/en";
import thMessages from "@/locales/th";
import zhMessages from "@/locales/zh";
import About from "@/app/[locale]/(marketing)/about/page";

const hoisted = vi.hoisted(() => ({
  state: { messages: {} as Record<string, unknown>, locale: "en" },
}));

vi.mock("@/locales/server", () => ({
  getScopedI18n: vi.fn(async (namespace: string) =>
    createTranslator({
      locale: hoisted.state.locale,
      messages: hoisted.state.messages,
      namespace,
    }),
  ),
}));

vi.mock("next/image", () => ({
  default: ({
    priority: _priority,
    fill: _fill,
    ...props
  }: ComponentProps<"img"> & { priority?: boolean; fill?: boolean }) => (
    <img {...props} />
  ),
}));

const TH_INTRODUCTION =
  "Reading Advantage (Thailand) เป็นสำนักพิมพ์หลักสูตรที่ตั้งอยู่ในขอนแก่น เราผลิตแบบฝึกหัดเล่มพิมพ์และเวอร์ชันดิจิทัลที่เชื่อมกับกราฟความรู้ Mastery Advantage ก่อตั้งในเดือนมกราคม 2024 โดยพิกุล ภูกะฐิน และ Daniel Bo\nพิกุล ภูกะฐิน จบปริญญาโทด้านการบริหารการศึกษา จากวิทยาลัยบัณฑิตเอเชีย\nDaniel Bo มีประกาศนียบัตรหลักสูตร Leading Schools และ Leading Learning จาก Harvard";
const TH_VISION_FIRST =
  "แบบฝึกหัดเล่มพิมพ์พร้อมเวอร์ชันดิจิทัลสำหรับผู้เรียนไทย";
const TH_VALUE_ACCESS =
  "เรามุ่งทำให้หนังสือภาษาอังกฤษที่ดีเข้าถึงผู้เรียนได้มากขึ้น";
const TH_CTA_TITLE = "อยากทราบข้อมูลเพิ่มเติมหรือไม่?";

afterEach(cleanup);

describe("Thai About page line breaks", () => {
  it("keeps the requested Thai phrases in one no-wrap span and changes no text", async () => {
    hoisted.state.locale = "th";
    hoisted.state.messages = thMessages as unknown as Record<string, unknown>;
    const { container } = render(await About());
    const nowrap = Array.from(
      container.querySelectorAll("span.whitespace-nowrap"),
    );
    expect(nowrap.map((node) => node.textContent)).toEqual([
      "การบริหารการศึกษา",
      "ผู้เรียน",
      "ผู้เรียน",
      "หรือไม่?",
    ]);
    const intro = Array.from(container.querySelectorAll("p")).find((node) =>
      node.textContent?.startsWith("Reading Advantage"),
    );
    expect(intro?.textContent).toBe(TH_INTRODUCTION);
    const vision = Array.from(container.querySelectorAll("li")).find(
      (node) => node.textContent === TH_VISION_FIRST,
    );
    expect(vision).toBeTruthy();
    expect(vision?.children).toHaveLength(2);
    const value = Array.from(container.querySelectorAll("p")).find(
      (node) => node.textContent === TH_VALUE_ACCESS,
    );
    expect(value).toBeTruthy();
    const heading = Array.from(container.querySelectorAll("h2")).find(
      (node) => node.textContent === TH_CTA_TITLE,
    );
    expect(heading).toBeTruthy();
    for (const span of nowrap) {
      expect(span.parentElement?.className).not.toContain("flex");
    }
  });

  it.each([
    ["en", enMessages],
    ["zh", zhMessages],
  ] as const)("adds no no-wrap spans for %s", async (locale, messages) => {
    hoisted.state.locale = locale;
    hoisted.state.messages = messages as unknown as Record<string, unknown>;
    const { container } = render(await About());
    expect(
      container.querySelectorAll("span.whitespace-nowrap"),
    ).toHaveLength(0);
  });
});
