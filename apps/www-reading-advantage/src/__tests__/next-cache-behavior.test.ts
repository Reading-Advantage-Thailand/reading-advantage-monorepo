/**
 * Ordinary cache behavior of the public www-reading-advantage pages.
 *
 * The www app serves public marketing pages with no user accounts and no auth
 * (`docs/releases/v1.0.0-auth-removal.md`). Its pages carry no private
 * `no-store` directive, so the platform default static caching applies to the
 * public pages. Both cases read the page source and assert the ordinary
 * cacheable shape: no `no-store` header and no `force-dynamic` bailout.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const APP = resolve(import.meta.dirname, "..");
const HOME_PAGE = resolve(APP, "app/[locale]/(marketing)/(home)/page.tsx");
const PRODUCTS_PAGE = resolve(APP, "app/[locale]/(marketing)/products/page.tsx");

describe("www public page cache behavior", () => {
  it("public home page stays statically cacheable with no private no-store directive (ordinary)", () => {
    const source = readFileSync(HOME_PAGE, "utf8");
    expect(source).not.toContain("no-store");
    expect(source).not.toContain("force-dynamic");
  });

  it("public products page stays statically cacheable with no private no-store directive (ordinary boundary)", () => {
    const source = readFileSync(PRODUCTS_PAGE, "utf8");
    expect(source).not.toContain("no-store");
    expect(source).not.toContain("force-dynamic");
  });
});
