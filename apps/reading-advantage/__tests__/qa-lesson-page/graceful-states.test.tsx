/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from "@testing-library/react";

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
import ArticleCard from "@/components/article-card";
import en from "@/locales/en";
import th from "@/locales/th";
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

  it("disables or hides the audio control when the article has no audio", () => {
    const { container } = render(<ArticleContent article={baseArticle} articleId="article-1" userId="user-1" />);
    const control = screen.queryByRole("button", { name: /openvoicebutton/i });
    if (control === null) {
      expect(container.querySelectorAll("audio")).toHaveLength(0);
    } else {
      expect(control as HTMLButtonElement).toBeDisabled();
    }
  });

  it("shows a localized placeholder instead of a blank panel for an empty translation", async () => {
    (global as unknown as { fetch?: unknown }).fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ message: "Translation not available", translated_sentences: [] }),
    }));
    const withAudio = {
      ...baseArticle,
      timepoints: [{ file: "demo-lesson.mp3", index: 0, markName: "", sentences: "Hi.", timeSeconds: 0 }],
    } as unknown as Article;
    render(<ArticleContent article={withAudio} articleId="article-1" userId="user-1" />);
    fireEvent.click(screen.getByRole("button", { name: /translateButton/i }));
    expect(await screen.findByText(/unavailable/i, {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it("shows an explicit placeholder instead of an image request when the article has no description", async () => {
    const element = await ArticleCard({ article: baseArticle, articleId: "article-1", userId: "user-1" });
    const { container } = render(element);
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(screen.getByText(/no image|not available|image unavailable|placeholder/i)).toBeInTheDocument();
  });

  it("holds graceful label keys in the en and th catalogs", () => {
    const lessonPage = (catalog: unknown) =>
      (catalog as { pages: { student: { lessonPage: Record<string, string> } } }).pages.student.lessonPage;
    const articleContent = (catalog: unknown) =>
      (catalog as { components: { articleContent: Record<string, string> } }).components.articleContent;
    for (const [name, catalog] of [["en", en], ["th", th]] as const) {
      expect(typeof lessonPage(catalog)["not available"] === "string" && lessonPage(catalog)["not available"].length > 0).toBe(true);
      expect(typeof articleContent(catalog)["audio unavailable"] === "string" && articleContent(catalog)["audio unavailable"].length > 0).toBe(true);
      void name;
    }
  });
});
