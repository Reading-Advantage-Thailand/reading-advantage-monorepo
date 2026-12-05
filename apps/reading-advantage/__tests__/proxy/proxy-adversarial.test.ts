/** @jest-environment node */
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@reading-advantage/auth";
import { loadProxyEntry } from "./proxy-entry";

/**
 * Adversarial regression guards for the proxy (P4 adversarial round r2).
 *
 * `proxy-session.test.ts` covers the session transport. These cases guard the
 * access boundary itself: which role reaches which route group, which
 * unauthenticated request is stopped, and where a redirect may point. Each
 * block names the proxy edit it exists to catch. A guard must fail when that
 * edit is applied to `proxy.ts`.
 *
 * - Role by route group, escalation forms: a role gains another role's group.
 * - Unauthenticated forms and skip-list intent: a public prefix widens, or the
 *   API/static skip-list widens to a protected path.
 * - Redirect location: a query value (`callbackUrl`) reaches the redirect.
 * - Session lookup and cookies: a token without a user counts as signed in.
 * - Concurrency: one request takes the role of another.
 *
 * Known gaps stay out on purpose (tech-debt): roles outside the five known
 * values, the `startsWith` prefix looseness, and the encoded-slash forms.
 *
 * `next-intl/middleware` ships ESM only and the Jest config does not
 * transform its dependencies, so the stub below stands in for it (the same
 * stub as `proxy-session.test.ts`). Every assertion here is on a response the
 * proxy builds itself, except the pass-through of a public page.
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
const ORIGIN = "http://localhost.test";
const LOCALES = ["en", "th", "cn", "tw", "vi"];

interface SessionUser {
  role: string;
  level: number | null;
  xp: number | null;
}

const SESSIONS: Record<string, SessionUser> = {
  "tok-student": { role: "STUDENT", level: 2, xp: 100 },
  "tok-teacher": { role: "TEACHER", level: 2, xp: 100 },
  "tok-admin": { role: "ADMIN", level: 2, xp: 100 },
  "tok-system": { role: "SYSTEM", level: 2, xp: 100 },
  "tok-user": { role: "USER", level: null, xp: null },
  "tok-student-lvl0": { role: "STUDENT", level: 0, xp: 0 },
};

type Role = "STUDENT" | "TEACHER" | "ADMIN" | "SYSTEM";

const GROUPS = [
  "/teacher/my-classes",
  "/student/read",
  "/admin/dashboard",
  "/system/dashboard",
  "/settings/user-profile",
  "/level",
];

const ALLOWED: Record<Role, string[]> = {
  STUDENT: ["/student/read", "/settings/user-profile", "/level"],
  TEACHER: [
    "/teacher/my-classes",
    "/student/read",
    "/settings/user-profile",
    "/level",
  ],
  ADMIN: [
    "/teacher/my-classes",
    "/student/read",
    "/admin/dashboard",
    "/settings/user-profile",
    "/level",
  ],
  SYSTEM: GROUPS,
};

const LANDING: Record<string, string> = {
  STUDENT: "/student/read",
  TEACHER: "/teacher/my-classes",
  ADMIN: "/admin/dashboard",
};

function sessionFor(token: string): object | null {
  const user = Object.prototype.hasOwnProperty.call(SESSIONS, token)
    ? SESSIONS[token]
    : undefined;
  return user
    ? {
        id: "session-1",
        userId: "user-1",
        expiresAt: new Date(Date.now() + 3600_000),
        user,
      }
    : null;
}

const COOKIE = (token: string): string => `session_token=${token}`;
const tokenOf = (role: Role): string => `tok-${role.toLowerCase()}`;

const { handler } = loadProxyEntry();

async function run(
  path: string,
  cookie?: string,
  headers: Record<string, string> = {},
): Promise<NextResponse> {
  const all = cookie === undefined ? headers : { ...headers, cookie };
  return handler(new NextRequest(`${ORIGIN}${path}`, { headers: all }));
}

/** Names a response: `pass`, or `redirect:<pathname+search>` on this origin. */
function summarize(res: NextResponse): string {
  const raw = res.headers.get("location");
  if (raw === null) {
    return res.status === 200 ? "pass" : `status:${res.status}`;
  }
  const url = new URL(raw);
  return url.origin === ORIGIN
    ? `redirect:${url.pathname}${url.search}`
    : `OFF-ORIGIN:${raw}`;
}

function onOrigin(res: NextResponse): boolean {
  const raw = res.headers.get("location");
  return raw === null || raw.startsWith(`${ORIGIN}/`);
}

beforeEach(() => {
  mockedGetSession.mockReset();
  mockedGetSession.mockImplementation(async (_db: unknown, token: string) =>
    sessionFor(token),
  );
});

describe("role by route group, all five locales", () => {
  const cases = (["STUDENT", "TEACHER", "ADMIN", "SYSTEM"] as Role[]).flatMap(
    (role) => LOCALES.map((locale) => [role, locale] as [Role, string]),
  );

  test.each(cases)("%s in %s reaches only its own groups", async (role, locale) => {
    for (const group of GROUPS) {
      const path = `/${locale}${group}`;
      const expected = ALLOWED[role].includes(group)
        ? "pass"
        : `redirect:/${locale}${LANDING[role]}`;
      const res = await run(path, COOKIE(tokenOf(role)));
      expect({ path, result: summarize(res) }).toEqual({
        path,
        result: expected,
      });
    }
  });

  test("USER role goes to role selection from every group", async () => {
    for (const group of GROUPS) {
      const res = await run(`/en${group}`, COOKIE("tok-user"));
      expect(summarize(res)).toBe("redirect:/en/role-selection");
    }
  });

  test("level 0 goes to the level test from every other group", async () => {
    for (const group of GROUPS.filter((g) => g !== "/level")) {
      const res = await run(`/en${group}`, COOKIE("tok-student-lvl0"));
      expect(summarize(res)).toBe("redirect:/en/level");
    }
  });
});

describe("escalation forms never pass a wrong group", () => {
  const WRONG: Record<string, string[]> = {
    STUDENT: ["teacher/my-classes", "admin/dashboard", "system/dashboard"],
    TEACHER: ["admin/dashboard", "system/dashboard"],
    ADMIN: ["system/dashboard"],
  };
  const OWN: Record<string, string[]> = {
    STUDENT: ["student", "settings", "level", "role-selection"],
    TEACHER: ["student", "teacher", "settings", "level", "role-selection"],
    ADMIN: ["student", "teacher", "admin", "settings", "level", "role-selection"],
  };

  /** Forms the URL parser resolves to the wrong group, plus spoofed locales. */
  function forms(target: string, via: string[]): string[] {
    const fixed = [
      `/en/${target}`,
      `/en/${target}/`,
      `/en//${target}`,
      `//en/${target}`,
      `/${target}`,
      `/EN/${target}`,
      `/en/${target.toUpperCase()}`,
      `/xx/${target}`,
    ];
    const traversal = via.flatMap((v) => [
      `/en/${v}/../${target}`,
      `/en/${v}/%2e%2e/${target}`,
      `/en/${v}/.%2E/${target}`,
    ]);
    return [...fixed, ...traversal];
  }

  test.each(["STUDENT", "TEACHER", "ADMIN"])(
    "%s is sent to its landing page for every wrong-group form",
    async (role) => {
      for (const target of WRONG[role]) {
        for (const path of forms(target, OWN[role])) {
          const res = await run(path, COOKIE(tokenOf(role as Role)));
          expect({ path, result: summarize(res) }).toEqual({
            path,
            result: `redirect:/en${LANDING[role]}`,
          });
        }
      }
    },
  );

  test("a student session with admin-looking cookies stays a student", async () => {
    const cookie =
      "session_token=tok-student; role=ADMIN; user_role=SYSTEM; next-auth.session-token=tok-admin; NEXT_LOCALE=en";
    for (const group of ["/admin/dashboard", "/system/dashboard", "/teacher/my-classes"]) {
      const res = await run(`/en${group}`, cookie);
      expect(summarize(res)).toBe("redirect:/en/student/read");
    }
    expect(mockedGetSession).toHaveBeenCalledTimes(3);
    for (const call of mockedGetSession.mock.calls) {
      expect(call[1]).toBe("tok-student");
    }
  });
});

describe("unauthenticated requests", () => {
  function forms(group: string): Array<[string, string]> {
    const bare = group.slice(1);
    const list: Array<[string, string]> = [
      [`/en${group}`, "en"],
      [`/en${group}/`, "en"],
      [`/en//${bare}`, "en"],
      [`//en${group}`, "en"],
      [`/en///${bare}`, "en"],
      [group, "en"],
      [`/EN${group}`, "en"],
      [`/xx${group}`, "en"],
      [`/en-US${group}`, "en"],
      [`/th/en${group}`, "th"],
      [`/th${group}`, "th"],
      [`/en/auth/..${group}`, "en"],
      [`/en/about/..${group}`, "en"],
      [`/en/auth/%2e%2e${group}`, "en"],
      [`/en/auth/%2E%2E${group}`, "en"],
      [`/en/auth/.%2e${group}`, "en"],
      [`/en${group}?next=/auth/signin`, "en"],
      [`/en${group}?/auth/signin`, "en"],
      [`/en/${bare.toUpperCase()}`, "en"],
      [`/%65n${group}`, "en"],
      [`/en%20${group}`, "en"],
      [`/en%00${group}`, "en"],
      [`/en${group.split("/").join("\\")}`, "en"],
    ];
    return list;
  }

  test.each(GROUPS)("%s is redirected to sign in in every form", async (group) => {
    for (const [path, locale] of forms(group)) {
      const res = await run(path);
      expect({ path, result: summarize(res) }).toEqual({
        path,
        result: `redirect:/${locale}/auth/signin`,
      });
    }
    expect(mockedGetSession).not.toHaveBeenCalled();
  });

  test.each([
    "/en",
    "/en/",
    "/en/about",
    "/en/contact",
    "/en/authors",
    "/en/privacy-policy",
    "/en/terms",
    "/en/auth/signin",
    "/en/auth/signup",
    "/en/auth/forgot-password",
  ])("public page %s passes to next-intl", async (path) => {
    expect(summarize(await run(path))).toBe("pass");
  });

  test("a locale-less public page goes to the locale root, not past the proxy", async () => {
    expect(summarize(await run("/about"))).toBe("redirect:/en/about");
    expect(summarize(await run("/auth/signin"))).toBe(
      "redirect:/en/auth/signin",
    );
  });

  test.each([
    "/api/v1/health",
    "/_next/static/chunk.js",
    "/favicon.ico",
    "/robots.txt",
    "/static/logo.svg",
  ])("intended skip-list path %s is not redirected", async (path) => {
    expect(summarize(await run(path))).toBe("pass");
  });

  test.each([
    { path: "/en/session", target: "/api/auth/session" },
    { path: "/en/csrf", target: "/api/auth/csrf" },
    { path: "/en/signout", target: "/api/auth/signout" },
  ])("$path redirects to $target on this origin", async ({ path, target }) => {
    expect(summarize(await run(path))).toBe(`redirect:${target}`);
  });
});

describe("redirect location stays on origin and drops query values", () => {
  const HOST = "evilhost";
  const VARIANTS = [
    "https://evil.example",
    "http://evil.example",
    "//evil.example",
    "///evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "%2F%2Fevil.example",
    "https%3A%2F%2Fevil.example",
    "%5Cevil.example",
    "/%2Fevil.example",
    "//evil.example@localhost.test",
    "https://localhost.test@evil.example",
    "https://localhost.test.evil.example",
    "%0d%0aLocation:%20https://evil.example",
    "%09//evil.example",
  ];
  const PARAMS = ["callbackUrl", "callback_url", "redirect", "next"];

  test("an unauthenticated sign-in redirect never carries a query value", async () => {
    for (const param of PARAMS) {
      for (const value of VARIANTS) {
        for (const path of [
          "/en/teacher/my-classes",
          "/teacher/my-classes",
          "/en/student/read",
        ]) {
          const res = await run(`${path}?${param}=${value}`);
          expect({ param, value, path, result: summarize(res) }).toEqual({
            param,
            value,
            path,
            result: "redirect:/en/auth/signin",
          });
        }
      }
    }
  });

  test.each([
    { token: "stale", reason: "expired" },
    { token: "boom", reason: "error" },
  ])("a $reason session redirect carries only reason=$reason", async ({ token, reason }) => {
    mockedGetSession.mockImplementation(async (_db: unknown, t: string) => {
      if (t === "boom") {
        throw new Error("session store down");
      }
      return null;
    });
    for (const value of VARIANTS) {
      const res = await run(
        `/en/teacher/my-classes?callbackUrl=${value}`,
        COOKIE(token),
      );
      expect({ value, result: summarize(res) }).toEqual({
        value,
        result: `redirect:/en/auth/signin?reason=${reason}`,
      });
    }
  });

  test("an authenticated redirect never echoes the query", async () => {
    for (const token of [
      "tok-student",
      "tok-teacher",
      "tok-admin",
      "tok-system",
      "tok-user",
    ]) {
      for (const value of VARIANTS) {
        for (const path of ["/en/auth/signin", "/auth/signin", "/en/"]) {
          const res = await run(
            `${path}?callbackUrl=${value}`,
            COOKIE(token),
          );
          expect(onOrigin(res)).toBe(true);
          expect(summarize(res)).not.toMatch(/evil|callbackUrl/i);
        }
      }
    }
  });

  test("path-position redirect attempts keep every Location on origin", async () => {
    const paths = [
      `//${HOST}`,
      `//${HOST}/x`,
      `/\\${HOST}`,
      `/%5C${HOST}`,
      `/%2F%2F${HOST}`,
      `///${HOST}`,
      `/\\\\${HOST}`,
      `/\\/${HOST}`,
      `/https://${HOST}`,
      `/en//${HOST}`,
      `/en/\\${HOST}`,
      `/en/%5C${HOST}`,
      `//en//${HOST}`,
      `/@${HOST}`,
      `//`,
      `/%09//${HOST}`,
      `/en/session//${HOST}`,
      `//session`,
      `//en/session`,
      `/auth/signin?callbackUrl=//${HOST}`,
    ];
    for (const path of paths) {
      for (const cookie of [
        undefined,
        COOKIE("tok-student"),
        COOKIE("tok-teacher"),
        COOKIE("tok-admin"),
        COOKIE("tok-system"),
        COOKIE("tok-user"),
      ]) {
        const res = await run(path, cookie);
        expect({ path, cookie, onOrigin: onOrigin(res) }).toEqual({
          path,
          cookie,
          onOrigin: true,
        });
      }
    }
  });
});

describe("session cookie and lookup edge cases never fail open", () => {
  const MALFORMED = [
    "session_token=",
    "session_token=%",
    "session_token=%E0%A4%A",
    'session_token="tok-student"',
    "session_token=tok-student=x",
    "session_token=;",
    "SESSION_TOKEN=tok-teacher",
    "Session_Token=tok-teacher",
    " session_token=tok-student",
    "session_token = tok-student",
    "session_token=tok-student%20",
    "session_token=tok-student%3Btok-admin",
    "session_token=tok-student%00",
    `session_token=${"a".repeat(8192)}`,
    "session_token=tök",
    "session_token",
    "__Host-session_token=tok-admin",
    "session=tok-admin",
    'session_token={"role":"ADMIN"}',
    "__proto__=x; session_token=tok-student",
    "session_token=constructor",
    "session_token=__proto__",
  ];
  const TARGETS = ["/en/teacher/my-classes", "/en/admin/dashboard", "/en/system/dashboard"];

  test.each(MALFORMED)("malformed cookie %#: no throw, no wrong-group pass", async (cookie) => {
    for (const path of TARGETS) {
      const res = await run(path, cookie);
      expect(summarize(res)).not.toBe("pass");
      expect(onOrigin(res)).toBe(true);
    }
  });

  test.each([
    ["session_token=tok-teacher; session_token=tok-student", "/en/teacher/my-classes"],
    ["session_token=tok-student; session_token=tok-teacher", "/en/teacher/my-classes"],
    ["session_token=bogus; session_token=tok-student", "/en/student/read"],
    ["session_token=tok-student; session_token=bogus", "/en/student/read"],
    ["session_token=tok-student; session_token=tok-admin", "/en/admin/dashboard"],
    ["session_token=tok-admin; session_token=tok-student", "/en/admin/dashboard"],
  ])("two session cookies %# act as the one token the proxy looked up", async (cookie, path) => {
    const res = await run(path, cookie);
    expect(mockedGetSession).toHaveBeenCalledTimes(1);
    const token = mockedGetSession.mock.calls[0][1] as string;
    const user = Object.prototype.hasOwnProperty.call(SESSIONS, token)
      ? SESSIONS[token]
      : undefined;
    const group = path.slice(3);
    if (user === undefined) {
      expect(summarize(res)).toBe("redirect:/en/auth/signin?reason=expired");
    } else if (ALLOWED[user.role as Role].includes(group)) {
      expect(summarize(res)).toBe("pass");
    } else {
      expect(summarize(res)).toBe(`redirect:/en${LANDING[user.role]}`);
    }
  });

  test("role-looking cookies without a session token stay unauthenticated", async () => {
    const res = await run(
      "/en/admin/dashboard",
      "role=ADMIN; user_role=SYSTEM; admin=true; next-auth.session-token=tok-admin",
    );
    expect(summarize(res)).toBe("redirect:/en/auth/signin");
    expect(mockedGetSession).not.toHaveBeenCalled();
  });

  test.each([
    { name: "throws", impl: () => Promise.reject(new Error("down")) },
    { name: "resolves undefined", impl: () => Promise.resolve(undefined) },
    { name: "resolves a null user", impl: () => Promise.resolve({ id: "s", user: null }) },
    { name: "resolves no user key", impl: () => Promise.resolve({ id: "s" }) },
  ])("a lookup that $name never reaches a group", async ({ impl }) => {
    mockedGetSession.mockImplementation(impl);
    for (const group of GROUPS) {
      const res = await run(`/en${group}`, COOKIE("tok-admin"));
      expect(summarize(res)).toMatch(/^redirect:\/en\/auth\/signin/);
    }
  });

  const FORGED: Array<{ name: string; headers: Record<string, string> }> = [
    { name: "x-middleware-subrequest", headers: { "x-middleware-subrequest": "middleware" } },
    { name: "x-middleware-subrequest chain", headers: { "x-middleware-subrequest": "middleware:middleware:middleware:middleware:middleware" } },
    { name: "x-user-role", headers: { "x-user-role": "ADMIN" } },
    { name: "x-forwarded-host", headers: { "x-forwarded-host": "evil.example" } },
    { name: "x-original-url", headers: { "x-original-url": "/en/auth/signin" } },
    { name: "x-middleware-next", headers: { "x-middleware-next": "1" } },
    { name: "x-nextjs-data", headers: { "x-nextjs-data": "1" } },
  ];

  test.each(FORGED)("forged header $name has no effect", async ({ headers }) => {
    const res = await run("/en/admin/dashboard", undefined, headers);
    expect(summarize(res)).toBe("redirect:/en/auth/signin");
  });
});

describe("concurrent requests", () => {
  test("lookups that finish in reverse order keep their own role", async () => {
    const resolvers: Array<() => void> = [];
    mockedGetSession.mockImplementation(
      (_db: unknown, token: string) =>
        new Promise((resolve) => {
          resolvers.push(() => resolve(sessionFor(token)));
        }),
    );
    const tokens = [
      "tok-student",
      "tok-teacher",
      "tok-admin",
      "tok-system",
      "stale",
      undefined,
    ];
    const targets = [
      "/en/admin/dashboard",
      "/en/system/dashboard",
      "/en/teacher/my-classes",
      "/en/student/read",
    ];
    const jobs = Array.from({ length: 48 }, (_, i) => ({
      token: tokens[i % tokens.length],
      path: targets[(i * 7) % targets.length],
    }));

    const pending = jobs.map(({ token, path }) =>
      run(path, token === undefined ? undefined : COOKIE(token)),
    );
    expect(resolvers).toHaveLength(jobs.filter((j) => j.token !== undefined).length);
    for (const resolve of resolvers.reverse()) {
      resolve();
    }
    const results = await Promise.all(pending);

    results.forEach((res, i) => {
      const { token, path } = jobs[i];
      const role = token === undefined ? undefined : SESSIONS[token]?.role;
      const group = path.slice(3);
      let expected: string;
      if (role === undefined) {
        expected =
          token === undefined
            ? "redirect:/en/auth/signin"
            : "redirect:/en/auth/signin?reason=expired";
      } else if (ALLOWED[role as Role].includes(group)) {
        expected = "pass";
      } else {
        expected = `redirect:/en${LANDING[role]}`;
      }
      expect({ i, token, path, result: summarize(res) }).toEqual({
        i,
        token,
        path,
        result: expected,
      });
    });
  });
});
