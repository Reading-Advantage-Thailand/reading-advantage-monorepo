import { z } from "zod";
import { and, db, eq, inArray } from "@reading-advantage/db";
import {
  aiInsights,
  chapterTrackings,
  gameCompletions,
  gameRankings,
  goalMilestones,
  goalProgressLogs,
  learningGoals,
  lessonRecords,
  storyRecords,
  userActivity,
  userSentenceRecords,
  userWordRecords,
  users,
  xpLogs,
} from "@reading-advantage/db/schema";

/**
 * Validated shape of the demo refresh result returned to the scheduler.
 */
export const DemoRefreshResultSchema = z.object({
  reset: z.literal(true),
  userId: z.string().min(1),
  deleted: z.record(z.string(), z.number().int().nonnegative()),
});

/**
 * Validated demo refresh result.
 */
export type DemoRefreshResult = z.infer<typeof DemoRefreshResultSchema>;

/**
 * Raised when no system demo account exists, so the refresh writes nothing.
 */
export class DemoAccountNotFoundError extends Error {
  constructor() {
    super("demo account not found");
    this.name = "DemoAccountNotFoundError";
  }
}

/**
 * Raised when more than one demo account exists, so the refresh writes nothing.
 */
export class DemoAccountAmbiguousError extends Error {
  constructor() {
    super("multiple demo accounts");
    this.name = "DemoAccountAmbiguousError";
  }
}

/**
 * Resets the single system demo learner to a clean learner state.
 * @param store The database client that owns the transaction. Defaults to the app client.
 * @returns The demo user id and the per-table deleted row counts.
 * @throws DemoAccountNotFoundError when no demo user exists.
 * @throws DemoAccountAmbiguousError when more than one demo user exists.
 */
export async function resetDemoLearner(
  store: typeof db = db,
): Promise<DemoRefreshResult> {
  return store.transaction(async (tx) => {
    const matches = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.username, "demo"), eq(users.role, "STUDENT")))
      .limit(2);
    if (matches.length === 0) throw new DemoAccountNotFoundError();
    if (matches.length > 1) throw new DemoAccountAmbiguousError();
    const userId = matches[0].id;
    const deleted: Record<string, number> = {};

    const userTables = [
      [userActivity, userActivity.userId, "user_activity"],
      [xpLogs, xpLogs.userId, "xp_logs"],
      [userWordRecords, userWordRecords.userId, "user_word_records"],
      [
        userSentenceRecords,
        userSentenceRecords.userId,
        "user_sentence_records",
      ],
      [lessonRecords, lessonRecords.userId, "lesson_records"],
      [storyRecords, storyRecords.userId, "story_records"],
      [chapterTrackings, chapterTrackings.userId, "chapter_trackings"],
      [gameCompletions, gameCompletions.userId, "game_completions"],
      [gameRankings, gameRankings.userId, "game_rankings"],
      [aiInsights, aiInsights.userId, "ai_insights"],
    ] as const;
    for (const [table, column, key] of userTables) {
      const rows = await tx
        .delete(table)
        .where(eq(column, userId))
        .returning({ id: table.id });
      deleted[key] = rows.length;
    }

    const goals = await tx
      .select({ id: learningGoals.id })
      .from(learningGoals)
      .where(eq(learningGoals.userId, userId));
    const goalIds = goals.map((goal) => goal.id);
    if (goalIds.length > 0) {
      const progressRows = await tx
        .delete(goalProgressLogs)
        .where(inArray(goalProgressLogs.goalId, goalIds))
        .returning({ id: goalProgressLogs.id });
      deleted["goal_progress_logs"] = progressRows.length;
      const milestoneRows = await tx
        .delete(goalMilestones)
        .where(inArray(goalMilestones.goalId, goalIds))
        .returning({ id: goalMilestones.id });
      deleted["goal_milestones"] = milestoneRows.length;
    } else {
      deleted["goal_progress_logs"] = 0;
      deleted["goal_milestones"] = 0;
    }
    const goalRows = await tx
      .delete(learningGoals)
      .where(eq(learningGoals.userId, userId))
      .returning({ id: learningGoals.id });
    deleted["learning_goals"] = goalRows.length;

    await tx
      .update(users)
      .set({ xp: 0, level: 1, cefrLevel: "A1-", updatedAt: new Date() })
      .where(eq(users.id, userId));

    return { reset: true as const, userId, deleted };
  });
}
