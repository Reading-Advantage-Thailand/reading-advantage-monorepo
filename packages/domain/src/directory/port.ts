import { createHash } from "node:crypto";
import { and, eq, gt, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { verifyPassword } from "@reading-advantage/auth";
import type { DirectoryAuditAppendEntry, DirectoryPort } from "@reading-advantage/auth/account-adapter";
import { MAX_PICTURE_FAILURES, PICTURE_LOCKOUT_MS } from "../student-login/picture-password.js";
import {
  directoryCreateSessionRequestSchema,
  type DirectoryAccessDecision,
  type DirectoryActor,
  type DirectoryClassLoginSessionSummary,
  type DirectoryLoginRateLimitRow,
  type DirectoryProgram,
  type DirectoryResolveStudentLoginRequest,
  type DirectoryResolveStudentLoginResult,
} from "@reading-advantage/types/directory";
import {
  directoryClassLoginSessions,
  directoryClassMembers,
  directoryClasses,
  directoryCredentials,
  directoryLicences,
  directoryLicenceSeats,
  directoryLoginRateLimits,
  directoryMemberships,
  directoryPeople,
  directorySchools,
  directorySessions,
  directoryStudentCredentials,
} from "@reading-advantage/db/directory/schema";
import type { DirectoryRole } from "@reading-advantage/types/directory";
import {
  bangkokDayOf,
  deriveAccessDecision,
  insertAudit,
  insertValues,
  isMembershipLiveOn,
  resolveMembershipRow,
  toClassLoginSummary,
  toIso,
  toLicenceRow,
  toMembershipRow,
  toPersonSummary,
  toSeatRow,
  toSessionSummary,
  updateValues,
  type DirectoryDb,
  type DirectoryDrizzle,
  type DirectoryRow,
} from "./rules.js";

/**
 * The directory port of mode `directory` (FR-15, section 18.1).
 *
 * `createDirectoryPort({ db })` binds the port to a Drizzle handle or one of
 * its transactions. Every member takes one object. `validateSession` reads
 * the session, person, school, memberships, licences, seats and class login
 * in one query and writes nothing (SES-7).
 */

/** The people columns of a person summary plus the sign-in status fields. */
const personProjection = {
  id: directoryPeople.id,
  username: directoryPeople.username,
  display_username: directoryPeople.displayUsername,
  name: directoryPeople.name,
  email: directoryPeople.email,
  image: directoryPeople.image,
  email_verified: directoryPeople.emailVerified,
  school_id: directoryPeople.schoolId,
  status: directoryPeople.status,
};

/** The schools columns of one validation read. */
const schoolProjection = {
  id: directorySchools.id,
  name: directorySchools.name,
  version: directorySchools.version,
  status: directorySchools.status,
};

/** The session summary columns (SES-2: never `token_hash`). */
const sessionSummaryProjection = {
  id: directorySessions.id,
  person_id: directorySessions.personId,
  school_id: directorySessions.activeSchoolId,
  expires_at: directorySessions.expiresAt,
  auth_strength: directorySessions.authStrength,
  idle_timeout_seconds: directorySessions.idleTimeoutSeconds,
  last_seen_at: directorySessions.lastSeenAt,
  origin_program: directorySessions.originProgram,
  class_id: directorySessions.classId,
  class_login_session_id: directorySessions.classLoginSessionId,
  ip_address: directorySessions.ipAddress,
  user_agent: directorySessions.userAgent,
  created_at: directorySessions.createdAt,
};

/** The class login summary columns (never `code_hash`). */
const classLoginProjection = {
  id: directoryClassLoginSessions.id,
  school_id: directoryClassLoginSessions.schoolId,
  class_id: directoryClassLoginSessions.classId,
  teacher_id: directoryClassLoginSessions.teacherId,
  starts_at: directoryClassLoginSessions.startsAt,
  expires_at: directoryClassLoginSessions.expiresAt,
  closed_at: directoryClassLoginSessions.closedAt,
};

/**
 * Builds the correlated subquery of the memberships of one person in one school.
 * @param personId The SQL expression of the person id.
 * @param schoolId The SQL expression of the school scope.
 * @returns The SQL of the JSONB array of membership rows.
 */
function membershipsJson(personId: unknown, schoolId: unknown) {
  return sql<DirectoryRow[]>`coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', m.id,
      'person_id', m.person_id,
      'school_id', m.school_id,
      'program', m.program,
      'role', m.role,
      'starts_on', m.starts_on,
      'ends_on', m.ends_on,
      'revoked_at', m.revoked_at
    ))
    from ${directoryMemberships} m
    where m.person_id = ${personId} and m.school_id = ${schoolId}
  ), '[]'::jsonb)`;
}

/**
 * Builds the correlated subquery of the licences of one school.
 * @param schoolId The SQL expression of the school scope.
 * @returns The SQL of the JSONB array of licence rows.
 */
function licencesJson(schoolId: unknown) {
  return sql<DirectoryRow[]>`coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id,
      'school_id', l.school_id,
      'subject', l.subject,
      'term_key', l.term_key,
      'seat_count', l.seat_count,
      'starts_on', l.starts_on,
      'ends_on', l.ends_on,
      'status', l.status
    ))
    from ${directoryLicences} l
    where l.school_id = ${schoolId}
  ), '[]'::jsonb)`;
}

/**
 * Builds the correlated subquery of the seats of one person in one school.
 * @param personId The SQL expression of the person id.
 * @param schoolId The SQL expression of the school scope.
 * @returns The SQL of the JSONB array of seat rows.
 */
function seatsJson(personId: unknown, schoolId: unknown) {
  return sql<DirectoryRow[]>`coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id,
      'school_id', s.school_id,
      'licence_id', s.licence_id,
      'person_id', s.person_id,
      'subject', s.subject,
      'term_key', s.term_key,
      'assigned_at', s.assigned_at,
      'released_at', s.released_at
    ))
    from ${directoryLicenceSeats} s
    where s.person_id = ${personId} and s.school_id = ${schoolId}
  ), '[]'::jsonb)`;
}

/**
 * Builds the condition that a person holds a live `STUDENT` membership (ACC-7).
 *
 * The person needs the membership for a student sign-in, as `users.role` STUDENT
 * does in mode local (`card-token.ts:71`, `picture-password.ts:68`). The
 * membership is live when it started on or before the day, has not ended before
 * the day, and is not revoked at the request instant. The membership school is
 * not compared with the class school: a student signs in with a membership of
 * any school (the non-home case).
 * @param personId The SQL expression of the person id.
 * @param day The Bangkok day YYYY-MM-DD.
 * @param nowDate The request instant.
 * @returns The SQL condition, an exists subquery.
 */
function hasLiveStudentMembership(personId: unknown, day: string, nowDate: Date) {
  return sql`exists (
    select 1 from ${directoryMemberships} m
    where m.person_id = ${personId}
      and m.role = 'STUDENT'
      and m.starts_on <= ${day}::date
      and (m.ends_on is null or m.ends_on >= ${day}::date)
      and (m.revoked_at is null or m.revoked_at > ${nowDate}::timestamptz)
  )`;
}

/**
 * Hashes a token or a class code with SHA-256 hex (SES-2, SES-14).
 * @param value The raw token or code.
 * @returns The 64-character hex digest.
 */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Creates the directory port over one database handle (FR-15).
 * `resolveSignIn` reports `isStudent` from any live STUDENT membership and a
 * role that is null when no membership resolves for the requested program.
 * With `schoolId` it reports the role, the active school and the access
 * decision of that school only. `appendAuditEvent` inserts one audit
 * row on the db of the port, the transaction db inside `transaction`.
 * `resolveStudentLogin` returns the refusal member for a `class_code_name`
 * sign-in of a class that has the picture password on (SES-10, D10).
 * `deleteOldestSessions` deletes only the oldest live rows of the person and
 * keeps `keep` live rows at the caller’s instant (SES-4, FR-5).
 * @param deps The database handle `{ db }`.
 * @returns The `DirectoryPort` of the auth adapter.
 */
export function createDirectoryPort(deps: { db: DirectoryDb }): DirectoryPort {
  const db = deps.db as DirectoryDrizzle;

  const port: DirectoryPort = {
    async transaction<T>(run: (inner: DirectoryPort) => Promise<T>): Promise<T> {
      return db.transaction((tx) => run(createDirectoryPort({ db: tx })));
    },

    async lockPerson(request: { personId: string }): Promise<void> {
      await db
        .select({ id: directoryPeople.id })
        .from(directoryPeople)
        .where(eq(directoryPeople.id, request.personId))
        .for("update");
    },

    async findLoginSubject(request: { username?: string; canonical?: string }) {
      const raw = request.username ?? request.canonical ?? "";
      const canonical = raw.normalize("NFKC").trim().toLowerCase();
      const people = (await db
        .select(personProjection)
        .from(directoryPeople)
        .where(sql`lower(${directoryPeople.username}) = ${canonical}`)
        .limit(1)) as DirectoryRow[];
      const person = people[0];
      if (!person) return null;
      const credentials = (await db
        .select({
          provider: directoryCredentials.provider,
          password_hash: directoryCredentials.passwordHash,
          temporary_password_issued_at: directoryCredentials.temporaryPasswordIssuedAt,
        })
        .from(directoryCredentials)
        .where(eq(directoryCredentials.personId, String(person.id)))) as DirectoryRow[];
      return {
        person: {
          ...toPersonSummary(person),
          email: (person.email as string | null) ?? null,
          image: (person.image as string | null) ?? null,
          email_verified: toIso(person.email_verified),
          status: String(person.status),
        },
        credentials: credentials.map((row) => ({
          provider: String(row.provider),
          password_hash: String(row.password_hash),
          temporary_password_issued_at: toIso(row.temporary_password_issued_at),
        })),
      };
    },

    async adoptLegacyCredential(request: { personId: string; passwordHash: string }): Promise<void> {
      await db
        .insert(directoryCredentials)
        .values(
          insertValues(directoryCredentials, {
            person_id: request.personId,
            provider: "credential",
            password_hash: request.passwordHash,
          }),
        )
        .onConflictDoNothing();
    },

    async replaceCredential(request: { personId: string; passwordHash: string }): Promise<void> {
      const row = {
        password_hash: request.passwordHash,
        temporary_password_issued_at: null,
        updated_at: new Date().toISOString(),
      };
      await db
        .insert(directoryCredentials)
        .values(
          insertValues(directoryCredentials, {
            person_id: request.personId,
            provider: "credential",
            ...row,
          }),
        )
        .onConflictDoUpdate({
          target: [directoryCredentials.personId, directoryCredentials.provider],
          set: updateValues(db, directoryCredentials, row),
        });
    },

    async resolveSignIn(request: {
      personId: string;
      program?: DirectoryProgram;
      now?: Date | string;
      schoolId?: string;
    }) {
      const nowIso = toIso(request.now) ?? new Date().toISOString();
      const atMs = Date.parse(nowIso);
      const day = bangkokDayOf(nowIso);
      const rows = (await db
        .select({
          person: personProjection,
          school: schoolProjection,
          memberships: membershipsJson(directoryPeople.id, directorySchools.id),
          licences: licencesJson(directorySchools.id),
          seats: seatsJson(directoryPeople.id, directorySchools.id),
        })
        .from(directoryPeople)
        .innerJoin(directoryMemberships, eq(directoryMemberships.personId, directoryPeople.id))
        .innerJoin(directorySchools, eq(directorySchools.id, directoryMemberships.schoolId))
        .where(eq(directoryPeople.id, request.personId))) as Array<{
        person: DirectoryRow;
        school: DirectoryRow;
        memberships: DirectoryRow[];
        licences: DirectoryRow[];
        seats: DirectoryRow[];
      }>;

      const bySchool = new Map<string, (typeof rows)[number]>();
      for (const row of rows) {
        if (!bySchool.has(String(row.school.id))) bySchool.set(String(row.school.id), row);
      }
      const schools: Array<{ school_id: string; version: number; role: DirectoryRole | null }> = [];
      const rolesBySchool = new Map<string, DirectoryRole>();
      let activeSchoolId: string | null = null;
      let role: DirectoryRole | null = null;
      let access: DirectoryAccessDecision | null = null;
      // FR-5: the session policy follows the person kind, not the nullable
      // authorization role. Any live STUDENT membership makes the person a
      // student, whatever the program.
      let isStudent = false;
      const homeSchoolId = rows[0]?.person.school_id ? String(rows[0].person.school_id) : null;

      for (const [schoolId, entry] of bySchool) {
        const memberships = entry.memberships.map(toMembershipRow);
        const live = memberships.filter((row) => isMembershipLiveOn(row, day, atMs));
        if (live.length === 0) continue;
        if (live.some((row) => row.role === "STUDENT")) isStudent = true;
        let schoolRole: DirectoryRole | null = null;
        if (request.program) {
          const decision = deriveAccessDecision(
            {
              person: entry.person,
              school: entry.school,
              memberships,
              licences: entry.licences.map(toLicenceRow),
              seats: entry.seats.map(toSeatRow),
            },
            { person_id: request.personId, school_id: schoolId, program: request.program, evaluated_at: nowIso },
          );
          if (decision.role) {
            rolesBySchool.set(schoolId, decision.role);
            schoolRole = decision.role;
          }
        }
        // ACC-5: the role of this school is bound to the school itself,
        // so an overlapping choice cannot overwrite it with another school.
        schools.push({ school_id: schoolId, version: Number(entry.school.version), role: schoolRole });
      }

      if (request.program) {
        // D35: when no live membership resolves for the requested program, the
        // person has no role and no active school for this sign-in. Do not
        // fall back to another program's role and do not default to STUDENT.
        const firstRole = schools
          .map((school) => rolesBySchool.get(school.school_id))
          .find((value): value is DirectoryRole => value !== undefined);
        if (firstRole === undefined) {
          return { role: null, schools, activeSchoolId: null, access: null, isStudent };
        }

        if (schools.length === 1) {
          activeSchoolId = schools[0].school_id;
        } else if (
          homeSchoolId &&
          schools.some((school) => school.school_id === homeSchoolId)
        ) {
          const homeRole = rolesBySchool.get(homeSchoolId);
          // Choose home only when it is a usable student school for this program.
          if (homeRole === "STUDENT") activeSchoolId = homeSchoolId;
        }
      } else if (schools.length === 1) {
        activeSchoolId = schools[0].school_id;
      }

      if (activeSchoolId && request.program) {
        const entry = bySchool.get(activeSchoolId);
        if (entry) {
          access = deriveAccessDecision(
            {
              person: entry.person,
              school: entry.school,
              memberships: entry.memberships.map(toMembershipRow),
              licences: entry.licences.map(toLicenceRow),
              seats: entry.seats.map(toSeatRow),
            },
            { person_id: request.personId, school_id: activeSchoolId, program: request.program, evaluated_at: nowIso },
          );
          role = access.role;
        }
      } else if (request.program) {
        // Multiple schools and no automatic choice: keep role null until the
        // user chooses a school. The per-school roles are validated at choice.
        role = null;
        activeSchoolId = null;
      } else {
        // No program context: keep the legacy single-school convenience role.
        role = "STUDENT";
      }

      if (request.schoolId) {
        // a school-limited read reports the role, the active school and
        // the access decision of that one school, so a caller can apply its
        // access check before it reports a state. `schools` and `isStudent`
        // keep the full read.
        const limited = bySchool.get(request.schoolId);
        const liveAtSchool = limited
          ? limited.memberships
              .map(toMembershipRow)
              .filter((row) => isMembershipLiveOn(row, day, atMs))
          : [];
        if (!limited || liveAtSchool.length === 0) {
          activeSchoolId = null;
          role = null;
          access = null;
        } else if (request.program) {
          activeSchoolId = request.schoolId;
          access = deriveAccessDecision(
            {
              person: limited.person,
              school: limited.school,
              memberships: limited.memberships.map(toMembershipRow),
              licences: limited.licences.map(toLicenceRow),
              seats: limited.seats.map(toSeatRow),
            },
            {
              person_id: request.personId,
              school_id: request.schoolId,
              program: request.program,
              evaluated_at: nowIso,
            },
          );
          role = access.role;
        } else {
          activeSchoolId = request.schoolId;
          role = "STUDENT";
        }
      }

      return { role, schools, activeSchoolId, access, isStudent };
    },

    async resolveStudentLogin(
      request: DirectoryResolveStudentLoginRequest,
    ): Promise<DirectoryResolveStudentLoginResult> {
      const nowIso = toIso(request.now) ?? new Date().toISOString();
      const nowDate = new Date(nowIso);
      const nowMs = nowDate.getTime();
      // SYN-10: the class link is judged on the Bangkok day D of the
      // request `now`, never on the wall clock. A link is live when
      // `joined_on <= D` and `ends_on` is null or `>= D`.
      const day = bangkokDayOf(nowIso);

      if (request.method === "class_code_name") {
        const logins = (await db
          // SES-10, D10: the class login read also carries the picture password
          // flag of its class, so one read answers whether a code only sign-in
          // is allowed. A mock row without the flag is not an explicit true.
          .select({ ...classLoginProjection, picture_password_enabled: directoryClasses.picturePasswordEnabled })
          .from(directoryClasses)
          .innerJoin(
            directoryClassLoginSessions,
            eq(directoryClassLoginSessions.classId, directoryClasses.id),
          )
          .where(
            and(
              eq(directoryClasses.classCode, request.classCode),
              isNull(directoryClassLoginSessions.closedAt),
              gt(directoryClassLoginSessions.expiresAt, nowDate),
            ),
          )
          .limit(1)) as DirectoryRow[];
        const login = logins[0];
        if (!login) return null;
        const people = (await db
          .select(personProjection)
          .from(directoryPeople)
          .innerJoin(directoryClassMembers, eq(directoryClassMembers.personId, directoryPeople.id))
          .where(
            and(
              eq(directoryPeople.id, request.studentId),
              eq(directoryPeople.schoolId, String(login.school_id)),
              eq(directoryClassMembers.classId, String(login.class_id)),
              // Only a student member opens a student sign-in.
              eq(directoryClassMembers.role, "student"),
              // SYN-10: the class link must be live on day D.
              lte(directoryClassMembers.joinedOn, day),
              or(
                isNull(directoryClassMembers.endsOn),
                gte(directoryClassMembers.endsOn, day),
              ),
              // Task 4.0: the person needs a live STUDENT membership. The
              // membership school is not compared with the class school.
              hasLiveStudentMembership(directoryPeople.id, day, nowDate),
            ),
          )
          .limit(1)) as DirectoryRow[];
        const person = people[0];
        if (!person) return null;
        const classLogin: DirectoryClassLoginSessionSummary = toClassLoginSummary(login);
        // SES-10, D10, archived spec.md:210: a class with the picture password
        // on refuses a code only sign-in before any write, as
        // `signInWithCodeOnly` (`picture-password.ts:182-183`) does in mode
        // local. The refusal is the one member of the result union that names
        // a reason; the success member has no `refusal` key.
        if (login.picture_password_enabled === true) {
          return { outcome: "refused", refusal: "picture_password_required" };
        }
        return { outcome: "signed_in", person: toPersonSummary(person), classLogin };
      }

      if (request.method === "qr_card") {
        const rows = (await db
          .select(personProjection)
          .from(directoryStudentCredentials)
          .innerJoin(directoryPeople, eq(directoryPeople.id, directoryStudentCredentials.personId))
          .innerJoin(directoryClassMembers, eq(directoryClassMembers.personId, directoryPeople.id))
          .innerJoin(directoryClasses, eq(directoryClasses.id, directoryClassMembers.classId))
          .innerJoin(directoryClassLoginSessions, eq(directoryClassLoginSessions.classId, directoryClasses.id))
          .where(
            and(
              eq(directoryStudentCredentials.cardTokenHash, sha256(request.token)),
              eq(directoryPeople.schoolId, directoryStudentCredentials.schoolId),
              eq(directoryClasses.schoolId, directoryStudentCredentials.schoolId),
              isNull(directoryClassLoginSessions.closedAt),
              gt(directoryClassLoginSessions.expiresAt, nowDate),
              // An archived class never opens a card scan, as
              // `card-token.ts:75` does in mode local.
              eq(directoryClasses.archived, false),
              // Only a student member opens a student sign-in.
              eq(directoryClassMembers.role, "student"),
              // SYN-10: the class link must be live on day D.
              lte(directoryClassMembers.joinedOn, day),
              or(
                isNull(directoryClassMembers.endsOn),
                gte(directoryClassMembers.endsOn, day),
              ),
              // Task 4.0: the person needs a live STUDENT membership. The
              // membership school is not compared with the class school.
              hasLiveStudentMembership(directoryPeople.id, day, nowDate),
            ),
          )
          .limit(1)) as DirectoryRow[];
        const person = rows[0];
        return person ? { outcome: "signed_in", person: toPersonSummary(person), classLogin: null } : null;
      }

      const rows = (await db
        .select({
          ...personProjection,
          picture_hash: directoryStudentCredentials.pictureHash,
        })
        .from(directoryClasses)
        .innerJoin(directoryClassLoginSessions, eq(directoryClassLoginSessions.classId, directoryClasses.id))
        .innerJoin(directoryClassMembers, eq(directoryClassMembers.classId, directoryClasses.id))
        .innerJoin(directoryPeople, eq(directoryPeople.id, directoryClassMembers.personId))
        .innerJoin(
          directoryStudentCredentials,
          eq(directoryStudentCredentials.personId, directoryPeople.id),
        )
        .where(
          and(
            eq(directoryClasses.classCode, request.classCode),
            isNull(directoryClassLoginSessions.closedAt),
            gt(directoryClassLoginSessions.expiresAt, nowDate),
            eq(directoryPeople.id, request.studentId),
            eq(directoryPeople.schoolId, directoryClasses.schoolId),
            // Only a student member opens a student sign-in.
            eq(directoryClassMembers.role, "student"),
            // SYN-10: the class link must be live on day D.
            lte(directoryClassMembers.joinedOn, day),
            or(
              isNull(directoryClassMembers.endsOn),
              gte(directoryClassMembers.endsOn, day),
            ),
            // Task 4.0: the person needs a live STUDENT membership. The
            // membership school is not compared with the class school.
            hasLiveStudentMembership(directoryPeople.id, day, nowDate),
            or(
              isNull(directoryStudentCredentials.lockedUntil),
              // SES-10: a credential is open only while no lock holds or the
              // lock expired (`picture-password.ts:110`, `:127`).
              lte(directoryStudentCredentials.lockedUntil, nowDate),
            ),
          ),
        )
        .limit(1)) as DirectoryRow[];
      const candidate = rows[0];
      if (!candidate || !candidate.picture_hash) return null;

      // ROL-4, ROL-9(d), SES-10: claim this try in one atomic statement
      // before the verify, as `picture-password.ts:112` does. The fifth wrong
      // try clears the count and locks the credential for five minutes. A
      // claim that no row takes means a lock holds, so the sign-in is
      // refused without a verify.
      const lockUntil = new Date(nowMs + PICTURE_LOCKOUT_MS);
      const count = sql`${directoryStudentCredentials.failedCount} + 1`;
      const claimed = await db
        .update(directoryStudentCredentials)
        .set(
          updateValues(db, directoryStudentCredentials, {
            failed_count: sql`case when ${count} >= ${MAX_PICTURE_FAILURES} then 0 else ${count} end`,
            locked_until: sql`case when ${count} >= ${MAX_PICTURE_FAILURES} then ${lockUntil}::timestamptz else null end`,
            updated_at: nowDate.toISOString(),
          }),
        )
        .where(
          and(
            eq(directoryStudentCredentials.personId, request.studentId),
            or(
              isNull(directoryStudentCredentials.lockedUntil),
              lte(directoryStudentCredentials.lockedUntil, nowDate),
            ),
          ),
        )
        .returning({ person_id: directoryStudentCredentials.personId });
      if (claimed.length === 0) return null;

      const valid = await verifyPassword(
        request.pictures.join("-"),
        String(candidate.picture_hash),
      );
      if (!valid) return null;
      await db
        .update(directoryStudentCredentials)
        .set(
          updateValues(db, directoryStudentCredentials, {
            failed_count: 0,
            locked_until: null,
            updated_at: nowDate.toISOString(),
          }),
        )
        .where(eq(directoryStudentCredentials.personId, request.studentId));
      return { outcome: "signed_in", person: toPersonSummary(candidate), classLogin: null };
    },

    async createSession(request): Promise<void> {
      const row = directoryCreateSessionRequestSchema.parse(request);
      await db.insert(directorySessions).values(
        insertValues(directorySessions, {
          id: row.id,
          token_hash: row.token_hash,
          person_id: row.person_id,
          expires_at: row.expires_at,
          auth_strength: row.auth_strength,
          idle_timeout_seconds: row.idle_timeout_seconds,
          origin_program: row.origin_program,
          active_school_id: row.active_school_id,
          class_id: row.class_id,
          class_login_session_id: row.class_login_session_id,
          ip_address: row.ip_address,
          user_agent: row.user_agent,
        }),
      );
    },

    async closeClassLogin(request: {
      classLoginSessionId: string;
      now: Date | string;
    }): Promise<void> {
      const nowIso = toIso(request.now) ?? new Date().toISOString();
      await db
        .update(directoryClassLoginSessions)
        .set(updateValues(db, directoryClassLoginSessions, { closed_at: nowIso }))
        .where(
          and(
            eq(directoryClassLoginSessions.id, request.classLoginSessionId),
            isNull(directoryClassLoginSessions.closedAt),
          ),
        );
    },

    async countLiveSessions(request): Promise<number> {
      const nowDate = new Date(request.now);
      const rows = (await db
        .select({ count: sql<number>`count(*)::int` })
        .from(directorySessions)
        .where(
          and(
            eq(directorySessions.personId, request.personId),
            gt(directorySessions.expiresAt, nowDate),
          ),
        )) as Array<{ count: number }>;
      return Number(rows[0]?.count ?? 0);
    },

    async deleteOtherSessions(request: { personId: string }): Promise<void> {
      await db.delete(directorySessions).where(eq(directorySessions.personId, request.personId));
    },

    async deleteOldestSessions(request): Promise<void> {
      const keep = request.keep ?? request.count ?? 0;
      // SES-4: both the deletion and the keep window use the same live rows.
      const live = gt(directorySessions.expiresAt, new Date(request.now));
      await db.delete(directorySessions).where(
        and(
          eq(directorySessions.personId, request.personId),
          live,
          sql`${directorySessions.id} not in (
            select id from ${directorySessions}
            where ${directorySessions.personId} = ${request.personId}
              and ${live}
            order by ${directorySessions.createdAt} desc, ${directorySessions.id} desc
            limit ${keep}
          )`,
        ),
      );
    },

    async deleteSessionByTokenHash(request: { tokenHash: string }): Promise<void> {
      await db.delete(directorySessions).where(eq(directorySessions.tokenHash, request.tokenHash));
    },

    async deleteSessionsByClassLogin(request: { classLoginSessionId: string }): Promise<void> {
      await db
        .delete(directorySessions)
        .where(
          and(
            eq(directorySessions.classLoginSessionId, request.classLoginSessionId),
            eq(directorySessions.authStrength, "code_only"),
          ),
        );
    },

    async deleteExpiredSession(request: { sessionId: string }): Promise<void> {
      await db.delete(directorySessions).where(eq(directorySessions.id, request.sessionId));
    },

    async validateSession(request: {
      tokenHash: string;
      program?: DirectoryProgram;
      now?: Date | string;
    }) {
      const rows = (await db
        .select({
          session: sessionSummaryProjection,
          person: personProjection,
          school: schoolProjection,
          memberships: membershipsJson(
            directorySessions.personId,
            directorySessions.activeSchoolId,
          ),
          licences: licencesJson(directorySessions.activeSchoolId),
          seats: seatsJson(
            directorySessions.personId,
            directorySessions.activeSchoolId,
          ),
          classLogin: classLoginProjection,
        })
        .from(directorySessions)
        .innerJoin(directoryPeople, eq(directoryPeople.id, directorySessions.personId))
        .leftJoin(
          directorySchools,
          eq(directorySchools.id, directorySessions.activeSchoolId),
        )
        .leftJoin(
          directoryClassLoginSessions,
          eq(directoryClassLoginSessions.id, directorySessions.classLoginSessionId),
        )
        .where(eq(directorySessions.tokenHash, request.tokenHash))
        .limit(1)) as Array<{
        session: DirectoryRow;
        person: DirectoryRow;
        school: DirectoryRow | null;
        memberships: DirectoryRow[];
        licences: DirectoryRow[];
        seats: DirectoryRow[];
        classLogin: DirectoryRow | null;
      }>;

      const found = rows[0];
      if (!found) return null;
      const personSummary = toPersonSummary(found.person);
      const session = toSessionSummary(found.session);
      const schoolId = session.school_id;
      const program =
        request.program ?? (session.origin_program as DirectoryProgram | null) ?? "reading";
      const evaluatedAt = toIso(request.now) ?? new Date().toISOString();
      const access = deriveAccessDecision(
        {
          person: found.person,
          school: found.school,
          memberships: (found.memberships ?? []).map(toMembershipRow),
          licences: (found.licences ?? []).map(toLicenceRow),
          seats: (found.seats ?? []).map(toSeatRow),
        },
        { person_id: session.person_id, school_id: schoolId, program, evaluated_at: evaluatedAt },
      );
      const liveMembership = resolveMembershipRow(
        (found.memberships ?? [])
          .map(toMembershipRow)
          .filter((row) => row.school_id === schoolId),
        program,
        bangkokDayOf(evaluatedAt),
        Date.parse(evaluatedAt),
      );

      return {
        session,
        person: {
          ...personSummary,
          email: (found.person.email as string | null) ?? null,
          image: (found.person.image as string | null) ?? null,
          email_verified: toIso(found.person.email_verified),
          status: String(found.person.status),
        },
        // ACC-5, D35: a session with no live membership holds no role and no
        // school. The client shows the choice page from schoolChoiceRequired.
        role: access.role,
        liveMembershipForActiveSchool: liveMembership !== null,
        access,
        schoolVersion: Number(found.school?.version ?? 0),
        classLogin: found.classLogin ? toClassLoginSummary(found.classLogin) : null,
      };
    },

    async touchSession(request: {
      sessionId: string;
      lastSeenAt: Date | string;
    }): Promise<void> {
      const lastSeenIso = toIso(request.lastSeenAt) ?? new Date().toISOString();
      await db
        .update(directorySessions)
        .set(
          updateValues(db, directorySessions, {
            last_seen_at: lastSeenIso,
            updated_at: new Date().toISOString(),
          }),
        )
        .where(eq(directorySessions.id, request.sessionId));
    },

    async setActiveSchool(request: {
      personId?: string;
      sessionId?: string;
      schoolId: string;
    }): Promise<number> {
      const condition = request.sessionId
        ? eq(directorySessions.id, request.sessionId)
        : eq(directorySessions.personId, String(request.personId));
      const rows = await db
        .update(directorySessions)
        .set(
          updateValues(db, directorySessions, {
            active_school_id: request.schoolId,
            updated_at: new Date().toISOString(),
          }),
        )
        .where(condition)
        .returning({ id: directorySessions.id });
      return rows.length;
    },

    async appendAuditEvent(entry: DirectoryAuditAppendEntry): Promise<void> {
      // One insert on the db of this port, the transaction db for
      // a port inside `transaction`. PRV-5: `insertAudit` reads the person id
      // and the staff id of the actor; the append entry carries no role and
      // the audit row stores no role.
      await insertAudit(db, {
        actor: { person_id: entry.actorPersonId, staff_id: entry.actorStaffId } as DirectoryActor,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        schoolId: entry.schoolId,
        reason: entry.reason ?? null,
        metadata: entry.metadata ?? {},
      });
    },

    async getRateLimit(request: {
      kind: "username" | "ip";
      identifier: string;
    }): Promise<DirectoryLoginRateLimitRow | null> {
      const rows = (await db
        .select({
          identifier: directoryLoginRateLimits.identifier,
          kind: directoryLoginRateLimits.kind,
          failed_count: directoryLoginRateLimits.failedCount,
          window_start: directoryLoginRateLimits.windowStart,
          last_attempt_at: directoryLoginRateLimits.lastAttemptAt,
        })
        .from(directoryLoginRateLimits)
        .where(
          and(
            eq(directoryLoginRateLimits.kind, request.kind),
            eq(directoryLoginRateLimits.identifier, request.identifier),
          ),
        )
        .limit(1)) as DirectoryRow[];
      const row = rows[0];
      if (!row) return null;
      return {
        identifier: String(row.identifier),
        kind: row.kind as "username" | "ip",
        failed_count: Number(row.failed_count),
        window_start: toIso(row.window_start) as string,
        last_attempt_at: toIso(row.last_attempt_at),
      };
    },

    async putRateLimit(row: DirectoryLoginRateLimitRow): Promise<void> {
      const values = {
        identifier: row.identifier,
        kind: row.kind,
        failed_count: row.failed_count,
        window_start: row.window_start,
        last_attempt_at: row.last_attempt_at ?? null,
      };
      await db
        .insert(directoryLoginRateLimits)
        .values(insertValues(directoryLoginRateLimits, values))
        .onConflictDoUpdate({
          target: [directoryLoginRateLimits.identifier, directoryLoginRateLimits.kind],
          set: updateValues(db, directoryLoginRateLimits, {
            ...values,
            updated_at: new Date().toISOString(),
          }),
        });
    },

    async recordRateLimitFailure(request: {
      kind: "username" | "ip";
      identifier: string;
      now: Date | string;
      windowMs: number;
    }): Promise<void> {
      // FR-7, SES-16: one statement counts the failure. A window that ended
      // starts again at one and takes the request clock as its window start.
      const nowDate = new Date(toIso(request.now) ?? new Date().toISOString());
      const nowIso = nowDate.toISOString();
      const cutoff = new Date(nowDate.getTime() - request.windowMs);
      const ended = sql`${directoryLoginRateLimits.windowStart} <= ${cutoff}`;
      await db
        .insert(directoryLoginRateLimits)
        .values(
          insertValues(directoryLoginRateLimits, {
            identifier: request.identifier,
            kind: request.kind,
            failed_count: 1,
            window_start: nowIso,
            last_attempt_at: nowIso,
          }),
        )
        .onConflictDoUpdate({
          target: [directoryLoginRateLimits.identifier, directoryLoginRateLimits.kind],
          set: updateValues(db, directoryLoginRateLimits, {
            failed_count: sql`case when ${ended} then 1 else ${directoryLoginRateLimits.failedCount} + 1 end`,
            window_start: sql`case when ${ended} then ${nowDate}::timestamptz else ${directoryLoginRateLimits.windowStart} end`,
            last_attempt_at: nowIso,
            updated_at: nowIso,
          }),
        });
    },

    async liveSessionsForPeople(request: { personIds: string[]; now?: Date | string }) {
      if (request.personIds.length === 0) return { sessions: [] };
      const nowIso = toIso(request.now) ?? new Date().toISOString();
      const rows = (await db
        .select({
          personId: directorySessions.personId,
          sessionId: directorySessions.id,
          createdAt: directorySessions.createdAt,
          lastSeenAt: directorySessions.lastSeenAt,
          expiresAt: directorySessions.expiresAt,
          idleTimeoutSeconds: directorySessions.idleTimeoutSeconds,
        })
        .from(directorySessions)
        .where(
          and(
            inArray(directorySessions.personId, request.personIds),
            gt(directorySessions.expiresAt, new Date(nowIso)),
          ),
        )) as Array<{
        personId: string;
        sessionId: string;
        createdAt: Date | string;
        lastSeenAt: Date | string | null;
        expiresAt: Date | string;
        idleTimeoutSeconds: number | null;
      }>;
      return {
        sessions: rows.map((row) => ({
          personId: String(row.personId),
          sessionId: String(row.sessionId),
          createdAt: toIso(row.createdAt) as string,
          lastSeenAt: toIso(row.lastSeenAt),
          expiresAt: toIso(row.expiresAt) as string,
          idleTimeoutSeconds: row.idleTimeoutSeconds ?? null,
        })),
      };
    },
  };

  return port;
}
