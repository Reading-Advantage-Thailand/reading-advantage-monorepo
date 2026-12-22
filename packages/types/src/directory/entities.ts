import { z } from "zod";
import {
  bangkokDaySchema,
  directoryClassMemberRoleSchema,
  directoryFeedStatusValueSchema,
  directoryIdMapKindSchema,
  directoryIdSchema,
  directoryLicenceStatusSchema,
  directoryOutboxStateSchema,
  directoryPersonStatusSchema,
  directoryProgramSchema,
  directoryRateLimitKindSchema,
  directoryRoleSchema,
  directorySchoolStatusSchema,
  directorySubjectSchema,
  directoryTermLifecycleStateSchema,
  directoryUsernameClaimKindSchema,
  directoryUuidSchema,
  isoTimestampSchema,
} from "./common.js";

/**
 * The persisted-row contracts of the directory (CON-1, section 5.2).
 *
 * Each `*Row` contract holds exactly the columns of its table. A field with no
 * column is a defect of the contract. A table that holds a secret (a token
 * hash, a password hash, a picture hash, a card hash or a class code hash) has
 * no row contract; it has a projection in `summaries.ts` (SES-2).
 *
 * A stored id is a UUID where the column is `uuid` (CON-3). The text id of
 * `people` stays a string.
 */

/** One school row of the directory. */
export const directorySchoolRowSchema = z.object({
  id: directoryUuidSchema,
  name: z.string().min(1),
  district: z.string().nullable().default(null),
  province: z.string().nullable().default(null),
  country: z.string().min(1).default("Thailand"),
  version: z.number().int().nonnegative().default(0),
  status: directorySchoolStatusSchema.default("active"),
  created_at: isoTimestampSchema.optional(),
  updated_at: isoTimestampSchema.optional(),
});

/** One school row of the directory. */
export type DirectorySchoolRow = z.infer<typeof directorySchoolRowSchema>;

/** One person row of the directory. */
export const directoryPersonRowSchema = z.object({
  id: directoryIdSchema,
  username: z.string().min(1),
  display_username: z.string().min(1),
  name: z.string().nullable().default(null),
  email: z.string().email().nullable().default(null),
  image: z.string().nullable().default(null),
  email_verified: isoTimestampSchema.nullable().default(null),
  school_id: directoryUuidSchema,
  status: directoryPersonStatusSchema.default("active"),
  created_at: isoTimestampSchema.optional(),
  updated_at: isoTimestampSchema.optional(),
});

/** One person row of the directory. */
export type DirectoryPersonRow = z.infer<typeof directoryPersonRowSchema>;

/** One membership row of one person in one school. */
export const directoryMembershipRowSchema = z
  .object({
    id: directoryUuidSchema,
    person_id: directoryIdSchema,
    school_id: directoryUuidSchema,
    program: directoryProgramSchema.nullable().default(null),
    role: directoryRoleSchema,
    starts_on: bangkokDaySchema,
    ends_on: bangkokDaySchema.nullable().default(null),
    revoked_at: isoTimestampSchema.nullable().default(null),
    created_at: isoTimestampSchema.optional(),
    updated_at: isoTimestampSchema.optional(),
  })
  .superRefine((row, ctx) => {
    if (row.ends_on !== null && row.ends_on < row.starts_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ends_on"],
        message: "A membership ends on or after the day it starts",
      });
    }
  });

/** One membership row of one person in one school. */
export type DirectoryMembershipRow = z.infer<
  typeof directoryMembershipRowSchema
>;

/** One class row of one school. */
export const directoryClassRowSchema = z.object({
  id: directoryUuidSchema,
  school_id: directoryUuidSchema,
  name: z.string().min(1),
  teacher_id: directoryIdSchema,
  grade: z.number().int().nullable().default(null),
  archived: z.boolean().default(false),
  class_code: z.string().min(1).nullable().default(null),
  code_expires_at: isoTimestampSchema.nullable().default(null),
  picture_password_enabled: z.boolean().default(true),
  created_at: isoTimestampSchema.optional(),
  updated_at: isoTimestampSchema.optional(),
});

/** One class row of one school. */
export type DirectoryClassRow = z.infer<typeof directoryClassRowSchema>;

/** One class member row. */
export const directoryClassMemberRowSchema = z
  .object({
    class_id: directoryUuidSchema,
    person_id: directoryIdSchema,
    school_id: directoryUuidSchema,
    role: directoryClassMemberRoleSchema,
    joined_on: bangkokDaySchema,
    ends_on: bangkokDaySchema.nullable().default(null),
    created_at: isoTimestampSchema.optional(),
    updated_at: isoTimestampSchema.optional(),
  })
  .superRefine((row, ctx) => {
    if (row.ends_on !== null && row.ends_on < row.joined_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ends_on"],
        message: "A class member ends on or after the day they join",
      });
    }
  });

/** One class member row. */
export type DirectoryClassMemberRow = z.infer<
  typeof directoryClassMemberRowSchema
>;

/** One licence row of one school for one subject and one term. */
export const directoryLicenceRowSchema = z
  .object({
    id: directoryUuidSchema,
    school_id: directoryUuidSchema,
    subject: directorySubjectSchema,
    term_key: z.string().min(1),
    seat_count: z.number().int().nonnegative(),
    starts_on: bangkokDaySchema,
    ends_on: bangkokDaySchema,
    status: directoryLicenceStatusSchema.default("active"),
    created_at: isoTimestampSchema.optional(),
    updated_at: isoTimestampSchema.optional(),
  })
  .superRefine((row, ctx) => {
    if (row.ends_on < row.starts_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ends_on"],
        message: "A licence ends on or after the day it starts",
      });
    }
  });

/** One licence row of one school for one subject and one term. */
export type DirectoryLicenceRow = z.infer<typeof directoryLicenceRowSchema>;

const directoryLicenceSeatRowShape = {
  id: directoryUuidSchema,
  school_id: directoryUuidSchema,
  licence_id: directoryUuidSchema,
  person_id: directoryIdSchema,
  subject: directorySubjectSchema,
  term_key: z.string().min(1),
  assigned_at: isoTimestampSchema,
  released_at: isoTimestampSchema.nullable().default(null),
  created_at: isoTimestampSchema.optional(),
  updated_at: isoTimestampSchema.optional(),
};

/**
 * One seat row of one student.
 *
 * REL-1: the school, subject and term of the row equal those of its licence.
 * The row has no date column; it lives while `released_at` is null and its
 * licence is live (ACC-7). `shape` stays on the refined schema for callers
 * that read the column list.
 */
export const directoryLicenceSeatRowSchema = Object.assign(
  z.object(directoryLicenceSeatRowShape).superRefine((row, ctx) => {
    if (
      row.released_at !== null &&
      Date.parse(row.released_at) < Date.parse(row.assigned_at)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["released_at"],
        message: "A seat is released at or after the time it was assigned",
      });
    }
  }),
  { shape: directoryLicenceSeatRowShape },
);

/** One seat row of one student. */
export type DirectoryLicenceSeatRow = z.infer<
  typeof directoryLicenceSeatRowSchema
>;

/** One login rate limit row. */
export const directoryLoginRateLimitRowSchema = z.object({
  identifier: z.string().min(1),
  kind: directoryRateLimitKindSchema,
  failed_count: z.number().int().nonnegative(),
  window_start: isoTimestampSchema,
  last_attempt_at: isoTimestampSchema.nullable().default(null),
  created_at: isoTimestampSchema.optional(),
  updated_at: isoTimestampSchema.optional(),
});

/** One login rate limit row. */
export type DirectoryLoginRateLimitRow = z.infer<
  typeof directoryLoginRateLimitRowSchema
>;

/** One audit event row of the directory. */
export const directoryAuditEventRowSchema = z
  .object({
    id: directoryUuidSchema,
    at: isoTimestampSchema,
    actor_person_id: directoryIdSchema.nullable().default(null),
    actor_staff_id: z.string().min(1).nullable().default(null),
    action: z.string().min(1).max(128),
    target_type: z.string().min(1),
    target_id: z.string().min(1).nullable().default(null),
    school_id: directoryUuidSchema.nullable().default(null),
    reason: z.string().nullable().default(null),
    metadata: z.record(z.unknown()).default({}),
  })
  .superRefine((row, ctx) => {
    if (row.actor_person_id !== null && row.actor_staff_id !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["actor_staff_id"],
        message: "An audit event names at most one actor",
      });
    }
  });

/** One audit event row of the directory. */
export type DirectoryAuditEventRow = z.infer<
  typeof directoryAuditEventRowSchema
>;

/**
 * One day fact row of one student in one program (DSH-1, DSH-12).
 *
 * DSH-12: a row exists only for a day with one event or more. The counts are
 * 0 or more, and `events` is 1 or more.
 */
export const directoryStudentDayFactRowSchema = z.object({
  day: bangkokDaySchema,
  school_id: directoryUuidSchema,
  person_id: directoryIdSchema,
  program: directoryProgramSchema,
  term_key: z.string().min(1),
  events: z.number().int().min(1),
  lessons_done: z.number().int().nonnegative(),
  items_read: z.number().int().nonnegative(),
  xp_earned: z.number().int().nonnegative(),
  last_event_at: isoTimestampSchema.nullable().default(null),
});

/** One day fact row of one student in one program. */
export type DirectoryStudentDayFactRow = z.infer<
  typeof directoryStudentDayFactRowSchema
>;

/** One day fact row of one class in one program (DSH-7). */
export const directoryClassDayFactRowSchema = z.object({
  day: bangkokDaySchema,
  school_id: directoryUuidSchema,
  class_id: directoryUuidSchema,
  program: directoryProgramSchema,
  activities: z.number().int().nonnegative(),
});

/** One day fact row of one class in one program. */
export type DirectoryClassDayFactRow = z.infer<
  typeof directoryClassDayFactRowSchema
>;

/** One feed status row of one school and one program (DSH-3). */
export const directoryFeedStatusRowSchema = z.object({
  school_id: directoryUuidSchema,
  program: directoryProgramSchema,
  last_run_at: isoTimestampSchema.nullable().default(null),
  last_day: bangkokDaySchema.nullable().default(null),
  status: directoryFeedStatusValueSchema.default("missing"),
});

/** One feed status row of one school and one program. */
export type DirectoryFeedStatusRow = z.infer<
  typeof directoryFeedStatusRowSchema
>;

/**
 * One covered day of one feed of one school and one program (DSH-12, DSH-13).
 *
 * The row exists for each day that a run covered, also a day with zero
 * student rows. `rows_written` is the count of the last run for that day, 0 or
 * more.
 */
export const directoryReportFeedDayRowSchema = z.object({
  school_id: directoryUuidSchema,
  program: directoryProgramSchema,
  day: bangkokDaySchema,
  last_run_at: isoTimestampSchema.nullable().default(null),
  rows_written: z.number().int().nonnegative().default(0),
});

/** One covered day of one feed of one school and one program. */
export type DirectoryReportFeedDayRow = z.infer<
  typeof directoryReportFeedDayRowSchema
>;

/**
 * One term totals row of one school and one program (PRV-4).
 *
 * `state` moves from `open` to `frozen` to `completed`. Each state carries its
 * own time. The refinement mirrors the table check
 * `report_school_term_state_times_check` (CON-5).
 */
export const directorySchoolTermTotalsRowSchema = z
  .object({
    school_id: directoryUuidSchema,
    program: directoryProgramSchema,
    term_key: z.string().min(1),
    students: z.number().int().nonnegative(),
    events: z.number().int().nonnegative(),
    lessons_done: z.number().int().nonnegative(),
    items_read: z.number().int().nonnegative(),
    xp_earned: z.number().int().nonnegative(),
    state: directoryTermLifecycleStateSchema.default("open"),
    term_ends_on: bangkokDaySchema.nullable().default(null),
    frozen_at: isoTimestampSchema.nullable().default(null),
    completed_at: isoTimestampSchema.nullable().default(null),
  })
  .superRefine((row, ctx) => {
    const okOpen =
      row.state === "open" &&
      row.frozen_at === null &&
      row.completed_at === null;
    const okFrozen =
      row.state === "frozen" &&
      row.frozen_at !== null &&
      row.completed_at === null;
    const okCompleted =
      row.state === "completed" &&
      row.frozen_at !== null &&
      row.completed_at !== null;
    if (!okOpen && !okFrozen && !okCompleted) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["state"],
        message: "Each term state carries its own time and no other time",
      });
    }
  });

/** One term totals row of one school and one program. */
export type DirectorySchoolTermTotalsRow = z.infer<
  typeof directorySchoolTermTotalsRowSchema
>;

/** One program id map row (MOD-5). */
export const directoryProgramIdMapRowSchema = z.object({
  kind: directoryIdMapKindSchema,
  program: directoryProgramSchema,
  local_id: z.string().min(1).max(128),
  directory_id: z.string().min(1).max(128),
  school_id: directoryUuidSchema,
  state: z.string().min(1),
  mapped_at: isoTimestampSchema,
});

/** One program id map row. */
export type DirectoryProgramIdMapRow = z.infer<
  typeof directoryProgramIdMapRowSchema
>;

/**
 * One username claim row (USR-1, USR-8).
 *
 * CON-5: the row holds exactly one owner, and the owner equals `kind`. A
 * `person` claim holds `person_id` and no `local_id`. A `local` claim holds
 * `local_id` and no `person_id`. The refinements mirror the checks
 * `username_claims_one_owner_check` and `username_claims_kind_owner_check`.
 */
export const directoryUsernameClaimRowSchema = z
  .object({
    canonical: z.string().min(1),
    program: directoryProgramSchema,
    school_id: directoryUuidSchema,
    person_id: directoryIdSchema.nullable().default(null),
    local_id: z.string().min(1).nullable().default(null),
    kind: directoryUsernameClaimKindSchema,
    claimed_at: isoTimestampSchema,
  })
  .superRefine((row, ctx) => {
    if ((row.person_id === null) === (row.local_id === null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["person_id"],
        message: "A claim holds exactly one owner",
      });
    }
    if ((row.kind === "person") !== (row.person_id !== null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["kind"],
        message: "The claim kind names its owner",
      });
    }
  });

/** One username claim row. */
export type DirectoryUsernameClaimRow = z.infer<
  typeof directoryUsernameClaimRowSchema
>;

/** One outbox row (STG-2). */
export const directoryOutboxRowSchema = z.object({
  id: directoryUuidSchema,
  school_id: directoryUuidSchema,
  program: directoryProgramSchema,
  kind: z.string().min(1).max(64),
  person_id: directoryIdSchema.nullable().default(null),
  state: directoryOutboxStateSchema.default("pending"),
  attempts: z.number().int().nonnegative(),
  created_at: isoTimestampSchema,
  done_at: isoTimestampSchema.nullable().default(null),
  last_error_code: z.string().nullable().default(null),
});

/** One outbox row. */
export type DirectoryOutboxRow = z.infer<typeof directoryOutboxRowSchema>;
