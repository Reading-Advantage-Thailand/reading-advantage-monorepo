import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  directoryClassRowSchema,
  directoryLicenceRowSchema,
  directoryLicenceSeatRowSchema,
  directoryMembershipRowSchema,
  directoryPersonRowSchema,
  directorySchoolRowSchema,
  directoryUsernameClaimRowSchema,
} from "@reading-advantage/types/directory";
import {
  allRows,
  fx,
  fxScenarioOnly,
  omitLabel,
  rows,
  scenario,
  scenarioOnlyRows,
  scenarioRows,
} from "./fixtures/load-fixture.js";
import { isStudentUsername } from "./fixtures/student-username.js";

/**
 * Guards of the fixture loaders of the draft tests (task 1.7).
 * These tests need no module of track 2. They pass today.
 * They prove that the drafts read rows and scenarios that exist (CON-1, CON-3).
 */
const SPEC = readFileSync(
  fileURLToPath(
    new URL(
      "../../../../../measure/archive/directory_contract_20261207/spec.md",
      import.meta.url,
    ),
  ),
  "utf8",
);

/** The scenarios that the draft tests of the auth adapter and the directory port cite. */
const CITED_SCENARIOS = [
  "sc_03_teacher_and_admin",
  "sc_04_not_admin_in_school_a",
  "sc_05_expired_math_licence",
  "sc_06_science_seat_full",
  "sc_07_zhongwen_not_bought",
  "sc_08_science_only_in_school_a",
  "sc_09_transfer_old_membership_ended",
  "sc_10_transfer_new_membership",
  "sc_11_transfer_old_seat_released",
  "sc_12_released_seat_grants_nothing",
  "sc_13_revoked_teacher",
  "sc_14_revoked_role_keeps_students",
  "sc_15_username_collision_other_program",
  "sc_16_username_case_collision",
  "sc_17_username_free",
  "sc_20_code_only_session_class",
  "sc_21_code_only_session_not_full",
  "sc_22_teacher_needs_no_seat",
  "sc_25_class_code_scope",
  "sc_26_seat_scope",
  "sc_27_seat_last_one_success",
  "sc_28_seat_last_one_full",
  "sc_29_seat_free_available",
  "sc_34_licence_inclusive_end_day",
  "sc_36_membership_inclusive_end_day",
  "sc_37_membership_gap",
  "sc_38_future_revoke_live",
  "sc_40_licence_dates_overlap",
  "sc_41_membership_dates_overlap",
  "sc_42_student_two_schools",
  "sc_43_student_and_staff_role",
  "sc_44_admin_precedence",
  "sc_45_all_programs_fallback",
  "sc_46_seat_release_idempotent",
  "sc_47_free_seat_after_release",
  "sc_48_seat_matches_licence",
  "sc_49_same_program_username_collision",
];

describe("fixture rows follow the row contracts (CON-3)", () => {
  const contracts = [
    ["schools", directorySchoolRowSchema],
    ["people", directoryPersonRowSchema],
    ["memberships", directoryMembershipRowSchema],
    ["classes", directoryClassRowSchema],
    ["licences", directoryLicenceRowSchema],
    ["licence_seats", directoryLicenceSeatRowSchema],
    ["username_claims", directoryUsernameClaimRowSchema],
  ] as const;

  it.each(contracts)("CON-3: every %s row parses after its label is removed", (entity, schema) => {
    expect(rows(entity).length).toBeGreaterThan(0);
    for (const row of rows(entity)) {
      expect(row.label.startsWith("fx-")).toBe(true);
      expect(() => schema.parse(omitLabel(row)), row.label).not.toThrow();
    }
  });

  it("CON-3: a label is never a stored id", () => {
    const school = fx("schools", "fx-school-a-1");
    expect(school.id).not.toBe(school.label);
  });
});

describe("the student username rule (USR-3)", () => {
  it("USR-3: every student username of the fixture passes the rule of the lists", () => {
    const students = rows("people").filter((person) => !String(person.username).includes("@"));
    expect(students.length).toBeGreaterThan(0);
    for (const person of students) {
      expect(isStudentUsername(String(person.username)), String(person.username)).toBe(true);
    }
  });

  it("USR-3: the name that the spec names fails the rule", () => {
    expect(isStudentUsername("fixturefox42")).toBe(false);
  });
});

describe("the default read excludes the scenario-only rows (task 1.6)", () => {
  const ENTITIES = [
    "schools", "people", "memberships", "classes", "class_members", "licences",
    "licence_seats", "sessions", "class_login_sessions", "username_claims",
    "username_attempts", "audit_events", "program_id_map",
  ];

  it("the fixture lists scenario-only rows", () => {
    expect(scenarioOnlyRows().length).toBeGreaterThan(0);
  });

  it.each(ENTITIES)("the default read of %s holds no scenario-only row", (entity) => {
    const hidden = new Set(scenarioOnlyRows());
    for (const row of rows(entity)) {
      expect(hidden.has(row.label), `${entity}/${row.label}`).toBe(false);
    }
  });

  it("every scenario-only label is found by the explicit read and by no default read", () => {
    for (const label of scenarioOnlyRows()) {
      const entity = ENTITIES.find((name) => allRows(name).some((row) => row.label === label)) as string;
      expect(entity, label).toBeDefined();
      expect(scenarioRows(entity, [label])).toHaveLength(1);
      expect(() => fx(entity, label)).toThrow();
    }
  });

  it("the default read of the licences of one school holds none of the licences of sc_40", () => {
    const pair = scenario("sc_40_licence_dates_overlap").records;
    for (const school of rows("schools")) {
      const labels = rows("licences")
        .filter((licence) => licence.school_id === school.id)
        .map((licence) => licence.label);
      for (const label of pair) expect(labels).not.toContain(label);
    }
    expect(fxScenarioOnly("licences", pair[0]).label).toBe(pair[0]);
  });

  it("an explicit scenario read refuses a good-path label", () => {
    expect(() => scenarioRows("schools", ["fx-school-a-1"])).toThrow();
  });
});

describe("one owner for each claim and ids only in the audit rows (USR-2, PRV-5, CON-5)", () => {
  it("CON-5: every claim row holds exactly one owner", () => {
    for (const claim of rows("username_claims")) {
      const owners = [claim.person_id, claim.local_id].filter(
        (value) => value !== null && value !== undefined,
      );
      expect(owners, String(claim.label)).toHaveLength(1);
    }
  });

  it("PRV-5: no audit row holds a username key, or the username, e-mail or name of a person", () => {
    const people = rows("people");
    const texts = people.flatMap((person) =>
      [person.username, person.display_username, person.email, person.name]
        .filter((value) => typeof value === "string" && value.length > 0)
        .map((value) => String(value).toLowerCase()),
    );
    for (const audit of rows("audit_events")) {
      const keys = JSON.stringify(Object.keys(audit.metadata ?? {})).toLowerCase();
      for (const key of ["username", "canonical", "email", "name"]) {
        expect(keys, `${audit.label} key ${key}`).not.toContain(key);
      }
      const payload = JSON.stringify(audit).toLowerCase();
      for (const text of texts) {
        expect(payload, `${audit.label} holds ${text}`).not.toContain(text);
      }
    }
  });
});

describe("cited scenarios exist (fixture contract)", () => {
  it.each(CITED_SCENARIOS)("%s has a result, a reason and rule ids that the spec names", (id) => {
    const entry = scenario(id);
    expect(["allowed", "denied"]).toContain(entry.result);
    expect(entry.reason.length).toBeGreaterThan(0);
    expect(entry.rule_ids.length).toBeGreaterThan(0);
    for (const ruleId of entry.rule_ids) {
      if (/^F-\d+$/.test(ruleId)) continue;
      expect(SPEC, `${id} cites ${ruleId}`).toContain(ruleId);
    }
    for (const label of entry.records) {
      const found = [
        "schools", "people", "memberships", "classes", "class_members", "licences",
        "licence_seats", "sessions", "class_login_sessions", "class_activities",
        "student_day_facts", "feed_status", "school_term_totals", "program_id_map",
        "username_claims", "username_attempts", "audit_events",
      ].some((entity) => allRows(entity).some((row) => row.label === label));
      expect(found, `${id} names ${label}`).toBe(true);
    }
  });
});
