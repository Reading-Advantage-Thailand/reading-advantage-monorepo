/**
 * Red tests for the student assignment completion machine (track
 * `explicit_state_machines_20261129`, task 2.1, machine P2-1; merged report
 * `measure/reports/state-machines-20261213.md` section d, findings A-S8 and B-S8).
 *
 * Today `submitAssignment` (`../assignments/mutations.ts`) sets `completed`,
 * `score`, and `completedAt` and sets no `status`. A submitted row keeps the
 * status `NOT_STARTED` (or null, or `IN_PROGRESS`) beside `completed = true`.
 * The two stored copies disagree, and the transition table of
 * `@reading-advantage/types` never sees the finished state.
 *
 * Contract that this file fixes for the Green role (plan task 2.2):
 *
 *   export function studentAssignmentTransition(
 *     from: string | null,
 *     event: { type: "submit"; score: number; now: Date },
 *   ): { status: "COMPLETED"; completed: true; score: number; completedAt: Date }
 *
 * in `packages/domain/src/assignments/mutations.ts`. `from` is the stored
 * status. The submit event completes every known unfinished state. A stored
 * `COMPLETED` row takes the same patch again: the present repeat overwrite
 * stays (orchestrator decision, no behavior change). An unknown stored string
 * throws an `Error` whose message holds that string. `submitAssignment` reads
 * the student row, calls the function, writes the patch, and binds the observed
 * status in the `where` clause of the update.
 *
 * The rows run over the mock database helper. No row opens a database. The
 * expected values come from the merged report and the table in
 * `packages/types/src/assignment-status.ts`, not from a run of the code.
 */
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import {
  assignments,
  classrooms,
  studentAssignments,
} from "@reading-advantage/db/schema";
import {
  ALLOWED_ASSIGNMENT_TRANSITIONS,
  IllegalAssignmentTransitionError,
  assertLegalAssignmentTransition,
} from "@reading-advantage/types";
import type { DB } from "@reading-advantage/db";
import { submitAssignment } from "../assignments/index.js";
import { createTenantDB } from "../db-contract.js";
import { createMockDb, type MockDb } from "./mock-db.js";

const student = {
  id: "st1",
  username: "student1",
  name: "Student",
  role: "STUDENT" as const,
  schoolId: "s1",
};
const tenant = { schoolId: "s1" };

/** The patch that one submit event gives (merged report P2-1 table). */
interface SubmitPatch {
  readonly status: "COMPLETED";
  readonly completed: true;
  readonly score: number;
  readonly completedAt: Date;
}

type TransitionFn = (
  from: string | null,
  event: { readonly type: "submit"; readonly score: number; readonly now: Date },
) => SubmitPatch;

/**
 * Loads the transition function from the mutations module. A missing export
 * fails an assertion that names the export, the file, and the signature.
 * @returns The transition function.
 */
async function requireTransition(): Promise<TransitionFn> {
  const module = (await import("../assignments/mutations.js")) as Record<
    string,
    unknown
  >;
  const fn = module.studentAssignmentTransition;
  expect(
    typeof fn,
    "Missing export studentAssignmentTransition(from, { type: 'submit', score, now }) " +
      "in packages/domain/src/assignments/mutations.ts",
  ).toBe("function");
  return fn as TransitionFn;
}

/** One stored student assignment row for the mock select. */
interface StoredRow {
  readonly id: string;
  readonly status: string | null;
  readonly completed: boolean;
  readonly score: number | null;
  readonly completedAt: Date | null;
}

/**
 * Builds a stored student assignment row.
 * @param status The stored status text.
 * @param overrides The fields that differ from an unfinished row.
 * @returns The stored row.
 */
function storedRow(
  status: string | null,
  overrides: Partial<StoredRow> = {},
): StoredRow {
  return {
    id: "sa1",
    status,
    completed: false,
    score: null,
    completedAt: null,
    ...overrides,
  };
}

/**
 * Builds a select result that stands for a query builder: a promise with the
 * chain members that the domain code may call.
 * @param value The rows that the query returns.
 * @returns The query builder double.
 */
function rowsBuilder(value: readonly unknown[]) {
  const builder: Record<string, unknown> = {};
  const self = () => builder;
  builder.limit = vi.fn(self);
  builder.for = vi.fn(self);
  builder.orderBy = vi.fn(self);
  builder.then = (
    onFulfilled?: (rows: unknown) => unknown,
    onRejected?: (reason: unknown) => unknown,
  ) => Promise.resolve(value).then(onFulfilled, onRejected);
  return builder;
}

/**
 * Builds the mock database for one submit. Each select answers by the table in
 * the `from` call, so the order of the reads does not matter.
 * @param row The stored student row, or null when the student has no row.
 * @param updateReturning The rows that the update returns.
 * @returns The mock database.
 */
function createSubmitDb(
  row: StoredRow | null,
  updateReturning: readonly unknown[] = [{ id: "sa1", completed: true, score: 85 }],
): MockDb {
  const db = createMockDb({ updateReturning: [...updateReturning] });
  const byTable = new Map<unknown, readonly unknown[]>([
    [assignments, [{ classroomId: "c1" }]],
    [classrooms, [{ schoolId: "s1" }]],
    [studentAssignments, row === null ? [] : [row]],
  ]);
  db.select = vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation((table: unknown) => {
      const rows = byTable.get(table) ?? [];
      return {
        where: vi.fn().mockImplementation(() => rowsBuilder(rows)),
        limit: vi.fn().mockImplementation(() => rowsBuilder(rows)),
        innerJoin: vi.fn().mockImplementation(() => ({
          where: vi.fn().mockImplementation(() => rowsBuilder(rows)),
        })),
      };
    }),
  }));
  return db;
}

/**
 * Runs one submit and returns the captured update call.
 * @param row The stored student row, or null.
 * @param score The submitted score.
 * @returns The mock database, the result, the error, and the update arguments.
 */
async function runSubmit(row: StoredRow | null, score = 85) {
  const db = createSubmitDb(row);
  let result: unknown;
  let error: unknown;
  try {
    result = await submitAssignment({
      db: createTenantDB(db as unknown as DB, tenant),
      user: student,
      tenant,
      input: { assignmentId: "a1", score },
    });
  } catch (caught) {
    error = caught;
  }
  const updateResult = db.update.mock.results[0]?.value as
    | { set: ReturnType<typeof vi.fn> }
    | undefined;
  const set = updateResult?.set.mock.calls[0]?.[0] as
    | Record<string, unknown>
    | undefined;
  const whereMock = updateResult?.set.mock.results[0]?.value as
    | { where: ReturnType<typeof vi.fn> }
    | undefined;
  const where = whereMock?.where.mock.calls[0]?.[0] as SQL | undefined;
  return { db, result, error, set, where };
}

/**
 * Renders a drizzle where clause to text and bound values.
 * @param where The drizzle SQL object.
 * @returns The statement text and the bound values.
 */
function renderWhere(where: SQL | undefined): {
  readonly sql: string;
  readonly params: readonly unknown[];
} {
  expect(where, "The update call has no where clause").toBeDefined();
  return new PgDialect().sqlToQuery(where as SQL);
}

/** The unfinished stored states that the submit event completes. */
const UNFINISHED_STATES: readonly (string | null)[] = [
  null,
  "NOT_STARTED",
  "CREATED",
  "ASSIGNED",
  "IN_PROGRESS",
  "OVERDUE",
];

describe("P2-1 student assignment completion: the submit write", () => {
  it("writes status COMPLETED beside completed = true for an unstarted row (R-1)", async () => {
    const { error, set } = await runSubmit(storedRow("NOT_STARTED"), 85);

    expect(error).toBeUndefined();
    expect(set).toBeDefined();
    expect(set?.status).toBe("COMPLETED");
    expect(set?.completed).toBe(true);
    expect(set?.score).toBe(85);
    expect(set?.completedAt).toBeInstanceOf(Date);
  });

  it("completes each of the six unfinished stored states with status and flag in agreement (R-2)", async () => {
    expect(UNFINISHED_STATES).toHaveLength(6);

    for (const stored of UNFINISHED_STATES) {
      const { error, set } = await runSubmit(storedRow(stored), 70);
      const label = `stored status ${String(stored)}`;
      expect(error, label).toBeUndefined();
      expect(set?.status, label).toBe("COMPLETED");
      expect(set?.completed, label).toBe(true);
      expect(set?.completed === (set?.status === "COMPLETED"), label).toBe(true);
      expect(set?.score, label).toBe(70);
    }
  });

  it("repairs a row whose two stored copies disagree: completed = true with status NOT_STARTED (R-3)", async () => {
    const { error, set } = await runSubmit(
      storedRow("NOT_STARTED", { completed: true, score: 10, completedAt: new Date(0) }),
      95,
    );

    expect(error).toBeUndefined();
    expect(set?.status).toBe("COMPLETED");
    expect(set?.completed).toBe(true);
    expect(set?.score).toBe(95);
  });

  it("writes status COMPLETED again for a repeat submit of a completed row (R-4)", async () => {
    const { error, set } = await runSubmit(
      storedRow("COMPLETED", { completed: true, score: 40, completedAt: new Date(1000) }),
      90,
    );

    expect(error).toBeUndefined();
    expect(set?.status).toBe("COMPLETED");
    expect(set?.completed).toBe(true);
    expect(set?.score).toBe(90);
  });

  it("binds the observed stored status in the where clause of the update (R-5)", async () => {
    for (const stored of ["NOT_STARTED", "IN_PROGRESS"]) {
      const { error, where } = await runSubmit(storedRow(stored), 85);
      expect(error, stored).toBeUndefined();
      const rendered = renderWhere(where);
      expect(rendered.sql, stored).toMatch(/"student_assignments"\."status"\s*=\s*\$\d+/u);
      expect(rendered.params, stored).toContain(stored);
    }
  });

  it("refuses an unknown stored status and writes nothing (R-6)", async () => {
    const { db, error } = await runSubmit(storedRow("BOGUS_STATE"), 85);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("BOGUS_STATE");
    expect(db.update).not.toHaveBeenCalled();
  });
});

describe("P2-1 student assignment completion: the pure transition function", () => {
  const now = new Date("2026-12-13T03:04:05.000Z");

  it("gives the COMPLETED patch for each unfinished state and for COMPLETED (R-7)", async () => {
    const transition = await requireTransition();
    const inputs: readonly (string | null)[] = [...UNFINISHED_STATES, "COMPLETED"];
    expect(inputs).toHaveLength(7);

    for (const from of inputs) {
      const patch = transition(from, { type: "submit", score: 64, now });
      expect(patch, `from ${String(from)}`).toEqual({
        status: "COMPLETED",
        completed: true,
        score: 64,
        completedAt: now,
      });
    }
  });

  it("throws an Error that names an unknown stored string (R-8)", async () => {
    const transition = await requireTransition();

    expect(() => transition("BOGUS_STATE", { type: "submit", score: 1, now })).toThrow(
      /BOGUS_STATE/u,
    );
  });
});

describe("P2-1 controls: behavior that holds today and must keep holding", () => {
  it("C-1 the repeat submit overwrites the completed result (score, flag, time)", async () => {
    const { error, set, result } = await runSubmit(
      storedRow("COMPLETED", { completed: true, score: 40, completedAt: new Date(1000) }),
      90,
    );

    expect(error).toBeUndefined();
    expect(set?.completed).toBe(true);
    expect(set?.score).toBe(90);
    expect(set?.completedAt).toBeInstanceOf(Date);
    expect((set?.completedAt as Date).getTime()).toBeGreaterThan(1000);
    expect(result).toEqual({ id: "sa1", completed: true, score: 85 });
  });

  it("C-2 a student with no row gets the not-assigned error", async () => {
    const db = createSubmitDb(null, []);

    await expect(
      submitAssignment({
        db: createTenantDB(db as unknown as DB, tenant),
        user: student,
        tenant,
        input: { assignmentId: "a1", score: 85 },
      }),
    ).rejects.toThrow("Student not assigned to this assignment");
  });

  it("C-3 the update names the assignment and the student in the where clause", async () => {
    const { where } = await runSubmit(storedRow("IN_PROGRESS"), 85);
    const rendered = renderWhere(where);

    expect(rendered.sql).toMatch(/"student_assignments"\."assignment_id"\s*=\s*\$\d+/u);
    expect(rendered.sql).toMatch(/"student_assignments"\."student_id"\s*=\s*\$\d+/u);
    expect(rendered.params).toContain("a1");
    expect(rendered.params).toContain("st1");
  });

  it("C-4 the table of legal transitions is unchanged and forbids CREATED to COMPLETED", () => {
    expect(ALLOWED_ASSIGNMENT_TRANSITIONS).toEqual({
      CREATED: ["ASSIGNED", "IN_PROGRESS", "OVERDUE"],
      ASSIGNED: ["IN_PROGRESS", "OVERDUE"],
      IN_PROGRESS: ["COMPLETED", "OVERDUE"],
      COMPLETED: [],
      OVERDUE: ["IN_PROGRESS", "COMPLETED"],
    });
    expect(() => assertLegalAssignmentTransition("CREATED", "COMPLETED")).toThrow(
      IllegalAssignmentTransitionError,
    );
    expect(assertLegalAssignmentTransition("IN_PROGRESS", "COMPLETED")).toBe("COMPLETED");
    expect(assertLegalAssignmentTransition("COMPLETED", "COMPLETED")).toBe("COMPLETED");
    expect(() => assertLegalAssignmentTransition("COMPLETED", "IN_PROGRESS")).toThrow(
      IllegalAssignmentTransitionError,
    );
  });
});
