// @vitest-environment jsdom
/**
 * Task 3.11: the flag-off identity test (FR-6, AC-6).
 * Contract for Green, read by this test:
 * - Every page reads `SUBJECT_SKIN_PACK` through `subjectSkinPackFromEnv(process.env)` INSIDE the page function,
 *   never at module load, because this file changes the variable between renders in one module graph.
 * - With the flag unset, `off`, empty, or any unknown value (`bogus`, `Math`, `math `, `ZHONGWEN`) each of the
 *   student home, the lesson page at base step 3 and the games catalogue renders the markup of its baseline file
 *   (after the harness normaliser) and holds none of `subject-`, `cq-backdrop--pack`, `/rpg/subjects/`.
 * - With the flag `zhongwen` or `math` the home page and the lesson page differ from the baseline; the games
 *   catalogue differs with `zhongwen` (arena -> `fresh-market`). With `math` the games catalogue keeps the shared
 *   arena files, because the Math pack has no `arena` mapping (D-15).
 * - `LessonProgressBar` with no pack or `"off"` renders the steps 1 to 14 with 14 segments and no `step-band`.
 * - The teacher quest page gives the form the shared list alone with the flag off, and the Ink Blot template
 *   too with the flag `zhongwen`.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { createFormatter, createTranslator } from "next-intl";
import type { ComponentType, ReactNode } from "react";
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
  listOwnedChallengeClasses: vi.fn(),
  form: vi.fn(),
  fetch: vi.fn(),
  redirect: vi.fn(),
  /** True makes the lesson task components render a stub, for the rail checks of steps 1 to 14. */
  stubTasks: false,
}));

vi.mock("@/lib/session", () => ({ currentUser: async () => mocks.user, getCurrentUser: async () => mocks.user }));
vi.mock("@reading-advantage/db", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  db: { select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }) },
}));
vi.mock("@reading-advantage/domain", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  challenges: { listOwnedChallengeClasses: (...args: unknown[]) => mocks.listOwnedChallengeClasses(...args) },
  createTenantDB: () => ({ db: {} }),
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
vi.mock("@reading-advantage/domain/primary-quest", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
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
vi.mock("@/components/quest/assign-quest-form", () => ({
  AssignQuestForm: (props: { templates: unknown[] }) => {
    mocks.form(props);
    return <div data-testid="quest-form" />;
  },
}));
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
  StudentRpgCatalogPanel: ({ ownerKey }: { ownerKey?: string }) => <div data-testid="rpg-catalog" data-owner-key={ownerKey ?? ""} />,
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
// The task components render for real, unless a test asks for stubs. The wrapper adds no markup.
vi.mock("@/components/lesson/task", async (importOriginal) => {
  const actual = await importOriginal<Record<string, ComponentType<Record<string, unknown>>>>();
  return Object.fromEntries(
    Object.entries(actual).map(([name, Real]) => [
      name,
      (props: Record<string, unknown>) => (mocks.stubTasks ? <div data-testid="task-stub" data-name={name} /> : <Real {...props} />),
    ]),
  );
});

import { withMessages } from "@/components/__tests__/helpers/render-with-messages";
import { QuizContext } from "@/contexts/question-context";
import LessonProgressBar from "@/components/lesson/lesson-progress-bar";
import { getLessonProgressForTask } from "@/lib/lesson-progress";
import TeacherQuestPage from "@/app/[locale]/teacher/quest/page";
import {
  BASELINE_NAMES,
  normaliseHtml,
  readBaseline,
  renderGamesHtml,
  renderLessonStep3Html,
  renderStudentHomeHtml,
  type BaselineName,
} from "./render-pages";

/** The flag values that all read as `off`. */
const OFF_FLAGS = [undefined, "off", "", "bogus", "Math", "math ", "ZHONGWEN"] as const;
const ORIGINAL_FLAG = process.env.SUBJECT_SKIN_PACK;

/**
 * Sets the flag, or removes it.
 * @param flag The flag value; undefined removes the variable.
 */
function setFlag(flag: string | undefined): void {
  if (flag === undefined) delete process.env.SUBJECT_SKIN_PACK;
  else process.env.SUBJECT_SKIN_PACK = flag;
}

/**
 * Renders one baseline page with the flag set.
 * @param name The baseline file name.
 * @param flag The flag value.
 * @returns The normalised HTML.
 */
async function renderPage(name: BaselineName, flag: string | undefined): Promise<string> {
  setFlag(flag);
  if (name === "home.html") return renderStudentHomeHtml();
  if (name === "lesson.html") return renderLessonStep3Html();
  return renderGamesHtml();
}

/**
 * Finds the pack markers of a markup text: a `subject-` class, the pack container class, a pack URL.
 * @param html The markup.
 * @returns The markers that the text holds.
 */
function packMarkers(html: string): string[] {
  return ["subject-", "cq-backdrop--pack", "/rpg/subjects/"].filter((marker) => html.includes(marker));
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
  mocks.stubTasks = false;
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
  mocks.listOwnedChallengeClasses.mockResolvedValue({ classes: [] });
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
  setFlag(ORIGINAL_FLAG);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the baseline files hold no pack marker (A4 precondition)", () => {
  it("names three non-empty baseline files with no `subject-`, no pack container class and no pack URL", () => {
    expect([...BASELINE_NAMES]).toEqual(["home.html", "lesson.html", "games.html"]);
    for (const name of BASELINE_NAMES) {
      const html = readBaseline(name);
      expect(html.length).toBeGreaterThan(0);
      expect(packMarkers(html)).toEqual([]);
    }
  });

  it("control: the marker scan reports each marker", () => {
    expect(packMarkers('<div class="subject-sign cq-backdrop--pack"><img src="/rpg/subjects/math/x.webp"></div>')).toEqual([
      "subject-",
      "cq-backdrop--pack",
      "/rpg/subjects/",
    ]);
    expect(packMarkers(normaliseHtml('<i class="subject-x"></i>'))).toEqual(["subject-"]);
  });
});

describe.each(OFF_FLAGS)("flag %j renders the baseline pages (AC-6)", (flag) => {
  it.each(BASELINE_NAMES)("%s equals its baseline and holds no pack marker", async (name) => {
    const html = await renderPage(name, flag);
    expect(html.length).toBeGreaterThan(0);
    expect(packMarkers(html)).toEqual([]);
    expect(html).toBe(readBaseline(name));
  });
});

describe("control: the flag on changes the pages (AC-6)", () => {
  beforeEach(() => {
    mocks.getStudentHome.mockResolvedValue({ ...fullHome, finishedLessons: 6 });
  });

  it.each(["zhongwen", "math"])("the home page differs from its baseline with the flag %s and shows the pack backdrop", async (flag) => {
    const html = await renderPage("home.html", flag);
    expect(html).not.toBe(readBaseline("home.html"));
    expect(html).toContain("cq-backdrop--pack");
    expect(html).toContain('data-place="guild-hall"');
    const scene = flag === "zhongwen" ? "shophouse-lane" : "market-square";
    expect(html).toContain(`/rpg/subjects/${flag}/${scene}-portrait-day.webp`);
    expect(html).toContain(`/rpg/subjects/${flag}/${scene}-landscape-night.webp`);
  });

  it.each(["zhongwen", "math"])("the lesson page differs from its baseline with the flag %s: the clearing backdrop, the band, the step-3 mount", async (flag) => {
    const html = await renderPage("lesson.html", flag);
    expect(html).not.toBe(readBaseline("lesson.html"));
    expect(html).toContain("cq-backdrop--pack");
    expect(html).toContain('data-place="clearing"');
    expect(html).toContain('data-testid="step-band"');
    if (flag === "zhongwen") {
      expect(html).toContain("/rpg/subjects/zhongwen/shophouse-lane-portrait-day.webp");
      expect(html).toContain('data-testid="script-column"');
      expect(html).not.toContain("subject-work-surface");
    } else {
      expect(html).toContain("/rpg/subjects/math/carpenter-yard-portrait-day.webp");
      expect(html).toContain("subject-work-surface");
      expect(html).not.toContain('data-testid="script-column"');
    }
  });

  it("the games catalogue differs from its baseline with the flag zhongwen: arena shows fresh-market", async () => {
    const html = await renderPage("games.html", "zhongwen");
    expect(html).not.toBe(readBaseline("games.html"));
    expect(html).toContain("cq-backdrop--pack");
    expect(html).toContain('data-place="arena"');
    expect(html).toContain("/rpg/subjects/zhongwen/fresh-market-portrait-day.webp");
  });

  it("the games catalogue keeps the shared arena files with the flag math (no arena mapping, D-15)", async () => {
    const html = await renderPage("games.html", "math");
    expect(html).toContain('data-place="arena"');
    expect(html).toContain("/rpg/backdrops/arena-p.webp");
    expect(html).not.toContain("/rpg/subjects/");
    expect(html).not.toContain("cq-backdrop--pack");
  });
});

describe("LessonProgressBar renders the steps 1 to 14 with no band when the flag is off (FR-6)", () => {
  const article14 = { id: "article-1", title: "A Test Story" } as never;
  const assignment = { id: "assignment-1", articleId: "article-1", article: article14 } as never;

  /**
   * Renders the progress bar at one step with task stubs.
   * @param step The lesson step that the stored progress opens.
   * @param pack The pack prop; undefined leaves the prop out.
   * @returns The container of the render.
   */
  async function renderBar(step: number, pack: "off" | "math" | undefined): Promise<HTMLElement> {
    mocks.stubTasks = true;
    mocks.fetch.mockResolvedValue({ ok: true, json: async () => ({ userLessonProgress: { progress: getLessonProgressForTask(step), timeSpent: 5 } }) });
    const Bar = LessonProgressBar as unknown as (props: Record<string, unknown>) => React.ReactElement;
    const props: Record<string, unknown> = { source: "assignment", assignment };
    if (pack !== undefined) props.pack = pack;
    const view = render(
      withMessages(
        <QuizContext.Provider value={{ timer: 5, setPaused: vi.fn(), setTimer: vi.fn() }}>
          <Bar {...props} />
        </QuizContext.Provider>,
        "en",
      ),
    );
    // The bar opens task 1 first and the stored progress opens the real step after a short timer.
    await waitFor(() => expect(view.container.querySelector(`[role="progressbar"][aria-valuenow="${step}"]`)).not.toBeNull(), { timeout: 3000 });
    expect(view.container.querySelector('[data-testid="task-stub"]')).not.toBeNull();
    return view.container;
  }

  it.each([undefined, "off"] as const)("shows the 14 steps, with 14 segments and no band, for pack %s", async (pack) => {
    for (let step = 1; step <= 14; step += 1) {
      const container = await renderBar(step, pack);
      const bar = container.querySelector('[role="progressbar"]')!;
      expect(bar).toHaveAttribute("aria-valuenow", String(step));
      expect(bar).toHaveAttribute("aria-valuemax", "14");
      expect(container.querySelectorAll(".lf-steps > span")).toHaveLength(14);
      expect(container.querySelectorAll("ol > li")).toHaveLength(14);
      expect(container.querySelectorAll('[data-testid="step-band"]')).toHaveLength(0);
      expect(packMarkers(container.innerHTML)).toEqual([]);
      cleanup();
    }
  });

  it("control: the Math pack at step 3 shows a band, so the scan above is not vacuous", async () => {
    const container = await renderBar(3, "math");
    expect(container.querySelectorAll('[data-testid="step-band"]')).toHaveLength(1);
  });
});

describe("the teacher quest page gives the form the shared list alone when the flag is off (FR-6)", () => {
  /**
   * Renders the teacher page and reads the ids that the form got.
   * @param flag The flag value.
   * @returns The template ids.
   */
  async function renderIds(flag: string | undefined): Promise<string[]> {
    setFlag(flag);
    mocks.user = { id: "t1", username: "kru", name: "Kru", role: "TEACHER", schoolId: "school-1", xp: 0, level: 1, cefrLevel: "A1" };
    mocks.form.mockClear();
    render(await TeacherQuestPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByTestId("quest-form")).toBeInTheDocument();
    return (mocks.form.mock.calls.at(-1)![0].templates as { id: string }[]).map((template) => template.id);
  }

  it.each(OFF_FLAGS)("the flag %j gives the four shared ids", async (flag) => {
    expect(await renderIds(flag)).toEqual(["goblin-raid", "bone-hall", "dragons-hall", "iron-golem"]);
  });

  it("control: the flag zhongwen adds the Ink Blot template", async () => {
    expect(await renderIds("zhongwen")).toEqual(["goblin-raid", "bone-hall", "dragons-hall", "iron-golem", "ink-blot-raid"]);
  });
});
