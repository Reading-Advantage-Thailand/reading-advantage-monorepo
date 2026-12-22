import { handleLogin } from "@reading-advantage/api/routes/auth";
import { db } from "@reading-advantage/db";
import { resolveLegacySalesCompanyPrincipal } from "@reading-advantage/domain";
import { logStructuredError } from "@reading-advantage/utils/structured-error";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";

import { accountAdapter } from "@/lib/account-adapter";
import { isLegacySalesAuthEnabled } from "@/lib/auth-mode";

const sourceLoginSchema = z.object({
  success: z.literal(true),
  user: z.object({ id: z.string().uuid() }).passthrough(),
});

/**
 * Clears a newly issued legacy session after Sales authorization is denied.
 * @returns A forbidden response with the legacy cookie expired.
 */
async function deniedLegacyResponse(): Promise<NextResponse> {
  const response = NextResponse.json(
    { message: "Sales access is not assigned" },
    { status: 403 },
  );
  const { cookie } = await accountAdapter.clearSessionCookie({});
  response.cookies.set(cookie.name, cookie.value ?? "", {
    httpOnly: cookie.httpOnly,
    secure: cookie.secure,
    sameSite: "lax",
    ...(cookie.maxAge !== undefined ? { maxAge: cookie.maxAge } : {}),
    path: cookie.path,
  });
  return response;
}

/**
 * Uses first-party credential login only for the explicit rollback mode.
 * @param request Browser credential login request.
 * @returns Legacy login response or the Accounts sign-in redirect contract.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isLegacySalesAuthEnabled()) {
    return NextResponse.json(
      {
        message: "Sign in through Accounts",
        signInUrl: "/api/auth/company/start",
      },
      { status: 409 },
    );
  }

  let issuedToken: string | undefined;
  try {
    const sourceResponse = await handleLogin(request);
    if (!sourceResponse.ok) return sourceResponse;

    const sourceLogin = sourceLoginSchema.parse(
      await sourceResponse.clone().json(),
    );
    const { value: issuedCookieToken } = await accountAdapter.readSessionCookie({
      cookieHeader: sourceResponse.headers.get("set-cookie"),
    });
    issuedToken = issuedCookieToken ?? undefined;
    if (!issuedToken) {
      throw new Error("Legacy login did not issue a session cookie.");
    }

    const principal = await resolveLegacySalesCompanyPrincipal(
      db,
      sourceLogin.user.id,
    );
    if (!principal) {
      await accountAdapter.logout({ token: issuedToken, executor: db });
      return await deniedLegacyResponse();
    }

    const response = NextResponse.json({
      success: true,
      user: principal.user,
    });
    const { cookie } = await accountAdapter.setSessionCookie({
      token: issuedToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
    response.cookies.set(cookie.name, cookie.value ?? "", {
      httpOnly: cookie.httpOnly,
      secure: cookie.secure,
      sameSite: "lax",
      ...(cookie.maxAge !== undefined ? { maxAge: cookie.maxAge } : {}),
      path: cookie.path,
    });
    return response;
  } catch (error) {
    if (issuedToken) {
      await accountAdapter
        .logout({ token: issuedToken, executor: db })
        .catch(() => undefined);
    }
    logStructuredError({
      event: "sales_legacy_login_error",
      requestId: request.headers.get("x-request-id") ?? null,
      error,
    });
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
}
