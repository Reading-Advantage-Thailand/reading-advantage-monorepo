import { db } from "@reading-advantage/db";
import { users } from "@reading-advantage/db/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { accountAdapter } from "../../account-adapter.js";

/**
 * Handles session retrieval and enrichment with additional user fields.
 *
 * @param request - The Next.js request object containing the session cookie
 * @returns NextResponse with enriched session user data or null if not authenticated
 */
export async function handleSession(request: NextRequest) {
  const { value: token } = await accountAdapter.readSessionCookie({
    cookieHeader: request.cookies.toString(),
  });

  if (!token) {
    return NextResponse.json({ session: null });
  }

  const session = await accountAdapter.getCurrentUser({ token, executor: db });

  if (!session) {
    return NextResponse.json({ session: null });
  }

  // Enrich with additional user fields from Drizzle
  const [dbUser] = await db
    .select({
      xp: users.xp,
      level: users.level,
      cefrLevel: users.cefrLevel,
      email: users.email,
      image: users.image,
      schoolId: users.schoolId,
    })
    .from(users)
    .where(eq(users.id, session.id))
    .limit(1);

  return NextResponse.json({
    session: {
      user: {
        id: session.id,
        username: session.username,
        name: session.name,
        role: session.role,
        schoolId: session.schoolId,
        xp: dbUser?.xp ?? 0,
        level: dbUser?.level ?? 0,
        cefrLevel: dbUser?.cefrLevel ?? "",
        email: dbUser?.email ?? null,
        image: dbUser?.image ?? null,
      },
    },
  });
}
