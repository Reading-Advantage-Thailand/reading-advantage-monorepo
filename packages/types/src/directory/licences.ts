import { z } from "zod";
import {
  bangkokDaySchema,
  directoryLicenceStatusSchema,
  directorySubjectSchema,
  directoryUuidSchema,
} from "./common.js";

/**
 * The licence writers of the directory (REL-3, REL-4).
 *
 * The database cannot hold the licence rules alone (overlap of dates and the
 * seat count against the live seats). `createLicence` and `changeLicence`
 * enforce them under the licence lock (LCK-1). A refused rule is a returned
 * value with a reason. A failed permission check throws.
 */

/** The request to create one licence (REL-3). */
export const directoryLicenceCreateRequestSchema = z
  .object({
    school_id: directoryUuidSchema,
    subject: directorySubjectSchema,
    term_key: z.string().min(1),
    seat_count: z.number().int().nonnegative(),
    starts_on: bangkokDaySchema,
    ends_on: bangkokDaySchema,
  })
  .superRefine((request, ctx) => {
    if (request.ends_on < request.starts_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ends_on"],
        message: "A licence ends on or after the day it starts",
      });
    }
  });

/** The request to create one licence. */
export type DirectoryLicenceCreateRequest = z.infer<
  typeof directoryLicenceCreateRequestSchema
>;

/**
 * The request to change one licence (REL-3, REL-4).
 *
 * A change cancels the licence, sets a new end day, or sets a new seat count.
 * At least one field is set. A null field stays as it is.
 */
export const directoryLicenceChangeRequestSchema = z
  .object({
    licence_id: directoryUuidSchema,
    status: z.literal("cancelled").nullable().default(null),
    ends_on: bangkokDaySchema.nullable().default(null),
    seat_count: z.number().int().nonnegative().nullable().default(null),
  })
  .superRefine((request, ctx) => {
    if (
      request.status === null &&
      request.ends_on === null &&
      request.seat_count === null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["status"],
        message: "A change sets the status, the end day, or the seat count",
      });
    }
  });

/** The request to change one licence. */
export type DirectoryLicenceChangeRequest = z.infer<
  typeof directoryLicenceChangeRequestSchema
>;

/** The result of a licence write that ran. */
export const directoryLicenceWriteResultSchema = z
  .object({
    licence_id: directoryUuidSchema,
    seat_count: z.number().int().nonnegative(),
    starts_on: bangkokDaySchema,
    ends_on: bangkokDaySchema,
    status: directoryLicenceStatusSchema,
    school_version: z.number().int().nonnegative(),
  })
  .superRefine((result, ctx) => {
    if (result.ends_on < result.starts_on) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ends_on"],
        message: "A licence ends on or after the day it starts",
      });
    }
  });

/** The result of a licence write that ran. */
export type DirectoryLicenceWriteResult = z.infer<
  typeof directoryLicenceWriteResultSchema
>;

/**
 * The reasons a licence write can fail.
 *
 * `licence_term_exists`: a licence of the same school, subject and term that
 * is not cancelled exists (REL-3). `licence_overlap`: the days overlap
 * another licence of the school and subject (REL-3).
 * `seat_count_below_live_seats`: the new count is below the live seats
 * (REL-4). `licence_not_found` applies to a change only.
 */
export const DIRECTORY_LICENCE_REFUSAL_REASONS = [
  "licence_not_found",
  "licence_term_exists",
  "licence_overlap",
  "seat_count_below_live_seats",
] as const;

/** One reason a licence write can fail. */
export const directoryLicenceRefusalReasonSchema = z.enum(
  DIRECTORY_LICENCE_REFUSAL_REASONS,
);

/** One reason a licence write can fail. */
export type DirectoryLicenceRefusalReason = z.infer<
  typeof directoryLicenceRefusalReasonSchema
>;

/** The result of a licence write that failed. */
export const directoryLicenceRefusalSchema = z.object({
  reason: directoryLicenceRefusalReasonSchema,
  licence_id: directoryUuidSchema.nullable(),
});

/** The result of a licence write that failed. */
export type DirectoryLicenceRefusal = z.infer<
  typeof directoryLicenceRefusalSchema
>;
