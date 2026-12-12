import { cleanup, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContactPage from "@/app/[locale]/(marketing)/contact/page";
import { getScopedI18n } from "@/locales/server";
import { contactDetails } from "@/config/contact";

type SearchParams = { [key: string]: string | string[] | undefined };

/**
 * Renders the contact page for the given query. ContactPage reads the query
 * from the optional searchParams prop and shows the purpose line, the
 * program line, and the next-step line when a value is known. Without a
 * known value it shows the generic view.
 */
async function renderContact(
  searchParams?: Promise<SearchParams>,
): Promise<ReturnType<typeof render>> {
  const element: ReactElement =
    searchParams === undefined
      ? await ContactPage()
      : await ContactPage({ searchParams });
  return render(element);
}

/** Locates the hero section: the first section inside main. */
function heroSection(container: HTMLElement): HTMLElement {
  const hero = container.querySelector("main > section");
  if (!(hero instanceof HTMLElement)) {
    throw new Error("the hero section must render inside main");
  }
  return hero;
}

/** Asserts the lines sit inside the hero in the given order. */
function expectHeroLineOrder(
  hero: HTMLElement,
  lines: string[],
  label: string,
): void {
  const text = hero.textContent ?? "";
  const positions = lines.map((line) => text.indexOf(line));
  lines.forEach((line, index) => {
    expect(
      positions[index],
      `${label}: ${line} sits inside the hero`,
    ).toBeGreaterThanOrEqual(0);
  });
  for (let index = 1; index < lines.length; index += 1) {
    expect(
      positions[index],
      `${label}: ${lines[index]} follows ${lines[index - 1]} in the hero`,
    ).toBeGreaterThan(positions[index - 1]);
  }
}

/** Locates the email card through its heading. */
function emailCard(rendered: ReturnType<typeof render>): HTMLElement {
  const heading = rendered.getByRole("heading", {
    name: "pages.contact.email.title",
  });
  const card = heading.closest("div");
  if (!(card instanceof HTMLElement)) {
    throw new Error("the email card must render around its heading");
  }
  return card;
}

/** Collects the href of every rendered mailto anchor. */
function mailtoHrefs(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('a[href^="mailto:"]')).map(
    (anchor) => anchor.getAttribute("href") ?? "",
  );
}

const GENERIC_MAILTO = `mailto:${contactDetails.supportEmail}`;

/**
 * Renders the given query and asserts the generic view: the hero holds the
 * subtitle and no next-step line, one next-step line shows in the email
 * card, and all three mailto anchors carry the exact bare href. Also
 * asserts no raw query value reaches any attribute or the innerHTML.
 */
async function expectGenericView(
  label: string,
  searchParams?: Promise<SearchParams>,
  raws: string[] = [],
): Promise<void> {
  const rendered = await renderContact(searchParams);
  const hero = heroSection(rendered.container);
  expect(
    hero.textContent ?? "",
    `${label}: the hero shows the subtitle`,
  ).toContain("pages.contact.subtitle");
  expect(
    hero.textContent ?? "",
    `${label}: the hero shows no next-step line`,
  ).not.toContain("pages.contact.email.description");
  expect(
    rendered.queryByText("pages.home.hero.cta"),
    `${label}: no purpose line`,
  ).toBeNull();
  expect(
    rendered.queryByText("pages.products.scienceAdvantage.hero.title"),
    `${label}: no program line`,
  ).toBeNull();
  expect(
    rendered.getAllByText("pages.contact.email.description"),
    `${label}: one next-step line in the email card`,
  ).toHaveLength(1);
  const hrefs = mailtoHrefs(rendered.container);
  expect(hrefs, `${label}: three mailto anchors render`).toHaveLength(3);
  for (const href of hrefs) {
    expect(href, `${label}: the mailto href stays bare`).toBe(GENERIC_MAILTO);
  }
  const html = rendered.container.innerHTML;
  for (const raw of raws) {
    expect(
      html,
      `${label}: the innerHTML holds no raw value`,
    ).not.toContain(raw);
    for (const element of Array.from(
      rendered.container.querySelectorAll("*"),
    )) {
      for (const attribute of Array.from(element.attributes)) {
        expect(
          attribute.value,
          `${label}: no attribute holds a raw value`,
        ).not.toContain(raw);
      }
    }
  }
  rendered.unmount();
}

/** Collects the non-empty string values of a typed query. */
function rawStrings(params: SearchParams): string[] {
  return Object.values(params).filter(
    (value): value is string => typeof value === "string" && value !== "",
  );
}

afterEach(() => {
  cleanup();
});

describe("Home demo handoff at the contact page", () => {
  it("1 neither value (rule c): shows the generic view", async () => {
    await expectGenericView("no argument");
    await expectGenericView(
      "resolved empty object",
      Promise.resolve({}),
    );
  });

  it("2 request=demo (rule b): shows the purpose line and the email subject", async () => {
    const rendered = await renderContact(
      Promise.resolve({ request: "demo" }),
    );
    const hero = heroSection(rendered.container);
    expectHeroLineOrder(
      hero,
      ["pages.home.hero.cta", "pages.contact.email.description"],
      "request=demo",
    );
    const nextSteps = rendered.getAllByText(
      "pages.contact.email.description",
    );
    expect(
      nextSteps,
      "the next-step line shows in the hero and in the email card",
    ).toHaveLength(2);
    expect(hero, "the hero holds the first next-step line").toContainElement(
      nextSteps[0],
    );
    expect(
      hero,
      "the hero holds no second next-step line",
    ).not.toContainElement(nextSteps[1]);
    expect(
      emailCard(rendered),
      "the email card holds the second next-step line",
    ).toContainElement(nextSteps[1]);
    const hrefs = mailtoHrefs(rendered.container);
    expect(hrefs).toHaveLength(3);
    for (const href of hrefs) {
      expect(
        href,
        "every mailto link carries the demo subject",
      ).toBe(`${GENERIC_MAILTO}?subject=pages.home.hero.cta`);
    }
  });

  it("3 program=science alone (rule b): shows the program line with no subject", async () => {
    const rendered = await renderContact(
      Promise.resolve({ program: "science" }),
    );
    const hero = heroSection(rendered.container);
    expectHeroLineOrder(
      hero,
      [
        "pages.products.scienceAdvantage.hero.title",
        "pages.contact.email.description",
      ],
      "program=science",
    );
    expect(
      rendered.queryByText("pages.home.hero.cta"),
      "no purpose line without request=demo",
    ).toBeNull();
    const nextSteps = rendered.getAllByText(
      "pages.contact.email.description",
    );
    expect(nextSteps).toHaveLength(2);
    expect(
      emailCard(rendered),
      "the email card holds the second next-step line",
    ).toContainElement(nextSteps[1]);
    const hrefs = mailtoHrefs(rendered.container);
    expect(hrefs).toHaveLength(3);
    for (const href of hrefs) {
      expect(href).toBe(GENERIC_MAILTO);
    }
  });

  it("4 both values (rule b): shows the purpose line and the program line", async () => {
    const rendered = await renderContact(
      Promise.resolve({ request: "demo", program: "science" }),
    );
    const hero = heroSection(rendered.container);
    expectHeroLineOrder(
      hero,
      [
        "pages.home.hero.cta",
        "pages.products.scienceAdvantage.hero.title",
        "pages.contact.email.description",
      ],
      "both values",
    );
    const nextSteps = rendered.getAllByText(
      "pages.contact.email.description",
    );
    expect(nextSteps).toHaveLength(2);
    expect(
      emailCard(rendered),
      "the email card holds the second next-step line",
    ).toContainElement(nextSteps[1]);
    const hrefs = mailtoHrefs(rendered.container);
    expect(hrefs).toHaveLength(3);
    for (const href of hrefs) {
      expect(href).toBe(`${GENERIC_MAILTO}?subject=pages.home.hero.cta`);
    }
  });

  it("5 unknown values (rule a): DEMO, empty, math, and script give the generic view", async () => {
    const unknowns: SearchParams[] = [
      { request: "DEMO" },
      { request: "" },
      { program: "math" },
      { request: "<script>" },
    ];
    for (const params of unknowns) {
      await expectGenericView(
        `unknown ${JSON.stringify(params)}`,
        Promise.resolve(params),
        rawStrings(params),
      );
    }
  });

  it("6 repeated key (rule a): an array value gives the generic view", async () => {
    await expectGenericView(
      "repeated key",
      Promise.resolve({ request: ["demo", "x"] }),
    );
  });

  it("7 encoding (rule a): the subject holds the encoded locale label", async () => {
    const scoped = vi.mocked(getScopedI18n);
    const previous = scoped.getMockImplementation();
    scoped.mockImplementation(
      ((scope: string) => {
        if (scope === "pages.home") {
          return Promise.resolve((key: string) =>
            key === "hero.cta" ? "Book a 20-min demo" : `${scope}.${key}`,
          );
        }
        return Promise.resolve(
          (key: string) => `${scope}.${key}`,
        );
      }) as never,
    );
    try {
      const expected = `${GENERIC_MAILTO}?subject=Book%20a%2020-min%20demo`;
      const rendered = await renderContact(
        Promise.resolve({ request: "demo" }),
      );
      const hero = heroSection(rendered.container);
      expectHeroLineOrder(
        hero,
        ["Book a 20-min demo", "pages.contact.email.description"],
        "encoded demo arrival",
      );
      const hrefs = mailtoHrefs(rendered.container);
      expect(hrefs).toHaveLength(3);
      for (const href of hrefs) {
        expect(href).toBe(expected);
      }
    } finally {
      if (previous) {
        scoped.mockImplementation(previous as never);
      } else {
        scoped.mockReset();
      }
    }
  });

  it("8 program letter case, empty text, and arrays (rule a): give the generic view", async () => {
    await expectGenericView(
      "program=SCIENCE",
      Promise.resolve({ program: "SCIENCE" }),
      ["SCIENCE"],
    );
    await expectGenericView(
      "program empty",
      Promise.resolve({ program: "" }),
    );
    await expectGenericView(
      "program array",
      Promise.resolve({ program: ["science", "x"] }),
    );
  });

  it("9 hostile queries (rule a): hostile keys and non-object props give the generic view", async () => {
    const hostileObjects: SearchParams[] = [
      { ["__proto__"]: "polluted" },
      { ["constructor"]: "polluted" },
      { ["toString"]: "polluted" },
      { request: ["demo", "<img src=x onerror=alert(1)>"] },
      { request: "<script>alert(1)</script>" },
    ];
    for (const params of hostileObjects) {
      const raws = Object.values(params).flatMap((value): string[] =>
        typeof value === "string" && value !== ""
          ? [value]
          : Array.isArray(value)
            ? value.filter((item) => item !== "")
            : [],
      );
      await expectGenericView(
        `hostile ${JSON.stringify(params)}`,
        Promise.resolve(params),
        ["polluted", ...raws.filter((raw) => raw !== "polluted")],
      );
    }
    const hostileProps: Array<{ label: string; value: Promise<SearchParams> }> = [
      { label: "null props", value: Promise.resolve(null as never) },
      {
        label: "string props",
        value: Promise.resolve("request=demo" as never),
      },
      { label: "number props", value: Promise.resolve(42 as never) },
    ];
    for (const { label, value } of hostileProps) {
      const raws = label === "string props" ? ["request=demo"] : [];
      await expectGenericView(label, value, raws);
    }
  });
});
