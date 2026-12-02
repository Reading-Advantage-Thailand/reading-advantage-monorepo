import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    // The P5.3 game-id test reads the domain `gameTypeEnum`. db must not depend on domain,
    // so the test run resolves the domain schema and its contract package from source.
    alias: {
      "@reading-advantage/domain/games/schema": source("../domain/src/games/schema.ts"),
      "@reading-advantage/game-contracts": source("../game-contracts/src/index.ts"),
    },
  },
  test: {
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/dist/**"],
    // PGlite WASM startup measured 2.6 to 8.9 s on this machine, above the 5 s default.
    testTimeout: 30000,
  },
});
