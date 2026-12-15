// @vitest-environment jsdom
// Phase 1 Task 1.1: record and compare the three flag-off page baselines.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { createFormatter, createTranslator } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  locale: "en" as "en" | "th",
  user: { id: "s1", username: "ann", name: "Ann", role: "STUDENT", schoolId: "school-1", xp: 0, level: 1, cefrLevel: "A1" } as Record<
    string,
    unknown
  > | null,
  getStudentHome: vi.fn(),
  getStudentClassBooks: vi.fn(),
  getAvatarProfile: vi.fn(),
  getStudentQuestCard: vi.fn(),
  awardPowerUps: vi.fn(),
  getVoiceEntitlement: vi.fn(),
  leaderboard: vi.fn(),
  getArticleForLesson: vi.fn(),
  getAssignmentById: vi.fn(),
  fetch: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ currentUser: async () => mocks.user, getCurrentUser: async () => mocks.user }));
vi.mock("@reading-advantage/db", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  db: { select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }) },
}));
vi.mock("@reading-advantage/domain/primary-home", () => ({ getStudentHome: (...args: unknown[]) => mocks.getStudentHome(...args) }));
vi.mock("@reading-advantage/domain/primary-books", () => ({
  getStudentClassBooks: (...args: unknown[]) => mocks.getStudentClassBooks(...args),
  listManagedClassBooks: async () => [],
}));
vi.mock("@reading-advantage/domain/primary-avatar", () => ({
  getAvatarProfile: (...args: unknown[]) => mocks.getAvatarProfile(...args),
  getAvatarState: async () => {
    const profile = await mocks.getAvatarProfile();
    return { profile, gp: 0, level: 1, catalogVersion: "1.0.0", inventory: [], loadout: {} };
  },
}));
vi.mock("@reading-advantage/domain/primary-quest", () => ({
  awardPowerUps: (...args: unknown[]) => mocks.awardPowerUps(...args),
  getStudentQuestCard: (...args: unknown[]) => mocks.getStudentQuestCard(...args),
}));
vi.mock("@reading-advantage/domain/primary-voice", () => ({
  getVoiceEntitlement: (...args: unknown[]) => mocks.getVoiceEntitlement(...args),
  voiceConfigFromEnv: () => ({}),
}));
vi.mock("@/server/controllers/schoolController", () => ({ getSchoolLeaderboardController: (...args: unknown[]) => mocks.leaderboard(...args) }));
vi.mock("@/server/models/lessonModel", () => ({
  getArticleForLesson: (...args: unknown[]) => mocks.getArticleForLesson(...args),
}));
vi.mock("@/server/models/assignmentModel", () => ({
  default: (...args: unknown[]) => mocks.getAssignmentById(...args),
}));
vi.mock("@/actions/flashcard", () => ({ saveArticleToFlashcard: vi.fn() }));
vi.mock("@/lib/games/catalog", () => ({
  challengeGames: () => ({}),
  playableGames: () => [
    {
      id: "dragon-flight",
      manifest: { title: "Dragon Flight", description: "Fly through gates.", inputMode: "practice", needs: { vocabulary: 6, sentences: 0 } },
    },
    {
      id: "castle-defense",
      manifest: { title: "Castle Defense", description: "Defend the castle.", inputMode: "practice", needs: { vocabulary: 0, sentences: 3 } },
    },
  ],
  isSentenceGame: (game: { manifest: { needs: { vocabulary?: number; sentences?: number } } }) =>
    (game.manifest.needs.sentences ?? 0) > (game.manifest.needs.vocabulary ?? 0),
}));
vi.mock("@reading-advantage/advantage-play-kit/react", () => ({
  StudentRpgCatalogPanel: ({ ownerKey }: { ownerKey?: string }) => (
    <div data-testid="rpg-catalog" data-owner-key={ownerKey ?? ""} />
  ),
  StudentChallengeCatalogPanel: ({ ownerKey, locale }: { ownerKey?: string; locale?: string }) => (
    <div data-testid="challenge-catalog" data-owner-key={ownerKey ?? ""} data-locale={locale ?? ""} />
  ),
}));
vi.mock("next-intl/server", async () => {
  const { testMessages: messages } = await import("@/components/__tests__/helpers/render-with-messages");
  return {
    getLocale: async () => mocks.locale,
    getTranslations: async (arg?: string | { locale?: string; namespace?: string }) => {
      const namespace = typeof arg === "string" ? arg : arg?.namespace;
      const requested = typeof arg === "object" && arg?.locale ? arg.locale : mocks.locale;
      const tree = requested === "th" ? messages.th : messages.en;
      return createTranslator({ locale: requested, messages: tree, namespace: namespace as never });
    },
    getFormatter: async () => createFormatter({ locale: mocks.locale, timeZone: "UTC" }),
  };
});
vi.mock("@/i18n/navigation", () => ({
  redirect: (...args: unknown[]) => mocks.redirect(...args),
  Link: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import {
  BASELINE_NAMES,
  normaliseHtml,
  readBaseline,
  renderGamesHtml,
  renderLessonStep3Html,
  renderStudentHomeHtml,
  writeBaseline,
  type BaselineName,
} from "./render-pages";

/**
 * Renders one baseline page and either records it or compares it with its stored file.
 * @param name The baseline file name.
 */
async function checkOrRecordBaseline(name: BaselineName): Promise<void> {
  const html =
    name === "home.html"
      ? await renderStudentHomeHtml()
      : name === "lesson.html"
        ? await renderLessonStep3Html()
        : await renderGamesHtml();
  expect(html.length).toBeGreaterThan(0);
  expect(html).toMatch(/class="[^"]*\bcq-/);
  if (name === "home.html" || name === "games.html") {
    expect(html).toContain("cq-backdrop");
  }
  if (process.env.RECORD_BASELINE === "1") {
    writeBaseline(name, html);
    return;
  }
  const baseline = readBaseline(name);
  expect(baseline.length).toBeGreaterThan(0);
  expect(html).toBe(baseline);
}

const fullHome = {
  xp: 1250,
  level: 3,
  cefrLevel: "A2",
  streakDays: 4,
  todayLesson: { assignmentId: "as-1", title: "Frogs in the pond", dueDate: new Date("2099-10-07T00:00:00Z"), started: false },
  continueReading: { articleId: "a2a2a2a2-0000-4000-8000-000000000002", title: "The Moon", cefrLevel: "A1", raLevel: 2, lastReadAt: new Date("2026-10-04T09:00:00Z") },
};

const article = {
  id: "article-1",
  title: "The Moon",
  summary: "",
  translatedSummary: null,
  translatedPassage: null,
  imageDescription: "",
  passage: "The moon shines over the pond.",
  createdAt: new Date(0),
  rating: 1,
  type: "story",
  cefrLevel: "A1",
  raLevel: 1,
  genre: "fiction",
  audioUrl: "/audio/article-1.mp3",
  sentences: [
    {
      sentence: "The moon shines over the pond.",
      startTime: 0,
      endTime: 3,
      words: [
        { word: "The", start: 0, end: 0.5 },
        { word: "moon", start: 0.5, end: 1 },
        { word: "shines", start: 1, end: 1.5 },
        { word: "over", start: 1.5, end: 2 },
        { word: "the", start: 2, end: 2.5 },
        { word: "pond.", start: 2.5, end: 3 },
      ],
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.locale = "en";
  mocks.user = { id: "s1", username: "ann", name: "Ann", role: "STUDENT", schoolId: "school-1", xp: 0, level: 1, cefrLevel: "A1" };
  mocks.getStudentHome.mockResolvedValue(fullHome);
  mocks.getStudentClassBooks.mockResolvedValue([]);
  mocks.getAvatarProfile.mockResolvedValue(null);
  mocks.getStudentQuestCard.mockResolvedValue(null);
  mocks.awardPowerUps.mockResolvedValue([]);
  mocks.getVoiceEntitlement.mockResolvedValue({ remainingSeconds: 300, budgetSeconds: 480, blockedBy: null });
  mocks.leaderboard.mockResolvedValue({
    success: true,
    data: { schoolName: "Wat School", results: [{ rank: 1, name: "Ann Lee", xp: 1250, classroom: "P3A", userId: "s1" }] },
  });
  mocks.getArticleForLesson.mockResolvedValue(article);
  mocks.getAssignmentById.mockResolvedValue(null);
  mocks.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ userLessonProgress: { progress: Math.round((3 / 14) * 100), timeSpent: 5 } }),
  });
  window.matchMedia = ((query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() {
      return false;
    },
  })) as never;
  Element.prototype.scrollIntoView = () => undefined;
  const proto = window.HTMLMediaElement.prototype;
  vi.spyOn(proto, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(proto, "pause").mockImplementation(() => undefined);
  vi.spyOn(proto, "load").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("subject skin pack baseline pages (Task 1.1)", () => {
  it("home baseline holds the student home markup", async () => {
    await checkOrRecordBaseline("home.html");
  });

  it("lesson baseline holds the lesson page markup at base step 3", async () => {
    await checkOrRecordBaseline("lesson.html");
  });

  it("games baseline holds the games catalogue markup", async () => {
    await checkOrRecordBaseline("games.html");
  });

  it("all three baseline names are present and non-empty", () => {
    expect([...BASELINE_NAMES]).toEqual(["home.html", "lesson.html", "games.html"]);
    if (process.env.RECORD_BASELINE !== "1") {
      for (const name of BASELINE_NAMES) {
        expect(readBaseline(name).length).toBeGreaterThan(0);
      }
    }
  });

  it("A7 control: the normaliser keeps a /rpg/subjects/ URL and a subject- class", () => {
    const sample =
      '<a class="subject-sign subject-work-surface" href="/rpg/subjects/math/tally-hall-portrait-day.webp">link</a>';
    const out = normaliseHtml(sample);
    expect(out).toContain("/rpg/subjects/math/tally-hall-portrait-day.webp");
    expect(out).toContain("subject-sign");
    expect(out).toContain("subject-work-surface");
  });

  it("the normaliser strips only request ids, dates and useId values", () => {
    const first =
      '<div id="«r0»" aria-labelledby="«r1»" data-request-id="req-1" data-day="December 2026" data-date="2026-12-15">x</div>';
    const second =
      '<div id="«r9»" aria-labelledby="«r8»" data-request-id="req-2" data-day="January 2027" data-date="2027-01-01">x</div>';
    expect(normaliseHtml(first)).toBe(normaliseHtml(second));
    expect(normaliseHtml(first)).toContain("USE_ID");
    expect(normaliseHtml(first)).toContain("DATE");
  });
});
