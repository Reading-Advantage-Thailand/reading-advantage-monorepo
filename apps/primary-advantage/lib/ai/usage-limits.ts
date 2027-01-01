import { consumeRateLimit, createInMemoryRateLimitStore } from "@reading-advantage/auth";

/** One per-user AI limit: how many calls fit in one window, and its environment settings. */
const AI_LIMITS = {
  chatbot: { maxVar: "PRIMARY_CHATBOT_LIMIT", windowVar: "PRIMARY_CHATBOT_LIMIT_WINDOW_SECONDS", max: 40, windowSeconds: 600 },
  feedback: { maxVar: "PRIMARY_FEEDBACK_LIMIT", windowVar: "PRIMARY_FEEDBACK_LIMIT_WINDOW_SECONDS", max: 20, windowSeconds: 600 },
} as const;

const store = createInMemoryRateLimitStore();

function positiveSetting(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Counts one AI call of one user. The count lives in process memory, so each server
 * instance counts on its own.
 * @param kind Which AI feature the user calls.
 * @param userId The signed-in user.
 * @returns True when the call fits the limit.
 */
export async function takeAiAllowance(kind: keyof typeof AI_LIMITS, userId: string): Promise<boolean> {
  const limit = AI_LIMITS[kind];
  const result = await consumeRateLimit(store, `ai:${kind}:${userId}`, {
    maxAttempts: positiveSetting(process.env[limit.maxVar], limit.max),
    windowMs: positiveSetting(process.env[limit.windowVar], limit.windowSeconds) * 1000,
  });
  return result.allowed;
}
