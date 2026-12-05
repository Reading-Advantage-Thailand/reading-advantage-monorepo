/**
 * P5.9 Red: Google sign-in is removed, so the transform drops legacy Google accounts.
 *
 * Daniel 2026-12-04: "No advantage apps support Google. Reading Advantage is
 * supposed to move to the new Auth package which is only user/pass."
 * This reverses P5.0 option A. Contract:
 * - A legacy `accounts` row with provider `google` writes no target row
 *   (no `google_<sub>` id, no subject link).
 * - A Google-only user (no password) migrates as a user with no password and
 *   no credential account. A mixed user keeps the credential account.
 * - The run states two counts, with no user data, and still passes its own
 *   verification (the dropped rows are a stated difference):
 *   `expected difference: accounts dropped <n> google rows`
 *   `expected difference: <n> users have no password`
 *   A run with no Google row and no passwordless user prints neither line.
 * - Invariants stay strict: every user row, `users.xp` per user, and every
 *   other table count. A foreign target account row still fails the rerun.
 */
import { describe, expect, it } from "vitest";
import { executeMigration } from "../legacy-reading-transform/cli.js";
import { runLegacyReadingTransform } from "../legacy-reading-transform/runner.js";
import { fakeHashPassword, type LegacyRow } from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

interface TableAdapter {
  readTable(name: string): Promise<LegacyRow[]>;
  readKeys?(name: string, props: string[]): Promise<LegacyRow[]>;
  writeTable(name: string, rows: LegacyRow[]): Promise<void>;
}

const MIXED = "p59-mixed-user";
const GOOGLE_ONLY = "p59-google-only";
const GOOGLE_ONLY_2 = "p59-google-only-2";
const PASSWORD_USER = "p59-password-user";

/** One mixed user (Google + password), two Google-only users, one password user with a credentials row. */
function dump(): Record<string, LegacyRow[]> {
  return {
    schools: [F.schoolRow()],
    users: [
      F.userRow({ id: MIXED, email: "mixed@example.com", password: "P59-Mixed-Pass!", xp: 40 }),
      F.userRow({ id: GOOGLE_ONLY, email: "gonly1@example.com", password: null, role: "STUDENT", xp: 7 }),
      F.userRow({ id: GOOGLE_ONLY_2, email: null, password: null, role: "STUDENT", xp: 0 }),
      F.userRow({
        id: PASSWORD_USER,
        email: "pw@example.com",
        password: "$2b$12$dJ/mrx77/7QX6GEU5kkoPuuCNoSDdZKkbX9X2e/eOAWfPLu2VO8eC",
        role: "STUDENT",
        xp: 12,
      }),
    ],
    accounts: [
      F.googleAccountRow({ id: "acc-g-mixed", user_id: MIXED, provider_account_id: "sub-mixed" }),
      F.googleAccountRow({ id: "acc-g-only1", user_id: GOOGLE_ONLY, provider_account_id: "sub-only1" }),
      F.googleAccountRow({ id: "acc-g-only2", user_id: GOOGLE_ONLY_2, provider_account_id: "sub-only2" }),
      F.credentialAccountRow({ id: "acc-c-pw", user_id: PASSWORD_USER, provider_account_id: PASSWORD_USER }),
    ],
  };
}

function plainAdapter(seed: Record<string, LegacyRow[]>): TableAdapter & {
  store: Record<string, LegacyRow[]>;
  writes: number;
} {
  const store: Record<string, LegacyRow[]> = Object.fromEntries(Object.entries(seed).map(([k, v]) => [k, [...v]]));
  const adapter = {
    store,
    writes: 0,
    readTable: async (name: string) => [...(store[name] ?? [])],
    writeTable: async (name: string, rows: LegacyRow[]) => {
      adapter.writes += 1;
      store[name] = [...(store[name] ?? []), ...rows];
    },
  };
  return adapter;
}

/** A target that reads back keys, so the runner verification runs on it. */
function verifyingTarget(): TableAdapter & { store: Record<string, LegacyRow[]> } {
  const base = plainAdapter({});
  return {
    store: base.store,
    readTable: base.readTable,
    readKeys: async (name: string) => [...(base.store[name] ?? [])],
    writeTable: base.writeTable,
  };
}

function readOnly(seed: Record<string, LegacyRow[]>): TableAdapter {
  return {
    readTable: async (name: string) => [...(seed[name] ?? [])],
    writeTable: async () => {
      throw new Error("the source is read-only");
    },
  };
}

describe("P5.9 the runner drops Google accounts", () => {
  it("RED: no Google account row lands and the mixed user keeps the credential", async () => {
    const target = plainAdapter({});
    await runLegacyReadingTransform({
      source: plainAdapter(dump()),
      target,
      hashPassword: fakeHashPassword,
    });
    const accounts = target.store["accounts"] ?? [];
    const google = accounts.filter((row) => row["providerId"] === "google" || String(row["id"]).startsWith("google_"));
    expect(`google_rows=${google.length}`).toBe("google_rows=0");
    const byUser = (id: string) => accounts.filter((row) => row["userId"] === id);
    const mixed = byUser(MIXED).map((row) => `${String(row["providerId"])}:${typeof row["password"]}`);
    expect(`mixed_accounts=${mixed.join(",")}`).toBe("mixed_accounts=credential:string");
    expect(`google_only_accounts=${byUser(GOOGLE_ONLY).length + byUser(GOOGLE_ONLY_2).length}`).toBe(
      "google_only_accounts=0",
    );
    expect(`password_user_accounts=${byUser(PASSWORD_USER).length}`).toBe("password_user_accounts=1");
  });

  it("RED: Google-only users migrate as users with no password", async () => {
    const target = plainAdapter({});
    await runLegacyReadingTransform({
      source: plainAdapter(dump()),
      target,
      hashPassword: fakeHashPassword,
    });
    const users = target.store["users"] ?? [];
    expect(`user_rows=${users.length}`).toBe("user_rows=4");
    const row = (id: string) => users.find((u) => u["id"] === id);
    expect(`google_only_password=${row(GOOGLE_ONLY)?.["password"] ?? null}`).toBe("google_only_password=null");
    expect(`google_only_2_password=${row(GOOGLE_ONLY_2)?.["password"] ?? null}`).toBe(
      "google_only_2_password=null",
    );
    expect(String(row(MIXED)?.["password"]).startsWith("$argon2id$")).toBe(true);
    // users.xp per user is unchanged (the XP invariant does not move).
    const xp = [MIXED, GOOGLE_ONLY, GOOGLE_ONLY_2, PASSWORD_USER].map((id) => row(id)?.["xp"]);
    expect(`xp=${xp.join(",")}`).toBe("xp=40,7,0,12");
  });

  it("RED: the report states the dropped Google rows and the users with no password", async () => {
    const lines: string[] = [];
    await runLegacyReadingTransform({
      source: plainAdapter(dump()),
      target: plainAdapter({}),
      hashPassword: fakeHashPassword,
      log: (line: string) => lines.push(line),
    });
    const dropped = lines.filter((line) => /^expected difference: accounts dropped 3 google rows$/.test(line));
    const passwordless = lines.filter((line) => /^expected difference: 2 users have no password$/.test(line));
    expect(`dropped_lines=${dropped.length} passwordless_lines=${passwordless.length}`).toBe(
      "dropped_lines=1 passwordless_lines=1",
    );
    // No user data in any line: no email, id, subject, or token.
    const leaks = lines.filter((line) => /example\.com|p59-|sub-(mixed|only)|access-token|refresh-token/.test(line));
    expect(`report_lines_with_user_data=${leaks.length}`).toBe("report_lines_with_user_data=0");
  });

  it("RED: the verified run passes with the stated difference, and a rerun changes no row", async () => {
    const lines: string[] = [];
    const target = verifyingTarget();
    const source = plainAdapter(dump());
    await runLegacyReadingTransform({ source, target, hashPassword: fakeHashPassword, log: (l) => lines.push(l) });
    const verified = lines.filter((line) => line === "verified: table counts and invariants");
    expect(`verified_lines=${verified.length}`).toBe("verified_lines=1");
    const accountsBefore = (target.store["accounts"] ?? []).length;
    const usersBefore = (target.store["users"] ?? []).length;
    const second = await runLegacyReadingTransform({ source, target, hashPassword: fakeHashPassword });
    expect(`rerun_tables_written=${second.tablesWritten.length}`).toBe("rerun_tables_written=0");
    expect(`accounts=${(target.store["accounts"] ?? []).length} users=${(target.store["users"] ?? []).length}`).toBe(
      `accounts=${accountsBefore} users=${usersBefore}`,
    );
    expect(`accounts_after=${accountsBefore}`).toBe("accounts_after=2");
  });

  it("RED: the CLI path commits, prints both counts, and writes no Google row", async () => {
    const lines: string[] = [];
    const errors: string[] = [];
    const target = verifyingTarget();
    const source = dump();
    const code = await executeMigration({
      connections: {
        withSource: async <T>(fn: (s: TableAdapter) => Promise<T>): Promise<T> => fn(readOnly(source)),
        withTarget: async <T>(fn: (t: TableAdapter) => Promise<T>): Promise<T> => fn(target),
      },
      hashPassword: fakeHashPassword,
      log: (line: string) => lines.push(line),
      logError: (line: string) => errors.push(line),
    });
    expect(`exit=${code} errors=${errors.length}`).toBe("exit=0 errors=0");
    const googleRows = (target.store["accounts"] ?? []).filter((r) => r["providerId"] === "google");
    expect(`google_rows=${googleRows.length}`).toBe("google_rows=0");
    const stated = /^expected difference: (accounts dropped \d+ google rows|\d+ users have no password)$/;
    const counts = lines.filter((line) => stated.test(line));
    expect(`count_lines=${counts.length}`).toBe("count_lines=2");
  });

  it("GUARD: a run with no Google row and every user holding a password prints neither count line", async () => {
    const lines: string[] = [];
    await runLegacyReadingTransform({
      source: plainAdapter({ schools: [F.schoolRow()], users: [F.userRow()] }),
      target: plainAdapter({}),
      hashPassword: fakeHashPassword,
      log: (line: string) => lines.push(line),
    });
    const stated = lines.filter((line) => /google|no password/i.test(line));
    expect(`stated_google_or_passwordless_lines=${stated.length}`).toBe("stated_google_or_passwordless_lines=0");
  });
});

describe("P5.9 the verification stays strict", () => {
  it("RED: a Google account row left on the target fails the rerun with no new write", async () => {
    const target = plainAdapter({});
    const source = plainAdapter(dump());
    await runLegacyReadingTransform({ source, target, hashPassword: fakeHashPassword });
    // The pre-P5.9 shape of the mixed user's Google row, as an earlier run could have written it.
    target.store["accounts"] = [
      ...(target.store["accounts"] ?? []).filter((row) => row["providerId"] !== "google"),
      {
        id: "google_sub-mixed",
        userId: MIXED,
        providerId: "google",
        accessToken: "access-token-1",
        refreshToken: "refresh-token-1",
        accessTokenExpiresAt: new Date(1800000000 * 1000),
      },
    ];
    const writesBefore = target.writes;
    await expect(
      runLegacyReadingTransform({ source: plainAdapter(dump()), target, hashPassword: fakeHashPassword }),
    ).rejects.toThrow(/unexpected existing row in accounts/);
    expect(`target_writes_added=${target.writes - writesBefore}`).toBe("target_writes_added=0");
  });

  it("GUARD: an extra non-Google account row on the target still fails the run", async () => {
    const target = plainAdapter({});
    await runLegacyReadingTransform({ source: plainAdapter(dump()), target, hashPassword: fakeHashPassword });
    target.store["accounts"] = [
      ...(target.store["accounts"] ?? []),
      { id: "intruder-account", userId: MIXED, providerId: "credential" },
    ];
    await expect(
      runLegacyReadingTransform({ source: plainAdapter(dump()), target, hashPassword: fakeHashPassword }),
    ).rejects.toThrow(/unexpected existing row in accounts/);
  });

  it("GUARD: a divergent users.xp still fails the run", async () => {
    const target = plainAdapter({});
    await runLegacyReadingTransform({ source: plainAdapter(dump()), target, hashPassword: fakeHashPassword });
    const users = target.store["users"] ?? [];
    const index = users.findIndex((row) => row["id"] === GOOGLE_ONLY);
    users[index] = { ...(users[index] as LegacyRow), xp: 9999 };
    await expect(
      runLegacyReadingTransform({ source: plainAdapter(dump()), target, hashPassword: fakeHashPassword }),
    ).rejects.toThrow(/divergent existing row in users \(column xp\)/);
  });

  it("GUARD: a missing user row on the verifying target fails the table count", async () => {
    const target = verifyingTarget();
    const lossy: TableAdapter = {
      ...target,
      writeTable: async (name: string, rows: LegacyRow[]) =>
        target.writeTable(name, name === "users" ? rows.slice(1) : rows),
    };
    await expect(
      runLegacyReadingTransform({ source: plainAdapter(dump()), target: lossy, hashPassword: fakeHashPassword }),
    ).rejects.toThrow(/table count differs in users/);
  });

  it("GUARD: an unknown account provider fails the run", async () => {
    const seed = dump();
    seed["accounts"] = [...(seed["accounts"] ?? []), F.googleAccountRow({ id: "acc-x", user_id: MIXED, provider: "github" })];
    await expect(
      runLegacyReadingTransform({
        source: plainAdapter(seed),
        target: plainAdapter({}),
        hashPassword: fakeHashPassword,
      }),
    ).rejects.toThrow(/unknown account provider/);
  });
});
