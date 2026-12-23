/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { createSession as legacyCreateSession } from "../../session.js";
import { hashPassword } from "../../password.js";
import { LABELS, fx, rows, scenario } from "./fixtures/load-fixture.js";
import { makeLocalDb } from "./fixtures/make-local-db.js";
import {
  NOW,
  PERSON_ID,
  SCHOOL_ID,
  makeAdapter,
  makeLocalAdapter,
  makePort,
  passwordLogin,
  readyLogin,
  validation,
} from "./fixtures/make-adapter.js";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

let hash: string;
beforeAll(async () => {
  hash = await hashPassword("correct-horse-battery");
});

/** Reads the first session row that the port received. */
function createdRow(port: any) {
  return port.createSession.mock.calls[0][0];
}

describe("session token storage (SES-2)", () => {
  it("SES-2: a login returns a 32 byte hex token and stores only its SHA-256 hash", async () => {
    const { adapter, port } = readyLogin(hash);

    const result = await adapter.login(passwordLogin());

    expect(result.token).toMatch(/^[0-9a-f]{64}$/);
    const row = createdRow(port);
    expect(row.token_hash).toBe(createHash("sha256").update(result.token).digest("hex"));
    expect(row).not.toHaveProperty("token");
    expect(row).not.toHaveProperty("password");
  });

  it("SES-2: the adapter makes the session id as random text and createSession returns nothing (section 18.1)", async () => {
    const first = readyLogin(hash);
    const second = readyLogin(hash);

    const result = await first.adapter.login(passwordLogin());
    await second.adapter.login(passwordLogin());

    const row = createdRow(first.port);
    expect(typeof row.id).toBe("string");
    expect(row.id.length).toBeGreaterThan(0);
    expect(row.id).not.toBe(result.token);
    expect(row.id).not.toBe(row.token_hash);
    expect(row.id).not.toBe(createdRow(second.port).id);
    // The port returns void, so the login result needs no value from the call.
    await expect(first.port.createSession.mock.results[0].value).resolves.toBeUndefined();
    expect(result.token).toMatch(/^[0-9a-f]{64}$/);
  });

  it("SES-2: createSession gets exactly the fields of section 18.1", async () => {
    const { adapter, port } = readyLogin(hash);

    await adapter.login(passwordLogin());

    expect(Object.keys(createdRow(port)).sort()).toEqual(
      [
        "id",
        "token_hash",
        "person_id",
        "expires_at",
        "auth_strength",
        "idle_timeout_seconds",
        "origin_program",
        "active_school_id",
        "class_id",
        "class_login_session_id",
        "ip_address",
        "user_agent",
      ].sort(),
    );
    expect(createdRow(port)).toMatchObject({
      person_id: PERSON_ID,
      origin_program: "reading",
      ip_address: "203.0.113.9",
      user_agent: "vitest",
    });
  });

  it("SES-2: two sign-ins make two different tokens", async () => {
    const first = await readyLogin(hash).adapter.login(passwordLogin());
    const second = await readyLogin(hash).adapter.login(passwordLogin());
    expect(first.token).not.toBe(second.token);
  });

  it("SES-2: no token, hash or password enters a session row or an audit row", async () => {
    const { adapter, port, audit } = readyLogin(hash);

    const result = await adapter.login(passwordLogin());

    const audited = JSON.stringify(audit.record.mock.calls);
    const tokenHash = createdRow(port).token_hash;
    expect(audited).not.toContain(result.token);
    expect(audited).not.toContain(tokenHash);
    expect(audited).not.toContain("correct-horse-battery");
    expect(JSON.stringify(createdRow(port))).not.toContain("correct-horse-battery");
  });
});

describe("local session token storage (SES-2, D17)", () => {
  const USER_ROW = {
    id: "user-1",
    username: "bluetiger47",
    name: "Student A1",
    role: "STUDENT",
    schoolId: SCHOOL_ID,
    xp: 0,
    level: 1,
    cefrLevel: "A1",
  };

  /** The one assertion body of the dual run (test-strategy 4, CHAR). */
  function expectTokenHashOnly(token: string, inserts: Array<{ values?: Record<string, unknown> }>) {
    expect(inserts).toHaveLength(1);
    const values = inserts[0].values ?? {};
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(values.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(values.token ?? null).toBeNull();
    expect(Object.keys(values)).not.toContain("token");
  }

  it("CHAR: the legacy createSession writes token_hash and leaves the legacy token column null (pass side of SES-2 local)", async () => {
    const local = makeLocalDb({ users: [USER_ROW] });

    const result = await legacyCreateSession(local.db as any, "user-1", {});

    expectTokenHashOnly(
      result.token,
      local.allWrites().filter((write) => write.table === "sessions" && write.op === "insert"),
    );
  });

  it("SES-2: local mode writes token_hash and leaves the legacy token column null", async () => {
    const { adapter, local } = makeLocalAdapter({ users: [USER_ROW] });

    const result = await adapter.session.create({
      userId: "user-1",
      program: "reading",
      executor: local.db,
    });

    expectTokenHashOnly(
      result.token,
      local.allWrites().filter((write) => write.table === "sessions" && write.op === "insert"),
    );
  });
});

describe("student session policy (SES-3)", () => {
  it("SES-3: a student sign-in sets 30 minutes idle and the 17:00 Bangkok end", async () => {
    const { adapter, port } = readyLogin(hash, "STUDENT");

    await adapter.login(passwordLogin());

    const row = createdRow(port);
    expect(row.idle_timeout_seconds).toBe(1800);
    expect(new Date(row.expires_at).getTime()).toBe(
      new Date("2026-12-10T17:00:00+07:00").getTime(),
    );
    expect(row.auth_strength).toBe("full");
  });

  it("SES-3: a sign-in at 16:59:59 Bangkok ends at 17:00 the same day", async () => {
    const { adapter, port } = readyLogin(hash, "STUDENT", {
      now: new Date("2026-12-10T16:59:59+07:00"),
    });

    await adapter.login(passwordLogin());

    expect(new Date(createdRow(port).expires_at).getTime()).toBe(
      new Date("2026-12-10T17:00:00+07:00").getTime(),
    );
  });

  it("SES-3: a sign-in at 17:00:00 Bangkok ends at 17:00 the next day (SES-15)", async () => {
    const { adapter, port } = readyLogin(hash, "STUDENT", {
      now: new Date("2026-12-10T17:00:00+07:00"),
    });

    await adapter.login(passwordLogin());

    expect(new Date(createdRow(port).expires_at).getTime()).toBe(
      new Date("2026-12-11T17:00:00+07:00").getTime(),
    );
  });

  it("SES-3: the student policy applies to every program, not to Primary alone", async () => {
    const { adapter, port } = readyLogin(hash, "STUDENT");

    await adapter.login(passwordLogin({ program: "science" }));

    expect(createdRow(port).idle_timeout_seconds).toBe(1800);
  });

  it("SES-3: a new student sign-in deletes the other sessions in the same transaction under the person lock", async () => {
    const { adapter, port } = readyLogin(hash, "STUDENT");

    await adapter.login(passwordLogin());

    expect(port.transaction).toHaveBeenCalledTimes(1);
    expect(port.lockPerson).toHaveBeenCalledWith({ personId: PERSON_ID });
    expect(port.deleteOtherSessions).toHaveBeenCalledWith({ personId: PERSON_ID });
    const [lock, wipe, create] = [
      port.lockPerson.mock.invocationCallOrder[0],
      port.deleteOtherSessions.mock.invocationCallOrder[0],
      port.createSession.mock.invocationCallOrder[0],
    ];
    expect(lock).toBeLessThan(wipe);
    expect(wipe).toBeLessThan(create);
  });
});

describe("teacher and admin session policy (SES-4)", () => {
  it.each(["TEACHER", "ADMIN"])("SES-4: a %s session lasts 7 days with no idle limit", async (role) => {
    const { adapter, port } = readyLogin(hash, role);

    await adapter.login(passwordLogin());

    const row = createdRow(port);
    expect(new Date(row.expires_at).getTime()).toBe(NOW.getTime() + 7 * DAY);
    expect(row.idle_timeout_seconds ?? null).toBeNull();
    expect(port.deleteOtherSessions).not.toHaveBeenCalled();
  });

  it("SES-4: a sign-in with 10 live sessions ends the oldest first", async () => {
    const { adapter, port } = readyLogin(hash, "TEACHER");
    port.countLiveSessions.mockResolvedValue(10);

    await adapter.login(passwordLogin());

    // The trim carries the explicit cap instant of the count.
    expect(port.deleteOldestSessions).toHaveBeenCalledWith({ personId: PERSON_ID, keep: 9, now: NOW });
    expect(port.createSession).toHaveBeenCalledTimes(1);
  });

  it("SES-4: the cap counts the sessions with expires_at after now (SES-15)", async () => {
    const { adapter, port } = readyLogin(hash, "TEACHER");

    await adapter.login(passwordLogin());

    expect(port.countLiveSessions).toHaveBeenCalledWith({ personId: PERSON_ID, now: NOW });
  });

  it("SES-4: a sign-in with 9 live sessions ends none", async () => {
    const { adapter, port } = readyLogin(hash, "TEACHER");
    port.countLiveSessions.mockResolvedValue(9);

    await adapter.login(passwordLogin());

    expect(port.deleteOldestSessions).not.toHaveBeenCalled();
  });
});

describe("creation and cookie lifetime (SES-15)", () => {
  it.each(["STUDENT", "TEACHER", "ADMIN"])(
    "SES-15: a %s session is created in one transaction under a person lock",
    async (role) => {
      const { adapter, port } = readyLogin(hash, role);

      await adapter.login(passwordLogin());

      expect(port.transaction).toHaveBeenCalledTimes(1);
      expect(port.lockPerson).toHaveBeenCalledWith({ personId: PERSON_ID });
      expect(port.lockPerson.mock.invocationCallOrder[0]).toBeLessThan(
        port.createSession.mock.invocationCallOrder[0],
      );
    },
  );

  it("SES-15: the cookie Expires equals the session expires_at", async () => {
    const { adapter, port } = readyLogin(hash, "TEACHER");

    const result = await adapter.login(passwordLogin());

    expect(new Date(result.cookie.expires).getTime()).toBe(
      new Date(createdRow(port).expires_at).getTime(),
    );
    expect(result.cookie.name).toBe("__Secure-ra_session");
  });
});

describe("session end and idle boundaries (SES-15)", () => {
  /** Runs one request over a session row with the given times. */
  async function request(session: Record<string, unknown>, now = NOW) {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation({ session }));
    const { adapter } = makeAdapter(port, { now });
    const user = await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} });
    return { user, port };
  }

  it("SES-15: a session is valid while expires_at is not before now", async () => {
    const { user, port } = await request({ expires_at: NOW.toISOString() });
    expect(user).not.toBeNull();
    expect(port.deleteExpiredSession).not.toHaveBeenCalled();
  });

  it("SES-15: the first request after expires_at refuses and deletes the row", async () => {
    const { user, port } = await request({ expires_at: new Date(NOW.getTime() - 1).toISOString() });
    expect(user).toBeNull();
    expect(port.deleteExpiredSession).toHaveBeenCalledWith({ sessionId: "ses-live-1" });
  });

  it("SES-15: idle for exactly 30 minutes is still valid", async () => {
    const { user } = await request({
      idle_timeout_seconds: 1800,
      last_seen_at: new Date(NOW.getTime() - 30 * MINUTE).toISOString(),
    });
    expect(user).not.toBeNull();
  });

  it("SES-15: idle for 30 minutes and 1 second ends the session", async () => {
    const { user } = await request({
      idle_timeout_seconds: 1800,
      last_seen_at: new Date(NOW.getTime() - 30 * MINUTE - 1000).toISOString(),
    });
    expect(user).toBeNull();
  });

  it("SES-15: with no last_seen_at the idle clock starts at created_at", async () => {
    const { user } = await request({
      idle_timeout_seconds: 1800,
      last_seen_at: null,
      created_at: new Date(NOW.getTime() - 31 * MINUTE).toISOString(),
    });
    expect(user).toBeNull();
  });

  it("SES-15: a session with no idle limit stays valid after days without a request", async () => {
    const { user } = await request({
      idle_timeout_seconds: null,
      last_seen_at: new Date(NOW.getTime() - 3 * DAY).toISOString(),
      expires_at: new Date(NOW.getTime() + 3 * DAY).toISOString(),
    });
    expect(user).not.toBeNull();
  });

  it("SES-15: last_seen_at is not written when it is 59 seconds old", async () => {
    const { port } = await request({ last_seen_at: new Date(NOW.getTime() - 59 * 1000).toISOString() });
    expect(port.touchSession).not.toHaveBeenCalled();
  });

  it("SES-15: last_seen_at is written when it is 60 seconds old", async () => {
    const { port } = await request({ last_seen_at: new Date(NOW.getTime() - 60 * 1000).toISOString() });
    expect(port.touchSession).toHaveBeenCalledWith({ sessionId: "ses-live-1", lastSeenAt: NOW });
  });
});

describe("sign-out (SES-6)", () => {
  it("SES-6: a sign-out deletes the hashed session and clears the same cookie domain", async () => {
    const { adapter, port } = makeAdapter(makePort());

    const result = await adapter.logout({ token: "raw-token-value", program: "reading" });

    expect(port.deleteSessionByTokenHash).toHaveBeenCalledWith({
      tokenHash: createHash("sha256").update("raw-token-value").digest("hex"),
    });
    expect(result.cookie.name).toBe("__Secure-ra_session");
    expect(result.cookie).toMatchObject({
      domain: ".reading-advantage.com",
      path: "/",
      maxAge: 0,
    });
  });

  it("SES-6: a sign-out of an unknown token deletes no other row and raises no error", async () => {
    const { adapter, port } = makeAdapter(makePort());

    await expect(
      adapter.logout({ token: "token-that-no-row-holds", program: "reading" }),
    ).resolves.toMatchObject({ cookie: { maxAge: 0 } });

    expect(port.deleteSessionByTokenHash).toHaveBeenCalledTimes(1);
    for (const name of ["deleteOtherSessions", "deleteOldestSessions", "deleteSessionsByClassLogin"]) {
      expect(port[name], name).not.toHaveBeenCalled();
    }
  });

  it("SES-6: session.delete removes the one row of the token hash", async () => {
    const { adapter, port } = makeAdapter(makePort());

    await adapter.session.delete({ token: "raw-token-value" });

    expect(port.transaction).toHaveBeenCalledTimes(1);
    expect(port.deleteSessionByTokenHash).toHaveBeenCalledTimes(1);
    expect(port.deleteSessionByTokenHash).toHaveBeenCalledWith({
      tokenHash: createHash("sha256").update("raw-token-value").digest("hex"),
    });
  });

  it("SES-6: the deleted row ends the session in every program", async () => {
    const { adapter, port } = makeAdapter(makePort());

    await adapter.logout({ token: "raw-token-value", program: "reading" });

    const call = port.deleteSessionByTokenHash.mock.calls[0][0];
    expect(Object.keys(call)).toEqual(["tokenHash"]);
  });

  it("SES-6: a sign-out in local mode clears session_token with no domain", async () => {
    const { adapter, local } = makeLocalAdapter();

    const result = await adapter.logout({ token: "raw-token-value", program: "reading", executor: local.db });

    expect(local.allWrites()).toEqual([
      expect.objectContaining({
        op: "delete",
        table: "sessions",
        where: expect.objectContaining({
          params: [createHash("sha256").update("raw-token-value").digest("hex")],
        }),
      }),
    ]);
    expect(result.cookie.name).toBe("session_token");
    expect(result.cookie.domain).toBeNull();
    expect(result.cookie.maxAge).toBe(0);
  });
});

describe("request validation and the school of a session (SES-7, ACC-5)", () => {
  it("SES-7: each request makes one directory read and keeps no cache", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation());
    const { adapter } = makeAdapter(port);

    await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} });
    await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} });

    expect(port.validateSession).toHaveBeenCalledTimes(2);
  });

  it("SES-7: the one read passes the token hash, never the raw token", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation());
    const { adapter } = makeAdapter(port);

    await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} });

    const call = port.validateSession.mock.calls[0][0];
    expect(call.tokenHash).toBe(createHash("sha256").update("tok").digest("hex"));
    expect(JSON.stringify(call)).not.toContain('"tok"');
  });

  it("SES-7: a request writes nothing else than the throttled last_seen_at and the lazy delete", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation());
    const { adapter } = makeAdapter(port);

    await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} });

    for (const name of [
      "createSession",
      "deleteOtherSessions",
      "deleteOldestSessions",
      "deleteSessionByTokenHash",
      "setActiveSchool",
      "putRateLimit",
      "replaceCredential",
    ]) {
      expect(port[name], name).not.toHaveBeenCalled();
    }
  });

  it("SES-7: a directory error fails closed", async () => {
    const port = makePort();
    port.validateSession.mockRejectedValue(new Error("directory unreachable"));
    const { adapter } = makeAdapter(port);

    expect(await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} })).toBeNull();
    await expect(
      adapter.requireUser({ token: "tok", program: "reading" }),
    ).rejects.toBeInstanceOf(Error);
  });

  it("SES-7: an unknown token returns no user", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(null);
    const { adapter } = makeAdapter(port);

    expect(await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} })).toBeNull();
  });

  it("ACC-5: the school of the request is the active school of the session, never a parameter", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation());
    const { adapter } = makeAdapter(port);

    const user = await adapter.getCurrentUser({
      token: "tok",
      program: "reading",
      page: {},
      schoolId: "00000000-0000-4000-8000-0000000000b1",
    });

    expect(user.schoolId).toBe(SCHOOL_ID);
    expect(JSON.stringify(port.validateSession.mock.calls)).not.toContain("0000000000b1");
  });

  it("ACC-5: the role follows the active school of the session (sc_03, MOD-6)", async () => {
    const person = fx("people", LABELS.teacherAAdminB);
    const memberships = rows("memberships").filter((row) => row.person_id === person.id);
    expect(scenario("sc_03_teacher_and_admin").result).toBe("allowed");

    const roles = [];
    for (const membership of memberships) {
      const port = makePort();
      port.validateSession.mockResolvedValue(
        validation({
          role: membership.role,
          session: { person_id: person.id, school_id: membership.school_id },
        }),
      );
      const { adapter } = makeAdapter(port);
      const user = await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} });
      roles.push([user.schoolId, user.role]);
    }

    expect(roles).toEqual(
      expect.arrayContaining([
        [fx("schools", LABELS.schoolA).id, "TEACHER"],
        [fx("schools", LABELS.schoolB).id, "ADMIN"],
      ]),
    );
  });

  it("ACC-5: a session whose active school lost its live membership asks for a choice again", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation({ liveMembershipForActiveSchool: false }));
    const { adapter } = makeAdapter(port);

    const user = await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} });

    expect(user).toMatchObject({ schoolChoiceRequired: true });
    expect(port.setActiveSchool).not.toHaveBeenCalled();
  });

  it("ACC-5: choosing a school with a live membership writes one update and one audit row", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation());
    port.resolveSignIn.mockResolvedValue({
      role: "TEACHER",
      schools: [{ school_id: SCHOOL_ID, version: 7 }],
      activeSchoolId: null,
      access: null,
    });
    const { adapter, audit } = makeAdapter(port);

    await adapter.session.chooseSchool({ token: "tok", program: "reading", schoolId: SCHOOL_ID });

    expect(port.transaction).toHaveBeenCalledTimes(1);
    expect(port.setActiveSchool).toHaveBeenCalledTimes(1);
    expect(audit.record).toHaveBeenCalledTimes(1);
  });

  it("ACC-5: choosing a school with no live membership is refused and writes nothing", async () => {
    const port = makePort();
    port.validateSession.mockResolvedValue(validation());
    port.resolveSignIn.mockResolvedValue({
      role: "TEACHER",
      schools: [{ school_id: SCHOOL_ID, version: 7 }],
      activeSchoolId: null,
      access: null,
    });
    const { adapter, audit } = makeAdapter(port);

    await expect(
      adapter.session.chooseSchool({
        token: "tok",
        program: "reading",
        schoolId: "00000000-0000-4000-8000-0000000000b1",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(port.setActiveSchool).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it("ACC-5: a person with several live schools gets a session that opens only the choice page", async () => {
    const { adapter, port } = readyLogin(hash, "TEACHER");
    port.resolveSignIn.mockResolvedValue({
      role: "TEACHER",
      schools: [
        { school_id: SCHOOL_ID, version: 7 },
        { school_id: "00000000-0000-4000-8000-0000000000b1", version: 3 },
      ],
      activeSchoolId: null,
      access: null,
    });

    const result = await adapter.login(passwordLogin());

    expect(result.schoolChoiceRequired).toBe(true);
    expect(createdRow(port).active_school_id ?? null).toBeNull();
  });

  it("ACC-5: a student session takes the home school at sign-in", async () => {
    const { adapter, port } = readyLogin(hash, "STUDENT");

    await adapter.login(passwordLogin());

    expect(createdRow(port).active_school_id).toBe(SCHOOL_ID);
    expect(createdRow(port).class_id ?? null).toBeNull();
  });
});
