import { db } from "@reading-advantage/db";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { accountAdapter } from "../../account-adapter.js";

/**
 * Handles user logout by deleting the session and clearing the cookie.
 *
 * @param request - The Next.js request object containing the session cookie
 * @returns NextResponse with cleared session cookie
 */
export async function handleLogout(request: NextRequest) {
  const { value: token } = await accountAdapter.readSessionCookie({
    cookieHeader: request.cookies.toString(),
  });

  if (token) {
    await accountAdapter.logout({ token, executor: db });
  }

  const { cookie } = await accountAdapter.clearSessionCookie({});
  const response = NextResponse.json({ success: true });
  response.cookies.set(cookie.name, cookie.value ?? "", {
    httpOnly: cookie.httpOnly,
    secure: cookie.secure,
    sameSite: "lax",
    path: cookie.path,
    ...(cookie.maxAge !== undefined ? { maxAge: cookie.maxAge } : {}),
    ...(cookie.expires ? { expires: new Date(cookie.expires) } : {}),
    ...(cookie.domain ? { domain: cookie.domain } : {}),
  });

  return response;
}
