import { z } from "zod";
import { directoryRateLimitKindSchema } from "./common.js";

/**
 * The login rate limit calls of the auth adapter (SES-16).
 *
 * The adapter holds two buckets for each sign-in: one for the username and one
 * for the IP address. The full set of calls is `consume` and `recordFailure`.
 * `consume` reads a bucket and counts nothing. `recordFailure` counts one
 * failure. No call resets a bucket: a bucket ends with its window.
 */

/** The request of one rate limit call: the bucket kind and its key. */
export const directoryRateLimitRequestSchema = z.object({
  kind: directoryRateLimitKindSchema,
  key: z.string().min(1),
});

/** The request of one rate limit call. */
export type DirectoryRateLimitRequest = z.infer<
  typeof directoryRateLimitRequestSchema
>;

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
