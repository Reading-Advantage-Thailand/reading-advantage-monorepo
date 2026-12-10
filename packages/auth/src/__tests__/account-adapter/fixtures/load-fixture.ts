import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Loader of the two-school fixture for the draft tests of the auth adapter.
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
  studentB1: "fx-person-b-1",
  teacherBAdminRevoked: "fx-person-b-3",
  licenceEnglishA: "fx-lic-a-english-1",
  licenceScienceA: "fx-lic-a-science-1",
  licenceMathA: "fx-lic-a-math-1",
  licenceEnglishB: "fx-lic-b-english-1",
  licenceMathBExpired: "fx-lic-b-math-1",
  codeOnlySessionA: "fx-session-a-code-1",
  fullSessionB: "fx-session-b-full-1",
  classLoginScienceA: "fx-class-login-science-1",
  classScienceA: "fx-class-a-science-1",
  classReadingB: "fx-class-b-reading-1",
} as const;

/** The labels of the rows that break a rule on purpose (`scenario_only_rows`). */
const SCENARIO_ONLY = new Set(
  Array.isArray(set["scenario_only_rows"]) ? (set["scenario_only_rows"] as string[]) : [],
);

/**
 * Lists the good-path rows of one entity of the fixture (the default read).
 * The rows of `scenario_only_rows` are excluded (task 1.6). The adapter
 * drafts use no scenario-only row.
 * @param entity The entity name, for example `memberships`.
 * @returns The rows, or an empty list when the fixture has none.
 */
export function rows(entity: string): FixtureRow[] {
  const value = set[entity];
  return Array.isArray(value)
    ? (value as FixtureRow[]).filter((candidate) => !SCENARIO_ONLY.has(candidate.label))
    : [];
}

/**
 * Finds one fixture row by its label.
 * @param entity The entity name, for example `licences`.
 * @param label The `fx-` label of the row.
 * @returns A copy of the row, so a test can change it.
 * @throws When the fixture holds no such row.
 */
export function fx(entity: string, label: string): FixtureRow {
  const row = rows(entity).find((candidate) => candidate.label === label);
  if (!row) throw new Error(`Fixture row ${entity}/${label} is missing`);
  return structuredClone(row);
}

/**
 * Finds one scenario with its expected outcome.
 * @param id The scenario id, for example `sc_20_code_only_session_class`.
 * @returns The scenario, its rule ids and its expected result and reason.
 * @throws When the fixture or `expected.json` holds no such scenario.
 */
export function scenario(id: string): FixtureScenario {
  const entry = (rows("scenarios") as unknown as Array<Record<string, unknown>>).find(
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
