/** @jest-environment node */
jest.mock("@reading-advantage/db", () => {
  const helpers =
    require("../xp-authority/helpers/stateful-db") as typeof import("../xp-authority/helpers/stateful-db");
  const actual = jest.requireActual("@reading-advantage/db");
  return { ...actual, db: helpers.installStatefulDb() };
});

jest.mock("@reading-advantage/auth", () => ({
  hashPassword: jest.fn(async (password: string) => `test-hash:${password}`),
}));

import { db } from "@reading-advantage/db";
import {
  createSmokeUser,
  databaseNameOf,
  runSmokeUser,
} from "@/scripts/create-smoke-user";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "../xp-authority/helpers/stateful-db";

const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174060";
const V2_URL =
  "postgresql://user:secret@127.0.0.1:15433/reading_advantage_v2";
const LEGACY_URL =
  "postgresql://user:secret@127.0.0.1:15433/reading_advantage";

function baseEnv() {
  return {
    DATABASE_URL: V2_URL,
    SMOKE_SCHOOL_ID: SCHOOL_ID,
    SMOKE_PASSWORD: "secret-pw",
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  seedRow("schools", { id: SCHOOL_ID, name: "Reserved school" });
});

describe("P5.7 smoke user script", () => {
  test("databaseNameOf reads the database name from socket and host URLs", () => {
    expect(databaseNameOf(V2_URL)).toBe("reading_advantage_v2");
    expect(
      databaseNameOf(
        "postgresql://u:p@localhost/db?host=/cloudsql/p:r:i",
      ),
    ).toBe("db");
    expect(databaseNameOf("not a url")).toBeNull();
    expect(databaseNameOf("")).toBeNull();
  });

  test("a legacy database name is refused without writes", async () => {
    await expect(
      runSmokeUser({ ...baseEnv(), DATABASE_URL: LEGACY_URL }, db as never),
    ).rejects.toThrow(/reading_advantage_v2/);
    await expect(
      runSmokeUser({ ...baseEnv(), DATABASE_URL: "bogus" }, db as never),
    ).rejects.toThrow();
    expect(dbRows("users")).toHaveLength(0);
    expect(dbRows("accounts")).toHaveLength(0);
  });

  test("creation is idempotent and reuses one user and one account", async () => {
    const first = await runSmokeUser(baseEnv(), db as never);
    const second = await runSmokeUser(baseEnv(), db as never);
    const users = dbRows("users").filter(
      (row) => row.email === "smoke-cutover@reading-advantage.invalid",
    );
    const accounts = dbRows("accounts").filter(
      (row) => row.userId === first.userId,
    );

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.userId).toBe(first.userId);
    expect(users).toHaveLength(1);
    expect(users[0].role).toBe("STUDENT");
    expect(users[0].schoolId).toBe(SCHOOL_ID);
    expect(accounts).toHaveLength(1);
    expect(accounts[0].providerId).toBe("credential");
    expect(accounts[0].password).toBe("test-hash:secret-pw");
  });

  test("an existing user without an account gains one on rerun", async () => {
    const created = await createSmokeUser(db as never, {
      email: "smoke-cutover@reading-advantage.invalid",
      username: "smoke-cutover",
      schoolId: SCHOOL_ID,
      password: "secret-pw",
    });
    expect(
      dbRows("accounts").filter((row) => row.userId === created.userId),
    ).toHaveLength(1);
    const again = await runSmokeUser(baseEnv(), db as never);
    expect(again.userId).toBe(created.userId);
    expect(
      dbRows("accounts").filter((row) => row.userId === created.userId),
    ).toHaveLength(1);
  });

  test("an address outside the smoke domain is refused for create and disable", async () => {
    await expect(
      runSmokeUser(
        { ...baseEnv(), SMOKE_EMAIL: "real.user@example.com" },
        db as never,
      ),
    ).rejects.toThrow(/reading-advantage\.invalid/);
    await expect(
      runSmokeUser(
        { ...baseEnv(), SMOKE_EMAIL: "real.user@example.com" },
        db as never,
        { disable: true },
      ),
    ).rejects.toThrow(/reading-advantage\.invalid/);
    expect(dbRows("users")).toHaveLength(0);
    expect(dbRows("accounts")).toHaveLength(0);
  });

  test("missing school or password fails closed", async () => {
    await expect(
      runSmokeUser(
        { ...baseEnv(), SMOKE_SCHOOL_ID: "123e4567-e89b-42d3-a456-426614174061" },
        db as never,
      ),
    ).rejects.toThrow(/unknown school/);
    await expect(
      runSmokeUser({ ...baseEnv(), SMOKE_PASSWORD: undefined }, db as never),
    ).rejects.toThrow(/SMOKE_PASSWORD/);
    expect(dbRows("users")).toHaveLength(0);
  });

  test("disable expires the user without deleting it", async () => {
    const created = await runSmokeUser(baseEnv(), db as never);
    const disabled = await runSmokeUser(baseEnv(), db as never, {
      disable: true,
    });
    const [user] = dbRows("users").filter(
      (row) => row.id === created.userId,
    );

    expect(disabled).toMatchObject({
      userId: created.userId,
      disabled: true,
    });
    expect(user.expiredDate).toBeInstanceOf(Date);
    expect(
      dbRows("accounts").filter(
        (row) => row.userId === created.userId && row.providerId === "credential",
      ),
    ).toMatchObject([{ password: null }]);
    expect(dbRows("users")).toHaveLength(1);
    await expect(
      runSmokeUser(
        { ...baseEnv(), SMOKE_EMAIL: "nobody@reading-advantage.invalid" },
        db as never,
        { disable: true },
      ),
    ).rejects.toThrow(/does not exist/);
  });
});
