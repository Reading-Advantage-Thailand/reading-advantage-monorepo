import { recordAuditEvent, type Role, type UserContext } from "@reading-advantage/auth";
import {
  checkRateLimit,
  checkRateLimitByIp,
  recordFailureForBucket,
  resetLimit,
} from "@reading-advantage/auth/rate-limit";
import {
  createAccountAdapter,
  type AccountAdapter,
  type AccountCurrentUser,
} from "@reading-advantage/auth/account-adapter";
import { db } from "@reading-advantage/db";

/**
 * Returns the account adapter of Advantage Games, in mode local over the
 * shared database (D25). The adapter is built on each call so test wiring can
 * install its module mocks before the first call.
 * @returns The account adapter of the app.
 */
export function getAccountAdapter(): AccountAdapter {
  return createAccountAdapter({
    store: "local",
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
        const check = kind === "username" ? await checkRateLimit(key) : await checkRateLimitByIp(key);
        return {
          allowed: check.allowed,
          remaining: check.allowed ? (kind === "username" ? 5 : 30) : 0,
          retry_after_seconds: check.allowed ? null : (check.retriesAfter ?? 60),
          ...(check.captchaRequired !== undefined ? { captchaRequired: check.captchaRequired } : {}),
        };
      },
      recordFailure: ({ kind, key }) => recordFailureForBucket(kind, key),
      resetLimit: ({ username, ip }) => resetLimit(username, ip),
    },
    production: process.env.NODE_ENV === "production",
    now: () => new Date(),
  });
}

/**
 * Maps the current user of the account adapter to the user context of the app.
 * Mode local builds the account from a validated session, so every field of the
 * user context is present (see `toCurrentUser` in the adapter session members).
 * @param account The current user of the account adapter.
 * @returns The user context of the app.
 */
export function toUserContext(account: AccountCurrentUser): UserContext {
  return {
    id: account.id,
    username: account.username,
    name: account.name ?? null,
    role: account.role as Role,
    schoolId: account.schoolId,
    xp: account.xp ?? 0,
    level: account.level ?? 1,
    cefrLevel: account.cefrLevel ?? "",
  };
}
