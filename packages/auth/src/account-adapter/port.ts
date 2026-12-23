import type {
  DirectoryCreateSessionRequest,
  DirectoryLoginRateLimitRow,
  DirectoryProgram,
  DirectoryRateLimitPortArgs,
  DirectoryResolveStudentLoginRequest,
  DirectoryResolveStudentLoginResult,
} from "@reading-advantage/types/directory";

/**
 * The port of mode `directory` (FR-15, section 18.1).
 *
 * `packages/auth` defines the port types and imports no module of
 * `@reading-advantage/domain` (D15). The implementation of the port lives in
 * `packages/domain/src/directory/port.ts` (Phase 3).
 *
 * The port holds no secret and no database handle of its own. Every member
 * takes the request of the FR-1 port table and returns the result of that
 * table.
 */

/** The person of the directory (CON-2). */
export interface DirectoryPortPerson {
  id: string;
  username: string;
  display_username: string;
  name: string | null;
  email: string | null;
  image: string | null;
  email_verified: string | null;
  school_id: string;
  status: string;
}

/** One credential of a person (SES-10). */
export interface DirectoryPortCredential {
  provider: string;
  password_hash: string;
  temporary_password_issued_at: string | null;
}

/** The subject of a sign-in: the person and its credentials (SES-10). */
export interface DirectoryPortLoginSubject {
  person: DirectoryPortPerson;
  credentials: DirectoryPortCredential[];
}

/**
 * The school of a person (ACC-5).
 * `role` is the membership role of that school for the requested program, or
 * null when no membership of the program resolves there.
 */
export interface DirectoryPortSchool {
  school_id: string;
  version: number;
  role?: string | null;
}

/**
 * The sign-in context of a person (SES-3, ACC-5).
 * `role` is null when no membership resolves for the requested program (D35).
 * `isStudent` is the person kind: a live STUDENT membership in any school,
 * whatever the program. A mock without the value keeps the role-based fallback.
 */
export interface DirectoryPortSignIn {
  role: string | null;
  schools: DirectoryPortSchool[];
  activeSchoolId: string | null;
  access: unknown;
  isStudent?: boolean;
}

/** The session row of a validation (SES-7). */
export interface DirectoryPortSession {
  id: string;
  person_id: string;
  school_id: string | null;
  expires_at: string;
  auth_strength: string;
  idle_timeout_seconds: number | null;
  last_seen_at: string | null;
  created_at: string;
  origin_program: string | null;
  class_id: string | null;
  class_login_session_id: string | null;
}

/** The result of a validation (SES-7, D35: the role is null with no live membership). */
export interface DirectoryPortValidation {
  session: DirectoryPortSession;
  person: DirectoryPortPerson;
  role: string | null;
  liveMembershipForActiveSchool: boolean;
  access: unknown;
  schoolVersion: number;
  classLogin: unknown;
}

/** One live session of the roster (FR-1, `roster.ts:79`). */
export interface DirectoryPortLiveSession {
  personId: string;
  sessionId: string;
  createdAt: string;
  lastSeenAt: string | null;
  expiresAt: string;
  idleTimeoutSeconds: number | null;
}

/** The live sessions of the given people (FR-1). */
export interface DirectoryPortLiveSessions {
  sessions: DirectoryPortLiveSession[];
}

/** The request of a legacy-credential adoption (section 6.1). */
export interface DirectoryPortAdoptLegacyRequest {
  personId: string;
  passwordHash: string;
}

/** The request of a credential replacement (section 6.1). */
export interface DirectoryPortReplaceCredentialRequest {
  personId: string;
  passwordHash: string;
}

/** The request of a person lock (SES-3, LCK-1). */
export interface DirectoryPortLockPersonRequest {
  personId: string;
}

/** The request of a session delete by the hash of the token (SES-6). */
export interface DirectoryPortDeleteByTokenHashRequest {
  tokenHash: string;
}

/** The request of a session delete by its id (SES-15). */
export interface DirectoryPortSessionIdRequest {
  sessionId: string;
}

/** The request of a session delete by the class login (SES-14). */
export interface DirectoryPortDeleteByClassLoginRequest {
  classLoginSessionId: string;
}

/** The request of a person (SES-3). */
export interface DirectoryPortPersonRequest {
  personId: string;
}

/** The request of the oldest sessions of a person (SES-4). */
export interface DirectoryPortDeleteOldestRequest {
  personId: string;
  now: string | Date;
  keep?: number;
  count?: number;
}

/** The request of a session touch (SES-15). */
export interface DirectoryPortTouchSessionRequest {
  sessionId: string;
  lastSeenAt: string | Date;
}

/** The request of an active school (ACC-5). */
export interface DirectoryPortSetActiveSchoolRequest {
  personId?: string;
  sessionId?: string;
  schoolId: string;
}

/** The request of the live sessions of people (FR-1). */
export interface DirectoryPortLiveSessionsRequest {
  personIds: string[];
  now?: string;
}

/** The request of a sign-in subject (SES-10). */
export interface DirectoryPortFindLoginSubjectRequest {
  username?: string;
  canonical?: string;
}

/**
 * The request of one counted failure of a sign-in rate-limit bucket
 * (FR-7, SES-16). The port counts the failure in one statement, so parallel
 * failures add up, and starts a new window when the stored window ended.
 */
export interface DirectoryPortRecordFailureRequest {
  /** The bucket kind. */
  kind: "username" | "ip";
  /** The bare identifier of the bucket. */
  identifier: string;
  /** The request clock. */
  now: string | Date;
  /** The window length in milliseconds. */
  windowMs: number;
}

/**
 * The entry of one audit row that a writer appends on a port transaction
 * (SEC-4). The row keeps ids only, never a secret (PRV-5).
 */
export interface DirectoryAuditAppendEntry {
  /** The machine-readable action name. */
  action: string;
  /** The person id of the actor, or null. */
  actorPersonId: string | null;
  /** The staff id of the actor, or null. */
  actorStaffId: string | null;
  /** The kind of the target row. */
  targetType: string;
  /** The id of the target row, or null. */
  targetId: string | null;
  /** The school of the write, or null. */
  schoolId: string | null;
  /** The refusal or change reason, or null. */
  reason?: string | null;
  /** Ids and enums only; never a username, e-mail, name or secret. */
  metadata?: Record<string, unknown>;
}

/** The port that mode `directory` reaches the data through (FR-15). */
export interface DirectoryPort {
  /** Runs the members of the port in one database transaction (SES-3, SES-14, LCK-1). */
  transaction<T>(run: (port: DirectoryPort) => Promise<T>): Promise<T>;
  /** Locks the row of one person (SES-3, LCK-1). */
  lockPerson(request: DirectoryPortLockPersonRequest): Promise<void>;
  /** Finds the person and the credentials of a username (SES-10). */
  findLoginSubject(request: DirectoryPortFindLoginSubjectRequest): Promise<DirectoryPortLoginSubject | null>;
  /** Adopts a legacy hash into the credential provider (section 6.1). */
  adoptLegacyCredential(request: DirectoryPortAdoptLegacyRequest): Promise<void>;
  /** Replaces the credential of a person (section 6.1). */
  replaceCredential(request: DirectoryPortReplaceCredentialRequest): Promise<void>;
  /**
   * Resolves the sign-in context of a person (ACC-5, MEM-2).
   * With `schoolId`, `role`, `activeSchoolId` and `access` describe that one
   * school, so a caller can apply its access decision before it reports a
   * state. `schools` and `isStudent` keep the full read.
   */
  resolveSignIn(request: {
    personId: string;
    program?: DirectoryProgram;
    now?: string | Date;
    schoolId?: string;
  }): Promise<DirectoryPortSignIn>;
  /** Returns a student sign-in, a refusal or null for invalid credentials (SES-10, SES-14). */
  resolveStudentLogin(request: DirectoryResolveStudentLoginRequest): Promise<DirectoryResolveStudentLoginResult>;
  /** Creates one session row (SES-2, SES-14). */
  createSession(request: DirectoryCreateSessionRequest): Promise<void>;
  /** Closes one class login (SES-14). */
  closeClassLogin(request: {
    classLoginSessionId: string;
    now: string | Date;
  }): Promise<void>;
  /** Counts only the sessions live at the caller’s instant (SES-4). */
  countLiveSessions(request: {
    personId: string;
    now: string | Date;
  }): Promise<number>;
  /** Deletes the other sessions of a person (SES-3). */
  deleteOtherSessions(request: DirectoryPortPersonRequest): Promise<void>;
  /** Deletes only the oldest sessions live at the caller’s instant (SES-4). */
  deleteOldestSessions(request: DirectoryPortDeleteOldestRequest): Promise<void>;
  /** Deletes the session of the hash of the token (SES-6). */
  deleteSessionByTokenHash(request: DirectoryPortDeleteByTokenHashRequest): Promise<void>;
  /** Deletes the sessions of one class login (SES-14). */
  deleteSessionsByClassLogin(request: DirectoryPortDeleteByClassLoginRequest): Promise<void>;
  /** Deletes one expired session (SES-15). */
  deleteExpiredSession(request: DirectoryPortSessionIdRequest): Promise<void>;
  /** Validates one session token (SES-7, SES-15). */
  validateSession(request: {
    tokenHash: string;
    program?: DirectoryProgram;
    now?: string | Date;
  }): Promise<DirectoryPortValidation | null>;
  /** Writes the last-seen time of one session (SES-15). */
  touchSession(request: DirectoryPortTouchSessionRequest): Promise<void>;
  /** Sets the active school and returns the number of updated session rows (ACC-5). */
  setActiveSchool(request: DirectoryPortSetActiveSchoolRequest): Promise<number>;
  /**
   * Appends one audit row on the database transaction of this port
   * (SEC-4). The audit writer calls this member through the
   * transaction handle, so a rollback or a commit failure removes the row.
   * @param entry The audit row fields.
   * @returns Resolves when the row is inserted on the transaction.
   */
  appendAuditEvent(entry: DirectoryAuditAppendEntry): Promise<void>;
  /** Reads one bucket of the sign-in rate limit (SES-16). */
  getRateLimit(request: DirectoryRateLimitPortArgs): Promise<DirectoryLoginRateLimitRow | null>;
  /** Writes one bucket of the sign-in rate limit (SES-16). */
  putRateLimit(row: DirectoryLoginRateLimitRow): Promise<void>;
  /**
   * Counts one failure of a bucket in one statement (FR-7, SES-16).
   * Parallel failures add up, and a window that ended starts again at one.
   */
  recordRateLimitFailure(request: DirectoryPortRecordFailureRequest): Promise<void>;
  /** Reads the live sessions of the given people (FR-1). */
  liveSessionsForPeople(request: DirectoryPortLiveSessionsRequest): Promise<DirectoryPortLiveSessions>;
}
