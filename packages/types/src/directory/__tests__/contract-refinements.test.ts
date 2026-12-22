import { describe, expect, it } from "vitest";
import type { ZodTypeAny } from "zod";
import * as contracts from "../index.js";

/**
 * The date and count refinements (AC-10, spec section 10 of the auth adapter track).
 *
 * Tests that contract validation matches the database rules. The boundary follows
 * the database check (`ends_on >= starts_on`, `released_at >= assigned_at`): an
 * equal pair parses.
 */

const SCHOOL = "00000000-0000-4000-8000-0000000000a1";
const UUID = "00000000-0000-4000-8000-000000001001";

/** One refinement case. */
interface RefinementCase {
  /** The export name of the schema. */
  schema: string;
  /** The label of the case in the test name. */
  label: string;
  /** A valid row. The base parses. */
  base: Record<string, unknown>;
  /** The fields that make the invalid state, with the value of each. */
  inverted: Record<string, unknown>;
  /** The same fields at the boundary that the database check accepts. */
  boundary: Record<string, unknown>;
  /** The field that the issue path names. */
  later: string;
}

const MEMBERSHIP = {
  id: UUID,
  person_id: "dir_person_a_0001",
  school_id: SCHOOL,
  program: null,
  role: "STUDENT",
  starts_on: "2026-05-04",
  ends_on: null,
  revoked_at: null,
};

const LICENCE = {
  id: UUID,
  school_id: SCHOOL,
  subject: "english",
  term_key: "2026-T2",
  seat_count: 30,
  starts_on: "2026-07-01",
  ends_on: "2026-12-31",
  status: "active",
};

const SEAT = {
  id: UUID,
  school_id: SCHOOL,
  licence_id: "00000000-0000-4000-8000-000000003001",
  person_id: "dir_person_a_0001",
  subject: "english",
  term_key: "2026-T2",
  assigned_at: "2026-07-01T09:00:00+07:00",
  released_at: null,
};

const CASES: RefinementCase[] = [
  {
    schema: "directoryMembershipRowSchema",
    label: "membership ends_on before starts_on",
    base: MEMBERSHIP,
    inverted: { starts_on: "2026-06-10", ends_on: "2026-06-09" },
    boundary: { starts_on: "2026-06-10", ends_on: "2026-06-10" },
    later: "ends_on",
  },
  {
    schema: "directoryClassMemberRowSchema",
    label: "class member ends_on before joined_on",
    base: {
      class_id: "00000000-0000-4000-8000-000000002001",
      person_id: "dir_person_a_0001",
      school_id: SCHOOL,
      role: "student",
      joined_on: "2026-05-04",
      ends_on: null,
    },
    inverted: { joined_on: "2026-06-10", ends_on: "2026-06-09" },
    boundary: { joined_on: "2026-06-10", ends_on: "2026-06-10" },
    later: "ends_on",
  },
  {
    schema: "directoryLicenceRowSchema",
    label: "licence ends_on before starts_on",
    base: LICENCE,
    inverted: { starts_on: "2026-07-02", ends_on: "2026-07-01" },
    boundary: { starts_on: "2026-07-01", ends_on: "2026-07-01" },
    later: "ends_on",
  },
  {
    schema: "directoryLicenceWriteResultSchema",
    label: "licence write result ends_on before starts_on",
    base: { licence_id: UUID, seat_count: 30, starts_on: "2026-07-01", ends_on: "2026-12-31", status: "active", school_version: 3 },
    inverted: { starts_on: "2026-07-02", ends_on: "2026-07-01" },
    boundary: { starts_on: "2026-07-01", ends_on: "2026-07-01" },
    later: "ends_on",
  },
  {
    schema: "directoryLicenceSeatRowSchema",
    label: "seat row released_at before assigned_at",
    base: SEAT,
    inverted: { assigned_at: "2026-07-01T09:00:00+07:00", released_at: "2026-07-01T08:59:59+07:00" },
    boundary: { assigned_at: "2026-07-01T09:00:00+07:00", released_at: "2026-07-01T09:00:00+07:00" },
    later: "released_at",
  },
  {
    schema: "directorySeatSummarySchema",
    label: "seat summary released_at before assigned_at",
    base: { ...SEAT, licence_starts_on: "2026-07-01", licence_ends_on: "2026-12-31" },
    inverted: { assigned_at: "2026-07-01T09:00:00+07:00", released_at: "2026-07-01T08:59:59+07:00" },
    boundary: { assigned_at: "2026-07-01T09:00:00+07:00", released_at: "2026-07-01T09:00:00+07:00" },
    later: "released_at",
  },
  {
    schema: "directorySeatSummarySchema",
    label: "seat summary licence_ends_on before licence_starts_on",
    base: { ...SEAT, licence_starts_on: "2026-07-01", licence_ends_on: "2026-12-31" },
    inverted: { licence_starts_on: "2026-07-02", licence_ends_on: "2026-07-01" },
    boundary: { licence_starts_on: "2026-07-01", licence_ends_on: "2026-07-01" },
    later: "licence_ends_on",
  },
  {
    schema: "directoryAuditEventRowSchema",
    label: "audit event with both actor ids set",
    base: { id: UUID, at: "2026-12-10T03:00:00+07:00", action: "membership.add", target_type: "person" },
    inverted: { actor_person_id: "dir_person_a_0001", actor_staff_id: "staff_0001" },
    // The database check allows one actor or none: a single actor id parses.
    boundary: { actor_person_id: "dir_person_a_0001", actor_staff_id: null },
    later: "actor_staff_id",
  },
  {
    schema: "directoryProgramIdMapRowSchema",
    label: "id map local_id longer than 128 characters",
    base: { kind: "person", program: "reading", local_id: "1001", directory_id: "dir_person_a_0001", school_id: SCHOOL, state: "mapped", mapped_at: "2026-12-01T01:00:00+07:00" },
    inverted: { local_id: "x".repeat(129) },
    boundary: { local_id: "x".repeat(128) },
    later: "local_id",
  },
  {
    schema: "directoryProgramIdMapRowSchema",
    label: "id map directory_id longer than 128 characters",
    base: { kind: "person", program: "reading", local_id: "1001", directory_id: "dir_person_a_0001", school_id: SCHOOL, state: "mapped", mapped_at: "2026-12-01T01:00:00+07:00" },
    inverted: { directory_id: "x".repeat(129) },
    boundary: { directory_id: "x".repeat(128) },
    later: "directory_id",
  },
];

/**
 * Runs the four checks of one case and lists what is wrong.
 * @param entry The case.
 * @returns The failures. An empty list means the contract refuses the inverted value and accepts the valid pair.
 */
function failuresOf(entry: RefinementCase): string[] {
  const schema = (contracts as unknown as Record<string, ZodTypeAny | undefined>)[entry.schema];
  const wrong: string[] = [];
  if (schema === undefined) return [`${entry.label}: export ${entry.schema} is missing`];
  if (!schema.safeParse(entry.base).success) {
    wrong.push(`${entry.label}: the valid base row does not parse`);
  }
  const inverted = schema.safeParse({ ...entry.base, ...entry.inverted });
  if (inverted.success) {
    wrong.push(`${entry.label}: the inverted value parses`);
  } else {
    // The refusal names the later field. An unrelated missing field is not a refusal.
    const named = inverted.error.issues.some((issue) => issue.path.at(-1) === entry.later);
    if (!named) wrong.push(`${entry.label}: no issue names ${entry.later}`);
  }
  if (!schema.safeParse({ ...entry.base, ...entry.boundary }).success) {
    wrong.push(`${entry.label}: the boundary value is refused`);
  }
  return wrong;
}

describe("date and count contract refinements (AC-10)", () => {
  it("each inverted date or actor pair is refused and a valid pair is accepted", () => {
    const wrong = CASES.flatMap(failuresOf);
    // The labeled count proves that the table ran (A3, A4).
    expect(`cases=${CASES.length}`).toBe("cases=10");
    expect(wrong, wrong.join("\n")).toEqual([]);
  });

  it.each(CASES.map((entry) => [entry.label, entry] as const))(
    "%s is refused and the boundary parses",
    (_label, entry) => {
      expect(failuresOf(entry)).toEqual([]);
    },
  );

  it("a single actor id and no actor id both parse on an audit event", () => {
    const schema = contracts.directoryAuditEventRowSchema;
    expect(schema).toBeDefined();
    const base = { id: UUID, at: "2026-12-10T03:00:00+07:00", action: "membership.add", target_type: "person" };
    expect(schema.safeParse(base).success).toBe(true);
    expect(schema.safeParse({ ...base, actor_staff_id: "staff_0001" }).success).toBe(true);
    expect(schema.safeParse({ ...base, actor_person_id: "dir_person_a_0001" }).success).toBe(true);
  });
});
