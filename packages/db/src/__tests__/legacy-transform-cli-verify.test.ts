/**
 * P5.3 Red correction (Review A r2 F2): the exported runner path the CLI
 * uses, verified before commit.
 *
 * The script `packages/db/scripts/legacy-reading-transform.ts` re-exports
 * `runLegacyReadingTransform` from `src/legacy-reading-transform/runner.ts`
 * (the exact binding the CLI calls inside its transaction); these tests
 * load that script binding through a dynamic import (a static import
 * would break the package rootDir gate) and drive it with fake adapters.
 * `verifyPassword` is proposed on the run args so a stored Argon2id hash
 * is verified, never byte-compared; bcrypt hashes compare equal. The
 * fake hasher pair below is content-deterministic and synthetic.
 *
 * `runCli` itself opens TCP connections, so only its database-free
 * refusal paths run here (missing env, disallowed or same-pair targets):
 * they exit 2 without touching any database. The post-commit removal in
 * runCli needs a live database and stays with Green plus review.
 */
import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import {
  fakeHashPassword,
  type LegacyRow,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

const SCRIPT_PATH = resolve(
  import.meta.dirname,
  "../../scripts/legacy-reading-transform.js",
);

const SEEDED_SCHOOL_ID = "c0deca00-0000-4000-8000-000000000001";

const testHashPassword = async (plain: string): Promise<string> =>
  `$argon2id$p53test$${plain}`;
const testVerifyPassword = async (
  plain: string,
  hash: string,
): Promise<boolean> =>
  hash.startsWith("$argon2id$") && hash.endsWith(`$${plain}`);

interface ScriptApi {
  runLegacyReadingTransform: (args: {
    source: TableAdapter;
    target: TableAdapter;
    hashPassword: (plain: string) => Promise<string>;
    reservedSchoolId?: string;
    log?: (line: string) => void;
    verifyPassword?: (plain: string, hash: string) => Promise<boolean>;
  }) => Promise<{ tablesWritten: string[] }>;
  runCli: (env: NodeJS.ProcessEnv) => Promise<number>;
}

interface TableAdapter {
  readTable(name: string): Promise<LegacyRow[]>;
  writeTable(name: string, rows: LegacyRow[]): Promise<void>;
  readKeys?(name: string, props: string[]): Promise<LegacyRow[]>;
}

async function loadScript(): Promise<ScriptApi | null> {
  try {
    const mod: unknown = await import(SCRIPT_PATH);
    if (mod === null || typeof mod !== "object") return null;
    const rec = mod as Record<string, unknown>;
    if (
      typeof rec["runLegacyReadingTransform"] !== "function" ||
      typeof rec["runCli"] !== "function"
    ) {
      return null;
    }
    return rec as unknown as ScriptApi;
  } catch {
    return null;
  }
}

function project(row: LegacyRow, props: string[]): LegacyRow {
  const out: LegacyRow = {};
  for (const prop of props) out[prop] = row[prop];
  return out;
}

/** Two-phase fake target: writes stage, the test-as-caller commits only on success. */
function fakeTarget(seed: Record<string, LegacyRow[]> = {}): TableAdapter & {
  committed: Record<string, LegacyRow[]>;
  staged: Array<{ table: string; rows: LegacyRow[] }>;
  writes: number;
  commit(): void;
} {
  const committed: Record<string, LegacyRow[]> = Object.fromEntries(
    Object.entries(seed).map(([k, v]) => [k, v.map((row) => ({ ...row }))]),
  );
  const staged: Array<{ table: string; rows: LegacyRow[] }> = [];
  const visible = (name: string): LegacyRow[] => [
    ...(committed[name] ?? []),
    ...staged.filter((w) => w.table === name).flatMap((w) => w.rows),
  ];
  let writes = 0;
  return {
    committed,
    staged,
    get writes() {
      return writes;
    },
    readTable: async (name: string) => visible(name),
    readKeys: async (name: string, props: string[]) =>
      visible(name).map((row) => project(row, props)),
    writeTable: async (name: string, rows: LegacyRow[]) => {
      writes += 1;
      staged.push({ table: name, rows });
    },
    commit() {
      for (const { table, rows } of staged) {
        committed[table] = [...(committed[table] ?? []), ...rows];
      }
      staged.length = 0;
    },
  };
}

function fakeSource(seed: Record<string, LegacyRow[]>): TableAdapter {
  return {
    readTable: async (name: string) => [...(seed[name] ?? [])],
    writeTable: async () => {
      throw new Error("the source is read-only");
    },
  };
}

function baseSource(extra: Record<string, LegacyRow[]> = {}): Record<string, LegacyRow[]> {
  return {
    schools: [F.schoolRow()],
    users: [F.userRow()],
    articles: [F.articleRow()],
    UserActivity: [F.userActivityRow()],
    XPLogs: [
      // P5.5 F-C: two rows on (user, activity, type) merge into one row of 15
      // with the earliest created_at.
      F.xpLogRow({ createdAt: "2026-01-10T10:00:00.000Z" }),
      F.xpLogRow({ id: F.IDS.xp2, xp_earned: 5, createdAt: "2026-01-15T10:00:00.000Z" }),
    ],
    ...extra,
  };
}

describe("P5.3 F2 CLI runner path with nonzero XP", () => {
  it("RED: nonzero-XP success leaves the target committed", async () => {
    const script = await loadScript();
    const script_loaded = script === null ? 0 : 1;
    expect(script_loaded).toBe(1);
    if (script === null) throw new Error("unreachable");
    const source = fakeSource(baseSource());
    const target = fakeTarget();
    const result = await script.runLegacyReadingTransform({
      source,
      target,
      hashPassword: fakeHashPassword,
    });
    expect(result.tablesWritten.includes("users") ? 1 : 0).toBe(1);
    target.commit();
    const users = target.committed["users"] ?? [];
    expect(users.length).toBe(1);
    expect((users[0] as Record<string, unknown>)["xp"]).toBe(120);
    const activities = target.committed["user_activity"] ?? [];
    expect(activities.length).toBe(1);
    expect((activities[0] as Record<string, unknown>)["xpEarned"]).toBe(15);
    const ledger = target.committed["xp_logs"] ?? [];
    // P5.5 F-C: the duplicate ledger rows merge into one row (the old
    // expectation kept two rows and pinned the fail-closed behaviour).
    expect(ledger.length).toBe(1);
    expect((ledger[0] as Record<string, unknown>)["xpEarned"]).toBe(15);
    expect(new Date((ledger[0] as Record<string, unknown>)["createdAt"] as string).getTime()).toBe(
      new Date("2026-01-10T10:00:00.000Z").getTime(),
    );
  });

  it("RED: a corrupt write rejects before the caller commits", async () => {
    const script = await loadScript();
    expect(script === null ? 0 : 1).toBe(1);
    if (script === null) throw new Error("unreachable");
    const source = fakeSource(baseSource());
    const target = fakeTarget();
    const realWrite = target.writeTable.bind(target);
    target.writeTable = async (name: string, rows: LegacyRow[]) => {
      const zeroed = rows.map((row) =>
        "xpEarned" in row ? { ...row, xpEarned: 0 } : row,
      );
      await realWrite(name, zeroed);
    };
    await expect(
      script.runLegacyReadingTransform({
        source,
        target,
        hashPassword: fakeHashPassword,
      }),
    ).rejects.toThrow();
    const committedTables = Object.keys(target.committed).filter(
      (name) => (target.committed[name] ?? []).length > 0,
    );
    expect(committedTables.length).toBe(0);
  });

  it("RED: runCli refuses without databases", async () => {
    const script = await loadScript();
    expect(script === null ? 0 : 1).toBe(1);
    if (script === null) throw new Error("unreachable");
    expect(await script.runCli({})).toBe(2);
    expect(
      await script.runCli({
        SOURCE_DATABASE_URL:
          "postgresql://u:p@localhost:5432/reading_advantage_cutover_rehearsal",
        TARGET_DATABASE_URL:
          "postgresql://u:p@localhost:5432/reading_advantage_cutover_rehearsal",
      }),
    ).toBe(2);
    expect(
      await script.runCli({
        SOURCE_DATABASE_URL: "postgresql://u:p@localhost:5432/reading_advantage",
        TARGET_DATABASE_URL: "postgresql://u:p@localhost:5432/other_db",
      }),
    ).toBe(2);
  });
});

describe("P5.3 F2 school exemption", () => {
  it("RED: only the seeded school row passes by identity", async () => {
    const script = await loadScript();
    expect(script === null ? 0 : 1).toBe(1);
    if (script === null) throw new Error("unreachable");
    const source = fakeSource(baseSource());
    const seeded = fakeTarget({
      schools: [
        { id: SEEDED_SCHOOL_ID, name: "Codecamp Platform", country: "Thailand" },
      ],
    });
    await script.runLegacyReadingTransform({
      source,
      target: seeded,
      hashPassword: fakeHashPassword,
    });
    seeded.commit();
    expect(
      (seeded.committed["schools"] ?? []).length >= 1 ? 1 : 0,
    ).toBe(1);
    const intruder = fakeTarget({
      schools: [{ id: "intruder-school", name: "Intruder", country: "X" }],
    });
    await expect(
      script.runLegacyReadingTransform({
        source: fakeSource(baseSource()),
        target: intruder,
        hashPassword: fakeHashPassword,
      }),
    ).rejects.toThrow();
    expect(intruder.writes).toBe(0);
  });
});

describe("P5.3 F2 credential validation", () => {
  const PLAIN = "P52-Verify-Me!";
  const USER = "verify-user-01";

  function sourceWithUser(password: string | null): Record<string, LegacyRow[]> {
    return {
      schools: [F.schoolRow()],
      users: [
        F.userRow({
          id: USER,
          email: "verify@example.com",
          password,
          school_id: F.IDS.school1,
        }),
      ],
    };
  }

  it("RED: a missing credential fails the rerun with zero writes", async () => {
    const script = await loadScript();
    expect(script === null ? 0 : 1).toBe(1);
    if (script === null) throw new Error("unreachable");
    const args = {
      hashPassword: testHashPassword,
      verifyPassword: testVerifyPassword,
    };
    const first = fakeTarget();
    await script.runLegacyReadingTransform({
      source: fakeSource(sourceWithUser(PLAIN)),
      target: first,
      ...args,
    });
    first.commit();
    expect((first.committed["accounts"] ?? []).length).toBe(1);
    const second = fakeTarget({
      users: first.committed["users"] ?? [],
    });
    await expect(
      script.runLegacyReadingTransform({
        source: fakeSource(sourceWithUser(PLAIN)),
        target: second,
        ...args,
      }),
    ).rejects.toThrow();
    expect(second.writes).toBe(0);
  });

  it("RED: a wrong credential hash fails the rerun", async () => {
    const script = await loadScript();
    expect(script === null ? 0 : 1).toBe(1);
    if (script === null) throw new Error("unreachable");
    const args = {
      hashPassword: testHashPassword,
      verifyPassword: testVerifyPassword,
    };
    const first = fakeTarget();
    await script.runLegacyReadingTransform({
      source: fakeSource(sourceWithUser(PLAIN)),
      target: first,
      ...args,
    });
    first.commit();
    const tampered = fakeTarget({
      users: first.committed["users"] ?? [],
      accounts: (first.committed["accounts"] ?? []).map((row) => ({
        ...(row as Record<string, unknown>),
        password: "garbage-not-a-hash",
      })),
    });
    await expect(
      script.runLegacyReadingTransform({
        source: fakeSource(sourceWithUser(PLAIN)),
        target: tampered,
        ...args,
      }),
    ).rejects.toThrow();
    expect(tampered.writes).toBe(0);
  });

  it("RED: a verify-true hash is accepted without byte comparison", async () => {
    const script = await loadScript();
    expect(script === null ? 0 : 1).toBe(1);
    if (script === null) throw new Error("unreachable");
    const args = {
      hashPassword: testHashPassword,
      verifyPassword: testVerifyPassword,
    };
    const first = fakeTarget();
    await script.runLegacyReadingTransform({
      source: fakeSource(sourceWithUser(PLAIN)),
      target: first,
      ...args,
    });
    first.commit();
    const samePassword = fakeTarget({
      users: first.committed["users"] ?? [],
      accounts: (first.committed["accounts"] ?? []).map((row) => ({
        ...(row as Record<string, unknown>),
        password: `$argon2id$other-salt$${PLAIN}`,
      })),
    });
    await script.runLegacyReadingTransform({
      source: fakeSource(sourceWithUser(PLAIN)),
      target: samePassword,
      ...args,
    });
    samePassword.commit();
  });

  it("RED: an equal bcrypt hash is accepted", async () => {
    const script = await loadScript();
    expect(script === null ? 0 : 1).toBe(1);
    if (script === null) throw new Error("unreachable");
    const bcryptHash =
      "$2b$12$dJ/mrx77/7QX6GEU5kkoPuuCNoSDdZKkbX9X2e/eOAWfPLu2VO8eC";
    const args = {
      hashPassword: testHashPassword,
      verifyPassword: testVerifyPassword,
    };
    const first = fakeTarget();
    await script.runLegacyReadingTransform({
      source: fakeSource(sourceWithUser(bcryptHash)),
      target: first,
      ...args,
    });
    first.commit();
    const stored = first.committed["accounts"] ?? [];
    expect(stored.length).toBe(1);
    expect((stored[0] as Record<string, unknown>)["password"]).toBe(bcryptHash);
    const second = fakeTarget({
      users: first.committed["users"] ?? [],
      accounts: first.committed["accounts"] ?? [],
    });
    await script.runLegacyReadingTransform({
      source: fakeSource(sourceWithUser(bcryptHash)),
      target: second,
      ...args,
    });
    second.commit();
  });

  it("RED: a different bcrypt hash fails the rerun", async () => {
    const script = await loadScript();
    expect(script === null ? 0 : 1).toBe(1);
    if (script === null) throw new Error("unreachable");
    const bcryptHash =
      "$2b$12$dJ/mrx77/7QX6GEU5kkoPuuCNoSDdZKkbX9X2e/eOAWfPLu2VO8eC";
    const args = {
      hashPassword: testHashPassword,
      verifyPassword: testVerifyPassword,
    };
    const first = fakeTarget();
    await script.runLegacyReadingTransform({
      source: fakeSource(sourceWithUser(bcryptHash)),
      target: first,
      ...args,
    });
    first.commit();
    const tampered = fakeTarget({
      users: first.committed["users"] ?? [],
      accounts: (first.committed["accounts"] ?? []).map((row) => ({
        ...(row as Record<string, unknown>),
        password: `$2b$12$XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX`,
      })),
    });
    await expect(
      script.runLegacyReadingTransform({
        source: fakeSource(sourceWithUser(bcryptHash)),
        target: tampered,
        ...args,
      }),
    ).rejects.toThrow();
    expect(tampered.writes).toBe(0);
  });
});
