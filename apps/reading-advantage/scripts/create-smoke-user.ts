/**
 * Creates (or disables) the night-cutover smoke-test user on the target DB.
 *
 * The PM runs this after the restore against `reading_advantage_v2` (or the
 * rehearsal copy). It refuses any other database name and any address
 * outside the smoke domain, creates one student
 * user in the reserved school with a credential account hashed through
 * `@reading-advantage/auth`, is idempotent, never logs the password, and
 * prints only the user id. `--disable` sets `expiredDate` and clears the
 * credential password after P5.8 (the login handler has no expiry check);
 * it never deletes the row.
 *
 * Usage:
 *   DATABASE_URL=... SMOKE_PASSWORD=... SMOKE_SCHOOL_ID=... pnpm --filter reading-advantage smoke-user
 *   DATABASE_URL=... pnpm --filter reading-advantage smoke-user --disable
 */
import { randomUUID } from "node:crypto";
import { and, db, eq, users, accounts, schools } from "@reading-advantage/db";
import { hashPassword } from "@reading-advantage/auth";

const ALLOWED_DATABASES = new Set([
  "reading_advantage_v2",
  "reading_advantage_cutover_rehearsal",
]);

const DEFAULT_EMAIL = "smoke-cutover@reading-advantage.invalid";
const DEFAULT_USERNAME = "smoke-cutover";
const SMOKE_EMAIL_DOMAIN = "@reading-advantage.invalid";

export interface SmokeUserInput {
  email: string;
  username: string;
  schoolId: string;
  password?: string;
  disable?: boolean;
  hashPassword?: (password: string) => Promise<string>;
}

export interface SmokeUserResult {
  userId: string;
  created: boolean;
  disabled: boolean;
}

/**
 * Reads the database name out of a connection string.
 * @param databaseUrl The connection string from `DATABASE_URL`.
 * @returns The database name, or null when it cannot be parsed.
 */
export function databaseNameOf(databaseUrl: string): string | null {
  try {
    const name = new URL(databaseUrl).pathname.replace(/^\//, "");
    return name === "" ? null : name;
  } catch {
    return null;
  }
}

async function ensureCredentialAccount(
  store: typeof db,
  userId: string,
  password: string,
  hash: (password: string) => Promise<string>,
): Promise<void> {
  const [existing] = await store
    .select({ id: accounts.id })
    .from(accounts)
    .where(
      and(
        eq(accounts.userId, userId),
        eq(accounts.providerId, "credential"),
      ),
    )
    .limit(1);
  if (existing) return;
  await store.insert(accounts).values({
    id: randomUUID(),
    userId,
    providerId: "credential",
    password: await hash(password),
  });
}

/**
 * Creates the smoke user, or disables it when asked.
 * Refuses unknown schools, missing passwords, and any address outside the
 * smoke domain instead of guessing.
 * @param store Database client or transaction that owns the writes.
 * @param input Smoke user fields; the password is only used for creation.
 * @returns The user id with created/disabled flags.
 */
export async function createSmokeUser(
  store: typeof db,
  input: SmokeUserInput,
): Promise<SmokeUserResult> {
  if (!input.email.endsWith(SMOKE_EMAIL_DOMAIN)) {
    throw new Error(
      `Refusing to touch ${input.email}: the smoke address must end in ${SMOKE_EMAIL_DOMAIN}`,
    );
  }
  const [school] = await store
    .select({ id: schools.id })
    .from(schools)
    .where(eq(schools.id, input.schoolId))
    .limit(1);
  if (!school) {
    throw new Error(
      `Refusing to create the smoke user: unknown school ${input.schoolId}`,
    );
  }
  const [existing] = await store
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);
  if (input.disable === true) {
    if (!existing) {
      throw new Error(
        `Refusing to disable the smoke user: ${input.email} does not exist`,
      );
    }
    await store
      .update(users)
      .set({ expiredDate: new Date(), updatedAt: new Date() })
      .where(eq(users.id, existing.id));
    // Disabling must stop password sign-in: the login handler has no
    // expiredDate check, so the credential password is cleared as well.
    // The user row stays (no delete).
    await store
      .update(accounts)
      .set({ password: null, updatedAt: new Date() })
      .where(
        and(
          eq(accounts.userId, existing.id),
          eq(accounts.providerId, "credential"),
        ),
      );
    return { userId: existing.id, created: false, disabled: true };
  }
  if (!input.password) {
    throw new Error("SMOKE_PASSWORD is required to create the smoke user");
  }
  if (existing) {
    await ensureCredentialAccount(
      store,
      existing.id,
      input.password,
      input.hashPassword ?? hashPassword,
    );
    return { userId: existing.id, created: false, disabled: false };
  }
  const userId = randomUUID();
  await store.insert(users).values({
    id: userId,
    username: input.username,
    displayUsername: input.username,
    email: input.email,
    name: input.username,
    role: "STUDENT",
    schoolId: input.schoolId,
  });
  await store.insert(accounts).values({
    id: randomUUID(),
    userId,
    providerId: "credential",
    password: await (input.hashPassword ?? hashPassword)(input.password),
  });
  return { userId, created: true, disabled: false };
}

async function main(): Promise<void> {
  const disable = process.argv.includes("--disable");
  const result = await runSmokeUser(process.env, db, { disable });
  console.log(result.userId);
}

/**
 * Guards the database name, then creates or disables the smoke user.
 * The password only travels inside the input; errors never include it.
 * @param env Environment values (`DATABASE_URL`, `SMOKE_*`).
 * @param store Database client that owns the writes.
 * @param opts Set `disable` to expire the user instead of creating it.
 * @returns The user id with created/disabled flags.
 */
export async function runSmokeUser(
  env: Record<string, string | undefined>,
  store: typeof db,
  opts?: { disable?: boolean },
): Promise<SmokeUserResult> {
  const name = databaseNameOf(env.DATABASE_URL ?? "");
  if (name === null || !ALLOWED_DATABASES.has(name)) {
    throw new Error(
      `Refusing to run: DATABASE_URL must name reading_advantage_v2 or reading_advantage_cutover_rehearsal (got ${name ?? "an unparseable value"})`,
    );
  }
  const schoolId = env.SMOKE_SCHOOL_ID ?? "";
  if (schoolId === "") {
    throw new Error("SMOKE_SCHOOL_ID is required (reserved school id)");
  }
  return createSmokeUser(store, {
    email: env.SMOKE_EMAIL || DEFAULT_EMAIL,
    username: env.SMOKE_USERNAME || DEFAULT_USERNAME,
    schoolId,
    password: env.SMOKE_PASSWORD,
    disable: opts?.disable === true,
  });
}

if (require.main === module) {
  main().then(
    () => process.exit(0),
    (error: unknown) => {
      console.error(
        error instanceof Error ? error.message : "Smoke user setup failed",
      );
      process.exit(1);
    },
  );
}
