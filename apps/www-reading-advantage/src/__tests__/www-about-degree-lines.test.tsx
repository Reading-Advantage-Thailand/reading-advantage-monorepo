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

const CASES = [
  {
    locale: "en",
    messages: enMessages,
    text: "Reading Advantage (Thailand) is a curriculum publisher based in Khon Kaen. We make printed workbooks and a digital twin, tagged to the Mastery Advantage knowledge graph. We were founded in January 2024 by Phikul Phookathin and Daniel Bo. Phikul holds a master's degree in Educational Leadership. Daniel holds Harvard certificates in Leading Schools and Leading Learning.",
  },
  {
    locale: "th",
    messages: thMessages,
    text: "Reading Advantage (Thailand) เป็นสำนักพิมพ์หลักสูตรที่ตั้งอยู่ในขอนแก่น เราผลิตแบบฝึกหัดเล่มพิมพ์และเวอร์ชันดิจิทัลที่เชื่อมกับกราฟความรู้ Mastery Advantage ก่อตั้งในเดือนมกราคม 2024 โดยพิกุล ภูกะฐิน และ Daniel Bo\nพิกุล ภูกะฐิน จบปริญญาโทด้านการบริหารการศึกษา จากวิทยาลัยบัณฑิตเอเชีย\nDaniel Bo มีประกาศนียบัตรหลักสูตร Leading Schools และ Leading Learning จาก Harvard",
  },
  {
    locale: "zh",
    messages: zhMessages,
    text: "Reading Advantage（泰国）是一家总部位于孔敬的课程出版商。我们制作纸质练习册和数字版本，对接 Mastery Advantage 知识图谱。公司由 Phikul Phookathin 和 Daniel Bo 于 2024 年 1 月创立。",
  },
];

afterEach(cleanup);

describe("About introduction, degree line and Harvard line", () => {
  it.each(CASES)("$locale shows the approved text", async ({ locale, messages, text }) => {
    hoisted.state.locale = locale;
    hoisted.state.messages = messages as unknown as Record<string, unknown>;
    const { container } = render(await About());
    const paragraph = Array.from(container.querySelectorAll("p")).find((node) =>
      node.textContent?.startsWith("Reading Advantage"),
    );
    expect(paragraph?.textContent).toBe(text);
    expect(paragraph?.classList.contains("whitespace-pre-line")).toBe(true);
  });
});
