/**
 * Ordinary cache behavior of the reading-advantage game content APIs.
 *
 * `app/api/v1/apk/content/route.ts` marks every learning-content error answer
 * with `Cache-Control: no-store, private` through the `PRIVATE_NO_STORE`
 * constant, so a browser or proxy never caches an error in place of lesson
 * content. The boundary case pins the database health answer to
 * `no-cache, no-store, must-revalidate`, so health checks always read fresh.
 * Both cases assert the exact labeled header contract in the route source.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const APP = resolve(__dirname, "..");
const CONTENT_ROUTE = resolve(APP, "app/api/v1/apk/content/route.ts");
const HEALTH_ROUTE = resolve(APP, "app/api/v1/health/database/route.ts");

describe("reading response cache behavior", () => {
  it("learning-content error answers carry a private no-store cache header (ordinary)", () => {
    const source = readFileSync(CONTENT_ROUTE, "utf8");
    expect(source).toContain('const PRIVATE_NO_STORE = "no-store, private"');
    expect(source).toContain('"Cache-Control": PRIVATE_NO_STORE');
  });

  it("database health answer requires fresh revalidation on every check (ordinary boundary)", () => {
    const source = readFileSync(HEALTH_ROUTE, "utf8");
    expect(source).toContain("'Cache-Control': 'no-cache, no-store, must-revalidate'");
  });
});
