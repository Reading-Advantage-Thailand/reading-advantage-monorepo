"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { hasSeenIntro, introStorage } from "@reading-advantage/ui";
import { ChibiIntro, ChibiLoadingLoop } from "@reading-advantage/ui/client";

const key = "chibi-quest-intro-seen-v1";
const Launch = createContext<"checking" | "intro" | "ready">("checking");

/**
 * Checks the launch marker after hydration.
 * @param props The student pages.
 * @returns The pages and the first launch overlay.
 */
export function ChibiIntroGate({ children }: { children?: ReactNode }) {
  const t = useTranslations("ChibiIntro");
  const [phase, setPhase] = useState<"checking" | "intro" | "ready">("checking");
  useEffect(() => {
    setPhase(hasSeenIntro(introStorage(), key) ? "ready" : "intro");
  }, []);
  return (
    <Launch.Provider value={phase}>
      {children}
      {phase === "intro" && (
        <ChibiIntro
          mp4="/chibi-intro/intro.mp4"
          webm="/chibi-intro/intro.webm"
          poster="/chibi-intro/intro-poster.jpg"
          storageKey={key}
          label={t("label")}
          skipLabel={t("skip")}
          soundOnLabel={t("soundOn")}
          soundOffLabel={t("soundOff")}
          onFinish={() => setPhase("ready")}
        />
      )}
    </Launch.Provider>
  );
}

/**
 * Keeps the route skeleton during the first launch and staff previews.
 * @param props The existing fallback.
 * @returns The skeleton or the loading scene.
 */
export function QuestLoading({ children }: { children: ReactNode }) {
  const t = useTranslations("ChibiIntro");
  if (useContext(Launch) !== "ready") return children;
  return (
    <ChibiLoadingLoop
      mp4="/chibi-intro/loop.mp4"
      webm="/chibi-intro/loop.webm"
      poster="/chibi-intro/loop-poster.jpg"
      label={t("loading")}
    />
  );
}
