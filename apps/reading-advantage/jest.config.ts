import type { Config } from "jest";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
  dir: "./",
});

// Add any custom config to be passed to Jest
const config: Config = {
  coverageProvider: "v8",
  // Add more setup options before each test is run
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts", "<rootDir>/jest.signin-parity-env.ts"],
  testEnvironment: "jsdom",
  testPathIgnorePatterns: ["<rootDir>/tests/e2e/"],
  // The standalone build copies another app's manual next/server mock under
  // .next. Keep that build output out of the haste map so Jest loads the real module.
  modulePathIgnorePatterns: ["<rootDir>/.next/"],
  transformIgnorePatterns: ["/node_modules/(?!next-intl|use-intl)/"],
  moduleNameMapper: {
    "^oxc-parser$": "<rootDir>/test-support/oxc-parser.cjs",
    "^@reading-advantage/advantage-play-kit$": "<rootDir>/../../packages/advantage-play-kit/src/index.ts",
    "^@reading-advantage/advantage-play-kit/(react|presentation)$": "<rootDir>/../../packages/advantage-play-kit/dist/$1/index.js",
    "^@reading-advantage/game-cartridges/qc$": "<rootDir>/../../packages/game-cartridges/src/existing-core-cutover-qc.ts",
    "^@reading-advantage/game-cartridges/(.*)$": "<rootDir>/../../packages/game-cartridges/src/$1.ts",
    "^@reading-advantage/game-contracts$": "<rootDir>/../../packages/game-contracts/src/index.ts",
    "^@reading-advantage/utils$": "<rootDir>/../../packages/utils/src/index.ts",
    "^@reading-advantage/utils/ffmpeg-process$": "<rootDir>/../../packages/utils/src/ffmpeg-process.ts",
    "^@reading-advantage/codecamp-knowledge$": "<rootDir>/../../packages/codecamp-knowledge/src/index.ts",
    "^@reading-advantage/codecamp-knowledge/(.*)$": "<rootDir>/../../packages/codecamp-knowledge/src/$1.ts",
    "^@reading-advantage/activity-runtime$": "<rootDir>/../../packages/activity-runtime/src/index.ts",
    "^@reading-advantage/activity-runtime/(.*)$": "<rootDir>/../../packages/activity-runtime/src/$1.ts",
    "^@reading-advantage/activity-tutorial$": "<rootDir>/../../packages/activity-tutorial/src/index.ts",
    "^@reading-advantage/activity-tutorial/(.*)$": "<rootDir>/../../packages/activity-tutorial/src/$1.ts",
    "^@reading-advantage/knowledge-space-core$": "<rootDir>/../../packages/knowledge-space-core/src/index.ts",
    "^@reading-advantage/practice-core/contract$": "<rootDir>/../../packages/practice-core/src/practice/contract.ts",
    "^@reading-advantage/practice-core/srs-rating$": "<rootDir>/../../packages/practice-core/src/practice/srs-rating.ts",
    "^@reading-advantage/practice-core/timing-baseline$": "<rootDir>/../../packages/practice-core/src/practice/timing-baseline.ts",
    "^@reading-advantage/practice-core/(.*)$": "<rootDir>/../../packages/practice-core/src/$1.ts",
    "^@reading-advantage/avatar-kit$": "<rootDir>/../../packages/avatar-kit/src/index.ts",
    "^@reading-advantage/srs-engine$": "<rootDir>/../../packages/srs-engine/src/index.ts",
    "^@reading-advantage/sales-knowledge$": "<rootDir>/../../packages/sales-knowledge/src/index.ts",
    "^@reading-advantage/ui$": "<rootDir>/../../packages/ui/src/index.ts",
    "^@reading-advantage/auth-client$": "<rootDir>/../../packages/auth-client/src/index.ts",
    "^@reading-advantage/auth$": "<rootDir>/../../packages/auth/src/index.ts",
    "^@reading-advantage/db$": "<rootDir>/../../packages/db/src/index.ts",
    "^@reading-advantage/db/legacy-ids$": "<rootDir>/../../packages/db/src/legacy-reading-transform/ids.ts",
    "^@reading-advantage/db/schema$": "<rootDir>/../../packages/db/src/schema/index.ts",
    "^@reading-advantage/db/seed$": "<rootDir>/../../packages/db/src/seed/index.ts",
    "^@reading-advantage/storage$": "<rootDir>/../../packages/storage/src/index.ts",
    "^@reading-advantage/api$": "<rootDir>/../../packages/api/src/index.ts",
    "^@reading-advantage/api/routes/auth$": "<rootDir>/../../packages/api/src/routes/auth/index.ts",
    "^@reading-advantage/api/routes/apk-challenges$": "<rootDir>/../../packages/api/src/routes/apk-challenges/index.ts",
    "^@reading-advantage/types$": "<rootDir>/../../packages/types/src/index.ts",
    "^@reading-advantage/domain$": "<rootDir>/../../packages/domain/src/index.ts",
    "^@reading-advantage/domain/games/schema$": "<rootDir>/../../packages/domain/src/games/schema.ts",
    "^@reading-advantage/domain/games$": "<rootDir>/../../packages/domain/src/games/index.ts",
    "^@reading-advantage/domain/rpg$": "<rootDir>/../../packages/domain/src/rpg/index.ts",
    "^@reading-advantage/domain/challenges$": "<rootDir>/../../packages/domain/src/challenges/index.ts",
    "^@reading-advantage/ai$": "<rootDir>/../../packages/ai/src/index.ts",
    "^@reading-advantage/ai/internal-sdk$": "<rootDir>/../../packages/ai/src/internal-sdk.ts",
    "^@/(.*)$": "<rootDir>/$1",
    "^(\\.{1,2}/.*)\\.js$": "$1",
  },
};

/**
 * Reads the tsconfig compiler options with the `tsc --showConfig` CLI of the TypeScript 5.9.3 copy (`typescript5`).
 * With TypeScript 7 at the root, `next/jest` runs the root `tsc --showConfig`. That output holds only the
 * options that the files set (23 keys). The 5.9.3 output also holds the derived options, for example
 * `alwaysStrict` and `strictNullChecks` for `strict`, and the `plugins` entry (38 keys). The swc jest
 * transform of the control receives the larger set, so this read repeats the call with the 5.9.3 CLI.
 * @param tsConfigPath Absolute path of the tsconfig file.
 * @returns The compiler options of the tsconfig.
 */
function readTsconfigOptions(tsConfigPath: string): Record<string, unknown> {
  const tsc = createRequire(tsConfigPath).resolve("typescript5/bin/tsc");
  const output = execFileSync(process.execPath, [tsc, "--showConfig", "--project", tsConfigPath, "--pretty", "false"], {
    cwd: dirname(tsConfigPath),
    encoding: "utf8",
  });
  return (JSON.parse(output) as { compilerOptions: Record<string, unknown> }).compilerOptions;
}

config.testPathIgnorePatterns?.push(
  "<rootDir>/__tests__/controllers/helpers/",
  "<rootDir>/__tests__/xp-authority/helpers/",
  "<rootDir>/__tests__/proxy/proxy-entry.ts",
);

const nextJestConfig = createJestConfig(config);

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
export default async (): Promise<Config> => {
  const resolved = await nextJestConfig();
  // next/jest ignores node_modules for the transform. The FR-4 provider tests render the real
  // `NextIntlClientProvider`, and next-intl ships ESM only, so it and its ESM-only dependencies need the transform.
  const ignore = "/node_modules/(?!.pnpm)(?!(";
  const patterns = resolved.transformIgnorePatterns ?? [];
  if (!patterns.some((p) => p.startsWith(ignore))) throw new Error("next/jest changed its transformIgnorePatterns shape");
  resolved.transformIgnorePatterns = patterns.map((p) => (p.startsWith(ignore) ? p.replace(ignore, `${ignore}next-intl|use-intl|icu-minify|intl-messageformat|@formatjs/[^/]+|`) : p));
  const compilerOptions = readTsconfigOptions(resolve("tsconfig.json"));
  for (const entry of Object.values(resolved.transform ?? {})) {
    if (Array.isArray(entry) && typeof entry[1] === "object" && entry[1] !== null) {
      const options = entry[1] as { jsConfig?: { compilerOptions?: { pathsBasePath?: string } } };
      // next/jest finds `pathsBasePath` from the tsconfig chain. Keep its value.
      const pathsBasePath = options.jsConfig?.compilerOptions?.pathsBasePath;
      options.jsConfig = { ...options.jsConfig, compilerOptions: { ...compilerOptions, pathsBasePath } };
    }
  }
  return resolved;
};
