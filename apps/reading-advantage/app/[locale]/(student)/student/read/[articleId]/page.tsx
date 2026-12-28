import ArticleCard from "@/components/article-card";
import { getCurrentUser } from "@/lib/session";
import { isAtLeastTeacher } from "@/lib/roles";
import { Role } from "@/lib/enums";
import { redirect } from "next/navigation";
import React from "react";
import { getScopedI18n } from "@/locales/server";
import CustomError from "./custom-error";
import { articleNotFoundView } from "@/components/article-not-found";
import { isUuid } from "@reading-advantage/db/legacy-ids";
import { Article } from "@/components/models/article-model";
import { getArticleForReader } from "@/server/services/article-service";
import { db, and, eq } from "@reading-advantage/db";
import { userActivity } from "@reading-advantage/db/schema";
import WordList from "@/components/word-list";
import LAQuestionCard from "@/components/questions/laq-question-card";
import MCQuestionCard from "@/components/questions/mc-question-card";
import SAQuestionCard from "@/components/questions/sa-question-card";
import ArticleLesson from "@/components/lesson/lesson-button";
import ChatBotFloatingChatButton from "@/components/chatbot-floating-button";
import dynamic from "next/dynamic";

const AssignDialog = dynamic(() => import("@/components/teacher/assign-dialog"));
const PrintArticle = dynamic(() => import("@/components/teacher/print-article"));
const ExportWorkbookButton = dynamic(() => import("@/components/teacher/export-workbook-button"));
const ArticleActions = dynamic(() => import("@/components/article-actions"));

export const metadata = {
  title: "Article",
  description: "Article",
};

async function getArticle(articleId: string, userId: string, userLevel?: number | null) {
  return getArticleForReader(articleId, userId, userLevel);
}

/** ดึง rating เก่าของ user สำหรับบทความนี้โดยตรงจาก DB (server-side) */
async function getArticleRating(
  articleId: string,
  userId: string
): Promise<number> {
  try {
    const [activity] = await db
      .select({ details: userActivity.details })
      .from(userActivity)
      .where(
        and(
          eq(userActivity.userId, userId),
          eq(userActivity.activityType, "ARTICLE_RATING"),
          eq(userActivity.targetId, articleId),
        ),
      )
      .limit(1);
    return (activity?.details as any)?.rating ?? 0;
  } catch {
    return 0;
  }
}

export default async function ArticleQuizPage({
  params,
}: {
  params: Promise<{ articleId: string }>;
}) {
  const { articleId } = await params;

  // Parallelize unavoidable server fetches
  // user ถูก resolve ก่อนเพื่อใช้ userId ใน getArticleRating และ getArticle
  const [t, user] = await Promise.all([
    getScopedI18n("pages.student.readPage.article"),
    getCurrentUser(),
  ]);

  if (!user) return redirect("/auth/signin");
  if (!isUuid(articleId)) return articleNotFoundView();

  const [articleResponse, initialRating] = await Promise.all([
    getArticle(articleId, user.id, user.level),
    // Resolve rating เก่าที่ server แทนที่จะให้ client fetch activitylog ทั้งก้อน
    getArticleRating(articleId, user.id),
  ]);

  // guard ถูกย้ายขึ้นไปอยู่หลัง Promise.all แล้ว

  const isAboveTeacher = (role: string) =>
    role.includes("ADMIN") || role.includes("SYSTEM");

  if (!articleResponse.ok && articleResponse.status === 404)
    return articleNotFoundView();

  if (!articleResponse.ok)
    return (
      <CustomError message={articleResponse.message} resp={articleResponse} />
    );

  const article = articleResponse.article as unknown as Article;

  return (
    <>
      <div className="md:flex md:flex-row md:gap-3 md:mb-5">
        <ArticleCard
          article={article}
          articleId={articleId}
          userId={user.id}
          initialRating={initialRating}
        />
        <div className="flex flex-col gap-4 mb-40 mt-4 max-w-[400px]">
          {/* Teacher Tools Section */}
          {isAtLeastTeacher(user.role) && (
            <div className="flex gap-2 justify-center items-center flex-wrap bg-white/5 p-3 rounded-lg border border-white/10">
              <PrintArticle
                articleId={articleId}
                article={article}
              />
              {isAboveTeacher(user.role) && (
                <ExportWorkbookButton
                  articleId={articleId}
                  article={article}
                />
              )}
              {isAboveTeacher(user.role) && (
                <ArticleActions
                  article={article}
                  articleId={articleId}
                  canDelete={user.role === Role.SYSTEM}
                />
              )}
              <AssignDialog
                article={article}
                articleId={articleId}
                userId={user.id}
              />
            </div>
          )}

          {/* Student Actions Section */}
          <div className="flex gap-2 justify-center items-center flex-wrap">
            <WordList
              dataSource={{
                type: "article",
                article: article,
                articleId,
              }}
              userId={user.id}
            />
            <ArticleLesson
              article={article}
              articleId={articleId}
              userId={user.id}
            />
          </div>

          <div className="max-w-[400px]">
            <MCQuestionCard
              userId={user.id}
              articleId={articleId}
              articleTitle={article.title}
              articleLevel={article.ra_level}
              page="article"
            />
          </div>
          <div className="max-w-[400px]">
            <SAQuestionCard
              userId={user.id}
              articleId={articleId}
              articleTitle={article.title}
              articleLevel={article.ra_level}
              page="article"
            />
          </div>
          <div className="max-w-[400px]">
            <LAQuestionCard
              userId={user.id}
              articleId={articleId}
              userLevel={user.level ?? 0}
              articleTitle={article.title}
              articleLevel={article.ra_level}
              userLicenseLevel={
                user.license_level === "EXPIRED"
                  ? undefined
                  : user.license_level
              }
            />
          </div>
        </div>
      </div>
      <ChatBotFloatingChatButton
        article={article as Article}
      />
    </>
  );
}
