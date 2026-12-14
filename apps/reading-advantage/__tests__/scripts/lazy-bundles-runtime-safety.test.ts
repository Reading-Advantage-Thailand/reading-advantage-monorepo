import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const scriptPath = resolve(__dirname, "../../scripts/lazy-bundles-runtime-check.mjs");
function runNodeCase(body: string): string {
  return execFileSync(process.execPath, ["--input-type=module", "-e", `
    const { validateFixtureSafety, validateDatabaseTarget, main } = await import(${JSON.stringify(scriptPath)});
    try {
      ${body}
      console.log("ACCEPTED");
    } catch (error) {
      console.log(error.message);
    }
  `], { encoding: "utf8" }).trim();
}

function runMainCase({
  dbUrl = "postgresql://postgres:pw@localhost:5544/postgres",
  user = { id: "demo-id", username: "demo-student-a1" },
  article = { id: "article-id" },
  operationalDbUrl = dbUrl,
  base = "http://localhost:3111",
  username = "demo-student-a1",
  failedCases = 0,
  argv,
  env = {},
}: {
  dbUrl?: string;
  user?: { id: string; username: string } | null;
  article?: { id: string } | null;
  operationalDbUrl?: string;
  base?: string;
  username?: string;
  failedCases?: number;
  argv?: string[];
  env?: Record<string, string>;
} = {}): { error?: string; result?: unknown; messages: string[]; events: string[]; connections: string[]; clientOptions: unknown[] } {
  const script = `
    const events = [];
    const connections = [];
    const clientOptions = [];
    const messages = [];
    const originalLog = console.log;
    const originalError = console.error;
    console.log = (...args) => messages.push(args.join(" "));
    console.error = (...args) => messages.push(args.join(" "));
    const input = ${JSON.stringify({ dbUrl, user, article, operationalDbUrl, base, username, failedCases, argv: argv ?? ["--base", base, "--username", username, "--db-url", dbUrl], env })};
    const database = {
      createClient(options) {
        connections.push(options.connectionString ?? "");
        clientOptions.push(options);
        events.push("client");
        return {
          async connect() { events.push("connect"); },
          async query(sql) {
            if (/SELECT id, username FROM users/.test(sql)) {
              events.push("select-user");
              return { rows: input.user ? [input.user] : [] };
            }
            if (/SELECT id FROM articles/.test(sql)) {
              events.push("select-article");
              return { rows: input.article ? [input.article] : [] };
            }
            if (/DELETE FROM lesson_records/.test(sql)) {
              events.push("delete");
              return { rows: [] };
            }
            if (/INSERT|UPDATE/.test(sql)) events.push("write");
            return { rows: [] };
          },
          async end() { events.push("end"); },
        };
      },
    };
    const deps = {
      database,
      get api() {
        events.push("api-create");
        return {
        async login() { events.push("login"); return {}; },
        async post(url) { events.push("api-write:POST:" + url); return { ok: true }; },
        async put(url) { events.push("api-write:PUT:" + url); return { ok: true }; },
        async delete(url) { events.push("api-write:DELETE:" + url); return { ok: true }; },
        async dispose() {},
        };
      },
      browser: { async launch() { events.push("browser"); return { async close() {} }; } },
      cfg: { dbUrl: input.operationalDbUrl },
      async runCases() { return input.failedCases; },
    };
    try {
      const result = await main({
        argv: input.argv,
        env: input.env,
        deps,
      });
      console.log = originalLog;
      console.error = originalError;
      originalLog("CASE_RESULT=" + JSON.stringify({ result, messages, events, connections, clientOptions }));
    } catch (error) {
      console.log = originalLog;
      console.error = originalError;
      originalLog("CASE_RESULT=" + JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
        messages,
        events,
        connections,
        clientOptions,
      }));
    }
  `;
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", `
    const { main } = await import(${JSON.stringify(scriptPath)});
    ${script}
  `], { encoding: "utf8" });
  const result = output.split("\n").find((line) => line.startsWith("CASE_RESULT="));
  if (!result) throw new Error(`main probe returned no result: ${output}`);
  return JSON.parse(result.slice("CASE_RESULT=".length)) as {
    error?: string;
    result?: unknown;
    messages: string[];
    events: string[];
    connections: string[];
    clientOptions: unknown[];
  };
}

describe("lazy bundle runtime fixture safety", () => {
  const validUser = { id: "demo-id", username: "demo-student-a1" };
  const validArticle = { id: "article-id" };
  const targetUrl = "postgresql://postgres:pw@localhost:5544/postgres";
  const cleanArgs = ["--base", "http://localhost:3111"];

  it.each([
    ["separate db-url", ["--db-url", targetUrl], {}],
    ["equals db-url", [`--db-url=${targetUrl}`], {}],
    ["bare postgres URL argument", [targetUrl], {}],
    ["remote postgres URL argument", ["postgres://user:pass@remote.invalid/db"], {}],
    ["DATABASE_URL", [], { DATABASE_URL: targetUrl }],
    ["DIRECT_DATABASE_URL", [], { DIRECT_DATABASE_URL: targetUrl }],
    ["PGHOST", [], { PGHOST: "localhost" }],
    ["PGPORT", [], { PGPORT: "5544" }],
    ["PGDATABASE", [], { PGDATABASE: "postgres" }],
    ["PGUSER", [], { PGUSER: "postgres" }],
    ["PGPASSWORD", [], { PGPASSWORD: "pw" }],
    ["PGSERVICE", [], { PGSERVICE: "local" }],
    ["PGOPTIONS", [], { PGOPTIONS: "-csearch_path=public" }],
    ["PGSSLMODE", [], { PGSSLMODE: "disable" }],
    ["PGPASSFILE", [], { PGPASSFILE: "/tmp/pgpass" }],
    ["empty-user URL", ["postgresql://:pw@localhost:5544/postgres"], {}],
    ["empty-password URL", ["postgresql://postgres:@localhost:5544/postgres"], {}],
    ["empty credentials URL", ["postgresql://localhost:5544/postgres"], {}],
    ["db-url with remote host", ["--db-url", "postgres://u:p@db.example.com/db"], {}],
    ["db-url with host override", ["--db-url", `${targetUrl}?host=remote.invalid`], {}],
    ["PGHOST plus PGUSER", [], { PGHOST: "remote.invalid", PGUSER: "evil" }],
    ["PGPORT plus PGPASSWORD", [], { PGPORT: "5432", PGPASSWORD: "evil" }],
    ["PGHOST empty", [], { PGHOST: " " }],
    ["PGPORT empty", [], { PGPORT: " " }],
    ["PGDATABASE empty", [], { PGDATABASE: " " }],
    ["PGUSER empty", [], { PGUSER: " " }],
    ["PGPASSWORD empty", [], { PGPASSWORD: " " }],
    ["PGSERVICE empty", [], { PGSERVICE: " " }],
    ["PGOPTIONS empty", [], { PGOPTIONS: " " }],
    ["PGSSLMODE empty", [], { PGSSLMODE: " " }],
    ["PGPASSFILE empty", [], { PGPASSFILE: " " }],
  ])("refuses database URL input or environment variable: %s with no client events", (_label, extraArgs, env) => {
    const result = runMainCase({ argv: [...cleanArgs, ...extraArgs], env });
    expect(result.result).toBe(2);
    expect(result.events).toEqual([]);
    expect(result.clientOptions).toEqual([]);
    if (Object.keys(env).length > 0) expect(result.messages.join(" ")).toMatch(/environment/i);
  });

  it("refuses the exact fixed-target URL when passed as an argument", () => {
    const result = runMainCase({ argv: [...cleanArgs, "--db-url", targetUrl] });
    expect(result.result).toBe(2);
    expect(result.events).toEqual([]);
    expect(result.clientOptions).toEqual([]);
  });

  it.each([
    ["missing demo user", { user: null, article: validArticle }, /demo user/i],
    ["missing article", { user: validUser, article: null }, /article/i],
  ])("%s stops before login and writes", (_label, rows, errorPattern) => {
    const result = runMainCase({ argv: cleanArgs, ...rows });
    expect(result.events).not.toContain("login");
    expect(result.events).not.toContain("write");
    expect(result.events).not.toContain("delete");
    expect(result.events.filter((event) => event.startsWith("api-write:"))).toEqual([]);
    expect([...result.messages, result.error ?? ""].join(" ")).toMatch(errorPattern);
  });

  it("checks the demo user and article before login and before the first write", () => {
    const result = runMainCase({ argv: cleanArgs });
    const user = result.events.indexOf("select-user");
    const article = result.events.indexOf("select-article");
    expect(user).toBeGreaterThanOrEqual(0);
    expect(article).toBeGreaterThan(user);
    expect(result.events.indexOf("login")).toBeGreaterThan(article);
    expect(result.events.indexOf("delete")).toBeGreaterThan(result.events.indexOf("login"));
  });

  it("passes the exact fixed target object to both database clients", () => {
    const result = runMainCase({ argv: cleanArgs });
    expect(result.clientOptions).toHaveLength(2);
    const exportedTarget = JSON.parse(runNodeCase(`const target = (await import(${JSON.stringify(scriptPath)})).FIXTURE_TARGET; console.log(JSON.stringify({ target, frozen: Object.isFrozen(target) }))`).split("\n")[0]);
    expect(exportedTarget.target).toEqual({ host: "localhost", port: 5544, database: "postgres", user: "postgres", password: "pw" });
    expect(exportedTarget.frozen).toBe(true);
    for (const options of result.clientOptions) expect(options).toStrictEqual(exportedTarget.target);
  });

  it.each([
    ["https://remote.invalid:3111", true],
    ["http://remote.invalid:3111", true],
    ["http://localhost:3111", false],
    ["https://127.0.0.1:3111", false],
    ["http://[::1]:3111", false],
  ])("validates --base %s before client creation", (base, refused) => {
    const result = runMainCase({ argv: ["--base", base] });
    if (refused) {
      expect(result.result).toBe(2);
      expect(result.events).toEqual([]);
    } else {
      expect(result.events).toContain("login");
    }
  });

  it("refuses a wrong --username before login or fixture writes", () => {
    const result = runMainCase({ argv: [...cleanArgs, "--db-url", targetUrl, "--username", "teacher"] });
    expect(result.result).toBe(2);
    expect(result.events).not.toContain("login");
    expect(result.events).not.toContain("delete");
    expect(result.events.filter((event) => event.startsWith("api-write:"))).toEqual([]);
  });

  it("returns a non-zero result when an injected case fails", () => {
    const result = runMainCase({ argv: cleanArgs, failedCases: 1 });
    expect(result.result).toBe(1);
    expect(result.error).toBeUndefined();
  });

  it("reaches the fixture reset on a valid fixed target", () => {
    const result = runMainCase({ argv: cleanArgs });
    expect(result.events).toContain("login");
    expect(result.events).toContain("delete");
    expect(result.result).not.toBe(2);
    expect(result.error).toBeUndefined();
  });
});
