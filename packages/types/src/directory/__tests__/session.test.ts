import { describe, expect, it } from "vitest";
import type { ZodTypeAny } from "zod";
import {
  directorySessionCheckSchema,
  directorySessionSummarySchema,
  directorySignInResponseSchema,
} from "../summaries.js";
import {
  directoryCloseClassLoginRequestSchema,
  directoryCloseClassLoginResultSchema,
  directoryCreateSessionRequestSchema,
  directoryCreateSessionResultSchema,
  directoryResolveStudentLoginRequestSchema,
  directoryResolveStudentLoginResultSchema,
  directorySignInRequestSchema,
} from "../session.js";

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
const PERSON_A = "dir_person_a_0001";
const CLASS_A = "44444444-4444-4444-8444-444444444444";
const CLASS_LOGIN = "55555555-5555-4555-8555-555555555555";
const AT = "2026-12-08T09:05:00+07:00";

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

/** One valid session summary of the contract. */
const VALID_SESSION = {
  id: "ses_0001",
  person_id: PERSON_A,
  school_id: SCHOOL_A,
  expires_at: "2026-12-08T17:00:00+07:00",
  auth_strength: "code_only",
  idle_timeout_seconds: 1800,
  last_seen_at: "2026-12-08T09:05:00+07:00",
  origin_program: "science",
  class_id: CLASS_A,
  class_login_session_id: CLASS_LOGIN,
  ip_address: "203.0.113.10",
  user_agent: "Fixture Browser",
  created_at: "2026-12-08T09:05:00+07:00",
} as const;

/** One valid class login summary of the contract. */
const CLASS_LOGIN_SUMMARY = {
  id: CLASS_LOGIN,
  school_id: SCHOOL_A,
  class_id: CLASS_A,
  teacher_id: PERSON_A,
  starts_at: AT,
  expires_at: "2026-12-08T15:00:00+07:00",
  closed_at: null,
} as const;

describe("directory session summary (SES-2, SES-5, SES-14)", () => {
  it("accepts a valid session", () => {
    const result = directorySessionSummarySchema.safeParse(VALID_SESSION);
    expect(result.success).toBe(true);
  });

  it("refuses a session without an expiry time", () => {
    const result = directorySessionSummarySchema.safeParse({
      ...VALID_SESSION,
      expires_at: undefined,
    });
    expect(result.success).toBe(false);
  });

  it("refuses a strength outside the two values", () => {
    const result = directorySessionSummarySchema.safeParse({
      ...VALID_SESSION,
      auth_strength: "partial",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a session that carries a token hash", () => {
    const result = directorySessionSummarySchema.safeParse({
      ...VALID_SESSION,
      token_hash: "a".repeat(64),
    });
    expect(result.success).toBe(false);
  });

  it("refuses a session that carries a raw token", () => {
    const result = directorySessionSummarySchema.safeParse({
      ...VALID_SESSION,
      token: "a".repeat(64),
    });
    expect(result.success).toBe(false);
  });

  it("refuses a class id that is not a UUID", () => {
    const result = directorySessionSummarySchema.safeParse({
      ...VALID_SESSION,
      class_id: "cls_a_science_01",
    });
    expect(result.success).toBe(false);
  });

  it("projects the active school as school_id and holds no hash column", () => {
    const keys = Object.keys(contractShape(directorySessionSummarySchema));
    expect(keys).toContain("school_id");
    expect(keys).toContain("class_id");
    expect(keys).toContain("class_login_session_id");
    expect(keys).not.toContain("active_school_id");
    expect(keys).not.toContain("token_hash");
  });

  it("refuses a code_only session without a class (SES-14)", () => {
    const result = directorySessionSummarySchema.safeParse({
      ...VALID_SESSION,
      class_id: null,
    });
    expect(result.success).toBe(false);
  });

  it("refuses a code_only session without a class login (SES-14)", () => {
    const result = directorySessionSummarySchema.safeParse({
      ...VALID_SESSION,
      class_login_session_id: null,
    });
    expect(result.success).toBe(false);
  });

  it("refuses a code_only session without an origin program (SES-14)", () => {
    const result = directorySessionSummarySchema.safeParse({
      ...VALID_SESSION,
      origin_program: null,
    });
    expect(result.success).toBe(false);
  });

  it("accepts a full session with no class scope", () => {
    const result = directorySessionSummarySchema.safeParse({
      ...VALID_SESSION,
      auth_strength: "full",
      origin_program: null,
      class_id: null,
      class_login_session_id: null,
    });
    expect(result.success).toBe(true);
  });
});

describe("directory sign-in (SES-10, SES-13)", () => {
  it("accepts a sign-in request with a username and a password", () => {
    const result = directorySignInRequestSchema.safeParse({
      username: "bluetiger47",
      password: "a password",
      program: "reading",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a sign-in request without a password", () => {
    const result = directorySignInRequestSchema.safeParse({
      username: "bluetiger47",
    });
    expect(result.success).toBe(false);
  });

  it("accepts a sign-in answer with the session and the person", () => {
    const result = directorySignInResponseSchema.safeParse({
      session: VALID_SESSION,
      person: {
        id: PERSON_A,
        username: "bluetiger47",
        display_username: "Fixture Alpha",
        name: "Fixture Student Alpha",
        school_id: SCHOOL_A,
      },
    });
    expect(result.success).toBe(true);
  });

  it("refuses a sign-in answer without a person", () => {
    const result = directorySignInResponseSchema.safeParse({
      session: VALID_SESSION,
    });
    expect(result.success).toBe(false);
  });
});

describe("directory student sign-in request (SES-10, SES-14)", () => {
  it("accepts a picture password request with its picture steps", () => {
    const result = directoryResolveStudentLoginRequestSchema.safeParse({
      method: "picture_password",
      program: "primary",
      now: AT,
      classCode: "FIXTURE-CODE",
      studentId: PERSON_A,
      pictures: [1, 2, 3],
    });
    expect(result.success).toBe(true);
  });

  it("accepts a QR card request with its token", () => {
    const result = directoryResolveStudentLoginRequestSchema.safeParse({
      method: "qr_card",
      program: "reading",
      now: AT,
      token: "a-card-token",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a class code and name request", () => {
    const result = directoryResolveStudentLoginRequestSchema.safeParse({
      method: "class_code_name",
      program: "primary",
      now: AT,
      classCode: "FIXTURE-CODE",
      studentId: PERSON_A,
    });
    expect(result.success).toBe(true);
  });

  it("refuses a method outside the three values", () => {
    const result = directoryResolveStudentLoginRequestSchema.safeParse({
      method: "password",
      program: "reading",
      now: AT,
      studentId: PERSON_A,
    });
    expect(result.success).toBe(false);
  });

  it("refuses a class code and name request without the student", () => {
    const result = directoryResolveStudentLoginRequestSchema.safeParse({
      method: "class_code_name",
      program: "primary",
      now: AT,
      classCode: "FIXTURE-CODE",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a picture step that is not an integer", () => {
    const result = directoryResolveStudentLoginRequestSchema.safeParse({
      method: "picture_password",
      program: "primary",
      now: AT,
      classCode: "FIXTURE-CODE",
      studentId: PERSON_A,
      pictures: [1.5],
    });
    expect(result.success).toBe(false);
  });
});

describe("directory student sign-in result (SES-14)", () => {
  const PERSON = {
    id: PERSON_A,
    username: "bluetiger47",
    display_username: "Fixture Alpha",
    name: "Fixture Student Alpha",
    school_id: SCHOOL_A,
  };

  it("accepts a result with the person and its class login", () => {
    const result = directoryResolveStudentLoginResultSchema.safeParse({
      outcome: "signed_in",
      person: PERSON,
      classLogin: CLASS_LOGIN_SUMMARY,
    });
    expect(result.success).toBe(true);
  });

  it("reads a missing class login as null", () => {
    const parsed = directoryResolveStudentLoginResultSchema.parse({ outcome: "signed_in", person: PERSON });
    // Narrow on the outcome before a classLogin read.
    if (parsed === null) {
      throw new Error("expected a signed_in result");
    }
    if ("outcome" in parsed) {
      expect(parsed.outcome).toBe("signed_in");
      if (parsed.outcome !== "signed_in") {
        throw new Error("expected a signed_in result");
      }
    }
    expect(parsed.classLogin).toBeNull();
  });

  it("accepts a null result when nothing matches", () => {
    expect(directoryResolveStudentLoginResultSchema.safeParse(null).success).toBe(
      true,
    );
  });

  it("refuses a result without a person", () => {
    expect(
      directoryResolveStudentLoginResultSchema.safeParse({ outcome: "signed_in", classLogin: null }).success,
    ).toBe(false);
  });
});

describe("directory create session (SES-2, SES-14, section 18.1)", () => {
  const CREATE = {
    id: "ses_0002",
    token_hash: "a".repeat(64),
    person_id: PERSON_A,
    expires_at: "2026-12-15T09:05:00+07:00",
    auth_strength: "full",
    idle_timeout_seconds: null,
    origin_program: "reading",
    active_school_id: SCHOOL_A,
    class_id: null,
    class_login_session_id: null,
    ip_address: "203.0.113.10",
    user_agent: "Fixture Browser",
  } as const;

  it("accepts the full input of the port", () => {
    expect(directoryCreateSessionRequestSchema.safeParse(CREATE).success).toBe(true);
  });

  it("refuses a token hash that is not 64 hexadecimal characters", () => {
    expect(
      directoryCreateSessionRequestSchema.safeParse({
        ...CREATE,
        token_hash: "a".repeat(63),
      }).success,
    ).toBe(false);
  });

  it("holds the session id that the adapter makes", () => {
    expect(Object.keys(contractShape(directoryCreateSessionRequestSchema))).toContain(
      "id",
    );
  });

  it("returns void", () => {
    expect(directoryCreateSessionResultSchema.safeParse(undefined).success).toBe(true);
    expect(directoryCreateSessionResultSchema.safeParse({}).success).toBe(false);
  });
});

describe("directory class login close (SES-14, section 18.1)", () => {
  it("accepts the class login session id and the close time", () => {
    expect(
      directoryCloseClassLoginRequestSchema.safeParse({
        classLoginSessionId: CLASS_LOGIN,
        now: AT,
      }).success,
    ).toBe(true);
  });

  it("refuses a class login id that is not a UUID", () => {
    expect(
      directoryCloseClassLoginRequestSchema.safeParse({
        classLoginSessionId: "cls_login_1",
        now: AT,
      }).success,
    ).toBe(false);
  });

  it("returns void, so a second close changes nothing", () => {
    expect(directoryCloseClassLoginResultSchema.safeParse(undefined).success).toBe(
      true,
    );
    expect(directoryCloseClassLoginResultSchema.safeParse(null).success).toBe(false);
  });
});

describe("directory session check (SES-7)", () => {
  it("accepts a check that holds a session", () => {
    const result = directorySessionCheckSchema.safeParse({
      valid: true,
      reason: null,
      session: VALID_SESSION,
      checked_at: "2026-12-08T09:06:00+07:00",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a check that holds no session but no reason", () => {
    const result = directorySessionCheckSchema.safeParse({
      valid: false,
      reason: null,
      session: null,
      checked_at: "2026-12-08T09:06:00+07:00",
    });
    expect(result.success).toBe(false);
  });
});
