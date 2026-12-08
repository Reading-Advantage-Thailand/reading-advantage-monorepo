/**
 * Reading image generation Red tests (vertex_images_20261208, task 1.3).
 *
 * The tests use the real Vertex provider creation code.
 * The tests replace the network fetch with a fake fetch.
 * The tests replace the Google auth client with a fake auth client.
 * No test uses a network call. No test uses a real credential.
 * No test uses a real project. The project value is a fake name.
 *
 * At the base commit the generator calls the old Imagen predict path.
 * The request URL holds the old model name. The body holds no
 * `responseModalities` field. The body holds `personGeneration`.
 * The file write and the upload do not happen for a fake
 * `generateContent` response.
 *
 * @jest-environment node
 */

jest.mock("fs", () => {
  const actual = jest.requireActual("fs") as Record<string, unknown>;
  const writeFileSync = jest.fn();
  return {
    ...actual,
    writeFileSync,
    default: { ...actual, writeFileSync },
  };
});

jest.mock("@/utils/uploadToBucket", () => ({
  __esModule: true,
  default: jest.fn(async () => undefined),
}));

jest.mock("@reading-advantage/ai/internal-sdk", () => {
  const actual = jest.requireActual("@reading-advantage/ai/internal-sdk") as {
    createVertex: (options: Record<string, unknown>) => unknown;
    [key: string]: unknown;
  };
  return {
    ...actual,
    createVertex: (options: Record<string, unknown> = {}) =>
      actual.createVertex({
        ...options,
        project: "fake-project-image-test",
        location: "global",
        fetch: async (input: unknown, init?: unknown) => {
          const impl = (globalThis as Record<string, unknown>)
            .__vertexImageFakeFetch as (
            fetchInput: unknown,
            fetchInit?: unknown
          ) => Promise<Response>;
          if (!impl) {
            throw new Error("The fake fetch is not installed.");
          }
          return impl(input, init);
        },
        googleAuthOptions: {
          authClient: {
            getAccessToken: async () => ({ token: "fake-token" }),
          },
        },
      }),
  };
});

import fs from "fs";
import uploadToBucket from "@/utils/uploadToBucket";
import { IMAGE_URL } from "@/server/constants";
import { generateImage } from "@/server/utils/generators/image-generator";

const PROMPT = "A red fox in a green field, fake test prompt";
const ARTICLE_ID = "article-image-red-1";
const EXPECTED_MODEL = "gemini-3.1-flash-image";
const EXPECTED_PATH_SUFFIX = `models/${EXPECTED_MODEL}:generateContent`;

/** The fake image bytes. The tests do not use a real image file. */
const FAKE_BYTES = Buffer.from("fake-png-bytes-for-image-generator-test");
/** The base64 form of the fake image bytes. */
const FAKE_BASE64 = FAKE_BYTES.toString("base64");

const uploadMock = uploadToBucket as jest.Mock;
const writeFileMock = (fs as unknown as { writeFileSync: jest.Mock })
  .writeFileSync;

interface RecordedCall {
  url: string;
  bodyText: string;
  body: Record<string, unknown> | null;
}

const calls: RecordedCall[] = [];
let fakeFetchMock: jest.Mock | undefined;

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

/** Install a fake fetch that records each call and returns a fresh response. */
function installFakeFetch(makeResponse: () => Response): void {
  calls.length = 0;
  fakeFetchMock = jest.fn(
    async (input: unknown, init?: { body?: unknown }) => {
      const url = fetchInputText(input);
      let bodyText = "";
      if (typeof init?.body === "string") {
        bodyText = init.body;
      } else if (input instanceof Request) {
        bodyText = await input.clone().text();
      } else if (init?.body != null) {
        bodyText = String(init.body);
      }
      let body: Record<string, unknown> | null = null;
      try {
        body = JSON.parse(bodyText) as Record<string, unknown>;
      } catch {
        body = null;
      }
      calls.push({ url, bodyText, body });
      return makeResponse();
    }
  );
  (globalThis as Record<string, unknown>).__vertexImageFakeFetch =
    fakeFetchMock;
}

/** Build a fake `generateContent` response with one inline image part. */
function imageResponse(): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            role: "model",
            parts: [
              {
                inlineData: {
                  mimeType: "image/png",
                  data: FAKE_BASE64,
                },
              },
            ],
          },
          finishReason: "STOP",
          index: 0,
        },
      ],
      usageMetadata: {
        promptTokenCount: 1,
        candidatesTokenCount: 1,
        totalTokenCount: 2,
      },
      modelVersion: EXPECTED_MODEL,
      responseId: "fake-response-id",
    }),
    { status: 200, headers: { "content-type": "application/json" } }
  );
}

/** Build a fake `generateContent` response with a text part only. */
function textOnlyResponse(): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            role: "model",
            parts: [{ text: "Only text. No image part." }],
          },
          finishReason: "STOP",
          index: 0,
        },
      ],
      usageMetadata: {
        promptTokenCount: 1,
        candidatesTokenCount: 1,
        totalTokenCount: 2,
      },
      modelVersion: EXPECTED_MODEL,
      responseId: "fake-response-id",
    }),
    { status: 200, headers: { "content-type": "application/json" } }
  );
}

/** Make retry delays run at once. Return the restore function. */
function speedUpTimers(): () => void {
  const realSetTimeout = globalThis.setTimeout;
  const spy = jest
    .spyOn(globalThis, "setTimeout")
    .mockImplementation(
      ((handler: (...args: unknown[]) => void, ...args: unknown[]) => {
        const rest = args.slice(1);
        return realSetTimeout(handler, 0, ...rest);
      }) as never
    );
  return () => {
    spy.mockRestore();
  };
}

/** Run the generator and keep the request shape for the assertions. */
async function runGenerator(maxRetries: number): Promise<unknown> {
  let thrown: unknown;
  try {
    await generateImage(
      { imageDesc: PROMPT, articleId: ARTICLE_ID },
      maxRetries
    );
  } catch (error) {
    thrown = error;
  }
  return thrown;
}

describe("reading generateImage Gemini request shape (Red)", () => {
  beforeEach(() => {
    writeFileMock.mockClear();
    uploadMock.mockClear();
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    writeFileMock.mockClear();
    uploadMock.mockClear();
    delete (globalThis as Record<string, unknown>).__vertexImageFakeFetch;
  });

  it("posts a generateContent request for gemini-3.1-flash-image with IMAGE modality and 1:1 aspect ratio and no personGeneration", async () => {
    installFakeFetch(imageResponse);

    await runGenerator(1);

    expect(fakeFetchMock).toHaveBeenCalledTimes(1);
    expect(calls.length).toBeGreaterThan(0);
    const call = calls[0];
    expect(call.url.startsWith("https://aiplatform.googleapis.com/")).toBe(
      true
    );
    expect(call.url).toContain(
      `/locations/global/publishers/google/${EXPECTED_PATH_SUFFIX}`
    );
    expect(call.url.includes("us-central1")).toBe(false);
    const generationConfig = call.body?.generationConfig as
      | Record<string, unknown>
      | undefined;
    expect(Array.isArray(generationConfig?.responseModalities)).toBe(true);
    expect(generationConfig?.responseModalities).toContain("IMAGE");
    const imageConfig = generationConfig?.imageConfig as
      | Record<string, unknown>
      | undefined;
    expect(imageConfig?.aspectRatio).toBe("1:1");
    expect(call.bodyText.includes("personGeneration")).toBe(false);
    expect(call.bodyText).toContain(PROMPT);
  });

  it("writes the decoded image bytes to data/images/<articleId>.png and uploads to <IMAGE_URL>/<articleId>.png", async () => {
    installFakeFetch(imageResponse);

    await runGenerator(1);

    const expectedLocalPath = `${process.cwd()}/data/images/${ARTICLE_ID}.png`;
    expect(writeFileMock).toHaveBeenCalledTimes(1);
    const writeArgs = writeFileMock.mock.calls[0] as unknown[] | undefined;
    expect(writeArgs?.[0]).toBe(expectedLocalPath);
    const written = Buffer.from(writeArgs?.[1] as Uint8Array);
    expect(written.equals(FAKE_BYTES)).toBe(true);
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(uploadMock).toHaveBeenCalledWith(
      expectedLocalPath,
      `${IMAGE_URL}/${ARTICLE_ID}.png`
    );
  });

  it("rejects after maxRetries calls when the response holds no image file", async () => {
    installFakeFetch(textOnlyResponse);
    const restoreTimers = speedUpTimers();
    let thrown: unknown;
    try {
      thrown = await runGenerator(2);
    } finally {
      restoreTimers();
    }

    expect(thrown).toBeInstanceOf(Error);
    expect(
      (thrown as Error).message.startsWith("Failed to generate image after")
    ).toBe(true);
    expect(fakeFetchMock).toHaveBeenCalledTimes(2);
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.url).toContain(
        `/locations/global/publishers/google/${EXPECTED_PATH_SUFFIX}`
      );
      expect(call.url.includes("us-central1")).toBe(false);
    }
    expect(writeFileMock).not.toHaveBeenCalled();
    expect(uploadMock).not.toHaveBeenCalled();
  });
});
