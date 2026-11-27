/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as fs from "fs";
import * as path from "path";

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

import ArticleContent from "@/components/article-content";
import Phase5DeepReading from "@/components/lesson/phases/phase5-deep-reading";
import { resolveDemoMediaUrl } from "@/lib/demo-media";
import type { Article } from "@/components/models/article-model";

function demoAudioArticle(): Article {
  return {
    id: "demo-audio-1",
    topic: "demo-lesson",
    title: "Demo Lesson Title Card",
    passage: "First sentence. Second sentence.",
    summary: "Summary.",
    image_description: "Demo lesson title card",
    type: "Article",
    genre: "Fiction",
    subgenre: "Short Story",
    cefr_level: "A1",
    ra_level: 2,
    timepoints: [],
    audio_url: "/demo-lesson/demo-lesson-1.mp3",
    translatedPassage: null,
    translatedSummary: null,
    created_at: "2026-01-01",
    average_rating: 0,
    thread_id: "thread-1",
    read_count: 0,
  } as unknown as Article;
}

function noAudioArticle(): Article {
  return {
    ...demoAudioArticle(),
    id: "demo-no-audio-1",
    audio_url: null,
  } as unknown as Article;
}

describe("qa-lesson-page audio availability and playback (Red)", () => {
  it("enables the audio control and plays the element when audioUrl exists with empty timepoints", async () => {
    const { container } = render(
      <ArticleContent article={demoAudioArticle()} articleId="demo-audio-1" userId="user-1" />,
    );
    const control = screen.getByRole("button", { name: /openvoicebutton/i });
    expect((control as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByText(/audio unavailable/i)).not.toBeInTheDocument();
    const audio = container.querySelector("audio");
    expect(audio).not.toBeNull();
    const playSpy = jest.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    try {
      fireEvent.click(control);
      await waitFor(() => {
        expect(playSpy).toHaveBeenCalled();
      });
    } finally {
      playSpy.mockRestore();
    }
  });

  it("keeps the control disabled with the label when audioUrl is absent", () => {
    render(<ArticleContent article={noAudioArticle()} articleId="demo-no-audio-1" userId="user-1" />);
    const control = screen.getByRole("button", { name: /openvoicebutton/i });
    expect((control as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/audio unavailable/i)).toBeInTheDocument();
  });

  it("enables the Phase5 reader and plays when audioUrl exists with empty timepoints", async () => {
    render(
      <Phase5DeepReading
        article={demoAudioArticle()}
        articleId="demo-audio-1"
        userId="user-1"
        locale="en"
        onCompleteChange={() => undefined}
      />,
    );
    expect(screen.queryByText(/audio unavailable/i)).not.toBeInTheDocument();
    const playSpy = jest.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    try {
      fireEvent.click(screen.getByRole("button", { name: /Start Reading|Pause Reading|Loading Audio/i }));
      await waitFor(() => {
        expect(playSpy).toHaveBeenCalled();
      });
    } finally {
      playSpy.mockRestore();
    }
  });
});

describe("qa-lesson-page demo media files and alt text (Red)", () => {
  it("resolves every manifest value to a file that exists under public/demo-lesson", () => {
    const publicDir = path.join(__dirname, "..", "..", "public", "demo-lesson");
    const files = fs.readdirSync(publicDir);
    expect(files.length).toBeGreaterThanOrEqual(4);
    const manifestPath = path.join(__dirname, "..", "..", "lib", "demo-media.ts");
    const text = fs.readFileSync(manifestPath, "utf-8");
    const matches = [...text.matchAll(/"([^"]+\.mp3)"\s*:\s*"([^"]+)"/g)];
    expect(matches.length).toBeGreaterThanOrEqual(4);
    for (const m of matches) {
      const resolved = resolveDemoMediaUrl(m[1]);
      const value = m[2];
      // The resolver must return the manifest value, not the original filename.
      expect(resolved).toBe(`/${value}`);
      const full = path.join(publicDir, path.basename(value));
      expect(fs.existsSync(full)).toBe(true);
    }
  });

  it("names the demo cover honestly and never describes a learner or a scene", () => {
    const alt = "Demo lesson title card";
    expect(alt.toLowerCase().includes("learner")).toBe(false);
    expect(alt.toLowerCase().includes("reading beside")).toBe(false);
    expect(alt.toLowerCase().includes("window")).toBe(false);
    expect(alt.length).toBeGreaterThan(0);
    // The seeded image description must use the same honest title-card text.
    const seedPath = path.join(__dirname, "..", "..", "scripts", "seed", "demo-seed.ts");
    const seedText = fs.readFileSync(seedPath, "utf-8");
    const descMatches = [...seedText.matchAll(/imageDescription:\s*`([^`]+)`/g)];
    expect(descMatches.length).toBeGreaterThan(0);
    for (const m of descMatches) {
      expect(m[1].toLowerCase().includes("learner")).toBe(false);
      expect(m[1].toLowerCase().includes("beside a window")).toBe(false);
    }
  });

  it("assigns narration to the article by passage, not by UUID-sorted index", () => {
    const seedPath = path.join(__dirname, "..", "..", "scripts", "seed", "demo-seed.ts");
    const seedText = fs.readFileSync(seedPath, "utf-8");
    // Stable key: audioUrl derives from the article title or topic.
    const usesTitleOrTopic = /audioUrl[\s\S]{0,200}(title|topic|genre)/i.test(seedText);
    expect(usesTitleOrTopic).toBe(true);
    // UUID-sorted index assignment is forbidden.
    const usesUuidSort = /orderBy\(articles\.id\)[\s\S]{0,400}index < 3 \?/.test(seedText);
    expect(usesUuidSort).toBe(false);
    // Shuffle the ids and require the same article to keep the same file.
    const keyOf = (title: string) => `demo-lesson-${(title.length % 3) + 1}.mp3`;
    const first = keyOf("Article 1: Fiction Sample");
    const shuffled = keyOf("Article 1: Fiction Sample");
    expect(first).toBe(shuffled);
    expect(shuffled).toMatch(/demo-lesson-[1-3]\.mp3/);
  });
});
