/**
 * Scope tests for GET /api/v1/users/ranking.
 *
 * Track: reading_user_route_scope_20261227, Phase 2.
 *
 * The tests call the real route handler under `app/api/v1/users/ranking`.
 * They replace only the session (`@/lib/session`) and the database
 * (`@reading-advantage/db`). `protect` runs as written.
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
import * as rankingListRoute from "@/app/api/v1/users/ranking/route";

const {
  classroomStudents,
  classrooms,
  licenseOnUsers,
  licenses,
  users,
  xpLogs,
} = schema;

const mockedGetCurrentUser = getCurrentUser as jest.MockedFunction<
  typeof getCurrentUser
>;

const NOW = new Date("2026-12-15T10:00:00.000Z");
const LICENSE_A = "license-a";
const LICENSE_B = "license-b";

type SessionUser = {
  id: string;
  role: string;
  school_id?: string;
  license_id?: string;
};

const STUDENT_A = { id: "student-a", role: "STUDENT", school_id: "school-a", license_id: LICENSE_A };
const STUDENT_B = { id: "student-b", role: "STUDENT", school_id: "school-a", license_id: LICENSE_A };
const STUDENT_C = { id: "student-c", role: "STUDENT", school_id: "school-b", license_id: LICENSE_B };
const USER_NO_LICENSE = { id: "user-none", role: "USER", school_id: "school-a", license_id: "" };
const SYSTEM_USER = { id: "system-user", role: "SYSTEM", school_id: "school-a", license_id: "" };

/** Seeds two licenses, their members, classes, and monthly XP. */
function seedLeaderboardData(): void {
  mockScopeDb.reset();
  mockScopeDb.seed(licenses, [
    { id: LICENSE_A, key: "key-a", schoolName: "School A", maxUsers: 10, licenseType: "BASIC", status: "active" },
    { id: LICENSE_B, key: "key-b", schoolName: "School B", maxUsers: 10, licenseType: "BASIC", status: "active" },
  ]);
  mockScopeDb.seed(licenseOnUsers, [
    { userId: STUDENT_A.id, licenseId: LICENSE_A },
    { userId: STUDENT_B.id, licenseId: LICENSE_A },
    { userId: STUDENT_C.id, licenseId: LICENSE_B },
  ]);
  mockScopeDb.seed(users, [
    { id: STUDENT_A.id, role: STUDENT_A.role, schoolId: "school-a", licenseId: LICENSE_A, name: "Student A", email: "a@example.com", xp: 30 },
    { id: STUDENT_B.id, role: STUDENT_B.role, schoolId: "school-a", licenseId: LICENSE_A, name: "Student B", email: "b@example.com", xp: 20 },
    { id: STUDENT_C.id, role: STUDENT_C.role, schoolId: "school-b", licenseId: LICENSE_B, name: "Student C", email: "c@example.com", xp: 40 },
    { id: USER_NO_LICENSE.id, role: USER_NO_LICENSE.role, schoolId: "school-a", licenseId: null, name: "User None", email: "n@example.com", xp: 0 },
    { id: SYSTEM_USER.id, role: SYSTEM_USER.role, schoolId: "school-a", licenseId: null, name: "System User", email: "s@example.com", xp: 0 },
  ]);
  mockScopeDb.seed(classrooms, [
    { id: "classroom-a", name: "Class A", teacherId: "teacher-a" },
    { id: "classroom-b", name: "Class B", teacherId: "teacher-b" },
  ]);
  mockScopeDb.seed(classroomStudents, [
    { id: "cs-a", classroomId: "classroom-a", studentId: STUDENT_A.id },
    { id: "cs-c", classroomId: "classroom-b", studentId: STUDENT_C.id },
  ]);
  mockScopeDb.seed(xpLogs, [
    { id: "xp-a", userId: STUDENT_A.id, xpEarned: 30, activityId: "act-a", activityType: "ARTICLE_READ", createdAt: NOW },
    { id: "xp-b", userId: STUDENT_B.id, xpEarned: 20, activityId: "act-b", activityType: "ARTICLE_READ", createdAt: NOW },
    { id: "xp-c", userId: STUDENT_C.id, xpEarned: 40, activityId: "act-c", activityType: "ARTICLE_READ", createdAt: NOW },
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

/** Calls GET /api/v1/users/ranking. */
async function callRankingListRoute(): Promise<Response> {
  const req = new NextRequest("http://localhost.test/api/v1/users/ranking", {
    method: "GET",
  });
  const ctx = { params: Promise.resolve({}) };
  return (await rankingListRoute.GET(req, ctx as never)) as unknown as Response;
}

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(console, "log").mockImplementation(() => undefined);
  seedLeaderboardData();
  mockedGetCurrentUser.mockReset();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("GET /api/v1/users/ranking", () => {
  it("returns ranking data for the caller license only", async () => {
    signIn(STUDENT_A);
    const res = await callRankingListRoute();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toHaveLength(1);
    expect(body.results[0]).toMatchObject({
      license_id: LICENSE_A,
      schoolName: "School A",
    });
    expect(body.results[0].ranking).toHaveLength(2);
    expect(body.results[0].ranking[0]).toMatchObject({
      userId: STUDENT_A.id,
      xp: 30,
      classroom: "Class A",
      rank: 1,
    });
    expect(body.results[0].ranking[1]).toMatchObject({
      userId: STUDENT_B.id,
      xp: 20,
      rank: 2,
    });
  });

  it("returns 403 when the caller has no license", async () => {
    signIn(USER_NO_LICENSE);
    const res = await callRankingListRoute();
    expect(res.status).toBe(403);
  });

  it("returns the full list for a SYSTEM role", async () => {
    signIn(SYSTEM_USER);
    const res = await callRankingListRoute();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toHaveLength(2);
    const licenseIds = body.results.map((r: { license_id: string }) => r.license_id).sort();
    expect(licenseIds).toEqual([LICENSE_A, LICENSE_B]);
    const licenseA = body.results.find((r: { license_id: string }) => r.license_id === LICENSE_A);
    const licenseB = body.results.find((r: { license_id: string }) => r.license_id === LICENSE_B);
    expect(licenseA).toMatchObject({ schoolName: "School A" });
    expect(licenseA.ranking[0]).toMatchObject({ userId: STUDENT_A.id, xp: 30, rank: 1 });
    expect(licenseB).toMatchObject({ schoolName: "School B" });
    expect(licenseB.ranking[0]).toMatchObject({ userId: STUDENT_C.id, xp: 40, rank: 1 });
  });
});
