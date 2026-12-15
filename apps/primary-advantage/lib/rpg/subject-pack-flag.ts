import { PACK_ID_VALUES } from "./subject-packs/schema";

/** The values of the subject pack preview flag. `off` is the default. */
export const PACK_FLAG_VALUES = ["off", ...PACK_ID_VALUES] as const;

/** The value of the subject pack preview flag. */
export type PackFlag = (typeof PACK_FLAG_VALUES)[number];

/**
 * Reads the subject pack preview flag from the server environment (D-1). The variable has no
 * public prefix, so the client bundle does not change. Only the exact strings `math` and
 * `zhongwen` select a pack; an unset or any other value reads as `off`.
 * @param env The environment to read. It defaults to the process environment.
 * @returns The pack id that the flag names, or `off`.
 */
export function subjectSkinPackFromEnv(env: Record<string, string | undefined> = process.env): PackFlag {
  const value = env.SUBJECT_SKIN_PACK;
  return value === "math" || value === "zhongwen" ? value : "off";
}
