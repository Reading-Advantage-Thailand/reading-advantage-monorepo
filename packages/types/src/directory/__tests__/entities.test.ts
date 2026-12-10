import { describe, expect, it } from "vitest";
import type { ZodTypeAny } from "zod";
import {
  directoryAuditEventRowSchema,
  directoryClassDayFactRowSchema,
  directoryClassMemberRowSchema,
  directoryClassRowSchema,
  directoryFeedStatusRowSchema,
  directoryLicenceRowSchema,
  directoryLicenceSeatRowSchema,
  directoryLoginRateLimitRowSchema,
  directoryMembershipRowSchema,
  directoryOutboxRowSchema,
  directoryPersonRowSchema,
  directoryProgramIdMapRowSchema,
  directoryReportFeedDayRowSchema,
  directorySchoolRowSchema,
  directorySchoolTermTotalsRowSchema,
  directoryStudentDayFactRowSchema,
  directoryUsernameClaimRowSchema,
} from "../entities.js";

/** One contract with one valid row and one invalid row. */
type ContractCase = {
  name: string;
  schema: ZodTypeAny;
  valid: Record<string, unknown>;
  invalid: Record<string, unknown>;
};

const SCHOOL_A = "11111111-1111-4111-8111-111111111111";
const SCHOOL_B = "22222222-2222-4222-8222-222222222222";
const PERSON_A = "dir_person_a_0001";
const MEMBERSHIP = "33333333-3333-4333-8333-333333333333";
const CLASS_A = "44444444-4444-4444-8444-444444444444";
const LICENCE = "66666666-6666-4666-8666-666666666666";
const SEAT = "77777777-7777-4777-8777-777777777777";
const AUDIT = "88888888-8888-4888-8888-888888888888";
const OUTBOX = "99999999-9999-4999-8999-999999999999";
const AT = "2026-12-08T09:05:00+07:00";

const CASES: ContractCase[] = [
  {
    name: "school",
    schema: directorySchoolRowSchema,
    valid: {
      id: SCHOOL_A,
      name: "Fixture School A",
      district: "Fixture District",
      province: "Bangkok",
      country: "Thailand",
      version: 7,
      status: "active",
      created_at: AT,
      updated_at: AT,
    },
    invalid: {
      id: "sch_fixture_a",
      name: "",
    },
  },
  {
    name: "person",
    schema: directoryPersonRowSchema,
    valid: {
      id: PERSON_A,
      username: "bluetiger47",
      display_username: "Fixture Alpha",
      name: "Fixture Student Alpha",
      email: "alpha@example.invalid",
      school_id: SCHOOL_A,
      status: "active",
      created_at: AT,
      updated_at: AT,
    },
    invalid: {
      id: PERSON_A,
      username: "bluetiger47",
      display_username: "Fixture Alpha",
      school_id: "sch_fixture_a",
    },
  },
  {
    name: "membership",
    schema: directoryMembershipRowSchema,
    valid: {
      id: MEMBERSHIP,
      person_id: PERSON_A,
      school_id: SCHOOL_A,
      program: "reading",
      role: "STUDENT",
      starts_on: "2026-05-04",
      ends_on: null,
      revoked_at: null,
    },
    invalid: {
      id: MEMBERSHIP,
      person_id: PERSON_A,
      school_id: SCHOOL_A,
      program: "reading",
      role: "school_admin",
      starts_on: "2026-05-04",
    },
  },
  {
    name: "class",
    schema: directoryClassRowSchema,
    valid: {
      id: CLASS_A,
      school_id: SCHOOL_A,
      name: "Fixture Class A Reading One",
      teacher_id: PERSON_A,
      grade: 3,
      archived: false,
      class_code: "FIXTURE-CODE-3001",
      code_expires_at: AT,
      picture_password_enabled: true,
      created_at: AT,
      updated_at: AT,
    },
    invalid: {
      id: CLASS_A,
      school_id: SCHOOL_A,
      name: "Fixture Class A Reading One",
      teacher_id: null,
    },
  },
  {
    name: "class member",
    schema: directoryClassMemberRowSchema,
    valid: {
      class_id: CLASS_A,
      person_id: PERSON_A,
      school_id: SCHOOL_A,
      role: "student",
      joined_on: "2026-05-11",
      ends_on: null,
    },
    invalid: {
      class_id: CLASS_A,
      person_id: PERSON_A,
      school_id: SCHOOL_A,
      role: "admin",
      joined_on: "2026-05-11",
    },
  },
  {
    name: "licence",
    schema: directoryLicenceRowSchema,
    valid: {
      id: LICENCE,
      school_id: SCHOOL_A,
      subject: "english",
      term_key: "2026-T2",
      seat_count: 30,
      starts_on: "2026-07-01",
      ends_on: "2026-12-31",
      status: "active",
      created_at: AT,
      updated_at: AT,
    },
    invalid: {
      id: LICENCE,
      school_id: SCHOOL_A,
      subject: "music",
      term_key: "2026-T2",
      seat_count: 30,
      starts_on: "2026-07-01",
      ends_on: "2026-12-31",
    },
  },
  {
    name: "licence seat",
    schema: directoryLicenceSeatRowSchema,
    valid: {
      id: SEAT,
      school_id: SCHOOL_A,
      licence_id: LICENCE,
      person_id: PERSON_A,
      subject: "english",
      term_key: "2026-T2",
      assigned_at: AT,
      released_at: null,
    },
    invalid: {
      id: SEAT,
      school_id: SCHOOL_A,
      licence_id: LICENCE,
      person_id: PERSON_A,
      subject: "english",
      term_key: "2026-T2",
      released_at: null,
    },
  },
  {
    name: "login rate limit",
    schema: directoryLoginRateLimitRowSchema,
    valid: {
      identifier: "bluetiger47",
      kind: "username",
      failed_count: 2,
      window_start: AT,
      last_attempt_at: AT,
    },
    invalid: {
      identifier: "bluetiger47",
      kind: "device",
      failed_count: 2,
      window_start: AT,
    },
  },
  {
    name: "audit event",
    schema: directoryAuditEventRowSchema,
    valid: {
      id: AUDIT,
      at: AT,
      actor_person_id: PERSON_A,
      actor_staff_id: null,
      action: "seat.release",
      target_type: "licence_seat",
      target_id: SEAT,
      school_id: SCHOOL_A,
      reason: "The student moved to another school.",
      metadata: {},
    },
    invalid: {
      id: AUDIT,
      at: AT,
      action: "",
      target_type: "licence_seat",
    },
  },
  {
    name: "student day fact",
    schema: directoryStudentDayFactRowSchema,
    valid: {
      day: "2026-12-08",
      school_id: SCHOOL_A,
      person_id: PERSON_A,
      program: "science",
      term_key: "2026-T2",
      events: 4,
      lessons_done: 1,
      items_read: 12,
      xp_earned: 30,
      last_event_at: AT,
    },
    invalid: {
      day: "2026-12-08",
      school_id: SCHOOL_A,
      person_id: PERSON_A,
      program: "science",
      term_key: "2026-T2",
      events: -1,
    },
  },
  {
    name: "class day fact",
    schema: directoryClassDayFactRowSchema,
    valid: {
      day: "2026-12-08",
      school_id: SCHOOL_A,
      class_id: CLASS_A,
      program: "science",
      activities: 1,
    },
    invalid: {
      day: "2026-12-08",
      school_id: SCHOOL_A,
      class_id: CLASS_A,
      program: "science",
      activities: -1,
    },
  },
  {
    name: "feed status",
    schema: directoryFeedStatusRowSchema,
    valid: {
      school_id: SCHOOL_A,
      program: "science",
      last_run_at: AT,
      last_day: "2026-12-08",
      status: "ok",
    },
    invalid: {
      school_id: SCHOOL_A,
      program: "science",
      last_run_at: null,
      last_day: null,
      status: "broken",
    },
  },
  {
    name: "report feed day",
    schema: directoryReportFeedDayRowSchema,
    valid: {
      school_id: SCHOOL_A,
      program: "science",
      day: "2026-12-08",
      last_run_at: AT,
      rows_written: 0,
    },
    invalid: {
      school_id: SCHOOL_A,
      program: "science",
      day: "2026-12-08",
      last_run_at: AT,
      rows_written: -1,
    },
  },
  {
    name: "school term totals",
    schema: directorySchoolTermTotalsRowSchema,
    valid: {
      school_id: SCHOOL_A,
      program: "science",
      term_key: "2026-T2",
      students: 2,
      events: 8,
      lessons_done: 2,
      items_read: 24,
      xp_earned: 60,
      state: "frozen",
      term_ends_on: "2026-12-31",
      frozen_at: AT,
      completed_at: null,
    },
    invalid: {
      school_id: SCHOOL_A,
      program: "science",
      term_key: "2026-T2",
      students: 2,
      events: 8,
      lessons_done: 2,
      items_read: 24,
      xp_earned: 60,
      state: "frozen",
      frozen_at: null,
    },
  },
  {
    name: "program id map",
    schema: directoryProgramIdMapRowSchema,
    valid: {
      kind: "person",
      program: "reading",
      local_id: "1001",
      directory_id: PERSON_A,
      school_id: SCHOOL_A,
      state: "mapped",
      mapped_at: AT,
    },
    invalid: {
      kind: "student",
      program: "reading",
      local_id: "1001",
      directory_id: PERSON_A,
      school_id: SCHOOL_A,
      state: "mapped",
      mapped_at: AT,
    },
  },
  {
    name: "username claim",
    schema: directoryUsernameClaimRowSchema,
    valid: {
      canonical: "bluetiger47",
      program: "reading",
      school_id: SCHOOL_A,
      person_id: PERSON_A,
      local_id: null,
      kind: "person",
      claimed_at: AT,
    },
    invalid: {
      canonical: "bluetiger47",
      program: "reading",
      school_id: SCHOOL_A,
      person_id: PERSON_A,
      local_id: null,
      kind: "student",
      claimed_at: AT,
    },
  },
  {
    name: "outbox row",
    schema: directoryOutboxRowSchema,
    valid: {
      id: OUTBOX,
      school_id: SCHOOL_B,
      program: "reading",
      kind: "credential",
      person_id: PERSON_A,
      state: "pending",
      attempts: 0,
      created_at: AT,
      done_at: null,
      last_error_code: null,
    },
    invalid: {
      id: OUTBOX,
      school_id: SCHOOL_B,
      program: "reading",
      kind: "",
      state: "pending",
      attempts: 0,
      created_at: AT,
    },
  },
];

describe("directory row contracts (CON-1, section 5.2)", () => {
  it.each(CASES)("accepts a valid $name row", ({ schema, valid }) => {
    const result = schema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it.each(CASES)("refuses an invalid $name row", ({ schema, invalid }) => {
    const result = schema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});

describe("CON-5: the value rules of the row contracts", () => {
  const DAY_FACT = {
    day: "2026-12-08",
    school_id: SCHOOL_A,
    person_id: PERSON_A,
    program: "science",
    term_key: "2026-T2",
    events: 1,
    lessons_done: 0,
    items_read: 0,
    xp_earned: 0,
    last_event_at: null,
  };

  const CLAIM = {
    canonical: "bluetiger47",
    program: "reading",
    school_id: SCHOOL_A,
    person_id: PERSON_A,
    local_id: null,
    kind: "person",
    claimed_at: AT,
  };

  it("accepts one event and refuses zero events (DSH-12)", () => {
    expect(directoryStudentDayFactRowSchema.safeParse(DAY_FACT).success).toBe(true);
    expect(
      directoryStudentDayFactRowSchema.safeParse({ ...DAY_FACT, events: 0 }).success,
    ).toBe(false);
  });

  it("refuses a claim with two owners and a claim with no owner", () => {
    expect(
      directoryUsernameClaimRowSchema.safeParse({ ...CLAIM, local_id: "1001" }).success,
    ).toBe(false);
    expect(
      directoryUsernameClaimRowSchema.safeParse({
        ...CLAIM,
        person_id: null,
        local_id: null,
      }).success,
    ).toBe(false);
  });

  it("refuses a claim whose kind does not name its owner", () => {
    expect(
      directoryUsernameClaimRowSchema.safeParse({
        ...CLAIM,
        kind: "local",
      }).success,
    ).toBe(false);
  });

  it("keeps a frozen term with a freeze time and no completed time", () => {
    const row = {
      school_id: SCHOOL_A,
      program: "science",
      term_key: "2026-T2",
      students: 1,
      events: 1,
      lessons_done: 0,
      items_read: 0,
      xp_earned: 0,
      state: "frozen",
      frozen_at: AT,
      completed_at: null,
    };
    expect(directorySchoolTermTotalsRowSchema.safeParse(row).success).toBe(true);
    expect(
      directorySchoolTermTotalsRowSchema.safeParse({ ...row, frozen_at: null }).success,
    ).toBe(false);
  });

  it("moves a completed term to its completed time (PRV-4)", () => {
    const row = {
      school_id: SCHOOL_A,
      program: "science",
      term_key: "2026-T2",
      students: 1,
      events: 1,
      lessons_done: 0,
      items_read: 0,
      xp_earned: 0,
      state: "completed",
      frozen_at: AT,
      completed_at: AT,
    };
    expect(directorySchoolTermTotalsRowSchema.safeParse(row).success).toBe(true);
    expect(
      directorySchoolTermTotalsRowSchema.safeParse({ ...row, completed_at: null }).success,
    ).toBe(false);
  });
});
