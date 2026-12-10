/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck DRAFT: the module under test does not exist until track 2 (red-tests.md).
import { describe, expect, it } from "vitest";
import { createDirectoryPort } from "../port.js";
import { NOW, insertedRows } from "./fixtures/directory-db.js";
import { LABELS, fx } from "./fixtures/load-fixture.js";
import { createMockDb } from "../../__tests__/mock-db.js";

/**
 * The port that `packages/domain/src/directory/port.ts` implements (spec 6.1).
 * The auth adapter defines `DirectoryPort`. The member names below are a draft
 * that red-tests.md lists.
 */
const PORT_MEMBERS = [
  "transaction",
  "lockPerson",
  "findLoginSubject",
  "adoptLegacyCredential",
  "replaceCredential",
  "resolveSignIn",
  "resolveStudentLogin",
  "createSession",
  "countLiveSessions",
  "deleteOtherSessions",
  "deleteOldestSessions",
  "deleteSessionByTokenHash",
  "deleteSessionsByClassLogin",
  "validateSession",
  "touchSession",
  "deleteExpiredSession",
  "setActiveSchool",
  "getRateLimit",
  "putRateLimit",
];

/** The session summary and the person of the first fixture student, as the one read returns them. */
function validationRow() {
  const person = fx("people", LABELS.studentA1);
  return {
    session: {
      id: "ses_live_0001",
      person_id: person.id,
      school_id: person.school_id,
      expires_at: "2026-12-10T17:00:00+07:00",
      auth_strength: "full",
      idle_timeout_seconds: 1800,
      last_seen_at: NOW.toISOString(),
      origin_program: "reading",
      class_id: null,
      class_login_session_id: null,
      created_at: NOW.toISOString(),
    },
    person,
    memberships: [],
    licences: [],
    seats: [],
    school: fx("schools", LABELS.schoolA),
  };
}

describe("port members (SES-13)", () => {
  it("SES-13: the domain port implements every member that the auth adapter calls", () => {
    const port = createDirectoryPort({ db: createMockDb() });
    for (const name of PORT_MEMBERS) {
      expect(typeof port[name], name).toBe("function");
    }
  });
});

describe("one read for each request (SES-7)", () => {
  it("SES-7: validateSession makes one read query", async () => {
    const db = createMockDb({ selectSequence: [[validationRow()]] });
    const port = createDirectoryPort({ db });

    await port.validateSession({ tokenHash: "a".repeat(64), program: "reading", now: NOW });

    expect(db.select).toHaveBeenCalledTimes(1);
  });

  it("SES-7: validateSession writes nothing by itself", async () => {
    const db = createMockDb({ selectSequence: [[validationRow()]] });
    const port = createDirectoryPort({ db });

    await port.validateSession({ tokenHash: "a".repeat(64), program: "reading", now: NOW });

    expect(db.insert).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
    expect(db.delete).not.toHaveBeenCalled();
  });

  it("SES-7: validateSession rejects when the database fails, so the adapter fails closed", async () => {
    const db = createMockDb();
    db.select.mockImplementation(() => {
      throw new Error("directory unreachable");
    });
    const port = createDirectoryPort({ db });

    await expect(
      port.validateSession({ tokenHash: "a".repeat(64), program: "reading", now: NOW }),
    ).rejects.toThrow();
  });
});

describe("session rows (SES-2, SES-3, SES-14)", () => {
  /** The session row that the adapter hands to the port. */
  const row = {
    token_hash: "b".repeat(64),
    person_id: "dir_person_a_0001",
    expires_at: "2026-12-10T17:00:00+07:00",
    auth_strength: "full",
    idle_timeout_seconds: 1800,
    origin_program: "reading",
    active_school_id: "00000000-0000-4000-8000-0000000000a1",
    class_id: null,
    class_login_session_id: null,
    ip_address: "203.0.113.9",
    user_agent: "vitest",
  };

  it("SES-2: createSession stores the token hash and no raw token column", async () => {
    const db = createMockDb({ insertReturning: [{ id: "ses-1" }] });
    const port = createDirectoryPort({ db });

    await port.createSession({ ...row, token: "raw-token-must-not-be-stored" });

    const stored = insertedRows(db)[0];
    expect(stored).toMatchObject({ token_hash: row.token_hash });
    expect(stored).not.toHaveProperty("token");
    expect(JSON.stringify(stored)).not.toContain("raw-token-must-not-be-stored");
  });

  it("SES-3: deleteOtherSessions deletes the other sessions of the person", async () => {
    const db = createMockDb();
    const port = createDirectoryPort({ db });

    await port.deleteOtherSessions({ personId: row.person_id });

    expect(db.delete).toHaveBeenCalledTimes(1);
  });

  it("SES-14: deleteSessionsByClassLogin deletes the code_only sessions of one class login", async () => {
    const db = createMockDb();
    const port = createDirectoryPort({ db });

    await port.deleteSessionsByClassLogin({
      classLoginSessionId: "00000000-0000-4000-8000-000000005001",
    });

    expect(db.delete).toHaveBeenCalledTimes(1);
  });
});

describe("rate limit rows (SES-16)", () => {
  it("SES-16: putRateLimit writes the row of one bucket in login_rate_limits", async () => {
    const db = createMockDb();
    const port = createDirectoryPort({ db });
    const bucket = {
      identifier: "fixturefox42",
      kind: "username",
      failed_count: 3,
      window_start: NOW.toISOString(),
      last_attempt_at: NOW.toISOString(),
    };

    await port.putRateLimit(bucket);

    expect(insertedRows(db)[0]).toMatchObject(bucket);
  });
});
