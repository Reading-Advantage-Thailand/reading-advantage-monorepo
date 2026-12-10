import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    exclude: [
      "dist/**",
      "node_modules/**",
      // The directory Red drafts fail by design until track 2 supplies the
      // directory stub. Track 2 removes these lines with the stub.
      // `fixture-rows.test.ts` passes and stays in the run.
      "src/directory/__tests__/access.test.ts",
      "src/directory/__tests__/licence-writers.test.ts",
      "src/directory/__tests__/membership-writers.test.ts",
      "src/directory/__tests__/memberships.test.ts",
      "src/directory/__tests__/port.test.ts",
      "src/directory/__tests__/school-area.test.ts",
      "src/directory/__tests__/seats.test.ts",
      "src/directory/__tests__/transfer.test.ts",
      "src/directory/__tests__/usernames.test.ts",
    ],
    setupFiles: ["./vitest.setup.ts"],
  },
});
