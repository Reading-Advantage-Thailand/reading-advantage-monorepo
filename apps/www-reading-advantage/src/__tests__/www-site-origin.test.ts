// @vitest-environment node
import { describe, expect, it } from "vitest";
import { metadata } from "@/app/[locale]/layout";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { contactDetails } from "@/config/contact";
import { buildMarketingMetadata, SITE_ORIGIN } from "@/lib/seo";

/*
 * Track www_change_list_20261027. The address without www answers 301, so each
 * address that the site names is the www address.
 */

const ORIGIN = "https://www.reading-advantage.com";

describe("the public origin", () => {
  it("is the www address", () => {
    expect(SITE_ORIGIN).toBe(ORIGIN);
  });

  it("is in the metadata of the root layout", () => {
    expect(String(metadata.metadataBase)).toBe(`${ORIGIN}/`);
    expect(metadata.openGraph?.url).toBe(ORIGIN);
  });

  it("is in the canonical, hreflang, and Open Graph addresses", () => {
    const page = buildMarketingMetadata({ description: "d", locale: "th", path: "/about", title: "t" });
    expect(String(page.metadataBase)).toBe(`${ORIGIN}/`);
    expect(page.alternates?.canonical).toBe(`${ORIGIN}/th/about`);
    expect(page.alternates?.languages).toEqual({
      en: `${ORIGIN}/en/about`,
      th: `${ORIGIN}/th/about`,
      zh: `${ORIGIN}/zh/about`,
    });
    expect(page.openGraph?.url).toBe(`${ORIGIN}/th/about`);
  });

  it("is in the robots file and in each site map address", async () => {
    expect(robots().sitemap).toBe(`${ORIGIN}/sitemap.xml`);
    for (const { url } of await sitemap()) expect(url.startsWith(`${ORIGIN}/`), url).toBe(true);
  });

  it("leaves the mail address as it is", () => {
    expect(contactDetails.supportEmail).toBe("support@reading-advantage.com");
  });
});
