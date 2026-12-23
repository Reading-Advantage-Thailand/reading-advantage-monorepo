/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NotImplementedError } from "../../account-adapter/contracts.js";
import { createAccountAdapter } from "../../account-adapter/index.js";
import { createLoginRateLimit } from "../../account-adapter/rate-limit.js";
import { hashPassword, verifyPassword } from "../../password.js";
import {
  configureRateLimiter,
  createInMemoryRateLimitStore,
  resetLimit as legacyResetLimit,
  recordFailure as legacyRecordFailure,
  type RateLimitStore,
} from "../../rate-limit.js";
import { deleteSession as legacyDeleteSession } from "../../session.js";
import {
  NOW,
  PERSON_ID,
  SCHOOL_ID,
  makeAdapter,
  makeLocalAdapter,
  makePort,
  signIn,
  validation,
} from "./fixtures/make-adapter.js";
import { makeLocalDb } from "./fixtures/make-local-db.js";

/**
 * The FR-1 surface test map for the rows that no draft file covers (D30).
 * The top-level blocks are `adapter surface`, `mode local` and `mode directory`.
 * Each spec test name stays the leaf name. A test that runs in both modes sits in both blocks.
 * Phase 2 selects with `-t "adapter surface|mode local"`; Phase 3 selects `mode directory`.
 */

const PASSWORD = "correct-horse-battery";
const TOKEN = "raw-token-value";
const TOKEN_HASH = createHash("sha256").update(TOKEN).digest("hex");
const DAY = 24 * 60 * 60 * 1000;
const USER_ID = "user-1";

/** The `users` row of the local tests. */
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
const TEACHER = { ...USER, id: "user-2", username: "teacher1", name: "Teacher One", role: "TEACHER" };

let hash: string;
let otherHash: string;
beforeAll(async () => {
  hash = await hashPassword(PASSWORD);
  otherHash = await hashPassword("another-password-1");
});

beforeEach(() => {
  // Local code of today reads `Date.now()`. A fixed clock keeps the expected dates exact.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});

/** The credential row of the local tests. */
function credentialRow(password: string | null, temporaryPasswordIssuedAt: Date | null = null, userId = USER_ID) {
  return {
    id: `${userId}_credential`,
    userId,
    providerId: "credential",
    password,
    temporaryPasswordIssuedAt,
  };
}

/** A local password sign-in request (mode local carries `executor`, D25). */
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

/** The inserts on the `sessions` table that a double recorded. */
function sessionInserts(local: ReturnType<typeof makeLocalDb>) {
  return local.allWrites().filter((write) => write.table === "sessions" && write.op === "insert");
}

/** Catches the error of a build that the deps schema must refuse (S-2). */
function buildError(build: () => unknown): Error | undefined {
  try {
    build();
  } catch (error) {
    return error as Error;
  }
  return undefined;
}

/** The members of the FR-1 surface table, typed here from the table and never from the implementation. */
const SURFACE_MEMBERS = [
  "audit.record",
  "changePassword",
  "clearSessionCookie",
  "credentials.adoptLegacy",
  "credentials.create",
  "credentials.dummyHash",
  "credentials.dummyLookup",
  "credentials.get",
  "credentials.hasPassword",
  "credentials.hash",
  "credentials.rehash",
  "credentials.replace",
  "credentials.replaceAndRevoke",
  "credentials.upsert",
  "credentials.verify",
  "getCurrentUser",
  "login",
  "logout",
  "readSessionCookie",
  "requireRole",
  "requireUser",
  "session.chooseSchool",
  "session.closeClassLogin",
  "session.create",
  "session.delete",
  "session.liveForPeople",
  "session.revokeAll",
  "session.validate",
  "setSessionCookie",
  "temporaryPassword.change",
].sort();

/** Walks an adapter and lists every member name, joined with dots. */
function memberNames(value: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(value).flatMap(([key, member]) =>
    typeof member === "function"
      ? [`${prefix}${key}`]
      : member && typeof member === "object"
        ? memberNames(member as Record<string, unknown>, `${prefix}${key}.`)
        : [],
  );
}

describe("adapter surface", () => {
  it("SES-13: createAccountAdapter exposes every member of the FR-1 surface table", () => {
    for (const adapter of [makeLocalAdapter().adapter, makeAdapter(makePort()).adapter]) {
      const names = memberNames(adapter as unknown as Record<string, unknown>).sort();
      expect(names).toEqual(SURFACE_MEMBERS);
    }
  });

  it("SES-9: the deps schema refuses a port in local mode and a db in directory mode", () => {
    const localDb = makeLocalDb();
    const shared = {
      production: false,
      audit: { record: vi.fn() },
      rateLimit: { consume: vi.fn(), recordFailure: vi.fn() },
      now: () => NOW,
    };
    const localWithPort = buildError(() =>
      createAccountAdapter({
        store: "local",
        db: localDb.db,
        port: makePort(),
        ...shared,
        legacyUsersPasswordFallback: false,
        studentSessionPolicy: false,
        temporaryPasswordChange: false,
      }),
    );
    const directoryWithDb = buildError(() =>
      createAccountAdapter({ store: "directory", port: makePort(), db: localDb.db, ...shared }),
    );

    // A refusal is a schema or adapter error. NotImplemented is the Red failure and is not a refusal.
    for (const error of [localWithPort, directoryWithDb]) {
      expect(error).toBeDefined();
      expect(error).not.toBeInstanceOf(NotImplementedError);
    }
    // The positive arm: the right shapes build.
    expect(() => makeLocalAdapter().adapter).not.toThrow();
    expect(() => makeAdapter(makePort()).adapter).not.toThrow();
  });
});

/** The cookie and session tests that run in both modes (test-strategy 5.3). */
const MODES = [
  {
    label: "mode local",
    // The cookie of the mode in production: `session_token`, host-only.
    cookie: { name: "session_token", domain: null },
    build: (options: Record<string, unknown> = {}) => {
      const built = makeLocalAdapter({ users: [USER], sessions: [] }, { production: false, ...options });
      return { ...built, request: { executor: built.local.db } };
    },
  },
  {
    label: "mode directory",
    cookie: { name: "__Secure-ra_session", domain: ".reading-advantage.com" },
    build: (options: Record<string, unknown> = {}) => {
      const port = makePort();
      port.resolveSignIn.mockResolvedValue(signIn("STUDENT"));
      const built = makeAdapter(port, { production: true, ...options });
      return { ...built, request: {} };
    },
  },
] as const;

for (const mode of MODES) {
  describe(mode.label, () => {
    const isLocal = mode.label === "mode local";

    it("SES-13: readSessionCookie returns the cookie value of the mode", () => {
      const { adapter } = mode.build({ production: !isLocal });
      const name = isLocal ? "session_token" : "__Secure-ra_session";
      const other = isLocal ? "__Secure-ra_session" : "session_token";

      expect(adapter.readSessionCookie({ cookieHeader: `a=1; ${name}=abc123; b=2` })).toMatchObject({
        name,
        value: "abc123",
      });
      // The name of the other mode is not this mode's cookie.
      expect(adapter.readSessionCookie({ cookieHeader: `${other}=zzz` })).toMatchObject({ name, value: null });
    });

    it("SES-13: readSessionCookie returns null when the cookie is absent", () => {
      const { adapter } = mode.build();
      expect(adapter.readSessionCookie({ cookieHeader: null }).value).toBeNull();
      expect(adapter.readSessionCookie({ cookieHeader: "a=1; b=2" }).value).toBeNull();
    });

    it("SES-13: setSessionCookie sets the cookie name and options of the mode", () => {
      const { adapter } = mode.build({ production: !isLocal });
      const expiresAt = new Date(NOW.getTime() + 7 * DAY).toISOString();

      const { cookie } = adapter.setSessionCookie({ token: TOKEN, expiresAt });

      expect(cookie).toMatchObject({
        name: mode.cookie.name,
        value: TOKEN,
        domain: mode.cookie.domain,
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
        maxAge: 7 * 24 * 60 * 60,
      });
    });

    it("SES-13: setSessionCookie sets the Secure flag in production", () => {
      const expiresAt = new Date(NOW.getTime() + DAY).toISOString();
      const production = mode.build({ production: true }).adapter.setSessionCookie({ token: TOKEN, expiresAt });
      const development = mode.build({ production: false }).adapter.setSessionCookie({ token: TOKEN, expiresAt });

      expect(production.cookie.secure).toBe(true);
      expect(development.cookie.secure).not.toBe(true);
    });

    it("SES-13: clearSessionCookie clears the cookie with the Domain of the mode", () => {
      const { adapter } = mode.build({ production: !isLocal });

      const { cookie } = adapter.clearSessionCookie({ program: "reading" });

      expect(cookie).toMatchObject({
        name: mode.cookie.name,
        domain: mode.cookie.domain,
        path: "/",
        maxAge: 0,
      });
    });

    it("SES-13: session.create stores one session row and returns the token", async () => {
      const { adapter, request, ...built } = mode.build();

      const result = await adapter.session.create({
        userId: isLocal ? USER_ID : PERSON_ID,
        program: "reading",
        expiresAt: new Date(NOW.getTime() + 7 * DAY).toISOString(),
        ...request,
      });

      expect(result.token).toMatch(/^[0-9a-f]{64}$/);
      expect(result.id).toEqual(expect.any(String));
      if (isLocal) {
        expect(sessionInserts((built as any).local)).toHaveLength(1);
      } else {
        const port = (built as any).port;
        expect(port.createSession).toHaveBeenCalledTimes(1);
        expect(port.createSession.mock.calls[0][0].token_hash).toBe(
          createHash("sha256").update(result.token).digest("hex"),
        );
      }
    });

    it("SES-13: session.validate returns the user of a live session and null for an unknown token", async () => {
      if (isLocal) {
        const live = makeLocalAdapter({
          sessions: [
            {
              id: "s1",
              tokenHash: TOKEN_HASH,
              userId: USER_ID,
              expiresAt: new Date(NOW.getTime() + DAY),
              createdAt: NOW,
              authStrength: null,
              idleTimeoutSeconds: null,
              lastSeenAt: null,
            },
          ],
          users: [USER],
        });
        const unknown = makeLocalAdapter({ sessions: [], users: [USER] });

        const user = await live.adapter.session.validate({ token: TOKEN, program: "reading", executor: live.local.db });
        expect(user).toMatchObject({ id: USER_ID, username: "bluetiger47", role: "STUDENT", schoolId: SCHOOL_ID });
        expect(
          await unknown.adapter.session.validate({ token: "nope", program: "reading", executor: unknown.local.db }),
        ).toBeNull();
      } else {
        const port = makePort();
        port.validateSession.mockResolvedValueOnce(validation()).mockResolvedValueOnce(null);
        const { adapter } = makeAdapter(port);

        expect(await adapter.session.validate({ token: TOKEN, program: "reading" })).toMatchObject({
          id: PERSON_ID,
          schoolId: SCHOOL_ID,
        });
        expect(await adapter.session.validate({ token: "nope", program: "reading" })).toBeNull();
      }
    });

    it("SES-13: session.liveForPeople returns the live sessions of the given people", async () => {
      const createdAt = new Date(NOW.getTime() - 20 * 60 * 1000);
      const lastSeenAt = new Date(NOW.getTime() - 60 * 1000);
      const expiresAt = new Date(NOW.getTime() + DAY);
      let sessions: any[];
      if (isLocal) {
        const { adapter, local } = makeLocalAdapter({
          sessions: [{ id: "s1", userId: USER_ID, createdAt, lastSeenAt, expiresAt, idleTimeoutSeconds: 1800 }],
        });
        ({ sessions } = await adapter.session.liveForPeople({ personIds: [USER_ID], executor: local.db }));
      } else {
        const port = makePort();
        port.liveSessionsForPeople = vi.fn().mockResolvedValue({
          sessions: [
            {
              personId: PERSON_ID,
              sessionId: "s1",
              createdAt: createdAt.toISOString(),
              lastSeenAt: lastSeenAt.toISOString(),
              expiresAt: expiresAt.toISOString(),
              idleTimeoutSeconds: 1800,
            },
          ],
        });
        ({ sessions } = await makeAdapter(port).adapter.session.liveForPeople({ personIds: [PERSON_ID] }));
      }

      expect(sessions).toHaveLength(1);
      expect(sessions[0]).toMatchObject({
        personId: isLocal ? USER_ID : PERSON_ID,
        sessionId: "s1",
        idleTimeoutSeconds: 1800,
      });
      expect(new Date(sessions[0].lastSeenAt).getTime()).toBe(lastSeenAt.getTime());
      expect(new Date(sessions[0].expiresAt).getTime()).toBe(expiresAt.getTime());
    });

    it("SES-13: session.liveForPeople returns an empty list for a person with no live session", async () => {
      let result: any;
      if (isLocal) {
        const { adapter, local } = makeLocalAdapter({ sessions: [] });
        result = await adapter.session.liveForPeople({ personIds: [USER_ID], executor: local.db });
      } else {
        const port = makePort();
        port.liveSessionsForPeople = vi.fn().mockResolvedValue({ sessions: [] });
        result = await makeAdapter(port).adapter.session.liveForPeople({ personIds: [PERSON_ID] });
      }
      expect(result).toEqual({ sessions: [] });
    });

    it("SES-13: temporaryPassword.change verifies the temporary password, replaces it, revokes sessions and writes one audit row", async () => {
      const tempHash = otherHash;
      if (isLocal) {
        const { adapter, local, audit, rateLimit } = makeLocalAdapter({
          users: [USER],
          accounts: [credentialRow(tempHash, new Date(NOW.getTime() - DAY))],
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
        const writes = local.allWrites();
        const update = writes.find((write) => write.op === "update" && write.table === "accounts");
        expect(update?.values?.password).toMatch(/^\$argon2id\$/);
        expect(update?.values?.password).not.toBe(tempHash);
        expect(await verifyPassword("brand-new-password-9", String(update?.values?.password))).toBe(true);
        expect(update?.values?.temporaryPasswordIssuedAt).toBeNull();
        expect(writes.filter((write) => write.op === "delete" && write.table === "sessions")).toHaveLength(1);
        expect(audit.record).toHaveBeenCalledTimes(1);
        expect(JSON.stringify(audit.record.mock.calls)).not.toContain("brand-new-password-9");
        // Mode local keeps the reset call (D32).
        expect((rateLimit as any).resetLimit).toHaveBeenCalledTimes(1);
        expect((rateLimit as any).resetLimit).toHaveBeenCalledWith({ username: "bluetiger47", ip: "203.0.113.9" });
      } else {
        const port = makePort();
        port.findLoginSubject.mockResolvedValue({
          person: { id: PERSON_ID, username: "bluetiger47", display_username: "BlueTiger47", name: "Student A1", school_id: SCHOOL_ID, status: "active" },
          credentials: [{ provider: "credential", password_hash: tempHash, temporary_password_issued_at: new Date(NOW.getTime() - DAY).toISOString() }],
        });
        const resetLimit = vi.fn();
        const { adapter, audit } = makeAdapter(port, {
          rateLimit: {
            consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 4, retry_after_seconds: null }),
            recordFailure: vi.fn(),
            resetLimit,
          } as any,
        });

        const result = await adapter.temporaryPassword.change({
          username: "BlueTiger47",
          password: "another-password-1",
          newPassword: "brand-new-password-9",
          ip: "203.0.113.9",
          userAgent: "vitest",
        });

        expect(result).toEqual({ success: true });
        expect(port.replaceCredential).toHaveBeenCalledTimes(1);
        expect(port.replaceCredential.mock.calls[0][0].personId).toBe(PERSON_ID);
        expect(port.replaceCredential.mock.calls[0][0].passwordHash).toMatch(/^\$argon2id\$/);
        expect(audit.record).toHaveBeenCalledTimes(1);
        // Mode directory resets no bucket (SES-16, D32).
        expect(resetLimit).not.toHaveBeenCalled();
      }
    });

    it("SES-13: temporaryPassword.change refuses a wrong or absent temporary password and writes nothing", async () => {
      if (isLocal) {
        const wrong = makeLocalAdapter({
          users: [USER],
          accounts: [credentialRow(otherHash, new Date(NOW.getTime() - DAY))],
        });
        const notPending = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash, null)] });
        const noUser = makeLocalAdapter({ users: [], accounts: [] });
        const body = (local: { db: unknown }, password: string) => ({
          username: "BlueTiger47",
          password,
          newPassword: "brand-new-password-9",
          ip: "203.0.113.9",
          userAgent: "vitest",
          executor: local.db,
        });

        await expect(wrong.adapter.temporaryPassword.change(body(wrong.local, "not-the-password"))).rejects.toMatchObject({ statusCode: 401 });
        await expect(notPending.adapter.temporaryPassword.change(body(notPending.local, PASSWORD))).rejects.toMatchObject({ statusCode: 401 });
        await expect(noUser.adapter.temporaryPassword.change(body(noUser.local, PASSWORD))).rejects.toMatchObject({ statusCode: 401 });

        for (const built of [wrong, notPending, noUser]) {
          expect(built.local.allWrites()).toEqual([]);
          expect(built.audit.record).not.toHaveBeenCalled();
        }
        // The failure counts in the bucket (SES-16).
        expect(wrong.rateLimit.recordFailure).toHaveBeenCalled();
      } else {
        const port = makePort();
        port.findLoginSubject.mockResolvedValue({
          person: { id: PERSON_ID, username: "bluetiger47", display_username: "BlueTiger47", name: "Student A1", school_id: SCHOOL_ID, status: "active" },
          credentials: [{ provider: "credential", password_hash: otherHash, temporary_password_issued_at: new Date(NOW.getTime() - DAY).toISOString() }],
        });
        const { adapter, audit } = makeAdapter(port);

        await expect(
          adapter.temporaryPassword.change({ username: "BlueTiger47", password: "not-the-password", newPassword: "brand-new-password-9", ip: "203.0.113.9", userAgent: "vitest" }),
        ).rejects.toMatchObject({ statusCode: 401 });

        expect(port.replaceCredential).not.toHaveBeenCalled();
        expect(audit.record).not.toHaveBeenCalled();
      }
    });
  });
}

describe("mode local", () => {
  it("SES-13: local clearSessionCookie uses session_token with no Domain", () => {
    for (const production of [true, false]) {
      const { adapter } = makeLocalAdapter({}, { production });
      const { cookie } = adapter.clearSessionCookie({});
      expect(cookie.name).toBe("session_token");
      expect(cookie.domain).toBeNull();
      expect(cookie.maxAge).toBe(0);
    }
  });

  it("SES-13: local session.create writes token_hash and leaves token null", async () => {
    const { adapter, local } = makeLocalAdapter({ users: [USER] });

    const result = await adapter.session.create({ userId: USER_ID, program: "reading", executor: local.db });

    const [insert] = sessionInserts(local);
    expect(insert.values?.tokenHash).toBe(createHash("sha256").update(result.token).digest("hex"));
    expect(insert.values?.token ?? null).toBeNull();
  });

  it("SES-13: session.revokeAll deletes the sessions of one user on the executor", async () => {
    const some = makeLocalAdapter({ sessions: [{ id: "s1" }, { id: "s2" }] });
    const none = makeLocalAdapter({ sessions: [] });

    const revoked = await some.adapter.session.revokeAll({ userId: USER_ID, executor: some.local.db });
    const nothing = await none.adapter.session.revokeAll({ userId: USER_ID, executor: none.local.db });

    expect(revoked).toEqual({ revoked: 2 });
    expect(nothing).toEqual({ revoked: 0 });
    expect(some.local.state.writes).toEqual([
      expect.objectContaining({ op: "delete", table: "sessions", where: expect.objectContaining({ params: [USER_ID] }) }),
    ]);
  });

  it("SES-13: session.revokeAll with executor tx deletes on the transaction", async () => {
    const { adapter, local } = makeLocalAdapter({ sessions: [{ id: "s1" }] });

    await local.db.transaction(async (tx: any) => {
      await adapter.session.revokeAll({ userId: USER_ID, executor: tx });
    });

    // The delete sits on the transaction and none sits on the main handle.
    expect(local.state.writes).toEqual([]);
    expect(local.state.transactions).toHaveLength(1);
    expect(local.state.transactions[0].writes).toEqual([
      expect.objectContaining({ op: "delete", table: "sessions" }),
    ]);
    expect(local.state.committed).toHaveLength(1);
  });

  it("SES-13: credentials.hash returns an Argon2id hash and refuses an empty password", async () => {
    const { adapter, local } = makeLocalAdapter();

    const { hash: made } = await adapter.credentials.hash({ password: PASSWORD, executor: local.db });

    expect(made).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(PASSWORD, made)).toBe(true);
    await expect(adapter.credentials.hash({ password: "", executor: local.db })).rejects.toBeInstanceOf(Error);
    await expect(adapter.credentials.hash({ password: "", executor: local.db })).rejects.not.toBeInstanceOf(NotImplementedError);
  });

  it("SES-13: credentials.verify accepts a matching password and refuses a wrong one", async () => {
    const { adapter, local } = makeLocalAdapter();

    expect(await adapter.credentials.verify({ password: PASSWORD, hash, executor: local.db })).toEqual({ valid: true });
    expect(await adapter.credentials.verify({ password: "wrong-password-1", hash, executor: local.db })).toEqual({ valid: false });
  });

  it("SES-13: credentials.rehash migrates a bcrypt hash and keeps an Argon2id hash", async () => {
    const bcryptHash = await bcrypt.hash(PASSWORD, 4);
    const migrate = makeLocalAdapter();
    const keep = makeLocalAdapter();

    const migrated = await migrate.adapter.credentials.rehash({ userId: USER_ID, password: PASSWORD, storedHash: bcryptHash, executor: migrate.local.db });
    const kept = await keep.adapter.credentials.rehash({ userId: USER_ID, password: PASSWORD, storedHash: hash, executor: keep.local.db });

    expect(migrated).toEqual({ migrated: true });
    const update = migrate.local.allWrites().find((write) => write.op === "update" && write.table === "accounts");
    expect(update?.values?.password).toMatch(/^\$argon2id\$/);
    expect(kept).toEqual({ migrated: false });
    expect(keep.local.allWrites()).toEqual([]);
  });

  it("SES-13: credentials.adoptLegacy adopts a matching legacy hash and skips a credential that has a password", async () => {
    const adopt = makeLocalAdapter({}, {});
    // The credential row already holds a password: the upsert returns no row (`setWhere: isNull`).
    const skip = makeLocalAdapter({}, { insertReturning: { accounts: [] } });

    const adopted = await adopt.adapter.credentials.adoptLegacy({ userId: USER_ID, password: PASSWORD, legacyHash: hash, executor: adopt.local.db });
    const skipped = await skip.adapter.credentials.adoptLegacy({ userId: USER_ID, password: PASSWORD, legacyHash: hash, executor: skip.local.db });
    const wrong = await adopt.adapter.credentials.adoptLegacy({ userId: USER_ID, password: "wrong-password-1", legacyHash: hash, executor: adopt.local.db });

    expect(adopted).toEqual({ adopted: true });
    expect(adopt.local.allWrites().some((write) => write.table === "users" && write.op === "update")).toBe(true);
    expect(skipped).toEqual({ adopted: false });
    expect(skip.local.allWrites().some((write) => write.table === "users")).toBe(false);
    expect(wrong).toEqual({ adopted: false });
  });

  it("SES-13: credentials.dummyHash returns a cached Argon2id hash", async () => {
    const { adapter, local } = makeLocalAdapter();

    const first = await adapter.credentials.dummyHash({ executor: local.db });
    const second = await adapter.credentials.dummyHash({ executor: local.db });

    expect(first.hash).toMatch(/^\$argon2id\$/);
    expect(second.hash).toBe(first.hash);
  });

  it("SES-13: credentials.dummyLookup returns the dummy row and null when absent", async () => {
    const present = makeLocalAdapter({ accounts: [credentialRow(hash)] });
    const absent = makeLocalAdapter({ accounts: [] });

    const found = await present.adapter.credentials.dummyLookup({ executor: present.local.db });
    const missing = await absent.adapter.credentials.dummyLookup({ executor: absent.local.db });

    expect(found.row).toMatchObject({ userId: USER_ID, providerId: "credential" });
    expect(missing).toEqual({ row: null });
  });

  it("SES-13: credentials.get returns the credential row and null when absent", async () => {
    const present = makeLocalAdapter({ accounts: [credentialRow(hash, null)] });
    const absent = makeLocalAdapter({ accounts: [] });

    const row = await present.adapter.credentials.get({ userId: USER_ID, executor: present.local.db });
    const none = await absent.adapter.credentials.get({ userId: USER_ID, executor: absent.local.db });

    expect(row).toMatchObject({ id: `${USER_ID}_credential`, userId: USER_ID, providerId: "credential", password: hash, temporaryPasswordIssuedAt: null });
    expect(none).toBeNull();
  });

  it("SES-13: credentials.hasPassword is true for a password and false for null", async () => {
    const withPassword = makeLocalAdapter({ accounts: [{ password: hash }] });
    const withNull = makeLocalAdapter({ accounts: [{ password: null }] });

    expect(await withPassword.adapter.credentials.hasPassword({ email: "a@example.com", executor: withPassword.local.db })).toEqual({ hasPassword: true });
    expect(await withNull.adapter.credentials.hasPassword({ email: "a@example.com", executor: withNull.local.db })).toEqual({ hasPassword: false });
  });

  it("SES-13: credentials.create creates a user and credential in one transaction and refuses a duplicate username", async () => {
    const ok = makeLocalAdapter();
    const input = {
      username: " BlueTiger47 ",
      displayUsername: "BlueTiger47",
      name: "Student A1",
      password: PASSWORD,
      role: "STUDENT",
      schoolId: SCHOOL_ID,
      actorUserId: "admin-1",
      actorRole: "ADMIN",
    };

    const created = await ok.adapter.credentials.create({ ...input, executor: ok.local.db });

    expect(created).toMatchObject({ username: "bluetiger47", role: "STUDENT", schoolId: SCHOOL_ID });
    expect(ok.local.state.transactions).toHaveLength(1);
    expect(ok.local.state.committed.map((write) => write.table)).toEqual(["users", "accounts", "audit_events"]);

    const duplicate = makeLocalAdapter({}, { insertError: { users: { code: "23505", constraint: "users_username_unique" } } });
    const refusal = duplicate.adapter.credentials.create({ ...input, executor: duplicate.local.db });
    await expect(refusal).rejects.toBeInstanceOf(Error);
    await expect(refusal).rejects.not.toBeInstanceOf(NotImplementedError);
    expect(duplicate.local.allWrites()).toEqual([]);
  });

  it("SES-13: credentials.upsert inserts or updates the credential row on the executor", async () => {
    const { adapter, local } = makeLocalAdapter();

    await adapter.credentials.upsert({ userId: USER_ID, passwordHash: hash, executor: local.db });
    await adapter.credentials.upsert({ userId: USER_ID, passwordHash: otherHash, id: "custom-id", executor: local.db });

    const inserts = local.state.writes.filter((write) => write.table === "accounts" && write.op === "insert");
    expect(inserts.map((write) => write.values)).toEqual([
      expect.objectContaining({ id: `${USER_ID}_credential`, userId: USER_ID, providerId: "credential", password: hash }),
      expect.objectContaining({ id: "custom-id", userId: USER_ID, providerId: "credential", password: otherHash }),
    ]);
  });

  it("SES-13: credentials.replace updates the password row on the executor and returns void", async () => {
    const { adapter, local } = makeLocalAdapter({ accounts: [credentialRow(hash)] });

    const result = await adapter.credentials.replace({ userId: USER_ID, passwordHash: otherHash, executor: local.db });
    await adapter.credentials.replace({ userId: USER_ID, passwordHash: otherHash, providerId: "google", executor: local.db });

    expect(result).toBeUndefined();
    const updates = local.state.writes.filter((write) => write.table === "accounts" && write.op === "update");
    expect(updates).toHaveLength(2);
    expect(updates[0].values?.password).toBe(otherHash);
    expect(updates[0].where?.params).toEqual(expect.arrayContaining([USER_ID, "credential"]));
    expect(updates[1].where?.params).toEqual(expect.arrayContaining([USER_ID, "google"]));
  });

  it("SES-13: credentials.replaceAndRevoke replaces the password and revokes sessions in one transaction with executor tx", async () => {
    const onTx = makeLocalAdapter({ accounts: [credentialRow(hash)], sessions: [{ id: "s1" }] });

    await onTx.local.db.transaction(async (tx: any) => {
      await onTx.adapter.credentials.replaceAndRevoke({ userId: USER_ID, passwordHash: otherHash, executor: tx });
    });

    // Both writes sit on the caller transaction, and the adapter opens none of its own.
    expect(onTx.local.state.writes).toEqual([]);
    expect(onTx.local.state.transactions).toHaveLength(1);
    expect(onTx.local.state.transactions[0].writes.map((write) => `${write.op}:${write.table}`)).toEqual([
      "update:accounts",
      "delete:sessions",
    ]);

    // With the main handle as executor the adapter opens one transaction for both writes.
    const onDb = makeLocalAdapter({ accounts: [credentialRow(hash)], sessions: [{ id: "s1" }] });
    await onDb.adapter.credentials.replaceAndRevoke({ userId: USER_ID, passwordHash: otherHash, executor: onDb.local.db });
    expect(onDb.local.state.transactions).toHaveLength(1);
    expect(onDb.local.state.committed.map((write) => `${write.op}:${write.table}`)).toEqual([
      "update:accounts",
      "delete:sessions",
    ]);
  });

  describe("executor (D25)", () => {
    it("SES-9: local mode uses executor tx and a rollback keeps the write out", async () => {
      const { adapter, local } = makeLocalAdapter({ sessions: [{ id: "s1" }] });

      await expect(
        local.db.transaction(async (tx: any) => {
          await adapter.session.revokeAll({ userId: USER_ID, executor: tx });
          throw new Error("rollback");
        }),
      ).rejects.toThrow("rollback");

      // The main handle got no write. The transaction got the write, and the throw dropped it.
      expect(local.state.writes).toEqual([]);
      expect(local.state.transactions[0].writes).toHaveLength(1);
      expect(local.state.committed).toEqual([]);

      // The positive arm: the same call without a throw commits.
      await local.db.transaction(async (tx: any) => {
        await adapter.session.revokeAll({ userId: USER_ID, executor: tx });
      });
      expect(local.state.committed).toHaveLength(1);
    });

    it("SES-9: local credentials.upsert and session.revokeAll write on executor tx", async () => {
      const { adapter, local } = makeLocalAdapter({ sessions: [{ id: "s1" }] });

      await local.db.transaction(async (tx: any) => {
        await adapter.credentials.upsert({ userId: USER_ID, passwordHash: hash, executor: tx });
        await adapter.session.revokeAll({ userId: USER_ID, executor: tx });
      });

      expect(local.state.writes).toEqual([]);
      expect(local.state.transactions[0].writes.map((write) => `${write.op}:${write.table}`)).toEqual([
        "insert:accounts",
        "delete:sessions",
      ]);
    });

    it("SES-9: local login reads the local tables and never reads the DirectoryPort", async () => {
      const { adapter, local } = makeLocalAdapter({ users: [USER], accounts: [credentialRow(hash)], sessions: [] });

      const result = await adapter.login(localLogin(local));

      expect(result.token).toMatch(/^[0-9a-f]{64}$/);
      // Positive arm: the login reached the local tables. Every read names a local table.
      expect(local.state.reads.length).toBeGreaterThan(0);
      expect(new Set(local.state.reads)).toEqual(new Set(["users", "accounts", "sessions"]));
      expect(sessionInserts(local)).toHaveLength(1);
    });
  });

  describe("local login options (D34)", () => {
    it("SES-13: local login uses the legacy users.password hash only when legacyUsersPasswordFallback is true", async () => {
      const tables = { users: [{ ...USER, password: hash }], accounts: [], sessions: [] };
      const on = makeLocalAdapter(tables, { legacyUsersPasswordFallback: true });
      const off = makeLocalAdapter(tables, { legacyUsersPasswordFallback: false });

      const signedIn = await on.adapter.login(localLogin(on.local));
      await expect(off.adapter.login(localLogin(off.local))).rejects.toMatchObject({ statusCode: 401 });

      expect(signedIn.token).toMatch(/^[0-9a-f]{64}$/);
      // Adopted: the credential row is written and `users.password` is cleared.
      expect(on.local.allWrites().some((write) => write.table === "accounts" && write.op === "insert")).toBe(true);
      expect(on.local.allWrites().some((write) => write.table === "users" && write.op === "update")).toBe(true);
      // Refused: nothing adopted and no session.
      expect(off.local.allWrites()).toEqual([]);
    });

    it("SES-13: local login applies the student session policy only when studentSessionPolicy is true", async () => {
      const student = { users: [USER], accounts: [credentialRow(hash)], sessions: [] };
      const teacher = { users: [TEACHER], accounts: [credentialRow(hash, null, "user-2")], sessions: [] };
      const on = makeLocalAdapter(student, { studentSessionPolicy: true });
      const off = makeLocalAdapter(student, { studentSessionPolicy: false });
      const teacherOn = makeLocalAdapter(teacher, { studentSessionPolicy: true });
      const schoolDayEnd = new Date("2026-12-10T17:00:00+07:00");

      await on.adapter.login(localLogin(on.local));
      const offResult = await off.adapter.login(localLogin(off.local));
      const teacherResult = await teacherOn.adapter.login(localLogin(teacherOn.local, { username: "teacher1" }));

      // On: the student end, the 30 minute idle limit and the other-device rule.
      const [onInsert] = sessionInserts(on.local);
      expect(new Date(onInsert.values?.expiresAt as Date).getTime()).toBe(schoolDayEnd.getTime());
      expect(onInsert.values?.idleTimeoutSeconds).toBe(1800);
      expect(on.local.allWrites().some((write) => write.op === "delete" && write.table === "sessions")).toBe(true);
      // Off: a 7 day session, no idle limit, no other-device delete, and Max-Age 604800.
      const [offInsert] = sessionInserts(off.local);
      expect(new Date(offInsert.values?.expiresAt as Date).getTime()).toBe(NOW.getTime() + 7 * DAY);
      expect(offInsert.values?.idleTimeoutSeconds ?? null).toBeNull();
      expect(off.local.allWrites().some((write) => write.op === "delete")).toBe(false);
      expect(offResult.cookie.maxAge).toBe(604800);
      // A teacher keeps 7 days in both arms.
      const [teacherInsert] = sessionInserts(teacherOn.local);
      expect(new Date(teacherInsert.values?.expiresAt as Date).getTime()).toBe(NOW.getTime() + 7 * DAY);
      expect(teacherResult.cookie.maxAge).toBe(604800);
    });

    it("SES-13: local login refuses a temporary password with PASSWORD_CHANGE_REQUIRED only when temporaryPasswordChange is true", async () => {
      const tables = {
        users: [USER],
        accounts: [credentialRow(hash, new Date(NOW.getTime() - DAY))],
        sessions: [],
      };
      const on = makeLocalAdapter(tables, { temporaryPasswordChange: true });
      const off = makeLocalAdapter(tables, { temporaryPasswordChange: false });

      const refusal = await on.adapter.login(localLogin(on.local)).then(
        () => undefined,
        (error: any) => error,
      );
      const signedIn = await off.adapter.login(localLogin(off.local));

      expect(refusal).toMatchObject({ statusCode: 403, code: "PASSWORD_CHANGE_REQUIRED" });
      // The refusal writes no session and sets no cookie.
      expect(sessionInserts(on.local)).toEqual([]);
      expect(refusal.cookie).toBeUndefined();
      // The same password signs in when the option is off.
      expect(signedIn.token).toMatch(/^[0-9a-f]{64}$/);
      expect(sessionInserts(off.local)).toHaveLength(1);
    });
  });

  describe("local rate limit (D32)", () => {
    /** Builds the local limiter, then points the module store at a spy store. */
    function localLimiter() {
      const base = createInMemoryRateLimitStore();
      const deleted: string[] = [];
      const store: RateLimitStore = {
        get: (key) => base.get(key),
        set: (key, entry) => base.set(key, entry),
        delete: async (key) => {
          deleted.push(key);
          await base.delete(key);
        },
      };
      const limiter = createLoginRateLimit({ db: makeLocalDb().db, now: () => NOW });
      // `createLoginRateLimit` may configure its own store at build time. The test store comes after it.
      configureRateLimiter({ store });
      return { limiter, deleted };
    }

    it("CHAR: the legacy resetLimit clears the username bucket key (pass side of S-1)", async () => {
      const base = createInMemoryRateLimitStore();
      const deleted: string[] = [];
      configureRateLimiter({
        store: {
          get: (key) => base.get(key),
          set: (key, entry) => base.set(key, entry),
          delete: async (key) => {
            deleted.push(key);
          },
        },
      });
      await legacyRecordFailure("teacher1", "203.0.113.9");

      await legacyResetLimit("teacher1", "203.0.113.9");

      expect(deleted.sort()).toEqual(["ip:203.0.113.9", "username:teacher1"]);
    });

    it("SES-16: local createLoginRateLimit keeps resetLimit and clears both keys after a successful sign-in", async () => {
      const { limiter, deleted } = localLimiter();
      const keys = ["teacher1", "teacher@example.com"];
      for (const key of keys) {
        for (let i = 0; i < 5; i += 1) await limiter.recordFailure({ kind: "username", key });
        expect(await limiter.consume({ kind: "username", key })).toMatchObject({ allowed: false });
      }

      // The reset keeps the shape of today's `resetLimit(username, ip?)`: one username and an optional IP.
      for (const key of keys) await limiter.resetLimit({ username: key });

      for (const key of keys) {
        expect(await limiter.consume({ kind: "username", key })).toMatchObject({ allowed: true });
      }
      expect(deleted.sort()).toEqual(["username:teacher1", "username:teacher@example.com"]);
    });

    it("SES-16: a local refusal carries captchaRequired after the 4th failed sign-in", async () => {
      const { limiter } = localLimiter();
      const key = "teacher1";
      const states: Array<[number, boolean | undefined]> = [];
      for (let failures = 1; failures <= 5; failures += 1) {
        await limiter.recordFailure({ kind: "username", key });
        const check = await limiter.consume({ kind: "username", key });
        states.push([failures, check.captchaRequired]);
      }

      // Two failures: no captcha. Four failures: captcha required. Five failures: refusal with captcha.
      expect(states.find(([failures]) => failures === 2)?.[1]).toBeFalsy();
      expect(states.find(([failures]) => failures === 4)?.[1]).toBe(true);
      const refusal = await limiter.consume({ kind: "username", key });
      expect(refusal).toMatchObject({ allowed: false, captchaRequired: true });
      expect(refusal.retry_after_seconds).toBeGreaterThan(0);
    });
  });

  describe("local session delete (CHAR)", () => {
    it("CHAR: the legacy deleteSession deletes the row of the token hash (pass side of SES-6 local)", async () => {
      const local = makeLocalDb();

      await legacyDeleteSession(local.db as any, TOKEN);

      expect(local.allWrites()).toEqual([
        expect.objectContaining({ op: "delete", table: "sessions", where: expect.objectContaining({ params: [TOKEN_HASH] }) }),
      ]);
    });
  });
});

describe("mode directory", () => {
  it("SES-16: directory mode never calls resetLimit", async () => {
    const port = makePort();
    port.getRateLimit.mockResolvedValue(null);
    const limiter = createLoginRateLimit({ db: port, now: () => NOW });
    const resetLimit = vi.fn();
    const { adapter } = makeAdapter(port, { rateLimit: { ...limiter, resetLimit } as any });
    port.findLoginSubject.mockResolvedValue({
      person: { id: PERSON_ID, username: "bluetiger47", display_username: "BlueTiger47", name: "Student A1", email: null, image: null, email_verified: null, school_id: SCHOOL_ID, status: "active" },
      credentials: [{ provider: "credential", password_hash: hash, temporary_password_issued_at: null }],
    });
    port.resolveSignIn.mockResolvedValue({
      role: "STUDENT",
      schools: [{ school_id: SCHOOL_ID, version: 7 }],
      activeSchoolId: SCHOOL_ID,
      access: null,
    });

    await adapter.login({ username: "BlueTiger47", password: PASSWORD, program: "reading", ip: "203.0.113.9", userAgent: "vitest" });
    await expect(
      adapter.login({ username: "BlueTiger47", password: "wrong-password-1", program: "reading", ip: "203.0.113.9", userAgent: "vitest" }),
    ).rejects.toMatchObject({ statusCode: 401 });

    // The limiter of mode directory holds `consume` and `recordFailure` only, and no call resets a bucket.
    expect(Object.keys(limiter).sort()).toEqual(["consume", "recordFailure"]);
    expect(resetLimit).not.toHaveBeenCalled();
  });
});
