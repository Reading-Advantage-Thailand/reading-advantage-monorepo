import { describe, expect, it } from "vitest";
import {
  AccountAdapterError,
  directoryPoolMax,
  resolveAccountStore,
  resolveSessionCookie,
} from "../../account-adapter/index.js";

/**
 * Mode selection and cookie names of the account adapter.
 * Rules: SES-1 and SES-9. The adapter module is missing until track 2.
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
});

describe("session cookie (SES-1)", () => {
  it("SES-1: local mode keeps session_token and the cookie stays host-only", () => {
    const cookie = resolveSessionCookie("local", { production: false });
    expect(cookie.name).toBe("session_token");
    expect(cookie.options.domain).toBeUndefined();
    expect(cookie.options.path).toBe("/");
    expect(cookie.options.httpOnly).toBe(true);
    expect(cookie.options.secure).not.toBe(true);
  });

  it("SES-1: local mode in production sets Secure and still stays host-only", () => {
    const cookie = resolveSessionCookie("local", { production: true });
    expect(cookie.name).toBe("session_token");
    expect(cookie.options.domain).toBeUndefined();
    expect(cookie.options.secure).toBe(true);
  });

  it("SES-1: directory mode in production sets __Secure-ra_session on the parent domain", () => {
    const cookie = resolveSessionCookie("directory", { production: true });
    expect(cookie.name).toBe("__Secure-ra_session");
    expect(cookie.options).toMatchObject({
      domain: ".reading-advantage.com",
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "lax",
    });
  });

  it("SES-1: directory mode outside production uses ra_session with no Domain and no Secure", () => {
    const cookie = resolveSessionCookie("directory", { production: false });
    expect(cookie.name).toBe("ra_session");
    expect(cookie.options.domain).toBeUndefined();
    expect(cookie.options.path).toBe("/");
    expect(cookie.options.httpOnly).toBe(true);
    expect(cookie.options.sameSite).toBe("lax");
    expect(cookie.options.secure).not.toBe(true);
  });
});
