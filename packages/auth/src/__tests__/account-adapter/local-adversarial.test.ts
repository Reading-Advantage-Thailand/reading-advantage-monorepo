/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountAdapterError } from "../../account-adapter/contracts.js";
import * as adapterModule from "../../account-adapter/index.js";
import { createAccountAdapter } from "../../account-adapter/index.js";
import { createLoginRateLimit } from "../../account-adapter/rate-limit.js";
import * as passwordModule from "../../password.js";
import { _testkit, configureRateLimiter, createInMemoryRateLimitStore } from "../../rate-limit.js";
import { NOW, SCHOOL_ID, makeLocalAdapter } from "./fixtures/make-adapter.js";
import { makeLocalDb } from "./fixtures/make-local-db.js";

/**
 * Adversarial tests of mode local, Phase 2 (role measure-adversarial-testing).
 * Each case checks an account adapter requirement.
 * The `verifyPassword` wrapper below only counts calls: it runs the real Argon2id and bcrypt code.
 */

vi.mock("../../password.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../password.js")>();
  return { ...actual, verifyPassword: vi.fn(actual.verifyPassword) };
});

const verifySpy = vi.mocked(passwordModule.verifyPassword);

const PASSWORD = "correct-horse-battery";
const WRONG = "wrong-password-1";
const NEW_PASSWORD = "a-new-long-password-9";
const TEMP_PASSWORD = "another-password-1";
const TEMP_NEW_PASSWORD = "brand-new-password-9";
const TOKEN = "raw-token-value";
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const TOKEN_HASH = sha256(TOKEN);
const DAY = 24 * 60 * 60 * 1000;
const USER_ID = "user-1";
const OTHER_SCHOOL_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const USER = {
  id: USER_ID,
  username: "bluetiger47",
  name: "Student A1",
  role: "STUDENT",
  schoolId: SCHOOL_ID,
  xp: 0,
  level: 1,
  cefrLevel: "A1",
  email: "student@example.com",
  password: null,
};

let hash: string;
let otherHash: string;
beforeAll(async () => {
  hash = await passwordModule.hashPassword(PASSWORD);
  otherHash = await passwordModule.hashPassword(TEMP_PASSWORD);
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  verifySpy.mockReset();
  _testkit.resetRateLimiter();
});
afterEach(() => {
  vi.useRealTimers();
  _testkit.resetRateLimiter();
});

/** The credential row of the tests. */
function credentialRow(password: string | null, temporaryPasswordIssuedAt: Date | null = null) {
  return {
    id: `${USER_ID}_credential`,
    userId: USER_ID,
    providerId: "credential",
    password,
    temporaryPasswordIssuedAt,
  };
}

/** The live session row of the token of the tests. */
function liveSession() {
  return {
    id: "s1",
    tokenHash: TOKEN_HASH,
    userId: USER_ID,
    expiresAt: new Date(NOW.getTime() + DAY),
    createdAt: NOW,
    authStrength: null,
    idleTimeoutSeconds: null,
    lastSeenAt: null,
  };
}

/** A local password sign-in request (mode local names its executor, D25). */
function localLogin(local: { db: unknown }, overrides: Record<string, unknown> = {}) {
  return {
    username: "BlueTiger47",
    password: PASSWORD,
    program: "reading",
    ip: "203.0.113.9",
    userAgent: "vitest",
    executor: local.db,
    ...overrides,
  };
}

/** The error that a call raises, or undefined when the call resolves. */
async function errorOf(call: () => unknown): Promise<any> {
  try {
    await call();
  } catch (error) {
    return error;
  }
  return undefined;
}

/** The actions of the audit rows that a double recorded. */
function auditActions(audit: { record: { mock: { calls: any[][] } } }): string[] {
  return audit.record.mock.calls.map((call) => call[0].action);
}

/** Everything that a caller of a refusal can read. */
function refusalShape(error: any) {
  return {
    name: error?.name,
    message: error?.message,
    statusCode: error?.statusCode,
    code: error?.code,
    retryAfterSeconds: error?.retryAfterSeconds,
    captchaRequired: error?.captchaRequired,
    ownKeys: Object.keys(error ?? {}).sort(),
  };
}

/** A rate limit double whose username bucket answers with `username` and whose IP bucket allows. */
function limiterAnswering(username: Record<string, unknown>) {
  return {
    consume: vi.fn(async (request: { kind: string }) =>
      request.kind === "username"
        ? { allowed: true, remaining: 5, retry_after_seconds: null, ...username }
        : { allowed: true, remaining: 30, retry_after_seconds: null },
    ),
    recordFailure: vi.fn().mockResolvedValue(undefined),
    resetLimit: vi.fn().mockResolvedValue(undefined),
  };
}

/** A mode-local adapter over the real login limiter and the in-memory store. */
function limitedAdapter(tables: Record<string, unknown[]>, options: Parameters<typeof makeLocalAdapter>[1] = {}) {
  configureRateLimiter({ store: createInMemoryRateLimitStore() });
  const rateLimit = createLoginRateLimit({ db: {}, now: () => NOW });
  return makeLocalAdapter(tables, { ...options, rateLimit: rateLimit as any });
}

/**
 * Tables whose `users` read answers `[]` first and `rows` second in mode `email`. The double ignores
 * `where`, so this makes the e-mail lookup of the login run and match.
 */
function emailTables(rows: unknown[], rest: Record<string, unknown[]>) {
  const control = { mode: "username" as "username" | "email", reads: 0 };
  const tables: Record<string, unknown[]> = { ...rest };
  Object.defineProperty(tables, "users", {
    enumerable: true,
    get() {
      control.reads += 1;
      return control.mode === "email" && control.reads === 1 ? [] : rows;
    },
  });
  return { tables, control };
}

describe("mode local adversarial: user enumeration", () => {
  /** The shared e-mail of two users: the e-mail lookup matches nobody. */
  const SHARED_EMAIL = "shared@example.com";

  async function refusalOf(
    username: string,
    tables: Record<string, unknown[]>,
    arm?: () => void,
    options: Parameters<typeof makeLocalAdapter>[1] = {},
  ) {
    const made = makeLocalAdapter(tables, options);
    arm?.();
    verifySpy.mockClear();
    const error = await errorOf(() =>
      made.adapter.login(localLogin(made.local, { username, password: WRONG })),
    );
    return { error, made, verifyCalls: verifySpy.mock.calls.map((call) => [...call]) };
  }

  it("SES-13: an unknown username and every kind of wrong credential give the same status, code, captcha flag and keys", async () => {
    const shared = emailTables(
      [USER, { ...USER, id: "user-2", username: "other99", email: SHARED_EMAIL }],
      { accounts: [credentialRow(hash)], sessions: [] },
    );
    const runs = {
      "wrong password": await refusalOf("BlueTiger47", { users: [USER], accounts: [credentialRow(hash)], sessions: [] }),
      "unknown username": await refusalOf("nobody00", { users: [], accounts: [], sessions: [] }),
      "user with no credential row": await refusalOf("BlueTiger47", { users: [USER], accounts: [], sessions: [] }),
      "credential row with a null password": await refusalOf("BlueTiger47", {
        users: [USER],
        accounts: [credentialRow(null)],
        sessions: [],
      }),
      "unparseable stored hash": await refusalOf("BlueTiger47", {
        users: [USER],
        accounts: [credentialRow("not-a-hash")],
        sessions: [],
      }),
      "legacy users.password with the fallback off": await refusalOf("BlueTiger47", {
        users: [{ ...USER, password: hash }],
        accounts: [],
        sessions: [],
      }),
      "e-mail shared by two users": await refusalOf(SHARED_EMAIL, shared.tables, () => {
        shared.control.mode = "email";
        shared.control.reads = 0;
      }),
    };

    // Positive arm: the baseline is the 401 of `login.ts`, not an arbitrary shape that all paths share.
    const baseline = refusalShape(runs["wrong password"].error);
    expect(baseline).toMatchObject({
      name: "AccountAdapterError",
      message: "401 INVALID_CREDENTIALS",
      statusCode: 401,
      code: "INVALID_CREDENTIALS",
      retryAfterSeconds: null,
      captchaRequired: false,
    });
    const outcome = Object.fromEntries(
      Object.entries(runs).map(([name, run]) => [
        name,
        {
          shape: refusalShape(run.error),
          verifies: run.verifyCalls.length,
          consumed: run.made.rateLimit.consume.mock.calls.map((call: any[]) => call[0].kind),
          failures: run.made.rateLimit.recordFailure.mock.calls.map((call: any[]) => call[0].kind),
          writes: run.made.local.allWrites().length,
        },
      ]),
    );
    const expected = Object.fromEntries(
      Object.keys(runs).map((name) => [
        name,
        { shape: baseline, verifies: 1, consumed: ["username", "ip"], failures: ["username", "ip"], writes: 0 },
      ]),
    );
    expect(outcome).toEqual(expected);
  });

  it("SES-13: temporaryPassword.change gives one refusal, one verify and the same buckets for an unknown username, no pending change and a wrong temporary password", async () => {
    const pending = new Date(NOW.getTime() - DAY);
    const cases: Record<string, { tables: Record<string, unknown[]>; username: string }> = {
      "wrong temporary password": { tables: { users: [USER], accounts: [credentialRow(otherHash, pending)], sessions: [{ id: "s1" }] }, username: "BlueTiger47" },
      "unknown username": { tables: { users: [], accounts: [], sessions: [] }, username: "nobody00" },
      "no pending change": { tables: { users: [USER], accounts: [credentialRow(otherHash, null)], sessions: [] }, username: "BlueTiger47" },
      "no credential row": { tables: { users: [USER], accounts: [], sessions: [] }, username: "BlueTiger47" },
    };
    const outcome: Record<string, unknown> = {};
    for (const [name, { tables, username }] of Object.entries(cases)) {
      const made = makeLocalAdapter(tables);
      verifySpy.mockClear();
      const error = await errorOf(() =>
        made.adapter.temporaryPassword.change({
          username,
          password: WRONG,
          newPassword: TEMP_NEW_PASSWORD,
          ip: "203.0.113.9",
          executor: made.local.db,
        }),
      );
      outcome[name] = {
        shape: refusalShape(error),
        verifies: verifySpy.mock.calls.length,
        consumed: made.rateLimit.consume.mock.calls.map((call: any[]) => call[0].kind),
        failures: made.rateLimit.recordFailure.mock.calls.map((call: any[]) => call[0].kind),
        writes: made.local.allWrites().length,
        audit: made.audit.record.mock.calls.length,
      };
    }

    const baseline = (outcome["wrong temporary password"] as any).shape;
    // Positive arm: the shared shape is the 401 of temporary-password.ts.
    expect(baseline).toMatchObject({ name: "AccountAdapterError", statusCode: 401, code: "INVALID_CREDENTIALS", message: "401 INVALID_CREDENTIALS" });
    expect(outcome).toEqual(
      Object.fromEntries(
        Object.keys(cases).map((name) => [
          name,
          { shape: baseline, verifies: 1, consumed: ["username", "ip"], failures: ["username", "ip"], writes: 0, audit: 0 },
        ]),
      ),
    );
  });

  it("SES-16: a full username bucket refuses an unknown and a known username alike, before any user lookup", async () => {
    const full = () =>
      limiterAnswering({ allowed: false, remaining: 0, retry_after_seconds: 120, captchaRequired: true });
    const known = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] }, { rateLimit: full() });
    const unknown = makeLocalAdapter({ users: [], accounts: [], sessions: [] }, { rateLimit: full() });

    const knownError = await errorOf(() => known.adapter.login(localLogin(known.local)));
    const unknownError = await errorOf(() => unknown.adapter.login(localLogin(unknown.local, { username: "nobody00" })));

    expect(refusalShape(knownError)).toMatchObject({ statusCode: 429, code: "RATE_LIMITED", retryAfterSeconds: 120, captchaRequired: true });
    expect(refusalShape(unknownError)).toEqual(refusalShape(knownError));
    // The refusal comes before the lookup, so the existence of the username cannot change it.
    expect(known.local.state.reads).toEqual([]);
    expect(unknown.local.state.reads).toEqual([]);
    expect(verifySpy).not.toHaveBeenCalled();
  });

  it("SES-13: an unknown username runs the dummy lookup and one Argon2id verify of the request password before the 401", async () => {
    const real = await refusalOf("BlueTiger47", { users: [USER], accounts: [credentialRow(hash)], sessions: [] });
    const unknown = await refusalOf("nobody00", { users: [], accounts: [], sessions: [] });
    const noHash = await refusalOf("BlueTiger47", { users: [USER], accounts: [credentialRow(null)], sessions: [] });

    // Positive arm: a known user is verified against its own stored hash, so the spy sees real calls.
    expect(real.verifyCalls).toEqual([[WRONG, hash]]);
    // The unknown user reads `users`, then the dummy account lookup, as a known user does.
    expect(unknown.made.local.state.reads).toEqual(real.made.local.state.reads);
    expect(unknown.made.local.state.reads).toEqual(["users", "accounts"]);
    for (const run of [unknown, noHash]) {
      expect(run.verifyCalls).toHaveLength(1);
      const [password, dummy] = run.verifyCalls[0] as [string, string];
      expect(password).toBe(WRONG);
      expect(dummy).toMatch(/^\$argon2id\$/);
      // The dummy has the cost parameters of a real hash, so the verify takes the same time.
      const params = (value: string) => value.split("$").slice(1, 4).join("$");
      expect(params(dummy)).toBe(params(hash));
      expect(dummy).not.toBe(hash);
    }
  });
});

describe("mode local adversarial: audit row fields", () => {
  it("SEC-4: the sign-in audit rows hold the ids, role, school, IP and user agent and no other field", async () => {
    const ok = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });
    const bad = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });
    const unknown = makeLocalAdapter({ users: [], accounts: [], sessions: [] });

    await ok.adapter.login(localLogin(ok.local));
    await errorOf(() => bad.adapter.login(localLogin(bad.local, { password: WRONG })));
    await errorOf(() => unknown.adapter.login(localLogin(unknown.local, { username: "nobody00" })));

    const identity = {
      actorPersonId: USER_ID,
      actorStaffId: null,
      actorRole: "STUDENT",
      schoolId: SCHOOL_ID,
      ipAddress: "203.0.113.9",
      userAgent: "vitest",
    };
    expect(ok.audit.record.mock.calls.map((call: any[]) => call[0])).toEqual([{ action: "auth:login", ...identity }]);
    expect(bad.audit.record.mock.calls.map((call: any[]) => call[0])).toEqual([{ action: "auth:login_failed", ...identity }]);
    // An unknown username names no person, so it writes no row at all (login.ts writes none).
    expect(unknown.audit.record).not.toHaveBeenCalled();
  });
});

describe("mode local adversarial: oversized input at the maximum lengths", () => {
  /** A refusal of the request shape comes before any bucket, lookup or hash. */
  function untouched(made: ReturnType<typeof makeLocalAdapter>) {
    return {
      consumed: made.rateLimit.consume.mock.calls.length,
      failures: made.rateLimit.recordFailure.mock.calls.length,
      reads: made.local.state.reads.length,
      writes: made.local.allWrites().length,
      verifies: verifySpy.mock.calls.length,
      audit: made.audit.record.mock.calls.length,
    };
  }
  const NOTHING = { consumed: 0, failures: 0, reads: 0, writes: 0, verifies: 0, audit: 0 };

  it("SES-13: a username of 101 characters is refused with 400 before any bucket, lookup or hash; 100 is accepted", async () => {
    const accepted = makeLocalAdapter({ users: [], accounts: [], sessions: [] });
    const acceptedError = await errorOf(() => accepted.adapter.login(localLogin(accepted.local, { username: "u".repeat(100) })));
    verifySpy.mockClear();
    const refused = makeLocalAdapter({ users: [], accounts: [], sessions: [] });
    const refusedError = await errorOf(() => refused.adapter.login(localLogin(refused.local, { username: "u".repeat(101) })));

    // Positive arm: 100 characters reach the 401 of an unknown username.
    expect(acceptedError).toMatchObject({ statusCode: 401, code: "INVALID_CREDENTIALS" });
    expect(refusedError).toBeInstanceOf(AccountAdapterError);
    expect(refusedError).toMatchObject({ statusCode: 400, code: "INVALID_REQUEST" });
    expect(untouched(refused)).toEqual(NOTHING);
  });

  it("SES-13: a password of 129 characters is refused with 400 before any bucket, lookup or hash; 128 is accepted", async () => {
    const accepted = makeLocalAdapter({ users: [], accounts: [], sessions: [] });
    const acceptedError = await errorOf(() => accepted.adapter.login(localLogin(accepted.local, { username: "nobody00", password: "p".repeat(128) })));
    verifySpy.mockClear();
    const refused = makeLocalAdapter({ users: [], accounts: [], sessions: [] });
    const refusedError = await errorOf(() => refused.adapter.login(localLogin(refused.local, { username: "nobody00", password: "p".repeat(129) })));

    expect(acceptedError).toMatchObject({ statusCode: 401, code: "INVALID_CREDENTIALS" });
    expect(refusedError).toMatchObject({ statusCode: 400, code: "INVALID_REQUEST" });
    expect(untouched(refused)).toEqual(NOTHING);
  });

  it("SES-13: temporaryPassword.change refuses a 101 character username and a 129 character password with 400 before any bucket", async () => {
    const tables = () => ({
      users: [USER],
      accounts: [credentialRow(otherHash, new Date(NOW.getTime() - DAY))],
      sessions: [{ id: "s1" }],
    });
    const body = (overrides: Record<string, unknown>, local: { db: unknown }) => ({
      username: "BlueTiger47",
      password: TEMP_PASSWORD,
      newPassword: TEMP_NEW_PASSWORD,
      ip: "203.0.113.9",
      executor: local.db,
      ...overrides,
    });

    const ok = makeLocalAdapter(tables());
    // Positive arm: the same request with the maximum lengths passes the shape check and reaches the buckets.
    // The double ignores `where`, so the 100 character name needs a table with no user to give a 401.
    const longName = makeLocalAdapter({ users: [], accounts: [], sessions: [] });
    const longNameError = await errorOf(() => longName.adapter.temporaryPassword.change(body({ username: "u".repeat(100) }, longName.local)));
    expect(longNameError).toMatchObject({ statusCode: 401 });
    expect(await errorOf(() => ok.adapter.temporaryPassword.change(body({}, ok.local)))).toBeUndefined();

    verifySpy.mockClear();
    const nameRefused = makeLocalAdapter(tables());
    const nameError = await errorOf(() => nameRefused.adapter.temporaryPassword.change(body({ username: "u".repeat(101) }, nameRefused.local)));
    const passwordRefused = makeLocalAdapter(tables());
    const passwordError = await errorOf(() => passwordRefused.adapter.temporaryPassword.change(body({ password: "p".repeat(129) }, passwordRefused.local)));

    expect(nameError).toMatchObject({ statusCode: 400, code: "INVALID_REQUEST" });
    expect(passwordError).toMatchObject({ statusCode: 400, code: "INVALID_REQUEST" });
    expect(untouched(nameRefused)).toEqual(NOTHING);
    expect(untouched(passwordRefused)).toEqual(NOTHING);
  });

  it("SES-13: credentials.hash refuses a 129 character password with 400 and accepts 128", async () => {
    const { adapter } = makeLocalAdapter();

    const accepted = await adapter.credentials.hash({ password: "p".repeat(128) });
    const refused = await errorOf(() => adapter.credentials.hash({ password: "p".repeat(129) }));

    expect(accepted.hash).toMatch(/^\$argon2id\$/);
    expect(refused).toBeInstanceOf(AccountAdapterError);
    expect(refused).toMatchObject({ statusCode: 400 });
  });
});

describe("mode local adversarial: captchaRequired and IP rotation", () => {
  it("SES-16: rotating the IP and the letter case of the username does not reset the captcha flag or the 5 failure limit", async () => {
    const made = limitedAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });
    const attempts = [
      { username: "BlueTiger47", ip: "203.0.113.1" },
      { username: "bluetiger47", ip: "203.0.113.2" },
      { username: "BLUETIGER47", ip: "198.51.100.3" },
      { username: "BlueTiger47", ip: "192.0.2.4" },
      { username: "bluetiger47", ip: "203.0.113.5" },
    ];
    const refusals: any[] = [];
    for (const attempt of attempts) {
      refusals.push(await errorOf(() => made.adapter.login(localLogin(made.local, { ...attempt, password: WRONG }))));
    }

    // Each attempt sees the failures of the earlier ones: the flag is on from the 4th attempt, whatever the IP.
    expect(refusals.map((error) => [error.statusCode, error.code, error.captchaRequired])).toEqual([
      [401, "INVALID_CREDENTIALS", false],
      [401, "INVALID_CREDENTIALS", false],
      [401, "INVALID_CREDENTIALS", false],
      [401, "INVALID_CREDENTIALS", true],
      [401, "INVALID_CREDENTIALS", true],
    ]);

    const sixth = await errorOf(() => made.adapter.login(localLogin(made.local, { ip: "203.0.113.200", password: WRONG })));
    // The right password from a fresh IP is refused too: the username bucket is full.
    const rightFromFreshIp = await errorOf(() => made.adapter.login(localLogin(made.local, { ip: "203.0.113.201" })));

    for (const error of [sixth, rightFromFreshIp]) {
      expect(error).toMatchObject({ statusCode: 429, code: "RATE_LIMITED", captchaRequired: true });
      expect(error.retryAfterSeconds).toBeGreaterThan(0);
      expect(error.retryAfterSeconds).toBeLessThanOrEqual(900);
    }
    expect(made.local.allWrites().filter((write) => write.table === "sessions")).toEqual([]);
  });

  it("SES-16: failures through the e-mail of a user count in the bucket of the username, and the other way round", async () => {
    // Direction 1: five failures through the e-mail, then a plain username attempt from a new IP.
    const viaEmail = emailTables([USER], { accounts: [credentialRow(hash)], sessions: [] });
    const first = limitedAdapter(viaEmail.tables);
    const emailRefusals: any[] = [];
    for (let index = 1; index <= 5; index += 1) {
      viaEmail.control.mode = "email";
      viaEmail.control.reads = 0;
      emailRefusals.push(
        await errorOf(() => first.adapter.login(localLogin(first.local, { username: "Student@Example.com", ip: `203.0.113.${index}`, password: WRONG }))),
      );
    }
    viaEmail.control.mode = "username";
    const byUsername = await errorOf(() => first.adapter.login(localLogin(first.local, { username: "bluetiger47", ip: "203.0.113.99", password: WRONG })));

    expect(emailRefusals.map((error) => error.statusCode)).toEqual([401, 401, 401, 401, 401]);
    expect(byUsername).toMatchObject({ statusCode: 429, code: "RATE_LIMITED", captchaRequired: true });

    // Direction 2: five failures through the username, then an e-mail attempt from a new IP.
    _testkit.resetRateLimiter();
    const viaUsername = emailTables([USER], { accounts: [credentialRow(hash)], sessions: [] });
    const second = limitedAdapter(viaUsername.tables);
    for (let index = 1; index <= 5; index += 1) {
      viaUsername.control.mode = "username";
      expect(
        await errorOf(() => second.adapter.login(localLogin(second.local, { username: "bluetiger47", ip: `203.0.113.${index}`, password: WRONG }))),
      ).toMatchObject({ statusCode: 401 });
    }
    viaUsername.control.mode = "email";
    viaUsername.control.reads = 0;
    const byEmail = await errorOf(() => second.adapter.login(localLogin(second.local, { username: "student@example.com", ip: "203.0.113.99", password: PASSWORD })));
    expect(byEmail).toMatchObject({ statusCode: 429, code: "RATE_LIMITED", captchaRequired: true });
  }, 60_000);

  it("SES-16: an audit writer that fails on every attempt cannot be used to evade the limiter", async () => {
    const made = limitedAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });
    let calls = 0;
    made.audit.record.mockImplementation(() => {
      calls += 1;
      if (calls % 2 === 0) throw new Error("audit store down (sync)");
      return Promise.reject(new Error("audit store down (async)"));
    });
    const refusals: any[] = [];
    for (let index = 1; index <= 5; index += 1) {
      refusals.push(await errorOf(() => made.adapter.login(localLogin(made.local, { ip: `203.0.113.${index}`, password: WRONG }))));
    }
    const sixth = await errorOf(() => made.adapter.login(localLogin(made.local, { ip: "203.0.113.99", password: WRONG })));

    // Positive arm: the audit writer ran and failed on every wrong password.
    expect(made.audit.record).toHaveBeenCalledTimes(5);
    expect(refusals.map((error) => [error.statusCode, error.code])).toEqual(Array(5).fill([401, "INVALID_CREDENTIALS"]));
    expect(sixth).toMatchObject({ statusCode: 429, code: "RATE_LIMITED" });
  });
});

describe("mode local adversarial: audit names under every refusal path (FR-2)", () => {
  const COLON_NAME = /^auth:[a-z_]+$/;
  const KNOWN_ACTIONS = ["auth:login", "auth:login_failed", "auth:password_changed"];

  /** One refusal path: the status that it must raise and the audit actions that `login.ts` writes on it. */
  async function runLogin(
    name: string,
    status: number,
    expectedActions: string[],
    build: () => { made: ReturnType<typeof makeLocalAdapter>; request?: Record<string, unknown>; arm?: () => void },
  ) {
    const { made, request, arm } = build();
    arm?.();
    const error = await errorOf(() => made.adapter.login(localLogin(made.local, request)));
    return { name, error, actions: auditActions(made.audit), status, expectedActions };
  }

  it("SES-13: every sign-in refusal path writes only the colon audit action that login.ts writes on that path, or none", async () => {
    const known = (extra: Parameters<typeof makeLocalAdapter>[1] = {}) => ({
      made: makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] }, extra),
    });
    const runs = [
      await runLogin("429 username bucket", 429, [], () => ({
        made: makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] }, {
          rateLimit: limiterAnswering({ allowed: false, remaining: 0, retry_after_seconds: 60 }),
        }),
      })),
      await runLogin("429 ip bucket", 429, [], () => {
        const rateLimit = limiterAnswering({});
        (rateLimit.consume as any).mockImplementation(async (request: { kind: string }) =>
          request.kind === "ip"
            ? { allowed: false, remaining: 0, retry_after_seconds: 30 }
            : { allowed: true, remaining: 5, retry_after_seconds: null },
        );
        return { made: makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] }, { rateLimit }) };
      }),
      await runLogin("503 limiter store down", 503, [], () => {
        const rateLimit = limiterAnswering({});
        rateLimit.consume.mockRejectedValue(new Error("store down"));
        return { made: makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] }, { rateLimit }) };
      }),
      await runLogin("503 user lookup down", 503, [], () => {
        const { made } = known();
        return { made, arm: () => made.local.db.select.mockImplementationOnce(() => { throw new Error("db down"); }) };
      }),
      await runLogin("400 invalid request", 400, [], () => ({ made: known().made, request: { password: "" } })),
      await runLogin("401 unknown username", 401, [], () => ({
        made: makeLocalAdapter({ users: [], accounts: [], sessions: [] }),
        request: { username: "nobody00" },
      })),
      await runLogin("401 no stored hash", 401, [], () => ({
        made: makeLocalAdapter({ users: [USER], accounts: [credentialRow(null)], sessions: [] }),
      })),
      await runLogin("401 verify raised", 401, [], () => {
        const { made } = known();
        return { made, arm: () => verifySpy.mockRejectedValueOnce(new Error("verify exploded")) };
      }),
      await runLogin("401 wrong password", 401, ["auth:login_failed"], () => ({
        made: known().made,
        request: { password: WRONG },
      })),
      await runLogin("403 temporary password", 403, [], () => ({
        made: makeLocalAdapter(
          { users: [USER], accounts: [credentialRow(hash, new Date(NOW.getTime() - DAY))], sessions: [] },
          { temporaryPasswordChange: true },
        ),
      })),
    ];

    // Positive arm: the success path writes the one colon action of the sign-in.
    const ok = known().made;
    await ok.adapter.login(localLogin(ok.local));
    expect(auditActions(ok.audit)).toEqual(["auth:login"]);

    const outcome = Object.fromEntries(runs.map((run) => [run.name, [run.error?.statusCode, run.actions]]));
    const expected = Object.fromEntries(runs.map((run) => [run.name, [run.status, run.expectedActions]]));
    expect(outcome).toEqual(expected);
    // No path writes a dotted name or a name that login.ts does not write.
    const written = [...runs.flatMap((run) => run.actions), ...auditActions(ok.audit)];
    expect(written.filter((action) => !COLON_NAME.test(action) || !KNOWN_ACTIONS.includes(action))).toEqual([]);
  });

  it("SES-13: every refusal of changePassword and temporaryPassword.change writes no audit row, and a success writes auth:password_changed", async () => {
    const tempTables = (issued: Date | null) => ({
      users: [USER],
      accounts: [credentialRow(otherHash, issued)],
      sessions: [{ id: "s1" }],
    });
    const tempRequest = (local: { db: unknown }, overrides: Record<string, unknown> = {}) => ({
      username: "BlueTiger47",
      password: TEMP_PASSWORD,
      newPassword: TEMP_NEW_PASSWORD,
      ip: "203.0.113.9",
      executor: local.db,
      ...overrides,
    });
    const pending = new Date(NOW.getTime() - DAY);

    const refusals: Record<string, { made: ReturnType<typeof makeLocalAdapter>; error: any }> = {};
    const unknownTemp = makeLocalAdapter({ users: [], accounts: [], sessions: [] });
    refusals["temp 401 unknown username"] = { made: unknownTemp, error: await errorOf(() => unknownTemp.adapter.temporaryPassword.change(tempRequest(unknownTemp.local))) };
    const noPending = makeLocalAdapter(tempTables(null));
    refusals["temp 401 no pending change"] = { made: noPending, error: await errorOf(() => noPending.adapter.temporaryPassword.change(tempRequest(noPending.local))) };
    const wrongTemp = makeLocalAdapter(tempTables(pending));
    refusals["temp 401 wrong password"] = { made: wrongTemp, error: await errorOf(() => wrongTemp.adapter.temporaryPassword.change(tempRequest(wrongTemp.local, { password: WRONG }))) };
    const fullTemp = makeLocalAdapter(tempTables(pending), { rateLimit: limiterAnswering({ allowed: false, remaining: 0, retry_after_seconds: 60 }) });
    refusals["temp 429"] = { made: fullTemp, error: await errorOf(() => fullTemp.adapter.temporaryPassword.change(tempRequest(fullTemp.local))) };
    const noSession = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });
    refusals["change 401 no session"] = {
      made: noSession,
      error: await errorOf(() =>
        noSession.adapter.changePassword({ token: TOKEN, currentPassword: PASSWORD, newPassword: NEW_PASSWORD, executor: noSession.local.db }),
      ),
    };
    const wrongCurrent = makeLocalAdapter({ sessions: [liveSession()], users: [USER], accounts: [credentialRow(hash)] });
    refusals["change 401 wrong current password"] = {
      made: wrongCurrent,
      error: await errorOf(() =>
        wrongCurrent.adapter.changePassword({ token: TOKEN, currentPassword: WRONG, newPassword: NEW_PASSWORD, executor: wrongCurrent.local.db }),
      ),
    };

    expect(Object.fromEntries(Object.entries(refusals).map(([name, run]) => [name, [run.error?.statusCode, auditActions(run.made.audit)]]))).toEqual({
      "temp 401 unknown username": [401, []],
      "temp 401 no pending change": [401, []],
      "temp 401 wrong password": [401, []],
      "temp 429": [429, []],
      "change 401 no session": [401, []],
      "change 401 wrong current password": [401, []],
    });

    const tempOk = makeLocalAdapter(tempTables(pending));
    await tempOk.adapter.temporaryPassword.change(tempRequest(tempOk.local));
    const changeOk = makeLocalAdapter({ sessions: [liveSession()], users: [USER], accounts: [credentialRow(hash)] });
    await changeOk.adapter.changePassword({ token: TOKEN, currentPassword: PASSWORD, newPassword: NEW_PASSWORD, executor: changeOk.local.db });
    expect(auditActions(tempOk.audit)).toEqual(["auth:password_changed"]);
    expect(auditActions(changeOk.audit)).toEqual(["auth:password_changed"]);
    const written = [...auditActions(tempOk.audit), ...auditActions(changeOk.audit)];
    expect(written.filter((action) => !COLON_NAME.test(action))).toEqual([]);
  });
});

describe("mode local adversarial: chooseSchool and crafted tenant input (ACC-5)", () => {
  async function choose(schoolId: unknown, token: string = TOKEN) {
    const made = makeLocalAdapter({ sessions: [liveSession()], users: [USER] });
    const error = await errorOf(() =>
      made.adapter.session.chooseSchool({ token, program: "reading", schoolId, executor: made.local.db }),
    );
    return { made, error };
  }

  it("ACC-5: a crafted school id of the right shape is refused with 403 and writes, reads and audits nothing", async () => {
    const crafted = [
      OTHER_SCHOOL_ID,
      OTHER_SCHOOL_ID.toUpperCase(),
      "00000000-0000-0000-0000-000000000000",
      SCHOOL_ID,
    ];
    const outcome: Record<string, unknown> = {};
    for (const schoolId of crafted) {
      const { made, error } = await choose(schoolId);
      outcome[schoolId] = [
        error instanceof AccountAdapterError,
        error?.statusCode,
        error?.code,
        made.local.allWrites().length,
        made.local.state.reads.length,
        made.audit.record.mock.calls.length,
      ];
    }
    expect(outcome).toEqual(Object.fromEntries(crafted.map((schoolId) => [schoolId, [true, 403, "SCHOOL_CHOICE_NOT_SUPPORTED", 0, 0, 0]])));
  });

  it("ACC-5: a school id that is not a UUID is refused with 400, and a dead token gets the same refusal as a live one", async () => {
    const malformed = ["", "not-a-uuid", "' OR '1'='1", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa", 42, null, ["a"], { $ne: "" }];
    const outcome: Record<string, unknown> = {};
    for (const schoolId of malformed) {
      const { made, error } = await choose(schoolId);
      outcome[JSON.stringify(schoolId)] = [
        error instanceof AccountAdapterError,
        error?.statusCode,
        made.local.allWrites().length,
        made.local.state.reads.length,
      ];
    }
    expect(outcome).toEqual(Object.fromEntries(malformed.map((schoolId) => [JSON.stringify(schoolId), [true, 400, 0, 0]])));

    const live = await choose(OTHER_SCHOOL_ID);
    const dead = await choose(OTHER_SCHOOL_ID, "a-token-that-names-no-session");
    expect(refusalShape(dead.error)).toEqual(refusalShape(live.error));
  });

  it("ACC-5: a crafted schoolId, role or session field in a request never changes the tenant or the stored session row", async () => {
    const user = makeLocalAdapter({ sessions: [liveSession()], users: [USER] });
    const viaCurrent = await user.adapter.getCurrentUser({
      token: TOKEN,
      schoolId: OTHER_SCHOOL_ID,
      role: "SYSTEM",
      executor: user.local.db,
    });
    const viaValidate = await user.adapter.session.validate({
      token: TOKEN,
      schoolId: OTHER_SCHOOL_ID,
      page: { schoolId: OTHER_SCHOOL_ID },
      executor: user.local.db,
    });
    const login = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });
    const signedIn = await login.adapter.login(localLogin(login.local, { schoolId: OTHER_SCHOOL_ID, role: "SYSTEM" }));

    expect(viaCurrent).toMatchObject({ id: USER_ID, schoolId: SCHOOL_ID, role: "STUDENT" });
    expect(viaValidate).toMatchObject({ id: USER_ID, schoolId: SCHOOL_ID, role: "STUDENT" });
    expect(signedIn.user).toMatchObject({ id: USER_ID, schoolId: SCHOOL_ID, role: "STUDENT" });

    const create = makeLocalAdapter({ users: [USER], sessions: [] });
    const created = await create.adapter.session.create({
      userId: USER_ID,
      schoolId: OTHER_SCHOOL_ID,
      role: "SYSTEM",
      id: "evil-id",
      token: "evil-token",
      tokenHash: "evil-hash",
      executor: create.local.db,
    });
    const inserts = create.local.allWrites().filter((write) => write.table === "sessions" && write.op === "insert");

    // The token is generated by the adapter, and the row holds only the hash of that token.
    expect(created.token).toMatch(/^[0-9a-f]{64}$/);
    expect(created.token).not.toBe("evil-token");
    expect(inserts).toHaveLength(1);
    expect(inserts[0].values).toMatchObject({ userId: USER_ID, tokenHash: sha256(created.token) });
    expect(inserts[0].values?.id).not.toBe("evil-id");
    expect(Object.keys(inserts[0].values ?? {}).filter((key) => ["schoolId", "role", "token"].includes(key))).toEqual([]);
  });

  it("SES-13: requireRole refuses an empty or unknown role list with 400, a lower role with 403, and passes a listed role", async () => {
    const made = makeLocalAdapter({ sessions: [liveSession()], users: [USER] });
    const call = (roles: unknown) => made.adapter.requireRole({ token: TOKEN, program: "reading", roles, executor: made.local.db });

    expect(await call(["STUDENT"])).toMatchObject({ id: USER_ID, role: "STUDENT" });
    expect(await errorOf(() => call([]))).toMatchObject({ statusCode: 400 });
    expect(await errorOf(() => call(["NOT_A_ROLE"]))).toMatchObject({ statusCode: 400 });
    expect(await errorOf(() => call(["TEACHER", "ADMIN"]))).toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
  });

  it("SEC-3: a crafted token reaches the database only as its SHA-256 hash", async () => {
    const crafted = "' OR '1'='1' --";
    const made = makeLocalAdapter({ sessions: [liveSession()], users: [USER] });

    await made.adapter.logout({ token: crafted, executor: made.local.db });

    const deletes = made.local.allWrites().filter((write) => write.table === "sessions" && write.op === "delete");
    expect(deletes).toHaveLength(1);
    expect(deletes[0].where?.params).toEqual([sha256(crafted)]);
    expect(deletes[0].where?.sql).not.toContain(crafted);
  });
});

describe("mode local adversarial: an audit writer that throws", () => {
  it("SES-13: a sign-in resolves when the audit writer rejects or throws synchronously, after the session is written", async () => {
    for (const failure of [
      () => Promise.reject(new Error("audit store down")),
      () => {
        throw new Error("audit store down (sync)");
      },
    ]) {
      const made = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });
      made.audit.record.mockImplementation(failure);

      const result = await made.adapter.login(localLogin(made.local));

      // Positive arm: the audit writer ran and failed, and the session row exists.
      expect(made.audit.record).toHaveBeenCalledTimes(1);
      expect(made.local.allWrites().some((write) => write.table === "sessions" && write.op === "insert")).toBe(true);
      expect(result.token).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});

describe("mode local adversarial: a class-based audit writer or limiter keeps its receiver", () => {
  /** A class whose `record` uses `this`, as a writer with an injected database handle does. */
  class RecordingAudit {
    rows: any[] = [];
    async record(event: any): Promise<void> {
      this.rows.push(event);
    }
  }
  const arrowLimiter = () => ({
    consume: async () => ({ allowed: true, remaining: 5, retry_after_seconds: null }),
    recordFailure: async () => undefined,
    resetLimit: async () => undefined,
  });
  /** Only one member is a method that uses `this`: a fault in the others cannot hide the fault under test. */
  class ConsumeUsesThis {
    seen: string[] = [];
    recordFailure = async () => undefined;
    resetLimit = async () => undefined;
    async consume(request: any) {
      this.seen.push(`consume:${request.kind}`);
      return { allowed: true, remaining: 5, retry_after_seconds: null };
    }
  }
  class RecordFailureUsesThis {
    seen: string[] = [];
    consume = async () => ({ allowed: true, remaining: 5, retry_after_seconds: null });
    resetLimit = async () => undefined;
    async recordFailure(request: any) {
      this.seen.push(`recordFailure:${request.kind}`);
    }
  }
  class ResetLimitUsesThis {
    seen: string[] = [];
    consume = async () => ({ allowed: true, remaining: 5, retry_after_seconds: null });
    recordFailure = async () => undefined;
    async resetLimit(request: any) {
      this.seen.push(`resetLimit:${request.username}`);
    }
  }

  function build(audit: any, rateLimit: any, tables: Record<string, unknown[]>) {
    const local = makeLocalDb(tables as Record<string, any[]>);
    // The requests of these rows carry a loose executor, as in the other rows: the adapter is typed `any`.
    const adapter: any = createAccountAdapter({
      store: "local",
      db: local.db,
      audit,
      rateLimit,
      production: false,
      now: () => NOW,
    });
    return { adapter, local };
  }
  const known = () => ({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });

  it("SEC-4: a class audit writer receives the auth:login row of a sign-in on its own instance", async () => {
    // Control arm: an arrow function writer records the row.
    const rows: any[] = [];
    const control = build({ record: async (event: any) => void rows.push(event) }, arrowLimiter(), known());
    await control.adapter.login(localLogin(control.local));
    expect(rows.map((row) => row.action)).toEqual(["auth:login"]);

    const audit = new RecordingAudit();
    const made = build(audit, arrowLimiter(), known());
    await made.adapter.login(localLogin(made.local));

    expect(audit.rows.map((row) => row.action)).toEqual(["auth:login"]);
  });

  it("SEC-4: adapter.audit.record reaches a class audit writer on its own instance", async () => {
    const audit = new RecordingAudit();
    const made = build(audit, arrowLimiter(), {});

    const outcome = await errorOf(() =>
      made.adapter.audit.record({
        action: "auth:login",
        actorPersonId: USER_ID,
        actorStaffId: null,
        actorRole: "STUDENT",
        schoolId: SCHOOL_ID,
      }),
    );

    expect(outcome).toBeUndefined();
    expect(audit.rows).toHaveLength(1);
  });

  it("SES-16: a limiter whose consume uses this still checks both buckets of a sign-in", async () => {
    const limiter = new ConsumeUsesThis();
    const made = build({ record: async () => undefined }, limiter, known());

    const outcome = await errorOf(() => made.adapter.login(localLogin(made.local)));

    expect(outcome).toBeUndefined();
    expect(limiter.seen).toEqual(["consume:username", "consume:ip"]);
  });

  it("SES-16: a limiter whose recordFailure uses this still turns a wrong password into a 401 and counts both buckets", async () => {
    const limiter = new RecordFailureUsesThis();
    const made = build({ record: async () => undefined }, limiter, known());

    const error = await errorOf(() => made.adapter.login(localLogin(made.local, { password: WRONG })));

    expect(error).toBeInstanceOf(AccountAdapterError);
    expect(error).toMatchObject({ statusCode: 401, code: "INVALID_CREDENTIALS" });
    expect(limiter.seen).toEqual(["recordFailure:username", "recordFailure:ip"]);
  });

  it("SES-16: a limiter whose resetLimit uses this still completes a correct sign-in and clears the bucket", async () => {
    const limiter = new ResetLimitUsesThis();
    const made = build({ record: async () => undefined }, limiter, known());

    const outcome = await errorOf(() => made.adapter.login(localLogin(made.local)));

    expect(outcome).toBeUndefined();
    expect(limiter.seen).toEqual(["resetLimit:bluetiger47"]);
  });
});

describe("mode local adversarial: an executor that names a closed transaction (D25)", () => {
  const closedError = () => new Error("Transaction is closed");
  /** A transaction handle after its commit: every call fails. */
  function closedExecutor() {
    const fail = () => {
      throw closedError();
    };
    return { select: fail, insert: fail, update: fail, delete: fail, execute: fail, transaction: fail };
  }
  const legacyBcrypt = () => bcrypt.hashSync(PASSWORD, 4);

  type Case = { tables: Record<string, unknown[]>; call: (adapter: any, executor: unknown) => unknown };
  const buildCases = (): Record<string, Case> => ({
    login: {
      tables: { users: [USER], accounts: [credentialRow(hash)], sessions: [] },
      call: (adapter, executor) => adapter.login({ username: "BlueTiger47", password: PASSWORD, program: "reading", executor }),
    },
    getCurrentUser: {
      tables: { sessions: [liveSession()], users: [USER] },
      call: (adapter, executor) => adapter.getCurrentUser({ token: TOKEN, program: "reading", executor }),
    },
    logout: {
      tables: { sessions: [liveSession()], users: [USER] },
      call: (adapter, executor) => adapter.logout({ token: TOKEN, program: "reading", executor }),
    },
    "session.create": {
      tables: { users: [USER], sessions: [] },
      call: (adapter, executor) => adapter.session.create({ userId: USER_ID, executor }),
    },
    "session.delete": {
      tables: { sessions: [liveSession()] },
      call: (adapter, executor) => adapter.session.delete({ token: TOKEN, executor }),
    },
    "session.revokeAll": {
      tables: { sessions: [{ id: "s1" }] },
      call: (adapter, executor) => adapter.session.revokeAll({ userId: USER_ID, executor }),
    },
    "credentials.get": {
      tables: { accounts: [credentialRow(hash)] },
      call: (adapter, executor) => adapter.credentials.get({ userId: USER_ID, executor }),
    },
    "credentials.upsert": {
      tables: {},
      call: (adapter, executor) => adapter.credentials.upsert({ userId: USER_ID, passwordHash: hash, executor }),
    },
    "credentials.replace": {
      tables: { accounts: [credentialRow(hash)] },
      call: (adapter, executor) => adapter.credentials.replace({ userId: USER_ID, passwordHash: otherHash, executor }),
    },
    "credentials.replaceAndRevoke": {
      tables: { accounts: [credentialRow(hash)], sessions: [{ id: "s1" }] },
      call: (adapter, executor) => adapter.credentials.replaceAndRevoke({ userId: USER_ID, passwordHash: otherHash, executor }),
    },
    "credentials.rehash": {
      tables: { accounts: [credentialRow(hash)] },
      call: (adapter, executor) => adapter.credentials.rehash({ userId: USER_ID, password: PASSWORD, storedHash: legacyBcrypt(), executor }),
    },
    "credentials.adoptLegacy": {
      tables: { users: [{ ...USER, password: hash }], accounts: [] },
      call: (adapter, executor) => adapter.credentials.adoptLegacy({ userId: USER_ID, password: PASSWORD, legacyHash: hash, executor }),
    },
    changePassword: {
      tables: { sessions: [liveSession()], users: [USER], accounts: [credentialRow(hash)] },
      call: (adapter, executor) =>
        adapter.changePassword({ token: TOKEN, currentPassword: PASSWORD, newPassword: NEW_PASSWORD, executor }),
    },
    "temporaryPassword.change": {
      tables: { users: [USER], accounts: [credentialRow(otherHash, new Date(NOW.getTime() - DAY))], sessions: [{ id: "s1" }] },
      call: (adapter, executor) =>
        adapter.temporaryPassword.change({ username: "BlueTiger47", password: TEMP_PASSWORD, newPassword: TEMP_NEW_PASSWORD, executor }),
    },
  });

  it("SES-9: every mode-local call with a closed executor fails and never falls back to the main handle", async () => {
    const outcome: Record<string, unknown> = {};
    const cases = buildCases();
    for (const [name, { tables, call }] of Object.entries(cases)) {
      // Positive arm: the same request on a live executor does not fail.
      const control = makeLocalAdapter(tables);
      expect(await errorOf(() => call(control.adapter, control.local.db)), `${name} on a live executor`).toBeUndefined();

      const made = makeLocalAdapter(tables);
      const error = await errorOf(() => call(made.adapter, closedExecutor()));
      outcome[name] = {
        failed: error !== undefined,
        mainReads: made.local.state.reads.length,
        mainWrites: made.local.allWrites().length,
        audit: made.audit.record.mock.calls.length,
        failuresCounted: made.rateLimit.recordFailure.mock.calls.length,
      };
    }

    expect(outcome).toEqual(
      Object.fromEntries(Object.keys(cases).map((name) => [name, { failed: true, mainReads: 0, mainWrites: 0, audit: 0, failuresCounted: 0 }])),
    );
  }, 60_000);

  it("SES-9: a sign-in on a closed executor is a 503 and never a session, a cookie or a failure count", async () => {
    const made = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });

    const error = await errorOf(() =>
      made.adapter.login({ username: "BlueTiger47", password: PASSWORD, program: "reading", ip: "203.0.113.9", executor: closedExecutor() }),
    );

    expect(error).toBeInstanceOf(AccountAdapterError);
    expect(error).toMatchObject({ statusCode: 503, code: "SERVICE_UNAVAILABLE" });
    expect(made.rateLimit.recordFailure).not.toHaveBeenCalled();
    expect(made.audit.record).not.toHaveBeenCalled();
  });

  it("SES-9: when the reads work and the write on the executor fails, no success audit row, no reset and no write on the main handle", async () => {
    const half = (tables: Record<string, unknown[]>) => {
      const executor = makeLocalDb(tables as Record<string, any[]>);
      for (const method of ["insert", "update", "delete", "transaction"] as const) {
        (executor.db[method] as any).mockImplementation(() => {
          throw closedError();
        });
      }
      return executor;
    };
    const flows: Record<string, { tables: Record<string, unknown[]>; call: (adapter: any, executor: unknown) => unknown }> = {
      login: buildCases().login,
      changePassword: buildCases().changePassword,
      "temporaryPassword.change": buildCases()["temporaryPassword.change"],
    };

    const outcome: Record<string, unknown> = {};
    for (const [name, { tables, call }] of Object.entries(flows)) {
      const made = makeLocalAdapter(tables);
      const executor = half(tables);
      const error = await errorOf(() => call(made.adapter, executor.db));
      outcome[name] = {
        failed: error !== undefined,
        successAudit: auditActions(made.audit).filter((action) => action !== "auth:login_failed"),
        mainWrites: made.local.allWrites().length,
        executorWrites: executor.allWrites().length,
        // Only a correct sign-in resets a bucket before its session: temporary change and change must not reset.
        resetAfterFailedWrite: name === "login" ? 0 : made.rateLimit.resetLimit.mock.calls.length,
      };
    }

    expect(outcome).toEqual(
      Object.fromEntries(
        Object.keys(flows).map((name) => [name, { failed: true, successAudit: [], mainWrites: 0, executorWrites: 0, resetAfterFailedWrite: 0 }]),
      ),
    );
  });
});

describe("mode local adversarial: crafted values in dates and cookies", () => {
  const BAD_DATE = "not-a-date";

  it("SES-13: session.create refuses an expiresAt that is not a date with AccountAdapterError 400", async () => {
    const made = makeLocalAdapter({ users: [USER], sessions: [] });
    // Positive arm: a real date is accepted.
    const accepted = await made.adapter.session.create({
      userId: USER_ID,
      expiresAt: new Date(NOW.getTime() + DAY).toISOString(),
      executor: made.local.db,
    });
    expect(accepted.token).toMatch(/^[0-9a-f]{64}$/);

    const bad = makeLocalAdapter({ users: [USER], sessions: [] });
    const error = await errorOf(() => bad.adapter.session.create({ userId: USER_ID, expiresAt: BAD_DATE, executor: bad.local.db }));

    expect(error).toBeInstanceOf(AccountAdapterError);
    expect(error).toMatchObject({ statusCode: 400 });
  });

  it("SES-13: setSessionCookie refuses an expiresAt that is not a date with AccountAdapterError 400 and never a ZodError", async () => {
    const { adapter } = makeLocalAdapter();
    const token = "a".repeat(64);
    // Positive arm: a real date gives a cookie with a Max-Age.
    const cookie = adapter.setSessionCookie({ token, expiresAt: new Date(NOW.getTime() + DAY).toISOString() }).cookie;
    expect(cookie).toMatchObject({ name: "session_token", value: token, maxAge: 86400 });

    const error = await errorOf(() => adapter.setSessionCookie({ token, expiresAt: BAD_DATE }));

    expect(error).toBeInstanceOf(AccountAdapterError);
    expect(error).toMatchObject({ statusCode: 400 });
  });

  it("SES-13: session.liveForPeople refuses a now that is not a date with AccountAdapterError 400 and never an empty list", async () => {
    const tables = { sessions: [{ ...liveSession(), idleTimeoutSeconds: null }] };
    const made = makeLocalAdapter(tables);
    // Positive arm: with a real `now` the live session is listed.
    const listed = await made.adapter.session.liveForPeople({
      personIds: [USER_ID],
      now: NOW.toISOString(),
      executor: made.local.db,
    });
    expect(listed.sessions.map((row: any) => row.personId)).toEqual([USER_ID]);

    const bad = makeLocalAdapter(tables);
    const outcome = await bad.adapter.session
      .liveForPeople({ personIds: [USER_ID], now: BAD_DATE, executor: bad.local.db })
      .then(
        (value: unknown) => ({ value }),
        (error: unknown) => ({ error }),
      );

    expect(outcome).toHaveProperty("error");
    expect((outcome as any).error).toBeInstanceOf(AccountAdapterError);
    expect((outcome as any).error).toMatchObject({ statusCode: 400 });
  });

  it("FR-3: readSessionCookie reads the exact cookie name, the first of two, and survives a very long header", () => {
    const { adapter } = makeLocalAdapter();
    const read = (cookieHeader: string | null) => adapter.readSessionCookie({ cookieHeader }).value;

    expect(read("session_token=good")).toBe("good");
    expect(read("xsession_token=evil; session_token=good")).toBe("good");
    expect(read("session_token_extra=evil")).toBeNull();
    expect(read("SESSION_TOKEN=evil")).toBeNull();
    expect(read("__Secure-ra_session=directory-value; ra_session=directory-value")).toBeNull();
    expect(read("session_token=first; session_token=second")).toBe("first");
    expect(read(`${"a=b; ".repeat(50_000)}session_token=tail`)).toBe("tail");
    expect(read(null)).toBeNull();
  });
});

describe("mode local adversarial: the public surface exports nothing private", () => {
  const SUBPATH = "@reading-advantage/auth/account-adapter";
  const PUBLIC_EXPORTS = [
    "AccountAdapterError",
    "NotImplementedError",
    "SESSION_COOKIE_NAMES",
    "createAccountAdapter",
    "createLoginRateLimit",
    "directoryPoolMax",
    "resolveAccountStore",
    "resolveSessionCookie",
  ];

  it("SES-13: the adapter module exports only the eight public names", () => {
    expect(Object.keys(adapterModule).sort()).toEqual([...PUBLIC_EXPORTS].sort());
  });

  it("SES-13: the built subpath @reading-advantage/auth/account-adapter exports no name outside the public list", async () => {
    let mod: any;
    let failure: unknown;
    try {
      mod = await import(/* @vite-ignore */ SUBPATH);
    } catch (error) {
      failure = error;
    }

    expect(failure, String((failure as Error | undefined)?.message)).toBeUndefined();
    // Positive arm: the builder is exported, so the list below is not an empty module.
    expect(typeof mod.createAccountAdapter).toBe("function");
    expect(Object.keys(mod).filter((name) => !PUBLIC_EXPORTS.includes(name))).toEqual([]);
  });

  it("SES-13: package.json maps the subpath to dist/account-adapter only, with no wildcard or source path", () => {
    const pkg = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8"));
    const keys: string[] = Object.keys(pkg.exports);

    expect(keys).toContain("./account-adapter");
    expect(keys.filter((key) => key.includes("*"))).toEqual([]);
    expect(keys.filter((key) => key.startsWith("./account-adapter/") || key.includes("src") || key.includes("fixtures"))).toEqual([]);
    for (const target of Object.values(pkg.exports["./account-adapter"]) as string[]) {
      expect(target).toMatch(/^\.\/dist\/account-adapter\/index\.(d\.ts|js)$/);
    }
    // The barrel stays free of the adapter: barrel-import-timeout.test.ts pins its import time.
    const barrel = readFileSync(new URL("../../index.ts", import.meta.url), "utf8");
    expect(barrel).not.toMatch(/account-adapter/);
  });

  it("SES-13: a built local adapter has the FR-1 members only and no handle, context or dependency", () => {
    const { adapter } = makeLocalAdapter();
    const members: Record<string, string[]> = {
      "": ["audit", "changePassword", "clearSessionCookie", "credentials", "getCurrentUser", "login", "logout", "readSessionCookie", "requireRole", "requireUser", "session", "setSessionCookie", "temporaryPassword"],
      session: ["chooseSchool", "closeClassLogin", "create", "delete", "liveForPeople", "revokeAll", "validate"],
      credentials: ["adoptLegacy", "create", "dummyHash", "dummyLookup", "get", "hasPassword", "hash", "rehash", "replace", "replaceAndRevoke", "upsert", "verify"],
      audit: ["record"],
      temporaryPassword: ["change"],
    };
    const extras = Object.fromEntries(
      Object.entries(members).map(([path, allowed]) => {
        const target = path === "" ? adapter : adapter[path];
        return [path || "adapter", Object.keys(target).filter((key) => !allowed.includes(key))];
      }),
    );

    expect(typeof adapter.login).toBe("function");
    expect(extras).toEqual({ adapter: [], session: [], credentials: [], audit: [], temporaryPassword: [] });
    expect(Object.getOwnPropertySymbols(adapter)).toEqual([]);
    for (const name of ["deps", "db", "context", "executorFor", "rateLimit", "port"]) {
      expect(adapter[name], name).toBeUndefined();
    }
  });
});
