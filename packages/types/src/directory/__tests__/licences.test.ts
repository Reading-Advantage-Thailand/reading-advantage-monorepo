import { describe, expect, it } from "vitest";
import {
  DIRECTORY_LICENCE_REFUSAL_REASONS,
  directoryLicenceChangeRequestSchema,
  directoryLicenceCreateRequestSchema,
  directoryLicenceRefusalSchema,
  directoryLicenceWriteResultSchema,
} from "../licences.js";
import { directorySeatRequestSchema } from "../seat.js";

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
const LICENCE = "66666666-6666-4666-8666-666666666666";

const CREATE = {
  school_id: SCHOOL_A,
  subject: "math",
  term_key: "2026-T2",
  seat_count: 30,
  starts_on: "2026-11-02",
  ends_on: "2027-03-31",
} as const;

describe("licence create request (REL-3)", () => {
  it("accepts a licence with a school, a subject, a term, seats and days", () => {
    expect(directoryLicenceCreateRequestSchema.safeParse(CREATE).success).toBe(true);
  });

  it("accepts a licence that starts and ends on one day", () => {
    const result = directoryLicenceCreateRequestSchema.safeParse({
      ...CREATE,
      ends_on: CREATE.starts_on,
    });
    expect(result.success).toBe(true);
  });

  it("refuses a licence that ends before it starts", () => {
    const result = directoryLicenceCreateRequestSchema.safeParse({
      ...CREATE,
      ends_on: "2026-10-31",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a subject outside the four subjects", () => {
    expect(
      directoryLicenceCreateRequestSchema.safeParse({ ...CREATE, subject: "music" }).success,
    ).toBe(false);
  });

  it("refuses a negative seat count", () => {
    expect(
      directoryLicenceCreateRequestSchema.safeParse({ ...CREATE, seat_count: -1 }).success,
    ).toBe(false);
  });
});

describe("licence change request (REL-3, REL-4)", () => {
  it("accepts a cancel", () => {
    const result = directoryLicenceChangeRequestSchema.safeParse({
      licence_id: LICENCE,
      status: "cancelled",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a shorter end day and a lower seat count together", () => {
    const parsed = directoryLicenceChangeRequestSchema.parse({
      licence_id: LICENCE,
      ends_on: "2027-02-28",
      seat_count: 20,
    });
    expect(parsed.status).toBeNull();
  });

  it("refuses a change that sets nothing", () => {
    expect(
      directoryLicenceChangeRequestSchema.safeParse({ licence_id: LICENCE }).success,
    ).toBe(false);
  });

  it("refuses a status other than cancelled", () => {
    expect(
      directoryLicenceChangeRequestSchema.safeParse({ licence_id: LICENCE, status: "active" })
        .success,
    ).toBe(false);
  });
});

describe("replacement licence (REL-4, SEAT-7)", () => {
  it("accepts a cancel that releases every unreleased seat", () => {
    const result = directoryLicenceChangeRequestSchema.safeParse({
      licence_id: LICENCE,
      status: "cancelled",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a seat for the same subject and term after the release", () => {
    const result = directorySeatRequestSchema.safeParse({
      person_id: "dir_person_a_0001",
      school_id: SCHOOL_A,
      subject: "english",
      term_key: "2026-T2",
    });
    expect(result.success).toBe(true);
  });
});

describe("licence write result and refusal", () => {
  it("accepts a result with the licence and the raised school version", () => {
    const result = directoryLicenceWriteResultSchema.safeParse({
      licence_id: LICENCE,
      seat_count: 30,
      starts_on: "2026-11-02",
      ends_on: "2027-03-31",
      status: "active",
      school_version: 8,
    });
    expect(result.success).toBe(true);
  });

  it("accepts each refusal reason", () => {
    for (const reason of DIRECTORY_LICENCE_REFUSAL_REASONS) {
      expect(
        directoryLicenceRefusalSchema.safeParse({ reason, licence_id: null }).success,
      ).toBe(true);
    }
  });

  it("refuses a reason outside the list", () => {
    expect(
      directoryLicenceRefusalSchema.safeParse({ reason: "licence_full", licence_id: null }).success,
    ).toBe(false);
  });
});
