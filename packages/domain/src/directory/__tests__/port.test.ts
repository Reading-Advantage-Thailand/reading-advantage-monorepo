/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck Draft test helpers keep untyped parameters and pass an extra token field to prove it is dropped (red-tests.md).
import { describe, expect, it } from "vitest";
import {
  directoryResolveStudentLoginResultSchema,
  directorySessionSummarySchema,
  toDirectoryRateLimitPortArgs,
} from "@reading-advantage/types/directory";
import { createDirectoryPort } from "../port.js";
import { NOW, insertedRows } from "./fixtures/directory-db.js";
import { LABELS, fx } from "./fixtures/load-fixture.js";
import { createMockDb } from "../../__tests__/mock-db.js";

/**
 * The port that `packages/domain/src/directory/port.ts` implements (spec 6.1).
 * The auth adapter defines `DirectoryPort`. The members are those of section
 * 18.1. The member names are the same in red-tests.md.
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
  "closeClassLogin",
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

describe("transaction scope (SES-3, SES-14, LCK-1)", () => {
  it("SES-14: transaction runs the body on one database transaction and returns its result", async () => {
    const db = createMockDb();
    const port = createDirectoryPort({ db });

    const result = await port.transaction(async (inner) => {
      expect(typeof inner.lockPerson).toBe("function");
      expect(typeof inner.deleteSessionsByClassLogin).toBe("function");
      return "done";
    });

    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(result).toBe("done");
  });

  it("SES-14: a throw inside the body rolls back, so the transaction rejects with the same error", async () => {
    const db = createMockDb();
    const port = createDirectoryPort({ db });

    await expect(
      port.transaction(async () => {
        throw new Error("delete failed");
      }),
    ).rejects.toThrow("delete failed");
  });

  it("SES-3: lockPerson takes a FOR UPDATE lock on the people row", async () => {
    const db = createMockDb({ selectSequence: [[{ id: "dir_person_a_0001" }]] });
    const port = createDirectoryPort({ db });

    await port.lockPerson({ personId: "dir_person_a_0001" });

    expect(db.forLock).toHaveBeenCalledWith("update");
  });
});

describe("session rows (SES-2, SES-3, SES-6, SES-14)", () => {
  /** The session row that the adapter hands to the port (section 18.1). */
  const row = {
    id: "ses_new_0001",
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

  it("SES-2: createSession stores the id and the token hash, returns nothing and holds no raw token column", async () => {
    const db = createMockDb({ insertReturning: [{ id: "ses_new_0001" }] });
    const port = createDirectoryPort({ db });

    const result = await port.createSession({ ...row, token: "raw-token-must-not-be-stored" });

    expect(result).toBeUndefined();
    const stored = insertedRows(db)[0];
    expect(stored).toMatchObject({ id: row.id, token_hash: row.token_hash });
    expect(stored).not.toHaveProperty("token");
    expect(JSON.stringify(stored)).not.toContain("raw-token-must-not-be-stored");
  });

  it("SES-3: deleteOtherSessions deletes the other sessions of the person", async () => {
    const db = createMockDb();
    const port = createDirectoryPort({ db });

    await port.deleteOtherSessions({ personId: row.person_id });

    expect(db.delete).toHaveBeenCalledTimes(1);
  });

  it("SES-6: deleteSessionByTokenHash deletes one row, and an unknown hash deletes none and raises no error", async () => {
    const db = createMockDb();
    const port = createDirectoryPort({ db });

    await expect(port.deleteSessionByTokenHash({ tokenHash: "c".repeat(64) })).resolves.toBeUndefined();

    expect(db.delete).toHaveBeenCalledTimes(1);
    expect(db.insert).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  it("SES-14: deleteSessionsByClassLogin deletes the code_only sessions of one class login", async () => {
    const db = createMockDb();
    const port = createDirectoryPort({ db });

    await port.deleteSessionsByClassLogin({
      classLoginSessionId: "00000000-0000-4000-8000-000000005001",
    });

    expect(db.delete).toHaveBeenCalledTimes(1);
  });

  it("SES-14: closeClassLogin sets closed_at to now where it is null and deletes nothing", async () => {
    const db = createMockDb({ updateReturning: [{ id: "00000000-0000-4000-8000-000000005001" }] });
    const port = createDirectoryPort({ db });

    await port.closeClassLogin({
      classLoginSessionId: "00000000-0000-4000-8000-000000005001",
      now: NOW,
    });

    expect(db.update).toHaveBeenCalledTimes(1);
    const set = db.update.mock.results[0].value.set;
    expect(set).toHaveBeenCalledTimes(1);
    expect(Object.keys(set.mock.calls[0][0])).toEqual(["closed_at"]);
    expect(new Date(set.mock.calls[0][0].closed_at).getTime()).toBe(NOW.getTime());
    expect(db.delete).not.toHaveBeenCalled();
  });

  it("SES-14: a second closeClassLogin changes nothing and raises no error", async () => {
    // The update runs `where closed_at is null`, so a closed login matches no row.
    const db = createMockDb({ updateReturning: [] });
    const port = createDirectoryPort({ db });

    await expect(
      port.closeClassLogin({
        classLoginSessionId: "00000000-0000-4000-8000-000000005001",
        now: NOW,
      }),
    ).resolves.toBeUndefined();
  });
});

describe("validateSession result (SES-7, SES-15)", () => {
  it("SES-7: an unknown token hash gives null", async () => {
    const db = createMockDb({ selectSequence: [[]] });
    const port = createDirectoryPort({ db });

    expect(
      await port.validateSession({ tokenHash: "d".repeat(64), program: "reading", now: NOW }),
    ).toBeNull();
  });

  it("SES-7: the result holds the members of section 18.1 and a session summary that parses", async () => {
    const db = createMockDb({ selectSequence: [[validationRow()]] });
    const port = createDirectoryPort({ db });

    const result = await port.validateSession({
      tokenHash: "a".repeat(64),
      program: "reading",
      now: NOW,
    });

    expect(Object.keys(result).sort()).toEqual(
      [
        "access",
        "classLogin",
        "liveMembershipForActiveSchool",
        "person",
        "role",
        "schoolVersion",
        "session",
      ].sort(),
    );
    directorySessionSummarySchema.parse(result.session);
    expect(JSON.stringify(result)).not.toMatch(/token_hash|password/);
  });
});

describe("student sign-in (SES-10, SES-14)", () => {
  const METHODS = [
    ["picture_password", { classCode: "FIXTURE-CODE", studentId: "dir_person_a_0001", pictures: [3, 1, 4] }],
    ["qr_card", { token: "card-token-value" }],
    ["class_code_name", { classCode: "FIXTURE-CODE", studentId: "dir_person_a_0001" }],
  ];

  it.each(METHODS)("SES-10: %s gives null when no row matches", async (method, fields) => {
    const db = createMockDb({ selectSequence: [[]] });
    const port = createDirectoryPort({ db });

    expect(
      await port.resolveStudentLogin({ method, program: "primary", now: NOW, ...fields }),
    ).toBeNull();
    expect(db.insert).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  it("SES-14: class_code_name gives the person and a class login that parse with the contract", async () => {
    const person = fx("people", LABELS.studentA1);
    const classLogin = fx("class_login_sessions", "fx-class-login-science-1");
    const { label: _label, ...login } = classLogin;
    // Draft script: the live class login of the class code, then the student of that class.
    const db = createMockDb({ selectSequence: [[login], [person]] });
    const port = createDirectoryPort({ db });

    const result = await port.resolveStudentLogin({
      method: "class_code_name",
      program: "science",
      now: NOW,
      classCode: "FIXTURE-CODE",
      studentId: person.id,
    });

    directoryResolveStudentLoginResultSchema.parse(result);
    // The success member names its outcome. Narrow on the outcome
    // before the person and classLogin reads.
    expect(result !== null && "outcome" in result ? result.outcome : undefined).toBe("signed_in");
    if (result === null || !("outcome" in result) || result.outcome !== "signed_in") {
      throw new Error("expected a signed_in result");
    }
    expect(result.classLogin).not.toBeNull();
    expect(result.person.id).toBe(person.id);
    expect(JSON.stringify(result)).not.toMatch(/password|token|hash/i);
  });
});

describe("rate limit rows (SES-16)", () => {
  /** The row of one bucket. `identifier` is the bare key and carries no `kind:` prefix. */
  const bucket = {
    identifier: "bluetiger47",
    kind: "username",
    failed_count: 3,
    window_start: NOW.toISOString(),
    last_attempt_at: NOW.toISOString(),
  };

  it("SES-16: putRateLimit writes the row of one bucket in login_rate_limits", async () => {
    const db = createMockDb();
    const port = createDirectoryPort({ db });

    await port.putRateLimit(bucket);

    expect(insertedRows(db)[0]).toMatchObject(bucket);
    expect(insertedRows(db)[0].identifier).not.toContain(":");
  });

  it("SES-16: getRateLimit takes kind and identifier and returns the row", async () => {
    const db = createMockDb({ selectSequence: [[bucket]] });
    const port = createDirectoryPort({ db });

    const found = await port.getRateLimit(
      toDirectoryRateLimitPortArgs({ kind: "username", key: "bluetiger47" }),
    );

    expect(found).toMatchObject(bucket);
    expect(db.select).toHaveBeenCalledTimes(1);
  });

  it("SES-16: getRateLimit gives null when no row of the bucket exists", async () => {
    const db = createMockDb({ selectSequence: [[]] });
    const port = createDirectoryPort({ db });

    expect(await port.getRateLimit({ kind: "ip", identifier: "203.0.113.9" })).toBeNull();
  });
});
