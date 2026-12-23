import { eq } from "drizzle-orm";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import * as directorySchema from "@reading-advantage/db/directory/schema";
import {
  directoryClassLoginSessions,
  directoryClassMembers,
  directoryClasses,
  directoryLicences,
  directoryMemberships,
  directoryPeople,
  directoryStudentCredentials,
} from "@reading-advantage/db/directory/schema";
import { PGLITE_SCHOOL_A, PGLITE_SCHOOL_B } from "./directory-pglite.js";

/**
 * Staff and class rows for the Phase 3 remediation PGlite tests.
 *
 * `seedDirectorySchools` gives the schools, one student and one licence per
 * school. This helper adds the staff persons, a class with a picture password
 * student, and a second student of school A. It never edits `directory-pglite.ts`.
 */

/** The ids of the staff persons that `seedDirectoryStaff` adds. */
export const STAFF_IDS = {
  /** Home A, live ADMIN of school A only. */
  adminA: "pg_admin_a",
  /** Home B, live ADMIN of school B only. */
  adminB: "pg_admin_b",
  /** Home A, live ADMIN of school A and of school B. */
  adminAB: "pg_admin_ab",
  /** Home B, ADMIN membership of school B revoked in the past. */
  adminBRevoked: "pg_admin_b_revoked",
  /** Home A, TEACHER of school A and ADMIN of school B (scenario sc_03). */
  teacherAAdminB: "pg_staff_a3",
  /** Home A, TEACHER of school A and of school B (several live schools). */
  teacherAB: "pg_teacher_ab",
  /** Home A, a second student of school A that a transfer moves. */
  studentA2: "pg_person_a_2",
} as const;

/** The first day of every staff membership. */
const STAFF_STARTS_ON = "2026-01-05";

/**
 * Inserts one person and one membership row for each staff id.
 * @param db The Drizzle handle of the PGlite instance.
 * @param row The person and its membership rows.
 */
async function insertStaff(
  db: PgliteDatabase<typeof directorySchema>,
  row: {
    id: string;
    username: string;
    schoolId: string;
    memberships: Array<{
      schoolId: string;
      role: "TEACHER" | "ADMIN";
      revokedAt?: Date | null;
    }>;
  },
): Promise<void> {
  await db.insert(directoryPeople).values({
    id: row.id,
    username: row.username,
    displayUsername: row.username,
    name: `Staff ${row.id}`,
    email: row.username,
    schoolId: row.schoolId,
    status: "active",
  });
  for (const membership of row.memberships) {
    await db.insert(directoryMemberships).values({
      personId: row.id,
      schoolId: membership.schoolId,
      program: null,
      role: membership.role,
      startsOn: STAFF_STARTS_ON,
      endsOn: null,
      revokedAt: membership.revokedAt ?? null,
    });
  }
}

/**
 * Seeds the staff persons of `STAFF_IDS` and the second student of school A.
 * Call it after `seedDirectorySchools`.
 * @param db The Drizzle handle of the PGlite instance.
 */
export async function seedDirectoryStaff(
  db: PgliteDatabase<typeof directorySchema>,
): Promise<void> {
  await insertStaff(db, {
    id: STAFF_IDS.adminA,
    username: "admin-a@school-a.example",
    schoolId: PGLITE_SCHOOL_A,
    memberships: [{ schoolId: PGLITE_SCHOOL_A, role: "ADMIN" }],
  });
  await insertStaff(db, {
    id: STAFF_IDS.adminB,
    username: "admin-b@school-b.example",
    schoolId: PGLITE_SCHOOL_B,
    memberships: [{ schoolId: PGLITE_SCHOOL_B, role: "ADMIN" }],
  });
  await insertStaff(db, {
    id: STAFF_IDS.adminAB,
    username: "admin-ab@school-a.example",
    schoolId: PGLITE_SCHOOL_A,
    memberships: [
      { schoolId: PGLITE_SCHOOL_A, role: "ADMIN" },
      { schoolId: PGLITE_SCHOOL_B, role: "ADMIN" },
    ],
  });
  await insertStaff(db, {
    id: STAFF_IDS.adminBRevoked,
    username: "admin-b-revoked@school-b.example",
    schoolId: PGLITE_SCHOOL_B,
    memberships: [
      {
        schoolId: PGLITE_SCHOOL_B,
        role: "ADMIN",
        revokedAt: new Date("2026-11-01T09:00:00+07:00"),
      },
    ],
  });
  await insertStaff(db, {
    id: STAFF_IDS.teacherAAdminB,
    username: "staff-a3@school-a.example",
    schoolId: PGLITE_SCHOOL_A,
    memberships: [
      { schoolId: PGLITE_SCHOOL_A, role: "TEACHER" },
      { schoolId: PGLITE_SCHOOL_B, role: "ADMIN" },
    ],
  });
  await insertStaff(db, {
    id: STAFF_IDS.teacherAB,
    username: "teacher-ab@school-a.example",
    schoolId: PGLITE_SCHOOL_A,
    memberships: [
      { schoolId: PGLITE_SCHOOL_A, role: "TEACHER" },
      { schoolId: PGLITE_SCHOOL_B, role: "TEACHER" },
    ],
  });

  await db.insert(directoryPeople).values({
    id: STAFF_IDS.studentA2,
    username: "greenfrog52",
    displayUsername: "greenfrog52",
    name: "Student pg_person_a_2",
    schoolId: PGLITE_SCHOOL_A,
    status: "active",
  });
  await db.insert(directoryMemberships).values({
    personId: STAFF_IDS.studentA2,
    schoolId: PGLITE_SCHOOL_A,
    program: null,
    role: "STUDENT",
    startsOn: "2026-05-04",
    endsOn: null,
  });
}

/** The class code of the picture password class. */
export const PICTURE_CLASS_CODE = "PGPIC1";

/**
 * Seeds one class of school A with the given students as members.
 * Each student gets a picture credential with the given hash and lock.
 * @param db The Drizzle handle of the PGlite instance.
 * @param students The student ids, the picture hash and the lock instant of each.
 */
export async function seedPictureClass(
  db: PgliteDatabase<typeof directorySchema>,
  students: Array<{ studentId: string; pictureHash: string; lockedUntil: Date | null }>,
): Promise<void> {
  const [classRow] = await db
    .insert(directoryClasses)
    .values({
      schoolId: PGLITE_SCHOOL_A,
      name: "Class PGlite",
      teacherId: STAFF_IDS.teacherAAdminB,
      classCode: PICTURE_CLASS_CODE,
      picturePasswordEnabled: true,
    })
    .returning({ id: directoryClasses.id });
  for (const student of students) {
    await db.insert(directoryClassMembers).values({
      classId: classRow.id,
      personId: student.studentId,
      schoolId: PGLITE_SCHOOL_A,
      role: "student",
      joinedOn: "2026-01-01",
    });
    await db.insert(directoryStudentCredentials).values({
      personId: student.studentId,
      schoolId: PGLITE_SCHOOL_A,
      pictureHash: student.pictureHash,
      lockedUntil: student.lockedUntil,
    });
  }
}

/** The default end of an open class login: after `PGLITE_NOW` (2026-12-10 03:00 Bangkok). */
const OPEN_CLASS_LOGIN_UNTIL = new Date("2026-12-11T00:00:00Z");

/**
 * Inserts one open class login for a class of school A.
 * A `qr_card` or `picture_password` sign-in of mode directory needs an open class login
 * of a class that holds the student (as `card-token.ts:55-80` and `resolveCode` do).
 * @param db The Drizzle handle of the PGlite instance.
 * @param classCode The class code of the class.
 * @param codeHash The SHA-256 code hash of the class login.
 * @param expiresAt The end of the class login, after the row now.
 * @returns The id of the class login session.
 */
export async function seedOpenClassLogin(
  db: PgliteDatabase<typeof directorySchema>,
  classCode: string,
  codeHash: string,
  expiresAt: Date = OPEN_CLASS_LOGIN_UNTIL,
): Promise<string> {
  const [classRow] = await db
    .select({ id: directoryClasses.id })
    .from(directoryClasses)
    .where(eq(directoryClasses.classCode, classCode));
  if (!classRow) throw new Error(`No class with the code ${classCode}`);
  const [login] = await db
    .insert(directoryClassLoginSessions)
    .values({
      schoolId: PGLITE_SCHOOL_A,
      classId: classRow.id,
      teacherId: STAFF_IDS.teacherAAdminB,
      codeHash,
      expiresAt,
    })
    .returning({ id: directoryClassLoginSessions.id });
  return login.id;
}

/** The class code of the class that has the picture password off (class code and name sign-in). */
export const PICTURE_OFF_CLASS_CODE = "PGOFF1";

/**
 * Seeds one class of school A with the picture password off. The class holds the given
 * students as members and one open class login. A class code and name sign-in works
 * only in such a class (archived spec.md:210, picture-password.ts:180-183).
 * @param db The Drizzle handle of the PGlite instance.
 * @param studentIds The ids of the students that are members of the class.
 * @param codeHash The hash of the class login code.
 * @returns The ids of the class and of its class login session.
 */
export async function seedPictureOffClass(
  db: PgliteDatabase<typeof directorySchema>,
  studentIds: string[],
  codeHash: string,
): Promise<{ classId: string; classLoginId: string }> {
  const [classRow] = await db
    .insert(directoryClasses)
    .values({
      schoolId: PGLITE_SCHOOL_A,
      name: "Class PGlite picture off",
      teacherId: STAFF_IDS.teacherAAdminB,
      classCode: PICTURE_OFF_CLASS_CODE,
      picturePasswordEnabled: false,
    })
    .returning({ id: directoryClasses.id });
  for (const studentId of studentIds) {
    await db.insert(directoryClassMembers).values({
      classId: classRow.id,
      personId: studentId,
      schoolId: PGLITE_SCHOOL_A,
      role: "student",
      joinedOn: "2026-01-01",
    });
  }
  const [login] = await db
    .insert(directoryClassLoginSessions)
    .values({
      schoolId: PGLITE_SCHOOL_A,
      classId: classRow.id,
      teacherId: STAFF_IDS.teacherAAdminB,
      codeHash,
      expiresAt: new Date("2026-12-11T00:00:00Z"),
    })
    .returning({ id: directoryClassLoginSessions.id });
  return { classId: classRow.id, classLoginId: login.id };
}

/**
 * Reads the id of the licence of one school.
 * @param db The Drizzle handle of the PGlite instance.
 * @param schoolId The school id.
 * @returns The licence id and the live seat count.
 */
export async function licenceOfSchool(
  db: PgliteDatabase<typeof directorySchema>,
  schoolId: string,
): Promise<{ id: string; seatCount: number }> {
  const all = await db.select().from(directoryLicences);
  const found = all.find((row) => row.schoolId === schoolId);
  if (!found) throw new Error("No licence for the school");
  return { id: found.id, seatCount: found.seatCount };
}

/**
 * Inserts one active student with one live open membership in a school.
 * @param db The Drizzle handle of the PGlite instance.
 * @param id The person id, also the base of the username.
 * @param schoolId The home school and membership school.
 * @returns The person id.
 */
export async function insertStudentWithMembership(
  db: PgliteDatabase<typeof directorySchema>,
  id: string,
  schoolId: string,
): Promise<string> {
  const username = id.replace(/_/g, "");
  await db.insert(directoryPeople).values({
    id,
    username,
    displayUsername: username,
    name: `Student ${id}`,
    schoolId,
    status: "active",
  });
  await db.insert(directoryMemberships).values({
    personId: id,
    schoolId,
    program: null,
    role: "STUDENT",
    startsOn: "2026-05-04",
    endsOn: null,
  });
  return id;
}
