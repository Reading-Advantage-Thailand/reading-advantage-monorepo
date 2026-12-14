import { QuestLoading } from "@/components/student/chibi-intro-gate";
import { AssignmentListSkeleton } from "@/components/student/assignment-list-skeleton";

/**
 * Loading state of the student assignments page.
 * @returns The shimmer skeleton in the shape of the page.
 */
function LoadingSkeleton() {
  return <AssignmentListSkeleton />;
}

/**
 * Selects the loading scene for the current launch.
 * @returns The route fallback.
 */
export default function Loading() {
  return <QuestLoading><LoadingSkeleton /></QuestLoading>;
}
