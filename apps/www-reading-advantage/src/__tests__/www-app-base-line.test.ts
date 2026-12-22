// @vitest-environment node
import { describe, expect, it } from "vitest";
import * as math from "@/locales/pages/products/math-advantage";
import * as science from "@/locales/pages/products/science-advantage";
import * as zhongwen from "@/locales/pages/products/zhongwen-advantage";

/* Track www_change_list_20261027: the exact hero text of three product pages. */

const HERO = {
  science: {
    module: science,
    en: "In the 2027 school year, young scientists open printed workbooks and a Science Advantage app, both tagged to the Mastery Advantage knowledge graph.",
    th: "ในปีการศึกษา 2570 นักวิทยาศาสตร์ตัวน้อยจะได้เปิดหนังสือแบบฝึกหัดฉบับพิมพ์และใช้แอป Science Advantage ทั้งสองส่วนติดแท็กเชื่อมกับกราฟความรู้ Mastery Advantage",
    zh: "面向2027学年的纸质科学练习册，配数字版本，对接 Mastery Advantage 知识图谱。",
  },
  math: {
    module: math,
    en: "In the 2027 school year, young mathematicians open printed workbooks and a Math Advantage app, both tagged to the Mastery Advantage knowledge graph.",
    th: "ในปีการศึกษา 2570 นักคณิตศาสตร์ตัวน้อยจะได้เปิดหนังสือแบบฝึกหัดฉบับพิมพ์และใช้แอป Math Advantage ทั้งสองส่วนติดแท็กเชื่อมกับกราฟความรู้ Mastery Advantage",
    zh: "数学优势在我们的产品路线图中。这是计划中的数学图书系列，包含纸质练习册和数字版本，对接 Mastery Advantage 知识图谱，计划于2027学年推出。",
  },
  zhongwen: {
    module: zhongwen,
    en: "In the 2027 school year, Thai primary students open Zhongwen Advantage workbooks and a dedicated app, both tagged to the Mastery Advantage knowledge graph.",
    th: "ในปีการศึกษา 2570 นักเรียนประถมไทยจะได้เปิดหนังสือแบบฝึกหัด Zhongwen Advantage และใช้แอปเฉพาะวิชา ทั้งสองส่วนติดแท็กเชื่อมกับกราฟความรู้ Mastery Advantage",
    zh: "Zhongwen Advantage 是对接 Mastery Advantage 知识图谱的练习册系列，计划于2027学年推出。",
  },
} as const;

describe.each(Object.entries(HERO))("%s hero", (_name, { module, ...text }) => {
  it.each(["en", "th", "zh"] as const)("holds the exact %s text", (locale) => {
    expect(module[locale].hero.description).toBe(text[locale]);
  });

  it("names no app base in any language", () => {
    expect(JSON.stringify(module)).not.toMatch(/Primary Advantage base|พื้นฐานของ Primary Advantage/);
  });
});
