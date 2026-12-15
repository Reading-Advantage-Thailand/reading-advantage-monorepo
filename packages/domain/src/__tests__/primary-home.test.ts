import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { getTableName, type SQL } from "drizzle-orm";
import type { DB } from "@reading-advantage/db";
import { studentHomeOutput } from "../primary-home/contracts.js";
import { getStudentHome } from "../primary-home/home.js";

const SCHOOL = "22222222-2222-4222-8222-222222222222";
const A1 = "a1a1a1a1-0000-4000-8000-000000000001";
const A2 = "a2a2a2a2-0000-4000-8000-000000000002";
const A3 = "a3a3a3a3-0000-4000-8000-000000000003";
const student = { id: "s1", username: "s1", name: "Ann", role: "STUDENT" as const, schoolId: SCHOOL, xp: 10, level: 1, cefrLevel: "A1" };
/** 5 October 2026, 15:00 in Bangkok. */
const NOW = new Date("2026-10-05T15:00:00+07:00");
const day = (s: string) => new Date(s);
const dialect = new PgDialect();

/** One query the home ran: distinct or not, its selected fields, and its where clause. */
interface RecordedQuery {
  distinct: boolean;
  fields?: Record<string, SQL>;
  where?: SQL;
  /** The table of the `from` call. */
  from?: string;
  /** The tables of the join calls, in order. */
  joins: string[];
}

/**
 * A database stub: each select returns the next result in order and records its fields and its
 * where clause, so a test can render the SQL with the real Postgres dialect.
 * @param results The rows of each query, in query order.
 * @returns The stub (as DB) and the recorded queries.
 */
function recordingDb(results: unknown[][]) {
  const queries: RecordedQuery[] = [];
  let next = 0;
  const start = (distinct: boolean) => (fields?: Record<string, SQL>) => {
    const rows = results[next++] ?? [];
    const query: RecordedQuery = { distinct, fields, joins: [] };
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
    builder.then = (resolve: (value: unknown[]) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(rows).then(resolve, reject);
    return builder;
  };
  const db = { select: vi.fn(start(false)), selectDistinct: vi.fn(start(true)) };
  return { db: db as unknown as DB, queries };
}

/**
 * Builds the select results in query order: profile, next open assignment, article reads,
 * activity days, the count of finished lessons (Task 3.6, the fifth query of the first batch),
 * finished articles, article rows.
 */
function sequence(parts: {
  profile?: unknown[];
  lesson?: unknown[];
  reads?: unknown[];
  activityDays?: unknown[];
  /** The row of the finished-lesson count: `[{ finished: n }]`. */
  lessonCount?: unknown[];
  finished?: unknown[];
  articles?: unknown[];
}): unknown[][] {
  const base = [
    parts.profile ?? [{ xp: 1250, level: 3, cefrLevel: "A2" }],
    parts.lesson ?? [],
    parts.reads ?? [],
    parts.activityDays ?? [],
    parts.lessonCount ?? [{ finished: 0 }],
  ];
  return parts.reads?.length ? [...base, parts.finished ?? [], parts.articles ?? []] : base;
}

describe("getStudentHome", () => {
  it("returns XP, level, streak, the next open assignment, and the last unfinished article", async () => {
    const due = day("2026-10-07T00:00:00+07:00");
    const { db } = recordingDb(
      sequence({
        lesson: [{ assignmentId: "as-1", title: "Frogs", dueDate: due, status: "IN_PROGRESS" }],
        reads: [
          { articleId: A1, updatedAt: day("2026-10-05T09:00:00Z") },
          { articleId: A2, updatedAt: day("2026-10-04T09:00:00Z") },
        ],
        activityDays: [{ day: "2026-10-05" }, { day: "2026-10-04" }],
        lessonCount: [{ finished: 3 }],
        // A1 has all three question types done, so A2 is the article to continue.
        finished: [{ articleId: A1 }],
        articles: [{ id: A2, title: "The Moon", cefrLevel: "A1", raLevel: 2 }],
      }),
    );

    const out = await getStudentHome({ db, user: student, now: NOW });

    expect(out).toEqual({
      xp: 1250,
      level: 3,
      cefrLevel: "A2",
      streakDays: 2,
      finishedLessons: 3,
      todayLesson: { assignmentId: "as-1", title: "Frogs", dueDate: due, started: true },
      continueReading: { articleId: A2, title: "The Moon", cefrLevel: "A1", raLevel: 2, lastReadAt: day("2026-10-04T09:00:00Z") },
    });
    expect(() => studentHomeOutput.parse(out)).not.toThrow();
  });

  it("filters every query of the student's own rows on the student's id", async () => {
    const { db, queries } = recordingDb(
      sequence({
        reads: [{ articleId: A1, updatedAt: NOW }, { articleId: A2, updatedAt: NOW }],
        finished: [{ articleId: A1 }],
        articles: [{ id: A2, title: "The Moon", cefrLevel: "A1", raLevel: 2 }],
      }),
    );

    await getStudentHome({ db, user: student, now: NOW });

    const rendered = queries.map((query) => dialect.sqlToQuery(query.where!));
    expect(rendered).toHaveLength(7);
    const [profile, lesson, reads, streak, lessonCount, finished, articleRows] = rendered;
    expect(profile.sql).toMatch(/^"users"\."id" = \$1$/);
    expect(profile.params).toEqual(["s1"]);
    for (const [query, column] of [
      [lesson, `"student_assignments"."student_id"`],
      [reads, `"user_activity"."user_id"`],
      [streak, `"user_activity"."user_id"`],
      [lessonCount, `"student_assignments"."student_id"`],
      [finished, `"article_activity_logs"."user_id"`],
    ] as const) {
      // Each where clause is an AND that starts with the student filter.
      expect(query.sql.startsWith(`(${column} = $1 and `)).toBe(true);
      expect(query.params[0]).toBe("s1");
    }
    // The article lookup reads shared content (no owner column), and only the ids from the
    // student's own reads that are not finished.
    expect(articleRows.sql).toMatch(/^"articles"\."id" in \(\$1\)$/);
    expect(articleRows.params).toEqual([A2]);
  });

  it("reads the streak as distinct Bangkok calendar days, not every activity row", async () => {
    const { db, queries } = recordingDb(sequence({ activityDays: [{ day: "2026-10-05" }, { day: "2026-10-04" }, { day: "2026-10-03" }] }));

    const out = await getStudentHome({ db, user: student, now: NOW });

    expect(out.streakDays).toBe(3);
    const streak = queries[3];
    expect(streak.distinct).toBe(true);
    expect(Object.keys(streak.fields ?? {})).toEqual(["day"]);
    const daySql = dialect.sqlToQuery(streak.fields!.day).sql;
    // created_at is a UTC timestamp without a zone: read it as UTC, then take the Bangkok day.
    expect(daySql).toBe(
      `to_char(date_trunc('day', ("user_activity"."created_at" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Bangkok'), 'YYYY-MM-DD')`,
    );
    // The window still limits the rows to the last 366 days.
    expect(dialect.sqlToQuery(streak.where!).sql).toMatch(/"user_activity"\."created_at" >= \$2/);
  });

  it("hides the lesson and the reading card when the student has no open assignment and no reads", async () => {
    const { db, queries } = recordingDb(sequence({}));
    const out = await getStudentHome({ db, user: student, now: NOW });
    expect(out.todayLesson).toBeNull();
    expect(out.continueReading).toBeNull();
    expect(out.streakDays).toBe(0);
    // No reads: the finished-article and article queries do not run.
    expect(queries).toHaveLength(5);
  });

  it("shows no article to continue when every read article is finished or deleted", async () => {
    const { db } = recordingDb(
      sequence({
        reads: [{ articleId: A1, updatedAt: NOW }, { articleId: A3, updatedAt: NOW }],
        finished: [{ articleId: A1 }],
        articles: [],
      }),
    );
    const out = await getStudentHome({ db, user: student, now: NOW });
    expect(out.continueReading).toBeNull();
  });

  it("skips read records whose target is not an article id", async () => {
    const { db, queries } = recordingDb(sequence({ reads: [{ articleId: "not-a-uuid", updatedAt: NOW }] }));
    const out = await getStudentHome({ db, user: student, now: NOW });
    expect(out.continueReading).toBeNull();
    // Only the five base queries run: no valid article id is left to look up.
    expect(queries).toHaveLength(5);
  });

  it("falls back to the session values when the user row is missing", async () => {
    const { db } = recordingDb(sequence({ profile: [] }));
    const out = await getStudentHome({ db, user: student, now: NOW });
    expect(out).toMatchObject({ xp: 10, level: 1, cefrLevel: "A1" });
  });

  it("marks a not-started assignment and keeps a missing due date as null", async () => {
    const { db } = recordingDb(sequence({ lesson: [{ assignmentId: "as-2", title: "Rain", dueDate: null, status: null }] }));
    const out = await getStudentHome({ db, user: student, now: NOW });
    expect(out.todayLesson).toEqual({ assignmentId: "as-2", title: "Rain", dueDate: null, started: false });
  });

  it("rejects a user who is not a student", async () => {
    const { db, queries } = recordingDb(sequence({}));
    await expect(getStudentHome({ db, user: { ...student, role: "TEACHER" }, now: NOW })).rejects.toThrow(/lacks permission/);
    expect(queries).toHaveLength(0);
  });
});

/**
 * Contract for Green (Task 3.6, domain side): the count of finished lessons.
 * - contracts.ts: `studentHomeOutput` gains `finishedLessons: z.number().int().nonnegative()` (required, no maximum).
 * - home.ts: `getStudentHome` returns `finishedLessons`. The count is the fifth query of the first batch, after the
 *   activity-day query and before the finished-article queries. It selects one field named `finished` (a count),
 *   reads `student_assignments` (no join of `articles` or `assignments`), joins `users` for the school scope, and
 *   filters in one AND: `student_assignments.student_id = <student id>`, then `users.school_id = <school id>`, then
 *   `(student_assignments.completed = true OR student_assignments.status = 'COMPLETED')`. An empty result reads as 0.
 * - It adds no `unscoped(` call and no table.
 */
describe("getStudentHome finished lessons (FR-5, AC-16)", () => {
  /** The query that counts the finished lessons: the fifth of the first batch. */
  const COUNT_QUERY = 4;
  const OTHER_SCHOOL = "33333333-3333-4333-8333-333333333333";

  /**
   * Reads the count query, and fails an assertion when the home ran fewer than five queries.
   * @param queries The recorded queries.
   * @returns The count query.
   */
  function countQueryOf(queries: RecordedQuery[]): RecordedQuery {
    expect(queries.length, "the first batch holds the count query as its fifth query").toBeGreaterThan(COUNT_QUERY);
    return queries[COUNT_QUERY];
  }

  it("gives 0 when the student has no finished lesson", async () => {
    const { db } = recordingDb(sequence({ lessonCount: [{ finished: 0 }] }));
    const out = await getStudentHome({ db, user: student, now: NOW });
    expect(out.finishedLessons).toBe(0);
    expect(() => studentHomeOutput.parse(out)).not.toThrow();
  });

  it("gives 0 when the count query returns no row", async () => {
    const { db } = recordingDb(sequence({ lessonCount: [] }));
    const out = await getStudentHome({ db, user: student, now: NOW });
    expect(out.finishedLessons).toBe(0);
  });

  it("keeps the real count for a student with more than fourteen finished lessons", async () => {
    const { db } = recordingDb(sequence({ lessonCount: [{ finished: 17 }] }));
    const out = await getStudentHome({ db, user: student, now: NOW });
    expect(out.finishedLessons).toBe(17);
    expect(studentHomeOutput.parse(out).finishedLessons).toBe(17);
  });

  it("control: a different stored count gives a different result", async () => {
    const one = await getStudentHome({ db: recordingDb(sequence({ lessonCount: [{ finished: 1 }] })).db, user: student, now: NOW });
    const two = await getStudentHome({ db: recordingDb(sequence({ lessonCount: [{ finished: 2 }] })).db, user: student, now: NOW });
    expect([one.finishedLessons, two.finishedLessons]).toEqual([1, 2]);
  });

  it("counts an assignment row with no article when its row says finished: no join of articles or assignments", async () => {
    const { db, queries } = recordingDb(sequence({ lessonCount: [{ finished: 2 }] }));
    await getStudentHome({ db, user: student, now: NOW });
    const count = countQueryOf(queries);
    expect(Object.keys(count.fields ?? {})).toEqual(["finished"]);
    expect(count.from).toBe("student_assignments");
    expect(count.joins).not.toContain("articles");
    expect(count.joins).not.toContain("assignments");
    const rendered = dialect.sqlToQuery(count.where!);
    // The row says finished: `completed` is true, or the status is COMPLETED. Either one counts.
    expect(rendered.sql).toMatch(/"student_assignments"\."completed" = \$\d+/);
    expect(rendered.sql).toMatch(/"student_assignments"\."status" = \$\d+/);
    expect(rendered.sql).toMatch(/ or /);
    expect(rendered.params).toContain(true);
    expect(rendered.params).toContain("COMPLETED");
    expect(rendered.sql).not.toMatch(/"articles"|"assignments"\./);
  });

  it("reads only the rows of the signed-in student and holds the school scope", async () => {
    const { db, queries } = recordingDb(sequence({}));
    await getStudentHome({ db, user: student, now: NOW });
    const count = countQueryOf(queries);
    expect(count.joins).toEqual(["users"]);
    const rendered = dialect.sqlToQuery(count.where!);
    expect(rendered.sql.startsWith(`("student_assignments"."student_id" = $1 and `)).toBe(true);
    expect(rendered.sql).toMatch(/"users"\."school_id" = \$\d+/);
    expect(rendered.params[0]).toBe("s1");
    expect(rendered.params).toContain(SCHOOL);
    // Control: no other student and no other school reach the query.
    expect(rendered.params).not.toContain("s2");
    expect(rendered.params).not.toContain(OTHER_SCHOOL);
  });

  it("takes the student id and the school id from the signed-in user, not from a constant", async () => {
    const other = { ...student, id: "s9", schoolId: OTHER_SCHOOL };
    const { db, queries } = recordingDb(sequence({}));
    await getStudentHome({ db, user: other, now: NOW });
    const rendered = dialect.sqlToQuery(countQueryOf(queries).where!);
    expect(rendered.params[0]).toBe("s9");
    expect(rendered.params).toContain(OTHER_SCHOOL);
    expect(rendered.params).not.toContain(SCHOOL);
    expect(rendered.params).not.toContain("s1");
  });

  it("adds no unscoped() call: the file keeps its one own-rows handle", () => {
    const source = fs.readFileSync(new URL("../primary-home/home.ts", import.meta.url), "utf8");
    expect(source.match(/\.unscoped\(/g) ?? []).toHaveLength(1);
  });
});

describe("studentHomeOutput finishedLessons (FR-5)", () => {
  const valid = { xp: 1, level: 1, cefrLevel: null, streakDays: 0, todayLesson: null, continueReading: null };

  it("requires the count", () => {
    expect(studentHomeOutput.safeParse(valid).success).toBe(false);
    expect(studentHomeOutput.safeParse({ ...valid, finishedLessons: 0 }).success).toBe(true);
  });

  it("accepts a count above 14 and rejects a negative or fractional count", () => {
    expect(studentHomeOutput.safeParse({ ...valid, finishedLessons: 17 }).success).toBe(true);
    expect(studentHomeOutput.safeParse({ ...valid, finishedLessons: -1 }).success).toBe(false);
    expect(studentHomeOutput.safeParse({ ...valid, finishedLessons: 1.5 }).success).toBe(false);
  });
});
