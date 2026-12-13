import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const scriptPath = resolve(__dirname, "../../scripts/lazy-bundles-runtime-check.mjs");

function runNodeCase(body: string): string {
  return execFileSync(process.execPath, ["--input-type=module", "-e", `
    const { validateFixtureSafety } = await import(${JSON.stringify(scriptPath)});
    try {
      ${body}
      console.log("ACCEPTED");
    } catch (error) {
      console.log(error.message);
    }
  `], { encoding: "utf8" }).trim();
}

describe("lazy bundle runtime fixture safety", () => {
  it("rejects inherited DATABASE_URL and requires an explicit disposable local database", () => {
    const inherited = runNodeCase(`validateFixtureSafety({
      argv: ["--base", "http://localhost:3111"],
      env: { DATABASE_URL: "postgres://user:pass@db.example.com/app" },
      demoUser: { id: "demo-id", username: "demo-student-a1" },
      article: { id: "article-id" },
    })`);
    expect(inherited).toMatch(/explicit.*database/i);
    const remote = runNodeCase(`validateFixtureSafety({
      argv: ["--base", "http://localhost:3111", "--db-url", "postgres://user:pass@db.example.com/app"],
      env: {},
      demoUser: { id: "demo-id", username: "demo-student-a1" },
      article: { id: "article-id" },
    })`);
    expect(remote).toMatch(/local|disposable/i);
  });

  it("requires the demo user and article before any fixture write", () => {
    const input = `{
      argv: ["--base", "http://localhost:3111", "--db-url", "postgres://localhost/ra_lazy_demo"],
      env: {},
    }`;
    const missingUser = runNodeCase(`validateFixtureSafety({ ...${input}, demoUser: null, article: { id: "article-id" } })`);
    expect(missingUser).toMatch(/demo user/i);
    const missingArticle = runNodeCase(`validateFixtureSafety({ ...${input}, demoUser: { id: "demo-id", username: "demo-student-a1" }, article: null })`);
    expect(missingArticle).toMatch(/article/i);
  });

  it("validates the fixture before createFixture can write lesson rows", () => {
    const source = readFileSync(scriptPath, "utf8");
    const validation = source.indexOf("validateFixtureSafety({");
    const firstWrite = source.indexOf("createFixture(cfg, api)");
    expect(validation).toBeGreaterThanOrEqual(0);
    expect(firstWrite).toBeGreaterThan(validation);
  });
});
