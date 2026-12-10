import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import type { DB } from "@reading-advantage/db";
import { createTestDb, type TestDb } from "../../__tests__/helpers/testDb.js";
import { seedDashboard } from "../../__tests__/helpers/dashboardSeed.js";
import { CollectStudentDayError, collectStudentDay } from "../collect-student-day.js";

/**
 * DSH-2: `collectStudentDay` is the read side only. It reads with SELECT and
 * WITH, refuses a day that is not a real date, refuses a program other than
 * primary, and gives equal rows on two runs.
 */
describe("DSH-2: the collector read side", () => {
  let h: TestDb;
  let db: DB;

  beforeAll(async () => {
    h = await createTestDb();
    db = h.db as unknown as DB;
    await seedDashboard(h);
  }, 120_000);
  afterAll(async () => h?.close());

  it("T-2.1 DSH-2: every statement is a read, and a loose input is refused", async () => {
    const dialect = new PgDialect();
    const statements: string[] = [];
    const recording = new Proxy(h.db as unknown as DB, {
      get(target, property, receiver) {
        if (property === "execute") {
          return async (query: SQL) => {
            statements.push(dialect.sqlToQuery(query).sql);
            return target.execute(query);
          };
        }
        return Reflect.get(target, property, receiver);
      },
    });

    const first = await collectStudentDay({ db: recording, day: "2026-10-12" });
    const second = await collectStudentDay({ db: recording, day: "2026-10-12" });
    expect(first.rows).toEqual(second.rows);
    expect(statements.length).toBeGreaterThan(0);
    for (const text of statements) {
      expect(text.trim().toLowerCase()).toMatch(/^(select|with)\b/);
      expect(text.toLowerCase()).not.toMatch(/\b(insert|update|delete|truncate|create|alter|drop)\b/);
    }

    await expect(
      collectStudentDay({ db, day: "2026-10-12", program: "reading" as never }),
    ).rejects.toMatchObject({ code: "program_not_supported" });
    await expect(collectStudentDay({ db, day: "2026-02-30" })).rejects.toBeInstanceOf(RangeError);
    await expect(
      collectStudentDay({ db, day: "2026-10-12", program: "reading" as never }),
    ).rejects.toBeInstanceOf(CollectStudentDayError);
  });
});
