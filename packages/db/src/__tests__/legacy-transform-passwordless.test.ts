/**
 * P5.3 Red correction (Review A r3 F2): a null or absent mapped password
 * must fail the rerun check when the target retains a password, and a
 * retained non-identical credential without a verifier must fail.
 *
 * The runner skips password in the ordinary comparison and returns early
 * when the mapped password is not a string, so stale credential data
 * passes today. With no verifier the only safe answer for a differing
 * retained credential is rejection; byte comparison is never proof of a
 * password match.
 */
import { describe, expect, it } from "vitest";
import {
  expectTransformLoaded,
  fakeHashPassword,
  loadRunner,
  loadTransform,
  type LegacyRow,
  type TransformApi,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

interface FakeTarget {
  store: Record<string, LegacyRow[]>;
  writes: number;
  readTable: (name: string) => Promise<LegacyRow[]>;
  writeTable: (name: string, rows: LegacyRow[]) => Promise<void>;
}

function fakeTarget(seed: Record<string, LegacyRow[]> = {}): FakeTarget {
  const store: Record<string, LegacyRow[]> = Object.fromEntries(
    Object.entries(seed).map(([k, v]) => [k, v.map((row) => ({ ...row }))]),
  );
  const calls = { writes: 0 };
  return {
    store,
    get writes() {
      return calls.writes;
    },
    readTable: async (name: string) => [...(store[name] ?? [])],
    writeTable: async (name: string, rows: LegacyRow[]) => {
      calls.writes += 1;
      store[name] = [...(store[name] ?? []), ...rows];
    },
  };
}

function fakeSource(seed: Record<string, LegacyRow[]>): FakeTarget {
  return fakeTarget(seed);
}

function baseSource(password: string | null | undefined): Record<string, LegacyRow[]> {
  const user = F.userRow({ password });
  if (password === undefined) delete user["password"];
  return {
    schools: [F.schoolRow()],
    users: [user],
  };
}

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

async function runTransform(
  api: TransformApi,
  sourceRows: Record<string, LegacyRow[]>,
  target: FakeTarget,
): Promise<{ tablesWritten: string[] }> {
  const runner = await loadRunner();
  expect(runner === null ? 0 : 1).toBe(1);
  if (runner === null) throw new Error("unreachable");
  return runner.runLegacyReadingTransform({
    source: fakeSource(sourceRows),
    target,
    hashPassword: fakeHashPassword,
  });
}

describe("P5.3 F2 passwordless rerun", () => {
  it("RED: an existing users password with a null mapped password fails", async () => {
    const api = await setupApi();
    await runTransform(api, baseSource("P52-Plain-One!"), fakeTarget({}));
    const seeded = fakeTarget({});
    await runTransform(api, baseSource("P52-Plain-One!"), seeded);
    const users = seeded.store["users"] ?? [];
    expect(users.length).toBe(1);
    const target = fakeTarget({ users });
    await expect(
      runTransform(api, baseSource(null), target),
    ).rejects.toThrow();
    expect(target.writes).toBe(0);
  });

  it("RED: an existing users password with an absent mapped password fails", async () => {
    const api = await setupApi();
    await runTransform(api, baseSource("P52-Plain-One!"), fakeTarget({}));
    const seeded = fakeTarget({});
    await runTransform(api, baseSource("P52-Plain-One!"), seeded);
    const target = fakeTarget({ users: seeded.store["users"] ?? [] });
    const sourceRows = baseSource(undefined);
    await expect(runTransform(api, sourceRows, target)).rejects.toThrow();
    expect(target.writes).toBe(0);
  });

  it("RED: a retained non-identical credential without a verifier fails", async () => {
    const api = await setupApi();
    const seeded = fakeTarget({});
    await runTransform(api, baseSource("P52-Plain-One!"), seeded);
    const accounts = seeded.store["accounts"] ?? [];
    expect(accounts.length).toBe(1);
    const tampered = fakeTarget({
      users: seeded.store["users"] ?? [],
      accounts: accounts.map((row) => ({
        ...(row as Record<string, unknown>),
        password: "$argon2id$v=19$m=19456,t=2,p=1$other-salt$other-hash",
      })),
    });
    await expect(
      runTransform(api, baseSource("P52-Plain-One!"), tampered),
    ).rejects.toThrow();
    expect(tampered.writes).toBe(0);
  });

  it("RED: an unexpected credential row fails the rerun", async () => {
    const api = await setupApi();
    const seeded = fakeTarget({});
    await runTransform(api, baseSource("P52-Plain-One!"), seeded);
    expect((seeded.store["accounts"] ?? []).length).toBe(1);
    const target = fakeTarget({
      users: seeded.store["users"] ?? [],
      accounts: [
        {
          id: "intruder_credential",
          userId: F.IDS.user1,
          providerId: "credential",
          password: "stale-hash",
        },
      ],
    });
    await expect(
      runTransform(api, baseSource(null), target),
    ).rejects.toThrow();
  });
});
