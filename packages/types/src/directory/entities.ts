import { z } from "zod";
import {
  bangkokDaySchema,
  directoryClassMemberRoleSchema,
  directoryFeedStatusValueSchema,
  directoryIdSchema,
  directoryLicenceStatusSchema,
  directoryPersonStatusSchema,
  directoryProgramSchema,
  directoryRateLimitKindSchema,
  directoryRoleSchema,
  directorySchoolStatusSchema,
  directorySubjectSchema,
  isoTimestampSchema,
} from "./common.js";

/**
 * The entity contracts of the directory (section 5.2).
 *
 * The field names match the database columns. No contract of this file holds
 * a password, a password hash, a token, or a token hash (SES-2).
 */

/** One school of the directory. */
export const directorySchoolSchema = z.object({
  id: directoryIdSchema,
  name: z.string().min(1),
  district: z.string().nullable().default(null),
  province: z.string().nullable().default(null),
  country: z.string().min(1).default("Thailand"),
  version: z.number().int().nonnegative().default(0),
  status: directorySchoolStatusSchema.default("active"),
  created_at: isoTimestampSchema.optional(),
  updated_at: isoTimestampSchema.optional(),
});

/** One school of the directory. */
export type DirectorySchool = z.infer<typeof directorySchoolSchema>;

/** One person of the directory. */
export const directoryPersonSchema = z.object({
  id: directoryIdSchema,
  username: z.string().min(1),
  display_username: z.string().min(1),
  name: z.string().nullable().default(null),
  email: z.string().email().nullable().default(null),
  image: z.string().nullable().default(null),
  email_verified: isoTimestampSchema.nullable().default(null),
  school_id: directoryIdSchema,
  status: directoryPersonStatusSchema.default("active"),
  created_at: isoTimestampSchema.optional(),
  updated_at: isoTimestampSchema.optional(),
});

/** One person of the directory. */
export type DirectoryPerson = z.infer<typeof directoryPersonSchema>;

/** One membership of one person in one school. */
export const directoryMembershipSchema = z.object({
  id: directoryIdSchema,
  person_id: directoryIdSchema,
  school_id: directoryIdSchema,
  program: directoryProgramSchema.nullable().default(null),
  role: directoryRoleSchema,
  starts_on: bangkokDaySchema,
  ends_on: bangkokDaySchema.nullable().default(null),
  revoked_at: isoTimestampSchema.nullable().default(null),
});

/** One membership of one person in one school. */
export type DirectoryMembership = z.infer<typeof directoryMembershipSchema>;

/** One class of one school. */
export const directoryClassSchema = z.object({
  id: directoryIdSchema,
  school_id: directoryIdSchema,
  name: z.string().min(1),
  teacher_id: directoryIdSchema.nullable().default(null),
  grade: z.number().int().nullable().default(null),
  archived: z.boolean().default(false),
  class_code: z.string().min(1).nullable().default(null),
  code_expires_at: isoTimestampSchema.nullable().default(null),
  picture_password_enabled: z.boolean().default(true),
  created_at: isoTimestampSchema.optional(),
  updated_at: isoTimestampSchema.optional(),
});

/** One class of one school. */
export type DirectoryClass = z.infer<typeof directoryClassSchema>;

/** One member of one class. */
export const directoryClassMemberSchema = z.object({
  class_id: directoryIdSchema,
  person_id: directoryIdSchema,
  school_id: directoryIdSchema,
  role: directoryClassMemberRoleSchema,
  joined_on: bangkokDaySchema,
  ends_on: bangkokDaySchema.nullable().default(null),
});

/** One member of one class. */
export type DirectoryClassMember = z.infer<
  typeof directoryClassMemberSchema
>;

/** One open class code session of one class. */
export const directoryClassLoginSessionSchema = z.object({
  id: directoryIdSchema,
  school_id: directoryIdSchema,
  class_id: directoryIdSchema,
  teacher_id: directoryIdSchema,
  starts_at: isoTimestampSchema,
  expires_at: isoTimestampSchema,
  closed_at: isoTimestampSchema.nullable().default(null),
});

/** One open class code session of one class. */
export type DirectoryClassLoginSession = z.infer<
  typeof directoryClassLoginSessionSchema
>;

/** One licence of one school for one subject and one term. */
export const directoryLicenceSchema = z.object({
  id: directoryIdSchema,
  school_id: directoryIdSchema,
  subject: directorySubjectSchema,
  term_key: z.string().min(1),
  seat_count: z.number().int().nonnegative(),
  starts_on: bangkokDaySchema,
  ends_on: bangkokDaySchema,
  status: directoryLicenceStatusSchema.default("active"),
  created_at: isoTimestampSchema.optional(),
  updated_at: isoTimestampSchema.optional(),
});

/** One licence of one school for one subject and one term. */
export type DirectoryLicence = z.infer<typeof directoryLicenceSchema>;

/**
 * One credential of one person.
 *
 * The contract holds no password hash, and the schema is strict. A hash field
 * fails the parse.
 */
export const directoryCredentialSchema = z
  .object({
    person_id: directoryIdSchema,
    provider: z.string().min(1),
    temporary_password_issued_at: isoTimestampSchema.nullable().default(null),
    created_at: isoTimestampSchema.optional(),
    updated_at: isoTimestampSchema.optional(),
  })
  .strict();

/** One credential of one person. */
export type DirectoryCredential = z.infer<
  typeof directoryCredentialSchema
>;

/**
 * One student credential of one person.
 *
 * The contract holds no picture hash and no card token hash. The schema is
 * strict, so a hash field fails the parse.
 */
export const directoryStudentCredentialSchema = z
  .object({
    person_id: directoryIdSchema,
    school_id: directoryIdSchema,
    failed_count: z.number().int().nonnegative(),
    locked_until: isoTimestampSchema.nullable().default(null),
    rotated_at: isoTimestampSchema.nullable().default(null),
    created_at: isoTimestampSchema.optional(),
    updated_at: isoTimestampSchema.optional(),
  })
  .strict();

/** One student credential of one person. */
export type DirectoryStudentCredential = z.infer<
  typeof directoryStudentCredentialSchema
>;

/** One login rate limit bucket. */
export const directoryLoginRateLimitSchema = z.object({
  identifier: z.string().min(1),
  kind: directoryRateLimitKindSchema,
  failed_count: z.number().int().nonnegative(),
  window_start: isoTimestampSchema,
  last_attempt_at: isoTimestampSchema.nullable().default(null),
});

/** One login rate limit bucket. */
export type DirectoryLoginRateLimit = z.infer<
  typeof directoryLoginRateLimitSchema
>;

/** One audit event of the directory. */
export const directoryAuditEventSchema = z.object({
  id: directoryIdSchema,
  at: isoTimestampSchema,
  actor_person_id: directoryIdSchema.nullable().default(null),
  actor_staff_id: z.string().min(1).nullable().default(null),
  action: z.string().min(1).max(128),
  target_type: z.string().min(1),
  target_id: z.string().min(1).nullable().default(null),
  school_id: directoryIdSchema.nullable().default(null),
  reason: z.string().nullable().default(null),
  metadata: z.record(z.unknown()).default({}),
});

/** One audit event of the directory. */
export type DirectoryAuditEvent = z.infer<
  typeof directoryAuditEventSchema
>;

/** One day fact of one student in one program (DSH-1). */
export const directoryStudentDayFactSchema = z.object({
  day: bangkokDaySchema,
  school_id: directoryIdSchema,
  person_id: directoryIdSchema,
  program: directoryProgramSchema,
  events: z.number().int().nonnegative(),
  lessons_done: z.number().int().nonnegative(),
  items_read: z.number().int().nonnegative(),
  xp_earned: z.number().int().nonnegative(),
  last_event_at: isoTimestampSchema.nullable().default(null),
});

/** One day fact of one student in one program. */
export type DirectoryStudentDayFact = z.infer<
  typeof directoryStudentDayFactSchema
>;

/** One day fact of one class in one program (DSH-7). */
export const directoryClassDayFactSchema = z.object({
  day: bangkokDaySchema,
  school_id: directoryIdSchema,
  class_id: directoryIdSchema,
  program: directoryProgramSchema,
  activities: z.number().int().nonnegative(),
});

/** One day fact of one class in one program. */
export type DirectoryClassDayFact = z.infer<
  typeof directoryClassDayFactSchema
>;

/** The feed status of one school and one program (DSH-3). */
export const directoryFeedStatusSchema = z.object({
  school_id: directoryIdSchema,
  program: directoryProgramSchema,
  last_run_at: isoTimestampSchema.nullable().default(null),
  last_day: bangkokDaySchema.nullable().default(null),
  status: directoryFeedStatusValueSchema.default("missing"),
});

/** The feed status of one school and one program. */
export type DirectoryFeedStatus = z.infer<
  typeof directoryFeedStatusSchema
>;

/** The term totals of one school and one program (PRV-4). */
export const directorySchoolTermTotalsSchema = z.object({
  school_id: directoryIdSchema,
  program: directoryProgramSchema,
  term_key: z.string().min(1),
  students: z.number().int().nonnegative(),
  events: z.number().int().nonnegative(),
  lessons_done: z.number().int().nonnegative(),
  items_read: z.number().int().nonnegative(),
  xp_earned: z.number().int().nonnegative(),
});

/** The term totals of one school and one program. */
export type DirectorySchoolTermTotals = z.infer<
  typeof directorySchoolTermTotalsSchema
>;
