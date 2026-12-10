import { z } from "zod";
import {
  directoryIdSchema,
  directoryUuidSchema,
  isoTimestampSchema,
} from "./common.js";

/**
 * The access check of the console school area (ACC-8).
 *
 * The school area needs a live `ADMIN` or `TEACHER` membership of the active
 * school. It needs no licence and no seat. The program key of the row is
 * ignored (question Q21). The decision is a summary (CON-2).
 */

/** The request of one school area check. */
export const directorySchoolAreaRequestSchema = z.object({
  person_id: directoryIdSchema,
  school_id: directoryUuidSchema,
  evaluated_at: isoTimestampSchema,
});

/** The request of one school area check. */
export type DirectorySchoolAreaRequest = z.infer<
  typeof directorySchoolAreaRequestSchema
>;

/** The reasons a school area decision can hold. */
export const DIRECTORY_SCHOOL_AREA_REASONS = [
  "allowed",
  "person_inactive",
  "school_inactive",
  "membership_missing",
  "membership_ended",
  "membership_revoked",
] as const;

/** One reason a school area decision can hold. */
export const directorySchoolAreaReasonSchema = z.enum(
  DIRECTORY_SCHOOL_AREA_REASONS,
);

/** One reason a school area decision can hold. */
export type DirectorySchoolAreaReason = z.infer<
  typeof directorySchoolAreaReasonSchema
>;

/**
 * The decision of one school area check.
 *
 * `role` is `ADMIN` when a live `ADMIN` row exists, else `TEACHER` (MEM-5).
 * It is null when the decision refuses.
 */
export const directorySchoolAreaDecisionSchema = z
  .object({
    allowed: z.boolean(),
    person_id: directoryIdSchema,
    school_id: directoryUuidSchema,
    role: z.enum(["TEACHER", "ADMIN"]).nullable(),
    reason: directorySchoolAreaReasonSchema,
    evaluated_at: isoTimestampSchema,
  })
  .superRefine((decision, ctx) => {
    if (decision.allowed !== (decision.reason === "allowed")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "The reason is allowed when, and only when, the decision allows",
      });
    }
    if (decision.allowed !== (decision.role !== null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["role"],
        message: "An allowed decision names the role and a refusal names none",
      });
    }
  });

/** The decision of one school area check. */
export type DirectorySchoolAreaDecision = z.infer<
  typeof directorySchoolAreaDecisionSchema
>;
