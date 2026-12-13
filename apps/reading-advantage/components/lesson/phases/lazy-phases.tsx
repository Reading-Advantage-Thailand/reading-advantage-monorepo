import dynamic from "next/dynamic";
import type { ComponentProps, ComponentType } from "react";
import { PhaseSkeleton } from "./phase-skeleton";

/** Lazy import functions for each lesson phase. */
export const PHASE_LOADERS = {
  1: () => import("./phase1-introduction"),
  2: () => import("./phase2-vocabulary-preview"),
  3: () => import("./phase3-first-reading"),
  4: () => import("./phase4-vocabulary-collection"),
  5: () => import("./phase5-deep-reading"),
  6: () => import("./phase6-sentence-collection"),
  7: () => import("./phase7-multiple-choice"),
  8: () => import("./phase8-short-answer"),
  9: () => import("./phase9-vocabulary-flashcards"),
  10: () => import("./phase10-vocabulary-matching"),
  11: () => import("./phase11-sentence-flashcards"),
  12: () => import("./phase12-sentence-activities"),
  13: () => import("./phase13-language-questions"),
  14: () => import("./phase14-lesson-summary"),
} as const;

/** Props of the default export of the phase module that loader `N` returns. */
type PhaseProps<N extends keyof typeof PHASE_LOADERS> = ComponentProps<
  Awaited<ReturnType<(typeof PHASE_LOADERS)[N]>>["default"]
>;

/** Lazy-loaded phase 1 component. */
export const LazyPhase1: ComponentType<PhaseProps<1>> = dynamic(PHASE_LOADERS[1], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 2 component. */
export const LazyPhase2: ComponentType<PhaseProps<2>> = dynamic(PHASE_LOADERS[2], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 3 component. */
export const LazyPhase3: ComponentType<PhaseProps<3>> = dynamic(PHASE_LOADERS[3], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 4 component. */
export const LazyPhase4: ComponentType<PhaseProps<4>> = dynamic(PHASE_LOADERS[4], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 5 component. */
export const LazyPhase5: ComponentType<PhaseProps<5>> = dynamic(PHASE_LOADERS[5], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 6 component. */
export const LazyPhase6: ComponentType<PhaseProps<6>> = dynamic(PHASE_LOADERS[6], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 7 component. */
export const LazyPhase7: ComponentType<PhaseProps<7>> = dynamic(PHASE_LOADERS[7], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 8 component. */
export const LazyPhase8: ComponentType<PhaseProps<8>> = dynamic(PHASE_LOADERS[8], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 9 component. */
export const LazyPhase9: ComponentType<PhaseProps<9>> = dynamic(PHASE_LOADERS[9], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 10 component. */
export const LazyPhase10: ComponentType<PhaseProps<10>> = dynamic(PHASE_LOADERS[10], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 11 component. */
export const LazyPhase11: ComponentType<PhaseProps<11>> = dynamic(PHASE_LOADERS[11], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 12 component. */
export const LazyPhase12: ComponentType<PhaseProps<12>> = dynamic(PHASE_LOADERS[12], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 13 component. */
export const LazyPhase13: ComponentType<PhaseProps<13>> = dynamic(PHASE_LOADERS[13], { loading: PhaseSkeleton, ssr: false });
/** Lazy-loaded phase 14 component. */
export const LazyPhase14: ComponentType<PhaseProps<14>> = dynamic(PHASE_LOADERS[14], { loading: PhaseSkeleton, ssr: false });

/**
 * Loads a phase module before the phase renders.
 * @param n The phase number to load.
 * @returns A promise that resolves after the phase loads or immediately for an invalid phase.
 */
export function prefetchPhase(n: number): Promise<unknown> {
  if (!(n in PHASE_LOADERS)) return Promise.resolve();
  return PHASE_LOADERS[n as keyof typeof PHASE_LOADERS]();
}

/**
 * Loads a phase module without allowing a load failure to reject.
 * @param n The phase number to load.
 * @returns True when the phase loads or the phase number is outside the supported range.
 */
export async function tryPrefetchPhase(n: number): Promise<boolean> {
  try {
    await prefetchPhase(n);
    return true;
  } catch (error) {
    console.error("Failed to prefetch lesson phase:", error instanceof Error ? error.message : String(error));
    return false;
  }
}
