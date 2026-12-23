/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash } from "node:crypto";
import { ZodError } from "zod";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountAdapterError } from "../../account-adapter/contracts.js";
import { createAccountAdapter } from "../../account-adapter/index.js";
import * as passwordModule from "../../password.js";
import { _testkit } from "../../rate-limit.js";
import { NOW, SCHOOL_ID, makeLocalAdapter } from "./fixtures/make-adapter.js";
import { makeLocalDb } from "./fixtures/make-local-db.js";

/**
 * Adversarial tests of mode local, Phase 2, second set.
 * The rows attack earlier fixes: the deps receivers, the ISO date
 * rule and the request metadata policy.
 * Each case checks an account adapter requirement.
 * The `verifyPassword` wrapper only counts calls: it runs the real Argon2id code.
 */

vi.mock("../../password.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../password.js")>();
  return { ...actual, verifyPassword: vi.fn(actual.verifyPassword) };
});

const verifySpy = vi.mocked(passwordModule.verifyPassword);

const PASSWORD = "correct-horse-battery";
const WRONG = "wrong-password-1";
const TEMP_PASSWORD = "another-password-1";
const TEMP_NEW_PASSWORD = "brand-new-password-9";
const TOKEN = "raw-token-value";
const TOKEN_64 = "a".repeat(64);
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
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
  email: "student@example.com",
  password: null,
};

let hash: string;
let tempHash: string;
beforeAll(async () => {
  hash = await passwordModule.hashPassword(PASSWORD);
  tempHash = await passwordModule.hashPassword(TEMP_PASSWORD);
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  verifySpy.mockClear();
  _testkit.resetRateLimiter();
});
afterEach(() => {
  vi.useRealTimers();
  _testkit.resetRateLimiter();
});

/** The credential row of the tests. */
function credentialRow(password: string | null, temporaryPasswordIssuedAt: Date | null = null) {
  return { id: `${USER_ID}_credential`, userId: USER_ID, providerId: "credential", password, temporaryPasswordIssuedAt };
}

/** The tables of a known user with a password. */
const known = () => ({ users: [USER], accounts: [credentialRow(hash)], sessions: [] as unknown[] });

/** A local password sign-in request. */
function localLogin(executor: unknown, overrides: Record<string, unknown> = {}) {
  return {
    username: "BlueTiger47",
    password: PASSWORD,
    program: "reading",
    ip: "203.0.113.9",
    userAgent: "vitest",
    executor,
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

/** The class name of an error, with the status of an adapter error. */
function errorClass(error: unknown): string {
  if (error === undefined) return "none";
  if (error instanceof AccountAdapterError) return `AccountAdapterError:${error.statusCode}:${error.code}`;
  if (error instanceof ZodError) return "ZodError";
  return (error as Error)?.constructor?.name ?? typeof error;
}

/** The side effects that a refused request must not cause. */
function effects(made: ReturnType<typeof makeLocalAdapter>) {
  return {
    consume: made.rateLimit.consume.mock.calls.length,
    recordFailure: made.rateLimit.recordFailure.mock.calls.length,
    resetLimit: made.rateLimit.resetLimit.mock.calls.length,
    reads: made.local.state.reads.length,
    writes: made.local.allWrites().length,
    verify: verifySpy.mock.calls.length,
    audit: made.audit.record.mock.calls.length,
  };
}

const NO_EFFECTS = { consume: 0, recordFailure: 0, resetLimit: 0, reads: 0, writes: 0, verify: 0, audit: 0 };

/** A limiter of arrow functions that allows every attempt. */
const arrowLimiter = () => ({
  consume: async () => ({ allowed: true, remaining: 5, retry_after_seconds: null }),
  recordFailure: async () => undefined,
  resetLimit: async () => undefined,
});

/** Builds a mode-local adapter over a loose deps object. */
function buildWith(deps: Record<string, unknown>, tables: Record<string, unknown[]> = known()) {
  const local = makeLocalDb(tables as Record<string, any[]>);
  const full: any = {
    store: "local",
    db: local.db,
    audit: { record: async () => undefined },
    rateLimit: arrowLimiter(),
    production: false,
    now: () => NOW,
    ...deps,
  };
  const adapter: any = createAccountAdapter(full);
  return { adapter, local, deps: full };
}

describe("deps receivers after the receiver fix", () => {
  /** A base class whose `record` uses `this`; the writer inherits it through two prototypes. */
  class BaseAudit {
    rows: any[] = [];
    async record(event: any): Promise<void> {
      this.rows.push(event.action);
    }
  }
  class InheritedAudit extends BaseAudit {}

  /** A writer whose `record` is a getter that returns a function bound to the instance. */
  class GetterAudit {
    rows: string[] = [];
    get record() {
      return async (event: any) => {
        this.rows.push(event.action);
      };
    }
  }

  /** A limiter with private fields: a call with a wrong receiver throws a TypeError. */
  class PrivateLimiter {
    #seen: string[] = [];
    get seen() {
      return this.#seen;
    }
    async consume(request: any) {
      this.#seen.push(`consume:${request.kind}`);
      return { allowed: true, remaining: 5, retry_after_seconds: null };
    }
    async recordFailure(request: any) {
      this.#seen.push(`recordFailure:${request.kind}`);
    }
    async resetLimit(request: any) {
      this.#seen.push(`resetLimit:${request.username}:${request.ip ?? "-"}`);
    }
  }
  class InheritedLimiter extends PrivateLimiter {}

  it("SEC-4: a writer that inherits record through two prototypes and a writer with a getter record both receive auth:login", async () => {
    const inherited = new InheritedAudit();
    const a = buildWith({ audit: inherited });
    await a.adapter.login(localLogin(a.local.db));

    const getter = new GetterAudit();
    const b = buildWith({ audit: getter });
    await b.adapter.login(localLogin(b.local.db));

    expect({ inherited: inherited.rows, getter: getter.rows }).toEqual({ inherited: ["auth:login"], getter: ["auth:login"] });
  });

  it("SES-16: a limiter with private fields and inherited methods keeps its receiver on a correct sign-in and on a wrong password", async () => {
    const good = new InheritedLimiter();
    const a = buildWith({ rateLimit: good });
    expect(await errorOf(() => a.adapter.login(localLogin(a.local.db)))).toBeUndefined();

    const bad = new InheritedLimiter();
    const b = buildWith({ rateLimit: bad });
    const error = await errorOf(() => b.adapter.login(localLogin(b.local.db, { password: WRONG })));

    expect(errorClass(error)).toBe("AccountAdapterError:401:INVALID_CREDENTIALS");
    expect({ good: good.seen, bad: bad.seen }).toEqual({
      good: ["consume:username", "consume:ip", "resetLimit:bluetiger47:203.0.113.9"],
      bad: ["consume:username", "consume:ip", "recordFailure:username", "recordFailure:ip"],
    });
  });

  it("SES-16: temporaryPassword.change keeps the receiver of a limiter with private fields on its reset and its failure count", async () => {
    const tables = () => ({ users: [USER], accounts: [credentialRow(tempHash, new Date(NOW.getTime() - DAY))], sessions: [{ id: "s1" }] });
    const good = new PrivateLimiter();
    const a = buildWith({ rateLimit: good }, tables());
    const ok = await errorOf(() =>
      a.adapter.temporaryPassword.change({ username: "BlueTiger47", password: TEMP_PASSWORD, newPassword: TEMP_NEW_PASSWORD, ip: "203.0.113.9", executor: a.local.db }),
    );

    const bad = new PrivateLimiter();
    const b = buildWith({ rateLimit: bad }, tables());
    const refused = await errorOf(() =>
      b.adapter.temporaryPassword.change({ username: "BlueTiger47", password: WRONG, newPassword: TEMP_NEW_PASSWORD, ip: "203.0.113.9", executor: b.local.db }),
    );

    expect({ ok: errorClass(ok), refused: errorClass(refused) }).toEqual({ ok: "none", refused: "AccountAdapterError:401:INVALID_CREDENTIALS" });
    expect({ good: good.seen, bad: bad.seen }).toEqual({
      good: ["consume:username", "consume:ip", "resetLimit:bluetiger47:203.0.113.9"],
      bad: ["consume:username", "consume:ip", "recordFailure:username", "recordFailure:ip"],
    });
  });

  it("SES-16, SEC-4: the adapter calls a Proxy limiter and a Proxy writer through the proxy at call time, with the proxy as receiver", async () => {
    const gets: string[] = [];
    const trap = <T extends object>(target: T, label: string): T =>
      new Proxy(target, {
        get(object, key, receiver) {
          if (typeof key === "string") gets.push(`${label}.${key}`);
          return Reflect.get(object, key, receiver);
        },
      });
    const limiterTarget = {
      seen: [] as string[],
      async consume(this: any, request: any) {
        this.seen.push(`consume:${request.kind}`);
        return { allowed: true, remaining: 5, retry_after_seconds: null };
      },
      async recordFailure(this: any, request: any) {
        this.seen.push(`recordFailure:${request.kind}`);
      },
      async resetLimit(this: any) {
        this.seen.push("resetLimit");
      },
    };
    const auditTarget = {
      rows: [] as string[],
      async record(this: any, event: any) {
        this.rows.push(event.action);
      },
    };
    const made = buildWith({ rateLimit: trap(limiterTarget, "rateLimit"), audit: trap(auditTarget, "audit") });
    gets.length = 0;

    await made.adapter.login(localLogin(made.local.db));

    expect(gets).toEqual(
      expect.arrayContaining(["rateLimit.consume", "rateLimit.resetLimit", "audit.record", "rateLimit.seen", "audit.rows"]),
    );
    expect({ limiter: limiterTarget.seen, audit: auditTarget.rows }).toEqual({
      limiter: ["consume:username", "consume:ip", "resetLimit"],
      audit: ["auth:login"],
    });
  });

  it("SES-16: bound members work, and a member that the caller detached loses only the audit row and never the sign-in", async () => {
    const bound = new BaseAudit();
    const a = buildWith({ audit: { record: bound.record.bind(bound) } });
    await a.adapter.login(localLogin(a.local.db));

    const detached = new BaseAudit();
    const b = buildWith({ audit: { record: detached.record } });
    const outcome = await errorOf(() => b.adapter.login(localLogin(b.local.db)));

    expect({ bound: bound.rows, detached: detached.rows, signIn: errorClass(outcome) }).toEqual({
      bound: ["auth:login"],
      detached: [],
      signIn: "none",
    });
  });

  it("FR-1: a deps member that the caller replaces after createAccountAdapter does not reach the adapter", async () => {
    const firstAudit = { record: vi.fn(async () => undefined) };
    const firstLimiter = { ...arrowLimiter(), consume: vi.fn(arrowLimiter().consume) };
    const made = buildWith({ audit: firstAudit, rateLimit: firstLimiter, production: false });
    const laterAudit = { record: vi.fn(async () => undefined) };
    const laterLimiter = { ...arrowLimiter(), consume: vi.fn(arrowLimiter().consume) };
    made.deps.audit = laterAudit;
    made.deps.rateLimit = laterLimiter;
    made.deps.now = () => new Date(NOW.getTime() + 365 * DAY);
    made.deps.production = true;

    const result = await made.adapter.login(localLogin(made.local.db));
    const cookie = made.adapter.setSessionCookie({ token: TOKEN_64, expiresAt: new Date(NOW.getTime() + DAY).toISOString() }).cookie;

    expect({
      firstAudit: firstAudit.record.mock.calls.length,
      laterAudit: laterAudit.record.mock.calls.length,
      firstConsume: firstLimiter.consume.mock.calls.length,
      laterConsume: laterLimiter.consume.mock.calls.length,
      loginSecure: result.cookie.secure,
      cookieSecure: cookie.secure,
      cookieMaxAge: cookie.maxAge,
    }).toEqual({ firstAudit: 1, laterAudit: 0, firstConsume: 2, laterConsume: 0, loginSecure: false, cookieSecure: false, cookieMaxAge: 86400 });
  });

  it("FR-1: the adapter keeps the caller object, so a method that the caller changes on that object after the build is the one that runs", async () => {
    const writer: any = { rows: [] as string[], async record(event: any) { this.rows.push(`v1:${event.action}`); } };
    const made = buildWith({ audit: writer });
    writer.record = async function (this: any, event: any) {
      this.rows.push(`v2:${event.action}`);
    };

    await made.adapter.login(localLogin(made.local.db));

    expect(writer.rows).toEqual(["v2:auth:login"]);
  });
});

describe("a malformed deps.audit or deps.rateLimit is still refused", () => {
  const MARKER = "deps-secret-marker-7731";
  const malformed: Record<string, Record<string, unknown>> = {
    "audit is empty": { audit: {} },
    "audit is null": { audit: null },
    "audit.record is a string": { audit: { record: MARKER } },
    "audit.record is an object": { audit: { record: { call: () => undefined } } },
    "rateLimit is absent": { rateLimit: undefined },
    "rateLimit.consume is absent": { rateLimit: { recordFailure: async () => undefined } },
    "rateLimit.recordFailure is a string": { rateLimit: { consume: async () => ({}), recordFailure: MARKER } },
    "rateLimit.resetLimit is null": { rateLimit: { ...arrowLimiter(), resetLimit: null } },
    "rateLimit.resetLimit is a number": { rateLimit: { ...arrowLimiter(), resetLimit: 7 } },
    "rateLimit is a function": { rateLimit: Object.assign(() => undefined, arrowLimiter()) },
  };

  it("FR-1: createAccountAdapter refuses every malformed audit writer and limiter, and the refusal never echoes a deps value", () => {
    const outcome: Record<string, string> = {};
    for (const [name, patch] of Object.entries(malformed)) {
      let thrown: unknown;
      try {
        createAccountAdapter({
          store: "local",
          db: { connectionString: `postgres://user:${MARKER}@host/db` },
          audit: { record: async () => undefined },
          rateLimit: arrowLimiter(),
          production: false,
          now: () => NOW,
          ...patch,
        } as any);
      } catch (error) {
        thrown = error;
      }
      const text = thrown ? `${String(thrown)} ${JSON.stringify(thrown)}` : "";
      outcome[name] = thrown === undefined ? "accepted" : text.includes(MARKER) ? "refused-with-marker" : "refused";
    }

    expect(outcome).toEqual(Object.fromEntries(Object.keys(malformed).map((name) => [name, "refused"])));
  });

  it("FR-1: the refusal of a malformed deps object is a raw ZodError today, not an AccountAdapterError (recorded, not a rule)", () => {
    const classes = Object.entries(malformed).map(([name, patch]) => {
      try {
        createAccountAdapter({ store: "local", db: {}, audit: { record: async () => undefined }, rateLimit: arrowLimiter(), production: false, now: () => NOW, ...patch } as any);
        return [name, "accepted"];
      } catch (error) {
        return [name, error instanceof ZodError || error instanceof AccountAdapterError ? "ZodError|AccountAdapterError" : errorClass(error)];
      }
    });

    expect(Object.fromEntries(classes)).toEqual(Object.fromEntries(Object.keys(malformed).map((name) => [name, "ZodError|AccountAdapterError"])));
  });

  it("FR-1: a Proxy or class audit writer and limiter with valid members pass the shape check", () => {
    class Writer {
      async record() {}
    }
    class Limiter {
      async consume() {
        return { allowed: true, remaining: 5, retry_after_seconds: null };
      }
      async recordFailure() {}
    }
    const build = () =>
      createAccountAdapter({
        store: "local",
        db: {},
        audit: new Proxy(new Writer(), {}),
        rateLimit: new Proxy(new Limiter(), {}),
        production: false,
        now: () => NOW,
      } as any);

    expect(build).not.toThrow();
  });
});

describe("applies the account request metadata policy", () => {
  const ip64 = `fe80::1ff:fe23:4567:890a%${"e".repeat(64 - "fe80::1ff:fe23:4567:890a%".length)}`;
  const ip65 = `${ip64}0`;
  const ua512 = "Mozilla/5.0 ".padEnd(512, "x");
  const ua513 = `${ua512}x`;

  it("the test values have the exact lengths", () => {
    expect([ip64.length, ip65.length, ua512.length, ua513.length]).toEqual([64, 65, 512, 513]);
  });

  it("login with an ip of 65 or a userAgent of 513 is a 400 before any bucket, lookup, verify or audit row", async () => {
    const cases: Record<string, Record<string, unknown>> = {
      "ip 65": { ip: ip65 },
      "userAgent 513": { userAgent: ua513 },
      "ip 65, wrong password": { ip: ip65, password: WRONG },
      "ip 65, unknown user": { ip: ip65, username: "nobody" },
      "student method, ip 65": { method: "picture_password", ip: ip65, username: undefined, password: undefined },
    };
    const outcome: Record<string, unknown> = {};
    for (const [name, overrides] of Object.entries(cases)) {
      verifySpy.mockClear();
      const made = makeLocalAdapter(known());
      const error = await errorOf(() => made.adapter.login(localLogin(made.local.db, overrides)));
      outcome[name] = { error: errorClass(error), ...effects(made) };
    }

    expect(outcome).toEqual(
      Object.fromEntries(Object.keys(cases).map((name) => [name, { error: "AccountAdapterError:400:INVALID_REQUEST", ...NO_EFFECTS }])),
    );
  });

  it("login with a userAgent of 512 signs in and hands the full text to the session row and the audit row", async () => {
    const made = makeLocalAdapter(known());

    await made.adapter.login(localLogin(made.local.db, { ip: ip64, userAgent: ua512 }));

    const insert = made.local.allWrites().find((write) => write.op === "insert" && write.table === "sessions");
    expect({ ip: insert?.values?.ipAddress, ua: insert?.values?.userAgent?.length }).toEqual({ ip: ip64, ua: 512 });
    expect(made.audit.record.mock.calls.map((call: any[]) => [call[0].action, call[0].ipAddress, call[0].userAgent.length])).toEqual([
      ["auth:login", ip64, 512],
    ]);
  });

  it("temporaryPassword.change refuses an ip of 65 or a userAgent of 513 with 400 before any side effect, and accepts 64 and 512", async () => {
    const tables = () => ({ users: [USER], accounts: [credentialRow(tempHash, new Date(NOW.getTime() - DAY))], sessions: [{ id: "s1" }] });
    const request = (executor: unknown, overrides: Record<string, unknown>) => ({
      username: "BlueTiger47",
      password: TEMP_PASSWORD,
      newPassword: TEMP_NEW_PASSWORD,
      executor,
      ...overrides,
    });
    const outcome: Record<string, unknown> = {};
    for (const [name, overrides] of Object.entries({ "ip 65": { ip: ip65 }, "userAgent 513": { userAgent: ua513 } })) {
      verifySpy.mockClear();
      const made = makeLocalAdapter(tables());
      const error = await errorOf(() => made.adapter.temporaryPassword.change(request(made.local.db, overrides)));
      outcome[name] = { error: errorClass(error), ...effects(made) };
    }
    const accepted = makeLocalAdapter(tables());
    const ok = await errorOf(() => accepted.adapter.temporaryPassword.change(request(accepted.local.db, { ip: ip64, userAgent: ua512 })));

    expect(outcome).toEqual({
      "ip 65": { error: "AccountAdapterError:400:INVALID_REQUEST", ...NO_EFFECTS },
      "userAgent 513": { error: "AccountAdapterError:400:INVALID_REQUEST", ...NO_EFFECTS },
    });
    expect(errorClass(ok)).toBe("none");
    expect(accepted.audit.record.mock.calls.map((call: any[]) => [call[0].ipAddress, call[0].userAgent.length])).toEqual([[ip64, 512]]);
  });

  it("session.create refuses an ipAddress of 65 or a userAgent of 513 with 400 and writes nothing, and stores 64 and 512", async () => {
    const outcome: Record<string, unknown> = {};
    for (const [name, overrides] of Object.entries({ "ipAddress 65": { ipAddress: ip65 }, "userAgent 513": { userAgent: ua513 } })) {
      const made = makeLocalAdapter({ users: [USER], sessions: [] });
      const error = await errorOf(() => made.adapter.session.create({ userId: USER_ID, executor: made.local.db, ...overrides }));
      outcome[name] = { error: errorClass(error), ...effects(made) };
    }
    const accepted = makeLocalAdapter({ users: [USER], sessions: [] });
    await accepted.adapter.session.create({ userId: USER_ID, ipAddress: ip64, userAgent: ua512, executor: accepted.local.db });
    const insert = accepted.local.allWrites().find((write) => write.op === "insert" && write.table === "sessions");

    expect(outcome).toEqual({
      "ipAddress 65": { error: "AccountAdapterError:400:INVALID_REQUEST", ...NO_EFFECTS },
      "userAgent 513": { error: "AccountAdapterError:400:INVALID_REQUEST", ...NO_EFFECTS },
    });
    expect({ ip: insert?.values?.ipAddress, ua: insert?.values?.userAgent?.length }).toEqual({ ip: ip64, ua: 512 });
  });
});

describe("the ISO date rule of setSessionCookie, session.create and liveForPeople", () => {
  /** The Max-Age of an instant; NOW is 2026-12-09T20:00:00Z. */
  const at = (iso: string) => Math.floor((new Date(iso).getTime() - NOW.getTime()) / 1000);
  const accepted: Record<string, string> = {
    Z: "2026-12-10T20:00:00Z",
    "+00:00": "2026-12-10T20:00:00+00:00",
    "-00:00": "2026-12-10T20:00:00-00:00",
    "+05:30": "2026-12-11T01:30:00+05:30",
    "+0530": "2026-12-11T01:30:00+0530",
    "-12:00": "2026-12-10T08:00:00-12:00",
    "+14:00": "2026-12-11T10:00:00+14:00",
    "fraction 3": "2026-12-10T20:00:00.999Z",
    "fraction 9": "2026-12-10T20:00:00.123456789Z",
    "fraction 13": "2026-12-10T20:00:00.1234567890123Z",
    "no seconds": "2026-12-10T20:00Z",
    "leap day 2028": "2028-02-29T00:00:00Z",
    "year 9999": "9999-12-31T23:59:59.999Z",
  };

  it("SES-13: setSessionCookie accepts ISO instants with Z, +00:00, -00:00, other offsets and fractions, and Z and +00:00 give the same Max-Age", () => {
    const { adapter } = makeLocalAdapter();
    const ages = Object.fromEntries(
      Object.entries(accepted).map(([name, iso]) => [name, adapter.setSessionCookie({ token: TOKEN_64, expiresAt: iso }).cookie.maxAge]),
    );

    expect(ages).toEqual(Object.fromEntries(Object.entries(accepted).map(([name, iso]) => [name, at(iso)])));
    expect(ages.Z).toBe(86400);
    expect([ages["+00:00"], ages["-00:00"], ages["+05:30"], ages["+0530"], ages["-12:00"], ages["+14:00"]]).toEqual(Array(6).fill(86400));
  });

  it("SES-13: an instant of year 0000 is refused with AccountAdapterError 400 by setSessionCookie and session.create, and nothing is written", async () => {
    const { adapter } = makeLocalAdapter();
    const cookieError = await errorOf(() => adapter.setSessionCookie({ token: TOKEN_64, expiresAt: "0000-01-01T00:00:00Z" }));
    expect(errorClass(cookieError)).toBe("AccountAdapterError:400:INVALID_REQUEST");

    const made = makeLocalAdapter({ users: [USER], sessions: [] });
    const createError = await errorOf(() => made.adapter.session.create({ userId: USER_ID, expiresAt: "0000-01-01T00:00:00Z", executor: made.local.db }));
    expect(errorClass(createError)).toBe("AccountAdapterError:400:INVALID_REQUEST");
    expect({ reads: made.local.state.reads.length, writes: made.local.allWrites().length }).toEqual({ reads: 0, writes: 0 });

    // Positive arm: the first instant of the window passes through the same path and gives its Max-Age and its instant.
    const edge = makeLocalAdapter({ users: [USER], sessions: [] });
    const created = await edge.adapter.session.create({ userId: USER_ID, expiresAt: "0100-01-01T00:00:00Z", executor: edge.local.db });
    expect({ expiresAt: created.expiresAt, maxAge: created.cookie.maxAge }).toEqual({ expiresAt: "0100-01-01T00:00:00.000Z", maxAge: 0 });
  });

  const refused: Record<string, unknown> = {
    "date only": "2026-12-11",
    "no offset": "2026-12-11T03:00:00",
    "leap second": "2026-12-31T23:59:60Z",
    "hour 24": "2026-12-11T24:00:00Z",
    "lowercase t and z": "2026-12-11t03:00:00z",
    "29 Feb 2026": "2026-02-29T00:00:00Z",
    "30 Feb 2028": "2028-02-30T00:00:00Z",
    "offset hours only": "2026-12-11T03:00:00+05",
    "empty fraction": "2026-12-11T03:00:00.Z",
    "expanded year": "+002026-12-11T03:00:00Z",
    "leading space": " 2026-12-11T03:00:00Z",
    "trailing text": "2026-12-11T03:00:00Z<script>",
    "empty string": "",
    "Date object": new Date(NOW.getTime() + DAY),
    "epoch number": NOW.getTime() + DAY,
  };

  it("SES-13: setSessionCookie refuses every non-ISO form with AccountAdapterError 400 and never a ZodError", async () => {
    const { adapter } = makeLocalAdapter();
    const outcome: Record<string, string> = {};
    for (const [name, value] of Object.entries(refused)) {
      outcome[name] = errorClass(await errorOf(() => adapter.setSessionCookie({ token: TOKEN_64, expiresAt: value as any })));
    }

    expect(outcome).toEqual(Object.fromEntries(Object.keys(refused).map((name) => [name, "AccountAdapterError:400:INVALID_REQUEST"])));
  });

  it("SES-13: session.create and liveForPeople refuse every non-ISO form with 400 before any read or write", async () => {
    const outcome: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(refused)) {
      const create = makeLocalAdapter({ users: [USER], sessions: [] });
      const createError = await errorOf(() => create.adapter.session.create({ userId: USER_ID, expiresAt: value, executor: create.local.db }));
      const live = makeLocalAdapter({ sessions: [] });
      const liveError = await errorOf(() => live.adapter.session.liveForPeople({ personIds: [USER_ID], now: value, executor: live.local.db }));
      outcome[name] = {
        create: errorClass(createError),
        createWrites: create.local.allWrites().length,
        live: errorClass(liveError),
        liveReads: live.local.state.reads.length,
      };
    }

    const expected = { create: "AccountAdapterError:400:INVALID_REQUEST", createWrites: 0, live: "AccountAdapterError:400:INVALID_REQUEST", liveReads: 0 };
    expect(outcome).toEqual(Object.fromEntries(Object.keys(refused).map((name) => [name, expected])));
  });

  it("SES-13: a refused date never puts the input text into the message, the JSON or the own keys of the error", async () => {
    const marker = "2026-12-11T03:00:00Z-secret-6612";
    const { adapter, local } = makeLocalAdapter({ users: [USER], sessions: [] });
    const errors = [
      await errorOf(() => adapter.setSessionCookie({ token: TOKEN_64, expiresAt: marker })),
      await errorOf(() => adapter.session.create({ userId: USER_ID, expiresAt: marker, executor: local.db })),
      await errorOf(() => adapter.session.liveForPeople({ personIds: [USER_ID], now: marker, executor: local.db })),
      await errorOf(() => adapter.session.closeClassLogin({ classLoginSessionId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", now: marker })),
    ];

    expect(errors.map((error) => [errorClass(error), error.message])).toEqual(Array(4).fill(["AccountAdapterError:400:INVALID_REQUEST", "400 INVALID_REQUEST"]));
    for (const error of errors) {
      const text = `${String(error)} ${JSON.stringify(error)} ${Object.values(error).map(String).join(" ")}`;
      expect(text).not.toContain("secret-6612");
      expect(Object.keys(error).sort()).toEqual(["captchaRequired", "code", "name", "retryAfterSeconds", "statusCode"]);
    }
  });

  const outOfRangeOffsets = ["+24:00", "-24:00", "+23:60", "+99:99"];

  it("setSessionCookie refuses an offset with hour 24 or more or minute 60 or more with AccountAdapterError 400, never a ZodError", async () => {
    const { adapter } = makeLocalAdapter();
    // Positive arm: the largest offset that a Date reads is accepted.
    expect(adapter.setSessionCookie({ token: TOKEN_64, expiresAt: "2026-12-11T03:00:00+23:59" }).cookie.maxAge).toBe(at("2026-12-11T03:00:00+23:59"));

    const outcome: Record<string, string> = {};
    for (const offset of outOfRangeOffsets) {
      outcome[offset] = errorClass(await errorOf(() => adapter.setSessionCookie({ token: TOKEN_64, expiresAt: `2026-12-11T03:00:00${offset}` })));
    }

    expect(outcome).toEqual(Object.fromEntries(outOfRangeOffsets.map((offset) => [offset, "AccountAdapterError:400:INVALID_REQUEST"])));
  });

  it("session.create refuses an out-of-range offset with 400 before any write, never a raw RangeError", async () => {
    const outcome: Record<string, unknown> = {};
    for (const offset of outOfRangeOffsets) {
      const made = makeLocalAdapter({ users: [USER], sessions: [] });
      const error = await errorOf(() => made.adapter.session.create({ userId: USER_ID, expiresAt: `2026-12-11T03:00:00${offset}`, executor: made.local.db }));
      outcome[offset] = { error: errorClass(error), writes: made.local.allWrites().length };
    }

    expect(outcome).toEqual(
      Object.fromEntries(outOfRangeOffsets.map((offset) => [offset, { error: "AccountAdapterError:400:INVALID_REQUEST", writes: 0 }])),
    );
  });

  it("liveForPeople refuses an out-of-range offset in now with 400 and never answers an empty list", async () => {
    const sessionRow = {
      id: "s1",
      tokenHash: sha256(TOKEN),
      userId: USER_ID,
      expiresAt: new Date(NOW.getTime() + DAY),
      createdAt: NOW,
      lastSeenAt: null,
      idleTimeoutSeconds: null,
    };
    // Positive arm: with a valid now the live session is listed.
    const control = makeLocalAdapter({ sessions: [sessionRow] });
    const listed = await control.adapter.session.liveForPeople({ personIds: [USER_ID], now: NOW.toISOString(), executor: control.local.db });
    expect(listed.sessions.map((row: any) => row.sessionId)).toEqual(["s1"]);

    const outcome: Record<string, unknown> = {};
    for (const offset of outOfRangeOffsets) {
      const made = makeLocalAdapter({ sessions: [sessionRow] });
      outcome[offset] = await made.adapter.session
        .liveForPeople({ personIds: [USER_ID], now: `2026-12-10T03:00:00${offset}`, executor: made.local.db })
        .then(
          (value: any) => `listed:${value.sessions.length}`,
          (error: unknown) => errorClass(error),
        );
    }

    expect(outcome).toEqual(Object.fromEntries(outOfRangeOffsets.map((offset) => [offset, "AccountAdapterError:400:INVALID_REQUEST"])));
  });
});

describe("singleDevice on session.create (FR-9)", () => {
  /** The session deletes of a user that a create made, in order with the insert. */
  function sessionWrites(made: ReturnType<typeof makeLocalAdapter>) {
    return made.local
      .allWrites()
      .filter((write) => write.table === "sessions")
      .map((write) => (write.op === "delete" ? `delete:${write.where?.sql.includes('"user_id"') ? write.where?.params.join(",") : "other"}` : write.op));
  }

  it("session.create with singleDevice true ends the other sessions of the user before the insert; false and absent end none", async () => {
    const outcome: Record<string, unknown> = {};
    for (const [name, extra] of Object.entries({ true: { singleDevice: true }, false: { singleDevice: false }, absent: {} })) {
      const made = makeLocalAdapter({ users: [USER], sessions: [] });
      await made.adapter.session.create({ userId: USER_ID, executor: made.local.db, ...extra });
      outcome[name] = sessionWrites(made);
    }

    expect(outcome).toEqual({ true: [`delete:${USER_ID}`, "insert"], false: ["insert"], absent: ["insert"] });
  });

  it("session.create refuses a singleDevice that is not a boolean with 400 and writes nothing", async () => {
    const outcome: Record<string, unknown> = {};
    for (const value of ["true", 1, null]) {
      const made = makeLocalAdapter({ users: [USER], sessions: [] });
      const error = await errorOf(() => made.adapter.session.create({ userId: USER_ID, singleDevice: value as any, executor: made.local.db }));
      outcome[String(value)] = { error: errorClass(error), writes: made.local.allWrites().length };
    }

    expect(outcome).toEqual(
      Object.fromEntries(["true", "1", "null"].map((key) => [key, { error: "AccountAdapterError:400:INVALID_REQUEST", writes: 0 }])),
    );
  });

  it("FR-9: a student sign-in with studentSessionPolicy ends the other sessions; a teacher sign-in and a sign-in without the policy do not", async () => {
    const run = async (role: string, studentSessionPolicy: boolean) => {
      const made = makeLocalAdapter(
        { users: [{ ...USER, role }], accounts: [credentialRow(hash)], sessions: [] },
        { studentSessionPolicy },
      );
      await made.adapter.login(localLogin(made.local.db));
      return sessionWrites(made);
    };

    expect({
      studentPolicy: await run("STUDENT", true),
      teacherPolicy: await run("TEACHER", true),
      studentNoPolicy: await run("STUDENT", false),
    }).toEqual({ studentPolicy: [`delete:${USER_ID}`, "insert"], teacherPolicy: ["insert"], studentNoPolicy: ["insert"] });
  });
});
