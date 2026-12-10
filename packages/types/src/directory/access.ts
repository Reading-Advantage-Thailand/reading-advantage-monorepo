import { z } from "zod";
import {
  directoryIdSchema,
  directoryProgramSchema,
  directoryRoleSchema,
  directorySubjectSchema,
  directoryUuidSchema,
  isoTimestampSchema,
} from "./common.js";

/**
 * The access decision of the directory (ACC-1, ACC-2).
 *
 * A student opens a program when four conditions hold. A teacher or a school
 * admin opens a program when two conditions hold. The decision names the
 * reason, so a page can say why it refuses the request.
 */

/** The reasons an access decision can hold. */
export const DIRECTORY_ACCESS_REASONS = [
  "allowed",
  "membership_missing",
  "membership_ended",
  "membership_revoked",
  "seat_missing",
  "seat_released",
  "licence_missing",
  "licence_inactive",
  "licence_out_of_term",
  "program_not_mapped",
] as const;

/** One reason an access decision can hold. */
export const directoryAccessReasonSchema = z.enum(DIRECTORY_ACCESS_REASONS);

/** One reason an access decision can hold. */
export type DirectoryAccessReason = z.infer<
  typeof directoryAccessReasonSchema
>;

/** The state of the membership of one person. */
export const DIRECTORY_MEMBERSHIP_STATES = [
  "active",
  "ended",
  "revoked",
  "missing",
] as const;

/** The state of the membership of one person. */
export const directoryMembershipStateSchema = z.enum(
  DIRECTORY_MEMBERSHIP_STATES,
);

/** The state of the membership of one person. */
export type DirectoryMembershipState = z.infer<
  typeof directoryMembershipStateSchema
>;

/** The state of the seat of one student. */
export const DIRECTORY_SEAT_STATES = ["held", "released", "missing"] as const;

/** The state of the seat of one student. */
export const directorySeatStateSchema = z.enum(DIRECTORY_SEAT_STATES);

/** The state of the seat of one student. */
export type DirectorySeatState = z.infer<typeof directorySeatStateSchema>;

/** The state of the licence of one school. */
export const DIRECTORY_LICENCE_STATES = [
  "active",
  "expired",
  "cancelled",
  "missing",
] as const;

/** The state of the licence of one school. */
export const directoryLicenceStateSchema = z.enum(DIRECTORY_LICENCE_STATES);

/** The state of the licence of one school. */
export type DirectoryLicenceState = z.infer<
  typeof directoryLicenceStateSchema
>;

/** The place of today in the term of the licence. */
export const DIRECTORY_TERM_STATES = ["inside", "before", "after"] as const;

/** The place of today in the term of the licence. */
export const directoryTermStateSchema = z.enum(DIRECTORY_TERM_STATES);

/** The input of the access rule of a student (ACC-1). */
export const directoryStudentAccessInputSchema = z.object({
  rule: z.literal("ACC-1"),
  person_id: directoryIdSchema,
  school_id: directoryUuidSchema,
  program: directoryProgramSchema,
  subject: directorySubjectSchema,
  role: directoryRoleSchema,
  membership: directoryMembershipStateSchema,
  seat: directorySeatStateSchema,
  licence: directoryLicenceStateSchema,
  term: directoryTermStateSchema,
  seat_id: directoryUuidSchema.nullable().default(null),
  licence_id: directoryUuidSchema.nullable().default(null),
  evaluated_at: isoTimestampSchema,
});

/** The input of the access rule of a student. */
export type DirectoryStudentAccessInput = z.infer<
  typeof directoryStudentAccessInputSchema
>;

/** The input of the access rule of a teacher or a school admin (ACC-2). */
export const directoryStaffAccessInputSchema = z.object({
  rule: z.literal("ACC-2"),
  person_id: directoryIdSchema,
  school_id: directoryUuidSchema,
  program: directoryProgramSchema,
  subject: directorySubjectSchema,
  role: directoryRoleSchema,
  membership: directoryMembershipStateSchema,
  licence: directoryLicenceStateSchema,
  licence_id: directoryUuidSchema.nullable().default(null),
  evaluated_at: isoTimestampSchema,
});

/** The input of the access rule of a teacher or a school admin. */
export type DirectoryStaffAccessInput = z.infer<
  typeof directoryStaffAccessInputSchema
>;

/** The input of the access rule. */
export const directoryAccessInputSchema = z.discriminatedUnion("rule", [
  directoryStudentAccessInputSchema,
  directoryStaffAccessInputSchema,
]);

/** The input of the access rule. */
export type DirectoryAccessInput = z.infer<
  typeof directoryAccessInputSchema
>;

/** The four conditions of ACC-1 and the two conditions of ACC-2. */
export const directoryAccessChecksSchema = z.object({
  membership: z.boolean(),
  seat: z.boolean().nullable(),
  licence: z.boolean(),
  term: z.boolean().nullable(),
});

/** The four conditions of ACC-1 and the two conditions of ACC-2. */
export type DirectoryAccessChecks = z.infer<
  typeof directoryAccessChecksSchema
>;

/** The decision of one access check. */
export const directoryAccessDecisionSchema = z
  .object({
    allowed: z.boolean(),
    rule: z.enum(["ACC-1", "ACC-2"]),
    person_id: directoryIdSchema,
    school_id: directoryUuidSchema,
    program: directoryProgramSchema,
    subject: directorySubjectSchema,
    role: directoryRoleSchema,
    seat_id: directoryUuidSchema.nullable(),
    licence_id: directoryUuidSchema.nullable(),
    reason: directoryAccessReasonSchema,
    checks: directoryAccessChecksSchema,
    evaluated_at: isoTimestampSchema,
  })
  .superRefine((decision, ctx) => {
    if (decision.allowed && decision.reason !== "allowed") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "An allowed decision holds the reason allowed",
      });
    }
    if (!decision.allowed && decision.reason === "allowed") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "A refused decision holds a reason other than allowed",
      });
    }
  });

/** The decision of one access check. */
export type DirectoryAccessDecision = z.infer<
  typeof directoryAccessDecisionSchema
>;

/**
 * Reads the reason of a membership state.
 * @param state The state of the membership.
 * @returns The reason that the state produces.
 */
function membershipReason(state: DirectoryAccessInput["membership"]): DirectoryAccessReason {
  if (state === "missing") return "membership_missing";
  if (state === "ended") return "membership_ended";
  if (state === "revoked") return "membership_revoked";
  return "allowed";
}

/**
 * Reads the reason of a seat state.
 * @param state The state of the seat.
 * @returns The reason that the state produces.
 */
function seatReason(state: DirectorySeatState): DirectoryAccessReason {
  if (state === "missing") return "seat_missing";
  if (state === "released") return "seat_released";
  return "allowed";
}

/**
 * Reads the reason of a licence state.
 * @param state The state of the licence.
 * @returns The reason that the state produces.
 */
function licenceReason(state: DirectoryLicenceState): DirectoryAccessReason {
  if (state === "missing") return "licence_missing";
  if (state === "expired" || state === "cancelled") return "licence_inactive";
  return "allowed";
}

/**
 * Decides the access of one person to one program.
 *
 * The function reads the conditions of the rule and returns the decision.
 * The first condition that fails sets the reason.
 * @param input The conditions of the rule.
 * @returns The decision of the check.
 */
export function directoryAccessDecision(
  input: DirectoryAccessInput,
): DirectoryAccessDecision {
  const membership = membershipReason(input.membership);
  const licence = licenceReason(input.licence);
  const seat: DirectoryAccessReason =
    input.rule === "ACC-1" ? seatReason(input.seat) : "allowed";
  const term: DirectoryAccessReason =
    input.rule === "ACC-1" && input.term !== "inside"
      ? "licence_out_of_term"
      : "allowed";

  const reasons = [membership, seat, licence, term];
  const firstFailure = reasons.find((reason) => reason !== "allowed");
  const reason = firstFailure ?? "allowed";

  return {
    allowed: reason === "allowed",
    rule: input.rule,
    person_id: input.person_id,
    school_id: input.school_id,
    program: input.program,
    subject: input.subject,
    role: input.role,
    seat_id: input.rule === "ACC-1" ? input.seat_id : null,
    licence_id: input.licence_id,
    reason,
    checks: {
      membership: input.membership === "active",
      seat: input.rule === "ACC-1" ? input.seat === "held" : null,
      licence: input.licence === "active",
      term: input.rule === "ACC-1" ? input.term === "inside" : null,
    },
    evaluated_at: input.evaluated_at,
  };
}
