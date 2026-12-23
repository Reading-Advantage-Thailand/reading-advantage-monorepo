import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { accounts, users } from "@reading-advantage/db/schema";
import { createCredentialAccount } from "../credential-account.js";
import {
  adoptLegacyPassword,
  hashPassword,
  rehashOnLogin,
  verifyPassword,
} from "../password.js";
import { revokeAllUserSessions } from "../session.js";
import {
  AccountAdapterError,
  accountAdoptLegacyRequestSchema,
  accountAdoptLegacyResultSchema,
  accountCreateCredentialRequestSchema,
  accountCreateCredentialResultSchema,
  accountCredentialLookupRequestSchema,
  accountCredentialLookupResultSchema,
  accountDummyHashRequestSchema,
  accountDummyHashResultSchema,
  accountDummyLookupRequestSchema,
  accountDummyLookupResultSchema,
  accountHasPasswordRequestSchema,
  accountHasPasswordResultSchema,
  accountPasswordHashRequestSchema,
  accountPasswordHashResultSchema,
  accountPasswordVerifyRequestSchema,
  accountPasswordVerifyResultSchema,
  accountRehashRequestSchema,
  accountRehashResultSchema,
  accountReplaceCredentialAndRevokeRequestSchema,
  accountReplaceCredentialRequestSchema,
  accountUpsertCredentialRequestSchema,
  parseAccountRequest,
  parseLocalRequest,
  type AccountAdapter,
  type AccountDirectoryContext,
  type AccountExecutor,
  type AccountLocalContext,
} from "./contracts.js";

/**
 * The credential calls of the adapter (FR-1, FR-6, D25).
 *
 * Mode `local` keeps today's primitives: Argon2id hashing, bcrypt
 * verification and one-shot migration, legacy `users.password` adoption, the
 * cached dummy hash and the dummy account lookup. Every write runs on the
 * executor of the request.
 */

let dummyHashPromise: Promise<string> | undefined;

/**
 * Returns a cached Argon2id hash of random bytes (FR-1, `login.ts:39`).
 * @returns The cached dummy hash.
 */
function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hashPassword(randomBytes(32).toString("hex")).catch((error) => {
    dummyHashPromise = undefined;
    throw error;
  });
  return dummyHashPromise;
}

/** The columns of a credential lookup (FR-1). */
const credentialColumns = {
  id: accounts.id,
  userId: accounts.userId,
  providerId: accounts.providerId,
  password: accounts.password,
  temporaryPasswordIssuedAt: accounts.temporaryPasswordIssuedAt,
};

/** The row that a credential lookup returns (FR-1). */
interface CredentialRow {
  id: string;
  userId: string;
  providerId: string;
  password: string | null;
  temporaryPasswordIssuedAt: Date | string | null;
}

/**
 * Maps one credential row to the result of the lookup contract (FR-1).
 * @param row The credential row.
 * @returns The lookup result.
 */
function mapCredentialRow(row: CredentialRow) {
  const issued = row.temporaryPasswordIssuedAt;
  return {
    id: row.id,
    userId: row.userId,
    providerId: row.providerId,
    password: row.password ?? null,
    temporaryPasswordIssuedAt:
      issued == null ? null : issued instanceof Date ? issued.toISOString() : String(issued),
  };
}

/**
 * Wraps a mode-local executor so a legacy primitive that opens its own
 * transaction delegates that transaction to the executor (D25).
 * @param executor The executor of the request.
 * @returns A database facade whose transaction delegates to the executor.
 */
function executorFacade(executor: AccountExecutor): AccountExecutor {
  const facade = {
    transaction: async (run: (tx: AccountExecutor) => Promise<unknown>) =>
      executor.transaction(async (tx) => run(tx as unknown as AccountExecutor)),
  };
  return facade as unknown as AccountExecutor;
}

/**
 * Updates the password of one credential row on an executor (FR-1).
 * @param executor The executor of the request.
 * @param userId The owner of the credential.
 * @param passwordHash The new password hash.
 * @param providerId The provider of the credential.
 * @param now The time of the write.
 * @returns Resolves when the update is done.
 */
async function replaceCredentialOn(
  executor: AccountExecutor,
  userId: string,
  passwordHash: string,
  providerId: string,
  now: Date,
): Promise<void> {
  await executor
    .update(accounts)
    .set({ password: passwordHash, updatedAt: now })
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, providerId)));
}

/**
 * Builds the credential calls of mode `local` (FR-1, FR-6).
 * @param context The dependencies and executor of mode local.
 * @returns The credential calls of the adapter.
 */
export function createLocalCredentialMembers(
  context: AccountLocalContext,
): AccountAdapter["credentials"] {
  return {
    hash: async (request) => {
      const parsed = parseAccountRequest(accountPasswordHashRequestSchema, request);
      return accountPasswordHashResultSchema.parse({
        hash: await hashPassword(parsed.password),
      });
    },

    verify: async (request) => {
      const parsed = parseAccountRequest(accountPasswordVerifyRequestSchema, request);
      return accountPasswordVerifyResultSchema.parse({
        valid: await verifyPassword(parsed.password, parsed.hash),
      });
    },

    rehash: async (request) => {
      const parsed = parseLocalRequest(accountRehashRequestSchema, request);
      const executor = context.executorFor(parsed);
      return accountRehashResultSchema.parse(
        await rehashOnLogin(executor, parsed.userId, parsed.password, parsed.storedHash),
      );
    },

    adoptLegacy: async (request) => {
      const parsed = parseLocalRequest(accountAdoptLegacyRequestSchema, request);
      const executor = context.executorFor(parsed);
      const adopted = await adoptLegacyPassword(
        executorFacade(executor),
        parsed.userId,
        parsed.password,
        parsed.legacyHash,
      );
      return accountAdoptLegacyResultSchema.parse({ adopted });
    },

    dummyHash: async (request) => {
      parseAccountRequest(accountDummyHashRequestSchema, request ?? {});
      return accountDummyHashResultSchema.parse({ hash: await getDummyHash() });
    },

    dummyLookup: async (request) => {
      const parsed = parseLocalRequest(accountDummyLookupRequestSchema, request ?? {});
      const executor = context.executorFor(parsed);
      const rows = await executor
        .select(credentialColumns)
        .from(accounts)
        .where(and(eq(accounts.userId, ""), eq(accounts.providerId, "credential")))
        .limit(1);
      return accountDummyLookupResultSchema.parse({
        row: rows[0] ? mapCredentialRow(rows[0]) : null,
      });
    },

    get: async (request) => {
      const parsed = parseLocalRequest(accountCredentialLookupRequestSchema, request);
      const executor = context.executorFor(parsed);
      const rows = await executor
        .select(credentialColumns)
        .from(accounts)
        .where(
          and(
            eq(accounts.userId, parsed.userId),
            eq(accounts.providerId, parsed.provider ?? "credential"),
          ),
        )
        .limit(1);
      return rows[0]
        ? accountCredentialLookupResultSchema.parse(mapCredentialRow(rows[0]))
        : null;
    },

    hasPassword: async (request) => {
      const parsed = parseLocalRequest(accountHasPasswordRequestSchema, request);
      const executor = context.executorFor(parsed);
      const rows = await executor
        .select({ password: accounts.password })
        .from(accounts)
        .innerJoin(
          users,
          and(eq(accounts.userId, users.id), eq(accounts.providerId, "credential")),
        )
        .where(eq(users.email, parsed.email))
        .limit(1);
      return accountHasPasswordResultSchema.parse({
        hasPassword: Boolean(rows[0]?.password),
      });
    },

    create: async (request) => {
      const parsed = parseLocalRequest(accountCreateCredentialRequestSchema, request);
      const executor = context.executorFor(parsed);
      const created = await createCredentialAccount(executorFacade(executor) as never, {
        username: parsed.username,
        displayUsername: parsed.displayUsername,
        name: parsed.name,
        password: parsed.password,
        role: parsed.role,
        schoolId: parsed.schoolId,
        actorUserId: parsed.actorUserId,
        actorRole: parsed.actorRole,
      });
      return accountCreateCredentialResultSchema.parse({
        id: created.id,
        username: created.username,
        displayName: created.displayName,
        role: created.role,
        schoolId: created.schoolId,
      });
    },

    upsert: async (request) => {
      const parsed = parseLocalRequest(accountUpsertCredentialRequestSchema, request);
      const executor = context.executorFor(parsed);
      await executor
        .insert(accounts)
        .values({
          id: parsed.id ?? `${parsed.userId}_credential`,
          userId: parsed.userId,
          providerId: "credential",
          password: parsed.passwordHash,
        })
        .onConflictDoUpdate({
          target: [accounts.userId, accounts.providerId],
          set: { password: parsed.passwordHash, updatedAt: context.deps.now() },
        });
    },

    replace: async (request) => {
      const parsed = parseLocalRequest(accountReplaceCredentialRequestSchema, request);
      const executor = context.executorFor(parsed);
      await replaceCredentialOn(
        executor,
        parsed.userId,
        parsed.passwordHash,
        parsed.providerId ?? "credential",
        context.deps.now(),
      );
    },

    replaceAndRevoke: async (request) => {
      const parsed = parseLocalRequest(
        accountReplaceCredentialAndRevokeRequestSchema,
        request,
      );
      const executor = context.executorFor(parsed);
      const providerId = parsed.providerId ?? "credential";
      const run = async (handle: AccountExecutor) => {
        await replaceCredentialOn(
          handle,
          parsed.userId,
          parsed.passwordHash,
          providerId,
          context.deps.now(),
        );
        await revokeAllUserSessions(handle, parsed.userId);
      };
      if (executor === context.deps.db) {
        await context.deps.db.transaction(async (tx) => {
          await run(tx as unknown as AccountExecutor);
        });
      } else {
        await run(executor);
      }
    },
  };
}

/**
 * Refuses a credential call that has no member on the directory port (FR-15).
 * @throws {AccountAdapterError} With code 501 `NOT_SUPPORTED_IN_MODE`.
 */
function unsupportedDirectoryCredential(): never {
  throw new AccountAdapterError(501, "NOT_SUPPORTED_IN_MODE");
}

/**
 * Builds the credential calls of mode `directory` (FR-1, FR-15).
 * @param context The dependencies of mode directory.
 * @returns The credential calls of the adapter.
 */
export function createDirectoryCredentialMembers(
  context: AccountDirectoryContext,
): AccountAdapter["credentials"] {
  const { port } = context.deps;
  return {
    hash: async (request) => {
      const parsed = parseAccountRequest(accountPasswordHashRequestSchema, request);
      return accountPasswordHashResultSchema.parse({
        hash: await hashPassword(parsed.password),
      });
    },

    verify: async (request) => {
      const parsed = parseAccountRequest(accountPasswordVerifyRequestSchema, request);
      return accountPasswordVerifyResultSchema.parse({
        valid: await verifyPassword(parsed.password, parsed.hash),
      });
    },

    rehash: async (request) => {
      const parsed = parseAccountRequest(accountRehashRequestSchema, request);
      if (parsed.storedHash.startsWith("$argon2id$")) {
        return accountRehashResultSchema.parse({ migrated: false });
      }
      if (!(await verifyPassword(parsed.password, parsed.storedHash))) {
        return accountRehashResultSchema.parse({ migrated: false });
      }
      await port.replaceCredential({
        personId: parsed.userId,
        passwordHash: await hashPassword(parsed.password),
      });
      return accountRehashResultSchema.parse({ migrated: true });
    },

    adoptLegacy: async (request) => {
      const parsed = parseAccountRequest(accountAdoptLegacyRequestSchema, request);
      if (!(await verifyPassword(parsed.password, parsed.legacyHash))) {
        return accountAdoptLegacyResultSchema.parse({ adopted: false });
      }
      const hash = parsed.legacyHash.startsWith("$argon2id$")
        ? parsed.legacyHash
        : await hashPassword(parsed.password);
      await port.adoptLegacyCredential({ personId: parsed.userId, passwordHash: hash });
      return accountAdoptLegacyResultSchema.parse({ adopted: true });
    },

    dummyHash: async (request) => {
      parseAccountRequest(accountDummyHashRequestSchema, request ?? {});
      return accountDummyHashResultSchema.parse({ hash: await getDummyHash() });
    },

    dummyLookup: async () => unsupportedDirectoryCredential(),
    get: async () => unsupportedDirectoryCredential(),
    hasPassword: async () => unsupportedDirectoryCredential(),
    create: async () => unsupportedDirectoryCredential(),
    upsert: async () => unsupportedDirectoryCredential(),

    replace: async (request) => {
      const parsed = parseAccountRequest(accountReplaceCredentialRequestSchema, request);
      await port.replaceCredential({
        personId: parsed.userId,
        passwordHash: parsed.passwordHash,
      });
    },

    replaceAndRevoke: async (request) => {
      const parsed = parseAccountRequest(
        accountReplaceCredentialAndRevokeRequestSchema,
        request,
      );
      await port.transaction(async (inner) => {
        await inner.replaceCredential({
          personId: parsed.userId,
          passwordHash: parsed.passwordHash,
        });
        await inner.deleteOtherSessions({ personId: parsed.userId });
      });
    },
  };
}
