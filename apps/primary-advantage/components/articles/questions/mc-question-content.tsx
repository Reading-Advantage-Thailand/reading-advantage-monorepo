"use client";
import { QuizContext, QuizContextProvider } from "@/contexts/question-context";
import React, { useContext, useEffect, useState, useTransition } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Article, MCQuestion } from "@/types";
import { ActivityType, AnswerStatus, QuestionState } from "@/types/enum";
import {
  CheckCircle,
  CheckCircle2,
  MinusCircle,
  XCircle,
  Circle,
  Clock,
  Brain,
  Trophy,
  RefreshCw,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { rpgButton } from "@/components/rpg/chrome";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { finishQuiz, retakeQuiz } from "@/actions/question";
import { useTranslations } from "next-intl";
import { useSession } from "@reading-advantage/auth-client";
import { useAuth } from "@reading-advantage/auth-client";
import { shuffle } from "@/lib/shuffle";
import { usePreviewSave } from "@/components/student/student-view-provider";
import { isPreviewResult } from "@/lib/student-view";

/**
 * The evidence keys of a finished quiz (track primary_mastery_evidence_20261006): one entry
 * per question with its id and outcome. The screen allows one click per question, so every
 * answer is a first try. The lesson view is the teacher-led step; the article page is
 * independent reading.
 * @param questions The quiz questions in order.
 * @param progress The answer status per question index.
 * @param mode The lesson mode of the screen.
 * @returns The keys `finishQuiz` stores beside the legacy ones.
 */
export function evidenceKeys(questions: MCQuestion[], progress: AnswerStatus[], mode: "independent" | "teacher_led") {
  return {
    questions: questions.map((question, index) => ({ questionId: question.id, questionType: "mcq" as const, correct: progress[index] === AnswerStatus.CORRECT, firstTry: true })),
    mode,
  };
}

/**
 * Shared multiple-choice answer state and option shuffling.
 * @param questions Active multiple-choice questions.
 * @returns Answer state, setters, shuffled options, and the answer handler.
 */
function useMCQEngine(questions: MCQuestion[]) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correctAnswer, setCorrectAnswer] = useState<boolean>(false);
  const [activeQuestion, setActiveQuestion] = useState(null) as any;
  const [responses, setResponses] = useState<any[]>([]);
  const [shuffledOptions, setShuffledOptions] = useState<string[]>([]);
  const [progress, setProgress] = useState<AnswerStatus[]>(
    Array(5).fill(AnswerStatus.UNANSWERED),
  );
  const [textualEvidence, setTextualEvidence] = useState("");

  useEffect(() => {
    if (questions[currentIndex]) {
      // shuffle options for the current question
      setShuffledOptions(
        shuffle([...(questions[currentIndex].options ?? [])]),
      );
    }
  }, [questions, currentIndex]);

  const handleActiveQuestion = (option: string) => {
    if (!questions[currentIndex]) return;

    const response = {
      question: questions[currentIndex].question,
      answer: option,
      isCorrect: questions[currentIndex].answer,
    };

    setResponses((prev) => {
      // check if the response already exists
      const existingIndex = prev.findIndex((res) => {
        return res.question === response.question;
      });

      // update the response if it exists
      if (existingIndex !== -1) {
        // update the response
        const updatedResponses = [...prev];
        updatedResponses[existingIndex] = response;

        return updatedResponses;
      } else {
        return [...prev, response];
      }
    });

    if (option === questions[currentIndex].answer) {
      setCorrectAnswer(true);
      setProgress((prev) => {
        const newProgress = [...prev];
        newProgress[currentIndex] = AnswerStatus.CORRECT;
        return newProgress;
      });
    } else {
      setCorrectAnswer(false);
      setProgress((prev) => {
        const newProgress = [...prev];
        newProgress[currentIndex] = AnswerStatus.INCORRECT;
        return newProgress;
      });
    }

    setTextualEvidence(questions[currentIndex].textualEvidence || "");

    // set the active question
    setActiveQuestion(option);
  };

  return {
    currentIndex,
    setCurrentIndex,
    correctAnswer,
    setCorrectAnswer,
    activeQuestion,
    setActiveQuestion,
    responses,
    setResponses,
    shuffledOptions,
    progress,
    setProgress,
    textualEvidence,
    handleActiveQuestion,
  };
}

function MCQuestionContentView({
  articleId,
  questions,
}: {
  articleId: string;
  questions: MCQuestion[];
}) {
  const { timer, setPaused } = useContext(QuizContext);
  const {
    currentIndex,
    setCurrentIndex,
    correctAnswer,
    activeQuestion,
    setActiveQuestion,
    responses,
    shuffledOptions,
    progress,
    textualEvidence,
    handleActiveQuestion,
  } = useMCQEngine(questions);
  const router = useRouter();
  const [isPanding, startTransition] = useTransition();

  const { user } = useSession();
  const t = useTranslations("Question");
  const tc = useTranslations("Components");
  const { isPreview, notSaved, noteText } = usePreviewSave();
  const [previewScore, setPreviewScore] = useState<number | null>(null);

  const handleNextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);

      // reset the active question
      setActiveQuestion(null);
    }
  };

  const handleFinishQuiz = async () => {
    setPaused(true);
    // handle finish quiz logic here
    const data = {
      responses,
      score: progress.filter((status) => status === AnswerStatus.CORRECT)
        .length,
      timer,
      ...evidenceKeys(questions, progress, "independent"),
    };

    if (isPreview) {
      // Preview mode: show the score here and save nothing.
      setPreviewScore(data.score);
      notSaved();
      return;
    }

    startTransition(async () => {
      await finishQuiz(articleId, data, ActivityType.MC_QUESTION).then(
        (res) => {
          if (isPreviewResult(res)) {
            setPreviewScore(data.score);
            notSaved();
          } else if (res.success) {
            toast("Quiz finished successfully", {
              style: {
                background: `var(--success)`,
              },
            });
            router.refresh();
          } else {
            toast("Failed to finish quiz", {
              style: {
                background: `var(--destructive)`,
              },
            });
          }
        },
      );
    });
  };

  return (
    <CardContent>
      <div className="flex items-end gap-2">
        <Badge className="flex-1 justify-start" variant="destructive">
          {tc("timer", { elapsed: timer })}
        </Badge>
        {progress.map((status, index) => {
          if (status === AnswerStatus.CORRECT) {
            return (
              <CheckCircle2 key={index} className="text-green-500" size={22} />
            );
          } else if (status === AnswerStatus.INCORRECT) {
            return <XCircle key={index} className="text-red-500" size={22} />;
          }
          return (
            <MinusCircle key={index} className="text-gray-500" size={22} />
          );
        })}
      </div>
      <CardTitle className="mt-3 text-3xl font-bold md:text-3xl">
        {t("MCQuestion.questionOf", {
          index: currentIndex + 1,
          total: questions.length,
        })}
      </CardTitle>
      <CardDescription className="mt-3 text-2xl md:text-2xl">
        {questions[currentIndex].question}
      </CardDescription>

      {textualEvidence && (
        <div className="mt-4 rounded bg-gray-100 p-4 font-semibold text-gray-700">
          <p>
            <span className="text-lg font-bold text-gray-800">Feedback: </span>
            {`"${textualEvidence}"`}
          </p>
        </div>
      )}

      {shuffledOptions.map((option, i) => (
        <Button
          key={i}
          className={cn(
            "mt-2 h-auto w-full cursor-pointer",
            activeQuestion === option &&
              (correctAnswer
                ? "bg-green-500 hover:bg-green-600"
                : "bg-red-500 hover:bg-red-600"),
          )}
          onClick={() => {
            if (!activeQuestion) {
              handleActiveQuestion(option);
            }
          }}
        >
          <p className="w-full text-left">
            {i + 1}. {option}
          </p>
        </Button>
      ))}

      <Button
        variant={"outline"}
        size={"sm"}
        className="mt-2"
        disabled={isPanding}
        onClick={() => {
          if (currentIndex < questions.length - 1) {
            if (activeQuestion) {
              handleNextQuestion();
            } else {
              toast("Please select an option to continue", {
                style: {
                  background: `var(--destructive)`,
                },
              });
            }
          } else {
            if (activeQuestion) {
              handleFinishQuiz();
            } else {
              toast("Please select an option to continue", {
                style: {
                  background: `var(--destructive)`,
                },
              });
            }
          }
        }}
      >
        {currentIndex < questions.length - 1 ? (
          <span className="flex items-center gap-2">{tc("nextButton")}</span>
        ) : (
          <span className="flex items-center gap-2">{tc("finishButton")}</span>
        )}
      </Button>
      {previewScore !== null && (
        <p role="status" className="mt-2 font-semibold">
          {previewScore}/{questions.length} - {noteText}
        </p>
      )}
    </CardContent>
  );
}

function LessonMCQContentView({ article }: { article: Article }) {
  const t = useTranslations("LessonMCQ");
  const [state, setState] = useState(QuestionState.LOADING);
  const [xpDelta, setXpDelta] = useState(0);
  const [questions, setQuestions] = useState<MCQuestion[]>([]);
  const [isPanding, startTransition] = useTransition();
  const { timer, setPaused } = useContext(QuizContext);
  const {
    currentIndex,
    setCurrentIndex,
    correctAnswer,
    setCorrectAnswer,
    activeQuestion,
    setActiveQuestion,
    responses,
    setResponses,
    shuffledOptions,
    progress,
    setProgress,
    handleActiveQuestion,
  } = useMCQEngine(questions);
  const { user, refresh } = useAuth();
  const { isPreview, notSaved } = usePreviewSave();

  useEffect(() => {
    if (article.multipleChoiceQuestions) {
      // The server already picked the student set (the first five, in bank order).
      setQuestions(article.multipleChoiceQuestions.slice(0, 5));
      setState(QuestionState.INCOMPLETE);
    }
  }, [article]);


  // Handle next question
  const handleNext = async () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);

      // reset the active question
      setActiveQuestion(null);
    }
  };

  // Handle retake
  const handleRetake = async () => {
    setState(QuestionState.LOADING);

    if (!isPreview) await retakeQuiz(article.id, ActivityType.MC_QUESTION);
    setState(QuestionState.INCOMPLETE);
    setXpDelta(0);
    setProgress(Array(5).fill(AnswerStatus.UNANSWERED));
    setCurrentIndex(0);
    setActiveQuestion(null);
    setResponses([]);
    setCorrectAnswer(false);
  };

  const handleFinishQuiz = async () => {
    setPaused(true);
    // handle finish quiz logic here
    const data = {
      responses,
      score: progress.filter((status) => status === AnswerStatus.CORRECT)
        .length,
      timer,
      ...evidenceKeys(questions, progress, "teacher_led"),
    };

    if (isPreview) {
      // Preview mode: finish the quiz on screen and save nothing.
      setXpDelta(0);
      notSaved();
      setState(QuestionState.COMPLETED);
      return;
    }

    startTransition(async () => {
      await finishQuiz(article.id, data, ActivityType.MC_QUESTION).then(
        async (res) => {
          if (isPreviewResult(res)) {
            setXpDelta(0);
            notSaved();
            setState(QuestionState.COMPLETED);
          } else if (res.success) {
            setXpDelta(res.xpDelta ?? 0);
            setState(QuestionState.COMPLETED);
            await refresh();
          }
        },
      );
    });
  };

  // Loading state
  if (state === QuestionState.LOADING) {
    return (
      <div className="w-full space-y-4">
        <Card className="animate-pulse border-0 shadow-sm">
          <CardHeader className="space-y-4 pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="bg-muted h-8 w-8 rounded-full"></div>
                <div className="bg-muted h-5 w-32 rounded"></div>
              </div>
              <div className="bg-muted h-6 w-16 rounded"></div>
            </div>
            <div className="space-y-2">
              <div className="bg-muted h-4 w-24 rounded"></div>
              <div className="bg-muted h-2 w-full rounded"></div>
            </div>
            <div className="flex justify-center space-x-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="bg-muted h-5 w-5 rounded-full"></div>
              ))}
            </div>
          </CardHeader>
        </Card>

        <Card className="animate-pulse border-0 shadow-sm">
          <CardHeader>
            <div className="bg-muted h-6 w-3/4 rounded"></div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-muted h-16 rounded-xl"></div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Completed state
  if (state === QuestionState.COMPLETED) {
    return (
      <div className="w-full space-y-4">
        <Card className="border-0 bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 shadow-lg dark:from-green-950/50 dark:via-emerald-950/50 dark:to-teal-950/50">
          <CardHeader className="space-y-6 pb-8 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-green-100 to-emerald-100 shadow-lg dark:from-green-900 dark:to-emerald-900">
              <Trophy className="h-10 w-10 text-green-600 dark:text-green-400" />
            </div>

            <div className="space-y-2">
              <CardTitle className="flex items-center justify-center gap-2 text-2xl font-bold text-green-800 dark:text-green-200">
                <span>🎉</span>
                {t("completed.title")}
                <span>🎉</span>
              </CardTitle>
              <div className="text-green-700 dark:text-green-300">
                {t("completed.description")}
              </div>
            </div>

            {/* Score Display */}
            <div className="rounded-xl border border-green-200 bg-white/60 p-6 backdrop-blur-sm dark:border-green-800 dark:bg-gray-900/60">
              <div className="grid grid-cols-1 gap-4 text-center md:grid-cols-4">
                <div className="space-y-2">
                  <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                    {
                      progress.filter(
                        (status) => status === AnswerStatus.CORRECT,
                      ).length
                    }
                    /{questions.length}
                  </div>
                  <div className="text-sm text-green-700 dark:text-green-300">
                    {t("completed.correctAnswers")}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                    {Math.round(
                      (progress.filter(
                        (status) => status === AnswerStatus.CORRECT,
                      ).length /
                        questions.length) *
                        100,
                    )}
                    %
                  </div>
                  <div className="text-sm text-blue-700 dark:text-blue-300">
                    {t("completed.accuracy")}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                    +{xpDelta}
                  </div>
                  <div className="text-sm text-purple-700 dark:text-purple-300">
                    {t("completed.xpEarned")}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                    {Math.floor(timer / 60)}:
                    {String(timer % 60).padStart(2, "0")}
                  </div>
                  <div className="text-sm text-orange-700 dark:text-orange-300">
                    {t("completed.totalTime")}
                  </div>
                </div>
              </div>
            </div>

            {/* Progress Indicators */}
            <div className="flex justify-center space-x-3">
              {progress.map((status, idx) => {
                if (status === AnswerStatus.CORRECT) {
                  return (
                    <CheckCircle key={idx} className="h-8 w-8 text-green-500" />
                  );
                } else if (status === AnswerStatus.INCORRECT) {
                  return <XCircle key={idx} className="h-8 w-8 text-red-500" />;
                }
                return <Circle key={idx} className="h-8 w-8 text-gray-300" />;
              })}
            </div>

            <div className="justify-end space-y-4">
              <Button
                onClick={handleRetake}
                variant="outline"
                className="flex min-w-32 items-center space-x-2 border-green-300 bg-white/80 hover:bg-white dark:border-green-700 dark:bg-gray-800/80 dark:hover:bg-gray-800"
              >
                <RefreshCw className="h-4 w-4" />
                <span>{t("actions.retake")}</span>
              </Button>
            </div>
          </CardHeader>
        </Card>
      </div>
    );
  }

  // Quiz in progress - only show question card if not completed
  const currentQuestion = questions[currentIndex];

  return (
    <div className="w-full space-y-4">
      {/* Progress Header */}
      {/* The chibi quest skin (owner look check 2026-10-19, V7): a parchment well, not the old blue box. */}
      <div className="lf-well p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="lf-medal h-8 w-8">
              <Brain className="h-4 w-4" />
            </div>
            <span className="font-semibold text-[var(--cq-ink)]">
              {t("header.title")}
            </span>
          </div>
          <Badge variant="secondary" className="flex items-center space-x-1">
            <Clock className="h-3 w-3" />
            <span>{t("timer.seconds", { seconds: timer })}</span>
          </Badge>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="lf-text-gold flex justify-between text-sm">
            <span>
              {t("header.questionOf", {
                current: currentIndex + 1,
                total: questions.length,
              })}
            </span>
            <span>
              {t("header.completePercent", {
                percent: Math.round(
                  (progress.filter((p) => p !== AnswerStatus.UNANSWERED)
                    .length /
                    questions.length) *
                    100,
                ),
              })}
            </span>
          </div>
          <Progress
            value={
              (progress.filter((p) => p !== AnswerStatus.UNANSWERED).length /
                questions.length) *
              100
            }
            className="h-2 bg-black/10"
          />
        </div>

        {/* Progress Indicators */}
        <div className="mt-3 flex justify-center space-x-2">
          {progress.map((status, idx) => {
            if (status === AnswerStatus.CORRECT) {
              return (
                <CheckCircle key={idx} className="lf-text-good h-5 w-5" />
              );
            } else if (status === AnswerStatus.INCORRECT) {
              return <XCircle key={idx} className="lf-text-bad h-5 w-5" />;
            }
            return (
              <Circle
                key={idx}
                className="h-5 w-5 text-[var(--cq-parchment-edge)]"
              />
            );
          })}
        </div>
      </div>

      {/* Question Card - Only show if there's a current question */}
      {currentQuestion && (
        <Card className="lf-well shadow-none">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg leading-relaxed font-bold text-[var(--cq-ink)]">
              {currentQuestion.question}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Options */}
            <div className="space-y-3">
              {shuffledOptions.map((option, i) => {
                const isSelectedOption = activeQuestion === option;
                const isCorrectOption =
                  currentQuestion && option === currentQuestion.answer;
                const shouldShowAsCorrect = isSelectedOption && correctAnswer;
                const shouldShowAsIncorrect =
                  isSelectedOption && !correctAnswer;
                const shouldHighlightCorrect =
                  !correctAnswer && activeQuestion && isCorrectOption;

                return (
                  <Button
                    key={i}
                    variant="outline"
                    className={cn(
                      "h-auto w-full justify-start border-2 p-4 text-left transition-all duration-200",
                      // Utilities, not the lf-* classes: rpg.css sits in the components layer, so the
                      // outline button's own bg and border utilities would win over them.
                      "border-[var(--cq-parchment-edge)] bg-white/40 text-[var(--cq-ink)] hover:bg-white/60 hover:text-[var(--cq-ink)] dark:border-[var(--cq-parchment-edge)] dark:bg-white/40 dark:hover:bg-white/60",
                      !activeQuestion && "hover:border-[var(--cq-gold-dark)] dark:hover:border-[var(--cq-gold-dark)]",
                      (shouldShowAsCorrect || shouldHighlightCorrect) &&
                        "border-[#2f6b35] bg-[#dfeccd] text-[#1f4a23] hover:bg-[#dfeccd] hover:text-[#1f4a23] dark:border-[#2f6b35] dark:bg-[#dfeccd] dark:hover:bg-[#dfeccd]",
                      shouldShowAsIncorrect &&
                        "border-[#8f2424] bg-[#f3d6cc] text-[#6b1717] hover:bg-[#f3d6cc] hover:text-[#6b1717] dark:border-[#8f2424] dark:bg-[#f3d6cc] dark:hover:bg-[#f3d6cc]",
                    )}
                    onClick={() => {
                      if (!activeQuestion) {
                        handleActiveQuestion(option);
                      }
                    }}
                  >
                    <p className="flex w-full items-center space-x-3">
                      <div className="flex items-center space-x-2">
                        <div
                          className={cn(
                            "flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border-2 border-[var(--cq-wood-dark)] text-sm font-bold transition-colors",
                            (shouldShowAsCorrect || shouldHighlightCorrect) && "border-[#2f6b35] bg-[#dfeccd] text-[#1f4a23]",
                            shouldShowAsIncorrect && "border-[#8f2424] bg-[#f3d6cc] text-[#6b1717]",
                          )}
                        >
                          {String.fromCharCode(65 + i)}
                        </div>
                        <span className="flex-1 text-left">{option}</span>
                        {isSelectedOption &&
                          (correctAnswer ? (
                            <CheckCircle className="lf-text-good h-5 w-5 flex-shrink-0" />
                          ) : (
                            <XCircle className="lf-text-bad h-5 w-5 flex-shrink-0" />
                          ))}
                        {shouldHighlightCorrect && (
                          <CheckCircle className="lf-text-good h-5 w-5 flex-shrink-0" />
                        )}
                      </div>
                    </p>
                  </Button>
                );
              })}
            </div>

            {/* Next Button */}
            {activeQuestion && (
              <div className="flex justify-end pt-4">
                <Button
                  size={"lg"}
                  className={cn(rpgButton("gold"), "min-w-32")}
                  disabled={isPanding}
                  onClick={() => {
                    if (currentIndex < questions.length - 1) {
                      handleNext();
                    } else {
                      handleFinishQuiz();
                    }
                  }}
                >
                  {currentIndex < questions.length - 1 ? (
                    <span className="flex items-center gap-2">
                      {t("actions.nextQuestion")}
                      <ChevronRight className="ml-1 h-4 w-4" />
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Trophy className="mr-2 h-4 w-4" />
                      {t("actions.finishQuiz")}
                    </span>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/**
 * Multiple-choice content mode.
 */
export type MCQContentMode = "article" | "lesson";

/**
 * Renders the article or lesson multiple-choice content.
 * @param mode Whether to show the article quiz or the lesson task flow.
 * @param article Article for the lesson task flow.
 * @param articleId Article id for the article quiz.
 * @param questions Questions for the article quiz.
 * @returns The multiple-choice content.
 */
export function MCQContent({
  mode,
  article,
  articleId,
  questions,
}: {
  mode: MCQContentMode;
  article?: Article;
  articleId?: string;
  questions?: MCQuestion[];
}) {
  if (mode === "lesson") {
    return (
      <QuizContextProvider>
        <LessonMCQContentView article={article as Article} />
      </QuizContextProvider>
    );
  }
  return (
    <MCQuestionContentView
      articleId={articleId as string}
      questions={questions as MCQuestion[]}
    />
  );
}

export default MCQContent;
