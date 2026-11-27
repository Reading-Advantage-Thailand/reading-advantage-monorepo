"use client";
import React, { useState, useContext, useEffect } from "react";
import TextareaAutosize from "react-textarea-autosize";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Badge } from "../ui/badge";
import { useForm } from "react-hook-form";
import { QuizContext, QuizContextProvider } from "@/contexts/quiz-context";
import { useScopedI18n } from "@/locales/client";
import QuestionUnavailable from "./question-unavailable";
import { normalizeQuestionState } from "@/lib/question-state";
import {
  LongAnswerQuestion,
  QuestionState,
} from "../models/questions-model";
import QuestionHeader from "./question-header";
import { Skeleton } from "../ui/skeleton";
import * as z from "zod";
import { Icons } from "../icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCurrentLocale } from "@/locales/client";
import { feedbackLanguage, localeNames } from "@/configs/locale-config";
import { DialogClose } from "@radix-ui/react-dialog";
import { Button } from "../ui/button";
import { toast } from "../ui/use-toast";
import { useQuestionStore } from "@/store/question-store";
import { useRouter } from "next/navigation";
import { useArticleCompletion } from "@/lib/use-article-completion";
import { LicenseType } from "@/lib/enums";

interface Props {
  userId: string;
  userLevel: number;
  articleId: string;
  articleTitle: string;
  articleLevel: number;
  userLicenseLevel?: LicenseType;
  variant?: "article" | "story";
  chapterNumber?: string;
}

interface FeedbackDetails {
  areasForImprovement: string;
  examples: string;
  strengths: string;
  suggestions: string;
}

interface DetailedFeedback {
  [key: string]: FeedbackDetails;
}

interface ScoreCategoty {
  [key: string]: number;
}

export type QuestionResponse = {
  result: LongAnswerQuestion;
  state: QuestionState;
};

type AnswerResponse = {
  state: QuestionState;
  answer: string;
  result: {
    detailedFeedback: DetailedFeedback;
    exampleRevisions: string;
    nextSteps: [];
    overallImpression: string;
    scores: ScoreCategoty;
  };
};

export default function LAQuestionCard({
  userId,
  userLevel,
  articleId,
  articleTitle,
  articleLevel,
  userLicenseLevel,
  variant = "article",
  chapterNumber,
}: Props) {
  const isStory = variant === "story";
  const endpointBase = isStory
    ? `/api/v1/stories/${articleId}/${chapterNumber}/question`
    : `/api/v1/articles/${articleId}/questions`;
  const [state, setState] = useState(QuestionState.LOADING);
  const [data, setData] = useState<QuestionResponse>({
    result: {
      id: "",
      question: "",
    },
    state: QuestionState.LOADING,
  });
  const [fetchError, setFetchError] = useState<string | undefined>(undefined);

  const { checkAndNotifyCompletion } = useArticleCompletion();

  useEffect(() => {
    fetch(`${endpointBase}/laq`)
      .then((res) => res.json())
      .then((data) => {
        setData(data);
        setState(normalizeQuestionState(data.state));
        setFetchError(undefined);
        useQuestionStore.setState({ laqQuestion: data });
      })
      .catch((error) => {
        console.error("Error fetching LAQ:", error);
        setFetchError(error?.message ?? "Failed to load question.");
        setState(QuestionState.ERROR);
      });
  // Article cards removed `state` from the dependencies to prevent a fetch
  // loop; story cards refetch through LOADING after completion.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, isStory ? [state, endpointBase] : [endpointBase]);

  const handleCompleted = () => {
    // Story cards reload the saved answer through LOADING; article cards
    // switch to COMPLETED directly so they never enter a fetch loop.
    setState(isStory ? QuestionState.LOADING : QuestionState.COMPLETED);
  };

  const handleCancel = () => {
    // Story cards reload the question through LOADING; article cards return
    // to INCOMPLETE to show the form again without a fetch loop.
    setState(isStory ? QuestionState.LOADING : QuestionState.INCOMPLETE);
  };

  useEffect(() => {
    if (state === QuestionState.COMPLETED && !isStory) {
      const checkCompletion = async () => {
        try {
          await checkAndNotifyCompletion(userId, articleId);
        } catch (error) {
          console.error("Error checking article completion:", error);
        }
      };

      checkCompletion();
    }
  }, [state, isStory, userId, articleId, checkAndNotifyCompletion]);

  switch (state) {
    case QuestionState.LOADING:
      return <QuestionCardLoading />;
    case QuestionState.INCOMPLETE:
      if (!data.result) {
        return <QuestionUnavailable />;
      }
      return (
        <QuestionCardIncomplete
          userId={userId}
          resp={data}
          userLevel={userLevel}
          articleId={articleId}
          chapterNumber={chapterNumber}
          handleCompleted={handleCompleted}
          handleCancel={handleCancel}
          articleTitle={articleTitle}
          articleLevel={articleLevel}
          userLicenseLevel={userLicenseLevel}
          isStory={isStory}
          endpointBase={endpointBase}
        />
      );
    case QuestionState.COMPLETED:
      return <QuestionCardComplete resp={data} />;
    case QuestionState.ERROR:
      return <QuestionCardError error={fetchError} />;
    default:
      return <QuestionCardError error={fetchError} />;
  }
}

function QuestionCardError({ error }: { error?: string }) {
  const t = useScopedI18n("components.laq");
  return (
    <Card className="mt-3">
      <CardHeader>
        <CardTitle className="font-bold text-3xl md:text-3xl text-muted-foreground">
          {t("title")}
        </CardTitle>
        <CardDescription className="text-red-500 dark:text-red-400">
          {t("descriptionFailure")}
          {error && <span className="block mt-1 text-sm">{error}</span>}
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

function QuestionCardComplete({ resp }: { resp: QuestionResponse }) {
  const t = useScopedI18n("components.laq");
  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle className="font-bold text-3xl md:text-3xl text-muted-foreground">
          {t("title")}
        </CardTitle>
        <CardDescription>
          <p>{t("descriptionSuccess")}</p>
          <Button className="mt-4" disabled={true}>
            {t("successButton")}
          </Button>
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

function QuestionCardLoading() {
  const t = useScopedI18n("components.laq");
  return (
    <Card className="mt-3">
      <CardHeader>
        <CardTitle className="font-bold text-3xl md:text-3xl text-muted-foreground">
          {t("title")}
        </CardTitle>
        <CardDescription>{t("descriptionLoading")}</CardDescription>
        <Skeleton className={"h-10 w-full mt-2"} />
        <Skeleton className={"h-40 w-full mt-2"} />
        <Skeleton className={"h-8 w-full mt-2"} />
        <Skeleton className={"h-20 w-full mt-2"} />
      </CardHeader>
    </Card>
  );
}

function QuestionCardIncomplete({
  userId,
  resp,
  userLevel,
  articleId,
  chapterNumber,
  handleCompleted,
  handleCancel,
  articleTitle,
  articleLevel,
  userLicenseLevel,
  isStory,
  endpointBase,
}: {
  userId: string;
  resp: QuestionResponse;
  userLevel: number;
  articleId: string;
  chapterNumber?: string;
  handleCompleted: () => void;
  handleCancel: () => void;
  articleTitle: string;
  articleLevel: number;
  userLicenseLevel?: LicenseType;
  isStory: boolean;
  endpointBase: string;
}) {
  const t = useScopedI18n("components.laq");
  const isLocked = !isStory && userLicenseLevel !== LicenseType.ENTERPRISE;
  
  return (
    <Card id="onborda-laq" className="mt-3">
      <QuestionHeader
        heading={t("title")}
        description={t("description")}
        buttonLabel={t("practiceButton")}
        userId={userId}
        articleId={articleId}
        disabled={false}
        isLocked={isLocked}
        activityType="la_question"
      >
        <QuizContextProvider>
          <LAQuestion
            userId={userId}
            resp={resp}
            userLevel={userLevel}
            articleId={articleId}
            chapterNumber={chapterNumber}
            handleCompleted={handleCompleted}
            handleCancel={handleCancel}
            articleTitle={articleTitle}
            articleLevel={articleLevel}
            isStory={isStory}
            endpointBase={endpointBase}
          />
        </QuizContextProvider>
      </QuestionHeader>
    </Card>
  );
}

function LAQuestion({
  userId,
  resp,
  userLevel,
  articleId,
  chapterNumber,
  handleCompleted,
  handleCancel,
  articleTitle,
  articleLevel,
  isStory,
  endpointBase,
}: {
  userId: string;
  resp: QuestionResponse;
  userLevel: number;
  articleId: string;
  chapterNumber?: string;
  handleCompleted: () => void;
  handleCancel: () => void;
  articleTitle: string;
  articleLevel: number;
  isStory: boolean;
  endpointBase: string;
}) {
  const t = useScopedI18n("components.laq");
  const tf = useScopedI18n("components.rate");
  const { timer, setPaused } = useContext(QuizContext);
  const [isCompleted, setIsCompleted] = React.useState<boolean>(false);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [openModal, setOpenModal] = React.useState<boolean>(false);
  const [rating, setRating] = React.useState<number>(0);
  const [data, setData] = useState<AnswerResponse>({
    state: QuestionState.LOADING,
    answer: "",
    result: {
      detailedFeedback: {},
      exampleRevisions: "",
      nextSteps: [],
      overallImpression: "",
      scores: {},
    },
  });

  const router = useRouter();

  const [selectedCategory, setSelectedCategory] = useState("");

  const currentLocale = useCurrentLocale();

  const minimumCharacters = 30 * (userLevel + 1);

  const longAnswerSchema = z.object({
    answer: z
      .string()
      .trim()
      .min(minimumCharacters, {
        message: `Please Enter minimum ${minimumCharacters} character...`,
      })
      .max(2000, { message: "Answer must be less than 2000 characters..." }),
    method: z.string(),
  });

  type FormData = z.infer<typeof longAnswerSchema>;

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(longAnswerSchema),
  });

  async function onSubmitted(dataForm: FormData) {
    setIsLoading(true);
    setOpenModal(false);
    setSelectedCategory("");

    try {
      const feedbackResponse = await fetch(
        `${endpointBase}/laq/${resp.result.id}/feedback`,
        {
          method: "POST",
          body: JSON.stringify({
            answer: dataForm.answer,
            preferredLanguage: feedbackLanguage[currentLocale as keyof typeof feedbackLanguage],
          }),
        }
      );

      const feedback = await feedbackResponse.json();

      setData({ ...feedback, answer: dataForm.answer });

      if (dataForm.method === "submit" && feedback) {
        setPaused(true);
        const submitAnswer = await fetch(
          `${endpointBase}/laq/${resp.result.id}`,
          {
            method: "POST",
            body: JSON.stringify({
              answer: dataForm.answer,
              feedback: feedback.result,
              timeRecorded: timer,
              ...(isStory ? { createActivity: false } : {}),
            }),
          }
        );

        const finalFeedback = await submitAnswer.json();
        setData({
          state: finalFeedback.state,
          answer: finalFeedback.answer,
          result: finalFeedback.result,
        });
        const ratingValue = Number(finalFeedback.sumScores);
        setRating(
          Math.min(5, Math.max(1, Number.isFinite(ratingValue) ? Math.round(ratingValue) : 1)),
        );
      }
      setIsLoading(false);
      setOpenModal(true);
    } catch (error) {
      toast({
        title: "An error occurred.",
        description: `Something wrong. Please try again`,
      });
      setIsLoading(false);
      console.error("Error submitting feedback:", error);
    }
  }

  async function onGetExp() {
    setIsLoading(true);
    try {
      const response = await fetch(
        `${endpointBase}/laq/${resp.result.id}/getxp`,
        {
          method: "POST",
          body: JSON.stringify({
            rating,
          }),
        }
      );
      if (!response.ok) {
        throw new Error("XP award request failed");
      }
      const xpData = await response.json();

      if (xpData && xpData.xpEarned) {
        toast({
          title: tf("toast.success"),
          imgSrc: true,
          description: `Congratulations!, You received ${xpData.xpEarned} XP for completing this activity.`,
        });
      }

      handleCompleted();

      router.refresh();
    } catch (error) {
      console.error("Error getting XP:", error);
      toast({
        title: "Error",
        description: "Failed to get XP. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  const handleCategoryChange = (category: string) => {
    setSelectedCategory(selectedCategory === category ? "" : category);
  };

  return (
    <CardContent>
      <form onSubmit={handleSubmit(onSubmitted)}>
        <div className="flex gap-2 items-end mt-6">
          <Badge className="flex-1" variant="destructive">
            {t("elapsedTime", {
              time: timer,
            })}
          </Badge>
        </div>
        <CardTitle className="flex font-bold text-3xl md:text-3xl mt-3">
          {t("title")}
        </CardTitle>
        <CardDescription className="text-lg md:text-lg mt-3">
          {resp.result.question}
        </CardDescription>
        <TextareaAutosize
          autoFocus
          disabled={isCompleted}
          id="long-answer"
          minRows={5}
          placeholder="Type your answer here..."
          className="w-full mt-3 p-3 rounded-sm resize-none appearance-none overflow-hidden bg-gray-100 dark:bg-gray-900 focus:outline-none"
          {...register("answer")}
        />
        {errors.answer?.message && (
          <p className="text-red-500">{errors.answer?.message}</p>
        )}
        <div className="space-x-2 mt-3">
          <Button variant="outline" onClick={handleCancel}>
            {t("cancelButton")}
          </Button>
          <Button
            type="submit"
            disabled={isLoading}
            {...register("method")}
            onClick={() => {
              setOpenModal(false);
              setValue("method", "feedback");
            }}
          >
            {isLoading && getValues("method") === "feedback" && (
              <Icons.spinner className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t("feedbackButton")}
          </Button>
          <Button
            type="submit"
            disabled={isLoading}
            {...register("method")}
            onClick={() => {
              setOpenModal(false);
              setValue("method", "submit");
            }}
          >
            {isLoading && getValues("method") === "submit" && (
              <Icons.spinner className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t("submitButton")}
          </Button>
        </div>
        <Dialog open={openModal} onOpenChange={setOpenModal}>
          <DialogTrigger asChild></DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader className="text-left">
              <DialogTitle className="font-bold text-2xl">
                {getValues("method") === "feedback"
                  ? t("feedbackModal.feedbackwritting")
                  : t("feedbackModal.finalfeedback")}
              </DialogTitle>
            </DialogHeader>
            <div className="flex flex-wrap gap-2 justify-center">
              <Button
                className="rounded-full"
                size="sm"
                onClick={() => handleCategoryChange("vocabularyUse")}
                variant={
                  selectedCategory === "vocabularyUse" ? "default" : "outline"
                }
              >
                {t("feedbackModal.vocabulary")}
              </Button>
              <Button
                className="rounded-full"
                size="sm"
                onClick={() => handleCategoryChange("grammarAccuracy")}
                variant={
                  selectedCategory === "grammarAccuracy" ? "default" : "outline"
                }
              >
                {t("feedbackModal.grammar")}
              </Button>
              <Button
                className="rounded-full"
                size="sm"
                onClick={() => handleCategoryChange("clarityAndCoherence")}
                variant={
                  selectedCategory === "clarityAndCoherence"
                    ? "default"
                    : "outline"
                }
              >
                {t("feedbackModal.clarityandcoherence")}
              </Button>
              <Button
                className="rounded-full"
                size="sm"
                onClick={() => handleCategoryChange("complexityAndStructure")}
                variant={
                  selectedCategory === "complexityAndStructure"
                    ? "default"
                    : "outline"
                }
              >
                {t("feedbackModal.complexityandstructure")}
              </Button>
              <Button
                className="rounded-full"
                size="sm"
                onClick={() => handleCategoryChange("contentAndDevelopment")}
                variant={
                  selectedCategory === "contentAndDevelopment"
                    ? "default"
                    : "outline"
                }
              >
                {t("feedbackModal.contentanddevelopment")}
              </Button>
            </div>
            {selectedCategory && (
              <>
                <DialogDescription className="flex flex-col gap-2">
                  <div>
                    <p className="text-lg ">
                      {t("feedbackModal.areaforimpovement")}
                    </p>
                    <p>
                      {
                        data.result?.detailedFeedback[selectedCategory]
                          ?.areasForImprovement
                      }
                    </p>
                  </div>
                  <div>
                    <p className="text-lg ">{t("feedbackModal.examples")}</p>
                    <p>
                      {
                        data.result?.detailedFeedback[selectedCategory]
                          ?.examples
                      }
                    </p>
                  </div>
                  <div>
                    <p className="text-lg ">{t("feedbackModal.strength")}</p>
                    <p>
                      {
                        data.result?.detailedFeedback[selectedCategory]
                          ?.strengths
                      }
                    </p>
                  </div>
                  <div>
                    <p className="text-lg ">{t("feedbackModal.suggestions")}</p>
                    <p>
                      {
                        data.result?.detailedFeedback[selectedCategory]
                          ?.suggestions
                      }
                    </p>
                  </div>
                </DialogDescription>
                <div>
                  <p className="text-green-500 dark:text-green-400 inline font-bold">
                    {t("feedbackModal.score")}{" "}
                    {data.result?.scores[selectedCategory]}
                  </p>
                </div>
              </>
            )}
            {!selectedCategory && (
              <div className="flex flex-col flex-grow overflow-y-auto pr-4 gap-2">
                <p className="text-bold text-xl">
                  {t("feedbackModal.feedbackoverall")}
                </p>
                <p className="text-sm ">{data.result?.overallImpression}</p>
                {getValues("method") === "feedback" ? (
                  <>
                    <p className="text-bold text-xl">
                      {t("feedbackModal.examplerevisions")}
                    </p>
                    <p className="text-sm ">{data.result?.exampleRevisions}</p>
                  </>
                ) : (
                  <>
                    <p className="text-bold text-xl">
                      {t("feedbackModal.nextStep")}
                    </p>
                    <div className="text-sm ">
                      {data.result?.nextSteps.map((item, index) => (
                        <p key={index}>
                          {index + 1}.{item}
                        </p>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            <DialogFooter className="flex-shrink-0">
              <DialogClose>
                {getValues("method") === "feedback" ? (
                  <Button>{t("feedbackModal.reviseResponse")}</Button>
                ) : (
                  <Button
                    disabled={isLoading}
                    onClick={() => {
                      setIsCompleted(true);
                      onGetExp();
                    }}
                  >
                    {t("feedbackModal.getXP")}
                  </Button>
                )}
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </form>
    </CardContent>
  );
}
