import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword, ROLES, type Role } from "@reading-advantage/auth";
import {
  directoryCredentials,
  directoryMemberships,
  directoryPeople,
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
import { seedDirectoryStaff, STAFF_IDS } from "./fixtures/directory-pglite-staff.js";

/**
 * Phase 3 follow-up on PGlite: decision D35. A
 * school-choice session is the choice state of a union: the
 * role is null, the school is null, and no role gate opens (ACC-5, ACC-9).
 *
 * Each row reads the real SQL of the port. The rows pin exact values, so a role
 * value of ADMIN, TEACHER, STUDENT or INTERN in the choice state fails them.
 */

/** The list of every role: a gate that names them all still refuses the choice state. */
const EVERY_ROLE = Object.values(ROLES) as [Role, ...Role[]];

/** The password of the staff persons that the rows sign in. */
const PASSWORD = "correct-horse-battery";

/** The username of a staff person with two live schools: the choice state at sign-in. */
const TWO_SCHOOL_USERNAME = "teacher-ab@school-a.example";

/** The username of a staff person with one live school: the chosen state at sign-in. */
const ONE_SCHOOL_USERNAME = "admin-a@school-a.example";

/** The user fields that D35 says login and getCurrentUser report alike. */
function userView(
  user:
    | {
        id: string;
        username: string;
        name?: string | null;
        role: string | null;
        schoolId: string | null;
        authStrength?: string;
        schoolChoiceRequired: boolean;
      }
    | null
    | undefined,
) {
  return {
    id: user?.id ?? null,
    username: user?.username ?? null,
    name: user?.name ?? null,
    role: user?.role ?? null,
    schoolId: user?.schoolId ?? null,
    authStrength: user?.authStrength ?? null,
    schoolChoiceRequired: user?.schoolChoiceRequired ?? null,
  };
}

/** Builds a valid directory session request. */
function sessionRequest(
  id: string,
  tokenHash: string,
  personId: string,
  activeSchoolId: string | null,
) {
  return {
    id,
    token_hash: tokenHash,
    person_id: personId,
    expires_at: "2026-12-10T17:00:00+07:00",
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

describe("D35: school-choice session on PGlite (ACC-5, ACC-9)", () => {
  let h: DirectoryPglite;

  /** Builds the adapter over the real port of the PGlite instance. */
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

  /** Opens a staff session through the port and returns its raw token. */
  async function openSession(
    label: string,
    personId: string,
    activeSchoolId: string | null,
  ): Promise<string> {
    const port = createDirectoryPort({ db: h.portDb });
    const token = createHash("sha256").update(`d35-${label}`).digest("hex");
    await port.createSession(sessionRequest(`d35-${label}`, sha256(token), personId, activeSchoolId));
    return token;
  }

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    for (const personId of [STAFF_IDS.teacherAB, STAFF_IDS.adminA]) {
      await h.db.insert(directoryCredentials).values({
        personId,
        provider: "credential",
        passwordHash,
      });
    }
    // A person whose only membership of the active school ended before the request day.
    await h.db.insert(directoryPeople).values({
      id: "pg_d35_ended",
      username: "teacher-ended@school-a.example",
      displayUsername: "teacher-ended@school-a.example",
      name: "Ended teacher",
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    });
    await h.db.insert(directoryMemberships).values([
      {
        personId: "pg_d35_ended",
        schoolId: PGLITE_SCHOOL_A,
        program: null,
        role: "TEACHER",
        startsOn: "2026-05-04",
        endsOn: "2026-12-01",
      },
      {
        personId: "pg_d35_ended",
        schoolId: PGLITE_SCHOOL_B,
        program: null,
        role: "TEACHER",
        startsOn: "2026-05-04",
        endsOn: null,
      },
    ]);
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  describe("port and adapter result shape in the choice state", () => {
    it("D35: validateSession reports role null and school null for a staff session with no chosen school (positive arm: a chosen school gives the membership role)", async () => {
      const port = createDirectoryPort({ db: h.portDb });

      // Positive arm: with a chosen school A, the role is the membership role.
      const chosen = await openSession("vs-chosen", STAFF_IDS.teacherAB, PGLITE_SCHOOL_A);
      const chosenFound = await port.validateSession({
        tokenHash: sha256(chosen),
        program: "reading",
        now: PGLITE_NOW,
      });
      expect({
        role: chosenFound?.role ?? "missing",
        schoolId: chosenFound?.session.school_id ?? null,
        live: chosenFound?.liveMembershipForActiveSchool ?? null,
      }).toEqual({ role: "TEACHER", schoolId: PGLITE_SCHOOL_A, live: true });

      const none = await openSession("vs-none", STAFF_IDS.teacherAB, null);
      const found = await port.validateSession({
        tokenHash: sha256(none),
        program: "reading",
        now: PGLITE_NOW,
      });
      expect(found).not.toBeNull();
      expect({
        role: found?.role === undefined ? "missing" : found.role,
        schoolId: found?.session.school_id ?? null,
        live: found?.liveMembershipForActiveSchool ?? null,
      }).toEqual({ role: null, schoolId: null, live: false });
    });

    it("D35: getCurrentUser reports schoolChoiceRequired true, role null and schoolId null for a staff session with no chosen school", async () => {
      const adapter = adapterOf(createDirectoryPort({ db: h.portDb }));

      const none = await openSession("cu-none", STAFF_IDS.teacherAB, null);
      const user = await adapter.getCurrentUser({ token: none, program: "reading" });

      expect(user).not.toBeNull();
      expect({
        schoolChoiceRequired: user?.schoolChoiceRequired ?? "missing",
        role: user?.role === undefined ? "missing" : user.role,
        schoolId: user?.schoolId === undefined ? "missing" : user.schoolId,
      }).toEqual({ schoolChoiceRequired: true, role: null, schoolId: null });
    });

    it("D35: getCurrentUser reports the choice state, with a null school, when the active school has no live membership any more", async () => {
      const adapter = adapterOf(createDirectoryPort({ db: h.portDb }));

      // Positive arm: the same person with the live school B is a chosen user with the role TEACHER.
      const live = await openSession("cu-ended-live", "pg_d35_ended", PGLITE_SCHOOL_B);
      expect(await adapter.getCurrentUser({ token: live, program: "reading" })).toMatchObject({
        role: "TEACHER",
        schoolId: PGLITE_SCHOOL_B,
        schoolChoiceRequired: false,
      });

      const ended = await openSession("cu-ended", "pg_d35_ended", PGLITE_SCHOOL_A);
      const user = await adapter.getCurrentUser({ token: ended, program: "reading" });

      expect({
        schoolChoiceRequired: user?.schoolChoiceRequired ?? "missing",
        role: user?.role === undefined ? "missing" : user.role,
        schoolId: user?.schoolId === undefined ? "missing" : user.schoolId,
      }).toEqual({ schoolChoiceRequired: true, role: null, schoolId: null });
    });
  });

  describe("requireRole refuses a school-choice session with 403 (ACC-5)", () => {
    const ALL_ROLES = Object.values(ROLES);

    it.each(ALL_ROLES)(
      "D35: requireRole([%s]) refuses a staff session with no chosen school with statusCode 403",
      async (role) => {
        const adapter = adapterOf(createDirectoryPort({ db: h.portDb }));
        const none = await openSession(`rr-none-${role}`, STAFF_IDS.teacherAB, null);

        await expect(
          adapter.requireRole({ token: none, program: "reading", roles: [role] }),
        ).rejects.toMatchObject({ statusCode: 403 });
      },
    );

    it("D35: requireRole with the list of all roles refuses a staff session with no chosen school with statusCode 403 (positive arm: a chosen school passes the same list)", async () => {
      const adapter = adapterOf(createDirectoryPort({ db: h.portDb }));

      const chosen = await openSession("rr-all-chosen", STAFF_IDS.teacherAB, PGLITE_SCHOOL_A);
      expect(
        await adapter.requireRole({
          token: chosen,
          program: "reading",
          roles: EVERY_ROLE,
        }),
      ).toMatchObject({ role: "TEACHER", schoolChoiceRequired: false });

      const none = await openSession("rr-all-none", STAFF_IDS.teacherAB, null);
      await expect(
        adapter.requireRole({
          token: none,
          program: "reading",
          roles: EVERY_ROLE,
        }),
      ).rejects.toMatchObject({ statusCode: 403 });
    });

    it("D35: requireRole refuses a session whose active school lost its live membership, for INTERN and for the list of all roles", async () => {
      const adapter = adapterOf(createDirectoryPort({ db: h.portDb }));
      const ended = await openSession("rr-ended", "pg_d35_ended", PGLITE_SCHOOL_A);

      await expect(
        adapter.requireRole({ token: ended, program: "reading", roles: ["INTERN"] }),
      ).rejects.toMatchObject({ statusCode: 403 });
      await expect(
        adapter.requireRole({
          token: ended,
          program: "reading",
          roles: EVERY_ROLE,
        }),
      ).rejects.toMatchObject({ statusCode: 403 });
    });
  });

  describe("the chosen state keeps the membership role (ACC-5)", () => {
    it.each([
      { label: "teacher", personId: STAFF_IDS.teacherAB, schoolId: PGLITE_SCHOOL_A, role: "TEACHER" },
      { label: "admin", personId: STAFF_IDS.adminA, schoolId: PGLITE_SCHOOL_A, role: "ADMIN" },
    ])(
      "D35: after the school is chosen, a $label has role $role and requireRole of that role passes",
      async ({ label, personId, schoolId, role }) => {
        const adapter = adapterOf(createDirectoryPort({ db: h.portDb }));
        const token = await openSession(`chosen-${label}`, personId, schoolId);

        expect(await adapter.getCurrentUser({ token, program: "reading" })).toMatchObject({
          role,
          schoolId,
          schoolChoiceRequired: false,
        });
        expect(
          await adapter.requireRole({ token, program: "reading", roles: [role as Role] }),
        ).toMatchObject({ role, schoolId, schoolChoiceRequired: false });
        // A role that the membership does not hold stays refused.
        await expect(
          adapter.requireRole({ token, program: "reading", roles: ["SYSTEM"] }),
        ).rejects.toMatchObject({ statusCode: 403 });
      },
    );
  });

  describe("login and getCurrentUser agree for one session (D35)", () => {
    it("D35: login of a staff person with two live schools reports the choice state, and getCurrentUser reports the same user for the new token", async () => {
      const adapter = adapterOf(createDirectoryPort({ db: h.portDb }));

      const login = await adapter.login({
        username: TWO_SCHOOL_USERNAME,
        password: PASSWORD,
        program: "reading",
        ip: "203.0.113.9",
        userAgent: "pglite",
      });
      const current = await adapter.getCurrentUser({ token: login.token, program: "reading" });

      expect({
        schoolChoiceRequired: login.schoolChoiceRequired,
        userChoice: login.user.schoolChoiceRequired,
        role: login.user.role === undefined ? "missing" : login.user.role,
        schoolId: login.user.schoolId === undefined ? "missing" : login.user.schoolId,
      }).toEqual({ schoolChoiceRequired: true, userChoice: true, role: null, schoolId: null });
      expect(userView(current)).toEqual(userView(login.user));
      expect(current?.schoolChoiceRequired).toBe(login.schoolChoiceRequired);
    });

    it("D35: login of a staff person with one live school reports the chosen state, and getCurrentUser reports the same user for the new token", async () => {
      const adapter = adapterOf(createDirectoryPort({ db: h.portDb }));

      const login = await adapter.login({
        username: ONE_SCHOOL_USERNAME,
        password: PASSWORD,
        program: "reading",
        ip: "203.0.113.9",
        userAgent: "pglite",
      });
      const current = await adapter.getCurrentUser({ token: login.token, program: "reading" });

      expect({
        schoolChoiceRequired: login.schoolChoiceRequired,
        role: login.user.role,
        schoolId: login.user.schoolId,
      }).toEqual({ schoolChoiceRequired: false, role: "ADMIN", schoolId: PGLITE_SCHOOL_A });
      expect(userView(current)).toEqual(userView(login.user));
    });
  });
});
