import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { getSession } from "@reading-advantage/auth";
import { db } from "@reading-advantage/db";
import { routing } from "./i18n/routing";
import { isLessonPath, lessonDestination } from "./lib/lesson-address";
import { currentLessonPath } from "./lib/older-lesson-address";

interface ProxyUser {
  role: string;
  level?: number | null;
  xp?: number | null;
}

// Define Roles locally to avoid pulling backend enum modules into Proxy
const ROLES = {
  USER: "USER",
  STUDENT: "STUDENT",
  TEACHER: "TEACHER",
  ADMIN: "ADMIN",
  SYSTEM: "SYSTEM",
};

const I18nMiddleware = createMiddleware(routing);

const publicPages = [
  "/",
  "/about",
  "/contact",
  "/authors",
  "/privacy-policy",
  "/terms",
  "/auth/signin",
  "/auth/signup",
  "/auth/forgot-password",
];

// Utility: Determine if the route is a public page
function isPublicPage(normalizedPath: string): boolean {
  return publicPages.includes(normalizedPath !== "" ? normalizedPath : "/");
}

async function middleware(req: NextRequest) {
  const sessionToken = req.cookies.get("session_token")?.value;

  let userData: ProxyUser | null = null;
  let sessionFailure: "expired" | "error" | null = null;
  if (sessionToken) {
    try {
      const session = await getSession(db, sessionToken);
      if (session) {
        userData = session.user;
      } else {
        sessionFailure = "expired";
      }
    } catch {
      sessionFailure = "error";
    }
  }

  const isAuth = !!sessionToken && !!userData;
  const authLocales = routing.locales;

  const pathname = req.nextUrl.pathname;

  // Skip the middleware for API and static
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/static") ||
    pathname.includes(".") // file extensions
  ) {
    return NextResponse.next();
  }

  // Normalization Logic using Array Split (Safer/Clearer)
  const segments = pathname.split("/");
  // segments[0] is always '' because path starts with /
  // segments[1] might be locale
  const potentialLocale = segments[1];
  let urlLocale = null;
  let normalizedPath = pathname;
  let currentLocale = routing.defaultLocale;

  if (potentialLocale && authLocales.includes(potentialLocale)) {
    urlLocale = potentialLocale;
    currentLocale = urlLocale;
    // Remove the locale segment
    const newSegments = ["", ...segments.slice(2)];
    normalizedPath = newSegments.join("/") || "/";
    if (normalizedPath === "") normalizedPath = "/";
  }

  const lessonPath = currentLessonPath(normalizedPath);
  if (lessonPath) {
    return NextResponse.redirect(
      new URL(`/${currentLocale}${lessonPath}${req.nextUrl.search}`, req.url),
    );
  }

  // Handle specific auth API mocks
  if (normalizedPath.startsWith("/session")) {
    return NextResponse.redirect(new URL(`/api/auth/session`, req.url));
  }
  if (normalizedPath.startsWith("/csrf")) {
    return NextResponse.redirect(new URL(`/api/auth/csrf`, req.url));
  }
  if (normalizedPath.startsWith("/signout")) {
    return NextResponse.redirect(new URL(`/api/auth/signout`, req.url));
  }

  // AUTHENTICATION LOGIC
  if (isAuth && userData) {
    const userRole = (userData.role as string) ?? "";

    // Guard: Prevent redirection loops if we are already on a transition page
    if (normalizedPath.startsWith("/role-selection")) {
      if (userRole === ROLES.USER) {
        return I18nMiddleware(req);
      }
      return I18nMiddleware(req);
    }

    // Step 1: Role Selection (for new users)
    if (userRole === ROLES.USER) {
      if (!normalizedPath.startsWith("/role-selection")) {
        return NextResponse.redirect(
          new URL(lessonDestination("role-selection", `/${currentLocale}${normalizedPath}`, `/${currentLocale}/role-selection`), req.url),
        );
      }
      return I18nMiddleware(req);
    }

    // Step 2: Level Test
    const userLevel = userData.level as number | null | undefined;
    const userXp = userData.xp as number | null | undefined;
    const needsLevelTest =
      userLevel === undefined ||
      userLevel === null ||
      userLevel === 0 ||
      userXp === 0 ||
      userXp === null ||
      userXp === undefined;

    if (needsLevelTest) {
      if (!normalizedPath.startsWith("/level")) {
        return NextResponse.redirect(
          new URL(lessonDestination("level", userRole === ROLES.STUDENT ? `/${currentLocale}${normalizedPath}` : null, `/${currentLocale}/level`), req.url),
        );
      }
      return I18nMiddleware(req);
    }

    // If at /level but don't need it? Allow for now.
    if (normalizedPath.startsWith("/level") || normalizedPath === "/contact") {
      return I18nMiddleware(req);
    }

    // Step 3: Role-based Dashboard Redirection
    let targetPath = "";

    if (userRole === ROLES.TEACHER) {
      if (
        !normalizedPath.startsWith("/teacher") &&
        !normalizedPath.startsWith("/student") &&
        !normalizedPath.startsWith("/settings")
      ) {
        targetPath = "/teacher/my-classes";
      }
    } else if (userRole === ROLES.ADMIN) {
      if (
        !normalizedPath.startsWith("/teacher") &&
        !normalizedPath.startsWith("/student") &&
        !normalizedPath.startsWith("/admin") &&
        !normalizedPath.startsWith("/settings")
      ) {
        targetPath = "/admin/dashboard";
      }
    } else if (userRole === ROLES.SYSTEM) {
      if (
        normalizedPath === "/" ||
        normalizedPath.startsWith("/auth") ||
        normalizedPath === ""
      ) {
        targetPath = "/system/dashboard";
      }
    } else if (userRole === ROLES.STUDENT) {
      if (
        !normalizedPath.startsWith("/student") &&
        !normalizedPath.startsWith("/settings")
      ) {
        targetPath = "/student/read";
      }
    }

    if (targetPath) {
      return NextResponse.redirect(
        new URL(`/${currentLocale}${targetPath}`, req.url),
      );
    }
  }

  // NON-AUTHENTICATED LOGIC
  if (!isAuth) {
    if (!isPublicPage(normalizedPath)) {
      if (!normalizedPath.startsWith("/auth")) {
        const signinUrl = new URL(`/${currentLocale}/auth/signin`, req.url);
        if (sessionFailure !== null) {
          signinUrl.searchParams.set("reason", sessionFailure);
        }
        let lesson = isLessonPath(normalizedPath) ? `/${currentLocale}${normalizedPath}` : "";
        if (normalizedPath === "/level" || normalizedPath === "/role-selection") {
          lesson = lessonDestination("complete", req.nextUrl.searchParams.get("redirect"), "");
        }
        if (lesson) {
          signinUrl.searchParams.set("redirect", lesson);
        }
        return NextResponse.redirect(signinUrl);
      }
    }
  }

  return I18nMiddleware(req);
}

export default middleware;

export const config = {
  matcher: ["/((?!api|static|.*\\..*|_next|favicon.ico|robots.txt).*)"],
};
