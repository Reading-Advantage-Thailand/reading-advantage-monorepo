import { getTableName } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import { directoryTableClasses } from "@reading-advantage/db/directory/classification";
import {
  directoryLicences,
  directoryMemberships,
} from "@reading-advantage/db/directory/schema";
import { createDirectoryPort } from "../port.js";
import {
  buildDirectoryDdl,
  createDirectoryPglite,
  PGLITE_NOW,
  PGLITE_SCHOOL_A,
  seedDirectorySchools,
  type DirectoryPglite,
} from "./fixtures/directory-pglite.js";

const PASSWORD = "correct-horse-battery";

/** Builds a valid directory session request for one person. */
function sessionRequest(id: string, tokenHash: string, personId: string) {
  return {
    id,
    token_hash: tokenHash,
    person_id: personId,
    expires_at: "2026-12-10T17:00:00+07:00",
    auth_strength: "full" as const,
    idle_timeout_seconds: 1800,
    origin_program: "reading" as const,
    active_school_id: PGLITE_SCHOOL_A,
    class_id: null,
    class_login_session_id: null,
    ip_address: "203.0.113.9",
    user_agent: "pglite",
  };
}

describe("directory PGlite port (AC-13, D20)", () => {
  let h: DirectoryPglite;
  let studentA: string;
  let passwordHash: string;

  beforeAll(async () => {
    passwordHash = await hashPassword(PASSWORD);
    h = await createDirectoryPglite();
    ({ studentA } = await seedDirectorySchools(h.db, passwordHash));
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  it("AC-13: the helper builds every classified directory table, installs btree_gist and has no main users table", async () => {
    const { statements } = await buildDirectoryDdl();
    expect(`ddlStatements=${statements.length}`).not.toBe("ddlStatements=0");

    const tables = await h.client.query<{ tablename: string }>(
      "select tablename from pg_tables where schemaname = 'public'",
    );
    const names = new Set(tables.rows.map((row) => row.tablename));
    const classified = [...directoryTableClasses().keys()].map((table) =>
      getTableName(table as never),
    );
    expect(`classifiedTables=${classified.length}`).not.toBe("classifiedTables=0");
    for (const name of classified) {
      expect(names.has(name), name).toBe(true);
    }
    expect(names.has("users")).toBe(false);
    expect(names.has("accounts")).toBe(false);

    const extensions = await h.client.query<{ extname: string }>(
      "select extname from pg_extension",
    );
    expect(extensions.rows.map((row) => row.extname)).toContain("btree_gist");
  });

  it("SES-2: createSession, validateSession and deleteSessionByTokenHash round trip on real rows, reject a duplicate hash and hold no token column", async () => {
    const port = createDirectoryPort({ db: h.portDb });
    const tokenHash = "a".repeat(64);
    await port.createSession(sessionRequest("pg-ses-1", tokenHash, studentA));

    const columns = await h.client.query<{ column_name: string }>(
      "select column_name from information_schema.columns where table_name = 'sessions'",
    );
    const columnNames = columns.rows.map((row) => row.column_name);
    expect(columnNames).toContain("token_hash");
    expect(columnNames).not.toContain("token");

    const found = await port.validateSession({
      tokenHash,
      program: "reading",
      now: PGLITE_NOW,
    });
    expect(found?.session.id).toBe("pg-ses-1");
    expect(found?.person.id).toBe(studentA);
    expect(found?.role).toBe("STUDENT");
    expect(found?.liveMembershipForActiveSchool).toBe(true);
    expect(found?.schoolVersion).toBe(7);
    expect(found?.access).toMatchObject({ allowed: true, reason: "allowed" });

    await expect(
      port.createSession(sessionRequest("pg-ses-2", tokenHash, studentA)),
    ).rejects.toMatchObject({ cause: { code: "23505" } });

    await port.deleteSessionByTokenHash({ tokenHash });
    expect(
      await port.validateSession({ tokenHash, program: "reading", now: PGLITE_NOW }),
    ).toBeNull();
  });

  it("SES-7: validateSession runs one SQL statement", async () => {
    const port = createDirectoryPort({ db: h.portDb });
    const tokenHash = "b".repeat(64);
    await port.createSession(sessionRequest("pg-ses-count", tokenHash, studentA));

    h.clearStatements();
    const found = await port.validateSession({
      tokenHash,
      program: "reading",
      now: PGLITE_NOW,
    });
    expect(found?.session.id).toBe("pg-ses-count");
    expect(`statements=${h.statements.length}`).toBe("statements=1");
  });

  it("SES-13: the directory adapter logs in, reads the user and logs out over PGlite", async () => {
    const port = createDirectoryPort({ db: h.portDb });
    const auditRows: Array<{ action: string }> = [];
    const adapter = createAccountAdapter({
      store: "directory",
      port,
      production: true,
      now: () => PGLITE_NOW,
      rateLimit: {
        consume: async () => ({ allowed: true, remaining: 4, retry_after_seconds: null }),
        recordFailure: async () => undefined,
      },
      audit: {
        record: async (event) => {
          auditRows.push({ action: event.action });
        },
      },
    });

    const login = await adapter.login({
      username: "BlueTiger47",
      password: PASSWORD,
      program: "reading",
      ip: "203.0.113.9",
      userAgent: "pglite",
    });
    expect(login.token).toMatch(/^[0-9a-f]{64}$/);
    expect(login.user).toMatchObject({ id: studentA, role: "STUDENT", schoolId: PGLITE_SCHOOL_A });
    expect(login.cookie.name).toBe("__Secure-ra_session");

    const current = await adapter.getCurrentUser({ token: login.token, program: "reading" });
    expect(current).toMatchObject({ id: studentA, username: "bluetiger47" });

    const logout = await adapter.logout({ token: login.token, program: "reading" });
    expect(logout.cookie.maxAge).toBe(0);
    expect(await adapter.getCurrentUser({ token: login.token, program: "reading" })).toBeNull();
    expect(auditRows.map((row) => row.action)).toEqual(["auth.login"]);
  });

  it("AC-8: getCurrentUser fails closed when the PGlite instance is closed", async () => {
    const closed = await createDirectoryPglite();
    const port = createDirectoryPort({ db: closed.portDb });
    const adapter = createAccountAdapter({
      store: "directory",
      port,
      production: false,
      now: () => PGLITE_NOW,
      rateLimit: {
        consume: async () => ({ allowed: true, remaining: 4, retry_after_seconds: null }),
        recordFailure: async () => undefined,
      },
      audit: { record: async () => undefined },
    });
    await closed.close();

    expect(
      await adapter.getCurrentUser({ token: "c".repeat(64), program: "reading" }),
    ).toBeNull();
  }, 30_000);

  it("SES-16: putRateLimit and getRateLimit store the bucket by kind and bare identifier", async () => {
    const port = createDirectoryPort({ db: h.portDb });
    await port.putRateLimit({
      identifier: "bluetiger47",
      kind: "username",
      failed_count: 4,
      window_start: PGLITE_NOW.toISOString(),
      last_attempt_at: PGLITE_NOW.toISOString(),
    });
    const row = await port.getRateLimit({ kind: "username", identifier: "bluetiger47" });
    expect(row).toMatchObject({ kind: "username", identifier: "bluetiger47", failed_count: 4 });
    expect(await port.getRateLimit({ kind: "ip", identifier: "bluetiger47" })).toBeNull();
  });

  it("Postgres rejects an inverted membership date and an overlapping membership", async () => {
    await expect(
      h.db.insert(directoryMemberships).values({
        personId: studentA,
        schoolId: PGLITE_SCHOOL_A,
        program: "reading",
        role: "STUDENT",
        startsOn: "2026-06-10",
        endsOn: "2026-06-09",
      }),
    ).rejects.toMatchObject({ cause: { code: "23514" } });

    await h.client.exec(`
      ALTER TABLE memberships ADD CONSTRAINT memberships_live_no_overlap
        EXCLUDE USING gist (
          person_id WITH =,
          school_id WITH =,
          role WITH =,
          daterange(starts_on, ends_on, '[]') WITH &&
        ) WHERE (revoked_at IS NULL AND program IS NULL)
    `);
    await expect(
      h.db.insert(directoryMemberships).values({
        personId: studentA,
        schoolId: PGLITE_SCHOOL_A,
        program: null,
        role: "STUDENT",
        startsOn: "2026-06-01",
        endsOn: null,
      }),
    ).rejects.toMatchObject({ cause: { code: "23P01" } });
    await expect(
      h.db.insert(directoryMemberships).values({
        personId: studentA,
        schoolId: PGLITE_SCHOOL_A,
        program: "reading",
        role: "STUDENT",
        startsOn: "2026-06-01",
        endsOn: null,
      }),
    ).resolves.toBeDefined();

    await expect(
      h.db.insert(directoryLicences).values({
        schoolId: PGLITE_SCHOOL_A,
        subject: "english",
        termKey: "2026-T2",
        seatCount: 5,
        startsOn: "2026-07-01",
        endsOn: "2026-12-31",
        status: "active",
      }),
    ).rejects.toMatchObject({ cause: { code: "23505" } });
  });
});
