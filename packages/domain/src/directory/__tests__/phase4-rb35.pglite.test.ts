import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { AccountAdapterError, createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import {
  directoryAuditEvents,
  directoryClassMembers,
  directoryClasses,
  directoryLicenceSeats,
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
  licenceOfSchool,
  PICTURE_CLASS_CODE,
  PICTURE_OFF_CLASS_CODE,
  seedDirectoryStaff,
  seedOpenClassLogin,
  seedPictureClass,
  seedPictureOffClass,
  STAFF_IDS,
} from "./fixtures/directory-pglite-staff.js";

/**
 * Phase 4, Task 4.0: a student sign-in needs a live
 * STUDENT membership of the person.
 *
 * A student sign-in requires a live membership. Every refusal row asserts 401
 * INVALID_CREDENTIALS, no session row, no audit event and an unchanged failed_count.
 *
 * Control rows: a live STUDENT member signs in, and
 * the three edges of the membership live rule still sign in. The rule is
 * `isMembershipLiveOn` in `rules.ts`: `starts_on <= D`, `ends_on` null or
 * `>= D`, and `revoked_at` null or after the request instant.
 *
 * Every date is explicit. The request instant is `PGLITE_NOW`
 * (2026-12-10 03:00 Bangkok, so the Bangkok day D is 2026-12-10). No row
 * reads the wall clock.
 */

const PASSWORD = "correct-horse-battery";
const ROW_TIMEOUT = 30_000;
const PICTURES = [1, 2, 3];
/** The Bangkok day D of `PGLITE_NOW`. */
const DAY = "2026-12-10";
/** The day before D. */
const DAY_BEFORE = "2026-12-09";
/** The day after D. */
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
const STUDENT_ENDED: Person = { id: "pg_p4_ended", username: "p4ended" };

/** A student whose STUDENT membership was revoked before the request instant. */
const STUDENT_REVOKED: Person = { id: "pg_p4_revoked", username: "p4revoked" };

/** A student whose STUDENT membership starts on the day after D. */
const STUDENT_FUTURE: Person = { id: "pg_p4_future", username: "p4future" };

/** A student whose STUDENT membership ends on D (control: the end day is inclusive). */
const STUDENT_ENDS_TODAY: Person = { id: "pg_p4_endstoday", username: "p4endstoday" };

/** A student whose STUDENT membership starts on D (control: the start day is inclusive). */
const STUDENT_STARTS_TODAY: Person = { id: "pg_p4_startstoday", username: "p4startstoday" };

/** A student whose STUDENT membership is revoked after the request instant (control: still live). */
const STUDENT_REVOKED_LATER: Person = { id: "pg_p4_revokedlater", username: "p4revokedlater" };

/** The persons that need a student credential, a card token and class links. */
const ENROLLED: Person[] = [
  TEACHER_PERSON,
  ADMIN_PERSON,
  STUDENT_ENDED,
  STUDENT_REVOKED,
  STUDENT_FUTURE,
  STUDENT_ENDS_TODAY,
  STUDENT_STARTS_TODAY,
  STUDENT_REVOKED_LATER,
];

/** The defect persons: no live STUDENT membership. */
const REFUSED: Array<{ label: string; person: Person }> = [
  { label: "a person with a live TEACHER membership", person: TEACHER_PERSON },
  { label: "a person with a live ADMIN membership", person: ADMIN_PERSON },
  { label: "a student whose STUDENT membership ended before D", person: STUDENT_ENDED },
  { label: "a student whose STUDENT membership was revoked before the request instant", person: STUDENT_REVOKED },
  { label: "a student whose STUDENT membership starts after D", person: STUDENT_FUTURE },
];

/** The control persons: a live STUDENT membership, including the three edges. */
const SIGNED_IN: Array<{ label: string; person: Person }> = [
  { label: "a student with a live STUDENT membership", person: STUDENT_A },
  { label: "a student whose STUDENT membership ends on D", person: STUDENT_ENDS_TODAY },
  { label: "a student whose STUDENT membership starts on D", person: STUDENT_STARTS_TODAY },
  { label: "a student whose STUDENT membership is revoked after the request instant", person: STUDENT_REVOKED_LATER },
];

const METHODS: Method[] = ["class_code_name", "qr_card", "picture_password"];

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Builds the QR card token of a person of this file.
 * @param person The person.
 * @returns The card token text.
 */
function cardTokenOf(person: Person): string {
  return `p4-rb35-qr-${person.id}`;
}

describe("phase 4 task 4.0: a student sign-in needs a live STUDENT membership", () => {
  let h: DirectoryPglite;
  let clock: Date;
  let events: Array<{ action: string }>;
  let pictureHash: string;

  type Adapter = ReturnType<typeof createAccountAdapter>;
  type LoginRequest = Parameters<Adapter["login"]>[0];

  /**
   * Builds the adapter over the real port with an open rate limit.
   * @returns The adapter.
   */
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

  /**
   * Builds the login request of one method for one person.
   * @param method The student sign-in method.
   * @param person The person.
   * @returns The login request.
   */
  function requestOf(method: Method, person: Person): LoginRequest {
    if (method === "class_code_name") {
      return {
        method,
        classCode: PICTURE_OFF_CLASS_CODE,
        studentId: person.id,
        program: "reading",
        ip: "203.0.113.60",
        userAgent: "pglite",
      } as LoginRequest;
    }
    if (method === "qr_card") {
      return {
        method,
        token: cardTokenOf(person),
        program: "reading",
        ip: "203.0.113.61",
        userAgent: "pglite",
      } as LoginRequest;
    }
    return {
      method,
      classCode: PICTURE_CLASS_CODE,
      studentId: person.id,
      pictures: PICTURES,
      program: "reading",
      ip: "203.0.113.62",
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

  /** Asserts a 401 INVALID_CREDENTIALS adapter error. */
  function expect401(error: unknown, why: string): void {
    expect(error, why).toBeInstanceOf(AccountAdapterError);
    expect((error as AccountAdapterError).statusCode, `${why}: status`).toBe(401);
    expect((error as AccountAdapterError).code, `${why}: code`).toBe("INVALID_CREDENTIALS");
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

  /**
   * Asserts the refusal side effects: no session, no audit event and an unchanged failed_count.
   * @param personId The person who must have no session.
   * @param failedBefore The failed_count before the attempt.
   * @param why The assertion label.
   */
  async function expectNoSideEffects(personId: string, failedBefore: number | null, why: string): Promise<void> {
    expect(await sessionsOf(personId), `${why}: no session`).toHaveLength(0);
    expect(events, `${why}: no audit event`).toHaveLength(0);
    expect(await failedCountOf(personId), `${why}: failed_count unchanged`).toBe(failedBefore);
  }

  /** Asserts a signed-in result for a control student. */
  async function expectSignedIn(value: unknown, person: Person, why: string): Promise<void> {
    const result = value as { user?: { id?: string }; token?: string } | null;
    expect(result, `${why}: result`).not.toBeNull();
    expect(result?.user?.id, `${why}: user id`).toBe(person.id);
    expect(result?.token, `${why}: token`).toEqual(expect.any(String));
    expect(await sessionsOf(person.id), `${why}: one session`).toHaveLength(1);
  }

  /**
   * Inserts one student person of school A with no membership row.
   * @param person The person.
   */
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

  /**
   * Inserts one STUDENT membership row of school A with explicit dates.
   * @param person The person.
   * @param startsOn The first day of the membership.
   * @param endsOn The last day of the membership, or null.
   * @param revokedAt The revocation instant, or null.
   */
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

  /**
   * Gives one student of school A an english seat so that the access check can pass.
   * @param person The person.
   */
  async function insertSeat(person: Person): Promise<void> {
    const licence = await licenceOfSchool(h.db, PGLITE_SCHOOL_A);
    await h.db.insert(directoryLicenceSeats).values({
      schoolId: PGLITE_SCHOOL_A,
      licenceId: licence.id,
      personId: person.id,
      subject: "english",
      termKey: "2026-T2",
      assignedAt: new Date("2026-07-01T09:00:00+07:00"),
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
    await seedOpenClassLogin(h.db, PICTURE_CLASS_CODE, sha256("p4-rb35-picture-on-login"));
    const picOff = await seedPictureOffClass(h.db, [STUDENT_A.id], sha256("p4-rb35-picture-off-login"));
    const [picOn] = await h.db
      .select({ id: directoryClasses.id })
      .from(directoryClasses)
      .where(eq(directoryClasses.classCode, PICTURE_CLASS_CODE));
    await h.db
      .update(directoryStudentCredentials)
      .set({ cardTokenHash: sha256(cardTokenOf(STUDENT_A)) })
      .where(eq(directoryStudentCredentials.personId, STUDENT_A.id));

    // The memberships of the persons of this file. The staff persons keep the
    // TEACHER and ADMIN rows that `seedDirectoryStaff` gave them.
    await insertStudentPerson(STUDENT_ENDED);
    await insertStudentMembership(STUDENT_ENDED, "2026-05-04", DAY_BEFORE, null);
    await insertStudentPerson(STUDENT_REVOKED);
    await insertStudentMembership(STUDENT_REVOKED, "2026-05-04", null, new Date("2026-12-01T09:00:00+07:00"));
    await insertStudentPerson(STUDENT_FUTURE);
    await insertStudentMembership(STUDENT_FUTURE, DAY_AFTER, null, null);
    await insertStudentPerson(STUDENT_ENDS_TODAY);
    await insertStudentMembership(STUDENT_ENDS_TODAY, "2026-05-04", DAY, null);
    await insertStudentPerson(STUDENT_STARTS_TODAY);
    await insertStudentMembership(STUDENT_STARTS_TODAY, DAY, null, null);
    await insertStudentPerson(STUDENT_REVOKED_LATER);
    await insertStudentMembership(STUDENT_REVOKED_LATER, "2026-05-04", null, new Date("2026-12-20T09:00:00+07:00"));
    for (const person of [STUDENT_ENDS_TODAY, STUDENT_STARTS_TODAY, STUDENT_REVOKED_LATER]) {
      await insertSeat(person);
    }

    // Each person has a live class link of role student in both classes (joined
    // 2026-01-01, no end day), a picture credential and a card token. The class
    // link is live on D, so the only difference between the control rows and the
    // defect rows is the membership of the person.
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

  describe.each(METHODS)("%s", (method) => {
    for (const { label, person } of REFUSED) {
      row(`${label} with a live student class link and an open class login gets 401, no session, no event and an unchanged failed_count`, async () => {
        const failedBefore = await failedCountOf(person.id);
        expect(failedBefore, "the person has a student credential row").toBe(0);

        const out = await attempt(() => adapterOf().login(requestOf(method, person)));

        expect401(out.error, `${method}: ${label} must be refused`);
        await expectNoSideEffects(person.id, failedBefore, `${method}: ${label}`);
      });
    }

    for (const { label, person } of SIGNED_IN) {
      row(`control: ${label} signs in`, async () => {
        const out = await attempt(() => adapterOf().login(requestOf(method, person)));

        expect(out.error, `${method}: ${label} must sign in`).toBeNull();
        await expectSignedIn(out.value, person, `${method}: ${label}`);
      });
    }
  });
});
