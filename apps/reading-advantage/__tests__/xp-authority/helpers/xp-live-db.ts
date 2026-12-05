/**
 * Live Postgres harness for migration-backed XP tests.
 *
 * The `xp-live-db.sh` check starts an isolated container, migrates it with
 * the repo migrations, and runs the `xp-live` suites with `DATABASE_URL`
 * and `XP_LIVE_STRICT=1`. Without `DATABASE_URL` the suites skip with a
 * clear warning; under `XP_LIVE_STRICT=1` they fail loudly instead.
 */
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";
import * as schema from "@reading-advantage/db/schema";

export type LiveDb = ReturnType<typeof drizzle<typeof schema>>;

let cached: LiveDb | null = null;
let rawClient: { end: () => Promise<void> } | null = null;

/**
 * Returns the live drizzle client, creating it on first use.
 * @returns The drizzle client bound to `DATABASE_URL`.
 * @throws When `DATABASE_URL` is absent.
 */
export function liveDb(): LiveDb {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "xp-live: DATABASE_URL is required (run checks/xp-live-db.sh)",
    );
  }
  // App default pool size: concurrent awards must not starve it.
  const client = postgres(url, { max: 3 });
  rawClient = client as unknown as { end: () => Promise<void> };
  cached = drizzle(client, { schema });
  return cached;
}

/**
 * Closes the underlying live Postgres connection.
 * Call in `afterAll` so Jest exits cleanly.
 */
export async function closeLiveDb(): Promise<void> {
  if (rawClient) {
    const client = rawClient;
    rawClient = null;
    cached = null;
    await client.end();
  }
}

/**
 * Closes every database client a live suite can open: the helper pool
 * and the real `@reading-advantage/db` client created at import time.
 * Call in `afterAll`.
 */
export async function closeAllLiveClients(): Promise<void> {
  await closeLiveDb();
  try {
    const actual = jest.requireMock("@reading-advantage/db") as {
      client?: { end: () => Promise<unknown> };
    };
    if (actual && typeof actual.client?.end === "function") {
      await actual.client.end();
    }
  } catch {
    // No real client was created; nothing to close.
  }
}

/**
 * Installs the live database as the `db` object for one test file.
 * Creation is lazy, so suites without `DATABASE_URL` still import.
 * Call inside `jest.mock("@reading-advantage/db")` via `require`.
 * @returns A Jest-compatible module shape with the live `db`.
 */
export function installLiveDb(): { db: LiveDb } {
  const actual = jest.requireActual("@reading-advantage/db");
  let target: LiveDb | null = null;
  const get = (): LiveDb => {
    if (!target) target = liveDb();
    return target;
  };
  return new Proxy(actual as object, {
    get: (obj, prop) => {
      if (prop === "db") return get();
      return Reflect.get(obj, prop);
    },
  }) as unknown as { db: LiveDb };
}

const XP_TABLES = [
  "user_activity",
  "xp_logs",
  "game_rankings",
  "story_records",
  "short_answer_questions",
  "long_answer_questions",
  "multiple_choice_questions",
  "user_sentence_records",
  "user_word_records",
  "chapters",
  "stories",
  "articles",
  "users",
];

/**
 * Guards destructive fixtures: TRUNCATE runs only against the check's
 * own isolated container database.
 * @throws When the URL is not the script's marked isolated database.
 */
function requireIsolatedDb(): void {
  const url = process.env.DATABASE_URL ?? "";
  const marker = process.env.XP_LIVE_DB === "1";
  // Isolation markers: loopback host, xp_live_ database name, script marker.
  const parsed = /^postgresql:\/\/[^@]+@(?:127\.0\.0\.1|localhost|::1)(?::\d+)?\/(.+?)(?:\?.*)?$/.exec(url);
  const name = parsed?.[1] ?? "";
  if (!marker || !name.startsWith("xp_live_")) {
    throw new Error(
      "xp-live: refusing to run destructive fixtures without the isolated database markers (XP_LIVE_DB=1, loopback host, xp_live_ database name)",
    );
  }
}
export async function truncateXpTables(db: LiveDb): Promise<void> {
  requireIsolatedDb();
  await db.execute(
    sql.raw(`TRUNCATE TABLE ${XP_TABLES.join(", ")} RESTART IDENTITY CASCADE`),
  );
}

/**
 * Builds a signed-in request for the live suites.
 * @param userId Signed-in user id.
 * @param url Request URL.
 * @param body Optional JSON body for POST requests.
 * @returns The request with the session attached.
 */
export function liveReq(
  userId: string,
  url: string,
  body?: unknown,
): ExtendedNextRequest {
  const { NextRequest } = jest.requireActual("next/server") as typeof import(
    "next/server"
  );
  const NextRequestCtor = NextRequest as unknown as new (
    input: string | URL,
    init?: Record<string, unknown>,
  ) => ExtendedNextRequest;
  const init: Record<string, unknown> =
    body === undefined
      ? { method: "GET" }
      : { method: "POST", body: JSON.stringify(body) };
  const req = new NextRequestCtor(url, init);
  req.session = {
    user: { id: userId, role: "STUDENT", school_id: "school-a" },
  } as never;
  return req;
}

/** Wraps describe for live suites: skips without `DATABASE_URL`, fails under strict mode. */
export function liveDescribe(name: string, fn: () => void): void {
  if (process.env.DATABASE_URL) {
    describe(name, fn);
    return;
  }
  if (process.env.XP_LIVE_STRICT) {
    describe(name, () => {
      test("live database URL is configured", () => {
        throw new Error(
          "xp-live: DATABASE_URL is required (run checks/xp-live-db.sh)",
        );
      });
    });
    return;
  }
  describe.skip(name, () => {
    test("skipped without DATABASE_URL", () => undefined);
  });
  console.warn(`xp-live: skipping ${name} (DATABASE_URL is not set)`);
}
