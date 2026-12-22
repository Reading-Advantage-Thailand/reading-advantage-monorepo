import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  AccountAdapterError,
  createAccountAdapter,
  createLoginRateLimit,
} from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import { directoryResolveStudentLoginResultSchema } from "@reading-advantage/types/directory";
import {
  directoryAuditEvents,
  directoryClassLoginSessions,
  directoryClassMembers,
  directoryClasses,
  directoryCredentials,
  directoryLicenceSeats,
  directoryLoginRateLimits,
  directorySessions,
  directoryStudentCredentials,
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
 * Adversarial testing of Phase 3, third set.
 *
 * The rows attack later fixes at their edges:
 * (1) the cap instant: one `now` after `lockPerson` goes to the count and to the
 * trim, with rows that end exactly at that instant, ended rows, and 10 or 11 live
 * rows, for a staff sign-in and for `session.create` (SES-4, FR-5);
 * (2) the `outcome` union: a refused result with stray keys, a null result, and a
 * 403 before any write (sessions, events, rate-limit rows, `failed_count`,
 * `locked_until`) (SES-10, D10);
 * (3) the class login predicates of `qr_card` and `picture_password`: a closed
 * class login, an end exactly at now and 1 ms after, the class login of another
 * class or school, a cross-school class code, a card of no member, a member of two
 * classes with one open login, and the 401 cases before the picture 403
 * (`card-token.ts:55-80`, `picture-password.ts:104-183`, `class-session.ts:254-269`);
 * (4) the parity of `login` and `getCurrentUser` for the new arms (FR-5, FR-6).
 *
 * Every row runs the real adapter over the real SQL of the port on PGlite. PGlite
 * has one connection, so no row proves lock contention (R-11).
 */

const PASSWORD = "correct-horse-battery";
const ROW_TIMEOUT = 30_000;
const PICTURES = [1, 2, 3];
const WRONG_PICTURES = [9, 9, 9];
const DAY_MS = 24 * 60 * 60 * 1000;
const OPEN_UNTIL = new Date("2026-12-11T00:00:00Z");
const B_CLASS_CODE = "R3B001";
const OTHER_CLASS_CODE = "R3OTH1";

/** One person of the file. */
interface Person {
  id: string;
  username: string;
}

/** ADMIN of school A only. */
const ADMIN_A: Person = { id: STAFF_IDS.adminA, username: "admin-a@school-a.example" };
/** Student of school A: a member of the picture-on class and of the picture-off class. */
const STUDENT_A: Person = { id: "pg_person_a_1", username: "bluetiger47" };
/** Second student of school A: a member of the picture-off class only. */
const STUDENT_A2: Person = { id: STAFF_IDS.studentA2, username: "greenfrog52" };
/** Student of school B: a member of the school B class. */
const STUDENT_B: Person = { id: "pg_person_b_1", username: "swiftowl21" };
/** Student of school A: a member of a third class of school A only. */
const STUDENT_OTHER: Person = { id: "pg_r3_other", username: "pgr3other" };
/** Student of school A with no class. */
const STUDENT_NOCLASS: Person = { id: "pg_r3_noclass", username: "pgr3noclass" };
/** Student of school A whose card credential names school B. */
const STUDENT_MISMATCH: Person = { id: "pg_r3_mismatch", username: "pgr3mismatch" };

const QR_A = "r3-qr-student-a";
const QR_A2 = "r3-qr-student-a2";
const QR_B = "r3-qr-student-b";
const QR_OTHER = "r3-qr-student-other";
const QR_NOCLASS = "r3-qr-noclass";
const QR_MISMATCH = "r3-qr-mismatch";

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

describe("adversarial testing of phase 3, third set: the edges of later fixes", () => {
  let h: DirectoryPglite;
  let clock: Date;
  let events: Array<{ action: string }>;
  let failures: Array<{ kind: string; key: string }>;
  let pictureLoginId: string;
  let offLoginId: string;
  let offClassId: string;
  let bLoginId: string;
  let otherLoginId: string;

  type Adapter = ReturnType<typeof createAccountAdapter>;
  type LoginRequest = Parameters<Adapter["login"]>[0];
  type Port = ReturnType<typeof createDirectoryPort>;
  type RateLimit = Parameters<typeof createAccountAdapter>[0] extends infer D
    ? D extends { rateLimit?: infer R }
      ? R
      : never
    : never;

  /** A rate limit that allows every call and records each failure. */
  function openRateLimit(): RateLimit {
    return {
      consume: async () => ({ allowed: true, remaining: 4, retry_after_seconds: null }),
      recordFailure: async (request: { kind: string; key: string }) => {
        failures.push(request);
      },
    } as unknown as RateLimit;
  }

  /** Builds the adapter over a port. */
  function adapterOf(
    options: { port?: Port; now?: () => Date; rateLimit?: RateLimit } = {},
  ): Adapter {
    return createAccountAdapter({
      store: "directory",
      port: options.port ?? createDirectoryPort({ db: h.portDb }),
      production: true,
      now: options.now ?? (() => clock),
      rateLimit: options.rateLimit ?? openRateLimit(),
      audit: {
        record: async (event: { action: string }) => {
          events.push(event);
        },
      },
    } as never);
  }

  /** One call that a recording port saw. */
  interface PortCall {
    name: string;
    now?: number;
    keep?: number;
    clockAt: number;
  }

  /**
   * Wraps a port so that it records the cap calls and the sign-in calls, and
   * so that each person lock moves the clock by `lockWaitMs`.
   */
  function recordingPort(base: Port, calls: PortCall[], lockWaitMs = 0): Port {
    const wrap = (port: Port): Port => ({
      ...port,
      lockPerson: async (request) => {
        await port.lockPerson(request);
        clock = new Date(clock.getTime() + lockWaitMs);
        calls.push({ name: "lockPerson", clockAt: clock.getTime() });
      },
      countLiveSessions: async (request) => {
        calls.push({ name: "countLiveSessions", now: new Date(request.now).getTime(), clockAt: clock.getTime() });
        return port.countLiveSessions(request);
      },
      deleteOldestSessions: async (request) => {
        calls.push({
          name: "deleteOldestSessions",
          now: new Date(request.now).getTime(),
          keep: request.keep,
          clockAt: clock.getTime(),
        });
        return port.deleteOldestSessions(request);
      },
      resolveSignIn: async (request) => {
        calls.push({ name: "resolveSignIn", clockAt: clock.getTime() });
        return port.resolveSignIn(request);
      },
      createSession: async (request) => {
        calls.push({ name: "createSession", clockAt: clock.getTime() });
        return port.createSession(request);
      },
      transaction: (run) => {
        calls.push({ name: "transaction", clockAt: clock.getTime() });
        return port.transaction((inner) => run(wrap(inner as Port)));
      },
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
      ip: "203.0.113.70",
      userAgent: "pglite",
    } as LoginRequest;
  }

  /** The login request of the QR card method. */
  function qrRequest(token: string): LoginRequest {
    return { method: "qr_card", token, program: "reading", ip: "203.0.113.71", userAgent: "pglite" } as LoginRequest;
  }

  /** The login request of the picture password method. */
  function pictureRequest(person: Person, classCode: string, pictures: number[]): LoginRequest {
    return {
      method: "picture_password",
      classCode,
      studentId: person.id,
      pictures,
      program: "reading",
      ip: "203.0.113.72",
      userAgent: "pglite",
    } as LoginRequest;
  }

  /** The login request of the password method. */
  function passwordRequest(person: Person): LoginRequest {
    return { username: person.username, password: PASSWORD, program: "reading", ip: "203.0.113.73", userAgent: "pglite" } as LoginRequest;
  }

  /** Runs one call and returns its result or its error. */
  async function attempt<T>(run: () => Promise<T>): Promise<{ value: T | null; error: unknown }> {
    try {
      return { value: await run(), error: null };
    } catch (error) {
      return { value: null, error };
    }
  }

  /** The status and the code of an adapter error, or null. */
  function errorOf(error: unknown): { status: number; code: string } | null {
    return error instanceof AccountAdapterError ? { status: error.statusCode, code: error.code } : null;
  }

  /** All session rows. */
  async function allSessions() {
    return h.db.select().from(directorySessions);
  }

  /** The session rows of a person. */
  async function sessionsOf(personId: string) {
    return h.db.select().from(directorySessions).where(eq(directorySessions.personId, personId));
  }

  /** The session rows of a person that are live at one instant (expires_at after the instant). */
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

  /** The lock columns of every student credential, ordered by person. */
  async function credentialLocks() {
    const rows = await h.db.select().from(directoryStudentCredentials);
    return rows
      .map((row) => ({ personId: row.personId, failedCount: row.failedCount, lockedUntil: row.lockedUntil?.getTime() ?? null }))
      .sort((a, b) => a.personId.localeCompare(b.personId));
  }

  /** Inserts one full session row of a person straight into the table. */
  async function insertSession(row: { token: string; personId: string; expiresAt: Date; createdAt: Date }) {
    await h.db.insert(directorySessions).values({
      id: `r3_${sha256(row.token).slice(0, 20)}`,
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

  /** Inserts `count` live rows (`r3-live-0` is the oldest) that end six days after the clock. */
  async function insertLive(personId: string, count: number) {
    for (let index = 0; index < count; index += 1) {
      await insertSession({
        token: `r3-live-${index}`,
        personId,
        expiresAt: new Date(clock.getTime() + 6 * DAY_MS),
        createdAt: new Date(clock.getTime() - DAY_MS + index * 1000),
      });
    }
  }

  /** The seeded tokens of the file that still have a row, in a stable order. */
  async function survivingSeeded(personId: string, tokens: string[]) {
    const hashes = new Set((await sessionsOf(personId)).map((row) => row.tokenHash));
    return tokens.filter((token) => hashes.has(sha256(token)));
  }

  /** Sets the end of every class login. */
  async function setAllClassLoginEnds(expiresAt: Date) {
    await h.db.update(directoryClassLoginSessions).set({ expiresAt });
  }

  /** Closes one class login one second before the clock. */
  async function closeLogin(id: string) {
    await h.db
      .update(directoryClassLoginSessions)
      .set({ closedAt: new Date(PGLITE_NOW.getTime() - 1000) })
      .where(eq(directoryClassLoginSessions.id, id));
  }

  /** Closes every class login of school A one second before the clock. */
  async function closeAllSchoolALogins() {
    await h.db
      .update(directoryClassLoginSessions)
      .set({ closedAt: new Date(PGLITE_NOW.getTime() - 1000) })
      .where(eq(directoryClassLoginSessions.schoolId, PGLITE_SCHOOL_A));
  }

  /**
   * Runs one refused sign-in and checks that it wrote nothing: no session, no
   * `auth.login` event, and no change of the lock columns.
   */
  async function expectRefusedWithoutWrite(
    request: LoginRequest,
    expected: { status: number; code: string },
    adapter: Adapter = adapterOf(),
  ) {
    const before = await credentialLocks();
    const result = await attempt(() => adapter.login(request));
    expect(result.value, "no sign-in result").toBeNull();
    expect(errorOf(result.error)).toEqual(expected);
    expect(await allSessions(), "no session row").toEqual([]);
    expect(loginEvents(), "no auth.login event").toEqual([]);
    expect(await credentialLocks(), "failed_count and locked_until do not move").toEqual(before);
  }

  /** A row that names its own timeout. */
  const row = (name: string, run: () => Promise<void>) => it(name, run, ROW_TIMEOUT);

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);
    const pictureHash = await hashPassword(PICTURES.join("-"));
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    await h.db.insert(directoryCredentials).values({ personId: ADMIN_A.id, provider: "credential", passwordHash });

    // The picture-on class (PGPIC1) of school A holds student A, with one open class login.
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
      pictureHash,
      cardTokenHash: sha256(QR_A),
    });
    const [pictureLogin] = await h.db
      .insert(directoryClassLoginSessions)
      .values({
        schoolId: PGLITE_SCHOOL_A,
        classId: pictureClass.id,
        teacherId: STAFF_IDS.teacherAAdminB,
        codeHash: sha256("r3-picture-class"),
        expiresAt: OPEN_UNTIL,
      })
      .returning({ id: directoryClassLoginSessions.id });
    pictureLoginId = pictureLogin.id;

    // The picture-off class (PGOFF1) of school A holds student A and student A2.
    const off = await seedPictureOffClass(h.db, [STUDENT_A.id, STUDENT_A2.id], sha256("r3-picture-off-class"));
    offClassId = off.classId;
    offLoginId = off.classLoginId;
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_A2.id,
      schoolId: PGLITE_SCHOOL_A,
      pictureHash,
      cardTokenHash: sha256(QR_A2),
    });

    // A third class of school A (picture off) holds only the student OTHER.
    await insertStudentWithMembership(h.db, STUDENT_OTHER.id, PGLITE_SCHOOL_A);
    const [otherClass] = await h.db
      .insert(directoryClasses)
      .values({
        schoolId: PGLITE_SCHOOL_A,
        name: "Class R3 other",
        teacherId: STAFF_IDS.teacherAAdminB,
        classCode: OTHER_CLASS_CODE,
        picturePasswordEnabled: false,
      })
      .returning({ id: directoryClasses.id });
    await h.db.insert(directoryClassMembers).values({
      classId: otherClass.id,
      personId: STUDENT_OTHER.id,
      schoolId: PGLITE_SCHOOL_A,
      role: "student",
      joinedOn: "2026-01-01",
    });
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_OTHER.id,
      schoolId: PGLITE_SCHOOL_A,
      pictureHash,
      cardTokenHash: sha256(QR_OTHER),
    });
    const [otherLogin] = await h.db
      .insert(directoryClassLoginSessions)
      .values({
        schoolId: PGLITE_SCHOOL_A,
        classId: otherClass.id,
        teacherId: STAFF_IDS.teacherAAdminB,
        codeHash: sha256("r3-other-class"),
        expiresAt: OPEN_UNTIL,
      })
      .returning({ id: directoryClassLoginSessions.id });
    otherLoginId = otherLogin.id;

    // A class of school B (picture off) holds student B. A planted class link puts
    // student A of school A in this class too (a cross-school row).
    const [bClass] = await h.db
      .insert(directoryClasses)
      .values({
        schoolId: PGLITE_SCHOOL_B,
        name: "Class R3 school B",
        teacherId: STAFF_IDS.adminB,
        classCode: B_CLASS_CODE,
        picturePasswordEnabled: false,
      })
      .returning({ id: directoryClasses.id });
    await h.db.insert(directoryClassMembers).values([
      { classId: bClass.id, personId: STUDENT_B.id, schoolId: PGLITE_SCHOOL_B, role: "student",
      joinedOn: "2026-01-01" },
      { classId: bClass.id, personId: STUDENT_A.id, schoolId: PGLITE_SCHOOL_B, role: "student",
      joinedOn: "2026-01-01" },
    ]);
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_B.id,
      schoolId: PGLITE_SCHOOL_B,
      pictureHash,
      cardTokenHash: sha256(QR_B),
    });
    const [bLogin] = await h.db
      .insert(directoryClassLoginSessions)
      .values({
        schoolId: PGLITE_SCHOOL_B,
        classId: bClass.id,
        teacherId: STAFF_IDS.adminB,
        codeHash: sha256("r3-school-b-class"),
        expiresAt: OPEN_UNTIL,
      })
      .returning({ id: directoryClassLoginSessions.id });
    bLoginId = bLogin.id;

    // A student of school A with a card and no class.
    await insertStudentWithMembership(h.db, STUDENT_NOCLASS.id, PGLITE_SCHOOL_A);
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_NOCLASS.id,
      schoolId: PGLITE_SCHOOL_A,
      cardTokenHash: sha256(QR_NOCLASS),
    });

    // A student of school A in the picture-off class whose credential names school B.
    await insertStudentWithMembership(h.db, STUDENT_MISMATCH.id, PGLITE_SCHOOL_A);
    await h.db.insert(directoryClassMembers).values({
      classId: offClassId,
      personId: STUDENT_MISMATCH.id,
      schoolId: PGLITE_SCHOOL_A,
      role: "student",
      joinedOn: "2026-01-01",
    });
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_MISMATCH.id,
      schoolId: PGLITE_SCHOOL_B,
      cardTokenHash: sha256(QR_MISMATCH),
    });

    // School seats, so that the access decision of school A allows each student of
    // school A. The rows then isolate the class login rule and not the seat rule.
    const schoolLicence = await licenceOfSchool(h.db, PGLITE_SCHOOL_A);
    await h.db.insert(directoryLicenceSeats).values(
      [STUDENT_A2.id, STUDENT_OTHER.id, STUDENT_NOCLASS.id, STUDENT_MISMATCH.id].map((personId) => ({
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
    failures = [];
    await h.db.delete(directorySessions);
    await h.db.delete(directoryAuditEvents);
    await h.db.delete(directoryLoginRateLimits);
    await h.db.update(directoryStudentCredentials).set({ failedCount: 0, lockedUntil: null });
    await h.db.update(directoryClassLoginSessions).set({ closedAt: null, expiresAt: OPEN_UNTIL });
  });

  describe("(1) the cap instant: one now after lockPerson for the count and the trim (SES-4, FR-5)", () => {
    for (const path of ["password login", "session.create"] as const) {
      row(`${path}: the count and the trim get one instant, read after lockPerson, with a clock that moves on each read`, async () => {
        await insertLive(ADMIN_A.id, 10);
        const calls: PortCall[] = [];
        const ticking = () => {
          const at = clock;
          clock = new Date(clock.getTime() + 7);
          return at;
        };
        const adapter = adapterOf({ port: recordingPort(createDirectoryPort({ db: h.portDb }), calls, 1000), now: ticking });

        const result =
          path === "password login"
            ? await adapter.login(passwordRequest(ADMIN_A))
            : await adapter.session.create({ userId: ADMIN_A.id, program: "reading" } as never);

        const names = calls.map((call) => call.name).filter((name) => name !== "resolveSignIn");
        expect(names).toEqual(["transaction", "lockPerson", "countLiveSessions", "deleteOldestSessions", "createSession"]);
        const lock = calls.find((call) => call.name === "lockPerson")!;
        const count = calls.find((call) => call.name === "countLiveSessions")!;
        const trim = calls.find((call) => call.name === "deleteOldestSessions")!;
        expect(count.now, "the count instant is the trim instant").toBe(trim.now);
        expect(count.now!, "the instant is read after the lock wait").toBeGreaterThanOrEqual(lock.clockAt);
        expect(trim.keep).toBe(9);
        expect(await sessionRow(result.token)).not.toBeNull();
        expect((await liveAt(ADMIN_A.id, new Date(count.now!))).length).toBe(10);
        expect(await sessionRow("r3-live-0"), "the oldest live session ends").toBeNull();
      });
    }

    row("a row whose expires_at equals the cap instant is not live: nine live rows plus it take a new session with no trim (archived spec.md:223, local session.ts:86)", async () => {
      await insertLive(ADMIN_A.id, 9);
      await insertSession({ token: "r3-edge", personId: ADMIN_A.id, expiresAt: clock, createdAt: new Date(clock.getTime() - 60_000) });

      const created = await adapterOf().session.create({ userId: ADMIN_A.id, program: "reading" } as never);

      expect(await sessionRow(created.token)).not.toBeNull();
      expect((await sessionsOf(ADMIN_A.id)).length, "no row leaves: nine live, the edge row, the new row").toBe(11);
      expect((await liveAt(ADMIN_A.id, clock)).length).toBe(10);
      expect(await sessionRow("r3-live-0"), "the oldest live session stays").not.toBeNull();
      expect(await sessionRow("r3-edge"), "the trim never deletes a row that is not live").not.toBeNull();
    });

    row("ten live rows and a row that ends exactly at the cap instant: a password login ends only the oldest live row; the edge row stays", async () => {
      await insertLive(ADMIN_A.id, 10);
      await insertSession({ token: "r3-edge", personId: ADMIN_A.id, expiresAt: clock, createdAt: new Date(clock.getTime() - 60_000) });

      const login = await adapterOf().login(passwordRequest(ADMIN_A));

      expect(await sessionRow(login.token)).not.toBeNull();
      expect((await liveAt(ADMIN_A.id, clock)).length).toBe(10);
      expect(await sessionRow("r3-live-0")).toBeNull();
      expect(await sessionRow("r3-live-1")).not.toBeNull();
      expect(await sessionRow("r3-edge")).not.toBeNull();
    });

    row("the oldest live row ends 1 ms after the cap instant: it is live, so it is the one that ends", async () => {
      await insertSession({
        token: "r3-near",
        personId: ADMIN_A.id,
        expiresAt: new Date(clock.getTime() + 1),
        createdAt: new Date(clock.getTime() - 2 * DAY_MS),
      });
      await insertLive(ADMIN_A.id, 9);

      const created = await adapterOf().session.create({ userId: ADMIN_A.id, program: "reading" } as never);

      expect(await sessionRow(created.token)).not.toBeNull();
      expect(await sessionRow("r3-near"), "the near row counted as live and was the oldest").toBeNull();
      expect((await liveAt(ADMIN_A.id, clock)).length).toBe(10);
    });

    row("ten live rows and three newer ended rows: a password login ends one live row, and the ended rows stay", async () => {
      await insertLive(ADMIN_A.id, 10);
      for (let index = 0; index < 3; index += 1) {
        await insertSession({
          token: `r3-ended-${index}`,
          personId: ADMIN_A.id,
          expiresAt: new Date(clock.getTime() - 1 - index),
          createdAt: new Date(clock.getTime() - 1000 + index),
        });
      }

      const login = await adapterOf().login(passwordRequest(ADMIN_A));

      expect(await sessionRow(login.token)).not.toBeNull();
      expect((await liveAt(ADMIN_A.id, clock)).length).toBe(10);
      expect(await sessionRow("r3-live-0")).toBeNull();
      expect(await sessionRow("r3-live-1")).not.toBeNull();
      for (let index = 0; index < 3; index += 1) expect(await sessionRow(`r3-ended-${index}`)).not.toBeNull();
    });

    row("eleven live rows (above the cap): session.create ends the two oldest and leaves ten live sessions", async () => {
      await insertLive(ADMIN_A.id, 11);

      const created = await adapterOf().session.create({ userId: ADMIN_A.id, program: "reading" } as never);

      expect(await sessionRow(created.token)).not.toBeNull();
      expect((await liveAt(ADMIN_A.id, clock)).length).toBe(10);
      expect(await sessionRow("r3-live-0")).toBeNull();
      expect(await sessionRow("r3-live-1")).toBeNull();
      expect(await sessionRow("r3-live-2")).not.toBeNull();
    });

    row("the staff password login and session.create keep the same seeded rows from the same mixed seed", async () => {
      const seeded = [...Array.from({ length: 10 }, (_, index) => `r3-live-${index}`), "r3-edge", "r3-ended-0"];
      const outcome: Record<string, string[]> = {};
      for (const path of ["password login", "session.create"] as const) {
        await h.db.delete(directorySessions);
        await insertLive(ADMIN_A.id, 10);
        await insertSession({ token: "r3-edge", personId: ADMIN_A.id, expiresAt: clock, createdAt: new Date(clock.getTime() - 5000) });
        await insertSession({ token: "r3-ended-0", personId: ADMIN_A.id, expiresAt: new Date(clock.getTime() - 1), createdAt: new Date(clock.getTime() - 1000) });
        if (path === "password login") await adapterOf().login(passwordRequest(ADMIN_A));
        else await adapterOf().session.create({ userId: ADMIN_A.id, program: "reading" } as never);
        outcome[path] = await survivingSeeded(ADMIN_A.id, seeded);
      }

      expect(outcome["session.create"]).toEqual(outcome["password login"]);
      expect(outcome["password login"]).toEqual(seeded.filter((token) => token !== "r3-live-0"));
    });

    row("a student sign-in takes the one-device rule and calls no cap member", async () => {
      await insertLive(STUDENT_A2.id, 3);
      const calls: PortCall[] = [];
      const adapter = adapterOf({ port: recordingPort(createDirectoryPort({ db: h.portDb }), calls) });

      const login = await adapter.login(classCodeRequest(STUDENT_A2, PICTURE_OFF_CLASS_CODE));

      expect(calls.map((call) => call.name)).not.toContain("countLiveSessions");
      expect(calls.map((call) => call.name)).not.toContain("deleteOldestSessions");
      expect((await sessionsOf(STUDENT_A2.id)).map((session) => session.tokenHash)).toEqual([sha256(login.token)]);
    });
  });

  describe("(2) the outcome union: a refusal is 403 before any write; null is 401 (SES-10, D10)", () => {
    row("a refused result with stray person and classLogin keys is 403 FORBIDDEN; no lock, no transaction, no sign-in read, no write", async () => {
      const base = createDirectoryPort({ db: h.portDb });
      const real = await base.resolveStudentLogin({
        method: "class_code_name",
        classCode: PICTURE_OFF_CLASS_CODE,
        studentId: STUDENT_A.id,
        program: "reading",
        now: clock.toISOString(),
      } as never);
      expect(real?.outcome).toBe("signed_in");
      const calls: PortCall[] = [];
      const recording = recordingPort(base, calls);
      const port: Port = {
        ...recording,
        resolveStudentLogin: async () =>
          ({ ...(real as object), outcome: "refused", refusal: "picture_password_required" }) as never,
      };

      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A, PICTURE_OFF_CLASS_CODE), { status: 403, code: "FORBIDDEN" }, adapterOf({ port }));

      expect(calls, "no port call after the refusal").toEqual([]);
      expect(failures, "a refusal is not a failed credential").toEqual([]);
    });

    row("a null result is 401 INVALID_CREDENTIALS, records one IP failure, and writes nothing else", async () => {
      const base = createDirectoryPort({ db: h.portDb });
      const port: Port = { ...base, resolveStudentLogin: async () => null };

      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A, PICTURE_OFF_CLASS_CODE), { status: 401, code: "INVALID_CREDENTIALS" }, adapterOf({ port }));

      expect(failures).toEqual([{ kind: "ip", key: "203.0.113.70" }]);
    });

    row("the real refusal has only the keys outcome and refusal, and it parses with the result schema", async () => {
      const result = await createDirectoryPort({ db: h.portDb }).resolveStudentLogin({
        method: "class_code_name",
        classCode: PICTURE_CLASS_CODE,
        studentId: STUDENT_A.id,
        program: "reading",
        now: clock.toISOString(),
      } as never);

      expect(result).toEqual({ outcome: "refused", refusal: "picture_password_required" });
      expect(Object.keys(result as object).sort()).toEqual(["outcome", "refusal"]);
      expect(directoryResolveStudentLoginResultSchema.parse(result)).toEqual(result);
    });

    row("a refusal of a locked credential with failed_count 3 is 403 and leaves failed_count, locked_until, sessions and events as they were (picture-password.ts:174-183)", async () => {
      const lockedUntil = new Date(clock.getTime() + 120_000);
      await h.db
        .update(directoryStudentCredentials)
        .set({ failedCount: 3, lockedUntil })
        .where(eq(directoryStudentCredentials.personId, STUDENT_A.id));

      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE), { status: 403, code: "FORBIDDEN" });

      const [credential] = await h.db
        .select()
        .from(directoryStudentCredentials)
        .where(eq(directoryStudentCredentials.personId, STUDENT_A.id));
      expect(credential.failedCount).toBe(3);
      expect(credential.lockedUntil?.getTime()).toBe(lockedUntil.getTime());
      expect(failures).toEqual([]);
    });

    row("with the real rate limit, a 403 refusal adds no failure to the rate-limit rows; a 401 control adds one", async () => {
      const port = createDirectoryPort({ db: h.portDb });
      const rateLimit = createLoginRateLimit({ db: port, now: () => clock }) as unknown as RateLimit;
      const adapter = adapterOf({ port, rateLimit });
      const failedCounts = async () =>
        (await h.db.select().from(directoryLoginRateLimits)).map((rate) => `${rate.kind}:${rate.identifier}:${rate.failedCount}`).sort();
      const before = await failedCounts();

      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE), { status: 403, code: "FORBIDDEN" }, adapter);
      const afterRefusal = await failedCounts();
      expect(afterRefusal.filter((entry) => !entry.endsWith(":0")), "no failure counted").toEqual(before.filter((entry) => !entry.endsWith(":0")));

      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A2, PICTURE_CLASS_CODE), { status: 401, code: "INVALID_CREDENTIALS" }, adapter);
      expect(await failedCounts(), "the 401 control counts one IP failure").toContain("ip:203.0.113.70:1");
    });
  });

  describe("(3) qr_card and picture_password need an open class login of a class of the student (card-token.ts:55-80)", () => {
    row("every class login ends exactly at now: qr_card, picture_password and class_code_name are 401 with no write", async () => {
      await setAllClassLoginEnds(clock);

      await expectRefusedWithoutWrite(qrRequest(QR_A), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(pictureRequest(STUDENT_A, PICTURE_CLASS_CODE, PICTURES), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(pictureRequest(STUDENT_A, PICTURE_CLASS_CODE, WRONG_PICTURES), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A2, PICTURE_OFF_CLASS_CODE), { status: 401, code: "INVALID_CREDENTIALS" });
    });

    row("every class login ends 1 ms after now: the three methods sign in", async () => {
      await setAllClassLoginEnds(new Date(clock.getTime() + 1));
      const adapter = adapterOf();

      const qr = await adapter.login(qrRequest(QR_A));
      const picture = await adapter.login(pictureRequest(STUDENT_A, PICTURE_CLASS_CODE, PICTURES));
      const code = await adapter.login(classCodeRequest(STUDENT_A2, PICTURE_OFF_CLASS_CODE));

      expect(qr.authStrength).toBe("full");
      expect(picture.authStrength).toBe("full");
      expect(code.authStrength).toBe("code_only");
      expect(await sessionRow(picture.token)).not.toBeNull();
      expect((await sessionRow(code.token))?.classLoginSessionId).toBe(offLoginId);
    });

    row("a class login closed at a future instant is closed now: the three methods are 401 with no write (local uses isNull(closed_at))", async () => {
      await h.db.update(directoryClassLoginSessions).set({ closedAt: new Date(clock.getTime() + 60 * 60 * 1000) });

      await expectRefusedWithoutWrite(qrRequest(QR_A), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(pictureRequest(STUDENT_A, PICTURE_CLASS_CODE, PICTURES), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A2, PICTURE_OFF_CLASS_CODE), { status: 401, code: "INVALID_CREDENTIALS" });
    });

    row("a member of two classes with only the picture-on class login open: qr_card and picture sign in; class_code_name of the closed class is 401", async () => {
      await closeLogin(offLoginId);
      const adapter = adapterOf();

      expect((await adapter.login(qrRequest(QR_A))).authStrength).toBe("full");
      expect((await adapter.login(pictureRequest(STUDENT_A, PICTURE_CLASS_CODE, PICTURES))).authStrength).toBe("full");
      events = [];
      await h.db.delete(directorySessions);
      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A, PICTURE_OFF_CLASS_CODE), { status: 401, code: "INVALID_CREDENTIALS" });
    });

    row("a member of two classes with only the picture-off class login open: qr_card and class_code_name sign in; picture of the closed class is 401 with no count", async () => {
      await closeLogin(pictureLoginId);
      const adapter = adapterOf();

      expect((await adapter.login(qrRequest(QR_A))).authStrength).toBe("full");
      const code = await adapter.login(classCodeRequest(STUDENT_A, PICTURE_OFF_CLASS_CODE));
      expect(code.authStrength).toBe("code_only");
      expect((await sessionRow(code.token))?.classLoginSessionId, "the code-only session names the class login of its own class").toBe(offLoginId);
      events = [];
      await h.db.delete(directorySessions);
      await expectRefusedWithoutWrite(pictureRequest(STUDENT_A, PICTURE_CLASS_CODE, WRONG_PICTURES), { status: 401, code: "INVALID_CREDENTIALS" });
    });

    row("open class logins of other classes and of another school do not open a card: every class of school A closed except the class of another student", async () => {
      await closeLogin(pictureLoginId);
      await closeLogin(offLoginId);

      await expectRefusedWithoutWrite(qrRequest(QR_A), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(qrRequest(QR_A2), { status: 401, code: "INVALID_CREDENTIALS" });
      const other = await adapterOf().login(qrRequest(QR_OTHER));
      expect(other.authStrength, "positive control: the open class of the student").toBe("full");
      expect(other.user.id).toBe(STUDENT_OTHER.id);
    });

    row("the class of student OTHER closed while every other class login is open: the card of OTHER is 401", async () => {
      await closeLogin(otherLoginId);

      await expectRefusedWithoutWrite(qrRequest(QR_OTHER), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(pictureRequest(STUDENT_OTHER, OTHER_CLASS_CODE, PICTURES), { status: 401, code: "INVALID_CREDENTIALS" });
    });

    row("a cross-school class code: a planted link of student A in the school B class gives 401 for each method, with no write and no picture count", async () => {
      await closeAllSchoolALogins();

      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A, B_CLASS_CODE), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(pictureRequest(STUDENT_A, B_CLASS_CODE, PICTURES), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(pictureRequest(STUDENT_A, B_CLASS_CODE, WRONG_PICTURES), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(qrRequest(QR_A), { status: 401, code: "INVALID_CREDENTIALS" });
    });

    row("positive control of school B: the card, the picture and the class code of student B sign in to school B", async () => {
      const adapter = adapterOf();

      // A student keeps one device, so each row is read before the next sign-in.
      const qr = await adapter.login(qrRequest(QR_B));
      expect(qr.user.id).toBe(STUDENT_B.id);
      expect((await sessionRow(qr.token))?.activeSchoolId).toBe(PGLITE_SCHOOL_B);
      const picture = await adapter.login(pictureRequest(STUDENT_B, B_CLASS_CODE, PICTURES));
      expect((await sessionRow(picture.token))?.activeSchoolId).toBe(PGLITE_SCHOOL_B);
      const code = await adapter.login(classCodeRequest(STUDENT_B, B_CLASS_CODE));
      const codeRow = await sessionRow(code.token);
      expect(codeRow?.activeSchoolId).toBe(PGLITE_SCHOOL_B);
      expect(codeRow?.classLoginSessionId).toBe(bLoginId);
    });

    row("a card whose credential names another school than the person is 401 while its class login is open", async () => {
      await expectRefusedWithoutWrite(qrRequest(QR_MISMATCH), { status: 401, code: "INVALID_CREDENTIALS" });
    });

    row("the card of a student in no class is 401 while every class login is open", async () => {
      await expectRefusedWithoutWrite(qrRequest(QR_NOCLASS), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(qrRequest("r3-unknown-card"), { status: 401, code: "INVALID_CREDENTIALS" });
    });

    row("the 401 cases come before the picture 403: closed class login, non-member, unknown code and unknown student in the picture-on class", async () => {
      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A2, PICTURE_CLASS_CODE), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(classCodeRequest({ id: "pg_r3_nobody", username: "nobody" }, PICTURE_CLASS_CODE), { status: 401, code: "INVALID_CREDENTIALS" });
      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A, "R3NONE"), { status: 401, code: "INVALID_CREDENTIALS" });
      await closeLogin(pictureLoginId);
      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE), { status: 401, code: "INVALID_CREDENTIALS" });
      await setAllClassLoginEnds(clock);
      await h.db.update(directoryClassLoginSessions).set({ closedAt: null });
      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE), { status: 401, code: "INVALID_CREDENTIALS" });
      await setAllClassLoginEnds(new Date(clock.getTime() + 1));
      await expectRefusedWithoutWrite(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE), { status: 403, code: "FORBIDDEN" });
    });

    row("positive control of the no-write checks: a wrong picture with an open class login counts one try", async () => {
      const result = await attempt(() => adapterOf().login(pictureRequest(STUDENT_A, PICTURE_CLASS_CODE, WRONG_PICTURES)));

      expect(errorOf(result.error)).toEqual({ status: 401, code: "INVALID_CREDENTIALS" });
      const [credential] = await h.db
        .select()
        .from(directoryStudentCredentials)
        .where(eq(directoryStudentCredentials.personId, STUDENT_A.id));
      expect(credential.failedCount).toBe(1);
    });
  });

  describe("(4) login and getCurrentUser agree for the new arms (FR-5, FR-6)", () => {
    row("qr_card: getCurrentUser gives the user of the login; the full session stays after the class login closes, as endClassSession of mode local", async () => {
      const adapter = adapterOf();
      const login = await adapter.login(qrRequest(QR_A2));
      const session = await sessionRow(login.token);

      expect(session?.classId).toBeNull();
      expect(session?.classLoginSessionId).toBeNull();
      expect(await adapter.getCurrentUser({ token: login.token, program: "reading" })).toEqual(login.user);
      await adapter.session.closeClassLogin({ classLoginSessionId: offLoginId } as never);
      expect(await adapter.getCurrentUser({ token: login.token, program: "reading" })).toEqual(login.user);
      expect(await adapterOf().login(qrRequest(QR_A2)).catch((error: unknown) => errorOf(error))).toEqual({ status: 401, code: "INVALID_CREDENTIALS" });
    });

    row("picture_password: getCurrentUser gives the user of the login", async () => {
      const adapter = adapterOf();
      const login = await adapter.login(pictureRequest(STUDENT_A, PICTURE_CLASS_CODE, PICTURES));

      expect(await adapter.getCurrentUser({ token: login.token, program: "reading" })).toEqual(login.user);
    });

    row("class_code_name: getCurrentUser gives the user of the login on a code-only page; 1 ms after the class login ends it gives null", async () => {
      const ends = new Date(clock.getTime() + 60_000);
      await setAllClassLoginEnds(ends);
      const adapter = adapterOf();
      const login = await adapter.login(classCodeRequest(STUDENT_A2, PICTURE_OFF_CLASS_CODE));
      const page = { allowCodeOnly: true, classId: offClassId };

      expect(await adapter.getCurrentUser({ token: login.token, program: "reading", page })).toEqual(login.user);
      clock = new Date(ends.getTime() + 1);
      expect(await adapter.getCurrentUser({ token: login.token, program: "reading", page })).toBeNull();
    });

    row("school B card: getCurrentUser gives the user of the login with school B", async () => {
      const adapter = adapterOf();
      const login = await adapter.login(qrRequest(QR_B));

      expect(await adapter.getCurrentUser({ token: login.token, program: "reading" })).toEqual(login.user);
    });

    row("a refused class code sign-in gives no token, so getCurrentUser has nothing to read and no session exists", async () => {
      const refused = await attempt(() => adapterOf().login(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE)));

      expect(errorOf(refused.error)).toEqual({ status: 403, code: "FORBIDDEN" });
      expect(await sessionsOf(STUDENT_A.id)).toEqual([]);
    });
  });
});
