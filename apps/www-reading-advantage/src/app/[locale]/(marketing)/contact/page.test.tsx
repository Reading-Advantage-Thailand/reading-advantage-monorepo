import { cleanup, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContactPage from "@/app/[locale]/(marketing)/contact/page";
import { getScopedI18n } from "@/locales/server";
import { contactDetails } from "@/config/contact";

type SearchParams = { [key: string]: string | string[] | undefined };

const PURPOSE_LABEL = "pages.home.hero.cta";
const PROGRAM_LABEL = "pages.products.scienceAdvantage.hero.title";
const NEXT_STEP_LABEL = "pages.contact.email.description";
const SUBTITLE_LABEL = "pages.contact.subtitle";
const TITLE_LABEL = "pages.contact.title";
const DESCRIPTION_LABEL = "pages.contact.description";
const EMAIL_TITLE_LABEL = "pages.contact.email.title";
const SUPPORT_EMAIL = contactDetails.supportEmail;
const GENERIC_MAILTO = `mailto:${SUPPORT_EMAIL}`;

const GENERIC_HERO_TEXTS = [
  TITLE_LABEL,
  DESCRIPTION_LABEL,
  SUBTITLE_LABEL,
  SUPPORT_EMAIL,
];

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

/**
 * Finds the elements whose own text equals the label exactly: one text-node
 * child with that text. A duplicate line or a line with an extra character
 * has no exact element here.
 */
function ownLabelElements(root: ParentNode, label: string): HTMLElement[] {
  return Array.from(root.querySelectorAll("*")).filter(
    (element): element is HTMLElement =>
      element instanceof HTMLElement &&
      element.childNodes.length === 1 &&
      element.childNodes[0].nodeType === Node.TEXT_NODE &&
      (element.textContent ?? "") === label,
  );
}

/** Collects the visible text of the hero: trimmed non-empty text nodes. */
function heroVisibleText(hero: HTMLElement): string[] {
  const walker = hero.ownerDocument.createTreeWalker(hero, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  let node = walker.nextNode();
  while (node) {
    const text = node.textContent?.trim() ?? "";
    if (text !== "") {
      texts.push(text);
    }
    node = walker.nextNode();
  }
  return texts;
}

/** Asserts the hero shows exactly the allowed strings in order. */
function expectHeroVisibleText(
  hero: HTMLElement,
  expected: string[],
  label: string,
): void {
  expect(
    heroVisibleText(hero),
    `${label}: the hero shows exactly the allowed text`,
  ).toEqual(expected);
}

/**
 * Asserts a located arrival line is visible: shown by the visibility
 * matcher (opacity, visibility, display, and the hidden attribute, on the
 * element and its ancestors) and set in a non-zero font size.
 */
function expectLineVisible(element: HTMLElement, label: string): void {
  expect(element, `${label}: the line is visible`).toBeVisible();
  const fontSize =
    element.ownerDocument.defaultView?.getComputedStyle(element).fontSize;
  expect(
    fontSize,
    `${label}: the line has a non-zero font size`,
  ).not.toBe("0px");
}

/**
 * Asserts each arrival line sits in the hero exactly once as its own
 * element, in the given document order, and is visible.
 */
function expectArrivalLineOrder(
  hero: HTMLElement,
  lines: string[],
  label: string,
): void {
  const elements = lines.map((line) => {
    const found = ownLabelElements(hero, line);
    expect(
      found,
      `${label}: ${line} sits in the hero exactly once`,
    ).toHaveLength(1);
    expectLineVisible(found[0], `${label}: ${line}`);
    return found[0];
  });
  for (let index = 1; index < elements.length; index += 1) {
    expect(
      elements[index - 1].compareDocumentPosition(elements[index]),
      `${label}: ${lines[index]} follows ${lines[index - 1]}`,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  }
}

/** Locates the email card through its heading. */
function emailCard(rendered: ReturnType<typeof render>): HTMLElement {
  const heading = rendered.getByRole("heading", {
    name: EMAIL_TITLE_LABEL,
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

/** Encodes a raw value the way React escapes text into HTML. */
function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Collects the non-empty string items of a typed query value. */
function rawItems(value: string | string[] | undefined): string[] {
  if (typeof value === "string") {
    return value === "" ? [] : [value];
  }
  return Array.isArray(value) ? value.filter((item) => item !== "") : [];
}

/**
 * Asserts no raw value reaches the rendered page: not in any attribute, not
 * in the innerHTML (raw or HTML-escaped), and not in the visible text. A raw
 * value that is part of the legitimate output, or a single character that
 * class names and SVG paths hold, is skipped for these sweeps; the hero
 * whitelist proves the visible text exactly there.
 */
function expectNoRawOutput(
  rendered: ReturnType<typeof render>,
  label: string,
  raws: string[],
  legitimateText: string,
): void {
  const swept = raws.filter(
    (raw) => raw.length >= 2 && !legitimateText.includes(raw),
  );
  const html = rendered.container.innerHTML;
  const text = rendered.container.textContent ?? "";
  for (const raw of swept) {
    for (const element of Array.from(
      rendered.container.querySelectorAll("*"),
    )) {
      for (const attribute of Array.from(element.attributes)) {
        expect(
          attribute.value,
          `${label}: no attribute holds ${raw}`,
        ).not.toContain(raw);
      }
    }
    expect(
      html,
      `${label}: the innerHTML holds no ${raw}`,
    ).not.toContain(raw);
    const escaped = escapeHtml(raw);
    if (escaped !== raw) {
      expect(
        html,
        `${label}: the innerHTML holds no escaped ${raw}`,
      ).not.toContain(escaped);
    }
    expect(
      text,
      `${label}: the visible text holds no ${raw}`,
    ).not.toContain(raw);
  }
}

/**
 * Renders the given query and asserts the generic view: the hero shows
 * exactly the generic strings, the arrival lines have no element in the
 * hero, one next-step line shows in the email card, all three mailto
 * anchors carry the exact bare href, and no raw query value is rendered.
 */
async function expectGenericView(
  label: string,
  searchParams?: Promise<SearchParams>,
  raws: string[] = [],
): Promise<void> {
  const rendered = await renderContact(searchParams);
  const hero = heroSection(rendered.container);
  expectHeroVisibleText(hero, GENERIC_HERO_TEXTS, label);
  for (const line of [PURPOSE_LABEL, PROGRAM_LABEL, NEXT_STEP_LABEL]) {
    expect(
      ownLabelElements(hero, line),
      `${label}: no ${line} element in the hero`,
    ).toHaveLength(0);
  }
  expect(
    ownLabelElements(hero, SUBTITLE_LABEL),
    `${label}: the subtitle sits in the hero exactly once`,
  ).toHaveLength(1);
  expect(
    rendered.getAllByText(NEXT_STEP_LABEL),
    `${label}: one next-step line in the page`,
  ).toHaveLength(1);
  const cardNextSteps = ownLabelElements(
    emailCard(rendered),
    NEXT_STEP_LABEL,
  );
  expect(
    cardNextSteps,
    `${label}: the email card holds the next-step line exactly once`,
  ).toHaveLength(1);
  expectLineVisible(
    cardNextSteps[0],
    `${label}: the email card next-step line`,
  );
  const hrefs = mailtoHrefs(rendered.container);
  expect(hrefs, `${label}: three mailto anchors render`).toHaveLength(3);
  for (const href of hrefs) {
    expect(href, `${label}: the mailto href stays bare`).toBe(GENERIC_MAILTO);
  }
  expectNoRawOutput(
    rendered,
    label,
    raws,
    [...GENERIC_HERO_TEXTS, GENERIC_MAILTO].join("\n"),
  );
  rendered.unmount();
}

/**
 * Renders an arrival query and asserts the hero whitelist, the exact
 * arrival-line elements in order, the email-card next-step line, the
 * mailto hrefs, and the raw-value sweep.
 */
async function expectArrivalView(
  label: string,
  searchParams: Promise<SearchParams>,
  expectedHeroTexts: string[],
  arrivalLines: string[],
  expectedMailto: string,
  raws: string[],
): Promise<void> {
  const rendered = await renderContact(searchParams);
  const hero = heroSection(rendered.container);
  expectHeroVisibleText(hero, expectedHeroTexts, label);
  expectArrivalLineOrder(hero, arrivalLines, label);
  expect(
    rendered.getAllByText(NEXT_STEP_LABEL),
    `${label}: two next-step lines in the page`,
  ).toHaveLength(2);
  const cardNextSteps = ownLabelElements(
    emailCard(rendered),
    NEXT_STEP_LABEL,
  );
  expect(
    cardNextSteps,
    `${label}: the email card holds the next-step line exactly once`,
  ).toHaveLength(1);
  expectLineVisible(
    cardNextSteps[0],
    `${label}: the email card next-step line`,
  );
  const hrefs = mailtoHrefs(rendered.container);
  expect(hrefs, `${label}: three mailto anchors render`).toHaveLength(3);
  for (const href of hrefs) {
    expect(href, `${label}: the mailto href is exact`).toBe(expectedMailto);
  }
  expectNoRawOutput(
    rendered,
    label,
    raws,
    [...expectedHeroTexts, expectedMailto].join("\n"),
  );
  rendered.unmount();
}

/** Collects the non-empty string values of a typed query. */
function rawStrings(params: SearchParams): string[] {
  return Object.values(params).flatMap((value) => rawItems(value));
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
    await expectArrivalView(
      "request=demo",
      Promise.resolve({ request: "demo" }),
      [
        TITLE_LABEL,
        DESCRIPTION_LABEL,
        PURPOSE_LABEL,
        NEXT_STEP_LABEL,
        SUPPORT_EMAIL,
      ],
      [PURPOSE_LABEL, NEXT_STEP_LABEL],
      `${GENERIC_MAILTO}?subject=${PURPOSE_LABEL}`,
      ["demo"],
    );
  });

  it("3 program=science alone (rule b): shows the program line with no subject", async () => {
    await expectArrivalView(
      "program=science",
      Promise.resolve({ program: "science" }),
      [
        TITLE_LABEL,
        DESCRIPTION_LABEL,
        PROGRAM_LABEL,
        NEXT_STEP_LABEL,
        SUPPORT_EMAIL,
      ],
      [PROGRAM_LABEL, NEXT_STEP_LABEL],
      GENERIC_MAILTO,
      ["science"],
    );
  });

  it("4 both values (rule b): shows the purpose line and the program line", async () => {
    await expectArrivalView(
      "both values",
      Promise.resolve({ request: "demo", program: "science" }),
      [
        TITLE_LABEL,
        DESCRIPTION_LABEL,
        PURPOSE_LABEL,
        PROGRAM_LABEL,
        NEXT_STEP_LABEL,
        SUPPORT_EMAIL,
      ],
      [PURPOSE_LABEL, PROGRAM_LABEL, NEXT_STEP_LABEL],
      `${GENERIC_MAILTO}?subject=${PURPOSE_LABEL}`,
      ["demo", "science"],
    );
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
      ["demo", "x"],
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
      await expectArrivalView(
        "encoded demo arrival",
        Promise.resolve({ request: "demo" }),
        [
          TITLE_LABEL,
          DESCRIPTION_LABEL,
          "Book a 20-min demo",
          NEXT_STEP_LABEL,
          SUPPORT_EMAIL,
        ],
        ["Book a 20-min demo", NEXT_STEP_LABEL],
        `${GENERIC_MAILTO}?subject=Book%20a%2020-min%20demo`,
        ["demo"],
      );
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
      ["science", "x"],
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
      await expectGenericView(
        `hostile ${JSON.stringify(params)}`,
        Promise.resolve(params),
        ["polluted", ...rawStrings(params).filter((raw) => raw !== "polluted")],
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

  it("10 hidden forms fail the visibility check", async () => {
    const rendered = await renderContact(
      Promise.resolve({ request: "demo", program: "science" }),
    );
    const hero = heroSection(rendered.container);
    const purpose = ownLabelElements(hero, PURPOSE_LABEL)[0];
    expect(purpose, "the purpose line is located").toBeDefined();
    type HiddenForm = {
      name: string;
      apply: () => void;
      restore: () => void;
    };
    const forms: HiddenForm[] = [
      {
        name: "opacity 0 on the line",
        apply: () => purpose.style.setProperty("opacity", "0"),
        restore: () => purpose.style.removeProperty("opacity"),
      },
      {
        name: "opacity 0 on the parent",
        apply: () => hero.style.setProperty("opacity", "0"),
        restore: () => hero.style.removeProperty("opacity"),
      },
      {
        name: "visibility hidden",
        apply: () => purpose.style.setProperty("visibility", "hidden"),
        restore: () => purpose.style.removeProperty("visibility"),
      },
      {
        name: "display none",
        apply: () => purpose.style.setProperty("display", "none"),
        restore: () => purpose.style.removeProperty("display"),
      },
      {
        name: "hidden attribute",
        apply: () => purpose.setAttribute("hidden", ""),
        restore: () => purpose.removeAttribute("hidden"),
      },
      {
        name: "font-size 0",
        apply: () => purpose.style.setProperty("font-size", "0"),
        restore: () => purpose.style.removeProperty("font-size"),
      },
    ];
    for (const form of forms) {
      form.apply();
      expect(
        () => expectLineVisible(purpose, form.name),
        `${form.name} is reported hidden`,
      ).toThrow();
      form.restore();
    }
    expectLineVisible(purpose, "restored line");
    rendered.unmount();
  });
});
