/**
 * PGlite check: real route handlers, real schema, real queries.
 *
 * Track: reading_user_route_scope_20261227.
 *
 * The session source is stubbed. The database is a real PGlite instance
 * with the real Drizzle migrations and the real schema.
 *
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

var holder: { db: any } = { db: null };

jest.mock("@reading-advantage/db", () => {
  const actual = jest.requireActual("@reading-advantage/db");
  return {
    ...actual,
    get db() {
      return holder.db;
    },
  };
});

jest.mock("@/lib/session", () => ({ getCurrentUser: jest.fn() }));

import { getCurrentUser } from "@/lib/session";
import * as schema from "@reading-advantage/db/schema";
import { eq } from "drizzle-orm";
import * as xpRoute from "@/app/api/v1/xp/[userId]/route";
import * as rankingByIdRoute from "@/app/api/v1/users/ranking/[id]/route";
import * as rankingListRoute from "@/app/api/v1/users/ranking/route";

const mockedGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;

const vmModulesReady =
  /--experimental-vm-modules/.test(process.env.NODE_OPTIONS ?? "") ||
  process.execArgv.some((arg) => arg.includes("experimental-vm-modules"));

const MIGRATIONS_DIR = resolve(process.cwd(), "../../packages/db/drizzle");

type DB = ReturnType<typeof drizzle<typeof schema>>;

if (!vmModulesReady) {
  describe("PGlite route scope check", () => {
    it.skip("needs NODE_OPTIONS=--experimental-vm-modules (use test:pglite-scope)", () => {});
  });
} else {


interface Harness {
  client: PGlite;
  db: DB;
  close: () => Promise<void>;
}

/** Boots a fresh PGlite database and applies the real migrations. */
async function createMigratedTestDb(): Promise<Harness> {
  const client = new PGlite({ extensions: { pgcrypto } });
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8")
      .split("--> statement-breakpoint")
      .join("\n");
    await client.exec(sql);
  }
  return {
    client,
    db: drizzle(client, { schema }) as unknown as DB,
    close: async () => {
      await client.close();
    },
  };
}

const SCHOOL_A = "00000000-0000-0000-0000-0000000000a1";
const SCHOOL_B = "00000000-0000-0000-0000-0000000000b1";
const LICENSE_A = "00000000-0000-0000-0000-00000000a001";
const LICENSE_B = "00000000-0000-0000-0000-00000000b001";
const CLASS_A1 = "00000000-0000-0000-0000-0000000c1a01";
const ARTICLE_ID = "article-pglite-1";

const STUDENT_A1 = { id: "student-a1", role: "STUDENT", school_id: SCHOOL_A, license_id: LICENSE_A };
const STUDENT_A2 = { id: "student-a2", role: "STUDENT", school_id: SCHOOL_A, license_id: LICENSE_A };
const TEACHER_A = { id: "teacher-a", role: "TEACHER", school_id: SCHOOL_A, license_id: LICENSE_A };
const TEACHER_A_NO_CLASS = { id: "teacher-a-nc", role: "TEACHER", school_id: SCHOOL_A, license_id: LICENSE_A };
const ADMIN_A = { id: "admin-a", role: "ADMIN", school_id: SCHOOL_A, license_id: LICENSE_A };
const STUDENT_B1 = { id: "student-b1", role: "STUDENT", school_id: SCHOOL_B, license_id: LICENSE_B };
const TEACHER_B = { id: "teacher-b", role: "TEACHER", school_id: SCHOOL_B, license_id: LICENSE_B };
const SYSTEM_USER = { id: "system-user", role: "SYSTEM", school_id: "", license_id: "" };
const NO_LICENSE = { id: "no-license-user", role: "STUDENT", school_id: SCHOOL_A, license_id: "" };

/** A date in the current month so monthly ranking queries include the row. */
function thisMonth(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 15, 12, 0, 0, 0);
}

/** Signs the session in as one caller. */
function signIn(user: { id: string; role: string; school_id: string; license_id: string }): void {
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
    license_level: "BASIC",
    onborda: false,
    email_verified: true,
    ...user,
    license_id: user.license_id,
  } as never);
}

let harness: Harness;

async function resetAndSeed(): Promise<void> {
  const db = harness.db;
  // Delete in dependency order.
  await db.delete(schema.xpLogs);
  await db.delete(schema.userActivity);
  await db.delete(schema.classroomStudents);
  await db.delete(schema.classroomTeachers);
  await db.delete(schema.classrooms);
  await db.delete(schema.licenseOnUsers);
  await db.delete(schema.licenses);
  await db.delete(schema.users);
  await db.delete(schema.schools);

  await db.insert(schema.schools).values([
    { id: SCHOOL_A, name: "School A" },
    { id: SCHOOL_B, name: "School B" },
  ]);

  await db.insert(schema.users).values([
    { id: STUDENT_A1.id, username: "student_a1", displayUsername: "Student A1", name: "Student A1", email: "a1@example.com", role: "STUDENT", schoolId: SCHOOL_A, licenseId: LICENSE_A },
    { id: STUDENT_A2.id, username: "student_a2", displayUsername: "Student A2", name: "Student A2", email: "a2@example.com", role: "STUDENT", schoolId: SCHOOL_A, licenseId: LICENSE_A },
    { id: TEACHER_A.id, username: "teacher_a", displayUsername: "Teacher A", name: "Teacher A", email: "ta@example.com", role: "TEACHER", schoolId: SCHOOL_A, licenseId: LICENSE_A },
    { id: TEACHER_A_NO_CLASS.id, username: "teacher_a_nc", displayUsername: "Teacher A NC", name: "Teacher A No Class", email: "tanc@example.com", role: "TEACHER", schoolId: SCHOOL_A, licenseId: LICENSE_A },
    { id: ADMIN_A.id, username: "admin_a", displayUsername: "Admin A", name: "Admin A", email: "admina@example.com", role: "ADMIN", schoolId: SCHOOL_A, licenseId: LICENSE_A },
    { id: STUDENT_B1.id, username: "student_b1", displayUsername: "Student B1", name: "Student B1", email: "b1@example.com", role: "STUDENT", schoolId: SCHOOL_B, licenseId: LICENSE_B },
    { id: TEACHER_B.id, username: "teacher_b", displayUsername: "Teacher B", name: "Teacher B", email: "tb@example.com", role: "TEACHER", schoolId: SCHOOL_B, licenseId: LICENSE_B },
    { id: SYSTEM_USER.id, username: "system_user", displayUsername: "System", name: "System", email: "sys@example.com", role: "SYSTEM", schoolId: null, licenseId: null },
    { id: NO_LICENSE.id, username: "no_license", displayUsername: "No License", name: "No License", email: "nl@example.com", role: "STUDENT", schoolId: SCHOOL_A, licenseId: null },
  ]);

  await db.insert(schema.licenses).values([
    { id: LICENSE_A, key: "key-a", schoolName: "School A", maxUsers: 10, licenseType: "BASIC", status: "active", schoolId: SCHOOL_A },
    { id: LICENSE_B, key: "key-b", schoolName: "School B", maxUsers: 10, licenseType: "BASIC", status: "active", schoolId: SCHOOL_B },
  ]);

  await db.insert(schema.licenseOnUsers).values([
    { userId: STUDENT_A1.id, licenseId: LICENSE_A },
    { userId: STUDENT_A2.id, licenseId: LICENSE_A },
    { userId: TEACHER_A.id, licenseId: LICENSE_A },
    { userId: TEACHER_A_NO_CLASS.id, licenseId: LICENSE_A },
    { userId: ADMIN_A.id, licenseId: LICENSE_A },
    { userId: STUDENT_B1.id, licenseId: LICENSE_B },
    { userId: TEACHER_B.id, licenseId: LICENSE_B },
  ]);

  await db.insert(schema.classrooms).values([
    { id: CLASS_A1, name: "Class A1", schoolId: SCHOOL_A, teacherId: TEACHER_A.id },
  ]);

  await db.insert(schema.classroomTeachers).values([
    { id: "00000000-0000-0000-0000-00000000ca01", classroomId: CLASS_A1, teacherId: TEACHER_A.id },
  ]);

  await db.insert(schema.classroomStudents).values([
    { id: "00000000-0000-0000-0000-00000000cb01", classroomId: CLASS_A1, studentId: STUDENT_A1.id },
  ]);

  const when = thisMonth();

  await db.insert(schema.userActivity).values([
    { id: "00000000-0000-0000-0000-0000000ac0a1", userId: STUDENT_A1.id, activityType: "ARTICLE_READ", targetId: ARTICLE_ID, completed: true, createdAt: when, updatedAt: when },
    { id: "00000000-0000-0000-0000-0000000ac0a2", userId: STUDENT_A2.id, activityType: "ARTICLE_READ", targetId: ARTICLE_ID, completed: true, createdAt: when, updatedAt: when },
    { id: "00000000-0000-0000-0000-0000000ac0b1", userId: STUDENT_B1.id, activityType: "ARTICLE_READ", targetId: ARTICLE_ID, completed: true, createdAt: when, updatedAt: when },
  ]);

  await db.insert(schema.xpLogs).values([
    { id: "00000000-0000-0000-0000-00000000ea01", userId: STUDENT_A1.id, xpEarned: 30, activityId: "00000000-0000-0000-0000-0000000ac0a1", activityType: "ARTICLE_READ", createdAt: when, updatedAt: when },
    { id: "00000000-0000-0000-0000-00000000ea02", userId: STUDENT_A2.id, xpEarned: 20, activityId: "00000000-0000-0000-0000-0000000ac0a2", activityType: "ARTICLE_READ", createdAt: when, updatedAt: when },
    { id: "00000000-0000-0000-0000-00000000eb01", userId: STUDENT_B1.id, xpEarned: 40, activityId: "00000000-0000-0000-0000-0000000ac0b1", activityType: "ARTICLE_READ", createdAt: when, updatedAt: when },
  ]);
}

beforeAll(async () => {
  harness = await createMigratedTestDb();
  holder.db = harness.db;
}, 120000);

afterAll(async () => {
  await harness?.close();
});

beforeEach(async () => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(console, "log").mockImplementation(() => undefined);
  mockedGetCurrentUser.mockReset();
  await resetAndSeed();
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function callXp(targetUserId: string): Promise<Response> {
  const req = new NextRequest(`http://localhost.test/api/v1/xp/${targetUserId}?articleId=${ARTICLE_ID}`, { method: "GET" });
  return (await xpRoute.GET(req, { params: Promise.resolve({ userId: targetUserId }) })) as unknown as Response;
}

async function callRankingById(licenseId: string): Promise<Response> {
  const req = new NextRequest(`http://localhost.test/api/v1/users/ranking/${licenseId}`, { method: "GET" });
  return (await rankingByIdRoute.GET(req, { params: Promise.resolve({ id: licenseId }) })) as unknown as Response;
}

async function callRankingList(): Promise<Response> {
  const req = new NextRequest("http://localhost.test/api/v1/users/ranking", { method: "GET" });
  return (await rankingListRoute.GET(req, { params: Promise.resolve({}) } as never)) as unknown as Response;
}

describe("GET /api/v1/xp/[userId] with PGlite", () => {
  it("allows own data and returns the real XP total", async () => {
    signIn(STUDENT_A1);
    const res = await callXp(STUDENT_A1.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total_xp).toBe(30);
  });

  it("refuses another student", async () => {
    signIn(STUDENT_A1);
    const res = await callXp(STUDENT_A2.id);
    expect(res.status).toBe(403);
  });

  it("refuses a student from another license and school", async () => {
    signIn(STUDENT_B1);
    const res = await callXp(STUDENT_A1.id);
    expect(res.status).toBe(403);
  });

  it("allows a teacher for own class and returns the real XP total", async () => {
    signIn(TEACHER_A);
    const res = await callXp(STUDENT_A1.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total_xp).toBe(30);
  });

  it("refuses a teacher of the same school without that student", async () => {
    signIn(TEACHER_A_NO_CLASS);
    const res = await callXp(STUDENT_A1.id);
    expect(res.status).toBe(403);
  });

  it("allows an admin of the same school and returns the real XP total", async () => {
    signIn(ADMIN_A);
    const res = await callXp(STUDENT_A1.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total_xp).toBe(30);
  });

  it("refuses staff from another license and school", async () => {
    signIn(TEACHER_B);
    const res = await callXp(STUDENT_A1.id);
    expect(res.status).toBe(403);
  });

  it("allows SYSTEM and returns the real XP total", async () => {
    signIn(SYSTEM_USER);
    const res = await callXp(STUDENT_A1.id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.total_xp).toBe(30);
  });

  it("refuses a caller with no license", async () => {
    signIn(NO_LICENSE);
    const res = await callXp(STUDENT_A1.id);
    expect(res.status).toBe(403);
  });
});

describe("GET /api/v1/users/ranking/[id] with PGlite", () => {
  it("allows a student in the path license and returns real ranking rows", async () => {
    signIn(STUDENT_A1);
    const res = await callRankingById(LICENSE_A);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toHaveLength(2);
    expect(body.results[0]).toMatchObject({ userId: STUDENT_A1.id, xp: 30, rank: 1, classroom: "Class A1" });
    expect(body.results[1]).toMatchObject({ userId: STUDENT_A2.id, xp: 20, rank: 2, classroom: "No Classroom" });
  });

  it("allows staff in the same license and returns real ranking rows", async () => {
    signIn(TEACHER_A);
    const res = await callRankingById(LICENSE_A);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toHaveLength(2);
    expect(body.results.map((r: { userId: string }) => r.userId)).toEqual([STUDENT_A1.id, STUDENT_A2.id]);
  });

  it("refuses a student from another license", async () => {
    signIn(STUDENT_B1);
    const res = await callRankingById(LICENSE_A);
    expect(res.status).toBe(403);
  });

  it("refuses staff from another license", async () => {
    signIn(TEACHER_B);
    const res = await callRankingById(LICENSE_A);
    expect(res.status).toBe(403);
  });

  it("refuses a caller with no license", async () => {
    signIn(NO_LICENSE);
    const res = await callRankingById(LICENSE_A);
    expect(res.status).toBe(403);
  });
});

describe("GET /api/v1/users/ranking with PGlite", () => {
  it("returns ranking data for the caller license only with real rows", async () => {
    signIn(STUDENT_A1);
    const res = await callRankingList();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toHaveLength(1);
    expect(body.results[0]).toMatchObject({ license_id: LICENSE_A, schoolName: "School A" });
    expect(body.results[0].ranking).toHaveLength(2);
    expect(body.results[0].ranking[0]).toMatchObject({ userId: STUDENT_A1.id, xp: 30, rank: 1, classroom: "Class A1" });
    expect(body.results[0].ranking[1]).toMatchObject({ userId: STUDENT_A2.id, xp: 20, rank: 2, classroom: "No Classroom" });
  });

  it("refuses a caller with no license", async () => {
    signIn(NO_LICENSE);
    const res = await callRankingList();
    expect(res.status).toBe(403);
  });

  it("returns the full list for SYSTEM with real rows from both licenses", async () => {
    signIn(SYSTEM_USER);
    const res = await callRankingList();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toHaveLength(2);
    const ids = body.results.map((r: { license_id: string }) => r.license_id).sort();
    expect(ids).toEqual([LICENSE_A, LICENSE_B].sort());
    const a = body.results.find((r: { license_id: string }) => r.license_id === LICENSE_A);
    const b = body.results.find((r: { license_id: string }) => r.license_id === LICENSE_B);
    expect(a.ranking.map((r: { userId: string; xp: number }) => [r.userId, r.xp])).toEqual([[STUDENT_A1.id, 30], [STUDENT_A2.id, 20]]);
    expect(b.ranking.map((r: { userId: string; xp: number }) => [r.userId, r.xp])).toEqual([[STUDENT_B1.id, 40]]);
  });

  it("keeps another license out of a same-license caller result", async () => {
    signIn(TEACHER_B);
    const res = await callRankingList();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toHaveLength(1);
    expect(body.results[0].license_id).toBe(LICENSE_B);
    expect(body.results[0].ranking.map((r: { userId: string }) => r.userId)).toEqual([STUDENT_B1.id]);
  });
});
}
