// @vitest-environment node
/**
 * Ordinary response caching of the accounting session API.
 *
 * `app/api/auth/session/route.ts` answers every session outcome with
 * `Cache-Control: no-store, private`, so a browser or proxy never caches a
 * session answer. The ordinary case covers the signed-out request (401); the
 * boundary case covers the signed-in but role-denied request (403). Both reuse
 * the app's company-OIDC IdP double, the same as the session route tests.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { GET } from "@/app/api/auth/session/route";
import {
  installIdpFetchDouble,
  PUBLIC_ORIGIN,
  SESSION_COOKIE,
  setCompanyAuthEnv,
  testIdentity,
  uninstallIdpFetchDouble,
  type IdpDouble,
} from "@/app/lib/__tests__/company-oidc-idp-double";

const SESSION_TOKEN = "accounting-cache-guard-token";
const ACTIVE_EXPIRY = "2030-01-01T00:00:00.000Z";

function sessionRequest(withCookie: boolean): Request {
  return new Request(`${PUBLIC_ORIGIN}/api/auth/session`, {
    headers: withCookie ? { cookie: `${SESSION_COOKIE}=${SESSION_TOKEN}` } : undefined,
  });
}

describe("accounting session response caching", () => {
  let idp: IdpDouble;

  beforeAll(() => {
    setCompanyAuthEnv();
    idp = installIdpFetchDouble();
  });

  beforeEach(() => {
    idp.setIntrospection({ active: false });
  });

  afterAll(() => {
    uninstallIdpFetchDouble();
  });

  it("unauthenticated session request answers 401 with a private no-store cache header (ordinary)", async () => {
    const response = await GET(sessionRequest(false));

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("no-store, private");
  });

  it("denied SSO identity answers 403 with a private no-store cache header (ordinary boundary)", async () => {
    idp.setIntrospection({
      active: true,
      identity: testIdentity(["MEMBER"]),
      expiresAt: ACTIVE_EXPIRY,
    });

    const response = await GET(sessionRequest(true));

    expect(response.status).toBe(403);
    expect(response.headers.get("Cache-Control")).toBe("no-store, private");
  });
});
