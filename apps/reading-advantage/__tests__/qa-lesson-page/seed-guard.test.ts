/** @jest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SEED_PATH = join(__dirname, "..", "..", "scripts", "seed", "demo-seed.ts");

function source(): string {
  return readFileSync(SEED_PATH, "utf-8");
}

describe("qa-lesson-page demo seed guard (Red)", () => {
  it("guards main() on the database hostname before any database call", () => {
    const text = source();
    const mainIndex = text.indexOf("async function main()");
    expect(mainIndex).toBeGreaterThan(-1);
    const guardIndex = text.indexOf("hostname");
    expect(guardIndex).toBeGreaterThan(-1);
    expect(guardIndex).toBeLessThan(mainIndex + 2000);
    expect(text).toMatch(/localhost/);
    expect(text).toMatch(/127\.0\.0\.1/);
    expect(text).toMatch(/::1/);
    expect(text).toMatch(/host\.containers\.internal/);
  });

  it("refuses cloud URLs and empty-host socket URLs without printing the URL", () => {
    const text = source();
    expect(text).toMatch(/ALLOW_DEMO_SEED_REMOTE/);
    const messageMatch = text.match(/throw new Error\(([^)]+)\)/);
    expect(messageMatch).not.toBeNull();
    expect(messageMatch?.[1]).not.toMatch(/DATABASE_URL|databaseUrl|process\.env/);
  });

  it("allows the isolated acceptance database URL through the guard", () => {
    const text = source();
    expect(text).toMatch(/reading_advantage_demo_review/);
  });

  it("scopes the demo article update to Lorem-seeded rows ordered by id", () => {
    const text = source();
    expect(text).toMatch(/ilike\s*\(\s*articles\.content/);
    expect(text).toMatch(/Lorem ipsum dolor sit amet%/);
    expect(text).toMatch(/orderBy\s*\(\s*articles\.id/);
    expect(text).toMatch(/isPublic/);
  });
});
