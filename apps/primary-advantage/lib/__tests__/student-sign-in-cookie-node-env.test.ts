// @vitest-environment node
/**
 * The Set-Cookie header of the student sign-in routes for each value of NODE_ENV.
 *
 * Each case loads the route, `lib/account-adapter.ts` and the adapter package
 * fresh, and all three run for real. Only the student-login use-cases, which
 * need a database, are replaced.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const useCases = vi.hoisted(() => ({
  getNameListForCode: vi.fn(),
  signInWithCardToken: vi.fn(),
  signInWithCodeOnly: vi.fn(),
  signInWithPicture: vi.fn(),
}));

// The real db package does not load in production without a database URL. It
// re-exports the query operators and the tables, so the stand-in passes them on.
vi.mock("@reading-advantage/db", async () => ({
  ...(await import("drizzle-orm")),
  ...(await import("@reading-advantage/db/schema")),
  db: {},
}));
vi.mock("@/lib/session", () => ({ getCurrentSession: vi.fn() }));
vi.mock("@reading-advantage/api/routes/auth", () => ({ getClientIp: () => "1.2.3.4" }));
vi.mock("@reading-advantage/domain", async (orig) => {
  const actual = await orig<typeof import("@reading-advantage/domain")>();
  return { ...actual, studentLogin: { ...actual.studentLogin, ...useCases } };
});

vi.setConfig({ testTimeout: 60000 });

const TOKEN = "a".repeat(64);
const LIFETIME_SECONDS = 3600;
const PRODUCTION = [
  "httponly",
  `max-age=${LIFETIME_SECONDS}`,
  "path=/",
  "samesite=lax",
  "secure",
];
const NOT_PRODUCTION = PRODUCTION.filter((attribute) => attribute !== "secure");

/** The sign-in routes that set a session cookie, each with its use-case and a valid body. */
const ROUTES = {
  qr: {
    load: () => import("../../app/api/auth/student/qr/route"),
    useCase: useCases.signInWithCardToken,
    body: { token: "A".repeat(43) },
  },
  picture: {
    load: () => import("../../app/api/auth/student/picture/route"),
    useCase: useCases.signInWithPicture,
    body: { code: "ABCDEF", studentId: "h1", pictures: [1, 2, 3] },
  },
  "code-only": {
    load: () => import("../../app/api/auth/student/code-only/route"),
    useCase: useCases.signInWithCodeOnly,
    body: { code: "ABCDEF", studentId: "h1" },
  },
};

/** Sets NODE_ENV, or removes it for `undefined`, and drops every loaded module. */
function setNodeEnv(value: string | undefined): void {
  vi.stubEnv("NODE_ENV", value);
  vi.resetModules();
}

/** A JSON POST request to a student route. */
function post(body: object): NextRequest {
  return new NextRequest("http://localhost/api/auth/student", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

/** Signs in through a fresh route and returns the one session cookie, without the Expires date. */
async function signIn(name: keyof typeof ROUTES) {
  const route = ROUTES[name];
  route.useCase.mockResolvedValue({
    user: { id: "u1", role: "STUDENT" },
    authStrength: "full",
    token: TOKEN,
    expiresAt: new Date(Date.now() + LIFETIME_SECONDS * 1000),
  });
  const { POST } = await route.load();

  const response = await POST(post(route.body));

  expect(response.status).toBe(200);
  const headers = response.headers.getSetCookie();
  expect(headers).toHaveLength(1);
  const [pair, ...attributes] = headers[0]!.split("; ");
  return {
    pair,
    attributes: attributes
      .filter((attribute) => !attribute.startsWith("Expires="))
      .map((attribute) => attribute.toLowerCase())
      .sort(),
  };
}

describe("student sign-in cookie for each NODE_ENV", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-01-01T00:00:00Z") });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("production: the QR route sends a Secure session_token with no Domain", async () => {
    setNodeEnv("production");

    const cookie = await signIn("qr");

    expect(cookie).toEqual({ pair: `session_token=${TOKEN}`, attributes: PRODUCTION });
  });

  it.each(["development", "test", undefined])(
    "NODE_ENV %o: the QR route sends the same cookie without Secure",
    async (value) => {
      setNodeEnv(value);

      const cookie = await signIn("qr");

      expect(cookie).toEqual({ pair: `session_token=${TOKEN}`, attributes: NOT_PRODUCTION });
    },
  );

  it.each(["", "staging"])(
    "NODE_ENV %o: uses the configured cookie policy for each environment value",
    async (value) => {
      setNodeEnv(value);

      const cookie = await signIn("qr");

      expect(cookie).toEqual({ pair: `session_token=${TOKEN}`, attributes: NOT_PRODUCTION });
    },
  );

  it.each(["picture", "code-only"] as const)(
    "production: the %s route uses the same account adapter and sends the same cookie",
    async (name) => {
      setNodeEnv("production");

      const cookie = await signIn(name);
      const { getAccountAdapter } = await import("@/lib/account-adapter");

      expect(cookie).toEqual({ pair: `session_token=${TOKEN}`, attributes: PRODUCTION });
      expect(ROUTES[name].useCase.mock.calls[0]?.[0].adapter).toBe(getAccountAdapter());
    },
  );

  it("production: the code route signs nobody in and sends no cookie", async () => {
    setNodeEnv("production");
    useCases.getNameListForCode.mockResolvedValue({ picturePasswordRequired: true, students: [] });
    const { POST } = await import("../../app/api/auth/student/code/route");

    const response = await POST(post({ code: "ABCDEF" }));

    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});
