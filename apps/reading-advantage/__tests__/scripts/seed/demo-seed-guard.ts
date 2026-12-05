/** @jest-environment node */

/**
 * Decides whether a database URL may be used by the demo seed.
 * @param url The DATABASE_URL value.
 * @param env Environment overrides, used by tests.
 * @returns True when the demo seed may write to the target.
 */
export function isDemoSeedTargetAllowed(
  url: string,
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.ALLOW_DEMO_SEED_REMOTE === "1") {
    return true;
  }
  if (typeof url !== "string" || url.trim() === "") {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.searchParams.has("host") || parsed.searchParams.has("hostaddr")) {
    return false;
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return [
    "localhost",
    "127.0.0.1",
    "::1",
    "host.containers.internal",
  ].includes(hostname);
}

// The module holds no test cases; it is helper code for the Red guard suite.
it("demo seed guard helper is importable", () => {
  expect(isDemoSeedTargetAllowed("localhost")).toBe(false);
});
