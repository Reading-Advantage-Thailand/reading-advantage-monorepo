import { describe, expect, it } from "vitest";

import { calculateGameXP, gameCompletionInputSchema } from "@reading-advantage/domain/games";

import { storyCompletionInput } from "../completion";

const evidence = {
  schemaVersion: 1 as const,
  kind: "story-game" as const,
  gameId: "potion-rush",
  inputId: "saved",
  level: "A0" as const,
  seed: 7,
  durationMs: 90_000,
  items: [],
  practice: [],
};

const result = { score: 120, accuracy: 1, correctAnswers: 5, totalAttempts: 5, xp: 10 };

describe("storyCompletionInput duration unit (Red)", () => {
  it("sends duration in milliseconds", () => {
    const input = storyCompletionInput("potion-rush", result, evidence, {
      startedAt: 1_000,
      now: 91_000,
      helper: false,
      victory: false,
      idempotencyKey: "6f1c2c3a-8f60-4c6e-9d3a-1a2b3c4d5e6f",
    });

    expect(input.duration).toBe(90_000);
  });

  it("does not give the speed bonus to a 90-second story run", () => {
    const input = storyCompletionInput("potion-rush", result, evidence, {
      startedAt: 1_000,
      now: 91_000,
      helper: false,
      victory: false,
      idempotencyKey: "6f1c2c3a-8f60-4c6e-9d3a-1a2b3c4d5e6f",
    });

    const parsed = gameCompletionInputSchema.parse(input);
    // 5 base + 2 accuracy + 0 victory + 0 speed (90_000ms is not < 60_000ms) = 7
    expect(calculateGameXP(parsed)).toBe(7);
  });
});
