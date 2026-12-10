import { z } from "zod";

/**
 * The session cookie of the directory (SES-1).
 *
 * One constant holds the production name and the name outside production.
 * The production name starts with `__Secure-`, so it accepts a domain. The
 * name outside production has no domain and no secure flag.
 */

/** The cookie name in production. */
export const DIRECTORY_COOKIE_NAME_PRODUCTION = "__Secure-ra_session";

/** The cookie name outside production. */
export const DIRECTORY_COOKIE_NAME_NON_PRODUCTION = "ra_session";

/** The cookie domain in production. */
export const DIRECTORY_COOKIE_DOMAIN = ".reading-advantage.com";

/** The cookie path. */
export const DIRECTORY_COOKIE_PATH = "/";

/**
 * The attributes of the session cookie.
 *
 * A `__Secure-` name needs a secure flag and a domain. The check keeps a
 * caller from planting the cookie without those two.
 */
export const directorySessionCookieSchema = z
  .object({
    name: z.string().min(1),
    domain: z.string().min(1).nullable(),
    path: z.literal("/"),
    httpOnly: z.literal(true),
    secure: z.boolean(),
    sameSite: z.literal("Lax"),
  })
  .superRefine((cookie, ctx) => {
    if (!cookie.name.startsWith("__Secure-")) return;
    if (cookie.domain === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["domain"],
        message: "A __Secure- cookie needs a domain",
      });
    }
    if (!cookie.secure) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["secure"],
        message: "A __Secure- cookie needs the secure flag",
      });
    }
  });

/** The attributes of the session cookie. */
export type DirectorySessionCookie = z.infer<
  typeof directorySessionCookieSchema
>;

/**
 * Builds the attributes of the session cookie.
 * @param isProduction True in production, false outside production.
 * @returns The attributes of the cookie for that mode.
 */
export function directorySessionCookieOptions(
  isProduction: boolean,
): DirectorySessionCookie {
  if (!isProduction) {
    return {
      name: DIRECTORY_COOKIE_NAME_NON_PRODUCTION,
      domain: null,
      path: DIRECTORY_COOKIE_PATH,
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    };
  }
  return {
    name: DIRECTORY_COOKIE_NAME_PRODUCTION,
    domain: DIRECTORY_COOKIE_DOMAIN,
    path: DIRECTORY_COOKIE_PATH,
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
  };
}
