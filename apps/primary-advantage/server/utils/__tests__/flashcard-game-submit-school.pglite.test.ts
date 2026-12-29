// @vitest-environment node
/**
 * `recordDeckGame` saves a play only for the student row of the given school. When that row is
 * not there, or the XP update changes no row, the call fails and nothing of the play is saved.
 */
import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { primaryGpLedger, schools, userActivity, users, xpLogs } from "@reading-advantage/db/schema";
import { recordDeckGame } from "../flashcard-game-submit";
import { createMigratedTestDb, type MigratedTestDb } from "@/server/models/__tests__/helpers/testDbMigrations";

const SCHOOL = "00000000-0000-0000-0000-000000000001";
const OTHER_SCHOOL = "00000000-0000-0000-0000-000000000002";

let harness: MigratedTestDb | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

async function seed(schoolId: string | null): Promise<MigratedTestDb> {
  harness = await createMigratedTestDb();
  await harness.db.insert(schools).values([
    { id: SCHOOL, name: "First School" },
    { id: OTHER_SCHOOL, name: "Second School" },
  ]);
  await harness.db.insert(users).values({ id: "ann", username: "ann", displayUsername: "Ann", role: "STUDENT", schoolId });
  return harness;
}

const play = (h: MigratedTestDb) => recordDeckGame(h.db, {
  userId: "ann",
  schoolId: SCHOOL,
  activityType: "SENTENCE_MATCHING",
  deckId: "deck-1",
  timer: 10,
  xpEarned: 6,
});

async function expectNothingSaved(h: MigratedTestDb): Promise<void> {
  expect(await h.db.select().from(userActivity)).toHaveLength(0);
  expect(await h.db.select().from(xpLogs)).toHaveLength(0);
  expect(await h.db.select().from(primaryGpLedger)).toHaveLength(0);
  const [user] = await h.db.select().from(users).where(eq(users.id, "ann"));
  expect(user!.xp).toBe(0);
}

describe("recordDeckGame when the student row does not match", () => {
  it.each([
    ["moved to another school", OTHER_SCHOOL],
    ["removed from the school", null],
  ])("saves nothing for a student who was %s", async (_case, currentSchool) => {
    const h = await seed(currentSchool);

    await expect(play(h)).rejects.toThrow("Student not found");

    await expectNothingSaved(h);
  }, 60_000);

  it("saves nothing when the XP update changes no user row", async () => {
    const h = await seed(SCHOOL);
    await h.client.exec(`
      CREATE FUNCTION skip_user_update() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NULL; END $$;
      CREATE TRIGGER skip_user_update BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION skip_user_update();
    `);

    await expect(play(h)).rejects.toThrow("Student not found");

    await expectNothingSaved(h);
  }, 60_000);
});
