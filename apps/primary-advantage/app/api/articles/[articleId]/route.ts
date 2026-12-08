import { z } from "zod";
import { fetchArticleById } from "@/server/controllers/articleController";
import { ArticleNotFoundError } from "@/server/models/articleModel";
import { logger } from "@/lib/observability/logger";
import { currentUser } from "@/lib/session";
import { guardStudentRoute } from "@/lib/student-view";
import { NextRequest, NextResponse } from "next/server";

const ArticleId = z.string().uuid();

/**
 * Returns one article by id. The id comes from the query (`articleId`) or from the path.
 * @param req The request.
 * @param ctx The route context with the path id.
 * @returns 401 JSON without a session, 200 with the article, 404 JSON for an unknown or malformed id, 500 JSON on an unexpected error.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ articleId: string }> }) {
  if (!(await currentUser())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { articleId: pathId } = await ctx.params;
  const params = new URLSearchParams(req.nextUrl.searchParams);
  const id = ArticleId.safeParse(params.get("articleId") ?? pathId);
  if (!id.success) return NextResponse.json({ error: "Article not found" }, { status: 404 });
  params.set("articleId", id.data);

  try {
    const articles = await fetchArticleById(params);
    return NextResponse.json({ articles }, { status: 200 });
  } catch (error) {
    if (error instanceof ArticleNotFoundError) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }
    logger.error("article_fetch_failed", { articleId: id.data, error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * Answers 404 for every method except GET. A removed path under the article route
 * matches this dynamic route, and it must give 404, not 405.
 * @returns A 404 JSON response.
 */
function notFound() {
  return NextResponse.json({ error: "Article not found" }, { status: 404 });
}

/**
 * Guards a write to the removed article path, then answers 404.
 * @returns The preview refusal for a non-student; else the 404 JSON.
 */
async function guardedNotFound() {
  const user = await currentUser();
  const preview = guardStudentRoute(user, "article_removed_write");
  if (preview) return preview;
  return notFound();
}

export const POST = guardedNotFound;
export const PUT = guardedNotFound;
export const PATCH = guardedNotFound;
export const DELETE = guardedNotFound;
