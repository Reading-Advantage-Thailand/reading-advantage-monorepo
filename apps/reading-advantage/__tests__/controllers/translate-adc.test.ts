/** @jest-environment node */
import { NextRequest } from "next/server";

const mockTranslate = jest.fn();
const mockSelect = jest.fn();
const mockUpdateSet = jest.fn();

jest.mock("@google-cloud/translate/build/src/v2", () => ({
  Translate: jest.fn(() => ({ translate: mockTranslate })),
}));

jest.mock("@reading-advantage/db", () => ({
  ...jest.requireActual("@reading-advantage/db"),
  db: {
    select: () => ({
      from: () => ({
        where: () => ({ limit: () => mockSelect() }),
      }),
    }),
    update: () => ({
      set: (values: unknown) => ({ where: async () => mockUpdateSet(values) }),
    }),
  },
}));

jest.mock("@/utils/openai", () => ({
  openai: jest.fn(),
  openaiModel: "mock-model",
}));

jest.mock("@/utils/google", () => ({
  google: jest.fn(),
  googleModel: "mock-model",
}));

jest.mock("@reading-advantage/ai/internal-sdk", () => ({
  generateObject: jest.fn(),
}));

import { Translate } from "@google-cloud/translate/build/src/v2";
import { translateForPrint } from "@/server/controllers/translation-controller";
import { translateArticleSummary } from "@/server/controllers/article-controller";

const translateCtor = Translate as unknown as jest.Mock;

describe("Reading Translate clients use Application Default Credentials", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTranslate.mockImplementation(async (input: unknown) =>
      Array.isArray(input) ? [["แปลแล้ว"]] : ["แปลแล้ว"],
    );
    mockSelect.mockResolvedValue([
      {
        id: "article-1",
        summary: "Sentence one.",
        translatedSummary: null,
      },
    ]);
  });

  it("translateForPrint constructs Translate without an API key", async () => {
    const res = await translateForPrint(
      new NextRequest("http://localhost.test/api/v1/assistant/translate/print", {
        method: "POST",
        body: JSON.stringify({
          passage: "Sentence one.",
          targetLanguage: "th",
        }),
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      message: "translation successful",
      translated_sentences: ["แปลแล้ว"],
    });
    expect(translateCtor).toHaveBeenCalledTimes(1);
    const options = (translateCtor.mock.calls[0][0] ?? {}) as Record<
      string,
      unknown
    >;
    expect(options).not.toHaveProperty("key");
    expect(options).not.toHaveProperty("keyFilename");
    expect(options).not.toHaveProperty("credentials");
  });

  it("article translation constructs Translate without an API key or key file", async () => {
    const res = await translateArticleSummary(
      new NextRequest("http://localhost.test/api/v1/articles/article-1/translate", {
        method: "POST",
        body: JSON.stringify({ targetLanguage: "th" }),
      }),
      { params: Promise.resolve({ article_id: "article-1" }) },
    );

    expect(res.status).toBe(200);
    expect(translateCtor).toHaveBeenCalledTimes(1);
    const options = (translateCtor.mock.calls[0][0] ?? {}) as Record<
      string,
      unknown
    >;
    expect(options).not.toHaveProperty("key");
    expect(options).not.toHaveProperty("keyFilename");
    expect(options).not.toHaveProperty("credentials");
  });
});
