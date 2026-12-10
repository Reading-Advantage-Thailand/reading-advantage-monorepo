import { z } from "zod";
import {
  bangkokDaySchema,
  directoryIdSchema,
  directorySubjectSchema,
  isoTimestampSchema,
} from "./common.js";

/**
 * The seat contracts of the directory (SEAT-1, SEAT-2, SEAT-4).
 *
 * One named seat serves one student, one subject, and one term. A request
 * names the student, the school, the subject, and the term.
 */

/** The request of one seat for one student. */
export const directorySeatRequestSchema = z.object({
  person_id: directoryIdSchema,
  school_id: directoryIdSchema,
  subject: directorySubjectSchema,
  term_key: z.string().min(1),
});

/** The request of one seat for one student. */
export type DirectorySeatRequest = z.infer<typeof directorySeatRequestSchema>;

/** The result of one seat request. */
export const directorySeatResultSchema = z.object({
  seat_id: directoryIdSchema,
  person_id: directoryIdSchema,
  school_id: directoryIdSchema,
  licence_id: directoryIdSchema,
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
  seat_id: z.string().min(1).nullable(),
  reason: directorySeatRefusalReasonSchema,
  seat_count: z.number().int().nonnegative().nullable(),
  used_seats: z.number().int().nonnegative().nullable(),
});

/** The result of one seat request that failed. */
export type DirectorySeatRefusal = z.infer<
  typeof directorySeatRefusalSchema
>;

/** The request that releases one seat (SEAT-4). */
export const directorySeatReleaseRequestSchema = z.object({
  seat_id: directoryIdSchema,
  reason: z.string().min(1).max(500),
  released_at: isoTimestampSchema,
});

/** The request that releases one seat. */
export type DirectorySeatReleaseRequest = z.infer<
  typeof directorySeatReleaseRequestSchema
>;

/** One seat of one student. */
export const directoryLicenceSeatSchema = z.object({
  id: directoryIdSchema,
  school_id: directoryIdSchema,
  licence_id: directoryIdSchema,
  person_id: directoryIdSchema,
  subject: directorySubjectSchema,
  term_key: z.string().min(1),
  assigned_at: isoTimestampSchema,
  released_at: isoTimestampSchema.nullable(),
  starts_on: bangkokDaySchema,
  ends_on: bangkokDaySchema.nullable(),
});

/** One seat of one student. */
export type DirectoryLicenceSeat = z.infer<
  typeof directoryLicenceSeatSchema
>;
