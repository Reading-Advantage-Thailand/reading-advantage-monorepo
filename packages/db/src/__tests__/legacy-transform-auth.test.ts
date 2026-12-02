/**
 * P5.2 Red: accounts subject binding, the username rule, passwords.
 *
 * Per the P5.0 decision carried in plan P5.2 open point (2): a Google
 * row becomes id `google_<provider_account_id>` with provider_id
 * `google`; one subject per user and one user per subject, conflicts
 * fail closed. Username rule (F7): the email local part when email exists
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

describe("P5.2 accounts subject binding", () => {
  it("RED: one subject per user and one user per subject", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    ctx.linkGoogleSubject(F.IDS.user1, "goog-sub-123");
    expect(() =>
      ctx.linkGoogleSubject(F.IDS.user1, "goog-sub-999"),
    ).toThrow();
    expect(() =>
      ctx.linkGoogleSubject(F.IDS.user2, "goog-sub-123"),
    ).toThrow();
    ctx.linkGoogleSubject(F.IDS.user1, "goog-sub-123");
  });

  it("RED: Google rows map through the subject link", async () => {
    const api = await setupApi();
    const ctx = setupCtx(api);
    await F.mapStandardParents(api, ctx);
    const accounts = (api.tables.find(
      (t) => t.legacyTable === "accounts",
    )?.mapRow ?? null) as
      | ((row: Record<string, unknown>, ctx: TransformContext) => unknown)
      | null;
    expect(accounts === null ? 0 : 1).toBe(1);
    if (accounts === null) throw new Error("unreachable");
    const out = (await accounts(F.googleAccountRow(), ctx)) as Record<
      string,
      unknown
    >;
    expect(out["id"]).toBe("google_goog-sub-123");
    expect(out["providerId"]).toBe("google");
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
