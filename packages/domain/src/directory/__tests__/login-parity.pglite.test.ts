import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword, ROLES, type Role } from "@reading-advantage/auth";
import {
  directoryCredentials,
  directoryLicences,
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
 * Phase 3 follow-up on PGlite: decision D35. Login
 * and `getCurrentUser` report one state for
 * one session, also when no membership resolves for the requested program. The
 * audit actor role comes from the selected membership, and is null before a choice.
 *
 * Each row reads the real SQL of the port and the real adapter. The audit rows
 * read the events that the adapter hands to its audit writer.
 */

/** The list of every role: a gate that names them all still refuses the choice state. */
const EVERY_ROLE = Object.values(ROLES) as [Role, ...Role[]];

/** The password of every person that the rows sign in. */
const PASSWORD = "correct-horse-battery";

/** An ADMIN of school A with a Science membership only. */
const SCIENCE_ADMIN_ID = "pg_r5_science_admin";
const SCIENCE_ADMIN_USERNAME = "science-admin@school-a.example";

/** The sign-in names of the persons of the fixture. */
const USERNAMES = {
  teacherAAdminB: "staff-a3@school-a.example",
  teacherAB: "teacher-ab@school-a.example",
  adminA: "admin-a@school-a.example",
  studentA: "bluetiger47",
} as const;

/** One audit event as the adapter hands it to its audit writer. */
interface RecordedAudit {
  action: string;
  actorPersonId?: string | null;
  actorRole?: string | null;
  schoolId?: string | null;
}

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
    role: user?.role === undefined ? "missing" : user.role,
    schoolId: user?.schoolId === undefined ? "missing" : user.schoolId,
    authStrength: user?.authStrength ?? null,
    schoolChoiceRequired: user?.schoolChoiceRequired ?? null,
  };
}

/** The choice state of D35 as one value. */
const CHOICE_VIEW = { role: null, schoolId: null, schoolChoiceRequired: true };

describe("D35: login parity, selected-school audit role", () => {
  let h: DirectoryPglite;
  let events: RecordedAudit[];

  /** Builds the adapter over the real port of the PGlite instance. */
  function adapterOf() {
    return createAccountAdapter({
      store: "directory",
      port: createDirectoryPort({ db: h.portDb }),
      production: true,
      now: () => PGLITE_NOW,
      rateLimit: {
        consume: async () => ({ allowed: true, remaining: 4, retry_after_seconds: null }),
        recordFailure: async () => undefined,
      },
      audit: {
        record: async (event: RecordedAudit) => {
          events.push(event);
        },
      },
    });
  }

  /** Signs one person in to a program through the adapter. */
  function signInTo(
    adapter: ReturnType<typeof adapterOf>,
    username: string,
    program: string,
  ) {
    return adapter.login({
      username,
      password: PASSWORD,
      program,
      ip: "203.0.113.9",
      userAgent: "pglite",
    });
  }

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    for (const personId of [STAFF_IDS.teacherAAdminB, STAFF_IDS.teacherAB, STAFF_IDS.adminA]) {
      await h.db.insert(directoryCredentials).values({
        personId,
        provider: "credential",
        passwordHash,
      });
    }
    // a live ADMIN of school A whose only membership names the program science.
    await h.db.insert(directoryPeople).values({
      id: SCIENCE_ADMIN_ID,
      username: SCIENCE_ADMIN_USERNAME,
      displayUsername: SCIENCE_ADMIN_USERNAME,
      name: "Science admin",
      email: SCIENCE_ADMIN_USERNAME,
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    });
    await h.db.insert(directoryMemberships).values({
      personId: SCIENCE_ADMIN_ID,
      schoolId: PGLITE_SCHOOL_A,
      program: "science",
      role: "ADMIN",
      startsOn: "2026-01-05",
      endsOn: null,
    });
    await h.db.insert(directoryCredentials).values({
      personId: SCIENCE_ADMIN_ID,
      provider: "credential",
      passwordHash,
    });
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  describe("no membership resolves for the program", () => {
    it("login of an ADMIN with a science membership only reports the choice state for reading, getCurrentUser reports the same value, and requireRole refuses every role with 403 (positive arm: science gives ADMIN of school A)", async () => {
      const adapter = adapterOf();

      // ACC-2 (archived spec.md:272): a school ADMIN opens a program only when the
      // school has an active licence for its subject. School A holds an English licence only,
      // so this row gives school A an active science licence for its positive arm.
      await h.db.insert(directoryLicences).values({
        schoolId: PGLITE_SCHOOL_A,
        subject: "science",
        termKey: "2026-T2",
        seatCount: 10,
        startsOn: "2026-07-01",
        endsOn: "2026-12-31",
        status: "active",
      });

      // Positive arm: the same person signs in to science and holds ADMIN of school A.
      const science = await signInTo(adapter, SCIENCE_ADMIN_USERNAME, "science");
      expect({
        schoolChoiceRequired: science.schoolChoiceRequired,
        role: science.user.role,
        schoolId: science.user.schoolId,
      }).toEqual({ schoolChoiceRequired: false, role: "ADMIN", schoolId: PGLITE_SCHOOL_A });

      const login = await signInTo(adapter, SCIENCE_ADMIN_USERNAME, "reading");
      const current = await adapter.getCurrentUser({ token: login.token, program: "reading" });

      expect({
        schoolChoiceRequired: login.schoolChoiceRequired,
        userChoice: login.user.schoolChoiceRequired,
        role: login.user.role === undefined ? "missing" : login.user.role,
        schoolId: login.user.schoolId === undefined ? "missing" : login.user.schoolId,
      }).toEqual({
        schoolChoiceRequired: true,
        userChoice: true,
        role: null,
        schoolId: null,
      });
      expect(userView(current)).toEqual(userView(login.user));
      expect(current).toMatchObject(CHOICE_VIEW);

      for (const role of EVERY_ROLE) {
        await expect(
          adapter.requireRole({ token: login.token, program: "reading", roles: [role] }),
        ).rejects.toMatchObject({ statusCode: 403 });
      }
      await expect(
        adapter.requireRole({ token: login.token, program: "reading", roles: EVERY_ROLE }),
      ).rejects.toMatchObject({ statusCode: 403 });
    });

    it("the port resolves no STUDENT role for a person with no membership in the program, and the same person keeps ADMIN for science", async () => {
      const port = createDirectoryPort({ db: h.portDb });

      const science = await port.resolveSignIn({
        personId: SCIENCE_ADMIN_ID,
        program: "science",
        now: PGLITE_NOW,
      });
      expect({ role: science.role, activeSchoolId: science.activeSchoolId }).toEqual({
        role: "ADMIN",
        activeSchoolId: PGLITE_SCHOOL_A,
      });

      const reading = await port.resolveSignIn({
        personId: SCIENCE_ADMIN_ID,
        program: "reading",
        now: PGLITE_NOW,
      });
      expect(reading.role === undefined ? "missing" : reading.role).toBeNull();
    });

    it("the sign-in role of a person with no membership in the program is null for the audit, and the audit names no role and no school before a choice", async () => {
      events = [];
      const adapter = adapterOf();

      await signInTo(adapter, SCIENCE_ADMIN_USERNAME, "reading");

      const login = events.find((event) => event.action === "auth.login");
      expect(login).toBeDefined();
      expect({
        actorRole: login?.actorRole === undefined ? "missing" : login.actorRole,
        schoolId: login?.schoolId === undefined ? "missing" : login.schoolId,
      }).toEqual({ actorRole: null, schoolId: null });
    });
  });

  describe("the audit actor role comes from the selected membership", () => {
    it("auth.login of a staff person with two live schools records actorRole null and no school (positive arm: a one-school ADMIN records ADMIN and school A)", async () => {
      events = [];
      const adapter = adapterOf();

      // Positive arm: one live school, the chosen state at sign-in.
      await signInTo(adapter, USERNAMES.adminA, "reading");
      const oneSchool = events.find((event) => event.action === "auth.login");
      expect({ actorRole: oneSchool?.actorRole, schoolId: oneSchool?.schoolId }).toEqual({
        actorRole: "ADMIN",
        schoolId: PGLITE_SCHOOL_A,
      });

      events.length = 0;
      await signInTo(adapter, USERNAMES.teacherAAdminB, "reading");
      const twoSchools = events.find((event) => event.action === "auth.login");
      expect(twoSchools).toBeDefined();
      expect({
        actorRole: twoSchools?.actorRole === undefined ? "missing" : twoSchools.actorRole,
        schoolId: twoSchools?.schoolId === undefined ? "missing" : twoSchools.schoolId,
      }).toEqual({ actorRole: null, schoolId: null });
    });

    it.each([
      { schoolLabel: "A", schoolId: PGLITE_SCHOOL_A, role: "TEACHER" },
      { schoolLabel: "B", schoolId: PGLITE_SCHOOL_B, role: "ADMIN" },
    ])(
      "auth.school_chosen for school $schoolLabel records the actor role $role of that membership, and getCurrentUser reports the same role and school",
      async ({ schoolId, role }) => {
        events = [];
        const adapter = adapterOf();
        const login = await signInTo(adapter, USERNAMES.teacherAAdminB, "reading");
        expect(login.schoolChoiceRequired).toBe(true);

        await adapter.session.chooseSchool({
          token: login.token,
          program: "reading",
          schoolId,
        });

        const chosen = events.find((event) => event.action === "auth.school_chosen");
        expect(chosen).toBeDefined();
        expect({
          actorRole: chosen?.actorRole === undefined ? "missing" : chosen.actorRole,
          schoolId: chosen?.schoolId,
        }).toEqual({ actorRole: role, schoolId });

        const current = await adapter.getCurrentUser({ token: login.token, program: "reading" });
        expect(current).toMatchObject({ role, schoolId, schoolChoiceRequired: false });
        expect(
          await adapter.requireRole({ token: login.token, program: "reading", roles: [role as Role] }),
        ).toMatchObject({ role, schoolId, schoolChoiceRequired: false });
      },
    );
  });

  describe("login with two schools, then chooseSchool, then getCurrentUser", () => {
    it("a staff person with two TEACHER schools starts in the choice state at login and getCurrentUser, then holds TEACHER of the chosen school", async () => {
      const adapter = adapterOf();
      const login = await signInTo(adapter, USERNAMES.teacherAB, "reading");

      const before = await adapter.getCurrentUser({ token: login.token, program: "reading" });
      expect(login.schoolChoiceRequired).toBe(true);
      expect(login.user).toMatchObject(CHOICE_VIEW);
      expect(userView(before)).toEqual(userView(login.user));

      await adapter.session.chooseSchool({
        token: login.token,
        program: "reading",
        schoolId: PGLITE_SCHOOL_B,
      });

      const after = await adapter.getCurrentUser({ token: login.token, program: "reading" });
      expect(after).toMatchObject({
        role: "TEACHER",
        schoolId: PGLITE_SCHOOL_B,
        schoolChoiceRequired: false,
      });
      expect(
        await adapter.requireRole({ token: login.token, program: "reading", roles: ["TEACHER"] }),
      ).toMatchObject({ role: "TEACHER", schoolId: PGLITE_SCHOOL_B });
    });

    it("a person who is TEACHER of school A and ADMIN of school B is in the choice state at login, then holds the role of the school it chooses, and the login result agrees with getCurrentUser before the choice", async () => {
      const adapter = adapterOf();
      const login = await signInTo(adapter, USERNAMES.teacherAAdminB, "reading");

      const before = await adapter.getCurrentUser({ token: login.token, program: "reading" });
      expect(userView(before)).toEqual(userView(login.user));
      expect(before).toMatchObject(CHOICE_VIEW);

      await adapter.session.chooseSchool({
        token: login.token,
        program: "reading",
        schoolId: PGLITE_SCHOOL_A,
      });
      expect(
        await adapter.getCurrentUser({ token: login.token, program: "reading" }),
      ).toMatchObject({ role: "TEACHER", schoolId: PGLITE_SCHOOL_A, schoolChoiceRequired: false });

      await adapter.session.chooseSchool({
        token: login.token,
        program: "reading",
        schoolId: PGLITE_SCHOOL_B,
      });
      expect(
        await adapter.getCurrentUser({ token: login.token, program: "reading" }),
      ).toMatchObject({ role: "ADMIN", schoolId: PGLITE_SCHOOL_B, schoolChoiceRequired: false });
    });
  });

  describe("the chosen state of one-school persons stays (positive arms)", () => {
    it.each([
      { label: "staff", username: USERNAMES.adminA, role: "ADMIN", schoolId: PGLITE_SCHOOL_A },
      { label: "student", username: USERNAMES.studentA, role: "STUDENT", schoolId: PGLITE_SCHOOL_A },
    ])(
      "D35: login of a one-school $label reports the chosen state with role $role, getCurrentUser agrees, and the audit records that role and school",
      async ({ username, role, schoolId }) => {
        events = [];
        const adapter = adapterOf();

        const login = await signInTo(adapter, username, "reading");
        const current = await adapter.getCurrentUser({ token: login.token, program: "reading" });

        expect({
          schoolChoiceRequired: login.schoolChoiceRequired,
          role: login.user.role,
          schoolId: login.user.schoolId,
        }).toEqual({ schoolChoiceRequired: false, role, schoolId });
        expect(userView(current)).toEqual(userView(login.user));

        const audited = events.find((event) => event.action === "auth.login");
        expect({ actorRole: audited?.actorRole, schoolId: audited?.schoolId }).toEqual({
          actorRole: role,
          schoolId,
        });
      },
    );
  });
});
