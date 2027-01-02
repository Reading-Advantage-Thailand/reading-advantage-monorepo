// @vitest-environment node
/** FR-1: getUserLessonProgress returns the first-step default before the first save. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ currentUser: vi.fn() }));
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
  count: (col: unknown) => ({ op: "count", col }),
}));

import { getUserLessonProgress } from "../assignmentModel";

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
 * It records every bound equality pair so a test can assert the exact userId/assignmentId params.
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

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.select.mockReset();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("getUserLessonProgress (FR-1)", () => {
  it("returns a saved progress row unchanged", async () => {
    const bound = installFixture([callerRow]);
    const result = await getUserLessonProgress(CALLER, ASSIGNMENT);
    expect(result).toEqual(callerRow);
    expect(bound).toEqual([
      ["lessonProgress.userId", CALLER],
      ["lessonProgress.assignmentId", ASSIGNMENT],
    ]);
    expect(consoleError).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("returns the empty first-step progress when no row exists", async () => {
    const bound = installFixture([otherRow]);
    const result = await getUserLessonProgress(CALLER, ASSIGNMENT);
    expect(result).toEqual({ progress: 0, timeSpent: 0, isCompleted: false });
    expect(bound).toEqual([
      ["lessonProgress.userId", CALLER],
      ["lessonProgress.assignmentId", ASSIGNMENT],
    ]);
    expect(consoleError).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("returns only the caller's row when another student has a row for the same assignment", async () => {
    const bound = installFixture([callerRow, otherRow]);
    const result = await getUserLessonProgress(CALLER, ASSIGNMENT);
    expect(result).toEqual(callerRow);
    expect(result).not.toEqual(otherRow);
    expect(bound).toEqual([
      ["lessonProgress.userId", CALLER],
      ["lessonProgress.assignmentId", ASSIGNMENT],
    ]);
  });
});
