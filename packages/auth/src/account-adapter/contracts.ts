import { z } from "zod";
import type { PostgresJsDatabase } from "@reading-advantage/db";
import type * as schema from "@reading-advantage/db/schema";
import {
  DIRECTORY_PROGRAMS,
  directoryRateLimitCheckSchema,
  directoryRateLimitRequestSchema,
} from "@reading-advantage/types/directory";
import { ROLES, type Role } from "../roles.js";
import { PASSWORD_MAX_LENGTH } from "../password-schema.js";
import { ACCOUNT_IP_MAX_LENGTH, ACCOUNT_USER_AGENT_MAX_LENGTH } from "./request-meta.js";

/**
 * The contracts of the account adapter (FR-1).
 *
 * Every member of the FR-1 surface table takes an input contract and returns
 * an output contract. The names carry the `account` prefix. The directory row
 * contracts come from `@reading-advantage/types/directory`.
 */

/** The Phase 1 stub error kept for the `surface.test.ts` guard that no member throws it. */
export class NotImplementedError extends Error {
  constructor(member: string) {
    super(`NotImplemented: ${member}`);
    this.name = "NotImplementedError";
  }
}

/** The store of the adapter (FR-2). */
export const accountStoreSchema = z.enum(["local", "directory"]);

/** The store of the adapter (FR-2). */
export type AccountStore = z.infer<typeof accountStoreSchema>;

/** The environment that selects the account store (FR-2). */
export const accountStoreEnvSchema = z.object({
  AUTH_ACCOUNT_STORE: z.string().optional(),
});

/** The environment that selects the account store (FR-2). */
export type AccountStoreEnv = z.infer<typeof accountStoreEnvSchema>;

/** The environment of the session cookie (FR-3). */
export const sessionCookieEnvSchema = z.object({
  production: z.boolean(),
});

/** The kind of process that holds a directory pool (SES-9). */
export const accountPoolProcessSchema = z.enum(["learner", "job"]);

/** The size of a directory pool (SES-9). */
export const accountPoolMaxSchema = z.number().int().positive();

/** The roles of the adapter. */
export const accountRoleSchema = z.enum(Object.values(ROLES) as [Role, ...Role[]]);

/**
 * The handle that a mode-local write runs on (D25).
 *
 * It is the main Drizzle handle or the transaction of the caller. The adapter
 * never opens a transaction of its own when the request names one.
 */
export type AccountExecutor = PostgresJsDatabase<typeof schema>;

/**
 * The handle that a mode-local write runs on (D25).
 *
 * The check accepts any object so a test double can stand in for the handle.
 */
export const accountExecutorSchema = z.custom<AccountExecutor>(
  (value) => typeof value === "object" && value !== null,
  { message: "A mode-local request names the executor of its write" },
);

/** The error of the adapter (FR-1). */
export const accountAdapterErrorSchema = z.object({
  statusCode: z.number().int().min(400).max(599),
  code: z.string().min(1),
  retryAfterSeconds: z.number().int().positive().nullable().optional(),
  captchaRequired: z.boolean().optional(),
});

/** The shape of the error of the adapter (FR-1). */
export type AccountAdapterErrorShape = z.infer<typeof accountAdapterErrorSchema>;

/**
 * The error of the adapter (FR-1).
 *
 * A refusal of the adapter carries a status code and a machine-readable code.
 * A temporary password refuses with the code `PASSWORD_CHANGE_REQUIRED` (D34).
 */
export class AccountAdapterError extends Error {
  /** The HTTP status of the refusal. */
  readonly statusCode: number;

  /** The machine-readable code of the refusal. */
  readonly code: string;

  /** The seconds that remain in the window of a refused bucket. */
  readonly retryAfterSeconds: number | null;

  /** True when the username bucket requires a captcha (FR-7, D32). */
  readonly captchaRequired?: boolean;

  /**
   * Creates the error of the adapter.
   * @param statusCode The HTTP status of the refusal.
   * @param code The machine-readable code of the refusal.
   * @param retryAfterSeconds The seconds that remain in the window of a refused bucket.
   * @param captchaRequired True when the refused bucket requires a captcha.
   */
  constructor(
    statusCode: number,
    code: string,
    retryAfterSeconds: number | null = null,
    captchaRequired?: boolean,
  ) {
    super(`${statusCode} ${code}`);
    this.name = "AccountAdapterError";
    this.statusCode = statusCode;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.captchaRequired = captchaRequired;
  }
}

/**
 * Parses one adapter request into its contract (FR-1).
 * @param schema The Zod contract of the request.
 * @param input The input of the caller.
 * @returns The parsed request.
 * @throws {AccountAdapterError} With code 400 when the input does not match the contract.
 */
export function parseAccountRequest<T extends z.ZodTypeAny>(
  schema: T,
  input: unknown,
): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AccountAdapterError(400, "INVALID_REQUEST");
  }
  return result.data;
}

/**
 * Parses one mode-local write request and requires its executor (D25).
 * @param schema The Zod contract of the request.
 * @param input The input of the caller.
 * @returns The parsed request with its executor.
 * @throws {AccountAdapterError} With code 400 when the input is invalid, or 500 when the executor is absent.
 */
export function parseLocalRequest<T extends z.ZodTypeAny>(
  schema: T,
  input: unknown,
): z.output<T> {
  const parsed = parseAccountRequest(schema, input);
  if ((parsed as { executor?: unknown }).executor === undefined) {
    throw new AccountAdapterError(500, "EXECUTOR_REQUIRED");
  }
  return parsed;
}

/** The result of a call that writes nothing and returns nothing (FR-1). */
export const accountVoidResultSchema = z.void();

/** The cookie of a session (FR-1). */
export const accountCookieSchema = z.object({
  name: z.string().min(1),
  value: z.string().nullable().optional(),
  domain: z.string().min(1).nullable(),
  path: z.literal("/"),
  httpOnly: z.literal(true),
  secure: z.boolean(),
  sameSite: z.literal("Lax"),
  maxAge: z.number().int().nonnegative().optional(),
  expires: z.string().optional(),
});

/** The cookie of a session (FR-1). */
export type AccountCookie = z.infer<typeof accountCookieSchema>;

/** The dependencies of the adapter (FR-1, D25, D34). */
export const accountAdapterDepsSchema = z
  .object({
    store: accountStoreSchema,
    db: z.unknown().optional(),
    port: z.unknown().optional(),
    audit: z.object({
      record: z.custom<(...args: never[]) => unknown>((value) => typeof value === "function"),
    }),
    rateLimit: z.object({
      consume: z.custom<(...args: never[]) => unknown>((value) => typeof value === "function"),
      recordFailure: z.custom<(...args: never[]) => unknown>((value) => typeof value === "function"),
      resetLimit: z
        .custom<(...args: never[]) => unknown>((value) => typeof value === "function")
        .optional(),
    }),
    production: z.boolean(),
    now: z.custom<() => Date>((value) => typeof value === "function"),
    legacyUsersPasswordFallback: z.boolean().optional(),
    studentSessionPolicy: z.boolean().optional(),
    temporaryPasswordChange: z.boolean().optional(),
  })
  .superRefine((deps, ctx) => {
    if (deps.store === "local" && deps.port !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["port"],
        message: "Mode local takes no directory port",
      });
    }
    if (deps.store === "directory" && deps.db !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["db"],
        message: "Mode directory takes no database handle",
      });
    }
  });

/** The audit row of the adapter (FR-1, SEC-4). */
export const accountAuditEventSchema = z.object({
  action: z.string().min(1),
  actorPersonId: z.string().nullable(),
  actorStaffId: z.string().nullable(),
  actorRole: z.string().nullable(),
  schoolId: z.string().nullable(),
  targetType: z.string().nullable().optional(),
  targetId: z.string().nullable().optional(),
  ipAddress: z.string().nullable().optional(),
  userAgent: z.string().nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

/** The audit row of the adapter (FR-1, SEC-4). */
export type AccountAuditEvent = z.infer<typeof accountAuditEventSchema>;

/** The request of a password sign-in (FR-1). */
export const accountPasswordLoginRequestSchema = z
  .object({
    method: z.literal("password").optional(),
    username: z.string().min(1).max(100),
    password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
    program: z.string().min(1),
    ip: z.string().max(ACCOUNT_IP_MAX_LENGTH).optional(),
    userAgent: z.string().max(ACCOUNT_USER_AGENT_MAX_LENGTH).optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a student sign-in (FR-1). */
export const accountStudentLoginRequestSchema = z
  .object({
    method: z.enum(["picture_password", "qr_card", "class_code_name"]),
    classCode: z.string().optional(),
    studentId: z.string().optional(),
    pictures: z.array(z.number().int()).optional(),
    token: z.string().optional(),
    program: z.string().min(1),
    ip: z.string().max(ACCOUNT_IP_MAX_LENGTH).optional(),
    userAgent: z.string().max(ACCOUNT_USER_AGENT_MAX_LENGTH).optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a sign-in (FR-1). */
export const accountLoginRequestSchema = z.union([
  accountPasswordLoginRequestSchema,
  accountStudentLoginRequestSchema,
]);

/** The picture-password sign-in of mode directory (SES-10). */
const accountPictureLoginSchema = z
  .object({
    method: z.literal("picture_password"),
    classCode: z.string().min(1),
    studentId: z.string().min(1),
    pictures: z.array(z.number().int()),
    program: z.string().min(1),
    ip: z.string().max(ACCOUNT_IP_MAX_LENGTH).optional(),
    userAgent: z.string().max(ACCOUNT_USER_AGENT_MAX_LENGTH).optional(),
  })
  .strict();

/** The QR-card sign-in of mode directory (SES-10). */
const accountQrLoginSchema = z
  .object({
    method: z.literal("qr_card"),
    token: z.string().min(1),
    program: z.string().min(1),
    ip: z.string().max(ACCOUNT_IP_MAX_LENGTH).optional(),
    userAgent: z.string().max(ACCOUNT_USER_AGENT_MAX_LENGTH).optional(),
  })
  .strict();

/** The class-code-and-name sign-in of mode directory (SES-10). */
const accountClassCodeLoginSchema = z
  .object({
    method: z.literal("class_code_name"),
    classCode: z.string().min(1),
    studentId: z.string().min(1),
    program: z.string().min(1),
    ip: z.string().max(ACCOUNT_IP_MAX_LENGTH).optional(),
    userAgent: z.string().max(ACCOUNT_USER_AGENT_MAX_LENGTH).optional(),
  })
  .strict();

/** The request of a sign-in in mode directory: each method accepts only its own fields. */
export const accountDirectoryLoginRequestSchema = z.union([
  accountPasswordLoginRequestSchema,
  accountPictureLoginSchema,
  accountQrLoginSchema,
  accountClassCodeLoginSchema,
]);

/** The request of a sign-in (FR-1). */
export type AccountLoginRequest = z.input<typeof accountLoginRequestSchema>;

/**
 * The user of a request (FR-1, D35).
 *
 * A discriminated union keyed on `schoolChoiceRequired`. The choice state has
 * no role and no school. The chosen state has the membership role.
 */
export const accountCurrentUserResultSchema = z.discriminatedUnion("schoolChoiceRequired", [
  z.object({
    id: z.string().min(1),
    username: z.string(),
    name: z.string().nullable().optional(),
    role: z.null(),
    schoolId: z.null(),
    xp: z.number().int().optional(),
    level: z.number().int().optional(),
    cefrLevel: z.string().optional(),
    authStrength: z.enum(["full", "code_only"]).optional(),
    schoolChoiceRequired: z.literal(true),
    classId: z.string().optional(),
  }),
  z.object({
    id: z.string().min(1),
    username: z.string(),
    name: z.string().nullable().optional(),
    role: accountRoleSchema,
    schoolId: z.string().nullable(),
    xp: z.number().int().optional(),
    level: z.number().int().optional(),
    cefrLevel: z.string().optional(),
    authStrength: z.enum(["full", "code_only"]).optional(),
    schoolChoiceRequired: z.literal(false),
    classId: z.string().optional(),
  }),
]);

/** The user of a request (FR-1). */
export type AccountCurrentUser = z.infer<typeof accountCurrentUserResultSchema>;

/** The result of a sign-in (FR-1). */
export const accountLoginResultSchema = z.object({
  token: z.string().length(64),
  expiresAt: z.string(),
  authStrength: z.enum(["full", "code_only"]),
  user: accountCurrentUserResultSchema,
  schoolChoiceRequired: z.boolean(),
  cookie: accountCookieSchema,
});

/** The result of a sign-in (FR-1). */
export type AccountLoginResult = z.infer<typeof accountLoginResultSchema>;

/** The request of a sign-out (FR-1). */
export const accountLogoutRequestSchema = z
  .object({
    token: z.string().nullable(),
    program: z.string().optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of a sign-out (FR-1). */
export const accountLogoutResultSchema = z.object({
  cookie: accountCookieSchema,
});

/** The request of the user of a request (FR-1). */
export const accountCurrentUserRequestSchema = z
  .object({
    token: z.string(),
    program: z.string().optional(),
    page: z.unknown().optional(),
    schoolId: z.string().optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a role check (FR-1). */
export const accountRequireRoleRequestSchema = z
  .object({
    token: z.string(),
    program: z.string().optional(),
    roles: z.array(accountRoleSchema).nonempty(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a password change (FR-1). */
export const accountChangePasswordRequestSchema = z
  .object({
    token: z.string(),
    program: z.string().optional(),
    currentPassword: z.string().min(1),
    newPassword: z.string().min(1),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a temporary-password change (FR-1). */
export const accountTemporaryPasswordChangeRequestSchema = z
  .object({
    username: z.string().min(1).max(100),
    password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
    newPassword: z.string().min(1),
    ip: z.string().max(ACCOUNT_IP_MAX_LENGTH).optional(),
    userAgent: z.string().max(ACCOUNT_USER_AGENT_MAX_LENGTH).optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of a temporary-password change (FR-1). */
export const accountTemporaryPasswordChangeResultSchema = z.object({
  success: z.literal(true),
});

/** The password rule of a directory password write. */
const accountNewPasswordSchema = z.string().min(8).max(128);

/** The request of a password change in mode directory. */
export const accountDirectoryChangePasswordRequestSchema = z
  .object({
    token: z.string().min(1),
    program: z.string().min(1),
    currentPassword: z.string().min(1),
    newPassword: accountNewPasswordSchema,
  })
  .strict();

/** The request of a temporary-password change in mode directory. */
export const accountDirectoryTemporaryPasswordChangeRequestSchema = z
  .object({
    username: z.string().min(1).max(100),
    password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
    newPassword: accountNewPasswordSchema,
    ip: z.string().max(ACCOUNT_IP_MAX_LENGTH).optional(),
    userAgent: z.string().max(ACCOUNT_USER_AGENT_MAX_LENGTH).optional(),
  })
  .strict()
  .refine((request) => request.newPassword !== request.password);

/** The request of a cookie read (FR-1). */
export const accountReadSessionCookieRequestSchema = z.object({
  cookieHeader: z.string().nullable().optional(),
});

/** The result of a cookie read (FR-1). */
export const accountReadSessionCookieResultSchema = z.object({
  name: z.string().min(1),
  value: z.string().nullable(),
});

/** The first instant that the `sessions` table can carry. */
const MIN_SESSION_INSTANT_MS = Date.parse("0100-01-01T00:00:00.000Z");

/** The last instant that the `sessions` table can carry. */
const MAX_SESSION_INSTANT_MS = Date.parse("9999-12-31T23:59:59.999Z");

/**
 * An ISO 8601 date-time with an offset inside the sessions window (FR-1).
 *
 * `z.string().datetime({ offset: true })` accepts offsets such as `+24:00`
 * that `Date` reads as an invalid date. The refine refuses them. It also
 * refuses an instant outside 0100-01-01T00:00:00Z to 9999-12-31T23:59:59.999Z
 * after the offset, because Postgres reads years 0001 to 0099 as another year
 * or as an invalid date.
 */
const accountIsoDateTimeSchema = z
  .string()
  .datetime({ offset: true })
  .refine((value) => {
    const instant = Date.parse(value);
    return (
      !Number.isNaN(instant) &&
      instant >= MIN_SESSION_INSTANT_MS &&
      instant <= MAX_SESSION_INSTANT_MS
    );
  });

/** The request of a cookie write (FR-1). */
export const accountSetSessionCookieRequestSchema = z.object({
  token: z.string().min(1),
  expiresAt: accountIsoDateTimeSchema,
});

/** The result of a cookie write (FR-1). */
export const accountSetSessionCookieResultSchema = z.object({
  cookie: accountCookieSchema,
});

/** The request of a cookie clear (FR-1). */
export const accountClearSessionCookieRequestSchema = z
  .object({
    program: z.string().optional(),
  })
  .passthrough();

/** The result of a cookie clear (FR-1). */
export const accountClearSessionCookieResultSchema = z.object({
  cookie: accountCookieSchema,
});

/** The request of a session creation (FR-1). */
export const accountSessionCreateRequestSchema = z
  .object({
    userId: z.string().min(1),
    program: z.string().optional(),
    authStrength: z.enum(["full", "code_only"]).optional(),
    expiresAt: accountIsoDateTimeSchema.optional(),
    idleTimeoutSeconds: z.number().int().positive().optional(),
    singleDevice: z.boolean().optional(),
    classId: z.string().optional(),
    classLoginSessionId: z.string().optional(),
    originProgram: z.string().optional(),
    ipAddress: z.string().max(ACCOUNT_IP_MAX_LENGTH).optional(),
    userAgent: z.string().max(ACCOUNT_USER_AGENT_MAX_LENGTH).optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a session creation in mode directory (ACC-5). */
export const accountDirectorySessionCreateRequestSchema = z
  .object({
    userId: z.string().min(1),
    program: z.string().min(1),
    authStrength: z.enum(["full", "code_only"]).optional(),
    expiresAt: accountIsoDateTimeSchema.optional(),
    idleTimeoutSeconds: z.number().int().positive().optional(),
    singleDevice: z.boolean().optional(),
    classId: z.string().uuid().optional(),
    classLoginSessionId: z.string().uuid().optional(),
    originProgram: z.string().min(1).optional(),
    activeSchoolId: z.string().uuid().nullable().optional(),
    ipAddress: z.string().max(ACCOUNT_IP_MAX_LENGTH).optional(),
    userAgent: z.string().max(ACCOUNT_USER_AGENT_MAX_LENGTH).optional(),
  })
  .strict();

/** The result of a session creation (FR-1). */
export const accountSessionCreateResultSchema = z.object({
  id: z.string().min(1),
  token: z.string().length(64),
  expiresAt: z.string(),
  authStrength: z.enum(["full", "code_only"]),
  cookie: accountCookieSchema,
});

/** The request of a session validation (FR-1). */
export const accountSessionValidateRequestSchema = z
  .object({
    token: z.string(),
    program: z.string().optional(),
    page: z.unknown().optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a session delete (FR-1). */
export const accountSessionDeleteRequestSchema = z
  .object({
    token: z.string(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/**
 * The request of a school choice (FR-1: an empty or blank program is
 * invalid input; a program outside `DIRECTORY_PROGRAMS` is invalid input).
 * `parseAccountRequest` turns a refusal into a 400 before any write.
 */
export const accountSessionChooseSchoolRequestSchema = z
  .object({
    token: z.string(),
    program: z
      .string()
      .trim()
      .min(1)
      .refine((value) => (DIRECTORY_PROGRAMS as readonly string[]).includes(value), {
        message: "unknown program",
      })
      .optional(),
    schoolId: z.string().uuid(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a class-login close (FR-1). */
export const accountSessionCloseClassLoginRequestSchema = z
  .object({
    classLoginSessionId: z.string().uuid(),
    now: accountIsoDateTimeSchema.optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a session revoke (FR-1). */
export const accountSessionRevokeAllRequestSchema = z
  .object({
    userId: z.string().min(1),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of a session revoke (FR-1). */
export const accountSessionRevokeAllResultSchema = z.object({
  revoked: z.number().int().nonnegative(),
});

/** The request of the live sessions of people (FR-1). */
export const accountLiveSessionsRequestSchema = z
  .object({
    personIds: z.array(z.string().min(1)).nonempty(),
    now: accountIsoDateTimeSchema.optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of the live sessions of people (FR-1). */
export const accountLiveSessionsResultSchema = z.object({
  sessions: z.array(
    z.object({
      personId: z.string().min(1),
      sessionId: z.string().min(1),
      createdAt: z.string(),
      lastSeenAt: z.string().nullable(),
      expiresAt: z.string(),
      idleTimeoutSeconds: z.number().int().nullable(),
    }),
  ),
});

/** The request of a password hash (FR-1). */
export const accountPasswordHashRequestSchema = z
  .object({
    password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of a password hash (FR-1). */
export const accountPasswordHashResultSchema = z.object({
  hash: z.string().min(1),
});

/** The request of a password check (FR-1). */
export const accountPasswordVerifyRequestSchema = z
  .object({
    password: z.string(),
    hash: z.string(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of a password check (FR-1). */
export const accountPasswordVerifyResultSchema = z.object({
  valid: z.boolean(),
});

/** The request of a hash migration (FR-1). */
export const accountRehashRequestSchema = z
  .object({
    userId: z.string().min(1),
    password: z.string(),
    storedHash: z.string(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of a hash migration (FR-1). */
export const accountRehashResultSchema = z.object({
  migrated: z.boolean(),
});

/** The request of a legacy-hash adoption (FR-1). */
export const accountAdoptLegacyRequestSchema = z
  .object({
    userId: z.string().min(1),
    password: z.string(),
    legacyHash: z.string(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of a legacy-hash adoption (FR-1). */
export const accountAdoptLegacyResultSchema = z.object({
  adopted: z.boolean(),
});

/** The request of the dummy hash (FR-1). */
export const accountDummyHashRequestSchema = z
  .object({
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of the dummy hash (FR-1). */
export const accountDummyHashResultSchema = z.object({
  hash: z.string().min(1),
});

/** The result of a credential lookup (FR-1). */
export const accountCredentialLookupResultSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  providerId: z.string().min(1),
  password: z.string().nullable(),
  temporaryPasswordIssuedAt: z.string().nullable(),
});

/** The request of the dummy lookup (FR-1). */
export const accountDummyLookupRequestSchema = z
  .object({
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of the dummy lookup (FR-1). */
export const accountDummyLookupResultSchema = z.object({
  row: accountCredentialLookupResultSchema.nullable(),
});

/** The request of a credential lookup (FR-1). */
export const accountCredentialLookupRequestSchema = z
  .object({
    userId: z.string().min(1),
    provider: z.string().min(1).optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a password check by e-mail (FR-1). */
export const accountHasPasswordRequestSchema = z
  .object({
    email: z.string().min(1),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of a password check by e-mail (FR-1). */
export const accountHasPasswordResultSchema = z.object({
  hasPassword: z.boolean(),
});

/** The request of an account creation (FR-1). */
export const accountCreateCredentialRequestSchema = z
  .object({
    username: z.string().min(1),
    displayUsername: z.string().min(1),
    name: z.string().min(1),
    password: z.string().min(1),
    role: accountRoleSchema,
    schoolId: z.string().min(1),
    actorUserId: z.string().min(1),
    actorRole: accountRoleSchema,
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The result of an account creation (FR-1). */
export const accountCreateCredentialResultSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
  displayName: z.string(),
  role: accountRoleSchema,
  schoolId: z.string().min(1),
});

/** The request of a credential write (FR-1). */
export const accountUpsertCredentialRequestSchema = z
  .object({
    userId: z.string().min(1),
    passwordHash: z.string().min(1),
    id: z.string().min(1).optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a credential replacement (FR-1). */
export const accountReplaceCredentialRequestSchema = z
  .object({
    userId: z.string().min(1),
    passwordHash: z.string().min(1),
    providerId: z.string().min(1).optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The request of a credential replacement with a session revoke (FR-1). */
export const accountReplaceCredentialAndRevokeRequestSchema = z
  .object({
    userId: z.string().min(1),
    passwordHash: z.string().min(1),
    providerId: z.string().min(1).optional(),
    executor: accountExecutorSchema.optional(),
  })
  .passthrough();

/** The dependencies of the login rate limit (FR-7, D32). */
export const accountLoginRateLimitDepsSchema = z.object({
  db: z.unknown(),
  now: z.custom<() => Date>((value) => typeof value === "function").optional(),
});

/** The login rate limit of the adapter (FR-7, D32). */
export const accountLoginRateLimitSchema = z.object({
  consume: z.custom<(...args: never[]) => unknown>((value) => typeof value === "function"),
  recordFailure: z.custom<(...args: never[]) => unknown>((value) => typeof value === "function"),
  resetLimit: z
    .custom<(...args: never[]) => unknown>((value) => typeof value === "function")
    .optional(),
});

/** The request of one rate limit call (FR-7). */
export { directoryRateLimitRequestSchema, directoryRateLimitCheckSchema };

/** The request of one rate limit call (FR-7). */
export type AccountRateLimitRequest = z.infer<typeof directoryRateLimitRequestSchema>;

/**
 * The answer of one rate limit call (FR-7).
 *
 * Mode local keeps the captcha flag of today (D32). The legacy
 * `checkRateLimit` returns no failure count, so `remaining` is the configured
 * maximum on an allowed check and is not a live count in mode local.
 */
export type AccountRateLimitCheck = z.infer<typeof directoryRateLimitCheckSchema> & {
  /** Mode local keeps the captcha flag of today (D32). */
  captchaRequired?: boolean;
};

/** The rate limit calls of the adapter (FR-7, D32). */
export interface AccountRateLimit {
  consume(request: AccountRateLimitRequest): Promise<AccountRateLimitCheck>;
  recordFailure(request: AccountRateLimitRequest): Promise<void>;
  resetLimit?(request: { username: string; ip?: string }): Promise<void>;
}

/** The audit calls of the adapter (FR-1, SEC-4). */
export interface AccountAudit {
  /**
   * Records one audit event, optionally on a caller transaction handle.
   * A writer that joins a transaction receives its handle as the second argument.
   */
  record(event: AccountAuditEvent, handle?: unknown): Promise<void>;
}

/**
 * The dependencies of `createAccountAdapter` (FR-1, D25, D34).
 *
 * The type stays wide so a caller can hand a wrong shape to the builder and
 * read the refusal of the schema. The schema enforces the rule of the mode.
 */
export interface AccountAdapterDeps {
  /** The store of the adapter (FR-2). */
  store: AccountStore;
  /** The main handle of mode `local`. */
  db?: unknown;
  /** The port of mode `directory`. */
  port?: unknown;
  /** The audit writer of the app (FR-1). */
  audit: AccountAudit;
  /** The rate limit of the app (FR-7, D32). */
  rateLimit: AccountRateLimit;
  /** True in production (FR-3). */
  production: boolean;
  /** The clock of the adapter. */
  now: () => Date;
  /** Mode local: a user with no credential password may sign in with the legacy hash. */
  legacyUsersPasswordFallback?: boolean;
  /** Mode local: a student session ends at the end of the school day. */
  studentSessionPolicy?: boolean;
  /** Mode local: a correct temporary password refuses with `PASSWORD_CHANGE_REQUIRED`. */
  temporaryPasswordChange?: boolean;
}

/** The resolved dependencies of mode `local` (FR-1, D25, D34). */
export interface AccountLocalDeps {
  /** The store of the adapter. */
  store: "local";
  /** The main handle of mode local. */
  db: AccountExecutor;
  /** The audit writer of the app. */
  audit: AccountAudit;
  /** The rate limit of the app. */
  rateLimit: AccountRateLimit;
  /** True in production. */
  production: boolean;
  /** The clock of the adapter. */
  now: () => Date;
  /** A user with no credential password may sign in with the legacy hash. */
  legacyUsersPasswordFallback: boolean;
  /** A student session ends at the end of the school day. */
  studentSessionPolicy: boolean;
  /** A correct temporary password refuses with `PASSWORD_CHANGE_REQUIRED`. */
  temporaryPasswordChange: boolean;
}

/** The context of the local members of the adapter (D25). */
export interface AccountLocalContext {
  /** The resolved dependencies of mode local. */
  deps: AccountLocalDeps;
  /**
   * Returns the executor of a mode-local request (D25).
   * @param request The request with an optional executor.
   * @returns The transaction of the request, or the main handle.
   */
  executorFor(request: { executor?: AccountExecutor }): AccountExecutor;
}

/** The resolved dependencies of mode `directory` (FR-1, FR-15). */
export interface AccountDirectoryDeps {
  /** The store of the adapter. */
  store: "directory";
  /** The directory port. */
  port: import("./port.js").DirectoryPort;
  /** The audit writer of the app. */
  audit: AccountAudit;
  /** The rate limit of the app. */
  rateLimit: AccountRateLimit;
  /** True in production. */
  production: boolean;
  /** The clock of the adapter. */
  now: () => Date;
}

/** The context of the directory members of the adapter. */
export interface AccountDirectoryContext {
  /** The resolved dependencies of mode directory. */
  deps: AccountDirectoryDeps;
}

/** The adapter surface of FR-1. */
export interface AccountAdapter {
  login(request: AccountLoginRequest): Promise<AccountLoginResult>;
  logout(
    request: z.input<typeof accountLogoutRequestSchema>,
  ): Promise<z.output<typeof accountLogoutResultSchema>>;
  getCurrentUser(
    request: z.input<typeof accountCurrentUserRequestSchema>,
  ): Promise<AccountCurrentUser | null>;
  requireUser(
    request: z.input<typeof accountCurrentUserRequestSchema>,
  ): Promise<AccountCurrentUser>;
  requireRole(
    request: z.input<typeof accountRequireRoleRequestSchema>,
  ): Promise<AccountCurrentUser>;
  changePassword(
    request: z.input<typeof accountChangePasswordRequestSchema>,
  ): Promise<void>;
  temporaryPassword: {
    change(
      request: z.input<typeof accountTemporaryPasswordChangeRequestSchema>,
    ): Promise<z.output<typeof accountTemporaryPasswordChangeResultSchema>>;
  };
  readSessionCookie(
    request: z.input<typeof accountReadSessionCookieRequestSchema>,
  ): z.output<typeof accountReadSessionCookieResultSchema>;
  setSessionCookie(
    request: z.input<typeof accountSetSessionCookieRequestSchema>,
  ): z.output<typeof accountSetSessionCookieResultSchema>;
  clearSessionCookie(
    request?: z.input<typeof accountClearSessionCookieRequestSchema>,
  ): z.output<typeof accountClearSessionCookieResultSchema>;
  session: {
    create(
      request: z.input<typeof accountSessionCreateRequestSchema>,
    ): Promise<z.output<typeof accountSessionCreateResultSchema>>;
    validate(
      request: z.input<typeof accountSessionValidateRequestSchema>,
    ): Promise<AccountCurrentUser | null>;
    delete(request: z.input<typeof accountSessionDeleteRequestSchema>): Promise<void>;
    chooseSchool(
      request: z.input<typeof accountSessionChooseSchoolRequestSchema>,
    ): Promise<void>;
    closeClassLogin(
      request: z.input<typeof accountSessionCloseClassLoginRequestSchema>,
    ): Promise<void>;
    revokeAll(
      request: z.input<typeof accountSessionRevokeAllRequestSchema>,
    ): Promise<z.output<typeof accountSessionRevokeAllResultSchema>>;
    liveForPeople(
      request: z.input<typeof accountLiveSessionsRequestSchema>,
    ): Promise<z.output<typeof accountLiveSessionsResultSchema>>;
  };
  credentials: {
    hash(
      request: z.input<typeof accountPasswordHashRequestSchema>,
    ): Promise<z.output<typeof accountPasswordHashResultSchema>>;
    verify(
      request: z.input<typeof accountPasswordVerifyRequestSchema>,
    ): Promise<z.output<typeof accountPasswordVerifyResultSchema>>;
    rehash(
      request: z.input<typeof accountRehashRequestSchema>,
    ): Promise<z.output<typeof accountRehashResultSchema>>;
    adoptLegacy(
      request: z.input<typeof accountAdoptLegacyRequestSchema>,
    ): Promise<z.output<typeof accountAdoptLegacyResultSchema>>;
    dummyHash(
      request?: z.input<typeof accountDummyHashRequestSchema>,
    ): Promise<z.output<typeof accountDummyHashResultSchema>>;
    dummyLookup(
      request?: z.input<typeof accountDummyLookupRequestSchema>,
    ): Promise<z.output<typeof accountDummyLookupResultSchema>>;
    get(
      request: z.input<typeof accountCredentialLookupRequestSchema>,
    ): Promise<z.output<typeof accountCredentialLookupResultSchema> | null>;
    hasPassword(
      request: z.input<typeof accountHasPasswordRequestSchema>,
    ): Promise<z.output<typeof accountHasPasswordResultSchema>>;
    create(
      request: z.input<typeof accountCreateCredentialRequestSchema>,
    ): Promise<z.output<typeof accountCreateCredentialResultSchema>>;
    upsert(
      request: z.input<typeof accountUpsertCredentialRequestSchema>,
    ): Promise<void>;
    replace(
      request: z.input<typeof accountReplaceCredentialRequestSchema>,
    ): Promise<void>;
    replaceAndRevoke(
      request: z.input<typeof accountReplaceCredentialAndRevokeRequestSchema>,
    ): Promise<void>;
  };
  audit: {
    record(event: AccountAuditEvent): Promise<void>;
  };
}
