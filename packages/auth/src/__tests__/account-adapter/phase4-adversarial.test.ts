/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NOW, makeLocalAdapter } from "./fixtures/make-adapter.js";

/**
 * Phase 4 adversarial rows of mode local (test-strategy 8.7).
 *
 * The rows hold the session edges that the call-site migration must keep:
 * the expiry and idle boundaries of a mode-local validate, the unknown,
 * empty and oversized token, the sign-out edges, the revoke-all rollback,
 * and the cookie header shapes that the seven `cookieStore.toString()`
 * readers feed into `adapter.readSessionCookie`. The database is the
 * package double of `make-local-db.ts`; no Postgres, no secret.
 */

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** The user row that a mode-local validate reads. */
const USER_ROW = {
  id: "user-1",
  username: "bluetiger47",
  name: "Student A1",
  role: "STUDENT",
  schoolId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  xp: 0,
  level: 1,
  cefrLevel: "A1",
};

/** The SHA-256 hex value of a text. */
function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** One scripted session row of the local database double. */
function sessionRow(overrides: Record<string, any> = {}): Record<string, any> {
  return {
    id: "ses-1",
    userId: "user-1",
    tokenHash: sha256("tok"),
    expiresAt: new Date(NOW.getTime() + 7 * DAY),
    idleTimeoutSeconds: null,
    lastSeenAt: null,
    createdAt: NOW,
    authStrength: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("mode local session edges (phase 4 adversarial, SES-15, SES-7)", () => {
  it("SES-15: a mode-local session whose expires_at equals the request instant is still valid", async () => {
    const { adapter, local } = makeLocalAdapter({
      users: [USER_ROW],
      sessions: [sessionRow({ expiresAt: NOW })],
    });

    const user = await adapter.getCurrentUser({ token: "tok", program: "reading", executor: local.db });

    expect(user?.id).toBe("user-1");
    expect(local.allWrites(), "no lazy delete and no touch at the exact instant").toEqual([]);
  });

  it("SES-15: the first mode-local request after expires_at refuses and deletes the row on the request executor", async () => {
    const { adapter, local } = makeLocalAdapter({
      users: [USER_ROW],
      sessions: [sessionRow({ expiresAt: new Date(NOW.getTime() - 1) })],
    });

    const user = await adapter.getCurrentUser({ token: "tok", program: "reading", executor: local.db });

    expect(user).toBeNull();
    expect(local.allWrites()).toEqual([
      expect.objectContaining({
        op: "delete",
        table: "sessions",
        where: expect.objectContaining({ params: ["ses-1"] }),
      }),
    ]);
  });

  it("SES-15: idle for exactly 30 minutes in mode local is still valid and writes the throttled last_seen_at", async () => {
    const { adapter, local } = makeLocalAdapter({
      users: [USER_ROW],
      sessions: [
        sessionRow({
          expiresAt: new Date(NOW.getTime() + DAY),
          idleTimeoutSeconds: 1800,
          lastSeenAt: new Date(NOW.getTime() - 30 * MINUTE),
        }),
      ],
    });

    const user = await adapter.getCurrentUser({ token: "tok", program: "reading", executor: local.db });

    expect(user?.id).toBe("user-1");
    const writes = local.allWrites();
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({ op: "update", table: "sessions" });
    expect((writes[0].values as { lastSeenAt: Date }).lastSeenAt.getTime()).toBe(NOW.getTime());
    expect((writes[0].where as { params: unknown[] }).params).toEqual(["ses-1"]);
  });

  it("SES-15: idle for 30 minutes and 1 second in mode local ends the session", async () => {
    const { adapter, local } = makeLocalAdapter({
      users: [USER_ROW],
      sessions: [
        sessionRow({
          expiresAt: new Date(NOW.getTime() + DAY),
          idleTimeoutSeconds: 1800,
          lastSeenAt: new Date(NOW.getTime() - 30 * MINUTE - 1000),
        }),
      ],
    });

    const user = await adapter.getCurrentUser({ token: "tok", program: "reading", executor: local.db });

    expect(user).toBeNull();
    expect(local.allWrites()).toEqual([
      expect.objectContaining({ op: "delete", table: "sessions", where: expect.objectContaining({ params: ["ses-1"] }) }),
    ]);
  });

  it("SES-7: a revoked or unknown token reads no user, writes nothing and touches no other table", async () => {
    const { adapter, local } = makeLocalAdapter({ users: [USER_ROW], sessions: [] });

    const user = await adapter.getCurrentUser({ token: "tok", program: "reading", executor: local.db });

    expect(user).toBeNull();
    expect(local.allWrites()).toEqual([]);
    expect(local.state.reads, "one session read and no user read").toEqual(["sessions"]);
  });

  it("SES-7: an empty token and an oversized token behave exactly like an unknown token", async () => {
    const { adapter, local } = makeLocalAdapter({ users: [USER_ROW], sessions: [] });

    const empty = await adapter.getCurrentUser({ token: "", program: "reading", executor: local.db });
    const oversized = await adapter.getCurrentUser({
      token: "x".repeat(10_000),
      program: "reading",
      executor: local.db,
    });

    expect(empty).toBeNull();
    expect(oversized).toBeNull();
    expect(local.allWrites()).toEqual([]);
    expect(local.state.reads).toEqual(["sessions", "sessions"]);
  });
});

describe("mode local sign-out edges (phase 4 adversarial, SES-6)", () => {
  it("SES-6: a second sign-out of the same token resolves, deletes by the same hash and touches nothing else", async () => {
    const { adapter, local } = makeLocalAdapter();
    const tokenHash = sha256("tok");

    const first = await adapter.logout({ token: "tok", program: "reading", executor: local.db });
    const second = await adapter.logout({ token: "tok", program: "reading", executor: local.db });

    expect(first.cookie).toMatchObject({ name: "session_token", value: null, maxAge: 0 });
    expect(second.cookie).toMatchObject({ name: "session_token", value: null, maxAge: 0 });
    expect(local.allWrites()).toHaveLength(2);
    for (const write of local.allWrites()) {
      expect(write).toEqual(
        expect.objectContaining({
          op: "delete",
          table: "sessions",
          where: expect.objectContaining({ params: [tokenHash] }),
        }),
      );
    }
    expect(local.state.reads, "a sign-out reads no table").toEqual([]);
  });

  it("SES-6: a sign-out with no cookie value, null or empty, clears the cookie and deletes no row", async () => {
    const { adapter, local } = makeLocalAdapter();

    const noCookie = await adapter.logout({ token: null, program: "reading", executor: local.db });
    const emptyCookie = await adapter.logout({ token: "", program: "reading", executor: local.db });

    expect(noCookie.cookie).toMatchObject({ name: "session_token", value: null, maxAge: 0 });
    expect(emptyCookie.cookie).toMatchObject({ name: "session_token", value: null, maxAge: 0 });
    expect(local.allWrites()).toEqual([]);
    expect(local.state.reads).toEqual([]);
  });
});

describe("mode local revoke-all edges (phase 4 adversarial, SES-6, D25)", () => {
  it("SES-6: a revoke-all inside a transaction that rolls back deletes no row anywhere", async () => {
    const { adapter, local } = makeLocalAdapter({
      users: [USER_ROW],
      sessions: [sessionRow(), sessionRow({ id: "ses-2" })],
    });

    await expect(
      local.db.transaction(async (tx: any) => {
        await adapter.session.revokeAll({ userId: "user-1", executor: tx });
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");

    expect(local.allWrites(), "the rolled-back transaction commits nothing").toEqual([]);
    expect(local.state.writes, "the main handle is untouched").toEqual([]);
    expect(local.state.transactions).toHaveLength(1);
    expect(
      local.state.transactions[0].writes.map((write: any) => write.op),
      "the delete ran on the transaction handle only",
    ).toEqual(["delete"]);
  });

  it("SES-6: a revoke-all inside a committed transaction deletes on the transaction handle only", async () => {
    const { adapter, local } = makeLocalAdapter({
      users: [USER_ROW],
      sessions: [sessionRow(), sessionRow({ id: "ses-2" })],
    });

    const result = await local.db.transaction(async (tx: any) =>
      adapter.session.revokeAll({ userId: "user-1", executor: tx }),
    );

    expect(result.revoked).toBe(2);
    expect(local.state.writes, "the main handle is untouched").toEqual([]);
    expect(local.allWrites()).toEqual([
      expect.objectContaining({
        op: "delete",
        table: "sessions",
        where: expect.objectContaining({ params: ["user-1"] }),
      }),
    ]);
  });
});

describe("mode local cookie header edges (phase 4 adversarial, FR-3)", () => {
  /** Reads one cookie value through the adapter. */
  function read(adapter: any, cookieHeader: string): string | null {
    return adapter.readSessionCookie({ cookieHeader }).value;
  }

  it("FR-3: a cookie whose name only contains the session name never wins", () => {
    const { adapter } = makeLocalAdapter();

    expect(read(adapter, "x_session_token=evil; session_token=good")).toBe("good");
    expect(read(adapter, "trap=session_token=evil; session_token=good")).toBe("good");
    expect(read(adapter, "other=a=b; stray; session_token=good; tail=x")).toBe("good");
    expect(read(adapter, "a=1; b=2; session_token=good; c=3")).toBe("good");
  });

  it("FR-3: a percent-encoded value stays raw and is never decoded into another token", () => {
    const { adapter } = makeLocalAdapter();

    expect(read(adapter, "session_token=%67%6F%6F%64")).toBe("%67%6F%6F%64");
    expect(read(adapter, "session_token=tok%3Dtok")).toBe("tok%3Dtok");
  });

  it("FR-3: an empty cookie value reads as the empty string and signs no one in", async () => {
    const { adapter, local } = makeLocalAdapter({ users: [USER_ROW], sessions: [] });

    const value = read(adapter, "session_token=");

    expect(value).toBe("");
    const user = await adapter.getCurrentUser({ token: value ?? "", program: "reading", executor: local.db });
    expect(user).toBeNull();
    expect(local.allWrites()).toEqual([]);
  });

  it("FR-3: the token value keeps an inner equals sign after the first separator", () => {
    const { adapter } = makeLocalAdapter();

    expect(read(adapter, "session_token=ab=cd")).toBe("ab=cd");
  });
});
