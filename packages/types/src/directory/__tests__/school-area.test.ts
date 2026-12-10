import { describe, expect, it } from "vitest";
import {
  DIRECTORY_SCHOOL_AREA_REASONS,
  directorySchoolAreaDecisionSchema,
  directorySchoolAreaRequestSchema,
} from "../school-area.js";

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";

const REQUEST = {
  person_id: "dir_person_a_0003",
  school_id: SCHOOL_A,
  evaluated_at: "2026-12-10T03:00:00+07:00",
} as const;

const ALLOWED = {
  allowed: true,
  person_id: "dir_person_a_0003",
  school_id: SCHOOL_A,
  role: "TEACHER",
  reason: "allowed",
  evaluated_at: "2026-12-10T03:00:00+07:00",
} as const;

describe("school area request (ACC-8)", () => {
  it("accepts a request with a person, a school and an instant", () => {
    expect(directorySchoolAreaRequestSchema.safeParse(REQUEST).success).toBe(true);
  });

  it("holds no program, no licence and no seat", () => {
    expect(Object.keys(directorySchoolAreaRequestSchema.shape).sort()).toEqual([
      "evaluated_at",
      "person_id",
      "school_id",
    ]);
  });

  it("refuses a request with no school", () => {
    const { school_id: _school, ...rest } = REQUEST;
    expect(directorySchoolAreaRequestSchema.safeParse(rest).success).toBe(false);
  });
});

describe("school area decision (ACC-8)", () => {
  it("accepts an allowed decision with the role", () => {
    expect(directorySchoolAreaDecisionSchema.safeParse(ALLOWED).success).toBe(true);
    expect(
      directorySchoolAreaDecisionSchema.safeParse({ ...ALLOWED, role: "ADMIN" }).success,
    ).toBe(true);
  });

  it("accepts each refusal reason with a null role", () => {
    for (const reason of DIRECTORY_SCHOOL_AREA_REASONS.filter((entry) => entry !== "allowed")) {
      const result = directorySchoolAreaDecisionSchema.safeParse({
        ...ALLOWED,
        allowed: false,
        reason,
        role: null,
      });
      expect(result.success, reason).toBe(true);
    }
  });

  it("holds no licence reason and no seat reason", () => {
    for (const reason of DIRECTORY_SCHOOL_AREA_REASONS) {
      expect(reason).not.toMatch(/licence|seat/);
    }
  });

  it("refuses an allowed decision with a refusal reason", () => {
    expect(
      directorySchoolAreaDecisionSchema.safeParse({ ...ALLOWED, reason: "membership_ended" })
        .success,
    ).toBe(false);
  });

  it("refuses a refusal that names the reason allowed", () => {
    expect(
      directorySchoolAreaDecisionSchema.safeParse({ ...ALLOWED, allowed: false, role: null })
        .success,
    ).toBe(false);
  });

  it("refuses a refusal that names a role", () => {
    expect(
      directorySchoolAreaDecisionSchema.safeParse({
        ...ALLOWED,
        allowed: false,
        reason: "membership_revoked",
      }).success,
    ).toBe(false);
  });

  it("refuses the role STUDENT", () => {
    expect(
      directorySchoolAreaDecisionSchema.safeParse({ ...ALLOWED, role: "STUDENT" }).success,
    ).toBe(false);
  });
});
