import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { AccountAdapterError, createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import { directoryResolveStudentLoginResultSchema } from "@reading-advantage/types/directory";
import {
  directoryAuditEvents,
  directoryClassLoginSessions,
  directoryClassMembers,
  directoryClasses,
  directoryCredentials,
  directoryLicenceSeats,
  directorySessions,
  directoryStudentCredentials,
} from "@reading-advantage/db/directory/schema";
import { createDirectoryPort } from "../port.js";
import {
  createDirectoryPglite,
  PGLITE_NOW,
  PGLITE_SCHOOL_A,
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
 * Phase 3 follow-up on PGlite: the session cap and the sign-in result.
 *
 * The cap of ten live sessions (SES-4, FR-5,
 * archived spec.md:223-224) takes one explicit instant under the person lock and passes it to
 * the count and to the trim. The port keeps no instant between two calls. A row that ends
 * while the request waits for the lock must not push one live session too many out, and the
 * count of another person on the same handle must not change the trim.
 *
 * The result of one student sign-in is a discriminated union with the
 * literal key `outcome` ("signed_in" or "refused"). An unknown refusal value fails to parse.
 * The refused member names `refusal` and carries no `person` and no `classLogin`, so a
 * caller cannot mint a session from a refusal.
 *
 * The 401 cases (a non-member and a closed class login) come before the 403 of the
 * picture password. They hold in a picture-on class too (positive guards, pass now).
 *
 * In mode directory the QR card and the picture password need an open
 * class login, as today's code does (`card-token.ts:55-80`, `picture-password.ts:104`,
 * `class-session.ts:254-269`). The QR card also needs a class membership in a class with an
 * open class login. A refusal is 401 INVALID_CREDENTIALS, with no session and no event.
 */

const PASSWORD = "correct-horse-battery";
const ROW_TIMEOUT = 30_000;
const PICTURES = [1, 2, 3];
const DAY_MS = 24 * 60 * 60 * 1000;
const WAIT_MS = 5000;
const OPEN_UNTIL = new Date("2026-12-11T00:00:00Z");

/** One person of the file. */
interface Person {
  id: string;
  username: string;
}

/** ADMIN of school A only. */
const ADMIN_A: Person = { id: STAFF_IDS.adminA, username: "admin-a@school-a.example" };
/** A second staff person of school A, used as the other person of a shared handle. */
const OTHER_STAFF: Person = { id: STAFF_IDS.teacherAB, username: "teacher-ab@school-a.example" };
/** The student of school A: a member of the picture-on class and of the picture-off class. */
const STUDENT_A: Person = { id: "pg_person_a_1", username: "bluetiger47" };
/** The second student of school A: a member of the picture-off class only. */
const STUDENT_A2: Person = { id: STAFF_IDS.studentA2, username: "greenfrog52" };
/** A student of school A that is a member of no class. */
const STUDENT_NOCLASS: Person = { id: "pg_r12_noclass", username: "pgr12noclass" };

const QR_A = "r12-qr-student-a";
const QR_A2 = "r12-qr-student-a2";
const QR_NOCLASS = "r12-qr-noclass";

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

describe("one cap instant, one result union, the 401 order, and an open class login for the QR card and the picture password", () => {
  let h: DirectoryPglite;
  let clock: Date;
  let events: Array<{ action: string }>;

  type Adapter = ReturnType<typeof createAccountAdapter>;
  type LoginRequest = Parameters<Adapter["login"]>[0];
  type Port = ReturnType<typeof createDirectoryPort>;

  /** Builds the adapter over a port with an open rate limit. */
  function adapterOf(port: Port = createDirectoryPort({ db: h.portDb })): Adapter {
    return createAccountAdapter({
      store: "directory",
      port,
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

  /**
   * Wraps a port so that the person lock moves the adapter clock by `WAIT_MS`.
   * This models a row that ends while the request waits for the lock.
   */
  function portWithLockWait(base: Port): Port {
    const wrap = (port: Port): Port => ({
      ...port,
      lockPerson: async (request) => {
        await port.lockPerson(request);
        clock = new Date(clock.getTime() + WAIT_MS);
      },
      transaction: (run) => port.transaction((inner) => run(wrap(inner as Port))),
    });
    return wrap(base);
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

  /** The login request of the QR card method. */
  function qrRequest(token: string): LoginRequest {
    return { method: "qr_card", token, program: "reading", ip: "203.0.113.51", userAgent: "pglite" } as LoginRequest;
  }

  /** The login request of the picture password method in the picture-on class. */
  function pictureRequest(person: Person, pictures: number[]): LoginRequest {
    return {
      method: "picture_password",
      classCode: PICTURE_CLASS_CODE,
      studentId: person.id,
      pictures,
      program: "reading",
      ip: "203.0.113.52",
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

  /** The code of an adapter error, or null. */
  function codeOf(error: unknown): string | null {
    return error instanceof AccountAdapterError ? error.code : null;
  }

  /** The session rows of a person. */
  async function sessionsOf(personId: string) {
    return h.db.select().from(directorySessions).where(eq(directorySessions.personId, personId));
  }

  /** The session rows of a person that are live at one instant. */
  async function liveAt(personId: string, at: Date) {
    return (await sessionsOf(personId)).filter((session) => session.expiresAt.getTime() > at.getTime());
  }

  /** Reads the session row of a token. */
  async function sessionRow(token: string) {
    const rows = await h.db.select().from(directorySessions).where(eq(directorySessions.tokenHash, sha256(token)));
    return rows[0] ?? null;
  }

  /** The `auth.login` events. */
  function loginEvents() {
    return events.filter((event) => event.action === "auth.login");
  }

  /** Inserts one session row of a person straight into the table. */
  async function insertSession(row: { token: string; personId: string; expiresAt: Date; createdAt: Date }) {
    await h.db.insert(directorySessions).values({
      id: `r12_${sha256(row.token).slice(0, 20)}`,
      tokenHash: sha256(row.token),
      personId: row.personId,
      expiresAt: row.expiresAt,
      authStrength: "full",
      activeSchoolId: PGLITE_SCHOOL_A,
      originProgram: "reading",
      classId: null,
      classLoginSessionId: null,
      idleTimeoutSeconds: null,
      lastSeenAt: row.createdAt,
      createdAt: row.createdAt,
    });
  }

  /**
   * Inserts nine long-lived rows (the oldest is `r12-live-0`) and one newest row `r12-short`
   * that ends `endsAfterMs` after the clock of the row. The first nine rows are older.
   */
  async function insertNineLongAndOneEnding(personId: string, endsAfterMs: number) {
    for (let index = 0; index < 9; index += 1) {
      await insertSession({
        token: `r12-live-${index}`,
        personId,
        expiresAt: new Date(clock.getTime() + 6 * DAY_MS),
        createdAt: new Date(clock.getTime() - DAY_MS + index * 1000),
      });
    }
    await insertSession({
      token: "r12-short",
      personId,
      expiresAt: new Date(clock.getTime() + endsAfterMs),
      createdAt: new Date(clock.getTime() - 1000),
    });
  }

  /** Inserts eleven rows that stay live for one day at the clock of the row (the oldest is `r12-old-0`). */
  async function insertElevenOneDayRows(personId: string) {
    for (let index = 0; index < 11; index += 1) {
      await insertSession({
        token: `r12-old-${index}`,
        personId,
        expiresAt: new Date(clock.getTime() + DAY_MS),
        createdAt: new Date(clock.getTime() - DAY_MS + index * 1000),
      });
    }
  }

  /** Closes every class login (the class login of each class ends at the clock). */
  async function closeAllClassLogins() {
    await h.db.update(directoryClassLoginSessions).set({ closedAt: new Date(PGLITE_NOW.getTime() - 1000) });
  }

  /** Lets every class login run out one second before the clock. */
  async function expireAllClassLogins() {
    await h.db.update(directoryClassLoginSessions).set({ expiresAt: new Date(PGLITE_NOW.getTime() - 1000) });
  }

  /** A row that names its own timeout. */
  const row = (name: string, run: () => Promise<void>) => it(name, run, ROW_TIMEOUT);

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    await h.db.insert(directoryCredentials).values({ personId: ADMIN_A.id, provider: "credential", passwordHash });
    // The picture-on class (PGPIC1) holds student A; the picture password of student A is 1-2-3.
    await seedPictureClass(h.db, []);
    const [pictureClass] = await h.db
      .select({ id: directoryClasses.id })
      .from(directoryClasses)
      .where(eq(directoryClasses.classCode, PICTURE_CLASS_CODE));
    await h.db.insert(directoryClassMembers).values({
      classId: pictureClass.id,
      personId: STUDENT_A.id,
      schoolId: PGLITE_SCHOOL_A,
      role: "student",
      joinedOn: "2026-01-01",
    });
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_A.id,
      schoolId: PGLITE_SCHOOL_A,
      pictureHash: await hashPassword(PICTURES.join("-")),
      cardTokenHash: sha256(QR_A),
    });
    await h.db.insert(directoryClassLoginSessions).values({
      schoolId: PGLITE_SCHOOL_A,
      classId: pictureClass.id,
      teacherId: STAFF_IDS.teacherAAdminB,
      codeHash: sha256("r12-picture-class"),
      expiresAt: OPEN_UNTIL,
    });
    // The picture-off class (PGOFF1) holds student A and student A2, with one open class login.
    await seedPictureOffClass(h.db, [STUDENT_A.id, STUDENT_A2.id], sha256("r12-picture-off-class"));
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_A2.id,
      schoolId: PGLITE_SCHOOL_A,
      cardTokenHash: sha256(QR_A2),
    });
    // A student with a card who is a member of no class.
    await insertStudentWithMembership(h.db, STUDENT_NOCLASS.id, PGLITE_SCHOOL_A);
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_NOCLASS.id,
      schoolId: PGLITE_SCHOOL_A,
      cardTokenHash: sha256(QR_NOCLASS),
    });
    // A school-level seat so that the access decision of school A allows student
    // A2 and the class-less student. The rows then isolate the class login rule (an
    // open class login and a class membership) and not the seat of ACC-1.
    const schoolLicence = await licenceOfSchool(h.db, PGLITE_SCHOOL_A);
    await h.db.insert(directoryLicenceSeats).values(
      [STUDENT_A2.id, STUDENT_NOCLASS.id].map((personId) => ({
        schoolId: PGLITE_SCHOOL_A,
        licenceId: schoolLicence.id,
        personId,
        subject: "english" as const,
        termKey: "2026-T2",
        assignedAt: new Date("2026-07-01T09:00:00+07:00"),
      })),
    );
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  beforeEach(async () => {
    clock = PGLITE_NOW;
    events = [];
    await h.db.delete(directorySessions);
    await h.db.delete(directoryAuditEvents);
    await h.db.update(directoryStudentCredentials).set({ failedCount: 0, lockedUntil: null });
    await h.db.update(directoryClassLoginSessions).set({ closedAt: null, expiresAt: OPEN_UNTIL });
  });

  describe("the cap takes one explicit instant under the person lock (SES-4, FR-5)", () => {
    row("session.create: a row that ends during the wait for the lock does not push a live session out; the person holds ten live sessions", async () => {
      await insertNineLongAndOneEnding(ADMIN_A.id, 3000);
      const adapter = adapterOf(portWithLockWait(createDirectoryPort({ db: h.portDb })));
      const start = clock;

      const created = await adapter.session.create({ userId: ADMIN_A.id, program: "reading" } as never);

      const at = new Date(start.getTime() + WAIT_MS);
      expect(clock.getTime(), "the lock wait moved the clock").toBe(at.getTime());
      expect(await sessionRow(created.token), "the new session starts").not.toBeNull();
      expect(await sessionRow("r12-short"), "the short row stays in the table: only the cap decides, no trim runs").not.toBeNull();
      expect((await liveAt(ADMIN_A.id, at)).length, "nine live rows plus the new one, no trim (archived spec.md:223)").toBe(10);
      expect(await sessionRow("r12-live-0"), "the oldest live session stays: at the lock only nine rows were live").not.toBeNull();
    });

    row("positive control: a staff password login with the same wait keeps ten live sessions (the count runs under the lock)", async () => {
      await insertNineLongAndOneEnding(ADMIN_A.id, 3000);
      const adapter = adapterOf(portWithLockWait(createDirectoryPort({ db: h.portDb })));
      const start = clock;

      const login = await adapter.login(passwordRequest(ADMIN_A));

      const at = new Date(start.getTime() + WAIT_MS);
      expect(await sessionRow(login.token)).not.toBeNull();
      expect((await liveAt(ADMIN_A.id, at)).length).toBe(10);
      expect(await sessionRow("r12-live-0")).not.toBeNull();
    });

    row("positive control: ten live rows at the lock and one session.create keep ten live sessions; the oldest ends", async () => {
      await insertNineLongAndOneEnding(ADMIN_A.id, 6 * DAY_MS);
      const adapter = adapterOf(portWithLockWait(createDirectoryPort({ db: h.portDb })));
      const start = clock;

      const created = await adapter.session.create({ userId: ADMIN_A.id, program: "reading" } as never);

      const at = new Date(start.getTime() + WAIT_MS);
      expect(await sessionRow(created.token)).not.toBeNull();
      expect((await liveAt(ADMIN_A.id, at)).length).toBe(10);
      expect(await sessionRow("r12-live-0"), "the oldest live session ends").toBeNull();
    });

    row("port: the trim uses the instant that the request passes, not the instant of an earlier count on the same handle", async () => {
      await insertNineLongAndOneEnding(ADMIN_A.id, 3000);
      const port = createDirectoryPort({ db: h.portDb });
      const later = new Date(clock.getTime() + WAIT_MS);

      expect(await port.countLiveSessions({ personId: ADMIN_A.id, now: clock }), "ten rows are live at the first instant").toBe(10);
      const request = { personId: ADMIN_A.id, keep: 9, now: later };
      await port.deleteOldestSessions(request);

      expect((await liveAt(ADMIN_A.id, later)).length, "nine rows are live at the later instant, so no live row leaves").toBe(9);
      expect(await sessionRow("r12-live-0")).not.toBeNull();
    });

    row("port: a count for another person on the same handle does not change the trim of the first person", async () => {
      await insertElevenOneDayRows(ADMIN_A.id);
      const port = createDirectoryPort({ db: h.portDb });

      await port.countLiveSessions({ personId: ADMIN_A.id, now: clock });
      await port.countLiveSessions({ personId: OTHER_STAFF.id, now: new Date(clock.getTime() + 60 * 60 * 1000) });
      const request = { personId: ADMIN_A.id, keep: 9, now: clock };
      await port.deleteOldestSessions(request);

      expect((await sessionsOf(ADMIN_A.id)).length, "eleven live rows at the instant of the request leave nine").toBe(9);
      expect(await sessionRow("r12-old-0"), "the oldest ends").toBeNull();
      expect(await sessionRow("r12-old-1"), "the second oldest ends").toBeNull();
      expect(await sessionRow("r12-old-2"), "the third oldest stays").not.toBeNull();
    });

    row("port: a trim on a fresh handle uses the instant of its request and not the current time", async () => {
      await insertElevenOneDayRows(ADMIN_A.id);
      const port = createDirectoryPort({ db: h.portDb });
      const request = { personId: ADMIN_A.id, keep: 9, now: clock };

      await port.deleteOldestSessions(request);

      expect((await sessionsOf(ADMIN_A.id)).length, "eleven live rows at the instant of the request leave nine").toBe(9);
      expect(await sessionRow("r12-old-0")).toBeNull();
    });

    row("positive control: a count and a trim at one instant keep nine of eleven live rows", async () => {
      await insertElevenOneDayRows(ADMIN_A.id);
      const port = createDirectoryPort({ db: h.portDb });

      expect(await port.countLiveSessions({ personId: ADMIN_A.id, now: clock })).toBe(11);
      const request = { personId: ADMIN_A.id, keep: 9, now: clock };
      await port.deleteOldestSessions(request);

      expect((await sessionsOf(ADMIN_A.id)).length).toBe(9);
      expect(await sessionRow("r12-old-1")).toBeNull();
      expect(await sessionRow("r12-old-2")).not.toBeNull();
    });
  });

  describe("the sign-in result is a discriminated union on `outcome`", () => {
    const PERSON_SUMMARY = {
      id: "pg_person_a_1",
      username: "bluetiger47",
      display_username: "bluetiger47",
      name: "Student pg_person_a_1",
      school_id: PGLITE_SCHOOL_A,
    };
    const parse = (value: unknown) => directoryResolveStudentLoginResultSchema.safeParse(value);
    /** The parsed data of a result, or an empty record when the parse failed. */
    const dataOf = (result: ReturnType<typeof parse>): Record<string, unknown> =>
      result.success ? (result.data as unknown as Record<string, unknown>) : {};

    it("positive control: null parses (nothing matched)", () => {
      expect(parse(null).success).toBe(true);
    });

    it("the signed_in member parses and keeps its outcome", () => {
      const result = parse({ outcome: "signed_in", person: PERSON_SUMMARY, classLogin: null });

      expect(result.success).toBe(true);
      expect(dataOf(result).outcome).toBe("signed_in");
    });

    it("a result with no outcome does not parse as a sign-in", () => {
      expect(parse({ person: PERSON_SUMMARY, classLogin: null }).success).toBe(false);
    });

    it.each([
      ["a text that is not a known reason", "other_reason"],
      ["the value true", true],
      ["an empty text", ""],
    ])("an unknown refusal value fails to parse: %s", (_label, refusal) => {
      expect(parse({ outcome: "refused", refusal }).success).toBe(false);
      expect(parse({ outcome: "refused", refusal, person: PERSON_SUMMARY, classLogin: null }).success).toBe(false);
    });

    it("an unknown outcome fails to parse", () => {
      expect(parse({ outcome: "elsewhere", person: PERSON_SUMMARY, classLogin: null }).success).toBe(false);
    });

    it("the known refusal parses as the refused member", () => {
      const result = parse({ outcome: "refused", refusal: "picture_password_required" });

      expect(result.success).toBe(true);
      const data = dataOf(result);
      expect(data.outcome).toBe("refused");
      expect(data.refusal).toBe("picture_password_required");
    });

    it("a refusal result carries no person and no class login, so it cannot sign a person in", () => {
      const result = parse({ outcome: "refused", refusal: "picture_password_required", person: PERSON_SUMMARY, classLogin: null });

      expect(result.success).toBe(true);
      const data = dataOf(result);
      expect(data).not.toHaveProperty("person");
      expect(data).not.toHaveProperty("classLogin");
    });

    it("a refusal key with no outcome does not parse as a sign-in", () => {
      expect(parse({ person: PERSON_SUMMARY, classLogin: null, refusal: "picture_password_required" }).success).toBe(false);
    });

    it("a signed_in result does not keep a refusal key", () => {
      const result = parse({ outcome: "signed_in", person: PERSON_SUMMARY, classLogin: null, refusal: "picture_password_required" });

      const data = dataOf(result);
      expect(data.outcome).toBe("signed_in");
      expect(data).not.toHaveProperty("refusal");
    });
  });

  describe("the 401 cases come before the 403 of the picture password, also in a picture-on class", () => {
    row("positive control: student A, a member of the picture-on class with an open class login, meets the 403", async () => {
      const refused = await attempt(() => adapterOf().login(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE)));

      expect(statusOf(refused.error)).toBe(403);
    });

    row("in a picture-on class: a student who is not a member of the class gets 401, not 403, and no session", async () => {
      const refused = await attempt(() => adapterOf().login(classCodeRequest(STUDENT_A2, PICTURE_CLASS_CODE)));

      expect(refused.value).toBeNull();
      expect(statusOf(refused.error)).toBe(401);
      expect(codeOf(refused.error)).toBe("INVALID_CREDENTIALS");
      expect(await sessionsOf(STUDENT_A2.id)).toEqual([]);
      expect(loginEvents()).toEqual([]);
    });

    row("in a picture-on class: a student of another school gets 401, not 403", async () => {
      const refused = await attempt(() =>
        adapterOf().login(classCodeRequest({ id: "pg_person_b_1", username: "swiftowl21" }, PICTURE_CLASS_CODE)),
      );

      expect(statusOf(refused.error)).toBe(401);
      expect(codeOf(refused.error)).toBe("INVALID_CREDENTIALS");
    });

    row("in a picture-on class: a closed class login gives 401, not 403, and no session", async () => {
      await closeAllClassLogins();

      const refused = await attempt(() => adapterOf().login(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE)));

      expect(refused.value).toBeNull();
      expect(statusOf(refused.error)).toBe(401);
      expect(codeOf(refused.error)).toBe("INVALID_CREDENTIALS");
      expect(await sessionsOf(STUDENT_A.id)).toEqual([]);
      expect(loginEvents()).toEqual([]);
    });

    row("in a picture-on class: an ended class login gives 401, not 403", async () => {
      await expireAllClassLogins();

      const refused = await attempt(() => adapterOf().login(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE)));

      expect(statusOf(refused.error)).toBe(401);
      expect(codeOf(refused.error)).toBe("INVALID_CREDENTIALS");
    });
  });

  describe("the QR card and the picture password need an open class login (card-token.ts:55-80, resolveCode)", () => {
    row("positive control: qr_card of student A with an open class login signs in with one session and one auth.login event", async () => {
      const signedIn = await attempt(() => adapterOf().login(qrRequest(QR_A)));

      expect(signedIn.error).toBeNull();
      expect((signedIn.value as { authStrength: string }).authStrength).toBe("full");
      expect(await sessionsOf(STUDENT_A.id)).toHaveLength(1);
      expect(loginEvents()).toHaveLength(1);
    });

    row("positive control: qr_card of student A2, a member of the class that has the open class login, signs in", async () => {
      const signedIn = await attempt(() => adapterOf().login(qrRequest(QR_A2)));

      expect(signedIn.error).toBeNull();
      expect(await sessionsOf(STUDENT_A2.id)).toHaveLength(1);
      expect(loginEvents()).toHaveLength(1);
    });

    row("positive control: picture_password of student A with an open class login signs in with one session and one auth.login event", async () => {
      const signedIn = await attempt(() => adapterOf().login(pictureRequest(STUDENT_A, PICTURES)));

      expect(signedIn.error).toBeNull();
      expect(await sessionsOf(STUDENT_A.id)).toHaveLength(1);
      expect(loginEvents()).toHaveLength(1);
    });

    for (const [label, close] of [
      ["every class login is closed", closeAllClassLogins],
      ["every class login has ended", expireAllClassLogins],
    ] as const) {
      row(`qr_card when ${label}: 401 INVALID_CREDENTIALS, no session row and no auth.login event`, async () => {
        await close();

        const refused = await attempt(() => adapterOf().login(qrRequest(QR_A)));

        expect(refused.value, "no login result (card-token.ts:55-80)").toBeNull();
        expect(statusOf(refused.error)).toBe(401);
        expect(codeOf(refused.error)).toBe("INVALID_CREDENTIALS");
        expect(await sessionsOf(STUDENT_A.id)).toEqual([]);
        expect(loginEvents()).toEqual([]);
      });

      row(`picture_password with the right pictures when ${label}: 401 INVALID_CREDENTIALS, no session row and no auth.login event`, async () => {
        await close();

        const refused = await attempt(() => adapterOf().login(pictureRequest(STUDENT_A, PICTURES)));

        expect(refused.value, "no login result (picture-password.ts:104 resolveCode)").toBeNull();
        expect(statusOf(refused.error)).toBe(401);
        expect(codeOf(refused.error)).toBe("INVALID_CREDENTIALS");
        expect(await sessionsOf(STUDENT_A.id)).toEqual([]);
        expect(loginEvents()).toEqual([]);
      });
    }

    row("qr_card of a student who is a member of no class: 401 while other classes have open class logins; no session, no event", async () => {
      const refused = await attempt(() => adapterOf().login(qrRequest(QR_NOCLASS)));

      expect(refused.value, "no login result: the card needs a class with an open class login").toBeNull();
      expect(statusOf(refused.error)).toBe(401);
      expect(codeOf(refused.error)).toBe("INVALID_CREDENTIALS");
      expect(await sessionsOf(STUDENT_NOCLASS.id)).toEqual([]);
      expect(loginEvents()).toEqual([]);
    });

    row("qr_card of student A2 whose only class login is closed, while the class of another class login is open: 401; no session, no event", async () => {
      // The class login of the picture-off class (the only class of student A2) is closed.
      // The class login of the picture-on class stays open, and student A2 is not a member of it.
      const [offClass] = await h.db
        .select({ id: directoryClasses.id })
        .from(directoryClasses)
        .where(eq(directoryClasses.classCode, PICTURE_OFF_CLASS_CODE));
      await h.db
        .update(directoryClassLoginSessions)
        .set({ closedAt: new Date(PGLITE_NOW.getTime() - 1000) })
        .where(eq(directoryClassLoginSessions.classId, offClass.id));

      const refused = await attempt(() => adapterOf().login(qrRequest(QR_A2)));

      expect(refused.value, "no login result: student A2 is no member of a class with an open class login").toBeNull();
      expect(statusOf(refused.error)).toBe(401);
      expect(codeOf(refused.error)).toBe("INVALID_CREDENTIALS");
      expect(await sessionsOf(STUDENT_A2.id)).toEqual([]);
      expect(loginEvents()).toEqual([]);
    });
  });
});
