// @vitest-environment node
/** `recordDeckGame` for a student with no school: the play is saved and the XP is added, with no GP. */
import { afterEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { primaryGpLedger, users } from "@reading-advantage/db/schema";
import { recordDeckGame } from "../flashcard-game-submit";
import { createMigratedTestDb, type MigratedTestDb } from "@/server/models/__tests__/helpers/testDbMigrations";

let harness: MigratedTestDb | null = null;

afterEach(async () => {
  await harness?.close();
  harness = null;
});

describe("recordDeckGame without a school", () => {
  it("adds the XP to the user and grants no GP", async () => {
    harness = await createMigratedTestDb();
    await harness.db.insert(users).values({ id: "solo", username: "solo", displayUsername: "Solo", role: "STUDENT" });

    await expect(recordDeckGame(harness.db, {
      userId: "solo",
      schoolId: null,
      activityType: "SENTENCE_MATCHING",
      deckId: "deck-1",
      timer: 10,
      xpEarned: 6,
    })).resolves.toBe(6);

    const [user] = await harness.db.select().from(users).where(eq(users.id, "solo"));
    expect(user!.xp).toBe(6);
    expect(await harness.db.select().from(primaryGpLedger)).toHaveLength(0);
  }, 60_000);
});
