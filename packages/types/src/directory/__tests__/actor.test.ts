import { describe, expect, it } from "vitest";
import { directoryActorSchema } from "../actor.js";

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";

describe("directory actor (section 6.1)", () => {
  it("accepts a school admin with a person id and a school id", () => {
    const result = directoryActorSchema.safeParse({
      person_id: "dir_person_a_0004",
      role: "ADMIN",
      school_id: SCHOOL_A,
    });
    expect(result.success).toBe(true);
  });

  it("accepts a SYSTEM actor with a staff id only", () => {
    const result = directoryActorSchema.safeParse({
      staff_id: "staff_0001",
      role: "SYSTEM",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a SYSTEM actor with a person id", () => {
    const result = directoryActorSchema.safeParse({
      person_id: "dir_person_a_0004",
      staff_id: "staff_0001",
      role: "SYSTEM",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a school actor with no school id", () => {
    const result = directoryActorSchema.safeParse({
      person_id: "dir_person_a_0004",
      role: "TEACHER",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a school actor with a staff id", () => {
    const result = directoryActorSchema.safeParse({
      person_id: "dir_person_a_0004",
      staff_id: "staff_0001",
      role: "ADMIN",
      school_id: SCHOOL_A,
    });
    expect(result.success).toBe(false);
  });

  it("refuses the role STUDENT", () => {
    const result = directoryActorSchema.safeParse({
      person_id: "dir_person_a_0001",
      role: "STUDENT",
      school_id: SCHOOL_A,
    });
    expect(result.success).toBe(false);
  });
});
