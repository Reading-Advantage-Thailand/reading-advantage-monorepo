import { describe, expect, it } from "vitest";
import {
  directoryLicenceSeatSchema,
  directorySeatRefusalSchema,
  directorySeatReleaseRequestSchema,
  directorySeatRequestSchema,
  directorySeatResultSchema,
} from "../seat.js";

describe("directory seat request (SEAT-1)", () => {
  it("accepts a request with the student, the school, the subject, and the term", () => {
    const result = directorySeatRequestSchema.safeParse({
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      subject: "english",
      term_key: "2026-a",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a request without a term key", () => {
    const result = directorySeatRequestSchema.safeParse({
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      subject: "english",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a request for a subject outside the four subjects", () => {
    const result = directorySeatRequestSchema.safeParse({
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      subject: "music",
      term_key: "2026-a",
    });
    expect(result.success).toBe(false);
  });
});

describe("directory seat result", () => {
  it("accepts a result that names the seat", () => {
    const result = directorySeatResultSchema.safeParse({
      seat_id: "seat_a_eng_alpha",
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      licence_id: "lic_a_english",
      subject: "english",
      term_key: "2026-a",
      assigned_at: "2026-12-08T09:05:00+07:00",
      already_held: false,
    });
    expect(result.success).toBe(true);
  });

  it("refuses a result without a licence", () => {
    const result = directorySeatResultSchema.safeParse({
      seat_id: "seat_a_eng_alpha",
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      subject: "english",
      term_key: "2026-a",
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

describe("directory seat release (SEAT-4)", () => {
  it("accepts a release with a reason", () => {
    const result = directorySeatReleaseRequestSchema.safeParse({
      seat_id: "seat_a_eng_bravo",
      reason: "The student moved to another school.",
      released_at: "2026-11-20T17:00:00+07:00",
    });
    expect(result.success).toBe(true);
  });

  it("refuses a release without a reason", () => {
    const result = directorySeatReleaseRequestSchema.safeParse({
      seat_id: "seat_a_eng_bravo",
      released_at: "2026-11-20T17:00:00+07:00",
    });
    expect(result.success).toBe(false);
  });
});

describe("directory licence seat", () => {
  it("accepts a seat that is held", () => {
    const result = directoryLicenceSeatSchema.safeParse({
      id: "seat_a_eng_alpha",
      school_id: "sch_fixture_a",
      licence_id: "lic_a_english",
      person_id: "dir_person_a_0001",
      subject: "english",
      term_key: "2026-a",
      assigned_at: "2026-12-08T09:05:00+07:00",
      released_at: null,
      starts_on: "2026-07-01",
      ends_on: null,
    });
    expect(result.success).toBe(true);
  });

  it("refuses a seat with a day that is not a Bangkok day", () => {
    const result = directoryLicenceSeatSchema.safeParse({
      id: "seat_a_eng_alpha",
      school_id: "sch_fixture_a",
      licence_id: "lic_a_english",
      person_id: "dir_person_a_0001",
      subject: "english",
      term_key: "2026-a",
      assigned_at: "2026-12-08T09:05:00+07:00",
      released_at: null,
      starts_on: "01.07.2026",
      ends_on: null,
    });
    expect(result.success).toBe(false);
  });
});
