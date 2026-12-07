/**
 * Reading Vertex ADC Red tests (credential_rotation_20261206, task 1.2a).
 *
 * Proves `apps/reading-advantage/utils/google.ts` uses Application Default
 * Credentials when VERTEX_CLIENT_EMAIL or VERTEX_PRIVATE_KEY is unset or
 * empty, and still passes the explicit credentials when BOTH are set.
 *
 * Why this file exists: `utils/google.ts:8-17` always passes
 * `googleAuthOptions.credentials` with `private_key: ... || ""`, so an
 * unset key arrives as an explicit empty-string credential and GoogleAuth
 * never falls back to ADC. `packages/ai` already handles the empty key
 * (`client.ts:71-76`, `providers/vertex.ts:35-48`, `vertex-adc.test.ts`);
 * the app path bypasses it.
 *
 * Falsification: at the base commit every ADC assertion fails because the
 * factory receives `{ client_email: undefined, private_key: "" }` instead
 * of no `credentials` object. After the Green fix the ADC rows pass and
 * the key-pair row keeps passing. Re-introducing the always-present
 * credentials object turns the ADC rows red again.
 *
 * No real credential appears here. Every value is a fake placeholder on
 * the reserved `.invalid` domain. No test calls a real model, a real
 * Google endpoint, or gcloud.
 *
 * @jest-environment node
 */

var vertexFactoryMock: jest.Mock;

jest.mock("@reading-advantage/ai/internal-sdk", () => ({
  createVertex: (vertexFactoryMock = jest.fn(() => ({ fakeVertexClient: true }))),
  createGoogleGenerativeAI: jest.fn(() => ({})),
}));

/** Fake client email on the reserved `.invalid` domain. Never a real account. */
const FAKE_CLIENT_EMAIL = "vertex-test@fake-project-adc.iam.invalid";
/** Fake private key. The `\n` stays escaped, as a real key file delivers it. */
const FAKE_PRIVATE_KEY = "FAKE-PRIVATE-KEY-LINE-1\\nFAKE-PRIVATE-KEY-LINE-2";
/** The same fake key with real newlines, as the app converts it today. */
const FAKE_PRIVATE_KEY_CONVERTED = "FAKE-PRIVATE-KEY-LINE-1\nFAKE-PRIVATE-KEY-LINE-2";
/** Fake project id. No real Google Cloud project is named. */
const FAKE_PROJECT = "fake-project-adc-test";

const ENVS = ["VERTEX_CLIENT_EMAIL", "VERTEX_PRIVATE_KEY", "FIREBASE_PROJECT_ID"] as const;

type EnvSnapshot = Record<string, string | undefined>;

/** Shape this file reads from the mocked vertex factory options. */
interface FactoryOptions {
  project?: unknown;
  location?: unknown;
  googleAuthOptions?: { credentials?: Record<string, unknown> };
}

function snapshotEnv(): EnvSnapshot {
  const snap: EnvSnapshot = {};
  for (const key of ENVS) {
    snap[key] = process.env[key];
  }
  return snap;
}

function restoreEnv(snap: EnvSnapshot): void {
  for (const key of ENVS) {
    const value = snap[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

function setEnv(next: Record<string, string | undefined>): void {
  for (const key of ENVS) {
    const value = next[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

/**
 * Load a fresh copy of `@/utils/google` under the current `process.env`.
 * The module builds the client at import time, so each case resets the
 * module registry, clears the factory mock, then requires the module.
 */
function loadGoogleModule(): { options: FactoryOptions | undefined; thrown: unknown } {
  jest.resetModules();
  const sdk = jest.requireMock("@reading-advantage/ai/internal-sdk") as {
    createVertex: jest.Mock;
  };
  sdk.createVertex.mockClear();
  sdk.createVertex.mockReturnValue({ fakeVertexClient: true });
  let thrown: unknown;
  try {
    require("@/utils/google");
  } catch (error) {
    thrown = error;
  }
  const calls = (sdk.createVertex as jest.Mock).mock.calls;
  const options = calls.length > 0 ? (calls[0][0] as FactoryOptions) : undefined;
  return { options, thrown };
}

/** Collect every console string a callback writes. */
function captureConsole(run: () => void): string[] {
  const lines: string[] = [];
  const kinds = ["log", "warn", "error", "debug", "info"] as const;
  const spies = kinds.map((kind) =>
    jest.spyOn(console, kind).mockImplementation((...args: unknown[]) => {
      lines.push(
        args
          .map((arg) => {
            try {
              return typeof arg === "string" ? arg : JSON.stringify(arg);
            } catch {
              return String(arg);
            }
          })
          .join(" ")
      );
    })
  );
  try {
    run();
  } finally {
    for (const spy of spies) {
      spy.mockRestore();
    }
  }
  return lines;
}

describe("reading vertex client uses ADC when the key is unset (Red)", () => {
  let saved: EnvSnapshot;

  beforeEach(() => {
    saved = snapshotEnv();
  });

  afterEach(() => {
    restoreEnv(saved);
    jest.restoreAllMocks();
  });

  it("creates the client WITHOUT a credentials object when both variables are unset", () => {
    setEnv({
      VERTEX_CLIENT_EMAIL: undefined,
      VERTEX_PRIVATE_KEY: undefined,
      FIREBASE_PROJECT_ID: FAKE_PROJECT,
    });
    const { options, thrown } = loadGoogleModule();
    // Loading the module must not throw; the ADC decision is in the options.
    expect(thrown).toBeUndefined();
    // The factory must have been called once at import time.
    expect(options).toBeDefined();
    // ADC path: no credentials object at all (empty string counts as present).
    expect(options).not.toHaveProperty("googleAuthOptions.credentials");
  });

  it("creates the client WITHOUT a credentials object when both variables are empty strings", () => {
    setEnv({
      VERTEX_CLIENT_EMAIL: "",
      VERTEX_PRIVATE_KEY: "",
      FIREBASE_PROJECT_ID: FAKE_PROJECT,
    });
    const { options, thrown } = loadGoogleModule();
    expect(thrown).toBeUndefined();
    expect(options).toBeDefined();
    expect(options).not.toHaveProperty("googleAuthOptions.credentials");
  });

  it("passes the explicit credentials when BOTH variables are set (newline handling as today)", () => {
    setEnv({
      VERTEX_CLIENT_EMAIL: FAKE_CLIENT_EMAIL,
      VERTEX_PRIVATE_KEY: FAKE_PRIVATE_KEY,
      FIREBASE_PROJECT_ID: FAKE_PROJECT,
    });
    const { options, thrown } = loadGoogleModule();
    expect(thrown).toBeUndefined();
    expect(options?.googleAuthOptions?.credentials).toEqual({
      client_email: FAKE_CLIENT_EMAIL,
      private_key: FAKE_PRIVATE_KEY_CONVERTED,
    });
  });

  it("uses ADC with NO half credentials when only the client email is set", () => {
    const lines = captureConsole(() => {
      setEnv({
        VERTEX_CLIENT_EMAIL: FAKE_CLIENT_EMAIL,
        VERTEX_PRIVATE_KEY: undefined,
        FIREBASE_PROJECT_ID: FAKE_PROJECT,
      });
      const { options, thrown } = loadGoogleModule();
      expect(thrown).toBeUndefined();
      expect(options).toBeDefined();
      expect(options).not.toHaveProperty("googleAuthOptions.credentials");
    });
    for (const line of lines) {
      expect(line.includes(FAKE_CLIENT_EMAIL)).toBe(false);
      expect(line.includes("FAKE-PRIVATE-KEY-LINE-1")).toBe(false);
    }
  });

  it("uses ADC with NO half credentials when only the private key is set and logs no secret", () => {
    const lines = captureConsole(() => {
      setEnv({
        VERTEX_CLIENT_EMAIL: undefined,
        VERTEX_PRIVATE_KEY: FAKE_PRIVATE_KEY,
        FIREBASE_PROJECT_ID: FAKE_PROJECT,
      });
      const { options, thrown } = loadGoogleModule();
      expect(thrown).toBeUndefined();
      expect(options).toBeDefined();
      expect(options).not.toHaveProperty("googleAuthOptions.credentials");
    });
    for (const line of lines) {
      expect(line.includes("FAKE-PRIVATE-KEY-LINE-1")).toBe(false);
    }
  });

  it("reads project and location from the same variables as today", () => {
    setEnv({
      VERTEX_CLIENT_EMAIL: FAKE_CLIENT_EMAIL,
      VERTEX_PRIVATE_KEY: FAKE_PRIVATE_KEY,
      FIREBASE_PROJECT_ID: FAKE_PROJECT,
    });
    const { options, thrown } = loadGoogleModule();
    expect(thrown).toBeUndefined();
    expect(options?.project).toBe(FAKE_PROJECT);
    expect(options?.location).toBe("us-central1");
  });

  it("never exposes the private key in a log or a thrown error", () => {
    const states: Array<Record<string, string | undefined>> = [
      {
        VERTEX_CLIENT_EMAIL: undefined,
        VERTEX_PRIVATE_KEY: undefined,
        FIREBASE_PROJECT_ID: FAKE_PROJECT,
      },
      {
        VERTEX_CLIENT_EMAIL: FAKE_CLIENT_EMAIL,
        VERTEX_PRIVATE_KEY: FAKE_PRIVATE_KEY,
        FIREBASE_PROJECT_ID: FAKE_PROJECT,
      },
      {
        VERTEX_CLIENT_EMAIL: FAKE_CLIENT_EMAIL,
        VERTEX_PRIVATE_KEY: undefined,
        FIREBASE_PROJECT_ID: FAKE_PROJECT,
      },
      {
        VERTEX_CLIENT_EMAIL: undefined,
        VERTEX_PRIVATE_KEY: FAKE_PRIVATE_KEY,
        FIREBASE_PROJECT_ID: FAKE_PROJECT,
      },
    ];
    const seen: string[] = [];
    for (const state of states) {
      const lines = captureConsole(() => {
        setEnv(state);
        const { thrown } = loadGoogleModule();
        if (thrown instanceof Error) {
          seen.push(thrown.message);
        } else if (typeof thrown === "string") {
          seen.push(thrown);
        }
      });
      seen.push(...lines);
    }
    for (const text of seen) {
      expect(text.includes("FAKE-PRIVATE-KEY-LINE-1")).toBe(false);
    }
  });
});
