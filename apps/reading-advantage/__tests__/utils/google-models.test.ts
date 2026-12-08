/**
 * Reading Vertex model names Red test (vertex_models_20261208, task 1.3).
 *
 * The test asserts the new model names from task 1.2, as changed by the PM.
 * The test fakes createVertex for items 1 to 4(a).
 * Item 4(b) uses the real createVertex with a fake fetch and fake auth.
 * The test uses no network call and no real credential.
 * Items 1, 2 and 4(a) fail at the base commit with the old values.
 * Item 3 guards caller behaviour and passes at the base commit.
 * Item 4(b) passes at the base commit for location global.
 *
 * @jest-environment node
 */

import * as fs from "fs";
import * as path from "path";

jest.mock("@reading-advantage/ai/internal-sdk", () => ({
  createVertex: jest.fn(() => ({ fakeVertexClient: true })),
  createGoogleGenerativeAI: jest.fn(() => ({})),
}));

import {
  googleFlashThinking,
  googleImages,
  googleModel,
  googleModelAudio,
  googleProPrewiew,
} from "@/utils/google";

/** Read the URL text from a fake fetch input value. */
function fetchInputText(input: unknown): string {
  if (typeof input === "string") {
    return input;
  }
  if (input instanceof URL) {
    return input.href;
  }
  if (input instanceof Request) {
    return input.url;
  }
  return String(input);
}

describe("reading Vertex model names (Red)", () => {
  it("googleModel is gemini-3.5-flash", () => {
    expect(googleModel).toBe("gemini-3.5-flash");
  });

  it("googleModelAudio is gemini-3.5-flash-lite", () => {
    expect(googleModelAudio).toBe("gemini-3.5-flash-lite");
  });

  it("googleProPrewiew is gemini-3.5-flash", () => {
    expect(googleProPrewiew).toBe("gemini-3.5-flash");
  });

  it("googleFlashThinking is gemini-3.5-flash", () => {
    expect(googleFlashThinking).toBe("gemini-3.5-flash");
  });

  it("googleImages is gemini-3.1-flash-image", () => {
    expect(googleImages).toBe("gemini-3.1-flash-image");
  });

  it("no exported model name starts with gemini-2.0 or gemini-2.5 or ends with -preview or contains imagen", () => {
    const named: Array<[string, string]> = [
      ["googleModel", googleModel],
      ["googleModelAudio", googleModelAudio],
      ["googleFlashThinking", googleFlashThinking],
      ["googleProPrewiew", googleProPrewiew],
      ["googleImages", googleImages],
    ];
    const offenders = named
      .filter(
        ([, value]) =>
          value.startsWith("gemini-2.0") ||
          value.startsWith("gemini-2.5") ||
          value.endsWith("-preview") ||
          value.includes("imagen")
      )
      .map(([name, value]) => `${name}=${value}`);
    expect(offenders).toEqual([]);
  });
});

describe("reading Vertex model callers keep the shared constants", () => {
  const callers: Array<{ file: string; constant: string }> = [
    { file: "controllers/translation-controller.ts", constant: "googleModel" },
    { file: "utils/generators/evaluate-rating-generator.ts", constant: "googleModel" },
    { file: "utils/generators/topic-generator.ts", constant: "googleModel" },
    { file: "utils/generators/question-generator.ts", constant: "googleModel" },
    { file: "utils/generators/translation-generator.ts", constant: "googleModel" },
    { file: "utils/generators/audio-generator.ts", constant: "googleModelAudio" },
    { file: "utils/generators/word-list-generator.ts", constant: "googleModelAudio" },
    { file: "utils/generators/article-generator.ts", constant: "googleProPrewiew" },
    { file: "utils/generators/stories-chapters-generator.ts", constant: "googleProPrewiew" },
  ];

  for (const caller of callers) {
    it(`${caller.file} imports ${caller.constant} and passes google(${caller.constant}) with no hard-coded gemini- name`, () => {
      const sourcePath = path.join(__dirname, "../../server", caller.file);
      const source = fs.readFileSync(sourcePath, "utf8");
      const importMatch = source.match(
        /import\s*\{([^}]*)\}\s*from\s*["']@\/utils\/google["']/
      );
      expect(importMatch).not.toBeNull();
      const importedNames = (importMatch?.[1] ?? "")
        .split(",")
        .map((name) => name.trim())
        .filter((name) => name.length > 0);
      expect(importedNames).toContain(caller.constant);
      expect(source).toContain(`google(${caller.constant})`);
      expect(source.includes("gemini-")).toBe(false);
    });
  }
});

describe("reading Vertex client uses the global location", () => {
  it("utils/google.ts passes location global to createVertex", () => {
    jest.resetModules();
    const sdk = jest.requireMock("@reading-advantage/ai/internal-sdk") as {
      createVertex: jest.Mock;
    };
    sdk.createVertex.mockClear();
    sdk.createVertex.mockReturnValue({ fakeVertexClient: true });
    require("@/utils/google");
    const calls = sdk.createVertex.mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const options = calls[0][0] as { location?: unknown };
    expect(options.location).toBe("global");
  });

  it("real createVertex with location global builds a global-locations URL", async () => {
    const realSdk = jest.requireActual("@reading-advantage/ai/internal-sdk") as {
      createVertex: (
        options: Record<string, unknown>
      ) => (modelId: string) => unknown;
      generateText: (args: Record<string, unknown>) => Promise<unknown>;
    };
    const seenUrls: string[] = [];
    const fakeFetch = jest.fn(async (input: unknown) => {
      seenUrls.push(fetchInputText(input));
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: { role: "model", parts: [{ text: "ok" }] },
              finishReason: "STOP",
              index: 0,
            },
          ],
          usageMetadata: {
            promptTokenCount: 1,
            candidatesTokenCount: 1,
            totalTokenCount: 2,
          },
          modelVersion: "gemini-3.5-flash",
          responseId: "fake-response-id",
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });
    const fakeAuthClient = {
      getAccessToken: async () => ({ token: "fake-token" }),
    };
    const provider = realSdk.createVertex({
      project: "reading-advantage",
      location: "global",
      fetch: fakeFetch,
      googleAuthOptions: { authClient: fakeAuthClient },
    });
    const model = provider("gemini-3.5-flash");
    try {
      await realSdk.generateText({ model, prompt: "Hello" });
    } catch {
      // The URL assertion below is the test. A parse error still proves the URL.
    }
    expect(seenUrls.length).toBeGreaterThan(0);
    const url = seenUrls[0];
    // The installed SDK builds the v1beta1 path. The test accepts v1 or v1beta1.
    expect(url).toMatch(
      /^https:\/\/aiplatform\.googleapis\.com\/v1(?:beta1)?\/projects\/reading-advantage\/locations\/global\/publishers\/google\/models\//
    );
    expect(url.includes("us-central1")).toBe(false);
  });
});
