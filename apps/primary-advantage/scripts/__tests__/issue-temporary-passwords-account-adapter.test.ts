// @vitest-environment node
/**
 * Phase 4, spec 6.1 `scripts/issue-temporary-passwords.ts:120`: the session revocation of the script
 * runs through `adapter.session.revokeAll` with `executor: tx`, once for each user, in the one transaction.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";

const adapterMock = vi.hoisted(() => ({ session: { revokeAll: vi.fn().mockResolvedValue({ revoked: 1 }) } }));
const staff = vi.hoisted(() => [
  { id: "t1", username: "kru1", name: "Kru One", role: "TEACHER", school: "School A", pendingSince: null },
  { id: "t2", username: "kru2", name: "Kru Two", role: "TEACHER", school: "School A", pendingSince: null },
]);
const state = vi.hoisted(() => ({ inTx: false, tx: undefined as unknown, txDeleteCalls: 0, revokeCalls: [] as { userId: string; executor: unknown; inTx: boolean }[] }));

vi.mock("@reading-advantage/auth", () => ({ hashPassword: vi.fn(async () => "$argon2id$stub") }));
vi.mock("@reading-advantage/auth/account-adapter", () => ({ createAccountAdapter: () => adapterMock }));
vi.mock("@reading-advantage/db", () => {
  const select = () => ({
    from: () => ({ leftJoin: () => ({ leftJoin: () => ({ where: () => ({ orderBy: async () => staff }) }) }) }),
  });
  const tx = {
    insert: () => ({ values: () => ({ onConflictDoUpdate: async () => undefined }) }),
    delete: () => {
      state.txDeleteCalls += 1;
      return { where: async () => undefined };
    },
  };
  state.tx = tx;
  const db = {
    select,
    transaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
      state.inTx = true;
      try {
        return await fn(tx);
      } finally {
        state.inTx = false;
      }
    },
  };
  return { db };
});

const dir = mkdtempSync(path.join(tmpdir(), "issue-temp-pw-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("6.1 issue-temporary-passwords.ts:120 revokes through adapter.session.revokeAll with executor tx", () => {
  it("calls revokeAll once for each issued user on the transaction handle and deletes no session row itself", async () => {
    adapterMock.session.revokeAll.mockImplementation(async (request: { userId: string; executor: unknown }) => {
      state.revokeCalls.push({ userId: request.userId, executor: request.executor, inTx: state.inTx });
      return { revoked: 1 };
    });
    const out = path.join(dir, "handout.csv");
    process.env.DATABASE_URL = "postgres://user:pw@localhost:5432/test";
    process.argv = ["node", "issue-temporary-passwords.ts", "--apply", "--out", out];
    const exited = new Promise<number>((resolve) => {
      vi.spyOn(process, "exit").mockImplementation(((code?: number) => {
        resolve(code ?? 0);
        return undefined as never;
      }) as never);
    });
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    await import("../issue-temporary-passwords");
    expect(await exited).toBe(0);

    expect(readFileSync(out, "utf8")).toContain("kru1");
    expect(state.revokeCalls.map((call) => call.userId).sort()).toEqual(["t1", "t2"]);
    for (const call of state.revokeCalls) {
      expect(call.inTx).toBe(true);
      expect(call.executor).toBe(state.tx);
    }
    expect(state.txDeleteCalls).toBe(0);
  });
});
