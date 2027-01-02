/** @jest-environment node */
var mockSynthesizeSpeech: jest.Mock;

jest.mock("@/utils/speech", () => ({
  synthesizeSpeech: (...args: unknown[]) => mockSynthesizeSpeech(...args),
}));

jest.mock("fs", () => {
  const actual = jest.requireActual("fs") as Record<string, unknown>;
  const writeFileSync = jest.fn();
  const unlinkSync = jest.fn();
  return {
    ...actual,
    writeFileSync,
    unlinkSync,
    default: { ...actual, writeFileSync, unlinkSync },
  };
});

jest.mock("@/utils/uploadToBucket", () => ({
  __esModule: true,
  default: jest.fn(async () => undefined),
}));

jest.mock("@reading-advantage/db", () => ({
  db: {
    update: jest.fn(() => ({
      set: jest.fn(() => ({
        where: jest.fn(async () => []),
      })),
    })),
  },
  eq: jest.fn(() => ({})),
}));

jest.mock("@reading-advantage/db/schema", () => ({
  articles: { id: "id" },
}));

jest.mock("@reading-advantage/utils/ffmpeg-process", () => ({
  probeDurationSeconds: jest.fn(async () => 1),
  concatMp3Files: jest.fn(async () => undefined),
}));

jest.mock("@/utils/google", () => ({
  google: jest.fn(() => ({})),
  googleModelAudio: "fake-model",
}));

jest.mock("@/utils/openai", () => ({
  openai: jest.fn(() => ({})),
  openaiModel: "fake-model",
}));

jest.mock("@reading-advantage/ai/internal-sdk", () => ({
  generateObject: jest.fn(async () => ({
    object: { output: { sentences: ["Sentence one."] } },
  })),
}));

import { generateAudio } from "@/server/utils/generators/audio-generator";
import {
  generateAudioForWord,
  generateChapterAudioForWord,
} from "@/server/utils/generators/audio-words-generator";

const audioBytes = new Uint8Array([1, 2, 3]);

function installFakeFetch(): jest.Mock {
  const fetchMock = jest.fn(async () => {
    throw new Error("fetch must not be called");
  });
  jest.spyOn(globalThis, "fetch").mockImplementation(fetchMock);
  return fetchMock;
}

describe("Reading Text-to-Speech callers use the ADC adapter", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSynthesizeSpeech = jest.fn(async () => ({
      audioContent: audioBytes,
      timepoints: [{ markName: "word1", timeSeconds: 0.4 }],
    }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("generateAudioForWord synthesizes through the adapter", async () => {
    const fetchMock = installFakeFetch();
    mockSynthesizeSpeech.mockResolvedValue({
      audioContent: audioBytes,
      timepoints: [
        { markName: "word1", timeSeconds: 0.2 },
        { markName: "word2", timeSeconds: 0.6 },
      ],
    });

    const result = await generateAudioForWord({
      wordList: [
        {
          vocabulary: "apple",
          definition: { en: "a fruit", th: "", cn: "", tw: "", vi: "" },
        },
        {
          vocabulary: "book",
          definition: { en: "a text", th: "", cn: "", tw: "", vi: "" },
        },
      ],
      articleId: "article-words-1",
    });

    expect(mockSynthesizeSpeech).toHaveBeenCalledTimes(1);
    const request = mockSynthesizeSpeech.mock.calls[0][0] as {
      ssml: string;
      voice: string;
      languageCode?: string;
    };
    expect(request.ssml).toContain("<mark name='word1'/>apple");
    expect(request.ssml).toContain("<mark name='word2'/>book");
    expect(request.voice).toEqual(expect.any(String));
    expect(request.languageCode).toBe("en-US");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toEqual([
      expect.objectContaining({
        markName: "word1",
        vocabulary: "apple",
        timeSeconds: 0.2,
      }),
      expect.objectContaining({
        markName: "word2",
        vocabulary: "book",
        timeSeconds: 0.6,
      }),
    ]);
  });

  it("generateChapterAudioForWord synthesizes through the adapter", async () => {
    const fetchMock = installFakeFetch();

    await generateChapterAudioForWord({
      wordList: [
        {
          vocabulary: "apple",
          definition: { en: "a fruit", th: "", cn: "", tw: "", vi: "" },
        },
      ],
      storyId: "story-1",
      chapterNumber: "1",
    });

    expect(mockSynthesizeSpeech).toHaveBeenCalledTimes(1);
    const request = mockSynthesizeSpeech.mock.calls[0][0] as {
      ssml: string;
      languageCode?: string;
    };
    expect(request.ssml).toContain("<mark name='word1'/>apple");
    expect(request.languageCode).toBe("en-US");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("generateAudio synthesizes through the adapter", async () => {
    const fetchMock = installFakeFetch();
    mockSynthesizeSpeech.mockResolvedValue({
      audioContent: audioBytes,
      timepoints: [{ markName: "sentence1", timeSeconds: 0.3 }],
    });

    const result = await generateAudio({
      passage: "Sentence one.",
      articleId: "article-audio-1",
    });

    expect(mockSynthesizeSpeech).toHaveBeenCalledTimes(1);
    const request = mockSynthesizeSpeech.mock.calls[0][0] as {
      ssml: string;
      voice: string;
      languageCode?: string;
    };
    expect(request.ssml).toContain("<mark name='sentence1'/>");
    expect(request.languageCode).toBe("en-US");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toEqual([
      expect.objectContaining({
        markName: "sentence0",
        timeSeconds: 0.3,
        file: "article-audio-1.mp3",
      }),
    ]);
  });
});
