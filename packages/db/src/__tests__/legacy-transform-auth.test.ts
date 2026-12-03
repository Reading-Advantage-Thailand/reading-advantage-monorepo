/**
 * P5.2 Red: accounts subject binding, the username rule, passwords.
 *
 * P5.9 replaced the accounts subject binding. Daniel 2026-12-04: "No
 * advantage apps support Google. Reading Advantage is supposed to move to
 * the new Auth package which is only user/pass." A legacy Google account row
 * is dropped: no `google_<sub>` row, no subject link. Username rule (F7): the email local part when email exists
 * and is unique, else `user-<first-12-id-chars>`, mirrored
 * to displayUsername; a taken 12-char fallback grows a numeric suffix
 * (`-2`, `-3`); collision with an existing target name fails closed. Passwords: plain text
 * becomes Argon2id through the injected hasher, `$2` bcrypt is kept as
 * is, empty or null stays null, and no password value ever enters a
 * thrown message or a log line.
 */
import { describe, expect, it, vi } from "vitest";
import {
  expectTransformLoaded,
  fakeHashPassword,
  loadTransform,
  type TransformApi,
  type TransformContext,
} from "./legacy-transform-contract.js";
import * as F from "./legacy-transform-fixtures.js";

async function setupApi(): Promise<TransformApi> {
  const api = await loadTransform();
  expectTransformLoaded(api);
  return api;
}

function setupCtx(api: TransformApi): TransformContext {
  return api.createTransformContext({ hashPassword: fakeHashPassword });
}

describe("P5.9 legacy Google accounts are dropped", () => {
  async function accountsRows(
    api: TransformApi,
    ctx: TransformContext,
    row: Record<string, unknown>,
  ): Promise<unknown> {
    const table = api.tables.find((t) => t.legacyTable === "accounts");
    expect(table === undefined ? 0 : 1).toBe(1);
    if (table === undefined) throw new Error("unreachable");
    return table.mapRow(row, ctx);
  }

  it("RED: the context has no Google subject link", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api) as unknown as Record<string, unknown>;
    expect(`link_google_subject=${"linkGoogleSubject" in ctx ? 1 : 0}`).toBe("link_google_subject=0");
  });

  it("RED: a Google account row maps to no target row", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const out = await accountsRows(api, ctx, F.googleAccountRow());
    expect(out).toBe(null);
  });

  it("RED: two users that share one Google subject are both dropped, not refused", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const outcome = async (row: Record<string, unknown>): Promise<string> => {
      try {
        return (await accountsRows(api, ctx, row)) === null ? "dropped" : "mapped";
      } catch {
        return "refused";
      }
    };
    const first = await outcome(F.googleAccountRow());
    const second = await outcome(F.googleAccountRow({ id: "acc-g2", user_id: F.IDS.user2 }));
    expect(`first=${first} second=${second}`).toBe("first=dropped second=dropped");
  });

  it("GUARD: an unknown account provider still fails closed", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    await expect(
      accountsRows(api, ctx, F.googleAccountRow({ provider: "github" })),
    ).rejects.toThrow();
  });

  it("GUARD: a legacy credentials row still maps to a credential account", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const out = (await accountsRows(api, ctx, F.credentialAccountRow())) as Record<string, unknown>;
    expect(out["providerId"]).toBe("credential");
    expect(out["userId"]).toBe(F.IDS.user2);
  });
});

describe("P5.9 users with and without a credential", () => {
  function tableOf(api: TransformApi, name: string) {
    const table = api.tables.find((t) => t.legacyTable === name);
    expect(table === undefined ? 0 : 1).toBe(1);
    if (table === undefined) throw new Error("unreachable");
    return table;
  }

  it("RED: a Google-only user migrates with no password and no credential account", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const row = F.userRow({ id: "google-only-01", email: "gonly@example.com", password: null });
    const user = (await tableOf(api, "users").mapRow(row, ctx)) as Record<string, unknown>;
    expect(user["id"]).toBe("google-only-01");
    expect(user["password"] ?? null).toBe(null);
    const google = await tableOf(api, "accounts").mapRow(
      F.googleAccountRow({ id: "acc-go1", user_id: "google-only-01", provider_account_id: "goog-sub-go1" }),
      ctx,
    );
    const credential = await tableOf(api, "credential_accounts").mapRow(row, ctx);
    expect(`google=${google === null ? "none" : "row"} credential=${credential === null ? "none" : "row"}`).toBe(
      "google=none credential=none",
    );
  });

  it("RED: a mixed user keeps the credential and loses the Google row", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const row = F.userRow({ id: "mixed-user-01", email: "mixed@example.com", password: "P59-Mixed-Pass!" });
    const user = (await tableOf(api, "users").mapRow(row, ctx)) as Record<string, unknown>;
    expect((user["password"] as string).startsWith("$argon2id$")).toBe(true);
    const google = await tableOf(api, "accounts").mapRow(
      F.googleAccountRow({ id: "acc-mx1", user_id: "mixed-user-01", provider_account_id: "goog-sub-mx1" }),
      ctx,
    );
    expect(google).toBe(null);
    const credential = (await tableOf(api, "credential_accounts").mapRow(row, ctx)) as Record<string, unknown>;
    expect(credential["id"]).toBe("mixed-user-01_credential");
    expect(credential["providerId"]).toBe("credential");
    expect((credential["password"] as string).startsWith("$argon2id$")).toBe(true);
  });
});

describe("P5.2 username rule", () => {
  it("RED: email local part when unique, else user-<12-char-prefix>", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    const first = api.deriveUsername(
      { id: F.IDS.user1, email: "p52t1@example.com" },
      ctx,
    );
    expect(first.username).toBe("p52t1");
    expect(first.displayUsername).toBe("p52t1");
    const second = api.deriveUsername(
      { id: F.IDS.user2, email: "p52t1@other.org" },
      ctx,
    );
    expect(second.username).toBe("user-beta-user-02");
    expect(second.displayUsername).toBe("user-beta-user-02");
    const third = api.deriveUsername({ id: F.IDS.user3, email: null }, ctx);
    expect(third.username).toBe("user-gamma-user-0");
    expect(third.displayUsername).toBe("user-gamma-user-0");
  });

  it("RED: shared id prefixes get distinct longer fallbacks with a numeric suffix", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    const first = api.deriveUsername({ id: "shared-px-01", email: null }, ctx);
    expect(first.username).toBe("user-shared-px-01");
    const second = api.deriveUsername({ id: "shared-px-02", email: null }, ctx);
    expect(second.username).toBe("user-shared-px-02");
    expect(second.username === first.username ? 0 : 1).toBe(1);
    const clashA = api.deriveUsername({ id: "collision-aaaa-1", email: null }, ctx);
    expect(clashA.username).toBe("user-collision-aa");
    const clashB = api.deriveUsername({ id: "collision-aaaa-2", email: null }, ctx);
    expect(clashB.username).not.toBe(clashA.username);
    expect(clashB.username).toBe("user-collision-aa-2");
    const clashC = api.deriveUsername({ id: "collision-aaaa-3", email: null }, ctx);
    expect(clashC.username).toBe("user-collision-aa-3");
    const short = api.deriveUsername({ id: "u7", email: null }, ctx);
    expect(short.username).toBe("user-u7");
  });

  it("RED: a username collision fails closed", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    ctx.registerUsername("taken-name");
    expect(() =>
      api.deriveUsername({ id: "zzz-taken-00", email: "taken-name@x.com" }, ctx),
    ).toThrow();
    expect(() =>
      api.deriveUsername({ id: "zzz-taken-01", email: null }, ctx),
    ).not.toThrow();
  });
});

describe("P5.2 password transform", () => {
  it("RED: plain text becomes Argon2id, bcrypt is kept, empty stays null", async () => {
    const api = await setupApi();
    const hashed = await api.transformPassword("P52-Plain-One!", fakeHashPassword);
    expect(typeof hashed === "string" ? 1 : 0).toBe(1);
    expect((hashed as string).startsWith("$argon2id$")).toBe(true);
    const keptBcrypt = await api.transformPassword(
      "$2b$12$dJ/mrx77/7QX6GEU5kkoPuuCNoSDdZKkbX9X2e/eOAWfPLu2VO8eC",
      fakeHashPassword,
    );
    expect(keptBcrypt).toBe(
      "$2b$12$dJ/mrx77/7QX6GEU5kkoPuuCNoSDdZKkbX9X2e/eOAWfPLu2VO8eC",
    );
    const keptArgon = await api.transformPassword(
      "$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$hash",
      fakeHashPassword,
    );
    expect(keptArgon).toBe("$argon2id$v=19$m=19456,t=2,p=1$c2FsdA$hash");
    expect(await api.transformPassword(null, fakeHashPassword)).toBe(null);
    expect(await api.transformPassword("", fakeHashPassword)).toBe(null);
  });

  it("RED: no password value enters a thrown message or a log line", async () => {
    const api = await setupApi();
    const marker = "P52-NoLeak-Marker-7z!";
    const throwing = async (): Promise<string> => {
      throw new Error(`hash failed for input length ${marker.length}`);
    };
    const seen: string[] = [];
    const spies = [
      vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
        seen.push(args.map(String).join(" "));
      }),
      vi.spyOn(console, "warn").mockImplementation((...args: unknown[]) => {
        seen.push(args.map(String).join(" "));
      }),
      vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
        seen.push(args.map(String).join(" "));
      }),
    ];
    try {
      await expect(api.transformPassword(marker, throwing)).rejects.toThrow();
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
    const hits = seen.filter((line) => line.includes(marker));
    expect(`log_lines_checked=${seen.length} markers_found=${hits.length}`).toBe(
      `log_lines_checked=${seen.length} markers_found=0`,
    );
  });
});
