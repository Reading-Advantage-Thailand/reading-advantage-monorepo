/** @jest-environment node */
import { NextRequest } from "next/server";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

jest.mock("@reading-advantage/db", () => {
  const helpers =
    require("./helpers/stateful-db") as typeof import("./helpers/stateful-db");
  const actual = jest.requireActual("@reading-advantage/db");
  return { ...actual, db: helpers.installStatefulDb() };
});

jest.mock("@reading-advantage/auth", () => {
  const helpers =
    require("./helpers/rate-bucket") as typeof import("./helpers/rate-bucket");
  return helpers.installFaithfulRateLimit();
});

jest.mock("@/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

import {
  saveClozeTestResults,
  saveSentenceOrderingResults,
  saveWordOrderingResults,
} from "@/server/controllers/flashcard-controller";
import {
  dbRows,
  resetStatefulDb,
  seedRow,
} from "./helpers/stateful-db";
import { resetRateBuckets } from "./helpers/rate-bucket";

const WORD_ID = "123e4567-e89b-42d3-a456-426614174050";
const SENTENCE_ID = "123e4567-e89b-42d3-a456-426614174051";
const FOREIGN_SENTENCE_ID = "123e4567-e89b-42d3-a456-426614174052";
const SCHOOL_ID = "123e4567-e89b-42d3-a456-426614174059";

function reqWith(userId: string, body: object): ExtendedNextRequest {
  const req = new NextRequest("http://localhost.test/api/v1/flashcard/save", {
    method: "POST",
    body: JSON.stringify(body),
  }) as ExtendedNextRequest;
  req.session = {
    user: { id: userId, role: "STUDENT", school_id: SCHOOL_ID },
  } as never;
  return req;
}

function completion(results: Array<Record<string, unknown>>) {
  return {
    results,
    totalQuestions: results.length,
    timeTaken: 1000,
    difficulty: "medium",
  };
}

function sentenceSeed(id: string, userId: string) {
  return {
    id,
    userId,
    sentence: "The cat sat.",
    translation: { th: "แมวนั่ง" },
    sn: 1,
    timepoint: 0,
    endTimepoint: 1,
    due: new Date("2026-01-01T00:00:00Z"),
    elapsedDays: 1,
    lapses: 0,
    reps: 2,
    scheduledDays: 3,
    stability: 2,
    difficulty: 3,
    state: 2,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  resetStatefulDb();
  resetRateBuckets();
});

function seedUser(userId: string): void {
  seedRow("users", { id: userId, xp: 0, level: 1, cefrLevel: "A1-", schoolId: SCHOOL_ID });
}

describe("C7 flashcard family", () => {
  test("sentence ordering rejects a word-family target with 400 and 0 XP", async () => {
    const userId = "u-c7-ordering-word";
    seedUser(userId);
    seedRow("user_word_records", { id: WORD_ID, userId, word: { vocabulary: "cat", definition: "a cat" } });
    const res = (await saveSentenceOrderingResults(
      reqWith(userId, completion([{ wordId: WORD_ID, correct: true }])),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
    expect(dbRows("user_activity")).toHaveLength(0);
    expect(dbRows("users")).toEqual([expect.objectContaining({ id: userId, xp: 0 })]);
  });

  test("word ordering rejects a word-family target with 400 and 0 XP", async () => {
    const userId = "u-c7-wordordering-word";
    seedUser(userId);
    seedRow("user_word_records", { id: WORD_ID, userId, word: { vocabulary: "cat", definition: "a cat" } });
    const res = (await saveWordOrderingResults(
      reqWith(userId, completion([{ wordId: WORD_ID, correct: true }])),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("cloze rejects a word-family target with 400 and 0 XP", async () => {
    const userId = "u-c7-cloze-word";
    seedUser(userId);
    seedRow("user_word_records", { id: WORD_ID, userId, word: { vocabulary: "cat", definition: "a cat" } });
    const res = (await saveClozeTestResults(
      reqWith(userId, completion([{ wordId: WORD_ID, correct: true }])),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("a foreign sentence target earns 400 and 0 XP", async () => {
    const userId = "u-c7-foreign";
    const otherId = "u-c7-other";
    seedUser(userId);
    seedUser(otherId);
    seedRow("user_sentence_records", sentenceSeed(FOREIGN_SENTENCE_ID, otherId));
    const res = (await saveSentenceOrderingResults(
      reqWith(userId, completion([{ sentenceId: FOREIGN_SENTENCE_ID, correct: true }])),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
    expect(dbRows("xp_logs")).toHaveLength(0);
    expect(dbRows("user_activity")).toHaveLength(0);
    expect(dbRows("users")).toEqual([
      expect.objectContaining({ id: userId, xp: 0 }),
      expect.objectContaining({ id: otherId, xp: 0 }),
    ]);
    expect(dbRows("user_sentence_records")).toEqual([
      expect.objectContaining({ id: FOREIGN_SENTENCE_ID, userId: otherId, reps: 2 }),
    ]);
  });

  test("a non-UUID sentence id returns 400 and never 500", async () => {
    const userId = "u-c7-badshape";
    seedUser(userId);
    const res = (await saveSentenceOrderingResults(
      reqWith(userId, completion([{ sentenceId: "not-a-uuid", correct: true }])),
    )) as unknown as Response;
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.xpEarned ?? 0).toBe(0);
  });

  test("a valid sentence card pays once and records a review", async () => {
    const userId = "u-c7-valid";
    seedUser(userId);
    seedRow("user_sentence_records", sentenceSeed(SENTENCE_ID, userId));
    const first = (await saveSentenceOrderingResults(
      reqWith(userId, completion([{ sentenceId: SENTENCE_ID, correct: true }])),
    )) as unknown as Response;
    expect(first.status).toBe(200);
    const firstBody = await first.json();
    expect(firstBody.xpEarned).toBe(5);
    const [record] = dbRows("user_sentence_records").filter((row) => row.id === SENTENCE_ID);
    expect(record.reps).toBe(3);
    const second = (await saveSentenceOrderingResults(
      reqWith(userId, completion([{ sentenceId: SENTENCE_ID, correct: true }])),
    )) as unknown as Response;
    expect(second.status).toBe(200);
    const secondBody = await second.json();
    expect(secondBody.duplicate).toBe(true);
    expect(secondBody.xpEarned ?? -1).toBe(0);
  });
});
