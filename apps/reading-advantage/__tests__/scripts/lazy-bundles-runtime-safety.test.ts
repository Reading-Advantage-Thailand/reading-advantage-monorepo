import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const scriptPath = resolve(__dirname, "../../scripts/lazy-bundles-runtime-check.mjs");

function runNodeCase(body: string): string {
  return execFileSync(process.execPath, ["--input-type=module", "-e", `
    const { validateFixtureSafety, main } = await import(${JSON.stringify(scriptPath)});
    try {
      ${body}
      console.log("ACCEPTED");
    } catch (error) {
      console.log(error.message);
    }
  `], { encoding: "utf8" }).trim();
}

describe("lazy bundle runtime fixture safety", () => {
  const validUser = { id: "demo-id", username: "demo-student-a1" };
  const validArticle = { id: "article-id" };
  const argvFor = (dbUrl: string, extra: string[] = []) => [
    "--base", "http://localhost:3111", "--db-url", dbUrl, ...extra,
  ];

  it.each([
    ["duplicate host with a remote last value", "postgres://u:p@localhost/db?host=localhost&host=db.example.com"],
    ["mixed duplicate hostaddr", "postgres://u:p@localhost/db?hostaddr=localhost&hostaddr=db.example.com"],
    ["local first hostaddr and remote last hostaddr", "postgres://u:p@localhost/db?hostaddr=localhost&hostaddr=10.20.30.40"],
    ["remote host override", "postgres://u:p@localhost/db?host=db.example.com"],
    ["remote hostaddr override", "postgres://u:p@localhost/db?hostaddr=10.20.30.40"],
    ["remote connection overrides", "postgres://u:p@db.example.com/db?user=admin&dbname=other&options=-csearch_path=public&sslmode=disable"],
    ["non-Postgres protocol", "http://localhost/db"],
    ["Unix socket host query", "postgres://u:p@localhost/db?host=%2Fvar%2Frun%2Fpostgresql"],
    ["Unix socket URL form", "postgres:///db?host=%2Fvar%2Frun%2Fpostgresql"],
    ["username override", "postgres://u:p@localhost/db?user=admin"],
  ])("refuses %s before accepting the target", (_label, dbUrl) => {
    expect(runNodeCase(`validateFixtureSafety({
      argv: ${JSON.stringify(argvFor(dbUrl))},
      env: {},
      demoUser: ${JSON.stringify(validUser)},
      article: ${JSON.stringify(validArticle)},
    })`)).not.toBe("ACCEPTED");
  });

  it("exports main with injected argv, env, and dependencies for a no-write refusal test", async () => {
    const outcome = runNodeCase(`const events = [];
      const result = await main({
        argv: ${JSON.stringify(argvFor("postgres://u:p@localhost/db?host=localhost&host=db.example.com"))},
        env: {},
        deps: {
          database: { connect: async () => events.push("connect"), query: async () => events.push("query") },
          api: { login: async () => events.push("login"), delete: async () => events.push("delete") },
          browser: {},
        },
      });
      console.log(JSON.stringify({ result, events }));`);
    expect(outcome).toContain('{"result":{"exitCode":2},"events":[]}');
  });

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
