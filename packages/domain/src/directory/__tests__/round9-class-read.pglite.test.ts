import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { AccountAdapterError, createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import { DIRECTORY_PROGRAMS } from "@reading-advantage/types/directory";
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
import { auditEntryOf, committedAuditRows, joinedAuditHandle, type ReadAudit } from "./fixtures/audit-join.js";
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

/**
 * Phase 3 follow-up on PGlite: the class read.
 *
 * Uses one membership and access decision per class sign-in.
 *
 * The race rig wraps the port and acts before the second `resolveSignIn` call of
 * a login. A login that makes one call never meets the wrapper action, so the
 * rows assert both that the class code path calls `resolveSignIn` once and that
 * the login equals `getCurrentUser`.
 *
 * `chooseSchool` accepts an unknown non-blank program such as "foo" and
 * writes `actorRole` null where `getCurrentUser` reports STUDENT. The known
 * program keys are `DIRECTORY_PROGRAMS` of `@reading-advantage/types/directory`
 * (`packages/types/src/directory/common.ts`), the same list that the port and
 * the directory schema use. An unknown program is refused with a 4xx and no write.
 *
 * Each row runs the real adapter over the real SQL of the port.
 */

const PASSWORD = "correct-horse-battery";

/** One person of the file. */
interface Person {
  id: string;
  username: string;
}

/** A student class member with a live STUDENT membership and an english seat at A (role race). */
const RACE_ROLE: Person = { id: "pg_m9_racerole", username: "m9-racerole" };
/** A student class member with a live STUDENT membership and an english seat at A and no science licence at A (access race). */
const RACE_ACCESS: Person = { id: "pg_m9_raceaccess", username: "m9-raceaccess" };
/** The staff person with TEACHER at A and ADMIN at B: the choice state by password. */
const TEACHER_A_ADMIN_B: Person = { id: STAFF_IDS.teacherAAdminB, username: "staff-a3@school-a.example" };

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

describe("one class-scoped read for the class code login; unknown program refused", () => {
  let h: DirectoryPglite;
  let classId: string;
  /** Events of a writer that cannot join the transaction, and every non-choice event. */
  let events: ReadAudit[];

  type Port = ReturnType<typeof createDirectoryPort>;
  type Adapter = ReturnType<typeof createAccountAdapter>;
  type LoginRequest = Parameters<Adapter["login"]>[0];
  type SignInRequest = Parameters<Port["resolveSignIn"]>[0];

  /**
   * Builds the adapter over the real port. The audit writer is a real writer.
   * @param onRead Acts before a numbered `resolveSignIn` call of the outer port. It runs before the second call.
   * @returns The adapter and the list of the sign-in reads that the outer port saw.
   */
  function adapterOf(onRead?: (call: number, request: SignInRequest) => Promise<void>): {
    adapter: Adapter;
    reads: SignInRequest[];
  } {
    const reads: SignInRequest[] = [];
    const base: Port = createDirectoryPort({ db: h.portDb });
    const port: Port = {
      ...base,
      resolveSignIn: async (request) => {
        reads.push(request);
        if (onRead) await onRead(reads.length, request);
        return base.resolveSignIn(request);
      },
    };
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
        record: async (event: ReadAudit & { actorStaffId?: string | null }, handle?: unknown) => {
          if (event.action !== "auth.school_chosen") {
            events.push(event);
            return;
          }
          const joined = joinedAuditHandle(handle);
          if (joined) await joined.appendAuditEvent(auditEntryOf(event));
          else events.push(event);
        },
      },
    });
    return { adapter, reads };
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

  /** The `auth.login` events. */
  function loginEvents() {
    return events.filter((event) => event.action === "auth.login");
  }

  /** The `auth.school_chosen` events: committed rows and events of a writer that could not join. */
  async function chosenEvents(): Promise<ReadAudit[]> {
    return [
      ...events.filter((event) => event.action === "auth.school_chosen"),
      ...(await committedAuditRows(h.db, "auth.school_chosen")),
    ];
  }

  /** Ends one live membership of a person at a school (a revoke between two reads). */
  async function revokeMembership(personId: string, schoolId: string, role: "STUDENT") {
    await h.db
      .update(directoryMemberships)
      .set({ revokedAt: PGLITE_NOW })
      .where(
        and(
          eq(directoryMemberships.personId, personId),
          eq(directoryMemberships.schoolId, schoolId),
          eq(directoryMemberships.role, role),
        ),
      );
  }

  /**
   * Inserts a student person with a credential, a live STUDENT membership at school A, an english seat
   * and a student row in the class of A. A class code sign-in needs a live STUDENT membership.
   */
  async function insertStudentPerson(person: Person, passwordHash: string) {
    await h.db.insert(directoryPeople).values({
      id: person.id,
      username: person.username,
      displayUsername: person.username,
      name: `Person ${person.id}`,
      email: null,
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    });
    await h.db.insert(directoryMemberships).values({
      personId: person.id,
      schoolId: PGLITE_SCHOOL_A,
      program: null,
      role: "STUDENT",
      startsOn: "2026-05-04",
      endsOn: null,
    });
    const licenceA = await licenceOfSchool(h.db, PGLITE_SCHOOL_A);
    await h.db.insert(directoryLicenceSeats).values({
      schoolId: PGLITE_SCHOOL_A,
      licenceId: licenceA.id,
      personId: person.id,
      subject: "english",
      termKey: "2026-T2",
      assignedAt: new Date("2026-07-01T09:00:00+07:00"),
    });
    await h.db.insert(directoryCredentials).values({
      personId: person.id,
      provider: "credential",
      passwordHash,
    });
    await h.db.insert(directoryClassMembers).values({
      classId,
      personId: person.id,
      schoolId: PGLITE_SCHOOL_A,
      role: "student",
      joinedOn: "2026-01-01",
    });
  }

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    await h.db.insert(directoryCredentials).values({
      personId: TEACHER_A_ADMIN_B.id,
      provider: "credential",
      passwordHash,
    });

    // One class of school A with no student; the persons of the file are student members.
    await seedPictureClass(h.db, []);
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
      codeHash: sha256("m9-class-code"),
      expiresAt: new Date("2026-12-11T00:00:00Z"),
    });

    // The persons are students, because a student sign-in needs a live STUDENT membership.
    await insertStudentPerson(RACE_ROLE, passwordHash);
    await insertStudentPerson(RACE_ACCESS, passwordHash);
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  beforeEach(async () => {
    events = [];
    await h.db.delete(directorySessions);
    await h.db.delete(directoryAuditEvents);
    // Restore the memberships that a race row ended.
    for (const personId of [RACE_ROLE.id, RACE_ACCESS.id]) {
      await h.db.update(directoryMemberships).set({ revokedAt: null }).where(eq(directoryMemberships.personId, personId));
    }
  });

  describe("one class-scoped read gives the membership, the role and the access decision", () => {
    it("a class code login of a student member reads once and reports the role that getCurrentUser reports (stable data, positive arm)", async () => {
      const { adapter, reads } = adapterOf();

      const login = await adapter.login(classCodeRequest(RACE_ROLE, "reading"));
      const current = await adapter.getCurrentUser({
        token: login.token,
        program: "reading",
        page: { allowCodeOnly: true, classId },
      });

      expect(current, "getCurrentUser gives a user for the token of the login").not.toBeNull();
      expect(current).toEqual(login.user);
      expect(
        reads.filter((read) => read.personId === RACE_ROLE.id).length,
        "the class code path calls resolveSignIn once and uses that one result",
      ).toBe(1);
    }, 30_000);

    it("a membership that ends between two reads cannot split the role: login, auth.login and getCurrentUser name one role", async () => {
      // The wrapper ends the STUDENT row of school A before a second resolveSignIn call.
      // A login that reads once never meets this action.
      const { adapter, reads } = adapterOf(async (call) => {
        if (call === 2) await revokeMembership(RACE_ROLE.id, PGLITE_SCHOOL_A, "STUDENT");
      });

      const login = await adapter.login(classCodeRequest(RACE_ROLE, "reading"));
      const current = await adapter.getCurrentUser({
        token: login.token,
        program: "reading",
        page: { allowCodeOnly: true, classId },
      });

      expect(current, "getCurrentUser gives a user for the token of the login").not.toBeNull();
      expect({ role: login.user.role, schoolId: login.user.schoolId }).toEqual({
        role: current?.role,
        schoolId: current?.schoolId,
      });
      expect(login.user).toEqual(current);
      expect(loginEvents()).toHaveLength(1);
      expect(
        { actorRole: loginEvents()[0]?.actorRole, schoolId: loginEvents()[0]?.schoolId },
        "the audit event names the role that login reports",
      ).toEqual({ actorRole: login.user.role, schoolId: login.user.schoolId });
      expect(
        reads.filter((read) => read.personId === RACE_ROLE.id).length,
        "the class code path calls resolveSignIn once and uses that one result",
      ).toBe(1);
    }, 30_000);

    it("a membership that ends between two reads cannot pass the access check: an unlicensed class code login is refused with a 4xx, no session row and no auth.login event", async () => {
      // Reference: with stable data the science login of this person is refused.
      const control = adapterOf();
      const controlled = await attempt(() => control.adapter.login(classCodeRequest(RACE_ACCESS, "science")));
      expectClientError(controlled.error, "no science licence at school A, so the stable login is refused");
      expect(await sessionsOf(RACE_ACCESS.id)).toEqual([]);
      events = [];

      // Race: the wrapper ends the STUDENT row of school A before a second resolveSignIn call.
      const { adapter, reads } = adapterOf(async (call) => {
        if (call === 2) await revokeMembership(RACE_ACCESS.id, PGLITE_SCHOOL_A, "STUDENT");
      });
      const refused = await attempt(() => adapter.login(classCodeRequest(RACE_ACCESS, "science")));

      expectClientError(
        refused.error,
        `the access decision of the class school must not turn null; login returned ${JSON.stringify(
          refused.value && { role: refused.value.user.role, schoolId: refused.value.user.schoolId },
        )}`,
      );
      expect(await sessionsOf(RACE_ACCESS.id), "a refused login writes no session row").toEqual([]);
      expect(loginEvents(), "a refused login writes no auth.login event").toEqual([]);
      expect(
        reads.filter((read) => read.personId === RACE_ACCESS.id).length,
        "the class code path calls resolveSignIn once and uses that one result",
      ).toBe(1);
    }, 30_000);
  });

  describe("chooseSchool refuses an unknown program (known keys: DIRECTORY_PROGRAMS)", () => {
    /** Signs teacherAAdminB in (TEACHER of A, ADMIN of B: the choice state) and returns the token. */
    async function openChoice(adapter: Adapter): Promise<string> {
      const login = await adapter.login(passwordRequest(TEACHER_A_ADMIN_B, "reading"));
      expect(login.schoolChoiceRequired).toBe(true);
      events = [];
      return login.token;
    }

    it("the known program keys include the programs that the rows use", () => {
      expect(DIRECTORY_PROGRAMS).toContain("reading");
      expect(DIRECTORY_PROGRAMS).toContain("science");
      expect(DIRECTORY_PROGRAMS).not.toContain("foo");
    });

    it.each([
      { label: "foo", program: "foo" },
      { label: "reading-plus", program: "reading-plus" },
    ])(
      "chooseSchool with the unknown program $label is refused with a 4xx and writes no school change and no event",
      async ({ program }) => {
        const { adapter } = adapterOf();
        const token = await openChoice(adapter);

        const refused = await attempt(() =>
          adapter.session.chooseSchool({ token, program, schoolId: PGLITE_SCHOOL_A }),
        );

        expectClientError(refused.error, "an unknown program is invalid; it must be refused, not recorded with a null role");
        expect((await sessionRow(token))?.activeSchoolId).toBeNull();
        expect(await chosenEvents()).toEqual([]);

        // Positive arm: the same session chooses with a known program and the role is not null.
        await adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_A });
        expect((await chosenEvents()).map((event) => [event.schoolId, event.actorRole])).toEqual([
          [PGLITE_SCHOOL_A, "TEACHER"],
        ]);
      },
      30_000,
    );

    it.each(["reading", "science"])(
      "chooseSchool with the known program %s is accepted",
      async (program) => {
        const { adapter } = adapterOf();
        const token = await openChoice(adapter);

        const accepted = await attempt(() => adapter.session.chooseSchool({ token, program, schoolId: PGLITE_SCHOOL_B }));

        expect(accepted.error, "a known program is valid input").toBeNull();
        expect((await sessionRow(token))?.activeSchoolId).toBe(PGLITE_SCHOOL_B);
        expect((await chosenEvents()).map((event) => event.schoolId)).toEqual([PGLITE_SCHOOL_B]);
      },
      30_000,
    );
  });
});
