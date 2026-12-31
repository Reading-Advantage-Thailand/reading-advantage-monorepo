"use client";

import { useTranslations } from "next-intl";
import { trpc } from "@/lib/trpc";
import { Link } from "@/i18n/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@reading-advantage/ui";
import { Badge } from "@reading-advantage/ui";
import {
  BookOpen,
  Mic,
  FileQuestion,
  CheckCircle2,
  ArrowLeft,
  Lock,
} from "lucide-react";
import { use } from "react";

export default function ModulePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const t = useTranslations("lesson");
  const navigation = useTranslations("navigation");
  const {
    data: mod,
    isLoading,
    error,
  } = trpc.sales.moduleBySlug.useQuery({ slug });

  if (error) {
    const locked = error.data?.code === "BAD_REQUEST";
    return (
      <div className="mx-auto max-w-4xl px-4 py-8" role="alert">
        <Card>
          <CardHeader>
            <CardTitle>
              {locked ? t("locked") : t("moduleUnavailableTitle")}
            </CardTitle>
            <CardDescription>
              {locked
                ? t("lockedModuleDescription")
                : t("moduleUnavailableDescription")}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (isLoading || !mod) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {navigation("dashboard")}
      </Link>
      <div className="mb-8">
        <Badge variant="secondary">{mod.phase}</Badge>
        <h1 className="mt-2 text-2xl font-semibold">{mod.title}</h1>
        <p className="mt-2 text-muted-foreground">{mod.description}</p>
      </div>

      <div className="space-y-3">
        {mod.lessons.map((lesson, idx) => {
          const Icon =
            lesson.type === "roleplay"
              ? Mic
              : lesson.type === "quiz"
                ? FileQuestion
                : BookOpen;
          const completed = lesson.completed;
          const locked = lesson.isLocked;
          const card = (
            <Card
              className={
                locked ? "opacity-60" : "transition-colors hover:border-primary"
              }
            >
              <CardHeader className="flex flex-row items-center gap-4 space-y-0 pb-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                  {completed ? (
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                  ) : locked ? (
                    <Lock className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <Icon className="h-5 w-5 text-primary" />
                  )}
                </div>
                <div className="flex-1">
                  <CardTitle className="text-base">
                    {idx + 1}. {lesson.title}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {t(lesson.type)}
                  </CardDescription>
                </div>
                {lesson.bestScore != null && (
                  <Badge variant="outline">{lesson.bestScore}/100</Badge>
                )}
              </CardHeader>
              {locked && (
                <CardContent>
                  <p className="text-xs text-muted-foreground">
                    {t("lockedLessonDescription")}
                  </p>
                </CardContent>
              )}
            </Card>
          );
          return locked ? (
            <button
              key={lesson.id}
              type="button"
              aria-disabled="true"
              className="block w-full cursor-default rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {card}
            </button>
          ) : (
            <Link key={lesson.id} href={`/lesson/${lesson.id}`}>
              {card}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
