/**
 * P5.3 Red correction (Review A r3 F2): the exported migration path the
 * CLI calls, verified before commit with rollback on failure.
 *
 * runCli delegates to executeMigration
 * (packages/db/src/legacy-reading-transform/cli.js); runCli itself needs
 * live databases and stays out of unit tests. These tests drive
 * executeMigration through transactional fakes: withTarget commits staged
 * rows only when the run resolves and discards them when the run rejects,
 * so a rejection leaves zero committed rows.
 *
 * The schools exemption allows only the seeded 0029 row by identity.
 * Credential checks compare by verification, never by byte equality; a
 * null or absent mapped password fails closed against any retained
 * target password, and a retained non-identical credential fails closed
 * when no verifier is supplied.
 */
import { describe, expect, it } from "vitest";
import { executeMigration } from "../legacy-reading-transform/cli.js";
import type { LegacyRow } from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

const SEEDED_SCHOOL = {
  id: "c0deca00-0000-4000-8000-000000000001",
  name: "Codecamp Platform",
  country: "Thailand",
};

const BCRYPT_HASH =
  "$2b$12$dJ/mrx77/7QX6GEU5kkoPuuCNoSDdZKkbX9X2e/eOAWfPLu2VO8eC";

const testHashPassword = async (plain: string): Promise<string> =>
  `$argon2id$p53test$${plain}`;
const testVerifyPassword = async (
  plain: string,
  hash: string,
): Promise<boolean> => hash.startsWith("$argon2id$") && hash.endsWith(`$${plain}`);

interface TableAdapter {
  readTable(name: string): Promise<LegacyRow[]>;
  readKeys?(name: string, props: string[]): Promise<LegacyRow[]>;
  writeTable(name: string, rows: LegacyRow[]): Promise<void>;
}

function pick(row: LegacyRow, props: string[]): LegacyRow {
  const out: LegacyRow = {};
  for (const prop of props) out[prop] = row[prop];
  return out;
}

function cloneRows(rows: LegacyRow[]): LegacyRow[] {
  return rows.map((row) => ({ ...row }));
}

function baseSource(usersPassword: string | null | undefined): Record<string, LegacyRow[]> {
  const user = F.userRow({ password: "P52-Plain-One!" });
  if (usersPassword === undefined) delete user["password"];
  else user["password"] = usersPassword;
  return {
    schools: [F.schoolRow()],
    users: [user],
    articles: [F.articleRow()],
    UserActivity: [F.userActivityRow()],
    XPLogs: [
      // P5.5 F-C: two rows on (user, activity, type) merge into one row of 15
      // with the earliest created_at.
      F.xpLogRow({ createdAt: "2026-01-10T10:00:00.000Z" }),
      F.xpLogRow({ id: F.IDS.xp2, xp_earned: 5, createdAt: "2026-01-15T10:00:00.000Z" }),
    ],
  };
}

function fakeConnections(
  sourceRows: Record<string, LegacyRow[]>,
  targetSeed: Record<string, LegacyRow[]> = {},
): {
  committed: Record<string, LegacyRow[]>;
  withSource<T>(fn: (source: TableAdapter) => Promise<T>): Promise<T>;
  withTarget<T>(fn: (target: TableAdapter) => Promise<T>): Promise<T>;
} {
  const source: Record<string, LegacyRow[]> = Object.fromEntries(
    Object.entries(sourceRows).map(([k, v]) => [k, cloneRows(v)]),
  );
  const committed: Record<string, LegacyRow[]> = Object.fromEntries(
    Object.entries(targetSeed).map(([k, v]) => [k, cloneRows(v)]),
  );
  let staged: Array<{ table: string; rows: LegacyRow[] }> = [];
  const visible = (name: string): LegacyRow[] => [
    ...(committed[name] ?? []),
    ...staged.filter((w) => w.table === name).flatMap((w) => w.rows),
  ];
  const sourceAdapter: TableAdapter = {
    readTable: async (name: string) => [...(source[name] ?? [])],
    readKeys: async (name: string, props: string[]) =>
      (source[name] ?? []).map((row) => pick(row, props)),
    writeTable: async () => {
      throw new Error("the source is read-only");
    },
  };
  const target: TableAdapter = {
    readTable: async (name: string) => visible(name),
    readKeys: async (name: string, props: string[]) =>
      visible(name).map((row) => pick(row, props)),
    writeTable: async (name: string, rows: LegacyRow[]) => {
      staged.push({ table: name, rows });
    },
  };
  return {
    committed,
    withSource: async <T>(fn: (s: TableAdapter) => Promise<T>): Promise<T> =>
      fn(sourceAdapter),
    withTarget: async <T>(fn: (t: TableAdapter) => Promise<T>): Promise<T> => {
      staged = [];
      try {
        const result = await fn(target);
        for (const { table, rows } of staged) {
          committed[table] = [...(committed[table] ?? []), ...rows];
        }
        staged = [];
        return result;
      } catch (error) {
        staged = [];
        throw error;
      }
    },
  };
}

type Connections = ReturnType<typeof fakeConnections>;

async function runMigration(
  fake: Connections,
  extra: {
    verifyPassword?: (plain: string, hash: string) => Promise<boolean>;
  } = {},
): Promise<number> {
  return executeMigration({
    connections: fake,
    hashPassword: testHashPassword,
    ...(extra.verifyPassword === undefined
      ? {}
      : { verifyPassword: extra.verifyPassword }),
    log: () => {},
    logError: () => {},
  });
}

async function seedTarget(usersPassword: string | null | undefined): Promise<Connections> {
  const fake = fakeConnections(baseSource(usersPassword));
  const code = await runMigration(fake, { verifyPassword: testVerifyPassword });
  expect(code).toBe(0);
  return fake;
}

describe("P5.3 F2 executeMigration with nonzero XP", () => {
  it("RED: success exits 0 and leaves the target committed", async () => {
    const fake = fakeConnections(baseSource("P52-Plain-One!"));
    const code = await runMigration(fake, { verifyPassword: testVerifyPassword });
    expect(code).toBe(0);
    const users = fake.committed["users"] ?? [];
    expect(users.length).toBe(1);
    expect((users[0] as Record<string, unknown>)["xp"]).toBe(120);
    const activities = fake.committed["user_activity"] ?? [];
    expect(activities.length).toBe(1);
    expect((activities[0] as Record<string, unknown>)["xpEarned"]).toBe(15);
    const ledger = fake.committed["xp_logs"] ?? [];
    // P5.5 F-C: the duplicate ledger rows merge into one row (the old
    // expectation kept two rows and pinned the fail-closed behaviour).
    expect(ledger.length).toBe(1);
    expect((ledger[0] as Record<string, unknown>)["xpEarned"]).toBe(15);
    expect(new Date((ledger[0] as Record<string, unknown>)["createdAt"] as string).getTime()).toBe(
      new Date("2026-01-10T10:00:00.000Z").getTime(),
    );
  });

  it("RED: a corrupt write rolls back to zero committed rows", async () => {
    const fake = fakeConnections(baseSource("P52-Plain-One!"));
    const code = await executeMigration({
      connections: {
        withSource: fake.withSource,
        withTarget: async <T>(fn: (t: TableAdapter) => Promise<T>): Promise<T> =>
          fake.withTarget(async (target) => {
            const result = await fn({
              ...target,
              writeTable: async (name: string, rows: LegacyRow[]) => {
                const zeroed = rows.map((row) => ({ ...row, xpEarned: 0 }));
                return target.writeTable(name, zeroed);
              },
            });
            return result;
          }),
      },
      hashPassword: testHashPassword,
      verifyPassword: testVerifyPassword,
      log: () => {},
      logError: () => {},
    });
    expect(code).toBe(1);
    expect(Object.keys(fake.committed)).toHaveLength(0);
  });
});

describe("P5.3 F2 school exemption", () => {
  it("RED: the seeded school row passes by identity", async () => {
    const fake = fakeConnections(baseSource("P52-Plain-One!"), {
      schools: [{ ...SEEDED_SCHOOL }],
    });
    const code = await runMigration(fake, { verifyPassword: testVerifyPassword });
    expect(code).toBe(0);
    const schools = fake.committed["schools"] ?? [];
    expect(
      schools.some(
        (row) => (row as Record<string, unknown>)["id"] === SEEDED_SCHOOL.id,
      ),
    ).toBe(true);
  });

  it("RED: any other extra school fails with zero new writes", async () => {
    const fake = fakeConnections(baseSource("P52-Plain-One!"), {
      schools: [{ id: "intruder-school", name: "Intruder", country: "X" }],
    });
    const before = JSON.stringify(fake.committed);
    const code = await runMigration(fake, { verifyPassword: testVerifyPassword });
    expect(code).toBe(1);
    expect(JSON.stringify(fake.committed)).toBe(before);
  });
});

describe("P5.3 F2 passwordless reruns", () => {
  it("RED: a null mapped password with a retained target password fails", async () => {
    const first = await seedTarget("P52-Plain-One!");
    for (const row of first.committed["users"] ?? []) {
      (row as Record<string, unknown>)["password"] = "stale-retained-hash";
    }
    const tampered = fakeConnections(baseSource(null), first.committed);
    const before = JSON.stringify(tampered.committed);
    const code = await runMigration(tampered);
    expect(code).toBe(1);
    expect(JSON.stringify(tampered.committed)).toBe(before);
  });

  it("RED: an absent mapped password with a retained target password fails", async () => {
    const first = await seedTarget("P52-Plain-One!");
    for (const row of first.committed["users"] ?? []) {
      (row as Record<string, unknown>)["password"] = "stale-retained-hash";
    }
    const source = baseSource("P52-Plain-One!");
    for (const row of source["users"] ?? []) delete row["password"];
    const tampered = fakeConnections(source, first.committed);
    const before = JSON.stringify(tampered.committed);
    const code = await runMigration(tampered);
    expect(code).toBe(1);
    expect(JSON.stringify(tampered.committed)).toBe(before);
  });

  it("RED: a missing credential account fails the rerun", async () => {
    const first = await seedTarget("P52-Plain-One!");
    const withoutCredential = fakeConnections(baseSource("P52-Plain-One!"), {
      users: first.committed["users"] ?? [],
    });
    const before = JSON.stringify(withoutCredential.committed);
    const code = await runMigration(withoutCredential, {
      verifyPassword: testVerifyPassword,
    });
    expect(code).toBe(1);
    expect(JSON.stringify(withoutCredential.committed)).toBe(before);
  });
});

describe("P5.3 F2 credential verification", () => {
  it("RED: a retained non-identical hash fails without a verifier", async () => {
    const first = await seedTarget("P52-Plain-One!");
    const tampered = fakeConnections(baseSource("P52-Plain-One!"), first.committed);
    for (const row of tampered.committed["accounts"] ?? []) {
      (row as Record<string, unknown>)["password"] =
        "$argon2id$v=19$m=19456,t=2,p=1$other-salt$other-hash";
    }
    const before = JSON.stringify(tampered.committed);
    const code = await runMigration(tampered);
    expect(code).toBe(1);
    expect(JSON.stringify(tampered.committed)).toBe(before);
  });

  it("RED: a verify-true hash is accepted without byte comparison", async () => {
    const first = await seedTarget("P52-Plain-One!");
    const samePassword = fakeConnections(baseSource("P52-Plain-One!"), first.committed);
    for (const row of samePassword.committed["accounts"] ?? []) {
      (row as Record<string, unknown>)["password"] =
        "$argon2id$other-salt$P52-Plain-One!";
    }
    const code = await runMigration(samePassword, {
      verifyPassword: testVerifyPassword,
    });
    expect(code).toBe(0);
  });

  it("RED: a garbage stored hash fails closed", async () => {
    const first = await seedTarget("P52-Plain-One!");
    const tampered = fakeConnections(baseSource("P52-Plain-One!"), first.committed);
    for (const row of tampered.committed["accounts"] ?? []) {
      (row as Record<string, unknown>)["password"] = "not-a-hash";
    }
    const before = JSON.stringify(tampered.committed);
    const code = await runMigration(tampered, {
      verifyPassword: testVerifyPassword,
    });
    expect(code).toBe(1);
    expect(JSON.stringify(tampered.committed)).toBe(before);
  });

  it("RED: an identical bcrypt hash is accepted", async () => {
    const bcryptSource = baseSource(BCRYPT_HASH);
    const fake = fakeConnections(bcryptSource);
    const first = await runMigration(fake);
    expect(first).toBe(0);
    const stored = fake.committed["accounts"] ?? [];
    expect(stored.length).toBe(1);
    expect((stored[0] as Record<string, unknown>)["password"]).toBe(BCRYPT_HASH);
  });

  it("RED: a different bcrypt hash fails the rerun", async () => {
    const bcryptSource = baseSource(BCRYPT_HASH);
    const fake = fakeConnections(bcryptSource);
    expect(await runMigration(fake)).toBe(0);
    const tampered = fakeConnections(bcryptSource, fake.committed);
    for (const row of tampered.committed["accounts"] ?? []) {
      (row as Record<string, unknown>)["password"] =
        "$2b$12$XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX";
    }
    const before = JSON.stringify(tampered.committed);
    const code = await runMigration(tampered);
    expect(code).toBe(1);
    expect(JSON.stringify(tampered.committed)).toBe(before);
  });
});
