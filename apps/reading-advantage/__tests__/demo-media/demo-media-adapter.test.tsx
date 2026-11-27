/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";

jest.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));

jest.mock("@/locales/client", () => ({
  useScopedI18n: () => (key: string) => key,
  useCurrentLocale: () => "en",
  usePathname: () => "/en/student/read",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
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

import ArticleContent from "@/components/article-content";
import LessonIntroduction from "@/components/lesson/lesson-introduction";
import type { Article } from "@/components/models/article-model";
import { resolveDemoCoverUrl, resolveDemoMediaUrl } from "@/lib/demo-media";

const demoArticle = {
  id: "demo-1",
  title: "Demo lesson",
  passage: "One short sentence for the demo lesson.",
  summary: "A demo summary.",
  image_description: "A demo cover illustration.",
  type: "Article",
  genre: "Fiction",
  ra_level: 2,
  cefr_level: "A1",
  timepoints: [
    {
      file: "demo-lesson.mp3",
      timeSeconds: 0,
      sentences: "One short sentence for the demo lesson.",
    },
  ],
  translatedPassage: null,
  translatedSummary: null,
  created_at: "2026-01-01",
  average_rating: 0,
  thread_id: "thread-1",
  read_count: 0,
} as unknown as Article;

describe("demo media adapter", () => {
  it("maps a manifest timepoint to the local demo path", () => {
    expect(resolveDemoMediaUrl("demo-lesson.mp3")).toBe(
      "/demo-lesson/demo-lesson-1.mp3",
    );
  });

  it("keeps the GCS URL for an unlisted file", () => {
    const url = resolveDemoMediaUrl("unlisted.mp3");
    expect(url).toContain("storage.googleapis.com");
    expect(url).not.toContain("/demo-lesson/");
  });

  it("renders the local media path in the audio source", () => {
    const { container } = render(
      <ArticleContent article={demoArticle} articleId="demo-1" userId="user-1" />,
    );
    const source = container.querySelector("source");
    expect(source).not.toBeNull();
    expect(source?.getAttribute("src")).toContain("/demo-lesson/demo-lesson-1.mp3");
  });

  it("renders the demo cover with the image description as alt text", () => {
    render(
      <LessonIntroduction
        article={demoArticle}
        articleId="demo-1"
        userId="user-1"
        onCompleteChange={() => undefined}
      />,
    );
    expect(screen.getByAltText("A demo cover illustration.")).toBeInTheDocument();
    const image = screen.getByAltText("A demo cover illustration.");
    expect(decodeURIComponent(image.getAttribute("src") ?? "")).toContain(
      "/demo-lesson/cover.webp",
    );
  });

  it("keeps the GCS cover for a non-demo article", () => {
    expect(resolveDemoCoverUrl({ id: "public-article-1" })).toContain(
      "storage.googleapis.com",
    );
  });
});
