"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useScopedI18n } from "@/locales/client";

/**
 * Renders a safe state when a question endpoint has no question to show.
 * No answer control is offered, so an empty response cannot be answered.
 */
export default function QuestionUnavailable() {
  const t = useScopedI18n("components.questions");
  return (
    <Card className="mt-3">
      <CardHeader>
        <CardTitle className="text-lg text-muted-foreground">
          {t("unavailable")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{t("noQuestionBody")}</p>
      </CardContent>
    </Card>
  );
}
