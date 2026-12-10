/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck DRAFT: the modules below do not exist until track 2 (red-tests.md).
import { vi } from "vitest";
import { createAccountAdapter } from "../../../account-adapter/index.js";

/**
 * Builders of the draft tests of the auth adapter.
 *
 * The adapter reaches the directory only through `DirectoryPort` (spec 6.1).
 * The port below is a set of `vi.fn()` calls. No Postgres and no secret.
 * The members and their inputs are those of section 18.1 of the spec.
 * red-tests.md lists them.
 */

/** The clock of the tests: 03:00 on 2026-12-10 in Bangkok (a Thursday). */
export const NOW = new Date("2026-12-10T03:00:00+07:00");

/** The id of the person in the shared builders. A stored id is text for `people` (CON-3). */
export const PERSON_ID = "11111111-1111-4111-8111-111111111111";

/** The id of the school in the shared builders. A stored id is a UUID (CON-3). */
export const SCHOOL_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

/** The id of the class in the shared builders. */
export const CLASS_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

/** The id of the class login in the shared builders. */
export const CLASS_LOGIN_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

/** Builds the mocked directory port. Every member is a `vi.fn()`. */
export function makePort() {
  const port = {
    transaction: vi.fn(),
    lockPerson: vi.fn().mockResolvedValue(undefined),
    findLoginSubject: vi.fn(),
    adoptLegacyCredential: vi.fn().mockResolvedValue(undefined),
    replaceCredential: vi.fn().mockResolvedValue(undefined),
    resolveSignIn: vi.fn(),
    resolveStudentLogin: vi.fn(),
    // Section 18.1: `createSession` returns void. The adapter makes the id.
    createSession: vi.fn().mockResolvedValue(undefined),
    closeClassLogin: vi.fn().mockResolvedValue(undefined),
    countLiveSessions: vi.fn().mockResolvedValue(0),
    deleteOtherSessions: vi.fn().mockResolvedValue(undefined),
    deleteOldestSessions: vi.fn().mockResolvedValue(undefined),
    deleteSessionByTokenHash: vi.fn().mockResolvedValue(undefined),
    deleteSessionsByClassLogin: vi.fn().mockResolvedValue(undefined),
    validateSession: vi.fn(),
    touchSession: vi.fn().mockResolvedValue(undefined),
    deleteExpiredSession: vi.fn().mockResolvedValue(undefined),
    setActiveSchool: vi.fn().mockResolvedValue(undefined),
    getRateLimit: vi.fn().mockResolvedValue(null),
    putRateLimit: vi.fn().mockResolvedValue(undefined),
  };
  port.transaction.mockImplementation(async (run) => run(port));
  return port;
}

/** Options of `makeAdapter`. */
export interface MakeAdapterOptions {
  store?: "local" | "directory";
  production?: boolean;
  now?: Date;
  rateLimit?: { consume: ReturnType<typeof vi.fn>; recordFailure: ReturnType<typeof vi.fn> };
}

/**
 * Builds the adapter over a mocked port, audit and rate limit.
 * @param port The mocked directory port.
 * @param options The store, the environment and the clock.
 * @returns The adapter and its mocked dependencies.
 */
export function makeAdapter(port = makePort(), options: MakeAdapterOptions = {}) {
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const rateLimit = options.rateLimit ?? {
    consume: vi.fn().mockResolvedValue({
      allowed: true,
      remaining: 4,
      retry_after_seconds: null,
    }),
    recordFailure: vi.fn().mockResolvedValue(undefined),
  };
  const adapter = createAccountAdapter({
    store: options.store ?? "directory",
    production: options.production ?? true,
    db: port,
    audit,
    rateLimit,
    now: () => options.now ?? NOW,
  });
  return { adapter, port, audit, rateLimit };
}

/**
 * Builds an access decision in the shape of `DirectoryAccessDecision` (ACC-1, ACC-2).
 * The decision names the rule of the role: ACC-1 for a student, ACC-2 for a
 * teacher or a school admin. A staff decision holds no seat, so `seat_id` is
 * null and `checks.seat` is null (SEAT-3).
 * @param allowed Whether the decision allows the program.
 * @param overrides The parts that the caller changes.
 * @returns The decision.
 */
export function accessDecision(allowed = true, overrides = {}) {
  const staff = overrides.rule === "ACC-2" || (overrides.role ?? "STUDENT") !== "STUDENT";
  return {
    allowed,
    rule: staff ? "ACC-2" : "ACC-1",
    person_id: PERSON_ID,
    school_id: SCHOOL_ID,
    program: "reading",
    subject: "english",
    role: "STUDENT",
    seat_id: null,
    licence_id: null,
    reason: allowed ? "allowed" : "seat_missing",
    checks: {
      active: true,
      membership: true,
      seat: staff ? null : allowed,
      licence: true,
      term: true,
    },
    evaluated_at: NOW.toISOString(),
    ...overrides,
  };
}

/**
 * Builds the result of the one read query of a request (SES-7, SES-15).
 * The query returns the session summary (`school_id` projects the active
 * school, CON-2), the person, the access decision, the school version and
 * the class login, all in one result. The access decision follows the role:
 * a student gets ACC-1, a teacher or a school admin gets ACC-2 (SEAT-3).
 * @param overrides The parts that the caller changes.
 * @returns The result of the one read.
 */
export function validation(overrides = {}) {
  const base = {
    session: {
      id: "ses-live-1",
      person_id: PERSON_ID,
      school_id: SCHOOL_ID,
      expires_at: new Date(NOW.getTime() + 60 * 60 * 1000).toISOString(),
      auth_strength: "full",
      idle_timeout_seconds: 1800,
      last_seen_at: NOW.toISOString(),
      created_at: NOW.toISOString(),
      origin_program: "reading",
      class_id: null,
      class_login_session_id: null,
    },
    person: {
      id: PERSON_ID,
      username: "bluetiger47",
      display_username: "BlueTiger47",
      name: "Student A1",
      school_id: SCHOOL_ID,
    },
    role: "STUDENT",
    liveMembershipForActiveSchool: true,
    access: accessDecision(true),
    schoolVersion: 7,
    classLogin: null,
  };
  const { session, access, role, ...rest } = overrides;
  const merged = { ...base, ...rest, role: role ?? base.role };
  return {
    ...merged,
    session: { ...base.session, ...(session ?? {}) },
    access: access ?? accessDecision(true, { role: merged.role }),
  };
}

/** Builds the sign-in context that the port returns for a person (SES-3, SES-4, ACC-5). */
export function signIn(role = "STUDENT", overrides = {}) {
  return {
    role,
    schools: [{ school_id: SCHOOL_ID, version: 7 }],
    activeSchoolId: SCHOOL_ID,
    access: accessDecision(true, { role }),
    ...overrides,
  };
}

/** Builds the person row that the port returns for a username. */
export function loginSubject(credentials, overrides = {}) {
  return {
    person: {
      id: PERSON_ID,
      username: "bluetiger47",
      display_username: "BlueTiger47",
      name: "Student A1",
      email: null,
      image: null,
      email_verified: null,
      school_id: SCHOOL_ID,
      status: "active",
    },
    credentials,
    ...overrides,
  };
}

/**
 * Sets up a username and password sign-in that the port accepts.
 * @param hash A password hash from `hashPassword`.
 * @param role The role that the sign-in context holds.
 * @param options The port, the adapter options and the credential rows.
 * @returns The adapter, the port and the mocked dependencies.
 */
export function readyLogin(hash, role = "STUDENT", options = {}) {
  const port = makePort();
  port.findLoginSubject.mockResolvedValue(
    loginSubject(options.credentials ?? [{ provider: "credential", password_hash: hash, temporary_password_issued_at: null }]),
  );
  port.resolveSignIn.mockResolvedValue(signIn(role));
  return makeAdapter(port, options);
}

/**
 * Builds a class login session in the shape of `DirectoryClassLoginSessionSummary`
 * (SES-14). The contract is strict, so the summary holds no other field.
 * @param overrides The parts that the caller changes.
 * @returns The class login summary.
 */
export function classLoginSummary(overrides = {}) {
  return {
    id: CLASS_LOGIN_ID,
    school_id: SCHOOL_ID,
    class_id: CLASS_ID,
    teacher_id: "dir_teacher_0001",
    starts_at: NOW.toISOString(),
    expires_at: new Date(NOW.getTime() + 6 * 60 * 60 * 1000).toISOString(),
    closed_at: null,
    ...overrides,
  };
}

/** Builds the person summary that `resolveStudentLogin` returns (CON-2). */
export function personSummary(overrides = {}) {
  return {
    id: PERSON_ID,
    username: "bluetiger47",
    display_username: "BlueTiger47",
    name: "Student A1",
    school_id: SCHOOL_ID,
    ...overrides,
  };
}

/**
 * The three student sign-in inputs of section 18.1, without `program` and `now`.
 * The adapter sends `method` and these fields in place of `username` and
 * `password`. `studentId` is the person id.
 */
export const STUDENT_LOGIN_INPUT = {
  picture_password: {
    method: "picture_password",
    classCode: "FIXTURE-CODE",
    studentId: PERSON_ID,
    pictures: [3, 1, 4],
  },
  qr_card: { method: "qr_card", token: "card-token-value" },
  class_code_name: {
    method: "class_code_name",
    classCode: "FIXTURE-CODE",
    studentId: PERSON_ID,
  },
} as const;

/**
 * Removes `now` from a port call and checks that it names the instant `at`.
 * The port may take a `Date` or an ISO text. The test accepts both.
 * @param input The input that the port received.
 * @param at The instant that `now` must name.
 * @returns The input without `now`, so a test can compare the other fields exactly.
 */
export function withoutNow(input: { now: Date | string }, at: Date = NOW) {
  const { now, ...rest } = input;
  if (new Date(now).getTime() !== at.getTime()) {
    throw new Error(`The port call carries the instant ${String(now)}, not ${at.toISOString()}`);
  }
  return rest;
}

/** The sign-in request of a username and password. */
export function passwordLogin(overrides = {}) {
  return {
    username: "BlueTiger47",
    password: "correct-horse-battery",
    program: "reading",
    ip: "203.0.113.9",
    userAgent: "vitest",
    ...overrides,
  };
}
