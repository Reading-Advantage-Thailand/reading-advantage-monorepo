import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ChibiIntroGate } from "@reading-advantage/ui/client";

/**
 * Supplies the Sprouts labels and launch marker for family routes.
 * @param props The family pages.
 * @returns The family pages with the intro gate.
 */
export default async function FamilyLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations("ChibiIntro");
  return (
    <ChibiIntroGate
      storageKey="chibi-sprouts-intro-seen-v1"
      labels={{
        label: t("label"),
        skip: t("skip"),
        soundOn: t("soundOn"),
        soundOff: t("soundOff"),
        loading: t("loading"),
      }}
    >
      {children}
    </ChibiIntroGate>
  );
}
