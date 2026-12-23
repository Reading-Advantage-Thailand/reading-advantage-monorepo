import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  allRows,
  expectedEntries,
  fxScenarioOnly,
  rows,
  scenario,
  scenarioOnlyRows,
} from "./fixtures/load-fixture.js";

/**
 * Fixture scenarios F-15 to F-18 (AC-12, R3).
 *
 * The archived spec lists the four cases in section 1.6. Each case needs one
 * scenario in `two-school-set.json` and one entry in `expected.json`. The
 * ids of the scenarios are the ids that this track chose. The rule ids come
 * from the table of the archived spec, which is the oracle of this test.
 */
const CASES = {
  "F-15": "sc_50_licence_replaced_same_student",
  "F-16": "sc_51_two_english_programs_one_seat",
  "F-17": "sc_52_student_beside_admin_row",
  "F-18": "sc_53_teacher_listed_by_second_school",
} as const;

const ARCHIVED_SPEC = fileURLToPath(
  new URL("../../../../../measure/archive/directory_contract_20261207/spec.md", import.meta.url),
);

/**
 * Reads the rule ids and the expected text of one row of the F table of the archived spec.
 * @param id The case id, for example `F-15`.
 * @returns The rule ids of the last column and the expected result text.
 * @throws When the table holds no row of the case.
 */
function specRow(id: string): { rules: string[]; expected: string } {
  const line = readFileSync(ARCHIVED_SPEC, "utf8")
    .split("\n")
    .find((candidate) => candidate.startsWith(`| ${id} |`));
  if (line === undefined) throw new Error(`The archived spec holds no table row of ${id}`);
  const cells = line.split("|").map((cell) => cell.trim());
  // Cells: "", id, input, expected, rules, "".
  return { rules: cells[4].split(",").map((rule) => rule.trim()), expected: cells[3] };
}

/**
 * Counts the expected entries of one scenario.
 * @param entries The expected entries.
 * @param id The scenario id.
 * @returns The number of entries that name the scenario.
 */
function entriesOf(entries: Array<{ scenario_id: string }>, id: string): number {
  return entries.filter((entry) => entry.scenario_id === id).length;
}

describe("fixture scenarios F-15 to F-18 (AC-12, R3)", () => {
  it("R3: expected.json holds one expected entry for each F-15 to F-18", () => {
    const entries = expectedEntries();
    for (const [caseId, scenarioId] of Object.entries(CASES)) {
      // The count names the case, so a missing or a repeated entry shows which one.
      expect(`${caseId}:${entriesOf(entries, scenarioId)}`).toBe(`${caseId}:1`);
      const joined = scenario(scenarioId);
      expect(["allowed", "denied"]).toContain(joined.result);
      expect(joined.reason.length).toBeGreaterThan(0);
    }
  });

  it("R3: each scenario names the rule ids of its row in the archived spec table", () => {
    for (const [caseId, scenarioId] of Object.entries(CASES)) {
      const joined = scenario(scenarioId);
      const oracle = specRow(caseId);
      expect(joined.rule_ids, `${caseId} scenario`).toEqual(oracle.rules);
      const entry = expectedEntries().find((candidate) => candidate.scenario_id === scenarioId);
      expect(entry?.rule_ids, `${caseId} expected`).toEqual(oracle.rules);
    }
    // F-17 is a refusal and the spec names its reason.
    expect(specRow("F-17").expected).toContain(scenario(CASES["F-17"]).reason);
    expect(scenario(CASES["F-17"]).result).toBe("denied");
  });

  it("R3: the labels of each scenario exist in the fixture and agree with expected.json", () => {
    const labels = new Set<string>();
    for (const entity of [
      "schools",
      "people",
      "memberships",
      "licences",
      "licence_seats",
      "programs_used",
    ]) {
      for (const row of allRows(entity)) labels.add(row.label);
    }
    for (const [caseId, scenarioId] of Object.entries(CASES)) {
      const joined = scenario(scenarioId);
      expect(joined.records.length, `${caseId} records`).toBeGreaterThan(0);
      for (const label of joined.records) {
        expect(labels.has(label), `${caseId}: ${label}`).toBe(true);
      }
      const entry = expectedEntries().find((candidate) => candidate.scenario_id === scenarioId);
      expect(entry?.record_labels, `${caseId} labels`).toEqual(joined.records);
    }
  });

  it("R3: the rows that only F-18 uses are scenario-only and the default read excludes them", () => {
    const only = scenarioOnlyRows();
    const f18 = scenario(CASES["F-18"]);
    const named = f18.records.filter((label) => only.includes(label));
    expect(named.sort()).toEqual(["fx-mem-f18-teacher-b", "fx-person-f18-1"]);
    // The explicit read finds the person and the TEACHER row of school B (F-18, PRV-8, SYN-8).
    const person = fxScenarioOnly("people", "fx-person-f18-1");
    const membership = fxScenarioOnly("memberships", "fx-mem-f18-teacher-b");
    expect(person.school_id).not.toBe(membership.school_id);
    expect(membership).toMatchObject({ person_id: person.id, role: "TEACHER", ends_on: null, revoked_at: null });
    // No default read holds them.
    expect(rows("people").some((row) => row.label === "fx-person-f18-1")).toBe(false);
    expect(rows("memberships").some((row) => row.label === "fx-mem-f18-teacher-b")).toBe(false);
  });

  it("R3: the count of expected entries detects a missing and a repeated entry", () => {
    const one = [{ scenario_id: "sc_x" }];
    expect(entriesOf([], "sc_x")).toBe(0);
    expect(entriesOf(one, "sc_x")).toBe(1);
    expect(entriesOf([...one, ...one], "sc_x")).toBe(2);
  });
});
