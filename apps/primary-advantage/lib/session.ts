import { cookies } from "next/headers";
import { db } from "@reading-advantage/db";
import { type Role, type UserContext } from "@reading-advantage/auth";
import type { AccountCurrentUser } from "@reading-advantage/auth/account-adapter";
import { getAccountAdapter } from "@/lib/account-adapter";

/**
 * Maps the current user of the account adapter to the user context of the app.
 * Mode local builds the account from a validated session, so every field of the
 * user context is present (see `toCurrentUser` in the adapter session members).
 * @param account The current user of the account adapter.
 * @returns The user context of the app.
 */
function toUserContext(account: AccountCurrentUser): UserContext {
  return {
    id: account.id,
    username: account.username,
    name: account.name ?? null,
    role: account.role as Role,
    schoolId: account.schoolId,
    xp: account.xp ?? 0,
    level: account.level ?? 1,
    cefrLevel: account.cefrLevel ?? "",
  };
}

/**
 * Reads the validated session from the session cookie.
 * @returns The session user and `authStrength`, or null when absent or invalid.
 */
export async function getCurrentSession() {
  const cookieStore = await cookies();
  const { value: token } = await getAccountAdapter().readSessionCookie({
    cookieHeader: cookieStore.toString(),
  });
  if (!token) return null;

  const account = await getAccountAdapter().getCurrentUser({ token, executor: db });
  return account ? { user: toUserContext(account), authStrength: account.authStrength } : null;
}

export async function getCurrentUser() {
  const session = await getCurrentSession();
  return session?.user ?? null;
}

export const currentUser = getCurrentUser;

export async function currentRole() {
  const user = await getCurrentUser();
  return user?.role ?? null;
}
