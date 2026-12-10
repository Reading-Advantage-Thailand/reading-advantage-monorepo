import { defineConfig } from "drizzle-kit";

// `generate` does not connect; the RFC 2606 host makes missing production
// credentials unmistakable. Runtime migrations never import this config.
const GENERATION_ONLY_UNREACHABLE_URL =
  "postgresql://configuration-required@generation-only.invalid/school_directory";

/**
 * The Drizzle config of the directory database.
 *
 * The directory has its own database, its own roles, and its own migrations.
 * The schema points at the directory schema folder. The output folder stays
 * empty until track 3 creates the database and runs a first generation.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/directory/schema/index.ts",
  out: "./directory/drizzle",
  dbCredentials: {
    url:
      process.env.DIRECTORY_DATABASE_URL ??
      GENERATION_ONLY_UNREACHABLE_URL,
  },
  strict: true,
  verbose: true,
});
