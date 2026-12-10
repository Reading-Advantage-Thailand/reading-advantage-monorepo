import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { createAccountAdapter } from "../../account-adapter/index.js";

type FixtureRow = Record<string, unknown> & { id: string };

interface Fixture {
  people: FixtureRow[];
  memberships: FixtureRow[];
  licences: FixtureRow[];
  licence_seats: FixtureRow[];
  sessions: FixtureRow[];
}

const fixturePath = fileURLToPath(
  new URL(
    "../../../../../measure/tracks/directory_contract_20261207/fixtures/two-school-set.json",
    import.meta.url,
  ),
);
const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as Fixture;

/** The fixture code-only session ends at 17:00 on its own day. */
const NOW = new Date("2026-12-08T10:00:00+07:00");

/** Builds the mocked directory port with vi.fn functions. */
function makeDb() {
  return {
    findPersonByUsername: vi.fn(),
    findClassSession: vi.fn(),
    verifyPassword: vi.fn(),
    loadAccessContext: vi.fn(),
    loadSessionContext: vi.fn(),
    createSession: vi.fn(),
    deleteSessionByTokenHash: vi.fn(),
    deleteOtherSessions: vi.fn(),
    countLiveSessions: vi.fn(),
    deleteOldestSessions: vi.fn(),
    updateSession: vi.fn(),
  };
}

/** Builds the adapter over the mocked directory port. */
function makeAdapter(db: ReturnType<typeof makeDb>) {
  db.createSession.mockResolvedValue({ id: "ses_new", personId: "dir_person_a_0001" });
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const rateLimit = { consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 10 }) };
  const adapter = createAccountAdapter({
    store: "directory",
    production: true,
    db,
    audit,
    rateLimit,
    now: () => NOW,
  });
  return { adapter, audit };
}

/** Builds the code-only session context of the fixture science class. */
function codeOnlyContext() {
  const session = fixture.sessions.find((row) => row.id === "ses_a_code_only_0001")!;
  const personId = String(session.person_id);
  const schoolId = String(session.school_id);
  const person = fixture.people.find((row) => row.id === personId)!;
  const memberships = fixture.memberships.filter(
    (row) => row.person_id === personId && row.school_id === schoolId,
  );
  const licence =
    fixture.licences.find((row) => row.school_id === schoolId && row.subject === "science") ?? null;
  const seat =
    fixture.licence_seats.find(
      (row) =>
        row.person_id === personId && row.school_id === schoolId && row.subject === "science",
    ) ?? null;
  return {
    session: {
      id: String(session.id),
      personId,
      authStrength: String(session.auth_strength),
      expiresAt: new Date(String(session.expires_at)),
      idleTimeoutSeconds: null,
      lastSeenAt: null,
      originProgram: String(session.program),
      classId: String(session.class_id),
    },
    person,
    memberships,
    licence,
    seat,
  };
}

describe("class code sign-in (SES-10)", () => {
  it("SES-10: a class code creates a code_only session with no password check", async () => {
    const db = makeDb();
    db.findClassSession.mockResolvedValue({
      id: "cls_login_1",
      schoolId: "sch_fixture_b",
      classId: "cls_b_storytime_01",
      program: "storytime",
      personId: "dir_person_b_class_01",
    });
    const { adapter } = makeAdapter(db);

    const result = await adapter.login({
      method: "class_code",
      classCode: "FIXTURE-CODE-3004",
      program: "storytime",
      ipAddress: "203.0.113.9",
    });

    expect(result.authStrength).toBe("code_only");
    expect(db.createSession).toHaveBeenCalledWith(
      expect.objectContaining({ authStrength: "code_only" }),
    );
    expect(db.verifyPassword).not.toHaveBeenCalled();
  });
});

describe("code-only strength (SES-5)", () => {
  it("SES-5: a code_only session opens a page that allows code-only (sc_20)", async () => {
    const db = makeDb();
    db.loadSessionContext.mockResolvedValue(codeOnlyContext());
    const { adapter } = makeAdapter(db);

    const user = await adapter.getCurrentUser({
      token: "tok",
      program: "science",
      page: { allowCodeOnly: true, classId: "cls_a_science_01" },
    });

    expect(user).toMatchObject({ authStrength: "code_only", classId: "cls_a_science_01" });
  });

  it("SES-5: a code_only session is refused on a page that needs full (sc_21)", async () => {
    const db = makeDb();
    db.loadSessionContext.mockResolvedValue(codeOnlyContext());
    const { adapter } = makeAdapter(db);

    expect(
      await adapter.getCurrentUser({ token: "tok", program: "science", page: {} }),
    ).toBeNull();
    await expect(
      adapter.requireUser({ token: "tok", program: "science" }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("SES-5: a session never gains strength", async () => {
    const db = makeDb();
    db.loadSessionContext.mockResolvedValue(codeOnlyContext());
    const { adapter } = makeAdapter(db);

    const first = await adapter.getCurrentUser({
      token: "tok",
      program: "science",
      page: { allowCodeOnly: true, classId: "cls_a_science_01" },
    });
    const second = await adapter.getCurrentUser({
      token: "tok",
      program: "science",
      page: { allowCodeOnly: true, classId: "cls_a_science_01" },
    });

    expect(first).toMatchObject({ authStrength: "code_only" });
    expect(second).toMatchObject({ authStrength: "code_only" });
    expect(db.updateSession).not.toHaveBeenCalled();
  });

  it("SES-5: a code_only session of one program opens no other program", async () => {
    const db = makeDb();
    db.loadSessionContext.mockResolvedValue(codeOnlyContext());
    const { adapter } = makeAdapter(db);

    expect(
      await adapter.getCurrentUser({
        token: "tok",
        program: "reading",
        page: { allowCodeOnly: true },
      }),
    ).toBeNull();
  });

  it("SES-5: a class code opens its own class only (sc_25)", async () => {
    const db = makeDb();
    db.loadSessionContext.mockResolvedValue(codeOnlyContext());
    const { adapter } = makeAdapter(db);

    expect(
      await adapter.getCurrentUser({
        token: "tok",
        program: "science",
        page: { allowCodeOnly: true, classId: "cls_b_reading_01" },
      }),
    ).toBeNull();
  });
});
