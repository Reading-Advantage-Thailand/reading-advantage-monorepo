import { z } from "zod";
import {
  directoryIdSchema,
  directorySubjectSchema,
  directoryUuidSchema,
} from "./common.js";

/**
 * The seat requests of the directory (SEAT-1, SEAT-2, SEAT-4).
 *
 * One named seat serves one student, one subject, and one term. A request
 * names the student, the school, the subject, and the term. A release
 * request names the seat. The row and the results live in `entities.ts` and
 * `summaries.ts` (CON-1, CON-2).
 */

/** The request of one seat for one student. */
export const directorySeatRequestSchema = z.object({
  person_id: directoryIdSchema,
  school_id: directoryUuidSchema,
  subject: directorySubjectSchema,
  term_key: z.string().min(1),
});

/** The request of one seat for one student. */
export type DirectorySeatRequest = z.infer<typeof directorySeatRequestSchema>;

/**
 * The request to release one seat (SEAT-4).
 *
 * The `reason` goes into the audit row. A second release of the same seat
 * changes nothing.
 */
export const directorySeatReleaseRequestSchema = z.object({
  seat_id: directoryUuidSchema,
  reason: z.string().min(1).nullable().default(null),
});

/** The request to release one seat. */
export type DirectorySeatReleaseRequest = z.infer<
  typeof directorySeatReleaseRequestSchema
>;
