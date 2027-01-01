/** @jest-environment node */
import { NextRequest } from "next/server";
import { getSession } from "@reading-advantage/auth";
import { loadProxyEntry } from "./proxy-entry";
import StudentLayout from "@/app/[locale]/(student)/student/layout";
import TeacherLayout from "@/app/[locale]/(teacher)/teacher/layout";
import AdminLayout from "@/app/[locale]/(admin)/admin/layout";
import { getCurrentUser } from "@/lib/session";

jest.mock("@/lib/session", () => ({ getCurrentUser: jest.fn() }));
jest.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw Object.assign(new Error("redirect"), { path });
  },
}));
jest.mock("@/components/shared/app-layout", () => jest.fn());
jest.mock("@/components/student/assignment-notification-popup", () => ({
  AssignmentNotificationPopup: jest.fn(),
}));
jest.mock("@/components/providers/locale-provider", () => ({ LocaleProvider: jest.fn() }));
jest.mock("@reading-advantage/db", () => ({ db: {} }));
jest.mock("@reading-advantage/auth", () => ({
  ...jest.requireActual("@reading-advantage/auth"),
  getSession: jest.fn(),
}));

const ORIGIN = "http://localhost.test";
const { handler } = loadProxyEntry();
const LAYOUTS = { student: StudentLayout, teacher: TeacherLayout, admin: AdminLayout };

function signIn(role: string, expired: string): void {
  const user = { id: "u1", role, level: 3, xp: 500, cefr_level: "A1", expired_date: expired };
  (getSession as jest.Mock).mockResolvedValue({ user });
  (getCurrentUser as jest.Mock).mockResolvedValue(user);
}

/**
 * Follows proxy and layout redirects until a page stays open.
 * @param start The first requested path.
 * @returns The path that stays open, or the visited paths when no page stays.
 */
async function settle(start: string): Promise<string | string[]> {
  const visited = [start];
  let path = start;
  while (visited.length < 8) {
    const res = await handler(
      new NextRequest(`${ORIGIN}${path}`, { headers: { cookie: "session_token=tok" } }),
    );
    let next = res.headers.get("location");
    if (next === null) {
      const [, locale, group] = path.split("/");
      const layout = LAYOUTS[group as keyof typeof LAYOUTS];
      if (!layout) return path;
      try {
        await layout({ children: null, params: Promise.resolve({ locale }) });
        return path;
      } catch (error) {
        next = (error as { path?: string }).path ?? null;
        if (next === null) throw error;
      }
    }
    path = new URL(next, ORIGIN).pathname;
    visited.push(path);
  }
  return visited;
}

describe("subscription ended", () => {
  test.each([
    ["STUDENT", "/th/student/read"],
    ["STUDENT", "/th/student/lesson/0b7c1f0a-1d2e-4f3a-9b8c-7d6e5f4a3b2c"],
    ["TEACHER", "/th/teacher/my-classes"],
    ["ADMIN", "/th/admin/dashboard"],
  ])("%s at %s ends on the contact page", async (role, start) => {
    signIn(role, "2020-01-01T00:00:00.000Z");

    expect(await settle(start)).toBe("/en/contact");
  });

  test("an active student stays on the reading page", async () => {
    signIn("STUDENT", "2999-01-01T00:00:00.000Z");

    expect(await settle("/th/student/read")).toBe("/th/student/read");
  });
});
