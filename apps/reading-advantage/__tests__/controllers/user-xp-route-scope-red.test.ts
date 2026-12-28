/**
 * Tests: scope of the user in the path for GET /api/v1/xp/[userId].
 *
 * Track: reading_user_route_scope_20261227, Phase 1.
 *
 * The tests call the real route handler under `app/api/v1/xp/[userId]`.
 * They replace only the session (`@/lib/session`) and the database
 * (`@reading-advantage/db`). `protect` runs as written.
 *
 * Scope rule follows `assertSelfOrAllowedStaff` in
 * `server/controllers/auth-controller.ts`: self, SYSTEM, ADMIN of the same
 * school, and TEACHER of the path user's class return 200; other callers
 * return 403.
 *
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import type { ScopeTableDb } from "./helpers/scope-table-db";

var mockScopeDb: ScopeTableDb;

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  const { ScopeTableDb: DbClass } = require("./helpers/scope-table-db");
  mockScopeDb = new DbClass();
  return {
    ...actual,
    db: mockScopeDb.db,
  };
});

jest.mock("@/lib/session", () => ({ getCurrentUser: jest.fn() }));

import { getCurrentUser } from "@/lib/session";
import * as schema from "@reading-advantage/db/schema";
import * as xpRoute from "@/app/api/v1/xp/[userId]/route";

const {
  classroomStudents,
  classroomTeachers,
  userActivity,
  users,
  xpLogs,
} = schema;

const mockedGetCurrentUser = getCurrentUser as jest.MockedFunction<
  typeof getCurrentUser
>;

const ARTICLE_ID = "article-1";
const NOW = new Date("2026-12-15T10:00:00.000Z");

type SessionUser = {
  id: string;
  role: string;
  school_id?: string;
  license_id?: string;
};

const STUDENT_OWN = { id: "student-own", role: "STUDENT", school_id: "school-a", license_id: "license-a" };
const STUDENT_OTHER = { id: "student-other", role: "STUDENT", school_id: "school-a", license_id: "license-a" };
const TEACHER_CLASS = { id: "teacher-class", role: "TEACHER", school_id: "school-a", license_id: "license-a" };
const TEACHER_SAME_SCHOOL = { id: "teacher-same-school", role: "TEACHER", school_id: "school-a", license_id: "license-a" };
const TEACHER_OTHER = { id: "teacher-other", role: "TEACHER", school_id: "school-b", license_id: "license-b" };
const ADMIN_SCHOOL_A = { id: "admin-a", role: "ADMIN", school_id: "school-a", license_id: "license-a" };
const ADMIN_SCHOOL_B = { id: "admin-b", role: "ADMIN", school_id: "school-b", license_id: "license-b" };
const SYSTEM_USER = { id: "system-user", role: "SYSTEM", license_id: "license-a" };
const USER_ROLE = { id: "user-role", role: "USER", school_id: "school-a", license_id: "license-a" };

/** Seeds the users, classes, and XP rows for the route scope tests. */
function seedScopeData(): void {
  mockScopeDb.reset();
  mockScopeDb.seed(users, [
    { id: STUDENT_OWN.id, role: STUDENT_OWN.role, schoolId: "school-a", licenseId: "license-a", name: "Own Student", email: "" },
    { id: STUDENT_OTHER.id, role: STUDENT_OTHER.role, schoolId: "school-a", licenseId: "license-a", name: "Other Student", email: "" },
    { id: TEACHER_CLASS.id, role: TEACHER_CLASS.role, schoolId: "school-a", licenseId: "license-a", name: "Class Teacher", email: "" },
    { id: TEACHER_SAME_SCHOOL.id, role: TEACHER_SAME_SCHOOL.role, schoolId: "school-a", licenseId: "license-a", name: "Same School Teacher", email: "" },
    { id: TEACHER_OTHER.id, role: TEACHER_OTHER.role, schoolId: "school-b", licenseId: "license-b", name: "Other Teacher", email: "" },
    { id: ADMIN_SCHOOL_A.id, role: ADMIN_SCHOOL_A.role, schoolId: "school-a", licenseId: "license-a", name: "School A Admin", email: "" },
    { id: ADMIN_SCHOOL_B.id, role: ADMIN_SCHOOL_B.role, schoolId: "school-b", licenseId: "license-b", name: "School B Admin", email: "" },
    { id: SYSTEM_USER.id, role: SYSTEM_USER.role, licenseId: "license-a", name: "System User", email: "" },
    { id: USER_ROLE.id, role: USER_ROLE.role, schoolId: "school-a", licenseId: "license-a", name: "User Role", email: "" },
  ]);
  mockScopeDb.seed(classroomStudents, [
    { id: "cs-other", classroomId: "classroom-a", studentId: STUDENT_OTHER.id },
  ]);
  mockScopeDb.seed(classroomTeachers, [
    { id: "ct-class", classroomId: "classroom-a", teacherId: TEACHER_CLASS.id },
    { id: "ct-same-school", classroomId: "classroom-c", teacherId: TEACHER_SAME_SCHOOL.id },
    { id: "ct-other", classroomId: "classroom-b", teacherId: TEACHER_OTHER.id },
  ]);
  mockScopeDb.seed(userActivity, [
    { id: "act-own", userId: STUDENT_OWN.id, activityType: "ARTICLE_READ", targetId: ARTICLE_ID, details: null, createdAt: NOW },
    { id: "act-other", userId: STUDENT_OTHER.id, activityType: "ARTICLE_READ", targetId: ARTICLE_ID, details: null, createdAt: NOW },
  ]);
  mockScopeDb.seed(xpLogs, [
    { id: "xp-own", userId: STUDENT_OWN.id, xpEarned: 10, activityId: "act-own", activityType: "ARTICLE_READ", createdAt: NOW },
    { id: "xp-other", userId: STUDENT_OTHER.id, xpEarned: 7, activityId: "act-other", activityType: "ARTICLE_READ", createdAt: NOW },
  ]);
}

/** Signs the session in as one caller. */
function signIn(user: SessionUser): void {
  mockedGetCurrentUser.mockResolvedValue({
    username: user.id,
    display_name: user.id,
    email: "",
    picture: "",
    level: null,
    xp: null,
    cefr_level: "",
    expired_date: "",
    expired: false,
    license_id: user.license_id ?? "",
    license_level: "BASIC",
    onborda: false,
    email_verified: true,
    ...user,
  } as never);
}

/** Calls GET /api/v1/xp/[userId] with the given path user. */
async function callXpRoute(targetUserId: string): Promise<Response> {
  const req = new NextRequest(
    `http://localhost.test/api/v1/xp/${targetUserId}?articleId=${ARTICLE_ID}`,
    { method: "GET" },
  );
  const ctx = { params: Promise.resolve({ userId: targetUserId }) };
  return (await xpRoute.GET(req, ctx)) as unknown as Response;
}

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(console, "log").mockImplementation(() => undefined);
  seedScopeData();
  mockedGetCurrentUser.mockReset();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("GET /api/v1/xp/[userId] scope", () => {
  it("scope case A returns 200 with the own record XP", async () => {
    signIn(STUDENT_OWN);
    const res = await callXpRoute(STUDENT_OWN.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.total_xp).toBe(10);
  });

  it("scope case B returns 200 for the own path with role USER", async () => {
    signIn(USER_ROLE);
    const res = await callXpRoute(USER_ROLE.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.total_xp).toBe(0);
  });

  it("scope case C returns 403 for a STUDENT role and another path user", async () => {
    signIn(STUDENT_OWN);
    const res = await callXpRoute(STUDENT_OTHER.id);
    expect(res.status).toBe(403);
  });

  it("scope case D returns 403 for a USER role and another path user", async () => {
    signIn(USER_ROLE);
    const res = await callXpRoute(STUDENT_OTHER.id);
    expect(res.status).toBe(403);
  });

  it("scope case E returns 200 for a TEACHER role and a class path user", async () => {
    signIn(TEACHER_CLASS);
    const res = await callXpRoute(STUDENT_OTHER.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.total_xp).toBe(7);
  });

  it("scope case F returns 403 for a TEACHER role and a path user outside the classes", async () => {
    signIn(TEACHER_OTHER);
    const res = await callXpRoute(STUDENT_OTHER.id);
    expect(res.status).toBe(403);
  });

  it("scope case F2 returns 403 for a TEACHER role at the same school without a class assignment to the path user", async () => {
    signIn(TEACHER_SAME_SCHOOL);
    const res = await callXpRoute(STUDENT_OTHER.id);
    expect(res.status).toBe(403);
  });

  it("scope case G returns 200 for an ADMIN role and a same-school path user", async () => {
    signIn(ADMIN_SCHOOL_A);
    const res = await callXpRoute(STUDENT_OTHER.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.total_xp).toBe(7);
  });

  it("scope case H returns 403 for an ADMIN role and another-school path user", async () => {
    signIn(ADMIN_SCHOOL_B);
    const res = await callXpRoute(STUDENT_OTHER.id);
    expect(res.status).toBe(403);
  });

  it("scope case I returns 200 for a SYSTEM role and any path user", async () => {
    signIn(SYSTEM_USER);
    const res = await callXpRoute(STUDENT_OTHER.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.total_xp).toBe(7);
  });
});
