import { z } from "zod";
import {
  directoryAuthStrengthSchema,
  directoryIdSchema,
  directoryProgramSchema,
  isoTimestampSchema,
} from "./common.js";

/**
 * The session contracts of the directory (SES-2, SES-5, SES-7).
 *
 * No contract of this file holds a token, a token hash, or a password. The
 * directory stores the hash of the token, and the hash never leaves the
 * database.
 */

/**
 * One session of one signed-in person.
 *
 * The schema is strict, so a token, a token hash, or a password field fails
 * the parse (SES-2).
 */
export const directorySessionSchema = z
  .object({
    id: directoryIdSchema,
    person_id: directoryIdSchema,
    school_id: z.string().min(1).nullable(),
    expires_at: isoTimestampSchema,
    auth_strength: directoryAuthStrengthSchema,
    idle_timeout_seconds: z.number().int().nonnegative().nullish(),
    last_seen_at: isoTimestampSchema.nullish(),
    origin_program: directoryProgramSchema.nullish(),
    ip_address: z.string().min(1).nullish(),
    user_agent: z.string().nullish(),
    created_at: isoTimestampSchema.optional(),
  })
  .strict();

/** One session of one signed-in person. */
export type DirectorySession = z.infer<typeof directorySessionSchema>;

/** The request of one sign-in by username and password (SES-10). */
export const directorySignInRequestSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  program: directoryProgramSchema.optional(),
  school_id: z.string().min(1).optional(),
});

/** The request of one sign-in by username and password. */
export type DirectorySignInRequest = z.infer<
  typeof directorySignInRequestSchema
>;

/** The summary of the signed-in person. */
export const directoryPersonSummarySchema = z.object({
  id: directoryIdSchema,
  username: z.string().min(1),
  display_username: z.string().min(1),
  name: z.string().nullable(),
  school_id: z.string().min(1),
});

/** The summary of the signed-in person. */
export type DirectoryPersonSummary = z.infer<
  typeof directoryPersonSummarySchema
>;

/** The answer of one sign-in. */
export const directorySignInResponseSchema = z.object({
  session: directorySessionSchema,
  person: directoryPersonSummarySchema,
});

/** The answer of one sign-in. */
export type DirectorySignInResponse = z.infer<
  typeof directorySignInResponseSchema
>;

/** The reasons a session check can refuse a request (SES-7). */
export const DIRECTORY_SESSION_REFUSAL_REASONS = [
  "no_session",
  "session_expired",
  "session_unknown",
  "person_inactive",
  "school_inactive",
  "directory_unreachable",
] as const;

/** One reason a session check refuses a request. */
export const directorySessionRefusalReasonSchema = z.enum(
  DIRECTORY_SESSION_REFUSAL_REASONS,
);

/** One reason a session check refuses a request. */
export type DirectorySessionRefusalReason = z.infer<
  typeof directorySessionRefusalReasonSchema
>;

/**
 * The result of one session check (SES-7).
 *
 * A valid check holds no reason. A refused check holds a reason and no
 * session.
 */
export const directorySessionCheckSchema = z
  .object({
    valid: z.boolean(),
    reason: directorySessionRefusalReasonSchema.nullable(),
    session: directorySessionSchema.nullable(),
    checked_at: isoTimestampSchema,
  })
  .superRefine((check, ctx) => {
    if (check.valid && check.reason !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "A valid check holds no reason",
      });
    }
    if (!check.valid && check.reason === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "A refused check holds a reason",
      });
    }
  });

/** The result of one session check. */
export type DirectorySessionCheck = z.infer<
  typeof directorySessionCheckSchema
>;
