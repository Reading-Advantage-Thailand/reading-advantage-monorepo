import React from "react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Image from "next/image";
import ArticleContent from "./article-content";
import { Badge } from "./ui/badge";
import { getScopedI18n } from "@/locales/server";
import { ArticleFooter } from "./article-footer";
import RatingPopup from "./rating-popup";
import { Article } from "./models/article-model";
import { ArticleSummary } from "./article-summary";
import { resolveDemoCoverUrl } from "@/lib/demo-media";

type Props = {
  article: Article;
  articleId: string;
  userId: string;
  initialRating?: number;
};

export default async function ArticleCard({
  article,
  articleId,
  userId,
  initialRating = 0,
}: Props) {
  const t = await getScopedI18n("components.articleCard");
  return (
    <div className="mt-4 md:basis-3/5">
      <Card>
        <CardHeader>
          <CardTitle className="font-bold text-3xl md:text-3xl">
            {article.title}
          </CardTitle>
          <div className="flex flex-wrap gap-3">
            <Badge>
              {t("raLevel", {
                raLevel: article.ra_level,
              })}
            </Badge>
            <Badge>
              {t("cefrLevel", {
                cefrLevel: article.cefr_level,
              })}
            </Badge>
          </div>
          <CardDescription>
            <ArticleSummary article={article} articleId={articleId} />
          </CardDescription>
          {article.image_description ? (
            <div className="flex justify-center">
              <Image
                src={resolveDemoCoverUrl(article)}
                alt={article.image_description}
                width={640}
                height={640}
                unoptimized
              />
            </div>
          ) : (
            <div className="flex justify-center text-sm text-muted-foreground">
              {t("image unavailable")}
            </div>
          )}
          <ArticleContent
            article={article}
            articleId={articleId}
            userId={userId}
          />
        </CardHeader>
        <ArticleFooter />
      </Card>
      <RatingPopup
        userId={userId}
        averageRating={article.average_rating}
        target={{ articleId, article }}
        initialRating={initialRating}
      />
    </div>
  );
}
