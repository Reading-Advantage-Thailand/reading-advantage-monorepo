#!/usr/bin/env tsx
/**
 * Creates the admin and demo accounts for the content-only cutover.
 *
 * Passwords come from environment variables. The script accepts only the v2
 * database and its local rehearsal copy. It hashes passwords and never logs them.
 */
import { randomUUID } from "node:crypto";
import { and, db, eq, users, accounts, schools } from "@reading-advantage/db";
import { hashPassword } from "@reading-advantage/auth";

const ALLOWED_DATABASES = new Set([
  "reading_advantage_v2",
  "reading_advantage_cutover_rehearsal",
]);

const SYSTEM_ACCOUNTS = [
  {
    kind: "admin",
    username: "admin",
    email: "admin@reading-advantage.com",
    name: "Reading Advantage Admin",
    role: "ADMIN" as const,
    passwordVariable: "SYSTEM_ADMIN_PASSWORD",
  },
  {
    kind: "demo",
    username: "demo",
    email: "demo@reading-advantage.com",
    name: "Reading Advantage Demo",
    role: "STUDENT" as const,
    passwordVariable: "SYSTEM_DEMO_PASSWORD",
  },
] as const;

type AccountKind = (typeof SYSTEM_ACCOUNTS)[number]["kind"];
type SystemAccountStore = typeof db;

/**
 * Gets a database name from the connection URL.
 * @param databaseUrl The database connection URL.
 * @returns The database name, or null when the URL is invalid.
 */
function databaseNameOf(databaseUrl: string): string | null {
  try {
    const name = new URL(databaseUrl).pathname.replace(/^\//, "");
    return name || null;
  } catch {
    return null;
  }
}

/**
 * Creates the system accounts from environment passwords.
 * @param env Database, school, and password environment values.
 * @param store Database client that owns the writes.
 * @returns The accounts in admin-then-demo order.
 */
export async function runSystemAccounts(
  env: Record<string, string | undefined>,
  store: SystemAccountStore,
): Promise<{ accounts: Array<{ kind: AccountKind; userId: string; created: boolean }> }> {
  const databaseName = databaseNameOf(env["DATABASE_URL"] ?? "");
  if (!databaseName || !ALLOWED_DATABASES.has(databaseName)) {
    throw new Error("DATABASE_URL must name reading_advantage_v2 or reading_advantage_cutover_rehearsal");
  }
  const schoolId = env["SYSTEM_SCHOOL_ID"];
  if (!schoolId) throw new Error("SYSTEM_SCHOOL_ID is required");

  const passwords = SYSTEM_ACCOUNTS.map(({ passwordVariable }) => {
    const password = env[passwordVariable];
    if (!password) throw new Error(`${passwordVariable} is required`);
    return password;
  });

  const [school] = await store
    .select({ id: schools.id })
    .from(schools)
    .where(eq(schools.id, schoolId))
    .limit(1);
  if (!school) throw new Error("unknown school");

  const hashedPasswords = await Promise.all(passwords.map((password) => hashPassword(password)));
  const result: Array<{ kind: AccountKind; userId: string; created: boolean }> = [];
  for (const [index, definition] of SYSTEM_ACCOUNTS.entries()) {
    const [existingUser] = await store
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, definition.email))
      .limit(1);
    const userId = existingUser?.id ?? randomUUID();
    const created = !existingUser;
    if (!existingUser) {
      await store.insert(users).values({
        id: userId,
        username: definition.username,
        displayUsername: definition.username,
        email: definition.email,
        name: definition.name,
        role: definition.role,
        schoolId,
      });
    }

    const [credential] = await store
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")))
      .limit(1);
    if (!credential) {
      await store.insert(accounts).values({
        id: randomUUID(),
        userId,
        providerId: "credential",
        password: hashedPasswords[index],
      });
    }
    result.push({ kind: definition.kind, userId, created });
  }
  return { accounts: result };
}

async function main(): Promise<void> {
  const result = await runSystemAccounts(process.env, db);
  for (const account of result.accounts) {
    console.log(`${account.kind}: ${account.created ? "created" : "exists"} ${account.userId}`);
  }
}

if (require.main === module) {
  main().then(
    () => process.exit(0),
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : "System-account setup failed");
      process.exit(1);
    },
  );
}
