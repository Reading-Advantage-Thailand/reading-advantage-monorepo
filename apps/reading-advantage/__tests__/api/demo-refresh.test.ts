/**
 * @jest-environment node
 */

const mockExec = jest.fn();

jest.mock("child_process", () => ({
  exec: (...args: unknown[]) => mockExec(...args),
}));

jest.mock("@/server/services/demo-refresh-service", () => {
  const actual = jest.requireActual("@/server/services/demo-refresh-service");
  return { ...actual, resetDemoLearner: jest.fn() };
});

import { NextRequest } from "next/server";
import {
  DemoAccountAmbiguousError,
  DemoAccountNotFoundError,
  resetDemoLearner,
} from "@/server/services/demo-refresh-service";
import { POST } from "@/app/api/v1/demo/refresh/route";

const ACCESS_KEY = "test-demo-refresh-key";
const mockedReset = resetDemoLearner as jest.Mock;

function makeRequest(accessKey?: string): NextRequest {
  const headers: Record<string, string> = {};
  if (accessKey !== undefined) {
    headers["Access-Key"] = accessKey;
  }
  return new NextRequest("http://localhost:3000/api/v1/demo/refresh", {
    method: "POST",
    headers,
  });
}

function makeContext() {
  return { params: Promise.resolve({}) };
}

describe("POST /api/v1/demo/refresh", () => {
  const previousAccessKey = process.env.ACCESS_KEY;

  beforeEach(() => {
    mockExec.mockReset();
    mockedReset.mockReset();
    process.env.ACCESS_KEY = ACCESS_KEY;
  });

  afterEach(() => {
    if (previousAccessKey === undefined) {
      delete process.env.ACCESS_KEY;
    } else {
      process.env.ACCESS_KEY = previousAccessKey;
    }
  });

  it("returns 200 with reset counts for the demo user only", async () => {
    const deleted = { user_activity: 12, xp_logs: 30 };
    mockedReset.mockResolvedValue({ reset: true, userId: "demo-id", deleted });

    const response = await POST(makeRequest(ACCESS_KEY), makeContext());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ reset: true, userId: "demo-id", deleted });
    expect(mockedReset).toHaveBeenCalledTimes(1);
    expect(mockExec).not.toHaveBeenCalled();
  });

  it("rejects requests without the access key and never resets", async () => {
    const response = await POST(makeRequest(), makeContext());

    expect(response.status).toBe(403);
    expect(mockedReset).not.toHaveBeenCalled();
    expect(mockExec).not.toHaveBeenCalled();
  });

  it("returns 404 with no write when no demo user exists", async () => {
    mockedReset.mockRejectedValue(new DemoAccountNotFoundError());

    const response = await POST(makeRequest(ACCESS_KEY), makeContext());
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe("demo account not found");
    expect(mockExec).not.toHaveBeenCalled();
  });

  it("returns 409 with no write when two demo users exist", async () => {
    mockedReset.mockRejectedValue(new DemoAccountAmbiguousError());

    const response = await POST(makeRequest(ACCESS_KEY), makeContext());
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toBe("multiple demo accounts");
    expect(mockExec).not.toHaveBeenCalled();
  });
});
