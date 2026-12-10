/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck DRAFT: the module under test does not exist until track 2 (red-tests.md).
import { describe, expect, it } from "vitest";
import { LABELS, fx, scenario } from "./fixtures/load-fixture.js";
import {
  NOW,
  makeAdapter,
  makePort,
  validation,
} from "./fixtures/make-adapter.js";

const HOUR = 60 * 60 * 1000;
const SCIENCE_CLASS = fx("classes", LABELS.classScienceA);
const SCIENCE_LOGIN = fx("class_login_sessions", LABELS.classLoginScienceA);
const SCHOOL_ID = String(SCIENCE_CLASS.school_id);
const PERSON_ID = String(fx("sessions", LABELS.codeOnlySessionA).person_id);
const CLASS_ID = String(SCIENCE_CLASS.id);
const CLASS_LOGIN_ID = String(SCIENCE_LOGIN.id);
/** A class of school B (scenario sc_25_class_code_scope). */
const OTHER_CLASS_ID = String(fx("classes", LABELS.classReadingB).id);

/**
 * Builds the one-query result of a `code_only` session from the fixture row.
 * The fixture session carries `class_id`, `class_login_session_id` and `origin_program` (SES-14).
 */
function codeOnly({ session: sessionChanges = {}, ...overrides } = {}) {
  const row = fx("sessions", LABELS.codeOnlySessionA);
  return validation({
    session: {
      id: row.id,
      person_id: row.person_id,
      school_id: row.school_id,
      auth_strength: "code_only",
      expires_at: new Date(NOW.getTime() + 2 * HOUR).toISOString(),
      origin_program: row.origin_program,
      class_id: row.class_id,
      class_login_session_id: row.class_login_session_id,
      ...sessionChanges,
    },
    classLogin: {
      id: row.class_login_session_id,
      expires_at: new Date(NOW.getTime() + 2 * HOUR).toISOString(),
      closed_at: null,
    },
    ...overrides,
  });
}

/** Runs one request over a code-only session and returns the user. */
async function open(context, page, program) {
  const port = makePort();
  port.validateSession.mockResolvedValue(context);
  const { adapter } = makeAdapter(port);
  const row = fx("sessions", LABELS.codeOnlySessionA);
  const user = await adapter.getCurrentUser({
    token: "tok",
    program: program ?? row.origin_program,
    page,
  });
  return { user, port, adapter };
}

describe("class code sign-in strength (SES-10)", () => {
  it("SES-10: a class code and name only (picture off) creates a code_only session with no password check", async () => {
    const port = makePort();
    port.resolveStudentLogin.mockResolvedValue({
      person: { id: PERSON_ID, school_id: SCHOOL_ID },
      classLogin: {
        id: CLASS_LOGIN_ID,
        class_id: CLASS_ID,
        school_id: SCHOOL_ID,
        expires_at: new Date(NOW.getTime() + 6 * HOUR).toISOString(),
        closed_at: null,
      },
    });
    const { adapter } = makeAdapter(port);

    const result = await adapter.login({
      method: "class_code_name",
      classCode: "FIXTURE-CODE",
      studentName: "Student A1",
      program: "science",
      ip: "203.0.113.9",
    });

    expect(result.authStrength).toBe("code_only");
    const row = port.createSession.mock.calls[0][0];
    expect(row).toMatchObject({
      auth_strength: "code_only",
      class_id: CLASS_ID,
      class_login_session_id: CLASS_LOGIN_ID,
      origin_program: "science",
    });
    expect(port.findLoginSubject).not.toHaveBeenCalled();
  });

  it.each(["picture_password", "qr_card"])(
    "SES-10: the %s sign-in keeps a full session (Q13)",
    async (method) => {
      const port = makePort();
      port.resolveStudentLogin.mockResolvedValue({
        person: { id: PERSON_ID, school_id: SCHOOL_ID },
        classLogin: null,
      });
      port.resolveSignIn.mockResolvedValue({
        role: "STUDENT",
        schools: [{ school_id: SCHOOL_ID, version: 7 }],
        activeSchoolId: SCHOOL_ID,
        access: null,
      });
      const { adapter } = makeAdapter(port);

      const result = await adapter.login({
        method,
        classCode: "FIXTURE-CODE",
        cardToken: "card-token-value",
        program: "primary",
        ip: "203.0.113.9",
      });

      expect(result.authStrength).toBe("full");
      expect(port.createSession.mock.calls[0][0].auth_strength).toBe("full");
    },
  );

  it("SES-14: a code_only session ends at the class login end when that comes before the 17:00 end", async () => {
    const port = makePort();
    const classLoginEnd = new Date(NOW.getTime() + 2 * HOUR);
    port.resolveStudentLogin.mockResolvedValue({
      person: { id: PERSON_ID, school_id: SCHOOL_ID },
      classLogin: {
        id: CLASS_LOGIN_ID,
        class_id: CLASS_ID,
        school_id: SCHOOL_ID,
        expires_at: classLoginEnd.toISOString(),
        closed_at: null,
      },
    });
    const { adapter } = makeAdapter(port);

    await adapter.login({
      method: "class_code_name",
      classCode: "FIXTURE-CODE",
      studentName: "Student A1",
      program: "science",
      ip: "203.0.113.9",
    });

    expect(new Date(port.createSession.mock.calls[0][0].expires_at).getTime()).toBe(
      classLoginEnd.getTime(),
    );
  });

  it("SES-14: a class login that ends after 17:00 Bangkok leaves the 17:00 end of the student policy", async () => {
    const port = makePort();
    port.resolveStudentLogin.mockResolvedValue({
      person: { id: PERSON_ID, school_id: SCHOOL_ID },
      classLogin: {
        id: CLASS_LOGIN_ID,
        class_id: CLASS_ID,
        school_id: SCHOOL_ID,
        expires_at: new Date(NOW.getTime() + 7 * 24 * HOUR).toISOString(),
        closed_at: null,
      },
    });
    const { adapter } = makeAdapter(port);

    await adapter.login({
      method: "class_code_name",
      classCode: "FIXTURE-CODE",
      studentName: "Student A1",
      program: "science",
      ip: "203.0.113.9",
    });

    expect(new Date(port.createSession.mock.calls[0][0].expires_at).getTime()).toBe(
      new Date("2026-12-10T17:00:00+07:00").getTime(),
    );
  });

  it("ACC-5: a code_only session takes the school of its class", async () => {
    const port = makePort();
    port.resolveStudentLogin.mockResolvedValue({
      person: { id: PERSON_ID, school_id: "00000000-0000-4000-8000-0000000000b1" },
      classLogin: {
        id: CLASS_LOGIN_ID,
        class_id: CLASS_ID,
        school_id: SCHOOL_ID,
        expires_at: new Date(NOW.getTime() + 2 * HOUR).toISOString(),
        closed_at: null,
      },
    });
    const { adapter } = makeAdapter(port);

    await adapter.login({
      method: "class_code_name",
      classCode: "FIXTURE-CODE",
      studentName: "Student A1",
      program: "science",
      ip: "203.0.113.9",
    });

    expect(port.createSession.mock.calls[0][0].active_school_id).toBe(SCHOOL_ID);
  });
});

describe("code-only scope (SES-5, SES-14, scenarios sc_20, sc_21, sc_25)", () => {
  it("SES-14: the fixture session holds class_id, class_login_session_id and origin_program", () => {
    const row = fx("sessions", LABELS.codeOnlySessionA);
    expect(row.auth_strength).toBe("code_only");
    expect(row.class_id).toBeTruthy();
    expect(row.class_login_session_id).toBeTruthy();
    expect(row.origin_program).toBeTruthy();
  });

  it("SES-5: a code_only session opens a page that allows code-only for its own class and program", async () => {
    const row = fx("sessions", LABELS.codeOnlySessionA);
    const { user } = await open(codeOnly(), { allowCodeOnly: true, classId: row.class_id });

    expect(user).toMatchObject({ authStrength: "code_only", classId: row.class_id });
  });

  it("SES-5: a code_only session is refused on a page that needs full (sc_21)", async () => {
    const row = fx("sessions", LABELS.codeOnlySessionA);
    const { user, adapter } = await open(codeOnly(), {});

    expect(user).toBeNull();
    await expect(adapter.requireUser({ token: "tok", program: row.origin_program })).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("SES-14: a code_only session is refused on a page of another class (sc_25)", async () => {
    const { user } = await open(codeOnly(), { allowCodeOnly: true, classId: OTHER_CLASS_ID });
    expect(user).toBeNull();
  });

  it("SES-14: a code_only session is refused in another program (sc_25)", async () => {
    const row = fx("sessions", LABELS.codeOnlySessionA);
    const other = row.origin_program === "reading" ? "primary" : "reading";
    const { user } = await open(
      codeOnly(),
      { allowCodeOnly: true, classId: row.class_id },
      other,
    );
    expect(user).toBeNull();
  });

  it("SES-5: a session never gains strength", async () => {
    const row = fx("sessions", LABELS.codeOnlySessionA);
    const port = makePort();
    port.validateSession.mockResolvedValue(codeOnly());
    const { adapter } = makeAdapter(port);
    const page = { allowCodeOnly: true, classId: row.class_id };

    const first = await adapter.getCurrentUser({ token: "tok", program: row.origin_program, page });
    const second = await adapter.getCurrentUser({ token: "tok", program: row.origin_program, page });

    expect(first).toMatchObject({ authStrength: "code_only" });
    expect(second).toMatchObject({ authStrength: "code_only" });
    for (const name of ["createSession", "setActiveSchool", "replaceCredential"]) {
      expect(port[name], name).not.toHaveBeenCalled();
    }
  });

  it("SES-14: a code_only row with no class_id is refused and fails closed", async () => {
    const row = fx("sessions", LABELS.codeOnlySessionA);
    const { user } = await open(
      codeOnly({ session: { class_id: null } }),
      { allowCodeOnly: true, classId: row.class_id },
    );
    expect(user).toBeNull();
  });
});

describe("code-only lifecycle (SES-14)", () => {
  it("SES-14: a session ends at class_login_sessions.expires_at", async () => {
    const row = fx("sessions", LABELS.codeOnlySessionA);
    const { user } = await open(
      codeOnly({
        classLogin: {
          id: row.class_login_session_id,
          expires_at: new Date(NOW.getTime() - 1000).toISOString(),
          closed_at: null,
        },
      }),
      { allowCodeOnly: true, classId: row.class_id },
    );
    expect(user).toBeNull();
  });

  it("SES-14: a session ends when its class login has closed_at", async () => {
    const row = fx("sessions", LABELS.codeOnlySessionA);
    const { user } = await open(
      codeOnly({
        classLogin: {
          id: row.class_login_session_id,
          expires_at: new Date(NOW.getTime() + HOUR).toISOString(),
          closed_at: new Date(NOW.getTime() - 1000).toISOString(),
        },
      }),
      { allowCodeOnly: true, classId: row.class_id },
    );
    expect(user).toBeNull();
  });

  it("SES-14: a close of the class login deletes its code_only sessions in the same transaction", async () => {
    const port = makePort();
    const { adapter } = makeAdapter(port);

    await adapter.session.closeClassLogin({ classLoginSessionId: CLASS_LOGIN_ID });

    expect(port.transaction).toHaveBeenCalledTimes(1);
    expect(port.deleteSessionsByClassLogin).toHaveBeenCalledWith({
      classLoginSessionId: CLASS_LOGIN_ID,
    });
  });

  it("SES-14: a restart makes a new class login and never revives an old session", async () => {
    const row = fx("sessions", LABELS.codeOnlySessionA);
    const { user } = await open(
      codeOnly({
        classLogin: {
          id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
          expires_at: new Date(NOW.getTime() + HOUR).toISOString(),
          closed_at: null,
        },
      }),
      { allowCodeOnly: true, classId: row.class_id },
    );
    expect(user).toBeNull();
  });

  it("SES-3: a code_only session also ends by the student day end and idle rules", async () => {
    const row = fx("sessions", LABELS.codeOnlySessionA);
    const { user } = await open(
      codeOnly({
        session: {
          idle_timeout_seconds: 1800,
          last_seen_at: new Date(NOW.getTime() - 31 * 60 * 1000).toISOString(),
        },
      }),
      { allowCodeOnly: true, classId: row.class_id },
    );
    expect(user).toBeNull();
  });

  it("SES-14: the fixture scenarios of the code-only cases name SES-5 and SES-14", () => {
    for (const id of ["sc_21_code_only_session_not_full", "sc_25_class_code_scope"]) {
      const entry = scenario(id);
      expect(entry.result).toBe("denied");
      expect(entry.rule_ids).toContain("SES-14");
    }
    expect(scenario("sc_20_code_only_session_class").result).toBe("allowed");
  });
});
