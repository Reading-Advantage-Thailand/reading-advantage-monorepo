/**
 * @jest-environment node
 */

var selectQueue: unknown[][];
var returningCounts: number[];
var fromTables: unknown[];
var whereConds: Array<{ table: unknown; cond: unknown }>;
var deleteTables: unknown[];
var updateTables: unknown[];
var setValues: Array<Record<string, unknown>>;
var insertTables: unknown[];
var transactionCalls: number;

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");

  selectQueue = [];
  returningCounts = [];
  fromTables = [];
  whereConds = [];
  deleteTables = [];
  updateTables = [];
  setValues = [];
  insertTables = [];
  transactionCalls = 0;

  const chain: any = {};
  chain.select = jest.fn(() => chain);
  chain.from = jest.fn((table: unknown) => {
    fromTables.push(table);
    chain.lastFrom = table;
    return chain;
  });
  chain.where = jest.fn((cond: unknown) => {
    whereConds.push({ table: chain.lastFrom, cond });
    return chain;
  });
  chain.limit = jest.fn(async () =>
    selectQueue.length > 0 ? selectQueue.shift() : [],
  );
  chain.delete = jest.fn((table: unknown) => {
    deleteTables.push(table);
    chain.lastFrom = table;
    return chain;
  });
  chain.returning = jest.fn(async () => {
    const count = returningCounts.length > 0 ? returningCounts.shift()! : 0;
    return Array.from({ length: count }, (_, index) => ({
      id: `deleted-${index}`,
    }));
  });
  chain.update = jest.fn((table: unknown) => {
    updateTables.push(table);
    chain.lastFrom = table;
    return chain;
  });
  chain.set = jest.fn((values: Record<string, unknown>) => {
    setValues.push(values);
    return chain;
  });
  chain.insert = jest.fn((table: unknown) => {
    insertTables.push(table);
    return chain;
  });
  chain.values = jest.fn(() => chain);
  chain.transaction = jest.fn(
    async (fn: (tx: unknown) => Promise<unknown>) => {
      transactionCalls += 1;
      return fn(chain);
    },
  );
  chain.then = (resolve: (value: unknown) => void) => {
    resolve(selectQueue.length > 0 ? selectQueue.shift() : []);
  };

  return { ...actual, db: chain };
});

import { db } from "@reading-advantage/db";
import {
  aiInsights,
  chapterTrackings,
  gameCompletions,
  gameRankings,
  goalMilestones,
  goalProgressLogs,
  learningGoals,
  lessonRecords,
  storyRecords,
  userActivity,
  userSentenceRecords,
  userWordRecords,
  users,
  xpLogs,
  accounts,
  sessions,
} from "@reading-advantage/db/schema";
import {
  DemoAccountAmbiguousError,
  DemoAccountNotFoundError,
  resetDemoLearner,
} from "@/server/services/demo-refresh-service";

const DEMO_ID = "demo-user-id";
const OTHER_ID = "other-user-id";

function resetState() {
  selectQueue = [[{ id: DEMO_ID }], [{ id: "goal-1" }, { id: "goal-2" }]];
  returningCounts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  fromTables = [];
  whereConds = [];
  deleteTables = [];
  updateTables = [];
  setValues = [];
  insertTables = [];
  transactionCalls = 0;
  jest.clearAllMocks();
}

/**
 * Returns true when the drizzle condition embeds the needle value anywhere.
 * @param cond The drizzle where condition to inspect.
 * @param needle The value that must appear in the condition.
 * @returns True when the needle is found in the condition graph.
 */
function conditionMentions(cond: unknown, needle: string): boolean {
  const seen = new Set<object>();
  const stack: unknown[] = [cond];
  while (stack.length > 0) {
    const value = stack.pop();
    if (value === needle) return true;
    if (value && typeof value === "object") {
      if (seen.has(value as object)) continue;
      seen.add(value as object);
      if (Array.isArray(value)) {
        stack.push(...value);
      } else {
        stack.push(...Object.values(value as Record<string, unknown>));
      }
    }
  }
  return false;
}

describe("resetDemoLearner", () => {
  beforeEach(() => {
    resetState();
  });

  it("deletes only the demo user's rows and resets xp and level fields", async () => {
    const result = await resetDemoLearner(db as any);

    expect(transactionCalls).toBe(1);
    expect(result.userId).toBe(DEMO_ID);
    expect(result.deleted).toEqual({
      user_activity: 1,
      xp_logs: 2,
      user_word_records: 3,
      user_sentence_records: 4,
      lesson_records: 5,
      story_records: 6,
      chapter_trackings: 7,
      game_completions: 8,
      game_rankings: 9,
      ai_insights: 10,
      goal_progress_logs: 11,
      goal_milestones: 12,
      learning_goals: 13,
    });

    expect(deleteTables).toEqual([
      userActivity,
      xpLogs,
      userWordRecords,
      userSentenceRecords,
      lessonRecords,
      storyRecords,
      chapterTrackings,
      gameCompletions,
      gameRankings,
      aiInsights,
      goalProgressLogs,
      goalMilestones,
      learningGoals,
    ]);

    expect(updateTables).toEqual([users]);
    expect(setValues).toHaveLength(1);
    expect(setValues[0]).toMatchObject({ xp: 0, level: 1, cefrLevel: "A1-" });
    expect(setValues[0]).not.toHaveProperty("password");

    expect(insertTables).toHaveLength(0);
  });

  it("scopes every user delete to the demo id and goal deletes to the demo goals", async () => {
    await resetDemoLearner(db as any);

    expect(whereConds.length).toBeGreaterThan(0);
    const [lookup, ...rest] = whereConds;
    expect(lookup.table).toBe(users);
    expect(conditionMentions(lookup.cond, "demo")).toBe(true);
    expect(conditionMentions(lookup.cond, "STUDENT")).toBe(true);

    const userScopedTables: Set<unknown> = new Set([
      userActivity,
      xpLogs,
      userWordRecords,
      userSentenceRecords,
      lessonRecords,
      storyRecords,
      chapterTrackings,
      gameCompletions,
      gameRankings,
      aiInsights,
      learningGoals,
      users,
    ]);
    for (const entry of rest) {
      if (entry.table === goalProgressLogs || entry.table === goalMilestones) {
        expect(
          conditionMentions(entry.cond, "goal-1") ||
            conditionMentions(entry.cond, "goal-2"),
        ).toBe(true);
        expect(conditionMentions(entry.cond, DEMO_ID)).toBe(false);
      } else {
        expect(userScopedTables.has(entry.table)).toBe(true);
        expect(conditionMentions(entry.cond, DEMO_ID)).toBe(true);
        expect(conditionMentions(entry.cond, OTHER_ID)).toBe(false);
      }
    }
  });

  it("never touches the password, accounts, or sessions", async () => {
    await resetDemoLearner(db as any);

    expect(deleteTables).not.toContain(accounts);
    expect(deleteTables).not.toContain(sessions);
    expect(deleteTables).not.toContain(users);
    expect(updateTables).not.toContain(accounts);
    expect(updateTables).not.toContain(sessions);
    for (const values of setValues) {
      expect(values).not.toHaveProperty("password");
    }
    expect(insertTables).toHaveLength(0);
  });

  it("throws not-found and writes nothing when no demo user exists", async () => {
    selectQueue = [[], []];
    returningCounts = [];

    await expect(resetDemoLearner(db as any)).rejects.toBeInstanceOf(
      DemoAccountNotFoundError,
    );
    expect(deleteTables).toHaveLength(0);
    expect(updateTables).toHaveLength(0);
    expect(insertTables).toHaveLength(0);
  });

  it("throws ambiguous and writes nothing when two demo users exist", async () => {
    selectQueue = [[{ id: DEMO_ID }, { id: OTHER_ID }], []];
    returningCounts = [];

    await expect(resetDemoLearner(db as any)).rejects.toBeInstanceOf(
      DemoAccountAmbiguousError,
    );
    expect(deleteTables).toHaveLength(0);
    expect(updateTables).toHaveLength(0);
    expect(insertTables).toHaveLength(0);
  });
});
