import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";
import type { DB } from "@reading-advantage/db";
import type { UserContext } from "@reading-advantage/auth";
import { createTestDb, type TestDb } from "../../__tests__/helpers/testDb.js";
import { NOW, SCHOOL_A, SCHOOL_B, seedDashboard } from "../../__tests__/helpers/dashboardSeed.js";
import { countActiveStudents, getPlatformSchoolActivity } from "../../primary-dashboards/activity.js";
import { getPlatformOverview } from "../../primary-dashboards/platform.js";
import { getSchoolDashboard } from "../../primary-dashboards/school.js";
import { dashboardWindow } from "../../primary-dashboards/window.js";
import {
  ALERT_ACTIVITY_WINDOW_DAYS,
  THIS_WEEK_DAYS,
  activePercent,
  metricWindow,
  schoolNeedsCall,
  schoolRow,
} from "../index.js";
import { collectStudentDay } from "../index.js";
import { SEED_FACTS } from "./fixtures/student-day-fixture.js";

/**
 * DSH-9: the two windows (7 days and 30 days) and the alert limits. The
 * alert limits come from `school-rules.ts` and add no number of their own.
 */
describe("DSH-9: the two windows and the alert limits", () => {
  let h: TestDb;
  let db: DB;
  const system: UserContext = {
    id: "sys",
    username: "sys",
    name: "sys",
    role: "SYSTEM",
    schoolId: null,
    xp: 0,
    level: 1,
    cefrLevel: "A1-",
  };

  beforeAll(async () => {
    h = await createTestDb();
    db = h.db as unknown as DB;
    await seedDashboard(h);
  }, 120_000);
  afterAll(async () => h?.close());

  it("T-9.1 DSH-9: this week is seven days and ends on X", async () => {
    expect(THIS_WEEK_DAYS).toBe(7);
    expect(metricWindow({ day: "2026-10-12", days: 7 })).toEqual({
      startDay: "2026-10-06",
      endDay: "2026-10-12",
      days: 7,
    });
    const overview = await getPlatformOverview({ db, user: system, now: NOW });
    expect(overview).toMatchObject({ startDay: "2026-10-06", endDay: "2026-10-12" });
  });

  it("T-9.2 DSH-9: the alert window starts at X minus 29, and X minus 30 fires", async () => {
    expect(ALERT_ACTIVITY_WINDOW_DAYS).toBe(30);
    expect(metricWindow({ day: "2026-10-12", days: 30 }).startDay).toBe("2026-09-13");

    const school = "10000000-0000-4000-8000-0000000000e2";
    await h.db.execute(sql.raw(`insert into schools (id, name) values ('${school}', 'Alert school')`));
    await h.db.execute(
      sql.raw(`insert into users (id, username, display_username, name, role, school_id, created_at) values
        ('al1', 'al1', 'al1', 'Name al1', 'STUDENT', '${school}', '2026-01-01T00:00:00')`),
    );
    await h.db.execute(
      sql.raw(`insert into xp_logs (user_id, xp_earned, activity_id, activity_type, created_at) values
        ('al1', 5, 'al-1', 'article', '2026-09-13T02:00:00')`),
    );
    const admin: UserContext = {
      id: "admin-e2",
      username: "admin-e2",
      name: "Admin",
      role: "ADMIN",
      schoolId: school,
      xp: 0,
      level: 1,
      cefrLevel: "A1-",
    };
    const withEventAtTwentyNine = await getSchoolDashboard({
      db,
      user: admin,
      input: { schoolId: school, range: 30 },
      now: NOW,
    });
    expect(withEventAtTwentyNine.alerts.some((alert) => alert.code === "low-activity")).toBe(false);

    await h.db.execute(
      sql.raw(`update xp_logs set created_at = '2026-09-12T02:00:00' where activity_id = 'al-1'`),
    );
    const withEventAtThirty = await getSchoolDashboard({
      db,
      user: admin,
      input: { schoolId: school, range: 30 },
      now: NOW,
    });
    expect(withEventAtThirty.alerts.some((alert) => alert.code === "low-activity")).toBe(true);
  });

  it("T-9.3 DSH-9: the two windows select different students", async () => {
    const holders = new Set(SEED_FACTS.map((row) => row.personId));
    const week = schoolRow({
      schoolId: SCHOOL_A,
      subject: "english",
      window: metricWindow({ day: "2026-10-12", days: 7 }),
      facts: SEED_FACTS,
      holders,
    });
    const alert = schoolRow({
      schoolId: SCHOOL_A,
      subject: "english",
      window: metricWindow({ day: "2026-10-12", days: 30 }),
      facts: SEED_FACTS,
      holders,
    });
    expect(week.activeStudents).toBe(3);
    expect(alert.activeStudents).toBe(4);
  });

  it("T-9.4 DSH-9: the alert limits come from school-rules.ts", async () => {
    vi.resetModules();
    vi.doMock("../../primary-dashboards/school-rules.js", () => ({
      lowActivityAlert: vi.fn(() => null),
      licenseEndsSoonAlert: vi.fn(() => null),
    }));
    try {
      const { schoolNeedsCall: needsCall } = await import("../metrics.js");
      const rules = await import("../../primary-dashboards/school-rules.js");
      const result = needsCall({
        active: 29,
        total: 98,
        day: "2026-10-12",
        licenceEnd: "2026-11-11",
      });
      expect(rules.lowActivityAlert).toHaveBeenCalledWith(29, 98);
      expect(rules.licenseEndsSoonAlert).toHaveBeenCalledWith(30);
      expect(result.needsCall).toBe(false);

      vi.mocked(rules.lowActivityAlert).mockReturnValue({
        code: "low-activity",
        severity: "medium",
        values: {},
      });
      const fired = needsCall({
        active: 29,
        total: 98,
        day: "2026-10-12",
        licenceEnd: null,
      });
      expect(fired.lowActivity).toBe(true);
      expect(fired.needsCall).toBe(true);
    } finally {
      vi.doUnmock("../../primary-dashboards/school-rules.js");
      vi.resetModules();
    }
  });

  it("T-9.5 DSH-9: seven daily runs equal the Primary week, and thirty equal thirty days", async () => {
    const week = dashboardWindow(7, NOW);
    const activeBySchool = new Map<string, Set<string>>();
    const itemsBySchool = new Map<string, number>();
    for (const day of week.dayKeys) {
      const run = await collectStudentDay({ db, day });
      for (const row of run.rows) {
        if (!activeBySchool.has(row.school_id)) activeBySchool.set(row.school_id, new Set());
        activeBySchool.get(row.school_id)?.add(row.person_id);
        itemsBySchool.set(row.school_id, (itemsBySchool.get(row.school_id) ?? 0) + row.items_read);
      }
    }
    const platform = await getPlatformSchoolActivity({ db, window: week });
    for (const schoolId of [SCHOOL_A, SCHOOL_B]) {
      const primary = platform.find((row) => row.schoolId === schoolId);
      expect(activeBySchool.get(schoolId)?.size ?? 0).toBe(primary?.activeStudents);
      expect(itemsBySchool.get(schoolId) ?? 0).toBe(primary?.articlesOpened);
    }

    const alertWindow = dashboardWindow(30, NOW);
    const active30 = new Map<string, Set<string>>();
    for (const day of alertWindow.dayKeys) {
      const run = await collectStudentDay({ db, day });
      for (const row of run.rows) {
        if (!active30.has(row.school_id)) active30.set(row.school_id, new Set());
        active30.get(row.school_id)?.add(row.person_id);
      }
    }
    for (const schoolId of [SCHOOL_A, SCHOOL_B]) {
      const primary = await countActiveStudents({
        db,
        scope: { kind: "school", schoolId },
        window: alertWindow,
      });
      expect(active30.get(schoolId)?.size ?? 0).toBe(primary.active);
    }
  });

  it("T-9.6 DSH-9: the alert takes the raw counts, not the rounded percent", () => {
    const low = schoolNeedsCall({ active: 29, total: 98, day: "2026-10-12", licenceEnd: null });
    expect(low.lowActivity).toBe(true);
    expect(activePercent(29, 98).percent).toBe(30);

    expect(schoolNeedsCall({ active: 30, total: 100, day: "2026-10-12", licenceEnd: null }).lowActivity).toBe(false);
    const noSeats = activePercent(0, 0);
    expect(noSeats.state).toBe("no_seats");
    expect(schoolNeedsCall({ active: 0, total: 0, day: "2026-10-12", licenceEnd: null }).lowActivity).toBe(false);
  });

  it("T-9.7 DSH-9: the licence end boundary is 30 days", () => {
    expect(
      schoolNeedsCall({ active: 1, total: 1, day: "2026-10-12", licenceEnd: "2026-11-11" }),
    ).toEqual({ lowActivity: false, licenceEndsSoon: true, needsCall: true });
    expect(
      schoolNeedsCall({ active: 1, total: 1, day: "2026-10-11", licenceEnd: "2026-11-11" }),
    ).toEqual({ lowActivity: false, licenceEndsSoon: false, needsCall: false });
    expect(
      schoolNeedsCall({ active: 1, total: 1, day: "2026-10-12", licenceEnd: "2026-10-12" }),
    ).toEqual({ lowActivity: false, licenceEndsSoon: true, needsCall: true });
    expect(
      schoolNeedsCall({ active: 1, total: 1, day: "2026-10-12", licenceEnd: null }),
    ).toEqual({ lowActivity: false, licenceEndsSoon: false, needsCall: false });
  });
});
