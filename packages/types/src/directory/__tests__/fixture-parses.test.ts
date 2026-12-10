import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { ZodTypeAny } from "zod";
import {
  directoryAuditEventRowSchema,
  directoryClassDayFactRowSchema,
  directoryClassMemberRowSchema,
  directoryClassRowSchema,
  directoryFeedStatusRowSchema,
  directoryLicenceRowSchema,
  directoryReportFeedDayRowSchema,
  directoryLicenceSeatRowSchema,
  directoryMembershipRowSchema,
  directoryPersonRowSchema,
  directoryProgramIdMapRowSchema,
  directorySchoolRowSchema,
  directorySchoolTermTotalsRowSchema,
  directoryStudentDayFactRowSchema,
  directoryUsernameClaimRowSchema,
} from "../entities.js";
import {
  directoryClassLoginSessionSummarySchema,
  directorySessionSummarySchema,
} from "../summaries.js";

/**
 * The two-school fixture set against the directory contracts.
 *
 * Every row of every record array parses with its `*Row` contract or its
 * summary contract. The fixture label is a test-only field, so the test
 * removes it before the parse. A label is never a stored id (CON-3).
 *
 * The test also proves six invariants. Labels start with `fx-` and stay
 * unique. Each foreign key names a row of the same file. Each expected entry
 * names a real label and a real rule id of the specification. Each scenario
 * has exactly one expected entry. Every student name passes the validator of
 * the database package. The rows of the conflict scenarios stay apart from
 * the good path.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "../../../../..");
const FIXTURE_DIR = resolve(
  REPO_ROOT,
  "measure/archive/directory_contract_20261207/fixtures",
);
const FIXTURE_PATH = resolve(FIXTURE_DIR, "two-school-set.json");
const EXPECTED_PATH = resolve(FIXTURE_DIR, "expected.json");
const SPEC_PATH = resolve(
  REPO_ROOT,
  "measure/archive/directory_contract_20261207/spec.md",
);
const STUDENT_USERNAMES_PATH = resolve(
  REPO_ROOT,
  "packages/db/src/student-usernames.ts",
);

type Row = Record<string, unknown>;
type Fixture = Record<string, unknown>;

/** The fixture data and the expected outcomes. */
function readJson(path: string): Fixture {
  return JSON.parse(readFileSync(path, "utf8")) as Fixture;
}

const fixture = readJson(FIXTURE_PATH);
const expectedFile = readJson(EXPECTED_PATH);
const specText = readFileSync(SPEC_PATH, "utf8");

/** The arrays that hold rows and not outcomes. */
const SKIP_ARRAYS = new Set(["scenarios", "notes"]);

/** One fixture array and the contract that reads its rows. */
const CONTRACTS: { array: string; contract: ZodTypeAny }[] = [
  { array: "schools", contract: directorySchoolRowSchema },
  { array: "people", contract: directoryPersonRowSchema },
  { array: "memberships", contract: directoryMembershipRowSchema },
  { array: "classes", contract: directoryClassRowSchema },
  { array: "class_members", contract: directoryClassMemberRowSchema },
  { array: "licences", contract: directoryLicenceRowSchema },
  { array: "licence_seats", contract: directoryLicenceSeatRowSchema },
  { array: "sessions", contract: directorySessionSummarySchema },
  { array: "class_login_sessions", contract: directoryClassLoginSessionSummarySchema },
  { array: "class_activities", contract: directoryClassDayFactRowSchema },
  { array: "student_day_facts", contract: directoryStudentDayFactRowSchema },
  { array: "feed_status", contract: directoryFeedStatusRowSchema },
  { array: "feed_days", contract: directoryReportFeedDayRowSchema },
  { array: "school_term_totals", contract: directorySchoolTermTotalsRowSchema },
  { array: "program_id_map", contract: directoryProgramIdMapRowSchema },
  { array: "username_claims", contract: directoryUsernameClaimRowSchema },
  { array: "audit_events", contract: directoryAuditEventRowSchema },
];

/**
 * The columns that name a row of another array.
 *
 * A nullable column is checked only when the fixture gives it a value. The
 * `directory_id` of `program_id_map` names a person or a school by its `kind`.
 * The `person_id` of a username attempt is not checked. It names a person
 * that the directory has not created yet.
 */
const FOREIGN_KEYS: Record<string, Record<string, string>> = {
  people: { school_id: "schools" },
  memberships: { person_id: "people", school_id: "schools" },
  classes: { school_id: "schools", teacher_id: "people" },
  class_members: {
    class_id: "classes",
    person_id: "people",
    school_id: "schools",
  },
  licences: { school_id: "schools" },
  licence_seats: {
    school_id: "schools",
    licence_id: "licences",
    person_id: "people",
  },
  sessions: {
    school_id: "schools",
    person_id: "people",
    class_id: "classes",
    class_login_session_id: "class_login_sessions",
  },
  class_login_sessions: {
    school_id: "schools",
    class_id: "classes",
    teacher_id: "people",
  },
  class_activities: { school_id: "schools", class_id: "classes" },
  student_day_facts: { school_id: "schools", person_id: "people" },
  feed_status: { school_id: "schools" },
  feed_days: { school_id: "schools" },
  school_term_totals: { school_id: "schools" },
  username_claims: { school_id: "schools", person_id: "people" },
  username_attempts: {
    school_id: "schools",
    existing_person_id: "people",
    existing_school_id: "schools",
  },
  audit_events: { actor_person_id: "people", school_id: "schools" },
};

/** The arrays of rows of the fixture. */
function recordArrays(data: Fixture): [string, Row[]][] {
  return Object.entries(data).filter(
    (entry): entry is [string, Row[]] =>
      Array.isArray(entry[1]) &&
      !SKIP_ARRAYS.has(entry[0]) &&
      entry[1].every((row) => row !== null && typeof row === "object"),
  );
}

/** The rows of one array, indexed by their stored id. */
function idsOf(rows: Row[]): Set<string> {
  const ids = new Set<string>();
  for (const row of rows) {
    if (typeof row.id === "string") ids.add(row.id);
  }
  return ids;
}

/** The rule ids that appear in the specification. */
function specRuleIds(text: string): Set<string> {
  return new Set(text.match(/\b[A-Z]{1,5}-\d+\b/g) ?? []);
}

/** The people of the fixture that hold a student membership. */
function studentPeople(): Row[] {
  const studentIds = new Set(
    ((fixture.memberships as Row[]) ?? [])
      .filter((membership) => membership.role === "STUDENT")
      .map((membership) => String(membership.person_id)),
  );
  return ((fixture.people as Row[]) ?? []).filter((person) =>
    studentIds.has(String(person.id)),
  );
}

/** Every label of the fixture, whatever array holds the row. */
function allLabels(): Set<string> {
  const labels = new Set<string>();
  for (const [, rows] of recordArrays(fixture)) {
    for (const row of rows) labels.add(String(row.label));
  }
  return labels;
}

/** The labels of the rows that only the conflict scenarios use. */
function scenarioOnlyLabels(): Set<string> {
  return new Set<string>((fixture.scenario_only_rows as string[] | undefined) ?? []);
}

/** The good-path rows of one array, with the scenario-only rows removed. */
function goodPathRows(array: string): Row[] {
  const only = scenarioOnlyLabels();
  return ((fixture[array] as Row[] | undefined) ?? []).filter(
    (row) => !only.has(String(row.label)),
  );
}

describe("the two-school fixture set against the directory contracts", () => {
  it("reads the fixture and the expected outcomes", () => {
    expect(fixture.fixture_name).toBe("two-school-set");
    expect(Array.isArray(expectedFile.expected)).toBe(true);
  });

  it("parses every row of every array with no expected failure", () => {
    const failures: string[] = [];
    for (const { array, contract } of CONTRACTS) {
      const rows = (fixture[array] as Row[] | undefined) ?? [];
      expect(rows.length, `the array ${array} is empty`).toBeGreaterThan(0);
      for (const row of rows) {
        const { label: _label, ...contractRow } = row;
        const result = contract.safeParse(contractRow);
        if (result.success) continue;
        const message = result.error.issues
          .map((issue) => `${issue.path.join(".")} ${issue.message}`)
          .join(" | ");
        failures.push(`${array}/${String(row.label)}: ${message}`);
      }
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });

  it("gives every row a unique fx- label", () => {
    const labels: string[] = [];
    const wrong: string[] = [];
    for (const [array, rows] of recordArrays(fixture)) {
      for (const row of rows) {
        const label = row.label;
        if (typeof label !== "string" || !label.startsWith("fx-")) {
          wrong.push(`${array}: ${String(label)} is not an fx- label`);
          continue;
        }
        labels.push(label);
      }
    }
    expect(wrong, wrong.join("\n")).toEqual([]);
    const duplicates = labels.filter((label, i) => labels.indexOf(label) !== i);
    expect(duplicates, duplicates.join("\n")).toEqual([]);
  });

  it("resolves every foreign key inside the fixture", () => {
    const index = new Map<string, Set<string>>();
    for (const [array, rows] of recordArrays(fixture)) {
      index.set(array, idsOf(rows));
    }
    const broken: string[] = [];
    for (const [array, rows] of recordArrays(fixture)) {
      const columns = FOREIGN_KEYS[array] ?? {};
      for (const row of rows) {
        for (const [column, target] of Object.entries(columns)) {
          const value = row[column];
          if (value === null || value === undefined) continue;
          const targetIds = index.get(target);
          if (targetIds === undefined || !targetIds.has(String(value))) {
            broken.push(
              `${array}/${String(row.label)}.${column}: ${String(value)} is not in ${target}`,
            );
          }
        }
        if (array === "program_id_map") {
          const target =
            row.kind === "school"
              ? "schools"
              : row.kind === "class"
                ? "classes"
                : "people";
          const directoryId = String(row.directory_id);
          if (!index.get(target)?.has(directoryId)) {
            broken.push(
              `program_id_map/${String(row.label)}.directory_id: ${directoryId} is not in ${target}`,
            );
          }
        }
      }
    }
    expect(broken, broken.join("\n")).toEqual([]);
  });

  it("keeps every expected entry on a real label and a real rule id", () => {
    const labels = new Set<string>();
    for (const [, rows] of recordArrays(fixture)) {
      for (const row of rows) labels.add(String(row.label));
    }
    const rules = specRuleIds(specText);
    expect(rules.size).toBeGreaterThan(0);
    const entries = expectedFile.expected as Row[];
    const wrong: string[] = [];
    for (const entry of entries) {
      const id = String(entry.scenario_id ?? "?");
      if (entry.result !== "allowed" && entry.result !== "denied") {
        wrong.push(`${id}: result ${String(entry.result)} is not allowed or denied`);
      }
      if (typeof entry.reason !== "string" || entry.reason.length === 0) {
        wrong.push(`${id}: reason is empty`);
      }
      for (const label of (entry.record_labels as string[] | undefined) ?? []) {
        if (!labels.has(label)) wrong.push(`${id}: label ${label} does not exist`);
      }
      const ruleIds = (entry.rule_ids as string[] | undefined) ?? [];
      if (ruleIds.length === 0) wrong.push(`${id}: no rule ids`);
      for (const rule of ruleIds) {
        if (!rules.has(rule)) wrong.push(`${id}: rule ${rule} is not in the spec`);
      }
    }
    expect(wrong, wrong.join("\n")).toEqual([]);
  });

  it("gives every scenario exactly one expected entry", () => {
    const scenarios = (fixture.scenarios as Row[]) ?? [];
    const entries = expectedFile.expected as Row[];
    const scenarioIds = scenarios.map((scenario) => String(scenario.id));
    const entryIds = entries.map((entry) => String(entry.scenario_id));
    expect(new Set(scenarioIds).size).toBe(scenarioIds.length);
    expect(new Set(entryIds).size).toBe(entryIds.length);
    expect([...entryIds].sort()).toEqual([...scenarioIds].sort());

    const byId = new Map(entries.map((entry) => [String(entry.scenario_id), entry]));
    const wrong: string[] = [];
    for (const scenario of scenarios) {
      const id = String(scenario.id);
      const entry = byId.get(id);
      if (entry === undefined) {
        wrong.push(`${id}: no expected entry`);
        continue;
      }
      const labels = (scenario.records as string[] | undefined) ?? [];
      const entryLabels = (entry.record_labels as string[] | undefined) ?? [];
      if (JSON.stringify(labels) !== JSON.stringify(entryLabels)) {
        wrong.push(`${id}: the scenario and the entry name different labels`);
      }
      const rules = (scenario.rule_ids as string[] | undefined) ?? [];
      const entryRules = (entry.rule_ids as string[] | undefined) ?? [];
      if (JSON.stringify(rules) !== JSON.stringify(entryRules)) {
        wrong.push(`${id}: the scenario and the entry name different rule ids`);
      }
    }
    expect(wrong, wrong.join("\n")).toEqual([]);
  });

  it("gives every student a name that the validator of the database package accepts", async () => {
    const { isStudentUsername } = await import(STUDENT_USERNAMES_PATH);
    const students = studentPeople();
    expect(students.length).toBeGreaterThan(0);
    const wrong: string[] = [];
    for (const person of students) {
      const username = String(person.username);
      if (!isStudentUsername(username)) {
        wrong.push(`${String(person.label)}: ${username}`);
      }
    }
    expect(wrong, wrong.join("\n")).toEqual([]);
  });

  it("loads the good path without any scenario-only row", () => {
    const only = scenarioOnlyLabels();
    expect(only.size).toBeGreaterThan(0);
    const empty: string[] = [];
    const leaked: string[] = [];
    for (const [array] of recordArrays(fixture)) {
      const rows = goodPathRows(array);
      if (rows.length === 0) empty.push(`${array}: no good-path rows`);
      for (const row of rows) {
        if (only.has(String(row.label))) {
          leaked.push(`${array}/${String(row.label)}`);
        }
      }
    }
    expect(empty, empty.join("\n")).toEqual([]);
    expect(leaked, leaked.join("\n")).toEqual([]);
  });

  it("keeps the rows of the conflict scenarios apart from the good path", () => {
    const labels = allLabels();
    const only = (fixture.scenario_only_rows as string[]) ?? [];
    expect(only.length).toBeGreaterThan(0);
    const wrong: string[] = [];
    for (const label of only) {
      if (!labels.has(label)) wrong.push(`scenario_only_rows: ${label} does not exist`);
    }
    const scenarios = (fixture.scenarios as Row[]) ?? [];
    for (const scenario of scenarios) {
      const id = String(scenario.id);
      const named = ((scenario.records as string[]) ?? []).filter((label) =>
        only.includes(label),
      );
      const flagged = scenario.scenario_only === true;
      if (named.length > 0 && !flagged) {
        wrong.push(`${id}: names a scenario-only row without the flag`);
      }
      if (flagged && named.length === 0) {
        wrong.push(`${id}: has the flag but names no scenario-only row`);
      }
    }
    expect(wrong, wrong.join("\n")).toEqual([]);
  });
});
