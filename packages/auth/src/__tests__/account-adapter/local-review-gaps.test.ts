/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { ZodError } from "zod";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountAdapterError } from "../../account-adapter/contracts.js";
import { createLoginRateLimit } from "../../account-adapter/rate-limit.js";
import { hashPassword } from "../../password.js";
import { _testkit } from "../../rate-limit.js";
import { NOW, SCHOOL_ID, makeLocalAdapter } from "./fixtures/make-adapter.js";

/**
 * Mode-local gaps of Phase 2.
 * Each test names a contract that mode local must keep as `login.ts`,
 * `temporary-password.ts` and the api routes keep it.
 */

const PASSWORD = "correct-horse-battery";
const TOKEN = "raw-token-value";
const TOKEN_HASH = createHash("sha256").update(TOKEN).digest("hex");
const DAY = 24 * 60 * 60 * 1000;
const USER_ID = "user-1";
const USER = {
  id: USER_ID,
  username: "bluetiger47",
  name: "Student A1",
  role: "STUDENT",
  schoolId: SCHOOL_ID,
  xp: 0,
  level: 1,
  cefrLevel: "A1",
  email: null,
  password: null,
};

let hash: string;
let otherHash: string;
beforeAll(async () => {
  hash = await hashPassword(PASSWORD);
  otherHash = await hashPassword("another-password-1");
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});

/** The credential row of the local tests. */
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

/** The error that a call raises, or undefined when the call resolves. Sync and async calls both work. */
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

describe("local captchaRequired on a refusal (FR-7, D32)", () => {
  it("SES-16: a local 429 refusal of adapter.login carries captchaRequired from the username bucket", async () => {
    const refused = makeLocalAdapter(
      { users: [USER], accounts: [credentialRow(hash)], sessions: [] },
      { rateLimit: limiterAnswering({ allowed: false, remaining: 0, retry_after_seconds: 120, captchaRequired: true }) },
    );
    const noCaptcha = makeLocalAdapter(
      { users: [USER], accounts: [credentialRow(hash)], sessions: [] },
      { rateLimit: limiterAnswering({ allowed: false, remaining: 0, retry_after_seconds: 90, captchaRequired: false }) },
    );

    const withCaptcha = await errorOf(() => refused.adapter.login(localLogin(refused.local)));
    const without = await errorOf(() => noCaptcha.adapter.login(localLogin(noCaptcha.local)));

    // Positive arm: both refusals are the 429 of the bucket, with the window that the bucket gave.
    expect(withCaptcha).toMatchObject({ statusCode: 429, code: "RATE_LIMITED", retryAfterSeconds: 120 });
    expect(without).toMatchObject({ statusCode: 429, code: "RATE_LIMITED", retryAfterSeconds: 90 });
    // Today `login.ts` puts `captchaRequired: true` in the 429 body only when the bucket asks for it.
    expect(withCaptcha.captchaRequired).toBe(true);
    expect(without.captchaRequired).toBeFalsy();
    expect(refused.local.allWrites()).toEqual([]);
  });

  it("SES-16: a local 401 refusal on a wrong password carries captchaRequired from the username bucket", async () => {
    const tables = { users: [USER], accounts: [credentialRow(hash)], sessions: [] };
    const on = makeLocalAdapter(tables, { rateLimit: limiterAnswering({ captchaRequired: true }) });
    const off = makeLocalAdapter(tables, { rateLimit: limiterAnswering({ captchaRequired: false }) });

    const withCaptcha = await errorOf(() => on.adapter.login(localLogin(on.local, { password: "wrong-password-1" })));
    const without = await errorOf(() => off.adapter.login(localLogin(off.local, { password: "wrong-password-1" })));

    expect(withCaptcha).toMatchObject({ statusCode: 401, code: "INVALID_CREDENTIALS" });
    expect(without).toMatchObject({ statusCode: 401, code: "INVALID_CREDENTIALS" });
    expect(withCaptcha.captchaRequired).toBe(true);
    expect(without.captchaRequired).toBeFalsy();
    // The failure counted in the bucket, so the refusal came after the password check.
    expect(on.rateLimit.recordFailure).toHaveBeenCalled();
  });

  it("SES-16: a local 401 refusal on an unknown username carries captchaRequired from the username bucket", async () => {
    const on = makeLocalAdapter(
      { users: [], accounts: [], sessions: [] },
      { rateLimit: limiterAnswering({ captchaRequired: true }) },
    );

    const error = await errorOf(() => on.adapter.login(localLogin(on.local, { username: "nobody00" })));

    expect(error).toMatchObject({ statusCode: 401, code: "INVALID_CREDENTIALS" });
    expect(error.captchaRequired).toBe(true);
    expect(on.rateLimit.recordFailure).toHaveBeenCalled();
  });
});

describe("local audit action names (FR-2)", () => {
  it("SES-13: local login writes the audit actions auth:login and auth:login_failed", async () => {
    const ok = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });
    const bad = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });

    await ok.adapter.login(localLogin(ok.local));
    await expect(bad.adapter.login(localLogin(bad.local, { password: "wrong-password-1" }))).rejects.toMatchObject({
      statusCode: 401,
    });

    // Today `login.ts` writes the colon names, and `primary-dashboards/school.ts` reads `auth:login`.
    expect(auditActions(ok.audit)).toEqual(["auth:login"]);
    expect(auditActions(bad.audit)).toEqual(["auth:login_failed"]);
  });

  it("SES-13: local changePassword writes the audit action auth:password_changed", async () => {
    const { adapter, local, audit } = makeLocalAdapter({
      sessions: [liveSession()],
      users: [USER],
      accounts: [credentialRow(hash)],
    });

    await adapter.changePassword({
      token: TOKEN,
      program: "reading",
      currentPassword: PASSWORD,
      newPassword: "a-new-long-password-9",
      executor: local.db,
    });

    // Positive arm: the password changed, so the audit row belongs to a real change.
    expect(local.allWrites().some((write) => write.table === "accounts" && write.op === "update")).toBe(true);
    expect(auditActions(audit)).toEqual(["auth:password_changed"]);
  });

  it("SES-13: local temporaryPassword.change writes the audit action auth:password_changed", async () => {
    const { adapter, local, audit } = makeLocalAdapter({
      users: [USER],
      accounts: [credentialRow(otherHash, new Date(NOW.getTime() - DAY))],
      sessions: [{ id: "s1" }],
    });

    const result = await adapter.temporaryPassword.change({
      username: "BlueTiger47",
      password: "another-password-1",
      newPassword: "brand-new-password-9",
      ip: "203.0.113.9",
      userAgent: "vitest",
      executor: local.db,
    });

    expect(result).toEqual({ success: true });
    expect(auditActions(audit)).toEqual(["auth:password_changed"]);
  });
});

describe("local session.chooseSchool", () => {
  it("SES-13: local session.chooseSchool refuses with an AccountAdapterError and writes nothing", async () => {
    const { adapter, local, audit } = makeLocalAdapter({
      sessions: [liveSession()],
      users: [USER],
    });

    const error = await errorOf(() =>
      adapter.session.chooseSchool({
        token: TOKEN,
        program: "reading",
        schoolId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        executor: local.db,
      }),
    );

    expect(error).toBeInstanceOf(AccountAdapterError);
    // The refusal is not the "no session" refusal: the session of the token is live.
    expect(error.code).not.toBe("UNAUTHENTICATED");
    expect(error.statusCode).not.toBe(401);
    // `users.schoolId` is the tenant key of mode local. No change and no audit row.
    expect(local.allWrites()).toEqual([]);
    expect(audit.record).not.toHaveBeenCalled();
  });
});

describe("export path of the adapter (R-5)", () => {
  const SUBPATH = "@reading-advantage/auth/account-adapter";

  it("SES-13: the package exports the subpath ./account-adapter with types, import and default", () => {
    const pkg = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8"));

    expect(pkg.exports["./account-adapter"]).toEqual({
      types: "./dist/account-adapter/index.d.ts",
      import: "./dist/account-adapter/index.js",
      default: "./dist/account-adapter/index.js",
    });
    // The barrel stays as it is: barrel-import-timeout.test.ts pins its import time.
    expect(Object.keys(pkg.exports)).toContain(".");
  });

  it("SES-13: @reading-advantage/auth/account-adapter resolves and exports createAccountAdapter and createLoginRateLimit", async () => {
    let mod: any;
    let failure: unknown;
    try {
      mod = await import(/* @vite-ignore */ SUBPATH);
    } catch (error) {
      failure = error;
    }

    expect(failure, String((failure as Error | undefined)?.message)).toBeUndefined();
    expect(typeof mod.createAccountAdapter).toBe("function");
    expect(typeof mod.createLoginRateLimit).toBe("function");
    expect(typeof mod.AccountAdapterError).toBe("function");
  });

  it("SES-13: the adapter index exports createLoginRateLimit and the AccountAdapterDeps type", () => {
    const source = readFileSync(new URL("../../account-adapter/index.ts", import.meta.url), "utf8");

    expect(source).toMatch(/export\s+type\s*\{[^}]*\bAccountAdapterDeps\b[^}]*\}/);
    expect(source).toMatch(/export\s*\{[^}]*\bcreateLoginRateLimit\b[^}]*\}/);
  });
});

describe("local limiter store", () => {
  /** A stub of the Drizzle handle: the Postgres store calls `execute`, the memory store never does. */
  function stubDb() {
    return {
      execute: vi.fn(async () => []),
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => ({ for: vi.fn(() => ({ limit: vi.fn(async () => []) })) })),
        })),
      })),
      insert: vi.fn(() => ({ values: vi.fn(() => ({ onConflictDoUpdate: vi.fn(async () => undefined) })) })),
      delete: vi.fn(() => ({ where: vi.fn(async () => undefined) })),
    };
  }

  afterEach(() => {
    _testkit.resetRateLimiter();
  });

  it("SES-16: local createLoginRateLimit({ db }) uses the Postgres store of db when no store is configured globally", async () => {
    _testkit.resetRateLimiter();
    const db = stubDb();
    const limiter = createLoginRateLimit({ db, now: () => NOW });

    await limiter.recordFailure({ kind: "username", key: "teacher1" });

    // The api login route reaches the Postgres store with `configurePostgresRateLimiter(db)` today.
    // The adapter takes `{ db }` in its place, so the failure must go through `db.execute`.
    expect(db.execute).toHaveBeenCalled();
  });
});

describe("local executor is required (D25)", () => {
  /** One call per mode-local write request, with the tables that its success needs. Built at run time: the hashes come from `beforeAll`. */
  const buildCases = (): Record<string, { tables: Record<string, unknown[]>; call: (adapter: any, executor?: unknown) => unknown }> => ({
    login: {
      tables: { users: [USER], accounts: [credentialRow(hash)], sessions: [] },
      call: (adapter, executor) =>
        adapter.login({ username: "BlueTiger47", password: PASSWORD, program: "reading", ...(executor ? { executor } : {}) }),
    },
    "session.create": {
      tables: { users: [USER], sessions: [] },
      call: (adapter, executor) => adapter.session.create({ userId: USER_ID, ...(executor ? { executor } : {}) }),
    },
    "session.revokeAll": {
      tables: { sessions: [{ id: "s1" }] },
      call: (adapter, executor) => adapter.session.revokeAll({ userId: USER_ID, ...(executor ? { executor } : {}) }),
    },
    "credentials.upsert": {
      tables: {},
      call: (adapter, executor) =>
        adapter.credentials.upsert({ userId: USER_ID, passwordHash: hash, ...(executor ? { executor } : {}) }),
    },
    "credentials.replace": {
      tables: { accounts: [credentialRow(hash)] },
      call: (adapter, executor) =>
        adapter.credentials.replace({ userId: USER_ID, passwordHash: otherHash, ...(executor ? { executor } : {}) }),
    },
    changePassword: {
      tables: { sessions: [liveSession()], users: [USER], accounts: [credentialRow(hash)] },
      call: (adapter, executor) =>
        adapter.changePassword({
          token: TOKEN,
          currentPassword: PASSWORD,
          newPassword: "a-new-long-password-9",
          ...(executor ? { executor } : {}),
        }),
    },
    "temporaryPassword.change": {
      tables: { users: [USER], accounts: [credentialRow(otherHash, new Date(NOW.getTime() - DAY))], sessions: [{ id: "s1" }] },
      call: (adapter, executor) =>
        adapter.temporaryPassword.change({
          username: "BlueTiger47",
          password: "another-password-1",
          newPassword: "brand-new-password-9",
          ...(executor ? { executor } : {}),
        }),
    },
  });

  it("SES-9: a local write request without executor fails validation with an AccountAdapterError and touches no table", async () => {
    const cases = buildCases();
    const outcome: Record<string, string> = {};
    for (const [name, { tables, call }] of Object.entries(cases)) {
      // Positive arm: the same request with its executor does not fail validation.
      const withExecutor = makeLocalAdapter(tables);
      const accepted = await errorOf(() => call(withExecutor.adapter, withExecutor.local.db));
      expect(accepted, `${name} with executor`).toBeUndefined();

      const bare = makeLocalAdapter(tables);
      const error = await errorOf(() => call(bare.adapter));
      const touched = bare.local.allWrites().length + bare.local.state.reads.length;
      outcome[name] = `${error instanceof AccountAdapterError ? "AccountAdapterError" : "none"}:${touched}`;
    }

    // Every request is refused before it reads or writes a table.
    expect(outcome).toEqual(Object.fromEntries(Object.keys(cases).map((name) => [name, "AccountAdapterError:0"])));
  });
});

describe("local audit failure after a password change", () => {
  it("SES-13: local changePassword resolves when the audit writer throws, after the password changed", async () => {
    const { adapter, local, audit } = makeLocalAdapter({
      sessions: [liveSession()],
      users: [USER],
      accounts: [credentialRow(hash)],
    });
    audit.record.mockRejectedValue(new Error("audit store down"));

    const error = await errorOf(() =>
      adapter.changePassword({
        token: TOKEN,
        program: "reading",
        currentPassword: PASSWORD,
        newPassword: "a-new-long-password-9",
        executor: local.db,
      }),
    );

    // Positive arm: the password write ran and the audit writer ran and threw.
    expect(local.allWrites().some((write) => write.table === "accounts" && write.op === "update")).toBe(true);
    expect(audit.record).toHaveBeenCalledTimes(1);
    // The change resolves when the audit writer throws.
    expect(error).toBeUndefined();
  });

  it("SES-13: local temporaryPassword.change resolves with success when the audit writer throws", async () => {
    const { adapter, local, audit } = makeLocalAdapter({
      users: [USER],
      accounts: [credentialRow(otherHash, new Date(NOW.getTime() - DAY))],
      sessions: [{ id: "s1" }],
    });
    audit.record.mockRejectedValue(new Error("audit store down"));

    const outcome = await adapter.temporaryPassword
      .change({
        username: "BlueTiger47",
        password: "another-password-1",
        newPassword: "brand-new-password-9",
        ip: "203.0.113.9",
        userAgent: "vitest",
        executor: local.db,
      })
      .then(
        (value: unknown) => ({ value }),
        (error: unknown) => ({ error }),
      );

    expect(local.allWrites().some((write) => write.table === "accounts" && write.op === "update")).toBe(true);
    expect(audit.record).toHaveBeenCalledTimes(1);
    expect(outcome).toEqual({ value: { success: true } });
  });
});

describe("invalid request error class", () => {
  it("SES-13: an invalid local request raises AccountAdapterError 400 and never a ZodError", async () => {
    const { adapter, local } = makeLocalAdapter();
    const executor = local.db;
    const calls: Record<string, () => unknown> = {
      "session.create": () => adapter.session.create({ executor }),
      "session.revokeAll": () => adapter.session.revokeAll({ executor }),
      "session.validate": () => adapter.session.validate({ token: 42, executor }),
      "credentials.upsert": () => adapter.credentials.upsert({ executor }),
      changePassword: () => adapter.changePassword({ token: 42, executor }),
      "temporaryPassword.change": () => adapter.temporaryPassword.change({ executor }),
      setSessionCookie: () => adapter.setSessionCookie({}),
    };

    const outcome: Record<string, string> = {};
    for (const [name, call] of Object.entries(calls)) {
      const error = await errorOf(call);
      outcome[name] =
        error instanceof ZodError
          ? "ZodError"
          : error instanceof AccountAdapterError
            ? `AccountAdapterError:${error.statusCode}`
            : "none";
    }

    expect(outcome).toEqual(Object.fromEntries(Object.keys(calls).map((name) => [name, "AccountAdapterError:400"])));
  });
});
