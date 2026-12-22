import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { notFound } from "next/navigation";
import PrivacyPage, {
  generateMetadata,
} from "@/app/[locale]/(marketing)/privacy/page";
import {
  PRIVACY_EXPECTED_EN,
  PRIVACY_EXPECTED_TH,
} from "@/__tests__/fixtures/privacy-expected";
import { contactDetails } from "@/config/contact";

const SITE_ORIGIN = "https://www.reading-advantage.com";
const SUPPORT_EMAIL = "support@reading-advantage.com";
const PHONE_HREF = "tel:+66990058038";

afterEach(() => {
  cleanup();
});

/**
 * Renders the privacy page for one locale.
 * @param locale The route locale.
 * @returns The rendered page.
 */
async function renderPrivacy(locale: string) {
  return render(await PrivacyPage({ params: Promise.resolve({ locale }) }));
}

/**
 * Collects the text of every heading and paragraph, in document order.
 * @param container The rendered page.
 * @returns One string per block element.
 */
function renderedBlocks(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("h1, h2, p")).map(
    (element) => element.textContent ?? "",
  );
}

/**
 * Collects the href of every anchor on the page.
 * @param container The rendered page.
 * @returns The href values, in document order.
 */
function hrefs(container: HTMLElement): (string | null)[] {
  return Array.from(container.querySelectorAll("a")).map((anchor) =>
    anchor.getAttribute("href"),
  );
}

describe("Privacy page", () => {
  it("renders the English text word for word", async () => {
    const { container } = await renderPrivacy("en");
    expect(renderedBlocks(container)).toEqual(PRIVACY_EXPECTED_EN);
  });

  it("renders the Thai text word for word", async () => {
    const { container } = await renderPrivacy("th");
    expect(renderedBlocks(container)).toEqual(PRIVACY_EXPECTED_TH);
  });

  it.each(["en", "th"] as const)("renders one h1 in %s", async (locale) => {
    const { container } = await renderPrivacy(locale);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
  });

  it("links the email address and the phone number", async () => {
    const { container } = await renderPrivacy("en");
    expect(hrefs(container)).toContain(`mailto:${SUPPORT_EMAIL}`);
    expect(hrefs(container)).toContain(PHONE_HREF);
  });

  it("uses the +66 href with nine digits and no leading zero", () => {
    expect(PHONE_HREF).toMatch(/^tel:\+66\d{9}$/);
    expect(PHONE_HREF.startsWith("tel:+660")).toBe(false);
    const visible = contactDetails.phoneNumber
      .replace(/\D/g, "")
      .replace(/^0/, "");
    expect(PHONE_HREF).toBe(`tel:+66${visible}`);
  });

  it("gives notFound for zh", async () => {
    vi.mocked(notFound).mockImplementationOnce(() => {
      throw new Error("NEXT_NOT_FOUND");
    });
    await expect(
      PrivacyPage({ params: Promise.resolve({ locale: "zh" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });
});

describe("Privacy metadata", () => {
  it.each(["en", "th"] as const)(
    "sets the title, the canonical and only en/th alternates for %s",
    async (locale) => {
      const metadata = await generateMetadata({
        params: Promise.resolve({ locale }),
      });
      const expected = locale === "en" ? PRIVACY_EXPECTED_EN : PRIVACY_EXPECTED_TH;
      expect(metadata.title).toBe(expected[0]);
      expect(metadata.description).toBe(expected[1]);
      expect(metadata.alternates).toEqual({
        canonical: `${SITE_ORIGIN}/${locale}/privacy`,
        languages: {
          en: `${SITE_ORIGIN}/en/privacy`,
          th: `${SITE_ORIGIN}/th/privacy`,
        },
      });
    },
  );

  it("sets no canonical and no alternate for zh", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "zh" }),
    });
    expect(metadata.alternates).toBeUndefined();
  });
});
