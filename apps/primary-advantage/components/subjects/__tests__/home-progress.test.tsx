// @vitest-environment jsdom
/**
 * Contract for Green (Task 3.6, app side): the home progress of both packs.
 * - components/subjects/math/bridge-progress.tsx exports `BridgeProgress(props: { finished: number })`.
 *   Root `[data-testid="bridge-progress"]` with one `[data-testid="bridge-span"]` for each finished lesson,
 *   up to 14 (a count above 14 shows 14 spans; a count of 0 or below shows none).
 * - components/subjects/zhongwen/painted-signs.tsx exports `PaintedSigns(props: { finished: number })`.
 *   Root `[data-testid="painted-signs"]` with one `[data-testid="painted-sign"]` for each finished lesson,
 *   up to 14. A sign shows its lesson number (1, 2, 3 ...) as its only text: no headword (D-21).
 * - The home contract field is `finishedLessons` (a non-negative integer, see the domain test). The home page
 *   (`app/[locale]/(student)/student/home/page.tsx`) reads the flag with `subjectSkinPackFromEnv(process.env)`
 *   inside the page function (never at module load) and, for the pack `math`, renders
 *   `<BridgeProgress finished={home.finishedLessons} />` once; for `zhongwen`, `<PaintedSigns ...>` once;
 *   for `off` it renders neither.
 * - lib/student-view.ts: `previewHomeModel()` returns `finishedLessons: 0`.
 */
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createFormatter, createTranslator } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithMessages, type TestLocale } from "@/components/__tests__/helpers/render-with-messages";
import { previewHomeModel } from "@/lib/student-view";

const mocks = vi.hoisted(() => ({
  locale: "en" as "en" | "th",
  user: { id: "s1", username: "ann", name: "Ann", role: "STUDENT", schoolId: "school-1", xp: 0, level: 1, cefrLevel: "A1" } as Record<
    string,
    unknown
  > | null,
  getStudentHome: vi.fn(),
  awardPowerUps: vi.fn(async (): Promise<unknown[]> => []),
  getStudentClassBooks: vi.fn(async (): Promise<unknown[]> => []),
  getAvatarProfile: vi.fn(async (): Promise<unknown> => null),
  getStudentQuestCard: vi.fn(async (): Promise<unknown> => null),
  getVoiceEntitlement: vi.fn(async (): Promise<unknown> => ({ remainingSeconds: 300, budgetSeconds: 480, blockedBy: null })),
  leaderboard: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/session", () => ({ currentUser: async () => mocks.user, getCurrentUser: async () => mocks.user }));
vi.mock("@reading-advantage/db", () => ({ db: {} }));
vi.mock("@reading-advantage/domain/primary-home", () => ({ getStudentHome: mocks.getStudentHome }));
vi.mock("@reading-advantage/domain/primary-books", () => ({ getStudentClassBooks: mocks.getStudentClassBooks }));
vi.mock("@reading-advantage/domain/primary-avatar", () => ({
  getAvatarProfile: mocks.getAvatarProfile,
  getAvatarState: async () => {
    const profile = await mocks.getAvatarProfile();
    return { profile, gp: 0, level: 1, catalogVersion: "1.0.0", inventory: [], loadout: {} };
  },
}));
vi.mock("@reading-advantage/domain/primary-quest", () => ({ awardPowerUps: mocks.awardPowerUps, getStudentQuestCard: mocks.getStudentQuestCard }));
vi.mock("@reading-advantage/domain/primary-voice", () => ({ getVoiceEntitlement: mocks.getVoiceEntitlement, voiceConfigFromEnv: () => ({}) }));
vi.mock("@/server/controllers/schoolController", () => ({ getSchoolLeaderboardController: mocks.leaderboard }));
vi.mock("next-intl/server", async () => {
  const { testMessages: messages } = await import("@/components/__tests__/helpers/render-with-messages");
  return {
    getLocale: async () => mocks.locale,
    getTranslations: async (namespace?: string) =>
      createTranslator({ locale: mocks.locale, messages: messages[mocks.locale as TestLocale], namespace: namespace as never }),
    getFormatter: async () => createFormatter({ locale: mocks.locale, timeZone: "UTC" }),
  };
});
vi.mock("@/i18n/navigation", () => ({
  redirect: mocks.redirect,
  Link: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import StudentHomePage from "@/app/[locale]/(student)/student/home/page";

/**
 * Loads a module through a variable specifier and fails an assertion when the module is absent.
 * @param specifier The module path relative to this test file.
 * @param requirement The contract message shown when the module is absent.
 * @returns The loaded module.
 */
async function loadModule<T>(specifier: string, requirement: string): Promise<T> {
  try {
    return (await import(/* @vite-ignore */ specifier)) as T;
  } catch (error) {
    expect(error, requirement).toBeUndefined();
    throw error;
  }
}

/**
 * Loads the bridge component under test.
 * @returns The component.
 */
async function loadBridge(): Promise<typeof import("../math/bridge-progress").BridgeProgress> {
  const mod = await loadModule<typeof import("../math/bridge-progress")>(
    "../math/bridge-progress",
    "Red: components/subjects/math/bridge-progress.tsx must exist and export BridgeProgress",
  );
  expect(typeof mod.BridgeProgress).toBe("function");
  return mod.BridgeProgress;
}

/**
 * Loads the painted signs component under test.
 * @returns The component.
 */
async function loadSigns(): Promise<typeof import("../zhongwen/painted-signs").PaintedSigns> {
  const mod = await loadModule<typeof import("../zhongwen/painted-signs")>(
    "../zhongwen/painted-signs",
    "Red: components/subjects/zhongwen/painted-signs.tsx must exist and export PaintedSigns",
  );
  expect(typeof mod.PaintedSigns).toBe("function");
  return mod.PaintedSigns;
}

/**
 * Tells whether a text holds a hanzi or a Latin letter, that is, a headword.
 * @param text The sign text.
 * @returns True when the text is not a bare lesson number.
 */
function holdsHeadword(text: string): boolean {
  return !/^\d+$/.test(text.trim());
}

afterEach(cleanup);

describe("BridgeProgress (FR-5, AC-16)", () => {
  it.each([
    [0, 0],
    [1, 1],
    [6, 6],
    [14, 14],
    [15, 14],
    [40, 14],
    [-3, 0],
  ])("shows %i finished lessons as %i spans", async (finished, spans) => {
    const BridgeProgress = await loadBridge();
    const { container } = render(<BridgeProgress finished={finished} />);
    expect(container.querySelector('[data-testid="bridge-progress"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-testid="bridge-span"]')).toHaveLength(spans);
  });

  it("control: a different count gives a different span count", async () => {
    const BridgeProgress = await loadBridge();
    const six = render(<BridgeProgress finished={6} />).container.querySelectorAll('[data-testid="bridge-span"]').length;
    cleanup();
    const seven = render(<BridgeProgress finished={7} />).container.querySelectorAll('[data-testid="bridge-span"]').length;
    expect([six, seven]).toEqual([6, 7]);
  });
});

describe("PaintedSigns (FR-5, D-21, AC-16)", () => {
  it.each([
    [0, 0],
    [1, 1],
    [6, 6],
    [14, 14],
    [15, 14],
    [40, 14],
    [-3, 0],
  ])("shows %i finished lessons as %i signs", async (finished, signs) => {
    const PaintedSigns = await loadSigns();
    const { container } = render(<PaintedSigns finished={finished} />);
    expect(container.querySelector('[data-testid="painted-signs"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-testid="painted-sign"]')).toHaveLength(signs);
  });

  it("shows the lesson number only on each sign, with no headword", async () => {
    const PaintedSigns = await loadSigns();
    const { container } = render(<PaintedSigns finished={6} />);
    const texts = [...container.querySelectorAll('[data-testid="painted-sign"]')].map((sign) => sign.textContent ?? "");
    expect(texts).toHaveLength(6);
    expect(texts.map((text) => text.trim())).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(texts.filter(holdsHeadword)).toEqual([]);
  });

  it("control: the headword scan reports a hanzi and a Latin word", () => {
    expect(holdsHeadword("我")).toBe(true);
    expect(holdsHeadword("cat")).toBe(true);
    expect(holdsHeadword("3")).toBe(false);
  });
});

describe("the preview home model (lib/student-view.ts)", () => {
  it("gains the count of finished lessons, zero in Preview mode", () => {
    expect(previewHomeModel()).toMatchObject({ finishedLessons: 0 });
  });
});

const fullHome = {
  xp: 1250,
  level: 3,
  cefrLevel: "A2",
  streakDays: 4,
  finishedLessons: 6,
  todayLesson: null,
  continueReading: null,
};

const ORIGINAL_FLAG = process.env.SUBJECT_SKIN_PACK;

/**
 * Renders the student home page with the preview flag set.
 * @param flag The flag value; undefined removes the variable.
 * @returns The container of the render.
 */
async function renderHome(flag: string | undefined): Promise<HTMLElement> {
  if (flag === undefined) delete process.env.SUBJECT_SKIN_PACK;
  else process.env.SUBJECT_SKIN_PACK = flag;
  return renderWithMessages((await StudentHomePage()) as React.ReactElement, { locale: "en" }).container;
}

describe("the student home mounts the pack progress behind the flag (AC-16, AC-6)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = ((query: string) => ({ matches: true, media: query, addEventListener() {}, removeEventListener() {} })) as never;
    mocks.user = { id: "s1", username: "ann", name: "Ann", role: "STUDENT", schoolId: "school-1", xp: 0, level: 1, cefrLevel: "A1" };
    mocks.getStudentHome.mockResolvedValue(fullHome);
    mocks.leaderboard.mockResolvedValue({ success: true, data: { schoolName: "Wat School", results: [] } });
  });
  afterEach(() => {
    if (ORIGINAL_FLAG === undefined) delete process.env.SUBJECT_SKIN_PACK;
    else process.env.SUBJECT_SKIN_PACK = ORIGINAL_FLAG;
  });

  it("math: one bridge with six spans and no signs", async () => {
    const container = await renderHome("math");
    expect(container.querySelectorAll('[data-testid="bridge-progress"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-testid="bridge-span"]')).toHaveLength(6);
    expect(container.querySelector('[data-testid="painted-signs"]')).toBeNull();
  });

  it("zhongwen: one row of painted signs with six signs and no bridge", async () => {
    const container = await renderHome("zhongwen");
    expect(container.querySelectorAll('[data-testid="painted-signs"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-testid="painted-sign"]')).toHaveLength(6);
    expect(container.querySelector('[data-testid="bridge-progress"]')).toBeNull();
  });

  it("shows the real count of a student with more than 14 finished lessons as 14 spans", async () => {
    mocks.getStudentHome.mockResolvedValue({ ...fullHome, finishedLessons: 17 });
    const container = await renderHome("math");
    expect(container.querySelectorAll('[data-testid="bridge-span"]')).toHaveLength(14);
  });

  it.each([undefined, "off", "", "bogus", "Math", "math "])("shows neither progress for the flag %j", async (flag) => {
    const container = await renderHome(flag);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ann");
    expect(container.querySelector('[data-testid="bridge-progress"]')).toBeNull();
    expect(container.querySelector('[data-testid="painted-signs"]')).toBeNull();
  });
});
