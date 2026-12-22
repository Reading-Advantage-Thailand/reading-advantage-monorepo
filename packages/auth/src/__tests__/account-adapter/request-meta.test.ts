import { describe, expect, it } from "vitest";
import {
  ACCOUNT_IP_MAX_LENGTH,
  ACCOUNT_USER_AGENT_MAX_LENGTH,
  boundAccountRequestMeta,
} from "../../account-adapter/request-meta.js";

/**
 * Unit rows of the request metadata cut (FR-1).
 *
 * The contracts of `contracts.ts` stay strict. These rows prove the cut that
 * the callers apply before they call the adapter.
 */

const USER_AGENT_512 = "u".repeat(512);
const IP_64 = "1".repeat(64);

describe("boundAccountRequestMeta", () => {
  it("keeps the two limits that the contracts use", () => {
    expect(ACCOUNT_IP_MAX_LENGTH).toBe(64);
    expect(ACCOUNT_USER_AGENT_MAX_LENGTH).toBe(512);
  });

  it("cuts a User-Agent of 513 characters to its first 512", () => {
    expect(boundAccountRequestMeta({ userAgent: `${USER_AGENT_512}x` }).userAgent).toBe(USER_AGENT_512);
  });

  it("keeps a User-Agent of 512 characters unchanged", () => {
    expect(boundAccountRequestMeta({ userAgent: USER_AGENT_512 }).userAgent).toBe(USER_AGENT_512);
  });

  it("cuts an IP of 65 characters to its first 64", () => {
    expect(boundAccountRequestMeta({ ip: `${IP_64}1` }).ip).toBe(IP_64);
  });

  it("does not end a cut User-Agent in half of a surrogate pair", () => {
    const head = "u".repeat(511);
    expect(boundAccountRequestMeta({ userAgent: `${head}\u{1F600}` }).userAgent).toBe(head);
  });

  it("keeps an IP of 64 characters unchanged", () => {
    expect(boundAccountRequestMeta({ ip: IP_64 }).ip).toBe(IP_64);
  });

  it("drops empty, null and undefined values", () => {
    expect(boundAccountRequestMeta({ ip: "", userAgent: "" })).toEqual({});
    expect(boundAccountRequestMeta({ ip: null, userAgent: null })).toEqual({});
    expect(boundAccountRequestMeta({})).toEqual({});
  });

  it("keeps both values when both fit", () => {
    expect(boundAccountRequestMeta({ ip: "203.0.113.9", userAgent: "vitest" })).toEqual({
      ip: "203.0.113.9",
      userAgent: "vitest",
    });
  });
});
