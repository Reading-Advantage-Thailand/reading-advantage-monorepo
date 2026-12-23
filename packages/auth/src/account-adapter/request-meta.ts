/**
 * The limits and the cut of the request metadata that the adapter contracts take (FR-1).
 *
 * The contracts of `contracts.ts` stay strict: they refuse a longer value. The
 * callers cut the values first, so a long User-Agent does not refuse a sign-in.
 */

/** The longest client IP that the adapter contracts accept. */
export const ACCOUNT_IP_MAX_LENGTH = 64;

/** The longest User-Agent that the adapter contracts accept. */
export const ACCOUNT_USER_AGENT_MAX_LENGTH = 512;

/** The client IP and User-Agent of a request (FR-1). */
export interface AccountRequestMetaInput {
  ip?: string | null;
  userAgent?: string | null;
}

/** The request metadata that fits the adapter contracts (FR-1). */
export interface AccountRequestMeta {
  ip?: string;
  userAgent?: string;
}

/**
 * Applies the account request metadata policy.
 *
 * An empty value is left out.
 * @param meta The client IP and User-Agent of the request.
 * @returns The values that fit the contracts, without empty values.
 */
export function boundAccountRequestMeta(meta: AccountRequestMetaInput): AccountRequestMeta {
  const bounded: AccountRequestMeta = {};
  if (meta.ip) {
    bounded.ip = meta.ip.slice(0, ACCOUNT_IP_MAX_LENGTH);
  }
  if (meta.userAgent) {
    bounded.userAgent = meta.userAgent.slice(0, ACCOUNT_USER_AGENT_MAX_LENGTH).replace(/[\uD800-\uDBFF]$/, "");
  }
  return bounded;
}
