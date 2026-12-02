import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("@reading-advantage/db", () => ({ accounts: {}, users: {} }));

import {
  createGoogleAuthorization,
  googleAccountId,
  googleRedirectUri,
  isMatchingOAuthState,
} from "../google-oauth.js";

const config = {
  clientId: "client-id-test",
  clientSecret: "secret-test-value",
  redirectUri: "https://reading-advantage.com/api/auth/callback/google",
};

describe("google-oauth helpers", () => {
  it("builds the legacy callback URI from the base URL", () => {
    expect(googleRedirectUri("https://reading-advantage.com/")).toBe(config.redirectUri);
  });

  it("builds an S256 PKCE authorization URL without the client secret", () => {
    const auth = createGoogleAuthorization(config);
    const url = new URL(auth.url);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBe(
      createHash("sha256").update(auth.codeVerifier).digest("base64url"),
    );
    expect(url.searchParams.get("state")).toBe(auth.state);
    expect(url.searchParams.get("redirect_uri")).toBe(config.redirectUri);
    expect(auth.url).not.toContain(config.clientSecret);
  });

  it("uses a new state and verifier for each request", () => {
    const a = createGoogleAuthorization(config);
    const b = createGoogleAuthorization(config);
    expect(a.state).not.toBe(b.state);
    expect(a.codeVerifier).not.toBe(b.codeVerifier);
  });

  it("accepts only an equal, present state", () => {
    expect(isMatchingOAuthState("abc", "abc")).toBe(true);
    expect(isMatchingOAuthState("abc", "abd")).toBe(false);
    expect(isMatchingOAuthState("abc", "abcd")).toBe(false);
    expect(isMatchingOAuthState(null, "abc")).toBe(false);
    expect(isMatchingOAuthState("abc", undefined)).toBe(false);
    expect(isMatchingOAuthState("", "")).toBe(false);
  });

  it("keeps the Google subject in the account id", () => {
    expect(googleAccountId("123")).toBe("google_123");
  });
});
