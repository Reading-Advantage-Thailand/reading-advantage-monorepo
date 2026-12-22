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
 * Phase 3 (directory mode): class login and class link rules,
 * plus the tenant-coverage
 * exemption recorded in the plan.
 *
 * (a) (archived spec SES-10; class code is a student method):
 * a class_members row with role teacher in a class with an open class
 * login must not sign in. The directory port must treat it as no live
 * student member, so class_code_name, qr_card and picture_password all
 * return null (401). A student control row in the same class signs in.
 *
 * (b) The qr_card read must refuse a class that is
 * archived, as mode local does (`card-token.ts:75`). The picture
 * password and class code rows keep the local shape.
 *
 * (c) SYN-10: a class link is live on Bangkok day D when
 * `joined_on <= D` and `ends_on` is null or `>= D`. A link that ended
 * before today, and a link that starts after today, give null for all
 * three methods. A link with `ends_on` equal to today still signs in.
 *
 * Every refusal row asserts: 401 INVALID_CREDENTIALS, no session row,
 * no audit event and an unchanged failed_count. The `now` is explicit.
 * The Bangkok day comes from that `now`, not from the wall clock.
 */

const PASSWORD = "correct-horse-battery";
const ROW_TIMEOUT = 30_000;
const PICTURES = [1, 2, 3];
const DAY_MS = 24 * 60 * 60 * 1000;

/** A person of the file. */
interface Person {
  id: string;
  username: string;
}

/** The student control: a real student member of both test classes. */
const STUDENT_A: Person = { id: "pg_person_a_1", username: "bluetiger47" };

/**
 * The teacher member defect case. The person is a staff
 * member of school A. The class_members row in the test classes has
 * role "teacher", which must not open a student sign-in.
 */
const TEACHER_MEMBER: Person = {
  id: STAFF_IDS.teacherAAdminB,
  username: "staff-a3@school-a.example",
};

/** A student used only by the archived-class row. */
const STUDENT_ARCHIVED: Person = {
  id: "pg_r13_archived",
  username: "r13archived",
};

/** A student used only by the ends_on-before-today row. */
const STUDENT_ENDED: Person = { id: "pg_r13_ended", username: "r13ended" };

/** A student used only by the joined_on-after-today row. */
const STUDENT_FUTURE: Person = { id: "pg_r13_future", username: "r13future" };

/** A student used only by the ends_on-equals-today control. */
const STUDENT_ENDS_TODAY: Person = {
  id: "pg_r13_endstoday",
  username: "r13endstoday",
};

const QR_STUDENT_A = "r13-qr-student-a";
const QR_TEACHER = "r13-qr-teacher-member";
const QR_ARCHIVED = "r13-qr-archived-class";
const QR_ENDED = "r13-qr-ended-link";
const QR_FUTURE = "r13-qr-future-link";
const QR_ENDS_TODAY = "r13-qr-ends-today";

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Returns the Bangkok calendar day (YYYY-MM-DD) for an instant.
 * The day comes from the instant, not from the wall clock.
 * @param now The instant to convert.
 * @returns The Bangkok calendar day.
 */
function bangkokDay(now: Date): string {
  const bangkokMs = now.getTime() + 7 * 60 * 60 * 1000;
  return new Date(bangkokMs).toISOString().slice(0, 10);
}

/**
 * Adds calendar days to a YYYY-MM-DD day string.
 * @param day The base day.
 * @param delta The number of days to add (can be negative).
 * @returns The shifted day as YYYY-MM-DD.
 */
function shiftDay(day: string, delta: number): string {
  const base = new Date(`${day}T00:00:00Z`).getTime();
  return new Date(base + delta * DAY_MS).toISOString().slice(0, 10);
}

describe("teacher class member, archived class, dated class links", () => {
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
  function qrCardRequest(token: string): LoginRequest {
    return {
      method: "qr_card",
      token,
      program: "reading",
      ip: "203.0.113.51",
      userAgent: "pglite",
    } as LoginRequest;
  }

  /** The login request of the picture password method. */
  function pictureRequest(person: Person, classCode: string): LoginRequest {
    return {
      method: "picture_password",
      classCode,
      studentId: person.id,
      pictures: PICTURES,
      program: "reading",
      ip: "203.0.113.52",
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
   * Asserts the refusal side effects: no session, no audit event and
   * unchanged failed_count for the person.
   * @param personId The person who must have no session.
   * @param failedBefore The failed_count before the attempt.
   * @param why The assertion label.
   */
  async function expectNoSideEffects(personId: string, failedBefore: number | null, why: string): Promise<void> {
    expect(await sessionsOf(personId), `${why}: no session`).toHaveLength(0);
    expect(events, `${why}: no audit event`).toHaveLength(0);
    expect(await failedCountOf(personId), `${why}: failed_count unchanged`).toBe(failedBefore);
  }

  /** Asserts a signed-in result for a student control. */
  async function expectSignedIn(value: unknown, person: Person, why: string): Promise<void> {
    const result = value as { user?: { id?: string }; token?: string } | null;
    expect(result, `${why}: result`).not.toBeNull();
    expect(result?.user?.id, `${why}: user id`).toBe(person.id);
    expect(result?.token, `${why}: token`).toEqual(expect.any(String));
    expect(await sessionsOf(person.id), `${why}: one session`).toHaveLength(1);
  }

  /** A row that names its own timeout. */
  const row = (name: string, run: () => Promise<void>) => it(name, run, ROW_TIMEOUT);
  beforeAll(async () => {
    h = await createDirectoryPglite();
    const passwordHash = await hashPassword(PASSWORD);
    pictureHash = await hashPassword(PICTURES.join("-"));

    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);

    // Picture-on class (PGPIC1): STUDENT_A is the control member.
    await seedPictureClass(h.db, [
      { studentId: STUDENT_A.id, pictureHash, lockedUntil: null },
    ]);
    await seedOpenClassLogin(h.db, PICTURE_CLASS_CODE, sha256("r13-picture-on-login"));

    // Picture-off class (PGOFF1): STUDENT_A is the control member.
    await seedPictureOffClass(h.db, [STUDENT_A.id], sha256("r13-picture-off-login"));

    // Card token for the control student.
    await h.db
      .update(directoryStudentCredentials)
      .set({ cardTokenHash: sha256(QR_STUDENT_A) })
      .where(eq(directoryStudentCredentials.personId, STUDENT_A.id));

    // (a) Teacher person as a class member with role "teacher".
    // The teacher has a student credential so qr/picture queries can match.
    const [picOnClass] = await h.db
      .select({ id: directoryClasses.id })
      .from(directoryClasses)
      .where(eq(directoryClasses.classCode, PICTURE_CLASS_CODE));
    const [picOffClass] = await h.db
      .select({ id: directoryClasses.id })
      .from(directoryClasses)
      .where(eq(directoryClasses.classCode, PICTURE_OFF_CLASS_CODE));

    for (const classId of [picOnClass.id, picOffClass.id]) {
      await h.db.insert(directoryClassMembers).values({
        classId,
        personId: TEACHER_MEMBER.id,
        schoolId: PGLITE_SCHOOL_A,
        role: "teacher",
        joinedOn: "2026-01-01",
      });
    }
    await h.db.insert(directoryStudentCredentials).values({
      personId: TEACHER_MEMBER.id,
      schoolId: PGLITE_SCHOOL_A,
      pictureHash,
      failedCount: 0,
      lockedUntil: null,
      cardTokenHash: sha256(QR_TEACHER),
    });

    // (b) Archived class with an open class login.
    // STUDENT_ARCHIVED is a member only of this archived class.
    const [archivedClass] = await h.db
      .insert(directoryClasses)
      .values({
        schoolId: PGLITE_SCHOOL_A,
        name: "Class R13 Archived",
        teacherId: STAFF_IDS.teacherAAdminB,
        classCode: "R13ARC",
        picturePasswordEnabled: true,
        archived: true,
      })
      .returning({ id: directoryClasses.id });
    await h.db.insert(directoryPeople).values({
      id: STUDENT_ARCHIVED.id,
      username: STUDENT_ARCHIVED.username,
      displayUsername: STUDENT_ARCHIVED.username,
      name: "Student r13 archived",
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    }).onConflictDoNothing();
    await h.db.insert(directoryClassMembers).values({
      classId: archivedClass.id,
      personId: STUDENT_ARCHIVED.id,
      schoolId: PGLITE_SCHOOL_A,
      role: "student",
      joinedOn: "2026-01-01",
    });
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_ARCHIVED.id,
      schoolId: PGLITE_SCHOOL_A,
      pictureHash,
      failedCount: 0,
      lockedUntil: null,
      cardTokenHash: sha256(QR_ARCHIVED),
    });
    await h.db.insert(directoryClassLoginSessions).values({
      schoolId: PGLITE_SCHOOL_A,
      classId: archivedClass.id,
      teacherId: STAFF_IDS.teacherAAdminB,
      codeHash: sha256("r13-archived-login"),
      expiresAt: new Date("2026-12-11T00:00:00Z"),
    });

    // (c) Dated class links. Bangkok day comes from the explicit now.
    const today = bangkokDay(PGLITE_NOW);
    const yesterday = shiftDay(today, -1);
    const tomorrow = shiftDay(today, 1);

    // Student with ends_on before today (ended link).
    await h.db.insert(directoryPeople).values({
      id: STUDENT_ENDED.id,
      username: STUDENT_ENDED.username,
      displayUsername: STUDENT_ENDED.username,
      name: "Student r13 ended link",
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    }).onConflictDoNothing();
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_ENDED.id,
      schoolId: PGLITE_SCHOOL_A,
      pictureHash,
      failedCount: 0,
      lockedUntil: null,
      cardTokenHash: sha256(QR_ENDED),
    });
    for (const classId of [picOnClass.id, picOffClass.id]) {
      await h.db.insert(directoryClassMembers).values({
        classId,
        personId: STUDENT_ENDED.id,
        schoolId: PGLITE_SCHOOL_A,
        role: "student",
        joinedOn: "2026-01-01",
        endsOn: yesterday,
      });
    }

    // Student with joined_on after today (future link).
    await h.db.insert(directoryPeople).values({
      id: STUDENT_FUTURE.id,
      username: STUDENT_FUTURE.username,
      displayUsername: STUDENT_FUTURE.username,
      name: "Student r13 future link",
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    }).onConflictDoNothing();
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_FUTURE.id,
      schoolId: PGLITE_SCHOOL_A,
      pictureHash,
      failedCount: 0,
      lockedUntil: null,
      cardTokenHash: sha256(QR_FUTURE),
    });
    for (const classId of [picOnClass.id, picOffClass.id]) {
      await h.db.insert(directoryClassMembers).values({
        classId,
        personId: STUDENT_FUTURE.id,
        schoolId: PGLITE_SCHOOL_A,
        role: "student",
        joinedOn: tomorrow,
        endsOn: null,
      });
    }

    // Student with ends_on equal to today (inclusive, must sign in).
    await h.db.insert(directoryPeople).values({
      id: STUDENT_ENDS_TODAY.id,
      username: STUDENT_ENDS_TODAY.username,
      displayUsername: STUDENT_ENDS_TODAY.username,
      name: "Student r13 ends today",
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    }).onConflictDoNothing();
    await h.db.insert(directoryMemberships).values({
      personId: STUDENT_ENDS_TODAY.id,
      schoolId: PGLITE_SCHOOL_A,
      program: null,
      role: "STUDENT",
      startsOn: "2026-05-04",
      endsOn: null,
    });
    await h.db.insert(directoryStudentCredentials).values({
      personId: STUDENT_ENDS_TODAY.id,
      schoolId: PGLITE_SCHOOL_A,
      pictureHash,
      failedCount: 0,
      lockedUntil: null,
      cardTokenHash: sha256(QR_ENDS_TODAY),
    });
    for (const classId of [picOnClass.id, picOffClass.id]) {
      await h.db.insert(directoryClassMembers).values({
        classId,
        personId: STUDENT_ENDS_TODAY.id,
        schoolId: PGLITE_SCHOOL_A,
        role: "student",
        joinedOn: "2026-01-01",
        endsOn: today,
      });
    }
    const schoolLicence = await licenceOfSchool(h.db, PGLITE_SCHOOL_A);
    await h.db.insert(directoryLicenceSeats).values({
      schoolId: PGLITE_SCHOOL_A,
      licenceId: schoolLicence.id,
      personId: STUDENT_ENDS_TODAY.id,
      subject: "english",
      termKey: "2026-T2",
      assignedAt: new Date("2026-07-01T09:00:00+07:00"),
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
    await h.db.update(directoryStudentCredentials).set({ failedCount: 0, lockedUntil: null });
  });

  // (a) a teacher class member must not sign in as a student.
  describe("class member with role teacher is refused (student method only)", () => {
    row("class_code_name: teacher class member gets 401 and no side effects; student control signs in", async () => {
      const failedBefore = await failedCountOf(TEACHER_MEMBER.id);
      const out = await attempt(() => adapterOf().login(classCodeRequest(TEACHER_MEMBER, PICTURE_OFF_CLASS_CODE)));
      expect401(out.error, "teacher member must be refused");
      await expectNoSideEffects(TEACHER_MEMBER.id, failedBefore, "teacher class_code_name");

      // Control: a real student member signs in.
      const control = await attempt(() => adapterOf().login(classCodeRequest(STUDENT_A, PICTURE_OFF_CLASS_CODE)));
      expect(control.error, "student control must sign in").toBeNull();
      await expectSignedIn(control.value, STUDENT_A, "student control class_code_name");
    });

    row("qr_card: teacher class member gets 401 and no side effects; student control signs in", async () => {
      const failedBefore = await failedCountOf(TEACHER_MEMBER.id);
      const out = await attempt(() => adapterOf().login(qrCardRequest(QR_TEACHER)));
      expect401(out.error, "teacher member must be refused");
      await expectNoSideEffects(TEACHER_MEMBER.id, failedBefore, "teacher qr_card");

      // Control: a real student member signs in.
      const control = await attempt(() => adapterOf().login(qrCardRequest(QR_STUDENT_A)));
      expect(control.error, "student control must sign in").toBeNull();
      await expectSignedIn(control.value, STUDENT_A, "student control qr_card");
    });

    row("picture_password: teacher class member gets 401 and no side effects; student control signs in", async () => {
      const failedBefore = await failedCountOf(TEACHER_MEMBER.id);
      const out = await attempt(() => adapterOf().login(pictureRequest(TEACHER_MEMBER, PICTURE_CLASS_CODE)));
      expect401(out.error, "teacher member must be refused");
      await expectNoSideEffects(TEACHER_MEMBER.id, failedBefore, "teacher picture_password");

      // Control: a real student member signs in.
      const control = await attempt(() => adapterOf().login(pictureRequest(STUDENT_A, PICTURE_CLASS_CODE)));
      expect(control.error, "student control must sign in").toBeNull();
      await expectSignedIn(control.value, STUDENT_A, "student control picture_password");
    });
  });

  // (b) qr_card must refuse an archived class.
  describe("qr_card refuses an archived class", () => {
    row("qr_card: member whose only class is archived gets 401 and no side effects; non-archived control signs in", async () => {
      const failedBefore = await failedCountOf(STUDENT_ARCHIVED.id);
      const out = await attempt(() => adapterOf().login(qrCardRequest(QR_ARCHIVED)));
      expect401(out.error, "archived class must be refused");
      await expectNoSideEffects(STUDENT_ARCHIVED.id, failedBefore, "archived class qr_card");

      // Control: a non-archived class still signs in.
      const control = await attempt(() => adapterOf().login(qrCardRequest(QR_STUDENT_A)));
      expect(control.error, "non-archived control must sign in").toBeNull();
      await expectSignedIn(control.value, STUDENT_A, "non-archived control qr_card");
    });
  });

  // (c) Class link dates must follow SYN-10 (Bangkok day).
  describe("dated class links follow SYN-10 (Bangkok day from explicit now)", () => {
    row("class_code_name: ends_on before today gives 401 and no side effects", async () => {
      const failedBefore = await failedCountOf(STUDENT_ENDED.id);
      const out = await attempt(() => adapterOf().login(classCodeRequest(STUDENT_ENDED, PICTURE_OFF_CLASS_CODE)));
      expect401(out.error, "ended link must be refused");
      await expectNoSideEffects(STUDENT_ENDED.id, failedBefore, "ended class_code_name");
    });

    row("qr_card: ends_on before today gives 401 and no side effects", async () => {
      const failedBefore = await failedCountOf(STUDENT_ENDED.id);
      const out = await attempt(() => adapterOf().login(qrCardRequest(QR_ENDED)));
      expect401(out.error, "ended link must be refused");
      await expectNoSideEffects(STUDENT_ENDED.id, failedBefore, "ended qr_card");
    });

    row("picture_password: ends_on before today gives 401 and no side effects", async () => {
      const failedBefore = await failedCountOf(STUDENT_ENDED.id);
      const out = await attempt(() => adapterOf().login(pictureRequest(STUDENT_ENDED, PICTURE_CLASS_CODE)));
      expect401(out.error, "ended link must be refused");
      await expectNoSideEffects(STUDENT_ENDED.id, failedBefore, "ended picture_password");
    });

    row("class_code_name: joined_on after today gives 401 and no side effects", async () => {
      const failedBefore = await failedCountOf(STUDENT_FUTURE.id);
      const out = await attempt(() => adapterOf().login(classCodeRequest(STUDENT_FUTURE, PICTURE_OFF_CLASS_CODE)));
      expect401(out.error, "future link must be refused");
      await expectNoSideEffects(STUDENT_FUTURE.id, failedBefore, "future class_code_name");
    });

    row("qr_card: joined_on after today gives 401 and no side effects", async () => {
      const failedBefore = await failedCountOf(STUDENT_FUTURE.id);
      const out = await attempt(() => adapterOf().login(qrCardRequest(QR_FUTURE)));
      expect401(out.error, "future link must be refused");
      await expectNoSideEffects(STUDENT_FUTURE.id, failedBefore, "future qr_card");
    });

    row("picture_password: joined_on after today gives 401 and no side effects", async () => {
      const failedBefore = await failedCountOf(STUDENT_FUTURE.id);
      const out = await attempt(() => adapterOf().login(pictureRequest(STUDENT_FUTURE, PICTURE_CLASS_CODE)));
      expect401(out.error, "future link must be refused");
      await expectNoSideEffects(STUDENT_FUTURE.id, failedBefore, "future picture_password");
    });

    row("class_code_name: ends_on equal to today still signs in (inclusive)", async () => {
      const out = await attempt(() => adapterOf().login(classCodeRequest(STUDENT_ENDS_TODAY, PICTURE_OFF_CLASS_CODE)));
      expect(out.error, "ends_on today must sign in").toBeNull();
      await expectSignedIn(out.value, STUDENT_ENDS_TODAY, "ends_on today class_code_name");
    });

    row("qr_card: ends_on equal to today still signs in (inclusive)", async () => {
      const out = await attempt(() => adapterOf().login(qrCardRequest(QR_ENDS_TODAY)));
      expect(out.error, "ends_on today must sign in").toBeNull();
      await expectSignedIn(out.value, STUDENT_ENDS_TODAY, "ends_on today qr_card");
    });

    row("picture_password: ends_on equal to today still signs in (inclusive)", async () => {
      const out = await attempt(() => adapterOf().login(pictureRequest(STUDENT_ENDS_TODAY, PICTURE_CLASS_CODE)));
      expect(out.error, "ends_on today must sign in").toBeNull();
      await expectSignedIn(out.value, STUDENT_ENDS_TODAY, "ends_on today picture_password");
    });
  });
});
