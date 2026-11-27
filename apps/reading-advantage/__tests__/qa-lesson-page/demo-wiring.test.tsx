/**
 * @jest-environment jsdom
 */
import { render, waitFor } from "@testing-library/react";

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

const DEMO_ROWS: Record<string, Record<string, unknown>> = {};

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  function chain(rows: unknown[]) {
    const c: Record<string, jest.Mock> = {};
    c.from = jest.fn(() => c);
    c.where = jest.fn(() => c);
    c.orderBy = jest.fn(() => c);
    c.limit = jest.fn(async () => rows);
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

import { db } from "@reading-advantage/db";
import { getArticleForReader } from "@/server/services/article-service";
import { resolveDemoCoverUrl, resolveDemoMediaUrl } from "@/lib/demo-media";
import ArticleCard from "@/components/article-card";
import Phase1Introduction from "@/components/lesson/phases/phase1-introduction";
import Phase5DeepReading from "@/components/lesson/phases/phase5-deep-reading";
import type { Article } from "@/components/models/article-model";

// Current seeded demo ids, recorded in the live evidence transcript
// (seed-acceptance.log) and the signed-in browser record.
const SEEDED_A = "1a824c41-bffe-4210-88f6-a304f39b053e";
const SEEDED_B = "a1ce16d6-ac7c-4964-a68524795c574b1d";
// A newly generated UUID that carries the seeded demo marker.
const SEEDED_NEW = "aaaaaaaa-1111-2222-3333-444444444444";
const ORDINARY_ID = "11111111-2222-3333-4444-555555555555";

function demoRow(id: string, withMarker: boolean): Record<string, unknown> {
  return {
    id,
    title: "River Valley Travel",
    summary: "Travelers spend a bright day beside the river.",
    passage: Array.from({ length: 20 }, (_, i) => `Sentence number ${i + 1} about the river valley and its travelers.`).join(" "),
    imageDescription: "Travelers watching a winding river.",
    type: "Article",
    genre: "Travel",
    subGenre: "Short Story",
    cefrLevel: "A1",
    raLevel: 2,
    rating: 4.5,
    audioUrl: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    sentences: [],
    translatedPassage: { en: ["Travelers watch the river."], th: ["\u0e41\u0e21\u0e48\u0e19\u0e49\u0e33\u0e44\u0e2b\u0e25\u0e1c\u0e48\u0e32\u0e19\u0e2b\u0e38\u0e1a\u0e40\u0e02\u0e32"] },
    translatedSummary: { en: "A day by the river.", th: "\u0e15\u0e31\u0e27\u0e2d\u0e22\u0e48\u0e32\u0e07" },
    topic: withMarker ? "demo-lesson" : null,
  };
}

function mockDemoRow(id: string, withMarker: boolean) {
  const row = demoRow(id, withMarker);
  (db.select as jest.Mock).mockImplementation(() => {
    const c: Record<string, jest.Mock> = {};
    c.from = jest.fn(() => c);
    c.where = jest.fn(() => c);
    c.orderBy = jest.fn(() => c);
    c.limit = jest.fn(async () => [row]);
    return c;
  });
}

function asArticle(value: unknown): Article {
  return value as unknown as Article;
}

beforeEach(() => {
  jest.clearAllMocks();
  (global as unknown as { fetch?: unknown }).fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({}),
  }));
});

describe("qa-lesson-page demo media wiring (Red)", () => {
  it.each([[SEEDED_A], [SEEDED_B], [SEEDED_NEW]])(
    "formatted demo article %s carries the demo marker",
    async (id) => {
      mockDemoRow(id, true);
      const result = await getArticleForReader(id, "user-1", 2);
      expect(result.ok).toBe(true);
      if (!result.ok) {
        throw new Error("expected ok");
      }
      expect((result.article as unknown as Record<string, unknown>).topic).toBe("demo-lesson");
    },
  );

  it.each([[SEEDED_A], [SEEDED_B], [SEEDED_NEW]])(
    "demo article %s resolves to the local cover through the reader contract",
    async (id) => {
      mockDemoRow(id, true);
      const result = await getArticleForReader(id, "user-1", 2);
      expect(result.ok).toBe(true);
      if (!result.ok) {
        throw new Error("expected ok");
      }
      expect(resolveDemoCoverUrl(asArticle(result.article))).toBe("/demo-lesson/cover.webp");
    },
  );

  it("keeps the manifest audio mapping for the demo timepoint file", () => {
    expect(resolveDemoMediaUrl("demo-lesson.mp3")).toBe("/demo-lesson/demo-lesson-1.mp3");
  });

  it("keeps the GCS cover for an ordinary article id", () => {
    expect(resolveDemoCoverUrl({ id: ORDINARY_ID } as Article)).toMatch(/^https:\/\/storage\.googleapis\.com\//);
  });

  it.each([[SEEDED_A], [SEEDED_B], [SEEDED_NEW]])(
    "ArticleCard renders the demo cover for seeded demo id %s",
    async (id) => {
      mockDemoRow(id, true);
      const result = await getArticleForReader(id, "user-1", 2);
      expect(result.ok).toBe(true);
      if (!result.ok) {
        throw new Error("expected ok");
      }
      const element = await ArticleCard({ article: asArticle(result.article), articleId: id, userId: "user-1" });
      const { container } = render(element);
      const images = container.querySelectorAll("img");
      expect(images.length).toBeGreaterThan(0);
      const sources = Array.from(images).map((img) => img.getAttribute("src") || "");
      expect(sources.some((src) => src.includes("/demo-lesson/"))).toBe(true);
    },
  );

  it.each([[SEEDED_A], [SEEDED_B]])(
    "Phase1Introduction renders the demo cover for seeded demo id %s",
    async (id) => {
      mockDemoRow(id, true);
      const result = await getArticleForReader(id, "user-1", 2);
      expect(result.ok).toBe(true);
      if (!result.ok) {
        throw new Error("expected ok");
      }
      const { container } = render(
        <Phase1Introduction article={asArticle(result.article)} articleId={id} userId="user-1" onCompleteChange={() => undefined} />,
      );
      const images = container.querySelectorAll("img");
      expect(images.length).toBeGreaterThan(0);
      const sources = Array.from(images).map((img) => img.getAttribute("src") || "");
      expect(sources.some((src) => src.includes("/demo-lesson/"))).toBe(true);
    },
  );

  it("Phase5DeepReading leaves an absolute http audio URL unchanged", async () => {
    const played: string[] = [];
    const audioMock = jest.spyOn(window, "Audio").mockImplementation(function (this: unknown, src?: string) {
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
      const article = { ...demoRow(SEEDED_A, true), audio_url: "https://example.com/audio.mp3", timepoints: [] };
      render(
        <Phase5DeepReading article={asArticle(article)} articleId={SEEDED_A} userId="user-1" locale="en" onCompleteChange={() => undefined} />,
      );
      await waitFor(() => {
        expect(played.length).toBeGreaterThan(0);
      });
      expect(played.every((src) => src.startsWith("https://example.com/audio.mp3"))).toBe(true);
    } finally {
      audioMock.mockRestore();
    }
  });

  it("Phase5DeepReading requests no fallback audio for an article without audio", async () => {
    const played: string[] = [];
    const audioMock = jest.spyOn(window, "Audio").mockImplementation(function (this: unknown, src?: string) {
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
      const article = { ...demoRow(SEEDED_A, true), audio_url: null, timepoints: [] };
      render(
        <Phase5DeepReading article={asArticle(article)} articleId={SEEDED_A} userId="user-1" locale="en" onCompleteChange={() => undefined} />,
      );
      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(played).toHaveLength(0);
    } finally {
      audioMock.mockRestore();
    }
  });
});
