/**
 * Staff route role checks (Red).
 *
 * Track: reading_staff_role_checks_20261222, Phase 1.
 *
 * The tests call the real route handlers under `app/api/v1`. They replace
 * only the session (`@/lib/session`) and the database
 * (`@reading-advantage/db`). `protect` and `restrictTo` run as written in
 * `server/controllers/auth-controller.ts`.
 *
 * Wanted scope rule for one caller and one other person:
 * - Both have a non-null schoolId: the two values must be equal.
 * - Otherwise: both licenseId values must be non-null and equal.
 * - A caller with no schoolId and no licenseId has an empty scope.
 * Two different schoolId values never match, also with an equal license.
 * Null never equals null.
 *
 * The mock data holds two schools. The mock evaluates a select where clause
 * that uses eq, in and or. A where clause with a range operator passes the
 * queued rows unchanged.
 *
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import * as fs from "node:fs";
import * as path from "node:path";

type Row = Record<string, unknown>;

interface StaffDbState {
  selectRows: Row[][];
  wheres: { table: object | null; where: unknown }[];
  sets: Row[];
  inserts: { table: object; values: unknown }[];
  deletes: { table: object; where: unknown }[];
}

var mockStaffState: StaffDbState;

/** Reads the text chunks of a Drizzle SQL value.
 * @param node The SQL value or chunk.
 * @param out Collects the text pieces.
 */
function staffSqlText(node: unknown, out: string[]): void {
  if (node && typeof node === "object" && "queryChunks" in (node as object)) {
    for (const chunk of (node as { queryChunks: unknown[] }).queryChunks) {
      staffSqlText(chunk, out);
    }
    return;
  }
  if (
    node !== null &&
    typeof node === "object" &&
    (node as { constructor?: { name?: string } }).constructor?.name === "StringChunk"
  ) {
    const value = (node as { value?: unknown }).value;
    if (typeof value === "string") out.push(value);
    if (Array.isArray(value)) {
      for (const piece of value) {
        if (typeof piece === "string") out.push(piece);
      }
    }
    return;
  }
  if (typeof node === "string") out.push(node);
}

/** True when a where clause uses a range operator the mock does not evaluate.
 * @param where The where argument of a select.
 * @returns True for >=, <=, <> or !=.
 */
function staffHasRangeOp(where: unknown): boolean {
  const parts: string[] = [];
  staffSqlText(where, parts);
  return />=|<=|<>|!=/.test(parts.join(" "));
}

/** Reads a where clause into and-conditions and top-level or-branches.
 * @param where The where argument of a select.
 * @param extractWhere The shared Drizzle where reader.
 * @returns The parsed clause.
 */
function staffParseWhere(
  where: unknown,
  extractWhere: (w: unknown) => {
    and: { type: string; table: object; key: string; value?: unknown; values?: unknown[] }[];
    orBranches: { type: string; table: object; key: string; value?: unknown; values?: unknown[] }[][];
  },
): {
  and: { type: string; table: object; key: string; value?: unknown; values?: unknown[] }[];
  orBranches: { type: string; table: object; key: string; value?: unknown; values?: unknown[] }[][];
} {
  return extractWhere(where);
}

/** Reads a row value under a JS key or its database column name.
 * @param row The queued row.
 * @param key The condition key (JS field or database column).
 * @returns The row value, or undefined.
 */
function staffRowValue(row: Row, key: string): unknown {
  if (key in row) return row[key];
  if (key.includes("_")) {
    const camel = key.replace(/_([a-z])/g, (_match, letter: string) =>
      letter.toUpperCase(),
    );
    if (camel in row) return row[camel];
  }
  return undefined;
}

/** Matches one parsed condition against one row.
 * @param row The queued row.
 * @param cond The parsed condition.
 * @returns True when the row satisfies the condition.
 */
function staffCondMatches(
  row: Row,
  cond: { type: string; key: string; value?: unknown; values?: unknown[] },
): boolean {
  if (cond.type === "eq") return staffRowValue(row, cond.key) === cond.value;
  if (cond.type === "in") {
    return (cond.values ?? []).some((v) => staffRowValue(row, cond.key) === v);
  }
  if (cond.type === "like") {
    const value = staffRowValue(row, cond.key);
    return typeof value === "string" && cond.value instanceof RegExp
      ? (cond.value as RegExp).test(value)
      : false;
  }
  return true;
}

/** Matches one row against one where clause.
 * @param row The queued row.
 * @param where The where argument of a select.
 * @param extractWhere The shared Drizzle where reader.
 * @returns True when the row satisfies the clause.
 */
function staffWhereMatches(
  row: Row,
  where: unknown,
  extractWhere: (w: unknown) => {
    and: { type: string; table: object; key: string; value?: unknown; values?: unknown[] }[];
    orBranches: { type: string; table: object; key: string; value?: unknown; values?: unknown[] }[][];
  },
): boolean {
  const clause = staffParseWhere(where, extractWhere);
  if (!clause.and.every((c) => staffCondMatches(row, c))) return false;
  if (clause.orBranches.length === 0) return true;
  return clause.orBranches.some((branch) =>
    branch.every((c) => staffCondMatches(row, c)),
  );
}

jest.mock("@reading-advantage/db", () => {
  const state: StaffDbState = {
    selectRows: [],
    wheres: [],
    sets: [],
    inserts: [],
    deletes: [],
  };
  mockStaffState = state;
  const helpers = require("../xp-authority/helpers/stateful-db") as {
    extractWhere: (w: unknown) => {
      and: { type: string; table: object; key: string; value?: unknown; values?: unknown[] }[];
      orBranches: { type: string; table: object; key: string; value?: unknown; values?: unknown[] }[][];
    };
  };
  const extractWhere = helpers.extractWhere;

  const makeSelect = () => {
    let table: object | null = null;
    let where: unknown = null;
    let joined = false;
    const query: Record<string, unknown> = {};
    const self = () => query;
    query.from = (t: object) => {
      table = t;
      return self();
    };
    query.where = (w: unknown) => {
      where = w;
      state.wheres.push({ table, where: w });
      return self();
    };
    query.orderBy = self;
    query.groupBy = self;
    query.having = self;
    query.limit = self;
    query.offset = self;
    query.for = self;
    query.innerJoin = () => {
      joined = true;
      return self();
    };
    query.leftJoin = () => {
      joined = true;
      return self();
    };
    query.then = (
      resolve: (rows: Row[]) => unknown,
      reject: (err: unknown) => unknown,
    ) => {
      const queued = state.selectRows.length > 0 ? (state.selectRows.shift() as Row[]) : [];
      let rows = queued;
      if (where !== null && !joined && !staffHasRangeOp(where)) {
        rows = queued.filter((row) => staffWhereMatches(row, where, extractWhere));
      }
      return Promise.resolve(rows).then(resolve, reject);
    };
    return query;
  };

  const db: Record<string, unknown> = {
    select: () => makeSelect(),
    insert: (table: object) => ({
      values: (values: unknown) => {
        state.inserts.push({ table, values });
        return Promise.resolve([]);
      },
    }),
    update: (table: object) => ({
      set: (values: Row) => {
        state.sets.push(values);
        return {
          where: (w: unknown) => {
            state.wheres.push({ table, where: w });
            return Promise.resolve([]);
          },
          returning: () => Promise.resolve([]),
          then: (
            resolve: (rows: Row[]) => unknown,
            reject: (err: unknown) => unknown,
          ) => Promise.resolve([]).then(resolve, reject),
        };
      },
    }),
    delete: (table: object) => ({
      where: (w: unknown) => {
        state.deletes.push({ table, where: w });
        return Promise.resolve([]);
      },
      then: (
        resolve: (rows: Row[]) => unknown,
        reject: (err: unknown) => unknown,
      ) => Promise.resolve([]).then(resolve, reject),
    }),
    execute: () => Promise.resolve([]),
    transaction: (fn: (tx: unknown) => Promise<unknown>) => fn(db),
    query: {},
  };

  const actual = jest.requireActual("@reading-advantage/db") as Record<string, unknown>;
  return { ...actual, db };
});

jest.mock("@/lib/session", () => ({
  getCurrentUser: jest.fn(),
}));

import { getCurrentUser } from "@/lib/session";
import { extractWhere } from "../xp-authority/helpers/stateful-db";
import * as usersRoute from "@/app/api/v1/users/route";
import * as activityAllRoute from "@/app/api/v1/activity/all/route";
import * as allStudentsRoute from "@/app/api/v1/classroom/all-students/route";
import * as xpBySchoolsRoute from "@/app/api/v1/system/dashboard/xpBySchools/route";
import * as adminDashboardRoute from "@/app/api/v1/admin/dashboard/route";

const mockedGetCurrentUser = getCurrentUser as jest.MockedFunction<
  typeof getCurrentUser
>;

const { licenses: licensesTable } = jest.requireMock<{ licenses: object }>(
  "@reading-advantage/db",
);

const SCHOOL_A = "school-a";
const SCHOOL_B = "school-b";
const LICENSE_A = "license-a";
const LICENSE_B = "license-b";

const SYSTEM_USER = {
  id: "u-system",
  username: "system",
  display_name: "System",
  email: "system@example.com",
  role: "SYSTEM",
  license_id: LICENSE_A,
};
const ADMIN_A = {
  id: "u-admin-a",
  username: "admin-a",
  display_name: "Admin A",
  email: "admin-a@example.com",
  role: "ADMIN",
  license_id: LICENSE_A,
  school_id: SCHOOL_A,
};
const ADMIN_NO_SCHOOL = {
  id: "u-admin-ns",
  username: "admin-ns",
  display_name: "Admin No School",
  email: "admin-ns@example.com",
  role: "ADMIN",
  license_id: LICENSE_A,
};
const ADMIN_NO_SCOPE = {
  id: "u-admin-none",
  username: "admin-none",
  display_name: "Admin No Scope",
  email: "admin-none@example.com",
  role: "ADMIN",
  license_id: "",
};
const TEACHER_A = {
  id: "u-teacher-a",
  username: "teacher-a",
  display_name: "Teacher A",
  email: "teacher-a@example.com",
  role: "TEACHER",
  license_id: LICENSE_A,
  school_id: SCHOOL_A,
};
const TEACHER_NO_SCHOOL = {
  id: "u-teacher-ns",
  username: "teacher-ns",
  display_name: "Teacher No School",
  email: "teacher-ns@example.com",
  role: "TEACHER",
  license_id: LICENSE_A,
};
const TEACHER_NO_SCOPE = {
  id: "u-teacher-none",
  username: "teacher-none",
  display_name: "Teacher No Scope",
  email: "teacher-none@example.com",
  role: "TEACHER",
  license_id: "",
};
const STUDENT = {
  id: "u-student",
  username: "student",
  display_name: "Student",
  email: "student@example.com",
  role: "STUDENT",
  license_id: LICENSE_A,
  school_id: SCHOOL_A,
};
const USER = {
  id: "u-user",
  username: "user",
  display_name: "User",
  email: "user@example.com",
  role: "USER",
  license_id: LICENSE_A,
  school_id: SCHOOL_A,
};

const ctx = { params: Promise.resolve({}) } as never;

/**
 * Builds a request for a route handler.
 * @param method The HTTP method.
 * @param url The request URL.
 * @param body An optional JSON body.
 * @returns The request.
 */
function makeReq(method: string, url: string, body?: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

/**
 * Reads the status of a route handler call.
 * @param call The handler call.
 * @returns The status code, or "throws" when the call rejects.
 */
async function statusOf(call: Promise<Response>): Promise<number | "throws"> {
  try {
    const res = await call;
    return res.status;
  } catch {
    return "throws";
  }
}

/**
 * Reads the JSON body of a route handler call.
 * @param call The handler call.
 * @returns The parsed body, or "throws" when the call rejects.
 */
async function bodyOf(call: Promise<Response>): Promise<unknown> {
  try {
    const res = await call;
    return await res.json();
  } catch {
    return "throws";
  }
}

/**
 * Signs the session in as one user.
 * @param user The session user.
 */
function signIn(user: Record<string, unknown>): void {
  mockedGetCurrentUser.mockResolvedValue(user as never);
}

/** Signs the session out. */
function signOut(): void {
  mockedGetCurrentUser.mockResolvedValue(null);
}

/**
 * Queues one result set per select of the next request.
 * @param results One array per awaited select, in call order.
 */
function queueSelects(...results: unknown[][]): void {
  for (const rows of results) {
    mockStaffState.selectRows.push(rows as Row[]);
  }
}

/** Reads the where arguments captured for one table.
 * @param table The Drizzle table object.
 * @returns The where arguments in call order.
 */
function wheresOn(table: object): unknown[] {
  return mockStaffState.wheres
    .filter((entry) => entry.table === table)
    .map((entry) => entry.where);
}

/**
 * True when one where argument holds table.key = value.
 * @param where The where argument.
 * @param table The Drizzle table object.
 * @param key The JS field name.
 * @param value The expected value.
 * @returns True when the equality condition exists.
 */
function whereHasEq(where: unknown, table: object, key: string, value: unknown): boolean {
  return extractWhere(where).and.some(
    (c) => c.type === "eq" && c.table === table && c.key === key && c.value === value,
  );
}

const teacherStudentRows = (): Row[] => [
  {
    id: "u-stud-a",
    name: "Student A",
    email: "stud-a@example.com",
    xp: 10,
    level: 2,
    cefrLevel: "A1",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-02"),
    licenseId: LICENSE_A,
    role: "STUDENT",
    schoolId: SCHOOL_A,
  },
  {
    id: "u-stud-b",
    name: "Student B",
    email: "stud-b@example.com",
    xp: 20,
    level: 3,
    cefrLevel: "A2",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-02"),
    licenseId: LICENSE_A,
    role: "STUDENT",
    schoolId: SCHOOL_B,
  },
];

/**
 * Queues the selects of getAllStudentList for one caller.
 * @param caller The session user.
 * @param students The student rows the query may return.
 */
function queueAllStudents(caller: Record<string, unknown>, students: Row[]): void {
  queueSelects(
    [{ userId: caller.id, licenseId: LICENSE_A }],
    [{ id: caller.id, licenseId: LICENSE_A }],
    [
      { userId: "u-stud-a", licenseId: LICENSE_A },
      { userId: "u-stud-b", licenseId: LICENSE_A },
    ],
    students,
    [{ userId: "u-stud-a", licenseId: LICENSE_A }, { userId: "u-stud-b", licenseId: LICENSE_A }],
  );
}

/**
 * Queues the selects of getAdminDashboard for one license.
 * @param licenseId The license row id.
 */
function queueAdminDashboard(licenseId: string): void {
  queueSelects(
    [{ id: licenseId, schoolName: "School A", maxUsers: 10, expiresAt: new Date("2027-01-01") }],
    [
      {
        id: "u-teacher-1",
        name: "Teacher One",
        email: "teacher1@example.com",
        role: "TEACHER",
        cefrLevel: "B1",
        xp: 5,
        level: 4,
        licenseId,
      },
    ],
    [{ xpEarned: 50 }],
    [],
  );
}

/**
 * Queues the selects of updateUserData for one target user.
 * @param target The target user row.
 */
function queueUpdateUser(target: Row): void {
  queueSelects(
    [target],
    [{ id: LICENSE_A, maxUsers: 10, expiresAt: new Date("2027-01-01"), schoolName: "School A" }],
    [{ licenseId: LICENSE_A, licenseUserCount: 0 }],
  );
}

beforeEach(() => {
  mockStaffState.selectRows = [];
  mockStaffState.wheres = [];
  mockStaffState.sets = [];
  mockStaffState.inserts = [];
  mockStaffState.deletes = [];
  mockedGetCurrentUser.mockReset();
  jest.spyOn(console, "log").mockImplementation(() => undefined);
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("GET /api/v1/users", () => {
  it("answers 403 to a caller with no session", async () => {
    signOut();
    const status = await statusOf(
      usersRoute.GET(makeReq("GET", "http://localhost.test/api/v1/users"), ctx),
    );
    expect(status).toBe(403);
  });

  it("lets a SYSTEM caller read the list of all schools", async () => {
    signIn(SYSTEM_USER);
    queueSelects([{ id: "u-1", name: "One", email: "one@example.com", role: "STUDENT" }]);
    const status = await statusOf(
      usersRoute.GET(makeReq("GET", "http://localhost.test/api/v1/users"), ctx),
    );
    expect(status).toBe(200);
  });

  it("answers 403 to an ADMIN, because no ADMIN screen calls this route", async () => {
    signIn(ADMIN_A);
    queueSelects([{ id: "u-1", name: "One", email: "one@example.com", role: "STUDENT" }]);
    const status = await statusOf(
      usersRoute.GET(makeReq("GET", "http://localhost.test/api/v1/users"), ctx),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a TEACHER, because no TEACHER screen calls this route", async () => {
    signIn(TEACHER_A);
    queueSelects([{ id: "u-1", name: "One", email: "one@example.com", role: "STUDENT" }]);
    const status = await statusOf(
      usersRoute.GET(makeReq("GET", "http://localhost.test/api/v1/users"), ctx),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a STUDENT", async () => {
    signIn(STUDENT);
    queueSelects([{ id: "u-1", name: "One", email: "one@example.com", role: "STUDENT" }]);
    const status = await statusOf(
      usersRoute.GET(makeReq("GET", "http://localhost.test/api/v1/users"), ctx),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a USER", async () => {
    signIn(USER);
    queueSelects([{ id: "u-1", name: "One", email: "one@example.com", role: "STUDENT" }]);
    const status = await statusOf(
      usersRoute.GET(makeReq("GET", "http://localhost.test/api/v1/users"), ctx),
    );
    expect(status).toBe(403);
  });

  it("keeps password material out of the SYSTEM response", async () => {
    signIn(SYSTEM_USER);
    queueSelects([
      {
        id: "u-1",
        name: "One",
        email: "one@example.com",
        role: "STUDENT",
        password: "stored-secret",
        token: "stored-token",
      },
    ]);
    const body = (await bodyOf(
      usersRoute.GET(makeReq("GET", "http://localhost.test/api/v1/users"), ctx),
    )) as { results?: Row[] };
    expect(Array.isArray(body.results)).toBe(true);
    expect(JSON.stringify(body)).not.toContain("stored-secret");
    expect(JSON.stringify(body)).not.toContain("stored-token");
  });
});

describe("POST /api/v1/users", () => {
  it("answers 403 to a caller with no session", async () => {
    signOut();
    const status = await statusOf(
      usersRoute.POST(makeReq("POST", "http://localhost.test/api/v1/users", {}), ctx),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a STUDENT", async () => {
    signIn(STUDENT);
    const status = await statusOf(
      usersRoute.POST(makeReq("POST", "http://localhost.test/api/v1/users", {}), ctx),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a USER", async () => {
    signIn(USER);
    const status = await statusOf(
      usersRoute.POST(makeReq("POST", "http://localhost.test/api/v1/users", {}), ctx),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to an ADMIN, because no ADMIN screen calls POST", async () => {
    signIn(ADMIN_A);
    const status = await statusOf(
      usersRoute.POST(makeReq("POST", "http://localhost.test/api/v1/users", {}), ctx),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a TEACHER, because no TEACHER screen calls POST", async () => {
    signIn(TEACHER_A);
    const status = await statusOf(
      usersRoute.POST(makeReq("POST", "http://localhost.test/api/v1/users", {}), ctx),
    );
    expect(status).toBe(403);
  });

  it("does not refuse a SYSTEM caller with 403", async () => {
    signIn(SYSTEM_USER);
    const status = await statusOf(
      usersRoute.POST(makeReq("POST", "http://localhost.test/api/v1/users", {}), ctx),
    );
    expect(status).not.toBe(403);
  });
});

describe("PATCH /api/v1/users", () => {
  it("answers 403 to a caller with no session", async () => {
    signOut();
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "TEACHER",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("lets a SYSTEM caller grant the SYSTEM role", async () => {
    signIn(SYSTEM_USER);
    queueUpdateUser({
      id: "u-target",
      email: "target@example.com",
      schoolId: SCHOOL_A,
      licenseId: LICENSE_A,
      role: "STUDENT",
    });
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "SYSTEM",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(200);
  });

  it("lets an ADMIN of the same school change a person", async () => {
    signIn(ADMIN_A);
    queueUpdateUser({
      id: "u-target",
      email: "target@example.com",
      schoolId: SCHOOL_A,
      licenseId: LICENSE_A,
      role: "STUDENT",
    });
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "TEACHER",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(200);
  });

  it("answers 403 to an ADMIN of another school, also with the same license", async () => {
    signIn(ADMIN_A);
    queueUpdateUser({
      id: "u-target",
      email: "target@example.com",
      schoolId: SCHOOL_B,
      licenseId: LICENSE_A,
      role: "STUDENT",
    });
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "TEACHER",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to an ADMIN who grants the SYSTEM role", async () => {
    signIn(ADMIN_A);
    queueUpdateUser({
      id: "u-target",
      email: "target@example.com",
      schoolId: SCHOOL_A,
      licenseId: LICENSE_A,
      role: "STUDENT",
    });
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "SYSTEM",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to an ADMIN who grants the SYSTEM role on the own record", async () => {
    signIn(ADMIN_A);
    queueUpdateUser({
      id: ADMIN_A.id,
      email: ADMIN_A.email,
      schoolId: SCHOOL_A,
      licenseId: LICENSE_A,
      role: "ADMIN",
    });
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: ADMIN_A.email,
          role: "SYSTEM",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("lets an ADMIN without a school change a person on the same license", async () => {
    signIn(ADMIN_NO_SCHOOL);
    queueUpdateUser({
      id: "u-target",
      email: "target@example.com",
      schoolId: null,
      licenseId: LICENSE_A,
      role: "STUDENT",
    });
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "TEACHER",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(200);
  });

  it("lets an ADMIN of a school change a school-less person on the same license", async () => {
    signIn(ADMIN_A);
    queueUpdateUser({
      id: "u-target",
      email: "target@example.com",
      schoolId: null,
      licenseId: LICENSE_A,
      role: "STUDENT",
    });
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "TEACHER",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(200);
  });

  it("answers 403 to an ADMIN without a school on another license", async () => {
    signIn(ADMIN_NO_SCHOOL);
    queueUpdateUser({
      id: "u-target",
      email: "target@example.com",
      schoolId: null,
      licenseId: LICENSE_B,
      role: "STUDENT",
    });
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "TEACHER",
          license_id: LICENSE_B,
        }),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to an ADMIN with no school and no license", async () => {
    signIn(ADMIN_NO_SCOPE);
    queueUpdateUser({
      id: "u-target",
      email: "target@example.com",
      schoolId: null,
      licenseId: LICENSE_B,
      role: "STUDENT",
    });
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "TEACHER",
          license_id: LICENSE_B,
        }),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a TEACHER", async () => {
    signIn(TEACHER_A);
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "TEACHER",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a STUDENT", async () => {
    signIn(STUDENT);
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "STUDENT",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a USER", async () => {
    signIn(USER);
    const status = await statusOf(
      usersRoute.PATCH(
        makeReq("PATCH", "http://localhost.test/api/v1/users", {
          email: "target@example.com",
          role: "USER",
          license_id: LICENSE_A,
        }),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("does not write a school field on an allowed change", async () => {
    signIn(ADMIN_A);
    queueUpdateUser({
      id: "u-target",
      email: "target@example.com",
      schoolId: SCHOOL_A,
      licenseId: LICENSE_A,
      role: "STUDENT",
    });
    await usersRoute.PATCH(
      makeReq("PATCH", "http://localhost.test/api/v1/users", {
        email: "target@example.com",
        role: "TEACHER",
        license_id: LICENSE_A,
      }),
      ctx,
    );
    const setValues = mockStaffState.sets;
    expect(setValues.length).toBeGreaterThan(0);
    for (const values of setValues) {
      expect(Object.keys(values)).not.toContain("schoolId");
      expect(Object.keys(values)).not.toContain("school_id");
    }
  });
});

describe("DELETE /api/v1/users", () => {
  const targetBody = (id: string) => ({ id });

  it("answers 403 to a caller with no session", async () => {
    signOut();
    const status = await statusOf(
      usersRoute.DELETE(
        makeReq("DELETE", "http://localhost.test/api/v1/users", targetBody("u-target")),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("lets a SYSTEM caller delete a person", async () => {
    signIn(SYSTEM_USER);
    queueSelects([
      { id: "u-target", schoolId: SCHOOL_A, role: "STUDENT" },
    ]);
    const status = await statusOf(
      usersRoute.DELETE(
        makeReq("DELETE", "http://localhost.test/api/v1/users", targetBody("u-target")),
        ctx,
      ),
    );
    expect(status).toBe(200);
  });

  it("answers 403 to an ADMIN of another school", async () => {
    signIn(ADMIN_A);
    queueSelects([{ id: "u-target", schoolId: SCHOOL_B, role: "STUDENT" }]);
    const status = await statusOf(
      usersRoute.DELETE(
        makeReq("DELETE", "http://localhost.test/api/v1/users", targetBody("u-target")),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to an ADMIN who deletes a person of the same school, because no screen calls DELETE", async () => {
    signIn(ADMIN_A);
    queueSelects([{ id: "u-target", schoolId: SCHOOL_A, role: "STUDENT" }]);
    const status = await statusOf(
      usersRoute.DELETE(
        makeReq("DELETE", "http://localhost.test/api/v1/users", targetBody("u-target")),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to an ADMIN who deletes the own record", async () => {
    signIn(ADMIN_A);
    queueSelects([{ id: ADMIN_A.id, schoolId: SCHOOL_A, role: "ADMIN" }]);
    const status = await statusOf(
      usersRoute.DELETE(
        makeReq("DELETE", "http://localhost.test/api/v1/users", targetBody(ADMIN_A.id)),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a TEACHER who deletes another person", async () => {
    signIn(TEACHER_A);
    queueSelects([{ id: "u-target", schoolId: SCHOOL_A, role: "STUDENT" }]);
    const status = await statusOf(
      usersRoute.DELETE(
        makeReq("DELETE", "http://localhost.test/api/v1/users", targetBody("u-target")),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a TEACHER who deletes the own record", async () => {
    signIn(TEACHER_A);
    queueSelects([{ id: TEACHER_A.id, schoolId: SCHOOL_A, role: "TEACHER" }]);
    const status = await statusOf(
      usersRoute.DELETE(
        makeReq("DELETE", "http://localhost.test/api/v1/users", targetBody(TEACHER_A.id)),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a STUDENT who deletes another person", async () => {
    signIn(STUDENT);
    queueSelects([{ id: "u-target", schoolId: SCHOOL_A, role: "STUDENT" }]);
    const status = await statusOf(
      usersRoute.DELETE(
        makeReq("DELETE", "http://localhost.test/api/v1/users", targetBody("u-target")),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a STUDENT who deletes the own record", async () => {
    signIn(STUDENT);
    queueSelects([{ id: STUDENT.id, schoolId: SCHOOL_A, role: "STUDENT" }]);
    const status = await statusOf(
      usersRoute.DELETE(
        makeReq("DELETE", "http://localhost.test/api/v1/users", targetBody(STUDENT.id)),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a USER who deletes the own record", async () => {
    signIn(USER);
    queueSelects([{ id: USER.id, schoolId: SCHOOL_A, role: "USER" }]);
    const status = await statusOf(
      usersRoute.DELETE(
        makeReq("DELETE", "http://localhost.test/api/v1/users", targetBody(USER.id)),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });
});

describe("GET /api/v1/activity/all", () => {
  it("answers 403 to a caller with no session", async () => {
    signOut();
    const status = await statusOf(
      activityAllRoute.GET(makeReq("GET", "http://localhost.test/api/v1/activity/all"), ctx),
    );
    expect(status).toBe(403);
  });

  const activityQueues = (): void => {
    queueSelects(
      [
        {
          id: "act-1",
          userId: "u-stud-a",
          activityType: "LESSON_FLASHCARD",
          targetId: "t-1",
          completed: true,
          createdAt: new Date("2026-12-01"),
          details: {},
          userName: "Student A",
          userEmail: "stud-a@example.com",
          userIdJoined: "u-stud-a",
        },
      ],
      [{ activityType: "LESSON_FLASHCARD", userId: "u-stud-a", count: 1 }],
    );
  };

  it("lets a SYSTEM caller read the list of all schools", async () => {
    signIn(SYSTEM_USER);
    activityQueues();
    const status = await statusOf(
      activityAllRoute.GET(makeReq("GET", "http://localhost.test/api/v1/activity/all"), ctx),
    );
    expect(status).toBe(200);
  });

  it("answers 403 to an ADMIN", async () => {
    signIn(ADMIN_A);
    activityQueues();
    const status = await statusOf(
      activityAllRoute.GET(makeReq("GET", "http://localhost.test/api/v1/activity/all"), ctx),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a TEACHER", async () => {
    signIn(TEACHER_A);
    activityQueues();
    const status = await statusOf(
      activityAllRoute.GET(makeReq("GET", "http://localhost.test/api/v1/activity/all"), ctx),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a STUDENT", async () => {
    signIn(STUDENT);
    activityQueues();
    const status = await statusOf(
      activityAllRoute.GET(makeReq("GET", "http://localhost.test/api/v1/activity/all"), ctx),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a USER", async () => {
    signIn(USER);
    activityQueues();
    const status = await statusOf(
      activityAllRoute.GET(makeReq("GET", "http://localhost.test/api/v1/activity/all"), ctx),
    );
    expect(status).toBe(403);
  });

  it("keeps the { data, summary } shape for a SYSTEM caller", async () => {
    signIn(SYSTEM_USER);
    activityQueues();
    const body = (await bodyOf(
      activityAllRoute.GET(makeReq("GET", "http://localhost.test/api/v1/activity/all"), ctx),
    )) as { data?: unknown; summary?: unknown };
    expect(Array.isArray(body.data)).toBe(true);
    expect(Array.isArray(body.summary)).toBe(true);
  });
});

describe("GET /api/v1/classroom/all-students", () => {
  it("answers 403 to a caller with no session", async () => {
    signOut();
    const status = await statusOf(
      allStudentsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/classroom/all-students"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("lets a SYSTEM caller read students of both schools", async () => {
    signIn(SYSTEM_USER);
    queueAllStudents(SYSTEM_USER, teacherStudentRows());
    const body = (await bodyOf(
      allStudentsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/classroom/all-students"),
        ctx,
      ),
    )) as { students?: Row[] };
    expect(body.students?.length).toBe(2);
    expect(JSON.stringify(body)).not.toContain("stored-secret");
  });

  it("keeps the student of the own school for a TEACHER of that school", async () => {
    signIn(TEACHER_A);
    queueAllStudents(TEACHER_A, teacherStudentRows());
    const body = (await bodyOf(
      allStudentsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/classroom/all-students"),
        ctx,
      ),
    )) as { students?: Row[] };
    expect(body.students?.some((s) => s.id === "u-stud-a")).toBe(true);
  });

  it("drops the student of another school for a TEACHER of that school, also with the same license", async () => {
    signIn(TEACHER_A);
    queueAllStudents(TEACHER_A, teacherStudentRows());
    const body = (await bodyOf(
      allStudentsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/classroom/all-students"),
        ctx,
      ),
    )) as { students?: Row[] };
    expect(body.students?.some((s) => s.id === "u-stud-b")).toBe(false);
  });

  it("drops the student of another school for an ADMIN of that school", async () => {
    signIn(ADMIN_A);
    queueAllStudents(ADMIN_A, teacherStudentRows());
    const body = (await bodyOf(
      allStudentsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/classroom/all-students"),
        ctx,
      ),
    )) as { students?: Row[] };
    expect(body.students?.some((s) => s.id === "u-stud-b")).toBe(false);
    expect(body.students?.some((s) => s.id === "u-stud-a")).toBe(true);
  });

  it("keeps a student of a school for a TEACHER without a school on the same license", async () => {
    signIn(TEACHER_NO_SCHOOL);
    queueAllStudents(TEACHER_NO_SCHOOL, teacherStudentRows());
    const body = (await bodyOf(
      allStudentsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/classroom/all-students"),
        ctx,
      ),
    )) as { students?: Row[] };
    expect(body.students?.length).toBeGreaterThan(0);
  });

  it("drops a student of another license for a TEACHER without a school", async () => {
    signIn(TEACHER_NO_SCHOOL);
    queueSelects(
      [{ userId: TEACHER_NO_SCHOOL.id, licenseId: LICENSE_A }],
      [{ id: TEACHER_NO_SCHOOL.id, licenseId: LICENSE_A }],
      [{ userId: "u-stud-a", licenseId: LICENSE_A }],
      [
        {
          id: "u-stud-b",
          name: "Student B",
          email: "stud-b@example.com",
          xp: 20,
          level: 3,
          cefrLevel: "A2",
          createdAt: new Date("2026-01-01"),
          updatedAt: new Date("2026-01-02"),
          licenseId: LICENSE_B,
          role: "STUDENT",
          schoolId: SCHOOL_B,
        },
      ],
      [],
    );
    const body = (await bodyOf(
      allStudentsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/classroom/all-students"),
        ctx,
      ),
    )) as { students?: Row[] };
    expect(body.students?.length).toBe(0);
  });

  it("gives no list to a TEACHER with no school and no license", async () => {
    signIn(TEACHER_NO_SCOPE);
    queueSelects(
      [],
      [{ id: TEACHER_NO_SCOPE.id, licenseId: null }],
    );
    const body = (await bodyOf(
      allStudentsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/classroom/all-students"),
        ctx,
      ),
    )) as { students?: Row[] };
    expect(body.students?.length).toBe(0);
  });

  it("answers 403 to a STUDENT", async () => {
    signIn(STUDENT);
    queueAllStudents(STUDENT, teacherStudentRows());
    const status = await statusOf(
      allStudentsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/classroom/all-students"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a USER", async () => {
    signIn(USER);
    queueAllStudents(USER, teacherStudentRows());
    const status = await statusOf(
      allStudentsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/classroom/all-students"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });
});

describe("GET /api/v1/system/dashboard/xpBySchools", () => {
  const schoolXpQueues = (): void => {
    queueSelects(
      [{ userId: "u-stud-a", licenseId: LICENSE_A }],
      [{ userId: "u-stud-a", xpEarned: 50 }],
      [{ id: LICENSE_A, schoolName: "School A" }],
    );
  };

  it("answers 403 to a caller with no session", async () => {
    signOut();
    const status = await statusOf(
      xpBySchoolsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/system/dashboard/xpBySchools"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("lets a SYSTEM caller read the list of all schools", async () => {
    signIn(SYSTEM_USER);
    schoolXpQueues();
    const status = await statusOf(
      xpBySchoolsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/system/dashboard/xpBySchools"),
        ctx,
      ),
    );
    expect(status).toBe(200);
  });

  it("answers 403 to an ADMIN, because no ADMIN screen calls this route", async () => {
    signIn(ADMIN_A);
    schoolXpQueues();
    const status = await statusOf(
      xpBySchoolsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/system/dashboard/xpBySchools"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a TEACHER, because no TEACHER screen calls this route", async () => {
    signIn(TEACHER_A);
    schoolXpQueues();
    const status = await statusOf(
      xpBySchoolsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/system/dashboard/xpBySchools"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a STUDENT", async () => {
    signIn(STUDENT);
    schoolXpQueues();
    const status = await statusOf(
      xpBySchoolsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/system/dashboard/xpBySchools"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a USER", async () => {
    signIn(USER);
    schoolXpQueues();
    const status = await statusOf(
      xpBySchoolsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/system/dashboard/xpBySchools"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("keeps the { data } shape for a SYSTEM caller", async () => {
    signIn(SYSTEM_USER);
    schoolXpQueues();
    const body = (await bodyOf(
      xpBySchoolsRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/system/dashboard/xpBySchools"),
        ctx,
      ),
    )) as { data?: Row[] };
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data?.[0]).toMatchObject({ school: "School A", xp: 50 });
  });
});

describe("GET /api/v1/admin/dashboard", () => {
  it("answers 403 to a caller with no session", async () => {
    signOut();
    const status = await statusOf(
      adminDashboardRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/admin/dashboard"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("lets a SYSTEM caller read a dashboard", async () => {
    signIn({ ...SYSTEM_USER, license_id: LICENSE_A });
    queueAdminDashboard(LICENSE_A);
    const status = await statusOf(
      adminDashboardRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/admin/dashboard"),
        ctx,
      ),
    );
    expect(status).toBe(200);
  });

  it("lets an ADMIN read the dashboard of the own license", async () => {
    signIn(ADMIN_A);
    queueAdminDashboard(LICENSE_A);
    const status = await statusOf(
      adminDashboardRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/admin/dashboard"),
        ctx,
      ),
    );
    expect(status).toBe(200);
  });

  it("keeps an ADMIN on the own license when another license is asked for", async () => {
    signIn(ADMIN_A);
    queueAdminDashboard(LICENSE_A);
    const body = (await bodyOf(
      adminDashboardRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/admin/dashboard?licenseId=" + LICENSE_B),
        ctx,
      ),
    )) as { data?: { license?: Row[] } };
    expect(body.data?.license?.[0]?.id).toBe(LICENSE_A);
    const licenseWheres = wheresOn(licensesTable);
    expect(licenseWheres.length).toBeGreaterThan(0);
    expect(whereHasEq(licenseWheres[0], licensesTable, "id", LICENSE_A)).toBe(true);
    expect(whereHasEq(licenseWheres[0], licensesTable, "id", LICENSE_B)).toBe(false);
  });

  it("answers 403 to a TEACHER, because no TEACHER screen calls this route", async () => {
    signIn(TEACHER_A);
    queueAdminDashboard(LICENSE_A);
    const status = await statusOf(
      adminDashboardRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/admin/dashboard"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a STUDENT", async () => {
    signIn(STUDENT);
    queueAdminDashboard(LICENSE_A);
    const status = await statusOf(
      adminDashboardRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/admin/dashboard"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a USER", async () => {
    signIn(USER);
    queueAdminDashboard(LICENSE_A);
    const status = await statusOf(
      adminDashboardRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/admin/dashboard"),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("keeps the { data } shape and drops password material for a SYSTEM caller", async () => {
    signIn({ ...SYSTEM_USER, license_id: LICENSE_A });
    queueAdminDashboard(LICENSE_A);
    const body = (await bodyOf(
      adminDashboardRoute.GET(
        makeReq("GET", "http://localhost.test/api/v1/admin/dashboard"),
        ctx,
      ),
    )) as { data?: Row };
    expect(body.data).toMatchObject({
      xpEarned: 50,
      teacherCount: 1,
    });
    expect(JSON.stringify(body)).not.toContain("stored-secret");
    expect(JSON.stringify(body)).not.toContain("password");
  });
});

describe("POST /api/v1/admin/dashboard", () => {
  it("answers 403 to a caller with no session", async () => {
    signOut();
    const status = await statusOf(
      adminDashboardRoute.POST(
        makeReq("POST", "http://localhost.test/api/v1/admin/dashboard", {}),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a STUDENT", async () => {
    signIn(STUDENT);
    const status = await statusOf(
      adminDashboardRoute.POST(
        makeReq("POST", "http://localhost.test/api/v1/admin/dashboard", {}),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a USER", async () => {
    signIn(USER);
    const status = await statusOf(
      adminDashboardRoute.POST(
        makeReq("POST", "http://localhost.test/api/v1/admin/dashboard", {}),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to an ADMIN, because no ADMIN screen calls POST", async () => {
    signIn(ADMIN_A);
    const status = await statusOf(
      adminDashboardRoute.POST(
        makeReq("POST", "http://localhost.test/api/v1/admin/dashboard", {}),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("answers 403 to a TEACHER, because no TEACHER screen calls POST", async () => {
    signIn(TEACHER_A);
    const status = await statusOf(
      adminDashboardRoute.POST(
        makeReq("POST", "http://localhost.test/api/v1/admin/dashboard", {}),
        ctx,
      ),
    );
    expect(status).toBe(403);
  });

  it("does not refuse a SYSTEM caller with 403", async () => {
    signIn(SYSTEM_USER);
    const status = await statusOf(
      adminDashboardRoute.POST(
        makeReq("POST", "http://localhost.test/api/v1/admin/dashboard", {}),
        ctx,
      ),
    );
    expect(status).not.toBe(403);
  });
});

describe("source: deleteAllUsers is not wired to a route", () => {
  it("keeps deleteAllUsers out of every API route file", () => {
    const root = path.join(__dirname, "../../app/api/v1");
    const routeFiles: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name === "route.ts") routeFiles.push(full);
      }
    };
    walk(root);
    expect(routeFiles.length).toBeGreaterThan(0);
    const wired = routeFiles.filter((file) =>
      fs.readFileSync(file, "utf8").includes("deleteAllUsers"),
    );
    expect(wired).toEqual([]);
  });
});
