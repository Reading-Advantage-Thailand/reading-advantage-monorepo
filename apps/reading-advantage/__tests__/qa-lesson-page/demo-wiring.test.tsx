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

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
  usePathname: () => "/en/student/read",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("@/locales/server", () => ({
  getScopedI18n: async () => (key: string) => key,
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

import { resolveDemoCoverUrl, resolveDemoMediaUrl } from "@/lib/demo-media";
import ArticleCard from "@/components/article-card";
import Phase1Introduction from "@/components/lesson/phases/phase1-introduction";
import Phase5DeepReading from "@/components/lesson/phases/phase5-deep-reading";
import type { Article } from "@/components/models/article-model";

// A real seeded demo article id, recorded in
// measure/tracks/reading_standard_base_20261126/child-browser-evidence.md
// (the signed-in browser run hit /en/student/read/<this id> with HTTP 200).
// Seeded rows use UUIDs, not synthetic demo- ids.
const DEMO_SEED_ID = "8b4778e3-679b-436f-914c-113e70966e25";
const ORDINARY_ID = "11111111-2222-3333-4444-555555555555";

function demoArticle(id: string, withTimepoints: boolean): Article {
  return {
    id,
    title: "River Valley Travel",
    passage: "The river runs through the valley while travelers watch.",
    summary: "Travelers spend a day beside the river.",
    image_description: "Travelers watching a winding river.",
    type: "Article",
    genre: "Travel",
    subgenre: "Short Story",
    cefr_level: "A1",
    ra_level: 2,
    cefrLevel: "A1",
    raLevel: 2,
    timepoints: withTimepoints
      ? [{ file: "demo-lesson.mp3", index: 0, markName: "", sentences: "Hi.", timeSeconds: 0 }]
      : [],
    translatedPassage: null,
    translatedSummary: null,
    created_at: "2026-01-01",
    average_rating: 0,
    thread_id: "thread-1",
    read_count: 0,
  } as unknown as Article;
}

beforeEach(() => {
  jest.clearAllMocks();
  (global as unknown as { fetch?: unknown }).fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({}),
  }));
});

describe("qa-lesson-page demo media wiring (Red)", () => {
  it("resolves the cover of a real seeded demo id to /demo-lesson/cover.webp", () => {
    expect(resolveDemoCoverUrl({ id: DEMO_SEED_ID })).toBe("/demo-lesson/cover.webp");
  });

  it("keeps the manifest audio mapping for the demo timepoint file", () => {
    expect(resolveDemoMediaUrl("demo-lesson.mp3")).toBe("/demo-lesson/demo-lesson.mp3");
  });

  it("keeps the GCS cover for an ordinary article id", () => {
    expect(resolveDemoCoverUrl({ id: ORDINARY_ID })).toMatch(/^https:\/\/storage\.googleapis\.com\//);
  });

  it("ArticleCard renders the demo cover for a seeded demo id", async () => {
    const element = await ArticleCard({ article: demoArticle(DEMO_SEED_ID, false), articleId: DEMO_SEED_ID, userId: "user-1" });
    const { container } = render(element);
    const images = container.querySelectorAll("img");
    expect(images.length).toBeGreaterThan(0);
    const sources = Array.from(images).map((img) => img.getAttribute("src") || "");
    expect(sources.some((src) => src.includes("/demo-lesson/"))).toBe(true);
  });

  it("ArticleCard keeps the GCS cover for an ordinary article id", async () => {
    const element = await ArticleCard({ article: demoArticle(ORDINARY_ID, false), articleId: ORDINARY_ID, userId: "user-1" });
    const { container } = render(element);
    const images = container.querySelectorAll("img");
    expect(images.length).toBeGreaterThan(0);
    const sources = Array.from(images).map((img) => img.getAttribute("src") || "");
    expect(sources.some((src) => src.includes("storage.googleapis.com"))).toBe(true);
  });

  it("Phase1Introduction renders the demo cover for a seeded demo id", () => {
    const { container } = render(
      <Phase1Introduction article={demoArticle(DEMO_SEED_ID, false)} articleId={DEMO_SEED_ID} userId="user-1" onCompleteChange={() => undefined} />,
    );
    const images = container.querySelectorAll("img");
    expect(images.length).toBeGreaterThan(0);
    const sources = Array.from(images).map((img) => img.getAttribute("src") || "");
    expect(sources.some((src) => src.includes("/demo-lesson/"))).toBe(true);
  });

  it("Phase5DeepReading plays demo audio through the adapter for a seeded demo id", async () => {
    const played: string[] = [];
    const audioMock = jest.spyOn(window, "Audio").mockImplementation(function (src?: string) {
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
      render(
        <Phase5DeepReading article={demoArticle(DEMO_SEED_ID, true)} articleId={DEMO_SEED_ID} userId="user-1" locale="en" onCompleteChange={() => undefined} />,
      );
      await waitFor(() => {
        expect(played.length).toBeGreaterThan(0);
      });
      expect(played.some((src) => src.includes("/demo-lesson/"))).toBe(true);
    } finally {
      audioMock.mockRestore();
    }
  });
});
