import { describe, expect, it } from "vitest";
import type { ZodTypeAny } from "zod";
import {
  DIRECTORY_USERNAME_CLAIM_REFUSAL_REASONS,
  directoryUsernameClaimRefusalSchema,
  directoryUsernameClaimRequestSchema,
  directoryUsernameClaimResultSchema,
} from "../usernames.js";
import { DIRECTORY_USERNAME_CLAIM_KINDS } from "../common.js";

/**
 * Reads the shape of one contract.
 *
 * Zod 3 wraps a schema that carries a refinement (CON-5). The helper unwraps
 * to the inner object before it reads the shape.
 * @param schema The contract to read.
 * @returns The shape of the contract.
 * @throws When the contract holds no object shape.
 */
function contractShape(schema: ZodTypeAny): Record<string, unknown> {
  let current = schema as unknown as {
    shape?: Record<string, unknown>;
    _def?: { schema?: ZodTypeAny };
  };
  while (current.shape === undefined && current._def?.schema !== undefined) {
    current = current._def.schema as typeof current;
  }
  if (current.shape === undefined) throw new Error("The contract has no shape");
  return current.shape;
}

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";

/** A person claim of a new student. */
const PERSON_CLAIM = {
  username: "bluetiger47",
  kind: "person",
  role: "STUDENT",
  program: "reading",
  school_id: SCHOOL_A,
  person_id: "dir_person_a_0001",
} as const;

/** A local claim of a teacher whose program row has not moved. */
const LOCAL_CLAIM = {
  username: "cedar_reading",
  kind: "local",
  role: "TEACHER",
  program: "reading",
  school_id: SCHOOL_A,
  local_id: "1099",
  email: "cedar@example.invalid",
} as const;

describe("username claim request (USR-1, USR-7, USR-8)", () => {
  it("accepts a person claim with a person id", () => {
    expect(directoryUsernameClaimRequestSchema.safeParse(PERSON_CLAIM).success).toBe(true);
  });

  it("accepts a local claim with a local id and an e-mail address", () => {
    expect(directoryUsernameClaimRequestSchema.safeParse(LOCAL_CLAIM).success).toBe(true);
  });

  it("uses the two kinds of the claim column and no other word", () => {
    expect([...DIRECTORY_USERNAME_CLAIM_KINDS]).toEqual(["person", "local"]);
    const result = directoryUsernameClaimRequestSchema.safeParse({
      ...PERSON_CLAIM,
      kind: "student",
    });
    expect(result.success).toBe(false);
  });

  it("takes the shape rule from the role and never from the kind", () => {
    for (const role of ["STUDENT", "TEACHER", "ADMIN"]) {
      expect(
        directoryUsernameClaimRequestSchema.safeParse({ ...PERSON_CLAIM, role }).success,
      ).toBe(true);
    }
    expect(
      directoryUsernameClaimRequestSchema.safeParse({ ...PERSON_CLAIM, role: "SYSTEM" }).success,
    ).toBe(false);
  });

  it("refuses a person claim with no person id", () => {
    const { person_id: _person, ...rest } = PERSON_CLAIM;
    expect(directoryUsernameClaimRequestSchema.safeParse(rest).success).toBe(false);
  });

  it("refuses a person claim that also holds a local id", () => {
    expect(
      directoryUsernameClaimRequestSchema.safeParse({ ...PERSON_CLAIM, local_id: "1099" }).success,
    ).toBe(false);
  });

  it("refuses a local claim with no local id", () => {
    const { local_id: _local, ...rest } = LOCAL_CLAIM;
    expect(directoryUsernameClaimRequestSchema.safeParse(rest).success).toBe(false);
  });

  it("accepts an empty name, so the function returns username_empty (USR-9)", () => {
    expect(
      directoryUsernameClaimRequestSchema.safeParse({ ...PERSON_CLAIM, username: "" }).success,
    ).toBe(true);
  });

  it("accepts a blank name, so the function canonicalises it (USR-9)", () => {
    expect(
      directoryUsernameClaimRequestSchema.safeParse({ ...PERSON_CLAIM, username: "   " }).success,
    ).toBe(true);
  });

  it("keeps the raw name, so the function derives the canonical form", () => {
    const parsed = directoryUsernameClaimRequestSchema.parse({
      ...PERSON_CLAIM,
      username: "  BlueTiger47 ",
    });
    expect(parsed.username).toBe("  BlueTiger47 ");
  });
});

describe("username claim result and refusal (USR-1, USR-2)", () => {
  it("accepts a result with the canonical form only", () => {
    expect(directoryUsernameClaimResultSchema.parse({ canonical: "bluetiger47" })).toEqual({
      canonical: "bluetiger47",
    });
  });

  it("accepts each refusal reason", () => {
    for (const reason of DIRECTORY_USERNAME_CLAIM_REFUSAL_REASONS) {
      const canonical = reason === "username_empty" ? null : "bluetiger47";
      expect(
        directoryUsernameClaimRefusalSchema.safeParse({ reason, canonical }).success,
      ).toBe(true);
    }
  });

  it("accepts an empty-name refusal with a null canonical form", () => {
    expect(
      directoryUsernameClaimRefusalSchema.safeParse({ reason: "username_empty", canonical: null })
        .success,
    ).toBe(true);
  });

  it("refuses a null canonical form for another reason (USR-9)", () => {
    expect(
      directoryUsernameClaimRefusalSchema.safeParse({ reason: "username_taken", canonical: null })
        .success,
    ).toBe(false);
  });

  it("refuses a canonical form for an empty-name refusal (USR-9)", () => {
    expect(
      directoryUsernameClaimRefusalSchema.safeParse({
        reason: "username_empty",
        canonical: "bluetiger47",
      }).success,
    ).toBe(false);
  });

  it("refuses a reason outside the list", () => {
    expect(
      directoryUsernameClaimRefusalSchema.safeParse({ reason: "name_matches", canonical: "x" }).success,
    ).toBe(false);
  });

  it("holds no field that names the other holder", () => {
    const shape = contractShape(directoryUsernameClaimRefusalSchema);
    const keys = Object.keys(shape).sort();
    expect(keys).toEqual(["canonical", "reason"]);
  });
});
