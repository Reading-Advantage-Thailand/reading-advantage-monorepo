import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Loader of the two-school fixture for the draft tests of the directory port.
 *
 * The files live in measure/archive/directory_contract_20261207/fixtures/.
 * `two-school-set.json` holds one array of rows for each entity and the list
 * of scenarios. `expected.json` holds one expected outcome for each scenario.
 * A row carries a `label` that starts with `fx-` (CON-3). A test names a row
 * by its label and never by its stored id. The row fields follow the `*Row`
 * contracts of packages/types/src/directory.
 */
export type FixtureRow = Record<string, unknown> & { label: string };

/** One scenario of the fixture joined with its expected outcome. */
export interface FixtureScenario {
  id: string;
  sentence: string;
  records: string[];
  rule_ids: string[];
  result: "allowed" | "denied";
  reason: string;
}

const FIXTURE_DIR = fileURLToPath(
  new URL(
    "../../../../../../measure/archive/directory_contract_20261207/fixtures/",
    import.meta.url,
  ),
);

const set = JSON.parse(readFileSync(FIXTURE_DIR + "two-school-set.json", "utf8")) as Record<
  string,
  unknown
>;
const expected = (
  JSON.parse(readFileSync(FIXTURE_DIR + "expected.json", "utf8")) as {
    expected: Array<{ scenario_id: string; result: "allowed" | "denied"; reason: string }>;
  }
).expected;

/**
 * Lists every expected entry of `expected.json`, duplicates included.
 * The artifact test of the fixture scenarios counts entries with it.
 * @returns A copy of the entries.
 */
export function expectedEntries(): Array<{ scenario_id: string; result: string; reason: string; rule_ids?: string[]; record_labels?: string[] }> {
  return structuredClone(expected) as never;
}

/**
 * Names of the fixture rows that the tests use.
 * One place holds the label of every row, so a rename of the fixture needs one edit.
 */
export const LABELS = {
  schoolA: "fx-school-a-1",
  schoolB: "fx-school-b-1",
  studentA1: "fx-person-a-1",
  studentA2Transferred: "fx-person-a-2",
  teacherAAdminB: "fx-person-a-3",
  adminATeacherA: "fx-person-a-4",
  teacherARevoked: "fx-person-a-5",
  studentA6: "fx-person-a-6",
  studentB1: "fx-person-b-1",
  studentB5ExpiredMath: "fx-person-b-5",
  teacherBAdminRevoked: "fx-person-b-3",
  studentRel5: "fx-person-rel5-1",
  studentRel6One: "fx-person-rel6-1",
  studentRel6Two: "fx-person-rel6-2",
  licenceEnglishA: "fx-lic-a-english-1",
  licenceScienceA: "fx-lic-a-science-1",
  licenceMathA: "fx-lic-a-math-1",
  licenceMathAT1: "fx-lic-a-math-t1-first",
  licenceMathAT1b: "fx-lic-a-math-t1b-second",
  licenceEnglishB: "fx-lic-b-english-1",
  licenceMathBExpired: "fx-lic-b-math-1",
} as const;

/**
 * The labels of the rows that break a rule on purpose.
 * The fixture lists them under `scenario_only_rows`. The default reads
 * (`rows`, `fx`) exclude them. A conflict test names its rows and reads them
 * with `scenarioRows` or `fxScenarioOnly` (task 1.6).
 */
export function scenarioOnlyRows(): string[] {
  const value = set["scenario_only_rows"];
  return Array.isArray(value) ? (value as string[]) : [];
}

const SCENARIO_ONLY = new Set(scenarioOnlyRows());

/**
 * Lists every row of one entity, scenario-only rows included.
 * Only the guard test of the loader and the explicit scenario reads use it.
 * @param entity The entity name, for example `memberships`.
 * @returns The rows, or an empty list when the fixture has none.
 */
export function allRows(entity: string): FixtureRow[] {
  const value = set[entity];
  return Array.isArray(value) ? (value as FixtureRow[]) : [];
}

/**
 * Lists the good-path rows of one entity of the fixture (the default read).
 * The rows of `scenario_only_rows` are excluded.
 * @param entity The entity name, for example `memberships`.
 * @returns The rows, or an empty list when the fixture has none.
 */
export function rows(entity: string): FixtureRow[] {
  return allRows(entity).filter((candidate) => !SCENARIO_ONLY.has(candidate.label));
}

/**
 * Finds one good-path fixture row by its label (the default read).
 * @param entity The entity name, for example `licences`.
 * @param label The `fx-` label of the row.
 * @returns A copy of the row, so a test can change it.
 * @throws When the fixture holds no such row, or when the row is scenario-only.
 */
export function fx(entity: string, label: string): FixtureRow {
  const row = rows(entity).find((candidate) => candidate.label === label);
  if (!row) throw new Error(`Fixture row ${entity}/${label} is missing from the default read`);
  return structuredClone(row);
}

/**
 * Reads the scenario-only rows that a conflict test names (explicit read).
 * @param entity The entity name, for example `licences`.
 * @param labels The labels of the rows, all listed in `scenario_only_rows`.
 * @returns A copy of each named row, in the order of the labels.
 * @throws When a label is not scenario-only or the entity holds no such row.
 */
export function scenarioRows(entity: string, labels: string[]): FixtureRow[] {
  return labels.map((label) => {
    if (!SCENARIO_ONLY.has(label)) {
      throw new Error(`Row ${label} is not scenario-only: use the default read`);
    }
    const row = allRows(entity).find((candidate) => candidate.label === label);
    if (!row) throw new Error(`Scenario-only row ${entity}/${label} is missing`);
    return structuredClone(row);
  });
}

/**
 * Reads one scenario-only fixture row by its label (explicit read).
 * @param entity The entity name.
 * @param label The label of the row.
 * @returns A copy of the row.
 * @throws When the label is not scenario-only or the row is missing.
 */
export function fxScenarioOnly(entity: string, label: string): FixtureRow {
  return scenarioRows(entity, [label])[0];
}

/**
 * Finds one scenario with its expected outcome.
 * @param id The scenario id, for example `sc_20_code_only_session_class`.
 * @returns The scenario, its rule ids and its expected result and reason.
 * @throws When the fixture or `expected.json` holds no such scenario.
 */
export function scenario(id: string): FixtureScenario {
  const entry = (allRows("scenarios") as unknown as Array<Record<string, unknown>>).find(
    (candidate) => candidate.id === id,
  );
  const outcome = expected.find((candidate) => candidate.scenario_id === id);
  if (!entry || !outcome) throw new Error(`Scenario ${id} is missing in the fixture`);
  return structuredClone({
    id,
    sentence: String(entry.sentence),
    records: entry.records as string[],
    rule_ids: entry.rule_ids as string[],
    result: outcome.result,
    reason: outcome.reason,
  });
}

/**
 * Removes the fixture `label` so a row can parse with its `*Row` contract (CON-3).
 * @param row One fixture row.
 * @returns A copy of the row without the `label` field.
 */
export function omitLabel<T extends FixtureRow>(row: T): Omit<T, "label"> {
  const { label: _label, ...rest } = row;
  return rest;
}
