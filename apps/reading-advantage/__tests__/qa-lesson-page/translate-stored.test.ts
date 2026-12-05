/** @jest-environment node */
import { NextRequest } from "next/server";

const selectQueue: unknown[][] = [];

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  function chain(rows: unknown[]) {
    const c: Record<string, jest.Mock> = {};
    c.from = jest.fn(() => c);
    c.where = jest.fn(() => c);
    c.limit = jest.fn(async () => rows);
    return c;
  }
  return {
    ...actual,
    db: {
      select: jest.fn(() => chain(selectQueue.shift() ?? [])),
      update: jest.fn(() => ({
        set: jest.fn(() => ({
          where: jest.fn(async () => []),
        })),
      })),
    },
  };
});

jest.mock("@/utils/google", () => ({
  google: jest.fn(),
  googleModel: "mock-model",
}));

jest.mock("@/utils/openai", () => ({
  openai: jest.fn(),
  openaiModel: "mock-model",
}));

jest.mock("@google-cloud/translate/build/src/v2", () => ({
  Translate: jest.fn().mockImplementation(() => ({
    translate: jest.fn().mockResolvedValue([["แปลแล้ว"]]),
  })),
}));

jest.mock("@reading-advantage/ai/internal-sdk", () => ({
  generateObject: jest.fn().mockRejectedValue(new Error("no generation in Red")),
}));

import { translate } from "@/server/controllers/translation-controller";

function req(body: object) {
  return new NextRequest("http://localhost.test/api/v1/assistant/translate/article-1", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function ctx(articleId: string) {
  return { params: Promise.resolve({ article_id: articleId }) };
}

describe("qa-lesson-page stored translation and unavailable shape (Red)", () => {
  beforeEach(() => {
    selectQueue.length = 0;
    jest.clearAllMocks();
  });

  it("returns the stored Thai passage without a new translation call", async () => {
    const stored = { th: ["ประโยคหนึ่ง"], en: ["Sentence one."] };
    selectQueue.push([
      {
        id: "article-1",
        summary: "Summary.",
        translatedSummary: null,
        passage: "Sentence one.",
        translatedPassage: stored,
        sentences: [{ sentences: "Sentence one." }],
      },
    ]);
    const res = await translate(
      req({ type: "passage", targetLanguage: "th" }),
      ctx("article-1"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.translated_sentences).toEqual(["ประโยคหนึ่ง"]);
  });

  it("returns the defined 200 unavailable shape when no sentence exists", async () => {
    selectQueue.push([
      {
        id: "article-2",
        summary: null,
        translatedSummary: null,
        passage: "",
        translatedPassage: null,
        sentences: [],
      },
    ]);
    const res = await translate(
      req({ type: "passage", targetLanguage: "th" }),
      ctx("article-2"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.translated_sentences).toEqual([]);
  });
});
