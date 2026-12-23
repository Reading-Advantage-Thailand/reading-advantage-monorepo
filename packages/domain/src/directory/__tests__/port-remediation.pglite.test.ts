import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import {
  directoryMemberships,
  directoryPeople,
} from "@reading-advantage/db/directory/schema";
import { checkAccess } from "../access.js";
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
  PICTURE_CLASS_CODE,
  seedDirectoryStaff,
  seedOpenClassLogin,
  seedPictureClass,
  STAFF_IDS,
} from "./fixtures/directory-pglite-staff.js";

/**
 * Phase 3 follow-up on PGlite: the SQL of the port.
 *
 * Each test reads the real SQL of the port. A mock port cannot show these
 * defects, because the mock scripts the rows that the SQL should return.
 */

/** Builds a valid directory session request. */
function sessionRequest(
  id: string,
  tokenHash: string,
  personId: string,
  activeSchoolId: string | null,
  expiresAt = "2026-12-10T17:00:00+07:00",
) {
  return {
    id,
    token_hash: tokenHash,
    person_id: personId,
    expires_at: expiresAt,
    auth_strength: "full" as const,
    idle_timeout_seconds: 1800,
    origin_program: "reading" as const,
    active_school_id: activeSchoolId,
    class_id: null,
    class_login_session_id: null,
    ip_address: "203.0.113.9",
    user_agent: "pglite",
  };
}

/** The SHA-256 hex hash that the adapter stores for a raw token (SES-2). */
function sha256(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Reads the access decision of a `validateSession` result (the port types it as `{}`). */
function accessOf(
  found: { access?: unknown } | null | undefined,
): { allowed?: boolean; reason?: string } | undefined {
  return found?.access as { allowed?: boolean; reason?: string } | undefined;
}

/** The picture of the seeded picture students, and the hash of the pictures. */
const PICTURES = [1, 2, 3];

describe("directory port remediation on PGlite", () => {
  let h: DirectoryPglite;
  let studentA: string;
  let studentB: string;

  /** Inserts one student of school A with a live membership, for the picture class. */
  async function pictureStudent(id: string): Promise<string> {
    await h.db.insert(directoryPeople).values({
      id,
      username: id.replace(/_/g, ""),
      displayUsername: id.replace(/_/g, ""),
      name: `Picture ${id}`,
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    });
    await h.db.insert(directoryMemberships).values({
      personId: id,
      schoolId: PGLITE_SCHOOL_A,
      program: null,
      role: "STUDENT",
      startsOn: "2026-05-04",
      endsOn: null,
    });
    return id;
  }

  beforeAll(async () => {
    const passwordHash = await hashPassword("correct-horse-battery");
    h = await createDirectoryPglite();
    ({ studentA, studentB } = await seedDirectorySchools(h.db, passwordHash));
    await seedDirectoryStaff(h.db);

    const pictureHash = await hashPassword(PICTURES.join("-"));
    const unlocked = await pictureStudent("pg_pic_unlocked");
    const locked = await pictureStudent("pg_pic_locked");
    const expired = await pictureStudent("pg_pic_expired");
    await seedPictureClass(h.db, [
      { studentId: unlocked, pictureHash, lockedUntil: null },
      {
        studentId: locked,
        pictureHash,
        lockedUntil: new Date(PGLITE_NOW.getTime() + 10 * 60 * 1000),
      },
      {
        studentId: expired,
        pictureHash,
        lockedUntil: new Date(PGLITE_NOW.getTime() - 10 * 60 * 1000),
      },
    ]);
    // The positive picture_password rows need an open class login of the class.
    await seedOpenClassLogin(h.db, PICTURE_CLASS_CODE, sha256("r1-picture-class-login"));
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  describe("a session with no active school never picks the home school (ACC-5, ACC-9)", () => {
    it("ACC-9: validateSession gives school_not_selected and no live membership for a staff session with a null active school", async () => {
      const port = createDirectoryPort({ db: h.portDb });

      // Positive arm: the same person with an active school A is allowed.
      const withSchool = "d".repeat(64);
      await port.createSession(
        sessionRequest("pg-b2-school", withSchool, STAFF_IDS.teacherAB, PGLITE_SCHOOL_A),
      );
      const chosen = await port.validateSession({
        tokenHash: withSchool,
        program: "reading",
        now: PGLITE_NOW,
      });
      expect(chosen?.access).toMatchObject({ allowed: true, role: "TEACHER" });
      expect(chosen?.liveMembershipForActiveSchool).toBe(true);

      const noSchool = "e".repeat(64);
      await port.createSession(
        sessionRequest("pg-b2-none", noSchool, STAFF_IDS.teacherAB, null),
      );
      const found = await port.validateSession({
        tokenHash: noSchool,
        program: "reading",
        now: PGLITE_NOW,
      });
      expect(found).not.toBeNull();
      expect({
        schoolId: found?.session.school_id ?? null,
        live: found?.liveMembershipForActiveSchool,
        allowed: accessOf(found)?.allowed,
        reason: accessOf(found)?.reason,
      }).toEqual({
        schoolId: null,
        live: false,
        allowed: false,
        reason: "school_not_selected",
      });
    });

    it("ACC-5: getCurrentUser of a staff session with a null active school asks for a choice and never returns an allowed user in the home school", async () => {
      const port = createDirectoryPort({ db: h.portDb });
      const token = "f".repeat(64);
      await port.createSession(
        sessionRequest("pg-b2-adapter", sha256(token), STAFF_IDS.teacherAB, null),
      );
      const adapter = createAccountAdapter({
        store: "directory",
        port,
        production: true,
        now: () => PGLITE_NOW,
        rateLimit: {
          consume: async () => ({ allowed: true, remaining: 4, retry_after_seconds: null }),
          recordFailure: async () => undefined,
        },
        audit: { record: async () => undefined },
      });

      // Positive arm: the same person with an active school A is a current user.
      const chosenToken = "8".repeat(64);
      await port.createSession(
        sessionRequest("pg-b2-adapter-school", sha256(chosenToken), STAFF_IDS.teacherAB, PGLITE_SCHOOL_A),
      );
      expect(
        await adapter.getCurrentUser({ token: chosenToken, program: "reading" }),
      ).toMatchObject({ schoolId: PGLITE_SCHOOL_A, schoolChoiceRequired: false });

      const user = await adapter.getCurrentUser({ token, program: "reading" });
      expect({
        schoolChoiceRequired: user?.schoolChoiceRequired ?? null,
        schoolId: user?.schoolId ?? null,
      }).toEqual({ schoolChoiceRequired: true, schoolId: null });
    });
  });

  describe("a staff session with no chosen school is never reported as a STUDENT (ACC-5)", () => {
    // The spec fixes no role value for a session that opens only the choice
    // page (ACC-5; FR-1 accountCurrentUserResultSchema has a `role` field and
    // no rule for this case). The rows therefore assert only "not STUDENT" and
    // "requireRole(['STUDENT']) refuses"; Green picks the value.
    function adapterOf(port: ReturnType<typeof createDirectoryPort>) {
      return createAccountAdapter({
        store: "directory",
        port,
        production: true,
        now: () => PGLITE_NOW,
        rateLimit: {
          consume: async () => ({ allowed: true, remaining: 4, retry_after_seconds: null }),
          recordFailure: async () => undefined,
        },
        audit: { record: async () => undefined },
      });
    }

    it("ACC-5: validateSession gives no STUDENT role for a staff session with a null active school", async () => {
      const port = createDirectoryPort({ db: h.portDb });
      // Positive arm: with a chosen school the same person has the role of that school.
      const chosen = "a1".repeat(32);
      await port.createSession(
        sessionRequest("pg-c24-vs-school", chosen, STAFF_IDS.teacherAB, PGLITE_SCHOOL_A),
      );
      expect(
        (await port.validateSession({ tokenHash: chosen, program: "reading", now: PGLITE_NOW }))?.role,
      ).toBe("TEACHER");

      const none = "a2".repeat(32);
      await port.createSession(
        sessionRequest("pg-c24-vs-none", none, STAFF_IDS.teacherAB, null),
      );
      const found = await port.validateSession({
        tokenHash: none,
        program: "reading",
        now: PGLITE_NOW,
      });
      expect(found).not.toBeNull();
      expect(found?.role).not.toBe("STUDENT");
    });

    it("ACC-5: getCurrentUser gives no STUDENT role and requireRole STUDENT refuses a staff session with a null active school", async () => {
      const port = createDirectoryPort({ db: h.portDb });
      const adapter = adapterOf(port);

      // Positive arm: with a chosen school, getCurrentUser and requireRole give the role TEACHER.
      const chosen = "a3".repeat(32);
      await port.createSession(
        sessionRequest("pg-c24-cu-school", sha256(chosen), STAFF_IDS.teacherAB, PGLITE_SCHOOL_A),
      );
      expect(await adapter.getCurrentUser({ token: chosen, program: "reading" })).toMatchObject({
        role: "TEACHER",
        schoolChoiceRequired: false,
      });
      expect(
        await adapter.requireRole({ token: chosen, program: "reading", roles: ["TEACHER"] }),
      ).toMatchObject({ role: "TEACHER" });

      const none = "a4".repeat(32);
      await port.createSession(
        sessionRequest("pg-c24-cu-none", sha256(none), STAFF_IDS.teacherAB, null),
      );
      const user = await adapter.getCurrentUser({ token: none, program: "reading" });
      expect(user?.schoolChoiceRequired).toBe(true);
      expect(user?.role).not.toBe("STUDENT");
      await expect(
        adapter.requireRole({ token: none, program: "reading", roles: ["STUDENT"] }),
      ).rejects.toMatchObject({ statusCode: 403 });
    });
  });

  describe("checkAccess allows a staff member in a school that is not the home school (ACC-2, F-13 sc_03, PRV-8)", () => {
    it("ACC-2: a TEACHER of home school A with a live ADMIN membership in school B is allowed in both schools", async () => {
      const request = (schoolId: string) => ({
        db: h.portDb,
        input: {
          person_id: STAFF_IDS.teacherAAdminB,
          school_id: schoolId,
          program: "reading" as const,
          evaluated_at: PGLITE_NOW.toISOString(),
        },
      });

      expect(await checkAccess(request(PGLITE_SCHOOL_A))).toMatchObject({
        allowed: true,
        role: "TEACHER",
        school_id: PGLITE_SCHOOL_A,
      });
      const inB = await checkAccess(request(PGLITE_SCHOOL_B));
      expect({ allowed: inB.allowed, reason: inB.reason, role: inB.role }).toEqual({
        allowed: true,
        reason: "allowed",
        role: "ADMIN",
      });
    });

    it("ACC-2: a person with no membership in school B stays denied with membership_missing (T-2 guard of the same read)", async () => {
      const decision = await checkAccess({
        db: h.portDb,
        input: {
          person_id: STAFF_IDS.adminA,
          school_id: PGLITE_SCHOOL_B,
          program: "reading",
          evaluated_at: PGLITE_NOW.toISOString(),
        },
      });
      expect(decision).toMatchObject({ allowed: false, reason: "membership_missing" });
    });

    it("PRV-8: checkAccess and validateSession agree for a staff member whose active school is not the home school", async () => {
      const port = createDirectoryPort({ db: h.portDb });
      const token = "9".repeat(64);
      await port.createSession(
        sessionRequest("pg-b3-session", token, STAFF_IDS.teacherAAdminB, PGLITE_SCHOOL_B),
      );
      const found = await port.validateSession({
        tokenHash: token,
        program: "reading",
        now: PGLITE_NOW,
      });
      const decision = await checkAccess({
        db: h.portDb,
        input: {
          person_id: STAFF_IDS.teacherAAdminB,
          school_id: PGLITE_SCHOOL_B,
          program: "reading",
          evaluated_at: PGLITE_NOW.toISOString(),
        },
      });
      expect({
        validateSession: accessOf(found)?.allowed,
        checkAccess: decision.allowed,
      }).toEqual({ validateSession: true, checkAccess: true });
    });
  });

  describe("liveSessionsForPeople reads real Postgres arrays (FR-15)", () => {
    /** Reads the live sessions and returns the ids, or the error text. */
    async function liveIds(personIds: string[]) {
      const port = createDirectoryPort({ db: h.portDb });
      return port.liveSessionsForPeople({ personIds, now: PGLITE_NOW.toISOString() }).then(
        (result) => ({
          ok: true as const,
          sessionIds: result.sessions.map((row) => row.sessionId).sort(),
        }),
        (error: Error) => ({ ok: false as const, error: String(error.message) }),
      );
    }

    beforeAll(async () => {
      const port = createDirectoryPort({ db: h.portDb });
      await port.createSession(
        sessionRequest("pg-b4-a-live", "1".repeat(64), studentA, PGLITE_SCHOOL_A),
      );
      await port.createSession(
        sessionRequest("pg-b4-b-live", "2".repeat(64), studentB, PGLITE_SCHOOL_B),
      );
      await port.createSession(
        sessionRequest(
          "pg-b4-a-expired",
          "3".repeat(64),
          studentA,
          PGLITE_SCHOOL_A,
          "2026-12-09T17:00:00+07:00",
        ),
      );
    });

    it("FR-15: one person id returns the live sessions of that person and skips an expired session", async () => {
      expect(await liveIds([studentA])).toEqual({ ok: true, sessionIds: ["pg-b4-a-live"] });
    });

    it("FR-15: two person ids return the live sessions of both persons", async () => {
      expect(await liveIds([studentA, studentB])).toEqual({
        ok: true,
        sessionIds: ["pg-b4-a-live", "pg-b4-b-live"],
      });
    });
  });

  describe("resolveStudentLogin picture_password follows the local lock rule (picture-password.ts:110, :127)", () => {
    /** Resolves one picture sign-in as the student at the fixed instant. */
    async function resolve(studentId: string, pictures: number[]) {
      const port = createDirectoryPort({ db: h.portDb });
      const result = await port.resolveStudentLogin({
        method: "picture_password",
        program: "reading",
        now: PGLITE_NOW.toISOString(),
        classCode: PICTURE_CLASS_CODE,
        studentId,
        pictures,
      });
      if (result === null) return null;
      // Narrow on the outcome before the person read.
      if ("outcome" in result) {
        expect(result.outcome).toBe("signed_in");
        if (result.outcome !== "signed_in") {
          throw new Error("expected a signed_in result");
        }
      }
      return result.person.id;
    }

    it("SES-10: a credential with no lock signs in, and a credential whose locked_until is in the future is refused even with the right pictures", async () => {
      expect(await resolve("pg_pic_unlocked", PICTURES)).toBe("pg_pic_unlocked");
      expect(await resolve("pg_pic_locked", PICTURES)).toBeNull();
    });

    it("SES-10: a credential whose lock expired signs in with the right pictures and is refused with the wrong pictures", async () => {
      expect(await resolve("pg_pic_expired", [3, 2, 1])).toBeNull();
      expect(await resolve("pg_pic_expired", PICTURES)).toBe("pg_pic_expired");
    });
  });
});
