import { describe, expect, it } from "vitest";
import type { ReadToSelectAudioEvidence, StudentChallengeRunLaunch } from "@reading-advantage/game-contracts";

import { calculateGameXP, gameCompletionInputSchema } from "@reading-advantage/domain/games";

import { gameFor } from "../catalog";
import { hostCompletionInput } from "../completion";

const game = gameFor("hero-vs-zombie")!;
const result = { accuracy: 1, xp: 40, score: 800, correctAnswers: 8, totalAttempts: 8 };
const evidence = {
  schemaVersion: 1 as const,
  kind: "story-game" as const,
  gameId: "hero-vs-zombie",
  inputId: "vocabulary",
  level: "A1" as const,
  seed: 29,
  durationMs: 90_000,
  items: [],
  practice: [],
};
const modality = {
  modality: "reading" as const,
  promptLocale: "th-TH" as const,
  answerLocale: "en-US" as const,
  promptField: "translation" as const,
  answerField: "term" as const,
  scored: true as const,
};
const launch = {
  runId: "22222222-2222-4222-8222-222222222222",
  challengeId: "33333333-3333-4333-8333-333333333333",
  userId: "student-7",
  challenge: {
    id: "33333333-3333-4333-8333-333333333333",
    classId: "44444444-4444-4444-8444-444444444444",
    title: "Week 3",
    gameId: "wizard-vs-zombie",
    gameVersion: "2026-10-06.1",
    contentMode: "vocabulary",
    contentLocale: "th",
    contentItemCount: 2,
    seed: 29,
    difficulty: "medium",
    modality,
    startsAt: "2026-10-06T00:00:00.000Z",
    expiresAt: "2026-10-13T00:00:00.000Z",
    target: 100,
    contributionCount: 0,
  },
  content: { mode: "vocabulary", items: [{ term: "apple", translation: "แอปเปิล" }, { term: "river", translation: "แม่น้ำ" }] },
  issuedAt: "2026-10-06T10:00:00.000Z",
  expiresAt: "2026-10-06T11:00:00.000Z",
} as unknown as StudentChallengeRunLaunch;

describe("completion duration unit (Red)", () => {
  it("sends practice run duration in milliseconds", () => {
    const body = hostCompletionInput(game, null, result, evidence, {
      startedAt: 1_000,
      now: 91_000,
      victory: true,
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
    });

    expect(body.duration).toBe(90_000);
  });

  it("sends challenge run duration in milliseconds", () => {
    const body = hostCompletionInput(game, launch, result, evidence, {
      startedAt: 1_000,
      now: 91_000,
      victory: true,
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
    });

    expect(body.duration).toBe(90_000);
  });

  it("sends answer-audio run duration in milliseconds", () => {
    const answerEvidence = {
      schemaVersion: 1,
      declaredModality: "read-to-select-audio",
      effectiveModality: "read-to-select-audio",
      promptLocale: "th-TH",
      answerLocale: "en-US",
      promptField: "translation",
      answerField: "term",
      itemCount: 2,
      questions: [
        {
          questionPosition: 0,
          promptItemPosition: 0,
          selectionAttempts: [
            { attemptIndex: 0, clipItemPosition: 0, playbackResult: "completed", submitted: true, completedQuestion: true },
          ],
        },
        {
          questionPosition: 1,
          promptItemPosition: 1,
          selectionAttempts: [
            { attemptIndex: 0, clipItemPosition: 1, playbackResult: "completed", submitted: true, completedQuestion: true },
          ],
        },
      ],
      replayCounts: [],
      audioFailures: [],
    } as ReadToSelectAudioEvidence;

    const body = hostCompletionInput(
      game,
      null,
      { ...result, correctAnswers: 2, totalAttempts: 2, accuracy: 1 },
      evidence,
      { startedAt: 1_000, now: 91_000, victory: true, idempotencyKey: "11111111-1111-4111-8111-111111111111" },
      answerEvidence,
    );

    expect(body.duration).toBe(90_000);
  });

  it("does not give the speed bonus to a 90-second perfect story run", () => {
    const fiveCorrect = hostCompletionInput(
      game,
      null,
      { accuracy: 1, xp: 10, score: 100, correctAnswers: 5, totalAttempts: 5 },
      evidence,
      { startedAt: 1_000, now: 91_000, victory: false, idempotencyKey: "11111111-1111-4111-8111-111111111112" },
    );

    const parsed = gameCompletionInputSchema.parse(fiveCorrect);
    // 5 base + 2 accuracy + 0 victory + 0 speed (90_000ms is not < 60_000ms) = 7
    expect(calculateGameXP(parsed)).toBe(7);
  });
});
