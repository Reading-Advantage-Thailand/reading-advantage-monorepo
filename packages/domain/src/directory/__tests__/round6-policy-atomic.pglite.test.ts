import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { AccountAdapterError, createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { hashPassword } from "@reading-advantage/auth";
import {
  directoryCredentials,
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
  PGLITE_SCHOOL_B,
  seedDirectorySchools,
  type DirectoryPglite,
} from "./fixtures/directory-pglite.js";
import {
  insertStudentWithMembership,
  licenceOfSchool,
  PICTURE_CLASS_CODE,
  seedDirectoryStaff,
  seedOpenClassLogin,
  seedPictureClass,
  STAFF_IDS,
} from "./fixtures/directory-pglite-staff.js";

/**
 * Phase 3 follow-up on PGlite: the session policy and
 * atomic writes.
 *
 * FR-5 and SES-3: the session policy follows the person kind (a student or a
 * staff person), not the resolved role. A student has 30 minutes idle, an end at
 * 17:00 Bangkok and one device, also in the choice state (D35) and also when no
 * membership resolves for the program. A student login with no membership for
 * the program never throws a raw ZodError and never leaves a session row or a
 * success audit event without a valid result. One school choice has one write,
 * one role and one audit event, and a failure leaves no half state (SES-7, ACC-5).
 * Login and getCurrentUser report one value for one session (D35).
 *
 * Each row runs the real adapter over the real SQL of the port.
 */

const PASSWORD = "correct-horse-battery";
const PICTURES = [1, 2, 3];
const QR_TOKEN = "qr-card-token-policy";

/** A student of school A with a live science membership only: no membership for reading. */
const STUDENT_NOMEM = "pg_r6_nomem";
/** A student with home school A (science only) and school B (reading, with a seat): the choice state. */
const STUDENT_CHOICE = "pg_r6_choice";
/** A one-school student with a live reading membership and no seat. */
const STUDENT_NOSEAT = "pg_r6_noseat";

const USERNAMES = {
  nomem: "r6nomem",
  choice: "r6choice",
  noseat: "pgr6noseat",
  teacherAB: "teacher-ab@school-a.example",
  teacherAAdminB: "staff-a3@school-a.example",
} as const;

/** The end of the school day of PGLITE_NOW: 17:00 Bangkok (SES-3). */
const SCHOOL_DAY_END_ISO = "2026-12-10T10:00:00.000Z";
/** One minute after the end of the school day. */
const AFTER_SCHOOL_DAY = new Date("2026-12-10T17:01:00+07:00");
/** Thirty-one minutes after PGLITE_NOW: past the 30-minute idle timeout. */
const AFTER_IDLE = new Date(PGLITE_NOW.getTime() + 31 * 60 * 1000);
/** Seven days after PGLITE_NOW: the staff session lifetime (SES-4). */
const STAFF_EXPIRY_ISO = new Date(PGLITE_NOW.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

/** The membership role of teacherAAdminB in each school. */
const ROLE_OF_SCHOOL: Record<string, string> = {
  [PGLITE_SCHOOL_A]: "TEACHER",
  [PGLITE_SCHOOL_B]: "ADMIN",
};

/** One audit event as the adapter hands it to its audit writer. */
interface RecordedAudit {
  action: string;
  actorPersonId?: string | null;
  actorRole?: string | null;
  schoolId?: string | null;
}

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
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

describe("session policy by person kind, student login atomicity, atomic school choice, login seat parity", () => {
  let h: DirectoryPglite;
  let events: RecordedAudit[];
  let clock: Date;

  type Adapter = ReturnType<typeof createAccountAdapter>;

  /** Builds the adapter over the real port. A wrapper can replace members of the port. */
  function adapterOf(
    wrap?: (port: ReturnType<typeof createDirectoryPort>) => ReturnType<typeof createDirectoryPort>,
  ): Adapter {
    const base = createDirectoryPort({ db: h.portDb });
    return createAccountAdapter({
      store: "directory",
      port: wrap ? wrap(base) : base,
      production: true,
      now: () => clock,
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

  /** Signs one person in to the program reading with the password. */
  function passwordLogin(adapter: Adapter, username: string, program = "reading") {
    return adapter.login({
      username,
      password: PASSWORD,
      program,
      ip: "203.0.113.9",
      userAgent: "pglite",
    });
  }

  /** Reads the session row of a token. */
  async function sessionRow(token: string) {
    const rows = await h.db
      .select()
      .from(directorySessions)
      .where(eq(directorySessions.tokenHash, sha256(token)));
    return rows[0] ?? null;
  }

  /** Counts the session rows of a person. */
  async function sessionCount(personId: string): Promise<number> {
    const rows = await h.db
      .select()
      .from(directorySessions)
      .where(eq(directorySessions.personId, personId));
    return rows.length;
  }

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);
    const picturesHash = await hashPassword(PICTURES.join("-"));
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    for (const personId of [STAFF_IDS.teacherAB, STAFF_IDS.teacherAAdminB]) {
      await h.db.insert(directoryCredentials).values({ personId, provider: "credential", passwordHash });
    }

    // A student of school A whose only live membership names the program science.
    await h.db.insert(directoryPeople).values({
      id: STUDENT_NOMEM,
      username: USERNAMES.nomem,
      displayUsername: USERNAMES.nomem,
      name: "Student without reading",
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    });
    await h.db.insert(directoryMemberships).values({
      personId: STUDENT_NOMEM,
      schoolId: PGLITE_SCHOOL_A,
      program: "science",
      role: "STUDENT",
      startsOn: "2026-05-04",
      endsOn: null,
    });
    await h.db.insert(directoryCredentials).values({
      personId: STUDENT_NOMEM,
      provider: "credential",
      passwordHash,
    });
    await seedPictureClass(h.db, [
      { studentId: STUDENT_NOMEM, pictureHash: picturesHash, lockedUntil: null },
    ]);
    // The positive qr_card and picture_password rows need an open class login.
    await seedOpenClassLogin(h.db, PICTURE_CLASS_CODE, sha256("r6-picture-class-login"));
    await h.db
      .update(directoryStudentCredentials)
      .set({ cardTokenHash: sha256(QR_TOKEN) })
      .where(eq(directoryStudentCredentials.personId, STUDENT_NOMEM));

    // A student with home school A (science only) and school B (reading, with a seat).
    await h.db.insert(directoryPeople).values({
      id: STUDENT_CHOICE,
      username: USERNAMES.choice,
      displayUsername: USERNAMES.choice,
      name: "Student with a choice",
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    });
    await h.db.insert(directoryMemberships).values([
      {
        personId: STUDENT_CHOICE,
        schoolId: PGLITE_SCHOOL_A,
        program: "science",
        role: "STUDENT",
        startsOn: "2026-05-04",
        endsOn: null,
      },
      {
        personId: STUDENT_CHOICE,
        schoolId: PGLITE_SCHOOL_B,
        program: "reading",
        role: "STUDENT",
        startsOn: "2026-05-04",
        endsOn: null,
      },
    ]);
    await h.db.insert(directoryCredentials).values({
      personId: STUDENT_CHOICE,
      provider: "credential",
      passwordHash,
    });
    const licenceB = await licenceOfSchool(h.db, PGLITE_SCHOOL_B);
    await h.db.insert(directoryLicenceSeats).values({
      schoolId: PGLITE_SCHOOL_B,
      licenceId: licenceB.id,
      personId: STUDENT_CHOICE,
      subject: "english",
      termKey: "2026-T2",
      assignedAt: new Date("2026-07-01T09:00:00+07:00"),
    });

    // A one-school student with a live reading membership and no seat.
    await insertStudentWithMembership(h.db, STUDENT_NOSEAT, PGLITE_SCHOOL_A);
    await h.db.insert(directoryCredentials).values({
      personId: STUDENT_NOSEAT,
      provider: "credential",
      passwordHash,
    });
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  beforeEach(async () => {
    events = [];
    clock = PGLITE_NOW;
    await h.db.delete(directorySessions);
  });

  describe("the student policy follows the person kind (FR-5, SES-3)", () => {
    /** The three states of a student session that has no resolved role at login. */
    const SCENARIOS: Array<{
      label: string;
      username: string;
      personId: string;
      /** Signs in and returns the token of the first session. */
      open: (adapter: Adapter) => Promise<string>;
    }> = [
      {
        label: "a student in the choice state",
        username: USERNAMES.choice,
        personId: STUDENT_CHOICE,
        open: async (adapter) => {
          const login = await passwordLogin(adapter, USERNAMES.choice);
          expect(login.schoolChoiceRequired).toBe(true);
          return login.token;
        },
      },
      {
        label: "a student with no membership for the program",
        username: USERNAMES.nomem,
        personId: STUDENT_NOMEM,
        open: async (adapter) => {
          const login = await passwordLogin(adapter, USERNAMES.nomem);
          expect(login.schoolChoiceRequired).toBe(true);
          return login.token;
        },
      },
      {
        label: "a student after chooseSchool to a STUDENT school",
        username: USERNAMES.choice,
        personId: STUDENT_CHOICE,
        open: async (adapter) => {
          const login = await passwordLogin(adapter, USERNAMES.choice);
          await adapter.session.chooseSchool({
            token: login.token,
            program: "reading",
            schoolId: PGLITE_SCHOOL_B,
          });
          const current = await adapter.getCurrentUser({ token: login.token, program: "reading" });
          expect(current).toMatchObject({ role: "STUDENT", schoolId: PGLITE_SCHOOL_B });
          return login.token;
        },
      },
    ];

    describe.each(SCENARIOS)("$label", ({ username, personId, open }) => {
      it("SES-3: the session row ends at 17:00 Bangkok with a 30-minute idle timeout", async () => {
        const adapter = adapterOf();
        const token = await open(adapter);

        const row = await sessionRow(token);
        expect({
          expiresAt: row?.expiresAt.toISOString(),
          idleTimeoutSeconds: row?.idleTimeoutSeconds,
        }).toEqual({ expiresAt: SCHOOL_DAY_END_ISO, idleTimeoutSeconds: 1800 });
      });

      it("SES-3: the session ends at 17:00 Bangkok, not after", async () => {
        const adapter = adapterOf();
        const token = await open(adapter);
        expect(await adapter.getCurrentUser({ token, program: "reading" })).not.toBeNull();

        clock = AFTER_SCHOOL_DAY;
        expect(await adapter.getCurrentUser({ token, program: "reading" })).toBeNull();
      });

      it("SES-3: the session ends after 30 minutes idle", async () => {
        const adapter = adapterOf();
        const token = await open(adapter);
        expect(await adapter.getCurrentUser({ token, program: "reading" })).not.toBeNull();

        clock = AFTER_IDLE;
        expect(await adapter.getCurrentUser({ token, program: "reading" })).toBeNull();
      });

      it("SES-3: a second sign-in on another device ends the first session", async () => {
        const adapter = adapterOf();
        const first = await open(adapter);
        const second = await passwordLogin(adapter, username);

        expect(await sessionCount(personId)).toBe(1);
        expect(await sessionRow(first)).toBeNull();
        expect(await sessionRow(second.token)).not.toBeNull();
        expect(await adapter.getCurrentUser({ token: first, program: "reading" })).toBeNull();
      });
    });

    describe("a staff person in the choice state keeps the staff policy (positive arm)", () => {
      it("SES-4: the session lasts 7 days with no idle timeout", async () => {
        const adapter = adapterOf();
        const login = await passwordLogin(adapter, USERNAMES.teacherAB);
        expect(login.schoolChoiceRequired).toBe(true);

        const row = await sessionRow(login.token);
        expect({
          expiresAt: row?.expiresAt.toISOString(),
          idleTimeoutSeconds: row?.idleTimeoutSeconds,
        }).toEqual({ expiresAt: STAFF_EXPIRY_ISO, idleTimeoutSeconds: null });
      });

      it("SES-4: a second sign-in keeps the first session, and 17:01 and 31 idle minutes end nothing", async () => {
        const adapter = adapterOf();
        const first = await passwordLogin(adapter, USERNAMES.teacherAB);
        expect(await adapter.getCurrentUser({ token: first.token, program: "reading" })).not.toBeNull();
        const second = await passwordLogin(adapter, USERNAMES.teacherAB);

        expect(await sessionCount(STAFF_IDS.teacherAB)).toBe(2);
        clock = AFTER_SCHOOL_DAY;
        expect(await adapter.getCurrentUser({ token: first.token, program: "reading" })).not.toBeNull();
        expect(await adapter.getCurrentUser({ token: second.token, program: "reading" })).not.toBeNull();
      });

      it("SES-4: a staff person after chooseSchool keeps the staff policy", async () => {
        const adapter = adapterOf();
        const first = await passwordLogin(adapter, USERNAMES.teacherAB);
        await adapter.session.chooseSchool({
          token: first.token,
          program: "reading",
          schoolId: PGLITE_SCHOOL_A,
        });
        await passwordLogin(adapter, USERNAMES.teacherAB);

        const row = await sessionRow(first.token);
        expect({
          expiresAt: row?.expiresAt.toISOString(),
          idleTimeoutSeconds: row?.idleTimeoutSeconds,
          live: await sessionCount(STAFF_IDS.teacherAB),
        }).toEqual({ expiresAt: STAFF_EXPIRY_ISO, idleTimeoutSeconds: null, live: 2 });
      });
    });
  });

  describe("a student login with no membership for the program (D35, ACC-5)", () => {
    const METHODS = [
      {
        label: "qr_card",
        request: () => ({
          method: "qr_card" as const,
          token: QR_TOKEN,
          program: "reading",
          ip: "203.0.113.9",
          userAgent: "pglite",
        }),
      },
      {
        label: "picture_password",
        request: () => ({
          method: "picture_password" as const,
          classCode: PICTURE_CLASS_CODE,
          studentId: STUDENT_NOMEM,
          pictures: PICTURES,
          program: "reading",
          ip: "203.0.113.9",
          userAgent: "pglite",
        }),
      },
    ];

    it.each(METHODS)(
      "D35: $label reports the choice state, getCurrentUser agrees, and the audit holds no role and no school",
      async ({ request }) => {
        const adapter = adapterOf();

        const login = await adapter.login(request());
        const current = await adapter.getCurrentUser({ token: login.token, program: "reading" });

        expect({
          schoolChoiceRequired: login.schoolChoiceRequired,
          role: login.user.role,
          schoolId: login.user.schoolId,
        }).toEqual({ schoolChoiceRequired: true, role: null, schoolId: null });
        expect(userView(current)).toEqual(userView(login.user));
        const audited = events.find((event) => event.action === "auth.login");
        expect({ actorRole: audited?.actorRole, schoolId: audited?.schoolId }).toEqual({
          actorRole: null,
          schoolId: null,
        });
      },
    );

    it.each(METHODS)(
      "SES-3: $label applies the student policy: a second device ends the first session",
      async ({ request }) => {
        const adapter = adapterOf();
        // A live session on another device, written as a row: the fixture holds no science licence.
        const earlier = "r6-earlier-device-token";
        await h.db.insert(directorySessions).values({
          id: "r6-earlier-device",
          tokenHash: sha256(earlier),
          personId: STUDENT_NOMEM,
          expiresAt: new Date(PGLITE_NOW.getTime() + 60 * 60 * 1000),
          authStrength: "full",
          idleTimeoutSeconds: 1800,
          originProgram: "science",
          activeSchoolId: PGLITE_SCHOOL_A,
        });
        expect(await sessionCount(STUDENT_NOMEM)).toBe(1);

        const login = await adapter.login(request());

        expect(await sessionCount(STUDENT_NOMEM)).toBe(1);
        expect(await sessionRow(earlier)).toBeNull();
        expect(await sessionRow(login.token)).not.toBeNull();
      },
    );

    it.each(METHODS)(
      "$label throws only a clean refusal, and a failed login leaves no session row and no success audit event",
      async ({ request }) => {
        const adapter = adapterOf();

        let error: unknown = null;
        try {
          await adapter.login(request());
        } catch (caught) {
          error = caught;
        }

        if (error !== null) {
          expect(error).toBeInstanceOf(AccountAdapterError);
          expect((error as AccountAdapterError).statusCode).toBeGreaterThanOrEqual(400);
          expect((error as AccountAdapterError).statusCode).toBeLessThan(500);
          expect(await sessionCount(STUDENT_NOMEM)).toBe(0);
          expect(events.filter((event) => event.action === "auth.login")).toEqual([]);
        } else {
          expect(await sessionCount(STUDENT_NOMEM)).toBe(1);
        }
      },
    );
  });

  describe("one school choice, one write, one role, one audit event (SES-7, ACC-5)", () => {
    /** Signs teacherAAdminB in (the choice state) and returns the token. */
    async function openChoice(adapter: Adapter): Promise<string> {
      const login = await passwordLogin(adapter, USERNAMES.teacherAAdminB);
      expect(login.schoolChoiceRequired).toBe(true);
      return login.token;
    }

    /** The school_chosen events. */
    function chosenEvents() {
      return events.filter((event) => event.action === "auth.school_chosen");
    }

    it("two concurrent choices: every auth.school_chosen role equals the membership role of its own school, and the session agrees", async () => {
      const adapter = adapterOf();
      const token = await openChoice(adapter);

      const results = await Promise.allSettled([
        adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_A }),
        adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_B }),
      ]);

      const fulfilled = results.filter((result) => result.status === "fulfilled").length;
      for (const event of chosenEvents()) {
        expect({ schoolId: event.schoolId, actorRole: event.actorRole }).toEqual({
          schoolId: event.schoolId,
          actorRole: ROLE_OF_SCHOOL[String(event.schoolId)],
        });
      }
      expect(chosenEvents()).toHaveLength(fulfilled);
      const row = await sessionRow(token);
      const current = await adapter.getCurrentUser({ token, program: "reading" });
      expect(current).toMatchObject({
        schoolId: row?.activeSchoolId,
        role: ROLE_OF_SCHOOL[String(row?.activeSchoolId)],
        schoolChoiceRequired: false,
      });
    });

    it("a second choice that completes between the single validation and the transaction does not change the role of the first event", async () => {
      const token = await openChoice(adapterOf());
      const rival = adapterOf();
      let calls = 0;
      let rivalDone = false;
      const adapter = adapterOf((port) => ({
        ...port,
        validateSession: async (request) => {
          calls += 1;
          const validation = await port.validateSession(request);
          if (calls === 1) {
            await rival.session.chooseSchool({
              token,
              program: "reading",
              schoolId: PGLITE_SCHOOL_B,
            });
            rivalDone = true;
          }
          return validation;
        },
      }));

      await adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_A });

      expect(calls).toBe(1);
      expect(rivalDone).toBe(true);
      const forA = chosenEvents().filter((event) => event.schoolId === PGLITE_SCHOOL_A);
      const forB = chosenEvents().filter((event) => event.schoolId === PGLITE_SCHOOL_B);
      expect(forA.map((event) => event.actorRole)).toEqual(["TEACHER"]);
      expect(forB.map((event) => event.actorRole)).toEqual(["ADMIN"]);
      expect((await sessionRow(token))?.activeSchoolId).toBe(PGLITE_SCHOOL_A);
    });

    it("a failure after the write inside the transaction leaves no half state: the active school is unchanged and no event is recorded", async () => {
      const token = await openChoice(adapterOf());
      let injected = false;
      const adapter = adapterOf((port) => ({
        ...port,
        transaction: (run) =>
          port.transaction((inner) =>
            run({
              ...inner,
              setActiveSchool: async (request) => {
                await inner.setActiveSchool(request);
                injected = true;
                throw new Error("injected failure after the write");
              },
            }),
          ),
      }));

      let outcome: "chosen" | "refused" = "chosen";
      try {
        await adapter.session.chooseSchool({ token, program: "reading", schoolId: PGLITE_SCHOOL_A });
      } catch {
        outcome = "refused";
      }

      expect(injected).toBe(true);
      expect(outcome).toBe("refused");
      expect((await sessionRow(token))?.activeSchoolId).toBeNull();
      expect(chosenEvents()).toEqual([]);
    });
  });

  describe("login and getCurrentUser agree for a one-school student with no seat (D35)", () => {
    it("the login result equals the value of getCurrentUser for the same token, or the login is refused with no session row and no success event", async () => {
      const adapter = adapterOf();

      let login: Awaited<ReturnType<Adapter["login"]>> | null = null;
      let error: unknown = null;
      try {
        login = await passwordLogin(adapter, USERNAMES.noseat);
      } catch (caught) {
        error = caught;
      }

      if (login) {
        const current = await adapter.getCurrentUser({ token: login.token, program: "reading" });
        expect(userView(current)).toEqual(userView(login.user));
      } else {
        expect(error).toBeInstanceOf(AccountAdapterError);
        expect((error as AccountAdapterError).statusCode).toBeGreaterThanOrEqual(400);
        expect((error as AccountAdapterError).statusCode).toBeLessThan(500);
        expect(await sessionCount(STUDENT_NOSEAT)).toBe(0);
        expect(events.filter((event) => event.action === "auth.login")).toEqual([]);
      }
    });
  });
});
