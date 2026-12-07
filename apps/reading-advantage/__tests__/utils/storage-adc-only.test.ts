/**
 * Reading storage ADC-only Red tests (credential_rotation_20261206, task 1.2b).
 *
 * Proves `apps/reading-advantage/utils/storage.ts` builds the shared
 * `Storage` client with Application Default Credentials only: exactly
 * `{ projectId: 'reading-advantage' }`, whatever `SERVICE_ACCOUNT_KEY`
 * holds. No JSON parse of a service-account key and no `credentials`
 * argument may reach the `Storage` constructor.
 *
 * Why this file exists: `utils/storage.ts:3-22` reads the
 * `ra-web-service-account-key` secret (`database@` key) and, when it
 * parses to an object with `project_id`, passes the whole parsed object
 * as `credentials`. The PM funded task 1.2b on 2026-12-08: the remaining
 * key carriers move to keyless auth under the run service account.
 *
 * Falsification: at the base commit the valid-JSON case fails because
 * `Storage` receives `{ projectId, credentials: <parsed key> }`. The
 * unset, empty, and invalid-text cases already fall back to ADC and pass
 * as characterization. After the Green fix (`storage.ts` constructs
 * `new Storage({ projectId: 'reading-advantage' })` only) every case
 * passes. Re-introducing the key parse turns the valid-JSON case red
 * again.
 *
 * No real credential appears here. Every value is a fake placeholder on
 * the reserved `.invalid` domain. No test calls a real Google endpoint
 * or gcloud.
 *
 * @jest-environment node
 */

var storageMock: jest.Mock;

jest.mock("@google-cloud/storage", () => ({
  Storage: (storageMock = jest.fn(() => ({ fakeStorageClient: true }))),
}));

/** Fake client email on the reserved `.invalid` domain. Never a real account. */
const FAKE_CLIENT_EMAIL = "storage-test@fake-project-adc.iam.invalid";
/** Fake private key text. The marker line must never reach a constructor argument. */
const FAKE_PRIVATE_KEY = [
  "-----BEGIN FAKE PRIVATE KEY-----",
  "FAKE-PRIVATE-KEY-LINE-1",
  "FAKE-PRIVATE-KEY-LINE-2",
  "-----END FAKE PRIVATE KEY-----",
].join("\n");
/** Fake project id inside the key JSON. No real Google Cloud project is named. */
const FAKE_PROJECT = "fake-project-adc-test";
/** A fake service-account key document, as the secret delivers it. */
const FAKE_SERVICE_ACCOUNT_KEY = JSON.stringify({
  project_id: FAKE_PROJECT,
  client_email: FAKE_CLIENT_EMAIL,
  private_key: FAKE_PRIVATE_KEY,
});

/**
 * Load a fresh copy of `@/utils/storage` under the current
 * `process.env.SERVICE_ACCOUNT_KEY`. The module builds the client at
 * import time, so each case resets the module registry, clears the
 * `Storage` mock, then requires the module.
 */
function loadStorageModule(): { calls: unknown[][]; thrown: unknown } {
  jest.resetModules();
  const storageModule = jest.requireMock("@google-cloud/storage") as {
    Storage: jest.Mock;
  };
  storageModule.Storage.mockClear();
  storageModule.Storage.mockReturnValue({ fakeStorageClient: true });
  let thrown: unknown;
  try {
    require("@/utils/storage");
  } catch (error) {
    thrown = error;
  }
  return { calls: storageModule.Storage.mock.calls, thrown };
}

/**
 * Assert the ADC-only contract for one loaded module: `Storage` was
 * constructed exactly once with exactly `{ projectId }`, with no
 * `credentials` property, and no private-key text in any argument.
 */
function expectAdcOnlyConstruction(calls: unknown[][]): void {
  expect(calls).toHaveLength(1);
  expect(calls[0]).toEqual([{ projectId: "reading-advantage" }]);
  const options = calls[0][0] as Record<string, unknown>;
  expect(options).not.toHaveProperty("credentials");
  const serialized = JSON.stringify(calls);
  expect(serialized.includes("FAKE-PRIVATE-KEY-LINE-1")).toBe(false);
  expect(serialized.includes(FAKE_CLIENT_EMAIL)).toBe(false);
}

describe("reading storage uses ADC only (Red)", () => {
  const envKey = "SERVICE_ACCOUNT_KEY";
  let saved: string | undefined;

  beforeEach(() => {
    saved = process.env[envKey];
  });

  afterEach(() => {
    if (saved === undefined) {
      delete process.env[envKey];
    } else {
      process.env[envKey] = saved;
    }
    jest.restoreAllMocks();
  });

  it("constructs Storage with ADC only when SERVICE_ACCOUNT_KEY is unset", () => {
    delete process.env[envKey];
    const { calls, thrown } = loadStorageModule();
    expect(thrown).toBeUndefined();
    expectAdcOnlyConstruction(calls);
  });

  it("constructs Storage with ADC only when SERVICE_ACCOUNT_KEY is empty", () => {
    process.env[envKey] = "";
    const { calls, thrown } = loadStorageModule();
    expect(thrown).toBeUndefined();
    expectAdcOnlyConstruction(calls);
  });

  it("constructs Storage with ADC only when SERVICE_ACCOUNT_KEY holds a valid key document", () => {
    process.env[envKey] = FAKE_SERVICE_ACCOUNT_KEY;
    const { calls, thrown } = loadStorageModule();
    expect(thrown).toBeUndefined();
    expectAdcOnlyConstruction(calls);
  });

  it("constructs Storage with ADC only when SERVICE_ACCOUNT_KEY holds invalid text", () => {
    process.env[envKey] = "FAKE-NOT-JSON-KEY-TEXT";
    const { calls, thrown } = loadStorageModule();
    expect(thrown).toBeUndefined();
    expectAdcOnlyConstruction(calls);
  });
});

export {};
