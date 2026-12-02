/**
 * Green test: a valid game save refreshes the server layout, so the header XP total rises.
 *
 * Track: reading_standard_base_20261126. Task: P4.8b. Finding F2 of Review A (run 7003).
 *
 * The header XP total comes from the server layout. AppLayout reads `user.xp` from the server and
 * ProgressBar displays that prop. A client-only save never re-renders the layout, so the header
 * keeps the old total until a navigation or a reload. The article answer path uses
 * `router.refresh()` from next/navigation for the same reason; the game host must do the same.
 *
 * This file is Green-owned. It does not replace or edit the committed Red test file
 * `StudentCartridgeHost.test.tsx`.
 */

import { render, screen } from "@testing-library/react";

const mockRefresh = jest.fn();
const mockCartridgeLoader = jest.fn();
const mockUseStudentRpg = jest.fn();
const mockUseStudentChallengeRun = jest.fn();
const mockRpgRewardDisclosure = jest.fn((props: { state: unknown; failureMessage?: string | null }) => (
  <div data-testid="rpg-reward-disclosure">{props.failureMessage ?? "confirmed rewards"}</div>
));
const mockRpgUnlockNotice = jest.fn((props: { cosmetics: readonly { name: string }[]; failureMessage?: string | null }) => (
  <div data-testid="rpg-unlock-notice">{props.failureMessage ?? "unlocked cosmetics"}</div>
));
const mockAPKGameHost = jest.fn(
  (props: {
    input: unknown;
    onComplete: (
      result: unknown,
      outcome: string,
      evidence?: unknown,
    ) => Promise<{ xpEarned: number; duplicate: boolean }>;
  }) => <div data-testid="apk-game-host">{JSON.stringify(props.input ?? {})}</div>,
);

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh, push: jest.fn(), replace: jest.fn() }),
}));

jest.mock("next/dynamic", () => ({
  __esModule: true,
  default: () => (props: Parameters<typeof mockAPKGameHost>[0]) => mockAPKGameHost(props),
}));

jest.mock("@reading-advantage/game-cartridges", () => ({
  CARTRIDGE_CHALLENGE_CAPABILITIES: {
    "dragon-flight": { version: "2026-09-09.1", inputMode: "vocabulary", modalities: ["reading"] },
  },
  cartridgeLoaders: {
    "dragon-flight": (...args: unknown[]) => mockCartridgeLoader(...args),
  },
  createCatalogStandardEdition: () => ({ id: "catalog-standard-pack" }),
}));

jest.mock("@reading-advantage/advantage-play-kit/react", () => ({
  useStudentRpg: (...args: unknown[]) => mockUseStudentRpg(...args),
  useStudentChallengeRun: (...args: unknown[]) => mockUseStudentChallengeRun(...args),
}));

jest.mock("@reading-advantage/advantage-play-kit/presentation", () => ({
  RpgRewardDisclosure: (props: { state: unknown; failureMessage?: string | null }) => mockRpgRewardDisclosure(props),
  RpgUnlockNotice: (props: { cosmetics: readonly { name: string }[]; failureMessage?: string | null }) => mockRpgUnlockNotice(props),
  resolveRpgRewardAssetUrls: () => ({
    "apprentice-wand": "/assets/apk/standard-pack-qc/rpg-apprentice-wand.png",
  }),
}));

jest.mock("@reading-advantage/advantage-play-kit/responsive", () => ({
  DEFAULT_RESPONSIVE_LAYOUT_CONFIG: {},
  resolveBrowserSafeAreaInsets: jest.fn(),
}), { virtual: true });

jest.mock("./apk-host-layout", () => ({
  APK_HOST_LAYOUT_CLASS: "apk-host-layout",
  APK_HOST_RESPONSIVE_OPTIONS: {
    inputCapabilities: { touch: true, pointer: true, keyboard: true },
  },
}));

import { StudentCartridgeHost } from "./StudentCartridgeHost";

const gameResult = {
  score: 100,
  accuracy: 1,
  correctAnswers: 1,
  totalAttempts: 1,
  xp: 20,
};

describe("StudentCartridgeHost server layout refresh (P4.8b F2)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseStudentRpg.mockReturnValue({
      state: null,
      loading: false,
      pendingCosmeticId: null,
      failureMessage: null,
      newlyUnlockedCosmetics: [],
      beginSession: jest.fn(),
      refreshAfterSavedCompletion: jest.fn().mockResolvedValue(undefined),
      equip: jest.fn().mockResolvedValue(undefined),
      retry: jest.fn().mockResolvedValue(undefined),
    });
    mockUseStudentChallengeRun.mockReturnValue({
      launch: null, loading: false, failureMessage: null, retry: jest.fn(),
    });
    mockCartridgeLoader.mockResolvedValue({
      manifest: { id: "dragon-flight", inputMode: "vocabulary", requiredAssetBindings: [] },
      standardExperience: {
        definition: { briefing: {}, tutorial: {}, debrief: {} },
        createTutorialActionDriver: jest.fn(),
      },
      createGameConfig: jest.fn(() => ({ scene: {} })),
    });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({
        mode: "vocabulary",
        source: "student-flashcards",
        requestedTargetLocale: "th",
        selectedTargetLocales: ["th"],
        content: [{ term: "river", translation: "แม่น้ำ" }],
      }),
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("refreshes the server layout after a valid save, so the header XP total rises", async () => {
    render(
      <StudentCartridgeHost
        cartridgeId="dragon-flight"
        description="Choose the correct gate."
        inputMode="vocabulary"
        locale="en"
        title="Dragon Flight"
      />,
    );
    await screen.findByTestId("apk-game-host");
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValue({
        xpEarned: 20,
        activityId: "game:dragon-flight:10000000-0000-4000-8000-000000000001",
        duplicate: false,
        status: 200,
        completionId: "6a69ff55-80e7-4d67-8428-c7da4ccd9905",
      }),
    });

    await expect(
      mockAPKGameHost.mock.calls.at(-1)?.[0].onComplete(gameResult, "victory"),
    ).resolves.toEqual({ xpEarned: 20, duplicate: false });

    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it("does not refresh the server layout after an invalid response", async () => {
    render(
      <StudentCartridgeHost
        cartridgeId="dragon-flight"
        description="Choose the correct gate."
        inputMode="vocabulary"
        locale="en"
        title="Dragon Flight"
      />,
    );
    await screen.findByTestId("apk-game-host");
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValue({}),
    });

    await expect(
      mockAPKGameHost.mock.calls.at(-1)?.[0].onComplete(gameResult, "victory"),
    ).rejects.toThrow("The game-progress response is invalid.");

    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
