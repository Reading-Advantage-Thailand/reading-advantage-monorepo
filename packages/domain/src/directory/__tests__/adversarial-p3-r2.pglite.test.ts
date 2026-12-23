import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  AccountAdapterError,
  createAccountAdapter,
  createLoginRateLimit,
} from "@reading-advantage/auth/account-adapter";
import { hashPassword, verifyPassword } from "@reading-advantage/auth";
import type { DirectoryActor } from "@reading-advantage/types/directory";
import {
  directoryAuditEvents,
  directoryClassLoginSessions,
  directoryClassMembers,
  directoryClasses,
  directoryCredentials,
  directoryLoginRateLimits,
  directoryMemberships,
  directoryPeople,
  directoryProgramIdMap,
  directorySessions,
  directoryStudentCredentials,
  directoryUsernameClaims,
} from "@reading-advantage/db/directory/schema";
import { createDirectoryPort } from "../port.js";
import { listSchoolPersons } from "../school-persons.js";
import { claimUsername } from "../usernames.js";
import {
  createDirectoryPglite,
  PGLITE_NOW,
  PGLITE_SCHOOL_A,
  PGLITE_SCHOOL_B,
  seedDirectorySchools,
  type DirectoryPglite,
} from "./fixtures/directory-pglite.js";
import { PICTURE_CLASS_CODE, seedDirectoryStaff, seedPictureClass, STAFF_IDS } from "./fixtures/directory-pglite-staff.js";

/**
 * Adversarial testing of Phase 3, second set.
 *
 * The rows attack earlier fixes at their edges: calls at
 * the same moment, exact clock boundaries, case forms and owners in several
 * programs. Every row runs the real adapter over the real SQL of the port on
 * PGlite. PGlite has one connection, so no row proves lock contention (R-11).
 * A row that runs calls at the same moment proves the outcome of an
 * interleaved run only.
 *
 * Spec lines: archived spec SES-3, SES-4, SES-10, SES-15 (session end, idle,
 * cap), USR-1, USR-2, USR-10 (claim owners), FR-7 and SES-16 (rate limit),
 * FR-14 and MEM-5 (one row for each person), and the picture lock of
 * `picture-password.ts:27,30,110-140` (track spec D10).
 *
 * These rows check the directory adapter on PGlite.
 */

const PASSWORD = "correct-horse-battery";
const WINDOW_MS = 15 * 60 * 1000;
const PICTURE_LOCKOUT_MS = 5 * 60 * 1000;
const ROW_TIMEOUT = 30_000;
const PICTURES = [1, 2, 3];
const WRONG_PICTURES = [9, 9, 9];
const OFF_CLASS_CODE = "R2OFF1";

/** One person of the file. */
interface Person {
  id: string;
  username: string;
}

/** ADMIN of A only. */
const ADMIN_A: Person = { id: STAFF_IDS.adminA, username: "admin-a@school-a.example" };
/** TEACHER of A and B. */
const T_AB: Person = { id: STAFF_IDS.teacherAB, username: "teacher-ab@school-a.example" };
/** The student of school A with an english seat, in both classes of the file. */
const STUDENT_A: Person = { id: "pg_person_a_1", username: "bluetiger47" };
/** A second student of the picture class, with a picture password of its own. */
const STUDENT_A2: Person = { id: STAFF_IDS.studentA2, username: "greenfrog52" };
/** A teacher of school A that owns the password change rows. */
const CHANGER: Person = { id: "pg_r2_changer", username: "r2-changer@school-a.example" };

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** The school actor of a writer call. */
function adminActor(personId: string, schoolId: string): DirectoryActor {
  return { person_id: personId, staff_id: null, role: "ADMIN", school_id: schoolId };
}

describe("adversarial testing of phase 3, second set: the edges of earlier fixes", () => {
  let h: DirectoryPglite;
  let clock: Date;
  let passwordHash: string;
  let events: Array<{ action: string }>;

  type Adapter = ReturnType<typeof createAccountAdapter>;
  type LoginRequest = Parameters<Adapter["login"]>[0];

  /** Builds the adapter over the real port with an open rate limit. */
  function adapterOf(): Adapter {
    return createAccountAdapter({
      store: "directory",
      port: createDirectoryPort({ db: h.portDb }),
      production: true,
      now: () => clock,
      rateLimit: {
        consume: async () => ({ allowed: true, remaining: 4, retry_after_seconds: null }),
        recordFailure: async () => undefined,
      },
      audit: {
        record: async (event: { action: string }) => {
          events.push(event);
        },
      },
    });
  }

  /** The login request of the picture password method. */
  function pictureRequest(person: Person, pictures: number[], ip: string): LoginRequest {
    return {
      method: "picture_password",
      classCode: PICTURE_CLASS_CODE,
      studentId: person.id,
      pictures,
      program: "reading",
      ip,
      userAgent: "pglite",
    } as LoginRequest;
  }

  /** The login request of the class code and name method. */
  function classCodeRequest(person: Person, classCode: string): LoginRequest {
    return {
      method: "class_code_name",
      classCode,
      studentId: person.id,
      program: "reading",
      ip: "203.0.113.50",
      userAgent: "pglite",
    } as LoginRequest;
  }

  /** The login request of the password method. */
  function passwordRequest(person: Person): LoginRequest {
    return { username: person.username, password: PASSWORD, program: "reading", ip: "203.0.113.60", userAgent: "pglite" } as LoginRequest;
  }

  /** Runs one call and returns its result or its error. */
  async function attempt<T>(run: () => Promise<T>): Promise<{ value: T | null; error: unknown }> {
    try {
      return { value: await run(), error: null };
    } catch (error) {
      return { value: null, error };
    }
  }

  /** The status code of an adapter error, or null. */
  function statusOf(error: unknown): number | null {
    return error instanceof AccountAdapterError ? error.statusCode : null;
  }

  /** Reads the session row of a token. */
  async function sessionRow(token: string) {
    const rows = await h.db.select().from(directorySessions).where(eq(directorySessions.tokenHash, sha256(token)));
    return rows[0] ?? null;
  }

  /** The session rows of a person. */
  async function sessionsOf(personId: string) {
    return h.db.select().from(directorySessions).where(eq(directorySessions.personId, personId));
  }

  /** The live session rows of a person at the clock of the row. */
  async function liveSessionsOf(personId: string) {
    return (await sessionsOf(personId)).filter((session) => session.expiresAt.getTime() > clock.getTime());
  }

  /** The picture credential of a student. */
  async function pictureCredential(personId: string) {
    const [credential] = await h.db
      .select()
      .from(directoryStudentCredentials)
      .where(eq(directoryStudentCredentials.personId, personId));
    return credential;
  }

  /** Inserts one session row straight into the table. */
  async function insertSession(row: {
    token: string;
    personId: string;
    expiresAt: Date;
    idleTimeoutSeconds: number | null;
    lastSeenAt: Date;
    createdAt?: Date;
  }) {
    await h.db.insert(directorySessions).values({
      id: `r2_${sha256(row.token).slice(0, 20)}`,
      tokenHash: sha256(row.token),
      personId: row.personId,
      expiresAt: row.expiresAt,
      authStrength: "full",
      activeSchoolId: PGLITE_SCHOOL_A,
      originProgram: "reading",
      classId: null,
      classLoginSessionId: null,
      idleTimeoutSeconds: row.idleTimeoutSeconds,
      lastSeenAt: row.lastSeenAt,
      ...(row.createdAt ? { createdAt: row.createdAt } : {}),
    });
  }

  /** A row that names its own timeout. */
  const row = (name: string, run: () => Promise<void>) => it(name, run, ROW_TIMEOUT);

  beforeAll(async () => {
    passwordHash = await hashPassword(PASSWORD);
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    for (const person of [ADMIN_A, T_AB]) {
      await h.db.insert(directoryCredentials).values({ personId: person.id, provider: "credential", passwordHash });
    }
    // The picture class (picture password on) holds student A and student A2.
    await seedPictureClass(h.db, []);
    const [pictureClass] = await h.db
      .select({ id: directoryClasses.id })
      .from(directoryClasses)
      .where(eq(directoryClasses.classCode, PICTURE_CLASS_CODE));
    for (const student of [STUDENT_A, STUDENT_A2]) {
      await h.db.insert(directoryClassMembers).values({ classId: pictureClass.id, personId: student.id, schoolId: PGLITE_SCHOOL_A, role: "student",
      joinedOn: "2026-01-01" });
      await h.db.insert(directoryStudentCredentials).values({
        personId: student.id,
        schoolId: PGLITE_SCHOOL_A,
        pictureHash: await hashPassword(PICTURES.join("-")),
      });
    }
    // The class turns the picture password on, and its class login is open.
    await h.db.insert(directoryClassLoginSessions).values({
      schoolId: PGLITE_SCHOOL_A,
      classId: pictureClass.id,
      teacherId: STAFF_IDS.teacherAAdminB,
      codeHash: sha256("r2-picture-class"),
      expiresAt: new Date("2026-12-11T00:00:00Z"),
    });
    // A second class of school A turns the picture password off; its class login is open.
    const [offClass] = await h.db
      .insert(directoryClasses)
      .values({
        schoolId: PGLITE_SCHOOL_A,
        name: "Class R2 picture off",
        teacherId: STAFF_IDS.teacherAAdminB,
        classCode: OFF_CLASS_CODE,
        picturePasswordEnabled: false,
      })
      .returning({ id: directoryClasses.id });
    await h.db.insert(directoryClassMembers).values({ classId: offClass.id, personId: STUDENT_A.id, schoolId: PGLITE_SCHOOL_A, role: "student",
      joinedOn: "2026-01-01" });
    await h.db.insert(directoryClassLoginSessions).values({
      schoolId: PGLITE_SCHOOL_A,
      classId: offClass.id,
      teacherId: STAFF_IDS.teacherAAdminB,
      codeHash: sha256("r2-off-class"),
      expiresAt: new Date("2026-12-11T00:00:00Z"),
    });
    // A teacher of school A that owns the password change rows.
    await h.db.insert(directoryPeople).values({
      id: CHANGER.id,
      username: CHANGER.username,
      displayUsername: CHANGER.username,
      name: "Changer",
      email: CHANGER.username,
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    });
    await h.db.insert(directoryMemberships).values({
      personId: CHANGER.id,
      schoolId: PGLITE_SCHOOL_A,
      program: null,
      role: "TEACHER",
      startsOn: "2026-01-05",
      endsOn: null,
    });
    await h.db.insert(directoryCredentials).values({ personId: CHANGER.id, provider: "credential", passwordHash });
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  beforeEach(async () => {
    clock = PGLITE_NOW;
    events = [];
    await h.db.delete(directorySessions);
    await h.db.delete(directoryAuditEvents);
    await h.db.delete(directoryLoginRateLimits);
    await h.db.delete(directoryUsernameClaims);
    await h.db.delete(directoryProgramIdMap);
    await h.db.update(directoryStudentCredentials).set({ failedCount: 0, lockedUntil: null });
    await h.db.update(directoryCredentials).set({ passwordHash }).where(eq(directoryCredentials.personId, CHANGER.id));
  });

  // -------------------------------------------------------------- focus (1)
  describe("session.create at the same moment as other creates and sign-ins (SES-3, SES-4, LCK-1, FR-5)", () => {
    row("fifteen creates of one staff person at the same moment leave exactly ten live sessions", async () => {
      const adapter = adapterOf();
      const expiresAt = new Date(clock.getTime() + 60 * 60 * 1000).toISOString();

      const results = await Promise.all(
        Array.from({ length: 15 }, () => attempt(() => adapter.session.create({ userId: ADMIN_A.id, program: "reading", expiresAt } as never))),
      );

      expect(results.map((result) => result.error), "no create fails or deadlocks").toEqual(Array(15).fill(null));
      expect((await sessionsOf(ADMIN_A.id)).length, "the cap of ten holds (SES-4)").toBe(10);
    });

    row("creates and password sign-ins of one staff person at the same moment keep the cap of ten and lose no new session", async () => {
      const adapter = adapterOf();
      const expiresAt = new Date(clock.getTime() + 60 * 60 * 1000).toISOString();

      const results = await Promise.all([
        ...Array.from({ length: 7 }, () => attempt(() => adapter.session.create({ userId: ADMIN_A.id, program: "reading", expiresAt } as never))),
        ...Array.from({ length: 6 }, () => attempt(() => adapter.login(passwordRequest(ADMIN_A)))),
      ]);

      expect(results.map((result) => result.error), "every call resolves").toEqual(Array(13).fill(null));
      const live = await liveSessionsOf(ADMIN_A.id);
      expect(live.length, "never more than ten live sessions").toBe(10);
    });

    row("single-device creates and picture sign-ins of one student at the same moment leave exactly one session", async () => {
      const adapter = adapterOf();
      const expiresAt = new Date(clock.getTime() + 60 * 60 * 1000).toISOString();
      const request = { userId: STUDENT_A.id, program: "reading", singleDevice: true, idleTimeoutSeconds: 1800, expiresAt } as never;

      const results = await Promise.all([
        ...Array.from({ length: 4 }, () => attempt(() => adapter.session.create(request))),
        ...Array.from({ length: 3 }, (_, index) => attempt(() => adapter.login(pictureRequest(STUDENT_A, PICTURES, `198.51.100.${index + 1}`)))),
      ]);

      expect(results.map((result) => result.error), "every call resolves").toEqual(Array(7).fill(null));
      expect((await sessionsOf(STUDENT_A.id)).length, "one device (SES-3)").toBe(1);
      const survivor = results.filter((result) => result.value && "token" in (result.value as object));
      const tokens = survivor.map((result) => (result.value as { token: string }).token);
      const kept = (await Promise.all(tokens.map((token) => sessionRow(token)))).filter((session) => session !== null);
      expect(kept.length, "the one row is the session of one of the calls").toBe(1);
    });

    row("the cap counts live rows only: nine live and ten expired rows take one more live session and lose none", async () => {
      const adapter = adapterOf();
      for (let index = 0; index < 10; index += 1) {
        await insertSession({
          token: `r2-expired-${index}`,
          personId: ADMIN_A.id,
          expiresAt: new Date(clock.getTime() - 60_000),
          idleTimeoutSeconds: null,
          lastSeenAt: new Date(clock.getTime() - 2 * 60 * 60 * 1000),
          createdAt: new Date(clock.getTime() - 2 * 60 * 60 * 1000 + index * 1000),
        });
      }
      for (let index = 0; index < 9; index += 1) {
        await insertSession({
          token: `r2-live-${index}`,
          personId: ADMIN_A.id,
          expiresAt: new Date(clock.getTime() + 60 * 60 * 1000),
          idleTimeoutSeconds: null,
          lastSeenAt: clock,
          createdAt: new Date(clock.getTime() - 60 * 60 * 1000 + index * 1000),
        });
      }

      const created = await adapter.session.create({ userId: ADMIN_A.id, program: "reading" } as never);

      expect(await sessionRow(created.token)).not.toBeNull();
      expect((await liveSessionsOf(ADMIN_A.id)).length, "nine old live sessions and the new one").toBe(10);
    });
  });

  // -------------------------------------------------------------- focus (2)
  describe("the picture lock claim at the threshold, at the lock end and at the same moment (SES-10, D10)", () => {
    row("seven wrong tries at the same moment: all refused, the credential locks for five minutes and the right sequence is refused", async () => {
      const adapter = adapterOf();

      const results = await Promise.all(
        Array.from({ length: 7 }, (_, index) => attempt(() => adapter.login(pictureRequest(STUDENT_A, WRONG_PICTURES, `198.51.100.${index + 10}`)))),
      );

      expect(results.map((result) => statusOf(result.error))).toEqual(Array(7).fill(401));
      const credential = await pictureCredential(STUDENT_A.id);
      expect(credential.lockedUntil?.getTime(), "locked until now plus five minutes").toBe(clock.getTime() + PICTURE_LOCKOUT_MS);
      expect(credential.failedCount, "the fifth claim clears the count; later claims take no row").toBe(0);
      const right = await attempt(() => adapter.login(pictureRequest(STUDENT_A, PICTURES, "198.51.100.99")));
      expect(statusOf(right.error), "the lock holds").toBe(401);
      expect(await sessionsOf(STUDENT_A.id)).toEqual([]);
    });

    row("a try one millisecond before the lock end is refused and counts nothing; a try at the exact lock end signs in and clears both columns", async () => {
      const adapter = adapterOf();
      const lockEnd = new Date(clock.getTime() + PICTURE_LOCKOUT_MS);
      await h.db
        .update(directoryStudentCredentials)
        .set({ failedCount: 0, lockedUntil: lockEnd })
        .where(eq(directoryStudentCredentials.personId, STUDENT_A.id));

      clock = new Date(lockEnd.getTime() - 1);
      const early = await attempt(() => adapter.login(pictureRequest(STUDENT_A, PICTURES, "198.51.100.30")));
      expect(statusOf(early.error), "the lock holds until its end").toBe(401);
      const held = await pictureCredential(STUDENT_A.id);
      expect(held.lockedUntil?.getTime(), "a refused try does not move the lock").toBe(lockEnd.getTime());
      expect(held.failedCount).toBe(0);

      clock = lockEnd;
      const atEnd = await attempt(() => adapter.login(pictureRequest(STUDENT_A, PICTURES, "198.51.100.31")));
      expect(atEnd.error, "the lock ends at locked_until (lte, as picture-password.ts)").toBeNull();
      const cleared = await pictureCredential(STUDENT_A.id);
      expect(cleared.failedCount).toBe(0);
      expect(cleared.lockedUntil).toBeNull();
    });

    row("four wrong tries and the right one at the same moment: the right one signs in and no lock stays", async () => {
      const adapter = adapterOf();

      const results = await Promise.all([
        ...Array.from({ length: 4 }, (_, index) => attempt(() => adapter.login(pictureRequest(STUDENT_A, WRONG_PICTURES, `198.51.100.${index + 40}`)))),
        attempt(() => adapter.login(pictureRequest(STUDENT_A, PICTURES, "198.51.100.49"))),
      ]);

      expect(results.slice(0, 4).map((result) => statusOf(result.error))).toEqual(Array(4).fill(401));
      expect(results[4].error, "five claims at most, so the right try reaches the verify").toBeNull();
      expect((await pictureCredential(STUDENT_A.id)).lockedUntil, "the success clears a lock that the fifth claim set").toBeNull();
    });

    row("a wrong class code or a student outside the class counts nothing on the credential", async () => {
      const adapter = adapterOf();

      const wrongCode = await attempt(() => adapter.login({ ...(pictureRequest(STUDENT_A, WRONG_PICTURES, "198.51.100.60") as object), classCode: "NOPE99" } as LoginRequest));
      // Student A2 is not a member of the class of OFF_CLASS_CODE.
      const otherClass = await attempt(() => adapter.login({ ...(pictureRequest(STUDENT_A2, WRONG_PICTURES, "198.51.100.61") as object), classCode: OFF_CLASS_CODE } as LoginRequest));

      expect(statusOf(wrongCode.error)).toBe(401);
      expect(statusOf(otherClass.error)).toBe(401);
      expect((await pictureCredential(STUDENT_A.id)).failedCount, "only a try that reaches the credential is counted").toBe(0);
      expect((await pictureCredential(STUDENT_A2.id)).failedCount, "a student outside the class is not counted").toBe(0);

      // Positive arm: the same wrong sequence through the right class code is counted.
      await attempt(() => adapter.login(pictureRequest(STUDENT_A, WRONG_PICTURES, "198.51.100.62")));
      expect((await pictureCredential(STUDENT_A.id)).failedCount).toBe(1);
    });

    row("the lock of one student does not lock another student of the class", async () => {
      const adapter = adapterOf();
      for (let index = 0; index < 5; index += 1) {
        await attempt(() => adapter.login(pictureRequest(STUDENT_A, WRONG_PICTURES, `198.51.100.${index + 70}`)));
      }
      expect((await pictureCredential(STUDENT_A.id)).lockedUntil).not.toBeNull();

      // Student A2 has no seat, so a right sequence that passes the verify is a
      // 403 (access), not the 401 of a held lock or a wrong sequence.
      const other = await attempt(() => adapter.login(pictureRequest(STUDENT_A2, PICTURES, "198.51.100.79")));
      const otherWrong = await attempt(() => adapter.login(pictureRequest(STUDENT_A2, WRONG_PICTURES, "198.51.100.78")));

      expect(statusOf(other.error), "student A2 passes the claim and the verify").toBe(403);
      expect(statusOf(otherWrong.error)).toBe(401);
      const otherCredential = await pictureCredential(STUDENT_A2.id);
      expect(otherCredential.failedCount, "the wrong try of A2 counts on A2 only").toBe(1);
      expect(otherCredential.lockedUntil).toBeNull();
    });

    row("a class code and name sign-in in a class with the picture password off gives a code_only session (SES-10 positive arm)", async () => {
      const adapter = adapterOf();

      const signedIn = await attempt(() => adapter.login(classCodeRequest(STUDENT_A, OFF_CLASS_CODE)));

      expect(signedIn.error).toBeNull();
      expect((signedIn.value as { authStrength: string }).authStrength).toBe("code_only");
    });
  });

  // -------------------------------------------------------------- focus (3)
  describe("claimUsername owners at the same moment, case forms and the map (USR-1, USR-2, USR-10)", () => {
    const actor = () => adminActor(ADMIN_A.id, PGLITE_SCHOOL_A);
    const CANONICAL = "r2owner01";

    /** One claim request. */
    function input(fields: { username?: string; kind: "local" | "person"; program: string; personId?: string | null; localId?: string | null; role?: string }) {
      return {
        username: fields.username ?? "R2Owner01",
        kind: fields.kind,
        role: fields.role ?? "STUDENT",
        program: fields.program,
        school_id: PGLITE_SCHOOL_A,
        person_id: fields.personId ?? null,
        local_id: fields.localId ?? null,
        email: null,
      };
    }

    /** The outcome of one claim, with a raw error shown as text. */
    async function claim(request: ReturnType<typeof input>) {
      const result = await attempt(() => claimUsername({ db: h.portDb, actor: actor(), input: request as never }));
      return result.error === null ? result.value : `raw error: ${(result.error as Error).message.slice(0, 120)}`;
    }

    /** The claim rows of the canonical form. */
    async function claims() {
      return h.db.select().from(directoryUsernameClaims).where(eq(directoryUsernameClaims.canonical, CANONICAL));
    }

    /** The refusal audit rows. */
    async function refusals() {
      return h.db.select().from(directoryAuditEvents).where(eq(directoryAuditEvents.action, "username_claim_refused"));
    }

    /** Pairs a local id of a program with a person (MOD-5). */
    async function mapLocal(program: "reading" | "science", localId: string, personId: string) {
      await h.db.insert(directoryProgramIdMap).values({ kind: "person", program, localId, directoryId: personId, schoolId: PGLITE_SCHOOL_A });
    }

    row("two local owners of two programs at the same moment: one claim row, one username_taken and one audit row", async () => {
      const outcomes = await Promise.all([
        claim(input({ kind: "local", program: "reading", localId: "r-1" })),
        claim(input({ kind: "local", program: "science", localId: "s-1", username: "r2OWNER01" })),
      ]);

      const won = outcomes.filter((outcome) => JSON.stringify(outcome) === JSON.stringify({ canonical: CANONICAL }));
      const lost = outcomes.filter((outcome) => JSON.stringify(outcome) === JSON.stringify({ reason: "username_taken", canonical: CANONICAL }));
      expect(won.length, JSON.stringify(outcomes)).toBe(1);
      expect(lost.length, JSON.stringify(outcomes)).toBe(1);
      expect((await claims()).length, "one owner of the canonical form").toBe(1);
      expect((await refusals()).length, "one refusal row (USR-2)").toBe(1);
    });

    row("eight claims of one local owner at the same moment: every call returns the canonical form and one row stays", async () => {
      const outcomes = await Promise.all(
        Array.from({ length: 8 }, () => claim(input({ kind: "local", program: "reading", localId: "r-1" }))),
      );

      expect(outcomes).toEqual(Array(8).fill({ canonical: CANONICAL }));
      expect((await claims()).map((claimRow) => [claimRow.program, claimRow.kind, claimRow.localId])).toEqual([["reading", "local", "r-1"]]);
      expect(await refusals()).toEqual([]);
    });

    row("case and width forms are one canonical form: a full-width and upper-case rival of another owner is refused", async () => {
      expect(await claim(input({ kind: "local", program: "reading", localId: "r-1", username: "  r2OWNER01 " }))).toEqual({ canonical: CANONICAL });

      const rival = await claim(input({ kind: "local", program: "science", localId: "s-1", username: "Ｒ２ＯＷＮＥＲ０１" }));
      const repeat = await claim(input({ kind: "local", program: "reading", localId: "r-1", username: "Ｒ２ｏｗｎｅｒ０１" }));

      expect(rival).toEqual({ reason: "username_taken", canonical: CANONICAL });
      expect(repeat, "the same owner in another form is a repeat").toEqual({ canonical: CANONICAL });
      expect((await claims()).length).toBe(1);
    });

    row("USR-10 under concurrency: a person claim and the mapped local claim of the same person at the same moment end in one person row", async () => {
      await mapLocal("reading", "r-7", STUDENT_A2.id);

      const outcomes = await Promise.all([
        claim(input({ kind: "local", program: "reading", localId: "r-7" })),
        claim(input({ kind: "person", program: "reading", personId: STUDENT_A2.id })),
        claim(input({ kind: "local", program: "reading", localId: "r-7" })),
      ]);

      expect(outcomes, "one owner: no call is refused").toEqual(Array(3).fill({ canonical: CANONICAL }));
      const rows = await claims();
      expect(rows.length).toBe(1);
      // The order of the calls decides whether the local row was converted, so
      // only the owner is fixed: a person row of A2, or a local row of r-7.
      expect(rows[0].kind === "person" ? rows[0].personId : rows[0].localId).toBe(rows[0].kind === "person" ? STUDENT_A2.id : "r-7");
      expect(await refusals()).toEqual([]);
    });

    row("USR-10: a local claim converts to the person claim of the mapped person, and a later local repeat changes nothing", async () => {
      await mapLocal("reading", "r-7", STUDENT_A2.id);
      expect(await claim(input({ kind: "local", program: "reading", localId: "r-7" }))).toEqual({ canonical: CANONICAL });

      expect(await claim(input({ kind: "person", program: "reading", personId: STUDENT_A2.id }))).toEqual({ canonical: CANONICAL });
      expect((await claims()).map((claimRow) => [claimRow.kind, claimRow.personId, claimRow.localId])).toEqual([["person", STUDENT_A2.id, null]]);

      expect(await claim(input({ kind: "local", program: "reading", localId: "r-7" })), "the map names the same person").toEqual({ canonical: CANONICAL });
      expect((await claims()).map((claimRow) => [claimRow.kind, claimRow.personId])).toEqual([["person", STUDENT_A2.id]]);
      expect(await refusals()).toEqual([]);
    });

    row("the map of another program does not make a local owner the person: (reading, r-8) is refused against the person claim of A2", async () => {
      await mapLocal("science", "r-8", STUDENT_A2.id);
      expect(await claim(input({ kind: "person", program: "reading", personId: STUDENT_A2.id }))).toEqual({ canonical: CANONICAL });

      const outcome = await claim(input({ kind: "local", program: "reading", localId: "r-8" }));

      expect(outcome, "the map row pairs r-8 in science only").toEqual({ reason: "username_taken", canonical: CANONICAL });
      expect((await refusals()).length).toBe(1);
    });

    row("a mapped person keeps the name of its own people row; an unmapped local owner is refused by that row", async () => {
      // STUDENT_A2 holds the username greenfrog52 in people.
      await mapLocal("reading", "r-9", STUDENT_A2.id);
      const own = await claim(input({ kind: "local", program: "reading", localId: "r-9", username: "GreenFrog52" }));
      const rival = await claim(input({ kind: "local", program: "science", localId: "s-9", username: "greenfrog52" }));

      expect(own, "the people row of the mapped person never blocks that person").toEqual({ canonical: "greenfrog52" });
      expect(rival).toEqual({ reason: "username_taken", canonical: "greenfrog52" });
      await h.db.delete(directoryUsernameClaims).where(eq(directoryUsernameClaims.canonical, "greenfrog52"));
    });
  });

  // -------------------------------------------------------------- focus (4)
  describe("recordRateLimitFailure at the window edge and with consume at the same moment (FR-7, SES-16)", () => {
    const limiterOf = () => createLoginRateLimit({ db: createDirectoryPort({ db: h.portDb }), now: () => clock });

    /** The stored bucket of one identifier and kind. */
    async function bucket(identifier: string, kind: "username" | "ip") {
      const rows = await h.db
        .select()
        .from(directoryLoginRateLimits)
        .where(and(eq(directoryLoginRateLimits.identifier, identifier), eq(directoryLoginRateLimits.kind, kind)));
      return rows[0] ?? null;
    }

    row("one millisecond before the window end a failure adds to the window; at the exact end it starts a new window at one", async () => {
      const limiter = limiterOf();
      const start = clock;
      await limiter.recordFailure({ kind: "username", key: "r2-edge" });

      clock = new Date(start.getTime() + WINDOW_MS - 1);
      await limiter.recordFailure({ kind: "username", key: "r2-edge" });
      const inside = await bucket("r2-edge", "username");
      expect(inside?.failedCount).toBe(2);
      expect(inside?.windowStart.getTime(), "an increment keeps the window start").toBe(start.getTime());

      clock = new Date(start.getTime() + WINDOW_MS);
      await limiter.recordFailure({ kind: "username", key: "r2-edge" });
      const renewed = await bucket("r2-edge", "username");
      expect(renewed?.failedCount, "consume and recordFailure end the window at the same instant (>=)").toBe(1);
      expect(renewed?.windowStart.getTime()).toBe(clock.getTime());
    });

    row("consume and recordFailure agree at the edge: a full bucket refuses one millisecond before the end and allows at the end", async () => {
      const limiter = limiterOf();
      const start = clock;
      for (let index = 0; index < 5; index += 1) await limiter.recordFailure({ kind: "username", key: "r2-full" });

      clock = new Date(start.getTime() + WINDOW_MS - 1);
      expect(await limiter.consume({ kind: "username", key: "r2-full" })).toMatchObject({ allowed: false, retry_after_seconds: 1 });
      clock = new Date(start.getTime() + WINDOW_MS);
      expect(await limiter.consume({ kind: "username", key: "r2-full" })).toMatchObject({ allowed: true, remaining: 5 });
    });

    row("six failures at the same moment on a full bucket whose window just ended store six in one new window", async () => {
      const limiter = limiterOf();
      await h.db.insert(directoryLoginRateLimits).values({
        identifier: "r2-burst",
        kind: "username",
        failedCount: 5,
        windowStart: new Date(clock.getTime() - WINDOW_MS),
      });

      await Promise.all(Array.from({ length: 6 }, () => limiter.recordFailure({ kind: "username", key: "r2-burst" })));

      const stored = await bucket("r2-burst", "username");
      expect(stored?.failedCount, "one restart, then five increments").toBe(6);
      expect(stored?.windowStart.getTime()).toBe(clock.getTime());
    });

    row("consume and recordFailure at the same moment: every failure is stored and the bucket closes at five", async () => {
      const limiter = limiterOf();

      const results = await Promise.all(
        Array.from({ length: 10 }, (_, index) =>
          index % 2 === 0
            ? limiter.recordFailure({ kind: "ip", key: "203.0.113.200" }).then(() => null)
            : limiter.consume({ kind: "ip", key: "203.0.113.200" }),
        ),
      );

      expect(results.filter((result) => result !== null).every((result) => (result as { allowed: boolean }).allowed), "30 failures close the IP bucket, so five allow").toBe(true);
      expect((await bucket("203.0.113.200", "ip"))?.failedCount).toBe(5);
      await Promise.all(Array.from({ length: 5 }, () => limiter.recordFailure({ kind: "username", key: "r2-mixed" })));
      expect(await limiter.consume({ kind: "username", key: "r2-mixed" })).toMatchObject({ allowed: false });
    });
  });

  // -------------------------------------------------------------- focus (5)
  describe("changePassword at the exact expiry and idle limits (SES-15, FR-6)", () => {
    const NEW_PASSWORD = "brand-new-password-2";

    /** The stored credential hash of the changer. */
    async function changerHash() {
      const [credential] = await h.db.select().from(directoryCredentials).where(eq(directoryCredentials.personId, CHANGER.id));
      return credential.passwordHash;
    }

    /** Runs one change with the token. */
    function change(adapter: Adapter, token: string) {
      return attempt(() => adapter.changePassword({ token, program: "reading", currentPassword: PASSWORD, newPassword: NEW_PASSWORD } as never));
    }

    row("at clock equal to expires_at the change goes through; one millisecond later it is refused with 401 and writes nothing", async () => {
      const adapter = adapterOf();
      const expiresAt = new Date(clock.getTime() + 60 * 60 * 1000);
      await insertSession({ token: "r2-exp-a", personId: CHANGER.id, expiresAt, idleTimeoutSeconds: null, lastSeenAt: clock });
      await insertSession({ token: "r2-exp-b", personId: CHANGER.id, expiresAt, idleTimeoutSeconds: null, lastSeenAt: clock });

      clock = expiresAt;
      const atEnd = await change(adapter, "r2-exp-a");
      expect(atEnd.error, "a session is valid while expires_at is not before now (archived spec.md:218)").toBeNull();
      expect(await verifyPassword(NEW_PASSWORD, await changerHash())).toBe(true);
      await h.db.update(directoryCredentials).set({ passwordHash }).where(eq(directoryCredentials.personId, CHANGER.id));

      clock = new Date(expiresAt.getTime() + 1);
      const after = await change(adapter, "r2-exp-b");
      expect(statusOf(after.error)).toBe(401);
      expect(await verifyPassword(PASSWORD, await changerHash()), "no write").toBe(true);
      expect(await adapter.getCurrentUser({ token: "r2-exp-b", program: "reading" } as never), "getCurrentUser agrees").toBeNull();
    });

    row("at exactly the idle limit the change goes through; one millisecond more is refused with 401 and writes nothing", async () => {
      const adapter = adapterOf();
      const lastSeen = clock;
      const expiresAt = new Date(clock.getTime() + 24 * 60 * 60 * 1000);
      await insertSession({ token: "r2-idle-a", personId: CHANGER.id, expiresAt, idleTimeoutSeconds: 1800, lastSeenAt: lastSeen });
      await insertSession({ token: "r2-idle-b", personId: CHANGER.id, expiresAt, idleTimeoutSeconds: 1800, lastSeenAt: lastSeen });

      clock = new Date(lastSeen.getTime() + 1800 * 1000);
      const atLimit = await change(adapter, "r2-idle-a");
      expect(atLimit.error, "exactly 30 minutes is still valid (archived spec.md:220)").toBeNull();
      await h.db.update(directoryCredentials).set({ passwordHash }).where(eq(directoryCredentials.personId, CHANGER.id));

      clock = new Date(lastSeen.getTime() + 1800 * 1000 + 1);
      const after = await change(adapter, "r2-idle-b");
      expect(statusOf(after.error)).toBe(401);
      expect(await verifyPassword(PASSWORD, await changerHash()), "no write").toBe(true);
      expect(events.filter((event) => event.action === "auth.password_changed").length, "one event, for the change at the limit").toBe(1);
    });
  });

  // -------------------------------------------------------------- focus (6)
  describe("listSchoolPersons with persons in several schools and programs (FR-14, MEM-5, F-18)", () => {
    const DAY = "2026-12-10";
    const MULTI = "pg_r2_multi";

    /** The listed ids of one school. */
    async function listed(schoolId: string) {
      return (await listSchoolPersons({ db: h.portDb, schoolId, day: DAY })).map((person) => person.id);
    }

    beforeAll(async () => {
      // Home school B; in school A three live rows of three programs and one
      // ended row; in school B one live ADMIN row.
      await h.db.insert(directoryPeople).values({ id: MULTI, username: "r2-multi@school-b.example", displayUsername: "r2-multi@school-b.example", name: "Multi", schoolId: PGLITE_SCHOOL_B, status: "active" });
      await h.db.insert(directoryMemberships).values([
        { personId: MULTI, schoolId: PGLITE_SCHOOL_A, program: "reading", role: "TEACHER", startsOn: "2026-01-05", endsOn: null },
        { personId: MULTI, schoolId: PGLITE_SCHOOL_A, program: "science", role: "TEACHER", startsOn: "2026-01-05", endsOn: null },
        { personId: MULTI, schoolId: PGLITE_SCHOOL_A, program: null, role: "ADMIN", startsOn: "2026-01-05", endsOn: null },
        { personId: MULTI, schoolId: PGLITE_SCHOOL_A, program: "primary", role: "TEACHER", startsOn: "2026-01-05", endsOn: "2026-06-30" },
        { personId: MULTI, schoolId: PGLITE_SCHOOL_B, program: null, role: "ADMIN", startsOn: "2026-01-05", endsOn: null },
      ] as never);
    });

    row("a person with live rows of three programs in school A and one in school B is listed once in each school", async () => {
      const inA = await listed(PGLITE_SCHOOL_A);
      const inB = await listed(PGLITE_SCHOOL_B);

      expect(inA.filter((id) => id === MULTI)).toEqual([MULTI]);
      expect(inB.filter((id) => id === MULTI)).toEqual([MULTI]);
      expect(inA.length, JSON.stringify(inA)).toBe(new Set(inA).size);
      expect(inB.length, JSON.stringify(inB)).toBe(new Set(inB).size);
    });

    row("the rows of school A never hold a person whose only live rows are in school B", async () => {
      const inA = new Set(await listed(PGLITE_SCHOOL_A));
      const liveInA = await h.db
        .select({ personId: directoryMemberships.personId })
        .from(directoryMemberships)
        .where(eq(directoryMemberships.schoolId, PGLITE_SCHOOL_A));
      const allowed = new Set(liveInA.map((membership) => membership.personId));

      expect([...inA].filter((id) => !allowed.has(id))).toEqual([]);
      expect(inA.has("pg_person_b_1"), "a student of school B only").toBe(false);
    });
  });
});
