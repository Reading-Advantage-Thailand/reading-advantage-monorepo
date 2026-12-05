/**
 * P5.3 Green: runner safety guards and fail-closed behavior (pure, no database).
 * P5.5 Red correction (rehearsal finding F-B): a user that names a license
 * with no licenses row no longer fails the run. The target row gets a null
 * license and the report gives the count per missing legacy license id.
 * Every other missing parent still fails closed.
 */
import { describe, expect, it } from "vitest";
import {
  assertSafeRehearsalTargets,
  parseDatabaseName,
  runLegacyReadingTransform,
  type TableAdapter,
} from "../legacy-reading-transform/runner.js";
import type { LegacyRow } from "../legacy-reading-transform/index.js";
import { fakeHashPassword } from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

const REHEARSAL = "postgres://u:p@host:5432/reading_advantage_cutover_rehearsal";
const LEGACY = "postgres://u:p@host:5432/reading_advantage";

function adapter(seed: Record<string, LegacyRow[]>): TableAdapter & { store: Record<string, LegacyRow[]> } {
  const store: Record<string, LegacyRow[]> = { ...seed };
  return {
    store,
    readTable: async (name) => [...(store[name] ?? [])],
    writeTable: async (name, rows) => {
      store[name] = [...(store[name] ?? []), ...rows];
    },
  };
}

describe("database pair guard", () => {
  it("reads the database name", () => {
    expect(parseDatabaseName(REHEARSAL)).toBe("reading_advantage_cutover_rehearsal");
    expect(parseDatabaseName("postgres://u:p@h/db?host=/cloudsql/x")).toBe("db");
  });

  it("accepts the two allowed target names", () => {
    expect(() => assertSafeRehearsalTargets(LEGACY, REHEARSAL)).not.toThrow();
    expect(() => assertSafeRehearsalTargets(LEGACY, "postgres://u:p@host:5432/reading_advantage_v2")).not.toThrow();
  });

  it("refuses any other target name", () => {
    expect(() => assertSafeRehearsalTargets(REHEARSAL, LEGACY)).toThrow(/target database must be one of/);
    expect(() => assertSafeRehearsalTargets(LEGACY, "postgres://u:p@host:5432/postgres")).toThrow();
  });

  it("refuses a source that is the target", () => {
    expect(() => assertSafeRehearsalTargets(REHEARSAL, REHEARSAL)).toThrow(/same database/);
    expect(() =>
      assertSafeRehearsalTargets("postgres://u:p@other:5432/reading_advantage_v2", "postgres://u:p@host:5432/reading_advantage_v2"),
    ).toThrow(/target database name/);
  });

  it("never puts a connection string in the message", () => {
    let message = "";
    try {
      assertSafeRehearsalTargets(LEGACY, "postgres://user:secretpw@host:5432/reading_advantage");
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message.includes("secretpw") ? 1 : 0).toBe(0);
    expect(message.includes("user:") ? 1 : 0).toBe(0);
  });
});

describe("runner fail-closed behavior", () => {
  it("refuses a source column the registry does not handle, naming the column only", async () => {
    const source = adapter({ schools: [F.schoolRow({ surprise_column: "value-should-not-print" })] });
    const target = adapter({});
    const run = runLegacyReadingTransform({ source, target, hashPassword: fakeHashPassword });
    await expect(run).rejects.toThrow(/unmapped columns in schools: surprise_column/);
    await run.catch((error: Error) => expect(error.message.includes("value-should-not-print") ? 1 : 0).toBe(0));
    expect(Object.keys(target.store).length).toBe(0);
  });

  it("refuses a missing parent before any write", async () => {
    const source = adapter({ schools: [F.schoolRow()], users: [F.userRow({ school_id: "ghost-school" })] });
    const target = adapter({});
    await expect(
      runLegacyReadingTransform({ source, target, hashPassword: fakeHashPassword }),
    ).rejects.toThrow(/missing parent/);
    expect(Object.keys(target.store).length).toBe(0);
  });

  it("writes a null license for a user that no license row owns and reports the count (F-B)", async () => {
    const lines: string[] = [];
    const source = adapter({
      schools: [F.schoolRow()],
      users: [F.userRow({ license_id: "ghost-license" })],
    });
    const target = adapter({});
    await runLegacyReadingTransform({
      source,
      target,
      hashPassword: fakeHashPassword,
      log: (line: string) => lines.push(line),
    });
    const users = target.store["users"] ?? [];
    expect(users.length).toBe(1);
    expect((users[0] as LegacyRow)["licenseId"]).toBe(null);
    const reported = lines.filter((line) => line.includes("ghost-license"));
    expect(reported.length >= 1 ? 1 : 0).toBe(1);
    expect(/\b1\b/.test(reported.join(" ")) ? 1 : 0).toBe(1);
  });

  it("refuses a divergent existing row and a row the transform does not own, with no write (F2)", async () => {
    const dump = () => ({ schools: [F.schoolRow()], users: [F.userRow()] });
    const target = adapter({});
    await runLegacyReadingTransform({ source: adapter(dump()), target, hashPassword: fakeHashPassword });
    const users = target.store["users"] ?? [];
    users[0] = { ...(users[0] as LegacyRow), level: 99 };
    await expect(
      runLegacyReadingTransform({ source: adapter(dump()), target, hashPassword: fakeHashPassword }),
    ).rejects.toThrow(/divergent existing row in users \(column level\)/);
    users[0] = { ...(users[0] as LegacyRow), level: 3 };
    target.store["users"] = [...users, { id: "intruder", username: "intruder" }];
    await expect(
      runLegacyReadingTransform({ source: adapter(dump()), target, hashPassword: fakeHashPassword }),
    ).rejects.toThrow(/unexpected existing row in users/);
  });

  it("drops the Google rows of two users that share one Google subject instead of refusing (P5.9)", async () => {
    const source = adapter({
      schools: [F.schoolRow()],
      users: [F.userRow(), F.userRow({ id: F.IDS.user2, email: "other@example.com" })],
      accounts: [F.googleAccountRow(), F.googleAccountRow({ id: "acc-g2", user_id: F.IDS.user2 })],
    });
    const target = adapter({});
    const outcome = await runLegacyReadingTransform({ source, target, hashPassword: fakeHashPassword }).then(
      () => "ran",
      () => "refused",
    );
    expect(`outcome=${outcome}`).toBe("outcome=ran");
    const providers = (target.store["accounts"] ?? []).map((row) => String(row["providerId"])).sort();
    expect(`target_providers=${providers.join(",")}`).toBe("target_providers=credential,credential");
  });

  it("gives each user with a password one credential account and none for a legacy credentials row", async () => {
    const source = adapter({
      schools: [F.schoolRow()],
      users: [F.userRow(), F.userRow({ id: F.IDS.user2, email: "other@example.com" })],
      accounts: [F.credentialAccountRow()],
    });
    const target = adapter({});
    await runLegacyReadingTransform({ source, target, hashPassword: fakeHashPassword });
    const ids = (target.store["accounts"] ?? []).map((row) => String(row["id"])).sort();
    expect(ids).toEqual(["acc-c1", `${F.IDS.user1}_credential`]);
    const legacyCredential = (target.store["accounts"] ?? []).find((row) => row["id"] === "acc-c1");
    expect(String(legacyCredential?.["password"]).startsWith("$argon2id$") ? 1 : 0).toBe(1);
  });

  it("writes the reserved school once and keeps log lines free of values", async () => {
    const lines: string[] = [];
    const source = adapter({ schools: [F.schoolRow()], users: [F.userRow()] });
    const target = adapter({});
    const args = {
      source,
      target,
      hashPassword: fakeHashPassword,
      reservedSchoolId: "123e4567-e89b-12d3-a456-426614174999",
      log: (line: string) => lines.push(line),
    };
    await runLegacyReadingTransform(args);
    await runLegacyReadingTransform(args);
    expect((target.store["schools"] ?? []).filter((row) => row["id"] === args.reservedSchoolId).length).toBe(1);
    const leaked = lines.filter((line) => /p52t1@example\.com|P52-Plain-One|P52 Teacher/.test(line));
    expect(`log_lines=${lines.length} leaked=${leaked.length}`).toBe(`log_lines=${lines.length} leaked=0`);
  });
});
