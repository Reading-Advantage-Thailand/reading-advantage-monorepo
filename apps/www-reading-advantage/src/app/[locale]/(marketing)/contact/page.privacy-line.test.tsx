import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ContactPage from "@/app/[locale]/(marketing)/contact/page";
import {
  PRIVACY_CONTACT_LINE_EN,
  PRIVACY_CONTACT_LINE_TH,
} from "@/__tests__/fixtures/privacy-expected";

afterEach(() => {
  cleanup();
});

/**
 * Renders the contact page for one locale.
 * @param locale The route locale.
 * @returns The rendered page.
 */
async function renderContact(locale: string) {
  return render(await ContactPage({ params: Promise.resolve({ locale }) }));
}

/**
 * Collects the privacy links of the page.
 * @param container The rendered page.
 * @returns The anchors whose href points at a privacy page.
 */
function privacyLinks(container: HTMLElement): HTMLAnchorElement[] {
  return Array.from(
    container.querySelectorAll<HTMLAnchorElement>('a[href*="/privacy"]'),
  );
}

describe("Contact page privacy line", () => {
  it("links the English line to the privacy page", async () => {
    const { container, getByText } = await renderContact("en");
    const text = getByText(PRIVACY_CONTACT_LINE_EN);
    expect(text).toBeVisible();
    expect(text.closest("a")).toHaveAttribute("href", "/privacy");
    expect(privacyLinks(container)).toHaveLength(1);
  });

  it("links the Thai line to the privacy page", async () => {
    const { container, getByText } = await renderContact("th");
    const text = getByText(PRIVACY_CONTACT_LINE_TH);
    expect(text).toBeVisible();
    expect(text.closest("a")).toHaveAttribute("href", "/privacy");
    expect(privacyLinks(container)).toHaveLength(1);
  });

  it("shows no privacy line in Chinese", async () => {
    const { container, queryByText } = await renderContact("zh");
    expect(queryByText(PRIVACY_CONTACT_LINE_EN)).toBeNull();
    expect(queryByText(PRIVACY_CONTACT_LINE_TH)).toBeNull();
    expect(privacyLinks(container)).toHaveLength(0);
  });
});
