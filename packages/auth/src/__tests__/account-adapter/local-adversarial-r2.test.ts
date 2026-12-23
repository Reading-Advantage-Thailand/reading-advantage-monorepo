/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash } from "node:crypto";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountAdapterError } from "../../account-adapter/contracts.js";
import { createAccountAdapter } from "../../account-adapter/index.js";
import * as passwordModule from "../../password.js";
import { CLASS_LOGIN_ID, NOW, SCHOOL_ID, makeLocalAdapter } from "./fixtures/make-adapter.js";
import { makeLocalDb } from "./fixtures/make-local-db.js";

/**
 * Adversarial tests of mode local, Phase 2 (role measure-adversarial-testing).
 * The rows attack earlier fixes: the receiver fix,
 * the ISO date rule and the request metadata policy.
 * Each case checks an account adapter requirement.
 * The `verifyPassword` wrapper only counts calls: it runs the real Argon2id and bcrypt code.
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
const TOKEN_HASH = createHash("sha256").update(TOKEN).digest("hex");
const DAY = 24 * 60 * 60 * 1000;
const USER_ID = "user-1";
const TEACHER_ID = "user-2";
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
const TEACHER = { ...USER, id: TEACHER_ID, username: "teacher1", name: "Teacher One", role: "TEACHER" };

let hash: string;
let otherHash: string;
beforeAll(async () => {
  hash = await passwordModule.hashPassword(PASSWORD);
  otherHash = await passwordModule.hashPassword(TEMP_PASSWORD);
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  verifySpy.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

/** The credential row of the tests. */
function credentialRow(password: string | null, temporaryPasswordIssuedAt: Date | null = null, userId = USER_ID) {
  return {
    id: `${userId}_credential`,
    userId,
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

/** The tables of a user with a password. */
const known = () => ({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });

/** The tables of a user with a pending temporary password. */
const tempTables = () => ({
  users: [USER],
  accounts: [credentialRow(otherHash, new Date(NOW.getTime() - DAY))],
  sessions: [{ id: "s1" }],
});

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

/** A temporary-password change request. */
function tempChange(local: { db: unknown }, overrides: Record<string, unknown> = {}) {
  return {
    username: "BlueTiger47",
    password: TEMP_PASSWORD,
    newPassword: TEMP_NEW_PASSWORD,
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

/** The answer of a bucket that allows. */
const allowedCheck = () => ({ allowed: true, remaining: 5, retry_after_seconds: null });

/** A rate limit of arrow functions that allows every attempt. */
const quietLimiter = () => ({
  consume: async () => allowedCheck(),
  recordFailure: async () => undefined,
  resetLimit: async () => undefined,
});

/** An audit writer of one arrow function. */
const quietAudit = () => ({ record: async () => undefined });

/**
 * Builds a mode-local adapter straight from `createAccountAdapter`, so a test owns the deps object.
 * @param audit The audit writer of the caller.
 * @param rateLimit The rate limit of the caller.
 * @param tables The rows that a select of each table returns.
 * @param extra Other deps members.
 * @returns The adapter, the database double and the deps object that the caller holds.
 */
function build(audit: any, rateLimit: any, tables: Record<string, unknown[]>, extra: Record<string, unknown> = {}) {
  const local = makeLocalDb(tables as Record<string, any[]>);
  const deps: any = {
    store: "local",
    db: local.db,
    audit,
    rateLimit,
    production: false,
    now: () => NOW,
    ...extra,
  };
  const adapter: any = createAccountAdapter(deps);
  return { adapter, local, deps };
}

/** The effects that a request had, read from the doubles of `makeLocalAdapter`. */
function effects(made: any) {
  return {
    consumed: made.rateLimit.consume.mock.calls.length,
    failures: made.rateLimit.recordFailure.mock.calls.length,
    resets: made.rateLimit.resetLimit.mock.calls.length,
    reads: made.local.state.reads.length,
    writes: made.local.allWrites().length,
    verifies: verifySpy.mock.calls.length,
    audit: made.audit.record.mock.calls.length,
  };
}
const NOTHING = { consumed: 0, failures: 0, resets: 0, reads: 0, writes: 0, verifies: 0, audit: 0 };

/** The session inserts that a double recorded. */
const sessionInserts = (made: any) =>
  made.local.allWrites().filter((write: any) => write.table === "sessions" && write.op === "insert");

/** One call that a writer or a limiter received: the object that it ran on and what it was asked. */
type Logged = { self: unknown; what: string };

describe("mode local adversarial: audit writer receiver shapes", () => {
  /** Each factory builds a writer whose methods read `this` and log it. */
  const auditShapes: Record<string, () => { audit: any; log: Logged[]; expectedSelf: () => unknown }> = {
    "arrow functions (control)": () => {
      const log: Logged[] = [];
      const audit = { record: async (event: any) => void log.push({ self: null, what: event.action }) };
      return { audit, log, expectedSelf: () => null };
    },
    "class with a prototype method": () => {
      const log: Logged[] = [];
      class Writer {
        async record(event: any) {
          log.push({ self: this, what: event.action });
        }
      }
      const audit = new Writer();
      return { audit, log, expectedSelf: () => audit };
    },
    "subclass that inherits the prototype method": () => {
      const log: Logged[] = [];
      class Base {
        async record(event: any) {
          log.push({ self: this, what: event.action });
        }
      }
      class Derived extends Base {}
      const audit = new Derived();
      return { audit, log, expectedSelf: () => audit };
    },
    "class getter that returns an unbound function": () => {
      const log: Logged[] = [];
      const write = async function (this: unknown, event: any) {
        log.push({ self: this, what: event.action });
      };
      class Writer {
        get record() {
          return write;
        }
      }
      const audit = new Writer();
      return { audit, log, expectedSelf: () => audit };
    },
    "plain object whose function member reads this": () => {
      const log: Logged[] = [];
      const audit = {
        async record(event: any) {
          log.push({ self: this, what: event.action });
        },
      };
      return { audit, log, expectedSelf: () => audit };
    },
    "bound function": () => {
      const log: Logged[] = [];
      const target = {
        async record(this: unknown, event: any) {
          log.push({ self: this, what: event.action });
        },
      };
      const audit = { record: target.record.bind(target) };
      return { audit, log, expectedSelf: () => target };
    },
    "Proxy over a class instance": () => {
      const log: Logged[] = [];
      class Writer {
        async record(event: any) {
          log.push({ self: this, what: event.action });
        }
      }
      const audit: any = new Proxy(new Writer(), {
        get: (target, property, receiver) => Reflect.get(target, property, receiver),
      });
      return { audit, log, expectedSelf: () => audit };
    },
  };

  /** Runs the five flows that write or call the audit writer. */
  async function runAuditFlows(audit: any) {
    const ok = build(audit, quietLimiter(), known());
    await ok.adapter.login(localLogin(ok.local));
    const bad = build(audit, quietLimiter(), known());
    await errorOf(() => bad.adapter.login(localLogin(bad.local, { password: WRONG })));
    const change = build(audit, quietLimiter(), { sessions: [liveSession()], users: [USER], accounts: [credentialRow(hash)] });
    await change.adapter.changePassword({
      token: TOKEN,
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
      executor: change.local.db,
    });
    const temp = build(audit, quietLimiter(), tempTables());
    await temp.adapter.temporaryPassword.change(tempChange(temp.local));
    const explicit = build(audit, quietLimiter(), {});
    await explicit.adapter.audit.record({
      action: "auth:login",
      actorPersonId: USER_ID,
      actorStaffId: null,
      actorRole: "STUDENT",
      schoolId: SCHOOL_ID,
    });
  }

  it("SEC-4: every writer shape gets all five audit rows, each on the object that the caller passed", async () => {
    const outcome: Record<string, unknown> = {};
    for (const [name, make] of Object.entries(auditShapes)) {
      const { audit, log, expectedSelf } = make();
      await runAuditFlows(audit);
      outcome[name] = {
        rows: log.map((entry) => entry.what),
        receiverIsWriter: log.every((entry) => entry.self === expectedSelf()),
      };
    }

    const rows = ["auth:login", "auth:login_failed", "auth:password_changed", "auth:password_changed", "auth:login"];
    expect(outcome).toEqual(
      Object.fromEntries(Object.keys(auditShapes).map((name) => [name, { rows, receiverIsWriter: true }])),
    );
  }, 30_000);
});

describe("mode local adversarial: rate limit receiver shapes", () => {
  /** Each factory builds a limiter whose methods read `this` and log it. */
  const limiterShapes: Record<string, () => { limiter: any; log: Logged[]; expectedSelf: () => unknown }> = {
    "arrow functions (control)": () => {
      const log: Logged[] = [];
      const limiter = {
        consume: async (request: any) => (log.push({ self: null, what: `consume:${request.kind}` }), allowedCheck()),
        recordFailure: async (request: any) => void log.push({ self: null, what: `recordFailure:${request.kind}` }),
        resetLimit: async (request: any) => void log.push({ self: null, what: `resetLimit:${request.username}` }),
      };
      return { limiter, log, expectedSelf: () => null };
    },
    "class with prototype methods": () => {
      const log: Logged[] = [];
      class Limiter {
        async consume(request: any) {
          log.push({ self: this, what: `consume:${request.kind}` });
          return allowedCheck();
        }
        async recordFailure(request: any) {
          log.push({ self: this, what: `recordFailure:${request.kind}` });
        }
        async resetLimit(request: any) {
          log.push({ self: this, what: `resetLimit:${request.username}` });
        }
      }
      const limiter = new Limiter();
      return { limiter, log, expectedSelf: () => limiter };
    },
    "subclass that inherits the prototype methods": () => {
      const log: Logged[] = [];
      class Base {
        async consume(request: any) {
          log.push({ self: this, what: `consume:${request.kind}` });
          return allowedCheck();
        }
        async recordFailure(request: any) {
          log.push({ self: this, what: `recordFailure:${request.kind}` });
        }
        async resetLimit(request: any) {
          log.push({ self: this, what: `resetLimit:${request.username}` });
        }
      }
      class Derived extends Base {}
      const limiter = new Derived();
      return { limiter, log, expectedSelf: () => limiter };
    },
    "class getters that return unbound functions": () => {
      const log: Logged[] = [];
      const consume = async function (this: unknown, request: any) {
        log.push({ self: this, what: `consume:${request.kind}` });
        return allowedCheck();
      };
      const recordFailure = async function (this: unknown, request: any) {
        log.push({ self: this, what: `recordFailure:${request.kind}` });
      };
      const resetLimit = async function (this: unknown, request: any) {
        log.push({ self: this, what: `resetLimit:${request.username}` });
      };
      class Limiter {
        get consume() {
          return consume;
        }
        get recordFailure() {
          return recordFailure;
        }
        get resetLimit() {
          return resetLimit;
        }
      }
      const limiter = new Limiter();
      return { limiter, log, expectedSelf: () => limiter };
    },
    "bound functions": () => {
      const log: Logged[] = [];
      const target = {
        async consume(this: unknown, request: any) {
          log.push({ self: this, what: `consume:${request.kind}` });
          return allowedCheck();
        },
        async recordFailure(this: unknown, request: any) {
          log.push({ self: this, what: `recordFailure:${request.kind}` });
        },
        async resetLimit(this: unknown, request: any) {
          log.push({ self: this, what: `resetLimit:${request.username}` });
        },
      };
      const limiter = {
        consume: target.consume.bind(target),
        recordFailure: target.recordFailure.bind(target),
        resetLimit: target.resetLimit.bind(target),
      };
      return { limiter, log, expectedSelf: () => target };
    },
    "Proxy over a class instance": () => {
      const log: Logged[] = [];
      class Limiter {
        async consume(request: any) {
          log.push({ self: this, what: `consume:${request.kind}` });
          return allowedCheck();
        }
        async recordFailure(request: any) {
          log.push({ self: this, what: `recordFailure:${request.kind}` });
        }
        async resetLimit(request: any) {
          log.push({ self: this, what: `resetLimit:${request.username}` });
        }
      }
      const limiter: any = new Proxy(new Limiter(), {
        get: (target, property, receiver) => Reflect.get(target, property, receiver),
      });
      return { limiter, log, expectedSelf: () => limiter };
    },
  };

  it("SES-16: every limiter shape sees the same calls on the object that the caller passed, in login, a wrong password and a temporary change", async () => {
    const outcome: Record<string, unknown> = {};
    for (const [name, make] of Object.entries(limiterShapes)) {
      const { limiter, log, expectedSelf } = make();
      const ok = build(quietAudit(), limiter, known());
      await ok.adapter.login(localLogin(ok.local));
      const afterOk = log.splice(0);
      const bad = build(quietAudit(), limiter, known());
      const refusal = await errorOf(() => bad.adapter.login(localLogin(bad.local, { password: WRONG })));
      const afterBad = log.splice(0);
      const temp = build(quietAudit(), limiter, tempTables());
      const changed = await temp.adapter.temporaryPassword.change(tempChange(temp.local));
      const afterTemp = log.splice(0);
      outcome[name] = {
        login: afterOk.map((entry) => entry.what),
        wrongPassword: [refusal?.statusCode, ...afterBad.map((entry) => entry.what)],
        temporaryChange: [changed?.success, ...afterTemp.map((entry) => entry.what)],
        receiverIsLimiter: [...afterOk, ...afterBad, ...afterTemp].every((entry) => entry.self === expectedSelf()),
      };
    }

    expect(outcome).toEqual(
      Object.fromEntries(
        Object.keys(limiterShapes).map((name) => [
          name,
          {
            login: ["consume:username", "consume:ip", "resetLimit:bluetiger47"],
            wrongPassword: [401, "consume:username", "consume:ip", "recordFailure:username", "recordFailure:ip"],
            temporaryChange: [true, "consume:username", "consume:ip", "resetLimit:bluetiger47"],
            receiverIsLimiter: true,
          },
        ]),
      ),
    );
  }, 60_000);
});

describe("mode local adversarial: a deps object that changes after the build", () => {
  it("SES-16: a deps.rateLimit, deps.audit, deps.now or deps.production that the caller reassigns after the build changes nothing", async () => {
    const full = {
      consume: vi.fn(async () => ({ allowed: false, remaining: 0, retry_after_seconds: 120, captchaRequired: true })),
      recordFailure: vi.fn(async () => undefined),
      resetLimit: vi.fn(async () => undefined),
    };
    const permissive = { consume: vi.fn(async () => allowedCheck()), recordFailure: vi.fn(), resetLimit: vi.fn() };
    const first = build(quietAudit(), full, known());
    first.deps.rateLimit = permissive;
    const refusal = await errorOf(() => first.adapter.login(localLogin(first.local)));

    // The bucket of the build still decides: the full bucket refuses before any lookup.
    expect(refusal).toMatchObject({ statusCode: 429, code: "RATE_LIMITED", captchaRequired: true });
    expect(full.consume).toHaveBeenCalled();
    expect(permissive.consume).not.toHaveBeenCalled();
    expect(first.local.state.reads).toEqual([]);

    const audit = { record: vi.fn(async () => undefined) };
    const other = { record: vi.fn(async () => undefined) };
    const second = build(audit, quietLimiter(), known());
    second.deps.audit = other;
    second.deps.production = true;
    second.deps.now = () => new Date(0);
    const result = await second.adapter.login(localLogin(second.local));

    expect(audit.record).toHaveBeenCalledTimes(1);
    expect(other.record).not.toHaveBeenCalled();
    expect(result.cookie).toMatchObject({ secure: false, maxAge: 7 * 24 * 60 * 60 });
    expect(result.expiresAt).toBe(new Date(NOW.getTime() + 7 * DAY).toISOString());
  });

  it("SES-16: a limiter whose consume is gone after the build, or a getter that stops answering, never signs in without a bucket check", async () => {
    const removedConsume = vi.fn(async () => allowedCheck());
    const removed: any = { consume: removedConsume, recordFailure: async () => undefined, resetLimit: async () => undefined };
    const first = build(quietAudit(), removed, known());
    removed.consume = undefined;
    const removedError = await errorOf(() => first.adapter.login(localLogin(first.local)));

    // A getter passes the shape check and answers no more once the adapter exists.
    let armed = false;
    const getterConsume = vi.fn(async () => allowedCheck());
    const getter = {
      get consume() {
        return armed ? undefined : getterConsume;
      },
      recordFailure: async () => undefined,
      resetLimit: async () => undefined,
    };
    const second = build(quietAudit(), getter, known());
    armed = true;
    const getterError = await errorOf(() => second.adapter.login(localLogin(second.local)));

    // Positive arm: the same limiter before the change signs in.
    const live = build(quietAudit(), quietLimiter(), known());
    expect((await live.adapter.login(localLogin(live.local))).token).toMatch(/^[0-9a-f]{64}$/);

    // A sign-in needs a bucket check. Either the original consume ran, or the adapter refuses with 503 before any lookup.
    const decide = (error: any, consume: any, made: any) =>
      error === undefined
        ? { signedIn: true, bucketChecked: consume.mock.calls.length > 0 }
        : {
            signedIn: false,
            refusal: `${error.statusCode} ${error.code}`,
            reads: made.local.state.reads.length,
            writes: made.local.allWrites().length,
          };
    const allowed = [
      { signedIn: true, bucketChecked: true },
      { signedIn: false, refusal: "503 SERVICE_UNAVAILABLE", reads: 0, writes: 0 },
    ];
    expect(allowed).toContainEqual(decide(removedError, removedConsume, first));
    expect(allowed).toContainEqual(decide(getterError, getterConsume, second));
  });

  it("SES-16: a recordFailure that is gone after the build never turns a wrong password into a sign-in", async () => {
    const limiter: any = quietLimiter();
    const made = build(quietAudit(), limiter, known());
    limiter.recordFailure = undefined;

    const error = await errorOf(() => made.adapter.login(localLogin(made.local, { password: WRONG })));

    expect(error).toBeDefined();
    expect(sessionInserts(made)).toEqual([]);
  });

  it("SEC-4: an audit.record that is gone after the build never blocks a sign-in", async () => {
    const audit: any = { record: async () => undefined };
    const made = build(audit, quietLimiter(), known());
    audit.record = undefined;

    const result = await made.adapter.login(localLogin(made.local));

    expect(result.token).toMatch(/^[0-9a-f]{64}$/);
    expect(sessionInserts(made)).toHaveLength(1);
  });

  it("SES-16: a deps getter that gives a good limiter to the shape check and a bad one to the adapter is refused or fails closed", async () => {
    const local = makeLocalDb(known() as Record<string, any[]>);
    const outcome: Record<string, unknown> = {};
    for (const [name, later] of Object.entries({ "a missing limiter": undefined, "a limiter with no consume": { recordFailure: async () => undefined } })) {
      let reads = 0;
      const deps: any = {
        store: "local",
        db: local.db,
        audit: quietAudit(),
        get rateLimit() {
          reads += 1;
          return reads === 1 ? quietLimiter() : later;
        },
        production: false,
        now: () => NOW,
      };
      let adapter: any;
      const buildError = await errorOf(() => {
        adapter = createAccountAdapter(deps);
      });
      const loginError = adapter ? await errorOf(() => adapter.login(localLogin(local))) : undefined;
      outcome[name] = { refusedAtBuild: buildError !== undefined, signedIn: adapter !== undefined && loginError === undefined };
    }
    // Positive arm: a getter that always answers with the good limiter signs in.
    const control: any = {
      store: "local",
      db: local.db,
      audit: quietAudit(),
      get rateLimit() {
        return quietLimiter();
      },
      production: false,
      now: () => NOW,
    };
    expect((await createAccountAdapter(control).login(localLogin(local) as any)).token).toMatch(/^[0-9a-f]{64}$/);

    for (const result of Object.values(outcome) as any[]) {
      expect(result.signedIn).toBe(false);
    }
  });
});

describe("mode local adversarial: a malformed deps object is refused at the build", () => {
  /** The refusals that the adapter may raise for a wiring mistake. */
  const ACCEPTED_REFUSALS = ["ZodError", "AccountAdapterError:500:ACCOUNT_ADAPTER_MISCONFIGURED"];
  const MARKER = "LEAK-MARKER-4c91";

  /** Good deps: the base of each mutation below. */
  const goodDeps = (): any => ({
    store: "local",
    db: makeLocalDb().db,
    audit: { record: async () => undefined },
    rateLimit: quietLimiter(),
    production: false,
    now: () => NOW,
  });

  const mutations: Record<string, (deps: any) => void> = {
    "no audit": (deps) => void delete deps.audit,
    "audit is null": (deps) => void (deps.audit = null),
    "audit is a string": (deps) => void (deps.audit = MARKER),
    "audit is an empty object": (deps) => void (deps.audit = {}),
    "audit.record is a string": (deps) => void (deps.audit = { record: MARKER }),
    "audit.record is null": (deps) => void (deps.audit = { record: null }),
    "audit is a function with a record member": (deps) =>
      void (deps.audit = Object.assign(async () => undefined, { record: async () => undefined })),
    "no rateLimit": (deps) => void delete deps.rateLimit,
    "rateLimit is null": (deps) => void (deps.rateLimit = null),
    "rateLimit is an empty object": (deps) => void (deps.rateLimit = {}),
    "no consume": (deps) => void delete deps.rateLimit.consume,
    "no recordFailure": (deps) => void delete deps.rateLimit.recordFailure,
    "consume is a string": (deps) => void (deps.rateLimit.consume = MARKER),
    "recordFailure is a number": (deps) => void (deps.rateLimit.recordFailure = 42),
    "resetLimit is a string": (deps) => void (deps.rateLimit.resetLimit = MARKER),
    "resetLimit is null": (deps) => void (deps.rateLimit.resetLimit = null),
    "no clock": (deps) => void delete deps.now,
    "the clock is a string": (deps) => void (deps.now = MARKER),
    "no production flag": (deps) => void delete deps.production,
    "production is a string": (deps) => void (deps.production = MARKER),
    "no store": (deps) => void delete deps.store,
    "an unknown store": (deps) => void (deps.store = "elsewhere"),
    "mode local with no db": (deps) => void delete deps.db,
    "mode local with a null db": (deps) => void (deps.db = null),
    "mode local with a string db": (deps) => void (deps.db = MARKER),
    "mode local with a directory port": (deps) => void (deps.port = {}),
  };

  const directoryMutations: Record<string, (deps: any) => void> = {
    "mode directory with no audit": (deps) => void delete deps.audit,
    "mode directory with audit.record gone": (deps) => void (deps.audit = {}),
    "mode directory with no consume": (deps) => void delete deps.rateLimit.consume,
    "mode directory with no port": (deps) => void delete deps.port,
    "mode directory with a database handle": (deps) => void (deps.db = {}),
  };

  /** The class of a refusal, or "built" when the build did not refuse. */
  function refusalClass(error: any): string {
    if (error === undefined) return "built";
    if (error instanceof AccountAdapterError) return `AccountAdapterError:${error.statusCode}:${error.code}`;
    return error?.name ?? "unknown";
  }

  it("SES-13: a missing or malformed audit writer, rate limit, clock, flag, store or handle is refused and builds no adapter", async () => {
    // Positive arm: the unmutated deps build.
    expect(() => createAccountAdapter(goodDeps())).not.toThrow();

    const outcome: Record<string, string> = {};
    const leaks: string[] = [];
    for (const [name, mutate] of Object.entries(mutations)) {
      const deps = goodDeps();
      mutate(deps);
      const error = await errorOf(() => createAccountAdapter(deps));
      outcome[name] = refusalClass(error);
      if (error && `${error.message}\n${JSON.stringify(error)}`.includes(MARKER)) leaks.push(name);
    }
    for (const [name, mutate] of Object.entries(directoryMutations)) {
      const deps = { ...goodDeps(), store: "directory", db: undefined, port: {} };
      mutate(deps);
      const error = await errorOf(() => createAccountAdapter(deps));
      outcome[name] = refusalClass(error);
    }

    expect(Object.fromEntries(Object.entries(outcome).filter(([, kind]) => !ACCEPTED_REFUSALS.includes(kind)))).toEqual({});
    // An echo of a value in the refusal is a leak only for the members that no store check reads.
    expect(leaks.filter((name) => name !== "an unknown store")).toEqual([]);
  });

  it("SES-13: the build calls no audit or rate limit member and reads no table", () => {
    const audit = { record: vi.fn(async () => undefined) };
    const rateLimit = { consume: vi.fn(), recordFailure: vi.fn(), resetLimit: vi.fn() };
    const local = makeLocalDb({ users: [USER] });

    createAccountAdapter({ store: "local", db: local.db, audit, rateLimit, production: false, now: () => NOW } as any);

    expect(audit.record).not.toHaveBeenCalled();
    expect(rateLimit.consume).not.toHaveBeenCalled();
    expect(rateLimit.recordFailure).not.toHaveBeenCalled();
    expect(rateLimit.resetLimit).not.toHaveBeenCalled();
    expect(local.state.reads).toEqual([]);
    expect(local.allWrites()).toEqual([]);
  });
});

describe("mode local adversarial: applies the account request metadata policy", () => {
  const ipOf = (length: number) => "x".repeat(length);

  /** One flow, the field that carries the value and what the flow does with an accepted value. */
  const flows: Array<{
    flow: string;
    field: "ip" | "ipAddress" | "userAgent";
    cap: number;
    make: () => any;
    call: (made: any, patch: Record<string, unknown>) => unknown;
    reached: (made: any, value: string) => unknown;
  }> = [
    {
      flow: "login",
      field: "userAgent",
      cap: 512,
      make: () => makeLocalAdapter(known()),
      call: (made, patch) => made.adapter.login(localLogin(made.local, patch)),
      reached: (made, value) => ({
        sessionRow: sessionInserts(made).map((write: any) => write.values.userAgent),
        auditRows: made.audit.record.mock.calls.map((call: any[]) => call[0].userAgent),
        value,
      }),
    },
    {
      flow: "temporaryPassword.change",
      field: "userAgent",
      cap: 512,
      make: () => makeLocalAdapter(tempTables()),
      call: (made, patch) => made.adapter.temporaryPassword.change(tempChange(made.local, patch)),
      reached: (made, value) => ({
        auditRows: made.audit.record.mock.calls.map((call: any[]) => call[0].userAgent),
        value,
      }),
    },
    {
      flow: "session.create",
      field: "ipAddress",
      cap: 64,
      make: () => makeLocalAdapter({ users: [USER], sessions: [] }),
      call: (made, patch) => made.adapter.session.create({ userId: USER_ID, executor: made.local.db, ...patch }),
      reached: (made, value) => ({ sessionRow: sessionInserts(made).map((write: any) => write.values.ipAddress), value }),
    },
    {
      flow: "session.create",
      field: "userAgent",
      cap: 512,
      make: () => makeLocalAdapter({ users: [USER], sessions: [] }),
      call: (made, patch) => made.adapter.session.create({ userId: USER_ID, executor: made.local.db, ...patch }),
      reached: (made, value) => ({ sessionRow: sessionInserts(made).map((write: any) => write.values.userAgent), value }),
    },
  ];

  for (const { flow, field, cap, make, call, reached } of flows) {
    it(`SES-13: ${flow} refuses ${field} of ${cap + 1} characters with 400 before any bucket, lookup, verify or audit row, and keeps ${cap} unchanged`, async () => {
      verifySpy.mockClear();
      const refused = make();
      const refusal = await errorOf(() => call(refused, { [field]: ipOf(cap + 1) }));
      const refusedEffects = effects(refused);

      verifySpy.mockClear();
      const accepted = make();
      const value = ipOf(cap);
      const acceptedError = await errorOf(() => call(accepted, { [field]: value }));

      expect(refusal).toBeInstanceOf(AccountAdapterError);
      expect(refusal).toMatchObject({ statusCode: 400, code: "INVALID_REQUEST", message: "400 INVALID_REQUEST" });
      expect(refusedEffects).toEqual(NOTHING);
      // Positive arm: the value at the cap passes and reaches each store that holds it, byte for byte.
      expect(acceptedError).toBeUndefined();
      const seen: any = reached(accepted, value);
      for (const [place, observed] of Object.entries(seen)) {
        if (place === "value") continue;
        expect(observed, place).toEqual([value]);
      }
    });
  }

  it("SES-13: an ip or a user agent of the wrong type is refused with 400 and touches nothing", async () => {
    const outcome: Record<string, unknown> = {};
    for (const [name, patch] of Object.entries({
      "ip is a number": { ip: 203 },
      "ip is an array": { ip: ["203.0.113.9"] },
      "userAgent is an object": { userAgent: { toString: () => "x" } },
      "userAgent is null": { userAgent: null },
    })) {
      verifySpy.mockClear();
      const made = makeLocalAdapter(known());
      const error = await errorOf(() => made.adapter.login(localLogin(made.local, patch)));
      outcome[name] = [error?.statusCode, effects(made)];
    }

    expect(outcome).toEqual(
      Object.fromEntries(["ip is a number", "ip is an array", "userAgent is an object", "userAgent is null"].map((name) => [name, [400, NOTHING]])),
    );
  });
});

describe("mode local adversarial: the ISO date rule", () => {
  const T = "2026-12-10T10:00:00.000Z";
  const FIELDS = ["setSessionCookie.expiresAt", "session.create.expiresAt", "session.liveForPeople.now", "session.closeClassLogin.now"] as const;
  type Field = (typeof FIELDS)[number];

  /** Two sessions of the user: `s-a` ends at 10:30 and `s-b` ends at 09:30 on 2026-12-10 (UTC). */
  const sessionRows = () => [
    { id: "s-a", userId: USER_ID, createdAt: NOW, lastSeenAt: null, expiresAt: new Date("2026-12-10T10:30:00.000Z"), idleTimeoutSeconds: null },
    { id: "s-b", userId: USER_ID, createdAt: NOW, lastSeenAt: null, expiresAt: new Date("2026-12-10T09:30:00.000Z"), idleTimeoutSeconds: null },
  ];

  /** Calls the member of one field with one value. A fresh adapter serves each call. */
  async function call(field: Field, value: unknown) {
    const made = makeLocalAdapter({ users: [USER], sessions: sessionRows() });
    const run = async (): Promise<any> => {
      switch (field) {
        case "setSessionCookie.expiresAt":
          return made.adapter.setSessionCookie({ token: "a".repeat(64), expiresAt: value });
        case "session.create.expiresAt":
          return made.adapter.session.create({ userId: USER_ID, expiresAt: value, executor: made.local.db });
        case "session.liveForPeople.now":
          return made.adapter.session.liveForPeople({ personIds: [USER_ID], now: value, executor: made.local.db });
        case "session.closeClassLogin.now":
          return made.adapter.session.closeClassLogin({ classLoginSessionId: CLASS_LOGIN_ID, now: value, executor: made.local.db });
      }
    };
    try {
      return { made, ok: true as const, result: await run() };
    } catch (error) {
      return { made, ok: false as const, error };
    }
  }

  /** The part of an outcome that the tests compare: a result, a refusal of the adapter, or a raw error. */
  function observed(field: Field, outcome: any): unknown {
    if (!outcome.ok) {
      const error = outcome.error;
      return error instanceof AccountAdapterError
        ? { refusal: `${error.statusCode} ${error.code}` }
        : { raw: error?.constructor?.name ?? typeof error };
    }
    switch (field) {
      case "setSessionCookie.expiresAt":
        return { maxAge: outcome.result.cookie.maxAge };
      case "session.create.expiresAt":
        return { expiresAt: outcome.result.expiresAt };
      case "session.liveForPeople.now":
        return { live: outcome.result.sessions.map((row: any) => row.sessionId) };
      case "session.closeClassLogin.now":
        return { resolved: true };
    }
  }

  /** The outcome that a valid instant, written as a canonical UTC string, must give in each field. */
  function expectedFor(field: Field, instant: string): unknown {
    const at = Date.parse(instant);
    switch (field) {
      case "setSessionCookie.expiresAt":
        return { maxAge: Math.max(0, Math.floor((at - NOW.getTime()) / 1000)) };
      case "session.create.expiresAt":
        return { expiresAt: instant };
      case "session.liveForPeople.now":
        return { live: [["s-a", "2026-12-10T10:30:00.000Z"], ["s-b", "2026-12-10T09:30:00.000Z"]].filter(([, end]) => Date.parse(end) > at).map(([id]) => id) };
      case "session.closeClassLogin.now":
        // Mode local has no class logins, so a valid request meets the refusal of the mode, not the shape check.
        return { refusal: "501 NOT_SUPPORTED_IN_MODE" };
    }
  }

  /** Each form is one instant. The second column is that instant in canonical UTC text. */
  const VALID: Array<[string, string]> = [
    ["2026-12-10T10:00:00Z", T],
    ["2026-12-10T10:00:00+00:00", T],
    ["2026-12-10T10:00:00-00:00", T],
    ["2026-12-10T10:00:00+0000", T],
    ["2026-12-10T17:00:00+07:00", T],
    ["2026-12-10T05:00:00-05:00", T],
    ["2026-12-10T23:59:00+13:59", T],
    ["2026-12-10T10:00:00.000Z", T],
    ["2026-12-10T10:00:00.5Z", "2026-12-10T10:00:00.500Z"],
    ["2026-12-10T10:00:00.999Z", "2026-12-10T10:00:00.999Z"],
    ["2026-12-10T10:00:00.123456789Z", "2026-12-10T10:00:00.123Z"],
  ];

  it("SES-13: a valid ISO instant gives the same result in every field, whatever its offset, fraction or Z form", async () => {
    const outcome: Record<string, unknown> = {};
    const expected: Record<string, unknown> = {};
    for (const field of FIELDS) {
      for (const [input, instant] of VALID) {
        const key = `${field} <- ${input}`;
        outcome[key] = observed(field, await call(field, input));
        expected[key] = expectedFor(field, instant);
      }
    }

    // Positive arm: the table holds a form with an offset, so a rule that drops the offset gives a different result.
    expect(expectedFor("session.liveForPeople.now", "2026-12-10T17:00:00.000Z")).not.toEqual(expectedFor("session.liveForPeople.now", T));
    expect(outcome).toEqual(expected);
  });

  it("SES-13: the first and last instants of the sessions window, a leap day and the extreme valid offsets give a result and no raw error; an instant before 0100-01-01 is refused with 400", async () => {
    // The window of the sessions table: 0100-01-01T00:00:00Z to 9999-12-31T23:59:59.999Z after the offset.
    const extremes = [
      "0100-01-01T00:00:00Z",
      "9999-12-31T23:59:59Z",
      "9999-12-31T23:59:59.999Z",
      "2024-02-29T12:00:00Z",
      "2026-12-10T10:00:00+14:00",
      "2026-12-10T10:00:00-12:00",
    ];
    const belowWindow = ["0000-01-01T00:00:00Z", "0000-02-29T00:00:00Z", "0099-12-31T23:59:59.999Z"];
    const outcome: Record<string, unknown> = {};
    const expected: Record<string, unknown> = {};
    for (const field of FIELDS) {
      for (const input of extremes) {
        const key = `${field} <- ${input}`;
        outcome[key] = observed(field, await call(field, input));
        expected[key] = expectedFor(field, new Date(input).toISOString());
      }
      for (const input of belowWindow) {
        const key = `${field} <- ${input}`;
        outcome[key] = observed(field, await call(field, input));
        expected[key] = { refusal: "400 INVALID_REQUEST" };
      }
    }

    expect(outcome).toEqual(expected);
  });

  it("SES-13: a date that is not a valid ISO instant with an offset is refused with 400 INVALID_REQUEST before any read or write", async () => {
    const refused: Array<[string, unknown]> = [
      ["date only", "2026-12-10"],
      ["no offset", "2026-12-10T10:00:00"],
      ["empty", ""],
      ["leading space", " 2026-12-10T10:00:00Z"],
      ["trailing space", "2026-12-10T10:00:00Z "],
      ["trailing newline", "2026-12-10T10:00:00Z\n"],
      ["lowercase t and z", "2026-12-10t10:00:00z"],
      ["space separator", "2026-12-10 10:00:00Z"],
      ["30 February", "2026-02-30T10:00:00Z"],
      ["29 February of a common year", "2025-02-29T10:00:00Z"],
      ["month 13", "2026-13-01T00:00:00Z"],
      ["day 32", "2026-12-32T00:00:00Z"],
      ["hour 24", "2026-12-10T24:00:00Z"],
      ["minute 60", "2026-12-10T10:60:00Z"],
      ["second 61", "2026-12-10T10:00:61Z"],
      ["five digit year", "+010000-01-01T00:00:00Z"],
      ["negative year", "-000001-01-01T00:00:00Z"],
      ["hour only offset", "2026-12-10T10:00:00+07"],
      ["HTTP date", "Thu, 10 Dec 2026 10:00:00 GMT"],
      ["US date", "12/10/2026"],
      ["words", "leak-marker-7f3a"],
      ["instant and words", "2026-12-10T10:00:00Z leak-marker-7f3a"],
      ["Invalid Date text", "Invalid Date"],
      ["Date object", new Date("2026-12-10T10:00:00Z")],
      ["epoch number", 1796000000000],
      ["NaN", Number.NaN],
      ["null", null],
      ["true", true],
      ["empty object", {}],
      ["array", ["2026-12-10T10:00:00Z"]],
    ];
    const outcome: Record<string, unknown> = {};
    for (const field of FIELDS) {
      for (const [label, input] of refused) {
        const run = await call(field, input);
        outcome[`${field} <- ${label}`] = [observed(field, run), run.made.local.state.reads.length, run.made.local.allWrites().length];
      }
    }

    expect(outcome).toEqual(
      Object.fromEntries(
        FIELDS.flatMap((field) => refused.map(([label]) => [`${field} <- ${label}`, [{ refusal: "400 INVALID_REQUEST" }, 0, 0]])),
      ),
    );
  });

  it("SEC-4: the refusal of a bad date names no part of the input in its message, stack, string, JSON or cause", async () => {
    const inputs = ["leak-marker-7f3a", "2026-12-10T10:00:00Z leak-marker-7f3a", "2026-02-30T10:00:00Z", "2026-12-10"];
    const leaks: string[] = [];
    let refusals = 0;
    for (const field of FIELDS) {
      for (const input of inputs) {
        const run = await call(field, input);
        if (run.ok) continue;
        refusals += 1;
        const error: any = run.error;
        const text = [error.message, error.stack, String(error), JSON.stringify(error), JSON.stringify(error.cause ?? null)].join("\n");
        if (text.includes(input) || text.includes("leak-marker")) leaks.push(`${field} <- ${input}`);
        if (error.cause !== undefined) leaks.push(`${field} <- ${input} (cause)`);
      }
    }

    // Positive arm: every call was refused, so the leak check ran on all of them.
    expect(refusals).toBe(FIELDS.length * inputs.length);
    expect(leaks).toEqual([]);
  });

  it("SES-13: a leap second never gives a raw error: the field accepts it with a valid instant or refuses it with 400", async () => {
    const outcome: Record<string, unknown> = {};
    for (const field of FIELDS) {
      for (const input of ["2026-12-31T23:59:60Z", "2026-12-31T23:59:60.5Z"]) {
        const seen: any = observed(field, await call(field, input));
        const allowedRefusal = "refusal" in seen && ["400 INVALID_REQUEST", "501 NOT_SUPPORTED_IN_MODE"].includes(seen.refusal);
        outcome[`${field} <- ${input}`] = "raw" in seen ? seen : "refusal" in seen && !allowedRefusal ? seen : "ok";
      }
    }

    expect(outcome).toEqual(
      Object.fromEntries(FIELDS.flatMap((field) => ["2026-12-31T23:59:60Z", "2026-12-31T23:59:60.5Z"].map((input) => [`${field} <- ${input}`, "ok"]))),
    );
  });

  it("SES-13: the instant that session.create and login return is a valid input of setSessionCookie and liveForPeople", async () => {
    const made = makeLocalAdapter({ users: [USER], sessions: [] });
    const created = await made.adapter.session.create({ userId: USER_ID, executor: made.local.db });
    const signedIn = makeLocalAdapter(known());
    const login = await signedIn.adapter.login(localLogin(signedIn.local));

    for (const instant of [created.expiresAt, login.expiresAt]) {
      const cookie = made.adapter.setSessionCookie({ token: created.token, expiresAt: instant }).cookie;
      expect(cookie.maxAge).toBe(7 * 24 * 60 * 60);
      await expect(made.adapter.session.liveForPeople({ personIds: [USER_ID], now: instant, executor: made.local.db })).resolves.toEqual({ sessions: [] });
    }
  });

  // The shape check of z.string().datetime({ offset: true }) takes an offset that Date cannot read.
  for (const field of FIELDS) {
    it(`SES-13: ${field} refuses an offset outside the range of Date (+24:00, +99:99, +00:60) with AccountAdapterError 400`, async () => {
      const badOffsets = ["+24:00", "-24:00", "+99:99", "+00:60", "+23:60", "+0060"];
      const outcome: Record<string, unknown> = {};
      for (const offset of badOffsets) {
        const run = await call(field, `2026-12-10T10:00:00${offset}`);
        outcome[offset] = [observed(field, run), run.made.local.allWrites().length];
      }

      // A string that Date cannot read has no valid instant: 400 is the only right outcome.
      expect(outcome).toEqual(Object.fromEntries(badOffsets.map((offset) => [offset, [{ refusal: "400 INVALID_REQUEST" }, 0]])));
    });
  }
});

describe("mode local adversarial: singleDevice on session.create", () => {
  /** The writes of the transactions that ended, as `op:table`. */
  const committed = (made: any) => made.local.state.committed.map((write: any) => `${write.op}:${write.table}`);
  const deletes = (made: any) => made.local.state.committed.filter((write: any) => write.table === "sessions" && write.op === "delete");

  it("SES-13: session.create with singleDevice true deletes the sessions of that user only, in the transaction, before the insert", async () => {
    const on = makeLocalAdapter({ users: [USER], sessions: [] });
    const off = makeLocalAdapter({ users: [USER], sessions: [] });
    const absent = makeLocalAdapter({ users: [USER], sessions: [] });

    await on.adapter.session.create({ userId: USER_ID, singleDevice: true, executor: on.local.db });
    await off.adapter.session.create({ userId: USER_ID, singleDevice: false, executor: off.local.db });
    await absent.adapter.session.create({ userId: USER_ID, executor: absent.local.db });

    expect(committed(on)).toEqual(["delete:sessions", "insert:sessions"]);
    expect(deletes(on)).toHaveLength(1);
    expect(deletes(on)[0].where.params).toEqual([USER_ID]);
    expect(deletes(on)[0].where.sql).toContain("user_id");
    // No write leaves the transaction: the main handle holds none.
    expect(on.local.state.writes).toEqual([]);
    // Off and absent: the one insert and no delete.
    expect(committed(off)).toEqual(["insert:sessions"]);
    expect(committed(absent)).toEqual(["insert:sessions"]);
  });

  it("SES-13: session.create refuses a singleDevice that is not a boolean with 400 and writes nothing", async () => {
    const outcome: Record<string, unknown> = {};
    for (const value of ["true", 1, null, {}]) {
      const made = makeLocalAdapter({ users: [USER], sessions: [] });
      const error = await errorOf(() => made.adapter.session.create({ userId: USER_ID, singleDevice: value, executor: made.local.db }));
      outcome[JSON.stringify(value)] = [error?.statusCode, error?.code, made.local.allWrites().length, made.local.state.reads.length];
    }

    expect(outcome).toEqual(
      Object.fromEntries(["\"true\"", "1", "null", "{}"].map((key) => [key, [400, "INVALID_REQUEST", 0, 0]])),
    );
  });

  it("SES-13: a student sign-in with studentSessionPolicy deletes the sessions of that student only, before the insert, and a teacher sign-in deletes none", async () => {
    const student = makeLocalAdapter(known(), { studentSessionPolicy: true });
    const teacher = makeLocalAdapter(
      { users: [TEACHER], accounts: [credentialRow(hash, null, TEACHER_ID)], sessions: [] },
      { studentSessionPolicy: true },
    );

    await student.adapter.login(localLogin(student.local));
    await teacher.adapter.login(localLogin(teacher.local, { username: "teacher1" }));

    expect(committed(student)).toEqual(["delete:sessions", "insert:sessions"]);
    expect(deletes(student)[0].where.params).toEqual([USER_ID]);
    expect(committed(teacher)).toEqual(["insert:sessions"]);
  });
});
