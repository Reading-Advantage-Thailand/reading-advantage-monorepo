import { z } from "zod";

/**
 * The shared parts of the directory contracts.
 *
 * The field names match the database columns of section 5.2 of the track
 * specification. The directory is a data service, so one name serves the
 * database and the wire.
 */

/** The learning programs of the directory (section 4). */
export const DIRECTORY_PROGRAMS = [
  "primary",
  "reading",
  "science",
  "math",
  "zhongwen",
  "storytime",
  "games",
] as const;

/** One learning program. */
export const directoryProgramSchema = z.enum(DIRECTORY_PROGRAMS);

/** One learning program. */
export type DirectoryProgram = z.infer<typeof directoryProgramSchema>;

/** The subjects a school buys (question Q1). */
export const DIRECTORY_SUBJECTS = [
  "english",
  "science",
  "math",
  "zhongwen",
] as const;

/** One subject. */
export const directorySubjectSchema = z.enum(DIRECTORY_SUBJECTS);

/** One subject. */
export type DirectorySubject = z.infer<typeof directorySubjectSchema>;

/**
 * The subject of each program (question Q1, question Q9).
 *
 * Primary, Reading, Storytime and Games all serve English, so they share one
 * English seat (SEAT-5). A caller never sends a subject with a program.
 */
export const DIRECTORY_PROGRAM_SUBJECTS = {
  primary: "english",
  reading: "english",
  storytime: "english",
  games: "english",
  science: "science",
  math: "math",
  zhongwen: "zhongwen",
} as const satisfies Record<DirectoryProgram, DirectorySubject>;

/**
 * Reads the subject of a program.
 * @param program The program key.
 * @returns The subject that the program serves.
 */
export function directorySubjectOfProgram(
  program: DirectoryProgram,
): DirectorySubject {
  return DIRECTORY_PROGRAM_SUBJECTS[program];
}

/** The roles of a membership (MEM-1). */
export const DIRECTORY_ROLES = ["STUDENT", "TEACHER", "ADMIN"] as const;

/** One membership role. */
export const directoryRoleSchema = z.enum(DIRECTORY_ROLES);

/** One membership role. */
export type DirectoryRole = z.infer<typeof directoryRoleSchema>;

/** The roles of a class member. */
export const DIRECTORY_CLASS_MEMBER_ROLES = ["student", "teacher"] as const;

/** One class member role. */
export const directoryClassMemberRoleSchema = z.enum(
  DIRECTORY_CLASS_MEMBER_ROLES,
);

/** One class member role. */
export type DirectoryClassMemberRole = z.infer<
  typeof directoryClassMemberRoleSchema
>;

/** The strengths of a session (SES-5). */
export const DIRECTORY_AUTH_STRENGTHS = ["full", "code_only"] as const;

/** One session strength. */
export const directoryAuthStrengthSchema = z.enum(DIRECTORY_AUTH_STRENGTHS);

/** One session strength. */
export type DirectoryAuthStrength = z.infer<typeof directoryAuthStrengthSchema>;

/**
 * The id of a directory row.
 *
 * The database stores a uuid for some tables and a text for others, so the
 * contract asks for a non-empty string.
 */
export const directoryIdSchema = z.string().min(1);

/** One id of a directory row. */
export type DirectoryId = z.infer<typeof directoryIdSchema>;

/**
 * The id of a row whose database column is `uuid` (CON-3).
 *
 * A stored id is a valid UUID. A fixture label is a separate field.
 */
export const directoryUuidSchema = z.string().uuid("A stored id is a UUID");

/** One UUID id of a directory row. */
export type DirectoryUuid = z.infer<typeof directoryUuidSchema>;

/** A Bangkok calendar day, written as YYYY-MM-DD (DSH-1). */
export const bangkokDaySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "A Bangkok day looks like YYYY-MM-DD");

/** One Bangkok calendar day. */
export type BangkokDay = z.infer<typeof bangkokDaySchema>;

/** A point in time with an offset, written as ISO 8601. */
export const isoTimestampSchema = z
  .string()
  .datetime({ offset: true, message: "A time needs an ISO 8601 offset" });

/** One point in time. */
export type IsoTimestamp = z.infer<typeof isoTimestampSchema>;

/** The status of a school (section 5.2). */
export const DIRECTORY_SCHOOL_STATUSES = [
  "active",
  "suspended",
  "closed",
] as const;

/** One school status. */
export const directorySchoolStatusSchema = z.enum(DIRECTORY_SCHOOL_STATUSES);

/** The status of a person (section 5.2). */
export const DIRECTORY_PERSON_STATUSES = [
  "active",
  "suspended",
  "archived",
] as const;

/** One person status. */
export const directoryPersonStatusSchema = z.enum(DIRECTORY_PERSON_STATUSES);

/** The status of a licence (ACC-1 reads the value `active`). */
export const DIRECTORY_LICENCE_STATUSES = [
  "active",
  "expired",
  "cancelled",
] as const;

/** One licence status. */
export const directoryLicenceStatusSchema = z.enum(DIRECTORY_LICENCE_STATUSES);

/** The status of a feed (DSH-3). */
export const DIRECTORY_FEED_STATUSES = ["ok", "late", "missing"] as const;

/** One feed status value. */
export const directoryFeedStatusValueSchema = z.enum(DIRECTORY_FEED_STATUSES);

/** One feed status value. */
export type DirectoryFeedStatusValue = z.infer<
  typeof directoryFeedStatusValueSchema
>;

/** The durable lifecycle state of one school term (PRV-4). */
export const DIRECTORY_TERM_LIFECYCLE_STATES = [
  "open",
  "frozen",
  "completed",
] as const;

/** One term lifecycle state. */
export const directoryTermLifecycleStateSchema = z.enum(
  DIRECTORY_TERM_LIFECYCLE_STATES,
);

/** One term lifecycle state. */
export type DirectoryTermLifecycleState = z.infer<
  typeof directoryTermLifecycleStateSchema
>;

/**
 * The status of a membership.
 *
 * The database stores the start day, the end day, and the revoke time. The
 * status is the state that those three fields produce.
 */
export const DIRECTORY_MEMBERSHIP_STATUSES = [
  "active",
  "ended",
  "revoked",
] as const;

/** One membership status. */
export const directoryMembershipStatusSchema = z.enum(
  DIRECTORY_MEMBERSHIP_STATUSES,
);

/** One membership status. */
export type DirectoryMembershipStatus = z.infer<
  typeof directoryMembershipStatusSchema
>;

/** The kinds of a login rate limit bucket (SES-10). */
export const DIRECTORY_RATE_LIMIT_KINDS = ["username", "ip"] as const;

/** One login rate limit kind. */
export const directoryRateLimitKindSchema = z.enum(DIRECTORY_RATE_LIMIT_KINDS);

/** One login rate limit kind. */
export type DirectoryRateLimitKind = z.infer<
  typeof directoryRateLimitKindSchema
>;

/** The kinds of a `program_id_map` row (MOD-5). */
export const DIRECTORY_ID_MAP_KINDS = ["person", "school", "class"] as const;

/** One id map kind. */
export const directoryIdMapKindSchema = z.enum(DIRECTORY_ID_MAP_KINDS);

/** One id map kind. */
export type DirectoryIdMapKind = z.infer<typeof directoryIdMapKindSchema>;

/** The owner kinds of a `username_claims` row (USR-1, USR-8). */
export const DIRECTORY_USERNAME_CLAIM_KINDS = ["person", "local"] as const;

/** One username claim kind. */
export const directoryUsernameClaimKindSchema = z.enum(
  DIRECTORY_USERNAME_CLAIM_KINDS,
);

/** One username claim kind. */
export type DirectoryUsernameClaimKind = z.infer<
  typeof directoryUsernameClaimKindSchema
>;

/** The states of a `directory_outbox` row (STG-2). */
export const DIRECTORY_OUTBOX_STATES = ["pending", "done", "failed"] as const;

/** One outbox state. */
export const directoryOutboxStateSchema = z.enum(DIRECTORY_OUTBOX_STATES);

/** One outbox state. */
export type DirectoryOutboxState = z.infer<typeof directoryOutboxStateSchema>;
