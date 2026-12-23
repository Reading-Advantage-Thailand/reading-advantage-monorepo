import { z } from "zod";
import {
  bangkokDaySchema,
  directoryAuthStrengthSchema,
  directoryIdSchema,
  directoryProgramSchema,
  directorySubjectSchema,
  directoryUuidSchema,
  isoTimestampSchema,
} from "./common.js";

/**
 * The projected summaries of the directory (CON-2).
 *
 * A summary sits apart from the row contracts. It may add derived fields and
 * it never holds a token, a token hash, a password, a picture hash, a card
 * hash or a class code hash (SES-2). A table that holds a secret has only a
 * summary here, never a row contract.
 */

/**
 * One credential of one person.
 *
 * The projection holds no password hash, and the schema is strict, so a hash
 * field fails the parse.
 */
export const directoryCredentialSummarySchema = z
  .object({
    person_id: directoryIdSchema,
    provider: z.string().min(1),
    temporary_password_issued_at: isoTimestampSchema.nullable().default(null),
    created_at: isoTimestampSchema.optional(),
    updated_at: isoTimestampSchema.optional(),
  })
  .strict();

/** One credential of one person. */
export type DirectoryCredentialSummary = z.infer<
  typeof directoryCredentialSummarySchema
>;

/**
 * One student credential of one person.
 *
 * The projection holds no picture hash and no card token hash. The schema is
 * strict, so a hash field fails the parse.
 */
export const directoryStudentCredentialSummarySchema = z
  .object({
    person_id: directoryIdSchema,
    school_id: directoryUuidSchema,
    failed_count: z.number().int().nonnegative(),
    locked_until: isoTimestampSchema.nullable().default(null),
    rotated_at: isoTimestampSchema.nullable().default(null),
    created_at: isoTimestampSchema.optional(),
    updated_at: isoTimestampSchema.optional(),
  })
  .strict();

/** One student credential of one person. */
export type DirectoryStudentCredentialSummary = z.infer<
  typeof directoryStudentCredentialSummarySchema
>;

/**
 * One class login session of one class.
 *
 * The projection holds no class code hash. The schema is strict, so a hash
 * field fails the parse.
 */
export const directoryClassLoginSessionSummarySchema = z
  .object({
    id: directoryUuidSchema,
    school_id: directoryUuidSchema,
    class_id: directoryUuidSchema,
    teacher_id: directoryIdSchema,
    starts_at: isoTimestampSchema,
    expires_at: isoTimestampSchema,
    closed_at: isoTimestampSchema.nullable().default(null),
    created_at: isoTimestampSchema.optional(),
    updated_at: isoTimestampSchema.optional(),
  })
  .strict();

/** One class login session of one class. */
export type DirectoryClassLoginSessionSummary = z.infer<
  typeof directoryClassLoginSessionSummarySchema
>;

/**
 * One session of one signed-in person (SES-2, SES-5, SES-14).
 *
 * `school_id` projects the `active_school_id` column of the session row
 * (CON-2). A `code_only` session also names its class, its class login and its
 * origin program (SES-14). The refinement refuses a `code_only` summary
 * without that scope. The schema is strict, so a token, a token hash or a
 * password field fails the parse.
 */
export const directorySessionSummarySchema = z
  .object({
    id: directoryIdSchema,
    person_id: directoryIdSchema,
    school_id: directoryUuidSchema.nullable(),
    expires_at: isoTimestampSchema,
    auth_strength: directoryAuthStrengthSchema,
    idle_timeout_seconds: z.number().int().nonnegative().nullish(),
    last_seen_at: isoTimestampSchema.nullish(),
    origin_program: directoryProgramSchema.nullish(),
    class_id: directoryUuidSchema.nullish(),
    class_login_session_id: directoryUuidSchema.nullish(),
    ip_address: z.string().min(1).nullish(),
    user_agent: z.string().nullish(),
    created_at: isoTimestampSchema.optional(),
  })
  .strict()
  .superRefine((session, ctx) => {
    if (session.auth_strength !== "code_only") return;
    const missing = (["class_id", "class_login_session_id", "origin_program"] as const).filter(
      (field) => session[field] === null || session[field] === undefined,
    );
    for (const field of missing) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [field],
        message: "A code_only session names its class, class login and program",
      });
    }
  });

/** One session of one signed-in person. */
export type DirectorySessionSummary = z.infer<
  typeof directorySessionSummarySchema
>;

/** The summary of the signed-in person. */
export const directoryPersonSummarySchema = z.object({
  id: directoryIdSchema,
  username: z.string().min(1),
  display_username: z.string().min(1),
  name: z.string().nullable(),
  school_id: directoryUuidSchema,
});

/** The summary of the signed-in person. */
export type DirectoryPersonSummary = z.infer<
  typeof directoryPersonSummarySchema
>;

/** The answer of one sign-in. */
export const directorySignInResponseSchema = z.object({
  session: directorySessionSummarySchema,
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
    session: directorySessionSummarySchema.nullable(),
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

/**
 * One seat of one student with the dates of its licence (CON-2).
 *
 * The seat row has no date column (REL-1). This summary adds the `starts_on`
 * and `ends_on` of the licence so a caller can judge the term (ACC-7).
 */
export const directorySeatSummarySchema = z
  .object({
    id: directoryUuidSchema,
    school_id: directoryUuidSchema,
    licence_id: directoryUuidSchema,
    person_id: directoryIdSchema,
    subject: directorySubjectSchema,
    term_key: z.string().min(1),
    assigned_at: isoTimestampSchema,
    released_at: isoTimestampSchema.nullable(),
    licence_starts_on: bangkokDaySchema,
    licence_ends_on: bangkokDaySchema,
  })
  .superRefine((seat, ctx) => {
    if (
      seat.released_at !== null &&
      Date.parse(seat.released_at) < Date.parse(seat.assigned_at)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["released_at"],
        message: "A seat is released at or after the time it was assigned",
      });
    }
    if (seat.licence_ends_on < seat.licence_starts_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["licence_ends_on"],
        message: "A licence ends on or after the day it starts",
      });
    }
  });

/** One seat of one student with the dates of its licence. */
export type DirectorySeatSummary = z.infer<typeof directorySeatSummarySchema>;

/** The result of one seat request. */
export const directorySeatResultSchema = z.object({
  seat_id: directoryUuidSchema,
  person_id: directoryIdSchema,
  school_id: directoryUuidSchema,
  licence_id: directoryUuidSchema,
  subject: directorySubjectSchema,
  term_key: z.string().min(1),
  assigned_at: isoTimestampSchema,
  already_held: z.boolean(),
});

/** The result of one seat request. */
export type DirectorySeatResult = z.infer<typeof directorySeatResultSchema>;

/** The reasons a seat request can fail. */
export const DIRECTORY_SEAT_REFUSAL_REASONS = [
  "seat_held",
  "licence_missing",
  "licence_inactive",
  "licence_out_of_term",
  "licence_full",
  "person_not_a_student",
] as const;

/** One reason a seat request can fail. */
export const directorySeatRefusalReasonSchema = z.enum(
  DIRECTORY_SEAT_REFUSAL_REASONS,
);

/** One reason a seat request can fail. */
export type DirectorySeatRefusalReason = z.infer<
  typeof directorySeatRefusalReasonSchema
>;

/** The result of one seat request that failed. */
export const directorySeatRefusalSchema = z.object({
  seat_id: directoryUuidSchema.nullable(),
  reason: directorySeatRefusalReasonSchema,
  seat_count: z.number().int().nonnegative().nullable(),
  used_seats: z.number().int().nonnegative().nullable(),
});

/** The result of one seat request that failed. */
export type DirectorySeatRefusal = z.infer<typeof directorySeatRefusalSchema>;

/**
 * The result of one seat release that ran (SEAT-4).
 *
 * `already_released` is true when the seat was released before. The call
 * then changes nothing and writes no audit row.
 */
export const directorySeatReleaseResultSchema = z.object({
  seat_id: directoryUuidSchema,
  released_at: isoTimestampSchema,
  already_released: z.boolean(),
});

/** The result of one seat release that ran. */
export type DirectorySeatReleaseResult = z.infer<
  typeof directorySeatReleaseResultSchema
>;

/** The reasons a seat release can fail. */
export const DIRECTORY_SEAT_RELEASE_REFUSAL_REASONS = [
  "seat_not_found",
] as const;

/** One reason a seat release can fail. */
export const directorySeatReleaseRefusalReasonSchema = z.enum(
  DIRECTORY_SEAT_RELEASE_REFUSAL_REASONS,
);

/** The result of one seat release that failed. */
export const directorySeatReleaseRefusalSchema = z.object({
  seat_id: directoryUuidSchema,
  reason: directorySeatReleaseRefusalReasonSchema,
});

/** The result of one seat release that failed. */
export type DirectorySeatReleaseRefusal = z.infer<
  typeof directorySeatReleaseRefusalSchema
>;
