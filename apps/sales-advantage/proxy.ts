import { resolveCompanyPageEntry } from "@reading-advantage/auth/company-identity";
import createIntlMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { isLegacySalesAuthEnabled } from "./lib/auth-mode";
import {
  SALES_SESSION_COOKIE,
  getSalesOidcClient,
  salesSessionRole,
} from "./lib/company-oidc";
import { resolveRequestLocale } from "./lib/locale-resolution";
import { getPublicOrigin, getPublicUrl } from "./lib/public-url";
import { buildSignInHref } from "./lib/sign-in-href";

const LEGACY_SESSION_COOKIE = "session_token";
const intlMiddleware = createIntlMiddleware(routing);

function isProtectedPath(lowerPath: string): boolean {
  return /^\/(?:th|en)?\/?(?:admin|module|lesson)(?:\/|$)/.test(lowerPath);
}

/**
 * Sends the browser to the company sign-in, or applies locale routing to the page.
 * @param request Incoming page request.
 * @returns A redirect or the locale response.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const protectedPath = isProtectedPath(pathname.toLowerCase());

  if (isLegacySalesAuthEnabled()) {
    if (protectedPath && !request.cookies.get(LEGACY_SESSION_COOKIE)?.value) {
      return NextResponse.redirect(getPublicUrl(request, "/"));
    }
    return localeResponse(request);
  }

  const entry = await resolveCompanyPageEntry({
    applicationKey: "sales",
    sessionCookieName: SALES_SESSION_COOKIE,
    request,
    checkSession: async (token) => {
      const session = await getSalesOidcClient().introspect(token);
      if (!session) return "ended";
      try {
        salesSessionRole(session.identity);
        return "live";
      } catch {
        return "no-role";
      }
    },
  });

  // Exact SALES_ADMIN authorization is enforced by the revocation-aware backend.
  const respond = (): NextResponse => {
    const { search } = request.nextUrl;
    const hasSession = Boolean(request.cookies.get(SALES_SESSION_COOKIE)?.value);
    if (
      entry.kind === "sign-in" ||
      (entry.kind === "not-a-page" && protectedPath && !hasSession)
    ) {
      return NextResponse.redirect(
        new URL(buildSignInHref(pathname, search), getPublicOrigin(request)),
      );
    }
    if (entry.kind === "no-access") {
      const homeUrl = getPublicUrl(request, "/");
      homeUrl.searchParams.set("error", "forbidden");
      return NextResponse.redirect(homeUrl);
    }
    if (entry.kind === "show-page" && protectedPath && !hasSession) {
      return NextResponse.redirect(getPublicUrl(request, "/"));
    }
    return localeResponse(request);
  };

  const response = respond();
  for (const cookie of entry.setCookies) {
    response.headers.append("Set-Cookie", cookie);
  }
  return response;
}

/**
 * Adds the locale prefix to a path that has none.
 * @param request Incoming page request.
 * @returns A locale redirect or the locale middleware response.
 */
function localeResponse(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  const hasLocalePrefix = routing.locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (!hasLocalePrefix) {
    const { locale, fromCookie } = resolveRequestLocale(request);
    const localeUrl = getPublicUrl(
      request,
      `/${locale}${pathname === "/" ? "/" : pathname}`,
    );
    localeUrl.search = search;
    const response = NextResponse.redirect(localeUrl);
    if (!fromCookie) {
      response.cookies.set("NEXT_LOCALE", locale, {
        path: "/",
        sameSite: "lax",
      });
    }
    return response;
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
