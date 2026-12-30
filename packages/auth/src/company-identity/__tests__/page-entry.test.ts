import { describe, expect, it, vi } from "vitest";

import {
  companyPageEntryCookies,
  companySignedInCookies,
  companySignedOutCookie,
  resolveCompanyPageEntry,
  type CompanyApplicationSessionState,
} from "../page-entry.js";

const SESSION = "ra_sales_session";
const { signedIn, signedOut } = companyPageEntryCookies("sales");

function pageRequest(
  path: string,
  options: { cookie?: string; headers?: Record<string, string>; method?: string } = {},
): Request {
  return new Request(`https://sales.reading-advantage.com${path}`, {
    method: options.method ?? "GET",
    headers: {
      accept: "text/html,application/xhtml+xml",
      "sec-fetch-dest": "document",
      ...(options.cookie ? { cookie: options.cookie } : {}),
      ...options.headers,
    },
  });
}

async function entry(request: Request, state: CompanyApplicationSessionState | Error = "live") {
  const checkSession = vi.fn(async () => {
    if (state instanceof Error) throw state;
    return state;
  });
  const result = await resolveCompanyPageEntry({
    applicationKey: "sales",
    sessionCookieName: SESSION,
    request,
    checkSession,
  });
  return { ...result, checkSession };
}

describe("company page entry", () => {
  it("sends a person with no app session straight to sign-in", async () => {
    const result = await entry(pageRequest("/th/lesson/1"));
    expect(result.kind).toBe("sign-in");
    expect(result.checkSession).not.toHaveBeenCalled();
    expect(result.setCookies).toEqual([]);
  });

  it("opens the app for a live session and drops the sign-in markers", async () => {
    const result = await entry(
      pageRequest("/", { cookie: `${SESSION}=token; ${signedOut}=1; ${signedIn}=1` }),
    );
    expect(result.kind).toBe("signed-in");
    expect(result.setCookies.join("\n")).toContain(`${signedOut}=;`);
    expect(result.setCookies.join("\n")).toContain(`${signedIn}=;`);
  });

  it("drops an old session cookie and signs in again", async () => {
    const result = await entry(pageRequest("/", { cookie: `${SESSION}=old` }), "ended");
    expect(result.kind).toBe("sign-in");
    expect(result.setCookies.join("\n")).toContain(`${SESSION}=;`);
  });

  it("reports a person without a role and does not sign in again", async () => {
    const result = await entry(pageRequest("/", { cookie: `${SESSION}=token` }), "no-role");
    expect(result.kind).toBe("no-access");
  });

  it("does not sign in again after sign-out", async () => {
    const result = await entry(pageRequest("/", { cookie: `${signedOut}=1` }));
    expect(result.kind).toBe("show-page");
  });

  it("stops when a sign-in that just finished gave no usable session", async () => {
    const missing = await entry(pageRequest("/", { cookie: `${signedIn}=1` }));
    expect(missing.kind).toBe("show-page");
    const ended = await entry(pageRequest("/", { cookie: `${SESSION}=t; ${signedIn}=1` }), "ended");
    expect(ended.kind).toBe("show-page");
  });

  it("shows the page that explains a failed sign-in, so cookies-off cannot loop", async () => {
    for (const path of ["/?error=sso", "/login?error=forbidden&returnTo=%2F"]) {
      expect((await entry(pageRequest(path))).kind).toBe("show-page");
    }
  });

  it("does not redirect and keeps the cookie when Accounts does not answer", async () => {
    const result = await entry(
      pageRequest("/", { cookie: `${SESSION}=token` }),
      new Error("COMPANY_OIDC_INTROSPECTION_FAILED"),
    );
    expect(result.kind).toBe("show-page");
    expect(result.setCookies).toEqual([]);
  });

  it("leaves background requests to the application", async () => {
    const requests = [
      pageRequest("/", { headers: { "sec-fetch-dest": "empty" } }),
      pageRequest("/", { method: "POST" }),
      // A release check asks for HTML, but it is not a browser.
      new Request("https://sales.reading-advantage.com/", { headers: { accept: "text/html" } }),
    ];
    for (const request of requests) {
      expect((await entry(request)).kind).toBe("not-a-page");
    }
  });

  it("marks sign-out for as long as an Accounts session can live", () => {
    expect(companySignedOutCookie("sales")).toContain("Max-Age=604800");
    expect(companySignedOutCookie("sales")).toContain("HttpOnly");
    expect(companySignedInCookies("sales").join("\n")).toContain(`${signedIn}=1;`);
    expect(companySignedInCookies("sales").join("\n")).toContain(`${signedOut}=;`);
  });
});
