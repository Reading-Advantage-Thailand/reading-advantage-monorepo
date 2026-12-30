import { handleLogout } from "@reading-advantage/api/routes/auth";
import { companySignedOutCookie } from "@reading-advantage/auth/company-identity";
import { logStructuredError } from "@reading-advantage/utils/structured-error";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { isLegacySalesAuthEnabled } from "@/lib/auth-mode";
import {
  SALES_SESSION_COOKIE,
  getSalesOidcClient,
  readSalesCookie,
} from "@/lib/company-oidc";
import { getPublicOrigin } from "@/lib/public-url";

/**
 * Expires the Sales session cookie with its original host-only attributes.
 * @param response Response that receives the expired cookie.
 * @param secure Whether the browser-visible origin uses HTTPS.
 * @returns Nothing.
 */
function expireSalesSessionCookie(
  response: NextResponse,
  secure: boolean,
): void {
  response.cookies.set(SALES_SESSION_COOKIE, "", {
    expires: new Date(0),
    httpOnly: true,
    maxAge: 0,
    path: "/",
    sameSite: "lax",
    secure,
  });
}

/**
 * Revokes and clears the session selected by the explicit Sales auth mode.
 * @param request Same-origin browser logout request.
 * @returns Logout response with the active session cookie expired, or 502 when Accounts did not confirm.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const publicOrigin = getPublicOrigin(request);
  if (request.headers.get("origin") !== publicOrigin.origin) {
    return NextResponse.json(
      { message: "Invalid request origin" },
      { status: 403 },
    );
  }
  try {
    if (isLegacySalesAuthEnabled()) {
      return await handleLogout(request);
    }

    const token = readSalesCookie(request, SALES_SESSION_COOKIE);
    let revocationFailed = false;
    if (token) {
      try {
        if (!(await getSalesOidcClient().logout(token))) {
          revocationFailed = true;
          logStructuredError({ event: "sales_logout_revocation_failed" });
        }
      } catch (error) {
        revocationFailed = true;
        logStructuredError({ event: "sales_logout_revocation_error", error });
      }
    }
    const response = NextResponse.json(
      { success: !revocationFailed },
      { status: revocationFailed ? 502 : 200 },
    );
    expireSalesSessionCookie(response, publicOrigin.protocol === "https:");
    response.headers.append("Set-Cookie", companySignedOutCookie("sales"));
    return response;
  } catch (error) {
    logStructuredError({ event: "sales_logout_error", error });
    return NextResponse.json({ message: "Logout failed" }, { status: 500 });
  }
}
