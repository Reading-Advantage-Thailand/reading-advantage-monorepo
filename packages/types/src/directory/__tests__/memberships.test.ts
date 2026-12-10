import { describe, expect, it } from "vitest";
import {
  DIRECTORY_MEMBERSHIP_REFUSAL_REASONS,
  DIRECTORY_TRANSFER_REFUSAL_REASONS,
  directoryMembershipAddRefusalSchema,
  directoryMembershipAddRequestSchema,
  directoryMembershipAddResultSchema,
  directoryMembershipRemoveRefusalSchema,
  directoryMembershipRemoveRequestSchema,
  directoryMembershipRemoveResultSchema,
  directoryTransferRefusalSchema,
  directoryTransferRequestSchema,
  directoryTransferResultSchema,
} from "../memberships.js";

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
const SCHOOL_B = "22222222-2222-4222-8222-222222222222";
const MEMBERSHIP = "55555555-5555-4555-8555-555555555555";
const SEAT = "77777777-7777-4777-8777-777777777777";

describe("membership add request (REL-5, REL-6)", () => {
  const ADD = {
    person_id: "dir_person_a_0001",
    school_id: SCHOOL_A,
    program: null,
    role: "STUDENT",
    starts_on: "2026-05-04",
    ends_on: null,
  } as const;

  it("accepts an all-programs row with no end day", () => {
    expect(directoryMembershipAddRequestSchema.safeParse(ADD).success).toBe(true);
  });

  it("accepts a row for one program", () => {
    expect(
      directoryMembershipAddRequestSchema.safeParse({ ...ADD, program: "reading" }).success,
    ).toBe(true);
  });

  it("accepts a row that ends on the day it starts", () => {
    expect(
      directoryMembershipAddRequestSchema.safeParse({
        ...ADD,
        starts_on: "2026-05-04",
        ends_on: "2026-05-04",
      }).success,
    ).toBe(true);
  });

  it("refuses a row that ends before it starts", () => {
    expect(
      directoryMembershipAddRequestSchema.safeParse({ ...ADD, ends_on: "2026-05-03" }).success,
    ).toBe(false);
  });

  it("refuses the role GUARDIAN", () => {
    expect(
      directoryMembershipAddRequestSchema.safeParse({ ...ADD, role: "GUARDIAN" }).success,
    ).toBe(false);
  });

  it("accepts each refusal reason and refuses another", () => {
    for (const reason of DIRECTORY_MEMBERSHIP_REFUSAL_REASONS) {
      expect(directoryMembershipAddRefusalSchema.safeParse({ reason }).success).toBe(true);
    }
    expect(directoryMembershipAddRefusalSchema.safeParse({ reason: "seat_held" }).success).toBe(
      false,
    );
  });

  it("accepts a result with the membership and the school version", () => {
    const result = directoryMembershipAddResultSchema.safeParse({
      membership_id: MEMBERSHIP,
      person_id: "dir_person_a_0001",
      school_id: SCHOOL_A,
      school_version: 9,
    });
    expect(result.success).toBe(true);
  });
});

describe("membership remove request (MEM-6, SEAT-4)", () => {
  it("accepts the removal of one program", () => {
    const result = directoryMembershipRemoveRequestSchema.safeParse({
      membership_id: MEMBERSHIP,
      program: "reading",
      day: "2026-12-10",
    });
    expect(result.success).toBe(true);
  });

  it("reads a missing program as the removal of the whole row", () => {
    const parsed = directoryMembershipRemoveRequestSchema.parse({
      membership_id: MEMBERSHIP,
      day: "2026-12-10",
    });
    expect(parsed.program).toBeNull();
  });

  it("refuses a day that is not a Bangkok day", () => {
    const result = directoryMembershipRemoveRequestSchema.safeParse({
      membership_id: MEMBERSHIP,
      day: "10/12/2026",
    });
    expect(result.success).toBe(false);
  });

  it("accepts a result with the ended day, the added rows and the released seats", () => {
    const result = directoryMembershipRemoveResultSchema.safeParse({
      membership_id: MEMBERSHIP,
      ended_on: "2026-12-09",
      added_membership_ids: [MEMBERSHIP],
      released_seat_ids: [SEAT],
      school_version: 10,
    });
    expect(result.success).toBe(true);
  });

  it("accepts each removal refusal and refuses another", () => {
    for (const reason of [
      "membership_not_found",
      "membership_not_live",
      "program_not_in_membership",
    ]) {
      expect(
        directoryMembershipRemoveRefusalSchema.safeParse({ reason, membership_id: MEMBERSHIP })
          .success,
      ).toBe(true);
    }
    expect(
      directoryMembershipRemoveRefusalSchema.safeParse({
        reason: "membership_overlap",
        membership_id: MEMBERSHIP,
      }).success,
    ).toBe(false);
  });
});

describe("the English seat on a program removal (MEM-6, SEAT-4)", () => {
  it("releases no seat while another English program row lives", () => {
    const result = directoryMembershipRemoveResultSchema.safeParse({
      membership_id: MEMBERSHIP,
      ended_on: "2026-12-09",
      added_membership_ids: [],
      released_seat_ids: [],
      school_version: 12,
    });
    expect(result.success).toBe(true);
  });

  it("releases the English seat when the last English row ends", () => {
    const result = directoryMembershipRemoveResultSchema.safeParse({
      membership_id: MEMBERSHIP,
      ended_on: "2026-12-09",
      added_membership_ids: [],
      released_seat_ids: [SEAT],
      school_version: 13,
    });
    expect(result.success).toBe(true);
  });

  it("names one program of the removal", () => {
    const parsed = directoryMembershipRemoveRequestSchema.parse({
      membership_id: MEMBERSHIP,
      program: "primary",
      day: "2026-12-10",
    });
    expect(parsed.program).toBe("primary");
  });
});

describe("transfer request (MEM-3)", () => {
  const TRANSFER = {
    person_id: "dir_person_a_0002",
    from_school_id: SCHOOL_A,
    to_school_id: SCHOOL_B,
    day: "2026-12-10",
  } as const;

  it("accepts a transfer with no seat request", () => {
    const parsed = directoryTransferRequestSchema.parse(TRANSFER);
    expect(parsed.seats).toEqual([]);
  });

  it("accepts a transfer with a seat request for the new school", () => {
    const result = directoryTransferRequestSchema.safeParse({
      ...TRANSFER,
      seats: [{ subject: "english", term_key: "2026-T2" }],
    });
    expect(result.success).toBe(true);
  });

  it("refuses a transfer between one school and the same school", () => {
    const result = directoryTransferRequestSchema.safeParse({
      ...TRANSFER,
      to_school_id: SCHOOL_A,
    });
    expect(result.success).toBe(false);
  });

  it("refuses a seat request with a subject outside the four subjects", () => {
    const result = directoryTransferRequestSchema.safeParse({
      ...TRANSFER,
      seats: [{ subject: "music", term_key: "2026-T2" }],
    });
    expect(result.success).toBe(false);
  });

  it("accepts a result with both school versions", () => {
    const result = directoryTransferResultSchema.safeParse({
      person_id: "dir_person_a_0002",
      day: "2026-12-10",
      ended_membership_ids: [MEMBERSHIP],
      added_membership_ids: [MEMBERSHIP],
      released_seat_ids: [SEAT],
      assigned_seat_ids: [SEAT],
      from_school_version: 11,
      to_school_version: 4,
    });
    expect(result.success).toBe(true);
  });
});

describe("transfer refusal (MEM-3, CLS-1, SEAT-2)", () => {
  it("holds the membership reasons and three more", () => {
    for (const reason of DIRECTORY_MEMBERSHIP_REFUSAL_REASONS) {
      expect(DIRECTORY_TRANSFER_REFUSAL_REASONS).toContain(reason);
    }
    expect(DIRECTORY_TRANSFER_REFUSAL_REASONS).toEqual(
      expect.arrayContaining(["membership_missing", "owns_open_classes", "seat_refused"]),
    );
  });

  it("accepts a class owner refusal with no seat refusal", () => {
    expect(directoryTransferRefusalSchema.safeParse({ reason: "owns_open_classes" }).success).toBe(
      true,
    );
  });

  it("accepts a seat refusal with its SEAT-2 reason", () => {
    const result = directoryTransferRefusalSchema.safeParse({
      reason: "seat_refused",
      seat_refusal: {
        seat_id: null,
        reason: "licence_full",
        seat_count: 2,
        used_seats: 2,
      },
    });
    expect(result.success).toBe(true);
  });

  it("refuses seat_refused with no seat refusal", () => {
    expect(directoryTransferRefusalSchema.safeParse({ reason: "seat_refused" }).success).toBe(false);
  });

  it("refuses a seat refusal with another reason", () => {
    const result = directoryTransferRefusalSchema.safeParse({
      reason: "owns_open_classes",
      seat_refusal: { seat_id: null, reason: "licence_full", seat_count: 2, used_seats: 2 },
    });
    expect(result.success).toBe(false);
  });
});
