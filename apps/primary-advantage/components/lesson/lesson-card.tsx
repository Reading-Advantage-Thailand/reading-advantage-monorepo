import React from "react";
import LessonProgressBar, {
  LessonAssignmentProps,
} from "./lesson-progress-bar";
import { BookXIcon } from "lucide-react";
import { EmptyState } from "@reading-advantage/ui";
import { Link } from "@/i18n/navigation";
import { rpgButton } from "@/components/rpg/chrome";
import { ART } from "@/lib/rpg/places";
import { cn } from "@/lib/utils";
import getAssignmentById from "@/server/models/assignmentModel";
import { getArticleForLesson } from "@/server/models/lessonModel";
import { QuizContextProvider } from "@/contexts/question-context";
import { getTranslations } from "next-intl/server";
import { Article } from "@/types";
import type { PackId } from "@/lib/rpg/subject-packs/schema";

/**
 * Data source for the lesson card.
 */
export type LessonCardSource = "assignment" | "article";

/**
 * Renders the lesson header (the article title is the page heading) and the task sequence for
 * an assignment or article. A lesson without an article shows a not-found state.
 * @param props.source Whether the lesson runs from an assignment or a standalone article.
 * @param props.id Assignment id for assignment lessons.
 * @param props.articleId Article id for article lessons.
 * @param props.maxUnlockedStep The last step the class has opened (workbook-first lock).
 * @param props.pack The subject pack id, or `off`. Optional (D-20).
 * @returns The lesson card.
 */
export default async function LessonCard({
  source,
  id,
  articleId,
  maxUnlockedStep = null,
  pack,
}: {
  source: LessonCardSource;
  id?: string;
  articleId?: string;
  /** The last app step a teacher-led class has opened; null for no lock. */
  maxUnlockedStep?: number | null;
  /** The subject pack id, or `off`. Optional. */
  pack?: PackId | "off";
}) {
  const t = await getTranslations("Lesson");
  const assignment =
    source === "assignment" && id ? await getAssignmentById(id) : null;
  const standaloneArticle =
    source === "article" && articleId
      ? await getArticleForLesson(articleId)
      : null;
  const title =
    source === "assignment"
      ? (assignment as unknown as { article?: { title?: string } } | null)
          ?.article?.title
      : (standaloneArticle as unknown as Article | null)?.title;

  if (!title) {
    const tRead = await getTranslations("ReadList");
    return (
      <EmptyState
        className="cq-panel"
        titleAs="h1"
        icon={<BookXIcon />}
        title={t("notFound")}
        description={t("notFoundHint")}
        action={
          <Link href="/student/read" className={cn(rpgButton("gold"), "min-h-12 px-6")}>
            {tRead("backToStories")}
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <header className="cq-panel cq-pin flex flex-col gap-2 p-5 md:p-6">
        <div className="flex items-center gap-3">
          <img src={ART.scroll} alt="" aria-hidden="true" className="cq-shadowed size-12 shrink-0" />
          <div className="min-w-0">
            <p className="lf-text-gold text-sm font-bold tracking-wide uppercase">{t("header.title")}</p>
            <h1 className="text-xl leading-tight font-bold md:text-2xl">{title}</h1>
          </div>
        </div>
        <p className="cq-muted text-sm">{t("header.cta")}</p>
      </header>

      <QuizContextProvider>
        <LessonProgressBar
          source={source}
          assignment={assignment as unknown as LessonAssignmentProps}
          article={standaloneArticle as unknown as Article}
          maxUnlockedStep={maxUnlockedStep}
          pack={pack}
        />
      </QuizContextProvider>
    </div>
  );
}
