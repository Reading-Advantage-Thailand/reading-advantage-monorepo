import { describe, expect, it } from "vitest";
import type { ZodTypeAny } from "zod";
import {
  directoryAuditEventSchema,
  directoryClassDayFactSchema,
  directoryClassLoginSessionSchema,
  directoryClassMemberSchema,
  directoryClassSchema,
  directoryCredentialSchema,
  directoryFeedStatusSchema,
  directoryLicenceSchema,
  directoryLoginRateLimitSchema,
  directoryMembershipSchema,
  directoryPersonSchema,
  directorySchoolSchema,
  directorySchoolTermTotalsSchema,
  directoryStudentCredentialSchema,
  directoryStudentDayFactSchema,
} from "../entities.js";

/** One contract with one valid row and one invalid row. */
type ContractCase = {
  name: string;
  schema: ZodTypeAny;
  valid: Record<string, unknown>;
  invalid: Record<string, unknown>;
};

const CASES: ContractCase[] = [
  {
    name: "school",
    schema: directorySchoolSchema,
    valid: {
      id: "sch_fixture_a",
      name: "Fixture School A",
      district: "Fixture District",
      province: "Bangkok",
      country: "Thailand",
      version: 7,
      status: "active",
      created_at: "2026-05-01T00:00:00+07:00",
      updated_at: "2026-05-01T00:00:00+07:00",
    },
    invalid: {
      id: "sch_fixture_a",
      name: "",
      created_at: "2026-05-01T00:00:00+07:00",
      updated_at: "2026-05-01T00:00:00+07:00",
    },
  },
  {
    name: "person",
    schema: directoryPersonSchema,
    valid: {
      id: "dir_person_a_0001",
      username: "fixture.alpha.one",
      display_username: "Fixture Alpha",
      name: "Fixture Student Alpha",
      email: "alpha@example.invalid",
      school_id: "sch_fixture_a",
      status: "active",
      created_at: "2026-05-04T00:00:00+07:00",
      updated_at: "2026-05-04T00:00:00+07:00",
    },
    invalid: {
      id: "dir_person_a_0001",
      username: "fixture.alpha.one",
      display_username: "Fixture Alpha",
      created_at: "2026-05-04T00:00:00+07:00",
      updated_at: "2026-05-04T00:00:00+07:00",
    },
  },
  {
    name: "membership",
    schema: directoryMembershipSchema,
    valid: {
      id: "mem_a_alpha_reading",
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      program: "reading",
      role: "STUDENT",
      starts_on: "2026-05-04",
      ends_on: null,
      revoked_at: null,
    },
    invalid: {
      id: "mem_a_alpha_reading",
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      program: "reading",
      role: "school_admin",
      starts_on: "2026-05-04",
      ends_on: null,
      revoked_at: null,
    },
  },
  {
    name: "class",
    schema: directoryClassSchema,
    valid: {
      id: "cls_a_reading_01",
      school_id: "sch_fixture_a",
      name: "Fixture Class A Reading One",
      teacher_id: "dir_person_a_0003",
      grade: 3,
      archived: false,
      class_code: "FIXTURE-CODE-3001",
      code_expires_at: "2026-12-08T17:00:00+07:00",
      picture_password_enabled: true,
      created_at: "2026-05-10T00:00:00+07:00",
      updated_at: "2026-05-10T00:00:00+07:00",
    },
    invalid: {
      id: "cls_a_reading_01",
      school_id: "sch_fixture_a",
      name: "",
      created_at: "2026-05-10T00:00:00+07:00",
      updated_at: "2026-05-10T00:00:00+07:00",
    },
  },
  {
    name: "class member",
    schema: directoryClassMemberSchema,
    valid: {
      class_id: "cls_a_reading_02",
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      role: "student",
      joined_on: "2026-05-11",
      ends_on: null,
    },
    invalid: {
      class_id: "cls_a_reading_02",
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      role: "admin",
      joined_on: "2026-05-11",
      ends_on: null,
    },
  },
  {
    name: "class login session",
    schema: directoryClassLoginSessionSchema,
    valid: {
      id: "cls_ses_0001",
      school_id: "sch_fixture_a",
      class_id: "cls_a_science_01",
      teacher_id: "dir_person_a_0003",
      starts_at: "2026-12-08T09:00:00+07:00",
      expires_at: "2026-12-08T17:00:00+07:00",
      closed_at: null,
    },
    invalid: {
      id: "cls_ses_0001",
      school_id: "sch_fixture_a",
      class_id: "cls_a_science_01",
      teacher_id: "dir_person_a_0003",
      starts_at: "2026-12-08T09:00:00+07:00",
    },
  },
  {
    name: "licence",
    schema: directoryLicenceSchema,
    valid: {
      id: "lic_a_english",
      school_id: "sch_fixture_a",
      subject: "english",
      term_key: "2026-a",
      seat_count: 30,
      starts_on: "2026-07-01",
      ends_on: "2026-12-31",
      status: "active",
      created_at: "2026-07-01T00:00:00+07:00",
      updated_at: "2026-07-01T00:00:00+07:00",
    },
    invalid: {
      id: "lic_a_english",
      school_id: "sch_fixture_a",
      subject: "music",
      term_key: "2026-a",
      starts_on: "2026-07-01",
      ends_on: "2026-12-31",
      created_at: "2026-07-01T00:00:00+07:00",
      updated_at: "2026-07-01T00:00:00+07:00",
    },
  },
  {
    name: "credential",
    schema: directoryCredentialSchema,
    valid: {
      person_id: "dir_person_a_0001",
      provider: "credential",
      temporary_password_issued_at: null,
      created_at: "2026-05-04T00:00:00+07:00",
      updated_at: "2026-05-04T00:00:00+07:00",
    },
    invalid: {
      person_id: "dir_person_a_0001",
      provider: "credential",
      password_hash: "a-hash",
      created_at: "2026-05-04T00:00:00+07:00",
      updated_at: "2026-05-04T00:00:00+07:00",
    },
  },
  {
    name: "student credential",
    schema: directoryStudentCredentialSchema,
    valid: {
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      failed_count: 0,
      locked_until: null,
      rotated_at: null,
      created_at: "2026-05-04T00:00:00+07:00",
      updated_at: "2026-05-04T00:00:00+07:00",
    },
    invalid: {
      person_id: "dir_person_a_0001",
      school_id: "sch_fixture_a",
      card_token_hash: "a-hash",
      created_at: "2026-05-04T00:00:00+07:00",
      updated_at: "2026-05-04T00:00:00+07:00",
    },
  },
  {
    name: "login rate limit",
    schema: directoryLoginRateLimitSchema,
    valid: {
      identifier: "fixture.alpha.one",
      kind: "username",
      failed_count: 2,
      window_start: "2026-12-08T08:00:00+07:00",
      last_attempt_at: "2026-12-08T08:05:00+07:00",
    },
    invalid: {
      identifier: "fixture.alpha.one",
      kind: "device",
      failed_count: 2,
      window_start: "2026-12-08T08:00:00+07:00",
      last_attempt_at: null,
    },
  },
  {
    name: "audit event",
    schema: directoryAuditEventSchema,
    valid: {
      id: "audit_0001",
      at: "2026-12-08T09:05:00+07:00",
      actor_person_id: "dir_person_a_0004",
      actor_staff_id: null,
      action: "seat.release",
      target_type: "licence_seat",
      target_id: "seat_a_eng_bravo",
      school_id: "sch_fixture_a",
      reason: "The student moved to another school.",
      metadata: {},
    },
    invalid: {
      id: "audit_0001",
      at: "2026-12-08T09:05:00+07:00",
      action: "",
      target_type: "licence_seat",
    },
  },
  {
    name: "student day fact",
    schema: directoryStudentDayFactSchema,
    valid: {
      day: "2026-12-08",
      school_id: "sch_fixture_a",
      person_id: "dir_person_a_0001",
      program: "science",
      events: 4,
      lessons_done: 1,
      items_read: 12,
      xp_earned: 30,
      last_event_at: "2026-12-08T09:05:00+07:00",
    },
    invalid: {
      day: "2026-12-08",
      school_id: "sch_fixture_a",
      person_id: "dir_person_a_0001",
      program: "science",
      events: -1,
    },
  },
  {
    name: "class day fact",
    schema: directoryClassDayFactSchema,
    valid: {
      day: "2026-12-08",
      school_id: "sch_fixture_a",
      class_id: "cls_a_science_01",
      program: "science",
      activities: 1,
    },
    invalid: {
      day: "2026-12-08",
      school_id: "sch_fixture_a",
      class_id: "cls_a_science_01",
      program: "science",
      activities: -1,
    },
  },
  {
    name: "feed status",
    schema: directoryFeedStatusSchema,
    valid: {
      school_id: "sch_fixture_a",
      program: "science",
      last_run_at: "2026-12-08T09:00:00+07:00",
      last_day: "2026-12-08",
      status: "ok",
    },
    invalid: {
      school_id: "sch_fixture_a",
      program: "science",
      last_run_at: null,
      last_day: null,
      status: "broken",
    },
  },
  {
    name: "school term totals",
    schema: directorySchoolTermTotalsSchema,
    valid: {
      school_id: "sch_fixture_a",
      program: "science",
      term_key: "2026-a",
      students: 2,
      events: 8,
      lessons_done: 2,
      items_read: 24,
      xp_earned: 60,
    },
    invalid: {
      school_id: "sch_fixture_a",
      program: "science",
      term_key: "2026-a",
      students: -1,
    },
  },
];

describe("directory entity contracts (section 5.2)", () => {
  it.each(CASES)("accepts a valid $name row", ({ schema, valid }) => {
    const result = schema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it.each(CASES)("refuses an invalid $name row", ({ schema, invalid }) => {
    const result = schema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});
