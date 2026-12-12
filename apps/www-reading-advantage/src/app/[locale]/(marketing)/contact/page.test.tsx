import { cleanup, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ContactPage from "@/app/[locale]/(marketing)/contact/page";
import { getScopedI18n } from "@/locales/server";
import { contactDetails } from "@/config/contact";

type SearchParams = { [key: string]: string | string[] | undefined };

type ContactProps = {
  searchParams?: Promise<SearchParams>;
};

/**
 * Calls the contact page with the given query. The production page takes no
 * props today, so it ignores the query and renders the generic view.
 */
function contactWith(
  params?: SearchParams,
): Promise<ReactElement> {
  const page = ContactPage as unknown as (
    props?: ContactProps,
  ) => Promise<ReactElement>;
  return params === undefined ? page() : page({ searchParams: Promise.resolve(params) });
}

/** Collects the href of every rendered mailto anchor. */
function mailtoHrefs(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('a[href^="mailto:"]')).map(
    (anchor) => anchor.getAttribute("href") ?? "",
  );
}

const GENERIC_MAILTO = `mailto:${contactDetails.supportEmail}`;

afterEach(() => {
  cleanup();
});

describe("Home demo handoff at the contact page", () => {
  it("1 neither value (rule c): shows the generic view", async () => {
    const rendered = render(await contactWith());
    expect(
      rendered.queryByText("pages.home.hero.cta"),
      "no purpose line without a known value",
    ).toBeNull();
    expect(
      rendered.queryByText("pages.products.scienceAdvantage.hero.title"),
      "no program line without a known value",
    ).toBeNull();
    expect(
      rendered.getAllByText("pages.contact.email.description"),
    ).toHaveLength(1);
    const hrefs = mailtoHrefs(rendered.container);
    expect(hrefs).toHaveLength(3);
    for (const href of hrefs) {
      expect(href).toBe(GENERIC_MAILTO);
    }
  });

  it("2 request=demo (rule b): shows the purpose line and the email subject", async () => {
    const rendered = render(await contactWith({ request: "demo" }));
    expect(
      rendered.getByText("pages.home.hero.cta"),
      "the purpose line shows for request=demo",
    ).toBeInTheDocument();
    expect(
      rendered.getAllByText("pages.contact.email.description"),
      "the next-step line shows in the hero and in the email card",
    ).toHaveLength(2);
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
    const rendered = render(await contactWith({ program: "science" }));
    expect(
      rendered.getByText("pages.products.scienceAdvantage.hero.title"),
      "the program line shows for program=science",
    ).toBeInTheDocument();
    expect(
      rendered.queryByText("pages.home.hero.cta"),
      "no purpose line without request=demo",
    ).toBeNull();
    const hrefs = mailtoHrefs(rendered.container);
    expect(hrefs).toHaveLength(3);
    for (const href of hrefs) {
      expect(href).toBe(GENERIC_MAILTO);
    }
  });

  it("4 both values (rule b): shows the purpose line and the program line", async () => {
    const rendered = render(
      await contactWith({ request: "demo", program: "science" }),
    );
    expect(
      rendered.getByText("pages.home.hero.cta"),
      "the purpose line shows when both values are known",
    ).toBeInTheDocument();
    expect(
      rendered.getByText("pages.products.scienceAdvantage.hero.title"),
      "the program line shows when both values are known",
    ).toBeInTheDocument();
    expect(
      rendered.getAllByText("pages.contact.email.description"),
    ).toHaveLength(2);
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
      const rendered = render(await contactWith(params));
      expect(
        rendered.queryByText("pages.home.hero.cta"),
        `no purpose line for ${JSON.stringify(params)}`,
      ).toBeNull();
      expect(
        rendered.queryByText("pages.products.scienceAdvantage.hero.title"),
        `no program line for ${JSON.stringify(params)}`,
      ).toBeNull();
      expect(
        rendered.getAllByText("pages.contact.email.description"),
      ).toHaveLength(1);
      for (const href of mailtoHrefs(rendered.container)) {
        expect(href).toBe(GENERIC_MAILTO);
      }
      const rawValues = Object.values(params).filter(
        (value): value is string => typeof value === "string" && value !== "",
      );
      for (const raw of rawValues) {
        expect(
          rendered.container.textContent ?? "",
          `the page renders no raw query value ${raw}`,
        ).not.toContain(raw);
      }
      rendered.unmount();
    }
  });

  it("6 repeated key (rule a): an array value gives the generic view", async () => {
    const rendered = render(
      await contactWith({ request: ["demo", "x"] }),
    );
    expect(
      rendered.queryByText("pages.home.hero.cta"),
      "no purpose line for a repeated key",
    ).toBeNull();
    expect(
      rendered.queryByText("pages.products.scienceAdvantage.hero.title"),
      "no program line for a repeated key",
    ).toBeNull();
    expect(
      rendered.getAllByText("pages.contact.email.description"),
    ).toHaveLength(1);
    for (const href of mailtoHrefs(rendered.container)) {
      expect(href).toBe(GENERIC_MAILTO);
    }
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
      const rendered = render(await contactWith({ request: "demo" }));
      const expected = `${GENERIC_MAILTO}?subject=Book%20a%2020-min%20demo`;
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
});
