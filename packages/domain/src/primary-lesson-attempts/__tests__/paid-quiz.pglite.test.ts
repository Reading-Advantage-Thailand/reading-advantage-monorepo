import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { articles, primaryLessonAttempts, schools, userActivity, users, xpLogs } from "@reading-advantage/db/schema";
import type { DB } from "@reading-advantage/db";
import type { UserContext } from "@reading-advantage/auth";
import { createTestDb } from "../../__tests__/helpers/testDb.js";
import { closeAttemptInTx, restartLesson } from "../attempts.js";
import { isQuizXpPaid } from "../paid-quiz.js";

describe("isQuizXpPaid", () => {
  const schoolId = randomUUID();
  let h: Awaited<ReturnType<typeof createTestDb>>;

  beforeAll(async () => {
    h = await createTestDb();
    await h.db.insert(schools).values({ id: schoolId, name: "School" });
  }, 120_000);
  afterAll(async () => h?.close());

  async function paidQuiz() {
    const studentId = randomUUID();
    const articleId = randomUUID();
    const activityId = randomUUID();
    await h.db.insert(users).values({ id: studentId, username: studentId, displayUsername: studentId, name: "Student", role: "STUDENT", schoolId });
    await h.db.insert(articles).values({ id: articleId, title: "Article", content: "Text" });
    await h.db.insert(userActivity).values({ id: activityId, userId: studentId, activityType: "MC_QUESTION", targetId: articleId, completed: true });
    await h.db.insert(xpLogs).values({ userId: studentId, activityId, activityType: "MC_QUESTION", xpEarned: 10 });
    const user: UserContext = { id: studentId, username: studentId, name: "Student", role: "STUDENT", schoolId, xp: 0, level: 1, cefrLevel: "A1" };
    return { studentId, articleId, user };
  }
  const paid = (studentId: string, articleId: string, activityType = "MC_QUESTION", school: string | null = schoolId) =>
    isQuizXpPaid(h.db as unknown as DB, { schoolId: school, studentId, articleId, activityType });

  it("is true only after a restart moved the paid quiz, and only for that student, article, and type", async () => {
    const { studentId, articleId, user } = await paidQuiz();
    expect(await paid(studentId, articleId)).toBe(false);

    await restartLesson({ db: h.db as unknown as DB, user, input: { articleId } });

    expect(await paid(studentId, articleId)).toBe(true);
    expect(await paid(studentId, articleId, "SA_QUESTION")).toBe(false);
    expect(await paid(studentId, randomUUID())).toBe(false);
    expect(await paid(randomUUID(), articleId)).toBe(false);
    expect(await paid(studentId, articleId, "MC_QUESTION", randomUUID())).toBe(false);
    expect(await paid(studentId, articleId, "MC_QUESTION", null)).toBe(false);
  });

  it("is false after a teacher's Teach again", async () => {
    const { studentId, articleId, user } = await paidQuiz();
    await restartLesson({ db: h.db as unknown as DB, user, input: { articleId } });
    await h.db.insert(userActivity).values({ userId: studentId, activityType: "MC_QUESTION", targetId: articleId, completed: true });

    await h.db.transaction((tx) => closeAttemptInTx(tx as never, { schoolId, closedByUserId: studentId, input: { studentId, articleId, reason: "teacher_teach_again" } }));

    expect(await paid(studentId, articleId)).toBe(false);
  });

  it("gives one new award for each Teach again when the student has no open work", async () => {
    const { studentId, articleId, user } = await paidQuiz();
    const restart = () => restartLesson({ db: h.db as unknown as DB, user, input: { articleId } });
    const teachAgain = () =>
      h.db.transaction((tx) => closeAttemptInTx(tx as never, { schoolId, closedByUserId: studentId, input: { studentId, articleId, reason: "teacher_teach_again" } }));
    const answerQuiz = async () => {
      const activityId = randomUUID();
      await h.db.insert(userActivity).values({ id: activityId, userId: studentId, activityType: "MC_QUESTION", targetId: articleId, completed: true });
      if (!(await paid(studentId, articleId))) await h.db.insert(xpLogs).values({ userId: studentId, activityId, activityType: "MC_QUESTION", xpEarned: 10 });
    };
    const awards = async () => (await h.db.select().from(xpLogs).where(eq(xpLogs.userId, studentId))).length;
    const attemptNumbers = async () =>
      (await h.db.select().from(primaryLessonAttempts).where(eq(primaryLessonAttempts.studentId, studentId))).map((row) => row.attemptNumber).sort();

    await restart();
    await restart();
    expect(await paid(studentId, articleId)).toBe(true);

    expect(await teachAgain()).toEqual({ closed: false, attemptNumber: null });
    await teachAgain();
    expect(await paid(studentId, articleId)).toBe(false);
    expect(await attemptNumbers()).toEqual([1]);

    await answerQuiz();
    await restart();
    await answerQuiz();
    expect(await awards()).toBe(2);
    await restart();

    await teachAgain();
    await answerQuiz();
    await restart();
    await answerQuiz();
    expect(await awards()).toBe(3);
  });

  it("is false for a type that is not an article quiz and for an id that is not a uuid", async () => {
    const { studentId, articleId } = await paidQuiz();
    expect(await paid(studentId, articleId, "SENTENCE_FLASHCARDS")).toBe(false);
    expect(await paid(studentId, "story-chapter-1")).toBe(false);
  });
});
