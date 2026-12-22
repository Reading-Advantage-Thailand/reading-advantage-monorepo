import { boundAccountRequestMeta, studentSessionOptions } from "@reading-advantage/auth";
import type { DB } from "../index.js";
import { auditStudentLogin } from "./audit.js";
import type { AuthStrength, StudentSignInOutput } from "./contracts.js";
import type { RequestMeta } from "./class-session.js";

/** Result of a student sign-in: the contract output plus the raw session token for the cookie. */
export type StudentSignInResult = StudentSignInOutput & { token: string; expiresAt: Date };

/** The transaction handle that a caller passes as the executor of a revoke (D25). */
export type StudentLoginTransaction = Parameters<Parameters<DB["transaction"]>[0]>[0];

/** The main handle or the caller transaction of a revoke (D25). */
export type StudentLoginExecutor = DB | StudentLoginTransaction;

/** The session creation member that a student sign-in uses (D25). The domain imports no adapter module. */
export interface StudentSessionCreateAdapter {
  session: {
    create(request: {
      userId: string;
      authStrength?: AuthStrength;
      expiresAt?: string;
      idleTimeoutSeconds?: number;
      singleDevice?: boolean;
      ipAddress?: string;
      userAgent?: string;
      executor: DB;
    }): Promise<{
      token: string;
      expiresAt: string;
      authStrength: "full" | "code_only";
    }>;
  };
}

/** The session revocation member that a student reset uses (D25). */
export interface StudentSessionRevokeAdapter {
  session: {
    revokeAll(request: { userId: string; executor: StudentLoginExecutor }): Promise<{ revoked: number }>;
  };
}

/** One live session as the adapter reports it (D25). */
export interface StudentLiveSession {
  personId: string;
  sessionId: string;
  createdAt: string;
  lastSeenAt: string | null;
  expiresAt: string;
  idleTimeoutSeconds: number | null;
}

/** The live session member that the roster read uses (D25). */
export interface StudentSessionLiveAdapter {
  session: {
    liveForPeople(request: {
      personIds: string[];
      now?: string;
      executor: DB;
    }): Promise<{ sessions: StudentLiveSession[] }>;
  };
}

/**
 * Creates the session of a student sign-in with the student session policy (FR-9: end of the
 * school day, 30 minutes idle, one device) and writes the `auth:login` audit entry.
 * Every student sign-in path that does not use the shared login calls this function.
 * @param params.db Database client.
 * @param params.userId The student user id.
 * @param params.meta Client IP and user agent.
 * @param params.authStrength Strength of the proof: `full` or `code_only`.
 * @param params.method The sign-in method, for the audit entry.
 * @param params.classroomId The class of the sign-in, for the audit entry. Empty for a QR card.
 * @param params.now Current time. Tests replace it.
 * @param params.adapter The account adapter of the caller (D25).
 * @returns The user, the auth strength, the raw token, and the expiry.
 */
export async function startStudentSession(params: {
  db: DB;
  userId: string;
  meta: RequestMeta;
  authStrength: AuthStrength;
  method: "picture" | "code_only" | "qr";
  classroomId?: string;
  now?: Date;
  adapter: StudentSessionCreateAdapter;
}): Promise<StudentSignInResult> {
  const { db, userId, meta, authStrength, method, classroomId, adapter } = params;
  const policy = studentSessionOptions(params.now);
  const requestMeta = boundAccountRequestMeta({ ip: meta.ip, userAgent: meta.userAgent });
  const created = await adapter.session.create({
    userId,
    authStrength,
    expiresAt: policy.expiresAt.toISOString(),
    idleTimeoutSeconds: policy.idleTimeoutSeconds,
    singleDevice: policy.singleDevice,
    ...(requestMeta.ip ? { ipAddress: requestMeta.ip } : {}),
    ...(requestMeta.userAgent ? { userAgent: requestMeta.userAgent } : {}),
    executor: db,
  });
  await auditStudentLogin(
    { userId, role: "STUDENT", ip: meta.ip, userAgent: meta.userAgent },
    "auth:login",
    { type: "user", id: userId },
    { method, ...(classroomId ? { classroomId } : {}), authStrength },
  );
  return {
    user: { id: userId, role: "STUDENT" },
    authStrength: created.authStrength,
    token: created.token,
    expiresAt: new Date(created.expiresAt),
  };
}
