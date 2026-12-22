import { describe, it, expect, vi } from "vitest";
import type { DB } from "@reading-advantage/db";
import { createMockDb } from "./mock-db.js";
import { startStudentSession } from "../student-login/session.js";

const recordAuditEvent = vi.hoisted(() => vi.fn());
vi.mock("@reading-advantage/auth", async (orig) => ({
  ...(await orig<typeof import("@reading-advantage/auth")>()),
  recordAuditEvent,
}));

/**
 * The student session caller applies the account request metadata policy.
 */

const NOW = new Date("2026-10-05T01:00:00Z");
const USER_AGENT_512 = "a".repeat(512);
const IP_64 = "7".repeat(64);

/** The adapter double of the rows: it records the request it receives. */
function makeAdapter() {
  return {
    session: {
      create: vi.fn(async (request: { authStrength?: "full" | "code_only" }) => ({
        token: "c".repeat(64),
        expiresAt: new Date(NOW.getTime() + 1000).toISOString(),
        authStrength: request.authStrength ?? "full",
      })),
    },
  };
}

/** Runs one student sign-in with the given request metadata. */
async function signIn(meta: { ip: string | null; userAgent: string | null }) {
  const adapter = makeAdapter();
  const db = createMockDb();
  await startStudentSession({
    db: db as unknown as DB,
    userId: "stu-1",
    meta,
    authStrength: "code_only",
    method: "code_only",
    now: NOW,
    adapter,
  });
  return adapter;
}

describe("startStudentSession applies the account request metadata policy", () => {
  it("Bounds the request header", async () => {
    const adapter = await signIn({ ip: "1.1.1.1", userAgent: `${USER_AGENT_512}z` });

    expect(adapter.session.create).toHaveBeenCalledWith(
      expect.objectContaining({ userAgent: USER_AGENT_512 }),
    );
    expect(recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ userAgent: USER_AGENT_512 }),
      expect.objectContaining({ action: "auth:login" }),
    );
  });

  it("Bounds the network identifier", async () => {
    const adapter = await signIn({ ip: `${IP_64}7`, userAgent: "ua" });

    const request = adapter.session.create.mock.calls[0][0] as Record<string, unknown>;
    expect(request.ipAddress).toBe(IP_64);
    expect(request.userAgent).toBe("ua");
    expect(recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ ipAddress: IP_64 }),
      expect.objectContaining({ action: "auth:login" }),
    );
  });

  it("Preserves metadata within the policy", async () => {
    const adapter = await signIn({ ip: IP_64, userAgent: USER_AGENT_512 });

    expect(adapter.session.create).toHaveBeenCalledWith(
      expect.objectContaining({ ipAddress: IP_64, userAgent: USER_AGENT_512 }),
    );
  });
});
