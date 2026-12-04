/** @jest-environment node */
/**
 * P5.10 Red: the system-account seed for the content-only cutover.
 *
 * Daniel 2026-12-04: "There are no (non-system) active users of Reading
 * Advantage right now. No users need to be migrated and no data needs to be
 * retained." The two system accounts (admin, demo) are created fresh in
 * `reading_advantage_v2` by `scripts/create-system-accounts.ts`. The script
 * follows `create-smoke-user.ts`: it refuses any database other than
 * `reading_advantage_v2` and `reading_advantage_cutover_rehearsal`, reads
 * `SYSTEM_SCHOOL_ID`, `SYSTEM_ADMIN_PASSWORD`, and `SYSTEM_DEMO_PASSWORD`
 * from the environment (the PM keeps the values in Secret Manager; no agent
 * writes Secret Manager), hashes through `@reading-advantage/auth`, is
 * idempotent, and never prints or stores a password in plain text.
 *
 * Defaults pinned here: admin is `admin` / `admin@reading-advantage.com` with
 * role ADMIN; demo is `demo` / `demo@reading-advantage.com` with role STUDENT
 * (after a content-only cutover no classroom exists, so the demo account
 * reads content).
 */
import fs from "node:fs";
import path from "node:path";

jest.mock("@reading-advantage/db", () => {
  const helpers =
    require("../xp-authority/helpers/stateful-db") as typeof import("../xp-authority/helpers/stateful-db");
  const actual = jest.requireActual("@reading-advantage/db");
  return { ...actual, db: helpers.installStatefulDb() };
});

jest.mock("@reading-advantage/auth", () => ({
  hashPassword: jest.fn(
    async (password: string) =>
      `$argon2id$mock$${password.split("").reverse().join("")}`,
  ),
}));

import { db } from "@reading-advantage/db";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "../xp-authority/helpers/stateful-db";

const SCRIPT_PATH = path.join(
  __dirname,
  "..",
  "..",
  "scripts",
  "create-system-accounts.ts",
);
const PACKAGE_JSON = path.join(__dirname, "..", "..", "package.json");

const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174070";
const ADMIN_PASSWORD = "Adm1n-Pw-Value-9x";
const DEMO_PASSWORD = "D3mo-Pw-Value-7q";
const V2_URL =
  "postgresql://user:secret@127.0.0.1:15433/reading_advantage_v2";
const LEGACY_URL =
  "postgresql://user:secret@127.0.0.1:15433/reading_advantage";

interface SystemAccountsModule {
  runSystemAccounts: (
    env: Record<string, string | undefined>,
    store: unknown,
  ) => Promise<{
    accounts: Array<{ kind: string; userId: string; created: boolean }>;
  }>;
}

function loadScript(): SystemAccountsModule | null {
  try {
    const mod = require("@/scripts/create-system-accounts") as Record<
      string,
      unknown
    >;
    return typeof mod.runSystemAccounts === "function"
      ? (mod as unknown as SystemAccountsModule)
      : null;
  } catch {
    return null;
  }
}

function baseEnv(): Record<string, string | undefined> {
  return {
    DATABASE_URL: V2_URL,
    SYSTEM_SCHOOL_ID: SCHOOL_ID,
    SYSTEM_ADMIN_PASSWORD: ADMIN_PASSWORD,
    SYSTEM_DEMO_PASSWORD: DEMO_PASSWORD,
  };
}

function reversed(password: string): string {
  return `$argon2id$mock$${password.split("").reverse().join("")}`;
}

function requireScript(): SystemAccountsModule {
  const mod = loadScript();
  expect(`script_present=${mod !== null}`).toBe("script_present=true");
  return mod as SystemAccountsModule;
}

/** Runs a call while console output is captured; returns the whole output. */
async function captureConsole(
  call: () => Promise<unknown>,
): Promise<{ output: string; outcome: string }> {
  const lines: string[] = [];
  const spies = (["log", "info", "warn", "error", "debug"] as const).map(
    (method) =>
      jest.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        lines.push(args.map((arg) => String(arg)).join(" "));
      }),
  );
  let outcome = "ran";
  try {
    await call();
  } catch (error) {
    outcome = error instanceof Error ? error.message : "non-error thrown";
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
  return { output: lines.join("\n"), outcome };
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  seedRow("schools", { id: SCHOOL_ID, name: "Reserved school" });
});

describe("P5.10 system-account seed", () => {
  test("RED: the script exists and the package script system-accounts runs it", () => {
    expect(`file_present=${fs.existsSync(SCRIPT_PATH)}`).toBe(
      "file_present=true",
    );
    const pkg = JSON.parse(fs.readFileSync(PACKAGE_JSON, "utf8")) as {
      scripts: Record<string, string>;
    };
    expect(`script=${pkg.scripts["system-accounts"] ?? "missing"}`).toBe(
      "script=tsx scripts/create-system-accounts.ts",
    );
  });

  test("RED: a legacy database name is refused without any write", async () => {
    const script = requireScript();
    await expect(
      script.runSystemAccounts(
        { ...baseEnv(), DATABASE_URL: LEGACY_URL },
        db as never,
      ),
    ).rejects.toThrow(/reading_advantage_v2/);
    await expect(
      script.runSystemAccounts(
        { ...baseEnv(), DATABASE_URL: "bogus" },
        db as never,
      ),
    ).rejects.toThrow();
    expect(dbRows("users")).toHaveLength(0);
    expect(dbRows("accounts")).toHaveLength(0);
  });

  test("RED: a missing or empty password refuses the whole run before any write and names only the variable", async () => {
    const script = requireScript();
    const cases: Array<[string, Record<string, string | undefined>]> = [
      [
        "SYSTEM_ADMIN_PASSWORD",
        { ...baseEnv(), SYSTEM_ADMIN_PASSWORD: undefined },
      ],
      ["SYSTEM_ADMIN_PASSWORD", { ...baseEnv(), SYSTEM_ADMIN_PASSWORD: "" }],
      [
        "SYSTEM_DEMO_PASSWORD",
        { ...baseEnv(), SYSTEM_DEMO_PASSWORD: undefined },
      ],
      ["SYSTEM_DEMO_PASSWORD", { ...baseEnv(), SYSTEM_DEMO_PASSWORD: "" }],
    ];
    for (const [variable, env] of cases) {
      const { output, outcome } = await captureConsole(() =>
        script.runSystemAccounts(env, db as never),
      );
      expect(outcome).toContain(variable);
      expect(outcome.includes(ADMIN_PASSWORD) ? 1 : 0).toBe(0);
      expect(outcome.includes(DEMO_PASSWORD) ? 1 : 0).toBe(0);
      expect(output.includes(ADMIN_PASSWORD) ? 1 : 0).toBe(0);
      expect(output.includes(DEMO_PASSWORD) ? 1 : 0).toBe(0);
      expect(
        `rows users=${dbRows("users").length} accounts=${dbRows("accounts").length}`,
      ).toBe("rows users=0 accounts=0");
    }
  });

  test("RED: a missing or unknown school is refused without a write", async () => {
    const script = requireScript();
    await expect(
      script.runSystemAccounts(
        { ...baseEnv(), SYSTEM_SCHOOL_ID: undefined },
        db as never,
      ),
    ).rejects.toThrow(/SYSTEM_SCHOOL_ID/);
    await expect(
      script.runSystemAccounts(
        {
          ...baseEnv(),
          SYSTEM_SCHOOL_ID: "123e4567-e89b-42d3-a456-426614174071",
        },
        db as never,
      ),
    ).rejects.toThrow(/unknown school/);
    expect(dbRows("users")).toHaveLength(0);
  });

  test("RED: creates the admin (ADMIN) and the demo (STUDENT) account, each with one hashed credential account", async () => {
    const script = requireScript();
    const result = await script.runSystemAccounts(baseEnv(), db as never);
    expect(result.accounts.map((a) => `${a.kind}:${a.created}`)).toEqual([
      "admin:true",
      "demo:true",
    ]);
    const users = dbRows("users");
    expect(users.map((row) => `${row.username}|${row.email}|${row.role}`).sort()).toEqual([
      "admin|admin@reading-advantage.com|ADMIN",
      "demo|demo@reading-advantage.com|STUDENT",
    ]);
    expect(users.every((row) => row.schoolId === SCHOOL_ID)).toBe(true);
    const accounts = dbRows("accounts");
    expect(accounts).toHaveLength(2);
    for (const account of accounts) expect(account.providerId).toBe("credential");
    const passwordOf = (username: string): unknown => {
      const user = users.find((row) => row.username === username);
      return accounts.find((row) => row.userId === user?.id)?.password;
    };
    expect(passwordOf("admin")).toBe(reversed(ADMIN_PASSWORD));
    expect(passwordOf("demo")).toBe(reversed(DEMO_PASSWORD));
  });

  test("RED: no password is stored in plain text in any row", async () => {
    const script = requireScript();
    await script.runSystemAccounts(baseEnv(), db as never);
    const stored = JSON.stringify([...dbRows("users"), ...dbRows("accounts")]);
    expect(stored.includes(ADMIN_PASSWORD) ? 1 : 0).toBe(0);
    expect(stored.includes(DEMO_PASSWORD) ? 1 : 0).toBe(0);
  });

  test("RED: a rerun is idempotent: same user ids, one user and one account each", async () => {
    const script = requireScript();
    const first = await script.runSystemAccounts(baseEnv(), db as never);
    const second = await script.runSystemAccounts(baseEnv(), db as never);
    expect(second.accounts.map((a) => a.created)).toEqual([false, false]);
    expect(second.accounts.map((a) => a.userId)).toEqual(
      first.accounts.map((a) => a.userId),
    );
    expect(dbRows("users")).toHaveLength(2);
    expect(dbRows("accounts")).toHaveLength(2);
  });

  test("RED: an existing admin row without an account gains one and no second user row", async () => {
    const script = requireScript();
    seedRow("users", {
      id: "pre-existing-admin",
      username: "admin",
      email: "admin@reading-advantage.com",
      role: "ADMIN",
      schoolId: SCHOOL_ID,
    });
    const result = await script.runSystemAccounts(baseEnv(), db as never);
    expect(result.accounts[0]?.userId).toBe("pre-existing-admin");
    expect(
      dbRows("users").filter((row) => row.email === "admin@reading-advantage.com"),
    ).toHaveLength(1);
    expect(
      dbRows("accounts").filter((row) => row.userId === "pre-existing-admin"),
    ).toHaveLength(1);
  });

  test("RED: a successful run and a refused run print no password", async () => {
    const script = requireScript();
    const ok = await captureConsole(() =>
      script.runSystemAccounts(baseEnv(), db as never),
    );
    const refused = await captureConsole(() =>
      script.runSystemAccounts(
        { ...baseEnv(), DATABASE_URL: LEGACY_URL },
        db as never,
      ),
    );
    for (const text of [ok.output, ok.outcome, refused.output, refused.outcome]) {
      expect(text.includes(ADMIN_PASSWORD) ? 1 : 0).toBe(0);
      expect(text.includes(DEMO_PASSWORD) ? 1 : 0).toBe(0);
    }
  });

  test("RED: the source holds no password literal, no demo123, and no console call that names a password", () => {
    const exists = fs.existsSync(SCRIPT_PATH);
    expect(`file_present=${exists}`).toBe("file_present=true");
    const source = fs.readFileSync(SCRIPT_PATH, "utf8");
    expect(`demo123=${source.includes("demo123")}`).toBe("demo123=false");
    const literals =
      source.match(/\bpassword\s*:\s*["'`][^"'`]{1,}["'`]/gi) ?? [];
    expect(`password_literals=${literals.length}`).toBe("password_literals=0");
    const consoleCalls = source.match(/console\.\w+\([^;]*password[^;]*\)/gi) ?? [];
    expect(`console_password_calls=${consoleCalls.length}`).toBe(
      "console_password_calls=0",
    );
    expect(source.includes("SYSTEM_ADMIN_PASSWORD") ? 1 : 0).toBe(1);
    expect(source.includes("SYSTEM_DEMO_PASSWORD") ? 1 : 0).toBe(1);
    expect(source.includes("@reading-advantage/auth") ? 1 : 0).toBe(1);
  });
});
