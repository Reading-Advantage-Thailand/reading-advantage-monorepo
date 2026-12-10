import { z } from "zod";
import {
  directoryIdSchema,
  directoryPersonStatusSchema,
  directoryProgramSchema,
  directoryRoleSchema,
  directorySchoolStatusSchema,
  directorySubjectSchema,
  directoryUuidSchema,
  isoTimestampSchema,
} from "./common.js";

/**
 * The access request and the access decision of the directory (ACC-1, ACC-2).
 *
 * The caller sends a request: the person, the active school, the program and
 * the instant. The function reads the memberships, the licences and the seats
 * itself and derives the input of the rule (`DirectoryAccessInput`). A student
 * opens a program when four conditions hold. A teacher or a school admin opens
 * a program when three conditions hold. The decision names the reason, so a
 * page can say why it refuses the request.
 */

/** The reasons an access decision can hold. */
export const DIRECTORY_ACCESS_REASONS = [
  "allowed",
  "school_not_selected",
  "person_inactive",
  "school_inactive",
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

/**
 * The request of one access check (ACC-1, ACC-2, ACC-5).
 *
 * The caller names no subject, no term and no day. The function reads the
 * subject of the program (question Q1) and takes the Bangkok day from
 * `evaluated_at` (ACC-7). A missing `school_id` means that the session has no
 * active school. The function then refuses with `school_not_selected` and
 * never picks a school (ACC-5).
 */
export const directoryAccessRequestSchema = z.object({
  person_id: directoryIdSchema,
  school_id: directoryUuidSchema.nullable().default(null),
  program: directoryProgramSchema,
  evaluated_at: isoTimestampSchema,
});

/** The request of one access check. */
export type DirectoryAccessRequest = z.infer<
  typeof directoryAccessRequestSchema
>;

/**
 * The input of the access rule of a student (ACC-1).
 *
 * This is the derived view that the pure function `directoryAccessDecision`
 * reads. `checkAccess` builds it from the rows. The adapter never sends it.
 */
export const directoryStudentAccessInputSchema = z.object({
  rule: z.literal("ACC-1"),
  person_id: directoryIdSchema,
  school_id: directoryUuidSchema,
  program: directoryProgramSchema,
  subject: directorySubjectSchema,
  role: directoryRoleSchema,
  person_status: directoryPersonStatusSchema,
  school_status: directorySchoolStatusSchema,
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

/**
 * The input of the access rule of a teacher or a school admin (ACC-2).
 *
 * The `term` field carries the date check of ACC-2 (3).
 */
export const directoryStaffAccessInputSchema = z.object({
  rule: z.literal("ACC-2"),
  person_id: directoryIdSchema,
  school_id: directoryUuidSchema,
  program: directoryProgramSchema,
  subject: directorySubjectSchema,
  role: directoryRoleSchema,
  person_status: directoryPersonStatusSchema,
  school_status: directorySchoolStatusSchema,
  membership: directoryMembershipStateSchema,
  licence: directoryLicenceStateSchema,
  term: directoryTermStateSchema,
  licence_id: directoryUuidSchema.nullable().default(null),
  evaluated_at: isoTimestampSchema,
});

/** The input of the access rule of a teacher or a school admin. */
export type DirectoryStaffAccessInput = z.infer<
  typeof directoryStaffAccessInputSchema
>;

/** The derived input of the access rule. */
export const directoryAccessInputSchema = z.discriminatedUnion("rule", [
  directoryStudentAccessInputSchema,
  directoryStaffAccessInputSchema,
]);

/** The derived input of the access rule. */
export type DirectoryAccessInput = z.infer<
  typeof directoryAccessInputSchema
>;

/**
 * The conditions of ACC-1 and ACC-2.
 *
 * `active` is the status of the person and of the school. `seat` is null for
 * a teacher or a school admin, who use no seat (SEAT-3).
 */
export const directoryAccessChecksSchema = z.object({
  active: z.boolean(),
  membership: z.boolean(),
  seat: z.boolean().nullable(),
  licence: z.boolean(),
  term: z.boolean(),
});

/** The conditions of ACC-1 and ACC-2. */
export type DirectoryAccessChecks = z.infer<
  typeof directoryAccessChecksSchema
>;

/**
 * The decision of one access check.
 *
 * `rule` and `role` are null when no live membership resolves (MEM-2).
 * `school_id` is null only for the reason `school_not_selected` (ACC-5).
 * An allowed decision holds all three.
 */
export const directoryAccessDecisionSchema = z
  .object({
    allowed: z.boolean(),
    rule: z.enum(["ACC-1", "ACC-2"]).nullable(),
    person_id: directoryIdSchema,
    school_id: directoryUuidSchema.nullable(),
    program: directoryProgramSchema,
    subject: directorySubjectSchema,
    role: directoryRoleSchema.nullable(),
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
    if (
      decision.allowed &&
      (decision.rule === null ||
        decision.role === null ||
        decision.school_id === null)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rule"],
        message: "An allowed decision names the rule, the role and the school",
      });
    }
    if ((decision.rule === null) !== (decision.role === null)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["role"],
        message: "The rule and the role are both set or both null",
      });
    }
    if (
      (decision.school_id === null) !==
      (decision.reason === "school_not_selected")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["school_id"],
        message: "The school is null only for the reason school_not_selected",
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
 * Reads the reason of the status of the person and of the school.
 * @param input The derived input of the rule.
 * @returns The reason that the two statuses produce.
 */
function activeReason(input: DirectoryAccessInput): DirectoryAccessReason {
  if (input.person_status !== "active") return "person_inactive";
  if (input.school_status !== "active") return "school_inactive";
  return "allowed";
}

/**
 * Decides the access of one person to one program.
 *
 * The function reads the conditions of the rule and returns the decision.
 * The first condition that fails sets the reason, in the order of ACC-1:
 * person and school status, membership, seat (a student only), licence
 * status, then the term of the licence. A licence with the status `expired`
 * gives `licence_inactive`. The reason `licence_out_of_term` applies to a
 * live licence whose dates exclude the day (ACC-7).
 * @param input The conditions of the rule.
 * @returns The decision of the check.
 */
export function directoryAccessDecision(
  input: DirectoryAccessInput,
): DirectoryAccessDecision {
  const reasons: DirectoryAccessReason[] = [
    activeReason(input),
    membershipReason(input.membership),
    input.rule === "ACC-1" ? seatReason(input.seat) : "allowed",
    licenceReason(input.licence),
    input.term !== "inside" ? "licence_out_of_term" : "allowed",
  ];
  const reason = reasons.find((entry) => entry !== "allowed") ?? "allowed";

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
      active: activeReason(input) === "allowed",
      membership: input.membership === "active",
      seat: input.rule === "ACC-1" ? input.seat === "held" : null,
      licence: input.licence === "active",
      term: input.term === "inside",
    },
    evaluated_at: input.evaluated_at,
  };
}
