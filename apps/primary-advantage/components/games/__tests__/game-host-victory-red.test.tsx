// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithMessages } from "@/components/__tests__/helpers/render-with-messages";
import { GameHost } from "../game-host";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  awarded: undefined as unknown,
  launch: null as unknown,
  failureMessage: null as string | null,
  retry: vi.fn(),
  fetchAnswerAudio: vi.fn(async () => ({ content: [] })),
  rpg: {
    state: null as unknown,
    loading: false,
    pendingCosmeticId: null,
    failureMessage: null as string | null,
    newlyUnlockedCosmetics: [] as unknown[],
    beginSession: vi.fn(),
    refreshAfterSavedCompletion: vi.fn(async () => undefined),
    equip: vi.fn(),
    retry: vi.fn(),
  },
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@reading-advantage/advantage-play-kit/react", () => ({
  useStudentChallengeRun: () => ({ launch: mocks.launch, loading: false, failureMessage: mocks.failureMessage, retry: mocks.retry }),
  useStudentRpg: () => mocks.rpg,
}));
type RewardPanelProps = { assetUrls: Record<string, string>; credit?: string | null; labels?: { heading?: string } };
vi.mock("@reading-advantage/advantage-play-kit/presentation", () => ({
  RpgRewardDisclosure: ({ assetUrls, credit, labels }: RewardPanelProps) => <div data-testid="rpg-disclosure" data-icon={assetUrls["echo-staff"]} data-credit={String(credit)} data-heading={labels?.heading} />,
  RpgUnlockNotice: ({ assetUrls, credit, labels }: RewardPanelProps) => <div data-testid="rpg-unlock" data-icon={assetUrls["echo-staff"]} data-credit={String(credit)} data-heading={labels?.heading} />,
}));
vi.mock("@/lib/games/answer-audio", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/games/answer-audio")>()),
  fetchAnswerAudio: mocks.fetchAnswerAudio,
  offersAnswerAudio: () => false,
}));
vi.mock("@/components/rpg/live-gem", () => ({ announceXp: vi.fn() }));
vi.mock("@reading-advantage/game-cartridges-3d", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@reading-advantage/game-cartridges-3d")>();
  return { ...actual, GAMES: actual.GAMES.map((g) => ({ ...g, load: async () => ({ manifest: g.manifest }) })) };
});
vi.mock("@reading-advantage/advantage-play-kit-3d/react", () => ({
  StoryGameHost: (props: {
    input: { id: string } | unknown[];
    onPhase?: (phase: string) => void;
    onComplete: (result: unknown, outcome: string, evidence: unknown) => unknown;
    onExit: () => void;
  }) => (
    <div data-testid="kit">
      <button type="button" onClick={() => props.onPhase?.("playing")}>start</button>
      <button
        type="button"
        onClick={() =>
          (mocks.awarded = props.onComplete(
            { accuracy: 1, xp: 40, score: 800, correctAnswers: 8, totalAttempts: 8 },
            "complete",
            { schemaVersion: 1, kind: "story-game", gameId: "hero-vs-zombie", inputId: "saved", level: "A1", seed: 1, durationMs: 1000, items: [], practice: [] },
          ))
        }
      >
        finish-complete
      </button>
      <button
        type="button"
        onClick={() =>
          (mocks.awarded = props.onComplete(
            { accuracy: 0.5, xp: 40, score: 400, correctAnswers: 4, totalAttempts: 8 },
            "defeat",
            { schemaVersion: 1, kind: "story-game", gameId: "hero-vs-zombie", inputId: "saved", level: "A1", seed: 1, durationMs: 1000, items: [], practice: [] },
          ))
        }
      >
        finish-defeat
      </button>
      <button type="button" onClick={() => props.onPhase?.("results")}>results</button>
    </div>
  ),
}));

const word = (n: number) => ({ id: `w${n}`, term: `word${n}`, translation: `t${n}` });
const sentence = (n: number) => ({ id: `s${n}`, text: `The cat sleeps ${n}.`, words: ["The", "cat", "sleeps", `${n}.`] });
const practice = () => ({
  schemaVersion: 1 as const,
  id: "saved",
  level: "A1" as const,
  vocabulary: Array.from({ length: 10 }, (_, i) => word(i)),
  sentences: Array.from({ length: 8 }, (_, i) => sentence(i)),
});

const fetchMock = vi.fn(async () =>
  new Response(JSON.stringify({ xpEarned: 8, activityId: "a1", duplicate: false, status: 200 }), { status: 200 }),
);
const postedBody = () =>
  JSON.parse(
    (fetchMock.mock.calls.find((c) => (c as unknown as [string])[0] === "/api/v1/apk/complete") as unknown as [string, { body: string }])[1].body,
  );

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockClear();
  mocks.awarded = undefined;
  mocks.launch = null;
  mocks.failureMessage = null;
  mocks.rpg.state = null;
  mocks.push.mockClear();
});
afterEach(() => {
  cleanup();
});

describe("GameHost victory mapping (Red)", () => {
  it("posts victory false when the run ends early with outcome complete", async () => {
    const onResult = vi.fn();
    const onCompleted = vi.fn();
    renderWithMessages(
      <GameHost gameId="hero-vs-zombie" locale="en" ownerKey="student-7" input={practice()} onResult={onResult} onCompleted={onCompleted} />,
      { locale: "en" },
    );

    await screen.findByTestId("kit");
    fireEvent.click(screen.getByRole("button", { name: "start" }));
    fireEvent.click(screen.getByRole("button", { name: "finish-complete" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(postedBody().victory).toBe(false);
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ victory: false }));
    await waitFor(() => expect(onCompleted).toHaveBeenCalledWith(expect.objectContaining({ victory: false })));
  });

  it("posts victory false when the run ends with outcome defeat", async () => {
    const onResult = vi.fn();
    const onCompleted = vi.fn();
    renderWithMessages(
      <GameHost gameId="hero-vs-zombie" locale="en" ownerKey="student-7" input={practice()} onResult={onResult} onCompleted={onCompleted} />,
      { locale: "en" },
    );

    await screen.findByTestId("kit");
    fireEvent.click(screen.getByRole("button", { name: "start" }));
    fireEvent.click(screen.getByRole("button", { name: "finish-defeat" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(postedBody().victory).toBe(false);
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ victory: false }));
    await waitFor(() => expect(onCompleted).toHaveBeenCalledWith(expect.objectContaining({ victory: false })));
  });
});
