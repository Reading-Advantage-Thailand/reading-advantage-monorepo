/** @jest-environment node */
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@reading-advantage/auth";
import { PRINTED_LESSON_CASES } from "../../test-support/printed-lesson-ids";
import { loadProxyEntry } from "./proxy-entry";
import RolePage from "@/app/[locale]/role-selection/page";
import LevelPage from "@/app/[locale]/(student)/level/page";
import { getCurrentUser } from "@/lib/session";

jest.mock("@/lib/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("@/components/shared/change-role", () => jest.fn());
jest.mock("@/components/level-test-chat", () => jest.fn());
jest.mock("@/components/session-sync-redirect", () => ({ SessionSyncRedirect: jest.fn() }));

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

describe("student lesson during setup", () => {
  const lesson = `/th/student/lesson/${PRINTED_LESSON_CASES[0][2]}`;
  const query = new URLSearchParams({ redirect: lesson });
  const props = (redirect?: string | string[]) => ({ searchParams: Promise.resolve({ redirect }) });

  test("role selection and the level test keep the same lesson", async () => {
    (getSession as jest.Mock).mockResolvedValueOnce({ user: { role: "USER" } });
    expect(target(await run(lesson, "new"))).toBe(`/th/role-selection?${query}`);
    (getCurrentUser as jest.Mock).mockResolvedValue({ role: "USER" });
    const role = await RolePage(props(lesson));
    expect(role.props.children.props.destination).toBe(`/th/level?${query}`);
    (getSession as jest.Mock).mockResolvedValueOnce({ user: { role: "STUDENT" } });
    expect(target(await run(lesson, "new"))).toBe(`/th/level?${query}`);
    (getCurrentUser as jest.Mock).mockResolvedValue({ role: "STUDENT" });
    expect((await LevelPage(props(lesson))).props.children.props.destination).toBe(lesson);
    (getCurrentUser as jest.Mock).mockResolvedValue({ role: "STUDENT", level: 2, xp: 10 });
    expect((await LevelPage(props(lesson))).props.children.props.destination).toBe(lesson);
    expect(target(await run(lesson, "tok-student"))).toBe("pass");
  });

  test.each(["//other.example", "https://other.example", "/en/teacher/my-classes",
    "/xx/student/read/id", "/th/student/read/id?next=x", "/th/student/read/..", [lesson, lesson]])(
    "ignores %j", async (value) => {
      (getCurrentUser as jest.Mock).mockResolvedValue({ role: "STUDENT" });
      expect((await LevelPage(props(value))).props.children.props.destination).toBe("/student/read");
    },
  );

  test("leaving setup clears the destination on the next ordinary visit", async () => {
    (getCurrentUser as jest.Mock).mockResolvedValue({ role: "STUDENT" });
    await LevelPage(props(lesson));
    expect((await LevelPage(props())).props.children.props.destination).toBe("/student/read");
  });

  test.each(["TEACHER", "ADMIN", "SYSTEM"])("%s keeps its usual level route", async (role) => {
    (getSession as jest.Mock).mockResolvedValueOnce({ user: { role } });
    expect(target(await run(lesson, "other"))).toBe("/th/level");
    (getCurrentUser as jest.Mock).mockResolvedValue({ role });
    expect((await LevelPage(props(lesson))).props.children.props.destination).toBe("/student/read");
  });
});

describe.each(["role-selection", "level"])("a session that ends on the %s page", (page) => {
  const lesson = `/th/student/lesson/${PRINTED_LESSON_CASES[0][2]}`;
  const setup = `/th/${page}?${new URLSearchParams({ redirect: lesson })}`;

  test("keeps the lesson for the next sign-in", async () => {
    const params = new URLSearchParams({ reason: "expired", redirect: lesson });

    expect(target(await run(setup, "stale"))).toBe(`/th/auth/signin?${params}`);
    expect(target(await run(setup))).toBe(`/th/auth/signin?${new URLSearchParams({ redirect: lesson })}`);
  });

  test.each(["//other.example", "https://other.example", "/th/teacher/my-classes",
    "/xx/student/read/id", "/th/student/read/id?next=x", "/th/student/read/.."])(
    "does not keep %s", async (value) => {
      const address = `/th/${page}?${new URLSearchParams({ redirect: value })}`;

      expect(target(await run(address))).toBe("/th/auth/signin");
    },
  );
});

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
