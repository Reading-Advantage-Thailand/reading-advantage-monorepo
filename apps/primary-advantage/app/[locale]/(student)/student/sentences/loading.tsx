import { QuestLoading } from "@/components/student/chibi-intro-gate";
import { FlashcardPageSkeleton } from "@/components/flashcards/flashcard-dashboard-skeleton";

/**
 * Loading state of the sentences page.
 * @returns The shimmer skeleton in the shape of the page.
 */
function LoadingSkeleton() {
  return <FlashcardPageSkeleton tabs />;
}

/**
 * Selects the loading scene for the current launch.
 * @returns The route fallback.
 */
export default function Loading() {
  return <QuestLoading><LoadingSkeleton /></QuestLoading>;
}
