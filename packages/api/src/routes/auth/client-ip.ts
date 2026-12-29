import type { NextRequest } from "next/server";

/**
 * Parses the trusted-proxy count from the environment.
 *
 * `TRUST_PROXY_COUNT` is the number of X-Forwarded-For entries that follow
 * the client address. A service behind a load balancer sets it.
 *
 * @returns The count, or `undefined` when the variable is unset or invalid.
 */
function getTrustProxyCount(): number | undefined {
  const raw = process.env.TRUST_PROXY_COUNT;
  if (raw === undefined) return undefined;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed < 0) return undefined;
  return parsed;
}

/**
 * Extracts the client IP from a Next.js request.
 *
 * By default the last X-Forwarded-For entry is used. A Cloud Run domain
 * mapping or `run.app` address adds the client address there.
 *
 * When `TRUST_PROXY_COUNT` is set, that many entries are skipped from the
 * right. `0` ignores X-Forwarded-For. `CLIENT_IP_FROM=xff-rightmost` uses
 * the last entry whatever the count is.
 *
 * Falls back to X-Real-IP when X-Forwarded-For is absent or does not
 * contain enough entries.
 *
 * @param request - The incoming Next.js request.
 * @returns The client IP string, or undefined when unavailable.
 */
export function getClientIp(request: NextRequest): string | undefined {
  const trustProxyCount = getTrustProxyCount();

  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const ips = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const useLast = trustProxyCount === undefined || process.env.CLIENT_IP_FROM === "xff-rightmost";
    if (useLast && ips.length > 0) {
      return ips[ips.length - 1];
    }

    // A count of 0 ignores the header.
    if (trustProxyCount && ips.length > trustProxyCount) {
      return ips[ips.length - trustProxyCount - 1];
    }
  }

  const xri = request.headers.get("x-real-ip");
  if (xri) {
    return xri.trim();
  }

  return undefined;
}
