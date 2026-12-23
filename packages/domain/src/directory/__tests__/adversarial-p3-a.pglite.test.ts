import { createHash } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import {
  AccountAdapterError,
  createAccountAdapter,
  createLoginRateLimit,
} from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import type { DirectoryActor } from "@reading-advantage/types/directory";
import {
  directoryAuditEvents,
  directoryClassLoginSessions,
  directoryClassMembers,
  directoryClasses,
  directoryCredentials,
  directoryLicenceSeats,
  directoryLicences,
  directoryLoginRateLimits,
  directoryMemberships,
  directoryPeople,
  directorySchools,
  directorySessions,
  directoryStudentCredentials,
  directoryUsernameClaims,
} from "@reading-advantage/db/directory/schema";
import { createDirectoryPort } from "../port.js";
import { claimUsername } from "../usernames.js";
import { auditEntryOf, committedAuditRows, joinedAuditHandle, type ReadAudit } from "./fixtures/audit-join.js";
import {
  createDirectoryPglite,
  PGLITE_NOW,
  PGLITE_SCHOOL_A,
  PGLITE_SCHOOL_B,
  PGLITE_SCHOOL_C,
  seedDirectorySchools,
  type DirectoryPglite,
} from "./fixtures/directory-pglite.js";
import { PICTURE_CLASS_CODE, PICTURE_OFF_CLASS_CODE, seedDirectoryStaff, seedPictureClass, seedPictureOffClass, STAFF_IDS } from "./fixtures/directory-pglite-staff.js";

/**
 * Adversarial testing of Phase 3 (directory mode), side a.
 *
 * Every row runs the real adapter over the real SQL of the port on PGlite.
 * Scope: cross-school ids (AC-15), a school set by a request value (ACC-5), a
 * `code_only` row with no class id (SES-14), a rate limit bucket at the exact
 * window edge (SES-16), a username claim by a second owner (USR-1, USR-10), and
 * the remediation surface of rounds 5 to 9 (D35, FR-5).
 *
 * These rows check the directory adapter on PGlite.
 * Lock contention cannot run on PGlite (one connection), so the concurrency
 * rows here prove the outcome of a serialized run and nothing more (R-11).
 */

const PASSWORD = "correct-horse-battery";
const WINDOW_MS = 15 * 60 * 1000;
const ROW_TIMEOUT = 30_000;

/** One person of the file. */
interface Person {
  id: string;
  username: string;
}

/** TEACHER of A and B: the choice state by password. */
const T_AB: Person = { id: STAFF_IDS.teacherAB, username: "teacher-ab@school-a.example" };
/** TEACHER of A and ADMIN of B: the choice state by password. */
const T_A_ADMIN_B: Person = { id: STAFF_IDS.teacherAAdminB, username: "staff-a3@school-a.example" };
/** ADMIN of A only. */
const ADMIN_A: Person = { id: STAFF_IDS.adminA, username: "admin-a@school-a.example" };
/** The student of school A with an english seat. */
const STUDENT_A: Person = { id: "pg_person_a_1", username: "bluetiger47" };
/** The student of school B with an english seat. */
const STUDENT_B: Person = { id: "pg_person_b_1", username: "swiftowl21" };
/** A second student of school A with no seat. */
const STUDENT_A2: Person = { id: STAFF_IDS.studentA2, username: "greenfrog52" };
/** A student of school A whose card names school B (a mismatch). */
const QR_MISMATCH: Person = { id: "pg_adv_qrmis", username: "advqrmis" };

/** The right picture sequence of student A. */
const PICTURES = [1, 2, 3];
const QR_OK = "adv-qr-token-ok";
const QR_MISMATCH_TOKEN = "adv-qr-token-mismatch";
const CLASS_LOGIN_CODE = "adv-class-code-p3a";

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** The school actor of a writer call. */
function adminActor(personId: string, schoolId: string): DirectoryActor {
  return { person_id: personId, staff_id: null, role: "ADMIN", school_id: schoolId };
}

describe("Directory access and sign-in on PGlite", () => {
  let h: DirectoryPglite;
  let classId: string;
  let classLoginId: string;
  let clock: Date;
  /** Events of a writer that cannot join the transaction, and every non-choice event. */
  let events: ReadAudit[];
  /** Undo steps of the world edits of one row. */
  let undo: Array<() => Promise<void>> = [];

  type Port = ReturnType<typeof createDirectoryPort>;
  type Adapter = ReturnType<typeof createAccountAdapter>;
  type LoginRequest = Parameters<Adapter["login"]>[0];

  /**
   * Builds the adapter over the real port.
   * @param options `real` uses the real directory limiter. `wrap` replaces members of the port.
   * @returns The adapter.
   */
  function adapterOf(options: { rateLimit?: "allow" | "real"; wrap?: (base: Port) => Port } = {}): Adapter {
    const base: Port = createDirectoryPort({ db: h.portDb });
    const port: Port = options.wrap ? options.wrap(base) : base;
    return createAccountAdapter({
      store: "directory",
      port,
      production: true,
      now: () => clock,
      rateLimit:
        options.rateLimit === "real"
          ? createLoginRateLimit({ db: port, now: () => clock })
          : {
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
  }

  /** The login request of the password method. */
  function passwordRequest(person: Person, program: string, extra: Record<string, unknown> = {}): LoginRequest {
    return {
      username: person.username,
      password: PASSWORD,
      program,
      ip: "203.0.113.9",
      userAgent: "pglite",
      ...extra,
    } as LoginRequest;
  }

  /** The login request of the class code method. */
  function classCodeRequest(person: Person, program: string, extra: Record<string, unknown> = {}): LoginRequest {
    return {
      method: "class_code_name",
      classCode: PICTURE_OFF_CLASS_CODE,
      studentId: person.id,
      program,
      ip: "203.0.113.9",
      userAgent: "pglite",
      ...extra,
    } as LoginRequest;
  }

  /** The login request of the QR card method. */
  function qrRequest(token: string, program: string): LoginRequest {
    return { method: "qr_card", token, program, ip: "203.0.113.9", userAgent: "pglite" } as LoginRequest;
  }

  /** The login request of the picture password method. */
  function pictureRequest(person: Person, pictures: number[], ip = "203.0.113.9"): LoginRequest {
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
    const rows = await h.db.select().from(directorySessions).where(eq(directorySessions.tokenHash, sha256(token)));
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

  /** The SQL texts of the write statements that the port ran since the last clear. */
  function writeStatements(): string[] {
    return h.statements
      .filter((statement) => /^\s*(insert|update|delete)\b/i.test(statement.sql))
      .map((statement) => statement.sql.slice(0, 90));
  }

  /**
   * Inserts one session row straight into the table.
   * @param row The fields of the row. The token is the raw token of the test.
   */
  async function insertSession(row: {
    token: string;
    personId: string;
    activeSchoolId: string | null;
    authStrength?: "full" | "code_only";
    classId?: string | null;
    classLoginSessionId?: string | null;
    originProgram?: "reading" | "science" | null;
    expiresAt?: Date;
    idleTimeoutSeconds?: number | null;
    lastSeenAt?: Date | null;
  }) {
    await h.db.insert(directorySessions).values({
      id: `adv_${sha256(row.token).slice(0, 20)}`,
      tokenHash: sha256(row.token),
      personId: row.personId,
      expiresAt: row.expiresAt ?? new Date("2026-12-14T00:00:00Z"),
      authStrength: row.authStrength ?? "full",
      activeSchoolId: row.activeSchoolId,
      originProgram: row.originProgram === undefined ? "reading" : row.originProgram,
      classId: row.classId ?? null,
      classLoginSessionId: row.classLoginSessionId ?? null,
      idleTimeoutSeconds: row.idleTimeoutSeconds ?? null,
      lastSeenAt: row.lastSeenAt ?? null,
    });
  }

  /** Sets the status of one school until the end of the row. */
  async function setSchoolStatus(schoolId: string, status: "active" | "suspended" | "closed") {
    await h.db.update(directorySchools).set({ status }).where(eq(directorySchools.id, schoolId));
    undo.push(async () => {
      await h.db.update(directorySchools).set({ status: "active" }).where(eq(directorySchools.id, schoolId));
    });
  }

  /** Ends the live membership of one person at one school until the end of the row. */
  async function revokeMembership(personId: string, schoolId: string) {
    await h.db
      .update(directoryMemberships)
      .set({ revokedAt: PGLITE_NOW })
      .where(and(eq(directoryMemberships.personId, personId), eq(directoryMemberships.schoolId, schoolId)));
    undo.push(async () => {
      await h.db
        .update(directoryMemberships)
        .set({ revokedAt: null })
        .where(and(eq(directoryMemberships.personId, personId), eq(directoryMemberships.schoolId, schoolId)));
    });
  }

  /** Sets the status and end day of the english licence of a school until the end of the row. */
  async function setLicence(schoolId: string, change: { status?: "active" | "expired"; endsOn?: string }) {
    await h.db.update(directoryLicences).set(change).where(eq(directoryLicences.schoolId, schoolId));
    undo.push(async () => {
      await h.db
        .update(directoryLicences)
        .set({ status: "active", endsOn: "2026-12-31" })
        .where(eq(directoryLicences.schoolId, schoolId));
    });
  }

  /** Releases the seat of a person until the end of the row. */
  async function releaseSeat(personId: string) {
    await h.db.update(directoryLicenceSeats).set({ releasedAt: PGLITE_NOW }).where(eq(directoryLicenceSeats.personId, personId));
    undo.push(async () => {
      await h.db.update(directoryLicenceSeats).set({ releasedAt: null }).where(eq(directoryLicenceSeats.personId, personId));
    });
  }

  /** Signs a two-school teacher in (the choice state) and returns the token. */
  async function openChoice(adapter: Adapter, person: Person = T_AB): Promise<string> {
    const login = await adapter.login(passwordRequest(person, "reading"));
    expect(login.schoolChoiceRequired).toBe(true);
    events = [];
    return login.token;
  }

  /** A row that names its own timeout. */
  const row = (name: string, run: () => Promise<void>) => it(name, run, ROW_TIMEOUT);

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    for (const person of [ADMIN_A, T_AB, T_A_ADMIN_B]) {
      await h.db.insert(directoryCredentials).values({ personId: person.id, provider: "credential", passwordHash });
    }
    // The class of school A, one open class login, and the student A as a member.
    await seedPictureClass(h.db, []);
    const [classRow] = await h.db
      .select({ id: directoryClasses.id })
      .from(directoryClasses)
      .where(eq(directoryClasses.classCode, PICTURE_CLASS_CODE));
    const pictureClassId = classRow.id;
    await h.db.insert(directoryClassLoginSessions).values({
      schoolId: PGLITE_SCHOOL_A,
      classId: pictureClassId,
      teacherId: STAFF_IDS.teacherAAdminB,
      codeHash: sha256(CLASS_LOGIN_CODE),
      expiresAt: new Date("2026-12-11T00:00:00Z"),
    });
    await h.db.insert(directoryClassMembers).values({
      classId: pictureClassId,
      personId: STUDENT_A.id,
      schoolId: PGLITE_SCHOOL_A,
      role: "student",
      joinedOn: "2026-01-01",
    });
    // The class code and name rows run in a second class of school A with the picture password off
    // (a separate class); `classId` and `classLoginId` name that class and its class login.
    const off = await seedPictureOffClass(h.db, [STUDENT_A.id], sha256(`${CLASS_LOGIN_CODE}-picture-off`));
    classId = off.classId;
    classLoginId = off.classLoginId;
    // The card and the picture password (1-2-3) of student A, and a card that names school B for a person of school A.
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_A.id,
      schoolId: PGLITE_SCHOOL_A,
      cardTokenHash: sha256(QR_OK),
      pictureHash: await hashPassword(PICTURES.join("-")),
    });
    await h.db.insert(directoryPeople).values({
      id: QR_MISMATCH.id,
      username: QR_MISMATCH.username,
      displayUsername: QR_MISMATCH.username,
      name: "Qr mismatch",
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    });
    await h.db.insert(directoryMemberships).values({
      personId: QR_MISMATCH.id,
      schoolId: PGLITE_SCHOOL_A,
      program: null,
      role: "STUDENT",
      startsOn: "2026-05-04",
      endsOn: null,
    });
    await h.db.insert(directoryStudentCredentials).values({
      personId: QR_MISMATCH.id,
      schoolId: PGLITE_SCHOOL_B,
      cardTokenHash: sha256(QR_MISMATCH_TOKEN),
    });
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
    await h.db.update(directoryClassLoginSessions).set({ closedAt: null });
    h.clearStatements();
  });

  afterEach(async () => {
    while (undo.length > 0) await undo.pop()!();
    undo = [];
  });

  // ---------------------------------------------------------------- A
  describe("A: cross-school ids (AC-15, ACC-5)", () => {
    row("chooseSchool of a school with no live membership is refused with 403 SCHOOL_CHOICE_REFUSED and changes nothing; a member school then works", async () => {
      const adapter = adapterOf();
      const token = await openChoice(adapter);

      const refused = await attempt(() => adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_C }));

      expect(refused.error).toBeInstanceOf(AccountAdapterError);
      expect((refused.error as AccountAdapterError).statusCode).toBe(403);
      expect((refused.error as AccountAdapterError).code).toBe("SCHOOL_CHOICE_REFUSED");
      expect((await sessionRow(token))?.activeSchoolId).toBeNull();
      expect(await chosenEvents()).toEqual([]);

      await adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_B });
      expect((await sessionRow(token))?.activeSchoolId).toBe(PGLITE_SCHOOL_B);
      expect((await chosenEvents()).map((event) => event.schoolId)).toEqual([PGLITE_SCHOOL_B]);
    });

    row("a school id that is not a UUID, or that names no membership, is refused before any write and drops no table", async () => {
      const adapter = adapterOf();
      const token = await openChoice(adapter);
      const values = [
        "",
        "not-a-uuid",
        "' OR '1'='1",
        "../../etc/passwd",
        `${PGLITE_SCHOOL_A}; DROP TABLE sessions`,
        "00000000-0000-0000-0000-000000000000",
      ];
      h.clearStatements();

      for (const schoolId of values) {
        const refused = await attempt(() => adapter.session.chooseSchool({ token, program: "reading", schoolId }));
        expectClientError(refused.error, `schoolId ${JSON.stringify(schoolId)} must be refused`);
      }

      expect(writeStatements(), "no insert, update or delete ran").toEqual([]);
      expect((await sessionRow(token))?.activeSchoolId).toBeNull();
      expect(await chosenEvents()).toEqual([]);
      expect((await h.db.select().from(directorySchools)).length).toBe(3);
    });

    row("a session whose active school names a school with no membership reports the choice state and no school id (fail closed)", async () => {
      await insertSession({ token: "adv-a3-token", personId: T_A_ADMIN_B.id, activeSchoolId: PGLITE_SCHOOL_C });
      const adapter = adapterOf();

      const current = await adapter.getCurrentUser({ token: "adv-a3-token", program: "reading" });

      expect(current).toMatchObject({ schoolChoiceRequired: true, role: null, schoolId: null });
      expect(JSON.stringify(current)).not.toContain(PGLITE_SCHOOL_C);
      const gate = await attempt(() =>
        adapter.requireRole({ token: "adv-a3-token", program: "reading", roles: ["STUDENT", "TEACHER", "ADMIN", "SYSTEM", "INTERN"] }),
      );
      expect((gate.error as AccountAdapterError).statusCode).toBe(403);
    });

    row("when the membership of the active school ends, the session asks for a choice again and never picks the other school (ACC-5)", async () => {
      const adapter = adapterOf();
      const token = await openChoice(adapter);
      await adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_A });
      const before = await adapter.getCurrentUser({ token, program: "reading" });
      expect(before).toMatchObject({ schoolChoiceRequired: false, role: "TEACHER", schoolId: PGLITE_SCHOOL_A });

      await revokeMembership(T_AB.id, PGLITE_SCHOOL_A);
      const after = await adapter.getCurrentUser({ token, program: "reading" });

      expect(after).toMatchObject({ schoolChoiceRequired: true, role: null, schoolId: null });
      expect((await sessionRow(token))?.activeSchoolId, "the row keeps school A; no silent pick of school B").toBe(PGLITE_SCHOOL_A);
    });

    row("a class code of school A with a student of school B is refused; the student of school A signs in with the school of the class", async () => {
      const adapter = adapterOf();

      const crossed = await attempt(() => adapter.login(classCodeRequest(STUDENT_B, "reading")));

      expectClientError(crossed.error, "the student of school B is not a member of the class of school A");
      expect((crossed.error as AccountAdapterError).statusCode).toBe(401);
      expect(await sessionsOf(STUDENT_B.id)).toEqual([]);

      const own = await adapter.login(classCodeRequest(STUDENT_A, "reading"));
      expect(own).toMatchObject({ authStrength: "code_only" });
      expect(own.user).toMatchObject({ schoolId: PGLITE_SCHOOL_A, role: "STUDENT", schoolChoiceRequired: false });
      expect((await sessionRow(own.token))?.activeSchoolId).toBe(PGLITE_SCHOOL_A);
    });

    row("a QR card whose credential names another school than the person is refused; a matching card signs in", async () => {
      const adapter = adapterOf();

      const mismatch = await attempt(() => adapter.login(qrRequest(QR_MISMATCH_TOKEN, "reading")));

      expectClientError(mismatch.error, "the card school and the person school differ");
      expect((mismatch.error as AccountAdapterError).statusCode).toBe(401);
      expect(await sessionsOf(QR_MISMATCH.id)).toEqual([]);

      const ok = await adapter.login(qrRequest(QR_OK, "reading"));
      expect(ok.user).toMatchObject({ id: STUDENT_A.id, schoolId: PGLITE_SCHOOL_A, role: "STUDENT" });
    });

    row("a picture password login of a student of school B in the class of school A is refused; the right sequence of student A signs in with full strength", async () => {
      const adapter = adapterOf();

      const crossed = await attempt(() => adapter.login(pictureRequest(STUDENT_B, PICTURES)));
      expectClientError(crossed.error, "student B is not in the class of school A");
      expect((crossed.error as AccountAdapterError).statusCode).toBe(401);
      expect(await sessionsOf(STUDENT_B.id)).toEqual([]);

      const wrong = await attempt(() => adapter.login(pictureRequest(STUDENT_A, [3, 2, 1])));
      expect((wrong.error as AccountAdapterError).statusCode).toBe(401);
      expect(await sessionsOf(STUDENT_A.id)).toEqual([]);

      const ok = await adapter.login(pictureRequest(STUDENT_A, PICTURES));
      expect(ok).toMatchObject({ authStrength: "full" });
      expect(ok.user).toMatchObject({ id: STUDENT_A.id, schoolId: PGLITE_SCHOOL_A, role: "STUDENT" });
    });

    row("a revoked teacher does not change the access of the students of that teacher (ACC-6)", async () => {
      const adapter = adapterOf();
      const student = await adapter.login(qrRequest(QR_OK, "reading"));

      await revokeMembership(T_A_ADMIN_B.id, PGLITE_SCHOOL_A);

      expect(await adapter.getCurrentUser({ token: student.token, program: "reading" })).toEqual(student.user);
    });

    row("resolveSignIn limited to a school without a live membership reports no role, no school and no access decision", async () => {
      const port = createDirectoryPort({ db: h.portDb });

      const foreign = await port.resolveSignIn({ personId: STUDENT_A.id, program: "reading", now: clock, schoolId: PGLITE_SCHOOL_B });
      expect(foreign).toMatchObject({ role: null, activeSchoolId: null, access: null });

      await revokeMembership(T_AB.id, PGLITE_SCHOOL_B);
      const ended = await port.resolveSignIn({ personId: T_AB.id, program: "reading", now: clock, schoolId: PGLITE_SCHOOL_B });
      expect(ended).toMatchObject({ role: null, activeSchoolId: null, access: null });

      const member = await port.resolveSignIn({ personId: T_AB.id, program: "reading", now: clock, schoolId: PGLITE_SCHOOL_A });
      expect(member).toMatchObject({ role: "TEACHER", activeSchoolId: PGLITE_SCHOOL_A });
    });
  });

  // ---------------------------------------------------------------- B
  describe("B: a request value or header never sets the school (ACC-5)", () => {
    row("a password login with school keys in the request keeps the choice state and stores no school", async () => {
      const adapter = adapterOf();
      const extra = {
        schoolId: PGLITE_SCHOOL_B,
        activeSchoolId: PGLITE_SCHOOL_B,
        school_id: PGLITE_SCHOOL_B,
        active_school_id: PGLITE_SCHOOL_B,
        headers: { "x-school-id": PGLITE_SCHOOL_B },
        "x-school-id": PGLITE_SCHOOL_B,
      };

      const outcome = await attempt(() => adapter.login(passwordRequest(T_AB, "reading", extra)));

      if (outcome.error) {
        expectClientError(outcome.error, "a refusal is allowed");
        expect(await sessionsOf(T_AB.id)).toEqual([]);
      } else {
        expect(outcome.value?.schoolChoiceRequired).toBe(true);
        expect(outcome.value?.user).toMatchObject({ role: null, schoolId: null });
        expect((await sessionRow(outcome.value!.token))?.activeSchoolId).toBeNull();
      }
    });

    row("a student login with a school key is refused by the strict schema and writes nothing", async () => {
      const adapter = adapterOf();
      h.clearStatements();

      const classCode = await attempt(() => adapter.login(classCodeRequest(STUDENT_A, "reading", { schoolId: PGLITE_SCHOOL_B })));
      const qr = await attempt(() => adapter.login({ ...qrRequest(QR_OK, "reading"), activeSchoolId: PGLITE_SCHOOL_B } as LoginRequest));

      expectClientError(classCode.error, "class_code_name with schoolId");
      expectClientError(qr.error, "qr_card with activeSchoolId");
      expect(await sessionsOf(STUDENT_A.id)).toEqual([]);
      expect(writeStatements()).toEqual([]);
    });

    row("getCurrentUser and requireRole ignore a school id in the request or in the page", async () => {
      const adapter = adapterOf();
      const token = await openChoice(adapter);
      await adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_A });

      const asked = await adapter.getCurrentUser({ token, program: "reading", schoolId: PGLITE_SCHOOL_B, page: { schoolId: PGLITE_SCHOOL_B } });
      const gated = await adapter.requireRole({
        token,
        program: "reading",
        roles: ["TEACHER"],
        schoolId: PGLITE_SCHOOL_B,
      } as never);

      expect(asked).toMatchObject({ schoolId: PGLITE_SCHOOL_A, role: "TEACHER" });
      expect(gated).toMatchObject({ schoolId: PGLITE_SCHOOL_A, role: "TEACHER" });
    });

    row("a choice-state session stays in the choice state when getCurrentUser names a school", async () => {
      const adapter = adapterOf();
      const token = await openChoice(adapter);

      const asked = await adapter.getCurrentUser({ token, program: "reading", schoolId: PGLITE_SCHOOL_A });

      expect(asked).toMatchObject({ schoolChoiceRequired: true, role: null, schoolId: null });
      expect((await sessionRow(token))?.activeSchoolId).toBeNull();
    });

    row("chooseSchool stores the school of its own schoolId field, not a school key that rides along", async () => {
      const adapter = adapterOf();
      const token = await openChoice(adapter);

      await adapter.session.chooseSchool({
        token,
        program: "reading",
        schoolId: PGLITE_SCHOOL_A,
        activeSchoolId: PGLITE_SCHOOL_B,
        school_id: PGLITE_SCHOOL_B,
        headers: { "x-school-id": PGLITE_SCHOOL_B },
      } as never);

      expect((await sessionRow(token))?.activeSchoolId).toBe(PGLITE_SCHOOL_A);
      expect((await chosenEvents()).map((event) => event.schoolId)).toEqual([PGLITE_SCHOOL_A]);
    });

    row("session.create with an active school that has no membership gives a session that reads as the choice state", async () => {
      const adapter = adapterOf();

      const created = await adapter.session.create({
        userId: T_A_ADMIN_B.id,
        program: "reading",
        activeSchoolId: PGLITE_SCHOOL_C,
      } as never);
      const current = await adapter.getCurrentUser({ token: created.token, program: "reading" });

      expect(current).toMatchObject({ schoolChoiceRequired: true, role: null, schoolId: null });
    });
  });

  // ---------------------------------------------------------------- C
  describe("C: a code_only row with no class id (SES-14)", () => {
    row("the table refuses a code_only row with no class id, and with no class login or no program", async () => {
      const attempts = [
        { name: "no class id", classId: null, classLoginSessionId: classLoginId, originProgram: "reading" as const },
        { name: "no class login", classId, classLoginSessionId: null, originProgram: "reading" as const },
        { name: "no origin program", classId, classLoginSessionId: classLoginId, originProgram: null },
      ];
      for (const [index, item] of attempts.entries()) {
        const result = await attempt(() =>
          insertSession({
            token: `adv-c1-${index}`,
            personId: STUDENT_A.id,
            activeSchoolId: PGLITE_SCHOOL_A,
            authStrength: "code_only",
            classId: item.classId,
            classLoginSessionId: item.classLoginSessionId,
            originProgram: item.originProgram,
          }),
        );
        expect(result.error, `code_only with ${item.name} must be refused by the check`).not.toBeNull();
      }
      expect(await sessionsOf(STUDENT_A.id)).toEqual([]);
    });

    row("the port refuses a code_only session with no class id and writes no row", async () => {
      const port = createDirectoryPort({ db: h.portDb });

      const result = await attempt(() =>
        port.createSession({
          id: "adv-c2",
          token_hash: sha256("adv-c2"),
          person_id: STUDENT_A.id,
          expires_at: "2026-12-12T00:00:00.000Z",
          auth_strength: "code_only",
          idle_timeout_seconds: 1800,
          origin_program: "reading",
          active_school_id: PGLITE_SCHOOL_A,
          class_id: null,
          class_login_session_id: null,
          ip_address: null,
          user_agent: null,
        }),
      );

      expect(result.error).not.toBeNull();
      expect(await sessionsOf(STUDENT_A.id)).toEqual([]);
    });

    row("closing the class login deletes its code_only session at once, a second close changes nothing, and a new code login is refused", async () => {
      const adapter = adapterOf();
      const login = await adapter.login(classCodeRequest(STUDENT_A, "reading"));
      const page = { allowCodeOnly: true, classId };
      expect(await adapter.getCurrentUser({ token: login.token, program: "reading", page })).not.toBeNull();

      await adapter.session.closeClassLogin({ classLoginSessionId: classLoginId } as never);

      expect(await sessionRow(login.token)).toBeNull();
      expect(await adapter.getCurrentUser({ token: login.token, program: "reading", page })).toBeNull();
      const again = await attempt(() => adapter.session.closeClassLogin({ classLoginSessionId: classLoginId } as never));
      expect(again.error).toBeNull();
      const relogin = await attempt(() => adapter.login(classCodeRequest(STUDENT_A, "reading")));
      expect((relogin.error as AccountAdapterError).statusCode).toBe(401);
    });

    row("a code_only session is refused without the page flag, for another class, and for another program; chooseSchool refuses it before any write", async () => {
      const adapter = adapterOf();
      const login = await adapter.login(classCodeRequest(STUDENT_A, "reading"));
      const token = login.token;
      const otherClass = "00000000-0000-4000-8000-00000000c1a5";

      expect(await adapter.getCurrentUser({ token, program: "reading" })).toBeNull();
      expect(await adapter.getCurrentUser({ token, program: "reading", page: { allowCodeOnly: false, classId } })).toBeNull();
      expect(await adapter.getCurrentUser({ token, program: "reading", page: { allowCodeOnly: true, classId: otherClass } })).toBeNull();
      expect(await adapter.getCurrentUser({ token, program: "science", page: { allowCodeOnly: true, classId } })).toBeNull();
      const gated = await attempt(() => adapter.requireUser({ token, program: "reading" }));
      expect((gated.error as AccountAdapterError).statusCode).toBe(403);

      h.clearStatements();
      const choose = await attempt(() => adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_A }));
      expect((choose.error as AccountAdapterError).statusCode).toBe(403);
      expect(writeStatements(), "refused before any write").toEqual([]);
      expect((await sessionRow(token))?.activeSchoolId).toBe(PGLITE_SCHOOL_A);
      expect(await chosenEvents()).toEqual([]);
    });
  });

  // ---------------------------------------------------------------- D
  describe("D: the rate limit bucket at the exact window edge (SES-16)", () => {
    const BUCKET = { kind: "username" as const, key: "edge-user" };

    /** Builds the real limiter over the real port. */
    function limiterOf() {
      return createLoginRateLimit({ db: createDirectoryPort({ db: h.portDb }), now: () => clock });
    }

    /** Reads the stored bucket. */
    async function storedBucket(kind: "username" | "ip", identifier: string) {
      const rows = await h.db
        .select()
        .from(directoryLoginRateLimits)
        .where(and(eq(directoryLoginRateLimits.kind, kind), eq(directoryLoginRateLimits.identifier, identifier)));
      return rows[0] ?? null;
    }

    row("D1: a full username bucket refuses 1 ms before the window ends and allows at the exact end", async () => {
      const limiter = limiterOf();
      for (let index = 0; index < 5; index += 1) await limiter.recordFailure(BUCKET);
      const start = clock.getTime();

      clock = new Date(start + WINDOW_MS - 1);
      expect(await limiter.consume(BUCKET)).toEqual({ allowed: false, remaining: 0, retry_after_seconds: 1 });
      clock = new Date(start + WINDOW_MS);
      expect(await limiter.consume(BUCKET)).toMatchObject({ allowed: true, remaining: 5, retry_after_seconds: null });
      clock = new Date(start + WINDOW_MS + 1);
      expect(await limiter.consume(BUCKET)).toMatchObject({ allowed: true });
    });

    row("D2: a failure at the exact window end opens a new window with count 1; a failure 1 ms earlier keeps the old window", async () => {
      const limiter = limiterOf();
      for (let index = 0; index < 5; index += 1) await limiter.recordFailure(BUCKET);
      const start = clock.getTime();

      clock = new Date(start + WINDOW_MS - 1);
      await limiter.recordFailure(BUCKET);
      const inside = await storedBucket("username", BUCKET.key);
      expect(inside?.failedCount).toBe(6);
      expect(inside?.windowStart.getTime(), "a failure inside the window does not slide it").toBe(start);

      clock = new Date(start + WINDOW_MS);
      await limiter.recordFailure(BUCKET);
      const edge = await storedBucket("username", BUCKET.key);
      expect(edge?.failedCount).toBe(1);
      expect(edge?.windowStart.getTime()).toBe(start + WINDOW_MS);
      expect(await limiter.consume(BUCKET)).toMatchObject({ allowed: true, remaining: 4 });
    });

    row("D3: the username bucket refuses at 5 failures and not at 4; the IP bucket refuses at 30 and not at 29", async () => {
      const limiter = limiterOf();
      const ip = { kind: "ip" as const, key: "198.51.100.77" };
      for (let index = 0; index < 4; index += 1) await limiter.recordFailure(BUCKET);
      expect(await limiter.consume(BUCKET)).toMatchObject({ allowed: true, remaining: 1 });
      await limiter.recordFailure(BUCKET);
      expect(await limiter.consume(BUCKET)).toMatchObject({ allowed: false, remaining: 0 });

      for (let index = 0; index < 29; index += 1) await limiter.recordFailure(ip);
      expect(await limiter.consume(ip)).toMatchObject({ allowed: true, remaining: 1 });
      await limiter.recordFailure(ip);
      expect(await limiter.consume(ip)).toMatchObject({ allowed: false, remaining: 0 });
    });

    row("D4: through the adapter, a correct password is refused with 429 until the exact window end and then signs in; a failure at the end counts 1", async () => {
      const adapter = adapterOf({ rateLimit: "real" });
      const start = clock.getTime();
      for (let index = 0; index < 5; index += 1) {
        const wrong = await attempt(() => adapter.login(passwordRequest(T_AB, "reading", { password: "wrong-password-value", ip: undefined })));
        expect((wrong.error as AccountAdapterError).statusCode).toBe(401);
      }

      const blocked = await attempt(() => adapter.login(passwordRequest(T_AB, "reading", { ip: undefined })));
      expect((blocked.error as AccountAdapterError).statusCode).toBe(429);
      expect((blocked.error as AccountAdapterError).retryAfterSeconds).toBe(900);
      expect(await sessionsOf(T_AB.id)).toEqual([]);

      clock = new Date(start + WINDOW_MS - 1);
      const late = await attempt(() => adapter.login(passwordRequest(T_AB, "reading", { ip: undefined })));
      expect((late.error as AccountAdapterError).statusCode).toBe(429);
      expect((late.error as AccountAdapterError).retryAfterSeconds).toBe(1);

      clock = new Date(start + WINDOW_MS);
      const edge = await adapter.login(passwordRequest(T_AB, "reading", { ip: undefined }));
      expect(edge.user.id).toBe(T_AB.id);

      const wrongAtEdge = await attempt(() => adapter.login(passwordRequest(T_AB, "reading", { password: "wrong-password-value", ip: undefined })));
      expect((wrongAtEdge.error as AccountAdapterError).statusCode).toBe(401);
      const bucket = await storedBucket("username", T_AB.username);
      expect(bucket?.failedCount, "the old window ended, so this failure is the first of a new window").toBe(1);
    });

    row("D5: case, spacing and full-width forms of one username share one bucket", async () => {
      const adapter = adapterOf({ rateLimit: "real" });
      const forms = ["Ghost-User", "ghost-user", " GHOST-USER ", "ＧＨＯＳＴ-ＵＳＥＲ", "gHoSt-uSeR"];
      for (const username of forms) {
        const wrong = await attempt(() => adapter.login({ username, password: "wrong-password-value", program: "reading" } as LoginRequest));
        expect((wrong.error as AccountAdapterError).statusCode).toBe(401);
      }

      const sixth = await attempt(() => adapter.login({ username: "GHOST-user", password: "wrong-password-value", program: "reading" } as LoginRequest));

      expect((sixth.error as AccountAdapterError).statusCode).toBe(429);
      expect((await h.db.select().from(directoryLoginRateLimits)).map((bucket) => bucket.identifier)).toEqual(["ghost-user"]);
    });

    row("D6: a username bucket and an IP bucket with the same text are two buckets", async () => {
      const limiter = limiterOf();
      for (let index = 0; index < 5; index += 1) await limiter.recordFailure({ kind: "username", key: "203.0.113.9" });

      expect(await limiter.consume({ kind: "username", key: "203.0.113.9" })).toMatchObject({ allowed: false });
      expect(await limiter.consume({ kind: "ip", key: "203.0.113.9" })).toMatchObject({ allowed: true, remaining: 30 });
    });
  });

  // ---------------------------------------------------------------- E
  describe("E: a username claim by a second owner (USR-1, USR-2, USR-10)", () => {
    const actor = () => adminActor(ADMIN_A.id, PGLITE_SCHOOL_A);

    /** The claim request of one owner. */
    function claimInput(over: Record<string, unknown> = {}) {
      return {
        username: "advname01",
        kind: "person",
        role: "STUDENT",
        program: "reading",
        school_id: PGLITE_SCHOOL_A,
        person_id: STUDENT_A.id,
        local_id: null,
        email: null,
        ...over,
      };
    }

    /** The claim rows of one canonical form. */
    async function claimsOf(canonical: string) {
      return h.db.select().from(directoryUsernameClaims).where(eq(directoryUsernameClaims.canonical, canonical));
    }

    /** The refusal audit rows. */
    async function refusalRows() {
      return h.db.select().from(directoryAuditEvents).where(eq(directoryAuditEvents.action, "username_claim_refused"));
    }

    row("a second person claiming the same name in another program with other letters is refused; the audit row holds ids only", async () => {
      const first = await claimUsername({ db: h.portDb, actor: actor(), input: claimInput({ username: "AdvName01" }) });
      expect(first).toEqual({ canonical: "advname01" });

      const second = await claimUsername({
        db: h.portDb,
        actor: actor(),
        input: claimInput({ username: " ADVNAME01 ", program: "science", person_id: STUDENT_A2.id }),
      });

      expect(second).toEqual({ reason: "username_taken", canonical: "advname01" });
      const claims = await claimsOf("advname01");
      expect(claims.map((claim) => [claim.program, claim.personId])).toEqual([["reading", STUDENT_A.id]]);
      const audits = await refusalRows();
      expect(audits).toHaveLength(1);
      expect(audits[0]).toMatchObject({ reason: "username_taken", targetId: STUDENT_A.id, schoolId: PGLITE_SCHOOL_A });
      expect(JSON.stringify(audits[0]).toLowerCase()).not.toContain("advname01");
    });

    row("the owner repeats a claim and changes nothing; the second owner in the same program is refused with a reason, not a key violation", async () => {
      await claimUsername({ db: h.portDb, actor: actor(), input: claimInput() });

      const repeat = await claimUsername({ db: h.portDb, actor: actor(), input: claimInput() });
      expect(repeat).toEqual({ canonical: "advname01" });
      expect(await claimsOf("advname01")).toHaveLength(1);

      const rival = await attempt(() => claimUsername({ db: h.portDb, actor: actor(), input: claimInput({ person_id: STUDENT_A2.id }) }));
      expect(rival.error).toBeNull();
      expect(rival.value).toEqual({ reason: "username_taken", canonical: "advname01" });
    });

    row("a name that is the username of another person is refused, and the person may claim its own username", async () => {
      const rival = await claimUsername({ db: h.portDb, actor: actor(), input: claimInput({ username: "BlueTiger47", person_id: STUDENT_A2.id }) });
      expect(rival).toEqual({ reason: "username_taken", canonical: "bluetiger47" });

      const own = await claimUsername({ db: h.portDb, actor: actor(), input: claimInput({ username: "bluetiger47", person_id: STUDENT_A.id }) });
      expect(own).toEqual({ canonical: "bluetiger47" });
    });

    row("an e-mail that another person holds is refused with email_in_use, in any letter case and spacing", async () => {
      const result = await claimUsername({
        db: h.portDb,
        actor: actor(),
        input: claimInput({
          username: "advteach01@school-a.example",
          role: "TEACHER",
          person_id: T_AB.id,
          email: "  ADMIN-A@School-A.example ",
        }),
      });

      expect(result).toEqual({ reason: "email_in_use", canonical: "advteach01@school-a.example" });
      expect(await claimsOf("advteach01@school-a.example")).toEqual([]);
    });

    row("two claims of one name by two persons at once give one success and one refusal (serialized run; lock contention not proven, R-11)", async () => {
      const [one, two] = await Promise.all([
        claimUsername({ db: h.portDb, actor: actor(), input: claimInput({ username: "advrace01", program: "reading", person_id: STUDENT_A.id }) }),
        claimUsername({ db: h.portDb, actor: actor(), input: claimInput({ username: "AdvRace01", program: "science", person_id: STUDENT_A2.id }) }),
      ]);

      const outcomes = [one, two].map((result) => ("reason" in result ? result.reason : "ok")).sort();
      expect(outcomes).toEqual(["ok", "username_taken"]);
      expect(await claimsOf("advrace01")).toHaveLength(1);
    });
  });

  // ---------------------------------------------------------------- F
  describe("F: login equals getCurrentUser under interleavings; refusal before any write (D35, FR-5)", () => {
    /** Wraps `resolveSignIn` so that `between` runs once after the first sign-in read. */
    function afterSignInRead(between: () => Promise<void>) {
      return (base: Port): Port => {
        let done = false;
        return {
          ...base,
          resolveSignIn: async (request) => {
            const result = await base.resolveSignIn(request);
            if (!done) {
              done = true;
              await between();
            }
            return result;
          },
        };
      };
    }

    /** Asserts that the stored session never reads as more than the login reported. */
    async function expectNoUpgrade(
      adapter: Adapter,
      login: Awaited<ReturnType<Adapter["login"]>>,
      page?: { allowCodeOnly: boolean; classId: string },
    ) {
      const current = await adapter.getCurrentUser({ token: login.token, program: "reading", ...(page ? { page } : {}) });
      const failedClosed = current === null || current.schoolChoiceRequired === true;
      expect(
        failedClosed || JSON.stringify(current) === JSON.stringify(login.user),
        `login ${JSON.stringify(login.user)} then getCurrentUser ${JSON.stringify(current)}`,
      ).toBe(true);
    }

    const matrix = [
      {
        name: "password staff, membership revoked between the read and the write",
        login: () => passwordRequest(ADMIN_A, "reading"),
        between: () => revokeMembership(ADMIN_A.id, PGLITE_SCHOOL_A),
      },
      {
        name: "password staff, licence ended between the read and the write",
        login: () => passwordRequest(ADMIN_A, "reading"),
        between: () => setLicence(PGLITE_SCHOOL_A, { status: "expired" }),
      },
      {
        name: "qr_card student, seat released between the read and the write",
        login: () => qrRequest(QR_OK, "reading"),
        between: () => releaseSeat(STUDENT_A.id),
      },
      {
        name: "qr_card student, membership revoked between the read and the write",
        login: () => qrRequest(QR_OK, "reading"),
        between: () => revokeMembership(STUDENT_A.id, PGLITE_SCHOOL_A),
      },
      {
        name: "class code student, licence ended between the read and the write",
        login: () => classCodeRequest(STUDENT_A, "reading"),
        between: () => setLicence(PGLITE_SCHOOL_A, { status: "expired" }),
        page: { allowCodeOnly: true, classId: "" },
      },
    ];

    for (const item of matrix) {
      row(`${item.name}: the stored session never reads as more than the login reported`, async () => {
        let ran = 0;
        const adapter = adapterOf({
          wrap: afterSignInRead(async () => {
            ran += 1;
            await item.between();
          }),
        });

        const login = await adapter.login(item.login());
        const page = item.page ? { allowCodeOnly: true, classId } : undefined;

        expect(ran, "the interleaving ran once between the read and the write").toBe(1);
        expect(login.token).toMatch(/^[0-9a-f]{64}$/);
        expect(login.user.schoolChoiceRequired, "the stale read reported a chosen user, so there is something to lose").toBe(false);
        await expectNoUpgrade(adapter, login, page);
        const personRows = await sessionsOf(login.user.id);
        expect(personRows).toHaveLength(1);
      });
    }

    row("two parallel sign-ins of one student leave one session (serialized run; the real lock is not proven, R-11)", async () => {
      const adapter = adapterOf();

      await Promise.all([adapter.login(qrRequest(QR_OK, "reading")), adapter.login(qrRequest(QR_OK, "reading"))]);

      expect(await sessionsOf(STUDENT_A.id)).toHaveLength(1);
    });

    row("twelve staff sign-ins keep ten live sessions; the two oldest tokens end and the newest works (SES-4)", async () => {
      const adapter = adapterOf();
      const tokens: string[] = [];
      for (let index = 0; index < 12; index += 1) {
        tokens.push((await adapter.login(passwordRequest(ADMIN_A, "reading"))).token);
      }

      expect(await sessionsOf(ADMIN_A.id)).toHaveLength(10);
      expect(await sessionRow(tokens[0])).toBeNull();
      expect(await sessionRow(tokens[1])).toBeNull();
      expect(await sessionRow(tokens[2])).not.toBeNull();
      expect(await adapter.getCurrentUser({ token: tokens[11], program: "reading" })).toMatchObject({ role: "ADMIN" });
      expect(await adapter.getCurrentUser({ token: tokens[0], program: "reading" })).toBeNull();
    });

    row("twelve parallel staff sign-ins keep ten sessions (serialized run; the real lock is not proven, R-11)", async () => {
      const adapter = adapterOf();

      const results = await Promise.all(Array.from({ length: 12 }, () => adapter.login(passwordRequest(ADMIN_A, "reading"))));

      expect(results).toHaveLength(12);
      expect(await sessionsOf(ADMIN_A.id)).toHaveLength(10);
    });

    row("a suspended school refuses login with no write, and the stored session of its admin reads as refused (ACC-9 school_inactive)", async () => {
      const adapter = adapterOf();
      await insertSession({ token: "adv-f10-token", personId: ADMIN_A.id, activeSchoolId: PGLITE_SCHOOL_A });
      expect(await adapter.getCurrentUser({ token: "adv-f10-token", program: "reading" })).toMatchObject({ role: "ADMIN" });

      await setSchoolStatus(PGLITE_SCHOOL_A, "suspended");
      h.clearStatements();

      expect(await adapter.getCurrentUser({ token: "adv-f10-token", program: "reading" })).toBeNull();
      const gate = await attempt(() => adapter.requireUser({ token: "adv-f10-token", program: "reading" }));
      expect((gate.error as AccountAdapterError).statusCode).toBe(403);
      const login = await attempt(() => adapter.login(passwordRequest(ADMIN_A, "reading")));
      expect((login.error as AccountAdapterError).statusCode).toBe(403);
      const student = await attempt(() => adapter.login(qrRequest(QR_OK, "reading")));
      expect((student.error as AccountAdapterError).statusCode).toBe(403);
      expect(writeStatements(), "every refusal ran before any write").toEqual([]);
    });

    row("a membership that ends between the validation and the transaction refuses the choice with no event and no change", async () => {
      let revoked = false;
      const adapter = adapterOf({
        wrap: (base) => ({
          ...base,
          transaction: async (run) => {
            if (!revoked) {
              revoked = true;
              await revokeMembership(T_AB.id, PGLITE_SCHOOL_B);
            }
            return base.transaction(run);
          },
        }),
      });
      const token = await openChoice(adapter);
      revoked = false;

      const refused = await attempt(() => adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_B }));

      expect(revoked, "the interleaving ran").toBe(true);
      expect((refused.error as AccountAdapterError).statusCode).toBe(403);
      expect((refused.error as AccountAdapterError).code).toBe("SCHOOL_CHOICE_REFUSED");
      expect((await sessionRow(token))?.activeSchoolId).toBeNull();
      expect(await chosenEvents()).toEqual([]);
    });

    row("across the Bangkok midnight, a licence that ends that day gives a login at 23:59:59 and a refusal with no write at 00:00:00", async () => {
      await setLicence(PGLITE_SCHOOL_A, { endsOn: "2026-12-10" });
      const adapter = adapterOf();

      clock = new Date("2026-12-10T16:59:59Z");
      const before = await adapter.login(passwordRequest(ADMIN_A, "reading"));
      expect(before.user).toMatchObject({ role: "ADMIN", schoolId: PGLITE_SCHOOL_A });
      expect(await adapter.getCurrentUser({ token: before.token, program: "reading" })).toEqual(before.user);

      clock = new Date("2026-12-10T17:00:00Z");
      expect(await adapter.getCurrentUser({ token: before.token, program: "reading" }), "the licence ended with the Bangkok day").toBeNull();
      h.clearStatements();
      const after = await attempt(() => adapter.login(passwordRequest(ADMIN_A, "reading")));
      expect((after.error as AccountAdapterError).statusCode).toBe(403);
      expect(writeStatements(), "a refused login writes nothing").toEqual([]);
    });

    row("an unknown program is refused before any write for every odd form of the value", async () => {
      const adapter = adapterOf();
      const token = await openChoice(adapter);
      const values: unknown[] = [
        "constructor",
        "__proto__",
        "toString",
        "hasOwnProperty",
        "Reading",
        "reading\u0000",
        "reading;science",
        "x".repeat(10_000),
        123,
        ["reading"],
        { toString: "reading" },
        null,
        true,
      ];
      h.clearStatements();

      for (const program of values) {
        const refused = await attempt(() => adapter.session.chooseSchool({ token, program, schoolId: PGLITE_SCHOOL_A } as never));
        expectClientError(refused.error, `program ${JSON.stringify(program)?.slice(0, 40)}`);
      }

      expect(writeStatements()).toEqual([]);
      expect((await sessionRow(token))?.activeSchoolId).toBeNull();
      expect(await chosenEvents()).toEqual([]);
    });

    row("a refused password login (no licence for the program) writes nothing at all", async () => {
      const adapter = adapterOf();
      h.clearStatements();

      const refused = await attempt(() => adapter.login(passwordRequest(ADMIN_A, "science")));

      expect((refused.error as AccountAdapterError).statusCode).toBe(403);
      expect(writeStatements()).toEqual([]);
      expect(events.filter((event) => event.action === "auth.login")).toEqual([]);
    });

    row("a refused qr login of a student with no seat writes nothing, and the person keeps an earlier session", async () => {
      const adapter = adapterOf();
      const earlier = await adapter.login(qrRequest(QR_OK, "reading"));
      await releaseSeat(STUDENT_A.id);
      h.clearStatements();

      const refused = await attempt(() => adapter.login(qrRequest(QR_OK, "reading")));

      expect((refused.error as AccountAdapterError).statusCode).toBe(403);
      expect(writeStatements()).toEqual([]);
      expect(await sessionRow(earlier.token), "the one-device rule did not run for a refused login").not.toBeNull();
    });
  });
});
