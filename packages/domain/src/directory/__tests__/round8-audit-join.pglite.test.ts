import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { AccountAdapterError, createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import {
  directoryAuditEvents,
  directoryClassLoginSessions,
  directoryClassMembers,
  directoryClasses,
  directoryCredentials,
  directoryLicenceSeats,
  directoryMemberships,
  directoryPeople,
  directorySessions,
} from "@reading-advantage/db/directory/schema";
import { createDirectoryPort } from "../port.js";
import {
  createDirectoryPglite,
  PGLITE_NOW,
  PGLITE_SCHOOL_A,
  PGLITE_SCHOOL_B,
  seedDirectorySchools,
  type DirectoryPglite,
} from "./fixtures/directory-pglite.js";
import {
  licenceOfSchool,
  PICTURE_CLASS_CODE,
  seedDirectoryStaff,
  seedPictureClass,
  STAFF_IDS,
} from "./fixtures/directory-pglite-staff.js";
import { auditEntryOf, committedAuditRows, joinedAuditHandle, type ReadAudit } from "./fixtures/audit-join.js";

/**
 * Phase 3 follow-up on PGlite: the audit row and the
 * school write.
 *
 * Audit contract that these rows pin (SEC-4, ACC-5):
 * - `deps.audit.record(event, handle)` is the only writer of an audit row.
 * - `chooseSchool` passes the port of the open transaction as `handle`.
 * - That port has the member `appendAuditEvent(entry)`. The entry holds `action`,
 *   `actorPersonId`, `actorStaffId`, `targetType`, `targetId`, `schoolId` and an
 *   optional `reason` and `metadata`. The member inserts one row into
 *   `directory_audit_events` on the same transaction as the school write.
 * - The writer of these rows calls that member, so a rollback or a commit failure
 *   removes the row. A handle with no member cannot join, and the writer then
 *   keeps its event whatever the outcome (the earlier defect).
 *
 * Other rows:
 * - `chooseSchool` refuses an empty or blank program with a 4xx and writes
 *   nothing. Only an absent program falls back on the origin program.
 * - Every branch of the class code login applies the access check of
 *   `getCurrentUser`. A denied login is a 4xx with no session row and no event.
 * - `chooseSchool` refuses a code_only session with a 4xx and writes nothing,
 *   because a code_only session keeps the school of its class (ACC-5).
 *
 * Each row runs the real adapter over the real SQL of the port.
 */

const PASSWORD = "correct-horse-battery";

/** One person of the file. */
interface Person {
  id: string;
  username: string;
}

/** A student with home school A: science at A, reading with a seat at B (the choice state, D35). */
const CHOICE: Person = { id: "pg_m8_choice", username: "m8choice" };
/** A student with home school A whose only membership, with a seat, is at school B. */
const NONHOME: Person = { id: "pg_m8_nonhome", username: "m8nonhome" };
/** A student with a live STUDENT membership and an english seat at A and a student row in the class of A. */
const STAFFCLASS: Person = { id: "pg_m8_staffclass", username: "m8-staffclass" };
/** The staff person with TEACHER at A and ADMIN at B: the choice state by password. */
const TEACHER_A_ADMIN_B: Person = { id: STAFF_IDS.teacherAAdminB, username: "staff-a3@school-a.example" };

/** The membership role of teacherAAdminB in each school. */
const ROLE_OF_SCHOOL: Record<string, string> = {
  [PGLITE_SCHOOL_A]: "TEACHER",
  [PGLITE_SCHOOL_B]: "ADMIN",
};

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

describe("the school choice audit is a real write inside the port transaction; program, class code and code_only refusals", () => {
  let h: DirectoryPglite;
  let classId: string;
  /** Events of a writer that cannot join the transaction, and every non-choice event. */
  let events: ReadAudit[];
  /** The handles that the adapter gave to the writer for `auth.school_chosen`. */
  let chosenHandles: unknown[];
  /** The rig mode of the writer for `auth.school_chosen`. */
  let writerMode: "write" | "write-then-throw";
  let failCommit: boolean;

  type Port = ReturnType<typeof createDirectoryPort>;
  type Adapter = ReturnType<typeof createAccountAdapter>;
  type LoginRequest = Parameters<Adapter["login"]>[0];

  /** Builds the adapter over the real port. The audit writer is a real writer. */
  function adapterOf(): Adapter {
    const base: Port = createDirectoryPort({ db: h.portDb });
    const port: Port = {
      ...base,
      transaction: async (run) =>
        base.transaction(async (inner) => {
          const value = await run(inner);
          if (failCommit) throw new Error("injected commit failure");
          return value;
        }),
    };
    return createAccountAdapter({
      store: "directory",
      port,
      production: true,
      now: () => PGLITE_NOW,
      rateLimit: {
        consume: async () => ({ allowed: true, remaining: 4, retry_after_seconds: null }),
        recordFailure: async () => undefined,
      },
      audit: {
        record: async (event: ReadAudit & { actorStaffId?: string | null }, handle?: unknown) => {
          if (event.action !== "auth.school_chosen") {
            events.push(event);
            return;
          }
          chosenHandles.push(handle);
          const joined = joinedAuditHandle(handle);
          // A real writer writes the row on the transaction of the handle. With no
          // member to join it keeps its event at once, outside the transaction.
          if (joined) await joined.appendAuditEvent(auditEntryOf(event));
          else events.push(event);
          if (writerMode === "write-then-throw") throw new Error("injected failure after the audit write");
        },
      },
    });
  }

  /** The login request of the password method. */
  function passwordRequest(person: Person, program: string): LoginRequest {
    return {
      username: person.username,
      password: PASSWORD,
      program,
      ip: "203.0.113.9",
      userAgent: "pglite",
    } as LoginRequest;
  }

  /** The login request of the class code method. */
  function classCodeRequest(person: Person, program: string): LoginRequest {
    return {
      method: "class_code_name",
      classCode: PICTURE_CLASS_CODE,
      studentId: person.id,
      program,
      ip: "203.0.113.9",
      userAgent: "pglite",
    } as LoginRequest;
  }

  /** Runs one call and returns its result or its error. */
  async function attempt<T>(run: () => Promise<T>): Promise<{ value: T | null; error: unknown }> {
    try {
      return { value: await run(), error: null };
    } catch (error) {
      return { value: null, error };
    }
  }

  /** Asserts a 4xx `AccountAdapterError`. */
  function expectClientError(error: unknown, why: string) {
    expect(error, why).toBeInstanceOf(AccountAdapterError);
    expect((error as AccountAdapterError).statusCode).toBeGreaterThanOrEqual(400);
    expect((error as AccountAdapterError).statusCode).toBeLessThan(500);
  }

  /** Reads the session row of a token. */
  async function sessionRow(token: string) {
    const rows = await h.db
      .select()
      .from(directorySessions)
      .where(eq(directorySessions.tokenHash, sha256(token)));
    return rows[0] ?? null;
  }

  /** The session rows of a person. */
  async function sessionsOf(personId: string) {
    return h.db.select().from(directorySessions).where(eq(directorySessions.personId, personId));
  }

  /** The `auth.school_chosen` events: committed rows and events of a writer that could not join. */
  async function chosenEvents(): Promise<ReadAudit[]> {
    return [
      ...events.filter((event) => event.action === "auth.school_chosen"),
      ...(await committedAuditRows(h.db, "auth.school_chosen")),
    ];
  }

  /** The `auth.login` events. */
  function loginEvents() {
    return events.filter((event) => event.action === "auth.login");
  }

  /** Signs teacherAAdminB in (TEACHER of A, ADMIN of B: the choice state) and returns the token. */
  async function openChoice(adapter: Adapter): Promise<string> {
    const login = await adapter.login(passwordRequest(TEACHER_A_ADMIN_B, "reading"));
    expect(login.schoolChoiceRequired).toBe(true);
    events = [];
    chosenHandles = [];
    return login.token;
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
      email: null,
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
    const picturesHash = await hashPassword("1-2-3");
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    await h.db.insert(directoryCredentials).values({
      personId: TEACHER_A_ADMIN_B.id,
      provider: "credential",
      passwordHash,
    });

    await insertPerson(
      CHOICE,
      PGLITE_SCHOOL_A,
      [
        { schoolId: PGLITE_SCHOOL_A, role: "STUDENT", program: "science" },
        { schoolId: PGLITE_SCHOOL_B, role: "STUDENT", program: "reading" },
      ],
      passwordHash,
    );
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
    await seedPictureClass(
      h.db,
      [CHOICE, NONHOME].map((student) => ({
        studentId: student.id,
        pictureHash: picturesHash,
        lockedUntil: null,
      })),
    );
    const [classRow] = await h.db
      .select({ id: directoryClasses.id })
      .from(directoryClasses)
      .where(eq(directoryClasses.classCode, PICTURE_CLASS_CODE));
    classId = classRow.id;
    // The rows of this file sign in by class code and name only, so the class has the picture password off.
    await h.db.update(directoryClasses).set({ picturePasswordEnabled: false }).where(eq(directoryClasses.id, classId));
    await h.db.insert(directoryClassLoginSessions).values({
      schoolId: PGLITE_SCHOOL_A,
      classId,
      teacherId: STAFF_IDS.teacherAAdminB,
      codeHash: sha256("m8-class-code"),
      expiresAt: new Date("2026-12-11T00:00:00Z"),
    });

    // a student with a live STUDENT membership and an english seat at A and a student row in
    // the class of A. A class code sign-in needs a live STUDENT membership (Phase 4 task 4.0). The seat
    // keeps the reading access check open; no licence of science exists at A, so science stays refused.
    await insertPerson(
      STAFFCLASS,
      PGLITE_SCHOOL_A,
      [{ schoolId: PGLITE_SCHOOL_A, role: "STUDENT", program: null }],
      passwordHash,
    );
    const licenceA = await licenceOfSchool(h.db, PGLITE_SCHOOL_A);
    await h.db.insert(directoryLicenceSeats).values({
      schoolId: PGLITE_SCHOOL_A,
      licenceId: licenceA.id,
      personId: STAFFCLASS.id,
      subject: "english",
      termKey: "2026-T2",
      assignedAt: new Date("2026-07-01T09:00:00+07:00"),
    });
    await h.db.insert(directoryClassMembers).values({
      classId,
      personId: STAFFCLASS.id,
      schoolId: PGLITE_SCHOOL_A,
      role: "student",
      joinedOn: "2026-01-01",
    });
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  beforeEach(async () => {
    events = [];
    chosenHandles = [];
    writerMode = "write";
    failCommit = false;
    await h.db.delete(directorySessions);
    await h.db.delete(directoryAuditEvents);
  });

  describe("the audit row is a real write inside the port transaction", () => {
    const SCHOOLS = [
      { label: "A", schoolId: PGLITE_SCHOOL_A },
      { label: "B", schoolId: PGLITE_SCHOOL_B },
    ];

    describe.each(SCHOOLS)("school $label", ({ schoolId }) => {
      const role = ROLE_OF_SCHOOL[schoolId];

      it("the handle that chooseSchool gives to the audit writer holds appendAuditEvent, so a writer can join the transaction", async () => {
        const adapter = adapterOf();
        const token = await openChoice(adapter);

        await adapter.session.chooseSchool({ token, program: "reading", schoolId });

        expect(chosenHandles, "the writer is called once for the choice").toHaveLength(1);
        expect(typeof (chosenHandles[0] as { appendAuditEvent?: unknown } | undefined)?.appendAuditEvent).toBe(
          "function",
        );
      }, 30_000);

      it("a successful choice leaves exactly one committed audit row, written through the handle, with the actor role, the school and the session", async () => {
        const adapter = adapterOf();
        const token = await openChoice(adapter);

        await adapter.session.chooseSchool({ token, program: "reading", schoolId });

        const session = await sessionRow(token);
        expect(session?.activeSchoolId).toBe(schoolId);
        expect(await committedAuditRows(h.db, "auth.school_chosen")).toEqual([
          {
            action: "auth.school_chosen",
            actorPersonId: TEACHER_A_ADMIN_B.id,
            actorRole: role,
            schoolId,
            targetType: "session",
            targetId: session?.id,
          },
        ]);
        expect(
          events.filter((event) => event.action === "auth.school_chosen"),
          "no event is kept outside the transaction",
        ).toEqual([]);
      }, 30_000);

      it("a commit failure after the write and the audit call leaves the earlier choice and its one row, and no row of the failed choice (positive arm first)", async () => {
        const adapter = adapterOf();
        const token = await openChoice(adapter);
        const other = SCHOOLS.find((entry) => entry.schoolId !== schoolId);
        if (!other) throw new Error("two schools expected");

        // Positive arm: the first choice commits with its row.
        await adapter.session.chooseSchool({ token, program: "reading", schoolId: other.schoolId });
        expect((await chosenEvents()).map((event) => event.schoolId)).toEqual([other.schoolId]);

        failCommit = true;
        const { error } = await attempt(() =>
          adapter.session.chooseSchool({ token, program: "reading", schoolId }),
        );
        failCommit = false;

        expect(error, "a choice that did not commit must not report success").not.toBeNull();
        expect((await sessionRow(token))?.activeSchoolId, "the failed choice rolled back").toBe(other.schoolId);
        expect(
          (await chosenEvents()).map((event) => event.schoolId),
          "an audit row for the failed choice is a false row",
        ).toEqual([other.schoolId]);
      }, 30_000);

      it("a writer that appends the row and then fails leaves the active school unchanged and no row", async () => {
        const adapter = adapterOf();
        const token = await openChoice(adapter);

        writerMode = "write-then-throw";
        const { error } = await attempt(() => adapter.session.chooseSchool({ token, program: "reading", schoolId }));
        writerMode = "write";

        expect(error, "a choice whose audit failed must not report success").not.toBeNull();
        expect((await sessionRow(token))?.activeSchoolId).toBeNull();
        expect(await chosenEvents(), "the appended row is part of the rolled back transaction").toEqual([]);

        await adapter.session.chooseSchool({ token, program: "reading", schoolId });
        expect((await chosenEvents()).map((event) => [event.schoolId, event.actorRole])).toEqual([[schoolId, role]]);
      }, 30_000);
    });
  });

  describe("an empty or blank program is invalid input", () => {
    it.each([
      { label: "empty string", program: "" },
      { label: "blank string", program: "   " },
    ])("chooseSchool with a $label program is refused with a 4xx and writes no school change and no event", async ({ program }) => {
      const adapter = adapterOf();
      const token = await openChoice(adapter);

      const refused = await attempt(() => adapter.session.chooseSchool({ token, program, schoolId: PGLITE_SCHOOL_A }));

      expectClientError(refused.error, "an empty program is invalid; the request must be refused, not accepted");
      expect((await sessionRow(token))?.activeSchoolId).toBeNull();
      expect(await chosenEvents()).toEqual([]);

      // Positive arm: the same session chooses with the program omitted and the role is not null.
      await adapter.session.chooseSchool({ token, schoolId: PGLITE_SCHOOL_A });
      expect((await chosenEvents()).map((event) => [event.schoolId, event.actorRole])).toEqual([
        [PGLITE_SCHOOL_A, "TEACHER"],
      ]);
    }, 30_000);
  });

  describe("the access check applies in every branch of the class code login", () => {
    it("a student class member with no science licence at the class school is refused with a 4xx and no session row and no auth.login event; the licensed program agrees with getCurrentUser", async () => {
      // Positive arm: reading is licensed at school A. Login and getCurrentUser agree.
      const control = adapterOf();
      const allowed = await control.login(classCodeRequest(STAFFCLASS, "reading"));
      const current = await control.getCurrentUser({
        token: allowed.token,
        program: "reading",
        page: { allowCodeOnly: true, classId },
      });
      expect(current, "the licensed program gives a user").not.toBeNull();
      expect({ role: allowed.user.role, schoolId: allowed.user.schoolId }).toEqual({
        role: current?.role,
        schoolId: current?.schoolId,
      });
      await h.db.delete(directorySessions);
      events = [];

      // Reference: getCurrentUser of a science session is denied for this person (no licence at A).
      const adapter = adapterOf();
      const refused = await attempt(() => adapter.login(classCodeRequest(STAFFCLASS, "science")));

      expectClientError(
        refused.error,
        `getCurrentUser denies this person, so login must refuse; login returned ${JSON.stringify(
          refused.value && { role: refused.value.user.role, schoolId: refused.value.user.schoolId },
        )}`,
      );
      expect(await sessionsOf(STAFFCLASS.id), "a refused login writes no session row").toEqual([]);
      expect(loginEvents(), "a refused login writes no auth.login event").toEqual([]);
    }, 30_000);
  });

  describe("a code_only session keeps the school of its class (ACC-5)", () => {
    it("chooseSchool on a code_only session of the choice state is refused with a 4xx and writes no school change and no event; a full-strength session of the same person chooses (positive arm)", async () => {
      // Positive arm: the password session of CHOICE is in the choice state and may choose school B.
      const full = adapterOf();
      const password = await full.login(passwordRequest(CHOICE, "reading"));
      expect(password.schoolChoiceRequired).toBe(true);
      await full.session.chooseSchool({ token: password.token, program: "reading", schoolId: PGLITE_SCHOOL_B });
      expect((await sessionRow(password.token))?.activeSchoolId).toBe(PGLITE_SCHOOL_B);
      expect((await chosenEvents()).map((event) => [event.schoolId, event.actorRole])).toEqual([
        [PGLITE_SCHOOL_B, "STUDENT"],
      ]);
      await h.db.delete(directorySessions);
      await h.db.delete(directoryAuditEvents);
      events = [];

      const adapter = adapterOf();
      const codeOnly = await adapter.login(classCodeRequest(CHOICE, "reading"));
      expect(codeOnly.authStrength).toBe("code_only");
      expect(codeOnly.schoolChoiceRequired).toBe(true);
      const classSchool = (await sessionRow(codeOnly.token))?.activeSchoolId ?? null;
      events = [];

      const refused = await attempt(() =>
        adapter.session.chooseSchool({ token: codeOnly.token, program: "reading", schoolId: PGLITE_SCHOOL_B }),
      );

      expectClientError(refused.error, "a code_only session cannot leave the school of its class");
      expect((await sessionRow(codeOnly.token))?.activeSchoolId, "the session keeps the school of its class").toBe(
        classSchool,
      );
      expect(await chosenEvents()).toEqual([]);
    }, 30_000);

    it("a student whose only membership is at another school is not moved by chooseSchool on its class code session", async () => {
      const adapter = adapterOf();
      const codeOnly = await adapter.login(classCodeRequest(NONHOME, "reading"));
      expect(codeOnly.authStrength).toBe("code_only");
      expect(codeOnly.schoolChoiceRequired).toBe(true);
      events = [];

      const refused = await attempt(() =>
        adapter.session.chooseSchool({ token: codeOnly.token, program: "reading", schoolId: PGLITE_SCHOOL_B }),
      );
      const current = await adapter.getCurrentUser({
        token: codeOnly.token,
        program: "reading",
        page: { allowCodeOnly: true, classId },
      });

      expectClientError(refused.error, "a downstream caller must not receive school B for a class page of school A");
      expect(current).toMatchObject({ schoolChoiceRequired: true, role: null, schoolId: null });
      expect(await chosenEvents()).toEqual([]);
    }, 30_000);
  });
});
