import { pgEnum } from "drizzle-orm/pg-core";

/** Program keys that a membership, a session, or a report row can name. */
export const directoryProgramEnum = pgEnum("program", [
  "primary",
  "reading",
  "science",
  "math",
  "zhongwen",
  "storytime",
  "games",
]);

/** Subjects that a school buys with a licence (Q1). */
export const directorySubjectEnum = pgEnum("subject", [
  "english",
  "science",
  "math",
  "zhongwen",
]);

/** Roles that a membership grants inside one school (MEM-1). */
export const directoryRoleEnum = pgEnum("membership_role", [
  "STUDENT",
  "TEACHER",
  "ADMIN",
]);

/** Roles that a class member holds inside one class. */
export const directoryClassMemberRoleEnum = pgEnum("class_member_role", [
  "student",
  "teacher",
]);

/** Session strength values (SES-5). */
export const directoryAuthStrengthEnum = pgEnum("auth_strength", [
  "full",
  "code_only",
]);

/** School lifecycle values. */
export const directorySchoolStatusEnum = pgEnum("school_status", [
  "active",
  "suspended",
  "closed",
]);

/** Person lifecycle values. */
export const directoryPersonStatusEnum = pgEnum("person_status", [
  "active",
  "suspended",
  "archived",
]);

/** Licence lifecycle values (ACC-1 reads the value `active`). */
export const directoryLicenceStatusEnum = pgEnum("licence_status", [
  "active",
  "expired",
  "cancelled",
]);

/** Login rate limit buckets (SES-10 counts the username and the IP apart). */
export const directoryRateLimitKindEnum = pgEnum("rate_limit_kind", [
  "username",
  "ip",
]);

/** Feed status values (DSH-3). */
export const directoryFeedStatusEnum = pgEnum("feed_status", [
  "ok",
  "late",
  "missing",
]);

/** The durable state of one school term (PRV-4). */
export const directoryTermStateEnum = pgEnum("term_state", [
  "open",
  "frozen",
  "completed",
]);

/** The kind of one row of `program_id_map` (MOD-5, MOD-7). */
export const directoryIdMapKindEnum = pgEnum("id_map_kind", [
  "person",
  "school",
  "class",
]);

/** The owner kind of one row of `username_claims` (USR-1, USR-8). */
export const directoryUsernameClaimKindEnum = pgEnum("username_claim_kind", [
  "person",
  "local",
]);

/** The state of one row of `directory_outbox` (STG-2). */
export const directoryOutboxStateEnum = pgEnum("outbox_state", [
  "pending",
  "done",
  "failed",
]);
