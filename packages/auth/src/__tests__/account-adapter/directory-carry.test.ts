/* eslint-disable @typescript-eslint/no-explicit-any */
import { createHash } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountAdapterError } from "../../account-adapter/contracts.js";
import * as passwordModule from "../../password.js";
import {
  CLASS_LOGIN_ID,
  NOW,
  PERSON_ID,
  SCHOOL_ID,
  STUDENT_LOGIN_INPUT,
  classLoginSummary,
  loginSubject,
  makeAdapter,
  makePort,
  passwordLogin,
  personSummary,
  readyLogin,
  validation,
} from "./fixtures/make-adapter.js";

/**
 * Red rows of Phase 3 for the Phase 2 carry items that define behavior of mode directory
 * (role mid-red). Each row builds a directory adapter, so each row
 * fails with `NotImplementedError` until Phase 3 builds the directory half. Mode local keeps
 * its Phase 2 behavior: no row here runs a mode-local adapter.
 *
 * Program is required on session.create and changePassword (the student request is the
 * union of its three methods), the newPassword length, a student
 * cookie (Expires and no Max-Age), a verify exception, a bad limiter
 * answer, the audit rows of the other adapter calls (PRV-5) and an invalid class
 * login close.
 * The `verifyPassword` wrapper runs the real Argon2id code unless a row makes it throw.
 */

vi.mock("../../password.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../password.js")>();
  return { ...actual, verifyPassword: vi.fn(actual.verifyPassword) };
});

const verifySpy = vi.mocked(passwordModule.verifyPassword);

const PASSWORD = "correct-horse-battery";
const TEMP_PASSWORD = "another-password-1";
const NEW_PASSWORD = "brand-new-password-9";
const TOKEN = "session-token-secret-77";
const DAY = 24 * 60 * 60 * 1000;
const INVALID = "AccountAdapterError:400:INVALID_REQUEST";
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

let hash: string;
let tempHash: string;
beforeAll(async () => {
  hash = await passwordModule.hashPassword(PASSWORD);
  tempHash = await passwordModule.hashPassword(TEMP_PASSWORD);
});

beforeEach(() => {
  verifySpy.mockClear();
});

/** The error that a call raises, or undefined when the call resolves. */
async function errorOf(call: () => unknown): Promise<any> {
  try {
    await call();
  } catch (error) {
    return error;
  }
  return undefined;
}

/** The class of an error, with the status and the code of an adapter error. */
function errorClass(error: unknown): string {
  if (error === undefined) return "none";
  if (error instanceof AccountAdapterError) return `AccountAdapterError:${error.statusCode}:${error.code}`;
  return (error as Error)?.constructor?.name ?? typeof error;
}

/** A directory adapter of a signed-in person with a password (`validateSession` and `findLoginSubject` answer). */
function signedIn(credentials?: unknown[]) {
  const port = makePort();
  port.validateSession.mockResolvedValue(validation());
  port.findLoginSubject.mockResolvedValue(
    loginSubject(credentials ?? [{ provider: "credential", password_hash: hash, temporary_password_issued_at: null }]),
  );
  return makeAdapter(port);
}

/** A directory adapter whose person has a temporary password. */
function withTemporaryPassword() {
  const port = makePort();
  port.findLoginSubject.mockResolvedValue(
    loginSubject([
      {
        provider: "credential",
        password_hash: tempHash,
        temporary_password_issued_at: new Date(NOW.getTime() - DAY).toISOString(),
      },
    ]),
  );
  return makeAdapter(port);
}

/** The request of a temporary-password change. */
const temporaryChange = (overrides: Record<string, unknown> = {}) => ({
  username: "BlueTiger47",
  password: TEMP_PASSWORD,
  newPassword: NEW_PASSWORD,
  ip: "203.0.113.9",
  userAgent: "vitest",
  ...overrides,
});

/** The port calls that a refused request must not make. */
function touched(port: any) {
  return {
    transaction: port.transaction.mock.calls.length,
    validateSession: port.validateSession.mock.calls.length,
    findLoginSubject: port.findLoginSubject.mock.calls.length,
    resolveStudentLogin: port.resolveStudentLogin.mock.calls.length,
    createSession: port.createSession.mock.calls.length,
    replaceCredential: port.replaceCredential.mock.calls.length,
    closeClassLogin: port.closeClassLogin.mock.calls.length,
  };
}

const NOTHING = {
  transaction: 0,
  validateSession: 0,
  findLoginSubject: 0,
  resolveStudentLogin: 0,
  createSession: 0,
  replaceCredential: 0,
  closeClassLogin: 0,
};

describe("mode directory: program is required", () => {
  it("SES-13: directory session.create refuses a request with no program with 400 and writes nothing", async () => {
    const expiresAt = new Date(NOW.getTime() + 7 * DAY).toISOString();
    const ok = makeAdapter(makePort());
    const bare = makeAdapter(makePort());

    // Positive arm: the same request with a program stores one row.
    await ok.adapter.session.create({ userId: PERSON_ID, program: "reading", expiresAt });
    expect(ok.port.createSession).toHaveBeenCalledTimes(1);

    const error = await errorOf(() => bare.adapter.session.create({ userId: PERSON_ID, expiresAt }));
    expect(errorClass(error)).toBe(INVALID);
    expect(touched(bare.port)).toEqual(NOTHING);
  });

  it("SES-13: directory changePassword refuses a request with no program with 400 and reads nothing", async () => {
    const ok = signedIn();
    const bare = signedIn();
    const request = { token: TOKEN, currentPassword: PASSWORD, newPassword: "a-new-long-password-9" };

    // Positive arm: the same request with a program changes the password.
    await ok.adapter.changePassword({ ...request, program: "reading" });
    expect(ok.port.replaceCredential).toHaveBeenCalledTimes(1);

    const error = await errorOf(() => bare.adapter.changePassword(request));
    expect(errorClass(error)).toBe(INVALID);
    expect(touched(bare.port)).toEqual(NOTHING);
    expect(bare.audit.record).not.toHaveBeenCalled();
  });

  it("SES-10: a directory student sign-in refuses a request that its method cannot use with 400 and no port call", async () => {
    const common = { program: "primary", ip: "203.0.113.9", userAgent: "vitest" };
    const refused: Record<string, Record<string, unknown>> = {
      "qr_card with no token": { method: "qr_card" },
      "qr_card with an empty token": { method: "qr_card", token: "" },
      "picture_password with no pictures": { method: "picture_password", classCode: "FIXTURE-CODE", studentId: PERSON_ID },
      "picture_password with no class code": { method: "picture_password", studentId: PERSON_ID, pictures: [3, 1, 4] },
      "picture_password with no student id": { method: "picture_password", classCode: "FIXTURE-CODE", pictures: [3, 1, 4] },
      "class_code_name with no class code": { method: "class_code_name", studentId: PERSON_ID },
      "class_code_name with no student id": { method: "class_code_name", classCode: "FIXTURE-CODE" },
      "an unknown method": { method: "magic_link", token: "card-token-value" },
    };

    // Positive arm: each method with its own fields reaches the port once.
    for (const input of Object.values(STUDENT_LOGIN_INPUT)) {
      const port = makePort();
      port.resolveStudentLogin.mockResolvedValue({
        outcome: "signed_in",
        person: personSummary(),
        classLogin: input.method === "class_code_name" ? classLoginSummary() : null,
      });
      port.resolveSignIn.mockResolvedValue({
        role: "STUDENT",
        schools: [{ school_id: SCHOOL_ID, version: 7 }],
        activeSchoolId: SCHOOL_ID,
        access: null,
      });
      const { adapter } = makeAdapter(port);
      await adapter.login({ ...input, ...common });
      expect(port.resolveStudentLogin).toHaveBeenCalledTimes(1);
    }

    const outcome: Record<string, unknown> = {};
    for (const [name, body] of Object.entries(refused)) {
      const { adapter, port } = makeAdapter(makePort());
      const error = await errorOf(() => adapter.login({ ...body, ...common }));
      outcome[name] = { error: errorClass(error), ...touched(port) };
    }
    expect(outcome).toEqual(Object.fromEntries(Object.keys(refused).map((name) => [name, { error: INVALID, ...NOTHING }])));
  });
});

describe("mode directory: the new password rule", () => {
  /** A password of the given length. */
  const long = (length: number) => "p4ss-".repeat(Math.ceil(length / 5)).slice(0, length);

  it("SES-13: directory changePassword refuses a newPassword outside 8 to 128 characters with 400 and writes nothing", async () => {
    const request = (newPassword: string) => ({ token: TOKEN, program: "reading", currentPassword: PASSWORD, newPassword });
    const outcome: Record<string, unknown> = {};
    for (const [name, value] of [["empty", ""], ["7 characters", long(7)], ["129 characters", long(129)]] as const) {
      const { adapter, port, audit } = signedIn();
      const error = await errorOf(() => adapter.changePassword(request(value)));
      outcome[name] = { error: errorClass(error), replaced: port.replaceCredential.mock.calls.length, audit: audit.record.mock.calls.length };
    }
    expect(outcome).toEqual({
      empty: { error: INVALID, replaced: 0, audit: 0 },
      "7 characters": { error: INVALID, replaced: 0, audit: 0 },
      "129 characters": { error: INVALID, replaced: 0, audit: 0 },
    });

    // Positive arm: the two edges of the rule change the password.
    for (const value of [long(8), long(128)]) {
      const { adapter, port } = signedIn();
      await adapter.changePassword(request(value));
      expect(port.replaceCredential).toHaveBeenCalledTimes(1);
    }
  });

  it("SES-13: directory temporaryPassword.change refuses a newPassword outside 8 to 128 characters or equal to the temporary password with 400 and reads nothing", async () => {
    const outcome: Record<string, unknown> = {};
    const cases: Array<[string, string]> = [
      ["empty", ""],
      ["7 characters", long(7)],
      ["129 characters", long(129)],
      ["the temporary password", TEMP_PASSWORD],
    ];
    for (const [name, newPassword] of cases) {
      const { adapter, port, audit, rateLimit } = withTemporaryPassword();
      const error = await errorOf(() => adapter.temporaryPassword.change(temporaryChange({ newPassword })));
      outcome[name] = { error: errorClass(error), ...touched(port), audit: audit.record.mock.calls.length, failures: rateLimit.recordFailure.mock.calls.length };
    }
    expect(outcome).toEqual(
      Object.fromEntries(cases.map(([name]) => [name, { error: INVALID, ...NOTHING, audit: 0, failures: 0 }])),
    );

    // Positive arm: a new password inside the rule replaces the temporary one.
    const ok = withTemporaryPassword();
    await expect(ok.adapter.temporaryPassword.change(temporaryChange({ newPassword: long(8) }))).resolves.toEqual({ success: true });
    expect(ok.port.replaceCredential).toHaveBeenCalledTimes(1);
  });
});

describe("mode directory: the student cookie", () => {
  it("SES-15: a directory student sign-in sets Expires to the session end and sets no Max-Age", async () => {
    const signIns: Array<[string, () => Promise<{ result: any; port: any }>]> = [
      [
        "username and password",
        async () => {
          const { adapter, port } = readyLogin(hash, "STUDENT");
          return { result: await adapter.login(passwordLogin()), port };
        },
      ],
      [
        "class_code_name",
        async () => {
          const port = makePort();
          port.resolveStudentLogin.mockResolvedValue({ outcome: "signed_in", person: personSummary(), classLogin: classLoginSummary() });
          port.resolveSignIn.mockResolvedValue({
            role: "STUDENT",
            schools: [{ school_id: SCHOOL_ID, version: 7 }],
            activeSchoolId: SCHOOL_ID,
            access: null,
          });
          const { adapter } = makeAdapter(port);
          const result = await adapter.login({ ...STUDENT_LOGIN_INPUT.class_code_name, program: "primary", ip: "203.0.113.9", userAgent: "vitest" });
          return { result, port };
        },
      ],
    ];

    const outcome: Record<string, unknown> = {};
    for (const [name, signIn] of signIns) {
      const { result, port } = await signIn();
      const stored = port.createSession.mock.calls[0][0].expires_at;
      outcome[name] = {
        expires: new Date(result.cookie.expires).getTime() === new Date(stored).getTime(),
        sameAsResult: new Date(result.cookie.expires).getTime() === new Date(result.expiresAt).getTime(),
        maxAge: result.cookie.maxAge ?? null,
      };
    }
    expect(outcome).toEqual({
      "username and password": { expires: true, sameAsResult: true, maxAge: null },
      class_code_name: { expires: true, sameAsResult: true, maxAge: null },
    });
  });
});

describe("mode directory: a verify exception and a bad limiter answer", () => {
  it("SES-13: a directory sign-in whose password check throws answers 401, counts one failure in each bucket and writes no audit row and no session", async () => {
    const { adapter, port, audit, rateLimit } = readyLogin(hash);
    verifySpy.mockRejectedValueOnce(new Error("argon2 unavailable"));

    const error = await errorOf(() => adapter.login(passwordLogin()));

    expect(errorClass(error)).toBe("AccountAdapterError:401:INVALID_CREDENTIALS");
    expect(port.createSession).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
    expect(rateLimit.recordFailure.mock.calls.map((call: any[]) => call[0].kind).sort()).toEqual(["ip", "username"]);
    // Positive arm: the next sign-in of the same adapter, with a working check, creates a session.
    await expect(adapter.login(passwordLogin())).resolves.toMatchObject({ authStrength: "full" });
  });

  it("SES-13: a directory temporaryPassword.change whose password check throws answers 401 and writes nothing", async () => {
    const { adapter, port, audit, rateLimit } = withTemporaryPassword();
    verifySpy.mockRejectedValueOnce(new Error("argon2 unavailable"));

    const error = await errorOf(() => adapter.temporaryPassword.change(temporaryChange()));

    expect(errorClass(error)).toBe("AccountAdapterError:401:INVALID_CREDENTIALS");
    expect(port.replaceCredential).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
    expect(rateLimit.recordFailure).toHaveBeenCalled();
    // Positive arm: with a working check the same request replaces the password.
    await expect(adapter.temporaryPassword.change(temporaryChange())).resolves.toEqual({ success: true });
  });

  it("SES-16: a directory sign-in refuses a limiter answer that is not an allow decision with 503 and creates no session", async () => {
    const answers: Record<string, unknown> = {
      undefined: undefined,
      null: null,
      "an empty object": {},
      "allowed as a string": { allowed: "no", remaining: 0, retry_after_seconds: null },
      "allowed as a number": { allowed: 1, remaining: 4, retry_after_seconds: null },
    };
    const outcome: Record<string, unknown> = {};
    for (const [name, answer] of Object.entries(answers)) {
      const { adapter, port, rateLimit } = readyLogin(hash);
      rateLimit.consume.mockResolvedValue(answer);
      const error = await errorOf(() => adapter.login(passwordLogin()));
      outcome[name] = { error: errorClass(error), createSession: port.createSession.mock.calls.length, lookup: port.findLoginSubject.mock.calls.length };
    }
    expect(outcome).toEqual(
      Object.fromEntries(Object.keys(answers).map((name) => [name, { error: "AccountAdapterError:503:SERVICE_UNAVAILABLE", createSession: 0, lookup: 0 }])),
    );

    // Positive arm: a well formed allow decision signs in.
    const { adapter } = readyLogin(hash);
    await expect(adapter.login(passwordLogin())).resolves.toMatchObject({ authStrength: "full" });
  });
});

describe("mode directory: audit rows of the other calls (PRV-5)", () => {
  it("PRV-5: the audit rows of changePassword, temporaryPassword.change and chooseSchool hold ids only and no secret", async () => {
    const changed = signedIn();
    await changed.adapter.changePassword({ token: TOKEN, program: "reading", currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

    const temporary = withTemporaryPassword();
    await temporary.adapter.temporaryPassword.change(temporaryChange());

    const chosen = makeAdapter(makePort());
    chosen.port.validateSession.mockResolvedValue(validation());
    chosen.port.resolveSignIn.mockResolvedValue({
      role: "TEACHER",
      schools: [{ school_id: SCHOOL_ID, version: 7 }],
      activeSchoolId: null,
      access: null,
    });
    await chosen.adapter.session.chooseSchool({ token: TOKEN, program: "reading", schoolId: SCHOOL_ID });

    const secrets = [TOKEN, sha256(TOKEN), PASSWORD, TEMP_PASSWORD, NEW_PASSWORD, "bluetiger47", "student a1"];
    for (const [name, made] of [["changePassword", changed], ["temporaryPassword.change", temporary], ["chooseSchool", chosen]] as const) {
      const calls = made.audit.record.mock.calls.map((call: any[]) => call[0]);
      // Positive arm: each call wrote at least one audit row, and the row names the person by id.
      expect(calls.length, name).toBeGreaterThan(0);
      expect(calls[0].actorPersonId, name).toBe(PERSON_ID);
      for (const call of calls) {
        for (const key of ["username", "display_username", "canonical", "email", "name", "password", "token"]) {
          expect(call, `${name} ${key}`).not.toHaveProperty(key);
          expect(call.metadata ?? {}, `${name} metadata.${key}`).not.toHaveProperty(key);
        }
      }
      const payload = JSON.stringify(calls).toLowerCase();
      for (const secret of secrets) expect(payload, `${name} ${secret}`).not.toContain(secret.toLowerCase());
    }
  });
});

describe("mode directory: an invalid class login close", () => {
  it("SES-14: directory closeClassLogin refuses an id that is not a UUID and a date outside the sessions window with 400 and opens no transaction", async () => {
    const refused: Record<string, Record<string, unknown>> = {
      "an empty id": { classLoginSessionId: "" },
      "an id that is not a UUID": { classLoginSessionId: "class-login-1" },
      "a date only": { classLoginSessionId: CLASS_LOGIN_ID, now: "2026-12-10" },
      "an instant of year 0000": { classLoginSessionId: CLASS_LOGIN_ID, now: "0000-01-01T00:00:00Z" },
    };
    const outcome: Record<string, unknown> = {};
    for (const [name, request] of Object.entries(refused)) {
      const { adapter, port } = makeAdapter(makePort());
      const error = await errorOf(() => adapter.session.closeClassLogin(request));
      outcome[name] = { error: errorClass(error), ...touched(port), deleted: port.deleteSessionsByClassLogin.mock.calls.length };
    }
    expect(outcome).toEqual(
      Object.fromEntries(Object.keys(refused).map((name) => [name, { error: INVALID, ...NOTHING, deleted: 0 }])),
    );

    // Positive arm: a valid id closes the class login in one transaction.
    const { adapter, port } = makeAdapter(makePort());
    await adapter.session.closeClassLogin({ classLoginSessionId: CLASS_LOGIN_ID });
    expect(port.transaction).toHaveBeenCalledTimes(1);
    expect(port.closeClassLogin).toHaveBeenCalledTimes(1);
  });
});
