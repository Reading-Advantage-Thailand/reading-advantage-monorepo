/**
 * The one rule for a due flashcard, for the dashboard counts and for the study session.
 * @param progress The student's progress row of the card; undefined for a card never reviewed.
 * @param now The moment of the check.
 * @returns True with no progress row, no next date, or a next date that is not after `now`.
 */
export function isCardDue(progress: { nextReviewAt: Date | null } | undefined, now: Date): boolean {
  return !progress?.nextReviewAt || progress.nextReviewAt <= now;
}
