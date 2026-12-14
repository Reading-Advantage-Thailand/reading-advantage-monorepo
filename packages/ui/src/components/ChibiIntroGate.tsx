"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { hasSeenIntro, introStorage } from "../intro";
import { ChibiIntro, ChibiLoadingLoop } from "./ChibiIntro";

const Launch = createContext<string | null>(null);

type GateProps = {
  children?: ReactNode;
  storageKey: string;
  labels: { label: string; skip: string; soundOn: string; soundOff: string; loading: string };
};

/**
 * Checks the launch marker after hydration.
 * @param props The pages, app marker and labels.
 * @returns The pages and the first launch overlay.
 */
export function ChibiIntroGate({ children, storageKey, labels }: GateProps) {
  const [phase, setPhase] = useState<"checking" | "intro" | "ready">("checking");
  useEffect(() => {
    setPhase(hasSeenIntro(introStorage(), storageKey) ? "ready" : "intro");
  }, [storageKey]);
  return (
    <Launch.Provider value={phase === "ready" ? labels.loading : null}>
      {children}
      {phase === "intro" && (
        <ChibiIntro
          mp4="/chibi-intro/intro.mp4"
          webm="/chibi-intro/intro.webm"
          poster="/chibi-intro/intro-poster.jpg"
          storageKey={storageKey}
          label={labels.label}
          skipLabel={labels.skip}
          soundOnLabel={labels.soundOn}
          soundOffLabel={labels.soundOff}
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
export function ChibiLoading({ children = null }: { children?: ReactNode }) {
  const label = useContext(Launch);
  if (!label) return children;
  return (
    <ChibiLoadingLoop
      mp4="/chibi-intro/loop.mp4"
      webm="/chibi-intro/loop.webm"
      poster="/chibi-intro/loop-poster.jpg"
      label={label}
    />
  );
}
