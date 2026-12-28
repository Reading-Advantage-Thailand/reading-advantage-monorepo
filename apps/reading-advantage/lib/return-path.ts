const BASE = "http://return.invalid";

/**
 * Accepts a sign-in return address only when it is a path on this site.
 * @param value The requested return address.
 * @returns The normalized same-origin path, or null when the value is not one.
 */
export function safeReturnPath(value: string | null): string | null {
  if (!value || !/^\/(?!\/)[^\\\p{Cc}]*$/u.test(value)) return null;
  const { pathname, search, hash } = new URL(value, BASE);
  return pathname.startsWith("//") ? null : `${pathname}${search}${hash}`;
}
