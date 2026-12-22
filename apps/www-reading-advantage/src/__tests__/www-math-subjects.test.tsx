import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MathAdvantage from "@/app/[locale]/(marketing)/products/math-advantage/page";
import enMessages from "@/locales/en";
import thMessages from "@/locales/th";
import zhMessages from "@/locales/zh";
import { getScopedI18n } from "@/locales/server";

/*
 * Track www_change_list_20261027. The Math page names four subject areas.
 */

const SUBJECTS = {
  en: ["Arithmetic", "Algebra", "Geometry", "Statistics"],
  th: ["เลขคณิต", "พีชคณิต", "เรขาคณิต", "สถิติ"],
  zh: ["算术", "代数", "几何", "统计学"],
};

const MESSAGES = { en: enMessages, th: thMessages, zh: zhMessages };

afterEach(cleanup);

describe.each(["en", "th", "zh"] as const)("%s Math page subjects", (locale) => {
  it("holds four subjects in the texts and draws one chip for each", async () => {
    const messages = MESSAGES[locale].pages.products.mathAdvantage;
    expect(messages.subjectCoverage.subjects).toEqual(SUBJECTS[locale]);

    vi.mocked(getScopedI18n).mockImplementation((async () => (key: string) =>
      key.split(".").reduce<unknown>(
        (value, part) => (value as Record<string, unknown> | undefined)?.[part],
        messages,
      ) ?? key) as unknown as typeof getScopedI18n);

    render(await MathAdvantage({ params: Promise.resolve({ locale }) }));
    const chips = [...document.querySelectorAll("[data-testid='bubble-cluster'] > *")];
    expect(chips.map((chip) => chip.textContent)).toEqual(SUBJECTS[locale]);
  });
});
