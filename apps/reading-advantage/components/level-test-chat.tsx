"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { toast } from "./ui/use-toast";
import { useRouter } from "next/navigation";
import Confetti from "react-confetti";
import { useScopedI18n, useCurrentLocale } from "@/locales/client";
import {
  Send,
  Loader2,
  MessageCircle,
  Trophy,
  RefreshCw,
  SkipForward,
  AlertTriangle,
} from "lucide-react";
import { ScrollArea } from "./ui/scroll-area";

type Message = {
  text: string;
  sender: "user" | "bot";
};

type Assessment = {
  level: string;
  sublevel?: string;
  xp: number;
  explanation: string;
  strengths: string[];
  improvements: string[];
  nextSteps: string;
};

type Placement = {
  systemXp: number;
  cefrLevel: string;
  raLevel: number;
  level: string;
};

type ErrorKey =
  | "toast.initError"
  | "toast.sendError"
  | "toast.skipError"
  | "toast.assessmentError";

type ChatRequest = {
  shown: Message[];
  sent: Message[];
  errorKey: ErrorKey;
  isInitial?: boolean;
  skipCount?: number;
  forceAssessment?: boolean;
};

const SKIP_TIMEOUT_MS = 15000; // 15 seconds before showing skip button
const MAX_SKIPS_BEFORE_WARNING = 3; // Warn user after 3 skips
const MAX_SKIPS_BEFORE_END = 5; // End test early after 5 skips

export default function LevelTestChat({ destination }: { destination: string }) {
  const t = useScopedI18n("components.levelTestChat");
  const tWidget = useScopedI18n("components.widgetShell");
  const router = useRouter();
  const currentLocale = useCurrentLocale();

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [testFinished, setTestFinished] = useState(false);
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [showSkipButton, setShowSkipButton] = useState(false);
  const [skipCount, setSkipCount] = useState(0);
  const [showSkipWarning, setShowSkipWarning] = useState(false);
  const [failedRequest, setFailedRequest] = useState<ChatRequest | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const skipTimerRef = useRef<NodeJS.Timeout | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Start/reset skip timer when messages change (bot sent new message)
  useEffect(() => {
    // Clear existing timer
    if (skipTimerRef.current) {
      clearTimeout(skipTimerRef.current);
      skipTimerRef.current = null;
    }
    setShowSkipButton(false);

    // Only start timer if last message is from bot and test is not finished
    const lastMessage = messages[messages.length - 1];
    if (
      lastMessage?.sender === "bot" &&
      !testFinished &&
      isInitialized &&
      !isLoading
    ) {
      skipTimerRef.current = setTimeout(() => {
        setShowSkipButton(true);
      }, SKIP_TIMEOUT_MS);
    }

    return () => {
      if (skipTimerRef.current) {
        clearTimeout(skipTimerRef.current);
      }
    };
  }, [messages, testFinished, isInitialized, isLoading]);

  // Initialize conversation
  useEffect(() => {
    if (!isInitialized) {
      initializeChat();
    }
  }, [isInitialized]);

  const requestReply = async (request: ChatRequest) => {
    const { shown, sent, errorKey, ...options } = request;
    setFailedRequest(null);
    setMessages(shown);
    setIsLoading(true);

    try {
      const response = await fetch("/api/v1/level-test/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: sent,
          isInitial: false,
          preferredLanguage: currentLocale,
          ...options,
        }),
      });

      if (!response.ok) {
        throw new Error(`Level test chat request failed: ${response.status}`);
      }

      const data = await response.json();

      if (!data.text?.trim()) {
        throw new Error("Level test chat reply is empty");
      }

      setMessages([...shown, { text: data.text, sender: "bot" }]);
      if (options.isInitial) {
        setIsInitialized(true);
      }

      // Check if assessment is complete
      if (data.assessment) {
        setAssessment(data.assessment);
        setTestFinished(true);
      }
    } catch (error) {
      console.error("Error in level test chat:", error);
      setFailedRequest(request);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const initializeChat = () =>
    requestReply({
      shown: [],
      sent: [],
      isInitial: true,
      errorKey: "toast.initError",
    });

  const sendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage: Message = {
      text: inputValue.trim(),
      sender: "user",
    };

    const newMessages = [...messages, userMessage];
    setInputValue("");
    await requestReply({
      shown: newMessages,
      sent: newMessages,
      errorKey: "toast.sendError",
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleSkipQuestion = async () => {
    const newSkipCount = skipCount + 1;
    setSkipCount(newSkipCount);
    setShowSkipButton(false);

    // Check if user has skipped too many times
    if (newSkipCount >= MAX_SKIPS_BEFORE_END) {
      // End test early with partial assessment
      toast({
        title: t("toast.tooManySkips"),
        description: t("toast.endingTestEarly"),
        variant: "destructive",
      });
      await requestAssessmentDueToSkips(newSkipCount);
      return;
    }

    // Show warning if approaching limit
    if (newSkipCount >= MAX_SKIPS_BEFORE_WARNING) {
      setShowSkipWarning(true);
      setTimeout(() => setShowSkipWarning(false), 5000);
    }

    // Send skip message to bot (display message vs API message are different)
    const displayMessage: Message = {
      text: t("skippedMessage"),
      sender: "user",
    };

    // For API, include skip count for assessment purposes
    const apiMessage: Message = {
      text: `[User skipped this question - skip count: ${newSkipCount}]`,
      sender: "user",
    };

    await requestReply({
      shown: [...messages, displayMessage],
      sent: [...messages, apiMessage],
      skipCount: newSkipCount,
      errorKey: "toast.skipError",
    });
  };

  const requestAssessmentDueToSkips = async (currentSkipCount: number) => {
    const assessmentMessage: Message = {
      text: `[User has skipped ${currentSkipCount} questions. Please provide assessment based on available responses.]`,
      sender: "user",
    };

    const newMessages = [...messages, assessmentMessage];
    await requestReply({
      shown: newMessages,
      sent: newMessages,
      forceAssessment: true,
      skipCount: currentSkipCount,
      errorKey: "toast.assessmentError",
    });
  };

  const saveAssessmentToDb = async (
    assessmentData: Assessment,
  ): Promise<boolean> => {
    setIsSaving(true);
    try {
      // The server computes the placement XP from the CEFR level. The client
      // only posts the answers and displays the returned placement.
      const updateResult = await fetch("/api/v1/level-test/placement", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          level: assessmentData.level,
          sublevel: assessmentData.sublevel,
          messageCount: messages.length,
          strengths: assessmentData.strengths,
          improvements: assessmentData.improvements,
          aiXp: assessmentData.xp,
        }),
      });

      if (updateResult.status === 200) {
        const data = await updateResult.json();
        setPlacement(data.placement ?? null);
        setIsSaved(true);
        return true;
      } else {
        console.error("Update Failed");
        toast({
          title: t("toast.errorTitle"),
          description: t("toast.errorDescription"),
          variant: "destructive",
          className: "bg-red-500",
        });
        return false;
      }
    } catch (error) {
      console.error(error);
      toast({
        title: t("toast.errorTitle"),
        description: t("toast.errorDescription"),
        variant: "destructive",
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // Auto-save when assessment is available
  useEffect(() => {
    if (assessment && !isSaved && !isSaving) {
      saveAssessmentToDb(assessment);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assessment]);

  const handleContinue = async () => {
    if (isSaved) {
      toast({
        title: t("toast.successUpdate"),
        description: t("toast.successUpdateDescription"),
      });
      // Force refresh before navigation to ensure middleware sees new level
      router.push(destination);
      router.refresh();
      return;
    }

    if (assessment) {
      const success = await saveAssessmentToDb(assessment);
      if (success) {
        toast({
          title: t("toast.successUpdate"),
          description: t("toast.successUpdateDescription"),
        });
        // Force refresh before navigation to ensure middleware sees new level
        router.push(destination);
        router.refresh();
      }
    }
  };

  // Display completed test result
  if (testFinished && assessment) {
    return (
      <div>
        <Confetti width={window.innerWidth} height={window.innerHeight} />
        <Card className="max-w-2xl mx-auto">
          <CardHeader>
            <CardTitle className="font-bold text-2xl flex items-center gap-2">
              <Trophy className="h-6 w-6 text-yellow-500" />
              {t("congratulations")}
            </CardTitle>
            <CardDescription>{t("congratulationsDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {placement ? (
              <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-lg p-6 text-center">
                <p className="text-lg font-medium mb-1">{t("yourCefrLevel")}</p>
                <p className="text-5xl font-bold mb-2">
                  {assessment.level}
                  {assessment.sublevel || ""}
                </p>
                <p className="text-lg">{t("yourScore", { xp: placement.systemXp })}</p>
                <p className="text-sm mt-1">
                  RA Level: {placement.raLevel}
                </p>
              </div>
            ) : (
              <div className="rounded-lg p-6 text-center space-y-2">
                <Loader2 className="h-8 w-8 animate-spin mx-auto" />
                <p className="text-sm text-muted-foreground">{t("saving")}</p>
              </div>
            )}

            <Button
              size="lg"
              className="w-full mt-4"
              onClick={handleContinue}
              disabled={isSaving}
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t("saving")}
                </>
              ) : isSaved ? (
                t("getStartedButton")
              ) : (
                "Retry Save & Continue"
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Chat interface
  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="font-bold text-2xl flex items-center gap-2">
          <MessageCircle className="h-6 w-6" />
          {t("heading")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Chat Messages */}
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-4" aria-live="polite">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${
                  message.sender === "user" ? "justify-end" : "justify-start"
                } animate-in fade-in slide-in-from-bottom-2 duration-200`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-2 ${
                    message.sender === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  }`}
                >
                  <p className="whitespace-pre-wrap text-sm">{message.text}</p>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start animate-in fade-in slide-in-from-bottom-2 duration-200">
                <div className="bg-muted rounded-lg px-4 py-3">
                  <div className="flex items-center gap-1">
                    <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                    <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                    <span className="w-2 h-2 bg-muted-foreground/60 rounded-full animate-bounce"></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {failedRequest && (
          <div
            role="alert"
            className="border border-destructive rounded-lg p-3 flex items-center justify-between gap-2"
          >
            <p className="text-sm text-destructive">
              {t(failedRequest.errorKey)}
            </p>
            <Button variant="outline" onClick={() => requestReply(failedRequest)}>
              {tWidget("tryAgain")}
            </Button>
          </div>
        )}

        {/* Skip Warning */}
        {showSkipWarning && (
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-yellow-600" />
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              {t("skipWarning", {
                remaining: MAX_SKIPS_BEFORE_END - skipCount,
              })}
            </p>
          </div>
        )}

        {/* Skip Button - appears after 15 seconds of inactivity */}
        {showSkipButton && !isLoading && (
          <div className="bg-muted/50 border border-dashed rounded-lg p-4 text-center space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <p className="text-sm text-muted-foreground">{t("skipPrompt")}</p>
            <Button
              variant="secondary"
              onClick={handleSkipQuestion}
              className="gap-2"
            >
              <SkipForward className="h-4 w-4" />
              {t("skipButton")}
              {skipCount > 0 && (
                <span className="text-xs bg-muted-foreground/20 px-1.5 py-0.5 rounded">
                  {skipCount}/{MAX_SKIPS_BEFORE_END}
                </span>
              )}
            </Button>
          </div>
        )}

        {/* Input Area */}
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("inputPlaceholder")}
            disabled={isLoading}
            className="flex-1"
          />
          <Button
            onClick={sendMessage}
            disabled={isLoading || !inputValue.trim()}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 justify-center">
          <Button
            variant="outline"
            onClick={() => {
              setMessages([]);
              setIsInitialized(false);
            }}
            disabled={isLoading}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            {t("restartButton")}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground text-center">{t("hint")}</p>
      </CardContent>
    </Card>
  );
}
