import { describe, expect, it } from "vitest";
import { directoryLicenceSeatRowSchema } from "../entities.js";
import {
  directorySeatRefusalSchema,
  directorySeatReleaseRefusalSchema,
  directorySeatReleaseResultSchema,
  directorySeatResultSchema,
  directorySeatSummarySchema,
} from "../summaries.js";
import {
  directorySeatReleaseRequestSchema,
  directorySeatRequestSchema,
} from "../seat.js";

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
const PERSON_A = "dir_person_a_0001";
const LICENCE = "66666666-6666-4666-8666-666666666666";
const SEAT = "77777777-7777-4777-8777-777777777777";

describe("directory seat request (SEAT-1)", () => {
  it("accepts a request with the student, the school, the subject, and the term", () => {
    const result = directorySeatRequestSchema.safeParse({
      person_id: PERSON_A,
      school_id: SCHOOL_A,
      subject: "english",
      term_key: "2026-T2",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a request without a term key", () => {
    const result = directorySeatRequestSchema.safeParse({
      person_id: PERSON_A,
      school_id: SCHOOL_A,
      subject: "english",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a request for a subject outside the four subjects", () => {
    const result = directorySeatRequestSchema.safeParse({
      person_id: PERSON_A,
      school_id: SCHOOL_A,
      subject: "music",
      term_key: "2026-T2",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a school id that is not a UUID", () => {
    const result = directorySeatRequestSchema.safeParse({
      person_id: PERSON_A,
      school_id: "sch_fixture_a",
      subject: "english",
      term_key: "2026-T2",
    });
    expect(result.success).toBe(false);
  });
});

describe("directory seat result", () => {
  it("accepts a result that names the seat", () => {
    const result = directorySeatResultSchema.safeParse({
      seat_id: SEAT,
      person_id: PERSON_A,
      school_id: SCHOOL_A,
      licence_id: LICENCE,
      subject: "english",
      term_key: "2026-T2",
      assigned_at: "2026-12-08T09:05:00+07:00",
      already_held: false,
    });
    expect(result.success).toBe(true);
  });

  it("refuses a result without a licence", () => {
    const result = directorySeatResultSchema.safeParse({
      seat_id: SEAT,
      person_id: PERSON_A,
      school_id: SCHOOL_A,
      subject: "english",
      term_key: "2026-T2",
      assigned_at: "2026-12-08T09:05:00+07:00",
      already_held: false,
    });
    expect(result.success).toBe(false);
  });
});

describe("directory seat refusal", () => {
  it("accepts a refusal that names the reason", () => {
    const result = directorySeatRefusalSchema.safeParse({
      seat_id: null,
      reason: "licence_full",
      seat_count: 2,
      used_seats: 2,
    });
    expect(result.success).toBe(true);
  });

  it("refuses a refusal with a reason outside the list", () => {
    const result = directorySeatRefusalSchema.safeParse({
      seat_id: null,
      reason: "no_reason",
      seat_count: null,
      used_seats: null,
    });
    expect(result.success).toBe(false);
  });
});

describe("directory licence seat row (REL-1)", () => {
  it("accepts a seat that is held", () => {
    const result = directoryLicenceSeatRowSchema.safeParse({
      id: SEAT,
      school_id: SCHOOL_A,
      licence_id: LICENCE,
      person_id: PERSON_A,
      subject: "english",
      term_key: "2026-T2",
      assigned_at: "2026-12-08T09:05:00+07:00",
      released_at: null,
    });
    expect(result.success).toBe(true);
  });

  it("has no date column, because the term of the seat is its licence", () => {
    const keys = Object.keys(directoryLicenceSeatRowSchema.shape);
    expect(keys).not.toContain("starts_on");
    expect(keys).not.toContain("ends_on");
    expect(keys).not.toContain("status");
  });
});

describe("directory seat summary (CON-2)", () => {
  it("adds the dates of the licence to a seat row", () => {
    const result = directorySeatSummarySchema.safeParse({
      id: SEAT,
      school_id: SCHOOL_A,
      licence_id: LICENCE,
      person_id: PERSON_A,
      subject: "english",
      term_key: "2026-T2",
      assigned_at: "2026-12-08T09:05:00+07:00",
      released_at: null,
      licence_starts_on: "2026-07-01",
      licence_ends_on: "2026-12-31",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a seat summary without the licence end day", () => {
    const result = directorySeatSummarySchema.safeParse({
      id: SEAT,
      school_id: SCHOOL_A,
      licence_id: LICENCE,
      person_id: PERSON_A,
      subject: "english",
      term_key: "2026-T2",
      assigned_at: "2026-12-08T09:05:00+07:00",
      released_at: null,
      licence_starts_on: "2026-07-01",
    });
    expect(result.success).toBe(false);
  });
});

describe("directory seat release (SEAT-4)", () => {
  it("accepts a release request with the seat id only", () => {
    const parsed = directorySeatReleaseRequestSchema.parse({ seat_id: SEAT });
    expect(parsed.reason).toBeNull();
  });

  it("accepts a release request with a reason for the audit row", () => {
    const result = directorySeatReleaseRequestSchema.safeParse({
      seat_id: SEAT,
      reason: "transfer",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a seat id that is not a UUID", () => {
    expect(directorySeatReleaseRequestSchema.safeParse({ seat_id: "seat-1" }).success).toBe(false);
  });

  it("accepts a result that tells a second release changed nothing", () => {
    const result = directorySeatReleaseResultSchema.safeParse({
      seat_id: SEAT,
      released_at: "2026-12-10T09:00:00+07:00",
      already_released: true,
    });
    expect(result.success).toBe(true);
  });

  it("refuses a result with no release time", () => {
    expect(
      directorySeatReleaseResultSchema.safeParse({ seat_id: SEAT, already_released: false }).success,
    ).toBe(false);
  });

  it("accepts the refusal seat_not_found and no other reason", () => {
    expect(
      directorySeatReleaseRefusalSchema.safeParse({ seat_id: SEAT, reason: "seat_not_found" })
        .success,
    ).toBe(true);
    expect(
      directorySeatReleaseRefusalSchema.safeParse({ seat_id: SEAT, reason: "licence_full" }).success,
    ).toBe(false);
  });
});
