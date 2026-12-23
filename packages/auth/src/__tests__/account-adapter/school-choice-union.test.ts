/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeAll, describe, expect, it } from "vitest";
import {
  accountCurrentUserResultSchema,
  accountLoginResultSchema,
} from "../../account-adapter/contracts.js";
import { hashPassword } from "../../password.js";
import { ROLES, type Role } from "../../roles.js";
import {
  NOW,
  PERSON_ID,
  SCHOOL_ID,
  accessDecision,
  makeAdapter,
  makePort,
  passwordLogin,
  readyLogin,
  signIn,
  validation,
} from "./fixtures/make-adapter.js";

/**
 * Phase 3 follow-up: decision D35.
 *
 * `accountCurrentUserResultSchema` is a discriminated union keyed on
 * `schoolChoiceRequired`. The choice state has `role: null` and `schoolId: null`. The
 * chosen state has a `Role`. `requireRole` refuses with 403 while
 * `schoolChoiceRequired` is true, whatever roles the request holds. `login` and
 * `getCurrentUser` report the same user for one session.
 */

const EVERY_ROLE = Object.values(ROLES) as [Role, ...Role[]];

/** The fields of a user that the schema always requires. */
const BASE_USER = {
  id: PERSON_ID,
  username: "teacher-ab",
  name: "Teacher AB",
  authStrength: "full" as const,
};

/** A choice-state user: no role and no school. */
const CHOICE_USER = { ...BASE_USER, role: null, schoolId: null, schoolChoiceRequired: true };

/** A chosen-state user: a role and a school. */
const CHOSEN_USER = {
  ...BASE_USER,
  role: "TEACHER" as const,
  schoolId: SCHOOL_ID,
  schoolChoiceRequired: false,
};

/** The result of a parse as one value: the success flag and the issue paths. */
function parsed(value: unknown) {
  const result = accountCurrentUserResultSchema.safeParse(value);
  return result.success
    ? { ok: true as const }
    : { ok: false as const, paths: result.error.issues.map((issue) => issue.path.join(".")) };
}

/** The user fields that D35 says login and getCurrentUser report alike. */
function userView(user: any) {
  return {
    id: user?.id ?? null,
    username: user?.username ?? null,
    name: user?.name ?? null,
    role: user?.role === undefined ? "missing" : user.role,
    schoolId: user?.schoolId === undefined ? "missing" : user.schoolId,
    authStrength: user?.authStrength ?? null,
    schoolChoiceRequired: user?.schoolChoiceRequired ?? null,
  };
}

/**
 * Builds the result of the one read for a session that the port reports in the choice state.
 * `liveMembershipForActiveSchool` is false and the access decision names `school_not_selected`.
 * @param role The role that the port reports (null is the D35 port value).
 * @param schoolId The active school of the session row.
 * @returns The port result of `validateSession`.
 */
function choiceValidation(role: string | null, schoolId: string | null = null) {
  return {
    ...validation({ session: { school_id: schoolId }, liveMembershipForActiveSchool: false }),
    role,
    access: accessDecision(false, { role, reason: "school_not_selected", school_id: schoolId }),
  };
}

describe("D35: accountCurrentUserResultSchema is a union keyed on schoolChoiceRequired", () => {
  it("D35: the choice state with role null and schoolId null parses, and the chosen state with a role parses", () => {
    expect(parsed(CHOSEN_USER)).toEqual({ ok: true });
    expect(parsed(CHOICE_USER)).toEqual({ ok: true });
  });

  it.each(EVERY_ROLE)("D35: a choice-state value with the role %s fails parse, and the null role of the same value parses", (role) => {
    // Positive arm: the same value with role null parses.
    expect(parsed({ ...CHOICE_USER, role: null })).toEqual({ ok: true });

    const result = parsed({ ...CHOICE_USER, role });
    expect(result.ok).toBe(false);
    expect(result.ok === false ? result.paths : []).toContain("role");
  });

  it("D35: a choice-state value with a non-null schoolId fails parse, and the null schoolId of the same value parses", () => {
    expect(parsed({ ...CHOICE_USER, schoolId: null })).toEqual({ ok: true });

    const result = parsed({ ...CHOICE_USER, schoolId: SCHOOL_ID });
    expect(result.ok).toBe(false);
    expect(result.ok === false ? result.paths : []).toContain("schoolId");
  });

  it("D35: a chosen-state value with a null role fails parse, and the same value with a role parses", () => {
    expect(parsed({ ...CHOSEN_USER, role: "TEACHER" })).toEqual({ ok: true });

    const result = parsed({ ...CHOSEN_USER, role: null });
    expect(result.ok).toBe(false);
    expect(result.ok === false ? result.paths : []).toContain("role");
  });

  it("D35: a chosen-state value keeps a nullable schoolId (mode local has no school)", () => {
    expect(parsed({ ...CHOSEN_USER, schoolId: null })).toEqual({ ok: true });
  });

  it("D35: a value with no schoolChoiceRequired fails parse", () => {
    const { schoolChoiceRequired: _omitted, ...rest } = CHOSEN_USER;
    expect(parsed(rest).ok).toBe(false);
  });

  it("D35: the login result carries a choice-state user, and a chosen-state user with a null role fails parse", () => {
    const cookie = {
      name: "session",
      value: "a".repeat(64),
      domain: null,
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      path: "/",
      expires: NOW.toISOString(),
    };
    const base = {
      token: "a".repeat(64),
      expiresAt: NOW.toISOString(),
      authStrength: "full",
      cookie,
    };
    const choice = accountLoginResultSchema.safeParse({
      ...base,
      user: CHOICE_USER,
      schoolChoiceRequired: true,
    });
    const chosenNullRole = accountLoginResultSchema.safeParse({
      ...base,
      user: { ...CHOSEN_USER, role: null },
      schoolChoiceRequired: false,
    });
    // Positive arm: the chosen state with a role parses, so the cookie shape above is valid.
    const chosen = accountLoginResultSchema.safeParse({
      ...base,
      user: CHOSEN_USER,
      schoolChoiceRequired: false,
    });

    expect({
      chosen: chosen.success,
      choice: choice.success,
      chosenNullRole: chosenNullRole.success,
    }).toEqual({ chosen: true, choice: true, chosenNullRole: false });
  });
});

describe("D35: requireRole and getCurrentUser of a school-choice session (mock port)", () => {
  it.each([null, ...EVERY_ROLE])(
    "D35: getCurrentUser reports role null and schoolId null whenever the port reports a choice session with the port role %s",
    async (portRole) => {
      // Positive arm: a chosen session of the same shape keeps the membership role.
      const chosenPort = makePort();
      chosenPort.validateSession.mockResolvedValue(validation({ role: "TEACHER" }));
      const { adapter: chosenAdapter } = makeAdapter(chosenPort);
      expect(
        await chosenAdapter.getCurrentUser({ token: "tok", program: "reading", page: {} }),
      ).toMatchObject({ role: "TEACHER", schoolId: SCHOOL_ID, schoolChoiceRequired: false });

      // The session row still names a school (the membership ended), so the adapter must
      // drop the school as well as the role in the choice state.
      const port = makePort();
      port.validateSession.mockResolvedValue(choiceValidation(portRole, SCHOOL_ID));
      const { adapter } = makeAdapter(port);

      const user = await adapter.getCurrentUser({ token: "tok", program: "reading", page: {} });

      expect({
        schoolChoiceRequired: user?.schoolChoiceRequired ?? "missing",
        role: user?.role === undefined ? "missing" : user.role,
        schoolId: user?.schoolId === undefined ? "missing" : user.schoolId,
      }).toEqual({ schoolChoiceRequired: true, role: null, schoolId: null });
    },
  );

  it.each(EVERY_ROLE)(
    "D35: requireRole([%s]) refuses with statusCode 403 when the port reports a choice session (the port role is the same role)",
    async (role) => {
      // Positive arm: a chosen session with that role passes the same call.
      const chosenPort = makePort();
      chosenPort.validateSession.mockResolvedValue(validation({ role }));
      const { adapter: chosenAdapter } = makeAdapter(chosenPort);
      expect(
        await chosenAdapter.requireRole({ token: "tok", program: "reading", roles: [role], page: {} }),
      ).toMatchObject({ role, schoolChoiceRequired: false });

      const port = makePort();
      port.validateSession.mockResolvedValue(choiceValidation(role, null));
      const { adapter } = makeAdapter(port);

      await expect(
        adapter.requireRole({ token: "tok", program: "reading", roles: [role], page: {} }),
      ).rejects.toMatchObject({ statusCode: 403 });
    },
  );

  it.each([null, ...EVERY_ROLE])(
    "D35: requireRole with the list of all roles refuses with statusCode 403 when the port reports a choice session with the port role %s",
    async (portRole) => {
      const port = makePort();
      port.validateSession.mockResolvedValue(choiceValidation(portRole, null));
      const { adapter } = makeAdapter(port);

      await expect(
        adapter.requireRole({ token: "tok", program: "reading", roles: EVERY_ROLE, page: {} }),
      ).rejects.toMatchObject({ statusCode: 403 });
    },
  );
});

describe("D35: login and getCurrentUser report one value for one session (mock port)", () => {
  let hash: string;
  beforeAll(async () => {
    hash = await hashPassword("correct-horse-battery");
  });

  it.each(["TEACHER", "ADMIN", "SYSTEM", "INTERN"] as const)(
    "D35: login with the sign-in role %s and no active school reports role null, and getCurrentUser reports the same user",
    async (role) => {
      const { adapter, port } = readyLogin(hash, role);
      port.resolveSignIn.mockResolvedValue(
        signIn(role, {
          schools: [
            { school_id: SCHOOL_ID, version: 7 },
            { school_id: "00000000-0000-4000-8000-0000000000b1", version: 3 },
          ],
          activeSchoolId: null,
          access: null,
        }),
      );

      const result = await adapter.login(passwordLogin());

      expect({
        schoolChoiceRequired: result.schoolChoiceRequired,
        userChoice: result.user.schoolChoiceRequired,
        role: result.user.role === undefined ? "missing" : result.user.role,
        schoolId: result.user.schoolId === undefined ? "missing" : result.user.schoolId,
      }).toEqual({ schoolChoiceRequired: true, userChoice: true, role: null, schoolId: null });

      port.validateSession.mockResolvedValue(choiceValidation(null, null));
      const current = await adapter.getCurrentUser({
        token: result.token,
        program: "reading",
        page: {},
      });
      expect(userView(current)).toEqual(userView(result.user));
      expect(current?.schoolChoiceRequired).toBe(result.schoolChoiceRequired);
    },
  );

  it("D35: login with a chosen school reports the membership role, and getCurrentUser reports the same user", async () => {
    const { adapter, port } = readyLogin(hash, "TEACHER");

    const result = await adapter.login(passwordLogin());

    port.validateSession.mockResolvedValue(
      validation({ role: "TEACHER", session: { school_id: SCHOOL_ID } }),
    );
    const current = await adapter.getCurrentUser({
      token: result.token,
      program: "reading",
      page: {},
    });

    expect({
      schoolChoiceRequired: result.schoolChoiceRequired,
      role: result.user.role,
      schoolId: result.user.schoolId,
    }).toEqual({ schoolChoiceRequired: false, role: "TEACHER", schoolId: SCHOOL_ID });
    expect(userView(current)).toEqual(userView(result.user));
  });
});
