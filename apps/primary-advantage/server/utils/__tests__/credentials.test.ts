import { describe, it, expect, vi } from "vitest";
import bcrypt from "bcryptjs";
import { accounts } from "@reading-advantage/db/schema";
import {
  hashNewPassword,
  generateRandomPasswordHash,
  upsertCredentialAccount,
  revokeSessionsInTx,
} from "../credentials";

// Phase 4, spec 6.1 credentials.ts:76: the revocation runs through adapter.session.revokeAll with executor tx.
const adapterMock = vi.hoisted(() => ({ session: { revokeAll: vi.fn().mockResolvedValue({ revoked: 1 }) } }));
vi.mock("@reading-advantage/auth/account-adapter", async () => {
  const actual = await vi.importActual<typeof import("@reading-advantage/auth/account-adapter")>("@reading-advantage/auth/account-adapter");
  return { ...actual, createAccountAdapter: () => adapterMock };
});

vi.setConfig({ testTimeout: 20000 });

describe("hashNewPassword", () => {
  it("returns an argon2id hash", async () => {
    const hash = await hashNewPassword("Secret42!");
    expect(hash.startsWith("$argon2id$")).toBe(true);
  });
});

describe("generateRandomPasswordHash", () => {
  it("returns an argon2id hash and differs on each call", async () => {
    const a = await generateRandomPasswordHash();
    const b = await generateRandomPasswordHash();
    expect(a.startsWith("$argon2id$")).toBe(true);
    expect(a).not.toBe(b);
  });
});

describe("upsertCredentialAccount", () => {
  it("upserts the credential account row for the user", async () => {
    const onConflictDoUpdate = vi.fn().mockResolvedValue(undefined);
    const values = vi.fn(() => ({ onConflictDoUpdate }));
    const insert = vi.fn(() => ({ values }));

    await upsertCredentialAccount({ insert } as never, "user-1", "$argon2id$x");

    expect(insert).toHaveBeenCalledWith(accounts);
    expect(values).toHaveBeenCalledWith({
      id: "user-1_credential",
      userId: "user-1",
      providerId: "credential",
      password: "$argon2id$x",
    });
    const conflict = (onConflictDoUpdate.mock.calls[0] as unknown[])[0] as {
      target: unknown[];
      set: { password: string };
    };
    expect(conflict.target).toEqual([accounts.userId, accounts.providerId]);
    expect(conflict.set.password).toBe("$argon2id$x");
  });
});

describe("legacy bcrypt compatibility", () => {
  it("bcrypt hashes from the legacy build still verify through the shared verifier", async () => {
    const { verifyPassword } = await import("@reading-advantage/auth");
    const legacy = bcrypt.hashSync("OldPass1!", 10);
    expect(await verifyPassword("OldPass1!", legacy)).toBe(true);
    expect(await verifyPassword("wrong", legacy)).toBe(false);
  });
});

describe("6.1 credentials.ts:76 revokeSessionsInTx revokes through adapter.session.revokeAll with executor tx", () => {
  it("calls adapter.session.revokeAll with the user id and the transaction as executor, and deletes no row itself", async () => {
    adapterMock.session.revokeAll.mockClear();
    const where = vi.fn().mockResolvedValue(undefined);
    const tx = { delete: vi.fn(() => ({ where })) };
    await revokeSessionsInTx(tx as never, "user-1");
    expect(adapterMock.session.revokeAll).toHaveBeenCalledTimes(1);
    expect(adapterMock.session.revokeAll).toHaveBeenCalledWith({ userId: "user-1", executor: tx });
    expect(tx.delete).not.toHaveBeenCalled();
  });

  it("passes a failed revocation to the caller, so the surrounding transaction rolls back", async () => {
    adapterMock.session.revokeAll.mockRejectedValueOnce(new Error("revoke failed"));
    const tx = { delete: vi.fn(() => ({ where: vi.fn().mockResolvedValue(undefined) })) };
    await expect(revokeSessionsInTx(tx as never, "user-1")).rejects.toThrow("revoke failed");
  });
});
