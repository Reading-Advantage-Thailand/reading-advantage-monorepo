/**
 * In-process PostgreSQL test harness that replays the real Drizzle migrations (PGlite).
 *
 * Unlike `testDb.ts` (a focused DDL subset), this helper applies the migration
 * files of `packages/db/drizzle` in journal order, so the constraints of the
 * production schema are the ones under test: the `xp_logs` ledger key, the
 * `user_activity` key, and every table a route reads.
 *
 * `through` stops after one migration file. Use `through: "0075"` for the
 * `(user_id, activity_id)` ledger key that came before migration 0076.
 *
 * TEST-ONLY. PGlite is a devDependency and is imported only from test helpers.
 *
 * Usage:
 *   const h = await createMigratedTestDb();
 *   await h.db.insert(users).values(...);
 *   await h.close();
 */
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@reading-advantage/db";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

/** The migration folder, resolved from the app folder that vitest runs in. */
const MIGRATIONS_DIR = resolve(process.cwd(), "../../packages/db/drizzle");

export interface MigratedTestDb {
  /** The raw PGlite client, for SQL that has no Drizzle builder. */
  client: PGlite;
  /** Drizzle instance bound to the in-process PGlite database. */
  db: ReturnType<typeof drizzle<typeof schema>>;
  /** Tear down the PGlite instance. */
  close: () => Promise<void>;
}

/**
 * Boots a fresh in-process Postgres and applies the real Drizzle migrations.
 * @param options.through The last migration file to apply (inclusive), by its name prefix.
 * @returns The client, the Drizzle handle, and the close function.
 */
export async function createMigratedTestDb(
  options: { through?: string } = {},
): Promise<MigratedTestDb> {
  const client = new PGlite({ extensions: { pgcrypto } });
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    if (options.through && file > options.through) break;
    const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8")
      .split("--> statement-breakpoint")
      .join("\n");
    await client.exec(sql);
  }
  return {
    client,
    db: drizzle(client, { schema }),
    close: async () => {
      await client.close();
    },
  };
}
