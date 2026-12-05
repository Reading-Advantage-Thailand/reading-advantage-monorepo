/**
 * @jest-environment node
 */

import { NextRequest } from "next/server";

const mockExec = jest.fn();

jest.mock("child_process", () => ({
  exec: (...args: unknown[]) => mockExec(...args),
}));

import { POST } from "@/app/api/v1/demo/refresh/route";

const ACCESS_KEY = "test-demo-refresh-key";

function makeRequest(accessKey?: string): NextRequest {
  const headers: Record<string, string> = {};
  if (accessKey !== undefined) {
    headers["Access-Key"] = accessKey;
  }
  return new NextRequest(
    "http://localhost:3000/api/v1/demo/refresh",
    {
      method: "POST",
      headers,
    }
  );
}

function makeContext() {
  return { params: Promise.resolve({}) };
}

describe("POST /api/v1/demo/refresh (retired)", () => {
  const previousAccessKey = process.env.ACCESS_KEY;

  beforeEach(() => {
    mockExec.mockReset();
    process.env.ACCESS_KEY = ACCESS_KEY;
  });

  afterEach(() => {
    if (previousAccessKey === undefined) {
      delete process.env.ACCESS_KEY;
    } else {
      process.env.ACCESS_KEY = previousAccessKey;
    }
  });

  it("returns 410 with a retirement body and never shells out", async () => {
    const response = await POST(makeRequest(ACCESS_KEY), makeContext());
    const body = await response.json();

    expect(response.status).toBe(410);
    expect(body.error).toBe("demo refresh retired");
    expect(mockExec).not.toHaveBeenCalled();
  });

  it("still rejects requests without the access key", async () => {
    const response = await POST(makeRequest(), makeContext());

    expect(response.status).toBe(403);
    expect(mockExec).not.toHaveBeenCalled();
  });
});
