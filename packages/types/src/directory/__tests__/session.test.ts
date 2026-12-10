import { describe, expect, it } from "vitest";
import {
  directorySessionCheckSchema,
  directorySessionSchema,
  directorySignInRequestSchema,
  directorySignInResponseSchema,
} from "../session.js";

/** One valid session row of the contract. */
const VALID_SESSION = {
  id: "ses_0001",
  person_id: "dir_person_a_0001",
  school_id: "sch_fixture_a",
  expires_at: "2026-12-08T17:00:00+07:00",
  auth_strength: "code_only",
  idle_timeout_seconds: 1800,
  last_seen_at: "2026-12-08T09:05:00+07:00",
  origin_program: "science",
  ip_address: "203.0.113.10",
  user_agent: "Fixture Browser",
  created_at: "2026-12-08T09:05:00+07:00",
} as const;

describe("directory session (SES-2, SES-5)", () => {
  it("accepts a valid session", () => {
    const result = directorySessionSchema.safeParse(VALID_SESSION);
    expect(result.success).toBe(true);
  });

  it("refuses a session without an expiry time", () => {
    const result = directorySessionSchema.safeParse({
      ...VALID_SESSION,
      expires_at: undefined,
    });
    expect(result.success).toBe(false);
  });

  it("refuses a strength outside the two values", () => {
    const result = directorySessionSchema.safeParse({
      ...VALID_SESSION,
      auth_strength: "partial",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a session that carries a token hash", () => {
    const result = directorySessionSchema.safeParse({
      ...VALID_SESSION,
      token_hash: "a".repeat(64),
    });
    expect(result.success).toBe(false);
  });

  it("refuses a session that carries a raw token", () => {
    const result = directorySessionSchema.safeParse({
      ...VALID_SESSION,
      token: "a".repeat(64),
    });
    expect(result.success).toBe(false);
  });
});

describe("directory sign-in (SES-10, SES-13)", () => {
  it("accepts a sign-in request with a username and a password", () => {
    const result = directorySignInRequestSchema.safeParse({
      username: "fixture.alpha.one",
      password: "a password",
      program: "reading",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a sign-in request without a password", () => {
    const result = directorySignInRequestSchema.safeParse({
      username: "fixture.alpha.one",
    });
    expect(result.success).toBe(false);
  });

  it("accepts a sign-in answer with the session and the person", () => {
    const result = directorySignInResponseSchema.safeParse({
      session: VALID_SESSION,
      person: {
        id: "dir_person_a_0001",
        username: "fixture.alpha.one",
        display_username: "Fixture Alpha",
        name: "Fixture Student Alpha",
        school_id: "sch_fixture_a",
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
