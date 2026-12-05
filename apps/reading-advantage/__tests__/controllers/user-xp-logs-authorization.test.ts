/**
 * Guard test: GET /api/v1/users/:id/xp-logs route authorization on master.
 *
 * Track: reading_standard_base_20261126. Task: P4.8d (master port).
 *
 * Rule under test (read-only, already correct on master):
 * - `protect` in `server/controllers/auth-controller.ts:17` rejects callers
 *   with no session (403).
 * - `getUserXpLogs` in `server/controllers/user-controller.ts:1352` calls
 *   `assertSelfOrAllowedStaff` (`auth-controller.ts:123`) before any query:
 *   self passes; SYSTEM passes globally; ADMIN passes only in the same
 *   school; TEACHER passes only for students in their classes; any other
 *   caller (including a STUDENT reading another student's id) gets 403.
 *
 * This file passes at HEAD. It proves the route guard holds while the two
 * Red files prove the data defects.
 *
 * @jest-environment node
 */
import { NextRequest } from "next/server";

jest.mock("@/lib/session", () => ({ getCurrentUser: jest.fn() }));

import { getUserXpLogs } from "@/server/controllers/user-controller";
import type { ExtendedNextRequest } from "@/server/controllers/auth-controller";

const STUDENT_A = "u-auth-student-a";
const STUDENT_B = "u-auth-student-b";

/**
 * Builds a signed-in student request for another student's xp-logs route.
 * @returns A request whose session user is STUDENT_A and whose route id is STUDENT_B.
 */
function otherStudentRequest(): ExtendedNextRequest {
  const req = new NextRequest(`http://localhost.test/api/v1/users/${STUDENT_B}/xp-logs`, {
    method: "GET",
  }) as ExtendedNextRequest;
  req.session = { user: { id: STUDENT_A, role: "STUDENT", school_id: "school-1" } } as never;
  return req;
}

/**
 * Builds a request with no session user.
 * @returns A request with no session for the xp-logs route.
 */
function noSessionRequest(): ExtendedNextRequest {
  const req = new NextRequest(`http://localhost.test/api/v1/users/${STUDENT_B}/xp-logs`, {
    method: "GET",
  }) as ExtendedNextRequest;
  return req;
}

const otherCtx = { params: Promise.resolve({ id: STUDENT_B }) } as never;

beforeEach(() => {
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("getUserXpLogs route authorization (P4.8d guard)", () => {
  it("answers 403 when a student reads another student's id", async () => {
    const res = (await getUserXpLogs(otherStudentRequest(), otherCtx)) as unknown as Response;

    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.message).toMatch(/Forbidden/);
  });

  it("answers 403 when no session user is present", async () => {
    const res = (await getUserXpLogs(noSessionRequest(), otherCtx)) as unknown as Response;

    expect(res.status).toBe(403);
  });
});
