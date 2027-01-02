// @vitest-environment node
/** FR-1: the assignment progress read returns 200 with empty first-step progress before the first save. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  currentUser: vi.fn(),
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ currentUser: mocks.currentUser, getCurrentUser: mocks.currentUser }));
vi.mock("@/lib/observability/logger", () => ({
  logger: { error: mocks.loggerError, warn: vi.fn(), info: vi.fn() },
}));
vi.mock("../classBookController", () => ({ recordLessonStep: vi.fn() }));
vi.mock("../../utils/assignment-access", () => ({
  canManageClassroom: vi.fn(),
  canReadStudentRecords: vi.fn(),
  isAssignmentManager: vi.fn(),
}));
vi.mock("@reading-advantage/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@reading-advantage/db")>()),
  db: { select: mocks.select, insert: mocks.insert, update: mocks.update },
  lessonProgress: {
    id: "lessonProgress.id",
    userId: "lessonProgress.userId",
    assignmentId: "lessonProgress.assignmentId",
    articleId: "lessonProgress.articleId",
  },
  eq: (col: unknown, value: unknown) => ({ op: "eq", col, value }),
  and: (...conditions: unknown[]) => ({ op: "and", conditions }),
  or: (...conditions: unknown[]) => ({ op: "or", conditions }),
  isNull: (col: unknown) => ({ op: "isNull", col }),
  desc: (col: unknown) => ({ op: "desc", col }),
  ilike: (col: unknown, value: unknown) => ({ op: "ilike", col, value }),
  count: (col: unknown) => ({ op: "count", col }),
  inArray: (col: unknown, values: unknown[]) => ({ op: "inArray", col, values }),
}));

import { fetchUserLessonProgress } from "../assignmentController";

type ProgressRow = {
  id: string;
  userId: string;
  assignmentId: string;
  articleId: string | null;
  progress: number;
  timeSpent: number;
  isCompleted: boolean;
};

type Condition =
  | { op: "eq"; col: unknown; value: unknown }
  | { op: "and"; conditions: Condition[] }
  | { op: "or"; conditions: Condition[] }
  | { op: "isNull"; col: unknown };

const CALLER = "student-a";
const OTHER = "student-b";
const ASSIGNMENT = "assignment-1";

const callerRow: ProgressRow = {
  id: "lp-caller",
  userId: CALLER,
  assignmentId: ASSIGNMENT,
  articleId: "article-1",
  progress: 42,
  timeSpent: 120,
  isCompleted: false,
};

const otherRow: ProgressRow = {
  id: "lp-other",
  userId: OTHER,
  assignmentId: ASSIGNMENT,
  articleId: "article-1",
  progress: 90,
  timeSpent: 400,
  isCompleted: true,
};

/**
 * Tells whether a fixture row matches the condition the model bound to the query.
 * @param condition The recorded condition tree, or undefined when no where clause ran.
 * @param row The fixture row.
 * @returns True when the row matches.
 */
function rowMatches(condition: Condition | undefined, row: ProgressRow): boolean {
  if (!condition) return true;
  if (condition.op === "and") return condition.conditions.every((child) => rowMatches(child, row));
  if (condition.op === "or") return condition.conditions.some((child) => rowMatches(child, row));
  if (condition.op === "eq") {
    const field = String(condition.col).replace(/^lessonProgress\./, "");
    return (row as Record<string, unknown>)[field] === condition.value;
  }
  throw new Error(`Unexpected condition: ${condition.op}`);
}

/**
 * Installs a chainable select fake over a fixture table of lesson_progress rows.
 * @param rows The fixture rows.
 * @returns The bound equality pairs in query order.
 */
function installFixture(rows: ProgressRow[]) {
  const bound: Array<[string, unknown]> = [];
  mocks.select.mockImplementation(() => {
    let condition: Condition | undefined;
    const chain = {
      from: () => chain,
      where: (next: Condition) => {
        condition = next;
        const collect = (node: Condition) => {
          if (node.op === "eq") bound.push([String(node.col), node.value]);
          if (node.op === "and" || node.op === "or") node.conditions.forEach(collect);
        };
        collect(next);
        return chain;
      },
      limit: (limit: number) => Promise.resolve(rows.filter((row) => rowMatches(condition, row)).slice(0, limit)),
    };
    return chain;
  });
  return bound;
}

/** Installs a select that rejects, the database failure case. */
function installFailure() {
  mocks.select.mockImplementation(() => {
    const chain = {
      from: () => chain,
      where: () => chain,
      limit: () => Promise.reject(new Error("db down")),
    };
    return chain;
  });
}

const req = {} as NextRequest;
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.select.mockReset();
  mocks.currentUser.mockReset();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("fetchUserLessonProgress (FR-1)", () => {
  it("returns a saved row field for field with 200", async () => {
    mocks.currentUser.mockResolvedValue({ id: CALLER, role: "STUDENT", schoolId: "school-a" });
    installFixture([callerRow]);
    const response = await fetchUserLessonProgress(req, ctx(ASSIGNMENT));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ userLessonProgress: callerRow });
    expect(mocks.loggerError).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("returns 200 with the empty first-step progress and no error log before the first save", async () => {
    mocks.currentUser.mockResolvedValue({ id: CALLER, role: "STUDENT", schoolId: "school-a" });
    installFixture([otherRow]);
    const response = await fetchUserLessonProgress(req, ctx(ASSIGNMENT));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      userLessonProgress: { progress: 0, timeSpent: 0, isCompleted: false },
    });
    expect(mocks.loggerError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("returns only the caller's row when another student has a row for the same assignment", async () => {
    mocks.currentUser.mockResolvedValue({ id: CALLER, role: "STUDENT", schoolId: "school-a" });
    const bound = installFixture([callerRow, otherRow]);
    const response = await fetchUserLessonProgress(req, ctx(ASSIGNMENT));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ userLessonProgress: callerRow });
    expect(bound).toEqual([
      ["lessonProgress.userId", CALLER],
      ["lessonProgress.assignmentId", ASSIGNMENT],
    ]);
  });

  it("returns 401 without a session and runs no query", async () => {
    mocks.currentUser.mockResolvedValue(null);
    const response = await fetchUserLessonProgress(req, ctx(ASSIGNMENT));
    expect(response.status).toBe(401);
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.loggerError).not.toHaveBeenCalled();
  });

  it("returns 500 and logs assignment_progress_fetch_failed for a real database failure", async () => {
    mocks.currentUser.mockResolvedValue({ id: CALLER, role: "STUDENT", schoolId: "school-a" });
    installFailure();
    const response = await fetchUserLessonProgress(req, ctx(ASSIGNMENT));
    expect(response.status).toBe(500);
    expect(mocks.loggerError).toHaveBeenCalledTimes(1);
    expect(mocks.loggerError.mock.calls[0][0]).toBe("assignment_progress_fetch_failed");
  });
});
