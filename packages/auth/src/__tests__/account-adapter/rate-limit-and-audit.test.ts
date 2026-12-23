/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck Draft helpers keep untyped parameters and loose fixture rows (red-tests.md).
import { beforeAll, describe, expect, it } from "vitest";
import {
  toDirectoryRateLimitPortArgs,
  toLocalRateLimitStoreKey,
} from "@reading-advantage/types/directory";
import { createLoginRateLimit } from "../../account-adapter/rate-limit.js";
import { hashPassword } from "../../password.js";
import { configureRateLimiter, recordFailure as recordLocalFailure } from "../../rate-limit.js";
import {
  NOW,
  PERSON_ID,
  SCHOOL_ID,
  accessDecision,
  loginSubject,
  makeAdapter,
  makePort,
  passwordLogin,
  readyLogin,
  validation,
} from "./fixtures/make-adapter.js";

const MINUTE = 60 * 1000;

let hash: string;
beforeAll(async () => {
  hash = await hashPassword("correct-horse-battery");
});

describe("adapter surface (SES-13)", () => {
  it("SES-13: the adapter exposes the six calls of the repository contract", () => {
    const { adapter } = makeAdapter(makePort());
    for (const name of [
      "login",
      "logout",
      "getCurrentUser",
      "requireUser",
      "requireRole",
      "changePassword",
    ]) {
      expect(typeof adapter[name], name).toBe("function");
    }
  });

  it("SES-13: the adapter owns session create, validate, delete, chooseSchool and closeClassLogin", () => {
    const { adapter } = makeAdapter(makePort());
    for (const name of ["create", "validate", "delete", "chooseSchool", "closeClassLogin"]) {
      expect(typeof adapter.session[name], name).toBe("function");
    }
  });

  it("SES-13: application code never gets the store, the cookie value or the hash from the adapter", () => {
    const { adapter } = makeAdapter(makePort());
    const surface = Object.keys(adapter);
    for (const forbidden of ["db", "store", "tokenHash", "readCookie"]) {
      expect(surface).not.toContain(forbidden);
    }
  });
});

describe("sign-in rate limits (SES-16)", () => {
  it("SES-16: a sign-in checks the username bucket and the IP bucket as two buckets before the password", async () => {
    const { adapter, port, rateLimit } = readyLogin(hash);

    await adapter.login(passwordLogin());

    const kinds = rateLimit.consume.mock.calls.map((call) => call[0].kind).sort();
    expect(kinds).toEqual(["ip", "username"]);
    const keys = rateLimit.consume.mock.calls.map((call) => call[0].key);
    expect(keys).toEqual(expect.arrayContaining(["bluetiger47", "203.0.113.9"]));
    expect(rateLimit.consume.mock.invocationCallOrder[0]).toBeLessThan(
      port.findLoginSubject.mock.invocationCallOrder[0],
    );
  });

  it.each(["username", "ip"])(
    "SES-16: a full %s bucket refuses with 429 before the password check, independent of the other bucket",
    async (full) => {
      const { adapter, port, rateLimit } = readyLogin(hash);
      rateLimit.consume.mockImplementation(async ({ kind }) => ({
        allowed: kind !== full,
        remaining: kind === full ? 0 : 4,
        retry_after_seconds: kind === full ? 600 : null,
      }));

      await expect(adapter.login(passwordLogin())).rejects.toMatchObject({ statusCode: 429 });

      expect(port.findLoginSubject).not.toHaveBeenCalled();
      expect(port.createSession).not.toHaveBeenCalled();
    },
  );

  it("SES-16: a refusal of a bucket carries the time that remains in the window", async () => {
    const { adapter, rateLimit } = readyLogin(hash);
    rateLimit.consume.mockImplementation(async ({ kind }) => ({
      allowed: kind !== "username",
      remaining: kind === "username" ? 0 : 4,
      retry_after_seconds: kind === "username" ? 540 : null,
    }));

    await expect(adapter.login(passwordLogin())).rejects.toMatchObject({
      statusCode: 429,
      retryAfterSeconds: 540,
    });
  });

  it("SES-16: a bucket request holds the kind and the key and nothing else", async () => {
    const { adapter, rateLimit } = readyLogin(hash);

    await adapter.login(passwordLogin());

    for (const call of rateLimit.consume.mock.calls) {
      expect(Object.keys(call[0]).sort()).toEqual(["key", "kind"]);
    }
    for (const call of rateLimit.recordFailure.mock.calls) {
      expect(Object.keys(call[0]).sort()).toEqual(["key", "kind"]);
    }
  });

  it("SES-16: the answer of a bucket check holds the allowed flag, the count and the retry time", async () => {
    const { adapter, rateLimit } = readyLogin(hash);

    await adapter.login(passwordLogin());

    const check = rateLimit.consume.mock.results[0].value;
    await expect(check).resolves.toMatchObject({
      allowed: true,
      remaining: 4,
      retry_after_seconds: null,
    });
  });

  it("SES-16: a wrong password counts one failure in each bucket", async () => {
    const { adapter, rateLimit } = readyLogin(hash);

    await expect(adapter.login(passwordLogin({ password: "wrong-password-1" }))).rejects.toMatchObject({
      statusCode: 401,
    });

    const kinds = rateLimit.recordFailure.mock.calls.map((call) => call[0].kind).sort();
    expect(kinds).toEqual(["ip", "username"]);
  });

  it("SES-16: a database error counts no failure and returns 503", async () => {
    const { adapter, port, rateLimit } = readyLogin(hash);
    port.findLoginSubject.mockRejectedValue(new Error("directory unreachable"));

    await expect(adapter.login(passwordLogin())).rejects.toMatchObject({ statusCode: 503 });

    expect(rateLimit.recordFailure).not.toHaveBeenCalled();
  });

  it("SES-16: an error in the rate limit store returns 503 and creates no session", async () => {
    const { adapter, port, rateLimit } = readyLogin(hash);
    rateLimit.consume.mockRejectedValue(new Error("store unreachable"));

    await expect(adapter.login(passwordLogin())).rejects.toMatchObject({ statusCode: 503 });

    expect(port.createSession).not.toHaveBeenCalled();
  });
});

describe("rate limit key translation (SES-16)", () => {
  const BUCKETS = [
    ["username", "bluetiger47"],
    ["ip", "203.0.113.9"],
  ];

  /** Builds a limiter over a port that holds no bucket row. */
  function emptyLimiter() {
    const port = makePort();
    port.getRateLimit.mockResolvedValue(null);
    return { port, limiter: createLoginRateLimit({ db: port, now: () => NOW }) };
  }

  it.each(BUCKETS)(
    "SES-16: consume of the %s bucket reads the port with kind and identifier from the bare key",
    async (kind, key) => {
      const { port, limiter } = emptyLimiter();

      await limiter.consume({ kind, key });

      expect(port.getRateLimit).toHaveBeenCalledTimes(1);
      const input = port.getRateLimit.mock.calls[0][0];
      expect(input).toEqual(toDirectoryRateLimitPortArgs({ kind, key }));
      expect(input).toEqual({ kind, identifier: key });
      expect(input).not.toHaveProperty("key");
      expect(input.identifier).not.toBe(toLocalRateLimitStoreKey(kind, key));
    },
  );

  it.each(BUCKETS)(
    "SES-16: recordFailure of the %s bucket writes a row whose identifier is the bare key",
    async (kind, key) => {
      const { port, limiter } = emptyLimiter();

      await limiter.recordFailure({ kind, key });

      expect(port.putRateLimit).toHaveBeenCalledTimes(1);
      const written = port.putRateLimit.mock.calls[0][0];
      expect(written).toMatchObject(toDirectoryRateLimitPortArgs({ kind, key }));
      expect(written).not.toHaveProperty("key");
      expect(written.identifier).not.toContain(":");
      expect(written.identifier).not.toBe(toLocalRateLimitStoreKey(kind, key));
    },
  );

  it.each(BUCKETS)(
    "SES-16: the store key `kind:key` belongs to local mode, and the local limiter uses it for the %s bucket",
    async (kind, key) => {
      const seen = [];
      configureRateLimiter({
        store: {
          get: async (storeKey) => {
            seen.push(storeKey);
            return undefined;
          },
          set: async (storeKey) => {
            seen.push(storeKey);
          },
          delete: async () => undefined,
        },
      });

      await recordLocalFailure("bluetiger47", "203.0.113.9");

      expect(seen).toContain(toLocalRateLimitStoreKey(kind, key));
      expect(toLocalRateLimitStoreKey(kind, key)).toBe(`${kind}:${key}`);
    },
  );

  it("SES-16: a sign-in through the real limiter reads both buckets with bare identifiers", async () => {
    const { port } = readyLogin(hash, "STUDENT");
    port.getRateLimit.mockResolvedValue(null);
    const limiter = createLoginRateLimit({ db: port, now: () => NOW });
    const built = makeAdapter(port, { rateLimit: limiter });

    await built.adapter.login(passwordLogin());

    const reads = port.getRateLimit.mock.calls.map((call) => call[0]);
    expect(reads).toEqual(
      expect.arrayContaining([
        toDirectoryRateLimitPortArgs({ kind: "username", key: "bluetiger47" }),
        toDirectoryRateLimitPortArgs({ kind: "ip", key: "203.0.113.9" }),
      ]),
    );
    for (const read of reads) expect(read.identifier).not.toContain(":");
  });

  it("SES-16: a wrong password writes both buckets with bare identifiers through the real limiter", async () => {
    const { port } = readyLogin(hash);
    port.getRateLimit.mockResolvedValue(null);
    const limiter = createLoginRateLimit({ db: port, now: () => NOW });
    const built = makeAdapter(port, { rateLimit: limiter });

    await expect(
      built.adapter.login(passwordLogin({ password: "wrong-password-1" })),
    ).rejects.toMatchObject({ statusCode: 401 });

    const written = port.putRateLimit.mock.calls.map((call) => call[0]);
    expect(written.map((row) => [row.kind, row.identifier]).sort()).toEqual([
      ["ip", "203.0.113.9"],
      ["username", "bluetiger47"],
    ]);
  });
});

describe("login_rate_limits buckets (SES-16)", () => {
  /** Builds a limiter over a port that holds one bucket row. */
  function limiterWith(row) {
    const port = makePort();
    port.getRateLimit.mockResolvedValue(row);
    return { port, limiter: createLoginRateLimit({ db: port, now: () => NOW }) };
  }

  /** Builds a bucket row with a count and a window age in milliseconds. */
  function bucket(kind, failedCount, ageMs) {
    return {
      identifier: kind === "ip" ? "203.0.113.9" : "bluetiger47",
      kind,
      failed_count: failedCount,
      window_start: new Date(NOW.getTime() - ageMs).toISOString(),
      last_attempt_at: new Date(NOW.getTime() - 1000).toISOString(),
    };
  }

  it("SES-16: a username bucket with 4 failures in the window still allows", async () => {
    const { limiter } = limiterWith(bucket("username", 4, 5 * MINUTE));
    expect(await limiter.consume({ kind: "username", key: "bluetiger47" })).toMatchObject({
      allowed: true,
      remaining: expect.any(Number),
      retry_after_seconds: null,
    });
  });

  it("SES-16: a username bucket with 5 failures inside 15 minutes refuses", async () => {
    const { limiter } = limiterWith(bucket("username", 5, 15 * MINUTE - 1000));
    expect(await limiter.consume({ kind: "username", key: "bluetiger47" })).toMatchObject({
      allowed: false,
      remaining: 0,
      retry_after_seconds: expect.any(Number),
    });
  });

  it("SES-16: a username bucket with 5 failures allows when the 15 minute window has passed", async () => {
    const { limiter } = limiterWith(bucket("username", 5, 15 * MINUTE));
    expect(await limiter.consume({ kind: "username", key: "bluetiger47" })).toMatchObject({
      allowed: true,
      retry_after_seconds: null,
    });
  });

  it("SES-16: an IP bucket with 29 failures allows and 30 refuses", async () => {
    const allow = limiterWith(bucket("ip", 29, 5 * MINUTE));
    expect(await allow.limiter.consume({ kind: "ip", key: "203.0.113.9" })).toMatchObject({
      allowed: true,
      retry_after_seconds: null,
    });
    const refuse = limiterWith(bucket("ip", 30, 5 * MINUTE));
    expect(await refuse.limiter.consume({ kind: "ip", key: "203.0.113.9" })).toMatchObject({
      allowed: false,
      retry_after_seconds: expect.any(Number),
    });
  });

  it("SES-16: a username refusal does not read the IP bucket", async () => {
    const { port, limiter } = limiterWith(bucket("username", 5, MINUTE));
    await limiter.consume({ kind: "username", key: "bluetiger47" });
    expect(port.getRateLimit).toHaveBeenCalledTimes(1);
    expect(port.getRateLimit).toHaveBeenCalledWith({ kind: "username", identifier: "bluetiger47" });
  });

  it("SES-16: a failure writes the bucket row with the count raised by one", async () => {
    const { port, limiter } = limiterWith(bucket("username", 2, MINUTE));

    await limiter.recordFailure({ kind: "username", key: "bluetiger47" });

    expect(port.putRateLimit).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "username", identifier: "bluetiger47", failed_count: 3 }),
    );
  });

  it("SES-16: a failure after the window starts a new window with a count of 1", async () => {
    const { port, limiter } = limiterWith(bucket("username", 5, 16 * MINUTE));

    await limiter.recordFailure({ kind: "username", key: "bluetiger47" });

    const written = port.putRateLimit.mock.calls[0][0];
    expect(written.failed_count).toBe(1);
    expect(new Date(written.window_start).getTime()).toBe(NOW.getTime());
  });
});

describe("sign-in methods and audit through the adapter (SES-10, SES-13)", () => {
  it("SES-10: a username and password sign-in creates a full session", async () => {
    const { adapter, port } = readyLogin(hash);

    const result = await adapter.login(passwordLogin());

    expect(result.authStrength).toBe("full");
    expect(port.createSession.mock.calls[0][0].auth_strength).toBe("full");
  });

  it("SES-13: a successful sign-in writes an audit row with no token, hash or password", async () => {
    const { adapter, port, audit } = readyLogin(hash);

    const result = await adapter.login(passwordLogin());

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "auth.login",
        actorPersonId: PERSON_ID,
        schoolId: SCHOOL_ID,
      }),
    );
    const payload = JSON.stringify(audit.record.mock.calls);
    expect(payload).not.toContain(result.token);
    expect(payload).not.toContain(port.createSession.mock.calls[0][0].token_hash);
    expect(payload).not.toContain("correct-horse-battery");
  });

  it("SES-13: an audit row of a sign-in holds ids only and no username, name or e-mail (PRV-5)", async () => {
    const { adapter, audit } = readyLogin(hash);

    await adapter.login(passwordLogin());
    await expect(adapter.login(passwordLogin({ password: "wrong-password-1" }))).rejects.toThrow();

    const calls = audit.record.mock.calls.map((call) => call[0]);
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      for (const key of ["username", "display_username", "canonical", "email", "name"]) {
        expect(call, key).not.toHaveProperty(key);
        expect(call.metadata ?? {}, `metadata.${key}`).not.toHaveProperty(key);
      }
    }
    const payload = JSON.stringify(calls);
    for (const text of ["bluetiger47", "BlueTiger47", "Student A1"]) {
      expect(payload.toLowerCase(), text).not.toContain(text.toLowerCase());
    }
  });

  it("SES-13: a failed sign-in writes an audit row with no password", async () => {
    const { adapter, audit } = readyLogin(hash);

    await expect(adapter.login(passwordLogin({ password: "wrong-password-1" }))).rejects.toThrow();

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.login_failed" }),
    );
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain("wrong-password-1");
  });

  it("SES-13: an unknown username answers like a wrong password", async () => {
    const { adapter, port } = readyLogin(hash);
    port.findLoginSubject.mockResolvedValue(null);

    await expect(adapter.login(passwordLogin({ username: "nobody00" }))).rejects.toMatchObject({
      statusCode: 401,
    });
  });

  it("SES-13: the audit row of an unknown username holds no username (PRV-5)", async () => {
    const { adapter, port, audit } = readyLogin(hash);
    port.findLoginSubject.mockResolvedValue(null);

    // The refusal is the 401 of an unknown username. A `NotImplementedError` does not match.
    await expect(adapter.login(passwordLogin({ username: "nobody00" }))).rejects.toMatchObject({
      statusCode: 401,
    });

    // Positive arm: the login ran. It checked the bucket and looked the username up.
    expect(port.findLoginSubject).toHaveBeenCalledWith(
      expect.objectContaining({ username: "nobody00" }),
    );
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain("nobody00");
  });
});

describe("credentials in directory mode (SES-9, spec section 6.1)", () => {
  it("SES-9: a temporary password answers 403 PASSWORD_CHANGE_REQUIRED and creates no session", async () => {
    const { adapter, port } = readyLogin(hash, "STUDENT", {
      credentials: [
        {
          provider: "credential",
          password_hash: hash,
          temporary_password_issued_at: "2026-12-09T09:00:00+07:00",
        },
      ],
    });

    await expect(adapter.login(passwordLogin())).rejects.toMatchObject({
      statusCode: 403,
      code: "PASSWORD_CHANGE_REQUIRED",
    });
    expect(port.createSession).not.toHaveBeenCalled();
  });

  it("SES-9: a good password on the legacy provider is adopted into the credential provider", async () => {
    const { adapter, port } = readyLogin(hash, "STUDENT", {
      credentials: [
        { provider: "legacy", password_hash: hash, temporary_password_issued_at: null },
      ],
    });

    await adapter.login(passwordLogin());

    expect(port.adoptLegacyCredential).toHaveBeenCalledWith(
      expect.objectContaining({ personId: PERSON_ID }),
    );
    expect(port.createSession).toHaveBeenCalledTimes(1);
  });

  it("SES-9: a wrong password on the legacy provider adopts nothing", async () => {
    const { adapter, port } = readyLogin(hash, "STUDENT", {
      credentials: [
        { provider: "legacy", password_hash: hash, temporary_password_issued_at: null },
      ],
    });

    // The refusal is the 401 of a wrong password. A `NotImplementedError` does not match.
    await expect(adapter.login(passwordLogin({ password: "wrong-password-1" }))).rejects.toMatchObject({
      statusCode: 401,
    });

    // Positive arm: the login read the legacy credential, so the absence below is a decision.
    expect(port.findLoginSubject).toHaveBeenCalledTimes(1);
    expect(port.adoptLegacyCredential).not.toHaveBeenCalled();
    expect(port.createSession).not.toHaveBeenCalled();
  });
});

describe("password change through the adapter (SES-13)", () => {
  /** Builds an adapter whose session belongs to the person with the hash. */
  function signedIn() {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation());
    port.findLoginSubject.mockResolvedValue(
      loginSubject([{ provider: "credential", password_hash: hash, temporary_password_issued_at: null }]),
    );
    return makeAdapter(port);
  }

  it("SES-13: changePassword verifies the current password and stores a new Argon2id hash", async () => {
    const { adapter, port, audit } = signedIn();

    await adapter.changePassword({
      token: "tok",
      program: "reading",
      currentPassword: "correct-horse-battery",
      newPassword: "a-new-long-password-9",
    });

    const row = port.replaceCredential.mock.calls[0][0];
    expect(row.personId).toBe(PERSON_ID);
    expect(row.passwordHash).toMatch(/^\$argon2id\$/);
    expect(row.passwordHash).not.toContain("a-new-long-password-9");
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "auth.password_changed" }),
    );
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain("a-new-long-password-9");
  });

  it("SES-13: changePassword refuses a wrong current password and writes nothing", async () => {
    const { adapter, port } = signedIn();

    await expect(
      adapter.changePassword({
        token: "tok",
        program: "reading",
        currentPassword: "wrong-password-1",
        newPassword: "a-new-long-password-9",
      }),
    ).rejects.toMatchObject({ statusCode: 401 });
    expect(port.replaceCredential).not.toHaveBeenCalled();
  });

  it("SES-13: changePassword without a valid session is refused", async () => {
    const { adapter, port } = signedIn();
    port.validateSession.mockResolvedValue(null);

    await expect(
      adapter.changePassword({
        token: "tok",
        program: "reading",
        currentPassword: "correct-horse-battery",
        newPassword: "a-new-long-password-9",
      }),
    ).rejects.toMatchObject({ statusCode: 401 });
    expect(port.replaceCredential).not.toHaveBeenCalled();
  });
});

describe("role checks (SES-13, MEM-1)", () => {
  it("MEM-1: requireRole refuses a STUDENT for the ADMIN role", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation({ role: "STUDENT" }));
    const { adapter } = makeAdapter(port);

    await expect(
      adapter.requireRole({ token: "tok", program: "reading", roles: ["ADMIN"] }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("MEM-1: requireRole allows the role that the active school gives", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation({ role: "ADMIN" }));
    const { adapter } = makeAdapter(port);

    await expect(
      adapter.requireRole({ token: "tok", program: "reading", roles: ["ADMIN", "TEACHER"] }),
    ).resolves.toMatchObject({ role: "ADMIN", schoolId: SCHOOL_ID });
  });

  it("ACC-3: requireUser answers 403 when the access decision of the page refuses", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(
      validation({ access: accessDecision(false, { reason: "seat_missing" }) }),
    );
    const { adapter } = makeAdapter(port);

    await expect(adapter.requireUser({ token: "tok", program: "reading" })).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("ACC-3: getCurrentUser returns null when the access decision of the page refuses", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(
      validation({ access: accessDecision(false, { reason: "membership_ended" }) }),
    );
    const { adapter } = makeAdapter(port);

    expect(
      await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} }),
    ).toBeNull();
  });

  it("SES-13: the deps audit and rate limit are the only places that write audit and bucket rows", async () => {
    const { adapter, port, audit, rateLimit } = readyLogin(hash);

    await adapter.login(passwordLogin());

    expect(audit.record).toHaveBeenCalled();
    expect(rateLimit.consume).toHaveBeenCalled();
    expect(port.putRateLimit).not.toHaveBeenCalled();
  });
});
