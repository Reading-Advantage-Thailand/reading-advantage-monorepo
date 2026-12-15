import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { getTableName, type SQL } from "drizzle-orm";
import type { DB } from "@reading-advantage/db";
import { studentHomeOutput } from "../primary-home/contracts.js";
import { getStudentHome } from "../primary-home/home.js";

/**
 * Review round r3, finding B-F1: a student whose `schoolId` is null must not reach a query that binds an
 * empty string to the uuid column `users.school_id` (PostgreSQL error 22P02). The count of finished
 * lessons reads 0 for such a student and runs no school-scoped query.
 */
const student = { id: "s1", username: "s1", name: "Ann", role: "STUDENT" as const, schoolId: null, xp: 10, level: 1, cefrLevel: "A1" };
const NOW = new Date("2026-10-05T15:00:00+07:00");
const dialect = new PgDialect();

/** One recorded select: its table and its rendered where clause. */
interface Recorded {
  from?: string;
  joins: string[];
  where?: SQL;
}

/**
 * A database stub that returns no rows and records each query.
 * @returns The stub (as DB) and the recorded queries.
 */
function emptyDb() {
  const queries: Recorded[] = [];
  const start = () => () => {
    const query: Recorded = { joins: [] };
    queries.push(query);
    const builder: Record<string, unknown> = {};
    for (const method of ["orderBy", "limit", "groupBy"]) builder[method] = () => builder;
    builder.from = (table: Parameters<typeof getTableName>[0]) => {
      query.from = getTableName(table);
      return builder;
    };
    for (const method of ["innerJoin", "leftJoin"]) {
      builder[method] = (table: Parameters<typeof getTableName>[0]) => {
        query.joins.push(getTableName(table));
        return builder;
      };
    }
    builder.where = (condition: SQL) => {
      query.where = condition;
      return builder;
    };
    builder.then = (resolve: (value: unknown[]) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve([]).then(resolve, reject);
    return builder;
  };
  const db = { select: vi.fn(start()), selectDistinct: vi.fn(start()) };
  return { db: db as unknown as DB, queries };
}

describe("getStudentHome for a student with no school (review r3 B-F1)", () => {
  it("gives finishedLessons 0 and a valid contract", async () => {
    const { db } = emptyDb();
    const out = await getStudentHome({ db, user: student, now: NOW });
    expect(out.finishedLessons).toBe(0);
    expect(() => studentHomeOutput.parse(out)).not.toThrow();
  });

  it("never binds an empty string to a query, and runs no school-scoped count", async () => {
    const { db, queries } = emptyDb();
    await getStudentHome({ db, user: student, now: NOW });
    expect(queries.length).toBeGreaterThan(0);
    for (const query of queries) {
      if (!query.where) continue;
      const rendered = dialect.sqlToQuery(query.where);
      expect(rendered.params).not.toContain("");
      expect(rendered.sql).not.toMatch(/"users"\."school_id"/);
    }
    expect(queries.some((query) => query.from === "student_assignments" && query.joins.includes("users"))).toBe(false);
  });

  it("control: a student with a school still runs the school-scoped count", async () => {
    const { db, queries } = emptyDb();
    await getStudentHome({ db, user: { ...student, schoolId: "22222222-2222-4222-8222-222222222222" }, now: NOW });
    expect(queries.some((query) => query.from === "student_assignments" && query.joins.includes("users"))).toBe(true);
  });
});
