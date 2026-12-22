import { randomBytes } from "node:crypto";
import {
  directoryRateLimitCheckSchema,
  type DirectoryProgram,
} from "@reading-advantage/types/directory";
import { hashPassword, verifyPassword } from "../password.js";
import { schoolDayEnd, STUDENT_SESSION_IDLE_SECONDS } from "../student-session-policy.js";
import {
  AccountAdapterError,
  accountDirectoryChangePasswordRequestSchema,
  accountDirectoryLoginRequestSchema,
  accountDirectoryTemporaryPasswordChangeRequestSchema,
  accountLoginResultSchema,
  accountLogoutRequestSchema,
  accountRequireRoleRequestSchema,
  accountTemporaryPasswordChangeResultSchema,
  parseAccountRequest,
  type AccountAdapter,
  type AccountCookie,
  type AccountDirectoryContext,
  type AccountLoginResult,
  type AccountRateLimitRequest,
} from "./contracts.js";
import { buildSessionCookie } from "./cookie.js";
import {
  decideDirectoryUser,
  directoryCurrentUser,
  directoryLogoutResult,
  directorySessionEnded,
  readDirectoryUser,
  SESSION_LIFETIME_DAYS,
  STAFF_SESSION_CAP,
} from "./session.js";
import { sha256Hex } from "./token-hash.js";

/** The lifetime of a teacher or admin session in milliseconds (SES-4). */
const STAFF_SESSION_MS = SESSION_LIFETIME_DAYS * 24 * 60 * 60 * 1000;

/**
 * Consumes one rate bucket in mode directory and validates the limiter answer (SES-16).
 * @param context The dependencies of mode directory.
 * @param request The bucket kind and bare key.
 * @returns Resolves when the bucket allows the attempt.
 * @throws {AccountAdapterError} With code 429 when full, or 503 on a store or shape error.
 */
async function consumeDirectoryBucket(
  context: AccountDirectoryContext,
  request: AccountRateLimitRequest,
): Promise<void> {
  let raw: unknown;
  try {
    raw = await context.deps.rateLimit.consume(request);
  } catch {
    throw new AccountAdapterError(503, "SERVICE_UNAVAILABLE");
  }
  const parsed = directoryRateLimitCheckSchema.safeParse(raw);
  if (!parsed.success) throw new AccountAdapterError(503, "SERVICE_UNAVAILABLE");
  if (!parsed.data.allowed) {
    throw new AccountAdapterError(
      429,
      "RATE_LIMITED",
      parsed.data.retry_after_seconds ?? 60,
    );
  }
}

/**
 * Checks the username and IP buckets before the password check (SES-16).
 * @param context The dependencies of mode directory.
 * @param username The canonical username, or null for a student method.
 * @param ip The optional client IP.
 * @returns Resolves when every bucket allows the attempt.
 */
async function checkDirectoryBuckets(
  context: AccountDirectoryContext,
  username: string | null,
  ip: string | undefined,
): Promise<void> {
  if (username) await consumeDirectoryBucket(context, { kind: "username", key: username });
  if (ip) await consumeDirectoryBucket(context, { kind: "ip", key: ip });
}

/**
 * Records one failed attempt in each bucket (SES-16).
 * @param context The dependencies of mode directory.
 * @param username The canonical username, or null for a student method.
 * @param ip The optional client IP.
 * @returns Resolves when the failures are recorded.
 */
async function recordDirectoryFailure(
  context: AccountDirectoryContext,
  username: string | null,
  ip: string | undefined,
): Promise<void> {
  if (username) await context.deps.rateLimit.recordFailure({ kind: "username", key: username });
  if (ip) await context.deps.rateLimit.recordFailure({ kind: "ip", key: ip });
}

/**
 * Writes one ids-only audit row of a directory sign-in (PRV-5, SEC-4).
 * @param context The dependencies of mode directory.
 * @param action The audit action (`auth.login` or `auth.login_failed`).
 * @param actor The person of the sign-in, or null for an unknown username.
 * @param schoolId The active school, or null.
 * @param ip The optional client IP.
 * @param userAgent The optional client user agent.
 * @returns Resolves when the audit writer settles.
 */
async function auditDirectoryLogin(
  context: AccountDirectoryContext,
  action: "auth.login" | "auth.login_failed",
  actor: { id: string; role: string | null } | null,
  schoolId: string | null,
  ip: string | undefined,
  userAgent: string | undefined,
): Promise<void> {
  try {
    await context.deps.audit.record({
      action,
      actorPersonId: actor?.id ?? null,
      actorStaffId: null,
      actorRole: actor?.role ?? null,
      schoolId,
      ipAddress: ip ?? null,
      userAgent: userAgent ?? null,
    });
  } catch {
    // An audit failure does not block a sign-in.
  }
}

/**
 * Creates one directory session in one transaction under the person lock (SES-3, SES-4, SES-15).
 * @param context The dependencies of mode directory.
 * @param input The session fields and the person kind from the sign-in.
 * @returns The token and expiry of the new session.
 */
async function createLockedDirectorySession(
  context: AccountDirectoryContext,
  input: {
    personId: string;
    isStudent: boolean;
    program: DirectoryProgram;
    activeSchoolId: string | null;
    authStrength: "full" | "code_only";
    expiresAt: Date;
    idleTimeoutSeconds: number | null;
    classId: string | null;
    classLoginSessionId: string | null;
    ip?: string;
    userAgent?: string;
  },
): Promise<{ token: string; expiresAt: string }> {
  const { port } = context.deps;
  const token = randomBytes(32).toString("hex");
  const id = randomBytes(16).toString("hex");
  const expiresAt = input.expiresAt.toISOString();
  // FR-5: the one-device rule follows the person kind, not the nullable
  // authorization role. A student keeps the rule in the D35 choice state.
  const isStudent = input.isStudent;

  await port.transaction(async (inner) => {
    await inner.lockPerson({ personId: input.personId });
    if (isStudent) {
      await inner.deleteOtherSessions({ personId: input.personId });
    } else {
      const now = context.deps.now();
      const count = await inner.countLiveSessions({
        personId: input.personId,
        now,
      });
      if (count >= STAFF_SESSION_CAP) {
        await inner.deleteOldestSessions({
          personId: input.personId,
          keep: STAFF_SESSION_CAP - 1,
          now,
        });
      }
    }
    await inner.createSession({
      id,
      token_hash: sha256Hex(token),
      person_id: input.personId,
      expires_at: expiresAt,
      auth_strength: input.authStrength,
      idle_timeout_seconds: input.idleTimeoutSeconds,
      origin_program: input.program,
      active_school_id: input.activeSchoolId,
      class_id: input.classId,
      class_login_session_id: input.classLoginSessionId,
      ip_address: input.ip ?? null,
      user_agent: input.userAgent ?? null,
    });
  });

  return { token, expiresAt };
}

/**
 * Runs the username and password sign-in of mode directory (FR-5, FR-7, SES-9, SES-10).
 * @param request The parsed password sign-in request.
 * @param context The dependencies of mode directory.
 * @returns The sign-in result.
 */
async function directoryPasswordLogin(
  request: {
    username: string;
    password: string;
    program: string;
    ip?: string;
    userAgent?: string;
  },
  context: AccountDirectoryContext,
  dummyHash: () => Promise<string>,
): Promise<AccountLoginResult> {
  const { port } = context.deps;
  const usernameKey = request.username.normalize("NFKC").trim().toLowerCase();
  const program = request.program as DirectoryProgram;

  await checkDirectoryBuckets(context, usernameKey, request.ip);

  let subject: Awaited<ReturnType<typeof port.findLoginSubject>>;
  try {
    subject = await port.findLoginSubject({ username: usernameKey });
  } catch {
    throw new AccountAdapterError(503, "SERVICE_UNAVAILABLE");
  }

  const credential =
    subject?.credentials.find((row) => row.provider === "credential" && row.password_hash) ??
    subject?.credentials.find((row) => row.provider === "legacy" && row.password_hash) ??
    null;

  if (!subject || !credential) {
    try {
      const hash = await dummyHash();
      await verifyPassword(request.password, hash);
    } catch {
      // The dummy work only equalizes timing.
    }
    await recordDirectoryFailure(context, usernameKey, request.ip);
    await auditDirectoryLogin(context, "auth.login_failed", null, null, request.ip, request.userAgent);
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  }

  let valid: boolean;
  try {
    valid = await verifyPassword(request.password, credential.password_hash);
  } catch {
    await recordDirectoryFailure(context, usernameKey, request.ip);
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  }
  if (!valid) {
    await auditDirectoryLogin(
      context,
      "auth.login_failed",
      { id: subject.person.id, role: null },
      subject.person.school_id,
      request.ip,
      request.userAgent,
    );
    await recordDirectoryFailure(context, usernameKey, request.ip);
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  }

  if (
    credential.provider === "credential" &&
    credential.temporary_password_issued_at !== null
  ) {
    throw new AccountAdapterError(403, "PASSWORD_CHANGE_REQUIRED");
  }

  if (credential.provider === "legacy") {
    try {
      await port.adoptLegacyCredential({
        personId: subject.person.id,
        passwordHash: await hashPassword(request.password),
      });
    } catch {
      // An adoption failure does not block a verified sign-in (login.ts).
    }
  } else if (!credential.password_hash.startsWith("$argon2id$")) {
    try {
      await port.replaceCredential({
        personId: subject.person.id,
        passwordHash: await hashPassword(request.password),
      });
    } catch {
      // A rehash failure does not block a verified sign-in (login.ts).
    }
  }

  const signIn = await port.resolveSignIn({
    personId: subject.person.id,
    program,
    now: context.deps.now().toISOString(),
  });
  const activeSchoolId = signIn.activeSchoolId;
  const access = signIn.access as { allowed?: boolean } | null;
  // D35 / FR-5: one decision drives the session state, the refusal, the audit
  // and the reported user. getCurrentUser uses the same rule for this token.
  const { user, refused } = decideDirectoryUser({
    person: subject.person,
    activeSchoolId,
    role: signIn.role,
    hasLiveMembership: activeSchoolId !== null,
    accessAllowed: access?.allowed ?? null,
    authStrength: "full",
  });
  if (refused) throw new AccountAdapterError(403, "FORBIDDEN");
  const now = context.deps.now();
  // FR-5: the session policy follows the person kind. A
  // student keeps it in the choice state and with no program membership.
  // A mock without `isStudent` keeps the role-based fallback.
  const isStudentSession = signIn.isStudent ?? (signIn.role === "STUDENT");
  const expiresAt = isStudentSession
    ? schoolDayEnd(now)
    : new Date(now.getTime() + STAFF_SESSION_MS);

  const created = await createLockedDirectorySession(context, {
    personId: subject.person.id,
    isStudent: isStudentSession,
    program,
    activeSchoolId,
    authStrength: "full",
    expiresAt,
    idleTimeoutSeconds: isStudentSession ? STUDENT_SESSION_IDLE_SECONDS : null,
    classId: null,
    classLoginSessionId: null,
    ip: request.ip,
    userAgent: request.userAgent,
  });

  await auditDirectoryLogin(
    context,
    "auth.login",
    { id: subject.person.id, role: user.role },
    user.schoolId,
    request.ip,
    request.userAgent,
  );

  return accountLoginResultSchema.parse({
    token: created.token,
    expiresAt: created.expiresAt,
    authStrength: "full",
    user,
    schoolChoiceRequired: user.schoolChoiceRequired,
    cookie: buildSessionCookie(
      "directory",
      { production: context.deps.production },
      { value: created.token, expires: created.expiresAt },
    ),
  });
}

/**
 * Runs one of the three student sign-in methods of mode directory (SES-10, SES-14, ACC-5).
 * A null port role reports the D35 choice state with no role and no school.
 * A class code login takes the membership, the role and the access decision
 * from one class-scoped read (D35).
 * @param request The parsed student sign-in request.
 * @param context The dependencies of mode directory.
 * @returns The sign-in result.
 */
async function directoryStudentLogin(
  request: {
    method: "picture_password" | "qr_card" | "class_code_name";
    classCode?: string;
    studentId?: string;
    pictures?: number[];
    token?: string;
    program: string;
    ip?: string;
    userAgent?: string;
  },
  context: AccountDirectoryContext,
): Promise<AccountLoginResult> {
  const { port } = context.deps;
  const program = request.program as DirectoryProgram;
  const nowIso = context.deps.now().toISOString();

  await checkDirectoryBuckets(context, null, request.ip);

  const portRequest =
    request.method === "qr_card"
      ? { method: "qr_card" as const, token: request.token as string, program, now: nowIso }
      : request.method === "picture_password"
        ? {
            method: "picture_password" as const,
            classCode: request.classCode as string,
            studentId: request.studentId as string,
            pictures: request.pictures as number[],
            program,
            now: nowIso,
          }
        : {
            method: "class_code_name" as const,
            classCode: request.classCode as string,
            studentId: request.studentId as string,
            program,
            now: nowIso,
          };

  const student = await port.resolveStudentLogin(portRequest);
  if (!student) {
    await recordDirectoryFailure(context, null, request.ip);
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  }
  // SES-10, D10, archived spec.md:210: a class with the picture password on
  // refuses a class code and name sign-in. The refusal arrives before any
  // write, so it leaves no session row and no `auth.login` event, and mode
  // local answers the same state with 403 (`picture-password.ts:182-183`).
  if (student.outcome === "refused") throw new AccountAdapterError(403, "FORBIDDEN");

  const authStrength = request.method === "class_code_name" ? "code_only" : "full";
  const classSchoolId =
    authStrength === "code_only" ? (student.classLogin?.school_id ?? null) : null;
  // D35: a class code login makes one class-scoped read. The membership,
  // the role and the access decision come from that one result, so a
  // membership that ends cannot split them.
  const signIn = await port.resolveSignIn({
    personId: student.person.id,
    program,
    now: nowIso,
    ...(classSchoolId !== null ? { schoolId: classSchoolId } : {}),
  });
  const classId = authStrength === "code_only" ? (student.classLogin?.class_id ?? null) : null;
  const classLoginSessionId =
    authStrength === "code_only" ? (student.classLogin?.id ?? null) : null;
  const access = signIn.access as { allowed?: boolean } | null;
  let activeSchoolId: string | null;
  let role: string | null;
  let hasLiveMembership: boolean;
  let accessAllowed: boolean | null;
  if (authStrength === "code_only") {
    // ACC-5: a code-only session takes the school of its class, even when the
    // port resolves a different school for the program.
    activeSchoolId = classSchoolId;
    if (activeSchoolId !== null && signIn.activeSchoolId === activeSchoolId && signIn.role != null) {
      // The one class-scoped read gives the membership, the role
      // and the access decision together, so a denied login is a 4xx before
      // any write and the role agrees with getCurrentUser.
      role = signIn.role;
      hasLiveMembership = true;
      accessAllowed = access?.allowed ?? null;
    } else {
      // The one class-scoped read does not resolve the class school for
      // this program, so the session reports the D35 choice state. There is no
      // access decision at the class school to apply (see above), and no
      // second read can disagree with the first.
      const atClass = signIn.schools.find(
        (school) => school.school_id === activeSchoolId && school.role != null,
      );
      role = atClass?.role ?? null;
      hasLiveMembership = atClass !== undefined;
      accessAllowed = null;
    }
  } else {
    // Full-strength methods take the school and the role from one sign-in read,
    // not from the home school.
    activeSchoolId = signIn.activeSchoolId;
    role = signIn.role;
    hasLiveMembership = activeSchoolId !== null;
    accessAllowed = access?.allowed ?? null;
  }

  // D35 / FR-5: the same decision as getCurrentUser drives the state, the
  // refusal, the audit and the reported user. Parse before any write so a bad
  // result leaves no session row, no event and no one-device deletion.
  const { user, refused } = decideDirectoryUser({
    person: student.person,
    activeSchoolId,
    role,
    hasLiveMembership,
    accessAllowed,
    authStrength,
    classId,
  });
  if (refused) throw new AccountAdapterError(403, "FORBIDDEN");

  const dayEnd = schoolDayEnd(context.deps.now());
  const expiresAt =
    authStrength === "code_only" && student.classLogin
      ? new Date(
          Math.min(dayEnd.getTime(), Date.parse(student.classLogin.expires_at)),
        )
      : dayEnd;

  const created = await createLockedDirectorySession(context, {
    personId: student.person.id,
    isStudent: true,
    program,
    activeSchoolId,
    authStrength,
    expiresAt,
    idleTimeoutSeconds: STUDENT_SESSION_IDLE_SECONDS,
    classId,
    classLoginSessionId,
    ip: request.ip,
    userAgent: request.userAgent,
  });

  await auditDirectoryLogin(
    context,
    "auth.login",
    { id: student.person.id, role: user.role },
    user.schoolId,
    request.ip,
    request.userAgent,
  );

  return accountLoginResultSchema.parse({
    token: created.token,
    expiresAt: created.expiresAt,
    authStrength,
    user,
    schoolChoiceRequired: user.schoolChoiceRequired,
    cookie: buildSessionCookie(
      "directory",
      { production: context.deps.production },
      { value: created.token, expires: created.expiresAt },
    ),
  });
}

/**
 * Runs the sign-in of mode directory (FR-1, FR-5, FR-7).
 * @param request The sign-in request.
 * @param context The dependencies of mode directory.
 * @param dummyHash Returns the cached dummy Argon2id hash for timing equalization.
 * @returns The sign-in result.
 */
export async function directoryLogin(
  request: Parameters<AccountAdapter["login"]>[0],
  context: AccountDirectoryContext,
  dummyHash: () => Promise<string>,
): Promise<AccountLoginResult> {
  const parsed = parseAccountRequest(accountDirectoryLoginRequestSchema, request);
  if ("username" in parsed) {
    return directoryPasswordLogin(parsed, context, dummyHash);
  }
  return directoryStudentLogin(parsed, context);
}

/**
 * Runs the sign-out of mode directory (FR-6, SES-6, SES-15).
 * @param request The sign-out request.
 * @param context The dependencies of mode directory.
 * @param sessionMembers The directory session members.
 * @returns The cleared cookie.
 */
export async function directoryLogout(
  request: Parameters<AccountAdapter["logout"]>[0],
  context: AccountDirectoryContext,
  sessionMembers: AccountAdapter["session"],
): Promise<{ cookie: AccountCookie }> {
  const parsed = parseAccountRequest(accountLogoutRequestSchema, request);
  if (parsed.token) await sessionMembers.delete({ token: parsed.token });
  return directoryLogoutResult(context);
}

/**
 * Runs the password change of mode directory (FR-1, PRV-5).
 * An ended session is refused with 401 before any write (SES-3, FR-6).
 * @param request The password change request.
 * @param context The dependencies of mode directory.
 * @returns Resolves when the password is replaced.
 */
export async function directoryChangePassword(
  request: Parameters<AccountAdapter["changePassword"]>[0],
  context: AccountDirectoryContext,
): Promise<void> {
  const parsed = parseAccountRequest(accountDirectoryChangePasswordRequestSchema, request);
  const { port } = context.deps;
  const nowIso = context.deps.now().toISOString();

  const validation = await port.validateSession({
    tokenHash: sha256Hex(parsed.token),
    program: parsed.program as DirectoryProgram,
    now: nowIso,
  });
  if (!validation) throw new AccountAdapterError(401, "UNAUTHENTICATED");
  // FR-5, FR-6: the session end and the idle limit of readDirectoryUser apply
  // here too, so an ended session cannot authorise a credential write.
  if (directorySessionEnded(validation.session, Date.parse(nowIso))) {
    throw new AccountAdapterError(401, "UNAUTHENTICATED");
  }

  const subject = await port.findLoginSubject({ username: validation.person.username });
  const credential = subject?.credentials.find(
    (row) => row.provider === "credential" && row.password_hash,
  );
  if (!subject || !credential) throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  if (!(await verifyPassword(parsed.currentPassword, credential.password_hash))) {
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  }

  await port.replaceCredential({
    personId: subject.person.id,
    passwordHash: await hashPassword(parsed.newPassword),
  });
  try {
    await context.deps.audit.record({
      action: "auth.password_changed",
      actorPersonId: subject.person.id,
      actorStaffId: null,
      actorRole: validation.role,
      schoolId: validation.session.school_id,
      targetType: "person",
      targetId: subject.person.id,
    });
  } catch {
    // An audit failure does not fail a password change that already wrote.
  }
}

/**
 * Runs the temporary-password change of mode directory (FR-1, PRV-5).
 * @param request The temporary-password change request.
 * @param context The dependencies of mode directory.
 * @param dummyHash Returns the cached dummy Argon2id hash for timing equalization.
 * @returns The success result.
 */
export async function directoryTemporaryPasswordChange(
  request: Parameters<AccountAdapter["temporaryPassword"]["change"]>[0],
  context: AccountDirectoryContext,
  dummyHash: () => Promise<string>,
): Promise<{ success: true }> {
  const parsed = parseAccountRequest(
    accountDirectoryTemporaryPasswordChangeRequestSchema,
    request,
  );
  const { port } = context.deps;
  const usernameKey = parsed.username.normalize("NFKC").trim().toLowerCase();

  await checkDirectoryBuckets(context, usernameKey, parsed.ip);

  let subject: Awaited<ReturnType<typeof port.findLoginSubject>>;
  try {
    subject = await port.findLoginSubject({ username: usernameKey });
  } catch {
    throw new AccountAdapterError(503, "SERVICE_UNAVAILABLE");
  }
  const credential = subject?.credentials.find(
    (row) => row.provider === "credential" && row.password_hash,
  );
  const pending =
    credential?.temporary_password_issued_at != null ? credential.password_hash : null;
  const hashToCheck = pending ?? (await dummyHash());
  let valid = false;
  try {
    valid = await verifyPassword(parsed.password, hashToCheck);
  } catch {
    valid = false;
  }

  if (!subject || !credential || !pending || !valid) {
    await recordDirectoryFailure(context, usernameKey, parsed.ip);
    throw new AccountAdapterError(401, "INVALID_CREDENTIALS");
  }

  const passwordHash = await hashPassword(parsed.newPassword);
  await port.transaction(async (inner) => {
    await inner.replaceCredential({ personId: subject.person.id, passwordHash });
    await inner.deleteOtherSessions({ personId: subject.person.id });
  });

  try {
    await context.deps.audit.record({
      action: "auth.password_changed",
      actorPersonId: subject.person.id,
      actorStaffId: null,
      actorRole: null,
      schoolId: subject.person.school_id,
      targetType: "person",
      targetId: subject.person.id,
      ipAddress: parsed.ip ?? null,
      userAgent: parsed.userAgent ?? null,
    });
  } catch {
    // An audit failure does not fail a password change that already wrote.
  }

  return accountTemporaryPasswordChangeResultSchema.parse({ success: true });
}

/**
 * Builds the request members of mode `directory` (FR-1, FR-6, FR-8).
 * @param context The dependencies of mode directory.
 * @param dummyHash Returns the cached dummy Argon2id hash.
 * @returns The request-level members of the adapter.
 */
export function createDirectoryRequestMembers(
  context: AccountDirectoryContext,
  sessionMembers: AccountAdapter["session"],
  dummyHash: () => Promise<string>,
): Pick<
  AccountAdapter,
  "login" | "logout" | "getCurrentUser" | "requireUser" | "requireRole" | "changePassword" | "temporaryPassword"
> {
  return {
    login: (request) => directoryLogin(request, context, dummyHash),
    logout: (request) => directoryLogout(request, context, sessionMembers),
    getCurrentUser: (request) => directoryCurrentUser(request, context),
    requireUser: async (request) => {
      const { user, refusal } = await readDirectoryUser(request, context);
      if (user) return user;
      if (refusal === "access_denied" || refusal === "code_only_scope") {
        throw new AccountAdapterError(403, "FORBIDDEN");
      }
      throw new AccountAdapterError(401, "UNAUTHENTICATED");
    },
    requireRole: async (request) => {
      const parsed = parseAccountRequest(accountRequireRoleRequestSchema, request);
      const { user, refusal } = await readDirectoryUser(parsed, context);
      if (!user) {
        if (refusal === "access_denied" || refusal === "code_only_scope") {
          throw new AccountAdapterError(403, "FORBIDDEN");
        }
        throw new AccountAdapterError(401, "UNAUTHENTICATED");
      }
      // D35: a school-choice session opens no role gate, whatever roles it names.
      if (user.schoolChoiceRequired || !parsed.roles.includes(user.role)) {
        throw new AccountAdapterError(403, "FORBIDDEN");
      }
      return user;
    },
    changePassword: (request) => directoryChangePassword(request, context),
    temporaryPassword: {
      change: (request) => directoryTemporaryPasswordChange(request, context, dummyHash),
    },
  };
}
