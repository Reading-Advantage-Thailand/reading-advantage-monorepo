import { z } from "zod";
import { directoryRateLimitKindSchema } from "./common.js";

/**
 * The login rate limit calls of the auth adapter (SES-16).
 *
 * The adapter holds two buckets for each sign-in: one for the username and one
 * for the IP address. The full set of calls is `consume` and `recordFailure`.
 * `consume` reads a bucket and counts nothing. `recordFailure` counts one
 * failure. No call resets a bucket: a bucket ends with its window.
 *
 * SES-16, key translation. `key` is the bare identifier, the canonical
 * username or the IP address, and it holds no `kind:` prefix. The adapter
 * passes `kind` as `kind` and `key` as `identifier` to the port. The `kind:`
 * store key of `rate-limit.ts` is for `local` mode only.
 */

/** The request of one rate limit call: the bucket kind and its bare key. */
export const directoryRateLimitRequestSchema = z.object({
  kind: directoryRateLimitKindSchema,
  key: z.string().min(1),
});

/** The request of one rate limit call. */
export type DirectoryRateLimitRequest = z.infer<
  typeof directoryRateLimitRequestSchema
>;

/** The input of the port calls `getRateLimit` and `putRateLimit` (SES-16). */
export const directoryRateLimitPortArgsSchema = z.object({
  kind: directoryRateLimitKindSchema,
  identifier: z.string().min(1),
});

/** The input of the two port calls of the rate limit. */
export type DirectoryRateLimitPortArgs = z.infer<
  typeof directoryRateLimitPortArgsSchema
>;

/**
 * Translates one adapter request to the input of the port (SES-16).
 * @param request The adapter request with the bare key.
 * @returns The port input with `kind` and `identifier`.
 */
export function toDirectoryRateLimitPortArgs(
  request: DirectoryRateLimitRequest,
): DirectoryRateLimitPortArgs {
  return { kind: request.kind, identifier: request.key };
}

/**
 * Builds the store key of one bucket in `local` mode only (SES-16).
 *
 * The directory contract never uses this key. `rate-limit.ts` of the auth
 * package uses it for the local store.
 * @param kind The bucket kind.
 * @param key The bare identifier of the bucket.
 * @returns The store key in the form `kind:key`.
 */
export function toLocalRateLimitStoreKey(
  kind: DirectoryRateLimitPortArgs["kind"],
  key: string,
): string {
  return `${kind}:${key}`;
}

/**
 * The answer of `consume`.
 *
 * A bucket at the maximum inside its window refuses. `retry_after_seconds` is
 * then the time that remains in the window.
 */
export const directoryRateLimitCheckSchema = z
  .object({
    allowed: z.boolean(),
    remaining: z.number().int().nonnegative(),
    retry_after_seconds: z.number().int().positive().nullable().default(null),
  })
  .superRefine((check, ctx) => {
    if (check.allowed && check.retry_after_seconds !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["retry_after_seconds"],
        message: "An allowed check holds no retry time",
      });
    }
  });

/** The answer of `consume`. */
export type DirectoryRateLimitCheck = z.infer<
  typeof directoryRateLimitCheckSchema
>;
