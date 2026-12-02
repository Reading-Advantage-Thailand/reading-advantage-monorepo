/**
 * Ordinary cache behavior of the primary-advantage game content APIs.
 *
 * Every APK game API route of the Primary app declares
 * `export const dynamic = "force-dynamic"`, so game content, completions, and
 * challenge runs always read fresh state and a proxy never serves a cached
 * answer in place of live game progress. The ordinary case pins the content
 * and completion routes; the boundary case pins the challenge routes. Both
 * cases assert the exact declaration in the route source.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const APP = resolve(import.meta.dirname, "..", "..");
const CONTENT_ROUTE = resolve(APP, "app/api/v1/apk/content/route.ts");
const COMPLETE_ROUTE = resolve(APP, "app/api/v1/apk/complete/route.ts");
const CHALLENGES_ROUTE = resolve(APP, "app/api/v1/apk/challenges/route.ts");
const RUNS_ROUTE = resolve(APP, "app/api/v1/apk/challenges/runs/route.ts");

describe("primary game content response caching", () => {
  it("game content and completion routes always render fresh game state (ordinary)", () => {
    expect(readFileSync(CONTENT_ROUTE, "utf8")).toContain('export const dynamic = "force-dynamic"');
    expect(readFileSync(COMPLETE_ROUTE, "utf8")).toContain('export const dynamic = "force-dynamic"');
  });

  it("challenge routes always render fresh challenge state (ordinary boundary)", () => {
    expect(readFileSync(CHALLENGES_ROUTE, "utf8")).toContain(
      'export const dynamic = "force-dynamic"',
    );
    expect(readFileSync(RUNS_ROUTE, "utf8")).toContain('export const dynamic = "force-dynamic"');
  });
});
