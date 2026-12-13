import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";

import {
  assignments,
  classrooms,
  studentAssignments,
} from "@reading-advantage/db/schema";
import type { DB } from "@reading-advantage/db";
import { submitAssignment } from "../assignments/index.js";
import { createTenantDB } from "../db-contract.js";
import { createMockDb, type MockDb } from "./mock-db.js";

const STUDENT = {
  id: "student-review",
  username: "student-review",
  name: "Student",
  role: "STUDENT" as const,
  schoolId: "school-review",
};
const TENANT = { schoolId: "school-review" };
const STORED = {
  id: "student-assignment-review",
  status: null,
  completed: false,
  score: null,
  completedAt: null,
};

function rowsBuilder(rows: readonly unknown[]) {
  const builder: Record<string, unknown> = {};
  const self = () => builder;
  builder.limit = vi.fn(self);
  builder.then = (resolve?: (value: unknown) => unknown) =>
    Promise.resolve(rows).then(resolve);
  return builder;
}

function assignmentDb(
  updateRows: readonly unknown[] = [{ id: STORED.id }],
  status: string | null = STORED.status,
): MockDb {
  const db = createMockDb({ updateReturning: [...updateRows] });
  const rows = new Map<unknown, readonly unknown[]>([
    [assignments, [{ classroomId: "classroom-review" }]],
    [classrooms, [{ schoolId: TENANT.schoolId }]],
    [studentAssignments, [{ ...STORED, status }]],
  ]);
  db.select = vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation((table: unknown) => ({
      where: vi.fn().mockImplementation(() => rowsBuilder(rows.get(table) ?? [])),
    })),
  }));
  return db;
}

async function submit(db: MockDb, score = 85) {
  return submitAssignment({
    db: createTenantDB(db as unknown as DB, TENANT),
    user: STUDENT,
    tenant: TENANT,
    input: { assignmentId: "assignment-review", score },
  });
}

function updateArgs(db: MockDb) {
  const update = db.update.mock.results[0]?.value as {
    set: ReturnType<typeof vi.fn>;
  };
  const setCall = update.set.mock.results[0]?.value as {
    where: ReturnType<typeof vi.fn>;
  };
  return {
    patch: update.set.mock.calls[0]?.[0] as Record<string, unknown>,
    where: setCall.where.mock.calls[0]?.[0] as SQL,
  };
}

describe("P2-1 assignment completion review assertions", () => {
  it("OWN-P1-1 keeps an IS NULL compare-and-swap predicate for a null status", async () => {
    const db = assignmentDb();
    await submit(db);

    const rendered = new PgDialect().sqlToQuery(updateArgs(db).where);

    expect(rendered.sql).toMatch(/"student_assignments"\."status" is null/u);
  });

  it("OWN-P1-2 rejects when the compare-and-swap update returns no row", async () => {
    const db = assignmentDb([]);

    await expect(submit(db)).rejects.toThrow(
      "Assignment changed while submitting; retry the submission.",
    );
  });

  it("OWN-P1-3 never substitutes IN_PROGRESS for a null observed status", async () => {
    const db = assignmentDb();
    await submit(db);

    const rendered = new PgDialect().sqlToQuery(updateArgs(db).where);

    expect(rendered.sql).toMatch(/"student_assignments"\."status" is null/u);
    expect(rendered.params).not.toContain("IN_PROGRESS");
  });

  it("OWN-P1-4 sets completed true for a zero-score submit", async () => {
    const db = assignmentDb();
    await submit(db, 0);

    expect(updateArgs(db).patch).toMatchObject({
      status: "COMPLETED",
      completed: true,
      score: 0,
    });
  });

  it("binds only the observed non-null status in the assignment compare-and-swap", async () => {
    const db = assignmentDb([{ id: STORED.id }], "NOT_STARTED");
    await submit(db);

    const rendered = new PgDialect().sqlToQuery(updateArgs(db).where);

    expect(rendered.sql.replace(/\s+/gu, " ").trim()).toBe(
      '("student_assignments"."assignment_id" = $1 and "student_assignments"."student_id" = $2 and "student_assignments"."status" = $3)',
    );
    expect(rendered.params).toEqual([
      "assignment-review",
      STUDENT.id,
      "NOT_STARTED",
    ]);
  });
});
