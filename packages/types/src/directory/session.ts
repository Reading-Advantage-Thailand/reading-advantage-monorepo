import { z } from "zod";
import { directoryProgramSchema, directoryUuidSchema } from "./common.js";

/**
 * The sign-in request of the directory (SES-10).
 *
 * The session view, the person summary and the session check live in
 * `summaries.ts` (CON-2). No contract of this file holds a token or a hash.
 */

/** The request of one sign-in by username and password (SES-10). */
export const directorySignInRequestSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  program: directoryProgramSchema.optional(),
  school_id: directoryUuidSchema.optional(),
});

/** The request of one sign-in by username and password. */
export type DirectorySignInRequest = z.infer<
  typeof directorySignInRequestSchema
>;
