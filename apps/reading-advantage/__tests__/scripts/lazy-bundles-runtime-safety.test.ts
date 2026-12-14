import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const scriptPath = resolve(__dirname, "../../scripts/lazy-bundles-runtime-check.mjs");
const pgParser = createRequire(__filename)("pg-connection-string") as {
  parse: (url: string) => Record<string, unknown>;
};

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
}: {
  dbUrl?: string;
  user?: { id: string; username: string } | null;
  article?: { id: string } | null;
  operationalDbUrl?: string;
  base?: string;
  username?: string;
  failedCases?: number;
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
    const input = ${JSON.stringify({ dbUrl, user, article, operationalDbUrl, base, username, failedCases })};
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
      api: {
        async login() { events.push("login"); return {}; },
        async post(url) { events.push("api-write:POST:" + url); return { ok: true }; },
        async put(url) { events.push("api-write:PUT:" + url); return { ok: true }; },
        async delete(url) { events.push("api-write:DELETE:" + url); return { ok: true }; },
        async dispose() {},
      },
      browser: { async launch() { events.push("browser"); return { async close() {} }; } },
      cfg: { dbUrl: input.operationalDbUrl },
      async runCases() { return input.failedCases; },
    };
    try {
      const result = await main({
        argv: ["--base", input.base, "--username", input.username, "--db-url", input.dbUrl],
        env: {},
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
  const argvFor = (dbUrl: string, extra: string[] = []) => [
    "--base", "http://localhost:3111", "--db-url", dbUrl, ...extra,
  ];
  const differentialUrls = [
    "postgresql://postgres:pw@localhost:5544/postgres",
    "postgresql://postgres:pw@localhost:5544/ra-lazy-x",
    "postgresql://postgres:pw@%6cocalhost:5544/postgres",
    "postgresql://postgres:pw@localhost:5%35%34%34/postgres",
    "postgresql://postgres:pw@localhost:5544/p%6fstgres?application_name=lazy review",
    "postgresql://%70ostgres:pw@localhost:5544/postgres",
    "postgresql://postgres:pw@localhost:5544/postgres?application_name=lazy",
    "postgresql://postgres:pw@localhost:5544/postgres?application%5fname=lazy",
    "postgresql://postgres:pw@localhost:5544/postgres?host=localhost",
    "postgresql://postgres:pw@localhost:5544/postgres?hostaddr=127.0.0.1",
    "postgresql://postgres:pw@localhost:5544/postgres?host=db.example.com",
    "postgresql://postgres:pw@localhost:5544/postgres?user=admin",
    "postgresql://postgres:pw@localhost:5544/postgres?dbname=other",
    "postgresql://postgres:pw@localhost:5544/postgres?port=5432",
    "postgresql://postgres:pw@localhost:5544/postgres?options=-csearch_path%3Dpublic",
    "postgresql://postgres:pw@localhost:5544/postgres?sslmode=disable",
    "postgresql://postgres:pw@localhost:5544/postgres?application_name=one&application_name=two",
    "postgresql://postgres:pw@localhost:5544/postgres?HOST=localhost",
    "postgresql://postgres:pw@localhost:5544/postgres?Host=localhost",
    "postgresql://user%40name:p%3A%40ss@localhost:5544/postgres",
    "postgresql://postgres:pw@127.0.0.1:5544/postgres",
    "postgresql://postgres:pw@[::1]:5544/postgres",
    "postgresql://postgres:pw@localhost.:5544/postgres",
    "postgresql://postgres:pw@localhost.evil.example:5544/postgres",
    "postgresql://postgres:pw@localhost:5544//postgres",
    "postgresql://postgres:pw@localhost:5544/",
    "postgresql://postgres:pw@localhost:5544",
    "postgresql://postgres:pw@localhost:5544/postgres?",
    "postgresql://postgres:pw@localhost:5544/postgres?application_name",
    "postgresql://postgres:pw@localhost:5544/postgres?application_name=a+b",
    "postgresql://postgres:pw@localhost:5544/postgres?application_name=a%20b",
    "postgresql://postgres:pw@localhost:5544/postgres?application_name=a%09b",
    "postgresql://postgres:pw@localhost:5544/postgres?application_name=a&hostaddr=localhost",
    "postgresql://postgres:pw@localhost:5544/postgres?host=localhost&hostaddr=127.0.0.1",
    "postgresql://postgres:pw@localhost:5544/postgres%2F..%2Fother",
    "postgresql://postgres:pw@localhost:5544/%70ostgres",
    "postgresql://postgres:pw@localhost:5544/%72a-lazy-x",
    "postgresql://postgres:pw@localhost:5544/p%6fstgres",
    "postgresql://postgres:pw@localhost:5544/p%256fstgres",
    "postgresql://postgres:pw@localhost:5544/पोस्टgres",
    "postgresql://postgres:pw@localhost:5544/postgres raw",
    "postgresql://postgres:pw@localhost:\t5544/postgres",
    "postgresql://postgres:pw@localhost:5544/postgres?application_name=lazy review",
    "postgresql://postgres:pw@localhost:5544/postgres?host=localhost&host=localhost",
    "postgresql://postgres:pw@localhost:5544/postgres?hostaddr=localhost&hostaddr=127.0.0.1",
    "postgresql://postgres:pw@localhost:5432/postgres",
    "postgresql://postgres:pw@localhost:5544/ra-lazy-x?application_name=lazy",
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

  it("rejects a host override before connect, login, writes, or deletes", () => {
    const result = runMainCase({
      dbUrl: "postgresql://postgres:pw@localhost:5544/postgres?host=localhost&host=db.example.com",
    });
    expect(result.events).toEqual([]);
    expect(result.connections).toEqual([]);
    expect([result.error, ...result.messages].join(" ")).toMatch(/host|local|target/i);
  });

  it.each([
    ["missing demo user", { user: null, article: { id: "article-id" } }, /demo user/i],
    ["missing article", { user: validUser, article: null }, /article/i],
  ])("%s causes no login, writes, or fixture deletes", (_label, rows, errorPattern) => {
    const result = runMainCase(rows);
    expect(result.events).not.toContain("login");
    expect(result.events).not.toContain("write");
    expect(result.events).not.toContain("delete");
    expect(result.events.filter((event) => event.startsWith("api-write:"))).toEqual([]);
    expect([result.error, ...result.messages].join(" ")).toMatch(errorPattern);
  });

  it("reaches the fixture reset on a valid disposable target", () => {
    const result = runMainCase();
    expect(result.events).toContain("login");
    expect(result.events).toContain("delete");
    expect(result.error).toBeUndefined();
    expect(result.result).not.toBe(2);
  });

  it("uses only the validated argv database fields for every database client", () => {
    const result = runMainCase({
      dbUrl: "postgresql://postgres:pw@localhost:5544/postgres",
      operationalDbUrl: "postgres://u:p@remote.example.com/other",
    });
    expect(result.error).toBeUndefined();
    expect(result.clientOptions.length).toBeGreaterThan(0);
    expect(result.clientOptions.every((options) => {
      const value = options as Record<string, unknown>;
      return value.host === "localhost" && value.port === "5544" &&
        value.database === "postgres" && value.user === "postgres" &&
        value.password === "pw" && !("connectionString" in value);
    })).toBe(true);
  });

  it("checks the target before opening the injected database client", () => {
    const result = runMainCase({
      dbUrl: "postgresql://postgres:pw@localhost:5544/postgres?hostaddr=127.0.0.1&hostaddr=10.0.0.8",
    });
    expect(result.events).not.toContain("connect");
    expect(result.events).not.toContain("login");
    expect(result.events).not.toContain("delete");
    expect([result.error, ...result.messages].join(" ")).toMatch(/host|local|target/i);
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

  it("rejects a DATABASE_URL that differs from the validated argv target", () => {
    const result = runNodeCase(`validateFixtureSafety({
      argv: ${JSON.stringify(argvFor("postgresql://postgres:pw@localhost:5544/postgres"))},
      env: { DATABASE_URL: "postgres://user:pass@db.example.com/other" },
      demoUser: ${JSON.stringify(validUser)},
      article: ${JSON.stringify(validArticle)},
    })`);
    expect(result).toMatch(/DATABASE_URL differs/i);
  });

  it("requires the demo user and article before any fixture write", () => {
    const input = `{
      argv: ["--base", "http://localhost:3111", "--db-url", "postgresql://postgres:pw@localhost:5544/postgres"],
      env: {},
    }`;
    const missingUser = runNodeCase(`validateFixtureSafety({ ...${input}, demoUser: null, article: { id: "article-id" } })`);
    expect(missingUser).toMatch(/demo user/i);
    const missingArticle = runNodeCase(`validateFixtureSafety({ ...${input}, demoUser: { id: "demo-id", username: "demo-student-a1" }, article: null })`);
    expect(missingArticle).toMatch(/article/i);
  });

  it.each([
    ["missing explicit port", "postgresql://postgres:pw@localhost/postgres"],
    ["missing explicit database", "postgresql://postgres:pw@localhost:5544"],
    ["default PostgreSQL port", "postgresql://postgres:pw@localhost:5432/postgres"],
    ["non-disposable database name", "postgresql://postgres:pw@localhost:5544/ordinary_local"],
  ])("refuses %s regardless of PG environment defaults", (_label, dbUrl) => {
    const result = runNodeCase(`validateDatabaseTarget({
      argv: ${JSON.stringify(argvFor(dbUrl))},
      env: { PGPORT: "5544", PGDATABASE: "postgres" },
    })`);
    expect(result).not.toBe("ACCEPTED");
  });

  it("refuses a missing database name without environment defaults", () => {
    expect(runNodeCase(`validateDatabaseTarget({
      argv: ${JSON.stringify(argvFor("postgresql://postgres:pw@localhost:5544"))},
      env: {},
    })`)).not.toBe("ACCEPTED");
  });

  it("accepts the explicit postgres disposable fixture control", () => {
    expect(runNodeCase(`validateDatabaseTarget({
      argv: ${JSON.stringify(argvFor("postgresql://postgres:pw@localhost:5544/postgres"))},
      env: { PGPORT: "5432", PGDATABASE: "prod" },
    })`)).toBe("ACCEPTED");
  });

  it("refuses the p%6f database alias before creating any client", () => {
    const result = runMainCase({
      dbUrl: "postgresql://postgres:pw@localhost:5544/p%6fstgres?application_name=lazy review",
    });
    expect(result.events).toEqual([]);
    expect(result.clientOptions).toEqual([]);
  });

  it("refuses a percent-encoded duplicate host key before creating any client", () => {
    const result = runMainCase({
      dbUrl: "postgresql://postgres:pw@localhost:5544/postgres?%68ost=localhost&host=localhost",
    });
    expect(result.events).toEqual([]);
    expect(result.clientOptions).toEqual([]);
  });

  it.each(differentialUrls)("keeps accepted target fields equal to pg parser for %s", (dbUrl) => {
    const result = runMainCase({ dbUrl });
    if (result.events.includes("client")) {
      const actual = pgParser.parse(dbUrl);
      const url = new URL(dbUrl);
      const expected = {
        host: decodeURIComponent(url.hostname).replace(/^\[|\]$/g, ""),
        port: url.port || "5432",
        database: decodeURIComponent(url.pathname.replace(/^\//, "")),
        user: decodeURIComponent(url.username),
      };
      expect(dbUrl).not.toMatch(/\s/);
      expect(url.pathname).not.toContain("%");
      expect(actual).toMatchObject(expected);
      expect(actual.database === "postgres" || String(actual.database).startsWith("ra-lazy-")).toBe(true);
      expect(String(actual.port)).not.toBe("5432");
      expect(["localhost", "127.0.0.1", "::1"]).toContain(String(actual.host));
    } else {
      expect(result.events).toEqual([]);
      expect(result.clientOptions).toEqual([]);
    }
  });

  it.each([
    ["p%6f database path", "postgresql://postgres:pw@localhost:5544/p%6fstgres?application_name=lazy review", false],
    ["postgres control", "postgresql://postgres:pw@localhost:5544/postgres", true],
  ])("passes only validated connection fields to clients for %s", (_label, dbUrl, accepted) => {
    const result = runMainCase({ dbUrl });
    if (!accepted) {
      expect(result.events).toEqual([]);
      expect(result.clientOptions).toEqual([]);
      return;
    }
    expect(result.clientOptions.length).toBeGreaterThan(0);
    for (const value of result.clientOptions as Array<Record<string, unknown>>) {
      expect(value).toMatchObject({
        host: "localhost",
        port: "5544",
        database: "postgres",
        user: "postgres",
        password: "pw",
      });
      expect(value).not.toHaveProperty("connectionString");
    }
  });

  it.each(["https://db.example.com:3111", "http://db.example.com:3111", "http://localhost:3111"])(
    "validates --base host and scheme before creating a remote API client: %s",
    (base) => {
      const result = runMainCase({ base });
      if (base.includes("db.example.com")) {
        expect(result.result).toBe(2);
        expect(result.events).toEqual([]);
      } else {
        expect(result.events).toContain("login");
      }
    },
  );

  it("refuses a wrong --username before login or any fixture write", () => {
    const result = runMainCase({ username: "teacher" });
    expect(result.result).toBe(2);
    expect(result.events).not.toContain("login");
    expect(result.events).not.toContain("delete");
    expect(result.events.filter((event) => event.startsWith("api-write:"))).toEqual([]);
  });

  it("returns a non-zero result when an injected case fails", () => {
    const result = runMainCase({ failedCases: 1 });
    expect(result.result).toBe(1);
    expect(result.error).toBeUndefined();
  });

});
