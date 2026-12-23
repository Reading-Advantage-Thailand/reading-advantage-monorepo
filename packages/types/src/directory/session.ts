import { z } from "zod";
import {
  directoryAuthStrengthSchema,
  directoryIdSchema,
  directoryProgramSchema,
  directoryUuidSchema,
  isoTimestampSchema,
} from "./common.js";
import {
  directoryClassLoginSessionSummarySchema,
  directoryPersonSummarySchema,
} from "./summaries.js";

/**
 * The session contracts of the directory (SES-10, SES-14, section 18.1).
 *
 * The session view, the person summary and the session check live in
 * `summaries.ts` (CON-2). No contract of this file holds a token or a hash in
 * a result. A password hash never enters a log or an audit row (SES-2).
 *
 * Transaction scope of section 18.1. `transaction(run)` opens one database
 * transaction, and every member inside `run` uses its connection. `login` runs
 * `lockPerson`, then the session deletes, then `createSession`.
 * `closeClassLogin` runs the port `closeClassLogin`, then
 * `deleteSessionsByClassLogin`. `validateSession` runs in no transaction,
 * because it is one read.
 */

/** The request of one sign-in by username and password (SES-10). */
export const directorySignInRequestSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  program: directoryProgramSchema.optional(),
  school_id: directoryUuidSchema.optional(),
});

/** The request of one sign-in by username and password. */
export type DirectorySignInRequest = z.infer<
  typeof directorySignInRequestSchema
>;

/**
 * The request of one student sign-in (SES-10, SES-14).
 *
 * The three methods follow `picturePasswordSignInInput`, `qrTokenSignInInput`
 * and `codeOnlySignInInput` of `packages/domain/src/student-login/contracts.ts`.
 * `studentId` is the person id. `pictures` holds one integer for each picture
 * step. `now` is the instant of the request.
 */
export const directoryResolveStudentLoginRequestSchema = z.discriminatedUnion(
  "method",
  [
    z.object({
      method: z.literal("picture_password"),
      program: directoryProgramSchema,
      now: isoTimestampSchema,
      classCode: z.string().min(1),
      studentId: directoryIdSchema,
      pictures: z.array(z.number().int()),
    }),
    z.object({
      method: z.literal("qr_card"),
      program: directoryProgramSchema,
      now: isoTimestampSchema,
      token: z.string().min(1),
    }),
    z.object({
      method: z.literal("class_code_name"),
      program: directoryProgramSchema,
      now: isoTimestampSchema,
      classCode: z.string().min(1),
      studentId: directoryIdSchema,
    }),
  ],
);

/** The request of one student sign-in. */
export type DirectoryResolveStudentLoginRequest = z.infer<
  typeof directoryResolveStudentLoginRequestSchema
>;

/** A successful student sign-in includes the class login for code-only access. */
const directoryStudentSignInBody = z.object({
  outcome: z.literal("signed_in"),
  person: directoryPersonSummarySchema,
  classLogin: directoryClassLoginSessionSummarySchema.nullable().default(null),
});

/** A class that requires a picture password refuses code-only access without returning a person. */
export const directoryStudentLoginRefusalSchema = z.object({
  outcome: z.literal("refused"),
  refusal: z.literal("picture_password_required"),
});

/** The refusal of a class code and name sign-in while the class has the picture password on. */
export type DirectoryStudentLoginRefusal = z.infer<
  typeof directoryStudentLoginRefusalSchema
>;

/** The outcome distinguishes a sign-in from a refusal. Invalid credentials return null (SES-10, SES-14). */
export const directoryResolveStudentLoginResultSchema = z
  .discriminatedUnion("outcome", [directoryStudentSignInBody, directoryStudentLoginRefusalSchema])
  .nullable();

/** The result of one student sign-in. */
export type DirectoryResolveStudentLoginResult = z.infer<
  typeof directoryResolveStudentLoginResultSchema
>;

/**
 * The request to create one session (SES-2, SES-14, section 18.1).
 *
 * The adapter makes `id`, the key of `sessions`, as a random text.
 * `token_hash` is the SHA-256 hex hash of the token, so the table has no raw
 * token. A `code_only` session names its class, its class login and its origin
 * program; the session table check `sessions_code_only_scope_check` enforces
 * the same rule.
 */
export const directoryCreateSessionRequestSchema = z.object({
  id: z.string().min(1),
  token_hash: z.string().length(64),
  person_id: directoryIdSchema,
  expires_at: isoTimestampSchema,
  auth_strength: directoryAuthStrengthSchema,
  idle_timeout_seconds: z.number().int().nonnegative().nullable(),
  origin_program: directoryProgramSchema.nullable(),
  active_school_id: directoryUuidSchema.nullable(),
  class_id: directoryUuidSchema.nullable(),
  class_login_session_id: directoryUuidSchema.nullable(),
  ip_address: z.string().min(1).nullable(),
  user_agent: z.string().nullable(),
});

/** The request to create one session. */
export type DirectoryCreateSessionRequest = z.infer<
  typeof directoryCreateSessionRequestSchema
>;

/** The result of one session create: void (section 18.1). */
export const directoryCreateSessionResultSchema = z.void();

/** The result of one session create. */
export type DirectoryCreateSessionResult = z.infer<
  typeof directoryCreateSessionResultSchema
>;

/**
 * The request to close one class login (SES-14, section 18.1).
 *
 * A close sets `closed_at` to `now` where it is null. A second call changes
 * nothing. The close deletes the `code_only` sessions of that class login in
 * the same transaction.
 */
export const directoryCloseClassLoginRequestSchema = z.object({
  classLoginSessionId: directoryUuidSchema,
  now: isoTimestampSchema,
});

/** The request to close one class login. */
export type DirectoryCloseClassLoginRequest = z.infer<
  typeof directoryCloseClassLoginRequestSchema
>;

/** The result of one class login close: void (section 18.1). */
export const directoryCloseClassLoginResultSchema = z.void();

/** The result of one class login close. */
export type DirectoryCloseClassLoginResult = z.infer<
  typeof directoryCloseClassLoginResultSchema
>;
