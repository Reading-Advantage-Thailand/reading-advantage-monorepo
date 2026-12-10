import { describe, expect, it } from "vitest";
import {
  directoryAccessDecision,
  directoryAccessDecisionSchema,
  directoryAccessRequestSchema,
  directoryStaffAccessInputSchema,
  directoryStudentAccessInputSchema,
} from "../access.js";
import {
  DIRECTORY_PROGRAM_SUBJECTS,
  directoryProgramSchema,
  directorySubjectOfProgram,
} from "../common.js";

/** One valid student input of ACC-1. */
const VALID_STUDENT_INPUT = {
  rule: "ACC-1",
  person_id: "dir_person_a_0001",
  school_id: "11111111-1111-4111-8111-111111111111",
  program: "reading",
  subject: "english",
  role: "STUDENT",
  person_status: "active",
  school_status: "active",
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
  person_status: "active",
  school_status: "active",
  membership: "active",
  licence: "active",
  term: "inside",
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
      active: true,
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
    expect(decision.checks.term).toBe(true);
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

describe("access request (ACC-5)", () => {
  const REQUEST = {
    person_id: "dir_person_a_0001",
    school_id: "11111111-1111-4111-8111-111111111111",
    program: "reading",
    evaluated_at: "2026-12-10T03:00:00+07:00",
  } as const;

  it("accepts a request with the person, the school, the program and the instant", () => {
    expect(directoryAccessRequestSchema.safeParse(REQUEST).success).toBe(true);
  });

  it("holds no subject, no term and no day", () => {
    const parsed = directoryAccessRequestSchema.parse(REQUEST);
    expect(Object.keys(parsed).sort()).toEqual([
      "evaluated_at",
      "person_id",
      "program",
      "school_id",
    ]);
  });

  it("reads a missing school as no selected school", () => {
    const { school_id: _school, ...rest } = REQUEST;
    expect(directoryAccessRequestSchema.parse(rest).school_id).toBeNull();
  });

  it("refuses a request without a program", () => {
    const { program: _program, ...rest } = REQUEST;
    expect(directoryAccessRequestSchema.safeParse(rest).success).toBe(false);
  });

  it("refuses a school id that is not a UUID", () => {
    expect(
      directoryAccessRequestSchema.safeParse({ ...REQUEST, school_id: "sch_a" }).success,
    ).toBe(false);
  });
});

describe("person and school status (ACC-1 condition 1)", () => {
  it("refuses a suspended person with person_inactive", () => {
    const decision = directoryAccessDecision({
      ...VALID_STUDENT_INPUT,
      person_status: "suspended",
    });
    expect(decision.reason).toBe("person_inactive");
    expect(decision.checks.active).toBe(false);
  });

  it("refuses an archived person with person_inactive", () => {
    const decision = directoryAccessDecision({
      ...VALID_STAFF_INPUT,
      person_status: "archived",
    });
    expect(decision.reason).toBe("person_inactive");
  });

  it("refuses a closed school with school_inactive", () => {
    const decision = directoryAccessDecision({
      ...VALID_STUDENT_INPUT,
      school_status: "closed",
    });
    expect(decision.reason).toBe("school_inactive");
  });

  it("names the person before the school and both before the membership", () => {
    const decision = directoryAccessDecision({
      ...VALID_STUDENT_INPUT,
      person_status: "suspended",
      school_status: "suspended",
      membership: "missing",
    });
    expect(decision.reason).toBe("person_inactive");
  });

  it("refuses an input without the person status or the school status", () => {
    const { person_status: _person, ...noPerson } = VALID_STUDENT_INPUT;
    const { school_status: _school, ...noSchool } = VALID_STAFF_INPUT;
    expect(directoryStudentAccessInputSchema.safeParse(noPerson).success).toBe(false);
    expect(directoryStaffAccessInputSchema.safeParse(noSchool).success).toBe(false);
  });
});

describe("term of the licence for staff (ACC-2 condition 3, ACC-7)", () => {
  it("refuses a teacher whose day is after the licence with licence_out_of_term", () => {
    const decision = directoryAccessDecision({ ...VALID_STAFF_INPUT, term: "after" });
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("licence_out_of_term");
    expect(decision.checks.term).toBe(false);
  });

  it("refuses a teacher whose day is before the licence with licence_out_of_term", () => {
    const decision = directoryAccessDecision({ ...VALID_STAFF_INPUT, term: "before" });
    expect(decision.reason).toBe("licence_out_of_term");
  });

  it("refuses a staff input without a term state", () => {
    const { term: _term, ...rest } = VALID_STAFF_INPUT;
    expect(directoryStaffAccessInputSchema.safeParse(rest).success).toBe(false);
  });

  it("gives licence_inactive, not licence_out_of_term, for an expired licence with a past term (sc_05)", () => {
    const decision = directoryAccessDecision({
      ...VALID_STUDENT_INPUT,
      licence: "expired",
      term: "after",
    });
    expect(decision.reason).toBe("licence_inactive");
  });

  it("gives licence_out_of_term for an active licence whose dates exclude the day", () => {
    const decision = directoryAccessDecision({
      ...VALID_STUDENT_INPUT,
      licence: "active",
      term: "after",
    });
    expect(decision.reason).toBe("licence_out_of_term");
  });

  it("gives licence_missing before the term for a missing licence", () => {
    const decision = directoryAccessDecision({
      ...VALID_STAFF_INPUT,
      licence: "missing",
      term: "after",
    });
    expect(decision.reason).toBe("licence_missing");
  });
});

describe("subject of a program (question Q1, question Q9)", () => {
  it("maps every program to one subject", () => {
    for (const program of directoryProgramSchema.options) {
      expect(DIRECTORY_PROGRAM_SUBJECTS[program]).toBeDefined();
    }
  });

  it("gives Primary, Reading, Storytime and Games one English seat", () => {
    for (const program of ["primary", "reading", "storytime", "games"] as const) {
      expect(directorySubjectOfProgram(program)).toBe("english");
    }
  });

  it("keeps Science, Math and Zhongwen apart", () => {
    expect(directorySubjectOfProgram("science")).toBe("science");
    expect(directorySubjectOfProgram("math")).toBe("math");
    expect(directorySubjectOfProgram("zhongwen")).toBe("zhongwen");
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

  it("accepts a refusal with no rule and no role when no live membership resolves", () => {
    const result = directoryAccessDecisionSchema.safeParse({
      ...directoryAccessDecision(VALID_STUDENT_INPUT),
      allowed: false,
      reason: "membership_missing",
      rule: null,
      role: null,
      seat_id: null,
      licence_id: null,
    });
    expect(result.success).toBe(true);
  });

  it("refuses a rule that is set while the role is null", () => {
    const result = directoryAccessDecisionSchema.safeParse({
      ...directoryAccessDecision(VALID_STUDENT_INPUT),
      allowed: false,
      reason: "membership_missing",
      role: null,
    });
    expect(result.success).toBe(false);
  });

  it("refuses an allowed decision with no role", () => {
    const result = directoryAccessDecisionSchema.safeParse({
      ...directoryAccessDecision(VALID_STUDENT_INPUT),
      rule: null,
      role: null,
    });
    expect(result.success).toBe(false);
  });

  it("accepts school_not_selected with a null school", () => {
    const result = directoryAccessDecisionSchema.safeParse({
      ...directoryAccessDecision(VALID_STUDENT_INPUT),
      allowed: false,
      reason: "school_not_selected",
      school_id: null,
      rule: null,
      role: null,
      seat_id: null,
      licence_id: null,
    });
    expect(result.success).toBe(true);
  });

  it("refuses a null school with any other reason", () => {
    const result = directoryAccessDecisionSchema.safeParse({
      ...directoryAccessDecision(VALID_STUDENT_INPUT),
      allowed: false,
      reason: "membership_missing",
      school_id: null,
      rule: null,
      role: null,
    });
    expect(result.success).toBe(false);
  });

  it("refuses school_not_selected with a school", () => {
    const result = directoryAccessDecisionSchema.safeParse({
      ...directoryAccessDecision(VALID_STUDENT_INPUT),
      allowed: false,
      reason: "school_not_selected",
    });
    expect(result.success).toBe(false);
  });
});
