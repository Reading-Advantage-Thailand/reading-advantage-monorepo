import { recordAuditEvent, type Role } from "@reading-advantage/auth";
import {
  checkRateLimit,
  checkRateLimitByIp,
  recordFailureForBucket,
  resetLimit,
} from "@reading-advantage/auth/rate-limit";
import { createAccountAdapter, type AccountAdapter } from "@reading-advantage/auth/account-adapter";
import { db } from "@reading-advantage/db";

let adapter: AccountAdapter | undefined;

/**
 * Returns the account adapter of Primary Advantage, in mode local over the shared
 * database (D25). Primary enables the three local-login options (D34). The build
 * is lazy so test wiring can install its module mocks before the first call.
 * @returns The account adapter of the app.
 */
export function getAccountAdapter(): AccountAdapter {
  adapter ??= createAccountAdapter({
    store: "local",
    db,
    legacyUsersPasswordFallback: true,
    studentSessionPolicy: true,
    temporaryPasswordChange: true,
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
  return adapter;
}
