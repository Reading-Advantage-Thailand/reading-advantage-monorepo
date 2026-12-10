import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { ZodTypeAny } from "zod";
import {
  directoryClassDayFactRowSchema,
  directoryClassRowSchema,
  directoryLicenceRowSchema,
  directoryLicenceSeatRowSchema,
  directoryMembershipRowSchema,
  directoryPersonRowSchema,
  directorySchoolRowSchema,
} from "../entities.js";
import { directorySessionSummarySchema } from "../summaries.js";

/**
 * The two-school fixture set against the contracts of the directory.
 *
 * The fixture set of task 1.6 names some fields in its own way. The
 * contracts follow section 5.2 of the specification. This test parses every
 * row of every array that has a contract. It names the arrays that differ,
 * so a new difference fails the test. The fixture file never changes here.
 *
 * The fixture round removes these expected failures (PM decision
 * 2026-12-10). This round aligns the contracts only, and the fixture keeps
 * its old shape until then.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "../../../../..");
const FIXTURE_PATH = resolve(
  REPO_ROOT,
  "measure/tracks/directory_contract_20261207/fixtures/two-school-set.json",
);

const fixture = JSON.parse(readFileSync(FIXTURE_PATH, "utf8")) as Record<
  string,
  Record<string, unknown>[]
>;

/** One fixture array and the contract that reads it. */
const CONTRACTS: { array: string; contract: ZodTypeAny }[] = [
  { array: "schools", contract: directorySchoolRowSchema },
  { array: "people", contract: directoryPersonRowSchema },
  { array: "memberships", contract: directoryMembershipRowSchema },
  { array: "classes", contract: directoryClassRowSchema },
  { array: "licences", contract: directoryLicenceRowSchema },
  { array: "licence_seats", contract: directoryLicenceSeatRowSchema },
  { array: "sessions", contract: directorySessionSummarySchema },
  { array: "class_activities", contract: directoryClassDayFactRowSchema },
];

/**
 * The arrays that the fixture set names in its own way.
 *
 * Each line says why the rows do not parse, and it names the fields that
 * differ. The fixture file stays as the task 1.6 session wrote it.
 * The fixture round removes these expected failures.
 */
const DOCUMENTED_DIFFERENCES: Record<
  string,
  { reason: string; fields: string[] }
> = {
  schools: {
    reason:
      "The fixture set uses a label as the school id. CON-3 needs a UUID in a uuid column.",
    fields: ["id"],
  },
  people: {
    reason:
      "The fixture set keeps the usernames in the array username_claims, so a person row holds no username and no display username. Its school id is a label, not a UUID.",
    fields: ["username", "display_username", "school_id"],
  },
  memberships: {
    reason:
      "The fixture set writes the role in lower case and adds the roles school_admin and class_account. MEM-1 names STUDENT, TEACHER and ADMIN. Its ids are labels, not UUIDs.",
    fields: ["id", "school_id", "role"],
  },
  classes: {
    reason:
      "The fixture set uses a label as the class id and as the school id. CON-3 needs a UUID in a uuid column.",
    fields: ["id", "school_id"],
  },
  licences: {
    reason:
      "The fixture set names the term term and the seat count seat_capacity. The specification names them term_key and seat_count. Its ids are labels, not UUIDs.",
    fields: ["id", "school_id", "term_key", "seat_count"],
  },
  licence_seats: {
    reason:
      "The fixture set names the term term and holds the state in status, starts_on and ends_on. The specification names them term_key, assigned_at and released_at. Its ids are labels, not UUIDs.",
    fields: [
      "id",
      "school_id",
      "licence_id",
      "term_key",
      "assigned_at",
    ],
  },
  sessions: {
    reason:
      "The fixture set holds the class code fields in the session row and names the active school school_id with a label. The specification keeps the class code in class_login_sessions, uses active_school_id and needs UUID ids.",
    fields: ["school_id", "class_id", "program", "class_code"],
  },
  class_activities: {
    reason:
      "The fixture set names the count counted_class_activities and adds a student count. The specification names the count activities. Its school and class ids are labels, not UUIDs.",
    fields: ["school_id", "class_id", "activities"],
  },
};

/**
 * Parses every row of one fixture array.
 * @param array The name of the fixture array.
 * @param contract The contract that reads the rows.
 * @returns The ids of the rows that do not parse, with the message.
 */
function failingRows(
  array: string,
  contract: ZodTypeAny,
): { id: string; message: string }[] {
  const rows = fixture[array] ?? [];
  const failures: { id: string; message: string }[] = [];
  for (const row of rows) {
    const result = contract.safeParse(row);
    if (result.success) continue;
    failures.push({
      id: String(row.id),
      message: result.error.issues
        .map((issue) => `${issue.path.join(".")} ${issue.message}`)
        .join(" | "),
    });
  }
  return failures;
}

describe("the two-school fixture set against the directory contracts", () => {
  it("reads the fixture file", () => {
    expect(fixture.fixture_name).toBe("two-school-set");
  });

  it("parses every row of the arrays that match the contracts", () => {
    const failures: string[] = [];
    for (const { array, contract } of CONTRACTS) {
      if (DOCUMENTED_DIFFERENCES[array] !== undefined) continue;
      for (const failure of failingRows(array, contract)) {
        failures.push(`${array}/${failure.id}: ${failure.message}`);
      }
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });

  it("fails only on the documented differences", () => {
    const failingArrays = CONTRACTS.filter(
      ({ array, contract }) => failingRows(array, contract).length > 0,
    ).map(({ array }) => array);
    expect(failingArrays.sort()).toEqual(
      Object.keys(DOCUMENTED_DIFFERENCES).sort(),
    );
  });

  it("fails each documented row on the documented field", () => {
    const wrong: string[] = [];
    for (const { array, contract } of CONTRACTS) {
      const difference = DOCUMENTED_DIFFERENCES[array];
      if (difference === undefined) continue;
      for (const failure of failingRows(array, contract)) {
        const named = difference.fields.some((field) =>
          failure.message.includes(field),
        );
        if (!named) {
          wrong.push(`${array}/${failure.id}: ${failure.message}`);
        }
      }
    }
    expect(wrong, wrong.join("\n")).toEqual([]);
  });
});
