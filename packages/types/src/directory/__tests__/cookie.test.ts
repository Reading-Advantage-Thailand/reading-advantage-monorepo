import { describe, expect, it } from "vitest";
import {
  DIRECTORY_COOKIE_DOMAIN,
  DIRECTORY_COOKIE_NAME_NON_PRODUCTION,
  DIRECTORY_COOKIE_NAME_PRODUCTION,
  directorySessionCookieOptions,
  directorySessionCookieSchema,
} from "../cookie.js";

describe("directory session cookie (SES-1)", () => {
  it("accepts the production cookie", () => {
    const result = directorySessionCookieSchema.safeParse(
      directorySessionCookieOptions(true),
    );
    expect(result.success).toBe(true);
  });

  it("accepts the cookie outside production", () => {
    const result = directorySessionCookieSchema.safeParse(
      directorySessionCookieOptions(false),
    );
    expect(result.success).toBe(true);
  });

  it("names the production cookie with the secure prefix", () => {
    const cookie = directorySessionCookieOptions(true);
    expect(cookie.name).toBe(DIRECTORY_COOKIE_NAME_PRODUCTION);
    expect(cookie.name).toBe("__Secure-ra_session");
    expect(cookie.domain).toBe(DIRECTORY_COOKIE_DOMAIN);
    expect(cookie.secure).toBe(true);
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("Lax");
    expect(cookie.path).toBe("/");
  });

  it("keeps the cookie outside production host-only", () => {
    const cookie = directorySessionCookieOptions(false);
    expect(cookie.name).toBe(DIRECTORY_COOKIE_NAME_NON_PRODUCTION);
    expect(cookie.domain).toBeNull();
    expect(cookie.secure).toBe(false);
  });

  it("refuses a secure name without a domain", () => {
    const result = directorySessionCookieSchema.safeParse({
      name: DIRECTORY_COOKIE_NAME_PRODUCTION,
      domain: null,
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
    });
    expect(result.success).toBe(false);
  });

  it("refuses a secure name without the secure flag", () => {
    const result = directorySessionCookieSchema.safeParse({
      name: DIRECTORY_COOKIE_NAME_PRODUCTION,
      domain: DIRECTORY_COOKIE_DOMAIN,
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    });
    expect(result.success).toBe(false);
  });
});
