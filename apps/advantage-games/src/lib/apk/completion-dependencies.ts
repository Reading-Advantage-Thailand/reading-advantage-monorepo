import { resolveSessionCookie } from "@reading-advantage/auth/account-adapter";
import { getAccountAdapter, toUserContext } from "@/lib/account-adapter";
import { db } from "@reading-advantage/db";
import { createTenantDB } from "@reading-advantage/domain/db-contract";
import { recordGameCompletion } from "@reading-advantage/domain/games";
import type { ApkCompletionRouteDependencies } from "./completion-route";

/** Production dependencies for the authenticated APK completion route. */
export const apkCompletionDependencies: ApkCompletionRouteDependencies = {
  sessionCookieName: resolveSessionCookie("local", { production: process.env.NODE_ENV === "production" }).name,
  getCurrentUser: async (token) => {
    const account = await getAccountAdapter().getCurrentUser({ token, executor: db });
    return account ? { user: toUserContext(account) } : null;
  },
  createTenantDb: (schoolId) => createTenantDB(db, { schoolId }),
  recordCompletion: recordGameCompletion,
};
