import { createHash } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq, gte, isNull, lte, or } from "drizzle-orm";
import {
  AccountAdapterError,
  createAccountAdapter,
  createLoginRateLimit,
} from "@reading-advantage/auth/account-adapter";
import { hashPassword, verifyPassword } from "@reading-advantage/auth";
import type { DirectoryActor } from "@reading-advantage/types/directory";
import {
  directoryAuditEvents,
  directoryClassMembers,
  directoryClasses,
  directoryCredentials,
  directoryLoginRateLimits,
  directoryMemberships,
  directoryPeople,
  directorySessions,
  directoryStudentCredentials,
  directoryUsernameClaims,
} from "@reading-advantage/db/directory/schema";
import { createDirectoryPort } from "../port.js";
import { listSchoolPersons } from "../school-persons.js";
import { claimUsername } from "../usernames.js";
import { auditEntryOf, joinedAuditHandle, type ReadAudit } from "./fixtures/audit-join.js";
import {
  createDirectoryPglite,
  PGLITE_NOW,
  PGLITE_SCHOOL_A,
  seedDirectorySchools,
  type DirectoryPglite,
} from "./fixtures/directory-pglite.js";
import { PICTURE_CLASS_CODE, seedDirectoryStaff, seedOpenClassLogin, seedPictureClass, STAFF_IDS } from "./fixtures/directory-pglite-staff.js";

/**
 * Phase 3 (directory mode): six cases of a wrong result that the
 * adversarial testing covers.
 *
 * Every row runs the real adapter over the real SQL of the port on PGlite. The
 * rows fix the result of each call and not the place of the fix. PGlite has
 * one connection, so no row proves lock contention (R-11). A row that runs
 * calls at the same moment proves the outcome of an interleaved run only.
 *
 * Cases and spec lines:
 * - `adapter.session.create` of mode directory runs the one-device
 *   rule, the cap of 10 live sessions and the person lock in one transaction
 *   (archived spec SES-3, SES-4, LCK-1; track spec FR-5).
 * - `changePassword` refuses an expired or idle session (SES-3,
 *   FR-5, FR-6: an ended session fails closed).
 * - the picture password sign-in counts a wrong sequence in
 *   `student_credentials` and locks the credential for 5 minutes after 5 wrong
 *   tries, as `picture-password.ts:27,30,110-140` does (archived spec rows
 *   `student_credentials`, SES-10, ROL-4, ROL-9(d); track spec D10).
 * - the owner of a `local` claim is its program and
 *   local id (USR-1). A claim of another owner refuses with `username_taken`
 *   and writes one audit row (USR-2, USR-10). A repeat by the same owner
 *   returns the canonical form and changes nothing (USR-1 "a claim of O never
 *   blocks O"; USR-10 "a repeat of the call changes nothing and returns the
 *   same canonical form").
 * - `recordFailure` counts every failure (FR-7, SES-16).
 * - `listSchoolPersons` returns one row for each person (FR-14).
 */

const PASSWORD = "correct-horse-battery";
const WINDOW_MS = 15 * 60 * 1000;
const PICTURE_LOCKOUT_MS = 5 * 60 * 1000;
const ROW_TIMEOUT = 30_000;

/** One person of the file. */
interface Person {
  id: string;
  username: string;
}

/** TEACHER of A and B. */
const T_AB: Person = { id: STAFF_IDS.teacherAB, username: "teacher-ab@school-a.example" };
/** ADMIN of A only. */
const ADMIN_A: Person = { id: STAFF_IDS.adminA, username: "admin-a@school-a.example" };
/** The student of school A with an english seat. */
const STUDENT_A: Person = { id: "pg_person_a_1", username: "bluetiger47" };
/** A teacher of school A that owns the password change rows. */
const CHANGER: Person = { id: "pg_r10_changer", username: "r10-changer@school-a.example" };

/** The right picture sequence of student A. */
const PICTURES = [1, 2, 3];
const WRONG_PICTURES = [9, 9, 9];

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** The school actor of a writer call. */
function adminActor(personId: string, schoolId: string): DirectoryActor {
  return { person_id: personId, staff_id: null, role: "ADMIN", school_id: schoolId };
}

describe("phase 3: six adversarial cases", () => {
  let h: DirectoryPglite;
  let clock: Date;
  let passwordHash: string;
  /** Events that the adapter hands to its audit writer, except the joined school choices. */
  let events: ReadAudit[];
  /** Undo steps of the world edits of one row. */
  let undo: Array<() => Promise<void>> = [];

  type Port = ReturnType<typeof createDirectoryPort>;
  type Adapter = ReturnType<typeof createAccountAdapter>;
  type LoginRequest = Parameters<Adapter["login"]>[0];

  /**
   * Builds the adapter over the real port.
   * @param options `wrap` replaces members of the port.
   * @returns The adapter.
   */
  function adapterOf(options: { wrap?: (base: Port) => Port } = {}): Adapter {
    const base: Port = createDirectoryPort({ db: h.portDb });
    const port: Port = options.wrap ? options.wrap(base) : base;
    return createAccountAdapter({
      store: "directory",
      port,
      production: true,
      now: () => clock,
      rateLimit: {
        consume: async () => ({ allowed: true, remaining: 4, retry_after_seconds: null }),
        recordFailure: async () => undefined,
      },
      audit: {
        record: async (event: ReadAudit & { actorStaffId?: string | null }, handle?: unknown) => {
          if (event.action !== "auth.school_chosen") {
            events.push(event);
            return;
          }
          const joined = joinedAuditHandle(handle);
          if (joined) await joined.appendAuditEvent(auditEntryOf(event));
          else events.push(event);
        },
      },
    });
  }

  /** The login request of the picture password method. */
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

  /** Runs one call and returns its result or its error. */
  async function attempt<T>(run: () => Promise<T>): Promise<{ value: T | null; error: unknown }> {
    try {
      return { value: await run(), error: null };
    } catch (error) {
      return { value: null, error };
    }
  }

  /** Asserts a 4xx `AccountAdapterError`. */
  function expectClientError(error: unknown, why: string) {
    expect(error, why).toBeInstanceOf(AccountAdapterError);
    expect((error as AccountAdapterError).statusCode).toBeGreaterThanOrEqual(400);
    expect((error as AccountAdapterError).statusCode).toBeLessThan(500);
  }

  /** Reads the session row of a token. */
  async function sessionRow(token: string) {
    const rows = await h.db.select().from(directorySessions).where(eq(directorySessions.tokenHash, sha256(token)));
    return rows[0] ?? null;
  }

  /** The session rows of a person. */
  async function sessionsOf(personId: string) {
    return h.db.select().from(directorySessions).where(eq(directorySessions.personId, personId));
  }

  /** The credential row of the picture password of student A. */
  async function pictureCredential() {
    const [credential] = await h.db
      .select()
      .from(directoryStudentCredentials)
      .where(eq(directoryStudentCredentials.personId, STUDENT_A.id));
    return credential;
  }

  /**
   * Inserts one session row straight into the table.
   * @param row The fields of the row. The token is the raw token of the test.
   */
  async function insertSession(row: {
    token: string;
    personId: string;
    activeSchoolId: string;
    expiresAt: Date;
    idleTimeoutSeconds: number | null;
    lastSeenAt: Date;
  }) {
    await h.db.insert(directorySessions).values({
      id: `r10_${sha256(row.token).slice(0, 20)}`,
      tokenHash: sha256(row.token),
      personId: row.personId,
      expiresAt: row.expiresAt,
      authStrength: "full",
      activeSchoolId: row.activeSchoolId,
      originProgram: "reading",
      classId: null,
      classLoginSessionId: null,
      idleTimeoutSeconds: row.idleTimeoutSeconds,
      lastSeenAt: row.lastSeenAt,
    });
  }

  /** A row that names its own timeout. */
  const row = (name: string, run: () => Promise<void>) => it(name, run, ROW_TIMEOUT);

  beforeAll(async () => {
    passwordHash = await hashPassword(PASSWORD);
    h = await createDirectoryPglite();
    await seedDirectorySchools(h.db, passwordHash);
    await seedDirectoryStaff(h.db);
    for (const person of [ADMIN_A, T_AB]) {
      await h.db.insert(directoryCredentials).values({ personId: person.id, provider: "credential", passwordHash });
    }
    // The class of school A with student A as a member, and the picture password 1-2-3 of student A.
    await seedPictureClass(h.db, []);
    const [classRow] = await h.db
      .select({ id: directoryClasses.id })
      .from(directoryClasses)
      .where(eq(directoryClasses.classCode, PICTURE_CLASS_CODE));
    await h.db.insert(directoryClassMembers).values({
      classId: classRow.id,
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
    // The positive picture_password rows need an open class login of the class.
    await seedOpenClassLogin(h.db, PICTURE_CLASS_CODE, sha256("r10-picture-class-login"));
    // A teacher of school A that owns the password change rows.
    await h.db.insert(directoryPeople).values({
      id: CHANGER.id,
      username: CHANGER.username,
      displayUsername: CHANGER.username,
      name: "Changer",
      email: CHANGER.username,
      schoolId: PGLITE_SCHOOL_A,
      status: "active",
    });
    await h.db.insert(directoryMemberships).values({
      personId: CHANGER.id,
      schoolId: PGLITE_SCHOOL_A,
      program: null,
      role: "TEACHER",
      startsOn: "2026-01-05",
      endsOn: null,
    });
    await h.db.insert(directoryCredentials).values({ personId: CHANGER.id, provider: "credential", passwordHash });
  }, 120_000);

  afterAll(async () => {
    await h?.close();
  });

  beforeEach(async () => {
    clock = PGLITE_NOW;
    events = [];
    await h.db.delete(directorySessions);
    await h.db.delete(directoryAuditEvents);
    await h.db.delete(directoryLoginRateLimits);
    await h.db.delete(directoryUsernameClaims);
    await h.db
      .update(directoryStudentCredentials)
      .set({ failedCount: 0, lockedUntil: null })
      .where(eq(directoryStudentCredentials.personId, STUDENT_A.id));
    h.clearStatements();
  });

  afterEach(async () => {
    while (undo.length > 0) await undo.pop()!();
    undo = [];
  });

  // ----------------------------------------------------------------
  describe("adapter.session.create applies the one-device rule, the cap and the person lock (SES-3, SES-4, LCK-1, FR-5)", () => {
    row("a second create with singleDevice true ends the first session; without singleDevice both sessions stay", async () => {
      const adapter = adapterOf();
      const expiresAt = new Date(clock.getTime() + 60 * 60 * 1000).toISOString();

      // Positive arm: with no singleDevice the first session stays.
      const plainOne = await adapter.session.create({ userId: STUDENT_A.id, program: "reading", expiresAt } as never);
      const plainTwo = await adapter.session.create({ userId: STUDENT_A.id, program: "reading", expiresAt } as never);
      expect(await sessionRow(plainOne.token), "no one-device request: the first session stays").not.toBeNull();
      expect(await sessionRow(plainTwo.token)).not.toBeNull();
      await h.db.delete(directorySessions);

      const request = { userId: STUDENT_A.id, program: "reading", singleDevice: true, idleTimeoutSeconds: 1800, expiresAt } as never;
      const first = await adapter.session.create(request);
      const second = await adapter.session.create(request);

      expect.soft(await sessionRow(first.token), "the first device ends when the second one starts").toBeNull();
      expect.soft(await sessionRow(second.token)).not.toBeNull();
      expect.soft((await sessionsOf(STUDENT_A.id)).length, "one live session of the student").toBe(1);
    });

    row("the cap of ten live sessions holds: twelve creates for a staff person leave ten and the oldest end first", async () => {
      const adapter = adapterOf();
      const expiresAt = new Date(clock.getTime() + 60 * 60 * 1000).toISOString();
      const tokens: string[] = [];

      for (let index = 0; index < 12; index += 1) {
        const created = await adapter.session.create({ userId: ADMIN_A.id, program: "reading", expiresAt } as never);
        tokens.push(created.token);
      }

      expect.soft((await sessionsOf(ADMIN_A.id)).length, "at most 10 live sessions (SES-4)").toBe(10);
      expect.soft(await sessionRow(tokens[0]), "the oldest session ends first").toBeNull();
      expect.soft(await sessionRow(tokens[1]), "the second oldest session ends").toBeNull();
      expect.soft(await sessionRow(tokens[11]), "the newest session stays").not.toBeNull();
    });

    row("the create takes the person lock and writes the session row inside one transaction, with the lock first", async () => {
      const calls: string[] = [];
      const adapter = adapterOf({
        wrap: (base) => ({
          ...base,
          createSession: async (request) => {
            calls.push("outside:createSession");
            return base.createSession(request);
          },
          lockPerson: async (request) => {
            calls.push("outside:lockPerson");
            return base.lockPerson(request);
          },
          transaction: async (run) =>
            base.transaction(async (inner) => {
              calls.push("begin");
              return run({
                ...inner,
                lockPerson: async (request) => {
                  calls.push("inside:lockPerson");
                  return inner.lockPerson(request);
                },
                createSession: async (request) => {
                  calls.push("inside:createSession");
                  return inner.createSession(request);
                },
              });
            }),
        }),
      });

      const created = await adapter.session.create({ userId: ADMIN_A.id, program: "reading" } as never);

      expect(await sessionRow(created.token), "the session row exists").not.toBeNull();
      expect.soft(calls, "the row is written inside a transaction, after the person lock").toEqual([
        "begin",
        "inside:lockPerson",
        "inside:createSession",
      ]);
    });
  });

  // ----------------------------------------------------------------
  describe("changePassword refuses an ended session (SES-3, FR-5, FR-6)", () => {
    for (const kind of ["expired", "idle"] as const) {
      row(`a ${kind} session is refused with 401 and the credential does not change; a live session changes it`, async () => {
        const adapter = adapterOf();
        const token = `r10-f6-${kind}`;
        const newPassword = "brand-new-password-1";
        await insertSession({
          token,
          personId: CHANGER.id,
          activeSchoolId: PGLITE_SCHOOL_A,
          expiresAt: kind === "expired" ? new Date(clock.getTime() + 60 * 60 * 1000) : new Date(clock.getTime() + 7 * 24 * 60 * 60 * 1000),
          idleTimeoutSeconds: kind === "idle" ? 1800 : null,
          lastSeenAt: new Date(clock.getTime()),
        });
        const credentialOf = async () => {
          const [credential] = await h.db.select().from(directoryCredentials).where(eq(directoryCredentials.personId, CHANGER.id));
          return credential;
        };
        const restore = async () => {
          await h.db.update(directoryCredentials).set({ passwordHash }).where(eq(directoryCredentials.personId, CHANGER.id));
        };

        // Positive arm: the session is live, so the change goes through.
        await adapter.changePassword({ token, program: "reading", currentPassword: PASSWORD, newPassword } as never);
        expect(await verifyPassword(newPassword, (await credentialOf()).passwordHash), "a live session changes the password").toBe(true);
        await restore();
        events = [];

        // The clock passes the end of the life of the session.
        clock = new Date(clock.getTime() + (kind === "expired" ? 2 * 60 * 60 * 1000 : 31 * 60 * 1000));
        const changed = await attempt(() =>
          adapter.changePassword({ token, program: "reading", currentPassword: PASSWORD, newPassword } as never),
        );
        const replaced = await verifyPassword(newPassword, (await credentialOf()).passwordHash);
        await restore();

        expect.soft(replaced, `the password was replaced under a session that is ${kind}`).toBe(false);
        expect.soft(changed.error, `a session that is ${kind} must be refused`).toBeInstanceOf(AccountAdapterError);
        expect.soft((changed.error as AccountAdapterError | null)?.statusCode).toBe(401);
        expect.soft(events.filter((event) => event.action === "auth.password_changed"), "no audit event of a refused change").toEqual([]);
      });
    }
  });

  // ----------------------------------------------------------------
  describe("the picture password locks one student after five wrong tries from any address (SES-10, ROL-4, ROL-9(d), D10)", () => {
    /** Runs `count` wrong sequences, each from its own address, and asserts a 401 for each. */
    async function wrongTries(adapter: Adapter, count: number, firstAddress = 1) {
      for (let index = 0; index < count; index += 1) {
        const wrong = await attempt(() => adapter.login(pictureRequest(STUDENT_A, WRONG_PICTURES, `198.51.100.${firstAddress + index}`)));
        expect((wrong.error as AccountAdapterError | null)?.statusCode, `wrong try ${index + 1}`).toBe(401);
      }
    }

    row("a wrong sequence is counted in failed_count; four wrong tries lock nothing", async () => {
      const adapter = adapterOf();

      await wrongTries(adapter, 4);

      const credential = await pictureCredential();
      expect.soft(credential.failedCount, "four wrong tries, as picture-password.ts counts them").toBe(4);
      expect.soft(credential.lockedUntil, "no lock before the fifth wrong try").toBeNull();
    });

    row("the fifth wrong try locks the credential for five minutes; the right sequence from a new address is refused", async () => {
      const adapter = adapterOf();

      await wrongTries(adapter, 5);

      const credential = await pictureCredential();
      expect.soft(credential.lockedUntil?.getTime(), "locked until now plus PICTURE_LOCKOUT_MS").toBe(clock.getTime() + PICTURE_LOCKOUT_MS);
      const refused = await attempt(() => adapter.login(pictureRequest(STUDENT_A, PICTURES, "198.51.100.200")));
      expect.soft(refused.error, "the right sequence is refused while the lock holds").not.toBeNull();
      if (refused.error !== null) expectClientError(refused.error, "a locked credential is a 4xx");
      expect.soft(await sessionsOf(STUDENT_A.id), "a refused sign-in writes no session").toEqual([]);
    });

    row("when the lock ends, the right sequence signs in and clears the count and the lock", async () => {
      const adapter = adapterOf();
      await wrongTries(adapter, 5);
      expect.soft((await pictureCredential()).lockedUntil, "the lock is set before the clock moves").not.toBeNull();

      clock = new Date(clock.getTime() + PICTURE_LOCKOUT_MS + 1000);
      const signedIn = await attempt(() => adapter.login(pictureRequest(STUDENT_A, PICTURES, "198.51.100.201")));

      expect(signedIn.error, "the lock of five minutes has ended").toBeNull();
      const credential = await pictureCredential();
      expect.soft(credential.failedCount).toBe(0);
      expect.soft(credential.lockedUntil).toBeNull();
    });

    row("a right sequence clears the count: four wrong tries, a sign-in, then four wrong tries count four and lock nothing", async () => {
      const adapter = adapterOf();
      await wrongTries(adapter, 4);

      const signedIn = await attempt(() => adapter.login(pictureRequest(STUDENT_A, PICTURES, "198.51.100.100")));
      expect(signedIn.error, "four wrong tries lock nothing, so the right sequence signs in").toBeNull();
      await wrongTries(adapter, 4, 110);

      const credential = await pictureCredential();
      expect.soft(credential.failedCount, "the success cleared the first four").toBe(4);
      expect.soft(credential.lockedUntil).toBeNull();
    });
  });

  // ----------------------------------------------------------------
  describe("the owner of a local claim is its program and local id (USR-1, USR-2, USR-10)", () => {
    const actor = () => adminActor(ADMIN_A.id, PGLITE_SCHOOL_A);

    /** The claim request of one local owner. */
    function localInput(program: string, localId: string) {
      return {
        username: "R10Local01",
        kind: "local",
        role: "STUDENT",
        program,
        school_id: PGLITE_SCHOOL_A,
        person_id: null,
        local_id: localId,
        email: null,
      };
    }

    /** Inserts the claim row of the mirror job (USR-8). */
    async function mirrorLocal(program: "reading" | "science", localId: string) {
      await h.db.insert(directoryUsernameClaims).values({
        canonical: "r10local01",
        program,
        schoolId: PGLITE_SCHOOL_A,
        personId: null,
        localId,
        kind: "local",
      });
    }

    /** The claim rows of the canonical form. */
    async function claims() {
      return h.db.select().from(directoryUsernameClaims).where(eq(directoryUsernameClaims.canonical, "r10local01"));
    }

    /** The refusal audit rows. */
    async function refusals() {
      return h.db.select().from(directoryAuditEvents).where(eq(directoryAuditEvents.action, "username_claim_refused"));
    }

    /** The outcome of one claim, with a raw error shown as text. */
    async function claim(input: ReturnType<typeof localInput>) {
      const result = await attempt(() => claimUsername({ db: h.portDb, actor: actor(), input: input as never }));
      return result.error === null ? result.value : `raw error: ${(result.error as Error).message.slice(0, 100)}`;
    }

    row("a second local owner in another program is refused with username_taken, one audit row, and no second claim row", async () => {
      await mirrorLocal("reading", "r-1");

      const outcome = await claim(localInput("science", "s-9"));

      expect.soft(outcome, "the owner (science, s-9) differs from the owner (reading, r-1)").toEqual({ reason: "username_taken", canonical: "r10local01" });
      expect.soft((await claims()).map((row) => [row.program, row.localId]), "one canonical form has one owner").toEqual([["reading", "r-1"]]);
      const audits = await refusals();
      expect.soft(audits, "each refusal writes one audit row (USR-2)").toHaveLength(1);
      expect.soft(audits[0]).toMatchObject({ reason: "username_taken", schoolId: PGLITE_SCHOOL_A });
      expect.soft(JSON.stringify(audits).toLowerCase(), "the audit row holds ids only (PRV-5)").not.toContain("r10local01");
    });

    row("a second local owner in the same program is refused with username_taken, not a key violation", async () => {
      await mirrorLocal("reading", "r-1");

      const outcome = await claim(localInput("reading", "r-2"));

      expect.soft(outcome).toEqual({ reason: "username_taken", canonical: "r10local01" });
      expect.soft((await claims()).map((row) => [row.program, row.localId])).toEqual([["reading", "r-1"]]);
      expect.soft(await refusals(), "one audit row").toHaveLength(1);
    });

    row("the same local owner repeats its mirrored claim: the canonical form comes back, no row is added and no refusal is written", async () => {
      await mirrorLocal("reading", "r-1");

      const outcome = await claim(localInput("reading", "r-1"));

      expect.soft(outcome, "a claim of O never blocks O (USR-1)").toEqual({ canonical: "r10local01" });
      expect.soft((await claims()).map((row) => [row.program, row.localId, row.kind])).toEqual([["reading", "r-1", "local"]]);
      expect.soft(await refusals()).toEqual([]);
    });

    row("the same local owner claims twice through claimUsername: the repeat returns the canonical form and changes nothing", async () => {
      const first = await claim(localInput("reading", "r-1"));
      expect(first, "the first claim stores the row").toEqual({ canonical: "r10local01" });

      const repeat = await claim(localInput("reading", "r-1"));
      const rival = await claim(localInput("science", "s-9"));

      expect.soft(repeat, "a repeat by the same owner changes nothing (USR-10)").toEqual({ canonical: "r10local01" });
      expect.soft(rival, "another program and another local id is another owner").toEqual({ reason: "username_taken", canonical: "r10local01" });
      expect.soft((await claims()).map((row) => [row.program, row.localId])).toEqual([["reading", "r-1"]]);
      expect.soft(await refusals(), "one refusal, for the rival").toHaveLength(1);
    });
  });

  // ----------------------------------------------------------------
  describe("recordFailure counts every failure (FR-7, SES-16)", () => {
    const limiterOf = () => createLoginRateLimit({ db: createDirectoryPort({ db: h.portDb }), now: () => clock });

    /** The stored bucket of one identifier and kind. */
    async function bucket(identifier: string, kind: "username" | "ip") {
      const rows = await h.db
        .select()
        .from(directoryLoginRateLimits)
        .where(and(eq(directoryLoginRateLimits.identifier, identifier), eq(directoryLoginRateLimits.kind, kind)));
      return rows[0] ?? null;
    }

    row("five concurrent failures of one username store five and close the bucket; an ended window starts again at one", async () => {
      const limiter = limiterOf();

      // Positive arm: a bucket whose window ended starts again at one failure.
      await h.db.insert(directoryLoginRateLimits).values({
        identifier: "r10-stale",
        kind: "username",
        failedCount: 4,
        windowStart: new Date(clock.getTime() - WINDOW_MS - 60_000),
      });
      await limiter.recordFailure({ kind: "username", key: "r10-stale" });
      expect((await bucket("r10-stale", "username"))?.failedCount, "an ended window restarts the count").toBe(1);

      await Promise.all(Array.from({ length: 5 }, () => limiter.recordFailure({ kind: "username", key: "r10-race" })));

      expect.soft((await bucket("r10-race", "username"))?.failedCount, "five failures store five").toBe(5);
      expect.soft(await limiter.consume({ kind: "username", key: "r10-race" }), "five in 15 minutes close the bucket").toMatchObject({ allowed: false });
    });

    row("concurrent failures of the username bucket and the IP bucket with one text count in two separate buckets", async () => {
      const limiter = limiterOf();
      const key = "203.0.113.77";

      await Promise.all([
        ...Array.from({ length: 3 }, () => limiter.recordFailure({ kind: "username", key })),
        ...Array.from({ length: 2 }, () => limiter.recordFailure({ kind: "ip", key })),
      ]);

      expect.soft((await bucket(key, "username"))?.failedCount).toBe(3);
      expect.soft((await bucket(key, "ip"))?.failedCount).toBe(2);
    });

    row("concurrent failures on a bucket whose window ended count from one in the new window", async () => {
      const limiter = limiterOf();
      await h.db.insert(directoryLoginRateLimits).values({
        identifier: "r10-edge",
        kind: "username",
        failedCount: 4,
        windowStart: new Date(clock.getTime() - WINDOW_MS - 1000),
      });

      await Promise.all(Array.from({ length: 3 }, () => limiter.recordFailure({ kind: "username", key: "r10-edge" })));

      const stored = await bucket("r10-edge", "username");
      expect.soft(stored?.failedCount, "three failures of the new window").toBe(3);
      expect.soft(stored?.windowStart.getTime(), "the new window starts now").toBe(clock.getTime());
    });
  });

  // ----------------------------------------------------------------
  describe("listSchoolPersons returns one row for each person (FR-14)", () => {
    row("a person with two live memberships in school A (MEM-5: TEACHER and ADMIN) is listed once", async () => {
      const day = "2026-12-10";
      const baseline = (await listSchoolPersons({ db: h.portDb, schoolId: PGLITE_SCHOOL_A, day })).map((person) => person.id);
      expect(baseline, "the teacher of both schools is a person of school A").toContain(T_AB.id);

      const [extra] = await h.db
        .insert(directoryMemberships)
        .values({ personId: T_AB.id, schoolId: PGLITE_SCHOOL_A, program: null, role: "ADMIN", startsOn: "2026-01-05", endsOn: null })
        .returning({ id: directoryMemberships.id });
      undo.push(async () => {
        await h.db.delete(directoryMemberships).where(eq(directoryMemberships.id, extra.id));
      });
      const live = await h.db
        .select({ id: directoryMemberships.id })
        .from(directoryMemberships)
        .where(
          and(
            eq(directoryMemberships.personId, T_AB.id),
            eq(directoryMemberships.schoolId, PGLITE_SCHOOL_A),
            lte(directoryMemberships.startsOn, day),
            or(isNull(directoryMemberships.endsOn), gte(directoryMemberships.endsOn, day)),
            isNull(directoryMemberships.revokedAt),
          ),
        );
      expect(live.length, "two live memberships of one person in one school").toBe(2);

      const listed = (await listSchoolPersons({ db: h.portDb, schoolId: PGLITE_SCHOOL_A, day })).map((person) => person.id);

      expect.soft(listed.filter((id) => id === T_AB.id), "the person is listed once").toEqual([T_AB.id]);
      expect.soft(listed.length, `each person once: ${JSON.stringify(listed)}`).toBe(new Set(listed).size);
      expect.soft([...new Set(listed)].sort(), "the set of persons is unchanged").toEqual([...new Set(baseline)].sort());
    });
  });
});
