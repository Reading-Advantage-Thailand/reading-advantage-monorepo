/** @jest-environment node */
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@reading-advantage/auth";
import { PRINTED_LESSON_CASES } from "../../test-support/printed-lesson-ids";
import { loadProxyEntry } from "./proxy-entry";

jest.mock("@reading-advantage/db", () => ({ db: {} }));

jest.mock("@reading-advantage/auth", () => ({
  ...jest.requireActual("@reading-advantage/auth"),
  getSession: jest.fn(),
}));

jest.mock("next-intl/middleware", () => {
  const server = jest.requireActual("next/server") as typeof import("next/server");
  return { __esModule: true, default: () => () => server.NextResponse.next() };
});

const ORIGIN = "http://localhost.test";
const { handler } = loadProxyEntry();

beforeEach(() => {
  (getSession as unknown as jest.Mock).mockImplementation(async (_db: unknown, token: string) =>
    token === "tok-student" ? { user: { role: "STUDENT", level: 3, xp: 500 } } : null,
  );
});

async function run(path: string, token?: string): Promise<NextResponse> {
  const headers: Record<string, string> = token ? { cookie: `session_token=${token}` } : {};
  return handler(new NextRequest(`${ORIGIN}${path}`, { headers }));
}

/** The redirect target as a same-origin path, or "pass". */
function target(res: NextResponse): string {
  const location = res.headers.get("location");
  if (location === null) return "pass";
  const url = new URL(location);
  return url.origin === ORIGIN ? `${url.pathname}${url.search}` : location;
}

function signinReturn(path: string, reason?: string): string {
  const params = new URLSearchParams(reason ? { reason } : {});
  params.set("redirect", path);
  return `/${path.split("/")[1]}/auth/signin?${params}`;
}

describe.each(["read", "lesson"])("older article ids open their lesson (%s address)", (kind) => {
  test.each(PRINTED_LESSON_CASES)("%s %s", async (locale, older, current) => {
    const printed = `/${locale}/student/${kind}/${older}`;
    const today = `/${locale}/student/${kind}/${current}`;

    expect(target(await run(printed, "tok-student"))).toBe(today);
    expect(target(await run(today, "tok-student"))).toBe("pass");
    expect(target(await run(printed))).toBe(today);
    expect(target(await run(today))).toBe(signinReturn(today));
  });
});

describe("lesson address details", () => {
  const [, older, current] = PRINTED_LESSON_CASES[0];

  test("the query string stays on the redirect", async () => {
    const res = await run(`/th/student/read/${older}?from=book&page=2`, "tok-student");

    expect(target(res)).toBe(`/th/student/read/${current}?from=book&page=2`);
  });

  test("an address with no locale gets the default locale", async () => {
    expect(target(await run(`/student/read/${older}`))).toBe(`/en/student/read/${current}`);
  });

  test("an older id with no article also moves to the current id form", async () => {
    const res = await run("/th/student/read/noSuchArticle123", "tok-student");

    expect(target(res)).toMatch(/^\/th\/student\/read\/[0-9a-f-]{36}$/);
  });

  test.each(["/th/student/read", "/th/student/history", "/th/student/stories/abc123"])(
    "%s is left as it is",
    async (path) => {
      expect(target(await run(path, "tok-student"))).toBe("pass");
    },
  );

  test("the sign-in return is built from the path, never from the request query", async () => {
    const res = await run(`/th/student/read/${current}?redirect=https://evil.example`);

    expect(target(res)).toBe(signinReturn(`/th/student/read/${current}`));
  });

  test("an ended session keeps its reason and the lesson", async () => {
    const res = await run(`/th/student/lesson/${current}`, "stale");

    expect(target(res)).toBe(signinReturn(`/th/student/lesson/${current}`, "expired"));
  });
});
