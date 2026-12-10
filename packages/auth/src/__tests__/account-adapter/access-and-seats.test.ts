import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { AccountAdapterError, createAccountAdapter } from "../../account-adapter/index.js";

type FixtureRow = Record<string, unknown> & { id: string };

interface Fixture {
  people: FixtureRow[];
  memberships: FixtureRow[];
  licences: FixtureRow[];
  licence_seats: FixtureRow[];
  programs_used: FixtureRow[];
  sessions: FixtureRow[];
}

const fixturePath = fileURLToPath(
  new URL(
    "../../../../../measure/tracks/directory_contract_20261207/fixtures/two-school-set.json",
    import.meta.url,
  ),
);
const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as Fixture;

const NOW = new Date("2026-12-10T03:00:00+07:00");

/** Builds the mocked directory port with vi.fn functions. */
function makeDb() {
  return {
    loadAccessContext: vi.fn(),
    loadSessionContext: vi.fn(),
    lockPerson: vi.fn(),
    transaction: vi.fn(),
    findActiveSeat: vi.fn(),
    lockLicence: vi.fn(),
    countActiveSeats: vi.fn(),
    insertSeat: vi.fn(),
    releaseSeat: vi.fn(),
    updateSession: vi.fn(),
  };
}

/** Builds the adapter over the mocked directory port. */
function makeAdapter(db: ReturnType<typeof makeDb>, now = NOW) {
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
  return { adapter, audit };
}

/** Reads the access rows of one person in one school from the fixture. */
function accessContext(personId: string, schoolId: string, program: string) {
  const person = fixture.people.find((row) => row.id === personId)!;
  const memberships = fixture.memberships.filter(
    (row) => row.person_id === personId && row.school_id === schoolId,
  );
  const programRow = fixture.programs_used.find((row) => row.id === program);
  const subject = programRow?.subject;
  const licence =
    fixture.licences.find((row) => row.school_id === schoolId && row.subject === subject) ?? null;
  const seat =
    fixture.licence_seats.find(
      (row) =>
        row.person_id === personId && row.school_id === schoolId && row.subject === subject,
    ) ?? null;
  return { person, memberships, licence, seat };
}

/** Builds one valid full session with its access rows. */
function sessionContext(context: ReturnType<typeof accessContext>, personId: string) {
  return {
    session: {
      id: "ses_live_1",
      personId,
      authStrength: "full",
      expiresAt: new Date("2026-12-11T10:00:00+07:00"),
      idleTimeoutSeconds: null,
      lastSeenAt: null,
    },
    ...context,
  };
}

/** Runs checkAccess over the fixture rows of one person. */
async function decide(
  personId: string,
  schoolId: string,
  program: string,
  requiredRole?: "ADMIN",
) {
  const db = makeDb();
  db.loadAccessContext.mockResolvedValue(accessContext(personId, schoolId, program));
  const { adapter } = makeAdapter(db);
  return adapter.checkAccess({ personId, schoolId, program, requiredRole });
}

describe("access rule (ACC-1, ACC-2, ACC-3, ACC-5, ACC-6, MEM-1)", () => {
  it("ACC-1: a student with an active membership, a held seat and an active licence opens the program", async () => {
    const decision = await decide("dir_person_a_0001", "sch_fixture_a", "reading");
    expect(decision).toMatchObject({ allowed: true, status: 200 });
    expect(typeof decision.reason).toBe("string");
  });

  it("ACC-1: a student whose seat was released is denied (sc_12)", async () => {
    const decision = await decide("dir_person_a_0002", "sch_fixture_a", "science");
    expect(decision).toMatchObject({ allowed: false, status: 403 });
  });

  it("ACC-1: a student whose licence ended yesterday is denied (sc_05)", async () => {
    const decision = await decide("dir_person_b_0005", "sch_fixture_b", "math");
    expect(decision).toMatchObject({ allowed: false, status: 403 });
  });

  it("ACC-1: no licence for the subject denies the student (sc_07)", async () => {
    const decision = await decide("dir_person_a_0001", "sch_fixture_a", "zhongwen");
    expect(decision).toMatchObject({ allowed: false, status: 403 });
  });

  it("ACC-2/SEAT-3: a teacher opens Reading on the school licence alone, with no seat (sc_22)", async () => {
    const context = accessContext("dir_person_a_0003", "sch_fixture_a", "reading");
    expect(context.seat).toBeNull();
    const decision = await decide("dir_person_a_0003", "sch_fixture_a", "reading");
    expect(decision).toMatchObject({ allowed: true, status: 200 });
  });

  it("ACC-2/SEAT-3: a school admin opens Reading on the school licence alone", async () => {
    const context = accessContext("dir_person_a_0004", "sch_fixture_a", "reading");
    expect(context.seat).toBeNull();
    const decision = await decide("dir_person_a_0004", "sch_fixture_a", "reading");
    expect(decision).toMatchObject({ allowed: true, status: 200 });
  });

  it("ACC-3: a denied access decision carries the 403 status", async () => {
    const decision = await decide("dir_person_a_0005", "sch_fixture_a", "reading");
    expect(decision).toMatchObject({ allowed: false, status: 403 });
  });

  it("ACC-3: requireUser refuses a page whose access rule fails", async () => {
    const context = accessContext("dir_person_a_0005", "sch_fixture_a", "reading");
    const db = makeDb();
    db.loadSessionContext.mockResolvedValue(
      sessionContext(context, "dir_person_a_0005"),
    );
    const { adapter } = makeAdapter(db);

    await expect(adapter.requireUser({ token: "tok", program: "reading" })).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("ACC-5: a school id without a membership is denied, so a request parameter cannot set it (sc_09)", async () => {
    const decision = await decide("dir_person_a_0002", "sch_fixture_a", "reading");
    expect(decision).toMatchObject({ allowed: false, status: 403 });
  });

  it("ACC-6: a revoked teacher membership is denied at the next request (sc_13)", async () => {
    const decision = await decide("dir_person_a_0005", "sch_fixture_a", "reading");
    expect(decision).toMatchObject({ allowed: false, status: 403 });
  });

  it("ACC-6: revoking one teacher role keeps the students of that person (sc_14)", async () => {
    const decision = await decide("dir_person_a_0001", "sch_fixture_a", "reading");
    expect(decision).toMatchObject({ allowed: true, status: 200 });
  });

  it("MEM-1: a school admin role in school B gives no admin right in school A (sc_04)", async () => {
    const decision = await decide("dir_person_a_0003", "sch_fixture_a", "reading", "ADMIN");
    expect(decision).toMatchObject({ allowed: false, status: 403 });
  });

  it("MEM-1: the admin role comes from the membership of the named school (sc_03)", async () => {
    const decision = await decide("dir_person_a_0003", "sch_fixture_b", "reading", "ADMIN");
    expect(decision).toMatchObject({ allowed: true, status: 200 });
  });

  it("MEM-1: requireRole checks ADMIN by membership and not by a global skip", async () => {
    const memberships = fixture.memberships.filter(
      (row) => row.person_id === "dir_person_a_0003",
    );
    const context = {
      person: fixture.people.find((row) => row.id === "dir_person_a_0003")!,
      memberships,
      licence: null,
      seat: null,
    };
    const db = makeDb();
    db.loadSessionContext.mockResolvedValue(
      sessionContext(context, "dir_person_a_0003"),
    );
    const { adapter } = makeAdapter(db);

    await expect(
      adapter.requireRole({
        token: "tok",
        program: "reading",
        role: "ADMIN",
        schoolId: "sch_fixture_a",
      }),
    ).rejects.toBeInstanceOf(AccountAdapterError);

    await expect(
      adapter.requireRole({
        token: "tok",
        program: "reading",
        role: "ADMIN",
        schoolId: "sch_fixture_b",
      }),
    ).resolves.toMatchObject({ schoolId: "sch_fixture_b" });
  });
});

describe("seat rules (SEAT-1, SEAT-2, SEAT-4, SEAT-5)", () => {
  it("SEAT-1: an active seat is unique per person, subject and term", async () => {
    const db = makeDb();
    db.lockLicence.mockResolvedValue({ id: "lic_a_english", seatCount: 30 });
    db.findActiveSeat.mockResolvedValue({ id: "seat_a_eng_alpha" });
    db.countActiveSeats.mockResolvedValue(1);
    const { adapter } = makeAdapter(db);

    const result = await adapter.assignSeat({
      personId: "dir_person_a_0001",
      schoolId: "sch_fixture_a",
      subject: "english",
      termKey: "2026-a",
      licenceId: "lic_a_english",
    });

    expect(result).toMatchObject({ assigned: false });
    expect(db.insertSeat).not.toHaveBeenCalled();
  });

  it("SEAT-2: a seat assignment locks the licence row and refuses at capacity (sc_06)", async () => {
    const db = makeDb();
    db.lockLicence.mockResolvedValue({ id: "lic_a_science", seatCount: 2 });
    db.findActiveSeat.mockResolvedValue(null);
    db.countActiveSeats.mockResolvedValue(2);
    const { adapter } = makeAdapter(db);

    const result = await adapter.assignSeat({
      personId: "dir_person_a_0001",
      schoolId: "sch_fixture_a",
      subject: "science",
      termKey: "2026-a",
      licenceId: "lic_a_science",
    });

    expect(result).toMatchObject({ assigned: false });
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(db.lockLicence).toHaveBeenCalledWith({ licenceId: "lic_a_science" });
    expect(db.insertSeat).not.toHaveBeenCalled();
  });

  it("SEAT-2: two parallel requests for the last seat leave exactly one winner", async () => {
    const db = makeDb();
    let held = 0;
    db.lockLicence.mockResolvedValue({ id: "lic_last", seatCount: 1 });
    db.findActiveSeat.mockResolvedValue(null);
    db.countActiveSeats.mockImplementation(async () => held);
    db.insertSeat.mockImplementation(async (row: Record<string, unknown>) => {
      held += 1;
      return { id: "seat_new", ...row };
    });
    let chain = Promise.resolve();
    db.transaction.mockImplementation((run: (tx: unknown) => Promise<unknown>) => {
      const next = chain.then(() => run(db));
      chain = next.then(
        () => undefined,
        () => undefined,
      );
      return next;
    });
    const { adapter } = makeAdapter(db);

    const input = {
      personId: "dir_person_a_0001",
      schoolId: "sch_fixture_a",
      subject: "english",
      termKey: "2026-a",
      licenceId: "lic_last",
    };
    const results = await Promise.all([adapter.assignSeat(input), adapter.assignSeat(input)]);

    expect(results.filter((result) => result.assigned)).toHaveLength(1);
    expect(db.insertSeat).toHaveBeenCalledTimes(1);
  });

  it("SEAT-4: a release sets the release day, frees the seat at once and writes an audit row", async () => {
    const db = makeDb();
    db.releaseSeat.mockResolvedValue({ id: "seat_a_eng_alpha" });
    const { adapter, audit } = makeAdapter(db);

    const result = await adapter.releaseSeat({
      seatId: "seat_a_eng_alpha",
      at: new Date("2026-12-10T03:00:00+07:00"),
    });

    expect(result).toMatchObject({ released: true });
    expect(db.releaseSeat).toHaveBeenCalledWith({
      seatId: "seat_a_eng_alpha",
      releasedAt: new Date("2026-12-10T03:00:00+07:00"),
    });
    expect(audit.record).toHaveBeenCalledTimes(1);
  });

  it("SEAT-5: Primary and Reading share one English seat", async () => {
    for (const program of ["primary", "reading"]) {
      const decision = await decide("dir_person_a_0001", "sch_fixture_a", program);
      expect(decision).toMatchObject({ allowed: true, status: 200 });
    }
  });
});
