import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { AccountAdapterError, createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import {
  directoryAuditEvents,
  directoryClassLoginSessions,
  directoryClasses,
  directoryCredentials,
  directoryLicenceSeats,
  directoryMemberships,
  directoryPeople,
  directorySessions,
  directoryStudentCredentials,
} from "@reading-advantage/db/directory/schema";
import { createDirectoryPort } from "../port.js";
import { auditEntryOf, committedAuditRows, joinedAuditHandle } from "./fixtures/audit-join.js";
import {
  createDirectoryPglite,
  PGLITE_NOW,
  PGLITE_SCHOOL_A,
  PGLITE_SCHOOL_B,
  seedDirectorySchools,
  type DirectoryPglite,
} from "./fixtures/directory-pglite.js";
import {
  insertStudentWithMembership,
  licenceOfSchool,
  PICTURE_CLASS_CODE,
  PICTURE_OFF_CLASS_CODE,
  seedDirectoryStaff,
  seedPictureClass,
  seedPictureOffClass,
  STAFF_IDS,
} from "./fixtures/directory-pglite-staff.js";

/**
 * Phase 3 follow-up on PGlite: the login matrix of
 * each method and state.
 *
 * Earlier changes fixed login parity with `getCurrentUser` one method and one
 * state at a time, and each check found the same defect in another method
 * or another state. This file closes the class: one table of every sign-in
 * method (password, qr_card, picture_password, class_code_name) against every
 * state of the person (one school with a seat, one school with no seat, the
 * choice state, no membership for the program, only a membership at a school
 * that is not the home school, and a staff person at a school with no licence).
 *
 * For every pair, FR-5, SES-3, D35 and ACC-5 give one rule:
 * - the login result equals the value of `getCurrentUser` for the same token,
 *   user field by user field, with the audit actor role and school;
 * - when `getCurrentUser` gives null (access denied), the login is refused with
 *   a 4xx `AccountAdapterError` and writes no session row, no one-device
 *   deletion and no `auth.login` event;
 * - the session policy follows the person kind (a student: 17:00 Bangkok, 30
 *   minutes idle and one device; a staff person: 7 days and no idle timeout).
 *
 * The second half pins one atomic school choice (SES-7, ACC-5): the choice and
 * its `auth.school_chosen` event stand together or both fail, a sign-out that
 * runs at the same moment never leaves an event for a missing session, and the
 * event role equals the role that `getCurrentUser` reports, also with no program.
 *
 * Audit writer contract of the choice rows: `deps.audit.record(event)`
 * stays the only writer of an audit row (SEC-4). The adapter passes the port of the
 * open transaction as the second argument. A writer joins only when that port holds
 * the member `appendAuditEvent(entry)`; the rig then writes the row into the PGlite
 * table `directory_audit_events` on the same transaction, so a rollback or a commit
 * failure really removes it. A writer that cannot join keeps its event at once,
 * whatever the outcome, which is the earlier defect. An earlier rig counted any defined
 * handle as joined; the rig no longer does.
 *
 * Each row runs the real adapter over the real SQL of the port.
 */

const PASSWORD = "correct-horse-battery";
const PICTURES = [1, 2, 3];

type Method = "password" | "qr_card" | "picture_password" | "class_code_name";
const METHODS: Method[] = ["password", "qr_card", "picture_password", "class_code_name"];

/** One person of the matrix. */
interface Person {
  id: string;
  username: string;
}

/** A student with a live membership at the home school A and a seat: the control state. */
const SEAT: Person = { id: "pg_person_a_1", username: "bluetiger47" };
/** A student with a live membership at the home school A and no seat. */
const NOSEAT: Person = { id: "pg_m7_noseat", username: "pgm7noseat" };
/**
 * A student with home school A, a science membership at A and a reading
 * membership with a seat at B: the choice state (D35). The two STUDENT rows break
 * MEM-5, which the PGlite schema does not hold (see tech-debt).
 */
const CHOICE: Person = { id: "pg_m7_choice", username: "m7choice" };
/** A student of school A whose only live membership names the program science. */
const NOMEM: Person = { id: "pg_m7_nomem", username: "m7nomem" };
/** A student with home school A whose only live membership, with a seat, is at school B. */
const NONHOME: Person = { id: "pg_m7_nonhome", username: "m7nonhome" };

/** A staff person with a science membership only (no membership for reading). */
const SCIENCE_ADMIN: Person = { id: "pg_m7_sciadmin", username: "m7-sciadmin@school-a.example" };
/** A staff person with home school A whose only ADMIN membership is at school B. */
const NONHOME_ADMIN: Person = { id: "pg_m7_adminnh", username: "m7-adminnh@school-a.example" };

const STAFF_USERNAMES = {
  adminA: "admin-a@school-a.example",
  teacherAB: "teacher-ab@school-a.example",
  teacherAAdminB: "staff-a3@school-a.example",
} as const;

/** The end of the school day of PGLITE_NOW: 17:00 Bangkok (SES-3). */
const SCHOOL_DAY_END_ISO = "2026-12-10T10:00:00.000Z";
/** The staff session lifetime of seven days (SES-4). */
const STAFF_EXPIRY_ISO = new Date(PGLITE_NOW.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

/** The membership role of teacherAAdminB in each school. */
const ROLE_OF_SCHOOL: Record<string, string> = {
  [PGLITE_SCHOOL_A]: "TEACHER",
  [PGLITE_SCHOOL_B]: "ADMIN",
};

/** One audit event as the adapter hands it to its audit writer. */
interface RecordedAudit {
  action: string;
  actorPersonId?: string | null;
  actorRole?: string | null;
  schoolId?: string | null;
  targetId?: string | null;
}

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** The QR card token of a person. */
function qrTokenOf(person: Person): string {
  return `m7-qr-card-${person.id}`;
}

describe("login equals getCurrentUser for every method and state, and one atomic school choice", () => {
  let h: DirectoryPglite;
  let events: RecordedAudit[];
  let classId: string;

  /** Rig switches that the choice rows set after the sign-in. */
  let failChosenAudit: boolean;
  let failCommit: boolean;

  type Port = ReturnType<typeof createDirectoryPort>;
  type Adapter = ReturnType<typeof createAccountAdapter>;
  type LoginRequest = Parameters<Adapter["login"]>[0];

  /** Wraps `transaction` so a commit failure can follow the write and the audit call. */
  function failingCommitPort(port: Port): Port {
    return {
      ...port,
      transaction: async (run) =>
        port.transaction(async (inner) => {
          const value = await run(inner);
          if (failCommit) throw new Error("injected commit failure");
          return value;
        }),
    };
  }

  /** Builds the adapter over the real port. A wrapper can replace members of the port. */
  function adapterOf(wrap?: (port: Port) => Port): Adapter {
    const staged = failingCommitPort(createDirectoryPort({ db: h.portDb }));
    return createAccountAdapter({
      store: "directory",
      port: wrap ? wrap(staged) : staged,
      production: true,
      now: () => PGLITE_NOW,
      rateLimit: {
        consume: async () => ({ allowed: true, remaining: 4, retry_after_seconds: null }),
        recordFailure: async () => undefined,
      },
      audit: {
        record: async (event: RecordedAudit, handle?: unknown) => {
          if (failChosenAudit && event.action === "auth.school_chosen") {
            throw new Error("injected audit failure");
          }
          const joined = event.action === "auth.school_chosen" ? joinedAuditHandle(handle) : null;
          // A real writer writes the row on the transaction of the handle.
          if (joined) await joined.appendAuditEvent(auditEntryOf(event));
          else events.push(event);
        },
      },
    });
  }

  /** The login request of one method for one person and one program. */
  function requestOf(method: Method, person: Person, program: string): LoginRequest {
    const common = { program, ip: "203.0.113.9", userAgent: "pglite" };
    switch (method) {
      case "password":
        return { username: person.username, password: PASSWORD, ...common } as LoginRequest;
      case "qr_card":
        return { method, token: qrTokenOf(person), ...common } as LoginRequest;
      case "picture_password":
        return {
          method,
          classCode: PICTURE_CLASS_CODE,
          studentId: person.id,
          pictures: PICTURES,
          ...common,
        } as LoginRequest;
      case "class_code_name":
        // The class code and name method works only in a class with the picture password off.
        return { method, classCode: PICTURE_OFF_CLASS_CODE, studentId: person.id, ...common } as LoginRequest;
    }
  }

  /** Reads getCurrentUser of a token the way the page of the method does. */
  function readCurrent(adapter: Adapter, token: string, method: Method, program: string) {
    return adapter.getCurrentUser({
      token,
      program,
      ...(method === "class_code_name" ? { page: { allowCodeOnly: true, classId } } : {}),
    });
  }

  /** Runs one login and returns the result or the error. */
  async function attempt(adapter: Adapter, request: LoginRequest) {
    try {
      return { login: await adapter.login(request), error: null as unknown };
    } catch (error) {
      return { login: null, error };
    }
  }

  /** The session rows of a person. */
  async function sessionsOf(personId: string) {
    return h.db.select().from(directorySessions).where(eq(directorySessions.personId, personId));
  }

  /** Reads the session row of a token. */
  async function sessionRow(token: string) {
    const rows = await h.db
      .select()
      .from(directorySessions)
      .where(eq(directorySessions.tokenHash, sha256(token)));
    return rows[0] ?? null;
  }

  /** Writes a live session row that stands for an earlier sign-in on another device. */
  async function seedEarlierDevice(personId: string): Promise<string> {
    const token = `m7-earlier-device-${personId}`;
    await h.db.insert(directorySessions).values({
      id: `m7-earlier-${personId}`,
      tokenHash: sha256(token),
      personId,
      expiresAt: new Date(PGLITE_NOW.getTime() + 60 * 60 * 1000),
      authStrength: "full",
      idleTimeoutSeconds: null,
      originProgram: "reading",
      activeSchoolId: PGLITE_SCHOOL_A,
    });
    return token;
  }

  /** The auth.login events. */
  function loginEvents() {
    return events.filter((event) => event.action === "auth.login");
  }

  /** The auth.school_chosen events. */
  async function chosenEvents(): Promise<RecordedAudit[]> {
    return [
      ...events.filter((event) => event.action === "auth.school_chosen"),
      ...(await committedAuditRows(h.db, "auth.school_chosen")),
    ];
  }

  /** Inserts a person with a credential and the given memberships. */
  async function insertPerson(
    person: Person,
    homeSchoolId: string,
    memberships: Array<{
      schoolId: string;
      role: "STUDENT" | "TEACHER" | "ADMIN";
      program: "reading" | "science" | null;
    }>,
    passwordHash: string,
  ) {
    await h.db.insert(directoryPeople).values({
      id: person.id,
      username: person.username,
      displayUsername: person.username,
      name: `Person ${person.id}`,
      email: memberships[0]?.role === "STUDENT" ? null : person.username,
      schoolId: homeSchoolId,
      status: "active",
    });
    for (const membership of memberships) {
      await h.db.insert(directoryMemberships).values({
        personId: person.id,
        schoolId: membership.schoolId,
        program: membership.program,
        role: membership.role,
        startsOn: membership.role === "STUDENT" ? "2026-05-04" : "2026-01-05",
        endsOn: null,
      });
    }
    await h.db.insert(directoryCredentials).values({
      personId: person.id,
      provider: "credential",
      passwordHash,
    });
  }

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);
    const picturesHash = await hashPassword(PICTURES.join("-"));
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    for (const personId of [STAFF_IDS.adminA, STAFF_IDS.teacherAB, STAFF_IDS.teacherAAdminB]) {
      await h.db.insert(directoryCredentials).values({ personId, provider: "credential", passwordHash });
    }

    // A one-school student with a live membership and no seat.
    await insertStudentWithMembership(h.db, NOSEAT.id, PGLITE_SCHOOL_A);
    await h.db.insert(directoryCredentials).values({
      personId: NOSEAT.id,
      provider: "credential",
      passwordHash,
    });
    // A student whose only membership names the program science.
    await insertPerson(
      NOMEM,
      PGLITE_SCHOOL_A,
      [{ schoolId: PGLITE_SCHOOL_A, role: "STUDENT", program: "science" }],
      passwordHash,
    );
    // The choice state: science at A, reading with a seat at B.
    await insertPerson(
      CHOICE,
      PGLITE_SCHOOL_A,
      [
        { schoolId: PGLITE_SCHOOL_A, role: "STUDENT", program: "science" },
        { schoolId: PGLITE_SCHOOL_B, role: "STUDENT", program: "reading" },
      ],
      passwordHash,
    );
    // Home school A, the only membership is at school B.
    await insertPerson(
      NONHOME,
      PGLITE_SCHOOL_A,
      [{ schoolId: PGLITE_SCHOOL_B, role: "STUDENT", program: null }],
      passwordHash,
    );
    const licenceB = await licenceOfSchool(h.db, PGLITE_SCHOOL_B);
    for (const person of [CHOICE, NONHOME]) {
      await h.db.insert(directoryLicenceSeats).values({
        schoolId: PGLITE_SCHOOL_B,
        licenceId: licenceB.id,
        personId: person.id,
        subject: "english",
        termKey: "2026-T2",
        assignedAt: new Date("2026-07-01T09:00:00+07:00"),
      });
    }

    // Staff: a science-only ADMIN of A and an ADMIN whose only school is B.
    await insertPerson(
      SCIENCE_ADMIN,
      PGLITE_SCHOOL_A,
      [{ schoolId: PGLITE_SCHOOL_A, role: "ADMIN", program: "science" }],
      passwordHash,
    );
    await insertPerson(
      NONHOME_ADMIN,
      PGLITE_SCHOOL_A,
      [{ schoolId: PGLITE_SCHOOL_B, role: "ADMIN", program: null }],
      passwordHash,
    );

    // One picture class of school A holds every student of the matrix.
    const students = [SEAT, NOSEAT, CHOICE, NOMEM, NONHOME];
    await seedPictureClass(
      h.db,
      students.map((student) => ({ studentId: student.id, pictureHash: picturesHash, lockedUntil: null })),
    );
    for (const student of students) {
      await h.db
        .update(directoryStudentCredentials)
        .set({ cardTokenHash: sha256(qrTokenOf(student)) })
        .where(eq(directoryStudentCredentials.personId, student.id));
    }
    const [classRow] = await h.db
      .select({ id: directoryClasses.id })
      .from(directoryClasses)
      .where(eq(directoryClasses.classCode, PICTURE_CLASS_CODE));
    await h.db.insert(directoryClassLoginSessions).values({
      schoolId: PGLITE_SCHOOL_A,
      classId: classRow.id,
      teacherId: STAFF_IDS.teacherAAdminB,
      codeHash: sha256("m7-class-code"),
      expiresAt: new Date("2026-12-11T00:00:00Z"),
    });
    // A second class of school A has the picture password off and the same students.
    // The class code and name rows run in it; `classId` is the id of that class.
    const off = await seedPictureOffClass(
      h.db,
      students.map((student) => student.id),
      sha256("m7-class-code-picture-off"),
    );
    classId = off.classId;
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  beforeEach(async () => {
    events = [];
    failChosenAudit = false;
    failCommit = false;
    await h.db.delete(directorySessions);
    await h.db.delete(directoryAuditEvents);
  });

  describe("student sign-in: every method against every state of the person", () => {
    /** The states in which getCurrentUser returns a user (a chosen school or the choice state). */
    const ALLOWED_STATES = [
      { label: "one school with a seat", person: SEAT },
      { label: "the choice state (memberships at two schools)", person: CHOICE },
      { label: "no membership for the program", person: NOMEM },
      { label: "only a membership at a school that is not the home school", person: NONHOME },
    ];

    describe.each(ALLOWED_STATES)("$label", ({ person }) => {
      it.each(METHODS)(
        "D35 / FR-5: %s login equals getCurrentUser for the same token, user field by user field, and the audit event names the same role and school",
        async (method) => {
          const adapter = adapterOf();

          const { login, error } = await attempt(adapter, requestOf(method, person, "reading"));
          expect(error, "a state with a user in getCurrentUser must allow the login").toBeNull();
          if (!login) return;

          const current = await readCurrent(adapter, login.token, method, "reading");
          expect(current, "getCurrentUser gives a user for the token of the login").not.toBeNull();
          expect(current).toEqual(login.user);
          expect(login.schoolChoiceRequired).toBe(login.user.schoolChoiceRequired);

          const audited = loginEvents();
          expect(audited).toHaveLength(1);
          expect({ actorRole: audited[0]?.actorRole, schoolId: audited[0]?.schoolId }).toEqual({
            actorRole: login.user.role,
            schoolId: login.user.schoolId,
          });
        },
        30_000,
      );

      it.each(METHODS)(
        "SES-3: %s login follows the student policy: the end of 17:00 Bangkok, 30 minutes idle, and one device",
        async (method) => {
          const adapter = adapterOf();
          const earlier = await seedEarlierDevice(person.id);

          const { login, error } = await attempt(adapter, requestOf(method, person, "reading"));
          expect(error).toBeNull();
          if (!login) return;

          const row = await sessionRow(login.token);
          expect({
            expiresAt: row?.expiresAt.toISOString(),
            idleTimeoutSeconds: row?.idleTimeoutSeconds,
          }).toEqual({ expiresAt: SCHOOL_DAY_END_ISO, idleTimeoutSeconds: 1800 });
          expect(await sessionRow(earlier)).toBeNull();
          expect(await sessionsOf(person.id)).toHaveLength(1);
        },
        30_000,
      );
    });

    describe("one school with no seat (access denied)", () => {
      it("reference: a session for the student at school A reads null in getCurrentUser (the state that a login must not report)", async () => {
        const adapter = adapterOf();
        const token = "m7-reference-noseat-token";
        await h.db.insert(directorySessions).values({
          id: "m7-reference-noseat",
          tokenHash: sha256(token),
          personId: NOSEAT.id,
          expiresAt: new Date(PGLITE_NOW.getTime() + 60 * 60 * 1000),
          authStrength: "full",
          idleTimeoutSeconds: 1800,
          originProgram: "reading",
          activeSchoolId: PGLITE_SCHOOL_A,
        });

        expect(await adapter.getCurrentUser({ token, program: "reading" })).toBeNull();
      });

      it.each(METHODS)(
        "%s login is refused with a 4xx and writes no session row, no one-device deletion and no auth.login event",
        async (method) => {
          const adapter = adapterOf();
          const earlier = await seedEarlierDevice(NOSEAT.id);

          const { login, error } = await attempt(adapter, requestOf(method, NOSEAT, "reading"));

          expect(login, "getCurrentUser gives null for this person, so the login must refuse").toBeNull();
          expect(error).toBeInstanceOf(AccountAdapterError);
          expect((error as AccountAdapterError).statusCode).toBeGreaterThanOrEqual(400);
          expect((error as AccountAdapterError).statusCode).toBeLessThan(500);
          expect(await sessionRow(earlier), "a refused login deletes no other session").not.toBeNull();
          expect(await sessionsOf(NOSEAT.id)).toHaveLength(1);
          expect(loginEvents()).toEqual([]);
        },
        30_000,
      );
    });
  });

  describe("class code login: the user holds the class id of the session", () => {
    it.each([
      { label: "one school with a seat", person: SEAT },
      { label: "the choice state", person: CHOICE },
      { label: "no membership for the program", person: NOMEM },
    ])(
      "class_code_name login of $label reports the classId that getCurrentUser reports",
      async ({ person }) => {
        const adapter = adapterOf();

        const { login, error } = await attempt(adapter, requestOf("class_code_name", person, "reading"));
        expect(error).toBeNull();
        if (!login) return;

        const current = await readCurrent(adapter, login.token, "class_code_name", "reading");
        expect(current).toMatchObject({ classId });
        expect(login.user).toMatchObject({ classId });
        const row = await sessionRow(login.token);
        expect(row?.classId).toBe(classId);
      },
      30_000,
    );
  });

  describe("staff password sign-in: every state of the person", () => {
    const STAFF_ALLOWED = [
      { label: "one school with a licence", username: STAFF_USERNAMES.adminA, personId: STAFF_IDS.adminA },
      { label: "the choice state (two schools)", username: STAFF_USERNAMES.teacherAB, personId: STAFF_IDS.teacherAB },
      { label: "no membership for the program", username: SCIENCE_ADMIN.username, personId: SCIENCE_ADMIN.id },
      {
        label: "only a membership at a school that is not the home school",
        username: NONHOME_ADMIN.username,
        personId: NONHOME_ADMIN.id,
      },
    ];

    describe.each(STAFF_ALLOWED)("$label", ({ username, personId }) => {
      it("D35: login equals getCurrentUser for the same token and the audit event names the same role and school", async () => {
        const adapter = adapterOf();

        const login = await adapter.login(requestOf("password", { id: personId, username }, "reading"));
        const current = await readCurrent(adapter, login.token, "password", "reading");

        expect(current).toEqual(login.user);
        const audited = loginEvents();
        expect(audited).toHaveLength(1);
        expect({ actorRole: audited[0]?.actorRole, schoolId: audited[0]?.schoolId }).toEqual({
          actorRole: login.user.role,
          schoolId: login.user.schoolId,
        });
      }, 30_000);

      it("SES-4: login follows the staff policy: seven days, no idle timeout, and the earlier session stays", async () => {
        const adapter = adapterOf();
        const earlier = await seedEarlierDevice(personId);

        const login = await adapter.login(requestOf("password", { id: personId, username }, "reading"));

        const row = await sessionRow(login.token);
        expect({
          expiresAt: row?.expiresAt.toISOString(),
          idleTimeoutSeconds: row?.idleTimeoutSeconds,
        }).toEqual({ expiresAt: STAFF_EXPIRY_ISO, idleTimeoutSeconds: null });
        expect(await sessionRow(earlier)).not.toBeNull();
        expect(await sessionsOf(personId)).toHaveLength(2);
      }, 30_000);
    });

    describe("a school with no licence for the program (access denied)", () => {
      it("reference: a session of an ADMIN of school A for the program science reads null in getCurrentUser", async () => {
        const adapter = adapterOf();
        const token = "m7-reference-unlicensed-token";
        await h.db.insert(directorySessions).values({
          id: "m7-reference-unlicensed",
          tokenHash: sha256(token),
          personId: STAFF_IDS.adminA,
          expiresAt: new Date(PGLITE_NOW.getTime() + 60 * 60 * 1000),
          authStrength: "full",
          idleTimeoutSeconds: null,
          originProgram: "science",
          activeSchoolId: PGLITE_SCHOOL_A,
        });

        expect(await adapter.getCurrentUser({ token, program: "science" })).toBeNull();
      });

      it("an ADMIN of school A signs in to science (no licence): the login is refused with a 4xx and writes no session row, no deletion and no auth.login event", async () => {
        const adapter = adapterOf();
        const earlier = await seedEarlierDevice(STAFF_IDS.adminA);

        const { login, error } = await attempt(
          adapter,
          requestOf("password", { id: STAFF_IDS.adminA, username: STAFF_USERNAMES.adminA }, "science"),
        );

        expect(login, "getCurrentUser gives null for this person, so the login must refuse").toBeNull();
        expect(error).toBeInstanceOf(AccountAdapterError);
        expect((error as AccountAdapterError).statusCode).toBeGreaterThanOrEqual(400);
        expect((error as AccountAdapterError).statusCode).toBeLessThan(500);
        expect(await sessionRow(earlier)).not.toBeNull();
        expect(await sessionsOf(STAFF_IDS.adminA)).toHaveLength(1);
        expect(loginEvents()).toEqual([]);
      }, 30_000);
    });
  });

  describe("one atomic school choice (SES-7, ACC-5)", () => {
    /** Signs teacherAAdminB in (TEACHER of A, ADMIN of B: the choice state) and returns the token. */
    async function openChoice(adapter: Adapter): Promise<string> {
      const login = await adapter.login(
        requestOf("password", { id: STAFF_IDS.teacherAAdminB, username: STAFF_USERNAMES.teacherAAdminB }, "reading"),
      );
      expect(login.schoolChoiceRequired).toBe(true);
      events = [];
      return login.token;
    }

    const SCHOOLS = [
      { label: "A", schoolId: PGLITE_SCHOOL_A, role: "TEACHER" },
      { label: "B", schoolId: PGLITE_SCHOOL_B, role: "ADMIN" },
    ];

    describe.each(SCHOOLS)("school $label", ({ schoolId, role }) => {
      it("an audit writer that throws leaves the active school unchanged and no event, and the next choice works (positive arm)", async () => {
        const adapter = adapterOf();
        const token = await openChoice(adapter);

        failChosenAudit = true;
        let error: unknown = null;
        try {
          await adapter.session.chooseSchool({ token, program: "reading", schoolId });
        } catch (caught) {
          error = caught;
        }

        expect(error, "a choice whose audit failed must not report success").not.toBeNull();
        expect((await sessionRow(token))?.activeSchoolId).toBeNull();
        expect(await chosenEvents()).toEqual([]);
        expect(await adapter.getCurrentUser({ token, program: "reading" })).toMatchObject({
          role: null,
          schoolId: null,
          schoolChoiceRequired: true,
        });

        failChosenAudit = false;
        await adapter.session.chooseSchool({ token, program: "reading", schoolId });
        expect((await sessionRow(token))?.activeSchoolId).toBe(schoolId);
        expect((await chosenEvents()).map((event) => [event.schoolId, event.actorRole])).toEqual([[schoolId, role]]);
      }, 30_000);

      it("a commit failure after the write and the audit call leaves the active school unchanged and no event", async () => {
        const adapter = adapterOf();
        const token = await openChoice(adapter);

        failCommit = true;
        let error: unknown = null;
        try {
          await adapter.session.chooseSchool({ token, program: "reading", schoolId });
        } catch (caught) {
          error = caught;
        }

        expect(error, "a choice that did not commit must not report success").not.toBeNull();
        expect((await sessionRow(token))?.activeSchoolId).toBeNull();
        expect(await chosenEvents(), "an event without its change is a false audit row").toEqual([]);
      }, 30_000);

      it("a sign-out between the validation and the transaction refuses the choice with a 4xx, with no event, and without a second validation", async () => {
        let validations = 0;
        const adapter = adapterOf((port) => ({
          ...port,
          validateSession: async (request) => {
            validations += 1;
            const validation = await port.validateSession(request);
            await h.db.delete(directorySessions).where(eq(directorySessions.tokenHash, request.tokenHash));
            return validation;
          },
        }));
        const token = await openChoice(adapter);
        validations = 0;

        let error: unknown = null;
        try {
          await adapter.session.chooseSchool({ token, program: "reading", schoolId });
        } catch (caught) {
          error = caught;
        }

        expect(validations).toBe(1);
        expect(error, "the session no longer exists, so the choice must refuse").toBeInstanceOf(AccountAdapterError);
        expect((error as AccountAdapterError).statusCode).toBeGreaterThanOrEqual(400);
        expect((error as AccountAdapterError).statusCode).toBeLessThan(500);
        expect(await sessionRow(token)).toBeNull();
        expect(await chosenEvents(), "an event for a session that no longer exists is false").toEqual([]);
      }, 30_000);

      it.each(["choice first", "sign-out first"])(
        "a sign-out and a choice at the same moment (%s) leave the choice with its event, or no choice and no event, and never an event for a refused choice",
        async (order) => {
          const adapter = adapterOf();
          const token = await openChoice(adapter);

          const result: { ok: boolean; error: unknown } = { ok: false, error: null };
          const choose = async () => {
            try {
              await adapter.session.chooseSchool({ token, program: "reading", schoolId });
              result.ok = true;
            } catch (error) {
              result.error = error;
            }
          };
          const signOut = async () => {
            await adapter.logout({ token });
          };
          await Promise.all(order === "choice first" ? [choose(), signOut()] : [signOut(), choose()]);

          expect(await sessionRow(token), "the sign-out always ends the session").toBeNull();
          if (result.ok) {
            expect((await chosenEvents()).map((event) => [event.schoolId, event.actorRole])).toEqual([[schoolId, role]]);
          } else {
            expect(result.error).toBeInstanceOf(AccountAdapterError);
            expect(await chosenEvents()).toEqual([]);
          }
        },
        30_000,
      );

      it("a choice with no program records the actor role that getCurrentUser reports", async () => {
        const adapter = adapterOf();
        const token = await openChoice(adapter);

        await adapter.session.chooseSchool({ token, schoolId });

        const current = await adapter.getCurrentUser({ token, program: "reading" });
        expect(current).toMatchObject({ role, schoolId, schoolChoiceRequired: false });
        const chosen = await chosenEvents();
        expect(chosen).toHaveLength(1);
        expect({ schoolId: chosen[0]?.schoolId, actorRole: chosen[0]?.actorRole }).toEqual({
          schoolId,
          actorRole: current?.role,
        });
      }, 30_000);
    });

    it("positive arm: a school choice with a program records the role of its school and the session agrees", async () => {
      const adapter = adapterOf();
      const token = await openChoice(adapter);

      await adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_B });

      expect((await sessionRow(token))?.activeSchoolId).toBe(PGLITE_SCHOOL_B);
      expect((await chosenEvents()).map((event) => [event.schoolId, event.actorRole])).toEqual([
        [PGLITE_SCHOOL_B, ROLE_OF_SCHOOL[PGLITE_SCHOOL_B]],
      ]);
    }, 30_000);
  });
});
