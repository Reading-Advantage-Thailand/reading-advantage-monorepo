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
    updateSession: vi.fn(),
  };
}

/** Builds the adapter over the mocked directory port. */
function makeAdapter(db: ReturnType<typeof makeDb>) {
  db.transaction.mockImplementation(async (run: (tx: unknown) => Promise<unknown>) => run(db));
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const rateLimit = { consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 10 }) };
  const adapter = createAccountAdapter({
    store: "directory",
    production: true,
    db,
    audit,
    rateLimit,
    now: () => new Date("2026-12-10T03:00:00+07:00"),
  });
  return { adapter, audit, rateLimit };
}

/** Builds the access rows of one student of the fixture school. */
function accessContext() {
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
        role: "student",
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
    seat: {
      id: "seat_a_eng_alpha",
      person_id: PERSON_ID,
      school_id: SCHOOL_ID,
      subject: "english",
      term: "2026-a",
      status: "held",
      starts_on: "2026-07-01",
      ends_on: null,
    },
  };
}

/** Sets up a directory login that passes the access rule. */
function readyLogin() {
  const db = makeDb();
  db.findPersonByUsername.mockResolvedValue(accessContext().person);
  db.verifyPassword.mockResolvedValue(true);
  db.loadAccessContext.mockResolvedValue(accessContext());
  db.countLiveSessions.mockResolvedValue(0);
  db.createSession.mockResolvedValue({ id: "ses_new", personId: PERSON_ID });
  const { adapter, audit, rateLimit } = makeAdapter(db);
  return { db, adapter, audit, rateLimit };
}

describe("adapter surface (SES-13)", () => {
  it("SES-13: the adapter exposes the six methods of the repository contract", () => {
    const db = makeDb();
    const { adapter } = makeAdapter(db);
    const surface = adapter as unknown as Record<string, unknown>;
    for (const name of [
      "login",
      "logout",
      "getCurrentUser",
      "requireUser",
      "requireRole",
      "changePassword",
    ]) {
      expect(typeof surface[name]).toBe("function");
    }
  });
});

describe("login rate limits (SES-10)", () => {
  it("SES-10: a failed login counts the username and the IP address as two buckets", async () => {
    const { db, adapter, rateLimit } = readyLogin();
    db.verifyPassword.mockResolvedValue(false);

    await expect(
      adapter.login({
        username: "fixture.alpha.one",
        password: "wrong-password",
        program: "reading",
        ipAddress: "203.0.113.9",
      }),
    ).rejects.toBeInstanceOf(AccountAdapterError);

    const calls = rateLimit.consume.mock.calls as [{ kind: string; key: string }][];
    const kinds = calls.map((call) => call[0].kind);
    expect(new Set(kinds)).toEqual(new Set(["username", "ip"]));
    expect(calls.map((call) => call[0].key)).toEqual(
      expect.arrayContaining(["fixture.alpha.one", "203.0.113.9"]),
    );
  });

  it("SES-10: a username bucket over the limit refuses before the password check", async () => {
    const { db, adapter, rateLimit } = readyLogin();
    rateLimit.consume.mockImplementation(async ({ kind }: { kind: string }) => ({
      allowed: kind !== "username",
      remaining: 0,
    }));

    await expect(
      adapter.login({
        username: "fixture.alpha.one",
        password: "secret-password",
        program: "reading",
        ipAddress: "203.0.113.9",
      }),
    ).rejects.toMatchObject({ statusCode: 429 });
    expect(db.verifyPassword).not.toHaveBeenCalled();
  });

  it("SES-10: an IP bucket over the limit refuses independently of the username", async () => {
    const { db, adapter, rateLimit } = readyLogin();
    rateLimit.consume.mockImplementation(async ({ kind }: { kind: string }) => ({
      allowed: kind !== "ip",
      remaining: 0,
    }));

    await expect(
      adapter.login({
        username: "fixture.alpha.one",
        password: "secret-password",
        program: "reading",
        ipAddress: "203.0.113.9",
      }),
    ).rejects.toMatchObject({ statusCode: 429 });
    expect(db.verifyPassword).not.toHaveBeenCalled();
  });
});

describe("audit through the adapter (SES-13)", () => {
  it("SES-13: a successful login writes an audit row with no token and no password", async () => {
    const { adapter, audit } = readyLogin();
    const result = await adapter.login({
      username: "fixture.alpha.one",
      password: "secret-password",
      program: "reading",
      ipAddress: "203.0.113.9",
    });

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "auth.login",
        actorPersonId: PERSON_ID,
        schoolId: SCHOOL_ID,
      }),
    );
    const payload = JSON.stringify(audit.record.mock.calls);
    expect(payload).not.toContain(result.token);
    expect(payload).not.toContain("secret-password");
  });

  it("SES-13: a failed login writes an audit row with no password", async () => {
    const { db, adapter, audit } = readyLogin();
    db.verifyPassword.mockResolvedValue(false);

    await expect(
      adapter.login({
        username: "fixture.alpha.one",
        password: "wrong-password",
        program: "reading",
        ipAddress: "203.0.113.9",
      }),
    ).rejects.toBeInstanceOf(AccountAdapterError);

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.login_failed" }),
    );
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain("wrong-password");
  });
});

describe("password change through the adapter (SES-13)", () => {
  it("SES-13: changePassword verifies the current password and stores a hash", async () => {
    const db = makeDb();
    db.verifyPassword.mockResolvedValue(true);
    db.replacePassword.mockResolvedValue(undefined);
    const { adapter, audit } = makeAdapter(db);

    await adapter.changePassword({
      personId: PERSON_ID,
      currentPassword: "old-secret",
      newPassword: "new-secret",
    });

    expect(db.verifyPassword).toHaveBeenCalledWith({
      personId: PERSON_ID,
      password: "old-secret",
    });
    const row = db.replacePassword.mock.calls[0]![0] as Record<string, unknown>;
    expect(row.personId).toBe(PERSON_ID);
    expect(row.passwordHash).not.toBe("new-secret");
    expect(typeof row.passwordHash).toBe("string");
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.password_changed" }),
    );
  });

  it("SES-13: changePassword refuses a wrong current password and writes nothing", async () => {
    const db = makeDb();
    db.verifyPassword.mockResolvedValue(false);
    const { adapter } = makeAdapter(db);

    await expect(
      adapter.changePassword({
        personId: PERSON_ID,
        currentPassword: "wrong-secret",
        newPassword: "new-secret",
      }),
    ).rejects.toBeInstanceOf(AccountAdapterError);
    expect(db.replacePassword).not.toHaveBeenCalled();
  });
});

describe("role checks (SES-13, MEM-1)", () => {
  it("SES-13/MEM-1: requireRole refuses a STUDENT membership for the ADMIN role", async () => {
    const context = accessContext();
    const db = makeDb();
    db.loadSessionContext.mockResolvedValue({
      session: {
        id: "ses_live_1",
        personId: PERSON_ID,
        authStrength: "full",
        expiresAt: new Date("2026-12-11T10:00:00+07:00"),
        idleTimeoutSeconds: null,
        lastSeenAt: null,
      },
      ...context,
    });
    const { adapter } = makeAdapter(db);

    await expect(
      adapter.requireRole({
        token: "tok",
        program: "reading",
        role: "ADMIN",
        schoolId: SCHOOL_ID,
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
