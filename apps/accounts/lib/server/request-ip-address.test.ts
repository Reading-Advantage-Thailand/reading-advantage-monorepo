import { beforeEach, describe, expect, it, vi } from "vitest";

const requestHeaders = vi.hoisted(() => ({ value: new Headers() }));

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
  headers: async () => requestHeaders.value,
}));

import { requestIpAddress } from "./http";

describe("requestIpAddress", () => {
  beforeEach(() => {
    requestHeaders.value = new Headers();
  });

  it.each([
    ["192.0.2.7, 203.0.113.9", "203.0.113.9"],
    ["192.0.2.7, 198.51.100.4, 203.0.113.9", "203.0.113.9"],
    ["203.0.113.9", "203.0.113.9"],
    ["  203.0.113.9 , ", "203.0.113.9"],
  ])("reads the last entry of %j", async (forwarded, expected) => {
    requestHeaders.value.set("x-forwarded-for", forwarded);

    await expect(requestIpAddress()).resolves.toBe(expected);
  });

  it.each([[""], [" , "]])("returns unknown for the empty header %j", async (forwarded) => {
    requestHeaders.value.set("x-forwarded-for", forwarded);

    await expect(requestIpAddress()).resolves.toBe("unknown");
  });

  it("returns unknown without the header", async () => {
    await expect(requestIpAddress()).resolves.toBe("unknown");
  });
});
