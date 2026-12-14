"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChibiIntroGate as Gate } from "@reading-advantage/ui/client";

export { ChibiLoading as QuestLoading } from "@reading-advantage/ui/client";

/**
 * Supplies the Quest labels and launch marker.
 * @param props The student pages.
 * @returns The student pages with the intro gate.
 */
export function ChibiIntroGate({ children }: { children?: ReactNode }) {
  const t = useTranslations("ChibiIntro");
  return (
    <Gate
      storageKey="chibi-quest-intro-seen-v1"
      labels={{
        label: t("label"),
        skip: t("skip"),
        soundOn: t("soundOn"),
        soundOff: t("soundOff"),
        loading: t("loading"),
      }}
    >
      {children}
    </Gate>
  );
}
