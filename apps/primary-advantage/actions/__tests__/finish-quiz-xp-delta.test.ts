// @vitest-environment node
/** FR-2: finishQuiz and awardQuestionXp report the XP delta that the transaction actually added. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  currentUser: vi.fn(),
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(),
  enqueue: vi.fn(),
  grantGp: vi.fn(),
  isQuizXpPaid: vi.fn(),
  lockLessonStudent: vi.fn(),
}));

const tables = vi.hoisted(() => ({
  users: undefined as unknown,
  userActivity: undefined as unknown,
  xpLogs: undefined as unknown,
  articleActivityLogs: undefined as unknown,
}));

vi.mock("@/lib/session", () => ({ currentUser: mocks.currentUser, getCurrentUser: mocks.currentUser }));
vi.mock("@/lib/primary-evidence-queue", () => ({ enqueuePrimaryEvidenceJob: mocks.enqueue }));
vi.mock("@reading-advantage/db", async () => {
  const orm = await vi.importActual<typeof import("drizzle-orm")>("drizzle-orm");
  const pg = await vi.importActual<typeof import("drizzle-orm/pg-core")>("drizzle-orm/pg-core");
  const users = pg.pgTable("users", {
    id: pg.text("id"),
    xp: pg.integer("xp"),
  });
  const userActivity = pg.pgTable("user_activity", {
    id: pg.text("id"),
    userId: pg.text("user_id"),
    activityType: pg.text("activity_type"),
    targetId: pg.text("target_id"),
    completed: pg.boolean("completed"),
  });
  const xpLogs = pg.pgTable("xp_logs", {
    id: pg.text("id"),
    userId: pg.text("user_id"),
    xpEarned: pg.integer("xp_earned"),
    activityId: pg.text("activity_id"),
    activityType: pg.text("activity_type"),
  });
  const articleActivityLogs = pg.pgTable("article_activity_logs", {
    id: pg.text("id"),
    articleId: pg.text("article_id"),
    userId: pg.text("user_id"),
  });
  const multipleChoiceQuestions = pg.pgTable("multiple_choice_questions", {
    question: pg.text("question"),
    answer: pg.text("answer"),
    options: pg.jsonb("options"),
    correctAnswer: pg.integer("correct_answer"),
    articleId: pg.text("article_id"),
  });
  tables.users = users;
  tables.userActivity = userActivity;
  tables.xpLogs = xpLogs;
  tables.articleActivityLogs = articleActivityLogs;
  return {
    db: { select: mocks.select, insert: mocks.insert, update: mocks.update, transaction: mocks.transaction },
    users,
    userActivity,
    xpLogs,
    articleActivityLogs,
    multipleChoiceQuestions,
    eq: orm.eq,
    and: orm.and,
    or: orm.or,
    isNull: orm.isNull,
    sql: orm.sql,
  };
});
vi.mock("@reading-advantage/domain/primary-avatar", () => ({ grantGpForXp: mocks.grantGp }));
vi.mock("@reading-advantage/domain/primary-lesson-attempts", () => ({
  isQuizXpPaid: mocks.isQuizXpPaid,
  lockLessonStudent: mocks.lockLessonStudent,
}));
vi.mock("@/server/utils/assistant", () => ({ getLaqFeedback: vi.fn(), getSaqFeedback: vi.fn() }));

import { finishQuiz } from "../question";
import { awardQuestionXp, type QuestionXpTx } from "@/server/xp/award-question-xp";
import { resolveQuestionXpAward, XP_PER_CORRECT_MC_ANSWER } from "@/lib/authorization";
import { ActivityType } from "@/types/enum";
import { createTestDb, type TestDb } from "@/server/models/__tests__/helpers/testDb";

const { articleActivityLogs, userActivity, users, xpLogs } = tables;

const ARTICLE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ROW = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const REOPENED = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const SCHOOL = "55555555-5555-4555-8555-555555555555";

type InsertRecord = { table: unknown; row: Record<string, unknown> };
type UpdateRecord = { table: unknown; set: Record<string, unknown> };

const state = {
  activityRows: [] as Array<{ id: string }>,
  xpLogRows: [] as Array<{ id: string }>,
  inserts: [] as InsertRecord[],
  updates: [] as UpdateRecord[],
};

/**
 * Builds a chainable Drizzle stub resolving to a value, matching xp-minting.test.ts.
 * @param value The awaited value.
 * @returns The chainable stub.
 */
function chain<T>(value: T) {
  const stub: Record<string, (...args: unknown[]) => unknown> = {};
  for (const method of ["from", "where", "limit", "values", "set", "returning", "onConflictDoUpdate", "onConflictDoNothing"]) stub[method] = () => stub;
  (stub as Record<string, unknown>).then = (resolve: (value: T) => unknown) => Promise.resolve(value).then(resolve);
  return stub;
}

/** The stored answer key for five multiple-choice questions. */
function fiveKeyRows() {
  return Array.from({ length: 5 }, (_, i) => ({
    question: `Question ${i + 1}`,
    answer: "A",
    options: ["A", "B"],
    correctAnswer: 0,
  }));
}

/** Five correct responses, one per question, as the component submits them. */
function fiveCorrectResponses() {
  return Array.from({ length: 5 }, (_, i) => ({ question: `Question ${i + 1}`, answer: "A" }));
}

/**
 * Primes the fake db, transaction, session, and mocks for one finishQuiz or awardQuestionXp call.
 * @param options The activity upsert rows, the XP log rows, and the paid-attempt answer.
 */
function setupFinish(options: { activityRows?: Array<{ id: string }>; xpLogRows?: Array<{ id: string }>; isPaid?: boolean } = {}) {
  state.activityRows = options.activityRows ?? [{ id: ROW }];
  state.xpLogRows = options.xpLogRows ?? [{ id: "log-1" }];
  state.inserts = [];
  state.updates = [];

  mocks.currentUser.mockReset();
  mocks.currentUser.mockResolvedValue({ id: "student-1", role: "STUDENT", schoolId: SCHOOL });

  mocks.select.mockReset();
  mocks.select.mockReturnValue(chain([]));
  mocks.select.mockReturnValueOnce(chain(fiveKeyRows()));

  mocks.insert.mockReset();
  mocks.insert.mockImplementation((table: unknown) => ({
    values: (row: Record<string, unknown>) => {
      state.inserts.push({ table, row });
      if (table === userActivity) return chain(state.activityRows);
      if (table === xpLogs) return chain(state.xpLogRows);
      return chain([]);
    },
  }));

  mocks.update.mockReset();
  mocks.update.mockImplementation((table: unknown) => ({
    set: (values: Record<string, unknown>) => {
      state.updates.push({ table, set: values });
      return chain(table === users ? [{ xp: 15 }] : []);
    },
  }));

  mocks.transaction.mockReset();
  mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({ select: mocks.select, insert: mocks.insert, update: mocks.update }),
  );

  mocks.enqueue.mockReset();
  mocks.enqueue.mockResolvedValue(true);
  mocks.grantGp.mockReset();
  mocks.grantGp.mockResolvedValue(0);

  mocks.isQuizXpPaid.mockReset();
  mocks.isQuizXpPaid.mockResolvedValue(options.isPaid ?? false);
  mocks.lockLessonStudent.mockReset();
  mocks.lockLessonStudent.mockResolvedValue({ id: "student-1" });
}

/** Calls the real finishQuiz for five correct multiple-choice answers. */
function finishFiveCorrect() {
  return finishQuiz(
    ARTICLE,
    { responses: fiveCorrectResponses() as unknown as string[], score: 5, timer: 30 },
    ActivityType.MC_QUESTION,
  );
}

/** The fake transaction handed to awardQuestionXp. */
function txForAward() {
  return { select: mocks.select, insert: mocks.insert, update: mocks.update } as unknown as QuestionXpTx;
}

/** The awardQuestionXp input with a server-side award of 5. */
const awardInput = {
  userId: "student-1",
  schoolId: SCHOOL,
  activityType: ActivityType.MC_QUESTION,
  targetId: ARTICLE,
  details: {},
  xpEarned: 5,
};

type CompiledSql = Parameters<TestDb["db"]["dialect"]["sqlToQuery"]>[0];

let h: TestDb;

beforeAll(async () => {
  h = await createTestDb();
}, 60_000);

afterAll(async () => {
  await h.close();
});

/** Compiles the SQL XP increment statement from one users update. */
function compileXpIncrement(set: Record<string, unknown>) {
  return h.db.dialect.sqlToQuery(set.xp as CompiledSql);
}

beforeEach(() => {
  vi.clearAllMocks();
  state.activityRows = [];
  state.xpLogRows = [];
  state.inserts = [];
  state.updates = [];
  mocks.select.mockReset();
  mocks.insert.mockReset();
  mocks.update.mockReset();
  mocks.transaction.mockReset();
  mocks.currentUser.mockReset();
  mocks.enqueue.mockReset();
  mocks.grantGp.mockReset();
  mocks.isQuizXpPaid.mockReset();
  mocks.lockLessonStudent.mockReset();
});

describe("finishQuiz xpDelta (FR-2)", () => {
  it("first finish with five correct answers writes xpEarned 5 and returns xpDelta 5", async () => {
    setupFinish();
    const result = await finishFiveCorrect();

    const xpInserts = state.inserts.filter((entry) => entry.table === xpLogs);
    expect(xpInserts).toHaveLength(1);
    expect(xpInserts[0].row).toMatchObject({
      userId: "student-1",
      xpEarned: 5,
      activityId: ROW,
      activityType: ActivityType.MC_QUESTION,
    });

    const xpUpdates = state.updates.filter((entry) => entry.table === users && "xp" in entry.set);
    expect(xpUpdates).toHaveLength(1);
    const increment = compileXpIncrement(xpUpdates[0].set);
    expect(increment.sql).toBe('"users"."xp" + $1');
    expect(increment.params).toEqual([5]);

    expect(result).toEqual({ success: true, xpDelta: 5 });
    expect(mocks.enqueue).toHaveBeenCalledWith({ sourceTable: "user_activity", rowId: ROW }, SCHOOL);
  });

  it("duplicate finish on an already complete row returns xpDelta 0 with no writes", async () => {
    setupFinish({ activityRows: [] });
    const result = await finishFiveCorrect();

    expect(result).toEqual({ success: true, xpDelta: 0 });
    expect(state.inserts.filter((entry) => entry.table === xpLogs)).toHaveLength(0);
    expect(state.updates.filter((entry) => entry.table === users)).toHaveLength(0);
    expect(state.inserts.filter((entry) => entry.table === articleActivityLogs)).toHaveLength(0);
    expect(mocks.grantGp).not.toHaveBeenCalled();
    expect(mocks.enqueue).not.toHaveBeenCalled();
  });

  it("retake then resubmit returns xpDelta 0 when the moved XP log conflicts", async () => {
    // retakeQuiz reopens the row under a new id and moves its XP log; the resubmit insert conflicts.
    setupFinish({ activityRows: [{ id: REOPENED }], xpLogRows: [], isPaid: false });
    const result = await finishFiveCorrect();

    expect(result).toEqual({ success: true, xpDelta: 0 });
    const xpInserts = state.inserts.filter((entry) => entry.table === xpLogs);
    expect(xpInserts).toHaveLength(1);
    expect(xpInserts[0].row).toMatchObject({ activityId: REOPENED, xpEarned: 5 });
    expect(state.updates.filter((entry) => entry.table === users)).toHaveLength(0);
    expect(mocks.grantGp).not.toHaveBeenCalled();
  });

  it("start again then resubmit returns xpDelta 0 when the attempt already paid the quiz", async () => {
    setupFinish({ isPaid: true });
    const result = await finishFiveCorrect();

    expect(result).toEqual({ success: true, xpDelta: 0 });
    expect(mocks.isQuizXpPaid).toHaveBeenCalledWith(expect.anything(), {
      schoolId: SCHOOL,
      studentId: "student-1",
      articleId: ARTICLE,
      activityType: ActivityType.MC_QUESTION,
    });
    expect(state.inserts.filter((entry) => entry.table === xpLogs)).toHaveLength(0);
    expect(state.updates.filter((entry) => entry.table === users)).toHaveLength(0);
    expect(mocks.grantGp).not.toHaveBeenCalled();
  });

  it("teacher teach again then finish returns the fresh award as xpDelta", async () => {
    // After teach again the domain paid-quiz query counts only attempts after the last teach again.
    setupFinish({ isPaid: false });
    const result = await finishFiveCorrect();

    expect(result).toEqual({ success: true, xpDelta: 5 });
    const xpInserts = state.inserts.filter((entry) => entry.table === xpLogs);
    expect(xpInserts).toHaveLength(1);
    expect(xpInserts[0].row).toMatchObject({ xpEarned: 5, activityId: ROW });
    const xpUpdates = state.updates.filter((entry) => entry.table === users && "xp" in entry.set);
    expect(xpUpdates).toHaveLength(1);
    expect(compileXpIncrement(xpUpdates[0].set).params).toEqual([5]);
  });

  it("preview finish returns the preview refusal with no xpDelta and writes nothing", async () => {
    mocks.currentUser.mockResolvedValue({ id: "teacher-1", role: "TEACHER", schoolId: SCHOOL });
    const result = await finishQuiz(
      ARTICLE,
      { responses: fiveCorrectResponses() as unknown as string[], score: 5, timer: 3 },
      ActivityType.MC_QUESTION,
    );

    expect(result).toEqual({ status: "preview" });
    expect(result).not.toHaveProperty("xpDelta");
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(state.inserts).toHaveLength(0);
    expect(state.updates).toHaveLength(0);
  });

  it("keeps the MC award rule and the SQL XP increment unchanged", async () => {
    const correct = fiveCorrectResponses().map((response) => ({ ...response, isCorrect: response.answer }));
    expect(resolveQuestionXpAward(ActivityType.MC_QUESTION, { responses: correct })).toBe(5);
    expect(XP_PER_CORRECT_MC_ANSWER).toBe(1);

    setupFinish();
    await finishFiveCorrect();
    const xpUpdates = state.updates.filter((entry) => entry.table === users && "xp" in entry.set);
    expect(xpUpdates).toHaveLength(1);
    const increment = compileXpIncrement(xpUpdates[0].set);
    expect(increment.sql).toBe('"users"."xp" + $1');
    expect(increment.params).toEqual([5]);
  });
});

describe("awardQuestionXp branch delta (FR-2)", () => {
  it("paying branch returns the xpEarned it wrote", async () => {
    setupFinish();
    const result = await awardQuestionXp(txForAward(), awardInput);
    expect(result).toEqual({ status: "saved", activityId: ROW, xpDelta: 5 });
    expect(state.inserts.filter((entry) => entry.table === xpLogs)[0].row).toMatchObject({ xpEarned: 5 });
  });

  it("paid attempt branch returns xpDelta 0", async () => {
    setupFinish({ isPaid: true });
    const result = await awardQuestionXp(txForAward(), awardInput);
    expect(result).toEqual({ status: "saved", activityId: ROW, xpDelta: 0 });
    expect(state.inserts.filter((entry) => entry.table === xpLogs)).toHaveLength(0);
    expect(state.updates.filter((entry) => entry.table === users)).toHaveLength(0);
  });

  it("existing XP log branch returns xpDelta 0", async () => {
    setupFinish({ xpLogRows: [] });
    const result = await awardQuestionXp(txForAward(), awardInput);
    expect(result).toEqual({ status: "saved", activityId: ROW, xpDelta: 0 });
    expect(state.inserts.filter((entry) => entry.table === xpLogs)).toHaveLength(1);
    expect(state.updates.filter((entry) => entry.table === users)).toHaveLength(0);
  });

  it("already complete branch returns xpDelta 0", async () => {
    setupFinish({ activityRows: [] });
    const result = await awardQuestionXp(txForAward(), awardInput);
    expect(result).toEqual({ status: "already-complete", xpDelta: 0 });
    expect(state.inserts.filter((entry) => entry.table === xpLogs)).toHaveLength(0);
    expect(state.updates.filter((entry) => entry.table === users)).toHaveLength(0);
  });

  it("missing student returns null", async () => {
    setupFinish();
    mocks.lockLessonStudent.mockResolvedValue(undefined);
    expect(await awardQuestionXp(txForAward(), awardInput)).toBeNull();
    expect(state.inserts).toHaveLength(0);
  });
});
