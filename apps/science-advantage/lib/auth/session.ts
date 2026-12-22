import { cookies } from 'next/headers';
import { db } from '@reading-advantage/db';
import {
  getSession as sharedGetSession,
  recordAuditEvent,
} from '@reading-advantage/auth';
import type { Role, Session, CreateSessionResult } from '@reading-advantage/auth';
import {
  checkRateLimit,
  checkRateLimitByIp,
  recordFailureForBucket,
  resetLimit,
} from '@reading-advantage/auth/rate-limit';
import { createAccountAdapter } from '@reading-advantage/auth/account-adapter';
import { env } from '@/lib/env';
import { setRequestContextUserId } from '@/lib/observability/context';

const SESSION_DURATION_SECONDS = 7 * 24 * 60 * 60;

/** The account adapter of this app, in mode local over the shared database (D25). */
const accountAdapter = createAccountAdapter({
  store: 'local',
  db,
  audit: {
    record: (event) =>
      recordAuditEvent(
        {
          actorUserId: event.actorPersonId,
          actorRole: (event.actorRole ?? null) as Role | null,
          ipAddress: event.ipAddress ?? null,
          userAgent: event.userAgent ?? null,
        },
        {
          action: event.action,
          ...(event.targetType ? { targetType: event.targetType } : {}),
          ...(event.targetId ? { targetId: event.targetId } : {}),
          ...(event.metadata ? { metadata: event.metadata } : {}),
        },
      ),
  },
  rateLimit: {
    consume: async ({ kind, key }) => {
      const check = kind === 'username' ? await checkRateLimit(key) : await checkRateLimitByIp(key);
      return {
        allowed: check.allowed,
        remaining: check.allowed ? (kind === 'username' ? 5 : 30) : 0,
        retry_after_seconds: check.allowed ? null : (check.retriesAfter ?? 60),
        ...(check.captchaRequired !== undefined ? { captchaRequired: check.captchaRequired } : {}),
      };
    },
    recordFailure: ({ kind, key }) => recordFailureForBucket(kind, key),
    resetLimit: ({ username, ip }) => resetLimit(username, ip),
  },
  production: env.NODE_ENV === 'production',
  now: () => new Date(),
});

/**
 * Create a new session for a user (delegates to shared auth with local db).
 *
 * Exempted from the SP-3 TenantDB-adoption guard: the `sessions` table is
 * registered as EXEMPT in `packages/domain/src/tenant-registry.ts` (auth
 * infrastructure is intentionally global — sessions are not school-scoped).
 * The raw `db` import is the documented bypass for this EXEMPT table.
 */
export async function createSession(userId: string): Promise<CreateSessionResult> {
  const created = await accountAdapter.session.create({ userId, executor: db });
  // The adapter result holds the session; the legacy shape also carries the user of the token.
  const session = await sharedGetSession(db, created.token);
  return {
    id: created.id,
    userId,
    token: created.token,
    expiresAt: new Date(created.expiresAt),
    authStrength: created.authStrength,
    user: session?.user ?? ({ id: userId } as unknown as CreateSessionResult['user']),
  };
}

/**
 * Set session cookie.
 */
export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  const { cookie } = await accountAdapter.setSessionCookie({
    token,
    expiresAt: new Date(Date.now() + SESSION_DURATION_SECONDS * 1000).toISOString(),
  });
  cookieStore.set(cookie.name, cookie.value ?? '', {
    httpOnly: cookie.httpOnly,
    secure: cookie.secure,
    sameSite: 'lax',
    ...(cookie.maxAge !== undefined ? { maxAge: cookie.maxAge } : {}),
    path: cookie.path,
  });
}

/**
 * Get session token from cookie.
 */
export async function getSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const { name } = await accountAdapter.readSessionCookie({ cookieHeader: null });
  const rawValue = cookieStore.get(name)?.value;
  if (!rawValue) return null;
  const { value } = await accountAdapter.readSessionCookie({
    cookieHeader: `${name}=${rawValue}`,
  });
  return value || null;
}

/**
 * Delete session cookie.
 */
export async function deleteSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const { cookie } = await accountAdapter.clearSessionCookie({});
  cookieStore.delete(cookie.name);
}

/**
 * Get current session from cookie (Next.js convenience wrapper).
 */
export async function getCurrentSession(): Promise<Session | null> {
  const token = await getSessionToken();
  const session = await sharedGetSession(db, token ?? undefined);
  if (session) {
    setRequestContextUserId(session.user.id);
  }
  return session;
}
