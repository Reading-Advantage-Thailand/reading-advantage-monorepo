import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { AccountAdapterError, createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import {
  directoryAuditEvents,
  directoryClassMembers,
  directoryClasses,
  directoryMemberships,
  directoryPeople,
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
  seedOpenClassLogin,
  seedPictureClass,
  seedPictureOffClass,
  STAFF_IDS,
} from "./fixtures/directory-pglite-staff.js";

/**
 * Phase 4 adversarial rows of the student sign-in refusal (test-strategy
 * 8.7).
 *
 * A person that one method refuses must be refused the same way by every
 * method: the same status and the same error body, so no method leaks which
 * check failed. Each row signs the person in with all three
 * `resolveStudentLogin` methods (`class_code_name`, `qr_card` and
 * `picture_password`) and compares the refusal shapes. After all three
 * attempts the person holds no session row and no audit event was written.
 *
 * The live STUDENT control row proves the fixture can sign a person in, so
 * the refusal rows are not vacuous. Every date is explicit and the request
 * instant is `PGLITE_NOW` (2026-12-10 03:00 Bangkok). No row reads the wall
 * clock.
 */

const PASSWORD = "correct-horse-battery";
const ROW_TIMEOUT = 30_000;
const PICTURES = [1, 2, 3];
/** The day before the request day D. */
const DAY_BEFORE = "2026-12-09";
/** The day after the request day D. */
const DAY_AFTER = "2026-12-11";

/** A person of the file. */
interface Person {
  id: string;
  username: string;
}

/** The three student sign-in methods that the port reads. */
type Method = "class_code_name" | "qr_card" | "picture_password";

/** The live STUDENT control: a student member of both test classes. */
const STUDENT_A: Person = { id: "pg_person_a_1", username: "bluetiger47" };

/** A person with a live TEACHER membership and a live student class link. */
const TEACHER_PERSON: Person = {
  id: STAFF_IDS.teacherAAdminB,
  username: "staff-a3@school-a.example",
};

/** A person with a live ADMIN membership and a live student class link. */
const ADMIN_PERSON: Person = {
  id: STAFF_IDS.adminA,
  username: "admin-a@school-a.example",
};

/** A student whose STUDENT membership ended on the day before D. */
const STUDENT_ENDED: Person = { id: "pg_p4u_ended", username: "p4uended" };

/** A student whose STUDENT membership was revoked before the request instant. */
const STUDENT_REVOKED: Person = { id: "pg_p4u_revoked", username: "p4urevoked" };

/** A student whose STUDENT membership starts on the day after D. */
const STUDENT_FUTURE: Person = { id: "pg_p4u_future", username: "p4ufuture" };

/** The refused persons: no live STUDENT membership. */
const REFUSED: Array<{ label: string; person: Person }> = [
  { label: "a person with a live TEACHER membership", person: TEACHER_PERSON },
  { label: "a person with a live ADMIN membership", person: ADMIN_PERSON },
  { label: "a student whose STUDENT membership ended before D", person: STUDENT_ENDED },
  { label: "a student whose STUDENT membership was revoked before the request instant", person: STUDENT_REVOKED },
  { label: "a student whose STUDENT membership starts after D", person: STUDENT_FUTURE },
];

/** The persons that need a student credential, a card token and class links. */
const ENROLLED: Person[] = [
  TEACHER_PERSON,
  ADMIN_PERSON,
  STUDENT_ENDED,
  STUDENT_REVOKED,
  STUDENT_FUTURE,
];

const METHODS: Method[] = ["class_code_name", "qr_card", "picture_password"];

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Builds the QR card token of a person of this file. */
function cardTokenOf(person: Person): string {
  return `p4u-qr-${person.id}`;
}

describe("phase 4 adversarial: one refusal shape for every student sign-in method (uniformity)", () => {
  let h: DirectoryPglite;
  let clock: Date;
  let events: Array<{ action: string }>;
  let pictureHash: string;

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

  /** Builds the login request of one method for one person. */
  function requestOf(method: Method, person: Person): LoginRequest {
    if (method === "class_code_name") {
      return {
        method,
        classCode: PICTURE_OFF_CLASS_CODE,
        studentId: person.id,
        program: "reading",
        ip: "203.0.113.70",
        userAgent: "pglite",
      } as LoginRequest;
    }
    if (method === "qr_card") {
      return {
        method,
        token: cardTokenOf(person),
        program: "reading",
        ip: "203.0.113.71",
        userAgent: "pglite",
      } as LoginRequest;
    }
    return {
      method,
      classCode: PICTURE_CLASS_CODE,
      studentId: person.id,
      pictures: PICTURES,
      program: "reading",
      ip: "203.0.113.72",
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

  /** The refusal shape that a consumer sees: status, body keys and message. */
  function shapeOf(error: unknown): Record<string, unknown> {
    const refusal = error as AccountAdapterError;
    return {
      name: refusal.name,
      statusCode: refusal.statusCode,
      code: refusal.code,
      message: refusal.message,
      retryAfterSeconds: refusal.retryAfterSeconds,
      captchaRequired: refusal.captchaRequired,
    };
  }

  /** The session rows of a person. */
  async function sessionsOf(personId: string) {
    return h.db.select().from(directorySessions).where(eq(directorySessions.personId, personId));
  }

  /** The failed_count of the student credential row of a person. */
  async function failedCountOf(personId: string): Promise<number | null> {
    const [row] = await h.db
      .select({ failedCount: directoryStudentCredentials.failedCount })
      .from(directoryStudentCredentials)
      .where(eq(directoryStudentCredentials.personId, personId));
    return row?.failedCount ?? null;
  }

  /** Inserts one student person of school A. */
  async function insertStudentPerson(person: Person): Promise<void> {
    await h.db.insert(directoryPeople).values({
      id: person.id,
      username: person.username,
      displayUsername: person.username,
      name: `Person ${person.id}`,
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    });
  }

  /** Inserts one STUDENT membership row of school A with explicit dates. */
  async function insertStudentMembership(
    person: Person,
    startsOn: string,
    endsOn: string | null,
    revokedAt: Date | null,
  ): Promise<void> {
    await h.db.insert(directoryMemberships).values({
      personId: person.id,
      schoolId: PGLITE_SCHOOL_A,
      program: null,
      role: "STUDENT",
      startsOn,
      endsOn,
      revokedAt,
    });
  }

  /** A row that names its own timeout. */
  const row = (name: string, run: () => Promise<void>) => it(name, run, ROW_TIMEOUT);

  beforeAll(async () => {
    h = await createDirectoryPglite();
    const passwordHash = await hashPassword(PASSWORD);
    pictureHash = await hashPassword(PICTURES.join("-"));

    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);

    // Picture-on class (PGPIC1) for qr_card and picture_password; picture-off
    // class (PGOFF1) for class_code_name. STUDENT_A is the control member.
    await seedPictureClass(h.db, [{ studentId: STUDENT_A.id, pictureHash, lockedUntil: null }]);
    await seedOpenClassLogin(h.db, PICTURE_CLASS_CODE, sha256("p4u-picture-on-login"));
    const picOff = await seedPictureOffClass(h.db, [STUDENT_A.id], sha256("p4u-picture-off-login"));
    const [picOn] = await h.db
      .select({ id: directoryClasses.id })
      .from(directoryClasses)
      .where(eq(directoryClasses.classCode, PICTURE_CLASS_CODE));
    await h.db
      .update(directoryStudentCredentials)
      .set({ cardTokenHash: sha256(cardTokenOf(STUDENT_A)) })
      .where(eq(directoryStudentCredentials.personId, STUDENT_A.id));

    // The memberships of the refused students. The staff persons keep the
    // TEACHER and ADMIN rows that `seedDirectoryStaff` gave them.
    await insertStudentPerson(STUDENT_ENDED);
    await insertStudentMembership(STUDENT_ENDED, "2026-05-04", DAY_BEFORE, null);
    await insertStudentPerson(STUDENT_REVOKED);
    await insertStudentMembership(STUDENT_REVOKED, "2026-05-04", null, new Date("2026-12-01T09:00:00+07:00"));
    await insertStudentPerson(STUDENT_FUTURE);
    await insertStudentMembership(STUDENT_FUTURE, DAY_AFTER, null, null);

    // Each refused person has a live class link of role student in both
    // classes (joined 2026-01-01, no end day), a picture credential and a
    // card token, so the membership of the person is the only refusal cause.
    for (const person of ENROLLED) {
      await h.db.insert(directoryStudentCredentials).values({
        personId: person.id,
        schoolId: PGLITE_SCHOOL_A,
        pictureHash,
        failedCount: 0,
        lockedUntil: null,
        cardTokenHash: sha256(cardTokenOf(person)),
      });
      for (const classId of [picOn.id, picOff.classId]) {
        await h.db.insert(directoryClassMembers).values({
          classId,
          personId: person.id,
          schoolId: PGLITE_SCHOOL_A,
          role: "student",
          joinedOn: "2026-01-01",
          endsOn: null,
        });
      }
    }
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

  for (const { label, person } of REFUSED) {
    row(`${label} gets the same refusal shape from every method, with no session and no event`, async () => {
      const shapes: Array<Record<string, unknown>> = [];
      const failedBefore = await failedCountOf(person.id);

      for (const method of METHODS) {
        const out = await attempt(() => adapterOf().login(requestOf(method, person)));
        expect(out.error, `${method}: ${label} must be refused`).toBeInstanceOf(AccountAdapterError);
        expect(out.value, `${method}: ${label} returns no value`).toBeNull();
        shapes.push(shapeOf(out.error));
      }

      expect(shapes[1], `${label}: qr_card gives the same refusal as class_code_name`).toEqual(shapes[0]);
      expect(shapes[2], `${label}: picture_password gives the same refusal as class_code_name`).toEqual(shapes[0]);
      expect(shapes[0], `${label}: the shared refusal is 401 INVALID_CREDENTIALS`).toMatchObject({
        statusCode: 401,
        code: "INVALID_CREDENTIALS",
      });
      expect(await sessionsOf(person.id), `${label}: no session after three attempts`).toHaveLength(0);
      expect(events, `${label}: no audit event after three attempts`).toHaveLength(0);
      expect(await failedCountOf(person.id), `${label}: failed_count unchanged`).toBe(failedBefore);
    });
  }

  row("control: a live STUDENT member signs in with every method", async () => {
    for (const method of METHODS) {
      const out = await attempt(() => adapterOf().login(requestOf(method, STUDENT_A)));
      expect(out.error, `${method}: the control student must sign in`).toBeNull();
      expect((out.value as { user?: { id?: string } } | null)?.user?.id).toBe(STUDENT_A.id);
    }
    // A student sign-in ends the other sessions of that student (SES-3), so
    // three sign-ins leave one live session, not three.
    expect(await sessionsOf(STUDENT_A.id), "three sign-ins leave one live session").toHaveLength(1);
  });
});
