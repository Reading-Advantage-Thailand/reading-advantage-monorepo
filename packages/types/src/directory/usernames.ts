import { z } from "zod";
import {
  directoryIdSchema,
  directoryProgramSchema,
  directoryRoleSchema,
  directoryUsernameClaimKindSchema,
  directoryUuidSchema,
} from "./common.js";

/**
 * The username claim of the directory (USR-1 to USR-8).
 *
 * `claimUsername` decides one name. The request holds the raw name, so the
 * canonical form comes from the function (NFKC, trimmed, lower case). The
 * result never names the other holder. The audit row of a refusal does, with
 * ids only (PRV-5).
 */

/**
 * The request to claim one username.
 *
 * `kind` is the owner of the claim and has two values, as the column
 * `username_claims.kind` does: `person` (a directory person, `person_id` set)
 * or `local` (a program row that has not moved, `local_id` set). `role` picks
 * the shape rule: a `STUDENT` name follows USR-3, a `TEACHER` or `ADMIN` name
 * is an e-mail address (USR-7). The shape rule applies to `person` claims
 * only. A `local` claim copies the name as it is (USR-8). `email` is the
 * address that the account carries, if any (sc_30).
 *
 * USR-9: `username` is `z.string()` with no minimum length and no trim, so an
 * empty or a blank name parses. The function canonicalises first. A name that
 * is empty after the trim gives `username_empty`.
 */
export const directoryUsernameClaimRequestSchema = z
  .object({
    username: z.string(),
    kind: directoryUsernameClaimKindSchema,
    role: directoryRoleSchema,
    program: directoryProgramSchema,
    school_id: directoryUuidSchema,
    person_id: directoryIdSchema.nullable().default(null),
    local_id: z.string().min(1).nullable().default(null),
    email: z.string().min(1).nullable().default(null),
  })
  .superRefine((request, ctx) => {
    if (request.kind === "person" && (request.person_id === null || request.local_id !== null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["person_id"],
        message: "A person claim holds a person id and no local id",
      });
    }
    if (request.kind === "local" && (request.local_id === null || request.person_id !== null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["local_id"],
        message: "A local claim holds a local id and no person id",
      });
    }
  });

/** The request to claim one username. */
export type DirectoryUsernameClaimRequest = z.infer<
  typeof directoryUsernameClaimRequestSchema
>;

/** The result of a claim that succeeded: the canonical form that is stored. */
export const directoryUsernameClaimResultSchema = z.object({
  canonical: z.string().min(1),
});

/** The result of a claim that succeeded. */
export type DirectoryUsernameClaimResult = z.infer<
  typeof directoryUsernameClaimResultSchema
>;

/**
 * The reasons a claim can fail.
 *
 * `username_taken` covers a `people` row or a claim of any program, in any
 * letter case (USR-1). `email_in_use` covers an equal e-mail address of
 * another person (USR-2, sc_30). A name never refuses a claim.
 */
export const DIRECTORY_USERNAME_CLAIM_REFUSAL_REASONS = [
  "username_empty",
  "reserved_prefix",
  "address_invalid",
  "username_taken",
  "email_in_use",
] as const;

/** One reason a claim can fail. */
export const directoryUsernameClaimRefusalReasonSchema = z.enum(
  DIRECTORY_USERNAME_CLAIM_REFUSAL_REASONS,
);

/** One reason a claim can fail. */
export type DirectoryUsernameClaimRefusalReason = z.infer<
  typeof directoryUsernameClaimRefusalReasonSchema
>;

/**
 * The result of a claim that failed.
 *
 * USR-9: `canonical` is null for `username_empty`, and only then. The
 * refinement keeps both directions of the rule.
 */
export const directoryUsernameClaimRefusalSchema = z
  .object({
    reason: directoryUsernameClaimRefusalReasonSchema,
    canonical: z.string().min(1).nullable(),
  })
  .superRefine((refusal, ctx) => {
    if ((refusal.reason === "username_empty") !== (refusal.canonical === null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["canonical"],
        message: "canonical is null for username_empty and only then",
      });
    }
  });

/** The result of a claim that failed. */
export type DirectoryUsernameClaimRefusal = z.infer<
  typeof directoryUsernameClaimRefusalSchema
>;
