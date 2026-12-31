/**
 * Real-Postgres checks for the lock that a lesson close and a quiz award share. PGlite has one
 * connection, so it cannot run two transactions at once. Runs only when `PG_TEST_URL` points at a
 * scratch database that has all migrations applied (`pnpm --filter @reading-advantage/db migrate`), for example:
 * `PG_TEST_URL=postgres://postgres:postgres@localhost:5432/scratch pnpm exec vitest run <this file>`.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { DB } from "@reading-advantage/db";
import type { UserContext } from "@reading-advantage/auth";

const url = process.env.PG_TEST_URL;
if (url) {
  process.env.DATABASE_URL = url;
  process.env.DATABASE_POOL_MAX = "10";
}

describe.skipIf(!url)("lesson close and quiz award against Postgres", () => {
  const schoolId = randomUUID();
  let db: DB;
  let schema: typeof import("@reading-advantage/db/schema");
  let attempts: typeof import("../index.js");

  beforeAll(async () => {
    ({ db } = await import("@reading-advantage/db"));
    schema = await import("@reading-advantage/db/schema");
    attempts = await import("../index.js");
    await db.insert(schema.schools).values({ id: schoolId, name: "Lock school" });
  });

  async function fixture() {
    const studentId = randomUUID();
    const articleId = randomUUID();
    await db.insert(schema.users).values({ id: studentId, username: studentId, displayUsername: studentId, name: "Student", role: "STUDENT", schoolId });
    await db.insert(schema.articles).values({ id: articleId, title: "Article", content: "Text" });
    const user: UserContext = { id: studentId, username: studentId, name: "Student", role: "STUDENT", schoolId, xp: 0, level: 1, cefrLevel: "A1" };
    const restart = () => attempts.restartLesson({ db, user, input: { articleId } });
    const teachAgain = () =>
      db.transaction((tx) => attempts.closeAttemptInTx(tx as unknown as DB, { schoolId, closedByUserId: studentId, input: { studentId, articleId, reason: "teacher_teach_again" } }));
    /** The steps of the quiz award, inside a transaction that already holds the lock. */
    const pay = async (tx: DB) => {
      const [row] = await tx.insert(schema.userActivity).values({ userId: studentId, activityType: "MC_QUESTION", targetId: articleId, completed: true })
        .onConflictDoUpdate({
          target: [schema.userActivity.userId, schema.userActivity.activityType, schema.userActivity.targetId],
          set: { completed: true },
          setWhere: eq(schema.userActivity.completed, false),
        })
        .returning();
      if (!row || (await attempts.isQuizXpPaid(tx, { schoolId, studentId, articleId, activityType: "MC_QUESTION" }))) return;
      await tx.insert(schema.xpLogs).values({ userId: studentId, activityId: row.id, activityType: "MC_QUESTION", xpEarned: 1 }).onConflictDoNothing();
    };
    const award = () =>
      db.transaction(async (tx) => {
        await attempts.lockLessonStudent(tx as unknown as DB, studentId);
        await pay(tx as unknown as DB);
      });
    const logs = async () => (await db.select().from(schema.xpLogs).where(eq(schema.xpLogs.userId, studentId))).length;
    const numbers = async () =>
      (await db.select().from(schema.primaryLessonAttempts).where(eq(schema.primaryLessonAttempts.studentId, studentId))).map((row) => row.attemptNumber).sort((a, b) => a - b);
    return { studentId, articleId, restart, teachAgain, pay, award, logs, numbers };
  }

  /** Opens a transaction, runs `work`, and keeps the transaction open until `release`. */
  async function hold(work: (tx: DB) => Promise<unknown>) {
    let release!: () => void;
    let ready!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const started = new Promise<void>((resolve) => (ready = resolve));
    const done = db.transaction(async (tx) => {
      await work(tx as unknown as DB);
      ready();
      await gate;
    });
    await Promise.race([started, done]);
    return { commit: () => (release(), done) };
  }

  /** Tells whether the promise is still open after a short wait. */
  async function isWaiting(promise: Promise<unknown>) {
    let settled = false;
    void promise.finally(() => (settled = true)).catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 300));
    return !settled;
  }

  it("makes a close wait for an open award, and then moves its activity", async () => {
    const f = await fixture();
    const award = await hold(async (tx) => {
      await attempts.lockLessonStudent(tx, f.studentId);
    });
    const close = f.restart();

    expect(await isWaiting(close)).toBe(true);
    await award.commit();
    await close;
  });

  it("makes an award on a reopened quiz wait for an open close", async () => {
    const f = await fixture();
    await db.insert(schema.userActivity).values({ userId: f.studentId, activityType: "MC_QUESTION", targetId: f.articleId, completed: false });
    const close = await hold((tx) =>
      attempts.closeAttemptInTx(tx, { schoolId, closedByUserId: f.studentId, input: { studentId: f.studentId, articleId: f.articleId, reason: "student_restart" } }),
    );
    const award = f.award();

    expect(await isWaiting(award)).toBe(true);
    await close.commit();
    await award;
    const live = await db.select().from(schema.userActivity).where(and(eq(schema.userActivity.userId, f.studentId), eq(schema.userActivity.targetId, f.articleId)));
    expect(live).toHaveLength(1);
    expect(await f.numbers()).toEqual([1]);
  });

  it("pays one quiz once across concurrent awards and restarts, and once more after Teach again", async () => {
    for (let round = 0; round < 20; round++) {
      const f = await fixture();
      const later = (job: () => Promise<unknown>) => new Promise((resolve) => setTimeout(resolve, Math.random() * 20)).then(job);
      const storm = () => Promise.all(Array.from({ length: 4 }, () => [later(f.award), later(f.restart)]).flat());

      await storm();
      await f.award();
      expect(await f.logs()).toBe(1);

      await f.restart();
      await f.teachAgain();
      await storm();
      await f.award();
      expect(await f.logs()).toBe(2);

      const numbers = await f.numbers();
      expect(numbers).toEqual(numbers.map((_, index) => index + 1));
    }
  }, 120_000);
});
