import { describe, expect, it } from "vitest";
import {
  directoryRateLimitCheckSchema,
  directoryRateLimitRequestSchema,
} from "../rate-limit.js";

describe("directory rate limit request (SES-16)", () => {
  it("accepts a username bucket and an IP bucket", () => {
    expect(
      directoryRateLimitRequestSchema.safeParse({ kind: "username", key: "bluetiger47" }).success,
    ).toBe(true);
    expect(
      directoryRateLimitRequestSchema.safeParse({ kind: "ip", key: "203.0.113.9" }).success,
    ).toBe(true);
  });

  it("refuses a bucket kind outside username and ip", () => {
    expect(
      directoryRateLimitRequestSchema.safeParse({ kind: "device", key: "x" }).success,
    ).toBe(false);
  });

  it("refuses an empty key", () => {
    expect(
      directoryRateLimitRequestSchema.safeParse({ kind: "username", key: "" }).success,
    ).toBe(false);
  });
});

describe("directory rate limit check (SES-16)", () => {
  it("accepts an allowed check with the attempts that remain", () => {
    const parsed = directoryRateLimitCheckSchema.parse({ allowed: true, remaining: 4 });
    expect(parsed.retry_after_seconds).toBeNull();
  });

  it("accepts a refused check with the time that remains in the window", () => {
    const result = directoryRateLimitCheckSchema.safeParse({
      allowed: false,
      remaining: 0,
      retry_after_seconds: 540,
    });
    expect(result.success).toBe(true);
  });

  it("refuses an allowed check that holds a retry time", () => {
    const result = directoryRateLimitCheckSchema.safeParse({
      allowed: true,
      remaining: 3,
      retry_after_seconds: 60,
    });
    expect(result.success).toBe(false);
  });

  it("refuses a negative count of remaining attempts", () => {
    expect(
      directoryRateLimitCheckSchema.safeParse({ allowed: true, remaining: -1 }).success,
    ).toBe(false);
  });
});
