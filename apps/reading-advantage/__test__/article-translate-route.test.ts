/** @jest-environment node */
import { NextRequest } from "next/server";

const mockGetCurrentUser = jest.fn();
const mockSelect = jest.fn();
const mockUpdateSet = jest.fn();
const mockTranslate = jest.fn();

jest.mock("@/lib/session", () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

jest.mock("@reading-advantage/db", () => ({
  ...jest.requireActual("@reading-advantage/db"),
  db: {
    select: () => ({
      from: () => ({ where: () => ({ limit: () => mockSelect() }) }),
    }),
    update: () => ({
      set: (values: unknown) => ({ where: async () => mockUpdateSet(values) }),
    }),
  },
}));

jest.mock("@google-cloud/translate/build/src/v2", () => ({
  Translate: jest.fn(() => ({ translate: mockTranslate })),
}));

jest.mock("@/utils/openai", () => ({
  openai: jest.fn(),
  openaiModel: "mock-model",
}));

jest.mock("@reading-advantage/ai/internal-sdk", () => ({
  generateObject: jest.fn(),
}));

import { POST } from "@/app/api/v1/articles/[article_id]/translate/route";

function callRoute() {
  return POST(
    new NextRequest("http://localhost.test/api/v1/articles/article-1/translate", {
      method: "POST",
      body: JSON.stringify({ targetLanguage: "th" }),
    }),
    { params: Promise.resolve({ article_id: "article-1" }) },
  );
}

describe("POST /api/v1/articles/[article_id]/translate", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSelect.mockResolvedValue([
      { id: "article-1", summary: "Summary.", translatedSummary: null },
    ]);
    mockTranslate.mockResolvedValue(["แปลแล้ว"]);
  });

  it("requires a signed-in session", async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const res = await callRoute();

    expect(res.status).toBe(403);
    expect(mockTranslate).not.toHaveBeenCalled();
    expect(mockSelect).not.toHaveBeenCalled();
    expect(mockUpdateSet).not.toHaveBeenCalled();
  });

  it("translates and stores the summary for a signed-in user", async () => {
    mockGetCurrentUser.mockResolvedValue({ id: "user-1", role: "STUDENT" });

    const res = await callRoute();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      message: "translation successful",
      translated_sentences: ["แปลแล้ว"],
    });
    expect(mockUpdateSet).toHaveBeenCalledWith({
      translatedSummary: { th: ["แปลแล้ว"] },
    });
  });
});
