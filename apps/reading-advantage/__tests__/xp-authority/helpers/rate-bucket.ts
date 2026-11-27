/**
 * Faithful 5-credits-in-15-minutes model of `consumeRateLimit` for Red tests.
 *
 * The mock keeps one bucket per rate-limit key (`username:xp:<userId>:<type>`)
 * and honors `maxAttempts`/`windowMs` from the passed config, so the sixth
 * award in a window returns `{ allowed: false, retriesAfter }`. Call
 * `resetRateBuckets()` in `beforeEach`.
 */

interface Bucket {
  count: number;
  start: number;
}

const buckets = new Map<string, Bucket>();

/**
 * Builds the mocked `@reading-advantage/auth` module shape. Call inside
 * `jest.mock("@reading-advantage/auth")` via `require`.
 * @returns The actual auth module with a faithful `consumeRateLimit`.
 */
export function installFaithfulRateLimit(): Record<string, unknown> {
  const actual = jest.requireActual("@reading-advantage/auth") as Record<string, unknown>;
  return {
    ...actual,
    consumeRateLimit: jest.fn(
      async (
        _store: unknown,
        key: string,
        config: { windowMs: number; maxAttempts: number },
      ) => {
        const now = Date.now();
        const entry = buckets.get(key);
        if (!entry || now - entry.start > config.windowMs) {
          buckets.set(key, { count: 1, start: now });
          return { allowed: true };
        }
        entry.count += 1;
        if (entry.count <= config.maxAttempts) return { allowed: true };
        return {
          allowed: false,
          retriesAfter: Math.max(
            1,
            Math.ceil((config.windowMs - (now - entry.start)) / 1000),
          ),
        };
      },
    ),
  };
}

/** Clears every rate-limit bucket. Call in `beforeEach`. */
export function resetRateBuckets(): void {
  buckets.clear();
}
