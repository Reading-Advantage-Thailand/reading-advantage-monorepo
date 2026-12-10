import { z } from "zod";
import {
  bangkokDaySchema,
  directoryIdSchema,
  directoryProgramSchema,
  directoryRoleSchema,
  directorySubjectSchema,
  directoryUuidSchema,
} from "./common.js";
import { directorySeatRefusalSchema } from "./summaries.js";

/**
 * The membership writers of the directory (REL-5, REL-6, MEM-3, MEM-5, MEM-6).
 *
 * The database cannot hold these rules alone. `addMembership`,
 * `removeMembership` and `transferPerson` enforce them in one transaction
 * under the locks of LCK-1. A refused rule is a returned value with a
 * reason. A failed permission check throws.
 */

/** The request to add one membership (REL-5, REL-6). */
export const directoryMembershipAddRequestSchema = z
  .object({
    person_id: directoryIdSchema,
    school_id: directoryUuidSchema,
    program: directoryProgramSchema.nullable().default(null),
    role: directoryRoleSchema,
    starts_on: bangkokDaySchema,
    ends_on: bangkokDaySchema.nullable().default(null),
  })
  .superRefine((request, ctx) => {
    if (request.ends_on !== null && request.ends_on < request.starts_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ends_on"],
        message: "A membership ends on or after the day it starts",
      });
    }
  });

/** The request to add one membership. */
export type DirectoryMembershipAddRequest = z.infer<
  typeof directoryMembershipAddRequestSchema
>;

/**
 * The reasons a membership write can fail.
 *
 * `membership_overlap`: two live rows of one person, school, program key and
 * role overlap (REL-5). `student_in_two_schools`: a second live `STUDENT` row
 * in another school (REL-6). `student_and_staff_overlap`: a `STUDENT` row and
 * a `TEACHER` or `ADMIN` row of one person overlap (REL-6, MEM-5).
 */
export const DIRECTORY_MEMBERSHIP_REFUSAL_REASONS = [
  "person_inactive",
  "school_inactive",
  "membership_overlap",
  "student_in_two_schools",
  "student_and_staff_overlap",
] as const;

/** One reason a membership write can fail. */
export const directoryMembershipRefusalReasonSchema = z.enum(
  DIRECTORY_MEMBERSHIP_REFUSAL_REASONS,
);

/** One reason a membership write can fail. */
export type DirectoryMembershipRefusalReason = z.infer<
  typeof directoryMembershipRefusalReasonSchema
>;

/** The result of an `addMembership` call that ran. */
export const directoryMembershipAddResultSchema = z.object({
  membership_id: directoryUuidSchema,
  person_id: directoryIdSchema,
  school_id: directoryUuidSchema,
  school_version: z.number().int().nonnegative(),
});

/** The result of an `addMembership` call that ran. */
export type DirectoryMembershipAddResult = z.infer<
  typeof directoryMembershipAddResultSchema
>;

/** The result of an `addMembership` call that failed. */
export const directoryMembershipAddRefusalSchema = z.object({
  reason: directoryMembershipRefusalReasonSchema,
});

/** The result of an `addMembership` call that failed. */
export type DirectoryMembershipAddRefusal = z.infer<
  typeof directoryMembershipAddRefusalSchema
>;

/**
 * The request to remove one membership (MEM-6, SEAT-4).
 *
 * `program` names the program to remove. A null `program` removes the whole
 * row. A named program on an all-programs row ends the row at the day before
 * `day` and adds one row for each other program from `day`.
 */
export const directoryMembershipRemoveRequestSchema = z.object({
  membership_id: directoryUuidSchema,
  program: directoryProgramSchema.nullable().default(null),
  day: bangkokDaySchema,
  reason: z.string().min(1).nullable().default(null),
});

/** The request to remove one membership. */
export type DirectoryMembershipRemoveRequest = z.infer<
  typeof directoryMembershipRemoveRequestSchema
>;

/** The result of a `removeMembership` call that ran. */
export const directoryMembershipRemoveResultSchema = z.object({
  membership_id: directoryUuidSchema,
  ended_on: bangkokDaySchema,
  added_membership_ids: z.array(directoryUuidSchema),
  released_seat_ids: z.array(directoryUuidSchema),
  school_version: z.number().int().nonnegative(),
});

/** The result of a `removeMembership` call that ran. */
export type DirectoryMembershipRemoveResult = z.infer<
  typeof directoryMembershipRemoveResultSchema
>;

/**
 * The reasons a removal can fail.
 *
 * `program_not_in_membership`: the row is a program row of another program.
 */
export const DIRECTORY_MEMBERSHIP_REMOVE_REFUSAL_REASONS = [
  "membership_not_found",
  "membership_not_live",
  "program_not_in_membership",
] as const;

/** One reason a removal can fail. */
export const directoryMembershipRemoveRefusalReasonSchema = z.enum(
  DIRECTORY_MEMBERSHIP_REMOVE_REFUSAL_REASONS,
);

/** The result of a `removeMembership` call that failed. */
export const directoryMembershipRemoveRefusalSchema = z.object({
  reason: directoryMembershipRemoveRefusalReasonSchema,
  membership_id: directoryUuidSchema,
});

/** The result of a `removeMembership` call that failed. */
export type DirectoryMembershipRemoveRefusal = z.infer<
  typeof directoryMembershipRemoveRefusalSchema
>;

/**
 * The request to transfer one person from one school to another (MEM-3).
 *
 * The transfer ends the live rows of the old school at the day before `day`
 * and copies their role and program keys to the new school from `day`.
 * `seats` lists the seats that the person needs in the new school. Each is a
 * SEAT-2 call, and one refusal fails the transfer.
 */
export const directoryTransferRequestSchema = z
  .object({
    person_id: directoryIdSchema,
    from_school_id: directoryUuidSchema,
    to_school_id: directoryUuidSchema,
    day: bangkokDaySchema,
    seats: z
      .array(
        z.object({
          subject: directorySubjectSchema,
          term_key: z.string().min(1),
        }),
      )
      .default([]),
    reason: z.string().min(1).nullable().default(null),
  })
  .superRefine((request, ctx) => {
    if (request.from_school_id === request.to_school_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to_school_id"],
        message: "A transfer names two different schools",
      });
    }
  });

/** The request to transfer one person from one school to another. */
export type DirectoryTransferRequest = z.infer<
  typeof directoryTransferRequestSchema
>;

/** The result of a `transferPerson` call that ran. */
export const directoryTransferResultSchema = z.object({
  person_id: directoryIdSchema,
  day: bangkokDaySchema,
  ended_membership_ids: z.array(directoryUuidSchema),
  added_membership_ids: z.array(directoryUuidSchema),
  released_seat_ids: z.array(directoryUuidSchema),
  assigned_seat_ids: z.array(directoryUuidSchema),
  from_school_version: z.number().int().nonnegative(),
  to_school_version: z.number().int().nonnegative(),
});

/** The result of a `transferPerson` call that ran. */
export type DirectoryTransferResult = z.infer<
  typeof directoryTransferResultSchema
>;

/**
 * The reasons a transfer can fail.
 *
 * The list holds the membership reasons and three more. `owns_open_classes`:
 * the person owns a class that is not archived (CLS-1). `seat_refused`: a
 * seat request failed, and `seat_refusal` holds its refusal (SEAT-2).
 */
export const DIRECTORY_TRANSFER_REFUSAL_REASONS = [
  ...DIRECTORY_MEMBERSHIP_REFUSAL_REASONS,
  "membership_missing",
  "owns_open_classes",
  "seat_refused",
] as const;

/** One reason a transfer can fail. */
export const directoryTransferRefusalReasonSchema = z.enum(
  DIRECTORY_TRANSFER_REFUSAL_REASONS,
);

/** The result of a `transferPerson` call that failed. */
export const directoryTransferRefusalSchema = z
  .object({
    reason: directoryTransferRefusalReasonSchema,
    seat_refusal: directorySeatRefusalSchema.nullable().default(null),
  })
  .superRefine((refusal, ctx) => {
    if ((refusal.reason === "seat_refused") !== (refusal.seat_refusal !== null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["seat_refusal"],
        message: "The seat refusal is set only for the reason seat_refused",
      });
    }
  });

/** The result of a `transferPerson` call that failed. */
export type DirectoryTransferRefusal = z.infer<
  typeof directoryTransferRefusalSchema
>;
