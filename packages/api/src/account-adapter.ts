import { recordAuditEvent, type Role } from "@reading-advantage/auth";
import {
  createAccountAdapter,
  createLoginRateLimit,
  type AccountAdapter,
  type AccountAuditEvent,
} from "@reading-advantage/auth/account-adapter";
import { db } from "@reading-advantage/db";

/** The per-app login options of the shared api adapter (D34). */
export interface ApiLoginOptions {
  legacyUsersPasswordFallback?: boolean;
  studentSessionPolicy?: boolean;
  temporaryPasswordChange?: boolean;
}

let loginRateLimit: ReturnType<typeof createLoginRateLimit> | undefined;

/**
 * Returns the login rate limit of mode local, built on first use (FR-7, D32).
 * @returns The rate limit calls.
 */
function rateLimit(): ReturnType<typeof createLoginRateLimit> {
  loginRateLimit ??= createLoginRateLimit({ db });
  return loginRateLimit;
}

/**
 * Writes one adapter audit event through the api audit writer (SEC-4).
 * @param event The flat event of the adapter.
 * @returns Resolves when the row is written.
 */
async function writeAuditEvent(event: AccountAuditEvent): Promise<void> {
  await recordAuditEvent(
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
  );
}

/**
 * Builds the account adapter of the shared api (FR-1, FR-2, D25).
 *
 * Mode local is the default. The rate limit and the audit writer stay behind
 * function references, so a caller that needs only the session members never
 * reaches them.
 * @param options The per-app login options (D34).
 * @returns The adapter surface.
 */
export function createApiAccountAdapter(options: ApiLoginOptions = {}): AccountAdapter {
  return createAccountAdapter({
    store: "local",
    db,
    audit: { record: writeAuditEvent },
    rateLimit: {
      consume: (request) => rateLimit().consume(request),
      recordFailure: (request) => rateLimit().recordFailure(request),
      resetLimit: (request) => rateLimit().resetLimit(request),
    },
    production: process.env.NODE_ENV === "production",
    now: () => new Date(),
    ...options,
  });
}

/** The adapter of a shared api caller with no login option (FR-1). */
export const accountAdapter: AccountAdapter = createApiAccountAdapter();
