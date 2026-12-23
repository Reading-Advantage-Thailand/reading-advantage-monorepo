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
  PICTURE_CLASS_CODE,
  PICTURE_OFF_CLASS_CODE,
  seedDirectoryStaff,
  seedPictureClass,
  seedPictureOffClass,
  STAFF_IDS,
} from "./fixtures/directory-pglite-staff.js";

/**
 * Phase 3 follow-up on PGlite (adversarial cases).
 *
 * A class code and name sign-in in a class with the
 * picture password on must be refused, as `picture-password.ts:180-183` does today. The
 * refusal is a 403 before any write: no session row and no `auth.login` event. It holds
 * also for a student whom five wrong picture tries locked (D10). A class with the picture
 * password off keeps the `code_only` session (positive control).
 * See the archived spec, SES-10.
 *
 * The cap of 10 counts live rows only (archived
 * spec.md:223) and deletes the oldest live rows (SES-4, archived spec.md:224). Newer
 * expired rows must not push more live sessions out. `session.create` and the staff
 * password login both reach the cap (`session.ts:412-418`, `directory-auth.ts:167-175`).
 * Mode local does the same at `packages/auth/src/session.ts:83-99` (FR-5).
 *
 * Every row runs the real adapter over the real SQL of the port on PGlite.
 */

const PASSWORD = "correct-horse-battery";
const ROW_TIMEOUT = 30_000;
const PICTURES = [1, 2, 3];
const WRONG_PICTURES = [9, 9, 9];
const DAY_MS = 24 * 60 * 60 * 1000;

/** One person of the file. */
interface Person {
  id: string;
  username: string;
}

/** ADMIN of school A only. */
const ADMIN_A: Person = { id: STAFF_IDS.adminA, username: "admin-a@school-a.example" };
/** The student of school A with an english seat, a member of both classes of the file. */
const STUDENT_A: Person = { id: "pg_person_a_1", username: "bluetiger47" };

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

describe("no class code sign-in while the picture password is on, and the cap counts live rows only", () => {
  let h: DirectoryPglite;
  let clock: Date;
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

  /** The login request of the picture password method in the picture class. */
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

  /** The session rows of a person. */
  async function sessionsOf(personId: string) {
    return h.db.select().from(directorySessions).where(eq(directorySessions.personId, personId));
  }

  /** The live session rows of a person at the clock of the row. */
  async function liveSessionsOf(personId: string) {
    return (await sessionsOf(personId)).filter((session) => session.expiresAt.getTime() > clock.getTime());
  }

  /** Reads the session row of a token. */
  async function sessionRow(token: string) {
    const rows = await h.db.select().from(directorySessions).where(eq(directorySessions.tokenHash, sha256(token)));
    return rows[0] ?? null;
  }

  /** The picture credential of a student. */
  async function pictureCredential(personId: string) {
    const [credential] = await h.db
      .select()
      .from(directoryStudentCredentials)
      .where(eq(directoryStudentCredentials.personId, personId));
    return credential;
  }

  /** The `auth.login` events. */
  function loginEvents() {
    return events.filter((event) => event.action === "auth.login");
  }

  /** Inserts one session row of the person straight into the table. */
  async function insertSession(row: { token: string; personId: string; expiresAt: Date; lastSeenAt: Date; createdAt: Date }) {
    await h.db.insert(directorySessions).values({
      id: `r11_${sha256(row.token).slice(0, 20)}`,
      tokenHash: sha256(row.token),
      personId: row.personId,
      expiresAt: row.expiresAt,
      authStrength: "full",
      activeSchoolId: PGLITE_SCHOOL_A,
      originProgram: "reading",
      classId: null,
      classLoginSessionId: null,
      idleTimeoutSeconds: null,
      lastSeenAt: row.lastSeenAt,
      createdAt: row.createdAt,
    });
  }

  /** Inserts ten live rows (the oldest is `r11-live-0`) of the staff person: the full cap. */
  async function insertTenLiveSessions() {
    for (let index = 0; index < 10; index += 1) {
      await insertSession({
        token: `r11-live-${index}`,
        personId: ADMIN_A.id,
        expiresAt: new Date(clock.getTime() + 6 * DAY_MS),
        lastSeenAt: clock,
        createdAt: new Date(clock.getTime() - DAY_MS + index * 1000),
      });
    }
  }

  /** Inserts two rows that ended 1 s ago and are newer than every live row. */
  async function insertTwoNewerExpiredSessions() {
    for (let index = 0; index < 2; index += 1) {
      await insertSession({
        token: `r11-short-${index}`,
        personId: ADMIN_A.id,
        expiresAt: new Date(clock.getTime() - 1000),
        lastSeenAt: new Date(clock.getTime() - 60_000),
        createdAt: new Date(clock.getTime() - 60_000 + index * 1000),
      });
    }
  }

  /** A row that names its own timeout. */
  const row = (name: string, run: () => Promise<void>) => it(name, run, ROW_TIMEOUT);

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    await h.db.insert(directoryCredentials).values({ personId: ADMIN_A.id, provider: "credential", passwordHash });
    // The picture class (picture password on) holds student A with a picture password.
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
    });
    await h.db.insert(directoryClassLoginSessions).values({
      schoolId: PGLITE_SCHOOL_A,
      classId: pictureClass.id,
      teacherId: STAFF_IDS.teacherAAdminB,
      codeHash: sha256("r11-picture-class"),
      expiresAt: new Date("2026-12-11T00:00:00Z"),
    });
    // A second class of school A has the picture password off, with student A as a member.
    await seedPictureOffClass(h.db, [STUDENT_A.id], sha256("r11-picture-off-class"));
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
  });

  describe("class_code_name needs a class with the picture password off (SES-10, D10)", () => {
    row("positive control: a class with the picture password off gives one code_only session and one auth.login event", async () => {
      const adapter = adapterOf();

      const signedIn = await attempt(() => adapter.login(classCodeRequest(STUDENT_A, PICTURE_OFF_CLASS_CODE)));

      expect(signedIn.error).toBeNull();
      expect((signedIn.value as { authStrength: string }).authStrength).toBe("code_only");
      expect(await sessionsOf(STUDENT_A.id)).toHaveLength(1);
      expect(loginEvents()).toHaveLength(1);
    });

    row("a class with the picture password on refuses the class code sign-in with a 403, no session row and no auth.login event", async () => {
      const adapter = adapterOf();

      const refused = await attempt(() => adapter.login(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE)));

      expect(refused.value, "no login result (picture-password.ts:180-183)").toBeNull();
      expect(statusOf(refused.error), "FORBIDDEN, as today's code").toBe(403);
      expect(await sessionsOf(STUDENT_A.id), "the refusal comes before any write").toEqual([]);
      expect(loginEvents()).toEqual([]);
    });

    row("a student whom five wrong picture tries locked cannot pass the lock through the class code path: 403, no session row, no auth.login event", async () => {
      const adapter = adapterOf();
      for (let index = 0; index < 5; index += 1) {
        const wrong = await attempt(() => adapter.login(pictureRequest(STUDENT_A, WRONG_PICTURES, `198.51.100.${index + 10}`)));
        expect(statusOf(wrong.error), "each wrong try is refused").toBe(401);
      }
      expect((await pictureCredential(STUDENT_A.id)).lockedUntil, "the fifth wrong try locks student A").not.toBeNull();
      events = [];

      const refused = await attempt(() => adapter.login(classCodeRequest(STUDENT_A, PICTURE_CLASS_CODE)));

      expect(refused.value, "no login result").toBeNull();
      expect(statusOf(refused.error), "FORBIDDEN while the picture password is on").toBe(403);
      expect(await sessionsOf(STUDENT_A.id), "no session of the locked student").toEqual([]);
      expect(loginEvents()).toEqual([]);
    });
  });

  describe("the cap of ten counts live rows and ends the oldest live rows only (SES-4, FR-5)", () => {
    row("positive control: ten live rows and one session.create keep ten live rows; the oldest ends and the newest stays", async () => {
      const adapter = adapterOf();
      await insertTenLiveSessions();

      const created = await adapter.session.create({ userId: ADMIN_A.id, program: "reading" } as never);

      expect(await sessionRow(created.token)).not.toBeNull();
      expect((await liveSessionsOf(ADMIN_A.id)).length, "the cap keeps ten live sessions").toBe(10);
      expect(await sessionRow("r11-live-0"), "the oldest live session ends").toBeNull();
      expect(await sessionRow("r11-live-9"), "the newest old live session stays").not.toBeNull();
    });

    row("positive control: ten live rows and one staff password login keep ten live rows; the oldest ends", async () => {
      const adapter = adapterOf();
      await insertTenLiveSessions();

      const login = await adapter.login(passwordRequest(ADMIN_A));

      expect(await sessionRow(login.token)).not.toBeNull();
      expect((await liveSessionsOf(ADMIN_A.id)).length, "the cap keeps ten live sessions").toBe(10);
      expect(await sessionRow("r11-live-0"), "the oldest live session ends").toBeNull();
    });

    row("ten live rows and two newer expired rows: one session.create leaves ten live sessions; only the oldest live session ends", async () => {
      const adapter = adapterOf();
      await insertTenLiveSessions();
      await insertTwoNewerExpiredSessions();

      const created = await adapter.session.create({ userId: ADMIN_A.id, program: "reading" } as never);

      expect(await sessionRow(created.token), "the new session starts").not.toBeNull();
      expect((await liveSessionsOf(ADMIN_A.id)).length, "ten live sessions (archived spec.md:223, SES-4)").toBe(10);
      expect(await sessionRow("r11-live-0"), "the oldest live session ends").toBeNull();
      expect(await sessionRow("r11-live-1"), "the second oldest live session stays").not.toBeNull();
    });

    row("ten live rows and two newer expired rows: one staff password login leaves ten live sessions; only the oldest live session ends", async () => {
      const adapter = adapterOf();
      await insertTenLiveSessions();
      await insertTwoNewerExpiredSessions();

      const login = await adapter.login(passwordRequest(ADMIN_A));

      expect(await sessionRow(login.token), "the new session starts").not.toBeNull();
      expect((await liveSessionsOf(ADMIN_A.id)).length, "ten live sessions (directory-auth.ts:167-175)").toBe(10);
      expect(await sessionRow("r11-live-0"), "the oldest live session ends").toBeNull();
      expect(await sessionRow("r11-live-1"), "the second oldest live session stays").not.toBeNull();
    });
  });
});
