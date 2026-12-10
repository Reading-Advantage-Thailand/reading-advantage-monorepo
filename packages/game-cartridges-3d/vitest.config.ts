import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    clearMocks: true,
    restoreMocks: true,
    // the ported typing-duel tests cold-import the whole game on a loaded CI runner
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
