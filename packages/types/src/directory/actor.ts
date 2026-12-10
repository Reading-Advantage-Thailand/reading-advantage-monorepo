import { z } from "zod";
import { directoryIdSchema, directoryUuidSchema } from "./common.js";

/**
 * The actor of a directory writer (section 6.1, question Q19).
 *
 * A writer takes `{ db, actor, input }`. The actor is a person with a role in
 * a school, or a staff member with the role `SYSTEM`. The audit row of the
 * write holds `person_id` or `staff_id`, never both (PRV-5).
 */

/** The roles that can act on a directory writer. */
export const DIRECTORY_ACTOR_ROLES = ["TEACHER", "ADMIN", "SYSTEM"] as const;

/** One actor role. */
export const directoryActorRoleSchema = z.enum(DIRECTORY_ACTOR_ROLES);

/** One actor role. */
export type DirectoryActorRole = z.infer<typeof directoryActorRoleSchema>;

/**
 * The actor of one write.
 *
 * A `SYSTEM` actor holds a `staff_id` and no `person_id`. A `TEACHER` or
 * `ADMIN` actor holds a `person_id` and a `school_id`, and no `staff_id`.
 */
export const directoryActorSchema = z
  .object({
    person_id: directoryIdSchema.nullable().default(null),
    staff_id: z.string().min(1).nullable().default(null),
    role: directoryActorRoleSchema,
    school_id: directoryUuidSchema.nullable().default(null),
  })
  .superRefine((actor, ctx) => {
    if (actor.role === "SYSTEM") {
      if (actor.staff_id === null || actor.person_id !== null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["staff_id"],
          message: "A SYSTEM actor holds a staff id and no person id",
        });
      }
      return;
    }
    if (
      actor.person_id === null ||
      actor.staff_id !== null ||
      actor.school_id === null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["person_id"],
        message: "A school actor holds a person id and a school id, no staff id",
      });
    }
  });

/** The actor of one write. */
export type DirectoryActor = z.infer<typeof directoryActorSchema>;
