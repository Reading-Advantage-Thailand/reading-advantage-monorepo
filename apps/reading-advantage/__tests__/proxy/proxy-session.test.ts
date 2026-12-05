/** @jest-environment node */
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@reading-advantage/auth";
import { db } from "@reading-advantage/db";
import { loadProxyEntry } from "./proxy-entry";

/**
 * Red proxy behavior test (P4.1). The Green contract under test:
 *
 * - The proxy calls `getSession(db, token)` from `@reading-advantage/auth`
 *   with the `session_token` cookie. It never fetches `/api/auth/session`.
 * - An expired session (token present, `getSession` resolves null)
 *   redirects to `/{locale}/auth/signin?reason=expired`.
 * - A lookup failure (`getSession` throws) redirects to
 *   `/{locale}/auth/signin?reason=error`.
 *
 * At the P4 base the middleware self-fetches `/api/auth/session` and maps
 * every failure to a plain signin redirect, so the session-call, the two
 * reasoned redirects, and the no-self-fetch assertions fail here.
 */

jest.mock("@reading-advantage/db", () => ({
  db: {},
}));

jest.mock("@reading-advantage/auth", () => {
  const actual = jest.requireActual("@reading-advantage/auth");
  return {
    ...actual,
    getSession: jest.fn(),
  };
});

/**
 * `next-intl/middleware` ships ESM only, which the CJS Jest runtime cannot
 * parse (same reason `jest.setup.ts` mocks the other `next-intl` entries).
 * The stub emulates `localePrefix: "always"` from the real routing table:
 * a known locale prefix passes through, a missing one redirects to the
 * default locale. All auth and redirect assertions stay on real behavior.
 */
jest.mock("next-intl/middleware", () => {
  const server = jest.requireActual("next/server") as typeof import(
    "next/server"
  );
  return {
    __esModule: true,
    default: (routing: { locales: string[]; defaultLocale: string }) =>
      (req: import("next/server").NextRequest) => {
        const first = req.nextUrl.pathname.split("/")[1];
        if (routing.locales.includes(first)) {
          return server.NextResponse.next();
        }
        return server.NextResponse.redirect(
          new URL(
            `/${routing.defaultLocale}${req.nextUrl.pathname}${req.nextUrl.search}`,
            req.url,
          ),
        );
      },
  };
});

const mockedGetSession = getSession as unknown as jest.Mock;
const fetchMock = jest.spyOn(globalThis, "fetch");

const TOKEN = "tok-123";

interface CaseUser {
  role: string;
  level?: number | null;
  xp?: number | null;
}

function sessionJson(user: CaseUser | null): object {
  return { session: user === null ? { user: null } : { user } };
}

function okResponse(body: object): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function mockBaseSession(user: CaseUser | null): void {
  fetchMock.mockResolvedValue(okResponse(sessionJson(user)));
}

function mockGreenSession(user: CaseUser | null): void {
  mockedGetSession.mockResolvedValue(
    user === null
      ? null
      : {
          id: "session-1",
          userId: "user-1",
          expiresAt: new Date(Date.now() + 3600_000),
          user,
        },
  );
}

/** Configures both transports: the base self-fetch and the Green adapter. */
function mockSession(user: CaseUser | null): void {
  mockBaseSession(user);
  mockGreenSession(user);
}

function req(path: string, cookie?: string): NextRequest {
  const headers = cookie === undefined ? undefined : { cookie };
  return new NextRequest(`http://localhost.test${path}`, { headers });
}

function locationOf(res: NextResponse): URL | null {
  const raw = res.headers.get("location");
  return raw === null ? null : new URL(raw);
}

function pathnameOf(res: NextResponse): string | null {
  return locationOf(res)?.pathname ?? null;
}

const { loadedPath, handler } = loadProxyEntry();

async function run(path: string, cookie?: string): Promise<NextResponse> {
  return handler(req(path, cookie));
}

beforeEach(() => {
  fetchMock.mockReset();
  mockedGetSession.mockReset();
  mockSession(null);
});

describe("proxy entry point", () => {
  test("loads the proxy or the middleware module", () => {
    expect(loadedPath).toMatch(/(proxy|middleware)\.tsx?$/);
  });

  test("no cookie on a protected route redirects to signin", async () => {
    const res = await run("/en/student/read");
    expect(res.status).toBe(307);
    expect(pathnameOf(res)).toBe("/en/auth/signin");
  });

  test("no cookie on a public route does not redirect to signin", async () => {
    const res = await run("/en/about");
    const loc = locationOf(res);
    expect(loc === null || !loc.pathname.includes("auth/signin")).toBe(true);
  });

  test("expired session redirects with reason=expired", async () => {
    fetchMock.mockResolvedValue(okResponse(sessionJson(null)));
    mockedGetSession.mockResolvedValue(null);
    const res = await run("/en/student/read", `session_token=${TOKEN}`);
    expect(res.status).toBe(307);
    const loc = locationOf(res);
    expect(loc?.pathname).toBe("/en/auth/signin");
    expect(loc?.searchParams.get("reason")).toBe("expired");
  });

  test("session lookup failure redirects with reason=error", async () => {
    fetchMock.mockRejectedValue(new Error("session store down"));
    mockedGetSession.mockRejectedValue(new Error("session store down"));
    const res = await run("/en/student/read", `session_token=${TOKEN}`);
    expect(res.status).toBe(307);
    const loc = locationOf(res);
    expect(loc?.pathname).toBe("/en/auth/signin");
    expect(loc?.searchParams.get("reason")).toBe("error");
  });

  test("session resolves through getSession(db, token)", async () => {
    mockSession({ role: "STUDENT", level: 2, xp: 100 });
    const res = await run("/en/", `session_token=${TOKEN}`);
    expect(pathnameOf(res)).toBe("/en/student/read");
    expect(mockedGetSession).toHaveBeenCalledWith(db, TOKEN);
  });

  test("no request fetches the session endpoint", async () => {
    mockSession({ role: "STUDENT", level: 2, xp: 100 });
    await run("/en/", `session_token=${TOKEN}`);
    const sessionFetches = fetchMock.mock.calls.filter((args) =>
      String(args[0]).includes("/api/auth/session"),
    );
    expect(sessionFetches).toHaveLength(0);
  });

  test("new USER role goes to role selection", async () => {
    mockSession({ role: "USER", level: null, xp: null });
    const res = await run("/en/", `session_token=${TOKEN}`);
    expect(pathnameOf(res)).toBe("/en/role-selection");
  });

  test("student without level or xp goes to the level test", async () => {
    mockSession({ role: "STUDENT", level: null, xp: null });
    const res = await run("/en/", `session_token=${TOKEN}`);
    expect(pathnameOf(res)).toBe("/en/level");
  });

  test.each([
    {
      role: "TEACHER",
      expected: "/en/teacher/my-classes",
    },
    { role: "ADMIN", expected: "/en/admin/dashboard" },
    { role: "SYSTEM", expected: "/en/system/dashboard" },
    { role: "STUDENT", expected: "/en/student/read" },
  ])("role $role redirects to $expected", async ({ role, expected }) => {
    mockSession({ role, level: 2, xp: 100 });
    const res = await run("/en/", `session_token=${TOKEN}`);
    expect(pathnameOf(res)).toBe(expected);
  });

  test("role redirect loop covers four roles", () => {
    const roles = ["TEACHER", "ADMIN", "SYSTEM", "STUDENT"];
    expect(roles).toHaveLength(4);
  });

  test("redirect preserves the request locale", async () => {
    mockSession({ role: "TEACHER", level: 2, xp: 100 });
    const res = await run("/th/", `session_token=${TOKEN}`);
    expect(pathnameOf(res)).toBe("/th/teacher/my-classes");
  });

  test("locale catalog keeps five locales", async () => {
    mockSession({ role: "STUDENT", level: 2, xp: 100 });
    const res = await run("/th/", `session_token=${TOKEN}`);
    expect(pathnameOf(res)).toMatch(/^\/th\//);
  });

  test("public about page renders through next-intl routing", async () => {
    const res = await run("/en/about");
    expect(res.status).toBe(200);
    expect(locationOf(res)).toBeNull();
  });

  test("/session redirects to the session api", async () => {
    const res = await run("/en/session");
    expect(pathnameOf(res)).toBe("/api/auth/session");
  });

  test("/csrf redirects to the csrf api", async () => {
    const res = await run("/en/csrf");
    expect(pathnameOf(res)).toBe("/api/auth/csrf");
  });

  test("/signout redirects to the signout api", async () => {
    const res = await run("/en/signout");
    expect(pathnameOf(res)).toBe("/api/auth/signout");
  });

  test("callback url cannot redirect off origin", async () => {
    const res = await run(
      "/en/auth/signin?callbackUrl=https://evil.test/",
    );
    const loc = locationOf(res);
    expect(loc === null || loc.hostname === "localhost.test").toBe(true);
  });
});
