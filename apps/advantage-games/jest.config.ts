import type { Config } from 'jest'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import nextJest from 'next/jest.js'

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
  dir: './',
})

// Add any custom config to be passed to Jest
const config: Config = {
  coverageProvider: 'v8',
  testEnvironment: 'jsdom',
  // Add more setup options before each test is run
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^next/server$': '<rootDir>/src/__mocks__/next/server.ts',
    '^@reading-advantage/advantage-play-kit(/.*)?$': '<rootDir>/../../packages/advantage-play-kit/dist$1',
    '^@reading-advantage/game-cartridges/qc$': '<rootDir>/../../packages/game-cartridges/dist/existing-core-cutover-qc.js',
    '^@reading-advantage/game-cartridges$': '<rootDir>/../../packages/game-cartridges/dist/index.js',
    '^@reading-advantage/game-contracts$': '<rootDir>/../../packages/game-contracts/dist/index.js',
    '^@reading-advantage/utils(/.*)?$': '<rootDir>/../../packages/utils/dist$1',
    '^@reading-advantage/ui(/.*)?$': '<rootDir>/../../packages/ui/dist$1',
    '^@reading-advantage/avatar-kit$': '<rootDir>/../../packages/avatar-kit/dist/index.js',
    '^@reading-advantage/domain(/.*)?$': '<rootDir>/../../packages/domain/dist$1',
    '^@reading-advantage/api/routes/apk-challenges$': '<rootDir>/../../packages/api/dist/routes/apk-challenges/index.js',
    '^@reading-advantage/api/routes/auth$': '<rootDir>/../../packages/api/dist/routes/auth/index.js',
    '^@reading-advantage/auth(/.*)?$': '<rootDir>/../../packages/auth/dist$1',
    // The directory subpath resolves to dist/directory/index.js (package export), not dist/directory.
    '^@reading-advantage/types/directory$': '<rootDir>/../../packages/types/dist/directory/index.js',
    '^@reading-advantage/types(/.*)?$': '<rootDir>/../../packages/types/dist$1',
    // These two db subpaths do not follow the dist/<subpath> shape. Their real
    // targets come from the package exports map in packages/db/package.json.
    // The generic db rule below would resolve them to a path that does not exist.
    '^@reading-advantage/db/storytime/schema$':
      '<rootDir>/../../packages/db/dist/schema/storytime/index.js',
    '^@reading-advantage/db/marketing-constants$':
      '<rootDir>/../../packages/db/dist/schema/marketing-constants.js',
    '^@reading-advantage/db(/.*)?$': '<rootDir>/../../packages/db/dist$1',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(konva|react-konva)/)'
  ],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/tests/e2e/'
  ],
}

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
  const tsc = createRequire(tsConfigPath).resolve('typescript5/bin/tsc')
  const output = execFileSync(process.execPath, [tsc, '--showConfig', '--project', tsConfigPath, '--pretty', 'false'], {
    cwd: dirname(tsConfigPath),
    encoding: 'utf8',
  })
  return (JSON.parse(output) as { compilerOptions: Record<string, unknown> }).compilerOptions
}

const nextJestConfig = createJestConfig(config)

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
export default async (): Promise<Config> => {
  const resolved = await nextJestConfig()
  const compilerOptions = readTsconfigOptions(resolve('tsconfig.json'))
  for (const entry of Object.values(resolved.transform ?? {})) {
    if (Array.isArray(entry) && typeof entry[1] === 'object' && entry[1] !== null) {
      const options = entry[1] as { jsConfig?: { compilerOptions?: { pathsBasePath?: string } } }
      // next/jest finds `pathsBasePath` from the tsconfig chain. Keep its value.
      const pathsBasePath = options.jsConfig?.compilerOptions?.pathsBasePath
      options.jsConfig = { ...options.jsConfig, compilerOptions: { ...compilerOptions, pathsBasePath } }
    }
  }
  return resolved
}
