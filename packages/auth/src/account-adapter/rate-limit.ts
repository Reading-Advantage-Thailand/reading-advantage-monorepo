import type {
  DirectoryLoginRateLimitRow,
  DirectoryRateLimitPortArgs,
} from "@reading-advantage/types/directory";
import {
  directoryRateLimitRequestSchema,
  toDirectoryRateLimitPortArgs,
} from "@reading-advantage/types/directory";
import {
  checkRateLimit,
  checkRateLimitByIp,
  configurePostgresRateLimiter,
  getIpRateLimitConfig,
  getRateLimitConfig,
  isRateLimitStoreConfigured,
  recordFailureForBucket,
  resetLimit as legacyResetLimit,
} from "../rate-limit.js";
import type {
  AccountRateLimit,
  AccountRateLimitCheck,
  AccountRateLimitRequest,
} from "./contracts.js";
import type { DirectoryPortRecordFailureRequest } from "./port.js";

/**
 * The login rate limit of the adapter (FR-7, SES-16, D32).
 *
 * Mode `directory` is selected when the handle carries `getRateLimit` of the
 * port. Mode `local` resolves the legacy module store of
 * `packages/auth/src/rate-limit.ts` at call time.
 */

/** The length of one bucket window in milliseconds (SES-16). */
const WINDOW_MS = 15 * 60 * 1000;

/** The maximum failures of one bucket inside its window (SES-16). */
const MAX_ATTEMPTS: Record<"username" | "ip", number> = {
  username: 5,
  ip: 30,
};

/** The rate limit that `createLoginRateLimit` returns (D32). */
export type LoginRateLimit = AccountRateLimit & {
  resetLimit: NonNullable<AccountRateLimit["resetLimit"]>;
};

/** The directory port members that the limiter calls (SES-16). */
interface DirectoryRateLimitPort {
  getRateLimit(request: DirectoryRateLimitPortArgs): Promise<DirectoryLoginRateLimitRow | null>;
  putRateLimit(row: DirectoryLoginRateLimitRow): Promise<void>;
  /**
   * Counts one failure in one statement when the port offers it (FR-7, SES-16).
   * A port without the member keeps the read-then-write path below.
   */
  recordRateLimitFailure?(request: DirectoryPortRecordFailureRequest): Promise<void>;
}

/**
 * Tells whether a handle is the directory port of the rate limit (SES-16).
 * @param db The handle of the limiter.
 * @returns True when the handle has `getRateLimit`.
 */
function isDirectoryRateLimitPort(db: unknown): db is DirectoryRateLimitPort {
  return (
    typeof db === "object" &&
    db !== null &&
    typeof (db as { getRateLimit?: unknown }).getRateLimit === "function"
  );
}

/**
 * Builds the login rate limit of mode `directory` (FR-7, SES-16, D32).
 *
 * The directory limiter holds `consume` and `recordFailure` only. No call
 * resets a bucket: a bucket ends with its window.
 * @param port The directory port.
 * @param now The clock of the limiter.
 * @returns The rate limit calls of the adapter.
 */
function createDirectoryLoginRateLimit(
  port: DirectoryRateLimitPort,
  now: () => Date,
): LoginRateLimit {
  return {
    consume: async (input: AccountRateLimitRequest) => {
      const request = directoryRateLimitRequestSchema.parse(input);
      const args = toDirectoryRateLimitPortArgs(request);
      const max = MAX_ATTEMPTS[request.kind];
      const row = await port.getRateLimit(args);
      if (!row) {
        return { allowed: true, remaining: max, retry_after_seconds: null };
      }
      const nowMs = now().getTime();
      const windowStart = new Date(row.window_start).getTime();
      const elapsed = nowMs - windowStart;
      if (elapsed >= WINDOW_MS) {
        return { allowed: true, remaining: max, retry_after_seconds: null };
      }
      if (row.failed_count >= max) {
        return {
          allowed: false,
          remaining: 0,
          retry_after_seconds: Math.max(1, Math.ceil((WINDOW_MS - elapsed) / 1000)),
        };
      }
      return {
        allowed: true,
        remaining: Math.max(0, max - row.failed_count),
        retry_after_seconds: null,
      };
    },

    recordFailure: async (input: AccountRateLimitRequest) => {
      const request = directoryRateLimitRequestSchema.parse(input);
      const args = toDirectoryRateLimitPortArgs(request);
      const nowMs = now().getTime();
      const nowIso = new Date(nowMs).toISOString();
      // FR-7, SES-16: the directory port counts the failure in one statement,
      // so parallel failures cannot under-count and a window that ended starts
      // again at one. A port without the member keeps the older path.
      if (typeof port.recordRateLimitFailure === "function") {
        await port.recordRateLimitFailure({ ...args, now: nowIso, windowMs: WINDOW_MS });
        return;
      }
      const row = await port.getRateLimit(args);
      if (!row || nowMs - new Date(row.window_start).getTime() >= WINDOW_MS) {
        await port.putRateLimit({
          identifier: request.key,
          kind: request.kind,
          failed_count: 1,
          window_start: nowIso,
          last_attempt_at: nowIso,
        });
        return;
      }
      await port.putRateLimit({
        identifier: request.key,
        kind: request.kind,
        failed_count: row.failed_count + 1,
        window_start: row.window_start,
        last_attempt_at: nowIso,
      });
    },
  } as unknown as LoginRateLimit;
}

/**
 * Builds the login rate limit of mode `local` (FR-7, D32).
 *
 * The limiter reads the legacy module store at call time, so a
 * `configureRateLimiter` call after the build applies to every call. When no
 * store is configured yet, it binds the Postgres store of `db` as
 * `configurePostgresRateLimiter` does today.
 * @param db The main handle of mode local.
 * @returns The rate limit calls of the adapter.
 */
function createLocalLoginRateLimit(db: unknown): LoginRateLimit {
  if (!isRateLimitStoreConfigured()) {
    configurePostgresRateLimiter(db as Parameters<typeof configurePostgresRateLimiter>[0]);
  }
  return {
    consume: async (input) => {
      const request = directoryRateLimitRequestSchema.parse(input);
      const check =
        request.kind === "username"
          ? await checkRateLimit(request.key)
          : await checkRateLimitByIp(request.key);
      const config = request.kind === "username" ? getRateLimitConfig() : getIpRateLimitConfig();
      const result: AccountRateLimitCheck = {
        allowed: check.allowed,
        remaining: check.allowed ? config.maxAttempts : 0,
        retry_after_seconds: check.allowed ? null : (check.retriesAfter ?? 60),
        captchaRequired: check.captchaRequired === true,
      };
      return result;
    },

    recordFailure: async (input) => {
      const request = directoryRateLimitRequestSchema.parse(input);
      await recordFailureForBucket(request.kind, request.key);
    },

    resetLimit: async (request) => {
      await legacyResetLimit(request.username, request.ip);
    },
  };
}

/**
 * Builds the login rate limit of the adapter (FR-7, SES-16, D32).
 * @param deps `{ db, now }`: the main handle in mode local, the port in mode directory.
 * @returns The rate limit calls of the adapter.
 */
export function createLoginRateLimit(deps: {
  db: unknown;
  now?: () => Date;
}): LoginRateLimit {
  const now = deps.now ?? (() => new Date());
  if (isDirectoryRateLimitPort(deps.db)) {
    return createDirectoryLoginRateLimit(deps.db, now);
  }
  return createLocalLoginRateLimit(deps.db);
}
