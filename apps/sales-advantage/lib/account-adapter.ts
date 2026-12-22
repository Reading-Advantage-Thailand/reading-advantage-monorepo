import type { Role } from "@reading-advantage/auth";
import { recordAuditEvent } from "@reading-advantage/auth";
import {
  checkRateLimit,
  checkRateLimitByIp,
  recordFailureForBucket,
  resetLimit,
} from "@reading-advantage/auth/rate-limit";
import { createAccountAdapter } from "@reading-advantage/auth/account-adapter";
import { db } from "@reading-advantage/db";

/**
 * The account adapter of Sales, in mode local over the shared database (D25).
 *
 * The session members read, end and create sessions. The audit writer and the
 * login rate limit are the legacy functions of this app.
 */
export const accountAdapter = createAccountAdapter({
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
