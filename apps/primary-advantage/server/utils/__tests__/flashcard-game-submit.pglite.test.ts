// @vitest-environment node
/**
 * Task 1b: `recordDeckGame` on a real Postgres (PGlite) with the real migrations.
 *
 * `user_activity` is unique per (user, type, target), so the second play of the
 * same game on the same deck gets the same activity id. The XP log then has the
 * same (user_id, activity_id, activity_type) and the unique key refuses it. The
 * JSDoc of the function states the wanted behaviour: a repeat play refreshes the
 * activity row, and each play has its own XP log and GP source key.
 */
import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  primaryGpLedger,
  schools,
  userActivity,
  users,
  xpLogs,
} from "@reading-advantage/db/schema";
import { recordDeckGame, type DeckGameResult } from "../flashcard-game-submit";
import {
  createMigratedTestDb,
  type MigratedTestDb,
} from "@/server/models/__tests__/helpers/testDbMigrations";

const SCHOOL = "00000000-0000-0000-0000-000000000001";
const USER = "student-1";

const PLAY: DeckGameResult = {
  userId: USER,
  schoolId: SCHOOL,
  activityType: "SENTENCE_WORD_ORDERING",
  deckId: "deck-1",
  timer: 10,
  xpEarned: 5,
};

let harness: MigratedTestDb | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

async function seed(h: MigratedTestDb): Promise<void> {
  await h.db.insert(schools).values({ id: SCHOOL, name: "Test School" });
  await h.db.insert(users).values({
    id: USER,
    username: "ann",
    displayUsername: "Ann",
    role: "STUDENT",
    schoolId: SCHOOL,
  });
}

describe("recordDeckGame", () => {
  it("records a second play of the same deck game: one activity row, two XP logs, two GP grants", async () => {
    harness = await createMigratedTestDb();
    await seed(harness);

    await recordDeckGame(harness.db, PLAY);
    await recordDeckGame(harness.db, { ...PLAY, timer: 12 });

    const activities = await harness.db
      .select()
      .from(userActivity)
      .where(eq(userActivity.userId, USER));
    expect(activities).toHaveLength(1);
    expect(activities[0]!.timer).toBe(12);

    const logs = await harness.db
      .select()
      .from(xpLogs)
      .where(eq(xpLogs.userId, USER));
    expect(logs).toHaveLength(2);

    const grants = await harness.db
      .select()
      .from(primaryGpLedger)
      .where(eq(primaryGpLedger.userId, USER));
    expect(grants).toHaveLength(2);
    expect(new Set(grants.map((grant) => grant.sourceKey)).size).toBe(2);
  });

  it("records the first play under the pre-0076 ledger key (user_id, activity_id)", async () => {
    harness = await createMigratedTestDb({ through: "0075" });
    await seed(harness);

    // The schema really carries the old key: a second log of one activity id is refused,
    // even with another activity type.
    await harness.db.insert(xpLogs).values({
      userId: USER,
      xpEarned: 1,
      activityId: "same-activity",
      activityType: "SENTENCE_WORD_ORDERING",
    });
    await expect(
      harness.db.insert(xpLogs).values({
        userId: USER,
        xpEarned: 1,
        activityId: "same-activity",
        activityType: "SENTENCE_MATCHING",
      }),
    ).rejects.toThrow();
    expect(
      await harness.db.select().from(xpLogs).where(eq(xpLogs.activityId, "same-activity")),
    ).toHaveLength(1);

    await recordDeckGame(harness.db, PLAY);

    const activities = await harness.db
      .select()
      .from(userActivity)
      .where(eq(userActivity.userId, USER));
    expect(activities).toHaveLength(1);
    const logs = await harness.db
      .select()
      .from(xpLogs)
      .where(eq(xpLogs.userId, USER));
    expect(logs).toHaveLength(2); // the seeded old-key row and the play
    const grants = await harness.db
      .select()
      .from(primaryGpLedger)
      .where(eq(primaryGpLedger.userId, USER));
    expect(grants).toHaveLength(1);
  });
});

const OTHER_SCHOOL = "00000000-0000-0000-0000-000000000002";

async function seedStudentIn(schoolId: string | null): Promise<MigratedTestDb> {
  harness = await createMigratedTestDb();
  await harness.db.insert(schools).values([
    { id: SCHOOL, name: "First School" },
    { id: OTHER_SCHOOL, name: "Second School" },
  ]);
  await harness.db.insert(users).values({ id: USER, username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId });
  return harness;
}

async function expectNothingSaved(h: MigratedTestDb): Promise<void> {
  expect(await h.db.select().from(userActivity)).toHaveLength(0);
  expect(await h.db.select().from(xpLogs)).toHaveLength(0);
  expect(await h.db.select().from(primaryGpLedger)).toHaveLength(0);
  const [user] = await h.db.select().from(users).where(eq(users.id, USER));
  expect(user!.xp).toBe(0);
}

/**
 * `recordDeckGame` saves a play only for the student row of the given school. When that row is
 * not there, or the XP update changes no row, the call fails and nothing of the play is saved.
 */
describe("recordDeckGame when the student row does not match", () => {
  it.each([
    ["moved to another school", OTHER_SCHOOL],
    ["removed from the school", null],
  ])("saves nothing for a student who was %s", async (_case, currentSchool) => {
    const h = await seedStudentIn(currentSchool);

    await expect(recordDeckGame(h.db, PLAY)).rejects.toThrow("Student not found");

    await expectNothingSaved(h);
  }, 60_000);

  it("saves nothing when the XP update changes no user row", async () => {
    const h = await seedStudentIn(SCHOOL);
    await h.client.exec(`
      CREATE FUNCTION skip_user_update() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NULL; END $$;
      CREATE TRIGGER skip_user_update BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION skip_user_update();
    `);

    await expect(recordDeckGame(h.db, PLAY)).rejects.toThrow("Student not found");

    await expectNothingSaved(h);
  }, 60_000);
});
