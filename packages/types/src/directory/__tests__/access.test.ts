import { describe, expect, it } from "vitest";
import {
  directoryAccessDecision,
  directoryAccessDecisionSchema,
  directoryStaffAccessInputSchema,
  directoryStudentAccessInputSchema,
} from "../access.js";

/** One valid student input of ACC-1. */
const VALID_STUDENT_INPUT = {
  rule: "ACC-1",
  person_id: "dir_person_a_0001",
  school_id: "11111111-1111-4111-8111-111111111111",
  program: "reading",
  subject: "english",
  role: "STUDENT",
  membership: "active",
  seat: "held",
  licence: "active",
  term: "inside",
  seat_id: "77777777-7777-4777-8777-777777777777",
  licence_id: "66666666-6666-4666-8666-666666666666",
  evaluated_at: "2026-12-08T09:05:00+07:00",
} as const;

/** One valid staff input of ACC-2. */
const VALID_STAFF_INPUT = {
  rule: "ACC-2",
  person_id: "dir_person_a_0003",
  school_id: "11111111-1111-4111-8111-111111111111",
  program: "reading",
  subject: "english",
  role: "TEACHER",
  membership: "active",
  licence: "active",
  licence_id: "66666666-6666-4666-8666-666666666666",
  evaluated_at: "2026-12-08T09:05:00+07:00",
} as const;

describe("directory student access (ACC-1)", () => {
  it("accepts a student input with the four conditions", () => {
    const result = directoryStudentAccessInputSchema.safeParse(
      VALID_STUDENT_INPUT,
    );
    expect(result.success).toBe(true);
  });

  it("refuses a student input without a seat state", () => {
    const result = directoryStudentAccessInputSchema.safeParse({
      ...VALID_STUDENT_INPUT,
      seat: undefined,
    });
    expect(result.success).toBe(false);
  });

  it("allows the student when all four conditions hold", () => {
    const decision = directoryAccessDecision(VALID_STUDENT_INPUT);
    expect(decision.allowed).toBe(true);
    expect(decision.reason).toBe("allowed");
    expect(decision.checks).toEqual({
      membership: true,
      seat: true,
      licence: true,
      term: true,
    });
    expect(directoryAccessDecisionSchema.safeParse(decision).success).toBe(true);
  });

  it("refuses the student without an active membership", () => {
    const decision = directoryAccessDecision({
      ...VALID_STUDENT_INPUT,
      membership: "revoked",
    });
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("membership_revoked");
  });

  it("refuses the student without a held seat", () => {
    const decision = directoryAccessDecision({
      ...VALID_STUDENT_INPUT,
      seat: "released",
    });
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("seat_released");
  });

  it("refuses the student outside the term of the licence", () => {
    const decision = directoryAccessDecision({
      ...VALID_STUDENT_INPUT,
      term: "after",
    });
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("licence_out_of_term");
  });

  it("refuses the student without an active licence", () => {
    const decision = directoryAccessDecision({
      ...VALID_STUDENT_INPUT,
      licence: "expired",
    });
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("licence_inactive");
  });
});

describe("directory staff access (ACC-2)", () => {
  it("accepts a staff input with the two conditions", () => {
    const result = directoryStaffAccessInputSchema.safeParse(VALID_STAFF_INPUT);
    expect(result.success).toBe(true);
  });

  it("refuses a staff input without a licence state", () => {
    const result = directoryStaffAccessInputSchema.safeParse({
      ...VALID_STAFF_INPUT,
      licence: undefined,
    });
    expect(result.success).toBe(false);
  });

  it("allows the teacher on the school licence alone", () => {
    const decision = directoryAccessDecision(VALID_STAFF_INPUT);
    expect(decision.allowed).toBe(true);
    expect(decision.checks.seat).toBeNull();
    expect(decision.checks.term).toBeNull();
    expect(directoryAccessDecisionSchema.safeParse(decision).success).toBe(true);
  });

  it("refuses the teacher without an active membership", () => {
    const decision = directoryAccessDecision({
      ...VALID_STAFF_INPUT,
      membership: "ended",
    });
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("membership_ended");
  });
});

describe("directory access decision", () => {
  it("refuses a decision that allows and names a refusal reason", () => {
    const result = directoryAccessDecisionSchema.safeParse({
      ...directoryAccessDecision(VALID_STUDENT_INPUT),
      allowed: true,
      reason: "seat_missing",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a decision that refuses and names the reason allowed", () => {
    const result = directoryAccessDecisionSchema.safeParse({
      ...directoryAccessDecision({
        ...VALID_STUDENT_INPUT,
        seat: "missing",
      }),
      allowed: false,
      reason: "allowed",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a decision with a reason outside the list", () => {
    const result = directoryAccessDecisionSchema.safeParse({
      ...directoryAccessDecision(VALID_STUDENT_INPUT),
      reason: "unknown_reason",
    });
    expect(result.success).toBe(false);
  });
});
