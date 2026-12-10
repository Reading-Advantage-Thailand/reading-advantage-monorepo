import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { AccountAdapterError, createAccountAdapter } from "../../account-adapter/index.js";

const PERSON_ID = "dir_person_a_0001";
const SCHOOL_ID = "sch_fixture_a";

/** Builds the mocked directory port with vi.fn functions. */
function makeDb() {
  return {
    findPersonByUsername: vi.fn(),
    verifyPassword: vi.fn(),
    loadAccessContext: vi.fn(),
    loadSessionContext: vi.fn(),
    lockPerson: vi.fn(),
    transaction: vi.fn(),
    createSession: vi.fn(),
    deleteSessionByTokenHash: vi.fn(),
    deleteOtherSessions: vi.fn(),
    countLiveSessions: vi.fn(),
    deleteOldestSessions: vi.fn(),
    replacePassword: vi.fn(),
    lockLicence: vi.fn(),
    findActiveSeat: vi.fn(),
    countActiveSeats: vi.fn(),
    insertSeat: vi.fn(),
    releaseSeat: vi.fn(),
    listUsernameClaims: vi.fn(),
    createUsernameClaim: vi.fn(),
    findClassSession: vi.fn(),
    updateSession: vi.fn(),
  };
}

/** Builds the adapter over the mocked directory port. */
function makeAdapter(
  db: ReturnType<typeof makeDb>,
  now = new Date("2026-12-10T03:00:00+07:00"),
) {
  db.transaction.mockImplementation(async (run: (tx: unknown) => Promise<unknown>) => run(db));
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const rateLimit = { consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 10 }) };
  const adapter = createAccountAdapter({
    store: "directory",
    production: true,
    db,
    audit,
    rateLimit,
    now: () => now,
  });
  return { adapter, audit, rateLimit };
}

/** Builds the access rows for one student or teacher of the fixture school. */
function accessContext(role: "student" | "teacher" = "student") {
  return {
    person: {
      id: PERSON_ID,
      username: "fixture.alpha.one",
      name: "Fixture Student Alpha",
      schoolId: SCHOOL_ID,
    },
    memberships: [
      {
        id: "mem_a_alpha_reading",
        person_id: PERSON_ID,
        school_id: SCHOOL_ID,
        program: "reading",
        role,
        status: "active",
        starts_on: "2026-05-04",
        ends_on: null,
        revoked_on: null,
      },
    ],
    licence: {
      id: "lic_a_english",
      school_id: SCHOOL_ID,
      subject: "english",
      status: "active",
      term: "2026-a",
      starts_on: "2026-07-01",
      ends_on: "2026-12-31",
      seat_capacity: 30,
    },
    seat:
      role === "student"
        ? {
            id: "seat_a_eng_alpha",
            person_id: PERSON_ID,
            school_id: SCHOOL_ID,
            subject: "english",
            term: "2026-a",
            status: "held",
            starts_on: "2026-07-01",
            ends_on: null,
          }
        : null,
  };
}

/** Builds one valid full session with its access rows. */
function sessionContext(role: "student" | "teacher" = "student") {
  return {
    session: {
      id: "ses_live_1",
      personId: PERSON_ID,
      authStrength: "full",
      expiresAt: new Date("2026-12-11T10:00:00+07:00"),
      idleTimeoutSeconds: null,
      lastSeenAt: null,
    },
    ...accessContext(role),
  };
}

/** Sets up a directory login that passes the access rule. */
function readyLogin(role: "student" | "teacher" = "student") {
  const db = makeDb();
  db.findPersonByUsername.mockResolvedValue(accessContext(role).person);
  db.verifyPassword.mockResolvedValue(true);
  db.loadAccessContext.mockResolvedValue(accessContext(role));
  db.countLiveSessions.mockResolvedValue(0);
  db.createSession.mockResolvedValue({ id: "ses_new", personId: PERSON_ID });
  const { adapter, audit, rateLimit } = makeAdapter(db);
  return { db, adapter, audit, rateLimit };
}

describe("session token storage (SES-2)", () => {
  it("SES-2: a login returns a 32 byte hex token and stores only its SHA-256 hash", async () => {
    const { db, adapter } = readyLogin();
    const result = await adapter.login({
      username: "fixture.alpha.one",
      password: "secret-password",
      program: "reading",
      ipAddress: "203.0.113.9",
      userAgent: "vitest",
    });

    expect(result.token).toMatch(/^[0-9a-f]{64}$/);
    const row = db.createSession.mock.calls[0]![0] as Record<string, unknown>;
    expect(row.tokenHash).toBe(createHash("sha256").update(result.token).digest("hex"));
    expect(row).not.toHaveProperty("token");
    expect(row).not.toHaveProperty("password");
  });

  it("SES-2: no token and no password enters a session row or an audit row", async () => {
    const { db, adapter, audit } = readyLogin();
    const result = await adapter.login({
      username: "fixture.alpha.one",
      password: "secret-password",
      program: "reading",
      ipAddress: "203.0.113.9",
    });

    const stored = JSON.stringify(db.createSession.mock.calls);
    const audited = JSON.stringify(audit.record.mock.calls);
    expect(stored).not.toContain(result.token);
    expect(stored).not.toContain("secret-password");
    expect(audited).not.toContain(result.token);
    expect(audited).not.toContain("secret-password");
  });
});

describe("student session policy (SES-3)", () => {
  it("SES-3: a student login sets 30 minutes idle, the 17:00 Bangkok end, and one device", async () => {
    const { db, adapter } = readyLogin("student");
    await adapter.login({
      username: "fixture.alpha.one",
      password: "secret-password",
      program: "reading",
      ipAddress: "203.0.113.9",
    });

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.lockPerson).toHaveBeenCalledWith({ personId: PERSON_ID });
    expect(db.deleteOtherSessions).toHaveBeenCalledWith({ personId: PERSON_ID });
    expect(db.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        personId: PERSON_ID,
        authStrength: "full",
        idleTimeoutSeconds: 1800,
        expiresAt: new Date("2026-12-10T17:00:00+07:00"),
      }),
    );
  });

  it("SES-3: a student login at or after 17:00 Bangkok ends the next day", async () => {
    const db = makeDb();
    db.findPersonByUsername.mockResolvedValue(accessContext("student").person);
    db.verifyPassword.mockResolvedValue(true);
    db.loadAccessContext.mockResolvedValue(accessContext("student"));
    db.createSession.mockResolvedValue({ id: "ses_new", personId: PERSON_ID });
    const { adapter } = makeAdapter(db, new Date("2026-12-10T18:00:00+07:00"));

    await adapter.login({
      username: "fixture.alpha.one",
      password: "secret-password",
      program: "reading",
      ipAddress: "203.0.113.9",
    });

    expect(db.createSession).toHaveBeenCalledWith(
      expect.objectContaining({ expiresAt: new Date("2026-12-11T17:00:00+07:00") }),
    );
  });
});

describe("teacher and admin session policy (SES-4)", () => {
  it("SES-4: a teacher session lasts 7 days", async () => {
    const { db, adapter } = readyLogin("teacher");
    await adapter.login({
      username: "fixture.alpha.one",
      password: "secret-password",
      program: "reading",
      ipAddress: "203.0.113.9",
    });

    expect(db.deleteOtherSessions).not.toHaveBeenCalled();
    expect(db.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        expiresAt: new Date(new Date("2026-12-10T03:00:00+07:00").getTime() + 7 * 24 * 60 * 60 * 1000),
      }),
    );
  });

  it("SES-4: a login with 10 live sessions ends the oldest first", async () => {
    const { db, adapter } = readyLogin("teacher");
    db.countLiveSessions.mockResolvedValue(10);

    await adapter.login({
      username: "fixture.alpha.one",
      password: "secret-password",
      program: "reading",
      ipAddress: "203.0.113.9",
    });

    expect(db.deleteOldestSessions).toHaveBeenCalledWith({ personId: PERSON_ID, keep: 9 });
    expect(db.createSession).toHaveBeenCalledTimes(1);
  });
});

describe("sign-out (SES-6)", () => {
  it("SES-6: a sign-out deletes the hashed session and clears the same cookie domain", async () => {
    const db = makeDb();
    const { adapter } = makeAdapter(db);

    const result = await adapter.logout({ token: "raw-token-value" });

    expect(db.deleteSessionByTokenHash).toHaveBeenCalledWith({
      tokenHash: createHash("sha256").update("raw-token-value").digest("hex"),
    });
    expect(result.cookie.name).toBe("__Secure-ra_session");
    expect(result.cookie.options).toMatchObject({
      domain: ".reading-advantage.com",
      path: "/",
      maxAge: 0,
    });
  });

  it("SES-6: a sign-out in local mode clears session_token", async () => {
    const db = makeDb();
    const audit = { record: vi.fn() };
    const rateLimit = { consume: vi.fn() };
    const adapter = createAccountAdapter({
      store: "local",
      production: false,
      db,
      audit,
      rateLimit,
      now: () => new Date("2026-12-10T03:00:00+07:00"),
    });

    const result = await adapter.logout({ token: "raw-token-value" });

    expect(result.cookie.name).toBe("session_token");
    expect(result.cookie.options.domain).toBeUndefined();
    expect(result.cookie.options.maxAge).toBe(0);
  });
});

describe("request validation (SES-7)", () => {
  it("SES-7: each request makes exactly one directory query and keeps no cache", async () => {
    const db = makeDb();
    db.loadSessionContext.mockResolvedValue(sessionContext());
    const { adapter } = makeAdapter(db);

    const first = await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} });
    const second = await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} });

    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(db.loadSessionContext).toHaveBeenCalledTimes(2);
    expect(db.loadAccessContext).not.toHaveBeenCalled();
  });

  it("SES-7: a directory error fails closed", async () => {
    const db = makeDb();
    db.loadSessionContext.mockRejectedValue(new Error("directory unreachable"));
    const { adapter } = makeAdapter(db);

    expect(await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} })).toBeNull();
    await expect(adapter.requireUser({ token: "tok", program: "reading" })).rejects.toBeInstanceOf(
      AccountAdapterError,
    );
  });
});
