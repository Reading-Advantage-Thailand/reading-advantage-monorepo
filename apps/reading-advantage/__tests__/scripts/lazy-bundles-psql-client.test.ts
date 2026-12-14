import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const scriptPath = resolve(__dirname, "../../scripts/lazy-bundles-runtime-check.mjs");

/** One captured call of the injected child runner. */
interface PsqlCall {
  args: string[];
  stdin: string;
  env: Record<string, string>;
}

/** The fields a snippet may return from the runtime-check module. */
interface ModuleResult {
  sql: string;
  args: string[];
  container: string;
  select: boolean;
  rows: Array<Record<string, unknown>>;
  calls: PsqlCall[];
  captured: Record<string, string>;
  error: string | null;
  methods: boolean;
}

/**
 * Evaluates a snippet against the runtime-check module in a child Node process.
 * The child imports the ESM script directly, so Jest does not transform import.meta.
 * @param body JavaScript body that may use `mod` and `DATA` and returns a serializable value.
 * @param data Optional serializable data exposed to the snippet as `DATA`.
 * @returns The value returned by the snippet.
 */
function runModule(body: string, data?: unknown): ModuleResult {
  const output = execFileSync(
    process.execPath,
    ["--input-type=module", "-e", `
      const mod = await import(${JSON.stringify(scriptPath)});
      const DATA = ${JSON.stringify(data ?? null)};
      const value = await (async () => { ${body} })();
      console.log("MODULE_RESULT=" + JSON.stringify(value));
    `],
    { encoding: "utf8" },
  );
  const line = output.split("\n").find((candidate) => candidate.startsWith("MODULE_RESULT="));
  if (!line) throw new Error(`module probe returned no result: ${output}`);
  return JSON.parse(line.slice("MODULE_RESULT=".length));
}

describe("lazy bundles psql client", () => {
  it("passes only PATH and HOME to docker", () => {
    const result = runModule(`
      let captured;
      const run = async ({ env }) => {
        captured = env;
        return { stdout: "[]", code: 0 };
      };
      await mod.createPsqlClient({ run, env: DATA }).query("SELECT 1");
      return { captured };
    `, { PATH: "/bin", HOME: "/home/u", POSTGRES_PASSWORD: "secret", API_TOKEN: "token", PGSSLCERT: "cert", DOCKER_HOST: "remote" });
    expect(result.captured).toEqual({ PATH: "/bin", HOME: "/home/u" });
  });

  it("refuses additional database variables before any client access", () => {
    const names = [
      "PGSSLCERT", "PGSERVICEFILE", "PGSSLKEY", "PGSSLROOTCERT", "PGSSLCRL",
      "PGHOSTADDR", "PGAPPNAME", "PGCONNECT_TIMEOUT", "PGCLIENTENCODING",
      "PGCHANNELBINDING", "PGTARGETSESSIONATTRS", "PGFUTURE",
      "POSTGRES_PASSWORD", "POSTGRES_USER", "POSTGRES_DB",
    ];
    const result = runModule(`
      const rows = [];
      for (const name of DATA) {
        const events = [];
        const deps = new Proxy({}, { get(_, key) { events.push(key); throw Error(name); } });
        const code = await mod.main({ argv: ["--base", "http://localhost:3111"], env: { [name]: "x" }, deps });
        rows.push({ name, code, events });
      }
      return { rows };
    `, names);
    expect(result.rows).toEqual(names.map((name) => ({ name, code: 2, events: [] })));
  });

  it("rewrites $n placeholders to psql variables and passes values as -v arguments", () => {
    const result = runModule(`
      const inv = mod.psqlInvocation("SELECT id FROM users WHERE id = $1 AND name = $2", ["u1", "o'brien; DROP TABLE users"]);
      return { sql: inv.sql, args: inv.args, container: mod.FIXTURE_CONTAINER, select: inv.select };
    `);
    expect(result.container).toBe("ra-lazy-demo-db");
    expect(result.select).toBe(true);
    expect(result.sql).toContain(":'p1'");
    expect(result.sql).toContain(":'p2'");
    expect(result.sql).toContain("json_agg");
    expect(result.sql).not.toContain("o'brien");
    expect(result.args.slice(0, 8)).toEqual([
      "exec", "-i", "ra-lazy-demo-db", "psql", "-U", "postgres", "-d", "postgres",
    ]);
    expect(result.args).toContain("ON_ERROR_STOP=1");
    expect(result.args).toContain("-A");
    expect(result.args).toContain("-t");
    expect(result.args).toContain("p1=u1");
    expect(result.args).toContain("p2=o'brien; DROP TABLE users");
  });

  it("keeps a quoted, semicolon-bearing value out of the SQL text", () => {
    const value = "x'; DROP TABLE users; --";
    const result = runModule(`
      const inv = mod.psqlInvocation("SELECT id FROM users WHERE name = $1", [DATA]);
      return { sql: inv.sql, args: inv.args };
    `, value);
    expect(result.sql).toContain(":'p1'");
    expect(result.sql).not.toContain("DROP TABLE");
    expect(result.args).toContain(`p1=${value}`);
  });

  it("parses json_agg output into row objects by column name", () => {
    const result = runModule(`
      const calls = [];
      const run = async ({ args, stdin, env }) => {
        calls.push({ args, stdin, env });
        return { stdout: '[{"n":2}]', stderr: "", code: 0 };
      };
      const client = mod.createPsqlClient({ run, env: {} });
      await client.connect();
      const res = await client.query("SELECT count(*)::int AS n FROM lesson_records WHERE user_id = $1", ["u1"]);
      await client.end();
      return { rows: res.rows, calls };
    `);
    expect(result.rows).toEqual([{ n: 2 }]);
    expect(result.calls).toHaveLength(1);
    expect(result.calls[0].stdin).toContain("json_agg");
    expect(result.calls[0].args).toContain("p1=u1");
  });

  it("returns no rows for a statement that is not a SELECT", () => {
    const result = runModule(`
      const run = async () => ({ stdout: "DELETE 1", stderr: "", code: 0 });
      const client = mod.createPsqlClient({ run, env: {} });
      const res = await client.query("DELETE FROM lesson_records WHERE user_id = $1", ["u1"]);
      return { rows: res.rows };
    `);
    expect(result.rows).toEqual([]);
  });

  it("rejects with the stderr head on a non-zero exit and prints no secret", () => {
    const result = runModule(`
      const run = async () => ({
        stdout: "",
        stderr: DATA,
        code: 2,
      });
      const client = mod.createPsqlClient({ run, env: {} });
      try {
        await client.query("SELECT 1", []);
        return { error: null };
      } catch (error) {
        return { error: error.message };
      }
    `, 'psql: ERROR: relation "x" does not exist\npw=hidden secret on line two');
    expect(result.error).toContain("psql exited 2");
    expect(result.error).toContain('ERROR: relation "x" does not exist');
    expect(result.error).not.toContain("pw");
    expect(result.error).not.toContain("hidden secret");
  });

  it("passes no PG* or database URL variable to the child", () => {
    const env = {
      PATH: "/usr/bin:/bin",
      HOME: "/home/u",
      PGPASSWORD: "secret",
      PGHOST: "remote",
      PGPORT: "5432",
      PGDATABASE: "other",
      PGUSER: "other",
      PGSSLMODE: "require",
      DATABASE_URL: "postgres://x",
      DIRECT_DATABASE_URL: "postgres://y",
    };
    const result = runModule(`
      let captured;
      const run = async ({ env }) => {
        captured = env;
        return { stdout: "[]", stderr: "", code: 0 };
      };
      const client = mod.createPsqlClient({ run, env: DATA });
      await client.query("SELECT id FROM articles", []);
      return { captured };
    `, env);
    for (const key of [
      "PGPASSWORD", "PGHOST", "PGPORT", "PGDATABASE", "PGUSER", "PGSSLMODE", "DATABASE_URL", "DIRECT_DATABASE_URL",
    ]) {
      expect(result.captured).not.toHaveProperty(key);
    }
    expect(result.captured.PATH).toBe("/usr/bin:/bin");
    expect(result.captured.HOME).toBe("/home/u");
  });

  it("uses the psql client as the default createClient", () => {
    const result = runModule(`
      let calls = 0;
      const run = async () => { calls++; return { stdout: '[{"id":"a1"}]', stderr: "", code: 0 }; };
      const client = mod.createDefaultClient(mod.FIXTURE_TARGET, { run, env: {} });
      await client.connect();
      const res = await client.query("SELECT id FROM articles", []);
      await client.end();
      return {
        calls,
        rows: res.rows,
        methods: ["connect", "query", "end"].every((name) => typeof client[name] === "function"),
      };
    `);
    expect(result.calls).toBe(1);
    expect(result.rows).toEqual([{ id: "a1" }]);
    expect(result.methods).toBe(true);
  });
});
