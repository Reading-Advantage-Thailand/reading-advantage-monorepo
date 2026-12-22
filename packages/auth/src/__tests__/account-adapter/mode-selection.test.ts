import { describe, expect, it } from "vitest";
import {
  AccountAdapterError,
  SESSION_COOKIE_NAMES,
  directoryPoolMax,
  resolveAccountStore,
  resolveSessionCookie,
} from "../../account-adapter/index.js";
import { makeAdapter, makeLocalAdapter, makePort } from "./fixtures/make-adapter.js";

/**
 * Mode selection and cookie names of the account adapter.
 * Rules: SES-1, SES-9 and SES-15 (cookie lifetime).
 */
describe("account store selection (SES-9)", () => {
  it("SES-9: the default account store is local when the setting is absent", () => {
    expect(resolveAccountStore({})).toBe("local");
  });

  it("SES-9: the setting local selects the local store", () => {
    expect(resolveAccountStore({ AUTH_ACCOUNT_STORE: "local" })).toBe("local");
  });

  it("SES-9: the setting directory selects the directory store", () => {
    expect(resolveAccountStore({ AUTH_ACCOUNT_STORE: "directory" })).toBe("directory");
  });

  it("SES-9: an unknown setting fails closed", () => {
    expect(() => resolveAccountStore({ AUTH_ACCOUNT_STORE: "shared" })).toThrow(AccountAdapterError);
    expect(() => resolveAccountStore({ AUTH_ACCOUNT_STORE: "" })).toThrow(AccountAdapterError);
  });

  it("SES-9: the directory pool is 2 for a learner process and 1 for a job process", () => {
    expect(directoryPoolMax("learner")).toBe(2);
    expect(directoryPoolMax("job")).toBe(1);
  });

  it("SES-9: local mode never reads the directory port", async () => {
    // FR-1: mode local builds from `{ db }` and gets no port at all. The positive arm:
    // the sign-out reached the local `sessions` table. S-2 in `surface.test.ts` proves
    // that a local build that is handed a port is refused.
    const { adapter, local } = makeLocalAdapter();

    await adapter.logout({ token: "raw-token-value", program: "reading", executor: local.db });

    const deletes = local.allWrites().filter((write) => write.op === "delete");
    expect(deletes.map((write) => write.table)).toEqual(["sessions"]);
  });
});

describe("session cookie (SES-1)", () => {
  it("SES-1: one constant holds both cookie names", () => {
    expect(SESSION_COOKIE_NAMES).toMatchObject({
      production: "__Secure-ra_session",
      development: "ra_session",
    });
  });

  it("SES-1: local mode keeps session_token and the cookie stays host-only", () => {
    const cookie = resolveSessionCookie("local", { production: false });
    expect(cookie.name).toBe("session_token");
    expect(cookie.domain).toBeNull();
    expect(cookie.path).toBe("/");
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.secure).not.toBe(true);
    expect(cookie.sameSite).toBe("Lax");
  });

  it("SES-1: local mode in production sets Secure and still stays host-only", () => {
    const cookie = resolveSessionCookie("local", { production: true });
    expect(cookie.name).toBe("session_token");
    expect(cookie.domain).toBeNull();
    expect(cookie.secure).toBe(true);
  });

  it("SES-1: directory mode in production sets __Secure-ra_session on the parent domain", () => {
    const cookie = resolveSessionCookie("directory", { production: true });
    expect(cookie.name).toBe("__Secure-ra_session");
    expect(cookie).toMatchObject({
      domain: ".reading-advantage.com",
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
    });
  });

  it("SES-1: directory mode outside production uses ra_session with no Domain and no Secure", () => {
    const cookie = resolveSessionCookie("directory", { production: false });
    expect(cookie.name).toBe("ra_session");
    expect(cookie.domain).toBeNull();
    expect(cookie.path).toBe("/");
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("Lax");
    expect(cookie.secure).not.toBe(true);
  });

  it("SES-1: a __Secure- name never goes out without a domain and the secure flag", () => {
    for (const production of [true, false]) {
      const cookie = resolveSessionCookie("directory", { production });
      if (cookie.name.startsWith("__Secure-")) {
        expect(cookie.domain, String(production)).not.toBeNull();
        expect(cookie.secure, String(production)).toBe(true);
      }
    }
  });
});

describe("cookie lifetime (SES-15)", () => {
  it("SES-15: a sign-out sends Max-Age=0 with the same Domain and Path", async () => {
    const { adapter } = makeAdapter(makePort());

    const result = await adapter.logout({ token: "raw-token-value", program: "reading" });

    expect(result.cookie).toMatchObject({
      maxAge: 0,
      domain: ".reading-advantage.com",
      path: "/",
    });
  });
});
