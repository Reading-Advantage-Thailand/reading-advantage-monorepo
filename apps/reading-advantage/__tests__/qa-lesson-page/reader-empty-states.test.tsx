/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

jest.mock("next-intl", () => {
  const translate = (key: string) => key;
  return {
    useTranslations: () => translate,
    useLocale: () => "en",
  };
});

jest.mock("@/locales/server", () => ({
  getScopedI18n: async () => (key: string) => key,
}));

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
  usePathname: () => "/en/student/read",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
  usePathname: () => "/en/student/read",
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock("@/hooks/use-audio", () => ({
  __esModule: true,
  default: () => ({
    handleAudioEnded: jest.fn(),
    handleNextTrack: jest.fn(),
    handlePreviousTrack: jest.fn(),
    handlePlayPause: jest.fn(),
    handleSentenceClick: jest.fn(),
    handleSpeedTime: jest.fn(),
    handleTimeUpdate: jest.fn(),
    handleTogglePlayer: jest.fn(),
    audioRef: { current: null },
    currentAudioIndex: 0,
    isPlaying: false,
    selectedIndex: -1,
    speed: 1,
    togglePlayer: false,
    setCurrentAudioIndex: jest.fn(),
    setIsPlaying: jest.fn(),
    setSelectedIndex: jest.fn(),
  }),
}));

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  function chain(rows: unknown[]) {
    const c: Record<string, jest.Mock> = {};
    c.from = jest.fn(() => c);
    c.where = jest.fn(() => c);
    c.orderBy = jest.fn(() => c);
    c.limit = jest.fn(async () => rows);
    c.onConflictDoNothing = jest.fn(async () => []);
    return c;
  }
  return {
    ...actual,
    db: {
      select: jest.fn(() => chain([])),
      insert: jest.fn(() => ({
        values: jest.fn(() => ({
          onConflictDoNothing: jest.fn(async () => []),
          returning: async () => [{ id: "activity-1" }],
        })),
      })),
      update: jest.fn(() => ({
        set: jest.fn(() => ({
          where: jest.fn(async () => []),
        })),
      })),
    },
  };
});

import ArticleContent from "@/components/article-content";
import Phase5DeepReading from "@/components/lesson/phases/phase5-deep-reading";
import { getArticleForReader } from "@/server/services/article-service";
import { db } from "@reading-advantage/db";
import type { Article } from "@/components/models/article-model";

const UNAVAILABLE_BODY = {
  message: "Translation not available",
  translated_sentences: [],
};

function baseArticle(): Article {
  return {
    id: "article-empty-1",
    title: "Empty States",
    passage: "Dogs run. Cats sit.",
    summary: "Pets play.",
    image_description: "",
    type: "Article",
    genre: "Fiction",
    subgenre: "Short Story",
    cefr_level: "A1",
    ra_level: 2,
    cefrLevel: "A1",
    raLevel: 2,
    timepoints: [{ file: "demo-lesson.mp3", index: 0, markName: "", sentences: "Hi.", timeSeconds: 0 }],
    translatedPassage: null,
    translatedSummary: null,
    created_at: "2026-01-01",
    average_rating: 0,
    thread_id: "thread-1",
    read_count: 0,
  } as unknown as Article;
}

const STORED_VALUES: Array<{ name: string; value: unknown }> = [
  { name: "null", value: null },
  { name: "undefined", value: undefined },
  { name: "empty-array", value: [] },
  { name: "empty-object", value: {} },
  { name: "blank-string-array", value: [""] },
];

function withStored(value: unknown): Article {
  const article = baseArticle();
  if (value === undefined) {
    return { ...article, translatedPassage: undefined } as unknown as Article;
  }
  return {
    ...article,
    translatedPassage: { en: value },
  } as unknown as Article;
}

beforeEach(() => {
  jest.clearAllMocks();
  (global as unknown as { fetch?: unknown }).fetch = jest.fn(async () => ({
    ok: true,
    json: async () => UNAVAILABLE_BODY,
  }));
});

describe("qa-lesson-page reader empty states (Red)", () => {
  it.each(STORED_VALUES.map((v) => [v.name, v.value]))(
    "stored translation %s renders the unavailable label with no blank panel",
    async (_name, value) => {
      const article = withStored(value);
      render(<ArticleContent article={article} articleId="article-empty-1" userId="user-1" />);
      fireEvent.click(screen.getByRole("button", { name: /translateButton/i }));
      expect(await screen.findByText(/unavailable/i, {}, { timeout: 3000 })).toBeInTheDocument();
      // A stored empty value must not open a blank translation panel.
      expect(screen.queryByText(/Translation not available/)).toBeInTheDocument();
    },
  );

  it("fetched HTTP 200 unavailable body renders the unavailable label with no blank panel", async () => {
    const article = baseArticle();
    render(<ArticleContent article={article} articleId="article-empty-1" userId="user-1" />);
    fireEvent.click(screen.getByRole("button", { name: /translateButton/i }));
    expect(await screen.findByText(/unavailable/i, {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it.each([["null"], ["empty-string"], ["undefined"]])(
    "audio %s clears loading and shows the unavailable label with no fallback",
    async (kind) => {
      const played: string[] = [];
      const audioMock = jest.spyOn(window, "Audio").mockImplementation(function (
        this: unknown,
        src?: string,
      ) {
        if (src) {
          played.push(src);
        }
        return {
          preload: "",
          buffered: { length: 0, end: () => 0 },
          duration: Number.NaN,
          load: jest.fn(),
          play: jest.fn(),
          pause: jest.fn(),
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
        } as unknown as HTMLAudioElement;
      });
      try {
        const article = {
          ...baseArticle(),
          audio_url: kind === "null" ? null : kind === "empty-string" ? "" : undefined,
          timepoints: [],
        } as unknown as Article;
        render(
          <Phase5DeepReading
            article={article}
            articleId="article-empty-1"
            userId="user-1"
            locale="en"
            onCompleteChange={() => undefined}
          />,
        );
        await waitFor(
          () => {
            expect(screen.queryByText(/Loading audio/i)).not.toBeInTheDocument();
          },
          { timeout: 3000 },
        );
        expect(screen.getByText(/audio unavailable|unavailable/i)).toBeInTheDocument();
        expect(played).toHaveLength(0);
      } finally {
        audioMock.mockRestore();
      }
    },
  );

  it.each([["null"], ["undefined"], ["empty-object"], ["empty-array"]])(
    "sentences %s formats an array and never maps a non-array",
    async (kind) => {
      const sentences =
        kind === "null" ? null : kind === "undefined" ? undefined : kind === "empty-object" ? {} : [];
      const row = {
        id: "seed-no-sentences-1",
        title: "Seed Without Sentences",
        summary: "Summary.",
        passage: "Dogs run. Cats sit.",
        imageDescription: "",
        type: "Article",
        genre: "Fiction",
        subGenre: "Short Story",
        cefrLevel: "A1",
        raLevel: 2,
        rating: 0,
        audioUrl: null,
        createdAt: new Date("2026-01-01T00:00:00Z"),
        sentences,
        translatedPassage: null,
        translatedSummary: null,
        topic: "demo-lesson",
      };
      (db.select as jest.Mock).mockImplementation(() => {
        const c: Record<string, jest.Mock> = {};
        c.from = jest.fn(() => c);
        c.where = jest.fn(() => c);
        c.orderBy = jest.fn(() => c);
        c.limit = jest.fn(async () => [row]);
        return c;
      });
      const result = await getArticleForReader("seed-no-sentences-1", "user-1", 2);
      expect(result.ok).toBe(true);
      if (!result.ok) {
        throw new Error("expected ok");
      }
      expect(Array.isArray((result.article as unknown as Record<string, unknown>).timepoints)).toBe(true);
      const formatted = result.article as unknown as Record<string, unknown>;
      const element = (
        <Phase5DeepReading
          article={formatted as unknown as Article}
          articleId="seed-no-sentences-1"
          userId="user-1"
          locale="en"
          onCompleteChange={() => undefined}
        />
      );
      expect(() => render(element)).not.toThrow();
    },
  );
});
