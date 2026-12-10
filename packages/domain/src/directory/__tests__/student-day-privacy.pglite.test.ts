import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DB } from "@reading-advantage/db";
import { createTestDb, type TestDb } from "../../__tests__/helpers/testDb.js";
import { seedDashboard } from "../../__tests__/helpers/dashboardSeed.js";
import { collectStudentDay } from "../collect-student-day.js";
import { PRIVACY_SENTINELS, addPrivacySentinels } from "./fixtures/student-day-fixture.js";

/**
 * PRV-2: the collector result holds counts, days, instants and state words
 * only. It holds no name, username, answer, text, device id or credential.
 */
describe("PRV-2: counts only", () => {
  let h: TestDb;
  let db: DB;

  beforeAll(async () => {
    h = await createTestDb();
    db = h.db as unknown as DB;
    await seedDashboard(h);
    await addPrivacySentinels(h);
  }, 120_000);
  afterAll(async () => h?.close());

  it("T-P.1 PRV-2: the result holds no sentinel and only the row contract keys", async () => {
    const run = await collectStudentDay({ db, day: "2026-10-12" });
    const json = JSON.stringify(run);
    for (const sentinel of PRIVACY_SENTINELS) {
      expect(json, sentinel).not.toContain(sentinel);
    }

    const rowKeys = [
      "day",
      "school_id",
      "person_id",
      "program",
      "term_key",
      "events",
      "lessons_done",
      "items_read",
      "xp_earned",
      "last_event_at",
    ].sort();
    expect(run.rows.length).toBeGreaterThan(0);
    for (const row of run.rows) {
      expect(Object.keys(row).sort()).toEqual(rowKeys);
    }

    const coverageKeys = ["school_id", "program", "day", "last_run_at", "rows_written"].sort();
    expect(run.coverage.length).toBeGreaterThan(0);
    for (const row of run.coverage) {
      expect(Object.keys(row).sort()).toEqual(coverageKeys);
    }

    const banned = ["name", "username", "answer", "text", "device", "password", "token"];
    for (const row of [...run.rows, ...run.coverage]) {
      for (const key of Object.keys(row)) {
        expect(banned, key).not.toContain(key);
      }
    }
  });
});
