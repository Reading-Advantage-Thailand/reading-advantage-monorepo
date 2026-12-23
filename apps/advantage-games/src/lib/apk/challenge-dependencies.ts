import { resolveSessionCookie } from "@reading-advantage/auth/account-adapter";
import { getAccountAdapter, toUserContext } from "@/lib/account-adapter";
import { db } from "@reading-advantage/db";
import { createTenantDB } from "@reading-advantage/domain/db-contract";
import { createClassChallenge, listClassChallenges, listOwnedChallengeClasses, listStudentChallengeClasses, startClassChallengeRun } from "@reading-advantage/domain/challenges";
import { CARTRIDGE_CHALLENGE_CAPABILITIES, cartridgeLoaders } from "@reading-advantage/game-cartridges";

import type { ApkChallengeRouteDependencies } from "./challenge-route";

/** Production dependencies for authenticated APK challenge routes. */
export const apkChallengeDependencies: ApkChallengeRouteDependencies = {
  sessionCookieName: resolveSessionCookie("local", { production: process.env.NODE_ENV === "production" }).name,
  getCurrentUser: async (token) => {
    const account = await getAccountAdapter().getCurrentUser({ token, executor: db });
    return account ? { user: toUserContext(account) } : null;
  },
  createTenantDb: (schoolId) => createTenantDB(db, { schoolId }),
  createChallenge: createClassChallenge,
  listChallenges: listClassChallenges,
  listStudentClasses: listStudentChallengeClasses,
  listTeacherClasses: listOwnedChallengeClasses,
  startRun: startClassChallengeRun,
  resolveGameCapability: async (gameId) => {
    const declared = CARTRIDGE_CHALLENGE_CAPABILITIES[gameId];
    const loader = cartridgeLoaders[gameId as keyof typeof cartridgeLoaders];
    if (!declared || !loader) return undefined;
    const cartridge = await loader();
    return cartridge.manifest.inputMode === declared.inputMode ? declared : undefined;
  },
};
