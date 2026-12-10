import { z } from "zod";
import {
  directoryIdSchema,
  directorySubjectSchema,
  directoryUuidSchema,
} from "./common.js";

/**
 * The seat request of the directory (SEAT-1, SEAT-2).
 *
 * One named seat serves one student, one subject, and one term. A request
 * names the student, the school, the subject, and the term. The row and the
 * summaries live in `entities.ts` and `summaries.ts` (CON-1, CON-2).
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
