/**
 * @jest-environment jsdom
 */
import { render, screen } from "@testing-library/react";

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

import LessonIntroduction from "@/components/lesson/lesson-introduction";
import ArticleContent from "@/components/article-content";
import type { Article } from "@/components/models/article-model";

const baseArticle = {
  id: "article-1",
  title: "Pets",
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
  timepoints: [],
  translatedPassage: null,
  translatedSummary: null,
  created_at: "2026-01-01",
  average_rating: 0,
  thread_id: "thread-1",
  read_count: 0,
} as unknown as Article;

describe("qa-lesson-page graceful states (Red)", () => {
  it("shows a placeholder when the lesson has no image description", () => {
    render(
      <LessonIntroduction
        article={baseArticle}
        articleId="article-1"
        userId="user-1"
        onCompleteChange={() => undefined}
      />,
    );
    expect(screen.getByText("not available")).toBeInTheDocument();
  });

  it("uses the image description as the cover alt text", () => {
    const withImage = { ...baseArticle, image_description: "Two pets in a yard." } as unknown as Article;
    render(
      <LessonIntroduction
        article={withImage}
        articleId="article-1"
        userId="user-1"
        onCompleteChange={() => undefined}
      />,
    );
    expect(screen.getByAltText("Two pets in a yard.")).toBeInTheDocument();
  });

  it("disables the player with a label when the article has no audio", () => {
    render(<ArticleContent article={baseArticle} articleId="article-1" userId="user-1" />);
    expect(screen.getByText("audio unavailable")).toBeInTheDocument();
  });
});
